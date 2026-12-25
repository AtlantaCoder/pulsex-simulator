import {describe,expect,it} from 'vitest';
import {appendStudioCoin,createMarket,EPOCH,initialStudioState,isStudioState,initialTradeAccount,NPC_ROSTER_SIZE,STUDIO_NEWS_DURATION} from './src';
const count=12,seed='studio-launch-v142',tick=145;
const meta={id:'sc-cd1b7b08-739b-455f-aba4-000000000001',requestId:'cd1b7b08-739b-455f-aba4-000000000002',seed,createdTick:tick};
const draft={name:'Orbital petals',ticker:'PETALS',description:'Entirely fictional flower in the simulation.',theme:'space' as const};
const state=appendStudioCoin(initialStudioState(),draft,meta),launch='launch:'+meta.id;
describe('instant awareness of a privately created token',()=>{
 it('delivers launch exactly once per funded active NPC, including its own roster, without consuming news quota or giving inventory',()=>{
  const warm=createMarket(seed,{count}).seek(tick);const base=warm.snapshot();
  expect(state.coins[0].broadcastLaunch).toBe(true);expect(state.posts).toHaveLength(0);
  warm.setStudio(state);
  expect(warm.newsById(launch)).toMatchObject({fictional:true,creator:'player',time:EPOCH+tick,delivery:{scope:'sandbox',at:EPOCH+tick,pools:count+1,recipients:(count+1)*NPC_ROSTER_SIZE}});
  expect(warm.snapshot().news.filter(n=>n.id===launch)).toHaveLength(1);
  expect(warm.coin(meta.id)?.featuredLaunch).toBe(true);expect(warm.detail(meta.id)?.news.filter(n=>n.id===launch)).toHaveLength(1);
  for(const old of base.coins){
   const c=warm.coin(old.id)!;expect([c.price,c.volume,c.baseReserve,c.quoteReserve]).toEqual([old.price,old.volume,old.baseReserve,old.quoteReserve]);
  }
  for(const c of warm.snapshot().coins){const d=warm.detail(c.id)!;expect(d.participants).toHaveLength(NPC_ROSTER_SIZE);
   expect(d.participants.every(n=>n.awareNews?.filter(p=>p.id===launch&&p.time===EPOCH+tick).length===1)).toBe(true);
   expect(d.news.filter(n=>n.id===launch)).toHaveLength(1);
  }
  const wallet=initialTradeAccount();expect(wallet.cash).toBe(500);expect(wallet.positions).toEqual([]);
  warm.seek(tick-1);expect(warm.coin(meta.id)).toBeNull();expect(warm.newsById(launch)).toBeNull();
  expect(warm.snapshot().coins.every(c=>warm.detail(c.id)!.participants.every(n=>!n.awareNews?.some(p=>p.id===launch)))).toBe(true);
  warm.seek(tick+STUDIO_NEWS_DURATION);expect(warm.coin(meta.id)?.featuredLaunch).toBeUndefined();expect(warm.newsById(launch)?.delivery?.recipients).toBe((count+1)*NPC_ROSTER_SIZE);
  const other=createMarket(seed,{count}).seek(tick+20);expect(other.newsById(launch)).toBeNull();expect(other.coin(meta.id)).toBeNull();
 });
 it('warms and replays causally with funded reactions, without direct price movement or pre-launch tags',()=>{
  const warm=createMarket(seed,{count}).seek(tick),old=warm.snapshot(),cold=createMarket(seed,{count}).setStudio(state);
  const before=old.coins.map(c=>({id:c.id,fills:warm.fills(c.id,EPOCH+tick-20,EPOCH+tick+1)}));
  warm.setStudio(state);for(const row of before)expect(warm.fills(row.id,EPOCH+tick-20,EPOCH+tick+1)).toEqual(row.fills);
  warm.seek(tick+75);cold.seek(tick+75);expect(warm.snapshot()).toEqual(cold.snapshot());
  let linked=0,broad=0;
  for(const c of warm.snapshot().coins){
   const fills=warm.fills(c.id,EPOCH+tick+1,EPOCH+tick+76);
   expect(fills).toEqual(cold.fills(c.id,EPOCH+tick+1,EPOCH+tick+76));
   const tagged=fills.filter(f=>f.studioNewsId===launch);
   expect(tagged.every(f=>f.source==='npc'&&f.notional>0&&f.quantity>0)).toBe(true);
   if(c.id===meta.id)linked+=tagged.length;else broad+=tagged.length;
   expect(warm.detail(c.id)!.participants.every(n=>n.cash>=0&&n.tokens>=0)).toBe(true);
  }
  expect(linked).toBeGreaterThan(0);expect(broad).toBeGreaterThan(0);
  warm.setStudio(initialStudioState());expect(warm.newsById(launch)).toBeNull();expect(warm.coin(meta.id)).toBeNull();
  expect(warm.snapshot()).toEqual(createMarket(seed,{count}).seek(tick+75).snapshot());
 });
 it('keeps saved previous-version tokens historical and protects persisted launch metadata',()=>{
  const prev={...state.coins[0]};delete prev.broadcastLaunch;delete prev.contextual;const legacy={...state,coins:[prev]};
  expect(isStudioState(legacy)).toBe(true);
  expect(appendStudioCoin(legacy,draft,meta)).toBe(legacy);
  const old=createMarket(seed,{count}).setStudio(legacy).seek(tick+40),base=createMarket(seed,{count}).seek(tick+40);
  expect(old.newsById(launch)?.delivery).toBeUndefined();expect(old.coin(meta.id)?.featuredLaunch).toBeUndefined();
  for(const c of base.snapshot().coins){expect(old.fills(c.id,EPOCH+tick,EPOCH+tick+41)).toEqual(base.fills(c.id,EPOCH+tick,EPOCH+tick+41));expect(old.detail(c.id)?.participants).toEqual(base.detail(c.id)?.participants);}
  for(const marker of [false,null,1,'true'])expect(isStudioState({...state,coins:[{...state.coins[0],broadcastLaunch:marker}]})).toBe(false);
 });
});
