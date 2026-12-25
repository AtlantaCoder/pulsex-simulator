import {describe,expect,it} from 'vitest';
import {applyTrade,createMarket,initialTradeAccount,isTradeAccount,type TradeAccount,type TradeMarket} from './src/index';

// Captured from a real v1.1 fixture at commit 269908f, default parameters, seed legacy-review.
const legacy:TradeAccount={version:1,revision:1,cash:490,realized:0,fees:0.02,
 positions:[{coinId:'px-18nfgcs-0-1',ticker:'FINCH',quantity:.883032,cost:10}],
 history:[{id:'review-legacy-01',coinId:'px-18nfgcs-0-1',side:'buy',amount:10,revision:1,ticker:'FINCH',time:1773849600,referencePrice:11.2839144,price:11.30196867,quantity:.883032,gross:9.98,fee:.02,impactBps:16,cashDelta:-10,realized:0}]};
const c:TradeMarket={id:'review-coin',ticker:'SIM',price:2,liquidity:10_000,volume:0,baseReserve:2500,quoteReserve:5000};
const order={id:'order-review-01',revision:0,coinId:c.id,side:'buy' as const,amount:20};
describe('independent migration and AMM boundary checks',()=>{
 it('loads a real v1.1 holding and receipt without resetting cash, retroactive impact or duplicate grant',()=>{
  const prior=structuredClone(legacy);
  expect(isTradeAccount(prior)).toBe(true);
  const world=createMarket('legacy-review',{count:120});
  const m=world.detail(prior.positions[0].coinId)?.coin;
  expect(m).toBeDefined();
  const next=applyTrade(prior,{coinId:prior.positions[0].coinId,id:'review-v12-buy',revision:1,side:'buy',amount:2},m!,world.snapshot().time);
  expect(next.revision).toBe(2);expect(next.history[1]).toEqual(prior.history[0]);
  expect(next.positions[0].cost).toBeCloseTo(10-next.history[0].cashDelta,2);
  expect(next.cash).toBeCloseTo(490+next.history[0].cashDelta,2);
  expect(next.history[0].amm).toBeDefined();expect(isTradeAccount(next)).toBe(true);
  expect(prior).toEqual(legacy);
 });
 it('projects a settled private order into the matching candle and tape; rewind, restart and switching identity do not leak it',()=>{
  const seed='private-replay-review', tick=40, n=12, e=createMarket(seed,{count:n}).seek(tick);
  const own=e.snapshot().coins.find(x=>x.liquidity>1500&&x.price>.001&&x.price<300)!;
  expect(own).toBeDefined();
  const t=e.snapshot().time, before=e.candles(own.id,'1S',3), historical=e.seek(tick-1).candles(own.id,'1S',3);
  e.seek(tick);
  const npcId=e.detail(own.id)!.fills[0].id;
  const a=applyTrade(initialTradeAccount(),{...order,id:npcId,coinId:own.id},own,t);
  const flow=a.marketFlow!;
  e.setPlayerFlow(flow);
  const projected=e.detail(own.id)!.coin, actual=e.fills(own.id,t,t+1).filter(x=>x.source==='player');
  expect(actual).toHaveLength(1);expect(actual[0].id).not.toBe(npcId);
  const fill=a.history[0];
  expect(actual[0].quantity).toBe(fill.quantity);expect(actual[0].price).toBeCloseTo(fill.price,8);
  expect(actual[0].notional).toBeCloseTo(fill.amm!.flow.notional,6);
  expect(projected.price).toBeCloseTo(own.price * fill.amm!.flow.factor**2,8);
  const current=e.candles(own.id,'1S',3);
  expect(current.at(-1)?.close).toBeCloseTo(projected.price,8);
  expect(current.at(-1)!.volume-before.at(-1)!.volume).toBeCloseTo(actual[0].notional,1);
  expect(e.seek(tick-1).candles(own.id,'1S',3)).toEqual(historical);
  expect(e.fills(own.id,t,t+1)).toEqual([]);
  const rebuilt=createMarket(seed,{count:n}).setPlayerFlow(flow).seek(tick);
  expect(rebuilt.candles(own.id,'1S',3)).toEqual(current);
  e.seek(tick).setPlayerFlow([]);
  expect(e.candles(own.id,'1S',3)).toEqual(before);
  expect(e.detail(own.id)?.coin.price).toBe(own.price);
  expect(e.fills(own.id,t,t+1).some(x=>x.source==='player')).toBe(false);
 });
 it('selling an owned archived token never rewrites the market close from before the sale',()=>{
  const e=createMarket('private-archive-review',{count:12}), initial=e.snapshot(), id=initial.coins[0].id;
  const a=applyTrade(initialTradeAccount(),{...order,id:'before-close',coinId:id,amount:.5},initial.coins[0],initial.time);
  e.setPlayerFlow(a.marketFlow).seek(500);
  const old=e.detail(id)!.coin, end=e.candles(id,'1S',1)[0].time, closeTick=end-initial.time;
  expect(closeTick).toBeLessThan(500);
  const frame=e.seek(closeTick).candles(id,'1S',3);
  e.seek(500);
  const o={revision:1,id:'after-close',coinId:id,side:'sell' as const,amount:a.positions[0].quantity};
  expect(()=>applyTrade(a,o,{...old,impactTime:end},initial.time+500)).toThrow();
  const closed=applyTrade(a,o,old,initial.time+500);
  expect(closed.positions).toEqual([]);expect(isTradeAccount(closed)).toBe(true);
  e.setPlayerFlow(closed.marketFlow).seek(closeTick);
  expect(e.candles(id,'1S',3)).toEqual(frame);
  expect(e.fills(id,end,end+1).some(f=>f.source==='player')).toBe(false);
  const later=e.seek(500).fills(id,initial.time+499,initial.time+501);
  expect(later).toHaveLength(1);expect(later[0]).toMatchObject({source:'player',time:initial.time+500,side:'sell'});
 });
 it('round-trips 240 different live pools without a free gain or price drift',()=>{
  let settled=0,worst=0;
  for(const seed of ['independent-sample-a','independent-sample-b']){
   const e=createMarket(seed,{count:120}).seek(6214), m=e.snapshot();
   for(const c of m.coins){
    const amount=Math.min(25,Math.floor(c.liquidity)/100);
    const a=applyTrade(initialTradeAccount(),{...order,id:'sample-buy',coinId:c.id,amount},c,m.time);
    e.setPlayerFlow(a.marketFlow);const next=e.detail(c.id)!.coin;
    const rel=Math.abs(next.price/(next.quoteReserve/next.baseReserve)-1);
    expect(rel).toBeLessThan(1e-8);
    const b=applyTrade(a,{id:'sample-sell',coinId:c.id,revision:1,side:'sell',amount:a.positions[0].quantity},next,m.time);
    expect(isTradeAccount(b)).toBe(true);expect(b.cash).toBeLessThanOrEqual(500);
    expect(b.positions).toEqual([]);expect(b.cash).toBe(Math.round((500+b.realized)*100)/100);
    e.setPlayerFlow(b.marketFlow);
    worst=Math.max(worst,Math.abs(e.detail(c.id)!.coin.price/c.price-1));settled++;
    e.setPlayerFlow([]);
   }
  }
  expect(settled).toBe(240);expect(worst).toBeLessThan(1e-12);
 },20000);
 it('can settle a genuinely low-priced AMM token with its published market mark',()=>{
  const e=createMarket('private-low-mark-review',{count:120}).seek(85);
  const c=[...e.snapshot().coins].filter(x=>x.liquidity>1500&&x.price>1e-5).sort((a,b)=>a.price-b.price)[0];
  expect(c.price).toBeLessThan(.2);
  const settled=applyTrade(initialTradeAccount(),{...order,coinId:c.id},c,e.snapshot().time);
  expect(isTradeAccount(settled)).toBe(true);
  expect(settled.history[0].amm!.flow.notional).toBeCloseTo(settled.history[0].quantity*settled.history[0].price,6);
 });
 it('rejects partially populated, out-of-range and nonfinite published reserves rather than falling back to legacy execution',()=>{
  const a=initialTradeAccount();
  for(const change of [{baseReserve:undefined},{quoteReserve:undefined},{baseReserve:0},{quoteReserve:-1},{baseReserve:Infinity},{quoteReserve:NaN},{quoteReserve:1},{price:8}]){
   expect(()=>applyTrade(a,order,{...c,...change},1773849600)).toThrow();
  }
  expect(a).toEqual(initialTradeAccount());
 });
 it('rejects invented or reordered price-impact records when full trading history is retained',()=>{
  const a=applyTrade(initialTradeAccount(),order,c,1773849600);
  const event=a.marketFlow!.find(x=>!x.anchor)!;
  const anchor={...event,id:'anchor:'+event.coinId,anchor:true as const,quantity:0,notional:0,price:0};
  expect(isTradeAccount({...initialTradeAccount(),marketFlow:[anchor]})).toBe(false);
  expect(isTradeAccount({...legacy,marketFlow:[event]})).toBe(false);
  const next=applyTrade(a,{...order,id:'order-review-02',revision:1},c,1773849600);
  expect(isTradeAccount({...next,marketFlow:[...next.marketFlow!].reverse()})).toBe(false);
 });
 it('rejects nonfinite, duplicated and inconsistent flow/receipt data in a persisted ledger',()=>{
  const a=applyTrade(initialTradeAccount(),order,c,1773849600);
  expect(isTradeAccount(a)).toBe(true);
  const f=a.marketFlow!.find(x=>!x.anchor)!;expect(f).toBeDefined();
  for(const bad of [{...f,factor:0},{...f,price:Infinity},{...f,notional:-1},{...f,quantity:NaN},{...f,time:-1},{...f,id:'different-order'}]){
   expect(isTradeAccount({...a,marketFlow:[bad]})).toBe(false);
  }
  expect(isTradeAccount({...a,marketFlow:[f,f]})).toBe(false);
  expect(isTradeAccount({...a,marketFlow:Array.from({length:1513},()=>f)})).toBe(false);
  expect(isTradeAccount({...a,history:[{...a.history[0],limitPrice:1}]})).toBe(false);
  expect(isTradeAccount({...a,history:[{...a.history[0],amm:{...a.history[0].amm!,quoteReserve:-1}}]})).toBe(false);
 });
});
