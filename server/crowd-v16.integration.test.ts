import { randomBytes, randomUUID } from "node:crypto";
import { once } from "node:events";
import type { FastifyInstance } from "fastify";
import { Prisma, PrismaClient } from "@prisma/client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import WebSocket from "ws";
import { createMarket,EPOCH, NPC_ROSTER_SIZE, CURRENT_TRADE_MODEL, applyTrade, MAX_HISTORY } from "../engine/src";
import { publicLane,hash } from "../engine/src/world-identity.js";
import type { Progress,Mutation } from "./src/contract.js";
import { makeApp } from "./src/app.js";
import { activeWorld,LIVE_COUNT } from "./src/world.js";
import { changeProgress } from "./src/progress.js";
import oldRelease from "./fixtures/v15-authenticated-crowd.json";

const url=process.env.PULSE_TEST_DATABASE_URL;
if (!url) throw Error("Set PULSE_TEST_DATABASE_URL to an explicitly selected disposable PostgreSQL database");
const db=new PrismaClient({datasources:{db:{url}}});
const origin="https://large-crowd.test",names=["lc_a_","lc_b_"].map(s=>s+randomBytes(6).toString("hex"));
type Actor={id:string,cookie:string}; const actors:Actor[]=[];
let now=Date.now(), app:FastifyInstance,wsUrl:string;
const post=(a:Actor,body:object,extra:Record<string,string>={})=>app.inject({method:"POST",url:"/api/progress",headers:{origin,cookie:a.cookie,"x-pulsex-actor":a.id,...extra},payload:body});
const read=async(a:Actor)=>(await app.inject({method:"GET",url:"/api/progress",headers:{cookie:a.cookie}})).json<Progress>();
const clock=async()=> (await app.inject({method:"GET",url:"/api/market"})).json<{seed:string,tick:number,count:number,revision:number}>();
const stored=async (a:Actor)=>{
  const [rec]=await db.$queryRaw<{data:string;studio:string;trading:string;history:string;flows:string}[]>`
    SELECT data::text, (data->'studio')::text AS studio, (data->'trading')::text AS trading,
      (data->'trading'->'history')::text AS history,(data->'trading'->'marketFlow')::text AS flows
    FROM "PlayerState" WHERE "playerId"=${a.id}::uuid
  `;return rec;
};
const canonicalId=(seed:string,tick:number,lane=0)=>{
  const key=hash(seed),{period,phase,delay}=publicLane(key,lane),gen=Math.floor((tick+phase-delay)/period);
  return "px-"+key.toString(36)+"-"+lane.toString(36)+"-"+(gen+1).toString(36);
};
describe("PostgreSQL v1.6 large crowd and v1.5 ledger continuity",()=>{
  beforeAll(async()=>{
    app=await makeApp({db,origins:[origin],secureCookie:true,now:()=>now,distDir:"/__pulsex_test_no_assets__"});
    wsUrl=(await app.listen({host:"127.0.0.1",port:0})).replace("http:","ws:")+"/ws";
    for (const username of names) {
      const r=await app.inject({method:"POST",url:"/api/auth/register",headers:{origin},payload:{username,password:randomBytes(20).toString("base64url")}});
      expect(r.statusCode,r.body).toBe(200);
      actors.push({id:r.json().user.id,cookie:String(r.headers["set-cookie"]).split(";")[0]});
    }
    now+=33000;
  });
  afterAll(async()=>{if(app)await app.close();await db.player.deleteMany({where:{username:{in:names}}});await db.$disconnect();});
  it("preserves exact sealed v1.5 JSONB receipts through old retries, disjoint concurrent writes and one new current-model settlement",async()=>{
    const [a]=actors,before=await read(a),legacy=oldRelease.studio.coins[0],oldPost=oldRelease.studio.posts[0],oldWave=oldRelease.studio.attention![0];
    const replay={id:"old-replay-v15",seed:oldRelease.seed,tick:oldRelease.tick,label:"Original crowd replay"};
    const prior={...before,studio:oldRelease.studio,trading:oldRelease.account,replays:[replay]};
    await db.playerState.update({where:{playerId:a.id},data:{data:prior as unknown as Prisma.InputJsonValue}});
    await db.gameTradeReceipt.createMany({data:oldRelease.account.history.map(f=>({playerId:a.id,orderId:f.id,intent:{coinId:f.coinId,side:f.side,amount:f.amount,revision:f.revision-1,limitPrice:null}}))});
    const exact=await stored(a),historicalReceipts=await db.gameTradeReceipt.findMany({where:{playerId:a.id},orderBy:{orderId:"asc"}});
    const oldOrder=oldRelease.account.history[0];
    const retry=await post(a,{action:"trade",id:oldOrder.id,coinId:oldOrder.coinId,side:oldOrder.side,amount:oldOrder.amount,revision:oldOrder.revision-1});
    expect(retry.statusCode,retry.body).toBe(200);
    expect((await post(a,{action:"createToken",requestId:legacy.requestId,name:legacy.name,ticker:legacy.ticker,description:legacy.description,theme:legacy.theme})).statusCode).toBe(200);
    expect((await post(a,{action:"publishNews",requestId:oldPost.requestId,coinId:oldPost.coinId,title:oldPost.title,body:oldPost.body,kind:oldPost.kind})).statusCode).toBe(200);
    expect((await post(a,{action:"pump",requestId:oldWave.requestId,coinId:oldWave.coinId})).statusCode).toBe(200);
    expect(await stored(a)).toEqual(exact);
    const restored=await read(a);expect(restored.trading.cash).toBe(oldRelease.account.cash);
    expect(restored.trading.positions).toEqual(oldRelease.account.positions);
    expect(restored.trading.history.map(f=>f.id)).toEqual(oldRelease.account.history.map(f=>f.id));
    expect(restored.trading.history.every(f=>f.amm?.flow.model==="crowd-2")).toBe(true);
    expect(restored.studio).toEqual(oldRelease.studio);expect(restored.replays).toEqual([replay]);

    // Old replay data is read exactly on its historical tape. New engine marks
    // positions with the same canonical listing identity but does not execute
    // legacy personal pool changes as if they were fresh orders.
    const historical=createMarket(oldRelease.seed,{count:oldRelease.count,model:"crowd-2"}).setStudio(restored.studio).setPlayerFlow(restored.trading.marketFlow).seek(oldRelease.tick);
    expect(historical.detail(legacy.id)?.participants).toHaveLength(72);
    expect(historical.fills(legacy.id,EPOCH,EPOCH+oldRelease.tick+1).some(f=>f.orderId===oldOrder.id)).toBe(true);
    const quoteTick=oldRelease.tick+33,legacyWorld=activeWorld(oldRelease.seed,new Date(now-quoteTick*1000),()=>now);
    const expected=createMarket(oldRelease.seed,{count:LIVE_COUNT}).setStudio(restored.studio).setPlayerFlow(restored.trading.marketFlow).seek(quoteTick);
    const unflowed=createMarket(oldRelease.seed,{count:LIVE_COUNT}).setStudio(restored.studio).seek(quoteTick);
    expect(expected.detail(legacy.id)?.participants).toHaveLength(NPC_ROSTER_SIZE);
    expect(expected.fills(legacy.id,EPOCH,EPOCH+quoteTick+1).some(f=>f.orderId===oldOrder.id)).toBe(false);
    expect(expected.coin(legacy.id)?.price).toBe(unflowed.coin(legacy.id)?.price);
    const mark=legacyWorld.personalQuote(legacy.id,restored.trading.marketFlow??[],restored.studio).market!;
    expect(mark.price).toBe(expected.coin(legacy.id)!.price);
    const c=await clock(),observable=canonicalId(c.seed,c.tick);
    const order:Extract<Mutation,{action:"trade"}>={action:"trade",id:randomUUID(),coinId:legacy.id,side:"buy",amount:5,revision:restored.trading.revision};
    const legacyReplay={action:"saveReplay",seed:replay.seed,tick:replay.tick,label:replay.label};
    const [t1,t2,note,study,previous,prevExplicit,current]=await Promise.all([
      changeProgress(db,a.id,order,legacyWorld),changeProgress(db,a.id,order,legacyWorld),
      post(a,{action:"note",coinId:observable,text:"Concurrent observation"}),post(a,{action:"study",coinId:observable}),
      post(a,legacyReplay),post(a,{...legacyReplay,model:"crowd-2"}),post(a,{...legacyReplay,model:"crowd-3"}),
    ]);
    expect(t1.trading.revision).toBe(restored.trading.revision+1);expect(t2.trading).toEqual(t1.trading);
    expect([note.statusCode,study.statusCode,previous.statusCode,prevExplicit.statusCode,current.statusCode]).toEqual([200,200,200,200,200]);
    const saved=await read(a);expect(saved.trading.cash).toBe(restored.trading.cash+saved.trading.history[0].cashDelta);
    expect(saved.trading.history[0]).toMatchObject({id:order.id,coinId:legacy.id,amm:{flow:{model:CURRENT_TRADE_MODEL}}});
    expect(saved.trading.history[0].referencePrice).toBeCloseTo(mark.price,10);
    expect(saved.trading.history.slice(1)).toEqual(restored.trading.history);
    expect(saved.trading.positions[0].coinId).toBe(legacy.id);
    expect(saved.trading.positions[0].quantity).toBeCloseTo(restored.trading.positions[0].quantity+saved.trading.history[0].quantity,6);
    expect(saved.studied).toContain(observable);expect(saved.notes[observable]).toBe("Concurrent observation");
    expect(saved.replays).toHaveLength(2);expect(saved.replays[0]).toEqual(replay);
    expect(saved.replays[1]).toMatchObject({model:"crowd-3",label:replay.label,seed:replay.seed,tick:replay.tick});
    expect((await post(a,{...legacyReplay,model:"crowd-evil"})).statusCode).toBe(400);
    const [native]=await db.$queryRaw<{history:string;flows:string;studio:string}[]>`
      SELECT ((data->'trading'->'history')-0)::text AS history,
        ((data->'trading'->'marketFlow')-(jsonb_array_length(data->'trading'->'marketFlow')-1))::text AS flows,
        (data->'studio')::text AS studio FROM "PlayerState" WHERE "playerId"=${a.id}::uuid
    `;
    expect(native).toEqual({history:exact.history,flows:exact.flows,studio:exact.studio});
    const receipts=await db.gameTradeReceipt.findMany({where:{playerId:a.id},orderBy:{orderId:"asc"}});
    expect(receipts.filter(x=>x.orderId!==order.id)).toEqual(historicalReceipts);expect(receipts).toHaveLength(3);
    const after=await stored(a);expect((await post(a,order)).statusCode).toBe(200);expect(await stored(a)).toEqual(after);
  });
  it("keeps the original crowd-2 receipt idempotent after one real PostgreSQL order rolls it out of visible history",async()=>{
    const [a]=actors,prior=await read(a),id=oldRelease.studio.coins[0].id,oldest=oldRelease.account.history.at(-1)!;
    const quoteTick=oldRelease.tick+33,legacyWorld=activeWorld(oldRelease.seed,new Date(now-quoteTick*1000),()=>now);
    const local=createMarket(oldRelease.seed,{count:LIVE_COUNT}).setStudio(prior.studio).seek(quoteTick);
    let account=prior.trading;
    const inserts:Prisma.GameTradeReceiptCreateManyInput[]=[];
    // Create a genuine, logically valid full retained-history fixture without
    // issuing 97 HTTP requests solely to reach the storage boundary.
    while(account.revision<MAX_HISTORY){
      const o={id:randomUUID(),coinId:id,side:"buy" as const,amount:1,revision:account.revision};
      const market=local.setPlayerFlow(account.marketFlow).coin(id)!;
      account=applyTrade(account,o,market,EPOCH+quoteTick);
      inserts.push({playerId:a.id,orderId:o.id,intent:{coinId:id,side:o.side,amount:o.amount,revision:o.revision,limitPrice:null}});
    }
    await db.playerState.update({where:{playerId:a.id},data:{data:{...prior,trading:account} as unknown as Prisma.InputJsonValue}});
    await db.gameTradeReceipt.createMany({data:inserts});
    expect((await read(a)).trading.history.at(-1)?.id).toBe(oldest.id);
    const [retained]=await db.$queryRaw<{history:string}[]>`
      SELECT ((data->'trading'->'history')-(jsonb_array_length(data->'trading'->'history')-1))::text AS history
      FROM "PlayerState" WHERE "playerId"=${a.id}::uuid
    `;
    const order:Extract<Mutation,{action:"trade"}>={action:"trade",id:randomUUID(),coinId:id,side:"buy",amount:1,revision:account.revision};
    const settled=await changeProgress(db,a.id,order,legacyWorld);
    expect(settled.trading.revision).toBe(MAX_HISTORY+1);expect(settled.trading.history).toHaveLength(MAX_HISTORY);
    expect(settled.trading.history.some(f=>f.id===oldest.id)).toBe(false);expect(settled.trading.marketFlow?.some(f=>f.id===oldest.id)).toBe(true);
    const [native]=await db.$queryRaw<{history:string}[]>`
      SELECT ((data->'trading'->'history')-0)::text AS history FROM "PlayerState" WHERE "playerId"=${a.id}::uuid
    `;
    expect(native).toEqual(retained);
    const exact=await stored(a);
    const retry={action:"trade",id:oldest.id,coinId:id,side:oldest.side,amount:oldest.amount,revision:oldest.revision-1};
    expect((await post(a,retry)).statusCode).toBe(200);
    expect((await post(a,{...retry,amount:oldest.amount+1})).statusCode).toBe(409);
    expect(await stored(a)).toEqual(exact);
    expect(await db.gameTradeReceipt.count({where:{playerId:a.id}})).toBe(MAX_HISTORY+1);
  });
  it("serves only clock frames for a 40,320-NPC market, generates actual finite funded rosters in the private owner projection, and settles orders without leaking it",async()=>{
    const [a,b]=actors;
    const c=await clock(),before=await read(b);
    expect(c.count).toBe(120);expect(NPC_ROSTER_SIZE).toBe(336);expect(c.count*NPC_ROSTER_SIZE).toBe(40320);
    const minted=await post(b,{action:"createToken",requestId:randomUUID(),name:"Oasis Coral",ticker:"CRV16",description:"A wholly fictional ocean creature.",theme:"animals"});
    expect(minted.statusCode,minted.body).toBe(200);
    const coin=minted.json<Progress>().studio.coins[0];
    const wave=await post(b,{action:"pump",requestId:randomUUID(),coinId:coin.id});expect(wave.statusCode,wave.body).toBe(200);
    const account=wave.json<Progress>(),event=account.studio.attention![0];
    expect(account.trading).toEqual(before.trading);expect(CURRENT_TRADE_MODEL).toBe("crowd-5");
    expect((await post(a,{action:"pump",requestId:randomUUID(),coinId:coin.id})).statusCode).toBe(404);
    for(const bad of [{cash:1000},{marketModel:"crowd-2"},{quoteReserve:99},{price:99},{npcId:"forged"}])
      expect((await post(b,{action:"trade",id:randomUUID(),coinId:coin.id,revision:0,side:"buy",amount:5,...bad})).statusCode).toBe(400);
    const e=createMarket(c.seed,{count:c.count}).setStudio(account.studio).seek(c.tick);
    const delivery=e.newsById("launch:"+coin.id)?.delivery;expect(delivery).toMatchObject({pools:121,recipients:121*336,scope:"sandbox"});
    const ids=[coin.id,...Array.from({length:3},(_,lane)=>canonicalId(c.seed,c.tick,lane))];
    for(const id of ids){
      const p=e.detail(id)!.participants;
      expect(p).toHaveLength(336);expect(new Set(p.map(n=>n.id)).size).toBe(336);
      expect(p.every(n=>[n.initialCash,n.initialTokens,n.cash,n.tokens].every(x=>Number.isFinite(x)&&x>=0)&&n.initialCash+n.initialTokens>0)).toBe(true);
      expect(p.every(n=>n.awareNews?.some(x=>x.id===event.id))).toBe(true);
    }

    // Exercise the real transport; neither authenticated nor anonymous clients
    // receive giant rosters, private IDs, or mutation payloads through /ws.
    const sockets=[new WebSocket(wsUrl,{origin}),new WebSocket(wsUrl,{origin,headers:{cookie:b.cookie}})];
    try {
      const first=await Promise.all(sockets.map(s=>once(s,"message")));
      for(const [raw] of first){
        expect(Buffer.byteLength(String(raw))).toBeLessThan(256);
        expect(JSON.parse(String(raw))).toEqual({type:"snapshot",...c});
        expect(String(raw)).not.toContain(coin.id);expect(String(raw)).not.toContain(event.id);
      }
      const next=await Promise.all(sockets.map(s=>once(s,"message")));
      for(const [raw] of next){expect(Buffer.byteLength(String(raw))).toBeLessThan(256);expect(JSON.parse(String(raw))).toEqual({type:"tick",...c});}
    } finally {for(const s of sockets)s.terminate();}

    const durations:number[]=[];let current=account;
    for(let i=0;i<8;i++){
      now+=1000;
      const start=performance.now();
      const quoteEngine=createMarket(c.seed,{count:c.count}).setStudio(current.studio).setPlayerFlow(current.trading.marketFlow).seek((await clock()).tick);
      const mark=quoteEngine.coin(coin.id)!;
      const trade=await post(b,{action:"trade",id:randomUUID(),coinId:coin.id,revision:current.trading.revision,side:"buy",amount:1});
      durations.push(performance.now()-start);expect(trade.statusCode,trade.body).toBe(200);
      current=trade.json<Progress>();expect(current.trading.history[0].referencePrice).toBeCloseTo(mark.price,10);
      expect(current.trading.history[0].amm?.flow.model).toBe(CURRENT_TRADE_MODEL);
    }
    expect(current.trading.revision).toBe(8);expect(current.trading.cash).toBeCloseTo(492,2);
    expect((await read(a)).studio.coins.some(x=>x.id===coin.id)).toBe(false);
    expect((await app.inject({method:"GET",url:"/api/market"})).body).not.toContain(event.id);
    console.info("v1.6 authenticated clock + one-pool client reference + PostgreSQL settlement (8 samples ms):",durations.map(x=>Math.round(x)).join(","));
  });
});
