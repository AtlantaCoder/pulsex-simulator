/** Independent release integrity; no external market, financial service, or real statements. */
import {createHash} from 'node:crypto';
import {describe,expect,it} from 'vitest';
import {appendStudioAttention,appendStudioCoin,appendStudioPost,applyGuestStudioGrant,applyTrade,createMarket,EPOCH,initialStudioState,isStudioState,isTradeAccount,type StudioState,type TradeAccount} from './src';
import fixture from './fixtures/v142-prior-scenarios-review.json';
const {seed,count,tick}=fixture;
const state=()=>structuredClone(fixture.studio) as StudioState;
const wallet=()=>structuredClone(fixture.account) as TradeAccount;
const target=fixture.studio.coins[0].id;
const stamp=(type:string,n:number,t:number,world=seed)=>({seed:world,id:type+'-af412009-036e-4666-83d0-'+String(n).padStart(12,'0'),requestId:'review-new-'+type+'-'+n,createdTick:t});
const meta=stamp('sw',1,tick+15),draft={coinId:target};
const scenario=()=>appendStudioAttention(state(),draft,meta);
const hash=(x:unknown)=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const setup=(s:StudioState)=>createMarket(seed,{count}).setStudio(s).setPlayerFlow(wallet().marketFlow);

describe('independent private fictional interest-wave audit',()=>{
 it('the actual previous-release tape, candle, NPC awareness and credited wallet are not rewritten even with old political-looking labels',()=>{
  const a=wallet();expect(isTradeAccount(a)).toBe(true);expect(applyGuestStudioGrant(a)).toBe(a);
  for(const s of [state(),scenario()]){
   expect(isStudioState(s)).toBe(true);
   const e=createMarket(seed,{count,model:'crowd-2'}).setStudio(s).setPlayerFlow(a.marketFlow).seek(tick);expect(e.newsById(meta.id)).toBeNull();
   for(const h of fixture.history){
    expect(e.coin(h.id)?.price).toBe(h.price);
    expect(hash(e.fills(h.id,EPOCH+21,EPOCH+tick+1))).toBe(h.fills);
    expect(hash(e.candles(h.id,'1S',120))).toBe(h.candles);
    expect(hash(e.detail(h.id)?.participants.map(n=>n.awareNews??[]))).toBe(h.aware);
   }
  }
  expect(scenario().coins).toEqual(fixture.studio.coins);expect(scenario().posts).toEqual(fixture.studio.posts);
  const e=setup(scenario()).seek(tick+40),coin=e.coin(target)!;
  const after=applyTrade(a,{id:'audit-v150-new-settlement',coinId:target,revision:a.revision,side:'sell',amount:2},coin,EPOCH+e.tick);
  expect(isTradeAccount(after)).toBe(true);expect(after.guestGrant).toEqual(a.guestGrant);
  expect(after.history.slice(1)).toEqual(a.history);expect(after.cash).toBeCloseTo(a.cash+after.history[0].cashDelta,2);
  expect(after.positions[0].quantity).toBeCloseTo(a.positions[0].quantity-2,6);expect(a).toEqual(fixture.account);
 });
 it('the event starts on the immutable selected tick, changes only future funded decisions in the private simulation and remains bounded',()=>{
  const at=meta.createdTick,s=scenario(),live=setup(state()).seek(at),ordinary=setup(state()).seek(at);
  const before=live.snapshot();
  expect(s.attention).toEqual([{...meta,coinId:target}]);
  expect(s.coins).toEqual(state().coins);expect(s.posts).toEqual(state().posts);
  const repeat=appendStudioAttention(s,draft,{...meta,createdTick:at+125});
  expect(repeat).toBe(s);
  live.setStudio(s);
  expect(live.newsById(meta.id)).toMatchObject({id:meta.id,fictional:true,time:EPOCH+at,scenarioKind:'interest-wave',coinIds:[target]});
  expect(live.coin(target)?.interestWave).toMatchObject({id:meta.id,startsAt:EPOCH+at,endsAt:EPOCH+at+90});
  for(const c of before.coins){
   expect(live.coin(c.id)?.price).toBe(c.price);
   expect(live.fills(c.id,EPOCH+at-50,EPOCH+at+1)).toEqual(ordinary.fills(c.id,EPOCH+at-50,EPOCH+at+1));
  }
  const cold=setup(s).seek(at+92);live.seek(at+92);
  expect(live.snapshot()).toEqual(cold.snapshot());
  expect(live.coin(target)?.interestWave).toBeUndefined();
  const actual=live.fills(target,EPOCH+at+1,EPOCH+at+93,50000),plain=ordinary.seek(at+92).fills(target,EPOCH+at+1,EPOCH+at+93,50000);
  expect(actual.some(f=>f.studioNewsId===meta.id)).toBe(true);
  expect(actual.some(f=>f.studioNewsId!==meta.id)).toBe(true);
  expect(hash(actual.map(f=>[f.time,f.quantity,f.notional,f.markPrice]))).not.toBe(hash(plain.map(f=>[f.time,f.quantity,f.notional,f.markPrice])));
  expect(actual.filter(f=>f.studioNewsId===meta.id).every(f=>f.time<=EPOCH+at+90&&f.source==='npc'&&f.quantity>0&&f.notional>0)).toBe(true);
  expect(live.detail(target)!.participants.every(p=>p.cash>=0&&p.tokens>=0&&Number.isFinite(p.cash+p.tokens))).toBe(true);
  // Canonical funded NPC accounts (without the separate scaled player branch).
  const funded=createMarket(seed,{count}).setStudio(s).seek(at);
  const started=funded.detail(target)!.participants;
  funded.seek(at+92);
  const filled=funded.fills(target,EPOCH+at+1,EPOCH+at+93,50000);
  const final=funded.detail(target)!.participants;
  for(const old of started){
   const trades=filled.filter(f=>f.npcId===old.id);
   const p=final.find(n=>n.id===old.id)!;
   expect(p.cash).toBeCloseTo(old.cash+trades.reduce((sum,f)=>sum+(f.side==='buy'?-f.notional:f.notional),0),6);
   expect(p.tokens).toBeCloseTo(old.tokens+trades.reduce((sum,f)=>sum+(f.side==='buy'?f.quantity:-f.quantity),0),5);
  }
  expect(createMarket('different-private-world',{count}).setStudio(s).seek(at+120).newsById(meta.id)).toBeNull();
  live.seek(at-1);expect(live.newsById(meta.id)).toBeNull();expect(live.coin(target)?.interestWave).toBeUndefined();
  expect(wallet()).toEqual(fixture.account);
 });
 it('saved shape rejects forged authority and out-of-scope targets; cooldown and distinct request budget are independent from posts',()=>{
  const s=scenario(),at=meta.createdTick;
  for(const x of [{createdTick:-1},{seed:'wrong-seed'},{coinId:'sc-49db5ee0-6cc0-42bf-b9d3-000000000001'},{directPrice:500},{cash:1000},{recipientIds:['external']},{duration:200000}]){
   expect(isStudioState({...s,attention:[{...s.attention![0],...x}]})).toBe(false);
  }
  expect(()=>appendStudioAttention(s,draft,stamp('sw',2,at+119))).toThrow();
  let many=s;for(let i=1;i<16;i++)many=appendStudioAttention(many,draft,stamp('sw',i+2,at+i*120));
  expect(many.attention).toHaveLength(16);expect(many.posts).toEqual(s.posts);expect(isStudioState(many)).toBe(true);
  expect(appendStudioAttention(many,draft,stamp('sw',50,at+16*120)).attention).toHaveLength(17);
  expect(()=>appendStudioAttention(s,draft,{...meta,requestId:s.coins[0].requestId})).toThrow();
 });
 it('new contextual text is fictional label metadata and rejects author-supplied scope; preserves old unmarked semantics',()=>{
  let s=state();const minted=stamp('sc',8,tick+20);
  s=appendStudioCoin(s,{name:'Трамп Fictional',ticker:'TRF',description:'Entirely invented archival label',theme:'classic'},minted);
  s=appendStudioPost(s,{coinId:minted.id,title:'Trump fictional label',body:'Entirely imaginary story without real claims',kind:'fake'},stamp('sn',9,tick+25));
  expect(s.coins.at(-1)).toHaveProperty('contextual',true);
  expect(s.posts.at(-1)).toHaveProperty('contextual',true);
  const old=state();expect(s.coins[0]).toEqual(old.coins[0]);expect(s.posts[0]).toEqual(old.posts[0]);
  const e=setup(s).seek(tick+25),n=e.newsById(s.posts.at(-1)!.id)!;
  expect(e.coin(minted.id)?.topic).toBe('politics');
  expect(n.fictional).toBe(true);expect(n.creator).toBe('player');expect(n.topic).toBe('politics');
  const actors=e.detail(minted.id)!.participants;
  expect(actors.some(a=>a.interests?.includes('politics'))).toBe(true);
  expect(actors.some(a=>a.interests?.length&&!a.interests.includes('politics'))).toBe(true);
  expect(actors.every(a=>a.interests?.length===2&&new Set(a.interests).size===2)).toBe(true);
  expect(isStudioState({...s,coins:[s.coins[0],{...s.coins[1],contextual:false}]})).toBe(false);
  expect(initialStudioState()).not.toHaveProperty('attention');
 });
});
