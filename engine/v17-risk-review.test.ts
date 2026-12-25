/** Independent SIM-only negative-risk event and previous-model accounting/replay audit. */
import {createHash} from 'node:crypto';
import {describe,expect,it} from 'vitest';
import {appendStudioAttention,appendStudioCoin,appendStudioPost,applyGuestStudioGrant,applyTrade,createMarket,EPOCH,initialStudioState,isStudioState,isTradeAccount,classifyStudioContext,type StudioState,type TradeAccount} from './src';
import fixture from './fixtures/v16-retained-risk-review.json';
const {seed,count,tick}=fixture;
const state=()=>structuredClone(fixture.studio) as StudioState;
const wallet=()=>structuredClone(fixture.account) as TradeAccount;
const target=fixture.studio.coins[0].id;
const stamp=(type:string,n:number,t:number,world=seed)=>({seed:world,id:type+'-af512009-036e-4666-83d0-'+String(n).padStart(12,'0'),requestId:'review-new-'+type+'-'+n,createdTick:t});
const meta=stamp('sw',11,tick+45),draft={coinId:target,kind:'dump' as const};
const risk=()=>appendStudioAttention(state(),draft,meta);
const hash=(x:unknown)=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const setup=(s:StudioState)=>createMarket(seed,{count}).setStudio(s).setPlayerFlow(wallet().marketFlow);

describe('independent fictional negative-risk scenario and live-ledger migration',()=>{
 it('the explicit prior v1.6 archive preserves genuine past tape, pump receipt, NPC-awareness and +1000 guest-only credit',()=>{
  const a=wallet();expect(isTradeAccount(a)).toBe(true);expect(applyGuestStudioGrant(a)).toBe(a);
  for(const s of [state(),risk()]){
   const e=createMarket(seed,{count,model:'crowd-3'}).setStudio(s).setPlayerFlow(a.marketFlow).seek(tick);
   expect(isStudioState(s)).toBe(true);expect(e.newsById(meta.id)).toBeNull();
   for(const h of fixture.history){
    expect(e.coin(h.id)?.price).toBe(h.price);
    expect(hash(e.fills(h.id,EPOCH+21,EPOCH+tick+1))).toBe(h.fills);
    expect(hash(e.candles(h.id,'1S',120))).toBe(h.candles);
    expect(hash(e.detail(h.id)?.participants.map(n=>n.awareNews??[]))).toBe(h.aware);
   }
  }
  const archive=createMarket(seed,{count,model:'crowd-3'}).setStudio(risk()).seek(meta.createdTick+30);
  expect(archive.newsById(meta.id)).toBeNull();expect(archive.coin(target)?.interestWave?.id).not.toBe(meta.id);
  expect(risk().attention?.[0]).toEqual(fixture.studio.attention![0]);expect(risk().attention?.[0]).not.toHaveProperty('kind');
  expect(risk().coins).toEqual(fixture.studio.coins);expect(risk().posts).toEqual(fixture.studio.posts);
  const e=setup(risk()).seek(meta.createdTick+40),coin=e.coin(target)!;
  expect(e.fills(target,EPOCH+21,EPOCH+e.tick+1).some(f=>f.source==='player')).toBe(false);
  const order={id:'audit-v17-new-settlement',coinId:target,revision:a.revision,side:'sell' as const,amount:2};
  const b=applyTrade(a,order,coin,EPOCH+e.tick);
  expect(isTradeAccount(b)).toBe(true);expect(b.guestGrant).toEqual(a.guestGrant);
  expect(b.history.slice(1)).toEqual(a.history);expect(b.history[0].amm?.flow.model).toBe('crowd-5');
  expect(b.cash).toBeCloseTo(a.cash+b.history[0].cashDelta,2);expect(b.positions[0].quantity).toBeCloseTo(a.positions[0].quantity-2,6);
  expect(applyTrade(b,order,coin,EPOCH+e.tick)).toEqual(b);expect(applyGuestStudioGrant(b)).toBe(b);
  e.setPlayerFlow(b.marketFlow);
  expect(e.fills(target,EPOCH+e.tick,EPOCH+e.tick+1).filter(f=>f.source==='player').map(f=>f.orderId)).toEqual([order.id]);
  expect(isTradeAccount({...b,marketFlow:b.marketFlow?.map((f,i)=>i===0?{...f,model:'crowd-5'}:f)})).toBe(false);
  expect(a).toEqual(fixture.account);
 });
 it('a new negative-risk event does not force trade or price changes, remains player-private, and generates accounted future NPC decisions',()=>{
  const at=meta.createdTick,s=risk(),live=setup(state()).seek(at),ordinary=setup(state()).seek(at);
  const before=live.snapshot();
  expect(s.attention?.at(-1)).toEqual({...meta,...draft});
  expect(s.coins).toEqual(state().coins);expect(s.posts).toEqual(state().posts);
  const repeat=appendStudioAttention(s,draft,{...meta,createdTick:at+125});expect(repeat).toBe(s);
  live.setStudio(s);
  expect(live.newsById(meta.id)).toMatchObject({id:meta.id,fictional:true,time:EPOCH+at,scenarioKind:'risk-wave',coinIds:[target]});
  expect(live.coin(target)?.interestWave).toMatchObject({id:meta.id,kind:'dump',startsAt:EPOCH+at,endsAt:EPOCH+at+90});
  for(const c of before.coins){
   expect(live.coin(c.id)?.price).toBe(c.price);
   expect(live.fills(c.id,EPOCH+at-50,EPOCH+at+1)).toEqual(ordinary.fills(c.id,EPOCH+at-50,EPOCH+at+1));
  }
  const cold=setup(s).seek(at+92);live.seek(at+92);expect(live.snapshot()).toEqual(cold.snapshot());
  expect(live.coin(target)?.interestWave).toBeUndefined();
  // Read actual swaps and reconstruct real in-game actor balances; no presumption
  // about whether the resulting return is positive or negative.
  const funded=createMarket(seed,{count}).setStudio(s).seek(at),started=funded.detail(target)!.participants;
  funded.seek(at+92);const actual=funded.fills(target,EPOCH+at+1,EPOCH+at+93,50000),final=funded.detail(target)!.participants;
  expect(actual.some(f=>f.studioNewsId===meta.id)).toBe(true);expect(actual.some(f=>f.studioNewsId!==meta.id)).toBe(true);
  expect(actual.filter(f=>f.studioNewsId===meta.id).every(f=>f.time<=EPOCH+at+90&&f.source==='npc'&&f.quantity>0&&f.notional>0)).toBe(true);
  for(const old of started){
   const trades=actual.filter(f=>f.npcId===old.id),p=final.find(n=>n.id===old.id)!;
   expect(p.cash).toBeGreaterThanOrEqual(0);expect(p.tokens).toBeGreaterThanOrEqual(0);
   expect(p.cash).toBeCloseTo(old.cash+trades.reduce((sum,f)=>sum+(f.side==='buy'?-f.notional:f.notional),0),6);
   expect(p.tokens).toBeCloseTo(old.tokens+trades.reduce((sum,f)=>sum+(f.side==='buy'?f.quantity:-f.quantity),0),5);
  }
  expect(final).toHaveLength(336);expect(createMarket('other-audit-seed',{count}).setStudio(s).seek(at+120).newsById(meta.id)).toBeNull();
  live.seek(at-1);expect(live.newsById(meta.id)).toBeNull();expect(live.coin(target)?.interestWave).toBeUndefined();
  ordinary.seek(at-1);expect(live.detail(target)?.participants.map(n=>n.analysis)).toEqual(ordinary.detail(target)?.participants.map(n=>n.analysis));
  live.setStudio(initialStudioState()).seek(at+120);expect(live.newsById(meta.id)).toBeNull();expect(live.coin(target)).toBeNull();
  expect(wallet()).toEqual(fixture.account);
 });
 it('pump and negative-risk requests share one immutable intent namespace without a gameplay waiting period; stored forged fields fail validation',()=>{
  const s=risk(),at=meta.createdTick;
  for(const x of [{kind:'positive'},{kind:'dump-now'},{createdTick:-1},{seed:'wrong-seed'},{coinId:'sc-49db5ee0-6cc0-42bf-b9d3-000000000001'},{directPrice:500},{cash:1000},{recipientIds:['external']},{duration:200000}]){
   expect(isStudioState({...s,attention:[s.attention![0],{...s.attention![1],...x}]})).toBe(false);
  }
  expect(()=>appendStudioAttention(s,{coinId:target},meta)).toThrow();
  expect(appendStudioAttention(s,{coinId:target},stamp('sw',12,at)).attention).toHaveLength(3);
  expect(()=>appendStudioAttention(s,draft,{...stamp('sw',13,at+120),requestId:s.attention![0].requestId})).toThrow();
  let many=s;for(let i=1;i<=14;i++)many=appendStudioAttention(many,i%2?{coinId:target}:draft,stamp('sw',i+20,at+i*120));
  expect(many.attention).toHaveLength(16);expect(isStudioState(many)).toBe(true);
  expect(appendStudioAttention(many,draft,stamp('sw',99,at+15*120)).attention).toHaveLength(17);
 });
 it('country and political-looking text remain neutral local fictional topic labels with differing simulated NPC assessments',()=>{
  const world=classifyStudioContext('Россия Russia');
  const politics=classifyStudioContext('Трамп Trump');
  expect(world.topic).toBe('world');expect(world.labels).toContain('Russia');
  expect(politics.topic).toBe('politics');expect(politics.labels).toContain('Political figure reference');
  expect(classifyStudioContext('United States imaginary label').labels).toContain('United States');
  expect(classifyStudioContext('UK fictional archive').labels).toContain('United Kingdom');
  expect(classifyStudioContext('join us for an imaginary story').labels).not.toContain('United States');
  let s=state();const minted=stamp('sc',8,tick+20);
  s=appendStudioCoin(s,{name:'Трамп Fictional',ticker:'TRF',description:'Entirely invented archival label',theme:'politics'},minted);
  s=appendStudioPost(s,{coinId:minted.id,title:'Россия Fictional Label',body:'Entirely imaginary story without real claims',kind:'fake'},stamp('sn',9,tick+25));
  const e=setup(s).seek(tick+25),n=e.newsById(s.posts.at(-1)!.id)!;
  expect(e.coin(minted.id)?.context).toMatchObject({topic:'politics',labels:expect.arrayContaining(['Political figure reference'])});expect(n.context).toMatchObject({topic:'world',labels:expect.arrayContaining(['Russia'])});expect(n.fictional).toBe(true);expect(n.creator).toBe('player');
  const actors=e.detail(minted.id)!.participants;
  expect(actors.some(a=>a.profile?.expertise?.includes('politics'))).toBe(true);
  expect(actors.some(a=>a.profile?.expertise?.length&&!a.profile.expertise.includes('politics'))).toBe(true);
  expect(actors.every(a=>a.analysis&&Number.isFinite(a.analysis.riskPerception+a.analysis.confidence)&&a.analysis.asOf<=EPOCH+tick+25)).toBe(true);
  expect(new Set(actors.map(a=>a.analysis?.riskPerception)).size).toBeGreaterThan(1);expect(new Set(actors.map(a=>a.analysis?.confidence)).size).toBeGreaterThan(1);
 });
});
