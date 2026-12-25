import { randomBytes, randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import priorRelease from "../engine/fixtures/v13-retained-studio-account.json";
import type { FastifyInstance } from "fastify";
import { Prisma, PrismaClient } from "@prisma/client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createMarket, EPOCH } from "../engine/src/index.js";
import { isTradeAccount } from "../engine/src/trading.js";
import { hash, publicLane } from "../engine/src/world-identity.js";
import type { StudioState } from "../engine/src/studio.js";
import { makeApp } from "./src/app.js";
import type { Progress } from "./src/contract.js";

const url=process.env.PULSE_TEST_DATABASE_URL;
if (!url) throw Error("Set PULSE_TEST_DATABASE_URL to an explicitly selected disposable PostgreSQL database");
const db=new PrismaClient({datasources:{db:{url}}});
const origin="https://creator-studio.test";
const names=["cs_a_","cs_b_"].map(s=>s+randomBytes(6).toString("hex"));
type Actor={id:string,cookie:string}; const actors:Actor[]=[];
let now=Date.now(), app:FastifyInstance;
let launch:ReturnType<typeof draft>, coin:StudioState["coins"][number], beforePost:StudioState;
const draft=(ticker:string)=>({action:"createToken",requestId:randomUUID(),name:"Oasis Finch",ticker,
  theme:"nature",description:"A finch takes flight in this simulated desert."});
const news=(coinId:string)=>({action:"publishNews",requestId:randomUUID(),coinId,title:"A fictional oasis was spotted",body:"Virtual observers report a dramatic local discovery.",kind:"fake"});
const trade=(coinId:string,revision:number)=>({action:"trade",id:randomUUID(),coinId,revision,amount:10,side:"buy"});
const post=(a:Actor,body:object,extra:Record<string,string>={})=>app.inject({method:"POST",url:"/api/progress",headers:{origin,cookie:a.cookie,"x-pulsex-actor":a.id,...extra},payload:body});
const read=(a:Actor)=>app.inject({method:"GET",url:"/api/progress",headers:{cookie:a.cookie}});
const clock=async()=> (await app.inject({method:"GET",url:"/api/market"})).json<{seed:string,tick:number,count:number}>();
const firstMarketCoin=(c:Awaited<ReturnType<typeof clock>>)=>{
  const key=hash(c.seed),{period,phase,delay}=publicLane(key,0),gen=Math.floor((c.tick+phase-delay)/period);
  const id="px-"+key.toString(36)+"-0-"+(gen+1).toString(36);
  return createMarket(c.seed,{count:c.count}).seek(c.tick).coin(id)!;
};
describe("personal creator studio: authoritative clock, private authorship and paper settlement",()=>{
  beforeAll(async()=>{
    app=await makeApp({db,origins:[origin],secureCookie:true,now:()=>now});
    for (const username of names) {
      const r=await app.inject({method:"POST",url:"/api/auth/register",headers:{origin},payload:{username,password:randomBytes(20).toString("base64url")}});
      expect(r.statusCode).toBe(200);
      actors.push({id:r.json().user.id,cookie:String(r.headers["set-cookie"]).split(";")[0]});
    }
  });
  afterAll(async()=>{if(app)await app.close();await db.player.deleteMany({where:{username:{in:names}}});await db.$disconnect();});
  it("creates one personal listing under concurrent duplicate intents; grants neither cash, assets, XP nor receipt",async()=>{
    launch=draft("OASFIN"); const [a,b]=actors;
    const c=await clock(); const results=await Promise.all([post(a,launch),post(a,launch)]);
    expect(results.map(r=>[r.statusCode,r.json().error])).toEqual([[200,undefined],[200,undefined]]);
    const p=results[0].json<Progress>(); expect(results[1].json()).toEqual(p);
    expect(p.studio.coins).toHaveLength(1); coin=p.studio.coins[0];
    expect(coin).toMatchObject({name:launch.name,ticker:launch.ticker,seed:c.seed,createdTick:c.tick});
    expect(coin.id).toMatch(/^sc-[a-f0-9-]{36}$/); expect(p.trading.cash).toBe(500);
    expect(p.trading.positions).toEqual([]);expect(p.xp).toBe(0);
    expect(await db.gameTradeReceipt.count({where:{playerId:a.id}})).toBe(0);
    expect((await read(b)).json().studio.coins).toEqual([]);
    expect((await post(a,{...launch,description:"Different intent."})).statusCode).toBe(409);
    expect((await post(a,draft(launch.ticker))).statusCode).toBe(409);
    expect((await post(a,draft(firstMarketCoin(c).ticker))).statusCode).not.toBe(200);
    expect((await post(b,trade(coin.id,0))).statusCode).toBe(404);
    expect((await post(b,news(coin.id))).statusCode).toBe(404);
    const watch=await post(a,{action:"watch",coinId:coin.id,enabled:true});
    expect(watch.json().watchlist).toContain(coin.id);
  });
  it("charges a real paper purchase on the private listing, then publishes one explicitly fake fictional post against it",async()=>{
    const [a,b]=actors;
    // Distinguish the manually authored story's reaction from launch attention.
    now+=97_000;
    const first=await post(a,trade(coin.id,0)); expect([first.statusCode,first.json().error]).toEqual([200,undefined]);
    const p=first.json<Progress>(); expect(p.trading.cash).toBe(490); expect(p.trading.positions[0].coinId).toBe(coin.id);
    expect(p.trading.history[0].id).toBeTruthy(); const text=news(coin.id);beforePost=p.studio;
    const [one,two]=await Promise.all([post(a,text),post(a,text)]);expect(one.statusCode).toBe(200);expect(two.json()).toEqual(one.json());
    const q=one.json<Progress>();expect(q.studio.posts).toHaveLength(1);expect(q.studio.posts[0]).toMatchObject({kind:"fake",title:text.title,coinId:coin.id,createdTick:(await clock()).tick,broadcast:true});
    expect(q.studio.posts[0].id).toMatch(/^sn-[a-f0-9-]{36}$/);expect(q.trading).toEqual(p.trading);
    expect((await read(b)).json().studio.posts).toEqual([]);
    expect((await post(a,{...text,body:"Not the original story."})).statusCode).toBe(409);
    expect((await post(a,{...text,requestId:launch.requestId})).statusCode).toBe(409);
    now+=35_000;
    const c=await clock();
    const market=(s:StudioState)=>createMarket(c.seed,{count:c.count}).setStudio(s).setPlayerFlow(p.trading.marketFlow).seek(c.tick).coin(coin.id)!;
    const after=market(q.studio),before=market(beforePost);
    const at=q.studio.posts[0].createdTick;
    const afterTape=createMarket(c.seed,{count:c.count}).setStudio(q.studio).setPlayerFlow(p.trading.marketFlow).seek(c.tick);
    const baselineTape=createMarket(c.seed,{count:c.count}).setStudio(beforePost).setPlayerFlow(p.trading.marketFlow).seek(c.tick);
    const ids=[coin.id,...Array.from({length:8},(_,lane)=>{
      const key=hash(c.seed),{period,phase,delay}=publicLane(key,lane),gen=Math.floor((at+phase-delay)/period);
      return "px-"+key.toString(36)+"-"+lane.toString(36)+"-"+(gen+1).toString(36);
    })];
    const start=q.studio.posts[0].createdTick+EPOCH+1,end=c.tick+EPOCH+1;
    const actual=ids.map(id=>afterTape.fills(id,start,end));
    expect(actual.flat().some(f=>f.studioNewsId===q.studio.posts[0].id&&f.source==="npc")).toBe(true);
    const tape=(xs:typeof actual[number])=>xs.filter(f=>f.source==="npc").map(f=>[f.time,f.side,f.quantity,f.notional,f.markPrice]);
    expect(actual.some((xs,i)=>JSON.stringify(tape(xs))!==JSON.stringify(tape(baselineTape.fills(ids[i],start,end))))).toBe(true);
    expect(Number.isFinite(before.price)).toBe(true);
    const next=await post(a,trade(coin.id,1));expect([next.statusCode,next.json().error]).toEqual([200,undefined]);
    expect(next.json().trading.history[0].referencePrice).toBeCloseTo(after.price,9);
    expect((await read(b)).json().trading.cash).toBe(500);
  });
  it("rejects caller-supplied identity/clock/economy fields and unsafe copy; no branch is overwritten",async()=>{
    const [a,b]=actors, base=await read(a);
    for(const bad of [{seed:"different"},{createdTick:-7},{id:"sc-custom"},{playerId:b.id},{balance:50000},{ticker:"__proto__"},{name:"<b>unsafe</b>"},{description:"https://example.test/claim"},{description:"x".repeat(181)}]){
      expect((await post(a,{...draft("GOODF"),...bad})).statusCode).toBe(400);
    }
    expect((await post(a,launch,{origin:"https://other.invalid"})).statusCode).toBe(403);
    expect((await post(a,launch,{"x-pulsex-actor":b.id})).statusCode).toBe(409);
    expect((await app.inject({method:"POST",url:"/api/progress",headers:{origin},payload:launch})).statusCode).toBe(401);
    expect((await read(a)).json()).toEqual(base.json());
  });
  it("guest-only credits have no HTTP mutation or redemption path, and an imported guest ledger fails closed",async()=>{
    const a=actors[0], saved=(await read(a)).json<Progress>();
    const grant={id:"studio-owner-1000",cents:100000,afterRevision:saved.trading.revision};
    for (const payload of [{action:"guestGrant",guestGrant:grant},{action:"credit",amount:1000},
      {...trade(coin.id,saved.trading.revision),guestGrant:grant},{...launch,grant},
      {action:"tutorial",complete:true,trading:{...saved.trading,guestGrant:grant}}])
      expect((await post(a,payload)).statusCode).toBe(400);
    expect((await read(a)).json()).toEqual(saved);
    const imported={...saved,trading:{...saved.trading,cash:saved.trading.cash+1000,guestGrant:grant}};
    expect(isTradeAccount(imported.trading)).toBe(true); // valid for a local guest, never a server account
    await db.playerState.update({where:{playerId:a.id},data:{data:imported as unknown as Prisma.InputJsonValue}});
    // Prisma/JSONB may canonicalize floating historical numbers at insertion.
    // Denial must leave the *actual* stored fixture exactly unchanged.
    const [persisted]=await db.$queryRaw<{data:string}[]>`SELECT data::text FROM "PlayerState" WHERE "playerId"=${a.id}::uuid`;
    try {
      expect((await read(a)).statusCode).toBe(503);
      expect((await post(a,trade(coin.id,saved.trading.revision))).statusCode).toBe(503);
      const [raw]=await db.$queryRaw<{data:string}[]>`SELECT data::text FROM "PlayerState" WHERE "playerId"=${a.id}::uuid`;
      expect(raw.data).toBe(persisted.data);
    } finally {await db.playerState.update({where:{playerId:a.id},data:{data:saved as unknown as Prisma.InputJsonValue}});}
  });
  it("bounds personal write bursts but lets a legitimate retry succeed at quota",async()=>{
    const a=actors[1];
    const c=await clock();const publicCoin=firstMarketCoin(c);
    const first=draft("OASFB");expect((await post(a,first)).statusCode).toBe(200);
    for(let i=0;i<7;i++)expect((await post(a,{...news(publicCoin.id),title:"Game bulletin "+i})).statusCode).toBe(200);
    expect((await post(a,draft("OASFC"))).statusCode).toBe(429);
    expect((await post(a,first)).statusCode).toBe(200);
    // Same visible ticker in another owner's private market is permitted.
    now+=61000;const ok=await post(a,draft(launch.ticker));expect(ok.statusCode).toBe(200);
    expect(ok.json().studio.coins[1].id).not.toBe(coin.id);
  });
  it("the actual additive SQL preserves legacy wallet and receipts, is repeatable, and does not repair corrupted branches by wiping data",async()=>{
    const a=actors[0]; const b=actors[1];
    const prior=(await read(a)).json<Progress>();
    const legacy={...prior,studio:undefined,trading:priorRelease.account,
      notes:{[priorRelease.account.positions[0].coinId]:"Remember the original listing."},watchlist:[priorRelease.account.positions[0].coinId]};
    // Set up an authentic v1.3 account snapshot and its non-expiring order index.
    const oldData=JSON.parse(JSON.stringify(legacy)) as Prisma.InputJsonValue;
    await db.gameTradeReceipt.deleteMany({where:{playerId:a.id}});
    await db.gameTradeReceipt.createMany({data:priorRelease.account.history.map(f=>({playerId:a.id,orderId:f.id,intent:{coinId:f.coinId,side:f.side,amount:f.amount,revision:f.revision-1,limitPrice:null}}))});
    const oldReceipts=await db.gameTradeReceipt.findMany({where:{playerId:a.id},orderBy:{orderId:"asc"}});
    const corrupt={...(await read(b)).json<Progress>(),studio:{version:1,coins:{},posts:[]}};
    await db.playerState.update({where:{playerId:a.id},data:{data:oldData}});
    const [jsonBefore]=await db.$queryRaw<{data:string}[]>`SELECT data::text FROM "PlayerState" WHERE "playerId"=${a.id}::uuid`;
    await db.playerState.update({where:{playerId:b.id},data:{data:corrupt as unknown as Prisma.InputJsonValue}});
    const sql=(await readFile(new URL("./prisma/migrations/20261225010000_personal_studio/migration.sql",import.meta.url),"utf8")).replace(/^BEGIN;\s*|COMMIT;\s*$/g,"").trim();
    // Fixed checked-in migration, no interpolation or user input.
    expect(await db.$executeRawUnsafe(sql)).toBe(1); expect(await db.$executeRawUnsafe(sql)).toBe(0);
    const [jsonAfter]=await db.$queryRaw<{data:string}[]>`SELECT (data-'studio')::text AS data FROM "PlayerState" WHERE "playerId"=${a.id}::uuid`;
    expect(jsonAfter.data).toBe(jsonBefore.data);
    const restored=await read(a);expect(restored.statusCode).toBe(200);
    expect(restored.json<Progress>()).toMatchObject({studio:{version:1,coins:[],posts:[]},notes:legacy.notes,watchlist:legacy.watchlist,
      trading:{revision:priorRelease.account.revision,cash:priorRelease.account.cash,positions:priorRelease.account.positions}});
    expect(restored.json<Progress>().trading.history.map(f=>f.id)).toEqual(priorRelease.account.history.map(f=>f.id));
    expect((await post(a,draft("BEFFIN"))).statusCode).toBe(200);
    const [jsonAfterLaunch]=await db.$queryRaw<{data:string}[]>`SELECT (data-'studio')::text AS data FROM "PlayerState" WHERE "playerId"=${a.id}::uuid`;
    expect(jsonAfterLaunch.data).toBe(jsonBefore.data);
    expect(await db.gameTradeReceipt.findMany({where:{playerId:a.id},orderBy:{orderId:"asc"}})).toEqual(oldReceipts);
    expect((await read(b)).statusCode).toBe(503);expect((await post(b,draft("OASCORR"))).statusCode).toBe(503);
    expect((await db.playerState.findUniqueOrThrow({where:{playerId:b.id}})).data).toEqual(corrupt);
  });
});
