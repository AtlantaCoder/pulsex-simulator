import {describe,it,expect} from 'vitest';
import {initialTradeAccount,applyTrade,quoteTrade,isTradeAccount,markPosition,MAX_HISTORY,type TradeAccount,type TradeOrder,type TradeMarket} from './src/trading';
const m:TradeMarket={id:'px-virtual',ticker:'TEST',price:1,liquidity:10_000,volume:9_000};
const order=(a:TradeAccount,side:'buy'|'sell',amount:number,extra:Partial<TradeOrder>={}):TradeOrder=>({id:'sim-'+a.revision,revision:a.revision,coinId:m.id,side,amount,...extra});
const add=(a:TradeAccount,side:'buy'|'sell',n:number,market=m)=>applyTrade(a,order(a,side,n),market,1700000000+a.revision);
describe('fictional SIM exchange',()=>{
 it('starts fresh exactly once, immutable preview and commit',()=>{
  const a=initialTradeAccount();expect(a.cash).toBe(500);expect(isTradeAccount(a)).toBe(true);
  const o=order(a,'buy',100),q=quoteTrade(a,o,m,7),n=applyTrade(a,o,m,7);
  expect(a.cash).toBe(500);expect(n.cash).toBe(400);expect(n.history[0]).toEqual(q);expect(n.fees).toBe(.2);expect(n.positions[0].cost).toBe(100);expect(n.positions[0].quantity).toBeGreaterThan(0);
  expect(q.price).toBeGreaterThan(q.referencePrice);expect(isTradeAccount(JSON.parse(JSON.stringify(n)))).toBe(true);
 });
 it('allocates weighted cost and rounds full close exactly',()=>{
  let a=add(initialTradeAccount(),'buy',100);a=add(a,'buy',200,{...m,price:2});
  const total=a.positions[0].quantity;
  a=add(a,'sell',Math.floor(total*.333*1e6)/1e6,{...m,price:3});
  expect(isTradeAccount(a)).toBe(true);expect(a.positions[0].quantity).toBeGreaterThan(0);expect(a.realized).toBeGreaterThan(0);
  const mark=markPosition(a.positions[0],3);expect(mark.averageCost).toBeGreaterThan(1);expect(mark.unrealized).toBeGreaterThan(0);
  a=add(a,'sell',a.positions[0].quantity,{...m,price:3});expect(a.positions).toEqual([]);expect(Math.round((a.cash-500)*100)).toBe(Math.round(a.realized*100));expect(isTradeAccount(a)).toBe(true);
 });
 it('same-price round trip loses only simulated friction, fees and rounding',()=>{
  const b=add(initialTradeAccount(),'buy',500);expect(b.cash).toBe(0);
  const s=add(b,'sell',b.positions[0].quantity);expect(s.cash).toBeLessThan(500);expect(s.cash).toBeGreaterThan(460);expect(s.realized).toBeLessThan(0);expect(s.positions).toEqual([]);
 });
 it('larger orders cost more impact, and invalid thin depth is not filled',()=>{
  const a=initialTradeAccount();
  expect(quoteTrade(a,order(a,'buy',500),m,0).impactBps).toBeGreaterThan(quoteTrade(a,order(a,'buy',2),m,0).impactBps);
  expect(()=>quoteTrade(a,order(a,'buy',500),{...m,liquidity:300},0)).toThrow('LIMIT');
  expect(()=>quoteTrade(a,order(a,'buy',2),{...m,liquidity:0},0)).toThrow('INVALID_MARKET');
 });
 it('rejects invalid numbers, wrong coin, fractions of a cent, limit price, insufficient assets',()=>{
  const a=initialTradeAccount();
  for(const n of [0,-5,Infinity,NaN,.001,Number.MAX_SAFE_INTEGER])expect(()=>add(a,'buy',n)).toThrow('INVALID_ORDER');
  expect(()=>add(a,'buy',501)).toThrow('INSUFFICIENT_CASH');expect(()=>add(a,'sell',1)).toThrow('INSUFFICIENT_TOKENS');
  expect(()=>quoteTrade(a,order(a,'buy',5,{limitPrice:.99}),m,0)).toThrow('PRICE_LIMIT');
  expect(()=>quoteTrade(a,order(a,'buy',5),{...m,id:'another-coin'},0)).toThrow('INVALID_MARKET');
  const held=add(a,'buy',5);
  expect(()=>quoteTrade(held,order(held,'sell',2,{limitPrice:9}),m,0)).toThrow('PRICE_LIMIT');
  expect(()=>add(held,'sell',.0000001)).toThrow('INVALID_ORDER');expect(()=>add(held,'sell',.000001)).toThrow('TOO_SMALL');
 });
 it('returns same ledger for exact retries, rejects stale revisions and colliding ids',()=>{
  const a=initialTradeAccount(),o=order(a,'buy',6),n=applyTrade(a,o,m,0);
  expect(applyTrade(n,o,{...m,price:5},10)).toBe(n);
  expect(()=>applyTrade(n,{...o,amount:7},m,10)).toThrow('DUPLICATE_CONFLICT');expect(()=>applyTrade(n,{...o,id:'newId'},m,10)).toThrow('STALE_ORDER');
 });
 it('bounded history prevents reapplying evicted orders against their old revision',()=>{
  let a=initialTradeAccount();const o=order(a,'buy',1);
  for(let i=0;i<MAX_HISTORY+3;i++)a=add(a,'buy',1);
  expect(a.history.length).toBe(MAX_HISTORY);expect(a.history[0].revision).toBe(a.revision);
  expect(()=>applyTrade(a,o,m,10)).toThrow('STALE_ORDER');expect(isTradeAccount(a)).toBe(true);
 });
 it('rejects impossible/corrupt state instead of gifting back starting funds',()=>{
  const a=add(initialTradeAccount(),'buy',60);
  for(const c of [{...a,cash:500},{...a,history:[]},{...a,revision:-1},{...a,version:2},{...a,positions:[{...a.positions[0],quantity:0}]},{...a,positions:[{...a.positions[0],quantity:1}]}]){
   expect(isTradeAccount(c)).toBe(false);expect(()=>add(c as TradeAccount,'buy',6)).toThrow('BAD_STATE');
  }
  expect(isTradeAccount({...initialTradeAccount(),positions:[{coinId:'fake',ticker:'X',quantity:1,cost:0}]})).toBe(false);
 });
 it('conserves cash + open cost basis = starting funds + realized, across varying seeds/prices',()=>{
  for(let seed=1;seed<=4;seed++){
   let a=initialTradeAccount();
   for(let i=0;i<160;i++){
    const price=1+((i*37+seed)%100)/96;
    const c={...m,price};const q=a.positions[0]?.quantity??0;
    if(q>0&&(i+seed)%3===0)a=add(a,'sell',Math.floor(q*1e6*(i%2?.5:1))/1e6,c);
    else if(a.cash>3)a=add(a,'buy',2+seed*.1,c);
    expect(isTradeAccount(a)).toBe(true);expect(a.cash).toBeGreaterThanOrEqual(0);
    expect(Math.round(a.cash*100)+a.positions.reduce((s,p)=>s+Math.round(p.cost*100),0)).toBe(50000+Math.round(a.realized*100));
   }
  }
 });
});
