import type {TradeOrder,TradeMarket,TradeAccount,TradeFill,TradeErrorCode,TradePosition} from './trade-types';
import {MIN_PERSONAL_FACTOR,MAX_PERSONAL_FACTOR,type PlayerMarketFlow} from './types';
export * from './trade-types';
export const START_CASH=500, FEE_BPS=20, LOT_SCALE=1e6, MAX_HISTORY=100;
export const CURRENT_TRADE_MODEL='crowd-5' as const;
export class TradeError extends Error {constructor(public readonly code:TradeErrorCode){super(code);this.name='TradeError'}}
export function initialTradeAccount():TradeAccount {return {version:1,revision:0,cash:START_CASH,realized:0,fees:0,positions:[],history:[]}}

// Quantize at the accounting boundaries; all multiplication and division for
// settlement is on integer minor units with BigInt, never binary-float products.
const PRICE_SCALE=100_000_000, CENT=100, MAX_CENTS=1_000_000_000_000, MAX_LOTS=1_000_000_000_000_000;
const VALUE_DENOM=1_000_000_000_000n; // 1e8 price scale × 1e6 token scale / 100 cents
const MAX_POSITIONS=256;
export const MAX_PERSONAL_FLOWS=512, MAX_PERSONAL_ANCHORS=1000;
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
const up=(n:bigint,d:bigint)=>(n+d-1n)/d;
const cents=(v:number)=>Math.round(v*CENT), lots=(v:number)=>Math.round(v*LOT_SCALE);
const cash=(v:number)=>v/CENT;
function validOrder(o:unknown):o is TradeOrder{
  if(!record(o)||!idOK(o.id)||!idOK(o.coinId)||!whole(o.revision,0,Number.MAX_SAFE_INTEGER-1)||(o.side!=='buy'&&o.side!=='sell'))return false;
  const a=units(o.amount,o.side==='buy'?CENT:LOT_SCALE,o.side==='buy'?MAX_CENTS:MAX_LOTS);
  return a!==null&&a>0&&(o.limitPrice===undefined||numeric(o.limitPrice,1e-12,1e7));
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
  return side==='buy'?factor>1&&factor<=1.5+1e-8:factor<1&&(model===CURRENT_TRADE_MODEL||model==='crowd-4'||factor>=2/3-1e-8);
}
function reserveQuote(side:'buy'|'sell',q:number,x:number,y:number){
  if(!numeric(x,1e-10,1e24)||!numeric(y,1e-10,1e24)||!numeric(q,1e-6,1e9)|| (side==='buy'&&q>=x))fail('INVALID_MARKET');
  const ratio=q/x, factor=side==='buy'?1/(1-ratio):1/(1+ratio);
  let notional=side==='buy'?y*ratio/(1-ratio):y*ratio/(1+ratio);
  // Preserve old capped arithmetic exactly; for deep exits the stable
  // remaining reserve also bounds the conservatively rounded notional.
  if(side==='sell'&&factor<2/3-1e-8)notional=Math.min(notional,y-y*factor);
  // A finite positive remaining reserve is never rounded into a full payout.
  if(side==='sell'&&notional>=y)notional=nextDownPositive(y);
  return {factor,notional,price:notional/q};
}
const close=(a:number,b:number)=>Math.abs(a-b)<=1e-8*Math.max(Math.abs(a),Math.abs(b),1e-16);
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
  if(f.anchor!==undefined||units(f.quantity,LOT_SCALE,MAX_LOTS)===null||!numeric(f.quantity,1e-6,1e9)||!numeric(f.notional,1e-9,1e13)||!numeric(f.price,1e-12,1e7)||!validSwapFactor(f.side,f.factor,f.model))return false;
  return close(f.notional,f.price*f.quantity)&&(f.side==='buy'?f.factor>1:f.factor<1);
}
function validFill(f:unknown):f is TradeFill{
  if(!validOrder(f)||!record(f)||!whole(f.revision,1,Number.MAX_SAFE_INTEGER)||!tickerOK(f.ticker)||!whole(f.time,0,Number.MAX_SAFE_INTEGER))return false;
  const amm=f.amm;
  const floor=amm===undefined?1e-8:1e-12;
  for(const key of ['price','referencePrice'] as const)if(!numeric(f[key],floor,1e7))return false;
  if(f.limitPrice!==undefined&&(f.side==='buy'?(f.price as number)>f.limitPrice:(f.price as number)<f.limitPrice))return false;
  const qty=units(f.quantity,LOT_SCALE,MAX_LOTS),gross=units(f.gross,CENT,MAX_CENTS),fee=units(f.fee,CENT,MAX_CENTS),delta=units(f.cashDelta,CENT,MAX_CENTS,true),realized=units(f.realized,CENT,MAX_CENTS,true);
  if(qty===null||qty<=0||gross===null||gross<=0||fee===null||fee<=0||delta===null||realized===null)return false;
  if(amm===undefined){
    if(!whole(f.impactBps,1,500))return false;
    const execution=BigInt(Math.round((f.price as number)*PRICE_SCALE)),value=execution*BigInt(qty);
    const grossFromLots=f.side==='buy'?up(value,VALUE_DENOM):value/VALUE_DENOM;
    if(grossFromLots!==BigInt(gross))return false;
  }else{
    if(!record(amm)||!numeric(amm.baseReserve,1e-10,1e24)||!numeric(amm.quoteReserve,1e-10,1e24)||!validMarketFlow(amm.flow)||amm.flow.anchor===true)return false;
    const flow=amm.flow;if(flow.id!==f.id||flow.coinId!==f.coinId||flow.side!==f.side||flow.time!==f.time||flow.quantity!==f.quantity||flow.price!==f.price)return false;
    try{
      const p=reserveQuote(f.side,qty/LOT_SCALE,amm.baseReserve,amm.quoteReserve);
      if(!close(f.referencePrice as number,amm.quoteReserve/amm.baseReserve)||!close(flow.factor,p.factor)||!close(flow.notional,p.notional)||!close(flow.price,p.price)||settledGross(f.side,p.notional,amm.quoteReserve,p.factor)!==gross||f.impactBps!==Math.round(Math.abs(p.price/(f.referencePrice as number)-1)*10000))return false;
    }catch{return false;}
  }
  if(up(BigInt(gross)*BigInt(FEE_BPS),10_000n)!==BigInt(fee))return false;
  return f.side==='buy'?delta===-gross-fee&&realized===0&&-delta<=cents(f.amount):delta===gross-fee&&delta>0&&qty===lots(f.amount);
}
function equalFlow(a:PlayerMarketFlow,b:PlayerMarketFlow){return a.id===b.id&&a.coinId===b.coinId&&a.time===b.time&&a.side===b.side&&a.factor===b.factor&&a.quantity===b.quantity&&a.notional===b.notional&&a.price===b.price&&a.anchor===b.anchor&&a.model===b.model;}
const flowKey=(f:PlayerMarketFlow)=>(f.model??'legacy')+':'+f.coinId;
const anchorId=(f:PlayerMarketFlow)=>'anchor:'+(f.model?f.model+':':'')+f.coinId;
function validFlowHistory(flow:unknown,history:TradeFill[],revision:number):boolean{
  if(flow===undefined)return !history.some(f=>f.amm!==undefined);
  if(!Array.isArray(flow)||flow.length>MAX_PERSONAL_FLOWS+MAX_PERSONAL_ANCHORS)return false;
  const ids=new Map<string,PlayerMarketFlow>(), anchors=new Set<string>(), times=new Map<string,number>(), products=new Map<string,number>();
  let recent=0, enteredModel=0;
  for(const f of flow){
    if(!validMarketFlow(f)||ids.has(f.id)||(times.get(f.coinId)??0)>f.time)return false;
    if(f.anchor===true){const k=flowKey(f);if(recent||anchors.has(k)||f.id!==anchorId(f))return false;anchors.add(k);}
    else { const generation=f.model===CURRENT_TRADE_MODEL?5:f.model==='crowd-4'?4:f.model==='crowd-3'?3:f.model==='crowd-2'?2:f.model==='crowd-1'?1:0; if(f.id.startsWith('anchor:')||generation<enteredModel)return false; enteredModel=generation;recent++; }
    if(anchors.size>MAX_PERSONAL_ANCHORS||recent>MAX_PERSONAL_FLOWS||recent>revision)return false;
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
  if(!record(x)||x.version!==1||!whole(x.revision,0,Number.MAX_SAFE_INTEGER-1)||!Array.isArray(x.positions)||x.positions.length>MAX_POSITIONS||!Array.isArray(x.history)||x.history.length!==Math.min(MAX_HISTORY,x.revision))return false;
  const grant=x.guestGrant;
  if(grant!==undefined&&(!record(grant)||Object.keys(grant).length!==3||!Object.hasOwn(grant,'id')||!Object.hasOwn(grant,'cents')||!Object.hasOwn(grant,'afterRevision')||grant.id!=='studio-owner-1000'||grant.cents!==100000||!whole(grant.afterRevision,0,x.revision)))return false;
  const bonus=grant?100000:0,grantRev=record(grant)?grant.afterRevision:undefined;
  const b=units(x.cash,CENT,MAX_CENTS),r=units(x.realized,CENT,MAX_CENTS,true),fees=units(x.fees,CENT,MAX_CENTS);
  if(b===null||r===null||fees===null)return false;
  let cost=0, recentFees=0,recentDeltas=0,recentRealized=0;
  const keys=new Set<string>(),ids=new Set<string>();
  for(const p of x.positions){
    if(!record(p)||!idOK(p.coinId)||!tickerOK(p.ticker)||keys.has(p.coinId))return false;
    const q=units(p.quantity,LOT_SCALE,MAX_LOTS),c=units(p.cost,CENT,MAX_CENTS);
    if(q===null||q<=0||c===null||c<=0)return false;
    keys.add(p.coinId);cost+=c;if(!Number.isSafeInteger(cost))return false;
  }
  for(const [idx,f] of x.history.entries()){
    if(!validFill(f)||ids.has(f.id)||f.revision!==x.revision-idx)return false;
    ids.add(f.id);recentFees+=cents(f.fee);recentDeltas+=cents(f.cashDelta);recentRealized+=cents(f.realized);
  }
  if(b+cost!==START_CASH*CENT+bonus+r||fees<recentFees||!validFlowHistory(x.marketFlow,x.history,x.revision))return false;
  if(x.revision>MAX_HISTORY)return true; // Older receipts deliberately rotate out.
  if(fees!==recentFees||b!==START_CASH*CENT+bonus+recentDeltas||r!==recentRealized)return false;
  const rebuilt=new Map<string,{qty:number;cost:number;ticker:string}>();let balance=START_CASH*CENT;
  for(let i=x.history.length-1;i>=0;i--){
    const f=x.history[i] as TradeFill, held=rebuilt.get(f.coinId)??{qty:0,cost:0,ticker:f.ticker};
    const q=lots(f.quantity),d=cents(f.cashDelta);
    if(f.side==='buy'){held.qty+=q;held.cost-=d}
    else{
      if(q>held.qty)return false;
      const removed=Number(BigInt(held.cost)*BigInt(q)/BigInt(held.qty));
      if(cents(f.realized)!==d-removed)return false;
      held.qty-=q;held.cost-=removed;
    }
    if(f.revision===Number(grantRev)+1)balance+=bonus;balance+=d;if(balance<0||held.qty>MAX_LOTS||held.cost>MAX_CENTS)return false;
    if(held.qty)rebuilt.set(f.coinId,held);else rebuilt.delete(f.coinId);
  }
  return rebuilt.size===x.positions.length&&x.positions.every(p=>{const held=rebuilt.get(p.coinId);return held?.qty===lots(p.quantity)&&held.cost===cents(p.cost)&&held.ticker===p.ticker});
}
/** Called exclusively after an authorized guest link has passed the client digest check.
 * No server APIs accept guest wallet state. The local simulation is not anti-tamper. */
export function applyGuestStudioGrant(a:TradeAccount):TradeAccount{
 if(!isTradeAccount(a))fail('BAD_STATE');if(a.guestGrant)return a;
 const next=cents(a.cash)+100000;if(next>MAX_CENTS)fail('LIMIT');
 return {...a,cash:cash(next),guestGrant:{id:'studio-owner-1000',cents:100000,afterRevision:a.revision}};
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
  const reserveSell=o.side==='sell'&&m&&(m.baseReserve!==undefined||m.quoteReserve!==undefined);
  if(!m||m.id!==o.coinId||!tickerOK(m.ticker)||!numeric(m.price,reserveSell?Number.MIN_VALUE:m.baseReserve===undefined&&m.quoteReserve===undefined?1e-8:1e-12,1e6)||!numeric(m.liquidity,reserveSell?1e-10:.01,1e13)||!numeric(m.volume,0,1e15)||!whole(time,0,Number.MAX_SAFE_INTEGER))fail('INVALID_MARKET');
  const p=a.positions.find(p=>p.coinId===o.coinId),positionLots=p?lots(p.quantity):0;
  if(o.side==='buy'&&cents(o.amount)>cents(a.cash))fail('INSUFFICIENT_CASH');
  if(o.side==='sell'&&lots(o.amount)>positionLots)fail('INSUFFICIENT_TOKENS');
  if(o.side==='buy'&&!p&&a.positions.length>=MAX_POSITIONS)fail('LIMIT');
  const notional=o.side==='buy'?o.amount:o.amount*m.price;
  if(!Number.isFinite(notional)||!reserveSell&&notional>m.liquidity*.25)fail('LIMIT');
  if(m.baseReserve!==undefined||m.quoteReserve!==undefined){
    if(!numeric(m.baseReserve,1e-10,1e24)||!numeric(m.quoteReserve,1e-10,1e24)||!close(m.price,m.quoteReserve/m.baseReserve))fail('INVALID_MARKET');
    return quoteAMM(a,o,m,time,p,positionLots,m.baseReserve,m.quoteReserve);
  }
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
    if(qty+BigInt(positionLots)>BigInt(MAX_LOTS))fail('LIMIT');
    gross=up(qty*exec,VALUE_DENOM);fee=up(gross*BigInt(FEE_BPS),10_000n);delta=-(gross+fee);
    if(-delta>budget||-delta+BigInt(p?cents(p.cost):0)>BigInt(MAX_CENTS))fail('LIMIT');
  }else{
    qty=BigInt(lots(o.amount));
    gross=qty*exec/VALUE_DENOM;fee=up(gross*BigInt(FEE_BPS),10_000n);delta=gross-fee;
    if(delta<=0n)fail('TOO_SMALL');
    // Pro-rata average basis in cents; on full close this consumes every last cent.
    const basis=BigInt(cents(p!.cost))*qty/BigInt(positionLots);
    realized=delta-basis;
  }
  for(const v of [gross,fee,delta,realized,BigInt(cents(a.cash))+delta,BigInt(cents(a.realized))+realized,BigInt(cents(a.fees))+fee])if(v>BigInt(MAX_CENTS)||v < -BigInt(MAX_CENTS))fail('LIMIT');
  return {id:o.id,coinId:o.coinId,side:o.side,amount:o.amount,...(o.limitPrice===undefined?{}:{limitPrice:o.limitPrice}),revision:a.revision+1,ticker:m.ticker,time,referencePrice:m.price,price,quantity:Number(qty)/LOT_SCALE,gross:cash(Number(gross)),fee:cash(Number(fee)),impactBps,cashDelta:cash(Number(delta)),realized:cash(Number(realized))};
}
function quoteAMM(a:TradeAccount,o:TradeOrder,m:TradeMarket,time:number,p:TradePosition|undefined,held:number,x:number,y:number):TradeFill{
  const budget=BigInt(cents(o.amount));
  let q=0;
  if(o.side==='buy'){
    const grossBudget=Number(budget*10_000n/BigInt(10_000+FEE_BPS))/CENT;
    q=Math.floor(x*(grossBudget/(y+grossBudget))*LOT_SCALE);
  }else q=lots(o.amount);
  if(q<=0)fail('TOO_SMALL');if(!Number.isSafeInteger(q)||q>MAX_LOTS||(o.side==='buy'&&q+held>MAX_LOTS))fail('LIMIT');
  // A buy remains bounded by depth; a sell adds owned inventory and can
  // move the quote sharply without ever taking more than the quote reserve.
  if(o.side==='buy'&&(q/LOT_SCALE)*(y/x)>y*.5)fail('LIMIT');
  const quantity=q/LOT_SCALE, pool=reserveQuote(o.side,quantity,x,y), price=pool.price;
  const gross=BigInt(settledGross(o.side,pool.notional,y,pool.factor)), fee=up(gross*BigInt(FEE_BPS),10_000n);
  const delta=o.side==='buy'?-(gross+fee):gross-fee;
  if(gross<=0n||(o.side==='sell'&&delta<=0n))fail('TOO_SMALL');
  if(!numeric(price,1e-12,1e7)||!validSwapFactor(o.side,pool.factor,CURRENT_TRADE_MODEL))fail('LIMIT');
  if(o.limitPrice!==undefined&&(o.side==='buy'?price>o.limitPrice:price<o.limitPrice))fail('PRICE_LIMIT');
  if(o.side==='buy'&&(-delta>budget||-delta+BigInt(p?cents(p.cost):0)>BigInt(MAX_CENTS)))fail('LIMIT');
  const realized=o.side==='buy'?0n:delta-BigInt(cents(p!.cost))*BigInt(q)/BigInt(held);
  for(const v of [gross,fee,delta,realized,BigInt(cents(a.cash))+delta,BigInt(cents(a.realized))+realized,BigInt(cents(a.fees))+fee])if(v>BigInt(MAX_CENTS)||v < -BigInt(MAX_CENTS))fail('LIMIT');
  const eventTime=m.impactTime??time;
  if(eventTime!==time)fail('INVALID_MARKET');
  const flow:PlayerMarketFlow={id:o.id,coinId:o.coinId,time:eventTime,side:o.side,factor:pool.factor,quantity,notional:pool.notional,price,model:CURRENT_TRADE_MODEL};
  const result:TradeFill={id:o.id,coinId:o.coinId,side:o.side,amount:o.amount,...(o.limitPrice===undefined?{}:{limitPrice:o.limitPrice}),revision:a.revision+1,ticker:m.ticker,time,referencePrice:m.price,price,quantity,gross:cash(Number(gross)),fee:cash(Number(fee)),impactBps:Math.round(Math.abs(price/m.price-1)*10000),cashDelta:cash(Number(delta)),realized:cash(Number(realized)),amm:{baseReserve:x,quoteReserve:y,flow}};
  if(!validFill(result))fail('INVALID_MARKET');
  return result;
}
function appendFlow(a:TradeAccount,f:PlayerMarketFlow,positions:TradePosition[]):PlayerMarketFlow[]{
  const all=a.marketFlow??[], anchors=all.filter(p=>p.anchor===true), recent=all.filter(p=>p.anchor!==true);
  if(all.some(p=>p.id===f.id))fail('DUPLICATE_CONFLICT');
  const product=all.filter(p=>flowKey(p)===flowKey(f)).reduce((v,p)=>v*p.factor,1)*f.factor;
  if(!numeric(product,factorFloor(f.model),MAX_PERSONAL_FACTOR))fail('LIMIT');
  const last=all.filter(p=>p.coinId===f.coinId).at(-1);
  if(last&&f.time<last.time)fail('STALE_ORDER');
  recent.push(f);
  while(recent.length>MAX_PERSONAL_FLOWS){
    const oldest=recent.shift()!, idx=anchors.findIndex(p=>flowKey(p)===flowKey(oldest)), before=idx<0?1:anchors[idx].factor;
    const anchor:PlayerMarketFlow={id:anchorId(oldest),coinId:oldest.coinId,time:oldest.time,side:oldest.side,quantity:0,notional:0,price:0,factor:before*oldest.factor,anchor:true,...(oldest.model?{model:oldest.model}:{})};
    if(idx<0)anchors.push(anchor);else anchors[idx]=anchor;
  }
  const held=new Set(positions.map(p=>p.coinId));
  while(anchors.length>MAX_PERSONAL_ANCHORS){
    const at=anchors.findIndex(p=>!held.has(p.coinId)&&!recent.some(r=>flowKey(r)===flowKey(p)));
    if(at<0)fail('LIMIT');anchors.splice(at,1);
  }
  return [...anchors,...recent];
}
/** Atomic pure commit. Recent exact retries return the same account; older orders
 * cannot be applied against a later revision, even after the history window rotates. */
export function applyTrade(a:TradeAccount,o:TradeOrder,m:TradeMarket,time:number):TradeAccount{
  const f=quoteTrade(a,o,m,time);
  if(f.revision<=a.revision)return a;
  const current=a.positions.find(p=>p.coinId===o.coinId);
  const oldLots=current?lots(current.quantity):0,oldCost=current?cents(current.cost):0;
  const nextLots=oldLots+(o.side==='buy'?1:-1)*lots(f.quantity);
  const nextCost=oldCost+(o.side==='buy'?-cents(f.cashDelta):cents(f.realized)-cents(f.cashDelta));
  if(nextLots<0||nextCost<0)fail('BAD_STATE');
  const positions=a.positions.filter(p=>p.coinId!==o.coinId);
  if(nextLots>0)positions.push({coinId:o.coinId,ticker:f.ticker,quantity:nextLots/LOT_SCALE,cost:cash(nextCost)});
  return {version:1,...(a.guestGrant?{guestGrant:a.guestGrant}:{}),revision:f.revision,cash:cash(cents(a.cash)+cents(f.cashDelta)),realized:cash(cents(a.realized)+cents(f.realized)),fees:cash(cents(a.fees)+cents(f.fee)),positions,history:[f,...a.history].slice(0,MAX_HISTORY),...(f.amm?{marketFlow:appendFlow(a,f.amm.flow,positions)}:a.marketFlow?{marketFlow:a.marketFlow}:{})};
}
/** Current value and unrealized P&L, at mark not estimated liquidation proceeds. */
export function markPosition(p:TradePosition,mark:number){
  if(!Number.isFinite(mark)||mark<0)fail('INVALID_MARKET');
  const value=cash(Math.round(p.quantity*mark*CENT));
  if(!Number.isFinite(value)||!Number.isSafeInteger(cents(value)))fail('LIMIT');
  return {value,unrealized:cash(cents(value)-cents(p.cost)),averageCost:p.cost/p.quantity};
}
