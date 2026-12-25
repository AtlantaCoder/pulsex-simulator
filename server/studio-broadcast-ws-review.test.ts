/** Real owned transport and disposable DB: player headlines never use the public clock. */
import {randomBytes,randomUUID} from 'node:crypto';
import {once} from 'node:events';
import type {FastifyInstance} from 'fastify';
import {PrismaClient,Prisma} from '@prisma/client';
import {afterAll,beforeAll,describe,expect,it} from 'vitest';
import WebSocket from 'ws';
import {makeApp} from './src/app';
import {createMarket} from '../engine/src';
const url=process.env.PULSE_TEST_DATABASE_URL;
if(!url)throw Error('Explicit disposable test DSN required');
const db=new PrismaClient({datasources:{db:{url}}});
const origin='https://broadcast-clock.test',now=Date.now(),user='clock_'+randomBytes(6).toString('hex');
let app:FastifyInstance,wsUrl:string;
describe('private news never appears in public transport',()=>{
 beforeAll(async()=>{
  app=await makeApp({db,origins:[origin],secureCookie:true,now:()=>now,distDir:'/__pulsex_test_no_assets__'});
  wsUrl=(await app.listen({host:'127.0.0.1',port:0})).replace('http:','ws:')+'/ws';
 });
 afterAll(async()=>{if(app)await app.close();await db.player.deleteMany({where:{username:user}});await db.$disconnect();});
 it('anonymous and authenticated sockets receive clock shape only even immediately after committed private news',async()=>{
  const reg=await app.inject({method:'POST',url:'/api/auth/register',headers:{origin},payload:{username:user,password:randomBytes(19).toString('base64url')}});
  expect(reg.statusCode,reg.body).toBe(200);
  const a=reg.json().user.id,cookie=String(reg.headers['set-cookie']).split(';')[0];
  const clock=(await app.inject({method:'GET',url:'/api/market'})).json();
  const e=createMarket(clock.seed,{count:clock.count}).seek(clock.tick);
  const c=e.snapshot().coins[0],headers={origin,cookie,'x-pulsex-actor':a};
  const action={action:'publishNews',coinId:c.id,title:'Private fictional cobalt observatory',body:'Only simulated NPCs read this dispatch.',kind:'fake',requestId:randomUUID()};
  for(const field of [{broadcast:true},{createdTick:1},{delivery:{scope:'sandbox',at:1,pools:222,recipients:99999}},{recipientIds:['not-person']}])
   expect((await app.inject({method:'POST',url:'/api/progress',headers,payload:{...action,...field}})).statusCode).toBe(400);
  const p=await app.inject({method:'POST',url:'/api/progress',headers,payload:action});expect(p.statusCode,p.body).toBe(200);
  const progress=p.json();expect(progress.studio.posts[0]).toMatchObject({broadcast:true,seed:clock.seed,createdTick:clock.tick});
  const sockets=[new WebSocket(wsUrl,{origin}),new WebSocket(wsUrl,{origin,headers:{cookie}})];
  try{
   const first=await Promise.all(sockets.map(ws=>once(ws,'message')));
   for(const [raw] of first)expect(JSON.parse(String(raw))).toEqual({type:'snapshot',...clock});
   const next=await Promise.all(sockets.map(ws=>once(ws,'message')));
   for(const [raw] of next)expect(JSON.parse(String(raw))).toEqual({type:'tick',...clock});
  }finally{for(const ws of sockets)ws.terminate();}
  expect((await app.inject({method:'GET',url:'/api/market'})).json()).toEqual(clock);
  const damaged={...progress,studio:{...progress.studio,posts:[{...progress.studio.posts[0],broadcast:false}]}};
  await db.playerState.update({where:{playerId:a},data:{data:damaged as Prisma.InputJsonValue}});
  expect((await app.inject({method:'GET',url:'/api/progress',headers:{cookie}})).statusCode).toBe(503);
  expect((await app.inject({method:'POST',url:'/api/progress',headers,payload:action})).statusCode).toBe(503);
  expect((await db.playerState.findUniqueOrThrow({where:{playerId:a}})).data).toEqual(damaged);
 },30000);
});
