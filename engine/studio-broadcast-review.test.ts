/** Independent release integrity: real v1.4 fixture and completely private dispatch. */
import {createHash} from 'node:crypto';
import {describe,expect,it} from 'vitest';
import {appendStudioCoin,appendStudioPost,applyGuestStudioGrant,applyTrade,createMarket,EPOCH,initialStudioState,isStudioState,isTradeAccount,type StudioState,type TradeAccount} from './src';
import fixture from './fixtures/v14-legacy-broadcast.json';

const {seed,count,tick}=fixture;
const state=():StudioState=>structuredClone(fixture.studio) as StudioState;
const wallet=():TradeAccount=>structuredClone(fixture.account) as TradeAccount;
const ids=fixture.history.map(h=>h.id);
const hash=(x:unknown)=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const meta=(type:string,n:number,t:number)=>({seed,id:type+'-af412008-036e-4666-83d0-'+String(n).padStart(12,'0'),requestId:'review-new-'+type+'-'+n,createdTick:t});
const newMeta=meta('sn',3,tick+10);
const draft={coinId:ids[0],title:'A new fictional discovery',body:'The imaginary mineral turns blue.',kind:'fake' as const};
const published=()=>appendStudioPost(state(),draft,newMeta);
const setup=(s:StudioState)=>createMarket(seed,{count}).setStudio(s);
const near=(x:number,y:number)=>expect(Math.abs(x-y)).toBeLessThan(Math.max(1e-8,Math.abs(y)*1e-9));

describe('independent private broadcast integrity',()=>{
 it('preserves actual v1.4 historic prices and exact older private wallet receipts, including the +1000 guest-only credit',()=>{
  const prior=state(),a=wallet();
  expect(isStudioState(prior)).toBe(true);expect(isTradeAccount(a)).toBe(true);
  expect(prior.posts[0]).not.toHaveProperty('broadcast');expect(a.guestGrant).toMatchObject({id:'studio-owner-1000',cents:100000});
  expect(applyGuestStudioGrant(a)).toBe(a);
  const recent=published();
  const original=prior.posts[0];const retried=appendStudioPost(recent,original,{id:original.id,seed,createdTick:tick+123,requestId:original.requestId});
  expect(retried).toBe(recent);expect(retried.posts[0]).toEqual(original);
  for(const s of [prior,recent]){
   const e=createMarket(seed,{count,model:'crowd-2'}).setStudio(s).setPlayerFlow(a.marketFlow).seek(tick);
   for(const h of fixture.history){
    expect(hash(e.fills(h.id,EPOCH+70,EPOCH+tick+1))).toBe(h.fills);
    expect(hash(e.candles(h.id,'1S',140))).toBe(h.candles);expect(e.coin(h.id)?.price).toBe(h.end);
   }
   expect(e.newsById(newMeta.id)).toBeNull();
  }
  const engine=setup(recent).setPlayerFlow(a.marketFlow).seek(tick+100),mark=engine.coin(ids[0])!;
  const after=applyTrade(a,{id:'v141-post-broadcast-sale',coinId:mark.id,revision:a.revision,side:'sell',amount:2},mark,EPOCH+engine.tick);
  expect(isTradeAccount(after)).toBe(true);expect(after.history.slice(1)).toEqual(a.history);
  expect(after.guestGrant).toEqual(a.guestGrant);near(after.cash,a.cash+after.history[0].cashDelta);
  near(after.positions[0].quantity,a.positions[0].quantity-2);expect(a).toEqual(fixture.account);
 });
 it('counts exact NPC recipients across then-active pools at the actual publication tick, not earlier or in another world',()=>{
  const at=newMeta.createdTick,own=setup(published()),ordinary=setup(state());
  own.seek(at-1);ordinary.seek(at-1);
  expect(own.newsById(newMeta.id)).toBeNull();
  for(const c of own.snapshot().coins){
   expect(own.detail(c.id)?.participants.some(p=>p.awareNews?.some(n=>n.id===newMeta.id))).toBe(false);
   expect(own.fills(c.id,EPOCH+at-15,EPOCH+at)).toEqual(ordinary.fills(c.id,EPOCH+at-15,EPOCH+at));
  }
  own.seek(at);ordinary.seek(at);
  const active=own.snapshot().coins.filter(c=>c.listedAt<=EPOCH+at&&c.listedUntil>=EPOCH+at);
  const recipients=active.flatMap(c=>own.detail(c.id)!.participants);
  expect(active.length).toBeGreaterThan(5);expect(new Set(recipients.map(p=>p.id)).size).toBe(recipients.length);
  const delivery={scope:'sandbox',at:EPOCH+at,pools:active.length,recipients:recipients.length};
  expect(own.newsById(newMeta.id)).toMatchObject({fictional:true,creator:'player',time:EPOCH+at,delivery});
  for(const p of recipients)expect(p.awareNews?.filter(n=>n.id===newMeta.id)).toEqual([{id:newMeta.id,time:EPOCH+at}]);
  expect(ordinary.snapshot().news.some(n=>n.id===newMeta.id)).toBe(false);
  const blank=createMarket(seed,{count}).seek(at);
  expect(blank.newsById(newMeta.id)).toBeNull();expect(blank.snapshot().news.some(n=>n.id===newMeta.id)).toBe(false);
  const other=createMarket('v141-another-world',{count}).setStudio(published()).seek(at+90);
  expect(other.newsById(newMeta.id)).toBeNull();
  expect(other.snapshot().news.some(n=>n.id===newMeta.id)).toBe(false);
  own.seek(at+70);const settled=own.newsById(newMeta.id);expect(settled?.delivery).toEqual(delivery);
  own.seek(at-1);expect(own.newsById(newMeta.id)).toBeNull();
  expect(own.snapshot().coins.every(c=>own.detail(c.id)!.participants.every(p=>!p.awareNews?.some(n=>n.id===newMeta.id)))).toBe(true);
 });
 it('retired NPCs do not get future news; replacement and newly minted pools read retained dispatches at their own birth, without changing original delivery count',()=>{
  const at=newMeta.createdTick,e=setup(published()).seek(at);
  const old=setup(state()).seek(at-180).snapshot().coins.filter(c=>c.listedUntil<EPOCH+at);
  const receipt=e.newsById(newMeta.id)!.delivery;
  expect(old.length).toBeGreaterThan(0);
  e.seek(at+500);
  for(const c of old){
   const d=e.detail(c.id)!;
   expect(d.participants.some(n=>n.awareNews?.some(p=>p.id===newMeta.id))).toBe(false);
  }
  const bornAfter=e.snapshot().coins.filter(c=>c.listedAt>EPOCH+at);
  expect(bornAfter.length).toBeGreaterThan(0);
  for(const c of bornAfter){
   const d=e.detail(c.id)!;
   expect(d.participants.every(n=>n.awareNews?.some(p=>p.id===newMeta.id&&p.time===c.listedAt))).toBe(true);
  }
  const later=appendStudioCoin(published(),{name:'Late fictional guest',ticker:'LATE8',theme:'space',description:'Entirely fictional private token.'},meta('sc',8,at+20));
  e.setStudio(later);e.seek(at+500);
  expect(e.newsById(newMeta.id)!.delivery).toEqual(receipt);
  expect(e.detail(later.coins.at(-1)!.id)!.participants.every(n=>n.awareNews?.some(p=>p.id===newMeta.id&&p.time===EPOCH+at+20))).toBe(true);
 });
 it('assigns no fake cash or direct price increment and provides bounded genuine fills on unrelated active pools',()=>{
  const at=newMeta.createdTick,live=setup(published()).seek(at+89),control=setup(state()).seek(at+89),then=setup(published()).seek(at).snapshot();
  let affected=0;
  for(const c of then.coins){
   if(c.id===draft.coinId)continue;
   live.seek(Math.min(at+89,c.listedUntil-EPOCH));control.seek(live.tick);
   if(live.tick<=at)continue;
   const a=live.fills(c.id,EPOCH+at+1,EPOCH+live.tick+1,50000);
   expect(a.every(f=>Number.isFinite(f.notional+f.quantity+f.markPrice)&&f.notional>0&&f.quantity>0&&f.markPrice>0)).toBe(true);
   const tag=a.filter(f=>f.studioNewsId===newMeta.id);
   if(tag.length&&live.coin(c.id)!.price!==control.coin(c.id)!.price)affected++;
   expect(tag.every(f=>f.source==='npc'&&f.time>EPOCH+at&&f.time<=EPOCH+at+90)).toBe(true);
   const d=live.detail(c.id)!;
   expect(d.participants.every(p=>p.cash>=0&&p.tokens>=0&&Number.isFinite(p.cash+p.tokens))).toBe(true);
   const bars=live.candles(c.id,'1S',100);
   for(const bar of bars.filter(x=>x.time>EPOCH+at)){
    const trades=a.filter(f=>f.time===bar.time);
    near(bar.volume,trades.reduce((sum,f)=>sum+f.notional,0));
    if(trades.length)near(bar.close,trades.at(-1)!.markPrice);
   }
  }
  expect(affected).toBeGreaterThan(0);
  expect(isTradeAccount(wallet())).toBe(true);
 });
 it('incremental insertion after a warm engine matches a cold seek without rewriting sealed history',()=>{
  const at=newMeta.createdTick,warm=setup(state()).setPlayerFlow(wallet().marketFlow).seek(at);
  const old=warm.snapshot();
  const prior=old.coins.map(c=>({id:c.id,fills:warm.fills(c.id,EPOCH+at-48,EPOCH+at+1),bars:warm.candles(c.id,'1S',40)}));
  warm.setStudio(published());
  const cold=setup(published()).setPlayerFlow(wallet().marketFlow).seek(at);
  for(const p of prior){
   expect(warm.fills(p.id,EPOCH+at-48,EPOCH+at+1)).toEqual(p.fills);
   expect(warm.candles(p.id,'1S',40)).toEqual(p.bars);
  }
  warm.seek(at+89);cold.seek(at+89);
  expect(warm.snapshot()).toEqual(cold.snapshot());
  for(const p of prior){
   expect(warm.fills(p.id,EPOCH+at-48,EPOCH+at+90)).toEqual(cold.fills(p.id,EPOCH+at-48,EPOCH+at+90));
   expect(warm.candles(p.id,'1S',140)).toEqual(cold.candles(p.id,'1S',140));
   expect(warm.detail(p.id)?.participants).toEqual(cold.detail(p.id)?.participants);
  }
 });
 it('rejects forged scope/count/tick metadata, preserves legacy fields, and bounds every saved publication',()=>{
  const s=published();
  expect(s.posts[1]).toHaveProperty('broadcast',true);
  expect(isStudioState(s)).toBe(true);
  for(const extra of [{broadcast:false},{broadcast:'true'},{broadcast:null},{scope:'public'},{recipients:999999},{delivery:{scope:'sandbox',recipients:99999}},{createdTick:-1}]){
   expect(isStudioState({...s,posts:[s.posts[0],{...s.posts[1],...extra}]})).toBe(false);
  }
  const before=state(),p=before.posts[0];
  const retry=appendStudioPost(before,p,{id:p.id,seed,createdTick:tick+20,requestId:p.requestId});
  expect(retry).toBe(before);expect(retry.posts[0]).not.toHaveProperty('broadcast');
  let many=initialStudioState();
  many=appendStudioCoin(many,{name:'Cap test',ticker:'CAPX',theme:'classic',description:'Entirely fictional private token.'},meta('sc',800,1));
  for(let i=1;i<=40;i++)many=appendStudioPost(many,{...draft,coinId:many.coins[0].id},meta('sn',800+i,5+i));
  expect(isStudioState(many)).toBe(true);
  expect(()=>appendStudioPost(many,{...draft,coinId:many.coins[0].id},meta('sn',999,100))).toThrow();
 });
});
