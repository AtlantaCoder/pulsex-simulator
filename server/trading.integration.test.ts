import {createMarket} from "../engine/src/index.js";
import { randomBytes, randomUUID } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { beforeAll, afterAll, describe, it, expect } from "vitest";
import type { FastifyInstance } from "fastify";
import { makeApp } from "./src/app.js";
import { activeWorld } from "./src/world.js";
import { changeProgress } from "./src/progress.js";
import type { Mutation, Progress } from "./src/contract.js";
import { MAX_HISTORY, initialTradeAccount,applyTrade,quoteTrade } from "../engine/src/trading.js";

const url = process.env.PULSE_TEST_DATABASE_URL;
if (!url) throw new Error("Provide an explicitly selected disposable PULSE_TEST_DATABASE_URL");
const db = new PrismaClient({datasources:{db:{url}}});
const tag = "tr_" + randomBytes(6).toString("hex");
const password = randomBytes(16).toString("hex");
let app: FastifyInstance, playerId: string, cookie: string;
let now: number, world: ReturnType<typeof activeWorld>, coinId: string;
const post = (body: Mutation) => app.inject({method:"POST",url:"/api/progress",payload:body,
  headers:{origin:"http://localhost:4000",cookie,"x-pulsex-actor":playerId,"content-type":"application/json"}});
const read = async ():Promise<Progress> => (await app.inject({method:"GET",url:"/api/progress",headers:{cookie}})).json();
const order = (side:"buy"|"sell",amount:number,revision:number):Extract<Mutation,{action:"trade"}> =>
  ({action:"trade",side,coinId,amount,revision,id:randomUUID()});

describe("paper exchange persistence and archive settlement",()=>{
  beforeAll(async()=>{
    now=Date.now(); app=await makeApp({db,origins:["http://localhost:4000"],secureCookie:false,now:()=>now});
    const w=await db.world.findUniqueOrThrow({where:{id:"main"}});
    world=activeWorld(w.seed,w.startedAt,()=>now);
    const snap=world.sample(), future=createMarket(w.seed,{count:120}).seek(snap.tick+20*86400);
    // Select a short-lived real simulated project whose final private pool still
    // permits a positive cash exit. Rugged/dust-only coins are ineligible by design.
    const eligible=snap.coins.slice(0,27).find(c=>{
      if(c.liquidity<1500||c.price>=10)return false;
      try{const a=applyTrade(initialTradeAccount(),{id:'fixture-buy',revision:0,coinId:c.id,side:'buy',amount:20},c,snap.time);
        const last=future.setPlayerFlow(a.marketFlow??[]).coin(c.id);if(!last)return false;
        quoteTrade(a,{id:'fixture-sell',revision:1,coinId:c.id,side:'sell',amount:a.positions[0].quantity},last,snap.time+20*86400);return true;
      }catch{return false;}
    });expect(eligible).toBeTruthy();coinId=eligible!.id;
    const r=await app.inject({method:"POST",url:"/api/auth/register",payload:{username:tag,password},headers:{origin:"http://localhost:4000","content-type":"application/json"}});
    expect(r.statusCode).toBe(200);playerId=r.json().user.id;cookie=String(r.headers["set-cookie"]).split(";")[0];
  });
  afterAll(async()=>{if(app)await app.close();await db.player.deleteMany({where:{username:tag}});await db.$disconnect();});
  it("keeps study/notes with parallel writes, identical submitted intent is charged once; return login is not a second grant",async()=>{
    const buy=order("buy",20,0);
    const replies=await Promise.all([post(buy),post(buy),post({action:"study",coinId}),post({action:"note",coinId,text:"Observed"})]);
    expect(replies.map(r=>r.statusCode)).toEqual([200,200,200,200]);
    const p=await read();expect(p.trading.revision).toBe(1);expect(p.trading.history).toHaveLength(1);
    expect(p.trading.cash).toBeCloseTo(480,2);expect(p.trading.marketFlow).toHaveLength(1);
    const fill=p.trading.history[0], untouched=world.coin(coinId)!;
    const personal=world.personalQuote(coinId,p.trading.marketFlow!).market!;
    expect(personal.price).toBeCloseTo(untouched.price*fill.amm!.flow.factor**2,10);
    expect(world.coin(coinId)!.price).toBe(untouched.price);
    expect(p.studied).toContain(coinId);expect(p.notes[coinId]).toBe("Observed");
    const count=await db.$queryRaw<{n:number}[]>`SELECT COUNT(*)::int AS n FROM "GameTradeReceipt" WHERE "playerId"=${playerId}::uuid`;expect(count[0].n).toBe(1);
    const login=await app.inject({method:"POST",url:"/api/auth/login",payload:{username:tag,password},headers:{origin:"http://localhost:4000","content-type":"application/json"}});
    expect(login.statusCode).toBe(200);expect(login.json().progress.trading).toEqual(p.trading);
  });
  it("does not mint previously unseen or inactive tokens; held archived tokens can be closed at the engine's fixed last quote",async()=>{
    const before=await read();now+=20*86400*1000;
    expect(world.sample().coins.some(c=>c.id===coinId)).toBe(false);
    const archived=world.personalQuote(coinId,before.trading.marketFlow??[]).market;expect(archived).not.toBeNull();
    const bad=await post(order("buy",10,before.trading.revision));expect(bad.statusCode).toBe(404);
    const qty=before.trading.positions[0].quantity;
    const sell=order("sell",qty,before.trading.revision);const r=await post(sell);expect(r.statusCode).toBe(200);
    const p=r.json<Progress>();expect(p.trading.positions).toEqual([]);expect(p.trading.history[0].referencePrice).toBeCloseTo(archived!.price,10);expect(p.trading.history[0].amm!.flow.time).toBe(world.sample().time);
    const past=createMarket(world.clock().seed,{count:120}).seek(world.clock().tick-1);
    const beforeMark=past.setPlayerFlow(before.trading.marketFlow??[]).coin(coinId)!.price;
    const afterMark=past.setPlayerFlow(p.trading.marketFlow??[]).coin(coinId)!.price;
    expect(afterMark).toBeCloseTo(beforeMark,12); // A future liquidation cannot rewrite prior replay.
    // Duplicate after the holding has gone still returns success without a second settlement.
    expect((await post(sell)).json().trading).toEqual(p.trading);
    const candidate=world.sample().coins.find(c=>c.liquidity>10_000&&c.price<10)??world.sample().coins.find(c=>c.liquidity>2000&&c.price<10);expect(candidate).toBeTruthy();coinId=candidate!.id;
  });
  it("retains idempotence once full receipts roll off the bounded view; a changed intent under the same ID is rejected",async()=>{
    const before=await read();const first=order("buy",1,before.trading.revision);
    let p=await changeProgress(db,playerId,first,world);
    for(let i=0;i<MAX_HISTORY;i++)p=await changeProgress(db,playerId,order("buy",1,p.trading.revision),world);
    expect(p.trading.history).toHaveLength(MAX_HISTORY);expect(p.trading.history.some(f=>f.id===first.id)).toBe(false);expect(p.trading.marketFlow?.some(f=>f.id===first.id)).toBe(true);
    const retried=await post(first);expect(retried.statusCode).toBe(200);expect(retried.json().trading).toEqual(p.trading);
    const changed=await post({...first,revision:p.trading.revision});expect(changed.statusCode).toBe(409);
    expect((await read()).trading).toEqual(p.trading);
  });
});
