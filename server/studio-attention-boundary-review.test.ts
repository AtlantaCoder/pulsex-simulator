/** Synthetic accounts, explicit disposable PG only. No external API or finance. */
import {randomBytes,randomUUID} from 'node:crypto';
import type {FastifyInstance} from 'fastify';
import {PrismaClient,Prisma} from '@prisma/client';
import {afterAll,beforeAll,describe,expect,it} from 'vitest';
import {makeApp} from './src/app';
const dsn=process.env.PULSE_TEST_DATABASE_URL;
if(!dsn)throw Error('Explicit disposable test database required');
const db=new PrismaClient({datasources:{db:{url:dsn}}});
const origin='https://private-attention-audit.test', names:string[]=[],now=Date.now();
let app:FastifyInstance;
type Actor={id:string,cookie:string};
async function account():Promise<Actor>{
 const username='ia_'+randomBytes(8).toString('hex');names.push(username);
 const r=await app.inject({method:'POST',url:'/api/auth/register',headers:{origin},payload:{username,password:randomBytes(21).toString('base64url')}});
 expect(r.statusCode,r.body).toBe(200);return {id:r.json().user.id,cookie:String(r.headers['set-cookie']).split(';')[0]};
}
const get=(a:Actor)=>app.inject({method:'GET',url:'/api/progress',headers:{cookie:a.cookie}});
const post=(a:Actor,m:object,identity=a.id)=>app.inject({method:'POST',url:'/api/progress',headers:{origin,cookie:a.cookie,'x-pulsex-actor':identity},payload:m});
describe('authenticated fictional attention command invariants',()=>{
 beforeAll(async()=>{app=await makeApp({db,origins:[origin],secureCookie:true,now:()=>now});});
 afterAll(async()=>{if(app)await app.close();await db.player.deleteMany({where:{username:{in:names}}});await db.$disconnect();});
 it('requires the current account and accepts exactly one concurrent private event, then fails closed on damaged saved scope',async()=>{
  const a=await account(),b=await account();
  const issued=await post(a,{action:'createToken',requestId:randomUUID(),name:'Private fictional archive',ticker:'ARCVX',description:'Made up for the local simulation',theme:'classic'});
  expect(issued.statusCode,issued.body).toBe(200);
  const old=issued.json(),other=(await get(b)).json(),coinId=old.studio.coins[0].id;
  const action={action:'pump',requestId:randomUUID(),coinId};
  expect((await post(a,action,b.id)).statusCode).toBeGreaterThanOrEqual(400);
  expect((await post(b,action)).statusCode).toBe(404);
  for(const field of [{createdTick:1},{seed:'invented'},{price:123},{amount:1000},{externalRecipients:['fictional']},{contextual:true}])
   expect((await post(a,{...action,...field})).statusCode).toBe(400);
  const twice=await Promise.all([post(a,action),post(a,action)]);
  for(const r of twice)expect(r.statusCode,r.body).toBe(200);
  const stored=(await get(a)).json(),clock=(await app.inject({method:'GET',url:'/api/market'})).json();
  expect(stored.studio.attention).toHaveLength(1);
  expect(stored.studio.attention[0]).toMatchObject({coinId,seed:clock.seed,createdTick:clock.tick,requestId:action.requestId});
  expect(stored.trading).toEqual(old.trading);expect((await get(b)).json()).toEqual(other);
  expect(clock).not.toHaveProperty('attention');expect(clock).not.toHaveProperty('posts');
  expect((await post(a,{...action,requestId:randomUUID()})).statusCode).toBe(429);
  const malformed={...stored,studio:{...stored.studio,attention:[{...stored.studio.attention[0],createdTick:-1}]}};
  await db.playerState.update({where:{playerId:a.id},data:{data:malformed as Prisma.InputJsonValue}});
  expect((await get(a)).statusCode).toBe(503);expect((await post(a,action)).statusCode).toBe(503);
  expect((await db.playerState.findUniqueOrThrow({where:{playerId:a.id}})).data).toEqual(malformed);
 });
});
