import {describe,expect,it} from 'vitest';
import {appendStudioAttention,createMarket,EPOCH,isStudioState,isTradeAccount,STUDIO_MAX_ATTENTION,studioAttentionCooldown,type StudioAttentionDraft,type StudioState,type TradeAccount} from './src';
import fixture from './fixtures/v180-attention16.json';
const {seed,count,tick}=fixture;
const original=()=>structuredClone(fixture.studio) as StudioState;
const account=()=>structuredClone(fixture.account) as TradeAccount;
const target=fixture.studio.coins[0].id;
const stamp=(n:number,t:number)=>({seed,id:'sw-e1810000-0000-4000-8000-'+String(n).padStart(12,'0'),requestId:'v181-history-'+n,createdTick:t});
const draft:StudioAttentionDraft={coinId:target,kind:'dump',strength:'strong',duration:180};
describe('v1.8.1 immutable larger private scenario history',()=>{
 it('accepts the seventeenth event in the authentic v1.8 full-history fixture and changes only future SIM events',()=>{
  const old=original(),wallet=account(),meta=stamp(17,tick);
  expect(isStudioState(old)).toBe(true);expect(old.attention).toHaveLength(16);expect(isTradeAccount(wallet)).toBe(true);
  expect(()=>appendStudioAttention(old,draft,{...meta,createdTick:tick-1})).toThrow('COOLDOWN');
  const updated=appendStudioAttention(old,draft,meta);
  expect(updated.attention).toHaveLength(17);expect(updated.attention!.slice(0,16)).toEqual(old.attention);
  expect(updated.coins).toEqual(old.coins);expect(updated.posts).toEqual(old.posts);expect(isStudioState(updated)).toBe(true);
  expect(appendStudioAttention(updated,draft,{...meta,createdTick:tick+10000})).toBe(updated);
  expect(()=>appendStudioAttention(updated,{...draft,strength:'extreme'},meta)).toThrow('CONFLICT');
  expect(()=>appendStudioAttention(updated,draft,stamp(18,tick+209))).toThrow('COOLDOWN');
  const e=createMarket(seed,{count}).setStudio(old).setPlayerFlow(wallet.marketFlow).seek(tick-1),before=e.snapshot(),beforeTape=e.fills(target,EPOCH+tick-150,EPOCH+tick);
  e.setStudio(updated);
  expect(e.snapshot()).toEqual(before);expect(e.fills(target,EPOCH+tick-150,EPOCH+tick)).toEqual(beforeTape);expect(e.newsById(meta.id)).toBeNull();
  e.seek(tick);const unchanged=createMarket(seed,{count}).setStudio(old).setPlayerFlow(wallet.marketFlow).seek(tick);
  const now=e.coin(target)!,then=unchanged.coin(target)!;
  expect([now.price,now.quoteReserve,now.baseReserve,now.volume]).toEqual([then.price,then.quoteReserve,then.baseReserve,then.volume]);
  expect(e.newsById(meta.id)).toMatchObject({id:meta.id,time:EPOCH+tick,scenarioKind:'risk-wave',scenarioDuration:180});
  expect(e.newsById(old.attention![0].id)).not.toBeNull();
  expect(account()).toEqual(wallet);
  expect(createMarket('other-private-seed',{count}).setStudio(updated).seek(tick).newsById(meta.id)).toBeNull();
 },60000);
 it('retains all 512 bounded receipts, rejects 513 and accepts idempotent retries at capacity without truncation',()=>{
  expect(STUDIO_MAX_ATTENTION).toBe(512);
  const prior=original();let s=prior,next=tick;
  for(let n=17;n<=STUDIO_MAX_ATTENTION;n++){
   const event:StudioAttentionDraft={coinId:target,...(n%2?{kind:'dump' as const}:{}),strength:n%3?'normal':'extreme',duration:n%5?90:300};
   s=appendStudioAttention(s,event,stamp(n,next));next+=studioAttentionCooldown(event.duration);
  }
  expect(s.attention).toHaveLength(512);expect(s.attention!.slice(0,16)).toEqual(prior.attention);
  const t0=performance.now(),valid=isStudioState(s),validateMs=performance.now()-t0;
  expect(valid).toBe(true);
  expect(isStudioState({...s,attention:[...s.attention!,{...draft,...stamp(513,next)}]})).toBe(false);
  expect(()=>appendStudioAttention(s,draft,stamp(513,next))).toThrow('LIMIT');
  expect(appendStudioAttention(s,s.attention![0],s.attention![0])).toBe(s);
  expect(appendStudioAttention(s,s.attention!.at(-1)!,s.attention!.at(-1)!)).toBe(s);
  const raw=JSON.stringify(s),t1=performance.now(),market=createMarket(seed,{count}).setStudio(s),installMs=performance.now()-t1;
  for(const a of s.attention!){market.seek(a.createdTick);expect(market.newsById(a.id)?.time).toBe(EPOCH+a.createdTick);market.seek(a.createdTick-1);expect(market.newsById(a.id)).toBeNull();}
  expect(JSON.stringify(s)).toBe(raw);
  console.info(`v1.8.1 bounded history: ${s.attention!.length} receipts, ${raw.length} ASCII JSON bytes, validator ${validateMs.toFixed(1)} ms, install ${installMs.toFixed(1)} ms`);
 });
});
