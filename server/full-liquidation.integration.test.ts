import { randomBytes,randomUUID } from "node:crypto";
import type { FastifyInstance } from "fastify";
import { PrismaClient } from "@prisma/client";
import { afterAll,beforeAll,describe,expect,it } from "vitest";
import { applyTrade,createMarket,EPOCH,initialTradeAccount,quoteTrade } from "../engine/src";
import { publicLane,hash } from "../engine/src/world-identity.js";
import type { Progress,Mutation } from "./src/contract.js";
import { makeApp } from "./src/app.js";

const url=process.env.PULSE_TEST_DATABASE_URL;
if(!url)throw Error("Set PULSE_TEST_DATABASE_URL to an explicitly selected disposable PostgreSQL database");
const db=new PrismaClient({datasources:{db:{url}}});
const origin="https://full-sim-exit.test",names=["exit_a_","exit_b_","dust_c_"].map(s=>s+randomBytes(6).toString("hex"));
type Actor={id:string,cookie:string}; const actors:Actor[]=[];
type Order=Extract<Mutation,{action:"trade"}>;
let now=Date.now(),app:FastifyInstance;
const post=(a:Actor,body:object)=>app.inject({method:"POST",url:"/api/progress",headers:{origin,cookie:a.cookie,"x-pulsex-actor":a.id},payload:body});
const read=async(a:Actor)=>(await app.inject({method:"GET",url:"/api/progress",headers:{cookie:a.cookie}})).json<Progress>();
const clock=async()=> (await app.inject({method:"GET",url:"/api/market"})).json<{seed:string,tick:number,count:number}>();
const stored=async(a:Actor)=>{
 const [row]=await db.$queryRaw<{data:string;history:string;flows:string}[]>`
   SELECT data::text, (data->'trading'->'history')::text AS history,(data->'trading'->'marketFlow')::text AS flows
   FROM "PlayerState" WHERE "playerId"=${a.id}::uuid
 `;return row;
};
const canonicalId=(seed:string,tick:number,lane:number)=>{
 const key=hash(seed),{period,phase,delay}=publicLane(key,lane),gen=Math.floor((tick+phase-delay)/period);
 return "px-"+key.toString(36)+"-"+lane.toString(36)+"-"+(gen+1).toString(36);
};
function findThinExit(c:Awaited<ReturnType<typeof clock>>){
 const base=createMarket(c.seed,{count:c.count}).seek(c.tick),key=hash(c.seed);
 // Look for a real generated short-lived listing with a supported buy, then a
 // much thinner terminal AMM. No crafted reserves/cash are written to the DB.
 const lanes=[0,7,11,12,15,...Array.from({length:c.count},(_,i)=>i)].filter((n,i,a)=>a.indexOf(n)===i);
 for(const lane of lanes){
  if(lane>=c.count||publicLane(key,lane).period>3000)continue;
  const id=canonicalId(c.seed,c.tick,lane),coin=base.coin(id);
  if(!coin||coin.liquidity<20||coin.price<=0)continue;
  const amount=Math.floor(Math.min(475,coin.liquidity*.22)*100)/100;
  const end=coin.listedUntil-EPOCH;
  if(amount<5||end<=c.tick)continue;
  try {
   const trial=applyTrade(initialTradeAccount(),{id:"survey-buy",coinId:id,side:"buy",amount,revision:0},coin,EPOCH+c.tick);
   const qty=trial.positions[0]?.quantity;if(!qty)continue;
   const terminal=createMarket(c.seed,{count:c.count}).setPlayerFlow(trial.marketFlow).seek(end).coin(id);
   if(!terminal||qty*terminal.price<=terminal.liquidity*.25*1.1)continue;
   const expected=quoteTrade(trial,{id:"survey-full-exit",coinId:id,side:"sell",amount:qty,revision:1},terminal,EPOCH+end);
   if(expected.cashDelta>0)return {id,amount,end};
  }catch{/* Different generated listing may be dust-only or not buyable. */}
 }
 return null;
}
describe("PostgreSQL full owned SIM liquidation beyond old liquidity cap",()=>{
 beforeAll(async()=>{
  app=await makeApp({db,origins:[origin],secureCookie:true,now:()=>now});
  for(const username of names){
   const r=await app.inject({method:"POST",url:"/api/auth/register",headers:{origin},payload:{username,password:randomBytes(20).toString("base64url")}});
   expect(r.statusCode,r.body).toBe(200);actors.push({id:r.json().user.id,cookie:String(r.headers["set-cookie"]).split(";")[0]});
  }
 });
 afterAll(async()=>{if(app)await app.close();await db.player.deleteMany({where:{username:{in:names}}});await db.$disconnect();});
 it("settles active and archived full holdings at actual finite reserves; rejects oversell/price guard and charges a concurrent retry only once",async()=>{
  let c=await clock(),example=findThinExit(c);
  // A shared disposable test DB may already have an older world clock.
  // Search another deterministic second if it has no suitable near-term exit.
  for(let i=0;!example&&i<3;i++){now+=100_000;c=await clock();example=findThinExit(c);}
  expect(example).toBeTruthy(); const target=example!;
  for(const actor of actors.slice(0,2)){
   const buy=await post(actor,{action:"trade",id:randomUUID(),coinId:target.id,side:"buy",amount:target.amount,revision:0});
   expect(buy.statusCode,buy.body).toBe(200);
   expect(buy.json<Progress>().trading.positions[0].coinId).toBe(target.id);
  }
  const persistedWorld=await db.world.findUniqueOrThrow({where:{id:"main"}});
  now=persistedWorld.startedAt.getTime()+target.end*1000;
  let cEnd=await clock();expect(cEnd.tick).toBe(target.end);

  for(let i=0;i<2;i++){
   const a=actors[i],before=await read(a),exact=await stored(a),held=before.trading.positions[0];
   const marketEngine=createMarket(cEnd.seed,{count:cEnd.count}).setStudio(before.studio).setPlayerFlow(before.trading.marketFlow).seek(cEnd.tick);
   const market=marketEngine.coin(held.coinId)!;
   expect(held.quantity*market.price).toBeGreaterThan(market.liquidity*.25);
   expect(held.quantity/market.baseReserve).toBeGreaterThan(.5);
   if(i===0)expect(cEnd.tick).toBeLessThanOrEqual(market.listedUntil-EPOCH);
   else expect(cEnd.tick).toBeGreaterThan(market.listedUntil-EPOCH);
   const time=EPOCH+cEnd.tick,order:Order={action:"trade",id:randomUUID(),coinId:held.coinId,revision:before.trading.revision,side:"sell",amount:held.quantity};
   const quote=quoteTrade(before.trading,order,{...market,impactTime:time},time);
   expect(quote.quantity).toBe(held.quantity);
   const reserveProceeds=market.quoteReserve*(held.quantity/market.baseReserve)/(1+held.quantity/market.baseReserve);
   expect(quote.amm!.flow.notional).toBeCloseTo(reserveProceeds,10);
   expect(quote.amm!.flow.notional).toBeLessThan(market.quoteReserve);
   expect(quote.gross).toBeLessThanOrEqual(reserveProceeds+1e-10);
   expect(reserveProceeds-quote.gross).toBeLessThan(.0100001);
   const feeCents=Math.ceil(Math.round(100*quote.gross)*20/10000);
   expect(quote.fee).toBe(feeCents/100);expect(quote.cashDelta).toBeGreaterThan(0);
   const oversell=await post(a,{...order,id:randomUUID(),amount:Math.round((held.quantity+.000001)*1000000)/1000000});
   expect(oversell.statusCode,oversell.body).toBe(409);expect(oversell.json().error).toBe("INSUFFICIENT_TOKENS");
   const guarded=await post(a,{...order,id:randomUUID(),limitPrice:quote.price*1.1});expect(guarded.statusCode,guarded.body).toBe(409);expect(guarded.json().error).toBe("PRICE_LIMIT");
   expect(await stored(a)).toEqual(exact);
   const [r1,r2]=await Promise.all([post(a,order),post(a,order)]);
   expect(r1.statusCode,r1.body).toBe(200);expect(r2.statusCode,r2.body).toBe(200);
   const after=r1.json<Progress>();expect(r2.json()).toEqual(after);
   expect(after.trading.positions).toEqual([]);expect(after.trading.revision).toBe(before.trading.revision+1);
   expect(after.trading.cash).toBeCloseTo(before.trading.cash+quote.cashDelta,2);
   const fill=after.trading.history[0];
   expect(fill).toMatchObject({id:order.id,coinId:held.coinId,side:"sell",amount:held.quantity,quantity:held.quantity,gross:quote.gross,fee:quote.fee,cashDelta:quote.cashDelta});
   expect(fill.amm!.flow.notional).toBeCloseTo(reserveProceeds,10);expect(fill.amm!.flow.time).toBe(time);
   expect(fill.realized).toBeCloseTo(quote.cashDelta-held.cost,2);
   const [oldNative]=await db.$queryRaw<{history:string}[]>`
       SELECT ((data->'trading'->'history')-0)::text AS history FROM "PlayerState" WHERE "playerId"=${a.id}::uuid
   `;expect(oldNative.history).toBe(exact.history);
   expect(await db.gameTradeReceipt.count({where:{playerId:a.id}})).toBe(2);
   const sealed=await stored(a);expect((await post(a,order)).statusCode).toBe(200);
   const extra=await post(a,{...order,id:randomUUID(),revision:after.trading.revision});
   expect([404,409]).toContain(extra.statusCode);expect(await stored(a)).toEqual(sealed);
   if(i===0){
    // Identical public seed and holding in the other account: owner's large
    // exit has no effect on the other's cash, lot quantity or private flow.
    const untouched=await read(actors[1]);
    expect(untouched.trading.positions[0].quantity).toBe(held.quantity);
    expect(untouched.trading.history).toHaveLength(1);
    now+=2000;cEnd=await clock();
    // The second account exercises the exact same real pool's archived quote.
   }
  }
 });
 it("rejects a genuinely quoted dust lot whose rounded net is zero, preserving all units and cash",async()=>{
  const actor=actors[2],c=await clock(),base=createMarket(c.seed,{count:c.count}).seek(c.tick);
  let target:string|undefined;
  for(let lane=0;lane<Math.min(c.count,12);lane++){
   const id=canonicalId(c.seed,c.tick,lane),market=base.coin(id);
   if(!market)continue;
   try{
    const trial=applyTrade(initialTradeAccount(),{id:"survey-dust-buy",coinId:id,side:"buy",amount:.02,revision:0},market,EPOCH+c.tick);
    const marked=createMarket(c.seed,{count:c.count}).setPlayerFlow(trial.marketFlow).seek(c.tick).coin(id)!;
    const q=trial.positions[0].quantity,proceeds=marked.quoteReserve*q/(marked.baseReserve+q);
    const grossCents=Math.floor(proceeds*100+1e-8),feeCents=Math.ceil(grossCents*20/10000);
    if(proceeds>0&&grossCents-feeCents<=0){target=id;break;}
   }catch{/* Choose another generated pool whose micro-lot can be represented. */}
  }
  expect(target).toBeTruthy();
  const buy=await post(actor,{action:"trade",id:randomUUID(),coinId:target!,side:"buy",amount:.02,revision:0});
  expect(buy.statusCode,buy.body).toBe(200);
  const before=buy.json<Progress>(),held=before.trading.positions[0],exact=await stored(actor);
  const order:Order={action:"trade",id:randomUUID(),coinId:target!,side:"sell",amount:held.quantity,revision:1};
  const mark=createMarket(c.seed,{count:c.count}).setPlayerFlow(before.trading.marketFlow).seek(c.tick).coin(target!)!;
  const proceeds=mark.quoteReserve*held.quantity/(mark.baseReserve+held.quantity);
  expect(proceeds).toBeGreaterThan(0);
  const grossCents=Math.floor(proceeds*100+1e-8);expect(grossCents-Math.ceil(grossCents*20/10000)).toBeLessThanOrEqual(0);
  const denied=await post(actor,order);expect(denied.statusCode,denied.body).toBe(400);expect(denied.json().error).toBe("TOO_SMALL");
  expect((await post(actor,{...order,allowZeroCredit:true})).statusCode).toBe(400);
  expect(await stored(actor)).toEqual(exact);
  expect((await read(actor)).trading).toEqual(before.trading);
  expect(await db.gameTradeReceipt.count({where:{playerId:actor.id}})).toBe(1);
 });

});
