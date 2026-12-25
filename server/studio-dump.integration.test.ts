import { randomBytes, randomUUID } from "node:crypto";
import type { FastifyInstance } from "fastify";
import { Prisma, PrismaClient } from "@prisma/client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createMarket,EPOCH,STUDIO_ATTENTION_COOLDOWN,STUDIO_MAX_ATTENTION,CURRENT_TRADE_MODEL,NPC_ROSTER_SIZE } from "../engine/src";
import { publicLane,hash } from "../engine/src/world-identity.js";
import type { Progress,Mutation } from "./src/contract.js";
import { makeApp } from "./src/app.js";
import { activeWorld,LIVE_COUNT } from "./src/world.js";
import { changeProgress } from "./src/progress.js";
import oldRelease from "./fixtures/v16-authenticated-dump.json";

const url=process.env.PULSE_TEST_DATABASE_URL;
if (!url) throw Error("Set PULSE_TEST_DATABASE_URL to an explicitly selected disposable PostgreSQL database");
const db=new PrismaClient({datasources:{db:{url}}});
const origin="https://private-stress.test",names=["dpa_","dpb_"].map(s=>s+randomBytes(6).toString("hex"));
type Actor={id:string,cookie:string}; const actors:Actor[]=[];
let now=Date.now(), app:FastifyInstance, coinId:string, oldDump:ReturnType<typeof scenario>, dumpedAt:number;
const scenario=(coinId:string,action:"pump"|"dump"="dump")=>({action,requestId:randomUUID(),coinId});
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
const gameStored=async(a:Actor)=>{
  const [rec]=await db.$queryRaw<{data:string}[]>`SELECT (data-'studio')::text AS data FROM "PlayerState" WHERE "playerId"=${a.id}::uuid`;return rec.data;
};
const canonicalId=(seed:string,tick:number,lane=0)=>{
  const key=hash(seed),{period,phase,delay}=publicLane(key,lane),gen=Math.floor((tick+phase-delay)/period);
  return "px-"+key.toString(36)+"-"+lane.toString(36)+"-"+(gen+1).toString(36);
};
const project=(c:Awaited<ReturnType<typeof clock>>,p:Progress)=>createMarket(c.seed,{count:c.count}).setStudio(p.studio).setPlayerFlow(p.trading.marketFlow).seek(c.tick);

describe("PostgreSQL private negative-risk scenario and prior pump continuity",()=>{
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
  it("uses only server-authoritative stress intent, denies both crossed direction and unauthorized listing access, changes actual future virtual executions without granting funds",async()=>{
    const [a,b]=actors;
    const created=await post(b,{action:"createToken",requestId:randomUUID(),name:"Oasis Coral",ticker:"OASDMP",description:"A wholly fictional ocean creature.",theme:"animals"});
    expect(created.statusCode,created.body).toBe(200);
    coinId=created.json<Progress>().studio.coins[0].id;
    now+=97_000;
    const priorPump=scenario(coinId,"pump");const pump=await post(b,priorPump);
    expect(pump.statusCode,pump.body).toBe(200);
    expect(pump.json<Progress>().studio.attention![0]).not.toHaveProperty("kind");
    expect((await post(b,{...priorPump,action:"dump"})).statusCode).toBe(409);
    const during=await post(b,scenario(coinId));expect(during.statusCode,during.body).toBe(429);expect(during.json().error).toBe("STUDIO_COOLDOWN");
    now+=STUDIO_ATTENTION_COOLDOWN*1000;
    const c=await clock(),before=await read(b),otherBefore=await read(a),exactBefore=await gameStored(b);
    oldDump=scenario(coinId);dumpedAt=c.tick;
    for(const bad of [{seed:"other-world"},{createdTick:-7},{id:"sw-attack"},{amount:1000},{cash:1000},{price:0.01},{duration:600},
      {kind:"dump"},{kind:"pump"},{direction:"sell"},{recipientIds:["real"]},{scope:"global"},{guestGrant:{id:"studio-owner-1000",cents:100000,afterRevision:0}}])
      expect((await post(b,{...oldDump,...bad})).statusCode).toBe(400);
    expect((await post(b,oldDump,{"x-pulsex-actor":a.id})).statusCode).toBe(409);
    expect((await post(b,oldDump,{origin:"https://other.invalid"})).statusCode).toBe(403);
    expect((await post(a,oldDump)).statusCode).toBe(404);
    expect((await post(b,scenario(canonicalId(c.seed,c.tick,c.count)))).statusCode).toBe(404);
    const [one,two]=await Promise.all([post(b,oldDump),post(b,oldDump)]);
    expect(one.statusCode,one.body).toBe(200);expect(two.statusCode,two.body).toBe(200);
    const saved=one.json<Progress>();expect(two.json()).toEqual(saved);expect(saved.studio.attention).toHaveLength(2);
    const stress=saved.studio.attention![1];expect(stress).toMatchObject({kind:"dump",seed:c.seed,createdTick:c.tick,requestId:oldDump.requestId,coinId});
    expect(stress.id).toMatch(/^sw-[a-f0-9-]{36}$/);
    expect(saved.studio.attention![0]).toEqual(before.studio.attention![0]);
    expect(saved.studio.coins).toEqual(before.studio.coins);expect(saved.studio.posts).toEqual(before.studio.posts);
    expect(await gameStored(b)).toBe(exactBefore);expect(saved.trading).toEqual(before.trading);
    expect(await db.gameTradeReceipt.count({where:{playerId:b.id}})).toBe(0);
    expect(await read(a)).toEqual(otherBefore);
    const raw=await stored(b);
    expect((await post(b,{...oldDump,action:"pump"})).statusCode).toBe(409);
    expect((await post(b,scenario(coinId,"pump"))).statusCode).toBe(429);
    expect((await post(b,oldDump)).statusCode).toBe(200);
    expect(await stored(b)).toEqual(raw);
    const branch=project(c,saved),baseline=project(c,before),outside=project(c,otherBefore),t=EPOCH+c.tick;
    expect(branch.newsById(stress.id)).toMatchObject({id:stress.id,time:t,fictional:true,coinIds:[coinId],scenarioKind:"risk-wave"});
    expect(branch.coin(coinId)?.interestWave).toMatchObject({id:stress.id,kind:"dump"});
    expect(outside.newsById(stress.id)).toBeNull();
    expect((await app.inject({method:"GET",url:"/api/market"})).body).not.toContain(stress.id);
    // The scenario stamp itself changes awareness only, never a settled tape.
    expect(branch.coin(coinId)?.price).toBe(baseline.coin(coinId)?.price);
    expect(branch.detail(coinId)?.fills).toEqual(baseline.detail(coinId)?.fills);
    expect(branch.seek(c.tick-1).newsById(stress.id)).toBeNull();
    now+=78_000;const future=await clock(),changed=project(future,saved),old=project(future,before);
    const fills=changed.fills(coinId,t+1,EPOCH+future.tick+1),ordinary=old.fills(coinId,t+1,EPOCH+future.tick+1);
    expect(fills.some(f=>f.source==="npc"&&f.studioNewsId===stress.id&&f.notional>0&&f.quantity>0)).toBe(true);
    const tape=(xs:typeof fills)=>xs.map(f=>[f.time,f.side,f.quantity,f.notional,f.markPrice]);
    expect(tape(fills)).not.toEqual(tape(ordinary));
    // No forced fill, min return, or direct price multiplier: compare the
    // authoritative price to the actual virtual tape-derived execution quote.
    const quote=changed.coin(coinId)!;
    const ordered=await post(b,{action:"trade",id:randomUUID(),coinId,revision:0,side:"buy",amount:5});
    expect(ordered.statusCode,ordered.body).toBe(200);
    expect(ordered.json<Progress>().trading.cash).toBe(495);
    expect(ordered.json<Progress>().trading.history[0].referencePrice).toBeCloseTo(quote.price,10);
    expect(ordered.json<Progress>().trading.history[0].amm?.flow.model).toBe(CURRENT_TRADE_MODEL);
    expect(NPC_ROSTER_SIZE*LIVE_COUNT).toBe(40320);
    expect(await read(a)).toEqual(otherBefore);
  });
  it("shares cooldown and storage limits across both directions, resolves concurrent distinct requests, and retries old dump without rewriting ledger",async()=>{
    const b=actors[1],c=await clock(),before=await gameStored(b);
    expect((await post(b,scenario(canonicalId(c.seed,c.tick),"pump"))).statusCode).toBe(429);
    now+=(STUDIO_ATTENTION_COOLDOWN-(c.tick-dumpedAt))*1000;
    const variants=[scenario(coinId,"pump"),scenario(coinId,"dump")],rs=await Promise.all(variants.map(x=>post(b,x)));
    expect(rs.map(r=>r.statusCode).sort()).toEqual([200,429]);
    const winner=variants[rs.findIndex(r=>r.statusCode===200)];
    const won=(await read(b)).studio.attention!.at(-1)!;
    expect(won.requestId).toBe(winner.requestId);expect(won.kind).toBe(winner.action==="dump"?"dump":undefined);
    // Old v1.8 cap is no longer a blocker; exercise both directions through
    // normal writes, then test the enlarged finite bound on valid persisted
    // history rather than exceeding the unrelated HTTP rate limiter.
    for(let i=3;i<17;i++){
      now+=STUDIO_ATTENTION_COOLDOWN*1000;
      const r=await post(b,scenario(coinId,i%2?"pump":"dump"));expect(r.statusCode,r.body).toBe(200);
    }
    const expanded=await read(b),attention=[...expanded.studio.attention!],last=attention.at(-1)!;
    expect(attention).toHaveLength(17);expect(STUDIO_MAX_ATTENTION).toBe(512);
    for(let i=17;i<STUDIO_MAX_ATTENTION;i++)attention.push({coinId,seed:last.seed,id:"sw-"+randomUUID(),requestId:randomUUID(),
      createdTick:last.createdTick+(i-16)*STUDIO_ATTENTION_COOLDOWN,...(i%2?{kind:"dump" as const}:{})});
    now+=(STUDIO_MAX_ATTENTION-17)*STUDIO_ATTENTION_COOLDOWN*1000;
    await db.$executeRaw`UPDATE "PlayerState" SET data=jsonb_set(data,'{studio}',${JSON.stringify({...expanded.studio,attention})}::jsonb) WHERE "playerId"=${b.id}::uuid`;
    expect((await read(b)).studio.attention).toHaveLength(STUDIO_MAX_ATTENTION);
    now+=STUDIO_ATTENTION_COOLDOWN*1000;
    for(const action of ["pump","dump"] as const){
      const excess=await post(b,scenario(coinId,action));expect(excess.statusCode,excess.body).toBe(409);expect(excess.json().error).toBe("STUDIO_LIMIT");
    }
    now+=8*86400*1000;
    const original=await stored(b);
    expect((await post(b,oldDump)).statusCode).toBe(200);
    expect((await post(b,{...oldDump,action:"pump"})).statusCode).toBe(409);
    expect(await stored(b)).toEqual(original);expect(await gameStored(b)).toBe(before);
  });
  it("keeps an authentic v1.6 wallet, crowd-3 replay model and unmarked pump unchanged, then settles one current-model fill preserving old native receipt/flow data",async()=>{
    const a=actors[0],before=await read(a),legacy=oldRelease.studio.coins[0],oldWave=oldRelease.studio.attention[0];
    const replay={id:"v16-replay",seed:oldRelease.seed,tick:oldRelease.tick,label:"Original large crowd",model:"crowd-3"};
    const prior={...before,studio:oldRelease.studio,trading:oldRelease.account,replays:[replay]};
    await db.playerState.update({where:{playerId:a.id},data:{data:prior as unknown as Prisma.InputJsonValue}});
    await db.gameTradeReceipt.createMany({data:oldRelease.account.history.map(f=>({playerId:a.id,orderId:f.id,intent:{coinId:f.coinId,side:f.side,amount:f.amount,revision:f.revision-1,limitPrice:null}}))});
    const exact=await stored(a);
    const receipts=await db.gameTradeReceipt.findMany({where:{playerId:a.id},orderBy:{orderId:"asc"}});
    const oldOrder=oldRelease.account.history[0];
    expect((await post(a,{action:"trade",id:oldOrder.id,coinId:oldOrder.coinId,side:oldOrder.side,amount:oldOrder.amount,revision:oldOrder.revision-1})).statusCode).toBe(200);
    const oldPump={action:"pump",requestId:oldWave.requestId,coinId:oldWave.coinId};
    expect((await post(a,oldPump)).statusCode).toBe(200);
    expect((await post(a,{...oldPump,action:"dump"})).statusCode).toBe(409);
    expect(await stored(a)).toEqual(exact);
    const restored=await read(a);expect(restored.studio).toEqual(oldRelease.studio);
    expect(restored.trading.history.every(f=>f.amm?.flow.model==="crowd-3")).toBe(true);
    const replayIntent={action:"saveReplay",seed:replay.seed,tick:replay.tick,label:replay.label};
    expect((await post(a,{...replayIntent,model:"crowd-3"})).statusCode).toBe(200);
    expect((await read(a)).replays).toEqual([replay]);
    expect((await post(a,{...replayIntent,model:"crowd-4"})).statusCode).toBe(200);
    expect((await post(a,{...replayIntent,model:"crowd-2"})).statusCode).toBe(200);
    expect((await post(a,{...replayIntent,model:"crowd-4"})).statusCode).toBe(200);
    expect((await post(a,{...replayIntent,model:"crowd-evil"})).statusCode).toBe(400);
    const models=(await read(a)).replays;expect(models.map(x=>x.model)).toEqual(["crowd-3","crowd-4","crowd-2"]);expect(models[0]).toEqual(replay);
    const past=createMarket(oldRelease.seed,{count:LIVE_COUNT,model:"crowd-3"}).setStudio(restored.studio).setPlayerFlow(restored.trading.marketFlow).seek(oldRelease.tick);
    expect(past.fills(legacy.id,EPOCH,EPOCH+oldRelease.tick+1).some(f=>f.orderId===oldOrder.id)).toBe(true);
    const quoteTick=oldRelease.tick+33,legacyWorld=activeWorld(oldRelease.seed,new Date(now-quoteTick*1000),()=>now);
    const current=createMarket(oldRelease.seed,{count:LIVE_COUNT,model:CURRENT_TRADE_MODEL}).setStudio(restored.studio).setPlayerFlow(restored.trading.marketFlow).seek(quoteTick);
    expect(current.fills(legacy.id,EPOCH,EPOCH+quoteTick+1).some(f=>f.orderId===oldOrder.id)).toBe(false);
    const order:Extract<Mutation,{action:"trade"}>={action:"trade",id:randomUUID(),coinId:legacy.id,side:"buy",amount:5,revision:restored.trading.revision};
    const [one,two]=await Promise.all([changeProgress(db,a.id,order,legacyWorld),changeProgress(db,a.id,order,legacyWorld)]);
    expect(one.trading).toEqual(two.trading);expect(one.trading.history[0].amm?.flow.model).toBe(CURRENT_TRADE_MODEL);
    expect(one.trading.history[0].referencePrice).toBeCloseTo(current.coin(legacy.id)!.price,10);
    expect(one.trading.cash).toBe(restored.trading.cash+one.trading.history[0].cashDelta);
    expect(one.trading.positions[0].coinId).toBe(legacy.id);
    expect(one.trading.history.slice(1)).toEqual(restored.trading.history);
    const [native]=await db.$queryRaw<{history:string;flows:string;studio:string}[]>`
      SELECT ((data->'trading'->'history')-0)::text AS history,
        ((data->'trading'->'marketFlow')-(jsonb_array_length(data->'trading'->'marketFlow')-1))::text AS flows,
        (data->'studio')::text AS studio FROM "PlayerState" WHERE "playerId"=${a.id}::uuid
    `;
    expect(native).toEqual({history:exact.history,flows:exact.flows,studio:exact.studio});
    expect(await db.gameTradeReceipt.findMany({where:{playerId:a.id,orderId:{not:order.id}},orderBy:{orderId:"asc"}})).toEqual(receipts);
    const good=await read(a),corrupt={...good,studio:{...good.studio,attention:[{...oldWave,kind:"unexpected"}]}};
    await db.playerState.update({where:{playerId:a.id},data:{data:corrupt as unknown as Prisma.InputJsonValue}});
    const damaged=await stored(a);
    const c=await clock();expect((await post(a,scenario(canonicalId(c.seed,c.tick)))).statusCode).toBe(503);
    expect(await stored(a)).toEqual(damaged);
  });
});
