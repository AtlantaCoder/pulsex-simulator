import {randomBytes,randomUUID} from "node:crypto";
import {PrismaClient} from "@prisma/client";
import {it,expect} from "vitest";
import {createMarket,EPOCH,initialTradeAccount,quoteTrade} from "../engine/src";
import {activeLaunches,hash,launchAt} from "../engine/src/world-identity";
import {makeApp} from "./src/app";
import type {Progress} from "./src/contract";
it("authenticated live NPC launch: spends all-in beyond the old liquidity threshold, keeps private receipts, full close and explicit replay mode",async()=>{
 const url=process.env.PULSE_TEST_DATABASE_URL;
 if(!url)throw Error("Explicit disposable DB required");
 const db=new PrismaClient({datasources:{db:{url}}}),origin="https://fictional-unrestricted.test";
 const names=["px9a_"+randomBytes(6).toString("hex"),"px9b_"+randomBytes(6).toString("hex")];
 let now=Date.now();
 const app=await makeApp({db,origins:[origin],secureCookie:true,now:()=>now});
 try{
  const actors=[];
  for(const username of names){
   const r=await app.inject({method:"POST",url:"/api/auth/register",headers:{origin},payload:{username,password:randomBytes(20).toString("base64url")}});
   expect(r.statusCode,r.body).toBe(200);
   actors.push({id:r.json().user.id,headers:{origin,cookie:String(r.headers["set-cookie"]).split(";")[0],"x-pulsex-actor":r.json().user.id}});
  }
  const [a,b]=actors;
  const post=(payload:object)=>app.inject({method:"POST",url:"/api/progress",headers:a.headers,payload});
  const read=async(actor:typeof a)=>(await app.inject({method:"GET",url:"/api/progress",headers:actor.headers})).json<Progress>();
  const root=await db.world.findUniqueOrThrow({where:{id:"main"}});
  now=Math.max(now,root.startedAt.getTime())+125_000;
  const c=(await app.inject({method:"GET",url:"/api/market"})).json<{seed:string,tick:number,count:number}>();
  const engine=createMarket(c.seed,{count:c.count,npcLaunches:true}).seek(c.tick),old=await read(a),other=await read(b);
  const target=activeLaunches(hash(c.seed),c.tick).map(n=>engine.coin(n.id)!).filter(x=>x&&x.liquidity<1000&&x.price>0)
    .find(x=>{try {const q=quoteTrade(initialTradeAccount(),{id:"survey",revision:0,coinId:x.id,side:"buy",amount:500},x,EPOCH+c.tick);return q.cashDelta<-499&&q.amm!.flow.factor>1.5;}catch{return false;}});
  expect(target).toBeTruthy();
  const id=target!.id,ask={action:"trade",id:randomUUID(),revision:0,coinId:id,side:"buy",amount:old.trading.cash};
  expect(ask.amount).toBeGreaterThan(target!.liquidity*.25);
  const future=launchAt(hash(c.seed),Math.floor(c.tick/3)+100).id;
  expect((await post({...ask,id:randomUUID(),coinId:future})).statusCode).toBe(404);
  expect((await post({...ask,id:randomUUID(),amount:ask.amount+.01})).statusCode).toBe(409);
  expect((await post({...ask,price:.00001})).statusCode).toBe(400);
  const rs=await Promise.all([post(ask),post(ask)]);
  for(const r of rs)expect(r.statusCode,r.body).toBe(200);
  expect(rs[0].json()).toEqual(rs[1].json());
  const saved=rs[0].json<Progress>(),fill=saved.trading.history[0];
  expect(saved.trading.revision).toBe(1);expect(saved.trading.cash).toBeLessThan(1);
  expect(fill.amm!.flow.factor).toBeGreaterThan(1.5);
  expect(await read(b)).toEqual(other);
  expect(await db.gameTradeReceipt.count({where:{playerId:a.id}})).toBe(1);
  expect(engine.setPlayerFlow(saved.trading.marketFlow).coin(id)?.price).toBeCloseTo(target!.price*fill.amm!.flow.factor**2,10);
  const replay={action:"saveReplay",label:"Registry version",seed:c.seed,tick:c.tick,model:"crowd-5"};
  expect((await post(replay)).statusCode).toBe(200);
  expect((await post({...replay,npcLaunches:true})).statusCode).toBe(200);
  expect((await post({...replay,npcLaunches:true})).statusCode).toBe(200);
  expect((await post({...replay,npcLaunches:true,model:"crowd-4"})).statusCode).toBe(400);
  const before=await read(a);
  expect(before.replays).toHaveLength(2);expect(before.replays[0]).not.toHaveProperty("npcLaunches");expect(before.replays[1].npcLaunches).toBe(true);
  const sell={action:"trade",id:randomUUID(),revision:1,coinId:id,side:"sell",amount:before.trading.positions[0].quantity};
  expect((await post({...sell,id:randomUUID(),amount:sell.amount+1})).statusCode).toBe(409);
  const closed=await post(sell);expect(closed.statusCode,closed.body).toBe(200);
  const ledger=closed.json<Progress>().trading;
  expect(ledger.positions).toEqual([]);expect(ledger.revision).toBe(2);expect(ledger.cash).toBeLessThanOrEqual(500);
  expect(Math.round(ledger.cash*100)).toBe(50000+Math.round(ledger.realized*100));
  expect(ledger.history[1]).toEqual(fill);
  expect((await post(sell)).json<Progress>().trading).toEqual(ledger);expect(await read(b)).toEqual(other);
  expect(await db.gameTradeReceipt.count({where:{playerId:a.id}})).toBe(2);
 }finally{
  await app.close();await db.player.deleteMany({where:{username:{in:names}}});await db.$disconnect();
 }
});
