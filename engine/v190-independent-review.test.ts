/** Independent virtual ledger and numerical boundary checks for 1.9. No IO, services, coins or money outside simulation. */
import { createHash } from 'node:crypto';
import { describe,expect,it } from 'vitest';
import { createMarket,EPOCH,applyTrade,quoteTrade,initialTradeAccount,isTradeAccount,applyGuestStudioGrant,type TradeAccount,type TradeMarket,type TradeOrder,type StudioState } from './src';
import fixture from './fixtures/v18-sixteen-wave-review.json';
const h=(v:unknown)=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const cents=(v:number)=>BigInt(Math.round(v*100));
const at=EPOCH+100;
const mkt=(id:string,x:number,y:number):TradeMarket=>({id,ticker:'SIMJR',price:y/x,baseReserve:x,quoteReserve:y,liquidity:2*y,volume:0});
function order(a:TradeAccount,m:TradeMarket,side:'buy'|'sell',amount:number,id=`v190-review-${a.revision}`):TradeOrder{return {id,revision:a.revision,coinId:m.id,side,amount};}
function valid(a:TradeAccount){expect(isTradeAccount(JSON.parse(JSON.stringify(a)))).toBe(true);expect(Number.isFinite(a.cash+a.fees+a.realized)).toBe(true);expect(a.cash).toBeGreaterThanOrEqual(0);expect(a.fees).toBeGreaterThanOrEqual(0);expect(cents(a.cash)+a.positions.reduce((v,p)=>v+cents(p.cost),0n)).toBe(cents(500)+BigInt(a.guestGrant?.cents??0)+cents(a.realized));expect(a.positions.every(p=>Number.isFinite(p.quantity+p.cost)&&p.quantity>0&&p.cost>0)).toBe(true);}
function quoteAfter(m:TradeMarket,factor:number){return mkt(m.id,m.baseReserve!/factor,m.quoteReserve!*factor);}

describe('1.9 independent virtual ledger correctness and extreme budgets',()=>{
 it('spends all available virtual budget including the fee even when greater than original depth; settles and sells exact position without rounding mint',()=>{
  const a=initialTradeAccount(),m=mkt('test-shallow-amm',1000,10),o=order(a,m,'buy',a.cash),f=quoteTrade(a,o,m,at),b=applyTrade(a,o,m,at);valid(b);expect(f).toEqual(b.history[0]);
  expect(f.gross).toBeGreaterThan(m.liquidity*10);expect(f.fee).toBeGreaterThan(0);expect(b.cash).toBeLessThanOrEqual(.01);expect(cents(b.cash)).toBe(cents(a.cash)-cents(f.gross)-cents(f.fee));
  expect(f.quantity).toBeLessThan(m.baseReserve!);expect(f.quantity).toBeGreaterThan(.9*m.baseReserve!);const flow=f.amm!.flow;expect(flow.factor).toBeGreaterThan(1.5);
  const next=quoteAfter(m,flow.factor);expect(next.baseReserve!*next.quoteReserve!).toBeCloseTo(m.baseReserve!*m.quoteReserve!,5);expect(m.baseReserve!-next.baseReserve!).toBeCloseTo(f.quantity,7);
  expect(applyTrade(b,o,next,at+1)).toBe(b);expect(()=>applyTrade(b,{...o,amount:250},next,at+1)).toThrow('DUPLICATE_CONFLICT');
  expect(()=>applyTrade(b,order(b,next,'sell',Math.round((f.quantity+1)*1e6)/1e6),next,at+2)).toThrow('INSUFFICIENT_TOKENS');
  const close=order(b,next,'sell',f.quantity),c=applyTrade(b,close,next,at+1);valid(c);expect(c.positions).toEqual([]);expect(c.cash).toBeLessThan(500);expect(cents(c.cash)).toBeLessThanOrEqual(50000n-cents(c.fees));expect(cents(c.cash)).toBeGreaterThanOrEqual(49998n-cents(c.fees));expect(c.history[1]).toEqual(f);
  expect(()=>applyTrade(c,{...close,id:'v190-repeat-sell',revision:c.revision},next,at+3)).toThrow('INSUFFICIENT_TOKENS');expect(applyTrade(c,close,m,at+3)).toBe(c);
 });
 it('several hundred different tokens do not hit a 256-position trading cap; old exact retained receipts and all open basis remain',()=>{
  let a=initialTradeAccount();const receipts:unknown[]=[];for(let i=0;i<300;i++){
   const market=mkt('sim-position-'+i,1000,100),o=order(a,market,'buy',.5);a=applyTrade(a,o,market,at+i);receipts.push(a.history[0]);valid(a);
  }
  expect(a.positions).toHaveLength(300);const byId=new Map(a.positions.map(p=>[p.coinId,p]));expect(byId.size).toBe(300);expect(cents(a.cash)).toBe(35000n);
  expect(a.history).toEqual(receipts.slice(-a.history.length).reverse());
  const m=mkt('sim-position-0',1000,100),p=byId.get(m.id)!,buyFlow=a.marketFlow!.find(f=>f.coinId===m.id)!;
  const close=order(a,m,'sell',p.quantity,'v190-close-old-position');const sold=applyTrade(a,close,quoteAfter(m,buyFlow.factor),at+1000);valid(sold);expect(sold.positions).toHaveLength(299);expect(sold.positions.some(v=>v.coinId===m.id)).toBe(false);expect(applyTrade(sold,close,m,at+1001)).toBe(sold);
 },90000);
 it('extreme legitimate synthetic inputs either settle finite exact balances or explicitly reject; invalid numeric values never write or throw a native arithmetic error',()=>{
  const a=initialTradeAccount();for(const [x,y] of [[1e7,.01],[1e9,1e-4],[1e-10,1e-10],[1e-6,1],[1e13,1e-5],[1e24,1e12],[1e-3,1e6],[1e5,1e-10],[1e18,1e6],[1e8,1e6]]){
   const m=mkt('sim-numeric-edge',x,y),o=order(a,m,'buy',a.cash);try{const b=applyTrade(a,o,m,at);valid(b);expect(b.history[0].quantity).toBeLessThan(x);expect(b.cash).toBeLessThanOrEqual(a.cash);expect(Number.isFinite(b.history[0].price*b.history[0].quantity)).toBe(true);}catch(e){if(!(e instanceof Error&&e.name==='TradeError'&&['NUMERIC_RANGE','STORAGE_FULL','TOO_SMALL','INVALID_MARKET','LIMIT'].includes(e.message)))throw e;}
  }
  const m=mkt('sim-invalid-numeric',1000,100),before=JSON.stringify(a);for(const n of [NaN,Infinity,-Infinity,-1,0,Number.MAX_SAFE_INTEGER*2,1.0001,Number.MIN_VALUE])expect(()=>applyTrade(a,order(a,m,'buy',n),m,at)).toThrow();expect(JSON.stringify(a)).toBe(before);
  for(const amount of [.01,.02,.03,.17,1.01,499.99]){const n=mkt('sim-small-buy',5000,1000);try{const b=applyTrade(a,order(a,n,'buy',amount),n,at);valid(b);expect(cents(a.cash)-cents(b.cash)).toBeLessThanOrEqual(cents(amount));}catch(e){if(!(e instanceof Error&&e.name==='TradeError'&&['TOO_SMALL','NUMERIC_RANGE'].includes(e.message)))throw e;}}
 });
 it('maximizes affordable microlots for varied finite virtual pools and preserves dust rejected on sell',()=>{
  const a=initialTradeAccount(),sweep=Array.from({length:240},(_,i)=>({x:10**(-1+8*((i*73%241)/241)),y:10**(-2+7*((i*137%241)/241)),amount:((i*17011%49999)+2)/100}));let settlements=0,refused=0;
  for(const x of sweep){const m=mkt('sim-rounding-sweep',x.x,x.y),o=order(a,m,'buy',x.amount);let f;
   try{f=quoteTrade(a,o,m,at);}catch(e){if(!(e instanceof Error&&e.name==='TradeError'&&['TOO_SMALL','NUMERIC_RANGE','INVALID_MARKET'].includes(e.message)))throw e;refused++;continue;}
   const b=applyTrade(a,o,m,at);valid(b);settlements++;expect(f.cashDelta).toBeLessThan(0);expect(cents(-f.cashDelta)).toBeLessThanOrEqual(cents(o.amount));
   const lotCount=Math.round(f.quantity*1e6),next=(lotCount+1)/1e6;
   if(next<m.baseReserve!&&Number.isSafeInteger(lotCount+1)&&Math.round(next*1e6)===lotCount+1){const raw=m.quoteReserve!*(next/(m.baseReserve!-next))*100,g=Math.abs(raw-Math.round(raw))<1e-8?Math.round(raw):Math.ceil(raw);
    const maxGross=Number(cents(o.amount)*10000n/10020n);expect(raw>maxGross||g+Math.ceil(g*20/10000)>Math.round(o.amount*100)).toBe(true);}
  }
  expect(settlements).toBeGreaterThan(220);expect(settlements+refused).toBe(sweep.length);
  const m=mkt('sim-dust-close',10000,1),b=applyTrade(a,order(a,m,'buy',10),m,at),snapshot=h(b);
  expect(()=>applyTrade(b,order(b,quoteAfter(m,b.history[0].amm!.flow.factor),'sell',1e-6),quoteAfter(m,b.history[0].amm!.flow.factor),at+1)).toThrow('TOO_SMALL');expect(h(b)).toBe(snapshot);
  console.log('independent all-in sweep',JSON.stringify({settlements,refused}));
 });
 it('loads the actual credited prior wallet byte-for-byte, quotes new full-balance virtual purchase, and never rewrites older receipts or legacy-model projection',()=>{
  const a=structuredClone(fixture.wallet) as TradeAccount,s=structuredClone(fixture.studio) as StudioState;valid(a);expect(h(a)).toBe(fixture.digest.wallet);expect(applyGuestStudioGrant(a)).toBe(a);
  // Earlier model's explicitly selected deterministic historical tape and saved ledger still replay as before.
  const historic=createMarket(fixture.seed,{count:fixture.count,model:'crowd-5'}).setStudio(s).setPlayerFlow(a.marketFlow).seek(fixture.tick);expect(h(historic.coin(fixture.target))).toBe(fixture.digest.coin);expect(h(historic.candles(fixture.target,'1S',90))).toBe(fixture.digest.candles);
  const m=mkt('sim-new-budget',1000,.5),b=applyTrade(a,order(a,m,'buy',a.cash),m,EPOCH+fixture.tick+1);valid(b);expect(b.history.slice(1)).toEqual(a.history.slice(0,b.history.length-1));expect(b.guestGrant).toEqual(a.guestGrant);expect(h(a)).toBe(fixture.digest.wallet);
 },90000);
});

/** Test public deterministic launch identities independently of the React registry. */
import { activeLaunches,canPublishAt,hash,launchAt,launchCount,npcLaunchIdentity,NPC_LAUNCH_INTERVAL,NPC_LAUNCH_MAX_LIFE } from './src/world-identity';
import { creatorOrdinals,familyAt,launchMetadata } from './src/npc-launches';
describe('1.9 independent fictional launch identity and lifecycle',()=>{
 it('does not duplicate identities over a long seeded launch history, or regard future and expired listings as tradeable',()=>{
  const seed='v190-review-world',key=hash(seed),other='entirely-distinct-v190-review-world';
  const births=Array.from({length:4000},(_,i)=>launchAt(key,i)),ids=new Set(births.map(b=>b.id));expect(ids.size).toBe(births.length);
  for(const entry of births){expect(npcLaunchIdentity(seed,entry.id)).toEqual(entry);expect(npcLaunchIdentity(other,entry.id)).toBeNull();expect(canPublishAt(seed,entry.id,entry.born-1)).toBe(false);expect(canPublishAt(seed,entry.id,entry.born)).toBe(true);expect(canPublishAt(seed,entry.id,entry.born+entry.period-1)).toBe(true);expect(canPublishAt(seed,entry.id,entry.born+entry.period)).toBe(false);}
  for(const tick of [0,1,7,300,970,12000,86400,7*86400,0x7ffffff0]){
   const live=activeLaunches(key,tick),total=launchCount(key,tick);expect(live.length).toBeLessThanOrEqual(Math.ceil(NPC_LAUNCH_MAX_LIFE/NPC_LAUNCH_INTERVAL)+1);
   expect(live.every(b=>b.ordinal<total&&canPublishAt(seed,b.id,tick))).toBe(true);expect(new Set(live.map(b=>b.id)).size).toBe(live.length);
  }
  const entry=births[1000],tick=entry.born,meta=launchMetadata(key,entry,tick),family=familyAt(key,entry.family,tick);expect(family.members).toContain(entry.id);expect(family.members.every(id=>npcLaunchIdentity(seed,id)!.born<=tick)).toBe(true);
  const authors=creatorOrdinals(key,entry.creatorIndex,tick,15);expect(authors[0]).toBe(entry.ordinal);expect(authors.every(n=>launchAt(key,n).creatorIndex===entry.creatorIndex&&launchAt(key,n).born<=tick)).toBe(true);expect(meta.familyId).toBe(family.id);
  expect(npcLaunchIdentity(seed,entry.id.replace(/-([0-9a-z]+)$/,'-0$1'))).toBeNull();
 });
 it('uses the same generated market and bounded active roster in snapshots, research, trades and archived coin lookup',()=>{
  const seed='v190-review-market',key=hash(seed),e=createMarket(seed,{count:3,npcLaunches:true}),begin=60,birth=launchAt(key,5),id=birth.id;
  const a=e.seek(begin).snapshot();expect(a.npcLaunches!.total).toBe(launchCount(key,begin));expect(a.coins.some(c=>c.id===id&&c.creator==='npc')).toBe(true);expect(new Set(a.coins.map(c=>c.id)).size).toBe(a.coins.length);
  const c=e.coin(id)!,detail=e.detail(id)!;expect(c).toEqual(a.coins.find(x=>x.id===id));expect(c.launch?.creatorId).toBeTruthy();expect(detail.news.every(n=>n.fictional===true)).toBe(true);
  const prints=e.fills(id,EPOCH+birth.born,EPOCH+begin+1,10000);expect(prints.every(f=>Number.isFinite(f.quantity*f.price+f.notional+f.markPrice)&&f.quantity>0&&f.notional>0)).toBe(true);
  expect(e.candles(id,'1S',90).every(v=>[v.open,v.close,v.high,v.low,v.volume].every(Number.isFinite)&&v.low<=Math.min(v.open,v.close)&&v.high>=Math.max(v.open,v.close))).toBe(true);
  const cash=initialTradeAccount(),buy=order(cash,c,'buy',20),traded=applyTrade(cash,buy,c,EPOCH+begin);valid(traded);e.setPlayerFlow(traded.marketFlow);const impacted=e.coin(id)!;expect(impacted.price).toBeGreaterThan(c.price);
  const t=birth.born+birth.period+20,after=e.seek(t).coin(id)!;expect(after.id).toBe(id);expect(after.listedUntil).toBeLessThan(EPOCH+t);expect(e.snapshot().coins.some(x=>x.id===id&&x.listedUntil>=EPOCH+t)).toBe(false);
  expect(e.seek(birth.born-1).coin(id)).toBeNull();const b=createMarket(seed,{count:3,npcLaunches:true}).seek(begin).snapshot();expect(h(b)).toBe(h(a));
 },90000);
});
