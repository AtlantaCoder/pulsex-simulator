import {describe,it,expect} from 'vitest';
import {initialTradeAccount,applyTrade,quoteTrade,isTradeAccount,markPosition, type TradeAccount,type TradeMarket} from './src/trading';
import {EPOCH} from './src';
const market=(id:string,x:number,y:number):TradeMarket=>({id,ticker:'SIM',baseReserve:x,quoteReserve:y,price:y/x,liquidity:2*y,volume:0});
const buy=(a:TradeAccount,m:TradeMarket,amount=a.cash)=>applyTrade(a,{id:'buy-'+a.revision,revision:a.revision,coinId:m.id,side:'buy',amount},m,EPOCH+a.revision);
const sell=(a:TradeAccount,m:TradeMarket)=>applyTrade(a,{id:'sell-'+a.revision,revision:a.revision,coinId:m.id,side:'sell',amount:a.positions.find(p=>p.coinId===m.id)!.quantity},m,EPOCH+a.revision);
const cents=(n:number)=>BigInt(Math.round(n*100));
describe('v1.9 fictional unrestricted buys and holdings',()=>{
 it('buys all affordable microlots despite budget hundreds of times above pool liquidity; exact repeat, then full exit',()=>{
  const base=initialTradeAccount(),m=market('thin-buys',10000,.5);
  const a=buy(base,m),f=a.history[0],flow=f.amm!.flow;
  expect(f.amount).toBe(500);expect(f.amount).toBeGreaterThan(m.liquidity*100);
  expect(f.quantity).toBeGreaterThan(m.baseReserve!*.99);expect(f.quantity).toBeLessThan(m.baseReserve!);
  expect(flow.factor).toBeGreaterThan(500);expect(a.cash).toBe(0);
  expect(f.fee).toBeGreaterThan(0);
  const next=market(m.id,m.baseReserve!/flow.factor,m.quoteReserve!*flow.factor);
  expect(isTradeAccount(JSON.parse(JSON.stringify(a)))).toBe(true);
  expect(applyTrade(a,{id:'buy-0',revision:0,coinId:m.id,side:'buy',amount:500},next,EPOCH+2)).toBe(a);
  const done=sell(a,next);expect(done.cash).toBeLessThan(500);expect(done.cash).toBeGreaterThan(490);
  expect(done.positions).toEqual([]);expect(cents(done.cash)).toBe(50000n+cents(done.realized));
  expect(isTradeAccount(done)).toBe(true);
 });
 it('holds hundreds of distinct coins without a count gate; validates anchors over 1000 and a sale afterwards',()=>{
  let a=initialTradeAccount();
  for(let i=0;i<1300;i++){
   a=buy(a,market('many-'+i,1000,100),.03);
  }
  expect(a.positions).toHaveLength(1300);expect(isTradeAccount(a)).toBe(true);
  expect(a.marketFlow!.filter(f=>f.anchor)).toHaveLength(788);
  // Further distinct purchases cross old 1000-anchor cap as well.
  for(let i=1300;i<1550;i++)a=buy(a,market('many-'+i,1000,100),.03);
  expect(a.marketFlow!.filter(f=>f.anchor).length).toBeGreaterThan(1000);
  expect(a.positions).toHaveLength(1550);
  const held=a.positions[0],factor=a.marketFlow!.find(f=>f.coinId===held.coinId)!.factor;
  // Use same pool after its historical personal swap, but a higher synthetic
  // future mark so cent rounding leaves positive proceeds for the small buy.
  const next=sell(a,market(held.coinId,1000/factor,300*factor));
  expect(next.positions).toHaveLength(1549);expect(next.cash).toBeGreaterThan(a.cash);
  expect(isTradeAccount(next)).toBe(true);
 },45000);
 it('accepts a huge exact virtual balance and prices, while nonrepresentable/overspend/oversell orders fail atomically',()=>{
  const sample=buy(initialTradeAccount(),market('history',1000,100),1);
  // Construct a legitimate accounting-boundary snapshot of a long simulated
  // history (retained receipts unchanged): realized profits finance its cash.
  const a:TradeAccount={...sample,revision:101,history:Array.from({length:100},(_,i)=>({...sample.history[0],id:'legacy-'+i,revision:101-i,amm:undefined,referencePrice:1,price:1.04,quantity:.94,gross:.98,fee:.01,cashDelta:-.99,amount:1,impactBps:400})),marketFlow:undefined,cash:50_000_000_000,realized:49_999_999_501,fees:10};
  expect(isTradeAccount(a)).toBe(true);
  const huge=market('large',500_000,20_000_000_000),b=buy(a,huge);
  expect(b.history[0].amount).toBe(50_000_000_000);
  expect(b.history[0].cashDelta).toBeLessThan(-49_999_999_999);
  expect(isTradeAccount(b)).toBe(true);
  expect(Number.isFinite(markPosition(b.positions.at(-1)!,1e18).unrealized)).toBe(true);
  expect(()=>quoteTrade(a,{id:'overspend',revision:a.revision,coinId:huge.id,side:'buy',amount:50_000_000_001},huge,EPOCH+10)).toThrow('INSUFFICIENT_CASH');
  expect(()=>sell(b,market('large',1e308,1e308))).toThrow();
  expect(isTradeAccount(b)).toBe(true);
 });
});
