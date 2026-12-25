import {randomUUID} from 'node:crypto';
import {afterAll,describe,expect,it} from 'vitest';
import {PrismaClient,Prisma} from '@prisma/client';
import fixture from '../engine/fixtures/v12-retained-paper-account.json';
import oldTheme from '../engine/fixtures/v12-themed-paper-account.json';
import {emptyProgress} from './src/contract';
import {activeWorld} from './src/world';
import {changeProgress,readProgress} from './src/progress';

const dsn=process.env.PULSE_TEST_DATABASE_URL;
if(!dsn)throw Error('Disposable PULSE_TEST_DATABASE_URL required');
const db=new PrismaClient({datasources:{db:{url:dsn}}});
const identities:string[]=[];
afterAll(async()=>{await db.player.deleteMany({where:{id:{in:identities}}});await db.$disconnect();});
describe('independent migration against an existing PostgreSQL v1.2 ledger',()=>{
 it('preserves the prior receipt index, wallet, holdings and ownership across a baseline change',async()=>{
  const a=fixture.account, prior=a.history[0], tick=fixture.tick+11, now=Date.now();
  const world=activeWorld(fixture.seed,new Date(now-tick*1000),()=>now);
  const old=await db.player.create({data:{
   username:'v12_'+randomUUID().replaceAll('-','').slice(0,20),passwordHash:'migration-fixture-no-auth',
   state:{create:{data:{...emptyProgress(),trading:a} as unknown as Prisma.InputJsonValue}},
   tradeReceipts:{create:a.history.map(f=>({orderId:f.id,intent:{coinId:f.coinId,side:f.side,amount:f.amount,revision:f.revision-1,limitPrice:null}}))}
  }});
  identities.push(old.id);
  const untouched=(await readProgress(db,old.id)).trading;
  expect(untouched.cash).toBe(a.cash);expect(untouched.positions).toEqual(a.positions);
  expect(untouched.history.map(f=>f.id)).toEqual(a.history.map(f=>f.id));
  const retry={action:'trade' as const,id:prior.id,revision:prior.revision-1,coinId:prior.coinId,side:prior.side as 'buy'|'sell',amount:prior.amount};
  const retried=await changeProgress(db,old.id,retry,world);expect(retried.trading).toEqual(untouched);
  const c=world.personalQuote(prior.coinId,untouched.marketFlow??[]).market!;
  expect(c).toBeTruthy();expect(Number.isFinite(c.price)).toBe(true);
  const o={...retry,id:randomUUID(),revision:untouched.revision,side:'buy' as const,amount:2};
  const pair=await Promise.all([changeProgress(db,old.id,o,world),changeProgress(db,old.id,o,world)]);
  expect(pair[0].trading).toEqual(pair[1].trading);
  const result=(await readProgress(db,old.id)).trading;
  expect(result.revision).toBe(untouched.revision+1);
  expect(result.history.slice(1)).toEqual(untouched.history);
  expect(result.cash).toBeCloseTo(untouched.cash+result.history[0].cashDelta,2);
  expect(await db.gameTradeReceipt.count({where:{playerId:old.id}})).toBe(3);
  const publicQuote=world.personalQuote(prior.coinId,[]).market!;
  const publicRef=world.sample().coins.find(x=>x.id===prior.coinId)!;
  expect(publicQuote.price).toBe(publicRef.price);
  expect(publicQuote.baseReserve).toBe(publicRef.baseReserve);
 });
 it('keeps an existing themed listing note, watch, study credit and replay on one original identity',async()=>{
  const a=oldTheme.account, id=a.positions[0].coinId, now=Date.now();
  const replay={id:randomUUID(),label:'original review',seed:oldTheme.seed,tick:oldTheme.tick};
  const world=activeWorld(oldTheme.seed,new Date(now-(oldTheme.tick+1)*1000),()=>now);
  const old=await db.player.create({data:{
   username:'v12_'+randomUUID().replaceAll('-','').slice(0,20),passwordHash:'migration-fixture-no-auth',
   state:{create:{data:{...emptyProgress(),trading:a,watchlist:[id],studied:[id],xp:2,notes:{[id]:'fictional notes'},replays:[replay]} as unknown as Prisma.InputJsonValue}}
  }});
  identities.push(old.id);
  const coin=world.coin(id)!;expect(coin.theme).toBe('cn');expect(coin.id).toBe(id);
  const checked=await changeProgress(db,old.id,{action:'study',coinId:id},world);
  expect(checked.studied).toEqual([id]);expect(checked.xp).toBe(2);
  const same=await changeProgress(db,old.id,{action:'watch',coinId:id,enabled:true},world);
  expect(same.watchlist).toEqual([id]);expect(same.notes[id]).toBe('fictional notes');expect(same.replays).toEqual([replay]);
  await expect(changeProgress(db,old.id,{action:'study',coinId:id+'-cn'},world)).rejects.toThrow();
  const updated=await changeProgress(db,old.id,{action:'note',coinId:id,text:'updated fictional note'},world);
  expect(updated.notes).toEqual({[id]:'updated fictional note'});expect(updated.trading.cash).toBe(a.cash);expect(updated.replays).toEqual([replay]);
 });

});
