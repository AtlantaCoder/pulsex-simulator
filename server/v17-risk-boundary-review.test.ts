/** Private negative-risk scenarios: owned disposable transport and DB only. */
import {randomBytes,randomUUID} from 'node:crypto';
import {once} from 'node:events';
import type {FastifyInstance} from 'fastify';
import {PrismaClient,Prisma} from '@prisma/client';
import {afterAll,beforeAll,describe,expect,it} from 'vitest';
import WebSocket from 'ws';
import {makeApp} from './src/app';
const dsn=process.env.PULSE_TEST_DATABASE_URL;if(!dsn)throw Error('Explicit disposable test database required');
const db=new PrismaClient({datasources:{db:{url:dsn}}});
const origin='https://private-negative-risk-audit.test', names:string[]=[],now=Date.now();
let app:FastifyInstance,wsUrl:string;
type Actor={id:string,cookie:string};
async function account():Promise<Actor>{
 const username='nr_'+randomBytes(8).toString('hex');names.push(username);
 const r=await app.inject({method:'POST',url:'/api/auth/register',headers:{origin},payload:{username,password:randomBytes(21).toString('base64url')}});
 expect(r.statusCode,r.body).toBe(200);return {id:r.json().user.id,cookie:String(r.headers['set-cookie']).split(';')[0]};
}
const get=(a:Actor)=>app.inject({method:'GET',url:'/api/progress',headers:{cookie:a.cookie}});
const post=(a:Actor,m:object,identity=a.id)=>app.inject({method:'POST',url:'/api/progress',headers:{origin,cookie:a.cookie,'x-pulsex-actor':identity},payload:m});
describe('authenticated private negative-risk command boundaries',()=>{
 beforeAll(async()=>{app=await makeApp({db,origins:[origin],secureCookie:true,now:()=>now,distDir:'/__pulsex_test_no_assets__'});wsUrl=(await app.listen({host:'127.0.0.1',port:0})).replace('http:','ws:')+'/ws';});
 afterAll(async()=>{if(app)await app.close();await db.player.deleteMany({where:{username:{in:names}}});await db.$disconnect();});
 it('typed private risk event is idempotent and never leaves the authorized wallet/clock boundary',async()=>{
  const a=await account(),b=await account();
  const issued=await post(a,{action:'createToken',requestId:randomUUID(),name:'Private fictional archive',ticker:'ARCVX',description:'Made up for the local simulation',theme:'classic'});
  expect(issued.statusCode,issued.body).toBe(200);
  const old=issued.json(),other=(await get(b)).json(),coinId=old.studio.coins[0].id;
  const action={action:'dump',requestId:randomUUID(),coinId};
  expect((await post(a,action,b.id)).statusCode).toBeGreaterThanOrEqual(400);
  expect((await post(b,action)).statusCode).toBe(404);
  for(const field of [{kind:'dump'},{createdTick:1},{seed:'invented'},{price:123},{amount:1000},{externalRecipients:['fictional']},{confidence:100}])
   expect((await post(a,{...action,...field})).statusCode).toBe(400);
  const twice=await Promise.all([post(a,action),post(a,action)]);
  for(const r of twice)expect(r.statusCode,r.body).toBe(200);
  const stored=(await get(a)).json(),clock=(await app.inject({method:'GET',url:'/api/market'})).json();
  expect(stored.studio.attention).toHaveLength(1);
  expect(stored.studio.attention[0]).toMatchObject({kind:'dump',coinId,seed:clock.seed,createdTick:clock.tick,requestId:action.requestId});
  expect(stored.trading).toEqual(old.trading);expect((await get(b)).json()).toEqual(other);
  expect((await post(a,{...action,action:'pump'})).statusCode).toBe(409);
  expect((await post(a,{...action,action:'pump',requestId:randomUUID()})).statusCode).toBe(429);
  const sockets=[new WebSocket(wsUrl,{origin}),new WebSocket(wsUrl,{origin,headers:{cookie:b.cookie}})];
  try{const first=await Promise.all(sockets.map(ws=>once(ws,'message')));
   for(const [raw] of first)expect(JSON.parse(String(raw))).toEqual({type:'snapshot',...clock});
   const next=await Promise.all(sockets.map(ws=>once(ws,'message')));
   for(const [raw] of next)expect(JSON.parse(String(raw))).toEqual({type:'tick',...clock});
  }finally{for(const ws of sockets)ws.terminate();}
  expect(clock).not.toHaveProperty('attention');expect(clock).not.toHaveProperty('posts');expect(clock).not.toHaveProperty('participants');
  const malformed={...stored,studio:{...stored.studio,attention:[{...stored.studio.attention[0],kind:'control-real-market'}]}};
  await db.playerState.update({where:{playerId:a.id},data:{data:malformed as Prisma.InputJsonValue}});
  expect((await get(a)).statusCode).toBe(503);expect((await post(a,action)).statusCode).toBe(503);
  expect((await db.playerState.findUniqueOrThrow({where:{playerId:a.id}})).data).toEqual(malformed);
 });
});
