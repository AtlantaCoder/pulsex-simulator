import {afterAll,beforeAll,describe,expect,it} from 'vitest';
import {mkdtemp, mkdir, writeFile, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import type { FastifyInstance } from 'fastify';
import {PrismaClient} from '@prisma/client';
import {makeApp} from './src/app.js';

const url=process.env.PULSE_TEST_DATABASE_URL;
if(!url)throw new Error('Provide an explicitly selected, disposable PULSE_TEST_DATABASE_URL');
const db=new PrismaClient({datasourceUrl:url});
describe('static delivery and API request budgets on one origin',()=>{
 let dir:string,app:FastifyInstance;
 const asset='/assets/game-A1b2_C3d4.js';
 beforeAll(async()=>{dir=await mkdtemp(join(tmpdir(),'pulsex-assets-test-'));await mkdir(join(dir,'assets'));await writeFile(join(dir,'index.html'),'<!doctype html><div id="root"></div>');await writeFile(join(dir,asset.substring(1)),'/* inert test fixture */');app=await makeApp({db,distDir:dir});await app.ready()});
 afterAll(async()=>{await app?.close();await db.$disconnect();if(dir)await rm(dir,{recursive:true,force:true})});
 it('preserves entry point after a warm-up wave and keeps API quota effective and separate',async()=>{
   for(let i=0;i<245;i++){const r=await app.inject({method:'GET',url:asset});expect(r.statusCode).toBe(200)}
   const chunk=await app.inject({method:'HEAD',url:asset});expect(chunk.headers['cache-control']).toContain('immutable');
   const home=await app.inject({method:'GET',url:'/'});expect(home.statusCode).toBe(200);expect(String(home.headers['cache-control'])).not.toContain('immutable');
   const result=await app.inject({method:'GET',url:'/api/market'});expect(result.statusCode).toBe(200);expect(result.headers['cache-control']).toBe('no-store');
   for(let i=1;i<240;i++){const r=await app.inject({method:'GET',url:'/api/market'});expect(r.statusCode).toBe(200)}
   expect((await app.inject({method:'GET',url:'/api/market'})).statusCode).toBe(429);
   expect((await app.inject({method:'GET',url:asset})).statusCode).toBe(200);
 });
});
