/** Independent paper-economy regressions: authenticated private market branches. */
import { randomBytes, randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Prisma, PrismaClient } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import { createMarket, type TradeAccount } from '../engine/src/index';
import { makeApp } from './src/app';

const dsn=process.env.PULSE_TEST_DATABASE_URL;
if (!dsn) throw Error('Disposable PULSE_TEST_DATABASE_URL required');
const db=new PrismaClient({datasources:{db:{url:dsn}}});
const origin='https://private-branches.test';
const now=Date.now();
const opts={db,origins:[origin],secureCookie:true,now:()=>now};
const names=['mkt_a_','mkt_b_'].map(n=>n+randomBytes(6).toString('hex'));
type Actor={id:string;cookie:string};
const actors:Actor[]=[];
let app:FastifyInstance;
let coinId:string;
const post=(a:Actor,order:object)=>app.inject({method:'POST',url:'/api/progress',headers:{origin,'content-type':'application/json',cookie:a.cookie,'x-pulsex-actor':a.id},payload:order});
const read=(a:Actor)=>app.inject({method:'GET',url:'/api/progress',headers:{cookie:a.cookie}});
const buy=(id:string,revision:number)=>({action:'trade',id,revision,coinId,side:'buy',amount:20});
describe('authenticated private market branches, fixed simulated tick',()=>{
 beforeAll(async()=>{
  app=await makeApp(opts);
  for(const username of names){
   const resp=await app.inject({method:'POST',url:'/api/auth/register',headers:{origin,'content-type':'application/json'},payload:{username,password:randomBytes(25).toString('base64url')}});
   expect(resp.statusCode).toBe(200);
   actors.push({id:resp.json().user.id,cookie:String(resp.headers['set-cookie']).split(';')[0]});
  }
  const clock=(await app.inject({method:'GET',url:'/api/market'})).json();
  const e=createMarket(clock.seed,{count:clock.count}); e.seek(clock.tick);
  const c=e.snapshot().coins.find(c=>c.liquidity>1500 && c.price>0.01 && c.price<300);
  expect(c).toBeTruthy();coinId=c!.id;
 });
 afterAll(async()=>{
  if(app) await app.close();
  await db.player.deleteMany({where:{username:{in:names}}});
  await db.$disconnect();
 });
 it('rejects user-supplied pool, flow, fee, replay clock or quantities that cannot settle; rolls back unchanged',async()=>{
  const a=actors[0], before=(await read(a)).json().trading;
  for(const extra of [{marketFlow:[]},{amm:{}},{baseReserve:8},{quoteReserve:20},{factor:2},{fee:0},{seed:'other'},{amount:-1},{amount:1e17},{amount:1e-12},{side:'sell',amount:10}]){
   const res=await post(a,{...buy(randomUUID(),0),...extra});expect([400,409]).toContain(res.statusCode);
  }
  expect((await read(a)).json().trading).toEqual(before);
 });
 it('concurrent retries affect one market, once; rebuilding the service preserves impact but never transfers it to another player',async()=>{
  const [a,b]=actors, id=randomUUID(), o=buy(id,0);
  const first=await Promise.all([post(a,o),post(a,o)]);
  expect(first.map(r=>r.statusCode)).toEqual([200,200]);
  const sa=(await read(a)).json().trading as TradeAccount;
  expect(sa.revision).toBe(1);expect(sa.history).toHaveLength(1);
  const f=sa.history[0];expect(f.amm).toBeDefined();
  const sb=(await read(b)).json().trading as TradeAccount;
  expect(sb.revision).toBe(0);expect(sb.cash).toBe(500);
  await app.close(); app=await makeApp(opts);
  expect((await read(a)).json().trading).toEqual(sa);
  const other=await post(b,o); expect(other.statusCode).toBe(200);
  const fb=(other.json().trading as TradeAccount).history[0];
  expect(fb.referencePrice).toBeCloseTo(f.referencePrice,9);
  expect(fb.quantity).toBe(f.quantity);
  const next=await post(a,buy(randomUUID(),1));expect(next.statusCode).toBe(200);
  const second=next.json().trading as TradeAccount;
  expect(second.history[0].referencePrice).toBeGreaterThan(f.referencePrice);
  expect((await post(a,o)).statusCode).toBe(200);
  expect((await read(a)).json().trading).toEqual(second);
  expect((await read(b)).json().trading.revision).toBe(1);
 });
 it('fails closed on a malformed stored flow without overwriting the existing account',async()=>{
  const a=actors[1], prior=(await read(a)).json();
  const damaged={...prior,trading:{...prior.trading,marketFlow:[{id:'damaged',factor:-1}]}};
  await db.playerState.update({where:{playerId:a.id},data:{data:damaged as Prisma.InputJsonValue}});
  // Capture the malicious fixture as stored by PostgreSQL JSONB, not the
  // pre-insertion JavaScript spelling of floating quote/flow numbers.
  const [persisted]=await db.$queryRaw<{data:string}[]>`SELECT data::text FROM "PlayerState" WHERE "playerId"=${a.id}::uuid`;
  expect((await read(a)).statusCode).toBeGreaterThanOrEqual(400);
  const rejected=await post(a,buy(randomUUID(),1));expect(rejected.statusCode).toBeGreaterThanOrEqual(400);
  const [raw]=await db.$queryRaw<{data:string}[]>`SELECT data::text FROM "PlayerState" WHERE "playerId"=${a.id}::uuid`;
  expect(raw.data).toBe(persisted.data);
 });
});
