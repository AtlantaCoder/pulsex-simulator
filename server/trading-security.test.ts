/** Defensive conformance tests for an exclusively fictional game economy. */
import { randomBytes, randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { Prisma, PrismaClient } from "@prisma/client";
import type { FastifyInstance } from "fastify";
import { createMarket } from "../engine/src/index";
import type { TradeAccount } from "../engine/src/trade-types";
import { makeApp } from "./src/app";

const testUrl=process.env.PULSE_TEST_DATABASE_URL;
if (!testUrl) throw Error("Set PULSE_TEST_DATABASE_URL to an isolated migrated test database.");
const db = new PrismaClient({datasources:{db:{url:testUrl}}});
const origin="https://virtual-game.test";
const names = ["left","right"].map(x=>"sim_"+x+randomBytes(4).toString("hex"));
type Actor={id:string;cookie:string};
const actors:Actor[]=[];
let app:FastifyInstance;
let coinId:string, price:number;
function post(body:object, actor?:Actor, extra:Record<string,string>={}){
 return app.inject({method:"POST",url:"/api/progress",payload:body,headers:{origin,"content-type":"application/json",...(actor?{cookie:actor.cookie,"x-pulsex-actor":actor.id}:{}),...extra}});
}
function createBuy(amount:number,revision:number) { return {action:"trade",side:"buy",coinId,id:randomUUID(),amount,revision}; }
function progress(a:Actor) {return app.inject({method:"GET",url:"/api/progress",headers:{cookie:a.cookie}})}
async function state(a:Actor):Promise<TradeAccount>{const r=await progress(a);expect(r.statusCode).toBe(200);return r.json().trading;}
describe("independent SIM trade boundaries on disposable PostgreSQL",()=>{
 beforeAll(async()=>{
  const fixed=Date.now();
  app=await makeApp({db,origins:[origin],secureCookie:true,now:()=>fixed});
  for(const username of names){
   const r=await app.inject({method:"POST",url:"/api/auth/register",headers:{origin,"content-type":"application/json"},payload:{username,password:randomBytes(25).toString("base64url")}});
   expect(r.statusCode).toBe(200);
   actors.push({id:r.json().user.id,cookie:String(r.headers["set-cookie"]).split(";")[0]});
  }
  const clock=(await app.inject({method:"GET",url:"/api/market"})).json();
  const e=createMarket(clock.seed,{count:clock.count});e.seek(clock.tick);
  const c=e.snapshot().coins.find(x=>x.price>0.00001 && x.price < 10 && x.liquidity>2000)!;expect(c).toBeTruthy();coinId=c.id;price=c.price;
 });
 afterAll(async()=>{if(app)await app.close();await db.player.deleteMany({where:{username:{in:names}}});await db.$disconnect();});
 it("issues precisely one 500-SIM grant to two distinct new identities; network reads cannot repeat it",async()=>{
  for(const a of actors){for(let i=0;i<2;i++){const s=await state(a);expect([s.cash,s.revision,s.history.length,s.positions.length]).toEqual([500,0,0,0]);}}
 });
 it("rejects wrong actor, missing session, foreign origin and client-supplied execution/balance fields without changing either account",async()=>{
  const o=createBuy(25,0);
  expect((await post(o)).statusCode).toBe(401);
  expect((await post(o,actors[1],{"x-pulsex-actor":actors[0].id})).statusCode).toBe(409);
  expect((await post(o,actors[0],{origin:"https://other.invalid"})).statusCode).toBe(403);
  for(const fields of [{cash:999},{price:0.01},{fee:0},{playerId:actors[1].id},{tick:0},{amount:"25"},{amount:-2},{revision:-1}]){
   expect((await post({...o,...fields},actors[0])).statusCode).toBe(400);
  }
  expect((await state(actors[0])).cash).toBe(500);expect((await state(actors[1])).cash).toBe(500);
 });
 it("serializes simultaneous competing 400-SIM orders and returns a server-priced fill; duplicate delivery never re-debits",async()=>{
  const a=actors[0],orders=[createBuy(400,0),createBuy(400,0)];
  const results=await Promise.all(orders.map(o=>post(o,a)));
  expect(results.map(x=>x.statusCode).sort()).toEqual([200,409]);
  const first=await state(a);expect(first.revision).toBe(1);expect(first.history).toHaveLength(1);
  expect(first.cash).toBeGreaterThanOrEqual(100);expect(first.cash).toBeLessThan(101);
  expect(first.history[0].referencePrice).toBeCloseTo(price,8);
  expect(first.history[0].price).toBeGreaterThanOrEqual(price);expect(first.history[0].fee).toBeGreaterThan(0);expect(first.marketFlow).toHaveLength(1);
  const filled=orders[results.findIndex(r=>r.statusCode===200)];
  expect((await post(filled,a)).statusCode).toBe(200);expect(await state(a)).toEqual(first);
  expect([400,409]).toContain((await post({...filled,amount:2},a)).statusCode);
  expect(await state(a)).toEqual(first);const other=await state(actors[1]);expect(other.positions).toEqual([]);expect(other.marketFlow??[]).toEqual([]);
 });
 it("insufficient funds, unowned quantity, and exceeded price protection reject atomically; authorized full sell settles a positive cash-only account",async()=>{
  const a=actors[0],before=await state(a);
  for(const order of [createBuy(200,before.revision),{...createBuy(2,before.revision),side:"sell",amount:before.positions[0].quantity+10},{...createBuy(2,before.revision),limitPrice:price*0.1}]) {
   expect([400,409]).toContain((await post(order,a)).statusCode);
  }
  expect(await state(a)).toEqual(before);
  const s=await post({...createBuy(before.positions[0].quantity,before.revision),side:"sell"},a);expect(s.statusCode).toBe(200);
  const closed=await state(a);expect(closed.positions).toEqual([]);expect(closed.revision).toBe(2);expect(closed.cash).toBeGreaterThan(0);expect(closed.cash).toBeLessThan(500);expect(closed.cash).toBeCloseTo(500+closed.realized,2);
 });
 it("does not grant credit in response to a malformed existing ledger; serving or mutating must not silently overwrite it",async()=>{
  const a=actors[1], original=(await progress(a)).json();
  const broken={...original,trading:{...original.trading,cash:-1}};
  await db.playerState.update({where:{playerId:a.id},data:{data:broken as Prisma.InputJsonValue}});
  expect((await post(createBuy(1,0),a)).statusCode).toBeGreaterThanOrEqual(400);
  const persisted=await db.playerState.findUniqueOrThrow({where:{playerId:a.id}});
  expect(persisted.data).toEqual(broken);
 });
});
