import { randomBytes, randomUUID } from "node:crypto";
import type { FastifyInstance } from "fastify";
import { Prisma, PrismaClient } from "@prisma/client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createMarket,EPOCH,STUDIO_THEMES,STUDIO_MAX_ATTENTION,STUDIO_ATTENTION_COOLDOWN } from "../engine/src";
import { publicLane,hash } from "../engine/src/world-identity.js";
import type { Progress } from "./src/contract.js";
import { makeApp } from "./src/app.js";
import oldRelease from "./fixtures/v142-authenticated-scenarios.json";

const url=process.env.PULSE_TEST_DATABASE_URL;
if (!url) throw Error("Set PULSE_TEST_DATABASE_URL to an explicitly selected disposable PostgreSQL database");
const db=new PrismaClient({datasources:{db:{url}}});
const origin="https://private-attention.test",names=["sca_","scb_"].map(s=>s+randomBytes(6).toString("hex"));
type Actor={id:string,cookie:string}; const actors:Actor[]=[];
let now=Date.now(), app:FastifyInstance;
let coinId:string,firstIntent:ReturnType<typeof pump>,firstAt:number;
const pump=(coinId:string)=>({action:"pump",requestId:randomUUID(),coinId});
const publish=(coinId:string)=>({action:"publishNews",requestId:randomUUID(),coinId,title:"Fictional coral observatory",body:"Virtual ocean explorers report an imaginary neon fish.",kind:"report"});
const post=(a:Actor,body:object,extra:Record<string,string>={})=>app.inject({method:"POST",url:"/api/progress",headers:{origin,cookie:a.cookie,"x-pulsex-actor":a.id,...extra},payload:body});
const read=async(a:Actor)=>(await app.inject({method:"GET",url:"/api/progress",headers:{cookie:a.cookie}})).json<Progress>();
const clock=async()=> (await app.inject({method:"GET",url:"/api/market"})).json<{seed:string,tick:number,count:number}>();
const stored=async (a:Actor)=>{
  const [rec]=await db.$queryRaw<{data:string}[]>`SELECT data::text FROM "PlayerState" WHERE "playerId"=${a.id}::uuid`;return rec.data;
};
const gameStored=async(a:Actor)=>{
  const [rec]=await db.$queryRaw<{data:string}[]>`SELECT (data-'studio')::text AS data FROM "PlayerState" WHERE "playerId"=${a.id}::uuid`;return rec.data;
};
const canonicalId=(seed:string,tick:number,lane=0)=>{
  const key=hash(seed),{period,phase,delay}=publicLane(key,lane),gen=Math.floor((tick+phase-delay)/period);
  return "px-"+key.toString(36)+"-"+lane.toString(36)+"-"+(gen+1).toString(36);
};
const project=(c:Awaited<ReturnType<typeof clock>>,p:Progress)=>createMarket(c.seed,{count:c.count}).setStudio(p.studio).setPlayerFlow(p.trading.marketFlow).seek(c.tick);
describe("PostgreSQL bounded private fictional attention scenarios",()=>{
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
  it("uses only validated scope and new contextual records, persists one authoritative scenario, and lets actual virtual participants respond privately",async()=>{
    const [a,b]=actors;
    const expanded=STUDIO_THEMES.find(t=>t==="animals");
    expect(expanded).toBeTruthy();
    const launch={action:"createToken",requestId:randomUUID(),name:"Oasis Coral",ticker:"OASCRS",description:"A wholly fictional ocean creature.",theme:expanded};
    expect((await post(a,{...launch,contextual:true})).statusCode).toBe(400);
    const minted=await post(a,launch);
    expect(minted.statusCode,minted.body).toBe(200);
    const first=minted.json<Progress>().studio.coins[0];coinId=first.id;
    expect(first).toMatchObject({theme:expanded,contextual:true,broadcastLaunch:true});
    const news=publish(coinId);
    expect((await post(a,{...news,contextual:true})).statusCode).toBe(400);
    const written=await post(a,news);expect(written.statusCode,written.body).toBe(200);
    expect(written.json<Progress>().studio.posts[0]).toMatchObject({contextual:true,broadcast:true});
    now+=97_000;
    const c=await clock(),before=await read(a),otherBefore=await read(b);
    const exactWallet=await gameStored(a);firstIntent=pump(coinId);firstAt=c.tick;
    for(const bad of [{seed:"other-world"},{createdTick:-7},{id:"sw-attack"},{amount:1000},{cash:1000},{returnRate:99},{price:99},{theme:"cn"},{duration:600},{scope:"global"},{news:"untrusted"},
      {guestGrant:{id:"studio-owner-1000",cents:100000,afterRevision:0}}])
      expect((await post(a,{...firstIntent,...bad})).statusCode).toBe(400);
    expect((await post(a,firstIntent,{"x-pulsex-actor":b.id})).statusCode).toBe(409);
    expect((await post(a,firstIntent,{origin:"https://other.invalid"})).statusCode).toBe(403);
    expect((await post(b,firstIntent)).statusCode).toBe(404);
    expect((await post(a,pump(canonicalId(c.seed,c.tick,c.count)))).statusCode).toBe(404);
    expect((await post(a,{...firstIntent,requestId:launch.requestId})).statusCode).toBe(409);
    expect((await post(a,{...firstIntent,requestId:news.requestId})).statusCode).toBe(409);
    const [one,two]=await Promise.all([post(a,firstIntent),post(a,firstIntent)]);
    expect(one.statusCode,one.body).toBe(200);expect(two.statusCode,two.body).toBe(200);
    const saved=one.json<Progress>();expect(two.json()).toEqual(saved);expect(saved.studio.attention).toHaveLength(1);
    const scenario=saved.studio.attention![0];expect(scenario).toMatchObject({seed:c.seed,createdTick:c.tick,requestId:firstIntent.requestId,coinId});
    expect(scenario.id).toMatch(/^sw-[a-f0-9-]{36}$/);
    expect(saved.studio.coins).toEqual(before.studio.coins);expect(saved.studio.posts).toEqual(before.studio.posts);
    expect(await gameStored(a)).toBe(exactWallet);expect(saved.trading).toEqual(before.trading);
    expect(await db.gameTradeReceipt.count({where:{playerId:a.id}})).toBe(0);
    expect(await read(b)).toEqual(otherBefore);
    const branch=project(c,saved),baseline=project(c,before),outside=project(c,otherBefore),t=EPOCH+c.tick;
    expect(branch.newsById(scenario.id)).toMatchObject({id:scenario.id,time:t,fictional:true,coinIds:[coinId]});
    expect(outside.newsById(scenario.id)).toBeNull();
    expect((await app.inject({method:"GET",url:"/api/market"})).body).not.toContain(scenario.id);
    expect(branch.coin(coinId)?.price).toBe(baseline.coin(coinId)?.price);
    expect(branch.detail(coinId)?.fills).toEqual(baseline.detail(coinId)?.fills);
    expect(branch.seek(c.tick-1).newsById(scenario.id)).toBeNull();
    now+=78_000;const future=await clock(),changed=project(future,saved),old=project(future,before);
    const fills=changed.fills(coinId,t+1,EPOCH+future.tick+1),ordinary=old.fills(coinId,t+1,EPOCH+future.tick+1);
    expect(fills.some(f=>f.source==="npc"&&f.studioNewsId===scenario.id&&f.notional>0&&f.quantity>0)).toBe(true);
    // Compare actual fills, not a directional/guaranteed profit or mere tags.
    const tape=(xs:typeof fills)=>xs.map(f=>[f.time,f.side,f.quantity,f.notional,f.markPrice]);
    expect(tape(fills)).not.toEqual(tape(ordinary));
    const quote=changed.coin(coinId)!;
    const ordered=await post(a,{action:"trade",id:randomUUID(),coinId,revision:0,side:"buy",amount:5});
    expect(ordered.statusCode,ordered.body).toBe(200);
    expect(ordered.json<Progress>().trading.cash).toBe(495);
    expect(ordered.json<Progress>().trading.history[0].referencePrice).toBeCloseTo(quote.price,10);
    expect(await read(b)).toEqual(otherBefore);
  });
  it("enforces seed-wide 120-second cooldown/cap under races, while retries remain free and cannot create or credit anything twice",async()=>{
    const a=actors[0],c=await clock(),before=await gameStored(a);
    const during=await post(a,pump(canonicalId(c.seed,c.tick)));
    expect(during.statusCode,during.body).toBe(429);expect(during.json().error).toBe("STUDIO_COOLDOWN");
    expect((await post(a,{...firstIntent,coinId:canonicalId(c.seed,c.tick)})).statusCode).toBe(409);
    expect((await post(a,{...publish(coinId),requestId:firstIntent.requestId})).statusCode).toBe(409);
    expect((await post(a,firstIntent)).statusCode).toBe(200);
    now+=(STUDIO_ATTENTION_COOLDOWN-(c.tick-firstAt))*1000;
    const variants=[pump(coinId),pump(coinId)];const responses=await Promise.all(variants.map(x=>post(a,x)));
    expect(responses.map(r=>r.statusCode).sort()).toEqual([200,429]);
    // First exercise the old lifetime boundary with genuine authenticated API
    // writes. The existing v1.8 receipts, wallet and trade IDs must survive.
    for(let i=2;i<16;i++){
      now+=STUDIO_ATTENTION_COOLDOWN*1000;
      const r=await post(a,pump(coinId));expect(r.statusCode,r.body).toBe(200);
    }
    const prior16=await read(a),otherBefore=await stored(actors[1]);
    const receipts=await db.gameTradeReceipt.findMany({where:{playerId:a.id},orderBy:{orderId:"asc"}});
    expect(prior16.studio.attention).toHaveLength(16);expect(prior16.trading.cash).toBe(495);
    const [oldNative]=await db.$queryRaw<{attention:string}[]>`
      SELECT (data->'studio'->'attention')::text AS attention FROM "PlayerState" WHERE "playerId"=${a.id}::uuid
    `;
    const seventeenth=pump(coinId),during16=await post(a,seventeenth);
    expect(during16.statusCode,during16.body).toBe(429);expect(during16.json().error).toBe("STUDIO_COOLDOWN");
    now+=STUDIO_ATTENTION_COOLDOWN*1000;
    const [first17,repeat17]=await Promise.all([post(a,seventeenth),post(a,seventeenth)]);
    expect(first17.statusCode,first17.body).toBe(200);expect(repeat17.statusCode,repeat17.body).toBe(200);
    const accepted=first17.json<Progress>();expect(repeat17.json()).toEqual(accepted);
    expect(accepted.studio.attention).toHaveLength(17);
    expect(accepted.studio.attention!.slice(0,16)).toEqual(prior16.studio.attention);
    expect(accepted.studio.attention![16]).toMatchObject({requestId:seventeenth.requestId,coinId});
    const [native]=await db.$queryRaw<{attention:string}[]>`
      SELECT ((data->'studio'->'attention')-16)::text AS attention FROM "PlayerState" WHERE "playerId"=${a.id}::uuid
    `;
    expect(native).toEqual(oldNative);expect(await gameStored(a)).toBe(before);
    expect(await stored(actors[1])).toBe(otherBefore);
    expect((await app.inject({method:"GET",url:"/api/market"})).body).not.toContain(accepted.studio.attention![16].id);
    const blocked=await post(a,pump(coinId));expect(blocked.statusCode).toBe(429);expect(blocked.json().error).toBe("STUDIO_COOLDOWN");
    // Populate the remainder of the bounded history with valid immutable rows
    // at the exact same cooldown interval. Avoid hundreds of sequential HTTP
    // requests that would test transport rate limits rather than the stored
    // quota. The full database round-trip is still verified by the API.
    expect(STUDIO_MAX_ATTENTION).toBe(512);
    const attention=[...accepted.studio.attention!],last=attention.at(-1)!;
    for(let i=17;i<STUDIO_MAX_ATTENTION;i++)attention.push({...last,
      id:"sw-"+randomUUID(),requestId:randomUUID(),createdTick:last.createdTick+(i-16)*STUDIO_ATTENTION_COOLDOWN});
    now+=(STUDIO_MAX_ATTENTION-17)*STUDIO_ATTENTION_COOLDOWN*1000;
    const capped={...accepted,studio:{...accepted.studio,attention}};
    await db.$executeRaw`UPDATE "PlayerState" SET data=jsonb_set(data,'{studio}',${JSON.stringify(capped.studio)}::jsonb) WHERE "playerId"=${a.id}::uuid`;
    expect((await read(a)).studio.attention).toHaveLength(STUDIO_MAX_ATTENTION);
    now+=STUDIO_ATTENTION_COOLDOWN*1000;
    const exactCap=await stored(a),excess=await post(a,pump(coinId));
    expect(excess.statusCode,excess.body).toBe(409);expect(excess.json().error).toBe("STUDIO_LIMIT");
    expect((await post(a,seventeenth)).statusCode).toBe(200);expect(await stored(a)).toBe(exactCap);
    // Neither supplied history nor a forged >512 persistent state can bypass
    // the bound. A corrupt row fails closed, without touching cash or receipts.
    const forgedRequest=await post(a,{...pump(coinId),attention:[]});expect(forgedRequest.statusCode).toBe(400);
    const overCap={...capped,studio:{...capped.studio,attention:[...attention,{...last,id:"sw-"+randomUUID(),requestId:randomUUID(),createdTick:attention.at(-1)!.createdTick+STUDIO_ATTENTION_COOLDOWN}]}};
    await db.$executeRaw`UPDATE "PlayerState" SET data=jsonb_set(data,'{studio}',${JSON.stringify(overCap.studio)}::jsonb) WHERE "playerId"=${a.id}::uuid`;
    const corruptRaw=await stored(a),corrupt=await post(a,pump(coinId));
    expect(corrupt.statusCode,corrupt.body).toBe(503);expect(await stored(a)).toBe(corruptRaw);
    expect(await gameStored(a)).toBe(before);expect(await stored(actors[1])).toBe(otherBefore);
    expect(await db.gameTradeReceipt.findMany({where:{playerId:a.id},orderBy:{orderId:"asc"}})).toEqual(receipts);
    await db.$executeRaw`UPDATE "PlayerState" SET data=jsonb_set(data,'{studio}',${JSON.stringify(capped.studio)}::jsonb) WHERE "playerId"=${a.id}::uuid`;
    now+=8*86400*1000; // Original listing no longer active; exact retry still works.
    const original=await stored(a);
    expect((await post(a,firstIntent)).statusCode).toBe(200);
    expect(await stored(a)).toBe(original);expect(await gameStored(a)).toBe(before);
  });
  it("preserves actual v1.4.2 authenticated ledger/old contextual semantics byte for byte and fails closed on malformed scenario scope",async()=>{
    const b=actors[1],before=await read(b),legacy=oldRelease.studio.coins[0],oldPost=oldRelease.studio.posts[0];
    const prior={...before,studio:oldRelease.studio,trading:oldRelease.account};
    await db.playerState.update({where:{playerId:b.id},data:{data:prior as unknown as Prisma.InputJsonValue}});
    await db.gameTradeReceipt.createMany({data:oldRelease.account.history.map(f=>({playerId:b.id,orderId:f.id,intent:{coinId:f.coinId,side:f.side,amount:f.amount,revision:f.revision-1,limitPrice:null}}))});
    const exact=await stored(b),ledger=await gameStored(b);
    const receipts=await db.gameTradeReceipt.findMany({where:{playerId:b.id},orderBy:{orderId:"asc"}});
    const oldOrder={action:"createToken",requestId:legacy.requestId,name:legacy.name,ticker:legacy.ticker,description:legacy.description,theme:legacy.theme};
    const retried=await post(b,oldOrder);expect(retried.statusCode,retried.body).toBe(200);
    expect(retried.json<Progress>().studio.coins[0]).toEqual(legacy);
    const repeatPost=await post(b,{action:"publishNews",requestId:oldPost.requestId,coinId:oldPost.coinId,title:oldPost.title,body:oldPost.body,kind:oldPost.kind});
    expect(repeatPost.statusCode,repeatPost.body).toBe(200);
    expect(await stored(b)).toBe(exact);
    const c=await clock(),r=await post(b,pump(canonicalId(c.seed,c.tick)));expect(r.statusCode,r.body).toBe(200);
    expect(r.json<Progress>().studio.coins[0]).toEqual(legacy);expect(r.json<Progress>().studio.posts).toEqual(oldRelease.studio.posts);
    expect(await gameStored(b)).toBe(ledger);
    expect(await db.gameTradeReceipt.findMany({where:{playerId:b.id},orderBy:{orderId:"asc"}})).toEqual(receipts);
    const good=r.json<Progress>(),existing=good.studio.attention![0];
    const forged={...good,studio:{...good.studio,attention:[existing,{...existing,id:"sw-"+randomUUID(),requestId:randomUUID(),createdTick:existing.createdTick+1}]}};
    await db.playerState.update({where:{playerId:b.id},data:{data:forged as unknown as Prisma.InputJsonValue}});
    const damaged=await stored(b);
    expect((await post(b,pump(canonicalId(c.seed,c.tick)))).statusCode).toBe(503);
    expect(await stored(b)).toBe(damaged);
  });
});
