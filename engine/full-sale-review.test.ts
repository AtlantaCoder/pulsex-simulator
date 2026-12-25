/** Independent paper-economy full-sale precision, invariant and prior receipt review. */
import {describe,expect,it} from 'vitest';
import {CausalTape,TapeView,type TapeSpec} from './src/causal-market';
import {applyTrade,applyGuestStudioGrant,initialTradeAccount,quoteTrade,isTradeAccount,EPOCH,type TradeAccount,type TradeMarket} from './src';
import fixture from './fixtures/v17-retained-sale-review.json';
const old=()=>structuredClone(fixture.account) as TradeAccount;
const id=fixture.coin.id;
const quote=(x:number,y:number):TradeMarket=>({id,ticker:'SIMLS',baseReserve:x,quoteReserve:y,price:y/x,liquidity:2*y,volume:0});
const full=(a:TradeAccount,name='review-full-sale')=>({id:name,coinId:id,side:'sell' as const,revision:a.revision,amount:a.positions[0].quantity});
const at=EPOCH+100;
const near=(x:number,y:number)=>expect(Math.abs(x-y)).toBeLessThan(Math.max(1e-10,Math.abs(y)*1e-8));
describe('independent full paper sale in thin simulated reserve pools',()=>{
 it('the full position can settle far beyond the old mark-based limit, with exact finite AMM reserve conservation and immutable previous settlements',()=>{
  const a=old(),x=.1,y=5,m=quote(x,y),o=full(a);
  expect(isTradeAccount(a)).toBe(true);expect(applyGuestStudioGrant(a)).toBe(a);
  expect(o.amount*m.price).toBeGreaterThan(m.liquidity*.25);
  const preview=quoteTrade(a,o,m,at),b=applyTrade(a,o,m,at),f=b.history[0];
  expect(f).toEqual(preview);expect(f.quantity).toBe(o.amount);expect(b.positions).toEqual([]);
  const r=f.amm!.flow,postX=x/r.factor,postY=y*r.factor;
  expect(Number.isFinite(postX+postY+f.price+r.notional)).toBe(true);expect(postX).toBeGreaterThan(0);expect(postY).toBeGreaterThan(0);
  near(postX*postY,x*y);near(postX-x,o.amount);near(y-postY,r.notional);
  expect(r.factor).toBeLessThan(2/3);expect(r.notional).toBeLessThan(y);expect(f.gross).toBeLessThan(y);expect(f.fee).toBeGreaterThan(0);
  expect(f.cashDelta).toBeCloseTo(f.gross-f.fee,2);expect(f.cashDelta).toBeGreaterThan(0);
  expect(b.cash).toBeCloseTo(a.cash+f.cashDelta,2);expect(b.realized).toBeCloseTo(a.realized+f.cashDelta-a.positions[0].cost,2);
  expect(b.fees).toBeCloseTo(a.fees+f.fee,2);expect(b.history.slice(1)).toEqual(a.history);expect(b.guestGrant).toEqual(a.guestGrant);
  expect(isTradeAccount(JSON.parse(JSON.stringify(b)))).toBe(true);expect(applyTrade(b,o,m,at+1)).toBe(b);
  expect(()=>applyTrade(b,{...o,id:'another-full-sell',revision:b.revision},m,at+2)).toThrow('INSUFFICIENT_TOKENS');
  expect(()=>applyTrade(a,{...o,id:'too-many-lots',amount:o.amount+.000001},m,at)).toThrow('INSUFFICIENT_TOKENS');
  expect(a).toEqual(fixture.account);
 });
 it('tiny positive cash proceeds settle; zero-net dust and fabricated quote fields fail closed',()=>{
  const a=old(),m=quote(.02,.031),o=full(a,'review-thin-pool-cent');
  const b=applyTrade(a,o,m,at),f=b.history[0];
  expect(b.positions).toEqual([]);expect(isTradeAccount(b)).toBe(true);
  expect(f.gross).toBe(.03);expect(f.fee).toBe(.01);expect(f.cashDelta).toBe(.02);
  expect(b.cash).toBeCloseTo(a.cash+.02,2);
  expect(f.amm!.flow.factor).toBeGreaterThan(0);expect(f.amm!.flow.notional).toBeLessThan(m.quoteReserve!);
  expect(isTradeAccount({...b,cash:b.cash+.01})).toBe(false);
  const extreme=quote(4e-8,.03),thin=applyTrade(a,{...o,id:'review-extreme-factor'},extreme,at),ef=thin.history[0];
  expect(thin.positions).toEqual([]);expect(isTradeAccount(thin)).toBe(true);
  expect(ef.amm!.flow.factor).toBeLessThan(1e-10);expect(ef.amm!.flow.factor).toBeGreaterThan(0);
  expect(ef.gross).toBeLessThan(extreme.quoteReserve!);expect(ef.cashDelta).toBe(.01);
  expect(Number.isFinite(extreme.quoteReserve!*ef.amm!.flow.factor)).toBe(true);
  expect(extreme.quoteReserve!*ef.amm!.flow.factor).toBeGreaterThan(0);
  // Zero-credit is not a trade; both fee-only and wholly sub-cent output
  // fail closed and retain the whole position with no unapproved disposal.
  for(const [name,reserve] of [['zero-net-fee',.019],['zero-gross-dust',.005]] as const){
   const dust=quote(.02,reserve),draft={...o,id:name};
   expect(()=>quoteTrade(a,draft,dust,at)).toThrow('TOO_SMALL');
   expect(()=>applyTrade(a,draft,dust,at)).toThrow('TOO_SMALL');
  }
  // A contradictory quote, unowned quantity, forged price bound, or corrupt
  // amount must never create a new debit or credit from this retained ledger.
  for(const malformed of [{...m,quoteReserve:0},{...m,price:NaN},{...m,liquidity:Infinity},{...m,baseReserve:-1},{...m,price:m.price*3}])
   expect(()=>applyTrade(a,o,malformed,at)).toThrow();
  for(const amount of [NaN,Infinity,-1,o.amount+.000001])expect(()=>applyTrade(a,{...o,amount},m,at)).toThrow();
  expect(()=>applyTrade(a,{...o,limitPrice:m.price},m,at)).toThrow('PRICE_LIMIT');
  expect(a).toEqual(fixture.account);
 });
 it('a single lot with sub-cent output is not silently discarded and no cash is fabricated',()=>{
  const base=initialTradeAccount(),deep=quote(1000,5_000_000);
  const a=applyTrade(base,{id:'review-microlot-buy',coinId:id,side:'buy',revision:0,amount:.02},deep,at-2);
  expect(a.positions[0].quantity).toBe(.000001);expect(isTradeAccount(a)).toBe(true);
  const unchanged=structuredClone(a),tiny=quote(1000,.001),o=full(a,'review-microlot-close');
  expect(()=>applyTrade(a,o,tiny,at)).toThrow('TOO_SMALL');
  expect(a).toEqual(unchanged);
 });
 it('an actual synthetic tape accepts the large full-sell flow at exact quote tick; rebuilt chart marks and cumulative volume reflect the same execution',()=>{
  const spec:TapeSpec={id,h:3456,born:100,period:800,base:500_000,supply:100_000,liq:.65,attention:.9,community:.9,auto:.4,control:.5,weights:Array(9).fill(1),scenario:'growth',anomaly:false,category:0,event:300,correction:450,phase:0,studioQuote:.03};
  const tape=new CausalTape(spec,EPOCH,0),before=tape.state(100),a=old(),market=quote(before.x,before.y),o=full(a,'review-executed-thin');
  expect(o.amount*market.price).toBeGreaterThan(market.liquidity*.25);
  const b=applyTrade(a,o,market,at),f=b.history[0],flow=f.amm!.flow;
  expect(flow.factor).toBeLessThan(1e-10);
  const view=new TapeView(tape,[flow]),post=view.state(100),player=view.prints(100,101,50000).find(p=>p.source==='player')!;
  expect(player.orderId).toBe(o.id);expect(player.quantity).toBe(f.quantity);near(player.notional,flow.notional);
  near(post.x*post.y,before.x*before.y);near(post.x-before.x,f.quantity);near(before.y-post.y,flow.notional);
  near(post.price,post.y/post.x);near(player.markPrice,post.price);
  near(post.volume-before.volume,flow.notional);
  expect(post.sells-before.sells).toBe(1);expect(view.state(99)).toEqual(tape.state(99));
  expect(isTradeAccount(b)).toBe(true);expect(b.positions).toEqual([]);
  // Independently persisted economic data must still reject fake factor or notional.
  for(const faked of [{factor:flow.factor*2},{factor:0},{factor:-1},{notional:flow.notional+.01},{price:flow.price*2}]){
   const altered={...flow,...faked};
   const malformed={...b,marketFlow:[...b.marketFlow!.slice(0,-1),altered],history:[{...f,amm:{...f.amm!,flow:altered}},...b.history.slice(1)]};
   expect(isTradeAccount(malformed)).toBe(false);
  }
 });
});
