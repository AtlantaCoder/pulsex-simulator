import {describe,it,expect} from 'vitest';
import {initialTradeAccount,applyTrade,isTradeAccount,MAX_PERSONAL_FLOWS,CURRENT_TRADE_MODEL,type TradeAccount,type TradeMarket} from './src/trading';
import type {PlayerMarketFlow} from './src/types';
import {createMarket} from './src/index';
const base:TradeMarket={id:'coin-model',ticker:'MODEL',price:1,liquidity:10_000,volume:9_000,baseReserve:5000,quoteReserve:5000};
function buy(a:TradeAccount,m:TradeMarket,t:number){return applyTrade(a,{id:`model-${a.revision}`,revision:a.revision,coinId:m.id,side:'buy',amount:.1},m,t);}
function advance(m:TradeMarket,a:TradeAccount):TradeMarket {const f=a.history[0].amm!.flow.factor;return {...m,baseReserve:m.baseReserve!/f,quoteReserve:m.quoteReserve!*f,liquidity:m.liquidity*f,price:m.price*f*f};}
function asLegacy(f:PlayerMarketFlow):PlayerMarketFlow {const result={...f};delete result.model;return result;}
// Build the old untagged receipt representation using the unmodified arithmetic.
// This complements the independent genuine published-v1.2 account fixture.
function oldBuy(a:TradeAccount,m:TradeMarket,t:number):TradeAccount{
 const n=buy(a,m,t),old=asLegacy(n.history[0].amm!.flow);
 return {...n,history:[{...n.history[0],amm:{...n.history[0].amm!,flow:old}},...n.history.slice(1)],marketFlow:[...n.marketFlow!.slice(0,-1),old]};
}
describe('migration between incompatible virtual market generations',()=>{
 it('keeps old accounting byte-for-byte unchanged and stamps only newly executed flows',()=>{
  const old=oldBuy(initialTradeAccount(),base,100), history=structuredClone(old.history), prev=structuredClone(old);
  expect(isTradeAccount(old)).toBe(true);
  const current=buy(old,base,101);
  expect(old).toEqual(prev);expect(current.history[1]).toEqual(history[0]);
  expect(current.marketFlow![0]).toEqual(old.marketFlow![0]);expect(current.marketFlow![1].model).toBe(CURRENT_TRADE_MODEL);
  expect(current.cash).toBeCloseTo(old.cash-.1,2);expect(current.positions[0].cost).toBeCloseTo(old.positions[0].cost+.1,2);
  expect(isTradeAccount(current)).toBe(true);
  // Model must be bound to the exact same receipt flow, not a mutable presentation bit.
  expect(isTradeAccount({...current, marketFlow:[old.marketFlow![0],asLegacy(current.marketFlow![1])]})).toBe(false);
 });
 it('NPC market activity and repeated render/replay reads never debit the player ledger',()=>{
  const e=createMarket('crowd-player-isolation',{count:24}).seek(2), snap=e.snapshot();
  const coin=snap.coins.find(c=>c.liquidity>1500&&c.price<10)??snap.coins.find(c=>c.liquidity>100&&c.price<10);
  expect(coin).toBeTruthy();
  const a=applyTrade(initialTradeAccount(),{id:'my-only-order',revision:0,coinId:coin!.id,side:'buy',amount:5},coin!,snap.time);
  const raw=JSON.stringify(a);e.setPlayerFlow(a.marketFlow??[]);
  for(const t of [3,20,60,180,360,600]){e.seek(t);e.snapshot();e.detail(coin!.id);e.candles(coin!.id,'5S',20);}
  expect(JSON.stringify(a)).toBe(raw);expect(a.cash).toBe(495);expect(a.history).toHaveLength(1);
 });
 it('compacts large prior and current generation branches separately, never blends factors',()=>{
  let a=initialTradeAccount(), oldMarket=base;
  for(let i=0;i<MAX_PERSONAL_FLOWS+1;i++){a=oldBuy(a,oldMarket,100+i);oldMarket=advance(oldMarket,a);}
  expect(isTradeAccount(a)).toBe(true);
  const retainedLegacyBasis=a.positions[0].cost, before=a.cash;
  let crowdMarket=base;
  for(let i=0;i<MAX_PERSONAL_FLOWS+1;i++){a=buy(a,crowdMarket,1000+i);crowdMarket=advance(crowdMarket,a);}
  const flows=a.marketFlow!, anchors=flows.filter(f=>f.anchor);
  expect(anchors.length).toBe(2);expect(anchors[0].id).toBe('anchor:coin-model');expect(anchors[1].id).toBe('anchor:'+CURRENT_TRADE_MODEL+':coin-model');
  expect(anchors[0].model).toBeUndefined();expect(anchors[1].model).toBe(CURRENT_TRADE_MODEL);
  const legacy=flows.filter(f=>!f.model).reduce((r,f)=>r*f.factor,1),crowd=flows.filter(f=>f.model===CURRENT_TRADE_MODEL).reduce((r,f)=>r*f.factor,1);
  expect(legacy**2).toBeCloseTo(oldMarket.price,9);expect(crowd**2).toBeCloseTo(crowdMarket.price,9);
  expect(a.cash).toBeCloseTo(before-(MAX_PERSONAL_FLOWS+1)*.1,2);expect(a.positions[0].cost).toBeCloseTo(retainedLegacyBasis+(MAX_PERSONAL_FLOWS+1)*.1,2);
  expect(flows.length).toBe(MAX_PERSONAL_FLOWS+2);expect(isTradeAccount(a)).toBe(true);
 });
});
