/** Independent configured fictional scenario and prior ledger compatibility, no real markets. */
import {createHash} from 'node:crypto';
import {describe,expect,it} from 'vitest';
import {appendStudioAttention,applyGuestStudioGrant,applyTrade,createMarket,EPOCH,initialStudioState,isStudioState,isTradeAccount,type StudioState,type TradeAccount} from './src';
import fixture from './fixtures/v171-retained-wave-review.json';
const {seed,count,tick}=fixture;
const state=()=>structuredClone(fixture.studio) as StudioState;
const wallet=()=>structuredClone(fixture.account) as TradeAccount;
const target=fixture.studio.coins[0].id;
const stamp=(type:string,n:number,t:number,world=seed)=>({seed:world,id:type+'-af812009-036e-4666-83d0-'+String(n).padStart(12,'0'),requestId:'review-new-'+type+'-'+n,createdTick:t});
const meta=stamp('sw',11,tick+65),draft={coinId:target,kind:'dump' as const,strength:'extreme' as const,duration:300 as const};
const wave=()=>appendStudioAttention(state(),draft,meta);
const hash=(x:unknown)=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const setup=(s:StudioState)=>createMarket(seed,{count}).setStudio(s).setPlayerFlow(wallet().marketFlow);

describe('independent configured SIM stress-wave integrity',()=>{
 it('the explicit prior v1.7.1 replay preserves genuine prior price, fill, aware/analysis hashes and immutable credited wallet receipts',()=>{
  const a=wallet();expect(isTradeAccount(a)).toBe(true);expect(applyGuestStudioGrant(a)).toBe(a);
  for(const s of [state(),wave()]){
   const e=createMarket(seed,{count,model:'crowd-4'}).setStudio(s).setPlayerFlow(a.marketFlow).seek(tick);expect(isStudioState(s)).toBe(true);expect(e.newsById(meta.id)).toBeNull();
   for(const h of fixture.history){
    expect(e.coin(h.id)?.price).toBe(h.price);
    expect(hash(e.fills(h.id,EPOCH+21,EPOCH+tick+1))).toBe(h.fills);
    expect(hash(e.candles(h.id,'1S',120))).toBe(h.candles);
    expect(hash(e.detail(h.id)?.participants.map(n=>n.awareNews??[]))).toBe(h.aware);
    expect(hash(e.detail(h.id)?.participants.map(n=>n.analysis??null))).toBe(h.analysis);
   }
  }
  const archive=createMarket(seed,{count,model:'crowd-4'}).setStudio(wave()).seek(meta.createdTick+30);expect(archive.newsById(meta.id)).toBeNull();
  expect(wave().attention?.slice(0,2)).toEqual(fixture.studio.attention);
  expect(wave().coins).toEqual(fixture.studio.coins);expect(wave().posts).toEqual(fixture.studio.posts);
  const e=setup(wave()).seek(tick+1),coin=e.coin(target)!;
  expect(e.fills(target,EPOCH+21,EPOCH+e.tick+1).some(f=>f.source==='player')).toBe(false);
  const order={id:'audit-v180-new-settlement',coinId:target,revision:a.revision,side:'sell' as const,amount:1000};
  const b=applyTrade(a,order,coin,EPOCH+e.tick);expect(isTradeAccount(b)).toBe(true);
  expect(b.guestGrant).toEqual(a.guestGrant);expect(b.history.slice(1)).toEqual(a.history);expect(b.history[0].amm?.flow.model).toBe('crowd-5');
  expect(b.cash).toBeCloseTo(a.cash+b.history[0].cashDelta,2);expect(b.positions[0].quantity).toBeCloseTo(a.positions[0].quantity-order.amount,6);
  expect(applyTrade(b,order,coin,EPOCH+e.tick)).toEqual(b);expect(applyGuestStudioGrant(b)).toBe(b);
  e.setPlayerFlow(b.marketFlow);
  expect(e.fills(target,EPOCH+e.tick,EPOCH+e.tick+1).filter(f=>f.source==='player').map(f=>f.orderId)).toEqual([order.id]);
  expect(a).toEqual(fixture.account);
 });
 it('configured scenario event is private, not retroactive or a forced price; actual funded synthetic decisions conserve actor wallets',()=>{
  const at=meta.createdTick,s=wave(),live=setup(state()).seek(at),ordinary=setup(state()).seek(at),before=live.snapshot();
  expect(s.attention?.at(-1)).toEqual({...meta,...draft});expect(s.coins).toEqual(state().coins);expect(s.posts).toEqual(state().posts);
  const repeat=appendStudioAttention(s,draft,{...meta,createdTick:at+400});expect(repeat).toBe(s);
  live.setStudio(s);
  expect(live.newsById(meta.id)).toMatchObject({id:meta.id,fictional:true,time:EPOCH+at,scenarioKind:'risk-wave',scenarioStrength:'extreme',scenarioDuration:300,coinIds:[target]});
  expect(live.coin(target)?.interestWave).toMatchObject({id:meta.id,kind:'dump',strength:'extreme',duration:300,startsAt:EPOCH+at,endsAt:EPOCH+at+300});
  for(const c of before.coins){
   expect(live.coin(c.id)?.price).toBe(c.price);
   expect(live.fills(c.id,EPOCH+at-50,EPOCH+at+1)).toEqual(ordinary.fills(c.id,EPOCH+at-50,EPOCH+at+1));
  }
  const cold=setup(s).seek(at+302);live.seek(at+302);expect(live.snapshot()).toEqual(cold.snapshot());expect(live.coin(target)?.interestWave).toBeUndefined();
  const funded=createMarket(seed,{count}).setStudio(s).seek(at),started=funded.detail(target)!.participants;
  funded.seek(at+302);const actual=funded.fills(target,EPOCH+at+1,EPOCH+at+303,50000),final=funded.detail(target)!.participants;
  for(const p of final){const mood=p.psychology!;expect(mood).toBeTruthy();expect(mood.decisions).toBe(p.buys+p.sells);for(const n of [mood.experience,mood.fomo,mood.fear,mood.conviction]){expect(Number.isFinite(n)).toBe(true);expect(n).toBeGreaterThanOrEqual(0);expect(n).toBeLessThanOrEqual(100);}}
  expect(new Set(final.map(p=>p.psychology!.fear)).size).toBeGreaterThan(1);
  expect(actual.some(f=>f.studioNewsId===meta.id)).toBe(true);expect(actual.some(f=>f.studioNewsId!==meta.id)).toBe(true);
  expect(actual.filter(f=>f.studioNewsId===meta.id).every(f=>f.time<=EPOCH+at+300&&f.source==='npc'&&f.quantity>0&&f.notional>0)).toBe(true);
  const byActor=new Map<string,{cash:number;tokens:number}>();
  for(const f of actual){const a=byActor.get(f.npcId)??{cash:0,tokens:0};a.cash+=f.side==='buy'?-f.notional:f.notional;a.tokens+=f.side==='buy'?f.quantity:-f.quantity;byActor.set(f.npcId,a);}
  const endActors=new Map(final.map(p=>[p.id,p]));
  for(const old of started){const d=byActor.get(old.id)??{cash:0,tokens:0},p=endActors.get(old.id)!;expect(p.cash).toBeGreaterThanOrEqual(0);expect(p.tokens).toBeGreaterThanOrEqual(0);expect(p.cash).toBeCloseTo(old.cash+d.cash,6);expect(p.tokens).toBeCloseTo(old.tokens+d.tokens,5);}
  expect(createMarket('other-audit-seed',{count}).setStudio(s).seek(at+300).newsById(meta.id)).toBeNull();
  live.seek(at-1);expect(live.newsById(meta.id)).toBeNull();expect(live.coin(target)?.interestWave).toBeUndefined();
  ordinary.seek(at-1);expect(live.detail(target)?.participants.map(n=>[n.analysis,n.psychology])).toEqual(ordinary.detail(target)?.participants.map(n=>[n.analysis,n.psychology]));
  live.setStudio(initialStudioState()).seek(at+300);expect(live.newsById(meta.id)).toBeNull();expect(live.coin(target)).toBeNull();
  expect(wallet()).toEqual(fixture.account);
 });
 it('bounded configurations support immediate new intents, exact retries, and reject forged scope or historical options',()=>{
  const s=wave(),at=meta.createdTick;
  for(const x of [{strength:'infinite'},{duration:301},{duration:0},{strength:1e9},{duration:-1},{kind:'positive'},{createdTick:-1},{seed:'wrong-seed'},{coinId:'sc-49db5ee0-6cc0-42bf-b9d3-000000000001'},{directPrice:500},{cash:1000},{recipientIds:['external']}]){
   expect(isStudioState({...s,attention:[...s.attention!.slice(0,-1),{...s.attention!.at(-1),...x}]})).toBe(false);
  }
  expect(()=>appendStudioAttention(s,{coinId:target},meta)).toThrow();
  expect(()=>appendStudioAttention(s,{...draft,strength:'strong'},meta)).toThrow();
  expect(()=>appendStudioAttention(s,{...draft,duration:180},meta)).toThrow();
  expect(appendStudioAttention(s,{coinId:target},stamp('sw',12,at)).attention).toHaveLength(4);
  const normal=appendStudioAttention(s,{coinId:target},stamp('sw',13,at+330));expect(normal.attention).toHaveLength(4);
  const old=state().attention![0];expect(appendStudioAttention(s,{coinId:target,strength:'normal',duration:90},{...old,createdTick:at+500})).toBe(s);
  let many=normal;for(let i=1;i<=12;i++)many=appendStudioAttention(many,{coinId:target},stamp('sw',i+20,at+330+i*120));
  expect(many.attention).toHaveLength(16);expect(isStudioState(many)).toBe(true);
  expect(appendStudioAttention(many,draft,stamp('sw',99,at+330+13*120)).attention).toHaveLength(17);
 });
});
