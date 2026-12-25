/** Independent release checks on persisted data and causal replay (no network). */
import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { appendStudioAttention, appendStudioCoin, applyGuestStudioGrant, createMarket, EPOCH, initialStudioState, isStudioState, type StudioState, type TradeAccount } from './src';
import fixture from './fixtures/v18-sixteen-wave-review.json';

const digest=(v:unknown)=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const ident=(n:number,prefix='sw-')=>prefix+'abcc0ade-745e-4d7f-9bea-'+n.toString(16).padStart(12,'0');
const meta=(n:number,seed:string,createdTick:number)=>({seed,createdTick,requestId:'review-release-'+n,id:ident(n)});
const coinId=ident(990001,'sc-');
function base(seed:string){return appendStudioCoin(initialStudioState(),{name:'Paper Juniper',ticker:'JPPR',description:'Entirely fictional paper fixture',theme:'nature'},{...meta(990001,seed,0),id:coinId});}

describe('v1.8.2 independent retention and archive integrity',()=>{
 it('does not reprice historical v1.8 records or reissue the wallet grant after repeated launches in one tick',()=>{
  const {seed,count,tick,target}=fixture,studio=structuredClone(fixture.studio) as StudioState,ledger=structuredClone(fixture.wallet) as TradeAccount;
  const world=(s:StudioState)=>createMarket(seed,{count}).setStudio(s).setPlayerFlow(ledger.marketFlow).seek(tick);
  const e=world(studio);expect(digest(e.coin(target))).toBe(fixture.digest.coin);expect(digest(e.detail(target)!.participants)).toBe(fixture.digest.actors);
  const t=tick+1,first=meta(999,seed,t),last=meta(101,seed,t); // reverse lexical IDs deliberately
  const pump={coinId:target,strength:'strong' as const,duration:300 as const},dump={coinId:target,kind:'dump' as const,strength:'extreme' as const,duration:30 as const};
  const a=appendStudioAttention(studio,pump,first),b=appendStudioAttention(a,dump,last);expect(b.attention!.slice(0,16)).toEqual(studio.attention);
  expect(appendStudioAttention(b,dump,{...last,createdTick:t+88})).toBe(b);expect(()=>appendStudioAttention(b,pump,last)).toThrow('CONFLICT');
  const revised=world(b);expect(digest(revised.coin(target))).toBe(fixture.digest.coin);expect(digest(revised.detail(target)!.participants)).toBe(fixture.digest.actors);
  expect(digest(revised.fills(target,EPOCH+tick-100,EPOCH+tick+1,50000))).toBe(fixture.digest.fills);expect(digest(revised.candles(target,'1S',90))).toBe(fixture.digest.candles);expect(digest(applyGuestStudioGrant(ledger))).toBe(fixture.digest.wallet);
  expect(revised.newsById(last.id)).toBeNull();revised.seek(t);expect(revised.coin(target)?.interestWave?.id).toBe(last.id);
  expect(revised.newsById(first.id)?.fictional).toBe(true);expect(revised.newsById(last.id)?.fictional).toBe(true);revised.seek(t+31);
  expect(revised.coin(target)?.interestWave).toBeUndefined();const reacted=revised.fills(target,EPOCH+t+1,EPOCH+t+32,10000).filter(f=>f.studioNewsId!==undefined);expect(reacted.every(f=>f.studioNewsId!==first.id)).toBe(true);
  const second=world(b).seek(t+31);expect(digest(revised.candles(target,'1S',30))).toBe(digest(second.candles(target,'1S',30)));expect(digest(ledger)).toBe(fixture.digest.wallet);
 },90000);
 it('600 simultaneous waves have the same executable trade flow as the one effective wave, while each receipt stays addressable',()=>{
  const seed='private-review-same-tick',origin=base(seed),baseTick=5;
  const entries=Array.from({length:600},(_,i)=>({coinId,...(i%2?{kind:'dump' as const}:{}),strength:'extreme' as const,duration:(i===599?30:300) as 30|300,...meta(i,seed,baseTick)}));
  const all={...origin,attention:entries},single={...origin,attention:entries.slice(-1)};
  const stableMarket=(s:StudioState)=>createMarket(seed,{count:3}).setStudio(s).seek(baseTick+40);
  expect(isStudioState(all)).toBe(true);const market=stableMarket(all),reference=stableMarket(single);
  const fills=(e:typeof market)=>e.fills(coinId,EPOCH+baseTick,EPOCH+baseTick+41,10000);
  const actual=fills(market),expected=fills(reference);expect(expected.length).toBeGreaterThan(0);expect(digest(actual)).toBe(digest(expected));expect(digest(market.candles(coinId,'1S',40))).toBe(digest(reference.candles(coinId,'1S',40)));
  expect(market.newsById(entries[0].id)?.fictional).toBe(true);expect(market.newsById(entries.at(-1)!.id)?.fictional).toBe(true);
 },60000);
 it('admits over 512 same-tick launches and rejects only an actual byte-full or malformed history, without evicting records',()=>{
  const seed='界'.repeat(128),origin=base(seed),draft={coinId,kind:'dump' as const,strength:'extreme' as const,duration:300 as const};
  const stamp=(n:number)=>({...meta(n,seed,1),requestId:n.toString(36).padStart(8,'0')+'x'.repeat(88)});
  const entry=(n:number)=>({...draft,...stamp(n)});const events=Array.from({length:600},(_,i)=>entry(i));
  const s:StudioState={...origin,attention:events};const then=performance.now();expect(isStudioState(s)).toBe(true);const validationMs=performance.now()-then;
  const more=appendStudioAttention(s,draft,stamp(600));expect(more.attention).toHaveLength(601);expect(more.attention!.slice(0,600)).toEqual(events);
  expect(isStudioState({...s,attention:[...events,entry(418)]})).toBe(false);expect(isStudioState({...s,attention:[...events,{...entry(601),duration:-1}]})).toBe(false);
  expect(isStudioState({...s,attention:[...events,{...entry(602),seed:'wrong world'}]})).toBe(false);
  const bytes=(c:unknown)=>Buffer.byteLength(JSON.stringify(c));const max=1024*1024;let waveBytes=2;const full=[];for(let i=0;;i++){const record=entry(i),increment=bytes(record)+(i?1:0);if(waveBytes+increment>max)break;full.push(record);waveBytes+=increment;}
  const retained:StudioState={...origin,attention:full};expect(isStudioState(retained)).toBe(true);expect(bytes(full)).toBe(waveBytes);
  const retainedBytes=bytes(retained),len=retained.attention!.length,last=stamp(len-1);expect(len).toBeGreaterThan(1000);expect(appendStudioAttention(retained,draft,last)).toBe(retained);expect(()=>appendStudioAttention(retained,draft,stamp(len))).toThrow('STORAGE_FULL');expect(retained.attention!.length).toBe(len);expect(isStudioState({...retained,attention:[...retained.attention!,entry(len)]})).toBe(false);
  expect(retained.attention![0]).toEqual(entry(0));expect(retained.attention!.at(-1)).toEqual(entry(len-1));console.log('independent archived boundary:',JSON.stringify({records:len,attentionBytes:bytes(retained.attention),studioBytes:retainedBytes,sampleValidated:600,validationMs}));
 },60000);
});
