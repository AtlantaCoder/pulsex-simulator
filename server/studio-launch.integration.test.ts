import { randomBytes, randomUUID } from "node:crypto";
import type { FastifyInstance } from "fastify";
import { Prisma, PrismaClient } from "@prisma/client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createMarket, EPOCH, NPC_ROSTER_SIZE } from "../engine/src";
import { publicLane, hash } from "../engine/src/world-identity.js";
import type { Progress } from "./src/contract.js";
import { makeApp } from "./src/app.js";
import oldRelease from "./fixtures/v141-authenticated-launch.json";

const url=process.env.PULSE_TEST_DATABASE_URL;
if (!url) throw Error("Set PULSE_TEST_DATABASE_URL to an explicitly selected disposable PostgreSQL database");
const db=new PrismaClient({datasources:{db:{url}}});
const origin="https://private-launch.test";
const names=["lca_","lcb_"].map(s=>s+randomBytes(6).toString("hex"));
type Actor={id:string,cookie:string}; const actors:Actor[]=[];
let now=Date.now(), app:FastifyInstance;
const payload=()=>({action:"createToken",requestId:randomUUID(),name:"Oasis Coral",ticker:"OASCR",description:"A wholly fictional desert creature.",theme:"nature"});
const post=(a:Actor,body:object,extra:Record<string,string>={})=>app.inject({method:"POST",url:"/api/progress",headers:{origin,cookie:a.cookie,"x-pulsex-actor":a.id,...extra},payload:body});
const read=async(a:Actor)=>(await app.inject({method:"GET",url:"/api/progress",headers:{cookie:a.cookie}})).json<Progress>();
const clock=async()=> (await app.inject({method:"GET",url:"/api/market"})).json<{seed:string,tick:number,count:number}>();
const stored=async (a:Actor)=>{
  const [rec]=await db.$queryRaw<{data:string}[]>`SELECT data::text FROM "PlayerState" WHERE "playerId"=${a.id}::uuid`;
  return rec.data;
};
const gameStored=async(a:Actor)=>{
  const [rec]=await db.$queryRaw<{data:string}[]>`SELECT (data-'studio')::text AS data FROM "PlayerState" WHERE "playerId"=${a.id}::uuid`;
  return rec.data;
};
const canonicalId=(seed:string,tick:number,lane=0)=>{
  const key=hash(seed),{period,phase,delay}=publicLane(key,lane),gen=Math.floor((tick+phase-delay)/period);
  return "px-"+key.toString(36)+"-"+lane.toString(36)+"-"+(gen+1).toString(36);
};
describe("PostgreSQL automatic private launch bulletin",()=>{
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
  it("stamps one listing and one derived launch notification at the commit tick, immediately reaching only that account's fictional NPCs",async()=>{
    const [a,b]=actors, intent=payload(),c=await clock(),before=await read(a),otherBefore=await read(b);
    const earlier=await gameStored(a);
    for(const bad of [{broadcastLaunch:true},{broadcastLaunch:false},{broadcast:true},{delivery:{scope:"sandbox",at:0,recipients:100000}},{launchId:"launch:spoof"},{createdTick:-7},{seed:"other-world"},{owner:b.id},{guestGrant:{id:"studio-owner-1000",cents:100000,afterRevision:0}}])
      expect((await post(a,{...intent,...bad})).statusCode).toBe(400);
    expect((await post(a,intent,{"x-pulsex-actor":b.id})).statusCode).toBe(409);
    expect((await post(a,intent,{origin:"https://other.invalid"})).statusCode).toBe(403);
    const [one,two]=await Promise.all([post(a,intent),post(a,intent)]);
    expect(one.statusCode,one.body).toBe(200);expect(two.statusCode,two.body).toBe(200);
    const saved=one.json<Progress>();expect(two.json()).toEqual(saved);
    expect(saved.studio.coins).toHaveLength(1);expect(saved.studio.posts).toEqual([]);
    const coin=saved.studio.coins[0];expect(coin).toMatchObject({broadcastLaunch:true,seed:c.seed,createdTick:c.tick,requestId:intent.requestId});
    expect(await gameStored(a)).toBe(earlier);expect(saved.trading).toEqual(before.trading);
    expect(await db.gameTradeReceipt.count({where:{playerId:a.id}})).toBe(0);
    expect(await read(b)).toEqual(otherBefore);
    const branch=createMarket(c.seed,{count:c.count}).setStudio(saved.studio).seek(c.tick);
    const baseline=createMarket(c.seed,{count:c.count}).setStudio(before.studio).seek(c.tick);
    const launchId="launch:"+coin.id,time=EPOCH+c.tick;
    const news=branch.newsById(launchId)!;
    expect(news).toMatchObject({id:launchId,time,fictional:true,coinIds:[coin.id],delivery:{scope:"sandbox",at:time,pools:c.count+1,recipients:(c.count+1)*NPC_ROSTER_SIZE}});
    for(const id of [coin.id,canonicalId(c.seed,c.tick,0),canonicalId(c.seed,c.tick,1)]){
      const detail=branch.detail(id)!;
      expect(detail.participants).toHaveLength(NPC_ROSTER_SIZE);
      expect(detail.participants.every(x=>x.awareNews?.some(n=>n.id===launchId&&n.time===time))).toBe(true);
      expect(detail.news.filter(x=>x.id===launchId)).toHaveLength(1);
      if(id!==coin.id){
        expect(detail.coin.price).toBe(baseline.coin(id)!.price);
        expect(detail.fills).toEqual(baseline.detail(id)!.fills);
      }
    }
    expect(baseline.newsById(launchId)).toBeNull();
    expect((await app.inject({method:"GET",url:"/api/market"})).body).not.toContain(coin.id);
    expect((await post(b,{action:"trade",id:randomUUID(),coinId:coin.id,revision:0,side:"buy",amount:5})).statusCode).toBe(404);
    const exact=await stored(a);
    now+=13_000;
    expect((await post(a,intent)).statusCode).toBe(200);expect(await stored(a)).toBe(exact);
    expect((await post(a,{...intent,description:"Different intent."})).statusCode).toBe(409);
    const next=await post(a,{action:"trade",id:randomUUID(),coinId:coin.id,revision:0,side:"buy",amount:5});
    expect(next.statusCode,next.body).toBe(200);
    expect(next.json<Progress>().trading.cash).toBe(495);
  });
  it("preserves a real prior-release authenticated balance and unmarked launch byte-for-byte, with no new marker on retry",async()=>{
    const b=actors[1],before=await read(b),legacy=oldRelease.studio.coins[0];
    const prior={...before,studio:oldRelease.studio,trading:oldRelease.account};
    await db.playerState.update({where:{playerId:b.id},data:{data:prior as unknown as Prisma.InputJsonValue}});
    await db.gameTradeReceipt.createMany({data:oldRelease.account.history.map(f=>({playerId:b.id,orderId:f.id,intent:{coinId:f.coinId,side:f.side,amount:f.amount,revision:f.revision-1,limitPrice:null}}))});
    const exact=await stored(b),ledger=await gameStored(b);
    const receipts=await db.gameTradeReceipt.findMany({where:{playerId:b.id},orderBy:{orderId:"asc"}});
    const oldOrder={action:"createToken",requestId:legacy.requestId,name:legacy.name,ticker:legacy.ticker,description:legacy.description,theme:legacy.theme};
    const retried=await post(b,oldOrder);expect(retried.statusCode,retried.body).toBe(200);
    expect(retried.json<Progress>().studio.coins[0]).toEqual(legacy);
    expect(await stored(b)).toBe(exact);
    const legacyEngine=createMarket(oldRelease.seed,{count:oldRelease.count}).setStudio(retried.json<Progress>().studio).seek(oldRelease.tick);
    expect(legacyEngine.newsById("launch:"+legacy.id)?.delivery).toBeUndefined();
    const minted=await post(b,{...payload(),ticker:"OASOLD"});expect(minted.statusCode,minted.body).toBe(200);
    expect(minted.json<Progress>().studio.coins[0]).toEqual(legacy);
    expect(minted.json<Progress>().studio.coins[1].broadcastLaunch).toBe(true);
    expect(minted.json<Progress>().studio.posts).toEqual(oldRelease.studio.posts);
    expect(await gameStored(b)).toBe(ledger);
    expect(await db.gameTradeReceipt.findMany({where:{playerId:b.id},orderBy:{orderId:"asc"}})).toEqual(receipts);
    const corrupted={...minted.json<Progress>(),studio:{...minted.json<Progress>().studio,coins:[legacy,{...minted.json<Progress>().studio.coins[1],broadcastLaunch:false}]}};
    await db.playerState.update({where:{playerId:b.id},data:{data:corrupted as unknown as Prisma.InputJsonValue}});
    const damaged=await stored(b);
    expect((await post(b,payload())).statusCode).toBe(503);
    expect(await stored(b)).toBe(damaged);
  });
});
