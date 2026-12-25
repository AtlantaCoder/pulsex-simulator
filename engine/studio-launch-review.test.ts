/** Independent release integrity: pre-change real wallet/market fixture. */
import {createHash} from 'node:crypto';
import {describe,expect,it} from 'vitest';
import {appendStudioCoin,applyGuestStudioGrant,applyTrade,createMarket,EPOCH,initialStudioState,isStudioState,isTradeAccount,type StudioState,type TradeAccount} from './src';
import fixture from './fixtures/v141-prior-launch-review.json';
const {seed,count,tick}=fixture;
const state=()=>structuredClone(fixture.studio) as StudioState;
const wallet=()=>structuredClone(fixture.account) as TradeAccount;
const meta={id:'sc-3c6149a1-abc2-4c80-a948-000000000001',requestId:'review-new-launch',seed,createdTick:tick+15};
const draft={name:'Imaginary fruit',ticker:'IMFX',description:'Made up private research listing',theme:'nature' as const};
const newState=()=>appendStudioCoin(state(),draft,meta);
const id='launch:'+meta.id;
const oldId='launch:'+fixture.studio.coins[0].id;
const hash=(x:unknown)=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const setup=(s:StudioState)=>createMarket(seed,{count}).setStudio(s).setPlayerFlow(wallet().marketFlow);

describe('independent instant private listing awareness',()=>{
 it('the exact 1.4.1 old tape, candles, aware recipients, guest receipt and holdings are preserved across the update and future launch',()=>{
  const a=wallet();expect(isTradeAccount(a)).toBe(true);expect(applyGuestStudioGrant(a)).toBe(a);
  for(const s of [state(),newState()]){
   const e=createMarket(seed,{count,model:'crowd-2'}).setStudio(s).setPlayerFlow(a.marketFlow).seek(tick);expect(e.newsById(id)).toBeNull();expect(e.newsById(oldId)?.delivery).toBeUndefined();
   for(const h of fixture.history){
    expect(e.coin(h.id)?.price).toBe(h.price);
    expect(hash(e.fills(h.id,EPOCH+21,EPOCH+tick+1))).toBe(h.fills);
    expect(hash(e.candles(h.id,'1S',120))).toBe(h.candles);
    expect(hash(e.detail(h.id)?.participants.map(n=>n.awareNews??[]))).toBe(h.aware);
   }
  }
  const newer=newState(),old=state().coins[0];expect(newer.coins[0]).toEqual(old);
  const retry=appendStudioCoin(newer,old,{id:old.id,seed,createdTick:tick+30,requestId:old.requestId});
  expect(retry).toBe(newer);expect(retry.coins[0]).not.toHaveProperty('broadcastLaunch');
  expect(newer.posts).toEqual(fixture.studio.posts);
  const e=setup(newer).seek(tick+40),coin=e.coin(old.id)!;
  const after=applyTrade(a,{id:'review-new-release-sell',coinId:coin.id,revision:a.revision,side:'sell',amount:2},coin,EPOCH+e.tick);
  expect(isTradeAccount(after)).toBe(true);expect(after.guestGrant).toEqual(a.guestGrant);
  expect(after.history.slice(1)).toEqual(a.history);expect(after.cash).toBeCloseTo(a.cash+after.history[0].cashDelta,2);
  expect(after.positions[0].quantity).toBeCloseTo(a.positions[0].quantity-2,6);expect(a).toEqual(fixture.account);
 });
 it('one launch announces to actual active NPC roster, once, within the private world at the immutable tick, without added post or wallet',()=>{
  const s=newState(),at=meta.createdTick,e=setup(state()).seek(at),ordinary=setup(state()).seek(at);
  const before=e.snapshot();
  expect(s.coins[1]).toHaveProperty('broadcastLaunch',true);expect(isStudioState(s)).toBe(true);
  expect(s.posts).toHaveLength(state().posts.length);expect(appendStudioCoin(s,draft,meta)).toBe(s);
  for(const x of [{broadcastLaunch:false},{broadcastLaunch:1},{broadcastLaunch:'true'},{recipients:1e10},{delivery:{scope:'public'}}])
   expect(isStudioState({...s,coins:[s.coins[0],{...s.coins[1],...x}]})).toBe(false);
  e.setStudio(s);
  const active=e.snapshot().coins.filter(c=>c.listedAt<=EPOCH+at&&c.listedUntil>=EPOCH+at);
  const actors=active.flatMap(c=>e.detail(c.id)!.participants);
  expect(actors.length).toBeGreaterThan(300);
  expect(e.newsById(id)).toMatchObject({id,fictional:true,creator:'player',time:EPOCH+at,delivery:{scope:'sandbox',at:EPOCH+at,pools:active.length,recipients:actors.length}});
  expect(new Set(actors.map(a=>a.id)).size).toBe(actors.length);
  for(const a of actors)expect(a.awareNews?.filter(n=>n.id===id)).toEqual([{id,time:EPOCH+at}]);
  for(const c of before.coins){
   expect(e.coin(c.id)?.price).toBe(c.price);
   expect(e.fills(c.id,EPOCH+at-50,EPOCH+at+1)).toEqual(ordinary.fills(c.id,EPOCH+at-50,EPOCH+at+1));
  }
  expect(ordinary.newsById(id)).toBeNull();expect(createMarket('other-audit-seed',{count}).setStudio(s).seek(at+30).newsById(id)).toBeNull();
  e.seek(at-1);expect(e.newsById(id)).toBeNull();expect(e.coin(meta.id)).toBeNull();
  expect(e.snapshot().coins.every(c=>e.detail(c.id)!.participants.every(p=>!p.awareNews?.some(n=>n.id===id)))).toBe(true);
  e.setStudio(initialStudioState()).seek(at);expect(e.newsById(id)).toBeNull();
 });
 it('warm launch/incremental seek equals cold replay; real funded swaps, not a balance gift or a direct quote jump',()=>{
  const at=meta.createdTick,s=newState(),warm=setup(state()).seek(at);
  warm.snapshot();warm.setStudio(s).seek(at+35);
  const cold=setup(s).seek(at+35);
  expect(warm.snapshot()).toEqual(cold.snapshot());
  const c=cold.coin(meta.id)!,trades=cold.fills(c.id,EPOCH+at,EPOCH+at+36,50000);
  expect(trades.length).toBeGreaterThan(0);
  expect(trades.every(f=>f.source==='npc'&&f.quantity>0&&f.notional>0&&Number.isFinite(f.markPrice))).toBe(true);
  expect(cold.detail(c.id)!.participants.every(p=>p.cash>=0&&p.tokens>=0&&Number.isFinite(p.cash+p.tokens))).toBe(true);
  for(const o of cold.snapshot().coins){
   expect(warm.fills(o.id,EPOCH+at-10,EPOCH+at+36)).toEqual(cold.fills(o.id,EPOCH+at-10,EPOCH+at+36));
  }
  expect(wallet()).toEqual(fixture.account);
 });
});
