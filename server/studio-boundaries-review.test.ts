/** Independent private-scope and migration checks. Uses only synthetic account data. */
import {randomBytes,randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {PrismaClient,Prisma} from '@prisma/client';
import type {FastifyInstance} from 'fastify';
import {afterAll,beforeAll,describe,expect,it} from 'vitest';
import {makeApp} from './src/app';
import {applyGuestStudioGrant, type TradeAccount} from '../engine/src';
import fixture from '../engine/fixtures/v13-retained-studio-account.json';

const url=process.env.PULSE_TEST_DATABASE_URL;
if(!url)throw Error('Refusing to run without the test DSN');
const db=new PrismaClient({datasources:{db:{url}}});
const origin='https://studio-audit.test', names:string[]=[];
type Actor={id:string,cookie:string};let app:FastifyInstance;
let now=Date.now();
async function account(){
 const username='iu_'+randomUUID().replaceAll('-','').slice(0,14);names.push(username);
 const r=await app.inject({method:'POST',url:'/api/auth/register',headers:{origin,'content-type':'application/json'},payload:{username,password:randomBytes(24).toString('base64url')}});
 expect(r.statusCode,r.body).toBe(200);
 return {id:r.json().user.id as string,cookie:String(r.headers['set-cookie']).split(';')[0]};
}
const get=(a:Actor)=>app.inject({method:'GET',url:'/api/progress',headers:{cookie:a.cookie}});
const commit=(a:Actor,body:object,identity=a.id,site=origin)=>app.inject({method:'POST',url:'/api/progress',headers:{origin:site,cookie:a.cookie,'x-pulsex-actor':identity,'content-type':'application/json'},payload:body});
const coin=(name:string)=>({action:'createToken',requestId:randomUUID(),name:'Тестовый объект '+name,ticker:name,description:'Вымышленная модель.',theme:'classic'});
const report=(coinId:string)=>({action:'publishNews',coinId,requestId:randomUUID(),title:'Ночной цветок',body:'Вымышленный сад цветёт ночью.',kind:'fake'});
describe('independent PostgreSQL private studio invariants',()=>{
 beforeAll(async()=>{app=await makeApp({db,origins:[origin],secureCookie:true,now:()=>now});});
 afterAll(async()=>{if(app)await app.close();await db.player.deleteMany({where:{username:{in:names}}});await db.$disconnect();});
 it('requires current origin/session and actor, refuses client-specified mint/clock and never creates tradable value on mint',async()=>{
  const a=await account(),b=await account(),original=(await get(a)).json(),c=coin('QRV7');
  expect((await commit(a,c,b.id)).statusCode).toBeGreaterThanOrEqual(400);
  expect((await commit(a,c,a.id,'https://other.invalid')).statusCode).toBeGreaterThanOrEqual(400);
  for(const field of [{createdTick:1},{seed:'invented'},{cash:42},{quantity:30},{playerId:b.id}]){
   expect((await commit(a,{...c,...field})).statusCode).toBe(400);
  }
  expect((await get(a)).json()).toEqual(original);
  const added=await commit(a,c);expect(added.statusCode,added.body).toBe(200);
  const id=added.json().studio.coins[0].id;
  expect(added.json().trading).toEqual(original.trading);
  expect((await commit(b,report(id))).statusCode).toBe(404);
  expect((await commit(b,{action:'trade',id:randomUUID(),coinId:id,side:'buy',amount:3,revision:0})).statusCode).toBe(404);
  expect((await get(b)).json()).toMatchObject({studio:{coins:[],posts:[]},trading:{cash:500,positions:[],history:[]}});
  const news=await commit(a,report(id));expect(news.statusCode,news.body).toBe(200);
  expect(news.json().trading).toEqual(original.trading);
  const clock=await app.inject({method:'GET',url:'/api/market'});expect(clock.body).not.toContain(id);expect(clock.body).not.toContain('Ночной цветок');
 });
 it('bounds creation per account across request types; retries of accepted intent remain free after budget is full',async()=>{
  const a=await account(),b=await account(),c=coin('QRU9');
  const r=await commit(a,c);expect(r.statusCode,r.body).toBe(200);
  const aId=r.json().studio.coins[0].id;
  for(let n=0;n<7;n++){const q=await commit(a,report(aId));expect(q.statusCode,q.body).toBe(200);}
  expect((await commit(a,report(aId))).statusCode).toBe(429);
  expect((await commit(a,c)).statusCode).toBe(200);
  expect((await commit(b,c)).statusCode).toBe(200);
  const summary=(await get(a)).json();
  expect(summary.studio.posts).toHaveLength(7);expect(summary.studio.coins).toHaveLength(1);
  now+=61_000;expect((await commit(a,report(aId))).statusCode).toBe(200);
 });
 it('runs real upgrade SQL over a populated v1.3 wallet; refuses malformed studio later without resetting any funds',async()=>{
  const a=await account(),prev=(await get(a)).json();delete prev.studio;
  prev.trading=fixture.account;
  await db.playerState.update({where:{playerId:a.id},data:{data:prev as Prisma.InputJsonValue}});
  const storedBefore=(await db.playerState.findUniqueOrThrow({where:{playerId:a.id}})).data as {trading: typeof fixture.account};
  expect(storedBefore.trading.cash).toBe(fixture.account.cash);
  expect(storedBefore.trading.positions).toEqual(fixture.account.positions);
  // Read only the checked-in, owned migration; joins/statement wrappers are not needed.
  const source=readFileSync(new URL('./prisma/migrations/20261225010000_personal_studio/migration.sql',import.meta.url),'utf8');
  const update=source.match(/UPDATE "PlayerState"[\s\S]*?;/)?.[0];if(!update)throw Error('Migration changed; review its statement before running');
  await db.$executeRawUnsafe(update); // static migration, no user input
  const p=(await get(a)).json();expect(p.trading).toEqual(storedBefore.trading);expect(p.studio).toEqual({version:1,coins:[],posts:[]});
  const q=await commit(a,coin('QRST1'));expect(q.statusCode,q.body).toBe(200);
  expect(q.json().trading).toEqual(storedBefore.trading);
  await db.$executeRawUnsafe(update);expect((await get(a)).json()).toEqual(q.json());
  const malformed={...q.json(),studio:{...q.json().studio,posts:'invalid'}};
  await db.playerState.update({where:{playerId:a.id},data:{data:malformed as Prisma.InputJsonValue}});
  expect((await get(a)).statusCode).toBe(503);expect((await commit(a,coin('QRX1'))).statusCode).toBe(503);
  expect((await db.playerState.findUniqueOrThrow({where:{playerId:a.id}})).data).toEqual(malformed);
 });
 it('authenticated API rejects all guest-claim commands; an injected guest-only receipt fails closed instead of being spent',async()=>{
  const a=await account(), old=(await get(a)).json();
  for(const payload of [{action:'grantStudioBonus'},{action:'claimGuestGrant',amount:1000},
    {...coin('RSD8'),guestGrant:{id:'studio-owner-1000',cents:100000,afterRevision:0}}]){
   expect((await commit(a,payload)).statusCode).toBe(400);
  }
  expect((await get(a)).json()).toEqual(old);
  const injected={...old,trading:applyGuestStudioGrant(structuredClone(old.trading) as TradeAccount)};
  await db.playerState.update({where:{playerId:a.id},data:{data:injected as Prisma.InputJsonValue}});
  expect((await get(a)).statusCode).toBe(503);
  expect((await commit(a,coin('RSX8'))).statusCode).toBe(503);
  expect((await db.playerState.findUniqueOrThrow({where:{playerId:a.id}})).data).toEqual(injected);
 });

});
