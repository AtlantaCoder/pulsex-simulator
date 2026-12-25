/** Independent SIM-only roster, conservation, model migration and privacy proof. */
import {createHash} from 'node:crypto';
import {describe,expect,it} from 'vitest';
import {CausalTape,type TapeSpec} from './src/causal-market';
import {createMarket,EPOCH,MAX_TICK,NPC_ROSTER_SIZE,appendStudioCoin,appendStudioAttention,initialStudioState,isTradeAccount,applyTrade,applyGuestStudioGrant,type Scenario,type StudioState,type TradeAccount} from './src';
import fixture from './fixtures/v15-retained-crowd-review.json';

const {seed,count,tick}=fixture;
const state=()=>structuredClone(fixture.studio) as StudioState;
const wallet=()=>structuredClone(fixture.account) as TradeAccount;
const hash=(x:unknown)=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const close=(a:number,b:number)=>expect(Math.abs(a-b)).toBeLessThan(Math.max(1e-7,Math.abs(b)*1e-8));
const tape=(born:number,h:number,scenario:Scenario):TapeSpec=>({id:'review-v16-'+h,born,h,period:420,base:.5,supply:100_000,liq:.65,attention:.9,community:.9,auto:.4,control:.5,weights:Array(9).fill(1),scenario,anomaly:scenario==='fraud',category:0,event:born+130,correction:born+250,phase:0});
describe('independent crowd-3 integrity and migration',()=>{
 it('the default world has at least 40,000 distinct, actually funded NPCs rather than a presentation counter',()=>{
  const e=createMarket('audit-forty-thousand',{count:120}).seek(22),s=e.snapshot();
  expect(s.coins).toHaveLength(120);expect(NPC_ROSTER_SIZE).toBe(336);
  const ids=new Set<string>();let active=0,held=0,validActors=0,duplicateActors=0;
  for(const c of s.coins){
   const d=e.detail(c.id)!;
   expect(d.participants).toHaveLength(336);expect(c.npcCount).toBe(d.participants.length);
   let countHeld=0;
   for(const p of d.participants){
    if(ids.has(p.id))duplicateActors++;
    ids.add(p.id);
    if(p.initialCash>0&&p.cash>=0&&p.tokens>=0&&Number.isFinite(p.initialCash+p.cash+p.tokens)&&p.profile&&p.profile.risk>=0&&p.profile.risk<=100)validActors++;
    if(p.tokens>1e-12)countHeld++;
   }
   held+=countHeld;expect(c.holders).toBe(countHeld);
   const from=s.time-9,actual=new Set(e.fills(c.id,from,s.time+1,50000).filter(f=>f.source==='npc').map(f=>f.npcId)).size;
   expect(c.npcActive10s).toBe(actual);active+=actual;
  }
  expect(ids.size).toBe(40320);expect(validActors).toBe(40320);expect(duplicateActors).toBe(0);expect(s.npcPopulation).toMatchObject({total:ids.size,perPool:336,active10s:active});
  expect(held).toBeGreaterThan(0);expect(active).toBeGreaterThan(0);expect(active).toBeLessThanOrEqual(ids.size);
 },90000);
 it('a funded roster and treasury conserve cash and supply through ordinary and adverse synthetic lifecycle windows',()=>{
  for(const spec of [tape(-150,882,'growth'),tape(MAX_TICK-47,714,'fraud')]){
   const t=new CausalTape(spec,EPOCH,0),initial=t.participants(spec.born-1);
   const totalCash=initial.reduce((sum,a)=>sum+a.cash,0)+t.initialY*1.6;
   const until=spec.born+spec.period-1,final=t.state(until),actors=t.participants(until),fills=t.prints(spec.born,until+1,50000);
   expect(actors).toHaveLength(336);expect(fills.length).toBe(final.buys+final.sells);expect(fills.length).toBeGreaterThan(50);
   expect(new Set(fills.map(x=>x.id)).size).toBe(fills.length);
   close(final.volume,fills.reduce((sum,f)=>sum+f.notional,0));close(final.price,final.y/final.x);
   const treasury=t as unknown as {lpX:number;lpY:number};
   close(spec.supply,final.x+treasury.lpX+actors.reduce((sum,a)=>sum+a.tokens,0));
   close(totalCash,final.y+treasury.lpY+actors.reduce((sum,a)=>sum+a.cash,0));
   expect(treasury.lpX).toBeGreaterThanOrEqual(0);expect(treasury.lpY).toBeGreaterThanOrEqual(0);
   let last=spec.born+EPOCH;for(const f of fills){expect(f.time).toBeGreaterThanOrEqual(last);last=f.time;expect(Number.isFinite(f.quantity+f.notional+f.markPrice)).toBe(true);}
   const actorDeltas=new Map<string,{cash:number;tokens:number;buys:number;sells:number}>();
   for(const a of initial)actorDeltas.set(a.id,{cash:a.cash,tokens:a.tokens,buys:0,sells:0});
   for(const f of fills){
    const a=actorDeltas.get(f.npcId)!;expect(a).toBeTruthy();
    if(f.side==='buy'){a.cash-=f.notional;a.tokens+=f.quantity;a.buys++;}
    else{a.cash+=f.notional;a.tokens-=f.quantity;a.sells++;}
    expect(a.cash).toBeGreaterThanOrEqual(-1e-7);expect(a.tokens).toBeGreaterThanOrEqual(-1e-7);
   }
   for(const p of actors){
    const a=actorDeltas.get(p.id)!;close(p.cash,a.cash);close(p.tokens,a.tokens);
    expect(p.buys).toBe(a.buys);expect(p.sells).toBe(a.sells);
    expect(p.cash).toBeGreaterThanOrEqual(0);expect(p.tokens).toBeGreaterThanOrEqual(0);
    expect(p.memory?.trades).toBe(a.buys+a.sells);
   }
  }
 },20000);
 it('failure labels are deterministic fictional timeline evidence, not an external effect or a fabricated quote',()=>{
  const e=createMarket('audit-failure-v16',{count:3,scenario:'fraud'}).seek(200);
  const c=e.snapshot().coins.find(x=>x.listedAt>=EPOCH)!;
  const born=c.listedAt-EPOCH,period=c.listedUntil-c.listedAt+1;
  const warning=born+Math.floor(period*.34),resolve=born+Math.floor(period*.54);
  e.seek(warning-1);expect(e.coin(c.id)?.failure).toBeUndefined();
  e.seek(warning);expect(e.coin(c.id)?.failure).toMatchObject({kind:'liquidity-loss',phase:'warning',time:EPOCH+warning});
  e.seek(resolve);expect(e.coin(c.id)?.failure).toMatchObject({kind:'liquidity-loss',phase:'resolved',time:EPOCH+resolve});
  const after=e.coin(c.id)!;
  expect(Number.isFinite(after.price+after.liquidity)).toBe(true);
  expect(after.price).toBeGreaterThan(0);expect(after.liquidity).toBeGreaterThan(0);
  expect(e.detail(c.id)!.events.some(v=>v.time===EPOCH+resolve&&v.kind==='resolution')).toBe(true);
  e.seek(warning-1);expect(e.coin(c.id)?.failure).toBeUndefined();
 });
 it('the explicit old-model replay retains true v1.5 historical hashes while new model never replays incompatible receipts',()=>{
  const a=wallet();expect(isTradeAccount(a)).toBe(true);expect(applyGuestStudioGrant(a)).toBe(a);
  const old=createMarket(seed,{count,model:'crowd-2'}).setStudio(state()).setPlayerFlow(a.marketFlow).seek(tick);
  for(const h of fixture.history){
   expect(old.coin(h.id)?.price).toBe(h.price);
   expect(hash(old.fills(h.id,EPOCH+21,EPOCH+tick+1))).toBe(h.fills);
   expect(hash(old.candles(h.id,'1S',120))).toBe(h.candles);
   expect(hash(old.detail(h.id)?.participants.map(n=>n.awareNews??[]))).toBe(h.aware);
  }
  const now=createMarket(seed,{count}).setStudio(state()).setPlayerFlow(a.marketFlow).seek(tick+20),id=a.positions[0].coinId,c=now.coin(id)!;
  expect(now.fills(id,EPOCH+21,EPOCH+now.tick+1).some(f=>f.source==='player')).toBe(false);
  const order={id:'review-v16-live-fill',coinId:id,side:'sell' as const,revision:a.revision,amount:2};
  const b=applyTrade(a,order,c,EPOCH+now.tick);
  expect(isTradeAccount(b)).toBe(true);expect(b.history.slice(1)).toEqual(a.history);expect(b.guestGrant).toEqual(a.guestGrant);
  expect(b.history[0].amm?.flow.model).toBe('crowd-4');expect(b.cash).toBeCloseTo(a.cash+b.history[0].cashDelta,2);
  expect(b.positions[0].quantity).toBeCloseTo(a.positions[0].quantity-2,6);expect(applyGuestStudioGrant(b)).toBe(b);
  expect(applyTrade(b,order,c,EPOCH+now.tick)).toEqual(b);
  now.setPlayerFlow(b.marketFlow);
  expect(now.fills(id,EPOCH+now.tick,EPOCH+now.tick+1).filter(f=>f.source==='player').map(f=>f.orderId)).toEqual([order.id]);
  expect(isTradeAccount({...b,marketFlow:b.marketFlow?.map((f,i)=>i===0?{...f,model:'crowd-4'}:f)})).toBe(false);
  expect(a).toEqual(fixture.account);
 });
 it('private event/swap scheduling does not propagate across viewers, does not alter earlier executed tape, and warm replay is reproducible',()=>{
  const at=tick+150,s=state(),id=s.coins[0].id,meta={seed,id:'sw-84cef784-7570-47aa-bde9-000000000001',requestId:'review-new-v16-wave',createdTick:at};
  const a=appendStudioAttention(s,{coinId:id},meta);
  const warm=createMarket(seed,{count}).setStudio(s).seek(at),ordinary=createMarket(seed,{count}).setStudio(s).seek(at);
  const before=warm.snapshot();
  warm.setStudio(a);
  for(const c of before.coins){
   expect(warm.fills(c.id,EPOCH+at-50,EPOCH+at+1)).toEqual(ordinary.fills(c.id,EPOCH+at-50,EPOCH+at+1));
  }
  const cold=createMarket(seed,{count}).setStudio(a).seek(at+60);warm.seek(at+60);
  expect(warm.snapshot()).toEqual(cold.snapshot());expect(ordinary.newsById(meta.id)).toBeNull();
  expect(warm.newsById(meta.id)).toMatchObject({fictional:true,creator:'player',scenarioKind:'interest-wave'});
  expect(createMarket('other-audit-world',{count}).setStudio(a).seek(at+60).newsById(meta.id)).toBeNull();
  warm.seek(at-1);expect(warm.newsById(meta.id)).toBeNull();
  warm.setStudio(initialStudioState()).seek(at+60);expect(warm.coin(id)).toBeNull();expect(warm.newsById(meta.id)).toBeNull();
  const draft={name:'Isolated test token',ticker:'ISLX',theme:'nature' as const,description:'Completely fictional private listing'};
  const other=appendStudioCoin(initialStudioState(),draft,{seed,id:'sc-84cef784-7570-47aa-bde9-000000000002',requestId:'other-viewer-v16',createdTick:at});
  warm.setStudio(other);expect(warm.coin(id)).toBeNull();expect(warm.newsById(meta.id)).toBeNull();
 });
});
