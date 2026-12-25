import {describe,expect,it} from 'vitest';
import {applyTrade,quoteTrade,initialTradeAccount,isTradeAccount,EPOCH,type TradeMarket,type TradeAccount} from './src';
import {CausalTape,TapeView,type TapeSpec} from './src/causal-market';
const id='fictional-thin-liquidation',ticker='THIN';
function acquired():TradeAccount{
 // A genuine valid prior receipt, at the legacy quote path with no personal
 // flow. Many cheap units may subsequently face a depleted AMM.
 const cheap:TradeMarket={id,ticker,price:1e-7,liquidity:10_000,volume:0};
 return applyTrade(initialTradeAccount(),{id:'prior-acquisition',coinId:id,side:'buy',amount:100,revision:0},cheap,EPOCH);
}
const order=(a:TradeAccount)=>({id:'complete-owned-sale',coinId:id,side:'sell' as const,amount:a.positions[0].quantity,revision:a.revision});
const near=(a:number,b:number)=>expect(Math.abs(a-b)/Math.max(Math.abs(a),Math.abs(b),1e-100)).toBeLessThan(1e-8);
describe('full owned AMM exit, no liquidity-dependent sale cap',()=>{
 it('permits a deep real positive-net exit, conserves pool, and projects the full factor',()=>{
  const a=acquired(),o=order(a);expect(o.amount).toBeGreaterThan(100_000_000);
  const spec:TapeSpec={id,h:12345,born:1,period:185,base:10000,supply:.002,liq:.55,attention:.4,community:.5,auto:.4,control:.4,weights:Array(9).fill(1),scenario:'growth',anomaly:false,category:0,event:60,correction:100,phase:0,model:'crowd-4'};
  const tape=new CausalTape(spec,EPOCH,0),before=tape.state(1);
  const market:TradeMarket={id,ticker,price:before.price,liquidity:2*before.y,volume:before.volume,baseReserve:before.x,quoteReserve:before.y};
  const q=quoteTrade(a,o,market,EPOCH+1),after=applyTrade(a,o,market,EPOCH+1);
  expect(o.amount*before.price).toBeGreaterThan(market.liquidity*.25);
  expect(q.amm!.flow.factor).toBeLessThan(1e-9);expect(q.gross).toBeLessThan(before.y);expect(q.cashDelta).toBeGreaterThan(0);
  expect(after.positions).toEqual([]);expect(isTradeAccount(after)).toBe(true);expect(after.history[1]).toEqual(a.history[0]);
  expect(after.cash).toBeCloseTo(a.cash+q.cashDelta,2);expect(after.realized).toBeCloseTo(q.cashDelta-a.positions[0].cost,2);
  expect(applyTrade(after,o,market,EPOCH+1)).toBe(after);
  const view=new TapeView(tape,after.marketFlow),post=view.state(1);
  near(post.x,before.x+o.amount);near(post.y,before.y*q.amm!.flow.factor);near(post.x*post.y,before.x*before.y);
  near(post.price,before.price*q.amm!.flow.factor**2);
  expect(view.prints(1,2,100).filter(p=>p.source==='player')).toHaveLength(1);
 });
 it('never empties reserve by floating-point near-drain rounding, and never rewrites older receipts',()=>{
  const a=acquired(),o=order(a);
  const extreme:TradeMarket={id,ticker,price:1_000_000,liquidity:.2,volume:0,baseReserve:1e-7,quoteReserve:.1};
  const sale=quoteTrade(a,o,extreme,EPOCH+1),f=sale.amm!.flow;
  expect(f.factor).toBeGreaterThan(0);expect(f.factor).toBeLessThan(1e-14);
  expect(f.notional).toBeLessThan(extreme.quoteReserve!);expect(sale.gross).toBeLessThan(extreme.quoteReserve!);
  expect(sale.gross).toBeLessThanOrEqual(f.notional);expect(sale.cashDelta).toBeGreaterThan(0);
  const b=applyTrade(a,o,extreme,EPOCH+1);expect(isTradeAccount(b)).toBe(true);expect(b.positions).toHaveLength(0);
  const prior=b.history[0],forged={...prior.amm!.flow,model:'crowd-3'};
  expect(isTradeAccount({...b,history:[{...prior,amm:{...prior.amm,flow:forged}},...b.history.slice(1)],marketFlow:[forged]})).toBe(false);
 });
 it('retains explicit precision, price and ownership safeguards',()=>{
  const a=acquired(),o=order(a),raw=JSON.stringify(a);
  const thin:TradeMarket={id,ticker,price:.01,liquidity:.2,volume:0,baseReserve:10,quoteReserve:.1};
  const dust:TradeMarket={id,ticker,price:.0001,liquidity:.002,volume:0,baseReserve:10,quoteReserve:.001};
  expect(()=>applyTrade(a,o,dust,EPOCH+1)).toThrow('TOO_SMALL');
  expect(()=>applyTrade(a,{...o,amount:o.amount+1},thin,EPOCH+1)).toThrow('INSUFFICIENT_TOKENS');
  expect(()=>applyTrade(a,{...o,limitPrice:thin.price},thin,EPOCH+1)).toThrow('PRICE_LIMIT');
  expect(applyTrade(initialTradeAccount(),{id:'above-buy-cap',coinId:id,side:'buy',amount:10,revision:0},thin,EPOCH+1).history[0].amm!.flow.factor).toBeGreaterThan(1.5);
  expect(JSON.stringify(a)).toBe(raw);
 });
});
