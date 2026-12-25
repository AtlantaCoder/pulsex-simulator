import { randomBytes, randomUUID } from "node:crypto";
import type { FastifyInstance } from "fastify";
import { Prisma, PrismaClient } from "@prisma/client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createMarket, EPOCH, quoteTrade, NPC_ROSTER_SIZE } from "../engine/src/index.js";
import { publicLane, hash, canPublishAt } from "../engine/src/world-identity.js";
import type { Progress } from "./src/contract.js";
import { makeApp } from "./src/app.js";

const url=process.env.PULSE_TEST_DATABASE_URL;
if (!url) throw Error("Set PULSE_TEST_DATABASE_URL to an explicitly selected disposable PostgreSQL database");
const db=new PrismaClient({datasources:{db:{url}}});
const origin="https://private-broadcast.test";
const names=["bca_","bcb_"].map(s=>s+randomBytes(6).toString("hex"));
type Actor={id:string,cookie:string}; const actors:Actor[]=[];
let now=Date.now(), app:FastifyInstance;
const payload=(coinId:string,title="A fictional oasis was spotted")=>({action:"publishNews",requestId:randomUUID(),coinId,title,body:"Virtual observers report a dramatic local discovery.",kind:"fake"});
const trade=(coinId:string,revision:number)=>({action:"trade",id:randomUUID(),coinId,revision,amount:10,side:"buy"});
const post=(a:Actor,body:object,extra:Record<string,string>={})=>app.inject({method:"POST",url:"/api/progress",headers:{origin,cookie:a.cookie,"x-pulsex-actor":a.id,...extra},payload:body});
const read=async(a:Actor)=>(await app.inject({method:"GET",url:"/api/progress",headers:{cookie:a.cookie}})).json<Progress>();
const clock=async()=> (await app.inject({method:"GET",url:"/api/market"})).json<{seed:string,tick:number,count:number}>();
const stored=async (a:Actor)=>{
  const [rec]=await db.$queryRaw<{data:string}[]>`SELECT data::text FROM "PlayerState" WHERE "playerId"=${a.id}::uuid`;
  return rec.data;
};
const projection=(c:Awaited<ReturnType<typeof clock>>,p:Progress)=>createMarket(c.seed,{count:c.count}).setStudio(p.studio).setPlayerFlow(p.trading.marketFlow).seek(c.tick);
const canonicalId=(seed:string,tick:number,lane=0)=>{
  const key=hash(seed),{period,phase,delay}=publicLane(key,lane);
  const gen=Math.floor((tick+phase-delay)/period);
  return "px-"+key.toString(36)+"-"+lane.toString(36)+"-"+(gen+1).toString(36);
};
describe("PostgreSQL instant fictional NPC broadcast",()=>{
  beforeAll(async()=>{
    app=await makeApp({db,origins:[origin],secureCookie:true,now:()=>now});
    for (const username of names) {
      const r=await app.inject({method:"POST",url:"/api/auth/register",headers:{origin},payload:{username,password:randomBytes(20).toString("base64url")}});
      expect(r.statusCode,r.body).toBe(200);
      actors.push({id:r.json().user.id,cookie:String(r.headers["set-cookie"]).split(";")[0]});
    }
    now+=33000;
  });
  afterAll(async()=>{if(app)await app.close();await db.player.deleteMany({where:{username:{in:names}}});await db.$disconnect();});
  it("adds a server-authored immediate stamp exactly once, makes all private NPC pools aware and never changes earlier fills or another account",async()=>{
    const [a,b]=actors;
    let c=await clock();
    const minted=await post(a,{action:"createToken",requestId:randomUUID(),name:"Oasis Finch",ticker:"OASBROAD",description:"Fictional desert explorer.",theme:"nature"});
    expect(minted.statusCode,minted.body).toBe(200);
    const target=minted.json<Progress>().studio.coins[0].id;
    const order=trade(target,0);const purchased=await post(a,order);expect(purchased.statusCode,purchased.body).toBe(200);
    // Let the new automatic launch attention finish before testing a separate
    // authored dispatch. A distinct story may not force a different price if
    // the same agents were already responding to its launch.
    now+=96_000;c=await clock();
    const before=await read(a),otherBefore=await read(b);
    const source=payload(target);const expected=projection(c,before);
    const unrelated=Array.from({length:4},(_,lane)=>canonicalId(c.seed,c.tick,lane));
    for(const bad of [{broadcast:true},{broadcast:false},{scope:"sandbox"},{delivery:"global"},{recipients:7200},{createdTick:c.tick-1},{id:"sn-attacker"},{playerId:b.id}])
      expect((await post(a,{...source,...bad})).statusCode).toBe(400);
    expect((await post(a,source,{"x-pulsex-actor":b.id})).statusCode).toBe(409);
    expect((await post(a,payload(canonicalId(c.seed,c.tick,c.count)))).statusCode).toBe(404);
    expect((await post(b,source)).statusCode).toBe(404);
    const results=await Promise.all([post(a,source),post(a,source)]);
    expect(results.map(r=>r.statusCode)).toEqual([200,200]); const current=results[0].json<Progress>();
    expect(results[1].json()).toEqual(current); expect(current.studio.posts).toHaveLength(1);
    expect(current.trading).toEqual(before.trading);expect(await read(b)).toEqual(otherBefore);
    const persisted=current.studio.posts[0];
    expect(persisted).toMatchObject({broadcast:true,seed:c.seed,createdTick:c.tick,requestId:source.requestId,coinId:target});
    expect(JSON.parse(await stored(a)).studio.posts).toEqual(current.studio.posts);
    expect(await db.gameTradeReceipt.count({where:{playerId:a.id}})).toBe(1);
    const live=projection(c,current), isolated=projection(c,otherBefore), delivery=live.newsById(persisted.id)?.delivery;
    const time=EPOCH+c.tick;
    expect(delivery).toMatchObject({scope:"sandbox",at:time,pools:c.count+1,recipients:(c.count+1)*NPC_ROSTER_SIZE});
    expect(isolated.newsById(persisted.id)).toBeNull();
    for(const id of [target,...unrelated]){
      const privateDetail=live.detail(id)!, oldDetail=expected.detail(id)!;
      expect(privateDetail.participants).toHaveLength(NPC_ROSTER_SIZE);
      for(const participant of privateDetail.participants)
        expect(participant.awareNews).toContainEqual({id:persisted.id,time});
      expect(privateDetail.coin.price).toBe(oldDetail.coin.price);
      expect(privateDetail.fills).toEqual(oldDetail.fills);
    }
    for(const id of unrelated)
      expect(isolated.detail(id)?.participants.every(n=>!n.awareNews?.some(x=>x.id===persisted.id))).toBe(true);
    expect((await app.inject({method:"GET",url:"/api/market"})).body).not.toContain(persisted.id);
    // Actual next private server execution must quote the same account branch
    // reconstructed by a client with exactly the stored stamp, not the public one.
    now+=55_000;const nextClock=await clock(),stillPrivate=projection(nextClock,current);
    const expectedTarget=stillPrivate.coin(target)!;
    const historical=projection(nextClock,before),windowIds=[target,...Array.from({length:16},(_,lane)=>canonicalId(c.seed,c.tick,lane))];
    const through=EPOCH+nextClock.tick+1;
    const prints=windowIds.map(id=>stillPrivate.fills(id,time+1,through));
    const priorPrints=windowIds.map(id=>historical.fills(id,time+1,through));
    expect(prints.flat().some(p=>p.studioNewsId===persisted.id&&p.source==="npc"&&p.time>time)).toBe(true);
    // Require a material change to at least one genuine fill stream, not just
    // differences in metadata, and never a particular token's price direction.
    const tape=(xs:typeof prints[number])=>xs.filter(x=>x.source==="npc").map(x=>[x.time,x.side,x.quantity,x.notional,x.markPrice]);
    expect(prints.some((xs,i)=>JSON.stringify(tape(xs))!==JSON.stringify(tape(priorPrints[i])))).toBe(true);
    const fill=await post(a,trade(target,1));expect(fill.statusCode,fill.body).toBe(200);
    expect(fill.json<Progress>().trading.history[0].referencePrice).toBeCloseTo(expectedTarget.price,9);
    expect((await post(a,source)).statusCode).toBe(200);
    expect((await read(a)).studio.posts).toEqual(current.studio.posts);
    expect(await read(b)).toEqual(otherBefore);
    // Compare settled reference prices on another project in each account's
    // own branch. Only the publisher receives the changed private pool.
    const aa=fill.json<Progress>(),aBranch=projection(nextClock,aa),bBranch=projection(nextClock,otherBefore);
    const candidate=Array.from({length:24},(_,lane)=>canonicalId(c.seed,c.tick,lane)).find(id=>{
      if(!canPublishAt(c.seed,id,nextClock.tick))return false;
      const ma=aBranch.coin(id),mb=bBranch.coin(id);
      if(!ma||!mb||Math.abs(ma.price/mb.price-1)<1e-10)return false;
      try{
        quoteTrade(aa.trading,{...trade(id,aa.trading.revision),side:"buy"},ma,EPOCH+nextClock.tick);
        quoteTrade(otherBefore.trading,{...trade(id,0),side:"buy"},mb,EPOCH+nextClock.tick);
        return true;
      }catch{return false;}
    });
    expect(candidate).toBeTruthy();
    const [af,bf]=await Promise.all([post(a,trade(candidate!,aa.trading.revision)),post(b,trade(candidate!,0))]);
    expect(af.statusCode,af.body).toBe(200);expect(bf.statusCode,bf.body).toBe(200);
    expect(af.json<Progress>().trading.history[0].referencePrice).toBeCloseTo(aBranch.coin(candidate!)!.price,9);
    expect(bf.json<Progress>().trading.history[0].referencePrice).toBeCloseTo(bBranch.coin(candidate!)!.price,9);
    expect((await read(b)).studio.posts).toEqual([]);
  });
  it("loads an unmarked v1.4 post without granting a broadcast, and preserves its exact DB bytes on idempotent retry",async()=>{
    const [a]=actors;
    now+=61_000;const c=await clock(),before=await read(a);
    const target=before.studio.coins[0].id;
    const body=payload(target,"Old local article");
    const {action:_,...draft}=body;void _;
    const legacy={...draft,id:"sn-"+randomUUID(),seed:c.seed,createdTick:c.tick-1};
    const seeded={...before,studio:{...before.studio,posts:[...before.studio.posts,legacy]}};
    await db.playerState.update({where:{playerId:a.id},data:{data:seeded as unknown as Prisma.InputJsonValue}});
    const exact=await stored(a);
    const saved=await read(a),look=projection(c,saved);
    expect(saved.studio.posts.at(-1)).toEqual(legacy);
    expect(look.newsById(legacy.id)?.delivery).toBeUndefined();
    const otherCoin=canonicalId(c.seed,c.tick);
    expect(look.detail(otherCoin)?.participants.every(n=>!n.awareNews?.some(x=>x.id===legacy.id))).toBe(true);
    const retry=await post(a,body);expect(retry.statusCode,retry.body).toBe(200);
    expect(await stored(a)).toBe(exact);
    expect(retry.json<Progress>().studio.posts.at(-1)).toEqual(legacy);
    expect((await post(a,{...body,title:"Different intent."})).statusCode).toBe(409);
  });
});
