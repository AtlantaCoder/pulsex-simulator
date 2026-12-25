import type {TradeOrder,TradeMarket,TradeAccount,TradeFill,TradeErrorCode,TradePosition} from './trade-types';
import {MIN_PERSONAL_FACTOR,MAX_PERSONAL_FACTOR,type PlayerMarketFlow} from './types';
export * from './trade-types';
export const START_CASH=500, FEE_BPS=20, LOT_SCALE=1e6, MAX_HISTORY=100;
export const CURRENT_TRADE_MODEL='crowd-5' as const;
export class TradeError extends Error {constructor(public readonly code:TradeErrorCode){super(code);this.name='TradeError'}}
export function initialTradeAccount():TradeAccount {return {version:1,revision:0,cash:START_CASH,realized:0,fees:0,positions:[],history:[]}}

// Quantize at the accounting boundaries; all multiplication and division for
// settlement is on integer minor units with BigInt, never binary-float products.
const PRICE_SCALE=100_000_000, CENT=100, MAX_CENTS=Number.MAX_SAFE_INTEGER, MAX_LOTS=Number.MAX_SAFE_INTEGER;
const VALUE_DENOM=1_000_000_000_000n; // 1e8 price scale × 1e6 token scale / 100 cents
// Fixed receipt display/replay windows are not gameplay limits. Held positions
// and their compacted factors are retained; only a technical byte envelope
// protects persisted JSON and browser storage.
export const MAX_PERSONAL_FLOWS=512, TRADE_STORAGE_BYTES=1024*1024;
const encoder=new TextEncoder();
const storageOK=(a:unknown)=>encoder.encode(JSON.stringify(a)).byteLength<=TRADE_STORAGE_BYTES;
const record=(o:unknown):o is Record<string,unknown>=>typeof o==='object'&&o!==null&&!Array.isArray(o);
const idOK=(id:unknown):id is string=>typeof id==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,95}$/.test(id);
const tickerOK=(s:unknown):s is string=>typeof s==='string'&&/^[A-Za-z0-9._-]{1,32}$/.test(s);
function whole(v:unknown,lo:number,hi:number):v is number{return typeof v==='number'&&Number.isSafeInteger(v)&&v>=lo&&v<=hi}
function units(v:unknown,scale:number,max:number,signed=false):number|null{
  if(typeof v!=='number'||!Number.isFinite(v)||(!signed&&v<0))return null;
  const n=Math.round(v*scale);
  return Number.isSafeInteger(n)&&Math.abs(n)<=max&&n/scale===v?n:null;
}
function numeric(v:unknown,lo:number,hi:number):v is number{return typeof v==='number'&&Number.isFinite(v)&&v>=lo&&v<=hi}
function fail(c:TradeErrorCode):never{throw new TradeError(c)}
const positive=(v:unknown):v is number=>typeof v==='number'&&Number.isFinite(v)&&v>0;
const abs=(v:bigint)=>v<0n?-v:v;
function exactUnits(n:bigint,scale:number):number{
 if(abs(n)>BigInt(Number.MAX_SAFE_INTEGER))fail('NUMERIC_RANGE');
 const value=Number(n)/scale;
 if(!Number.isFinite(value)||units(value,scale,Number.MAX_SAFE_INTEGER,true)!==Number(n))fail('NUMERIC_RANGE');
 return value;
}
const up=(n:bigint,d:bigint)=>(n+d-1n)/d;
const cents=(v:number)=>Math.round(v*CENT), lots=(v:number)=>Math.round(v*LOT_SCALE);
const cash=(v:number)=>v/CENT;
function validOrder(o:unknown):o is TradeOrder{
  if(!record(o)||!idOK(o.id)||!idOK(o.coinId)||!whole(o.revision,0,Number.MAX_SAFE_INTEGER-1)||(o.side!=='buy'&&o.side!=='sell'))return false;
  const a=units(o.amount,o.side==='buy'?CENT:LOT_SCALE,o.side==='buy'?MAX_CENTS:MAX_LOTS);
  return a!==null&&a>0&&(o.limitPrice===undefined||positive(o.limitPrice));
}
// The pool is a deterministic fictional reserve pair. Wallets round to cents and
// lots; the pool always receives the corresponding exact invariant-conserving
// notional, with sub-cent rounding dust kept out of the pool.
function nextDownPositive(value:number){
  const view=new DataView(new ArrayBuffer(8));view.setFloat64(0,value);view.setBigUint64(0,view.getBigUint64(0)-1n);return view.getFloat64(0);
}
function factorFloor(model:unknown){return (model===CURRENT_TRADE_MODEL||model==='crowd-4')?MIN_PERSONAL_FACTOR:1e-9}
function validSwapFactor(side:'buy'|'sell',factor:unknown,model:unknown){
  if(!numeric(factor,factorFloor(model),MAX_PERSONAL_FACTOR))return false;
  return side==='buy'?factor>1&&(model===CURRENT_TRADE_MODEL||factor<=1.5+1e-8):factor<1&&(model===CURRENT_TRADE_MODEL||model==='crowd-4'||factor>=2/3-1e-8);
}
function reserveQuote(side:'buy'|'sell',q:number,x:number,y:number){
  if(!positive(x)||!positive(y)||!positive(q)||(side==='buy'&&q>=x))fail('INVALID_MARKET');
  const ratio=q/x;
  // Retain original arithmetic for historical bounded buys. Subtract the
  // actual remaining base before division for newly permitted deep buys.
  const deepBuy=side==='buy'&&ratio>.5;
  const factor=side==='buy'?(deepBuy?x/(x-q):1/(1-ratio)):1/(1+ratio);
  let notional=side==='buy'?(deepBuy?y*(q/(x-q)):y*ratio/(1-ratio)):y*ratio/(1+ratio);
  // Preserve old capped arithmetic exactly; for deep exits the stable
  // remaining reserve also bounds the conservatively rounded notional.
  if(side==='sell'&&factor<2/3-1e-8)notional=Math.min(notional,y-y*factor);
  // A finite positive remaining reserve is never rounded into a full payout.
  if(side==='sell'&&notional>=y)notional=nextDownPositive(y);
  return {factor,notional,price:notional/q};
}
const close=(a:number,b:number)=>Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<=1e-8*Math.max(Math.abs(a),Math.abs(b));
function settledGross(side:'buy'|'sell',notional:number,quoteReserve?:number,factor?:number){
  // Snap only machine epsilon-near whole cents; normal rounding is directional.
  const raw=notional*CENT, nearest=Math.round(raw), exact=Math.abs(raw-nearest)<1e-8?nearest:raw;
  if(side==='buy')return Math.ceil(exact);
  // Older capped fills keep their exact historical cent rounding. New deep
  // exits round strictly down, and even floating-point near-drain cases can
  // never turn the last part of the virtual reserve into spendable cents.
  const deep=factor!==undefined&&factor<2/3-1e-8;
  let gross=Math.floor(deep?raw:exact);
  if(Number.isSafeInteger(gross)&&((deep&&gross/CENT>notional)||(quoteReserve!==undefined&&gross/CENT>=quoteReserve)))gross--;
  return gross;
}
function validMarketFlow(f:unknown):f is PlayerMarketFlow{
  if(!record(f)||(f.model!==undefined&&f.model!=='crowd-1'&&f.model!=='crowd-2'&&f.model!=='crowd-3'&&f.model!=='crowd-4'&&f.model!==CURRENT_TRADE_MODEL)||!idOK(f.id)||!idOK(f.coinId)||!whole(f.time,0,Number.MAX_SAFE_INTEGER)||!numeric(f.factor,factorFloor(f.model),MAX_PERSONAL_FACTOR)||(f.side!=='buy'&&f.side!=='sell'))return false;
  if(f.anchor===true)return f.quantity===0&&f.notional===0&&f.price===0;
  if(f.anchor!==undefined||units(f.quantity,LOT_SCALE,MAX_LOTS)===null||!positive(f.quantity)||!positive(f.notional)||!positive(f.price)||!validSwapFactor(f.side,f.factor,f.model))return false;
  return close(f.notional,f.price*f.quantity)&&(f.side==='buy'?f.factor>1:f.factor<1);
}
function validFill(f:unknown):f is TradeFill{
  if(!validOrder(f)||!record(f)||!whole(f.revision,1,Number.MAX_SAFE_INTEGER)||!tickerOK(f.ticker)||!whole(f.time,0,Number.MAX_SAFE_INTEGER))return false;
  const amm=f.amm;
  for(const key of ['price','referencePrice'] as const)if(amm===undefined?!numeric(f[key],1e-8,1e7):!positive(f[key]))return false;
  if(f.limitPrice!==undefined&&(f.side==='buy'?(f.price as number)>f.limitPrice:(f.price as number)<f.limitPrice))return false;
  const qty=units(f.quantity,LOT_SCALE,MAX_LOTS),gross=units(f.gross,CENT,MAX_CENTS),fee=units(f.fee,CENT,MAX_CENTS),delta=units(f.cashDelta,CENT,MAX_CENTS,true),realized=units(f.realized,CENT,MAX_CENTS,true);
  if(qty===null||qty<=0||gross===null||gross<=0||fee===null||fee<=0||delta===null||realized===null)return false;
  if(amm===undefined){
    if(!whole(f.impactBps,1,500))return false;
    const execution=BigInt(Math.round((f.price as number)*PRICE_SCALE)),value=execution*BigInt(qty);
    const grossFromLots=f.side==='buy'?up(value,VALUE_DENOM):value/VALUE_DENOM;
    if(grossFromLots!==BigInt(gross))return false;
  }else{
    if(!record(amm)||!positive(amm.baseReserve)||!positive(amm.quoteReserve)||!validMarketFlow(amm.flow)||amm.flow.anchor===true)return false;
    const flow=amm.flow;if(flow.id!==f.id||flow.coinId!==f.coinId||flow.side!==f.side||flow.time!==f.time||flow.quantity!==f.quantity||flow.price!==f.price)return false;
    try{
      const p=reserveQuote(f.side,qty/LOT_SCALE,amm.baseReserve,amm.quoteReserve);
      if(!close(f.referencePrice as number,amm.quoteReserve/amm.baseReserve)||!close(flow.factor,p.factor)||!close(flow.notional,p.notional)||!close(flow.price,p.price)||settledGross(f.side,p.notional,amm.quoteReserve,p.factor)!==gross||f.impactBps!==Math.round(Math.abs(p.price/(f.referencePrice as number)-1)*10000))return false;
    }catch{return false;}
  }
  if(up(BigInt(gross)*BigInt(FEE_BPS),10_000n)!==BigInt(fee))return false;
  return f.side==='buy'?BigInt(delta)===-BigInt(gross)-BigInt(fee)&&realized===0&&-delta<=cents(f.amount):BigInt(delta)===BigInt(gross)-BigInt(fee)&&delta>0&&qty===lots(f.amount);
}
function equalFlow(a:PlayerMarketFlow,b:PlayerMarketFlow){return a.id===b.id&&a.coinId===b.coinId&&a.time===b.time&&a.side===b.side&&a.factor===b.factor&&a.quantity===b.quantity&&a.notional===b.notional&&a.price===b.price&&a.anchor===b.anchor&&a.model===b.model;}
const flowKey=(f:PlayerMarketFlow)=>(f.model??'legacy')+':'+f.coinId;
const anchorId=(f:PlayerMarketFlow)=>'anchor:'+(f.model?f.model+':':'')+f.coinId;
function validFlowHistory(flow:unknown,history:TradeFill[],revision:number):boolean{
  if(flow===undefined)return !history.some(f=>f.amm!==undefined);
  if(!Array.isArray(flow))return false;
  const ids=new Map<string,PlayerMarketFlow>(), anchors=new Set<string>(), times=new Map<string,number>(), products=new Map<string,number>();
  let recent=0, enteredModel=0;
  for(const f of flow){
    if(!validMarketFlow(f)||ids.has(f.id)||(times.get(f.coinId)??0)>f.time)return false;
    if(f.anchor===true){const k=flowKey(f);if(recent||anchors.has(k)||f.id!==anchorId(f))return false;anchors.add(k);}
    else { const generation=f.model===CURRENT_TRADE_MODEL?5:f.model==='crowd-4'?4:f.model==='crowd-3'?3:f.model==='crowd-2'?2:f.model==='crowd-1'?1:0; if(f.id.startsWith('anchor:')||generation<enteredModel)return false; enteredModel=generation;recent++; }
    if(recent>MAX_PERSONAL_FLOWS||recent>revision)return false;
    const k=flowKey(f), product=(products.get(k)??1)*f.factor;
    if(!numeric(product,factorFloor(f.model),MAX_PERSONAL_FACTOR))return false;
    products.set(k,product);ids.set(f.id,f);times.set(f.coinId,f.time);
  }
  if(anchors.size&&(recent!==MAX_PERSONAL_FLOWS||anchors.size>revision-recent))return false;
  if(history.length===revision&&recent!==history.filter(f=>f.amm!==undefined).length)return false;
  const known=history.every(f=>{
    const recorded=ids.get(f.id);return f.amm?recorded!==undefined&&equalFlow(recorded,f.amm.flow):recorded===undefined;
  });
  if(!known)return false;
  // Retained modern receipts must appear in exact commit order, even when
  // unrelated archived-coin exits have earlier event times than prior trades.
  const expected=history.filter(f=>f.amm!==undefined).map(f=>f.id).reverse();
  const tail=flow.filter(f=>f.anchor!==true).slice(-expected.length).map(f=>f.id);
  return !expected.length||tail.every((v,i)=>v===expected[i]);
}
/** For imported/Persisted data. Missing legacy ledger and corrupt state must be
 * distinguished by the caller; logical validity is not anti-tamper for local games. */
export function isTradeAccount(x:unknown):x is TradeAccount{
  if(!record(x)||x.version!==1||!whole(x.revision,0,Number.MAX_SAFE_INTEGER-1)||!Array.isArray(x.positions)||!Array.isArray(x.history)||x.history.length!==Math.min(MAX_HISTORY,x.revision))return false;
  const grant=x.guestGrant;
  if(grant!==undefined&&(!record(grant)||Object.keys(grant).length!==3||!Object.hasOwn(grant,'id')||!Object.hasOwn(grant,'cents')||!Object.hasOwn(grant,'afterRevision')||grant.id!=='studio-owner-1000'||grant.cents!==100000||!whole(grant.afterRevision,0,x.revision)))return false;
  const bonus=grant?100000:0,grantRev=record(grant)?grant.afterRevision:undefined;
  const b=units(x.cash,CENT,MAX_CENTS),r=units(x.realized,CENT,MAX_CENTS,true),fees=units(x.fees,CENT,MAX_CENTS);
  if(b===null||r===null||fees===null)return false;
  // A malformed/cyclic/non-serializable imported wallet fails closed.
  try {if(!storageOK(x))return false;}catch{return false;}
  let cost=0n, recentFees=0n,recentDeltas=0n,recentRealized=0n;
  const keys=new Set<string>(),ids=new Set<string>();
  for(const p of x.positions){
    if(!record(p)||!idOK(p.coinId)||!tickerOK(p.ticker)||keys.has(p.coinId))return false;
    const q=units(p.quantity,LOT_SCALE,MAX_LOTS),c=units(p.cost,CENT,MAX_CENTS);
    if(q===null||q<=0||c===null||c<=0)return false;
    keys.add(p.coinId);cost+=BigInt(c);
  }
  for(const [idx,f] of x.history.entries()){
    if(!validFill(f)||ids.has(f.id)||f.revision!==x.revision-idx)return false;
    ids.add(f.id);recentFees+=BigInt(cents(f.fee));recentDeltas+=BigInt(cents(f.cashDelta));recentRealized+=BigInt(cents(f.realized));
  }
  if(BigInt(b)+cost!==BigInt(START_CASH*CENT+bonus)+BigInt(r)||BigInt(fees)<recentFees||!validFlowHistory(x.marketFlow,x.history,x.revision))return false;
  if(x.revision>MAX_HISTORY)return true; // Older receipts deliberately rotate out.
  if(BigInt(fees)!==recentFees||BigInt(b)!==BigInt(START_CASH*CENT+bonus)+recentDeltas||BigInt(r)!==recentRealized)return false;
  const rebuilt=new Map<string,{qty:bigint;cost:bigint;ticker:string}>();let balance=BigInt(START_CASH*CENT);
  for(let i=x.history.length-1;i>=0;i--){
    const f=x.history[i] as TradeFill, held=rebuilt.get(f.coinId)??{qty:0n,cost:0n,ticker:f.ticker};
    const q=BigInt(lots(f.quantity)),d=BigInt(cents(f.cashDelta));
    if(f.side==='buy'){held.qty+=q;held.cost-=d}
    else{
      if(q>held.qty)return false;
      const removed=held.cost*q/held.qty;
      if(BigInt(cents(f.realized))!==d-removed)return false;
      held.qty-=q;held.cost-=removed;
    }
    if(f.revision===Number(grantRev)+1)balance+=BigInt(bonus);balance+=d;if(balance<0n||held.qty>BigInt(MAX_LOTS)||held.cost>BigInt(MAX_CENTS))return false;
    if(held.qty)rebuilt.set(f.coinId,held);else rebuilt.delete(f.coinId);
  }
  return rebuilt.size===x.positions.length&&x.positions.every(p=>{const held=rebuilt.get(p.coinId);return held?.qty===BigInt(lots(p.quantity))&&held.cost===BigInt(cents(p.cost))&&held.ticker===p.ticker});
}
/** Called exclusively after an authorized guest link has passed the client digest check.
 * No server APIs accept guest wallet state. The local simulation is not anti-tamper. */
export function applyGuestStudioGrant(a:TradeAccount):TradeAccount{
 if(!isTradeAccount(a))fail('BAD_STATE');if(a.guestGrant)return a;
 const next={...a,cash:exactUnits(BigInt(cents(a.cash))+100000n,CENT),guestGrant:{id:'studio-owner-1000' as const,cents:100000 as const,afterRevision:a.revision}};
 if(!storageOK(next))fail('STORAGE_FULL');return next;
}
export const grantStudioBonus=applyGuestStudioGrant;
function duplicate(a:TradeAccount,o:TradeOrder):TradeFill|undefined {
  const prior=a.history.find(f=>f.id===o.id);
  if(prior&&(prior.side!==o.side||prior.amount!==o.amount||prior.coinId!==o.coinId||prior.revision!==o.revision+1||prior.limitPrice!==o.limitPrice))fail('DUPLICATE_CONFLICT');
  return prior;
}
/** Returns the exact fill preview for this virtual market snapshot. Time is simulation Unix seconds.
 * Market quotes must be resolved from the live world by the caller, not from user input. */
export function quoteTrade(a:TradeAccount,o:TradeOrder,m:TradeMarket,time:number):TradeFill{
  if(!isTradeAccount(a))fail('BAD_STATE');
  if(!validOrder(o))fail('INVALID_ORDER');
  const prior=duplicate(a,o);if(prior)return prior;
  if(o.id.startsWith('anchor:'))fail('INVALID_ORDER');
  if(o.revision!==a.revision)fail('STALE_ORDER');
  const withReserves=m&&(m.baseReserve!==undefined||m.quoteReserve!==undefined);
  if(!m||m.id!==o.coinId||!tickerOK(m.ticker)||!(withReserves?positive(m.price):numeric(m.price,1e-8,1e6))||!(withReserves?positive(m.liquidity):numeric(m.liquidity,.01,1e13))||!numeric(m.volume,0,Number.MAX_VALUE)||!whole(time,0,Number.MAX_SAFE_INTEGER))fail('INVALID_MARKET');
  const p=a.positions.find(p=>p.coinId===o.coinId),positionLots=p?lots(p.quantity):0;
  if(o.side==='buy'&&cents(o.amount)>cents(a.cash))fail('INSUFFICIENT_CASH');
  if(o.side==='sell'&&lots(o.amount)>positionLots)fail('INSUFFICIENT_TOKENS');
  if(m.baseReserve!==undefined||m.quoteReserve!==undefined){
    if(!positive(m.baseReserve)||!positive(m.quoteReserve)||!close(m.price,m.quoteReserve/m.baseReserve))fail('INVALID_MARKET');
    return quoteAMM(a,o,m,time,p,positionLots,m.baseReserve,m.quoteReserve);
  }
  const notional=o.side==='buy'?o.amount:o.amount*m.price;
  if(!Number.isFinite(notional))fail('NUMERIC_RANGE');
  // Legacy fixture quote; actual v1.2 markets always have reserves. Half-spread widens when activity dries up; price impact rises with order
  // size versus available simulated depth. This only affects the fill, not NPCs.
  const halfSpread=4+Math.floor(12/(1+m.volume/m.liquidity));
  const impactBps=Math.min(500,halfSpread+Math.ceil(10_000*notional/(2*m.liquidity+notional)));
  const ref=BigInt(Math.round(m.price*PRICE_SCALE));
  const exec=o.side==='buy'?up(ref*BigInt(10_000+impactBps),10_000n):ref*BigInt(10_000-impactBps)/10_000n;
  if(exec<1n)fail('TOO_SMALL');
  const price=Number(exec)/PRICE_SCALE;
  if(o.limitPrice!==undefined&&(o.side==='buy'?price>o.limitPrice:price<o.limitPrice))fail('PRICE_LIMIT');
  let qty:bigint,gross:bigint,fee:bigint,delta:bigint,realized=0n;
  if(o.side==='buy'){
    const budget=BigInt(cents(o.amount));
    const maxGross=budget*10_000n/BigInt(10_000+FEE_BPS);
    qty=maxGross*VALUE_DENOM/exec;
    if(qty<=0n)fail('TOO_SMALL');
    if(qty+BigInt(positionLots)>BigInt(MAX_LOTS))fail('NUMERIC_RANGE');
    gross=up(qty*exec,VALUE_DENOM);fee=up(gross*BigInt(FEE_BPS),10_000n);delta=-(gross+fee);
    if(-delta>budget||-delta+BigInt(p?cents(p.cost):0)>BigInt(MAX_CENTS))fail('NUMERIC_RANGE');
  }else{
    qty=BigInt(lots(o.amount));
    gross=qty*exec/VALUE_DENOM;fee=up(gross*BigInt(FEE_BPS),10_000n);delta=gross-fee;
    if(delta<=0n)fail('TOO_SMALL');
    // Pro-rata average basis in cents; on full close this consumes every last cent.
    const basis=BigInt(cents(p!.cost))*qty/BigInt(positionLots);
    realized=delta-basis;
  }
  for(const v of [gross,fee,delta,realized,BigInt(cents(a.cash))+delta,BigInt(cents(a.realized))+realized,BigInt(cents(a.fees))+fee])exactUnits(v,CENT);
  return {id:o.id,coinId:o.coinId,side:o.side,amount:o.amount,...(o.limitPrice===undefined?{}:{limitPrice:o.limitPrice}),revision:a.revision+1,ticker:m.ticker,time,referencePrice:m.price,price,quantity:exactUnits(qty,LOT_SCALE),gross:exactUnits(gross,CENT),fee:exactUnits(fee,CENT),impactBps,cashDelta:exactUnits(delta,CENT),realized:exactUnits(realized,CENT)};
}
function quoteAMM(a:TradeAccount,o:TradeOrder,m:TradeMarket,time:number,p:TradePosition|undefined,held:number,x:number,y:number):TradeFill{
  let q=0;
  // For a buy, amount is total budget including the fee. Search the discrete
  // microlot space for the greatest affordable finite, non-draining swap.
  // This avoids rejection from rounding and does not cap by quoted liquidity.
  const budget=o.side==='buy'?BigInt(cents(o.amount)):0n;
  if(o.side==='buy'){
    const maxGross=Number(budget*10_000n/BigInt(10_000+FEE_BPS));
    if(maxGross<=0)fail('TOO_SMALL');
    const grossBudget=maxGross/CENT, target=x/(1+y/grossBudget)*LOT_SCALE;
    if(!Number.isFinite(target)||Math.floor(target)>MAX_LOTS-held)fail('NUMERIC_RANGE');
    let lo=0,hi=Math.min(MAX_LOTS-held,Math.ceil(target)+4,Math.ceil(x*LOT_SCALE)-1);
    while(lo<hi){
      const n=lo+Math.ceil((hi-lo)/2),quantity=n/LOT_SCALE;
      const notional=quantity<x?reserveQuote('buy',quantity,x,y).notional:Infinity;
      if(notional<=grossBudget&&settledGross('buy',notional)<=maxGross)lo=n;else hi=n-1;
    }
    q=lo;
  }else q=lots(o.amount);
  if(q<=0)fail('TOO_SMALL');
  if(!Number.isSafeInteger(q)||q>MAX_LOTS||(o.side==='buy'&&q+held>MAX_LOTS))fail('NUMERIC_RANGE');
  const quantity=exactUnits(BigInt(q),LOT_SCALE), pool=reserveQuote(o.side,quantity,x,y), price=pool.price;
  const grossUnits=settledGross(o.side,pool.notional,y,pool.factor);
  if(!Number.isSafeInteger(grossUnits))fail('NUMERIC_RANGE');
  const gross=BigInt(grossUnits), fee=up(gross*BigInt(FEE_BPS),10_000n);
  const delta=o.side==='buy'?-(gross+fee):gross-fee;
  if(gross<=0n||(o.side==='sell'&&delta<=0n))fail('TOO_SMALL');
  if(!positive(price)||!validSwapFactor(o.side,pool.factor,CURRENT_TRADE_MODEL))fail('NUMERIC_RANGE');
  if(o.limitPrice!==undefined&&(o.side==='buy'?price>o.limitPrice:price<o.limitPrice))fail('PRICE_LIMIT');
  if(o.side==='buy'&&(-delta>budget||-delta+BigInt(p?cents(p.cost):0)>BigInt(MAX_CENTS)))fail('NUMERIC_RANGE');
  const realized=o.side==='buy'?0n:delta-BigInt(cents(p!.cost))*BigInt(q)/BigInt(held);
  for(const v of [gross,fee,delta,realized,BigInt(cents(a.cash))+delta,BigInt(cents(a.realized))+realized,BigInt(cents(a.fees))+fee])exactUnits(v,CENT);
  const eventTime=m.impactTime??time;
  if(eventTime!==time)fail('INVALID_MARKET');
  const flow:PlayerMarketFlow={id:o.id,coinId:o.coinId,time:eventTime,side:o.side,factor:pool.factor,quantity,notional:pool.notional,price,model:CURRENT_TRADE_MODEL};
  const result:TradeFill={id:o.id,coinId:o.coinId,side:o.side,amount:o.amount,...(o.limitPrice===undefined?{}:{limitPrice:o.limitPrice}),revision:a.revision+1,ticker:m.ticker,time,referencePrice:m.price,price,quantity,gross:cash(Number(gross)),fee:cash(Number(fee)),impactBps:Math.round(Math.abs(price/m.price-1)*10000),cashDelta:exactUnits(delta,CENT),realized:exactUnits(realized,CENT),amm:{baseReserve:x,quoteReserve:y,flow}};
  if(!validFill(result))fail('INVALID_MARKET');
  return result;
}
function appendFlow(a:TradeAccount,f:PlayerMarketFlow):PlayerMarketFlow[]{
  const all=a.marketFlow??[], anchors=all.filter(p=>p.anchor===true), recent=all.filter(p=>p.anchor!==true);
  if(all.some(p=>p.id===f.id))fail('DUPLICATE_CONFLICT');
  const product=all.filter(p=>flowKey(p)===flowKey(f)).reduce((v,p)=>v*p.factor,1)*f.factor;
  if(!numeric(product,factorFloor(f.model),MAX_PERSONAL_FACTOR))fail('NUMERIC_RANGE');
  const last=all.filter(p=>p.coinId===f.coinId).at(-1);
  if(last&&f.time<last.time)fail('STALE_ORDER');
  recent.push(f);
  while(recent.length>MAX_PERSONAL_FLOWS){
    const oldest=recent.shift()!, idx=anchors.findIndex(p=>flowKey(p)===flowKey(oldest)), before=idx<0?1:anchors[idx].factor;
    const anchor:PlayerMarketFlow={id:anchorId(oldest),coinId:oldest.coinId,time:oldest.time,side:oldest.side,quantity:0,notional:0,price:0,factor:before*oldest.factor,anchor:true,...(oldest.model?{model:oldest.model}:{})};
    if(idx<0)anchors.push(anchor);else anchors[idx]=anchor;
  }
  return [...anchors,...recent];
}
/** Atomic pure commit. Recent exact retries return the same account; older orders
 * cannot be applied against a later revision, even after the history window rotates. */
export function applyTrade(a:TradeAccount,o:TradeOrder,m:TradeMarket,time:number):TradeAccount{
  const f=quoteTrade(a,o,m,time);
  if(f.revision<=a.revision)return a;
  const current=a.positions.find(p=>p.coinId===o.coinId);
  const oldLots=BigInt(current?lots(current.quantity):0),oldCost=BigInt(current?cents(current.cost):0);
  const nextLots=oldLots+(o.side==='buy'?1n:-1n)*BigInt(lots(f.quantity));
  const nextCost=oldCost+(o.side==='buy'?-BigInt(cents(f.cashDelta)):BigInt(cents(f.realized))-BigInt(cents(f.cashDelta)));
  if(nextLots<0n||nextCost<0n)fail('BAD_STATE');
  const positions=a.positions.filter(p=>p.coinId!==o.coinId);
  if(nextLots>0n)positions.push({coinId:o.coinId,ticker:f.ticker,quantity:exactUnits(nextLots,LOT_SCALE),cost:exactUnits(nextCost,CENT)});
  const next:TradeAccount={version:1,...(a.guestGrant?{guestGrant:a.guestGrant}:{}),revision:f.revision,
    cash:exactUnits(BigInt(cents(a.cash))+BigInt(cents(f.cashDelta)),CENT),
    realized:exactUnits(BigInt(cents(a.realized))+BigInt(cents(f.realized)),CENT),
    fees:exactUnits(BigInt(cents(a.fees))+BigInt(cents(f.fee)),CENT),
    positions,history:[f,...a.history].slice(0,MAX_HISTORY),...(f.amm?{marketFlow:appendFlow(a,f.amm.flow)}:a.marketFlow?{marketFlow:a.marketFlow}:{})};
  if(!storageOK(next)&&next.marketFlow){
    // Historical anchor retirement, as previously used for space, is allowed
    // only for exited/never-held pools with no still-retained receipt. Do not
    // block a legitimate close merely because obsolete anchors used bytes.
    const held=new Set(next.positions.map(p=>p.coinId));
    const retained=new Set(next.marketFlow.filter(f=>!f.anchor).map(flowKey));
    const obsolete=next.marketFlow.filter(f=>f.anchor&&!held.has(f.coinId)&&!retained.has(flowKey(f)));
    const bytes=encoder.encode(JSON.stringify(next)).byteLength;
    let excess=bytes-TRADE_STORAGE_BYTES,cut=0;
    while(excess>0&&cut<obsolete.length)excess-=encoder.encode(JSON.stringify(obsolete[cut++])).byteLength+1;
    const removed=new Set(obsolete.slice(0,cut).map(f=>f.id));
    if(removed.size)next.marketFlow=next.marketFlow.filter(f=>!removed.has(f.id));
  }
  if(!storageOK(next))fail('STORAGE_FULL');
  if(!isTradeAccount(next))fail('NUMERIC_RANGE');
  return next;
}
/** Current value and unrealized P&L, at mark not estimated liquidation proceeds. */
export function markPosition(p:TradePosition,mark:number){
  if(!Number.isFinite(mark)||mark<0)fail('INVALID_MARKET');
  const raw=p.quantity*mark;
  if(!Number.isFinite(raw))fail('NUMERIC_RANGE');
  // Indicative valuation is not settled cash. Round to cents when exact;
  // otherwise retain the finite mark estimate rather than displaying zero.
  const value=Number.isSafeInteger(cents(raw))?cash(cents(raw)):raw;
  const delta=cents(value)-cents(p.cost);
  const unrealized=Number.isSafeInteger(cents(value))&&Number.isSafeInteger(delta)?cash(delta):value-p.cost;
  if(!Number.isFinite(unrealized))fail('NUMERIC_RANGE');
  return {value,unrealized,averageCost:p.cost/p.quantity};
}
