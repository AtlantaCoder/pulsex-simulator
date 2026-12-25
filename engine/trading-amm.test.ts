import {describe,it,expect} from 'vitest';
import {initialTradeAccount,applyTrade,quoteTrade,isTradeAccount,MAX_PERSONAL_FLOWS,type TradeMarket,type TradeAccount,type TradeOrder} from './src/trading';
const base:TradeMarket={id:'coin-amm',ticker:'AMM',price:1,liquidity:10_000,volume:9_000,baseReserve:5000,quoteReserve:5000};
function order(a:TradeAccount,side:'buy'|'sell',amount:number,id=`amm-${a.revision}`):TradeOrder{return {id,revision:a.revision,coinId:base.id,side,amount};}
function next(m:TradeMarket,a:TradeAccount):TradeMarket {const f=a.history[0].amm!.flow.factor;return {...m,baseReserve:m.baseReserve!/f,quoteReserve:m.quoteReserve!*f,liquidity:m.liquidity*f,price:m.price*f*f};}
describe('paper AMM settlement and compacted personal flow',()=>{
 it('settles exact invariant quantity and notional; post-price uses the same fill',()=>{
  const a=initialTradeAccount(), o=order(a,'buy',200), preview=quoteTrade(a,o,base,99), filled=applyTrade(a,o,base,99);
  expect(filled.cash).toBe(300);expect(filled.history[0]).toEqual(preview);expect(filled.marketFlow).toEqual([preview.amm!.flow]);
  const m=next(base,filled),f=preview.amm!.flow;
  expect(m.baseReserve!*m.quoteReserve!).toBeCloseTo(base.baseReserve!*base.quoteReserve!,6);
  expect(base.baseReserve!-m.baseReserve!).toBeCloseTo(preview.quantity,8);
  expect(m.quoteReserve!-base.quoteReserve!).toBeCloseTo(f.notional,8);
  expect(m.price).toBeGreaterThan(preview.price);expect(preview.price).toBeGreaterThan(base.price);
  expect(factorMark(f.factor)).toBeCloseTo(m.price,9);
  const sell=order(filled,'sell',preview.quantity), closed=applyTrade(filled,sell,m,99), recovered=next(m,closed);
  expect(recovered.price).toBeCloseTo(base.price,8);expect(closed.positions).toEqual([]);expect(closed.cash).toBeLessThan(500);expect(closed.cash).toBeCloseTo(500+closed.realized,2);
  expect(isTradeAccount(JSON.parse(JSON.stringify(closed)))).toBe(true);
  expect(applyTrade(closed,sell,base,140)).toBe(closed);
 });
 it('rejects malformed or partial pool state and negative/incorrect persisted slippage',()=>{
  const a=initialTradeAccount(),o=order(a,'buy',10);
  for(const m of [{...base,quoteReserve:undefined},{...base,baseReserve:0},{...base,quoteReserve:NaN},{...base,price:2}])expect(()=>quoteTrade(a,o,m,10)).toThrow('INVALID_MARKET');
  const n=applyTrade(a,o,base,10), f=n.history[0];
  for(const change of [{...n,marketFlow:[]},{...n,marketFlow:[...n.marketFlow!,n.marketFlow![0]]},{...n,history:[{...f,limitPrice:f.price*.9}]},{...n,history:[{...f,amm:{...f.amm!,flow:{...f.amm!.flow,factor:1.9}}}]}])expect(isTradeAccount(change)).toBe(false);
  expect(()=>applyTrade(a,order(a,'buy',10,'anchor:evil'),base,20)).toThrow('INVALID_ORDER');
 });
 it('preserves older legacy receipts without personal flow or a second grant',()=>{
  const legacy=applyTrade(initialTradeAccount(),order(initialTradeAccount(),'buy',30),{id:base.id,ticker:base.ticker,price:1,liquidity:10_000,volume:3},5);
  const modern=applyTrade(legacy,order(legacy,'buy',30),base,6);
  expect(modern.cash).toBeLessThanOrEqual(440.01);expect(modern.history[1]).toEqual(legacy.history[0]);expect(modern.marketFlow).toHaveLength(1);expect(isTradeAccount(modern)).toBe(true);
 });
 it('compacts receipt-independent history into bounded factor anchors with no fake fill',()=>{
  let a=initialTradeAccount(), m=base;
  for(let i=0;i<MAX_PERSONAL_FLOWS+3;i++){
   a=applyTrade(a,order(a,'buy',.5),m,100+i);m=next(m,a);
  }
  expect(a.marketFlow).toHaveLength(MAX_PERSONAL_FLOWS+1);expect(a.marketFlow![0]).toMatchObject({anchor:true,quantity:0,notional:0});
  const net=a.marketFlow!.reduce((v,p)=>v*p.factor,1);
  expect(net**2).toBeCloseTo(m.price,9);expect(isTradeAccount(a)).toBe(true);
  expect(isTradeAccount({...initialTradeAccount(),marketFlow:[a.marketFlow![0]]})).toBe(false);
 });
});
const factorMark=(f:number)=>f*f;
