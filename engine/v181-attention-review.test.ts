/** Independent prior v1.8 fixture and unchanged historical-tape checks. */
import {createHash} from 'node:crypto';
import {describe,expect,it} from 'vitest';
import {appendStudioAttention,appendStudioCoin,applyGuestStudioGrant,createMarket,EPOCH,initialStudioState,isStudioState,isTradeAccount,STUDIO_ATTENTION_STORAGE_BYTES,type StudioState,type TradeAccount} from './src';
import fixture from './fixtures/v18-sixteen-wave-review.json';
const {seed,count,tick,target}=fixture;
const h=(x:unknown)=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const source=()=>structuredClone(fixture.studio) as StudioState;
const account=()=>structuredClone(fixture.wallet) as TradeAccount;
const stamp=(n:number,createdTick=tick,world=seed)=>({seed:world,createdTick,id:'sw-12a33cab-4abc-4abc-bac0-'+n.toString().padStart(12,'0'),requestId:'review-new-'+n});
const setup=(s:StudioState)=>createMarket(seed,{count}).setStudio(s).setPlayerFlow(account().marketFlow);
describe('independent v1.8.1 capacity-only historical integrity',()=>{
 it('preserves actual prior16 state, current-model tape and wallet; seventeenth event is additive and nonretroactive',()=>{
  const s=source(),a=account(),old=setup(s).seek(tick);expect(isStudioState(s)).toBe(true);expect(s.attention).toHaveLength(16);expect(isTradeAccount(a)).toBe(true);expect(applyGuestStudioGrant(a)).toBe(a);
  expect(h(old.coin(target))).toBe(fixture.digest.coin);expect(h(old.fills(target,EPOCH+tick-100,EPOCH+tick+1,50000))).toBe(fixture.digest.fills);expect(h(old.candles(target,'1S',90))).toBe(fixture.digest.candles);expect(h(old.detail(target)!.participants)).toBe(fixture.digest.actors);expect(h(a)).toBe(fixture.digest.wallet);
  const meta=stamp(17),draft={coinId:target,kind:'dump' as const,strength:'strong' as const,duration:180 as const};
  const next=appendStudioAttention(s,draft,meta);expect(next.attention).toHaveLength(17);expect(next.attention!.slice(0,16)).toEqual(s.attention);expect(next.coins).toEqual(s.coins);expect(next.posts).toEqual(s.posts);
  expect(appendStudioAttention(next,draft,{...meta,createdTick:tick+10000})).toBe(next);expect(()=>appendStudioAttention(next,{coinId:target},meta)).toThrow('CONFLICT');
  expect(appendStudioAttention(next,{coinId:target},stamp(18,tick)).attention).toHaveLength(18);expect(()=>appendStudioAttention(next,{coinId:target},stamp(18,tick+210,'other-world'))).toThrow('NOT_FOUND');
  const live=setup(next).seek(tick);expect(live.newsById(meta.id)?.fictional).toBe(true);expect(live.coin(target)?.price).toBe(old.coin(target)?.price);expect(h(live.fills(target,EPOCH+tick-100,EPOCH+tick+1,50000))).toBe(fixture.digest.fills);expect(h(live.candles(target,'1S',90))).toBe(fixture.digest.candles);
  live.seek(tick-1);old.seek(tick-1);expect(live.newsById(meta.id)).toBeNull();expect(h(live.detail(target)!.participants)).toBe(h(old.detail(target)!.participants));expect(h(live.coin(target))).toBe(h(old.coin(target)));
  expect(createMarket('other-world',{count:3}).setStudio(next).seek(tick+10).newsById(meta.id)).toBeNull();expect(h(a)).toBe(fixture.digest.wallet);
 },60000);
 it('validates old 512-record multibyte histories and enforces actual storage bytes, not a count',()=>{
  const world='界'.repeat(128),coinId='sc-11334cab-4abc-4abc-ba10-000000000001';let s=appendStudioCoin(initialStudioState(),{name:'Private Fiction',ticker:'FIC',description:'Synthetic research fixture',theme:'classic'},{id:coinId,seed:world,createdTick:0,requestId:'review-coin'});
  for(let i=0;i<512;i++)s=appendStudioAttention(s,{coinId,kind:'dump',strength:'extreme',duration:300},{...stamp(i+1,i*330+1,world),requestId:'r'+i.toString().padStart(3,'0')+'x'.repeat(92)});
  expect(s.attention).toHaveLength(512);const started=performance.now();expect(isStudioState(s)).toBe(true);const validationMs=performance.now()-started;
  const bytes=Buffer.byteLength(JSON.stringify(s));expect(bytes).toBeLessThan(400000);
  const tooMany={...s,attention:[...s.attention!,{...s.attention!.at(-1),id:stamp(600).id,requestId:'review-extra',createdTick:512*330+1}]};expect(isStudioState(tooMany)).toBe(true);expect(appendStudioAttention(s,{coinId},stamp(600,512*330+1,world)).attention).toHaveLength(513);
  const attention=[...s.attention!];let size=Buffer.byteLength(JSON.stringify(attention)),i=601;
  while(true){const extra={...attention[0],...stamp(i++,1,world)},cost=Buffer.byteLength(JSON.stringify(extra))+1;
   if(size+cost>STUDIO_ATTENTION_STORAGE_BYTES){
    const full={...s,attention};expect(isStudioState(full)).toBe(true);expect(isStudioState({...s,attention:[...attention,extra]})).toBe(false);
    expect(()=>appendStudioAttention(full,extra,extra)).toThrow('STORAGE_FULL');expect(appendStudioAttention(full,attention[0],attention[0])).toBe(full);break;
   }attention.push(extra);size+=cost;
  }
  const duplicate={...s,attention:[...s.attention!.slice(0,-1),{...s.attention!.at(-1),requestId:s.attention![0].requestId}]};expect(isStudioState(duplicate)).toBe(false);
  const e=createMarket(world,{count:3}).setStudio(s).seek(1);expect(e.newsById(s.attention![0].id)).toBeTruthy();expect(e.newsById(s.attention!.at(-1)!.id)).toBeNull();expect(s.attention).toHaveLength(512);
  console.log('independent full-history boundary',JSON.stringify({records:s.attention!.length,bytes,validationMs}));
 },60000);
});
