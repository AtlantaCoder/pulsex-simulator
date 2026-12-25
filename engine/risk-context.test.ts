import {describe,expect,it} from 'vitest';
import {appendStudioAttention,appendStudioCoin,classifyStudioContext,createMarket,EPOCH,initialStudioState,isStudioState,STUDIO_NEWS_DURATION,STUDIO_ATTENTION_COOLDOWN,NPC_ROSTER_SIZE} from './src';
const count=9,seed='v17-fiction-only',at=100;
const meta=(type:string,n:number,t:number)=>({id:type+'-184785ce-535a-4520-8c31-'+String(n).padStart(12,'0'),requestId:'review-'+n,seed,createdTick:t});
const c=meta('sc',1,20),w=meta('sw',2,at),draft={name:'Imaginary TrumpCoin Russia',ticker:'FICTION',description:'Entirely fictional private simulation.',theme:'classic' as const};
const state=appendStudioCoin(initialStudioState(),draft,c),pump=appendStudioAttention(state,{coinId:c.id},w),dump=appendStudioAttention(state,{coinId:c.id,kind:'dump'},w);
const market=(s=state)=>createMarket(seed,{count}).setStudio(s);
describe('fictional risk scenario and contextual crowd assessment',()=>{
 it('uses neutral geographic labels and political references with no false pronoun or market prediction',()=>{
  expect(classifyStudioContext('TrumpCoin / Россия / United States')).toMatchObject({topic:'politics',labels:expect.arrayContaining(['Russia','United States','Political figure reference'])});
  expect(classifyStudioContext('Imaginary UK ChinaCoin')).toMatchObject({topic:'world',labels:expect.arrayContaining(['United Kingdom','China'])});
  expect(classifyStudioContext('tell us a fictional story').labels).toEqual([]);
  const e=market().seek(50),d=e.detail(c.id)!;
  expect(d.coin.context?.topic).toBe('politics');expect(d.participants).toHaveLength(NPC_ROSTER_SIZE);
  expect(d.participants.every(p=>p.profile?.expertise?.length===2&&Number.isFinite(p.memory?.realized)&&p.analysis&&p.analysis.confidence>=0&&p.analysis.confidence<=100&&p.analysis.riskPerception>=0&&p.analysis.riskPerception<=100&&p.analysis.asOf===EPOCH+50)).toBe(true);
  expect(new Set(d.participants.map(p=>p.analysis?.riskPerception)).size).toBeGreaterThan(3);
  expect(new Set(d.participants.map(p=>p.analysis?.confidence)).size).toBeGreaterThan(3);
 });
 it('delivers both scenarios at exact tick with no direct changes; different actual funded decisions may follow',()=>{
  const warm=market().seek(at),prev=warm.snapshot();
  warm.setStudio(dump);
  expect(warm.newsById(w.id)).toMatchObject({fictional:true,scenarioKind:'risk-wave',delivery:{at:EPOCH+at,pools:count+1,recipients:(count+1)*NPC_ROSTER_SIZE}});
  expect(warm.coin(c.id)?.interestWave).toEqual({id:w.id,startsAt:EPOCH+at,endsAt:EPOCH+at+STUDIO_NEWS_DURATION,kind:'dump'});
  for(const old of prev.coins){const now=warm.coin(old.id)!;expect([now.price,now.volume,now.baseReserve,now.quoteReserve]).toEqual([old.price,old.volume,old.baseReserve,old.quoteReserve]);expect(warm.detail(old.id)!.participants.every(p=>p.awareNews?.some(x=>x.id===w.id&&x.time===EPOCH+at))).toBe(true);}
  warm.seek(at+70);const p=market(pump).seek(at+70),cold=market(dump).seek(at+70);
  const a=warm.fills(c.id,EPOCH+at+1,EPOCH+at+71),b=p.fills(c.id,EPOCH+at+1,EPOCH+at+71);
  expect(a).toEqual(cold.fills(c.id,EPOCH+at+1,EPOCH+at+71));
  expect(warm.snapshot()).toEqual(cold.snapshot());expect(a.map(f=>[f.time,f.side,f.quantity,f.notional,f.markPrice])).not.toEqual(b.map(f=>[f.time,f.side,f.quantity,f.notional,f.markPrice]));
  const tagged=a.filter(f=>f.studioNewsId===w.id);expect(tagged.length).toBeGreaterThan(0);
  expect(tagged.every(f=>f.source==='npc'&&f.quantity>0&&f.notional>0)).toBe(true);
  expect(warm.detail(c.id)!.participants.every(n=>n.cash>=0&&n.tokens>=0)).toBe(true);
  expect(warm.candles(c.id,'1S',90).at(-1)?.close).toBeCloseTo(warm.coin(c.id)!.price,12);
  warm.seek(at+90);expect(warm.coin(c.id)?.interestWave).toBeUndefined();warm.seek(at-1);expect(warm.newsById(w.id)).toBeNull();
 });
 it('shares cap/cooldown and validates new metadata, preserving legacy old archives and duplicate semantics',()=>{
  expect(isStudioState(dump)).toBe(true);expect(appendStudioAttention(dump,{coinId:c.id,kind:'dump'},w)).toBe(dump);
  expect(()=>appendStudioAttention(dump,{coinId:c.id},w)).toThrow('CONFLICT');
  expect(()=>appendStudioAttention(pump,{coinId:c.id,kind:'dump'},w)).toThrow('CONFLICT');
  expect(()=>appendStudioAttention(dump,{coinId:c.id},meta('sw',3,at+STUDIO_ATTENTION_COOLDOWN-1))).toThrow('COOLDOWN');
  expect(isStudioState(appendStudioAttention(dump,{coinId:c.id},meta('sw',3,at+STUDIO_ATTENTION_COOLDOWN)))).toBe(true);
  expect(isStudioState({...dump,attention:[{...dump.attention![0],kind:'guaranteed'}]})).toBe(false);
  for(const model of ['crowd-2','crowd-3'] as const){
   const legacy=createMarket(seed,{count,model}).setStudio(state).seek(at+70),old=createMarket(seed,{count,model}).setStudio(dump).seek(at+70);
   expect(old.newsById(w.id)).toBeNull();expect(old.snapshot()).toEqual(legacy.snapshot());
  }
 });
});
