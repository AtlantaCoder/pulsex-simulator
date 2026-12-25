import {describe,expect,it} from 'vitest';
import {appendStudioCoin,appendStudioPost,createMarket,EPOCH,initialStudioState,isStudioState,isTradeAccount,applyTrade,applyGuestStudioGrant,type TradeAccount} from './src';
import fixture from './fixtures/v13-retained-studio-account.json';

const seed=fixture.seed,count=18;
const uuid=(n:number)=>'184785ce-535a-4520-8c31-'+String(n).padStart(12,'0');
const coinMeta={id:'sc-'+uuid(1),requestId:uuid(2),seed,createdTick:41};
const postMeta={id:'sn-'+uuid(3),requestId:uuid(4),seed,createdTick:101};
const draft={name:'Мята и луна',ticker:'MINT2',description:'Вымышленная монета для проверки наблюдений.',theme:'nature' as const};
const post={coinId:coinMeta.id,title:'Проверяем слух о мяте',body:'Вымышленный репортаж про урожай мятных звёзд.',kind:'fake' as const};
const privateCoins=()=>appendStudioCoin(initialStudioState(),draft,coinMeta);
const privateNews=()=>appendStudioPost(privateCoins(),post,postMeta);
// v1.4 only had target-specific posts. This regression explicitly retains that
// on-disk schema (a separate captured fixture tests old fill hashes).
const privateLegacy=()=>{const s=privateNews();const post={...s.posts[0]},coin={...s.coins[0]};delete post.broadcast;delete post.contextual;delete coin.broadcastLaunch;delete coin.contextual;return {...s,coins:[coin],posts:[post]}};

describe('independent private studio boundaries and v1.3 paper-account continuity',()=>{
 it('does not expose future listing, future dispatch or forged activity on backward seeks',()=>{
  const e=createMarket(seed,{count}).setStudio(privateNews());
  const plain=createMarket(seed,{count}).setStudio(privateCoins());
  e.seek(coinMeta.createdTick-1);expect(e.coin(coinMeta.id)).toBeNull();expect(e.newsById(postMeta.id)).toBeNull();
  e.seek(310);const later=e.fills(coinMeta.id,EPOCH+41,EPOCH+311);
  expect(later.length).toBeGreaterThan(0);
  expect(e.newsById(postMeta.id)).toMatchObject({fictional:true,title:post.title,coinIds:[coinMeta.id]});
  e.seek(100);plain.seek(100);
  expect(e.newsById(postMeta.id)).toBeNull();
  expect(e.detail(coinMeta.id)?.news.some(n=>n.id===postMeta.id)).toBe(false);
  expect(e.fills(coinMeta.id,EPOCH+41,EPOCH+101)).toEqual(plain.fills(coinMeta.id,EPOCH+41,EPOCH+101));
  expect(e.candles(coinMeta.id,'1S',60)).toEqual(plain.candles(coinMeta.id,'1S',60));
  expect(e.detail(coinMeta.id)?.participants).toEqual(plain.detail(coinMeta.id)?.participants);
  e.seek(310);expect(e.fills(coinMeta.id,EPOCH+41,EPOCH+311)).toEqual(later);
 });
 it('keeps canonical players completely separate after studio set, switch and clear',()=>{
  const e=createMarket(seed,{count}).seek(130);
  const old=e.snapshot(), publicId=old.coins[0].id;
  const vanillaTape=e.fills(publicId,EPOCH,EPOCH+131), vanillaBars=e.candles(publicId,'5S',20);
  e.setStudio(privateLegacy());
  expect(e.snapshot().coins.some(c=>c.id===coinMeta.id)).toBe(true);
  // Broadcast now changes same-viewer active markets, never the canonical
  // branch. Its arrival cannot rewrite already visible pre-publication fills.
  expect(e.fills(publicId,EPOCH,EPOCH+postMeta.createdTick+1)).toEqual(vanillaTape.filter(p=>p.time<=EPOCH+postMeta.createdTick));
  const untouched=createMarket(seed,{count}).seek(130);
  expect(untouched.fills(publicId,EPOCH,EPOCH+131)).toEqual(vanillaTape);
  expect(untouched.candles(publicId,'5S',20)).toEqual(vanillaBars);
  e.setStudio(initialStudioState());
  expect(e.coin(coinMeta.id)).toBeNull();expect(e.detail(coinMeta.id)).toBeNull();
  expect(e.newsById(postMeta.id)).toBeNull();expect(e.fills(coinMeta.id,EPOCH,EPOCH+131)).toEqual([]);
  expect(e.snapshot()).toEqual(old);
  expect(e.fills(publicId,EPOCH,EPOCH+131)).toEqual(vanillaTape);
  expect(e.candles(publicId,'5S',20)).toEqual(vanillaBars);
  const anotherWorld=createMarket('independent-other-seed',{count}).seek(300).setStudio(privateNews());
  expect(anotherWorld.coin(coinMeta.id)).toBeNull();expect(anotherWorld.newsById(postMeta.id)).toBeNull();
 });
 it('rejects malformed, oversized and unrecognized world records without relying on HTML rendering',()=>{
  const s=privateNews();
  expect(isStudioState(s)).toBe(true);
  for(const body of ['<private-note>', 'Ссылка https://example.invalid/info', 'Участник @demo', 'Коротко\nи ясно', 'x'.repeat(421)]){
   expect(()=>appendStudioPost(privateCoins(),{...post,body},postMeta)).toThrow();
  }
  for(const entry of [null,{...s,extra:['foreign']},{...s,coins:[{...s.coins[0],freeCash:900}]},{...s,version:0},{...s,coins:[...s.coins,...s.coins]},{...s,posts:[...s.posts,...s.posts]},
   {...s,coins:[{...s.coins[0],name:'X'.repeat(1000)}]}, {...s,posts:[{...s.posts[0],createdTick:-1}]},
   {...s,posts:[{...s.posts[0],kind:'out_of_game'}]}])expect(isStudioState(entry)).toBe(false);
 });
 it('retains existing cash, quantities, realized P&L, and both authentic receipts across the new curve',()=>{
  const wallet=structuredClone(fixture.account) as TradeAccount;
  expect(isTradeAccount(wallet)).toBe(true);
  expect(wallet).toMatchObject({cash:438.27,realized:.71,revision:2,positions:[{quantity:46.873796,cost:62.44}]});
  const e=createMarket(seed,{count:fixture.count}).setStudio(privateNews()).setPlayerFlow(wallet.marketFlow).seek(fixture.tick+50);
  // Old market-model fills stay in the immutable wallet; they are not forged into a new chart.
  const held=wallet.positions[0],mark=e.coin(held.coinId)!;
  expect(e.fills(held.coinId,EPOCH,EPOCH+e.tick+1).filter(p=>p.source==='player')).toEqual([]);
  const after=applyTrade(wallet,{id:'audit-v14-sale',coinId:held.coinId,revision:2,side:'sell',amount:1},mark,EPOCH+e.tick);
  expect(isTradeAccount(after)).toBe(true);
  expect(after.history.slice(1)).toEqual(fixture.account.history);
  expect(after.positions[0].quantity).toBeCloseTo(held.quantity-1,6);
  expect(after.cash).toBeCloseTo(wallet.cash+after.history[0].cashDelta,2);
  expect(after.history[0].amm?.flow.model).toBe('crowd-2');
  expect(wallet).toEqual(fixture.account);
 });
 it('guest-only fixed grant changes only cash and a receipt; supports a later purchase over the former balance',()=>{
  const a=structuredClone(fixture.account) as TradeAccount;
  const g=applyGuestStudioGrant(a);
  expect(g.cash).toBe(1438.27);expect(g.revision).toBe(a.revision);
  expect(g.guestGrant).toEqual({id:'studio-owner-1000',cents:100000,afterRevision:2});
  expect(applyGuestStudioGrant(g)).toBe(g);expect(isTradeAccount(g)).toBe(true);
  for(const fake of [{...g,cash:g.cash+1},{...g,guestGrant:{...g.guestGrant,cents:1}},
    {...g,guestGrant:{...g.guestGrant,afterRevision:3}}])expect(isTradeAccount(fake)).toBe(false);
  const c={id:'review-deep-pool',ticker:'DEEP',price:1,liquidity:200000,volume:0,baseReserve:100000,quoteReserve:100000};
  const b=applyTrade(g,{id:'audit-after-guest-grant',coinId:c.id,revision:g.revision,side:'buy',amount:800},c,EPOCH+500);
  expect(isTradeAccount(b)).toBe(true);expect(b.cash).toBeCloseTo(g.cash+b.history[0].cashDelta,2);
  expect(b.history.slice(1)).toEqual(a.history);expect(b.guestGrant).toEqual(g.guestGrant);
  expect(applyGuestStudioGrant(b)).toBe(b);
  expect(isTradeAccount({...b,guestGrant:{...g.guestGrant,afterRevision:b.revision}})).toBe(false);
  expect(a).toEqual(fixture.account);
 });

});
