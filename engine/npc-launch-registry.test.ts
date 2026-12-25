import {describe,expect,it} from 'vitest';
import {appendStudioAttention,appendStudioPost,createMarket,EPOCH,initialStudioState,isStudioState} from './src';
import {activeLaunches,hash,launchAt,launchCount,NPC_LAUNCH_ACTIVE_BOUND,npcLaunchIdentity,canPublishAt} from './src/world-identity';
const seed='npc-launch-registry-190',make=(count=3)=>createMarket(seed,{count,npcLaunches:true});
describe('autonomous fictional launches',()=>{
 it('generates thousands of unique historical identities from a direct seek in bounded active space',()=>{
  const key=hash(seed),tick=7200;
  const total=launchCount(key,tick),active=activeLaunches(key,tick),ids=new Set<string>();
  for(let i=0;i<total;i++){const b=launchAt(key,i);ids.add(b.id);expect(npcLaunchIdentity(seed,b.id)).toEqual(b);expect(canPublishAt(seed,b.id,b.born)).toBe(true);expect(canPublishAt(seed,b.id,b.born+b.period)).toBe(false);expect(canPublishAt('other',b.id,b.born)).toBe(false)}
  expect(ids.size).toBe(total);expect(total).toBeGreaterThanOrEqual(2400);expect(active.length).toBeLessThanOrEqual(NPC_LAUNCH_ACTIVE_BOUND);expect(active.length).toBeGreaterThan(30);
  const e=make().seek(tick);expect(e.npcRegistryCount()).toBe(total);expect(e.npcRegistryCount({retired:true})).toBe(total-active.length);
  const retired=e.npcRegistry(2,0,{retired:true,sort:'oldest'});expect(retired.map(c=>c.id)).toEqual([launchAt(key,0).id,launchAt(key,1).id]);
  expect(retired.every(c=>c.lifecycle==='retired'&&c.creator==='npc'&&c.launch&&c.description)).toBe(true);
  expect(e.npcRegistry(1,0,{query:retired[0].id})[0]?.id).toBe(retired[0].id);
  expect(e.npcRegistry(1,0,{retired:true,query:retired[0].ticker})[0]?.id).toBe(retired[0].id);
  const far=make().seek(30_000);expect(far.npcRegistry(1,0,{query:retired[0].ticker})[0]?.id).toBe(retired[0].id);expect(far.npcRegistry(1,0,{query:retired[0].name})[0]?.id).toBe(retired[0].id);
  expect(e.npcRegistryCount({query:retired[0].launch!.familyNameRu})).toBeGreaterThan(0);
  const now=e.npcRegistry(1)[0],history=e.creatorHistory(now.launch!.creatorId,3);expect(history[0]?.id).toBe(now.id);expect(history).toHaveLength(3);expect(history.every(c=>c.launch?.creatorId===now.launch?.creatorId)).toBe(true);
 },90000);
 it('uses deterministic funded swaps, shared family stories and a smaller actual actor pool; archived charts never regenerate the future',()=>{
  const key=hash(seed),b=launchAt(key,10),tick=b.born+60,e=make().seek(tick),c=e.coin(b.id)!;
  const detail=e.detail(b.id)!,history=e.fills(b.id,EPOCH+b.born,EPOCH+tick+1,50000);
  expect(c.creator).toBe('npc');expect(c.npcCount).toBe(b.rosterSize);expect(detail.participants).toHaveLength(b.rosterSize);expect(detail.developer.name).toBe(c.launch!.creatorName);
  expect(history.length).toBeGreaterThan(0);expect(history.every(f=>detail.participants.some(a=>a.id===f.npcId))).toBe(true);
  expect(detail.participants.every(a=>a.cash>=0&&a.tokens>=0&&Number.isFinite(a.cash+a.tokens))).toBe(true);
  expect(e.newsById(c.launch!.familyId)?.coinIds).toEqual(expect.arrayContaining([b.id,...c.launch!.relatedCoinIds]));
  expect(e.candles(b.id,'1S',90).at(-1)?.close).toBe(c.price);
  const base=createMarket(seed,{count:3}).seek(tick),baseCoin=base.snapshot().coins[0];
  expect(e.coin(baseCoin.id)).toEqual(baseCoin);expect(base.coin(b.id)).toBeNull();
  const pre=e.fills(b.id,EPOCH+b.born,EPOCH+tick+1,50000);
  e.seek(b.born+b.period+1);expect(e.coin(b.id)?.lifecycle).toBe('retired');expect(e.fills(b.id,EPOCH+b.born,EPOCH+tick+1,50000)).toEqual(pre);
  expect(e.coin(b.id)).toEqual(make().seek(b.born+b.period+1).coin(b.id));e.seek(b.born-1);expect(e.coin(b.id)).toBeNull();
 },90000);
 it('admits private pump/dump/news on active generated tokens, with exact recipient counts and causality retained',()=>{
  const key=hash(seed),b=launchAt(key,20),tick=b.born+15,id=b.id;
  const e=make().seek(tick),before=e.coin(id)!,m=(n:number,prefix='sw-')=>({seed,id:prefix+'ec11d901-03de-4473-8500-'+String(n).padStart(12,'0'),requestId:'nx-'+n,createdTick:tick});
  const pump=appendStudioAttention(initialStudioState(),{coinId:id,strength:'strong',duration:30},m(1)),dump=appendStudioAttention(pump,{coinId:id,kind:'dump',strength:'extreme',duration:60},m(2));
  const all=appendStudioPost(dump,{coinId:id,title:'Fictional story',body:'Only simulation lore',kind:'report'},m(3,'sn-'));
  expect(isStudioState(all)).toBe(true);
  const snapshot=e.snapshot(),next=e.setStudio(all).coin(id)!;
  expect([next.price,next.quoteReserve,next.volume]).toEqual([before.price,before.quoteReserve,before.volume]);expect(next.interestWave?.id).toBe(m(2).id);
  expect(e.newsById(m(2).id)?.delivery).toMatchObject({pools:snapshot.coins.length,recipients:snapshot.npcPopulation?.total});
  e.seek(tick+10);const emitted=e.fills(id,EPOCH+tick+1,EPOCH+tick+11,50000);
  expect(emitted.some(f=>f.studioNewsId===m(2).id)).toBe(true);
  expect(emitted.every(f=>f.studioNewsId!==m(1).id)).toBe(true);
 },90000);
});
