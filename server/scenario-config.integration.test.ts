import {randomBytes,randomUUID} from "node:crypto";
import type {FastifyInstance} from "fastify";
import {Prisma,PrismaClient} from "@prisma/client";
import {afterAll,beforeAll,describe,expect,it} from "vitest";
import {createMarket,EPOCH,quoteTrade,CURRENT_TRADE_MODEL} from "../engine/src";
import {hash,publicLane} from "../engine/src/world-identity.js";
import {bundledRealNews} from "./src/real-news.js";
import {parseRealNews} from "../shared/real-news.js";
import {makeApp} from "./src/app.js";
import type {Progress} from "./src/contract.js";
import oldRelease from "./fixtures/v171-authenticated-config.json";
const url=process.env.PULSE_TEST_DATABASE_URL;
if(!url)throw Error("Set PULSE_TEST_DATABASE_URL to an explicitly selected disposable PostgreSQL database");
const db=new PrismaClient({datasources:{db:{url}}});
const origin="https://bounded-wave-options.test",names=["wa_"+randomBytes(6).toString("hex"),"wb_"+randomBytes(6).toString("hex")];
type Actor={id:string,cookie:string};const actors:Actor[]=[];
let now=Date.now(),app:FastifyInstance;
const post=(a:Actor,body:object,extra:Record<string,string>={})=>app.inject({method:"POST",url:"/api/progress",headers:{origin,cookie:a.cookie,"x-pulsex-actor":a.id,...extra},payload:body});
const read=async(a:Actor)=>(await app.inject({method:"GET",url:"/api/progress",headers:{cookie:a.cookie}})).json<Progress>();
const clock=async()=> (await app.inject({method:"GET",url:"/api/market"})).json<{seed:string,tick:number,count:number}>();
const stored=async(a:Actor)=>{const [r]=await db.$queryRaw<{data:string;studio:string;trading:string;history:string;flows:string}[]>`
 SELECT data::text,(data->'studio')::text AS studio,(data->'trading')::text AS trading,
 (data->'trading'->'history')::text AS history,(data->'trading'->'marketFlow')::text AS flows
 FROM "PlayerState" WHERE "playerId"=${a.id}::uuid`;return r;};
const canonical=(seed:string,tick:number,lane=0)=>{
 const key=hash(seed),{period,phase,delay}=publicLane(key,lane),gen=Math.floor((tick+phase-delay)/period);
 return "px-"+key.toString(36)+"-"+lane.toString(36)+"-"+(gen+1).toString(36);
};
describe("PostgreSQL bounded scenario options and real-context separation",()=>{
 beforeAll(async()=>{
  app=await makeApp({db,origins:[origin],secureCookie:true,now:()=>now,realNews:{get:async()=>bundledRealNews()}});
  for(const username of names){
   const r=await app.inject({method:"POST",url:"/api/auth/register",headers:{origin},payload:{username,password:randomBytes(20).toString("base64url")}});
   expect(r.statusCode,r.body).toBe(200);actors.push({id:r.json().user.id,cookie:String(r.headers["set-cookie"]).split(";")[0]});
  }
  now=Math.max(now,(await db.world.findUniqueOrThrow({where:{id:"main"}})).startedAt.getTime());
 });
 afterAll(async()=>{if(app)await app.close();await db.player.deleteMany({where:{username:{in:names}}});await db.$disconnect();});
 it("keeps the public read-only source endpoint separate from private balances and denies caller-provided source URL",async()=>{
  const [a,b]=actors,beforeA=await stored(a),beforeB=await stored(b),c=await clock();
  const res=await app.inject({method:"GET",url:"/api/real-news"});expect(res.statusCode).toBe(200);
  expect(parseRealNews(res.json())?.items.length).toBeGreaterThan(7);
  expect((await app.inject({method:"GET",url:"/api/real-news?url=https://evil.invalid"})).statusCode).toBe(400);
  expect((await app.inject({method:"GET",url:"/api/real-news",headers:{origin:"https://outside.invalid"}})).statusCode).toBe(403);
  expect(await stored(a)).toEqual(beforeA);expect(await stored(b)).toEqual(beforeB);expect(await clock()).toEqual(c);
 });
 it("stamps only whitelisted modes/durations, keeps legacy normalized retries exact, applies duration cooldown under concurrency",async()=>{
  const [a,b]=actors,c=await clock(),target=canonical(c.seed,c.tick);
  const legacy={action:"pump",requestId:randomUUID(),coinId:target};
  for(const fields of [{strength:"10000%"},{duration:999},{duration:"300"},{kind:"dump"},{price:10000},{credit:1000},{payout:5},{url:"https://evil.invalid"}])
   expect((await post(a,{...legacy,...fields})).statusCode).toBe(400);
  const first=await post(a,legacy);expect(first.statusCode,first.body).toBe(200);
  const before=await stored(a);
  expect((await post(a,{...legacy,strength:"normal",duration:90})).statusCode).toBe(200);expect(await stored(a)).toEqual(before);
  expect((await post(a,{...legacy,strength:"extreme",duration:90})).statusCode).toBe(409);
  expect((await post(a,{...legacy,action:"dump"})).statusCode).toBe(409);
  now+=120_000;const c2=await clock(),coinId=canonical(c2.seed,c2.tick),intent={action:"dump",requestId:randomUUID(),coinId,strength:"extreme",duration:300};
  const untouched=await stored(b),old=(await read(a)).studio;
  const [r1,r2]=await Promise.all([post(a,intent),post(a,intent)]);
  expect(r1.statusCode,r1.body).toBe(200);expect(r2.statusCode,r2.body).toBe(200);expect(r2.json()).toEqual(r1.json());
  const saved=r1.json<Progress>(),event=saved.studio.attention![1];
  expect(event).toMatchObject({kind:"dump",strength:"extreme",duration:300,seed:c2.seed,createdTick:c2.tick,coinId});
  expect(saved.studio.attention![0]).toEqual(old.attention![0]);expect(saved.trading.cash).toBe(500);
  expect(await stored(b)).toEqual(untouched);
  expect((await post(a,{...intent,requestId:randomUUID(),coinId:canonical(c2.seed,c2.tick,c2.count)})).statusCode).toBe(404);
  const current=createMarket(c2.seed,{count:c2.count}).setStudio(saved.studio).seek(c2.tick);
  const beforeWave=createMarket(c2.seed,{count:c2.count}).setStudio(old).seek(c2.tick);
  const legacyModel=createMarket(c2.seed,{count:c2.count,model:"crowd-4"}).setStudio(saved.studio).seek(c2.tick);
  expect(current.newsById(event.id)).toMatchObject({id:event.id,scenarioKind:"risk-wave",fictional:true});
  expect(legacyModel.newsById(event.id)).toBeNull();
  expect(legacyModel.newsById(old.attention![0].id)).not.toBeNull();
  expect(current.coin(coinId)?.price).toBe(beforeWave.coin(coinId)?.price);
  expect(current.detail(coinId)?.fills).toEqual(beforeWave.detail(coinId)?.fills);
  now+=120_000;const c3=await clock(),other={action:"pump",requestId:randomUUID(),coinId:canonical(c3.seed,c3.tick),strength:"strong",duration:30};
  const denied=await post(a,other);expect(denied.statusCode,denied.body).toBe(429);expect(denied.json().error).toBe("STUDIO_COOLDOWN");
  expect((await post(a,intent)).statusCode).toBe(200);
  now+=210_000;const c4=await clock(),next={...other,coinId:canonical(c4.seed,c4.tick)};
  expect((await post(a,next)).statusCode).toBe(200);
  const result=await read(a);expect(result.studio.attention).toHaveLength(3);expect(result.trading.cash).toBe(500);
  expect(await db.gameTradeReceipt.count({where:{playerId:a.id}})).toBe(0);
 });
 it("preserves prior omitted wave and actual crowd-4 deep-sale ledger/receipts exactly while allowing one authenticated crowd-5 order",async()=>{
  const b=actors[1],before=await read(b),wave=oldRelease.studio.attention![0];
  const replay={id:"old-v171-replay",label:"Prior deep sale replay",seed:oldRelease.seed,tick:oldRelease.tick,model:"crowd-4"};
  const prior={...before,studio:oldRelease.studio,trading:oldRelease.account,replays:[replay]};
  await db.playerState.update({where:{playerId:b.id},data:{data:prior as unknown as Prisma.InputJsonValue}});
  await db.gameTradeReceipt.createMany({data:oldRelease.account.history.map(f=>({playerId:b.id,orderId:f.id,intent:{coinId:f.coinId,side:f.side,amount:f.amount,revision:f.revision-1,limitPrice:null}}))});
  const exact=await stored(b),legacy=await read(b);
  expect(legacy.trading.history[0].amm!.flow.factor).toBeLessThan(2/3);
  expect(legacy.trading.history[0].amm!.flow.model).toBe("crowd-4");
  const pump={action:"pump",requestId:wave.requestId,coinId:wave.coinId};
  expect((await post(b,{...pump,strength:"normal",duration:90})).statusCode).toBe(200);
  expect((await post(b,{...pump,strength:"strong",duration:90})).statusCode).toBe(409);
  const oldest=oldRelease.account.history[0];
  expect((await post(b,{action:"trade",id:oldest.id,coinId:oldest.coinId,side:oldest.side,amount:oldest.amount,revision:oldest.revision-1})).statusCode).toBe(200);
  expect(await stored(b)).toEqual(exact);
  const replayed=createMarket(oldRelease.seed,{count:120,model:"crowd-4"}).setStudio(legacy.studio).setPlayerFlow(legacy.trading.marketFlow).seek(oldRelease.tick);
  expect(replayed.fills(oldest.coinId,EPOCH,EPOCH+oldRelease.tick+1).some(f=>f.orderId===oldest.id)).toBe(true);
  const c=await clock(),e=createMarket(c.seed,{count:c.count}).setStudio(legacy.studio).setPlayerFlow(legacy.trading.marketFlow).seek(c.tick);
  const coinId=Array.from({length:24},(_,lane)=>canonical(c.seed,c.tick,lane)).find(id=>{
   const market=e.coin(id);if(!market)return false;try{quoteTrade(legacy.trading,{id:"new-quote-check",coinId:id,revision:legacy.trading.revision,side:"buy",amount:5},market,EPOCH+c.tick);return true;}catch{return false;}
  });expect(coinId).toBeTruthy();
  const order={action:"trade",id:randomUUID(),coinId,revision:legacy.trading.revision,side:"buy",amount:5};
  const purchased=await post(b,order);expect(purchased.statusCode,purchased.body).toBe(200);
  expect(purchased.json<Progress>().trading.history[0].amm?.flow.model).toBe(CURRENT_TRADE_MODEL);
  const [native]=await db.$queryRaw<{history:string;flows:string;studio:string}[]>`
   SELECT ((data->'trading'->'history')-0)::text AS history,
   ((data->'trading'->'marketFlow')-(jsonb_array_length(data->'trading'->'marketFlow')-1))::text AS flows,
   (data->'studio')::text AS studio FROM "PlayerState" WHERE "playerId"=${b.id}::uuid
  `;expect(native).toEqual({history:exact.history,flows:exact.flows,studio:exact.studio});
  expect(await db.gameTradeReceipt.count({where:{playerId:b.id}})).toBe(3);
  const book={action:"saveReplay",label:replay.label,seed:replay.seed,tick:replay.tick};
  expect((await post(b,{...book,model:"crowd-4"})).statusCode).toBe(200);
  expect((await post(b,{...book,model:"crowd-5"})).statusCode).toBe(200);
  expect((await read(b)).replays.map(r=>r.model)).toEqual(["crowd-4","crowd-5"]);
  expect((await read(b)).replays[0]).toEqual(replay);
 });
});
