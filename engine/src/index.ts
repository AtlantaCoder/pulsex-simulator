import {SCENARIOS, TIMEFRAMES, type Scenario, type MarketOptions, type MarketSnapshot, type Coin, type CoinDetail, type MarketEvent, type MarketEvent as E, type Activity, type NPC, type News, type Investigation, type Timeframe, type Candle} from './types';
import {names,adjectives,nouns,colors,stories,sources,captions,roles,actorNames,acts,patterns,scenarioDescriptions,sig} from './content';
export * from './types';
export {translateEngineText,scenarioDescriptions} from './content';
export const DEFAULT_SEED='pulse-observatory';
export const EPOCH=1773849600; // fictional observation epoch, seconds UTC
export const MAX_TICK=2147483647;
const periods=[185,340,540,750,1100,1580,2700,10800,86400,86400*70];
const seconds:Record<Timeframe,number>={'1S':1,'5S':5,'15S':15,'1M':60,'5M':300,'15M':900,'1H':3600,'4H':14400,'1D':86400};
const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v));
const finiteInt=(v:number,min:number,max:number)=>Number.isFinite(v)?clamp(Math.floor(v),min,max):min;
const round=(v:number,p=100)=>Math.round(v*p)/p;
const priceRound=(v:number)=>round(Math.max(0.000001,v),1e8);
const mod=(n:number,d:number)=>((n%d)+d)%d;
function mix(n:number){n=Math.imul(n^(n>>>16),0x45d9f3b);n=Math.imul(n^(n>>>16),0x45d9f3b);return(n^(n>>>16))>>>0}
function hash(s:string){let n=2166136261;for(let i=0;i<s.length;i++)n=Math.imul(n^s.charCodeAt(i),16777619);return mix(n)}
const u=(v:number)=>mix(v)/4294967296;
interface Spec {id:string;lane:number;gen:number;group:number;born:number;period:number;storyTime:number;event:number;correction:number;h:number;name:string;ticker:string;scenario:Scenario;
 base:number;supply:number;liq:number;attention:number;community:number;auto:number;control:number;dev:number;category:number;story:number;weights:number[];anomaly:boolean;phase:number;eventId:string;end:number;caseMemo?:Investigation;sparkMemo?:{bucket:number;values:number[]}}
function stepCurve(x:number,m:number,w:number){const z=clamp((x-m)/w,0,1);return z*z*(3-2*z)}
function trajectory(k:Scenario,x:number){switch(k){
 case 'growth':return x*.56;case 'viral':return 1.8*stepCurve(x,.05,.22)-1.0*stepCurve(x,.48,.46);
 case 'fade':return .52*stepCurve(x,0,.2)-1.48*stepCurve(x,.29,.43);
 case 'panic':return .3*stepCurve(x,0,.25)-1.55*stepCurve(x,.44,.07)+.25*stepCurve(x,.63,.24);
 case 'recovery':return -.9*stepCurve(x,.13,.2)+1.35*stepCurve(x,.53,.42);
 case 'sideways':return .06*Math.sin(x*17);
 case 'abandoned':return .26*stepCurve(x,.02,.22)-1.75*stepCurve(x,.38,.43);
 case 'fraud':return 1.08*stepCurve(x,.02,.28)-3.4*stepCurve(x,.51,.041);
 case 'comeback':return -.34*stepCurve(x,.08,.23)+1.56*stepCurve(x,.55,.31);
}}
function tapeStep(t:number,s:Spec){
 // The seeded pre-session archive defines actual observations, not resampled random candles.
 if(t < -86400)return 3600;if(t < -3600)return 60;if(t < -300)return 15;
 // Mature, slow-moving cohorts get a fixed sparser cadence after their first live hour.
 return t>=3600&&t-s.born>3600?(s.period>=86400*7?120:s.period>=86400?15:1):1;
}
function eventRelative(t:number,s:Spec){const st=tapeStep(t,s);const lastDense=t>=3600&&st>1?Math.max(3599,s.born+3600):s.born;return Math.max(s.born,Math.min(t,lastDense),Math.floor(t/st)*st)}
function latestMarketTime(t:number){return EPOCH+Math.floor(t)}
function sentiment(t:number,phase:number){return .5+.23*Math.sin(t/773+phase)+.17*Math.sin(t/3769+phase*1.6)+.07*Math.sin(t/74+phase*.6)}
function localWave(s:Spec,t:number) {const age=t-s.born, p=s.phase;return .52*Math.sin(age/(15+s.weights[0]*22)+p)+.29*Math.sin(age/(39+s.weights[1]*57)+p*2.7)+.19*Math.sin(age/(6+s.weights[2]*8)+p*.4)}
function effects(s:Spec,t:number,marketPhase:number){
 const age=Math.max(0,t-s.born), x=clamp(age/s.period,0,1.3);
 const sentimentNow=sentiment(t,marketPhase), theme=Math.max(0,1-Math.abs(x-.23)/.25);
 const hype=s.attention*(.12+theme*.65+s.community*.22), launch=Math.exp(-age/Math.min(120,s.period*.08));
 const npcFlow=localWave(s,t)*(.06+s.auto*.04)+launch*(s.weights[6]*.09)+s.weights[4]*theme*.1;
 const investigationImpact=!s.anomaly?0:
   (s.category===0?-1.5:s.category===1?-.7:s.category===4?-.5:s.category===5?-.32:s.category===8?-.8:-.12)*stepCurve(x,.515,.085);
 const shock=trajectory(s.scenario,x)+investigationImpact, liquidity=.19+.81*s.liq;
 const exponent=shock*(.71+s.control*.27)+((sentimentNow-.5)*.24+hype*.15+npcFlow)/(.75+liquidity*.28);
 const price=priceRound(s.base*Math.exp(exponent));
 return {price,shock,hype,launch,theme,x};
}
// Monotonic cumulative activity. Differences are exact and additive, from one second to a day.
function cumulative(s:Spec,t:number):number{
 if(t<s.born)return 0;
 const age=t-s.born+1, warm=Math.min(120,s.period*.08),base=7+55*s.liq+13*s.community;
 const k=s.period, phase=s.phase;
 const launch=s.auto*110*warm*(1-Math.exp(-age/warm));
 const early=Math.min(age,k*.53),late=Math.max(0,age-early);
 const decay=s.scenario==='abandoned'||s.scenario==='fraud'||(s.anomaly&&s.category===8)?.15:1;
 const cyc=(x:number)=>x+1.6*(Math.cos(phase)-Math.cos(x/10+phase));
 const sourcePulse=Math.min(1,Math.max(0,(age-k*.06)/(k*.34)));
 const news=s.attention*(26+s.weights[4]*30)*k*.34*sourcePulse;
 return Math.round(100*(base*(cyc(early)+decay*(cyc(early+late)-cyc(early)))+launch+news))/100;
}
function activityVol(s:Spec,t:number,marketPhase:number){
 const {hype,launch,theme,x}=effects(s,t,marketPhase);
 const dry=(s.scenario==='abandoned'||s.scenario==='fraud')&&x>.55?.17:1;
 return Math.max(.001,(7+55*s.liq+50*s.auto*launch+44*hype+20*theme)*(1+.18*Math.sin(t/4+s.phase))*dry);
}
function rangeLimit<T>(cache:Map<string,T>,cap:number){while(cache.size>cap){const k=cache.keys().next().value as string|undefined;if(k===undefined)break;cache.delete(k)}}
function selectedRole(s:Spec,age:number,ordinal:number){
 if(age<Math.min(28,s.period*.08)&&ordinal%2===0)return 6;
 if(age>s.period*.5&&s.scenario==='abandoned'&&ordinal%3===0)return 1;
 const r=u(s.h+ordinal*1973);
 const silentDeveloper=s.anomaly&&s.category===1&&age>s.period*.34;
 let sum=0; const w=s.weights.reduce((a,b,i)=>a+(silentDeveloper&&i===3?0:b),0);for(let i=0;i<9;i++){if(silentDeveloper&&i===3)continue;sum+=s.weights[i];if(r<=sum/w)return i}return 0;
}
export class MarketEngine {
 readonly seed:string;readonly count:number;readonly scenario?:Scenario;
 private clock=0; private key:number;private token:string;private phase:number;
 private specCache=new Map<string,Spec>();private candleCache=new Map<string,Candle>();private snapCache:MarketSnapshot|null=null;
 constructor(seed:string,opts:MarketOptions={}){
  this.seed=String(seed??DEFAULT_SEED).slice(0,128)||DEFAULT_SEED;this.key=hash(this.seed);this.token=this.key.toString(36);
  this.phase=u(this.key)*6.28;this.count=finiteInt(opts.count??120,1,1000);this.scenario=SCENARIOS.includes(opts.scenario as Scenario)?opts.scenario:undefined;
 }
 get tick(){return this.clock}
 step(n=1){return this.seek(this.clock+finiteInt(n,0,MAX_TICK))}
 seek(tick:number){const t=finiteInt(tick,0,MAX_TICK);if(t!==this.clock){this.clock=t;this.snapCache=null}return this}
 private groupInfo(lane:number){
  const group=Math.floor(lane/3);const period=periods[group%periods.length];
  const phase=group===0?Math.floor(period*.42):group===1?Math.floor(period*.015):Math.floor(period*(.05+.9*u(this.key+group*151)));
  const delay=lane%3===0?3:lane%3===1?9:17;
  return {group,period,phase,delay};
 }
 private generation(lane:number,at=this.tick){const g=this.groupInfo(lane);return Math.floor((at+g.phase-g.delay)/g.period)}
 private spec(lane:number,gen:number):Spec{
  const cacheKey=lane+':'+gen;const cached=this.specCache.get(cacheKey);if(cached)return cached;
  const g=this.groupInfo(lane), h=mix(this.key+Math.imul(lane+1,0x1e35a7bd)+Math.imul(gen+31,0x27d4eb2d));
  const common=mix(this.key+g.group*17041+gen*97711);const b=g.period*gen-g.phase, born=b+g.delay;
  const n=names[lane%names.length];const newName=lane<names.length&&gen===0?n[0]:adjectives[(lane+gen*33+mix(common))>>>0 &31]+' '+nouns[((Math.floor(lane/32)+mix(common+2)+lane%3)>>>0)&31];
  const newTicker=lane<names.length&&gen===0?n[1]:(newName.split(' ').map(w=>w.slice(0,2)).join('')+(lane+1).toString(36)+(gen>0?gen.toString(36):'')).toUpperCase();
  const id='px-'+this.token+'-'+lane.toString(36)+'-'+(gen+1).toString(36);
  const anomaly=mod(lane+gen*3,11)<6;
  const scene=this.scenario??SCENARIOS[(lane+mix(this.key+gen*13)%9)%9];
  const w=Array.from({length:9},(_,i)=>.12+.85*u(h+i*1091));
  const category=(lane+Math.abs(gen))%patterns.length;
  const source=anomaly&&category===5&&lane%3!==0?this.spec(lane-lane%3,gen):null;
  if(anomaly&&[2,3,7,8].includes(category)){w[8]*=2.2;w[7]*=1.5}
  if(anomaly&&[0,6].includes(category))w[2]*=2;
  const spec:Spec={id,lane,gen,group:g.group,born,period:g.period,storyTime:b,event:born+Math.floor(g.period*.34),correction:born+Math.floor(g.period*.54),end:born+g.period-1,h,name:source?source.name+' Echo':newName,ticker:source?source.ticker+'X':newTicker,scenario:scene,
   base:.02+u(h+76)**3*10,supply:150000+u(h+4)*1.8e6,liq:.15+.8*u(h+51),attention:.2+.76*u(h+291),community:u(h+307),auto:.1+.72*u(h+11),control:.12+.75*u(h+91),dev:.02+.25*u(h+72),category,story:common%stories.length,weights:w,anomaly,phase:u(h+5)*6.28,eventId:'news-'+this.token+'-'+g.group.toString(36)+'-'+(gen+1).toString(36)};
  this.specCache.set(cacheKey,spec);rangeLimit(this.specCache,Math.max(32,this.count*4));return spec;
 }
 private lookup(id:string):Spec|null{
  const m=/^px-([0-9a-z]+)-([0-9a-z]{1,3})-([0-9a-z]{1,8})$/.exec(id);
  if(!m||m[1]!==this.token)return null;const lane=parseInt(m[2],36),gen=parseInt(m[3],36)-1;
  if(lane>=this.count||gen< -1||gen>this.generation(lane))return null;
  const s=this.spec(lane,gen);return s.id===id?s:null;
 }
 private facts(s:Spec,at=this.tick):Coin{
  const t=clamp(at,s.born,s.end),age=t-s.born;
  const p=effects(s,eventRelative(t,s),this.phase);const historyStep=Math.max(1,Math.floor(Math.min(900,s.period*.25)/13));
  const bucket=Math.floor(t/historyStep)*historyStep;
  if(s.sparkMemo?.bucket!==bucket){
   const values=Array.from({length:13},(_,i)=>effects(s,eventRelative(Math.max(s.born,bucket-(12-i)*historyStep),s),this.phase).price);
   s.sparkMemo={bucket,values};
  }
  const sparkline=[...s.sparkMemo.values,p.price];
  const changePct=round((p.price/(sparkline[0]||p.price)-1)*100);
  const half=Math.min(s.period*.3,540), migr=Math.min(s.period*.68,4400);
  const stage=age<half?'new':age<migr?'final':'migrated';
  const evidence=s.anomaly?stepCurve(p.x,.19,.15):0;
  const conc=round(clamp((s.control*.72+.14+.025*Math.sin(t/78+s.phase))*100+([0,6].includes(s.category)?evidence*20:0),15,94));
  const dev=round(clamp(s.dev*100,1,conc-2));
  const bot=round(clamp((s.auto*.55+p.launch*.25+s.weights[8]*p.theme*.13)*100+([2,3,7,8].includes(s.category)?evidence*18:0),1,97));
  const liqLoss=s.anomaly&&s.category===0&&t>=s.correction?.08:s.scenario==='fraud'&&p.x>.54?.22:1;
  const liq=round(s.base*s.supply*((s.liq*.18+.035)*(1+p.hype*.4))*liqLoss);
  const sigs:string[]=[];if(conc>58)sigs.push(sig.concentration);if(bot>42)sigs.push(sig.bots);
  if(s.anomaly&&t>=s.event&&!sigs.includes(patterns[s.category][3]))sigs.push(patterns[s.category][3]);
  if(s.anomaly&&t>=s.correction&&!sigs.includes(patterns[s.category][2]))sigs.push(patterns[s.category][2]);
  const risk=Math.round(clamp(8+concentratedRisk(conc)+bot*.29+(s.anomaly&&t>=s.event?19:0)+(liqLoss<.5?17:0),3,98));
  return {id:s.id,name:s.name,ticker:s.ticker,avatarSeed:s.h,color:colors[s.h%colors.length],stage,listedAt:latestMarketTime(s.born),
   price:p.price,marketCap:round(s.supply*p.price),liquidity:liq,volume:round(cumulative(s,eventRelative(t,s))-cumulative(s,t-3600<s.born?s.born-1:eventRelative(t-3600,s))),holders:Math.max(1,Math.round((70+s.community*2600)*(.18+p.hype*.62+.4*Math.min(1,age/(s.period*.26)))*Math.exp(p.shock*.32))),
   changePct,devPct:dev,topPct:conc,botPct:bot,risk,signals:sigs,sparkline,newsIds:[s.eventId]};
 }
 private newsFor(s:Spec):News{
  const now=Math.min(this.tick,s.end),age=Math.max(0,now-s.storyTime);
  const groupHead=s.group*3, linked: string[]=[];let disputed=false;
  for(let i=0;i<3&&groupHead+i<this.count;i++){const c=this.spec(groupHead+i,s.gen);if(c.born<=this.tick){linked.push(c.id);if(c.anomaly&&c.category===4&&this.tick>=c.correction)disputed=true}}
  const story=stories[s.story],common=mix(this.key+s.group*17041+s.gen*97711),cred=age>s.period*.54?(s.story===4||s.story===8||disputed?'corrected':'corroborated'):'unverified';
  const trail=[{time:latestMarketTime(s.storyTime),label:captions.origin},{time:latestMarketTime(s.storyTime+Math.max(3,Math.floor(s.period*.15))),label:captions.relay},{time:latestMarketTime(s.storyTime+Math.floor(s.period*.54)),label:captions.check}].filter(x=>x.time<=latestMarketTime(now));
  const views=Math.max(1,Math.round((1-Math.exp(-age/(s.period*.32)))*(1600+common%78000)));
  const replies=captions.replies.slice(0,Math.min(3,Math.floor(age/13))).map((text,i)=>({author:actorNames[(s.group+i+1)%actorNames.length],text}));
  return {id:s.eventId,time:latestMarketTime(s.storyTime),title:story[0],body:story[1],author:sources[common%sources.length],avatarSeed:common,views,comments:Math.max(replies.length,Math.floor(views*.009)),reposts:Math.floor(views*.061),credibility:cred,coinIds:linked,trail,replies,fictional:true};
 }
 newsById(id:string):News|null{
  const match=/^news-([0-9a-z]+)-([0-9a-z]{1,3})-([0-9a-z]{1,8})$/.exec(id);
  if(!match||match[1]!==this.token)return null;
  const lane=parseInt(match[2],36)*3, gen=parseInt(match[3],36)-1;
  if(lane>=this.count||gen< -1||gen>this.generation(lane)+1)return null;
  const s=this.spec(lane,gen);
  return s.eventId===id&&s.storyTime<=this.tick?this.newsFor(s):null;
 }
 private eventsFor(s:Spec):MarketEvent[]{
  const ev=(t:number,kind:E['kind'],label:string,newsId?:string):E=>({id:s.id+':'+kind+':'+t,time:latestMarketTime(t),kind,label,...newsId?{newsId}:{}});
  return [ev(s.storyTime,'news',stories[s.story][0],s.eventId),ev(s.born,'stage',captions.open),ev(s.born+Math.floor(s.period*.18),'signal',captions.attention),
   ...(s.anomaly?[ev(s.event,'signal',patterns[s.category][3]),ev(s.correction,'resolution',patterns[s.category][2])]:[]),ev(s.correction+1,'news',scenarioDescriptions[s.scenario],s.eventId),
   ev(s.born+Math.floor(Math.min(s.period*.68,4400)),'stage',captions.migrate),ev(s.born+Math.floor(s.period*.88),'signal',captions.late)]
   .filter(e=>e.time<=latestMarketTime(Math.min(this.tick,s.end))).sort((a,b)=>a.time-b.time);
 }
 private caseFor(s:Spec):Investigation|null{
  if(!s.anomaly||this.tick<s.correction)return null;if(s.caseMemo)return s.caseMemo;const pat=patterns[s.category];const correct=s.h%4;
  const distractors=Array.from(new Set(patterns.map(p=>p[2]).filter(x=>x!==pat[2]&&x!==pat[3])));
  const alternatives=Array.from({length:3},(_,i)=>distractors[(i+s.h)%distractors.length]);alternatives.splice(correct,0,pat[2]);
  return s.caseMemo={id:'case:'+s.id,coinId:s.id,title:pat[1],time:latestMarketTime(s.correction),options:alternatives,signals:[pat[2],pat[3]],explanation:pat[4],timeline:this.eventsFor(s).filter(e=>e.time<=latestMarketTime(s.correction)),kind:pat[0]};
 }
 snapshot():MarketSnapshot{
  if(this.snapCache)return this.snapCache;
  const coins:Coin[]=[], news:News[]=[],saved=new Set<string>(),cases:Investigation[]=[];
  for(let i=0;i<this.count;i++){const gen=this.generation(i),s=this.spec(i,gen);coins.push(this.facts(s));
   if(!saved.has(s.eventId)){saved.add(s.eventId);news.push(this.newsFor(s))}
   // A story can appear before its first linked coin; the list grows as NPC creations occur.
   if(i%3===0){const next=this.spec(i,gen+1);if(next.storyTime<=this.tick&&!saved.has(next.eventId)){saved.add(next.eventId);news.push(this.newsFor(next))}}
   // Include the most recently resolved case per lane, including completions before observation.
   const cs=this.tick>=s.correction?s:gen>=0?this.spec(i,gen-1):null;
   if(cs){const c=this.caseFor(cs);if(c)cases.push(c)}
  }
  news.sort((a,b)=>b.time-a.time||(a.id<b.id?-1:a.id>b.id?1:0));cases.sort((a,b)=>b.time-a.time||(a.id<b.id?-1:a.id>b.id?1:0));
  this.snapCache={seed:this.seed,tick:this.tick,time:latestMarketTime(this.tick),sentiment:Math.round(100*sentiment(this.tick,this.phase)),coins,news:news.slice(0,180),cases:cases.slice(0,150)};
  return this.snapCache;
 }
 detail(id:string):CoinDetail|null{
  const s=this.lookup(id);if(!s)return null;const at=Math.min(this.tick,s.end),age=at-s.born,coin=this.facts(s,at);
  const participants:NPC[]=roles.map((role,i)=>({id:s.id+':npc:'+i,name:actorNames[i],role,avatarSeed:mix(s.h+i*19),sharePct:0}));
  participants[3].sharePct=coin.devPct;const total=s.weights.reduce((acc,w,i)=>i===3?acc:acc+w,0);
  for(let i=0;i<9;i++){if(i!==3)participants[i].sharePct=round((coin.topPct-coin.devPct)*s.weights[i]/total)}
  const cadence=Math.max(1,Math.floor(Math.min(90,s.period*.017))),endEvent=Math.floor(age/cadence);
  const ordinals=Array.from(new Set([0,...Array.from({length:Math.min(32,endEvent+1)},(_,i)=>endEvent-i)])).sort((a,b)=>b-a);
  const activity:Activity[]=ordinals.map(j=>{const when=s.born+j*cadence;const role=selectedRole(s,j*cadence,j);
   return {id:s.id+':act:'+j,time:latestMarketTime(when),npcId:participants[role].id,action:acts[role],volume:round(activityVol(s,when,this.phase)*(1+.25*s.weights[role]))}});
  const inv=this.caseFor(s);
  return {coin,events:this.eventsFor(s),participants,activity,news:[this.newsFor(s)],cases:inv?[inv]:[],developer:participants[3]};
 }
 investigationKind(caseId:string):string|null{
  const s=typeof caseId==='string'&&caseId.startsWith('case:')?this.lookup(caseId.slice(5)):null;return s&&s.anomaly&&this.tick>=s.correction?patterns[s.category][0]:null;
 }
 grade(caseId:string,optionIndex:number):{correct:boolean;explanation:string}|null{
  if(typeof caseId!=='string'||!caseId.startsWith('case:')||!Number.isInteger(optionIndex)||optionIndex<0||optionIndex>=4)return null;
  const s=this.lookup(caseId.slice(5));if(!s||!s.anomaly||this.tick<s.correction)return null;
  return {correct:optionIndex===s.h%4,explanation:patterns[s.category][4]};
 }
 candles(id:string,frame:Timeframe,limit=120):Candle[]{
  const s=this.lookup(id);if(!s||!TIMEFRAMES.includes(frame))return [];
  const width=seconds[frame],end=Math.min(this.tick,s.end),endAbs=latestMarketTime(end),maxbars=finiteInt(limit,1,500);
  const first=Math.max(Math.floor(latestMarketTime(s.born)/width)*width,Math.floor(endAbs/width)*width-(maxbars-1)*width),bars:Candle[]=[];
  for(let utc=first;utc<=endAbs;utc+=width){
   const key=s.id+':'+width+':'+utc;const cache=this.candleCache.get(key);
   const from=Math.max(s.born,utc-EPOCH),to=Math.min(end,utc+width-1-EPOCH);
   // A sealed bucket is replay-safe only when the requested view includes its end.
   const sealed=to===utc+width-1-EPOCH||to===s.end;
   if(cache&&sealed){bars.push({...cache});continue}
   const previous=eventRelative(Math.max(s.born,from-1),s);
   const open=effects(s,previous,this.phase).price;
   let high=open,low=open,close=open;
   const volume=round(cumulative(s,eventRelative(to,s))-cumulative(s,from===s.born?s.born-1:previous));
   let cursor=from;
   while(cursor<=to){
    const stride=tapeStep(cursor,s);
    let at=Math.ceil(cursor/stride)*stride;
    if(cursor===s.born)at=cursor;
    if(at>to)break;
    const px=effects(s,at,this.phase).price;
    high=Math.max(high,px);low=Math.min(low,px);close=px;
    // Historical tape is sparse before observation and dense during live play.
    cursor=at+1;
   }
   const candle={time:utc,open,high,low,close,volume:round(volume)};bars.push(candle);
   if(sealed)this.candleCache.set(key,{...candle});
  }
  rangeLimit(this.candleCache,2048);return bars;
 }
}
function concentratedRisk(pct:number){return Math.max(0,pct-38)*.7}
export function createMarket(seed=DEFAULT_SEED,options:MarketOptions={}){return new MarketEngine(seed,options)}

// Shared game-only virtual trading model.
export * from './trading';
