import {npcInterests,npcExpertise} from './studio-context';
import {familyAttention} from './npc-launches';
import {tokenTimeline,type NewsBus} from './news-bus';
import {studioEventDuration,type StudioEvent,type StudioTheme,type StudioContext} from './studio';
import {MIN_PERSONAL_FACTOR,MAX_PERSONAL_FACTOR,type MarketPrint,type PlayerMarketFlow,type Scenario,type NPC,type MarketModel,type NPCAnalysis,type NPCPsychology} from './types';
import {actorNames,cnActorNames,roles,crowdProfiles,analysisCaptions} from './content';

// Synthetic, self-contained participants. No real-world orders or feeds.
const clamp=(x:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,x));
function mix(n:number){n=Math.imul(n^(n>>>16),0x45d9f3b);n=Math.imul(n^(n>>>16),0x45d9f3b);return(n^(n>>>16))>>>0}
const u=(v:number)=>mix(v)/4294967296;
export const markPrice=(raw:number)=>raw;
function upper<T>(a:readonly T[],x:number,key:(v:T)=>number){let l=0,r=a.length;while(l<r){const m=(l+r)>>>1;if(key(a[m])<=x)l=m+1;else r=m}return l}
export interface TapeSpec {npcLaunch?:{key:number;ordinal:number;family:number;rosterSize:number};model?:MarketModel;id:string;h:number;born:number;period:number;base:number;supply:number;liq:number;attention:number;community:number;auto:number;control:number;weights:number[];scenario:Scenario;anomaly:boolean;category:number;event:number;correction:number;phase:number;theme?:'cn';demandWave?:boolean;waveStart?:number;waveEnd?:number;studioQuote?:number;studioPosts?:readonly StudioEvent[];topic?:StudioTheme;context?:StudioContext;newsBus?:NewsBus}
export const NPC_ROSTER_SIZE=336, LEGACY_NPC_ROSTER_SIZE=72;
const LEGACY_MAX_ATTEMPTS=224, MAX_ATTEMPTS=640, STRIDE=5;
const EPS=1e-12;
type Agent={interests?:StudioTheme[];expertise?:StudioTheme[];realized:number;role:number;risk:number;style:number;cash:number;tokens:number;cost:number;buys:number;sells:number;last:number;next:number;temper:number;patience:number;commitment:number;capital:number;initialCash:number;initialTokens:number;initialCost:number;mark:number};
type Range={high:number;low:number;first?:number;last?:number};
type Window={start:number;end:number;y:number;k:number;wave:boolean;openMark:number;volume:number;buys:number;sells:number;last:number;holders:number;devPct:number;topPct:number;botPct:number;times:Uint32Array;cooldown:Uint8Array;storyReacts:Uint8Array;owners:Int16Array;values:Float64Array;buyPrefix:Uint32Array;holderPrefix:Uint16Array;shares:Float32Array;range?:Range};
export type TapeState={time:number;x:number;y:number;price:number;volume:number;buys:number;sells:number;last:number;holders:number;devPct:number;topPct:number;botPct:number};
type RawPrint=MarketPrint&{raw:number};
const emptyRange=():Range=>({high:0,low:Infinity});
function include(r:Range,n:number){if(r.first===undefined)r.first=n;r.last=n;r.high=Math.max(r.high,n);r.low=Math.min(r.low,n)}
function combine(r:Range,v:Range,f=1){if(v.first===undefined||v.last===undefined)return;if(r.first===undefined)r.first=v.first*f;r.last=v.last*f;r.high=Math.max(r.high,v.high*f);r.low=Math.min(r.low,v.low*f)}
function indexAt(times:Uint32Array,t:number,inclusive=true){let lo=0,hi=times.length;while(lo<hi){const m=(lo+hi)>>>1;if(inclusive?times[m]<=t:times[m]<t)lo=m+1;else hi=m}return lo}
function scenarioBias(s:TapeSpec,age:number){const x=age/s.period;switch(s.scenario){
 case 'growth':return .18;case 'viral':return x<.43?.52:x<.73?-.26:.03;
 case 'fade':return x<.20?.24:-.32;case 'panic':return x<.39?.09:x<.66?-.72:.12;
 case 'recovery':return x<.40?-.31:.34;case 'sideways':return -.01;
 case 'abandoned':return x<.30?.08:-.25;case 'fraud':return x<.49?.32:x<.72?-.87:-.28;
 case 'comeback':return x<.45?-.17:x<.83?.52:.02;
}}
function roster(s:TapeSpec,x:number,y:number,extreme:boolean,size:number,modern:boolean,stressModel:boolean){
 const agents:Agent[]=[],free=s.supply-x;
 let weights=0,capital=0;
 for(let i=0;i<size;i++){
  const seed=mix(s.h+Math.imul(i+1,0x1e35a7bd)),role=i%roles.length,temper=u(seed+5),patience=u(seed+7),commitment=.15+.75*u(seed+11);
  const whale=(role===2?3.5:role===3?2.3:role===0?1.3:1)*(modern&&role===2&&mix(seed+91)%8===0?3.5+3*u(seed+93):1);
  const risk=clamp(.17+.49*temper+.25*(1-patience)+.08*(u(seed+27)-.5),.03,.97);
  const style=modern&&u(seed+29)<.22?(role+1+mix(seed+31)%8)%crowdProfiles.length:role;
  const cap=whale*(.35+1.5*u(seed+13));
  const owned=role===2||role===3||role===0||u(seed+17)<.38?whale*(.04+u(seed+19)):0;
  weights+=owned;capital+=cap;
  agents.push({role,risk,style,realized:0,cash:cap,tokens:owned,cost:0,buys:0,sells:0,last:s.born-1,next:s.born,temper,patience,commitment,capital:0,initialCash:0,initialTokens:0,initialCost:0,mark:s.base});
 }
 // The newer fictional stress world starts with a larger but strictly finite,
 // heterogeneous resident budget. It is assigned at birth, never minted when
 // a scenario is activated. Ordinary decisions remain bounded by depth.
 const funded=stressModel?(extreme?40+20*u(s.h+701):s.demandWave?30:18+12*u(s.h+701)):(s.demandWave?13:extreme?18:6.5);
 for(const a of agents){
  a.cash=y*funded*a.cash/capital;
  a.tokens=free*.72*a.tokens/Math.max(weights,EPS);
  a.cost=a.tokens*s.base*(.82+.36*a.temper);a.capital=a.cash+a.tokens*s.base;
  a.initialCash=a.cash;a.initialTokens=a.tokens;a.initialCost=a.cost;
 }
 return agents;
}
function concentration(agents:Agent[],sorted:number[],supply:number){
 let dev=0,bot=0,holders=0;for(const a of agents){if(a.tokens>EPS)holders++;if(a.role===3)dev+=a.tokens;if(a.role===5||a.role===6||a.role===8)bot+=a.tokens}
 let top=0;for(let i=0;i<Math.min(5,sorted.length);i++)top+=agents[sorted[i]].tokens;
 return {holders,devPct:100*dev/supply,topPct:100*Math.max(top,dev)/supply,botPct:100*bot/supply};
}
type EvidenceRead={risk:number;confidence:number;matched:boolean;flags:number};
const E_THIN=1,E_CONCENTRATION=2,E_YOUNG=4,E_EXPOSURE=8,E_BASIS=16,E_EXPERTISE=32,E_UNCERTAIN=64,E_CAUTION=128,E_NEWS=256;
/** Fiction-only heuristic grounded in observed state, not facts about names,
 * countries, people, or future returns. Individual expertise changes attention,
 * never assigns a directional prediction just because of a label. */
function readEvidence(s:TapeSpec,expertise:StudioTheme[],story:StudioEvent|undefined,at:number,
 poolY:number,initialY:number,topPct:number,exposure:number,basisChange:number,ownRealized:number,capital:number,riskTolerance:number):EvidenceRead{
 const subject=story?.topic??s.topic??'classic',matched=subject!=='classic'&&expertise.includes(subject);
 const relatedLabel=!!story?.context?.labels.length&&!!s.context?.labels.some(label=>story.context!.labels.includes(label));
 const young=clamp(1-(at-s.born)/120,0,1),thin=clamp(1-poolY/Math.max(initialY,EPS),0,1),concentration=clamp((topPct-24)/65,0,1);
 const uncertainty=story?.kind==='fake'||story?.kind==='rumor'?0.38:story?.kind==='debunk'?.18:0;
 const exercise=story?.scenarioKind==='risk-wave'?.32:0;
 const drawdown=clamp(-basisChange/2,0,1),experience=clamp(ownRealized/Math.max(capital,EPS),-.8,.8);
 const confidence=clamp(.53+(matched?.20:0)+(relatedLabel?.08:0)-.16*thin-.14*concentration-.13*young-uncertainty-.18*exercise+.07*experience,.06,.94);
 const risk=clamp(.13+.29*thin+.22*concentration+.12*young+.16*exposure+.12*drawdown+.19*uncertainty+exercise-.08*riskTolerance-.10*confidence,.03,.97);
 const flags=(thin>.22?E_THIN:0)|(concentration>.20?E_CONCENTRATION:0)|(young>.30?E_YOUNG:0)|(exposure>.35?E_EXPOSURE:0)|(Math.abs(basisChange)>.1||Math.abs(experience)>.02?E_BASIS:0)|(matched?E_EXPERTISE:0)|(uncertainty?E_UNCERTAIN:0)|(exercise?E_CAUTION:0)|(story?E_NEWS:0);
 return {risk,confidence,matched,flags};
}
function explainEvidence(read:EvidenceRead,at:number):NPCAnalysis{
 const labels:string[]=[];
 for(const [flag,label] of [[E_CAUTION,analysisCaptions.caution],[E_UNCERTAIN,analysisCaptions.uncertainty],[E_THIN,analysisCaptions.thin],[E_CONCENTRATION,analysisCaptions.concentration],[E_YOUNG,analysisCaptions.young],[E_EXPOSURE,analysisCaptions.exposure],[E_BASIS,analysisCaptions.basis],[E_EXPERTISE,analysisCaptions.expertise],[E_NEWS,analysisCaptions.awareness]] as const)if(read.flags&flag)labels.push(label);
 return {riskPerception:Math.round(read.risk*100),confidence:Math.round(read.confidence*100),stance:read.risk>.52?'cautious':read.confidence>.64?'curious':'observe',evidence:labels.length?labels.slice(0,6):[analysisCaptions.ordinary],asOf:at};
}
type MoodRead={experience:number;fomo:number;fear:number;conviction:number};
function strengthLevel(story:StudioEvent|undefined){return story?.strength==='extreme'?3:story?.strength==='strong'?2:1}
/** Deterministic fictional character mood. It is derived from actual personal
 * basis, filled-trade experience, remembered mark and in-world information.
 * No external instrument, order flow or prediction enters this model. */
function readMood(a:Pick<Agent,'temper'|'patience'|'risk'|'style'|'commitment'>,e:EvidenceRead,story:StudioEvent|undefined,at:number,
 trades:number,recent:number,basisChange:number,ownRealized:number,capital:number,linked:boolean):MoodRead{
 const experience=clamp(.12+.37*a.patience+.20*a.commitment+.13*(1-a.temper)+.15*Math.log1p(trades)/Math.log(100),.04,.98);
 const wave=!!story?.scenarioKind&&linked,level=strengthLevel(story),remaining=wave?.25+.75*clamp(1-(at-story!.createdTick-1)/studioEventDuration(story!),0,1):0;
 const exercise=wave?(.22+.17*level)*remaining:0,profit=clamp(ownRealized/Math.max(capital,EPS),-.7,.7);
 const fomo=clamp(.12+.31*a.temper+.16*Math.max(0,recent)+.10*Math.max(0,basisChange)+.09*(e.matched?1:0)-.12*experience+(story?.scenarioKind==='interest-wave'?exercise*(.60+.40*a.risk):0),.02,.98);
 const fear=clamp(.10+.38*e.risk+.16*Math.max(0,-recent)+.09*Math.max(0,-basisChange)-.12*a.risk-.08*experience+(story?.scenarioKind==='risk-wave'?exercise*(1.15-.35*a.risk):0),.02,.98);
 const conviction=clamp(.29+.27*e.confidence+.19*experience+.12*(e.matched?1:0)+.08*profit-.14*fear,.04,.96);
 return {experience,fomo,fear,conviction};
}
function explainMood(m:MoodRead,trades:number):NPCPsychology{
 const emotion=m.fear>.60?'fearful':m.fomo>.60?'excited':m.fear>.39?'cautious':m.fomo>.34?'curious':'calm';
 return {experience:Math.round(m.experience*100),emotion,fomo:Math.round(m.fomo*100),fear:Math.round(m.fear*100),conviction:Math.round(m.conviction*100),decisions:trades};
}
function activityRate(q:number){
 if(q<.18)return .035+.12*q/.18;
 if(q<.40)return .25+.95*(q-.18)/.22;
 if(q<.72)return 1.5+3.1*(q-.40)/.32;
 if(q<.92)return 5.2+3.4*(q-.72)/.20;
 return 9.5+4.0*(q-.92)/.08;
}
/** Stateful fictional agents, bounded lifetime windows. Windows are produced
 * lazily only to the requested tick; compact typed tapes preserve real fills
 * and cumulative inventory/reserve counters for deterministic direct seek. */
export class CausalTape {
 readonly born:number;readonly end:number;readonly initialX:number;readonly initialY:number;
 private readonly windows:Window[]=[];
 private storyAt(t:number){
  const posts=this.spec.studioPosts;
  if(posts?.length){
   const i=upper(posts,t-1,p=>p.createdTick)-1;
   if(this.stressModel){
    // Active linked exercises remain relevant alongside shorter headlines.
    const wave=tokenTimeline(posts).active(t-1);if(wave)return wave;
   }
   if(i>=0&&t<=posts[i].createdTick+studioEventDuration(posts[i]))return posts[i];
  }
  return this.spec.newsBus?.latestReaction(t);
 }
 // The most recent window is often only partly observable. Keep one compact
 // pre-window checkpoint to regenerate its tail after a newly authored event.
 private readonly tailAgents:Float64Array;
 private readonly rosterSize:number;private readonly modern:boolean;private readonly enhanced:boolean;private readonly stressModel:boolean;
 private readonly ranks:Uint16Array;private opportunities=0;private tailOpportunities=0;
 private readonly seen:Uint8Array;
 private participantMemo?:{tick:number;bus?:NewsBus;value:NPC[]};

 private tailState?:[number,number,number,number,number,number,number,number,number,TapeState['holders'],number,number,number];
 private captureTail(){
  this.tailOpportunities=this.opportunities;
  this.tailState=[this.y,this.k,this.lpX,this.lpY,this.turnover,this.buys,this.sells,this.last,this.lastPrice,this.counts.holders,this.counts.devPct,this.counts.topPct,this.counts.botPct];
  for(let i=0;i<this.rosterSize;i++){const a=this.agents[i],j=i*9;this.tailAgents[j]=a.cash;this.tailAgents[j+1]=a.tokens;this.tailAgents[j+2]=a.cost;this.tailAgents[j+3]=a.buys;this.tailAgents[j+4]=a.sells;this.tailAgents[j+5]=a.last;this.tailAgents[j+6]=a.next;this.tailAgents[j+7]=a.mark;this.tailAgents[j+8]=a.realized}
 }
 /** Return false only for older-window retrospective updates (rebuild needed).
  * Existing prepublication windows are immutable and can be reused. */
 invalidateFrom(tick:number):boolean{
  const w=this.windows.at(-1);if(!w||tick>=w.end||tick>this.end)return true;
  if(tick<w.start||!this.tailState)return false;
  const [y,k,lpX,lpY,turnover,buys,sells,last,lastPrice,holders,devPct,topPct,botPct]=this.tailState;
  this.y=y;this.k=k;this.lpX=lpX;this.lpY=lpY;this.turnover=turnover;this.buys=buys;this.sells=sells;this.last=last;this.lastPrice=lastPrice;
  this.opportunities=this.tailOpportunities;this.participantMemo=undefined;this.counts={holders,devPct,topPct,botPct};for(let i=0;i<this.rosterSize;i++){const a=this.agents[i],j=i*9;a.cash=this.tailAgents[j];a.tokens=this.tailAgents[j+1];a.cost=this.tailAgents[j+2];a.buys=this.tailAgents[j+3];a.sells=this.tailAgents[j+4];a.last=this.tailAgents[j+5];a.next=this.tailAgents[j+6];a.mark=this.tailAgents[j+7];a.realized=this.tailAgents[j+8]}
  this.ordered.sort((a,b)=>this.agents[b].tokens-this.agents[a].tokens||a-b);for(let i=0;i<this.rosterSize;i++)this.ranks[this.ordered[i]]=i;this.windows.pop();return true;
 }
 private readonly bounds:number[];private readonly agents:Agent[];private readonly ordered:number[];
 private y:number;private k:number;private lpX:number;private lpY:number;private turnover=0;private buys=0;private sells=0;private last:number;private lastPrice:number;
 private counts:{holders:number;devPct:number;topPct:number;botPct:number};private readonly initialCounts:{holders:number;devPct:number;topPct:number;botPct:number};private readonly rank:number;private readonly extreme:boolean;private readonly size:number;
 constructor(readonly spec:TapeSpec,readonly epoch:number,private readonly marketPhase:number){
  const s=spec;this.born=s.born;this.end=s.born+s.period-1;
  this.modern=s.model!=='crowd-2';this.enhanced=s.model!=='crowd-2'&&s.model!=='crowd-3';this.stressModel=this.enhanced&&s.model!=='crowd-4';this.rosterSize=s.npcLaunch?.rosterSize??(this.modern?NPC_ROSTER_SIZE:LEGACY_NPC_ROSTER_SIZE);
  this.tailAgents=new Float64Array(this.rosterSize*9);this.ranks=new Uint16Array(this.rosterSize);this.seen=new Uint8Array(this.rosterSize);
  const q=clamp((s.liq-.15)/.8,0,1),poolFraction=.04+.415*q**2.6;
  this.initialX=s.studioQuote!==undefined?s.studioQuote/s.base:s.supply*poolFraction;this.initialY=s.studioQuote??this.initialX*s.base;
  this.y=this.initialY;this.k=this.initialX*this.y;this.last=s.born-1;this.lastPrice=s.base;
  this.rank=u(s.h+136820);this.extreme=u(s.h+933)>.86;this.size=18.05*Math.exp((u(s.h+723)-.5)*3.18);
  this.agents=roster(s,this.initialX,this.initialY,this.extreme,this.rosterSize,this.modern,this.stressModel);
  this.ordered=this.agents.map((_,i)=>i).sort((a,b)=>this.agents[b].tokens-this.agents[a].tokens);for(let i=0;i<this.rosterSize;i++)this.ranks[this.ordered[i]]=i;
  this.lpX=Math.max(0,s.supply-this.initialX-this.agents.reduce((sum,a)=>sum+a.tokens,0));this.lpY=this.initialY*.6;
  this.counts=concentration(this.agents,this.ordered,s.supply);this.initialCounts={...this.counts};
  const bounds=new Set<number>([0,s.period,Math.max(1,s.event-s.born),Math.max(1,s.correction-s.born)]);
  if(s.demandWave){bounds.add(s.waveStart!-s.born);bounds.add(s.waveEnd!-s.born)}
  for(let i=1;i<48;i++)bounds.add(Math.floor(i*s.period/48));
  for(const a of [10,20,40,80,120,180,300,450,600,900,1200,1800,3600])if(a<s.period)bounds.add(a);
  this.bounds=[...bounds].filter(n=>n>=0&&n<=s.period).sort((a,b)=>a-b).map(n=>n+s.born);
 }
 private reorder(id:number){
  const a=this.ordered;let p=this.ranks[id];const qty=this.agents[id].tokens;
  while(p>0&&this.agents[a[p-1]].tokens<qty){a[p]=a[p-1];this.ranks[a[p]]=p;p--}
  while(p<a.length-1&&this.agents[a[p+1]].tokens>qty){a[p]=a[p+1];this.ranks[a[p]]=p;p++}a[p]=id;this.ranks[id]=p;
 }
 private ensure(index:number){while(this.windows.length<=index&&this.windows.length<this.bounds.length-1)this.generate(this.windows.length)}
 private generate(i:number){
  this.captureTail();
  const s=this.spec,start=this.bounds[i],end=this.bounds[i+1],duration=end-start,age=(start+end)/2-s.born,life=age/s.period,seed=mix(s.h+Math.imul(i+7,0x27d4eb2d));
  const bias=scenarioBias(s,age),sentiment=.11*Math.sin((start+end)/2/773+this.marketPhase)+.06*Math.sin((start+end)/2/3769+this.marketPhase*1.6);
  const shock=start===s.correction&&(s.scenario==='fraud'||(s.anomaly&&s.category===0));
  const themedWave=!!s.demandWave&&start>=s.waveStart!&&start<s.waveEnd!,cooling=!!s.demandWave&&start>=s.waveEnd!&&start<s.waveEnd!+Math.max(18,Math.min(90,s.waveEnd!-s.waveStart!));
  const pump=this.extreme&&s.scenario==='viral'&&life>.045&&life<.43;
  const panic=this.extreme&&(s.scenario==='fraud'&&life>.49&&life<.73||s.scenario==='panic'&&life>.42&&life<.64);
  // Virtual LP treasury conserves both reserves and external participant inventory.
  // Proportional inflow/outflow never creates a price print.
  if(i){
   const oldX=this.k/this.y,oldY=this.y;
   let scale=shock?(this.extreme?.035+.08*u(seed+89):.34+.35*u(seed+89)):1+(u(seed+91)-.5)*.11+bias*.025;
   if(life>.72&&(s.scenario==='abandoned'||s.scenario==='fraud'))scale*=.87;
   if(scale>1)scale=Math.min(scale,1+this.lpX/oldX,1+this.lpY/oldY);
   scale=Math.max(scale,Math.min(1,.005/oldY));
   const x=oldX*scale,y=oldY*scale;this.lpX=Math.max(0,this.lpX+oldX-x);this.lpY=Math.max(0,this.lpY+oldY-y);this.y=y;this.k=x*y;
  }
  const w:Window={start,end,y:this.y,k:this.k,wave:themedWave,openMark:this.lastPrice,volume:this.turnover,buys:this.buys,sells:this.sells,last:this.last,...this.counts,times:new Uint32Array(0),cooldown:new Uint8Array(0),storyReacts:new Uint8Array(0),owners:new Int16Array(0),values:new Float64Array(0),buyPrefix:new Uint32Array(0),holderPrefix:new Uint16Array(0),shares:new Float32Array(0)};
  const ageing=age<240?1.42:age<1800?1:clamp(Math.sqrt(1800/age),.045,.92);
  const theme=(s.scenario==='viral'&&life<.45)||(s.scenario==='comeback'&&life>.45)?1.52:1;
  const fade=life>.55&&(s.scenario==='abandoned'||s.scenario==='fraud')?.20:life>.85?.58:1;
  const quiet=u(seed+4)<.07&&this.rank<.72,burst=quiet?0:.55+1.25*u(seed+6);
  const competition=s.npcLaunch?familyAttention(s.npcLaunch.key,s.npcLaunch.family,s.npcLaunch.ordinal,start):1;
  let rate=Math.min(18,activityRate(this.rank)*1.32*ageing*theme*fade*burst*(.85+.30*s.community));
  if(pump||panic||shock)rate=Math.max(rate,4.0);if(themedWave)rate=Math.max(rate,9);
  if(s.npcLaunch)rate*=competition*.65;
  if(this.modern){
   // Each ordinary opportunity rotates through a permutation of the roster.
   // Short listing lifetimes have a minimum opportunity budget; failure/age
   // still cools the market. This is eligibility, never a forced trade.
   const floor=Math.min(6.5,this.rosterSize*3.2/s.period)*(life>.55&&(s.scenario==='abandoned'||s.scenario==='fraud')?.33:1);
   rate=Math.min(42,rate*2.45+floor*(quiet?.65:1));
   // Quiet listings can genuinely have no fills for a while, in contrast
   // with fast-moving listings. Heterogeneous activity is a fixed synthetic
   // regime; configured private exercises add distinct future opportunities.
   if(this.stressModel&&this.rank<.22&&!pump&&!panic&&!shock&&!themedWave)
    rate=quiet||u(seed+421)<.31?0:Math.min(2,rate*.18+floor*.035);
   else if(this.stressModel&&this.rank<.46&&!pump&&!panic&&!shock&&!themedWave)
    rate=Math.min(12,rate*.48+floor*.10);
  }
  let n=Math.min(this.modern?MAX_ATTEMPTS:LEGACY_MAX_ATTEMPTS,Math.floor(rate*duration+u(seed+7)));if(!i)n=Math.max(1,n);if(shock)n=Math.max(n,Math.min(30,duration*3));
  // Stories add private, budget-constrained *opportunities*, never price deltas. Use
  // a fixed three-second grid so overlapping headlines cannot multiply effort.
  const extraTimes=new Set<number>(),stressTimes:number[]=[];
  if(s.studioPosts?.length)tokenTimeline(s.studioPosts).forEachRange(start,end,(post,left,right)=>{
   if(this.stressModel&&post.scenarioKind){
    const opportunities=[0,2,6,12][strengthLevel(post)];
    for(let t=left;t<=right;t++)for(let j=0;j<opportunities;j++)stressTimes.push(t);
   }else for(let t=Math.ceil(left/3)*3;t<=right;t+=3)extraTimes.add(t);
  });
  const extras=extraTimes.size||stressTimes.length?[...extraTimes,...stressTimes].sort((a,b)=>a-b):undefined;
  const capacity=n+(extras?.length??0),times=new Uint32Array(capacity),cooldowns=new Uint8Array(capacity),storyReacts=new Uint8Array(capacity),owners=new Int16Array(capacity),values=new Float64Array(capacity*STRIDE),buyPrefix=new Uint32Array(capacity),holders=new Uint16Array(capacity),shares=new Float32Array(capacity*3);
  const cluster=.04+.65*u(seed+17),width=.10+(1-cluster-.1)*(.18+.45*u(seed+19)),share=.30+.52*u(seed+21),bg=1-share,lo=bg*cluster,hi=lo+share+bg*width;
  let used=0,localBuys=0,localVolume=0;
  // Persistent temperament and financial state decide actual participation.
  // These are fictional character responses, not suggestions for real trading.
  let ordinary=0,extra=0,extraAt=-Infinity,extraOrdinal=0;
  for(let attempt=0;attempt<capacity;attempt++){
   const j=ordinary;let key=mix(seed+Math.imul(j+1,0x3c6ef35f));const q=(j+u(key+1))/Math.max(1,n);
   const frac=q<lo?q/bg:q>=hi?cluster+width+(q-hi)/bg:cluster+width*(q-lo)/(hi-lo);
   let at=j===n?Infinity:!i&&!j?start:start+Math.min(duration-1,Math.floor(clamp(frac,0,.999999999)*duration));
   const added=extras!==undefined&&extra<extras.length&&extras[extra]<at;
   if(added){at=extras![extra++];extraOrdinal=at===extraAt?extraOrdinal+1:0;extraAt=at;key=mix(s.h+Math.imul(at+1,0x243f6a89)+(this.stressModel?Math.imul(extraOrdinal,0x1e35a7bd):0))}else ordinary++;
   const story=this.storyAt(at);
   const opening=!added&&!i&&!j;
   const cycle=(s.h%this.rosterSize+(this.opportunities+j)*5)%this.rosterSize;
   let actor=opening?6:themedWave&&j%3===0?2+roles.length*Math.floor(u(key+7)*Math.ceil((this.rosterSize-2)/roles.length)):this.modern&&!added?cycle:Math.floor(u(key+7)*this.rosterSize),a=this.agents[actor];
   if(!opening){for(let choice=0;choice<4&&at<a.next;choice++){actor=(actor+1+Math.floor(u(key+31+choice)*this.rosterSize))%this.rosterSize;a=this.agents[actor]}if(at<a.next)continue}
   const oldTokens=a.tokens,role=a.role,baseX=this.k/this.y,mark=this.y/baseX,held=a.tokens>EPS,wealth=a.cash+a.tokens*mark;
   const exposure=wealth>EPS?a.tokens*mark/wealth:0,avg=held?a.cost/a.tokens:mark,change=held&&avg>EPS?clamp(Math.log(mark/avg),-3,3):0;
   const recent=clamp(Math.log(mark/a.mark),-.5,.5),attention=s.attention*(.75+.25*Math.sin((at-s.born)/Math.max(5,s.period)*6))*competition,fear=panic||shock?-.82:bias*.48;
   const impatience=(1-a.patience)*.10,liquid=a.cash>Math.max(.0000001,this.y*1e-9);
   let buy=liquid?clamp(.27+.25*attention+.22*(bias+sentiment)+.14*recent-.40*exposure+.12*a.temper,0,1):0;
   let sell=held?clamp(.23+impatience+.14*exposure-.20*fear+.15*change+.18*Math.max(0,-change)*(1-a.patience),0,1):0;
   if(role===0){buy*=.83;sell*=.68} // patient community holder
   if(role===1){buy*=1.13+Math.max(0,recent);sell*=1.12+Math.max(0,-recent)} // newer, more reactive
   if(role===2){buy*=.72;sell*=.72} // occasional larger actor
   if(role===3){sell*=.48;if(s.anomaly&&s.category===1&&life>.34){buy*=.03;sell*=.08}}
   if(role===4)buy*=1+.28*attention;
   if(role===5){buy*=1.20;sell*=1.25} // highly active fictional scalper
   if(role===6&&age>120){buy*=.62;sell*=.80}
   if(role===7&&s.anomaly)sell*=1.1;
   if(role===8&&s.anomaly)buy*=1.15;
   if(this.modern){
    // Persistent styles differ in simulated time horizon and risk tolerance.
    // Already held inventory, previous observed mark and weighted basis
    // influence choices, and an actor can always remain inactive.
    const restraint=clamp(exposure-(.22+.58*a.risk),-.8,.8);
    buy*=clamp(.91+.25*a.risk-.42*restraint,.48,1.35);
    sell*=clamp(.92+.36*restraint+.13*(1-a.risk),.52,1.45);
    if(a.style===0||a.style===7){buy*=.72+.38*a.risk;sell*=1+.20*Math.max(0,-change)}
    if(a.style===5||a.style===6){buy*=1+.15*Math.max(0,recent);sell*=1+.22*Math.max(0,change)}
    if(a.style===8){buy*=1+.18*Math.max(0,-recent);sell*=1+.14*Math.max(0,recent)}
    if(a.style===2){buy*=.84;sell*=.9+.20*Math.max(0,change)}
   }
   let evidence:EvidenceRead|undefined,mood:MoodRead|undefined;
   if(this.enhanced){
    const expertise=a.expertise??(a.expertise=npcExpertise(s.h,actor));
    evidence=readEvidence(s,expertise,story,at,this.y,this.initialY,this.counts.topPct,exposure,change,a.realized,a.capital,a.risk);
    // Different fictional tolerances and knowledge drive opposing reactions or
    // abstention. Risk awareness is not an instruction to trade a real asset.
    const restraint=clamp(evidence.risk-a.risk,-.8,.8);
    buy*=clamp(.91+.14*evidence.confidence-.32*Math.max(0,restraint)+.12*(evidence.matched?1:0),.48,1.30);
    sell*=clamp(.90+.28*Math.max(0,restraint)+.10*Math.max(0,change),.50,1.45);
    if(this.stressModel){
     mood=readMood(a,evidence,story,at,a.buys+a.sells,recent,change,a.realized,a.capital,story?.coinId===s.id);
     buy*=clamp(.93+.19*mood.fomo-.12*mood.fear,.70,1.25);
     sell*=clamp(.94+.18*mood.fear-.08*mood.conviction,.70,1.25);
    }
   }
   if(pump){buy=liquid?Math.max(.72,buy):0;sell*=.05}
   // An original fictional language-based community event changes attention,
   // not the price equation. Finite well-funded characters can make larger
   // budget-limited purchases. The crowd may cool off or reduce positions later.
   if(themedWave){if(role===2){buy=liquid?Math.max(.92,buy):0;sell*=.035}else{buy*=1.25;sell*=.72}}
   if(cooling&&held&&change>0){sell*=1.38;buy*=.78}
   if(panic||shock){sell=held?Math.max(this.extreme?.80:.55,sell):0;buy*=.05}
   let reacted=false,waveCommit=0,contrarian=false;
   if(story){
    const linked=story.coinId===s.id;
    const fading=1-(at-story.createdTick-1)/studioEventDuration(story),decay=this.stressModel&&linked&&story.scenarioKind?.25+.75*fading:fading;
    let reaction=decay*(.08+.28*a.temper)*(role===1||role===4?1:.75);
    // Awareness is universal, willingness to react is not. Legacy targeted
    // events retain their original curve; new broad reactions stay weaker.
    if(story.broadcast){
     const interested=u(s.h+Math.imul(actor+1,0x243f6a89)+mix(story.createdTick+81));
     let threshold=(role===1||role===4?.84:role===2||role===3?.48:.64)*(linked?1:.54);
     let contextWeight=1;
     if(story.contextual){
      const topic=story.topic??'classic',preferences=a.interests??(a.interests=npcInterests(s.h,actor));
      const affinity=topic!=='classic'&&preferences.includes(topic),related=topic!=='classic'&&s.topic===topic;
      const skeptical=story.kind==='fake'||story.kind==='rumor';
      // Some characters care about the subject, some distrust its genre.
      // An in-game topic label never supplies evidence that a claim is true.
      threshold=clamp(threshold*(affinity?1.27:.68)*(related?1.13:1)*(skeptical?.66+.30*a.temper:1),.08,.94);
      contextWeight=(affinity?1.30:.57)*(related?1.12:1)*(skeptical?.65+.35*(1-a.patience):1);
     }
     if(this.enhanced&&evidence){threshold=clamp(threshold*(evidence.matched?1.18:.82)*(.70+.45*evidence.confidence),.08,.94);contextWeight*=.72+.50*evidence.confidence}
     const exercise=this.stressModel&&linked&&!!story.scenarioKind;
     if(exercise){const strength=strengthLevel(story);threshold=clamp(threshold*(1.20+.23*strength),.1,.94)}
     if(interested>=threshold)reaction=0;
     else reaction*= (linked?1:.16)*(story.kind==='fake'||story.kind==='rumor'?(.35+.65*a.temper):1)*contextWeight;
    }
    reacted=reaction>0;
    if(this.stressModel&&linked&&story.scenarioKind&&mood&&reaction>0){
     const level=strengthLevel(story),pressure=[0,2.1,5.2,10.4][level]*Math.max(0,decay);
     // A subset is deliberately unconvinced; goals, risk and own inventory
     // can produce opposing choices. No NPC is instructed to execute a side.
     contrarian=(a.style===8&&a.risk>.30)||(a.style===7&&a.patience>.55)||(a.style===0&&change>.50);
     if(story.scenarioKind==='interest-wave'){
      if(contrarian){buy*=1+.14*pressure*mood.conviction;sell*=1+.22*pressure*Math.max(mood.fear,.25)}
      else {buy*=1+pressure*(.50+.50*mood.fomo);sell*=1/(1+.40*pressure*(.40+.60*mood.fomo))}
      waveCommit=contrarian?0:level;
     }else{
      if(contrarian){buy*=1+.18*pressure*mood.conviction;sell*=1+.10*pressure*mood.fear}
      else {sell*=1+pressure*(.56+.44*mood.fear);buy*=1/(1+.46*pressure*(.40+.60*mood.fear))}
      waveCommit=contrarian?0:level;
     }
    }
    else if(story.scenarioKind==='interest-wave'){
     // In-world attention exercise: the character may investigate,
     // take profit, disagree, or wait. All subsequent swaps go through
     // the same finite funds, inventory, and AMM accounting.
     const curiosity=clamp(.24+.54*a.temper-.25*a.patience+(role===1?.10:role===2?-.08:0),.12,.85);
     buy*=1+reaction*curiosity;
     sell*=1+reaction*(1-curiosity+.12*exposure);
    }
    else if(story.scenarioKind==='risk-wave'){
     // Negative scenario is a simulation-only risk observation. Some curious
     // characters remain interested, others reduce exposure or wait.
     const caution=evidence?clamp(evidence.risk-a.risk+.45,.08,.92):clamp(a.patience,.08,.92);
     buy*=clamp(1-reaction*caution+.12*reaction*(1-caution),.40,1.25);
     sell*=1+reaction*(.32+.68*caution);
    }
    else if(story.kind==='debunk'){sell*=1+reaction;buy*=1-reaction*.30}
    else if(story.kind==='fake'||story.kind==='rumor'){buy*=1+reaction*(1-a.patience);sell*=1+reaction*a.patience}
    else {buy*=1+reaction*.60;sell*=1+reaction*.40}
   }
   if(opening&&liquid){buy=1;sell=0}
   const sum=buy+sell;
   if(sum<=0||i&&u(key+9)>Math.min(.94,sum))continue;
   const isBuy=buy>0&&(sell<=0||u(key+11)*sum<buy);
   // Every purchase debits finite cash; every sale debits existing token units.
   // Partial exits retain an average basis; no NPC can create inventory or money.
   const big=role===2||role===3,depth=big?.0025+.014*u(key+13):.0008+.0044*u(key+13);
   const exerciseAllocation=waveCommit>0&&story&&((story.scenarioKind==='interest-wave'&&isBuy)||(story.scenarioKind==='risk-wave'&&!isBuy));
   const stress=pump&&isBuy||panic&&!isBuy||shock&&!isBuy||themedWave&&role===2&&isBuy||exerciseAllocation;
   const cap=exerciseAllocation?([0,.021,.048,.095][waveCommit]+[0,.038,.105,.225][waveCommit]*u(key+15)):themedWave&&role===2&&isBuy?.035+.105*u(key+15):stress?(this.extreme?.07+.30*u(key+15):.025+.075*u(key+15)):depth;
   let quantity=0,notional=0,newY=this.y,newX=baseX;
   const minPrice=s.base*(this.stressModel?1e-6:this.extreme?.008:.08),maxPrice=s.base*(this.stressModel?1e5:this.extreme?40:10);
   if(isBuy&&liquid){
    const nominal=this.size*(.38+2.25*u(key+19))*(big?2.8:1)*(role===5?.72:1);
    const fraction=exerciseAllocation?([0,.09,.19,.50][waveCommit]+[0,.14,.32,.45][waveCommit]*u(key+21)):stress?.18+.45*u(key+21):.035+.16*a.commitment;
    const spend=Math.min(a.cash*fraction,this.y*cap,stress?Infinity:nominal,Math.max(0,Math.sqrt(this.k*maxPrice)-this.y));
    if(spend>Math.max(EPS,this.y*1e-10)){newY=this.y+spend;newX=this.k/newY;quantity=baseX-newX;notional=newY-this.y}
    if(quantity>EPS&&notional>EPS){a.cash=Math.max(0,a.cash-notional);a.tokens+=quantity;a.cost+=notional;a.buys++;localBuys++}
   }else if(!isBuy&&held){
    const partial=exerciseAllocation?([0,.09,.28,.54][waveCommit]+[0,.15,.38,.41][waveCommit]*u(key+23)):stress?.35+.58*u(key+23):.06+.42*u(key+23)*(1.2-a.patience);
    const qty=Math.min(a.tokens*partial,baseX*cap,Math.max(0,Math.sqrt(this.k/minPrice)-baseX));
    if(qty>Math.max(EPS,baseX*1e-10)){newX=baseX+qty;newY=this.k/newX;quantity=newX-baseX;notional=this.y-newY}
    if(quantity>EPS&&notional>EPS){const removed=a.tokens>0?a.cost*(quantity/a.tokens):0;a.tokens=Math.max(0,a.tokens-quantity);a.cost=Math.max(0,a.cost-removed);a.cash+=notional;a.realized+=notional-removed;a.sells++}
   }
   if(!(quantity>EPS&&notional>EPS&&newY>0))continue;
   // Cooldown persists across window boundaries. Short-horizon characters can
   // revisit sooner; holders/whales wait and retain position through noise.
   const cooldown=role===5?1+Math.floor(a.patience*3):role===6?1+Math.floor(a.patience*5):role===2||role===3?4+Math.floor(a.patience*18):2+Math.floor(a.patience*9);
   a.next=at+(stress?1:this.modern?Math.max(1,Math.floor(cooldown*(.70+.64*a.patience))):cooldown);a.last=at;a.mark=mark;this.y=newY;this.lastPrice=this.y/(this.k/this.y);this.last=at;this.turnover+=notional;if(isBuy)this.buys++;else this.sells++;
   this.reorder(actor);
   const deltaPct=100*(a.tokens-oldTokens)/s.supply;
   const devPct=clamp(this.counts.devPct+(role===3?deltaPct:0),0,100),botPct=clamp(this.counts.botPct+(role===5||role===6||role===8?deltaPct:0),0,100);
   let top=0;for(let r=0;r<5;r++)top+=this.agents[this.ordered[r]].tokens;
   this.counts={holders:this.counts.holders+Number(a.tokens>EPS)-Number(oldTokens>EPS),devPct,botPct,topPct:clamp(Math.max(devPct,100*top/s.supply),0,100)};
   localVolume+=notional;times[used]=at-start;owners[used]=(actor+1)*(isBuy?1:-1);
   const k=used*STRIDE;values[k]=quantity;values[k+1]=notional;values[k+2]=newY;values[k+3]=localVolume;values[k+4]=this.lastPrice;cooldowns[used]=a.next-at;storyReacts[used]=reacted?1:0;
   buyPrefix[used]=localBuys;holders[used]=this.counts.holders;shares[used*3]=this.counts.devPct;shares[used*3+1]=this.counts.topPct;shares[used*3+2]=this.counts.botPct;used++;
  }
  w.times=times.slice(0,used);w.cooldown=cooldowns.slice(0,used);w.storyReacts=storyReacts.slice(0,used);w.owners=owners.slice(0,used);w.values=values.slice(0,used*STRIDE);w.buyPrefix=buyPrefix.slice(0,used);w.holderPrefix=holders.slice(0,used);w.shares=shares.slice(0,used*3);this.opportunities+=n;this.windows.push(w);
 }
 private windowAt(t:number){const idx=clamp(upper(this.bounds,t,n=>n)-1,0,this.bounds.length-2);this.ensure(idx);return this.windows[idx]}
 state(at:number):TapeState{
  const t=Math.floor(Math.min(this.end,at));if(t<this.born)return {time:t,x:this.initialX,y:this.initialY,price:this.initialY/this.initialX,volume:0,buys:0,sells:0,last:this.born-1,...this.initialCounts};
  const w=this.windowAt(t),n=indexAt(w.times,t-w.start),i=n-1,j=i*STRIDE,y=n?w.values[j+2]:w.y,buy=n?w.buyPrefix[i]:0;
  return {time:t,x:w.k/y,y,price:n?w.values[j+4]:w.openMark,volume:w.volume+(n?w.values[j+3]:0),buys:w.buys+buy,sells:w.sells+n-buy,last:n?w.start+w.times[i]:w.last,
   holders:n?w.holderPrefix[i]:w.holders,devPct:n?w.shares[i*3]:w.devPct,topPct:n?w.shares[i*3+1]:w.topPct,botPct:n?w.shares[i*3+2]:w.botPct};
 }
 activeActors(at:number):{active10s:number;active60s:number}{
  const now=Math.floor(at),end=Math.min(this.end,now);if(end<this.born||now-end>=60)return {active10s:0,active60s:0};
  this.windowAt(end);this.seen.fill(0);let active10s=0,active60s=0;
  const from=now-59,first=Math.max(0,upper(this.bounds,from,n=>n)-1);
  for(let i=first;i<this.windows.length;i++){
   const w=this.windows[i];if(w.start>end)break;if(w.end<=from)continue;
   const lo=indexAt(w.times,from-w.start,false),hi=indexAt(w.times,end-w.start);
   for(let j=lo;j<hi;j++){const actor=Math.abs(w.owners[j])-1,flags=this.seen[actor];
    if(!(flags&1)){active60s++;this.seen[actor]|=1}
    if(w.start+w.times[j]>=now-9&&!(flags&2)){active10s++;this.seen[actor]|=2}
   }
  }return {active10s,active60s};
 }
 private prepareRange(from:number,to:number){if(to<=this.born||from>this.end)return;this.windowAt(Math.min(this.end,to-1))}
 extrema(from:number,to:number):Range{
  const r=emptyRange();if(to<=from)return r;this.prepareRange(from,to);
  const first=Math.max(0,upper(this.bounds,from,n=>n)-1);
  for(let i=first;i<this.windows.length;i++){
   const w=this.windows[i];if(w.start>=to)break;if(w.end<=from)continue;
   const full=from<=w.start&&to>=w.end;
   if(full&&w.range){combine(r,w.range);continue}
   const v=emptyRange(),lo=indexAt(w.times,from-w.start,false),hi=indexAt(w.times,to-w.start,false);
   for(let j=lo;j<hi;j++)include(v,w.values[j*STRIDE+4]);if(full)w.range=v;combine(r,v);
  }return r;
 }
 prints(from:number,to:number,limit:number):RawPrint[]{
  const out:RawPrint[]=[];if(to<=from||limit<=0)return out;this.prepareRange(from,to);
  const first=Math.max(0,upper(this.bounds,from,n=>n)-1);
  for(let i=first;i<this.windows.length;i++){
   const w=this.windows[i];if(w.start>=to||out.length>=limit)break;if(w.end<=from)continue;
   const lo=indexAt(w.times,from-w.start,false),hi=indexAt(w.times,to-w.start,false);
   for(let j=lo;j<hi&&out.length<limit;j++){
    const seq=w.buys+w.sells+j+1,k=j*STRIDE,quantity=w.values[k],notional=w.values[k+1],raw=w.values[k+4],signed=w.owners[j],actor=Math.abs(signed)-1;
    out.push({id:`${this.spec.id}:fill:${seq}`,time:this.epoch+w.start+w.times[j],seq,side:signed>0?'buy':'sell',quantity,notional,price:notional/quantity,markPrice:raw,npcId:`${this.spec.id}:npc:${actor}`,role:roles[this.agents[actor].role],source:'npc',...(w.storyReacts[j]&&this.storyAt(w.start+w.times[j])?{studioNewsId:this.storyAt(w.start+w.times[j])!.id}:{}),...(this.spec.theme?{theme:this.spec.theme,...(w.wave&&signed>0&&this.agents[actor].role===2?{wave:true}:{})}:{}),raw});
   }
  }return out;
 }
 /** Shared crowd account state at the requested simulated time, independent of
  * the player's projected private tape. Replays only actual retained fills. */
 participants(at:number):NPC[]{
  const t=Math.floor(Math.min(this.end,at));if(t>=this.born)this.windowAt(t);
  if(this.participantMemo?.tick===t&&this.participantMemo.bus===this.spec.newsBus)return this.participantMemo.value;
  const a=this.agents.map(p=>({realized:0,lastSide:null as 'buy'|'sell'|null,lastMark:null as number|null,cash:p.initialCash,tokens:p.initialTokens,cost:p.initialCost,buys:0,sells:0,last:null as number|null,next:this.born}));
  for(const w of this.windows){if(w.start>t)break;const n=indexAt(w.times,t-w.start);for(let i=0;i<n;i++){
   const id=Math.abs(w.owners[i])-1,b=a[id],quantity=w.values[i*STRIDE],notional=w.values[i*STRIDE+1];
   if(w.owners[i]>0){b.cash=Math.max(0,b.cash-notional);b.tokens+=quantity;b.cost+=notional;b.buys++}
   else{const removed=b.tokens>0?b.cost*quantity/b.tokens:0;b.realized+=notional-removed;b.cost=Math.max(0,b.cost*(1-quantity/b.tokens));b.tokens=Math.max(0,b.tokens-quantity);b.cash+=notional;b.sells++}b.last=w.start+w.times[i];b.next=b.last+w.cooldown[i];b.lastSide=w.owners[i]>0?'buy':'sell';b.lastMark=w.values[i*STRIDE+4];
  }}
  const received=this.spec.newsBus?.receivedThrough(this.born,this.end,t);
  const contextual=received?.some(p=>p.contextual);
  const awareNews=received?.map(p=>({id:p.id,time:this.epoch+Math.max(this.born,p.createdTick)}));
  const observed=this.enhanced?this.state(t):undefined,story=observed?this.storyAt(t+1):undefined;
  const value:NPC[]=a.map((b,i)=>{const p=this.agents[i],last=b.last,role=p.role;
   const expertise=this.enhanced?(p.expertise??(p.expertise=npcExpertise(this.spec.h,i))):undefined;
   let analysis:NPCAnalysis|undefined,psychology:NPCPsychology|undefined;
   if(observed&&expertise){
    const wealth=b.cash+b.tokens*observed.price,exposure=wealth>EPS?b.tokens*observed.price/wealth:0,basis=b.tokens>EPS?b.cost/b.tokens:observed.price,change=basis>EPS?clamp(Math.log(observed.price/basis),-3,3):0;
    const evidence=readEvidence(this.spec,expertise,story,t,observed.y,this.initialY,observed.topPct,exposure,change,b.realized,p.capital,p.risk);
    analysis=explainEvidence(evidence,this.epoch+t);
    if(this.stressModel){const recent=b.lastMark&&b.lastMark>0?clamp(Math.log(observed.price/b.lastMark),-.5,.5):0,trades=b.buys+b.sells;
     psychology=explainMood(readMood(p,evidence,story,t,trades,recent,change,b.realized,p.capital,story?.coinId===this.spec.id),trades)}

   }
   return {...(this.modern?{profile:{...crowdProfiles[p.style],risk:Math.round(p.risk*100),...(expertise?{expertise}:{})},memory:{lastSide:b.lastSide,lastMark:b.lastMark,trades:b.buys+b.sells,...(this.enhanced?{realized:b.realized}:{})}}:{}),...(analysis?{analysis}:{}),...(psychology?{psychology}:{}),...(contextual?{interests:npcInterests(this.spec.h,i)}:{}),...(awareNews?.length?{awareNews}:{}),id:`${this.spec.id}:npc:${i}`,name:(this.spec.theme?cnActorNames:actorNames)[role]+(i<roles.length?'':` ${Math.floor(i/roles.length)+1}`),role:roles[role],...(this.spec.theme?{theme:this.spec.theme}:{}),avatarSeed:mix(this.spec.h+i*19),sharePct:100*b.tokens/this.spec.supply,cash:b.cash,tokens:b.tokens,costBasis:b.cost,buys:b.buys,sells:b.sells,lastTradeTime:last===null?null:last+this.epoch,state:last!==null&&t<b.next?'cooldown':b.tokens>EPS?'holding':'watching',initialCash:p.initialCash,initialTokens:p.initialTokens};});
  this.participantMemo={tick:t,bus:this.spec.newsBus,value};return value;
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
  for(const {flow,when} of sorted){if(!Number.isFinite(flow.factor)||flow.factor<=0)continue;const next=factor*flow.factor;if(!Number.isFinite(next)||next<((flow.model==='crowd-4'||flow.model==='crowd-5')?MIN_PERSONAL_FACTOR:1e-10)||next>((flow.model==='crowd-4'||flow.model==='crowd-5')?MAX_PERSONAL_FACTOR:1e10))continue;
   const base=tape.state(when);total+=(base.volume-baseVolume)*factor;const before=factor;factor=next;baseVolume=base.volume;
   if(!flow.anchor){total+=flow.notional;if(flow.side==='buy')buys++;else sells++}
   this.records.push({flow,when,factor,before,volume:total,baseVolume,buys,sells,seq:10_000_000+this.records.length});
  }
 }
 visibleEnd(at:number){const r=this.records[upper(this.records,at,x=>x.when)-1];return Math.min(at,Math.max(this.tape.end,r?.when??this.tape.end))}
 state(at:number):TapeState{
  const b=this.tape.state(at);b.time=Math.floor(at);if(!this.records.length)return b;
  const r=this.records[upper(this.records,Math.floor(at),x=>x.when)-1];if(!r)return b;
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
