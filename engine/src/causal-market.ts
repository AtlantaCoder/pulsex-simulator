import type {MarketPrint,PlayerMarketFlow,Scenario} from './types';
import {roles} from './content';

// Fictional market calibration: observed rolling counts, not a reconstruction
// of any real pair. Exact trade sizes/roles and extreme scenarios are synthetic.
const anchors:readonly (readonly [number,number])[]=[[0,0],[.354,0],[.5,3],[.75,28],[.9,243],[.95,1318],[1,2756]];
const clamp=(x:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,x));
function mix(n:number){n=Math.imul(n^(n>>>16),0x45d9f3b);n=Math.imul(n^(n>>>16),0x45d9f3b);return(n^(n>>>16))>>>0}
const u=(v:number)=>mix(v)/4294967296;
export const markPrice=(raw:number)=>raw;
function activityQuantile(q:number){for(let i=1;i<anchors.length;i++){const [x,b]=anchors[i];if(q<=x){const [p,a]=anchors[i-1];const t=(q-p)/(x-p);return Math.expm1(Math.log1p(a)*(1-t)+Math.log1p(b)*t)}}return 2756}
function upper<T>(a:readonly T[],x:number,key:(v:T)=>number){let l=0,r=a.length;while(l<r){const m=(l+r)>>>1;if(key(a[m])<=x)l=m+1;else r=m}return l}
export interface TapeSpec {id:string;h:number;born:number;period:number;base:number;supply:number;liq:number;attention:number;community:number;auto:number;control:number;weights:number[];scenario:Scenario;anomaly:boolean;category:number;event:number;correction:number;phase:number}
type Stream={count:number,total:number,seed:number,cluster:number,width:number,share:number,whale:number,whaleShare:number,curve:number,forceStart:boolean};
type Window={start:number;end:number;y:number;k:number;openMark:number;buy:Stream;sell:Stream;volume:number;buys:number;sells:number;last:number;range?:Range};
type Range={high:number;low:number;first?:number;last?:number};
export type TapeState={time:number;x:number;y:number;price:number;volume:number;buys:number;sells:number;last:number};
type RawPrint=MarketPrint&{raw:number};
const rawMark=(y:number,k:number)=>y/(k/y);
const emptyRange=():Range=>({high:0,low:Infinity});
function include(r:Range,n:number){if(r.first===undefined)r.first=n;r.last=n;r.high=Math.max(r.high,n);r.low=Math.min(r.low,n)}
function combine(r:Range,v:Range,f=1){if(v.first===undefined||v.last===undefined)return;if(r.first===undefined)r.first=v.first*f;r.last=v.last*f;r.high=Math.max(r.high,v.high*f);r.low=Math.min(r.low,v.low*f)}
function createStream(n:number,total:number,seed:number,cluster:number,width:number,share:number,forceStart=false):Stream{
 return {count:n,total:n?total:0,seed,cluster,width,share,whale:Math.floor(u(seed+37)*n),whaleShare:n>1&&u(seed+39)<.16?(.035+.115*u(seed+41)):0,curve:.55*(u(seed+55)-.5),forceStart};
}
// Stratified quantiles through a background-plus-burst CDF. Position inside
// each quantile is seeded, so direct lookup and sequential replay agree.
function moment(w:Window,s:Stream,i:number){
 if(s.forceStart&&i===0)return w.start;
 const q=(i+u(s.seed+Math.imul(i+1,0x3c6ef35f)))/s.count;
 const bg=1-s.share,lo=bg*s.cluster,hi=lo+s.share+bg*s.width;
 const t=q<lo?q/bg:q>=hi?s.cluster+s.width+(q-hi)/bg:s.cluster+s.width*(q-lo)/(hi-lo);
 return w.start+clamp(t,0,.999999999)*(w.end-w.start);
}
function prefix(w:Window,s:Stream,t:number,inclusive=true){let lo=0,hi=s.count;while(lo<hi){const m=(lo+hi)>>>1,v=moment(w,s,m);if(inclusive?v<=t:v<t)lo=m+1;else hi=m}return lo}
function volume(s:Stream,n:number){
 if(n<=0||s.count===0)return 0;if(n>=s.count)return s.total;
 const z=n/s.count, body=z+s.curve*Math.sin(z*2*Math.PI)/(2*Math.PI);
 return s.total*((1-s.whaleShare)*body+(n>s.whale?s.whaleShare:0));
}
// Participants react to fictional news/lifecycle and recent mark changes.
// This models signed demand, never a prescribed price target.
function scenarioBias(s:TapeSpec,age:number){const x=age/s.period;switch(s.scenario){
 case 'growth':return .14;case 'viral':return x<.43?.48:x<.73?-.26:.03;
 case 'fade':return x<.20?.24:-.32;case 'panic':return x<.40?.09:x<.66?-.72:.12;
 case 'recovery':return x<.40?-.31:.34;case 'sideways':return -.01;
 case 'abandoned':return x<.30?.08:-.25;case 'fraud':return x<.49?.32:x<.72?-.87:-.28;
 case 'comeback':return x<.45?-.17:x<.83?.52:.02;
}}
function roleIndex(s:TapeSpec,ordinal:number,age:number,side:'buy'|'sell',large:boolean,rate:number){
 if(ordinal===0)return 6;if(large)return 2;
 const silent=s.anomaly&&s.category===1&&age>s.period*.34,regime=scenarioBias(s,age),launch=age<Math.min(30,s.period*.12);
 const weights=s.weights.map((n,i)=>{
  if(silent&&i===3)return 0;
  if(i===1)return n*(side==='buy'&&regime>.2||side==='sell'&&regime<-.2?2.1:1);
  if(i===4)return n*(side==='buy'&&regime>.15?2:1);
  if(i===5)return n*(.5+Math.min(4,rate));
  if(i===6)return n*(launch&&side==='buy'?4:.25);
  if(i===7||i===8)return n*(s.anomaly?1.4:.6);
  return n;
 });
 const r=u(s.h+Math.imul(ordinal+1,1973))*weights.reduce((a,b)=>a+b,0);let sum=0;for(let i=0;i<weights.length;i++){sum+=weights[i];if(r<=sum)return i}return 0;
}
/** Stateless seeded windows. Each stores only cumulative counts, budgets, and
 * start reserves. The millions of potential prints are resolved on demand. */
export class CausalTape {
 readonly born:number;readonly end:number;readonly initialX:number;readonly initialY:number;
 private readonly windows:Window[]=[];
 constructor(readonly spec:TapeSpec,readonly epoch:number,marketPhase:number){
  const s=spec;this.born=s.born;this.end=s.born+s.period-1;
  // Paired liquidity and cap lie around observed broad scale, with vast fictional variation.
  const q=clamp((s.liq-.15)/.8,0,1),poolFraction=.04+.415*q**2.6;
  this.initialX=s.supply*poolFraction;this.initialY=this.initialX*s.base;
  let y=this.initialY,k=this.initialX*y,turnover=0,buys=0,sells=0,last=s.born-1,previous=s.base,lastPrice=s.base;
  const rank=u(s.h+136820),baseRate=activityQuantile(rank)/300;
  const size=18.05*Math.exp((u(s.h+723)-.5)*3.18);
  const extreme=u(s.h+933)>.94;
  const bounds=new Set<number>([0,s.period,Math.max(1,s.event-s.born),Math.max(1,s.correction-s.born)]);
  for(let i=1;i<48;i++)bounds.add(Math.floor(i*s.period/48));
  for(const a of [10,20,40,80,120,180,300,450,600,900,1200,1800,3600])if(a<s.period)bounds.add(a);
  const times=[...bounds].filter(n=>n>=0&&n<=s.period).sort((a,b)=>a-b);
  for(let i=0;i<times.length-1;i++){
   const start=s.born+times[i],end=s.born+times[i+1],duration=end-start,age=(start+end)/2-s.born,x=age/s.period;
   if(duration<=0)continue;const seed=mix(s.h+Math.imul(i+7,0x27d4eb2d));
   const sentiment=.16*Math.sin((start+end)/2/773+marketPhase)+.08*Math.sin((start+end)/2/3769+marketPhase*1.6);
   const price=rawMark(y,k),feedback=clamp(Math.log(price/previous)*.15,-.14,.14);
   let bias=scenarioBias(s,age)*(extreme?.63:.22)+sentiment*.60+feedback*.55+.25*(u(seed+2)-.5)+.08*(s.attention-.5);
   const appreciation=Math.log(price/s.base);
   if(appreciation>1.3)bias-=.24*(appreciation-1.3);if(appreciation<-1.5&&s.scenario!=='fraud'&&s.scenario!=='abandoned')bias-=.13*(appreciation+1.5);
   if(x>.70&&s.scenario==='abandoned')bias-=.12;
   bias=clamp(bias,-.92,.88);
   // LP inflow/outflow changes depth, not the marginal quote. Adverse liquidity
   // loss is a fictional case event, with all subsequent price changes executed.
   const isShock=start===s.correction&&(s.scenario==='fraud'||(s.anomaly&&s.category===0));
   if(i){
    const oldPrice=rawMark(y,k),oldX=k/y;
    let scale=isShock?(extreme?.045+.16*u(seed+89):.28+.32*u(seed+89)):1+(u(seed+91)-.5)*.11+(bias>0?bias*.025:-.015);
    if(x>.72&&(s.scenario==='abandoned'||s.scenario==='fraud'))scale*=.91;
    scale=Math.min(scale,s.supply*.96/oldX);y=Math.max(.006,y*scale);k=y*y/oldPrice;
   }
   const ageing=age<120?1.32:age>3600?clamp(Math.sqrt(3600/age),.045,.90):1;
   const theme=(s.scenario==='viral'&&x<.45)||(s.scenario==='comeback'&&x>.45)?2.0:1;
   const fade=x>.55&&(s.scenario==='abandoned'||s.scenario==='fraud')?.16:x>.83?.55:1;
   const burst=.22+2.0*u(seed+4)**2;
   const rate=Math.min(11,1.6*baseRate*ageing*theme*fade*burst*(.8+.4*s.community));
   let n=Math.min(4096,Math.floor(rate*duration+u(seed+6)));
   // Very sparse projects may still produce first launch and isolated news prints;
   // scenario-specific adverse cases always include actual simulation flow.
   if(i===0)n=Math.max(1,n);
   if(isShock)n=Math.max(2,n);
   const pump=extreme&&s.scenario==='viral'&&x>.06&&x<.42;
   const panic=(s.scenario==='panic'&&x>.44&&x<.60&&extreme)||(isShock&&s.scenario==='fraud');
   if(pump||panic)n=Math.max(2,n);
   let nb=Math.floor(n*(.5+.43*bias)+u(seed+8));
   nb=clamp(nb,0,n);if(i===0)nb=Math.max(1,nb);if(pump)nb=Math.max(1,nb);if(panic||isShock)nb=Math.min(n-1,nb);
   const ns=n-nb,mean=Math.min(size*(.55+.95*u(seed+11)),y*(.0017+.0042*u(seed+73)));
   let b=nb*mean*(1+.58*Math.max(0,bias)),sell=ns*mean*(1+.58*Math.max(0,-bias));
   // Small prints remain possible for thin pools, without imposing synthetic
   // dollar notionals that exceed the available virtual depth.
   if(i===0)b*=1+.31*scenarioBias(s,age)+.16*u(seed+71);
   if(pump)b+=y*(.21+.25*u(seed+13));
   if(panic||isShock)sell+=y*(extreme?.87+.05*u(seed+15):.07+.10*u(seed+15));
   // A side's prefix may arrive before the other, so reserve-safe budgets are
   // guaranteed for every possible event ordering, not only closing balances.
   const yMin=Math.max(k/(s.supply*.999),Math.sqrt(k*s.base*(extreme?.01:.12)),.005),yMax=Math.sqrt(k*Math.min(1e5,s.base*(extreme?40:10)));
   const safeSell=Math.max(0,Math.min(y*.92,y-yMin)),safeBuy=Math.max(0,yMax-y);
   const common=Math.min(b,sell),signed=b-sell,ordinaryNet=y*Math.min(.062,.004+.0041*Math.sqrt(n));
   const capNet=pump||panic||isShock?y*.93:ordinaryNet,net=clamp(signed,-capNet,capNet),balanced=Math.min(common,y*.20,safeSell*.86,safeBuy*.86);
   b=Math.min(safeBuy,balanced+Math.max(0,net));sell=Math.min(safeSell,balanced+Math.max(0,-net));
   if(!nb)b=0;if(!ns)sell=0;if(!(b>1e-10*y)) {b=0;nb=0}if(!(sell>1e-10*y))sell=0;const actualS=sell>0?ns:0;
   const cluster=.04+.63*u(seed+17),width=.10+(1-cluster-.1)*(.18+.45*u(seed+19)),share=.30+.52*u(seed+21);
   const buy=createStream(nb,b,seed+29,cluster,width,share,i===0),sv=createStream(actualS,sell,seed+53,cluster,width,share);
   const w:Window={start,end,y,k,openMark:lastPrice,buy,sell:sv,volume:turnover,buys,sells,last};this.windows.push(w);
   const lastBuy=nb?Math.floor(moment(w,buy,nb-1)):last,lastSell=actualS?Math.floor(moment(w,sv,actualS-1)):last;
   last=Math.max(last,lastBuy,lastSell);turnover+=b+sell;buys+=nb;sells+=actualS;previous=rawMark(y,k);y=y+b-sell;if(nb+actualS)lastPrice=rawMark(y,k);
  }
 }
 state(at:number):TapeState{
  const t=Math.floor(Math.min(this.end,at));if(t<this.born)return {time:t,x:this.initialX,y:this.initialY,price:markPrice(this.initialY/this.initialX),volume:0,buys:0,sells:0,last:this.born-1};
  const w=this.windows[Math.max(0,upper(this.windows,t,z=>z.start)-1)];
  const nb=prefix(w,w.buy,t+1,false),ns=prefix(w,w.sell,t+1,false),b=volume(w.buy,nb),s=volume(w.sell,ns),y=w.y+b-s,x=w.k/y;
  const last=Math.max(w.last,nb?Math.floor(moment(w,w.buy,nb-1)):w.last,ns?Math.floor(moment(w,w.sell,ns-1)):w.last);
  return {time:t,x,y,price:nb+ns?markPrice(y/x):w.openMark,volume:w.volume+b+s,buys:w.buys+nb,sells:w.sells+ns,last};
 }
 private scan(w:Window,from:number,to:number,visit:(b:boolean,idx:number,nb:number,ns:number,y0:number,y1:number)=>boolean|void){
  let nb=prefix(w,w.buy,from,false),ns=prefix(w,w.sell,from,false),yb=volume(w.buy,nb),ys=volume(w.sell,ns);
  while(nb<w.buy.count||ns<w.sell.count){
   const tb=nb<w.buy.count?moment(w,w.buy,nb):Infinity,ts=ns<w.sell.count?moment(w,w.sell,ns):Infinity;
   if(Math.min(tb,ts)>=to)break;
   const before=w.y+yb-ys,b=tb<=ts,idx=b?nb:ns;
   if(b){nb++;yb=volume(w.buy,nb)}else{ns++;ys=volume(w.sell,ns)}
   const after=w.y+yb-ys;if(visit(b,idx,nb,ns,before,after)===false)return false;
  }
  return true;
 }
 // True extrema from executed post-swap spots. Complete-window summaries are
 // memoized, so day/hour charts do not repeatedly expand historical prints.
 extrema(from:number,to:number):Range{
  const r=emptyRange();if(to<=from)return r;
  const first=Math.max(0,upper(this.windows,from,z=>z.start)-1);
  for(let i=first;i<this.windows.length;i++){
   const w=this.windows[i];if(w.start>=to)break;if(w.end<=from)continue;
   const full=from<=w.start&&to>=w.end;
   if(full&&w.range){combine(r,w.range);continue}
   const v=emptyRange();this.scan(w,Math.max(from,w.start),Math.min(to,w.end),(_b,_idx,_nb,_ns,_y0,y1)=>{include(v,rawMark(y1,w.k))});
   if(full)w.range=v;combine(r,v);
  }
  return r;
 }
 prints(from:number,to:number,limit:number):RawPrint[]{
  const out:RawPrint[]=[];if(to<=from||limit<=0)return out;
  const first=Math.max(0,upper(this.windows,from,z=>z.start)-1);
  for(let i=first;i<this.windows.length;i++){
   const w=this.windows[i];if(w.start>=to||out.length>=limit)break;if(w.end<=from)continue;
   this.scan(w,Math.max(from,w.start),Math.min(to,w.end),(b,idx,nb,ns,y0,y1)=>{
    const time=this.epoch+Math.floor(moment(w,b?w.buy:w.sell,idx)),seq=w.buys+w.sells+nb+ns,notional=Math.abs(y1-y0),quantity=Math.abs(w.k/y0-w.k/y1);
    if(notional>0&&quantity>0){const role=roleIndex(this.spec,seq-1,time-this.epoch-this.born,b?'buy':'sell',notional>y0*.0125,(w.buy.count+w.sell.count)/(w.end-w.start)),raw=rawMark(y1,w.k);
     out.push({id:`${this.spec.id}:fill:${seq}`,time,seq,side:b?'buy':'sell',notional,quantity,price:notional/quantity,markPrice:markPrice(raw),npcId:`${this.spec.id}:npc:${role}`,role:roles[role],source:'npc',raw});}
    return out.length<limit;
   });
  }
  return out;
 }
}

type FlowRecord={flow:PlayerMarketFlow;when:number;factor:number;before:number;volume:number;baseVolume:number;buys:number;sells:number;seq:number};
/** Personal branch preserves the shared NPC tape before each player event.
 * Scaled future NPC quote flow and reserves remain coupled; old compacted
 * events affect the branch without inventing receipts. */
export class TapeView {
 private records:FlowRecord[]=[];
 constructor(readonly tape:CausalTape,flows:readonly PlayerMarketFlow[]=[]){
  let factor=1,total=0,baseVolume=0,buys=0,sells=0;
  const sorted=flows.map((flow,i)=>({flow,i,when:Math.max(tape.born,Math.floor(flow.time-tape.epoch))})).sort((a,b)=>a.when-b.when||a.i-b.i);
  for(const {flow,when} of sorted){if(!Number.isFinite(flow.factor)||flow.factor<=0)continue;const next=factor*flow.factor;if(!Number.isFinite(next)||next<1e-10||next>1e10)continue;
   const base=tape.state(when);total+=(base.volume-baseVolume)*factor;const before=factor;factor=next;baseVolume=base.volume;
   if(!flow.anchor){total+=flow.notional;if(flow.side==='buy')buys++;else sells++}
   this.records.push({flow,when,factor,before,volume:total,baseVolume,buys,sells,seq:10_000_000+this.records.length});
  }
 }
 visibleEnd(at:number){const r=this.records[upper(this.records,at,x=>x.when)-1];return Math.min(at,Math.max(this.tape.end,r?.when??this.tape.end))}
 state(at:number):TapeState{
  const b=this.tape.state(at),r=this.records[upper(this.records,Math.floor(at),x=>x.when)-1];if(!r)return {...b,time:Math.floor(at)};
  const x=b.x/r.factor,y=b.y*r.factor;return {...b,time:Math.floor(at),x,y,price:markPrice(b.price*r.factor*r.factor),volume:r.volume+(b.volume-r.baseVolume)*r.factor,buys:b.buys+r.buys,sells:b.sells+r.sells,last:r.buys+r.sells?Math.max(b.last,this.lastReal(r)):b.last};
 }
 private lastReal(r:FlowRecord){for(let i=this.records.indexOf(r);i>=0;i--)if(!this.records[i].flow.anchor)return this.records[i].when;return this.tape.born-1}
 extrema(from:number,to:number):Range{
  if(!this.records.length)return this.tape.extrema(from,to);
  const r=emptyRange();let cursor=from,factor=this.records[upper(this.records,from-1,x=>x.when)-1]?.factor??1;
  for(const record of this.records){if(record.when<from)continue;if(record.when>=to)break;
   if(cursor<=record.when)combine(r,this.tape.extrema(cursor,record.when+1),factor*factor);
   const b=this.tape.state(record.when);factor=record.factor;if(!record.flow.anchor)include(r,b.price*factor*factor);cursor=record.when+1;
  }
  if(cursor<to)combine(r,this.tape.extrema(cursor,to),factor*factor);return r;
 }
 prints(from:number,to:number,limit:number):MarketPrint[]{
  const npc=this.tape.prints(from,to,limit),out:MarketPrint[]=npc.map(({raw,...p})=>{
   const t=p.time-this.tape.epoch,r=this.records[upper(this.records,t-1,x=>x.when)-1];if(!r)return p;
   const f=r.factor,notional=p.notional*f,quantity=p.quantity/f;return {...p,notional,quantity,price:notional/quantity,markPrice:markPrice(raw*f*f)};
  });
  for(const r of this.records){const f=r.flow;if(r.when<from||r.when>=to||f.anchor)continue;const b=this.tape.state(r.when);
   out.push({id:`player:${f.id}`,orderId:f.id,time:r.when+this.tape.epoch,seq:r.seq,side:f.side,quantity:f.quantity,notional:f.notional,price:f.price,markPrice:markPrice(b.price*r.factor*r.factor),npcId:'player',role:'Player',source:'player'});
  }
  out.sort((a,b)=>a.time-b.time||a.seq-b.seq);return out.slice(0,limit);
 }
 recent(to:number,limit:number):MarketPrint[]{
  const state=this.state(to),wanted=Math.max(0,state.buys+state.sells-limit);let l=this.tape.born,r=this.visibleEnd(to);
  while(l<r){const m=Math.floor((l+r)/2),s=this.state(m);if(s.buys+s.sells>wanted)r=m;else l=m+1}
  // Multiple same-second prints are preserved; then return exact bounded tail.
  return this.prints(l,this.visibleEnd(to)+1,Math.max(2048,limit+2048)).slice(-limit);
 }
}
