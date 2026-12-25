import {SCENARIOS, TIMEFRAMES, type Scenario, type MarketModel,type SimFailure,type MarketOptions, type MarketSnapshot, type Coin, type CoinDetail, type MarketEvent, type MarketEvent as E, type Activity, type News, type Investigation, type Timeframe, type Candle, type MarketPrint, type PlayerMarketFlow} from './types';
import {names,adjectives,nouns,colors,stories,seasonalFiction,sources,captions,actorNames,acts,patterns,scenarioDescriptions,sig,cnMemeNames,cnActorNames,cnStories,cnSources,cnWaveLabel,cnCoolingLabel,studioCaptions,failureCaptions} from './content';
import {hash,mix,publicLane,activeLaunches,launchCount,launchAt,npcLaunchIdentity,isNpcLaunchId,NPC_LAUNCH_MAX_LIFE,NPC_LAUNCH_INTERVAL,NPC_LAUNCH_ACTIVE_BOUND,NPC_LAUNCH_FAMILY_SIZE,type NpcLaunchIdentity} from './world-identity';
import {classifyStudioTopic,classifyStudioContext} from './studio-context';
import {creatorIndex,creatorOrdinals,familyAt,launchMetadata,launchProfile} from './npc-launches';
export {canPublishAt,isNpcLaunchId,npcLaunchIdentity} from './world-identity';
export {classifyStudioTopic,classifyStudioContext} from './studio-context';
import {NewsBus,EMPTY_NEWS_BUS,tokenTimeline} from './news-bus';
import {CausalTape,TapeView,NPC_ROSTER_SIZE,LEGACY_NPC_ROSTER_SIZE} from './causal-market';
import {initialStudioState,isStudioState,StudioError,STUDIO_NEWS_DURATION,STUDIO_LIFETIME_TICKS,studioEventDuration,type StudioCoin,type StudioEvent,type StudioTheme,type StudioContext,type StudioState} from './studio';
export * from './studio';
export {NPC_ROSTER_SIZE,LEGACY_NPC_ROSTER_SIZE} from './causal-market';
export * from './types';
export {translateEngineText,scenarioDescriptions} from './content';
export const DEFAULT_SEED='pulse-observatory';
export const EPOCH=1773849600; // fictional observation epoch, seconds UTC
export const MAX_TICK=2147483647;
const seconds:Record<Timeframe,number>={'1S':1,'5S':5,'15S':15,'30S':30,'1M':60,'5M':300,'15M':900,'1H':3600,'4H':14400,'1D':86400};
const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v));
const finiteInt=(v:number,min:number,max:number)=>Number.isFinite(v)?clamp(Math.floor(v),min,max):min;
const round=(v:number,p=100)=>Math.round(v*p)/p;
const mod=(n:number,d:number)=>((n%d)+d)%d;
const u=(v:number)=>mix(v)/4294967296;
interface Spec {npcBirth?:NpcLaunchIdentity;npcLaunch?:{key:number;ordinal:number;family:number;rosterSize:number};npcDescription?:string;model:MarketModel;id:string;lane:number;gen:number;group:number;born:number;period:number;storyTime:number;event:number;correction:number;h:number;name:string;ticker:string;scenario:Scenario;
 studio?:StudioCoin;studioQuote?:number;studioPosts?:StudioEvent[];topic?:StudioTheme;context?:StudioContext;storyContext?:StudioContext;newsBus?:NewsBus;theme?:'cn';themeName?:string;demandWave?:boolean;waveStart?:number;waveEnd?:number;base:number;supply:number;liq:number;attention:number;community:number;auto:number;control:number;dev:number;category:number;story:number;weights:number[];anomaly:boolean;phase:number;eventId:string;end:number;caseMemo?:Investigation;sparkMemo?:{bucket:number;values:number[]};tape?:CausalTape;view?:TapeView;viewVersion?:number}
function latestMarketTime(t:number){return EPOCH+Math.floor(t)}
function sentiment(t:number,phase:number){return .5+.23*Math.sin(t/773+phase)+.17*Math.sin(t/3769+phase*1.6)+.07*Math.sin(t/74+phase*.6)}
function rangeLimit<T>(cache:Map<string,T>,cap:number){while(cache.size>cap){const k=cache.keys().next().value as string|undefined;if(k===undefined)break;cache.delete(k)}}
export class MarketEngine {
 readonly seed:string;readonly count:number;readonly scenario?:Scenario;readonly model:MarketModel;readonly rosterSize:number;
 private clock=0; private key:number;private token:string;private phase:number;
 readonly npcLaunches:boolean;private studioKey='';private newsBus:NewsBus=EMPTY_NEWS_BUS;private studioCoins=new Map<string,Spec>();private studioPosts=new Map<string,StudioEvent>();private launchPosts=new Map<string,StudioEvent>();private postLists=new Map<string,StudioEvent[]>();
 private flowVersion=0;private playerFlow=new Map<string,PlayerMarketFlow[]>();
 private specCache=new Map<string,Spec>();private tapeCache=new Map<string,Spec>();private candleCache=new Map<string,Candle>();private snapCache:MarketSnapshot|null=null;private snapRevision=0;
 constructor(seed:string,opts:MarketOptions={}){
  this.model=opts.model==='crowd-2'||opts.model==='crowd-3'||opts.model==='crowd-4'?opts.model:'crowd-5';this.rosterSize=this.model==='crowd-2'?LEGACY_NPC_ROSTER_SIZE:NPC_ROSTER_SIZE;
  this.npcLaunches=opts.npcLaunches===true&&this.model==='crowd-5';
  this.seed=String(seed??DEFAULT_SEED).slice(0,128)||DEFAULT_SEED;this.key=hash(this.seed);this.token=this.key.toString(36);
  this.phase=u(this.key)*6.28;this.count=finiteInt(opts.count??120,1,1000);this.scenario=SCENARIOS.includes(opts.scenario as Scenario)?opts.scenario:undefined;
 }
 get tick(){return this.clock}
 hasLiveTicker(ticker:string){const name=ticker.toUpperCase();for(let i=0;i<this.count;i++)if(this.spec(i,this.generation(i)).ticker.toUpperCase()===name)return true;
  return (this.npcLaunches&&activeLaunches(this.key,this.tick).some(b=>launchProfile(this.key,b).ticker===name))||[...this.studioCoins.values()].some(s=>s.born<=this.tick&&this.tick<=s.end&&s.ticker.toUpperCase()===name)}

 step(n=1){return this.seek(this.clock+finiteInt(n,0,MAX_TICK))}
 seek(tick:number){const t=finiteInt(tick,0,MAX_TICK);if(t!==this.clock){this.clock=t;this.snapCache=null;this.snapRevision++}return this}
 /** Install only the active viewer's saved context. Public engines remain empty.
  * A shared bounded bus supplies the NPCs in this one world, not external users.
  * Earlier unaffected windows and dormant historical listings are retained. */
 setStudio(value:StudioState=initialStudioState()){
  if(!isStudioState(value))throw new StudioError('INVALID');
  const owned=value.coins.filter(c=>c.seed===this.seed),validTarget=(p:{seed:string;coinId:string})=>p.seed===this.seed&&(p.coinId.startsWith('sc-')||(isNpcLaunchId(p.coinId)?this.npcLaunches:parseInt(p.coinId.split('-')[2],36)<this.count));
  const posts=value.posts.filter(validTarget),attention=(value.attention??[]).filter(a=>validTarget(a)&&(this.model==='crowd-5'||a.strength===undefined&&a.duration===undefined&&(this.model==='crowd-4'||a.kind!=='dump')));
  const key=JSON.stringify([owned,posts,attention]);if(this.studioKey===key)return this;
  const previousBus=this.newsBus.posts,previous=this.studioPosts,previousLaunches=this.launchPosts,oldCoins=this.studioCoins,changed=new Map<string,StudioEvent[]>(),broad:StudioEvent[]=[];
  this.postLists=new Map();this.studioPosts=new Map();this.launchPosts=new Map();this.studioCoins=new Map();
  const topicFor=(id:string):StudioTheme=>{
   const c=owned.find(x=>x.id===id);if(c)return authoredTopic(c,this.model);
   const birth=this.npcLaunches?npcLaunchIdentity(this.seed,id):null;if(birth)return launchProfile(this.key,birth).topic;
   const fields=id.split('-'),lane=parseInt(fields[2],36),gen=parseInt(fields[3],36)-1;
   return lane>=0&&lane<this.count&&Number.isFinite(gen)?this.spec(lane,gen).topic??'classic':'classic';
  };
  const contextFor=(id:string):StudioContext=>{
   const c=owned.find(x=>x.id===id);if(c)return authoredContext(c);
   const birth=this.npcLaunches?npcLaunchIdentity(this.seed,id):null;if(birth){const f=familyAt(this.key,birth.family,birth.born);return {topic:f.topic,labels:[f.name]}}
   const fields=id.split('-'),lane=parseInt(fields[2],36),gen=parseInt(fields[3],36)-1;
   return lane>=0&&lane<this.count&&Number.isFinite(gen)?this.spec(lane,gen).context??{topic:'classic',labels:[]}:{topic:'classic',labels:[]};
  };
  const appendEvent=(post:StudioEvent)=>{const a=this.postLists.get(post.coinId)??[];a.push(post);this.postLists.set(post.coinId,a);this.studioPosts.set(post.id,post)};
  // Launch announcements are derived directly from an immutable coin creation,
  // not fabricated authored posts. The private 40-post quota is untouched.
  for(const c of owned)if(c.broadcastLaunch){
   const event:StudioEvent={id:'launch:'+c.id,seed:c.seed,requestId:c.requestId,createdTick:c.createdTick,coinId:c.id,title:c.name+' · Studio',body:c.description,kind:'report',broadcast:true,...(c.contextual?{contextual:true as const,topic:authoredTopic(c,this.model),...((this.model==='crowd-4'||this.model==='crowd-5')?{context:authoredContext(c)}:{})}:{})};
   this.launchPosts.set(event.id,event);this.postLists.set(c.id,[event])
  }
  for(const p of posts){
   const detected=p.contextual?classifyStudioTopic(p.title+' '+p.body,this.model):'classic',topic=detected==='classic'?topicFor(p.coinId):detected;
   const context=(this.model==='crowd-4'||this.model==='crowd-5')&&p.contextual?classifyStudioContext(p.title+' '+p.body):undefined;
   appendEvent({...p,...(p.contextual?{topic,...(context?{context:{...context,topic}}:{})}:{})})
  }
  for(const a of attention)appendEvent({...a,kind:'report',broadcast:true,contextual:true,topic:topicFor(a.coinId),...((this.model==='crowd-4'||this.model==='crowd-5')?{context:contextFor(a.coinId)}:{}),scenarioKind:a.kind==='dump'?'risk-wave':'interest-wave',title:a.kind==='dump'?studioCaptions.riskTitle:studioCaptions.interestTitle,body:a.kind==='dump'?studioCaptions.riskBody:studioCaptions.interestBody});
  for(const list of this.postLists.values())list.sort((a,b)=>a.createdTick-b.createdTick);
  this.newsBus=new NewsBus([...this.launchPosts.values(),...this.studioPosts.values()]);
  const changedAt=(p:StudioEvent)=>{const a=changed.get(p.coinId)??[];a.push(p);changed.set(p.coinId,a);if(p.broadcast)broad.push(p)};
  for(const p of previous.values())if(JSON.stringify(p)!==JSON.stringify(this.studioPosts.get(p.id)))changedAt(p);
  for(const p of this.studioPosts.values())if(JSON.stringify(p)!==JSON.stringify(previous.get(p.id)))changedAt(p);
  for(const p of previousLaunches.values())if(JSON.stringify(p)!==JSON.stringify(this.launchPosts.get(p.id)))changedAt(p);
  for(const p of this.launchPosts.values())if(JSON.stringify(p)!==JSON.stringify(previousLaunches.get(p.id)))changedAt(p);
  // Usually an append merely adds an ID. If an equivalent set of archived
  // events is installed in a different same-tick order, its winner changes.
  // Invalidate the affected future just as for a new receipt, including warm tapes.
  const priorOrder=new Map(previousBus.map((p,i)=>[p.id,i]));let group=-1,highest=-1;
  for(const p of this.newsBus.posts){
   if(p.createdTick!==group){group=p.createdTick;highest=-1}
   const rank=priorOrder.get(p.id);if(rank===undefined)continue;
   if(rank<highest)changedAt(p);else highest=rank;
  }
  broad.sort((a,b)=>a.createdTick-b.createdTick);
  for(const events of changed.values())events.sort((a,b)=>a.createdTick-b.createdTick);
  // Only inspect changes that can cross this listing's lifetime. In a burst,
  // the first qualifying publication is the sole relevant invalidation boundary.
  const earliestFor=(events:readonly StudioEvent[]|undefined,s:Spec)=>{
   if(!events?.length)return Infinity;
   let lo=0,hi=events.length;while(lo<hi){const m=(lo+hi)>>>1;if(events[m].createdTick<s.born-300)lo=m+1;else hi=m}
   for(let i=lo;i<events.length&&events[i].createdTick<s.end;i++){const p=events[i];if(p.createdTick+studioEventDuration(p)>=s.born)return Math.max(s.born,p.createdTick+1)}
   return Infinity;
  };
  const update=(s:Spec)=>{
   const earliest=Math.min(earliestFor(broad,s),earliestFor(changed.get(s.id),s));
   s.studioPosts=this.postLists.get(s.id);s.newsBus=this.newsBus;
   if(earliest!==Infinity){
    if(s.tape&&!s.tape.invalidateFrom(earliest)){s.tape=undefined;this.tapeCache.delete(s.id)}
    s.view=undefined;s.sparkMemo=undefined;s.caseMemo=undefined;
   }
  };
  const existing=new Set([...this.specCache.values(),...this.tapeCache.values()]);
  for(const s of existing)if(!s.studio)update(s);
  for(const c of owned){
   const old=oldCoins.get(c.id);if(old&&JSON.stringify(old.studio)===JSON.stringify(c)){update(old);this.studioCoins.set(c.id,old)}
   else {this.tapeCache.delete(c.id);this.studioCoins.set(c.id,this.authoredSpec({...c}))}
  }
  for(const id of oldCoins.keys())if(!this.studioCoins.has(id))this.tapeCache.delete(id);
  this.studioKey=key;this.snapCache=null;this.snapRevision++;this.candleCache.clear();return this;
 }
 private authoredSpec(c:StudioCoin):Spec{
  const h=hash(this.seed+':'+c.id),born=c.createdTick;
  // Custom listings last a simulation week. The record remains accessible
  // afterward, including opening time, immutable ID, private orders and history.
  const period=STUDIO_LIFETIME_TICKS,seed=String(c.id),scenario:Scenario=SCENARIOS[hash(seed+':life')%SCENARIOS.length];
  return {model:this.model,studio:c,studioPosts:this.postLists.get(c.id),newsBus:this.newsBus,topic:authoredTopic(c,this.model),...((this.model==='crowd-4'||this.model==='crowd-5')?{context:authoredContext(c)}:{}),id:c.id,lane:-1,gen:0,group:-1,born,period,storyTime:born,event:born+Math.floor(period*.34),correction:born+Math.floor(period*.54),end:born+period-1,h,name:c.name,ticker:c.ticker,scenario,...(c.theme==='cn'?{theme:'cn',themeName:c.name}:{}),base:.05,supply:1_000_000,studioQuote:this.model==='crowd-5'?1500+8500*u(h+8243)**2.5:10_000,liq:.55,attention:.35+.50*u(h+291),community:.15+.75*u(h+307),auto:.12+.60*u(h+11),control:.12+.7*u(h+91),dev:.02+.20*u(h+72),category:0,story:0,weights:Array.from({length:9},(_,i)=>.2+.65*u(h+i*1091)),anomaly:false,phase:u(h+5)*6.28,eventId:'launch:'+c.id};
 }
 private deliveryAt(tick:number){
  const base=this.count+[...this.studioCoins.values()].filter(s=>s.born<=tick&&tick<=s.end).length,extra=this.npcLaunches?activeLaunches(this.key,tick):[];
  return {scope:'sandbox' as const,at:latestMarketTime(tick),pools:base+extra.length,recipients:base*this.rosterSize+extra.reduce((n,b)=>n+b.rosterSize,0)};
 }
 private postNews(p:StudioEvent):News{
  const launch=p.id.startsWith('launch:')?this.studioCoins.get(p.coinId):undefined;
  if(launch)return this.newsFor(launch);
  const trail=[{time:latestMarketTime(p.createdTick),label:studioCaptions.published}];
  if(this.tick>=p.createdTick+studioEventDuration(p))trail.push({time:latestMarketTime(p.createdTick+studioEventDuration(p)),label:studioCaptions.cooled});
  // All canonical lanes contain exactly one live listing at every tick.
  // Each listing is instantiated with the same deterministic funded roster.
  return {id:p.id,...(p.contextual?{topic:p.topic??'classic'}:{}),...(p.context?{context:p.context}:{}),...(p.scenarioKind?{scenarioKind:p.scenarioKind,...(p.strength?{scenarioStrength:p.strength}:{}),...(p.duration!==undefined?{scenarioDuration:p.duration}:{})}:{}),...(p.broadcast?{delivery:this.deliveryAt(p.createdTick)}:{}),time:latestMarketTime(p.createdTick),title:p.title,body:p.body,author:studioCaptions.author,creator:'player',studioKind:p.kind,avatarSeed:hash(p.id),views:0,comments:0,reposts:0,credibility:p.kind==='report'?'corroborated':p.kind==='debunk'?'corrected':'unverified',coinIds:[p.coinId],trail,replies:[],fictional:true};
 }
 private visiblePosts(s:Spec){return (this.postLists.get(s.id)??[]).filter(p=>!p.id.startsWith('launch:')&&p.createdTick>=s.born&&p.createdTick<=this.tick&&p.createdTick<=s.end)}
 private feedPosts(s:Spec){return [...this.launchPosts.values(),...this.studioPosts.values()].filter(p=>p.id!==s.eventId&&p.createdTick<=Math.min(this.tick,s.end))}

 /** Per-account fictional flow only; no public/shared mutation and no real network. */
 setPlayerFlow(flows:readonly PlayerMarketFlow[]=[]){
  this.playerFlow.clear();for(const f of flows){if(!f||f.model!==this.model||typeof f.coinId!=='string'||!Number.isFinite(f.time)||!Number.isFinite(f.factor)||f.factor<=0)continue;const list=this.playerFlow.get(f.coinId)??[];list.push(f);this.playerFlow.set(f.coinId,list)}
  this.flowVersion++;this.snapCache=null;this.snapRevision++;this.candleCache.clear();return this;
 }
 private tape(s:Spec){if(!s.tape)s.tape=new CausalTape(s,EPOCH,this.phase);this.tapeCache.delete(s.id);this.tapeCache.set(s.id,s);while(this.tapeCache.size>this.count+64+(this.npcLaunches?NPC_LAUNCH_ACTIVE_BOUND:0)){const id=this.tapeCache.keys().next().value as string|undefined;if(id===undefined)break;const retired=this.tapeCache.get(id)!;retired.tape=undefined;retired.view=undefined;retired.sparkMemo=undefined;this.tapeCache.delete(id)}if(!s.view||s.viewVersion!==this.flowVersion){s.view=new TapeView(s.tape,this.playerFlow.get(s.id));s.viewVersion=this.flowVersion;s.sparkMemo=undefined}return s.view}
 private groupInfo(lane:number){return publicLane(this.key,lane)}
 private generation(lane:number,at=this.tick){const g=this.groupInfo(lane);return Math.floor((at+g.phase-g.delay)/g.period)}
 private spec(lane:number,gen:number):Spec{
  const g=this.groupInfo(lane),futureTheme=gen>=1&&(g.group===0&&gen===1||mix(this.key+g.group*17041+gen*97711)%6===1),existingTheme=gen===0&&g.group>=20&&(g.group===24||g.group===31||mix(this.key+g.group*2191)%8===1);
  // The creative label is additive, not a renaming or secondary quote pool.
  // Canonical listing ID, original name and ticker remain unchanged for every
  // prior position, receipt, note, watchlist, and replay across the upgrade.
  const theme=futureTheme||existingTheme?'cn' as const:undefined;
  const cacheKey=lane+':'+gen;const cached=this.specCache.get(cacheKey);if(cached){this.specCache.delete(cacheKey);this.specCache.set(cacheKey,cached);return cached}
  const h=mix(this.key+Math.imul(lane+1,0x1e35a7bd)+Math.imul(gen+31,0x27d4eb2d));
  const common=mix(this.key+g.group*17041+gen*97711);const b=g.period*gen-g.phase, born=b+g.delay;
  const n=names[lane%names.length];const newName=lane<names.length&&gen===0?n[0]:adjectives[(lane+gen*33+mix(common))>>>0 &31]+' '+nouns[((Math.floor(lane/32)+mix(common+2)+lane%3)>>>0)&31];
  const newTicker=lane<names.length&&gen===0?n[1]:(newName.split(' ').map(w=>w.slice(0,2)).join('')+(lane+1).toString(36)+(gen>0?gen.toString(36):'')).toUpperCase();
  const id='px-'+this.token+'-'+lane.toString(36)+'-'+(gen+1).toString(36);
  const cn=cnMemeNames[(h+lane)%cnMemeNames.length],demandWave=!!theme&&(g.group===0&&gen===1||u(common+219)<.55),waveStart=born+Math.max(3,Math.floor(Math.min(90,g.period*.22))),waveEnd=Math.min(born+g.period-1,waveStart+Math.max(8,Math.floor(Math.min(65,g.period*.28))));
  const anomaly=mod(lane+gen*3,11)<6;
  const scene=this.scenario??SCENARIOS[(lane+mix(this.key+gen*13)%9)%9];
  const w=Array.from({length:9},(_,i)=>.12+.85*u(h+i*1091));
  const category=(lane+Math.abs(gen))%patterns.length;
  const source=anomaly&&category===5&&lane%3!==0?this.spec(lane-lane%3,gen):null;
  if(anomaly&&[2,3,7,8].includes(category)){w[8]*=2.2;w[7]*=1.5}
  if(anomaly&&[0,6].includes(category))w[2]*=2;
  const spec:Spec={model:this.model,id,lane,gen,group:g.group,born,period:g.period,storyTime:b,event:born+Math.floor(g.period*.34),correction:born+Math.floor(g.period*.54),end:born+g.period-1,h,name:source?source.name+' Echo':newName,ticker:source?source.ticker+'X':newTicker,scenario:scene,...(theme?{theme,themeName:cn[0],demandWave,waveStart,waveEnd}:{}),
   base:.02+u(h+76)**3*10,supply:Math.max(500,22000*Math.exp((u(h+4)-.5)*7.1+Math.max(0,u(h+136820)-.75)*5.5)/(.02+u(h+76)**3*10)),liq:.15+.8*u(h+51),attention:.2+.76*u(h+291),community:u(h+307),auto:.1+.72*u(h+11),control:.12+.75*u(h+91),dev:.02+.25*u(h+72),category,story:common%stories.length,weights:w,anomaly,phase:u(h+5)*6.28,eventId:'news-'+this.token+'-'+g.group.toString(36)+'-'+(gen+1).toString(36)};
  spec.topic=theme==='cn'?'cn':classifyStudioTopic(spec.name,this.model);
  if(this.model==='crowd-4'||this.model==='crowd-5'){const context=classifyStudioContext(spec.name);spec.context={topic:spec.topic,labels:context.labels}}
  spec.studioPosts=this.postLists.get(id);spec.newsBus=this.newsBus;this.specCache.set(cacheKey,spec);rangeLimit(this.specCache,Math.max(32,this.count*4)+(this.npcLaunches?192:0));return spec;
 }
 private npcSpec(b:NpcLaunchIdentity):Spec{
  const cacheKey='nx:'+b.ordinal,cached=this.specCache.get(cacheKey);
  if(cached){this.specCache.delete(cacheKey);this.specCache.set(cacheKey,cached);return cached}
  const p=launchProfile(this.key,b),h=p.h,f=familyAt(this.key,b.family,b.born),price=.00008+.024*u(h+21)**4,capital=800+13000*u(h+841)**2;
  const category=mix(h+19)%patterns.length,anomaly=p.scenario==='fraud'||(mix(h+13)%6===0);
  const spec:Spec={npcBirth:b,npcLaunch:{key:this.key,ordinal:b.ordinal,family:b.family,rosterSize:b.rosterSize},npcDescription:p.description,model:this.model,id:b.id,lane:-2,gen:b.ordinal,group:b.family,born:b.born,period:b.period,storyTime:f.born,event:b.born+Math.max(1,Math.floor(b.period*.34)),correction:b.born+Math.max(2,Math.floor(b.period*.54)),end:b.born+b.period-1,h,name:p.name,ticker:p.ticker,scenario:this.scenario??p.scenario,base:price,supply:capital/price,liq:.15+.73*u(h+51),attention:p.attention,community:p.community,auto:.1+.70*u(h+11),control:.12+.7*u(h+91),dev:.02+.2*u(h+72),category,story:0,weights:Array.from({length:9},(_,i)=>.15+.8*u(h+i*1091)),anomaly,phase:u(h+5)*6.28,eventId:f.id,topic:p.topic,context:{topic:p.topic,labels:[f.name]},studioPosts:this.postLists.get(b.id),newsBus:this.newsBus};
  this.specCache.set(cacheKey,spec);rangeLimit(this.specCache,Math.max(32,this.count*4)+192);return spec;
 }
 /** Archive metadata is reproducible and never evicted with the tape cache. */
 private registryPage(options:{retired?:boolean;query?:string;sort?:'newest'|'oldest'},offset:number,limit:number):{total:number;births:NpcLaunchIdentity[]}{
  if(!this.npcLaunches)return {total:0,births:[]};
  const total=launchCount(this.key,this.tick),active=activeLaunches(this.key,this.tick),live=new Set(active.map(b=>b.ordinal)),oldest=options.sort==='oldest';
  const normalize=(value:string)=>value.normalize('NFKC').toLocaleLowerCase().trim().replace(/\s+/gu,' '),query=normalize(options.query??'').slice(0,100);
  if(query){
   const exact=npcLaunchIdentity(this.seed,query);
   if(exact&&exact.ordinal<total&&(!options.retired||!live.has(exact.ordinal)))return {total:1,births:offset===0&&limit?[exact]:[]};
   // Generated tickers carry the sequence and names carry sequence+1.
   // Confirm the entire reconstructed field before accepting an old match.
   const ticker=/^[a-z]{2}([0-9a-z]{1,6})$/.exec(query),name=/ ([0-9a-z]{1,6})$/.exec(query);
   const guesses=[...(ticker?[parseInt(ticker[1],36)]:[]),...(name?[parseInt(name[1],36)-1]:[])];
   for(const i of guesses)if(i>=0&&i<total&&(!options.retired||!live.has(i))){
    const b=launchAt(this.key,i),p=launchProfile(this.key,b);
    if(normalize(p.name)===query||normalize(p.ticker)===query)return {total:1,births:offset===0&&limit?[b]:[]};
   }
   // Free-text search is bounded to the recent launch feed; exact ID and
   // unfiltered pagination retain access across the entire historical world.
   const found:NpcLaunchIdentity[]=[];
   for(let i=total-1;i>=Math.max(0,total-5000);i--){
    if(options.retired&&live.has(i))continue;
    const b=launchAt(this.key,i),p=launchProfile(this.key,b);
    const f=familyAt(this.key,b.family,b.born);if(normalize(p.name+' '+p.ticker+' '+b.id+' '+f.nameRu).includes(query))found.push(b);
   }
   if(oldest)found.reverse();return {total:found.length,births:found.slice(offset,offset+limit)};
  }
  if(!options.retired){
   const births:NpcLaunchIdentity[]=[];for(let j=offset;j<Math.min(total,offset+limit);j++)births.push(launchAt(this.key,oldest?j:total-1-j));return {total,births};
  }
  // Only the most recent lifetime window can contain live gaps. Every
  // earlier sequence is retired, so large offsets jump arithmetically.
  const safe=Math.max(0,total-Math.ceil(NPC_LAUNCH_MAX_LIFE/NPC_LAUNCH_INTERVAL)-2),tail:number[]=[];
  for(let i=safe;i<total;i++)if(!live.has(i))tail.push(i);
  const count=safe+tail.length,births:NpcLaunchIdentity[]=[];
  for(let j=offset;j<Math.min(count,offset+limit);j++){const rank=oldest?j:count-1-j;births.push(launchAt(this.key,rank<safe?rank:tail[rank-safe]))}
  return {total:count,births};
 }
 npcRegistry(limit=20,offset=0,options:{retired?:boolean;query?:string;sort?:'newest'|'oldest'}={}):Coin[]{
  return this.registryPage(options,finiteInt(offset,0,MAX_TICK),finiteInt(limit,1,200)).births.map(b=>this.facts(this.npcSpec(b)));
 }
 npcRegistryCount(options:{retired?:boolean;query?:string;sort?:'newest'|'oldest'}={}){return this.registryPage(options,0,0).total}
 creatorHistory(id:string,limit=20):Coin[]{
  const index=this.npcLaunches?creatorIndex(this.key,id):null;if(index===null)return [];
  return creatorOrdinals(this.key,index,this.tick,finiteInt(limit,1,200)).map(i=>this.facts(this.npcSpec(launchAt(this.key,i))));
 }
 private lookup(id:string):Spec|null{
  const custom=this.studioCoins.get(id);if(custom)return custom.born<=this.tick?custom:null;
  if(this.npcLaunches&&isNpcLaunchId(id)){const b=npcLaunchIdentity(this.seed,id);return b&&b.born<=this.tick?this.npcSpec(b):null}
  const m=/^px-([0-9a-z]+)-([0-9a-z]{1,3})-([0-9a-z]{1,8})$/.exec(id);
  if(!m||m[1]!==this.token)return null;const lane=parseInt(m[2],36),gen=parseInt(m[3],36)-1;
  if(lane>=this.count||gen< -1||gen>this.generation(lane))return null;
  const s=this.spec(lane,gen);return s.id===id?s:null;
 }
 private failureAt(s:Spec,at:number):SimFailure|undefined{
  if(this.model==='crowd-2')return undefined;
  const t=Math.min(at,s.end),liquidity=s.scenario==='fraud'||s.anomaly&&s.category===0;
  let kind:SimFailure['kind'],warning:number,resolved:number,explanation:string;
  if(liquidity){kind='liquidity-loss';warning=s.event;resolved=s.correction;explanation=failureCaptions.liquidity}
  else if(s.scenario==='abandoned'){kind='abandoned';warning=s.born+Math.floor(s.period*.55);resolved=s.born+Math.floor(s.period*.72);explanation=failureCaptions.abandoned}
  else if(s.scenario==='panic'){kind='confidence-collapse';warning=s.event;resolved=s.correction;explanation=failureCaptions.confidence}
  else return undefined;
  if(t<warning)return undefined;return {kind,phase:t>=resolved?'resolved':'warning',time:latestMarketTime(t>=resolved?resolved:warning),explanation};
 }
 private facts(s:Spec,at=this.tick):Coin{
  const view=this.tape(s),t=clamp(view.visibleEnd(at),s.born,MAX_TICK),age=Math.min(t,s.end)-s.born,state=view.state(t),past10=view.state(t-10),past5=view.state(t-300),pastHour=view.state(t-3600);
  const historyStep=Math.max(1,Math.floor(Math.min(300,s.period*.25)/13));
  const bucket=Math.floor(t/historyStep)*historyStep;
  if(s.sparkMemo?.bucket!==bucket){const values=Array.from({length:13},(_,i)=>view.state(Math.max(s.born-1,bucket-(12-i)*historyStep)).price);s.sparkMemo={bucket,values}}
  const sparkline=[...s.sparkMemo.values,state.price];
  const changePct=round((state.price/past5.price-1)*100);
  const half=Math.min(s.period*.3,540), migr=Math.min(s.period*.68,4400);
  const stage=age<half?'new':age<migr?'final':'migrated';
  const conc=round(clamp(state.topPct,0,100)),dev=round(clamp(state.devPct,0,conc)),bot=round(clamp(state.botPct,0,100));
  const liqLoss=s.anomaly&&s.category===0&&t>=s.correction?.08:s.scenario==='fraud'&&age/s.period>.54?.22:1;
  const sigs:string[]=[];if(conc>58)sigs.push(sig.concentration);if(bot>42)sigs.push(sig.bots);
  if(s.anomaly&&t>=s.event&&!sigs.includes(patterns[s.category][3]))sigs.push(patterns[s.category][3]);
  if(s.anomaly&&t>=s.correction&&!sigs.includes(patterns[s.category][2]))sigs.push(patterns[s.category][2]);
  const risk=Math.round(clamp(8+concentratedRisk(conc)+bot*.29+(s.anomaly&&t>=s.event?19:0)+(liqLoss<.5?17:0),3,98));
  const failure=this.failureAt(s,t),population=this.model!=='crowd-2'?view.tape.activeActors(at):undefined;
  const own=this.visiblePosts(s),context=own.find(p=>p.contextual),timeline=this.postLists.get(s.id),wave=timeline&&(this.model==='crowd-2'||this.model==='crowd-3'||at<=s.end)?tokenTimeline(timeline).active(at):undefined;
  return {id:s.id,name:s.name,ticker:s.ticker,...(s.context?{context:s.context}:{}),...(population?{npcCount:s.npcBirth?.rosterSize??this.rosterSize,npcActive10s:population.active10s,npcActive60s:population.active60s}:{}),...(failure?{failure}:{}),...(s.studio?.contextual||context?{topic:s.topic??'classic'}:{}),...(wave?{interestWave:{id:wave.id,startsAt:latestMarketTime(wave.createdTick),endsAt:latestMarketTime(wave.createdTick+studioEventDuration(wave)),...(wave.strength?{strength:wave.strength}:{}),...(wave.duration!==undefined?{duration:wave.duration}:{}),...(wave.scenarioKind==='risk-wave'?{kind:'dump' as const}:{})}}:{}),...(s.npcBirth?{creator:'npc' as const,launch:launchMetadata(this.key,s.npcBirth,at),lifecycle:at>s.end?'retired' as const:'active' as const,description:s.npcDescription,studioTheme:s.topic,topic:s.topic}:{}),...(s.studio?{creator:'player' as const,description:s.studio.description,studioTheme:s.studio.theme,...(s.studio.broadcastLaunch&&at>=s.born&&at<s.born+STUDIO_NEWS_DURATION?{featuredLaunch:true as const}:{})}:{}),avatarSeed:s.h,color:colors[s.h%colors.length],stage,...(s.theme?{theme:s.theme,themeName:s.themeName,waveActive:!!s.demandWave&&t>=s.waveStart!&&t<s.waveEnd!}:{}),listedAt:latestMarketTime(s.born),listedUntil:latestMarketTime(s.end),
   price:state.price,marketCap:s.supply*state.price,liquidity:2*state.y,volume:Math.max(0,state.volume-pastHour.volume),supply:s.supply,baseReserve:state.x,quoteReserve:state.y,
   buys5m:state.buys-past5.buys,sells5m:state.sells-past5.sells,volume5m:state.buys+state.sells===past5.buys+past5.sells?0:Math.max(0,state.volume-past5.volume),buys10s:state.buys-past10.buys,sells10s:state.sells-past10.sells,volume10s:state.buys+state.sells===past10.buys+past10.sells?0:Math.max(0,state.volume-past10.volume),marketTime:latestMarketTime(at),lastTradeTime:latestMarketTime(state.last),
   holders:Math.max(1,state.holders),
   changePct,devPct:dev,topPct:conc,botPct:bot,risk,signals:sigs,sparkline,newsIds:[s.eventId,...own.map(p=>p.id)]};
 }
 private storyText(s:Spec):readonly [string,string]{
  if(s.theme)return cnStories[s.story%cnStories.length];
  if(this.model==='crowd-5'){
   const key=mix(this.key+s.group*17041+s.gen*97711+1927);
   if(key%3!==0)return seasonalFiction[mix(key+71)%seasonalFiction.length];
  }
  return stories[s.story];
 }
 private newsFor(s:Spec):News{
  if(s.npcBirth){
   const f=familyAt(this.key,s.npcBirth.family,this.tick),age=Math.max(0,this.tick-f.born),first=launchAt(this.key,s.npcBirth.family*NPC_LAUNCH_FAMILY_SIZE);
   return {id:f.id,topic:f.topic,context:{topic:f.topic,labels:[f.name]},creator:'npc',time:latestMarketTime(f.born),title:f.name+' · SIM trend',body:'A fictional community is exploring '+f.name+'. Independent in-game creators release original tokens; shared attention can fade.',author:launchMetadata(this.key,first,first.born).creatorName,avatarSeed:f.h,views:0,comments:0,reposts:0,credibility:'unverified',coinIds:f.members,trail:[{time:latestMarketTime(f.born),label:captions.origin},...(age>=36?[{time:latestMarketTime(f.born+36),label:captions.relay}]:[])],replies:[],fictional:true};
  }
  if(s.studio)return {id:s.eventId,...(s.context?{context:s.context}:{}),...(s.studio.contextual?{topic:s.topic??'classic'}:{}),...(s.studio.broadcastLaunch?{delivery:this.deliveryAt(s.born)}:{}),time:latestMarketTime(s.born),title:s.studio.name+' · Studio',body:s.studio.description,author:studioCaptions.author,creator:'player',studioKind:'report',avatarSeed:s.h,views:0,comments:0,reposts:0,credibility:'corroborated',coinIds:[s.id],trail:[{time:latestMarketTime(s.born),label:captions.open}],replies:[],fictional:true};
  const now=Math.min(this.tick,s.end),age=Math.max(0,now-s.storyTime);
  const groupHead=s.group*3, linked: string[]=[];let disputed=false;
  for(let i=0;i<3&&groupHead+i<this.count;i++){const c=this.spec(groupHead+i,s.gen);if(c.born<=this.tick){linked.push(c.id);if(c.anomaly&&c.category===4&&this.tick>=c.correction)disputed=true}}
  const story=this.storyText(s),common=mix(this.key+s.group*17041+s.gen*97711),cred=age>s.period*.54?(s.story===4||s.story===8||disputed?'corrected':'corroborated'):'unverified';
  const head=this.spec(groupHead,s.gen);
  const trail=[{time:latestMarketTime(s.storyTime),label:captions.origin},{time:latestMarketTime(s.storyTime+Math.max(3,Math.floor(s.period*.15))),label:captions.relay},{time:latestMarketTime(s.storyTime+Math.floor(s.period*.54)),label:captions.check},...(head.demandWave?[{time:latestMarketTime(head.waveStart!),label:cnWaveLabel},{time:latestMarketTime(head.waveEnd!),label:cnCoolingLabel}]:[])].filter(x=>x.time<=latestMarketTime(now)).sort((a,b)=>a.time-b.time);
  const views=Math.max(1,Math.round((1-Math.exp(-age/(s.period*.32)))*(1600+common%78000)));
  const replies=captions.replies.slice(0,Math.min(3,Math.floor(age/13))).map((text,i)=>({author:(s.theme?cnActorNames:actorNames)[(s.group+i+1)%actorNames.length],text}));
  return {id:s.eventId,...(this.model==='crowd-5'?{context:s.storyContext??(s.storyContext=classifyStudioContext(story[0]+' '+story[1]))}:{}),time:latestMarketTime(s.storyTime),title:story[0],body:story[1],author:s.theme?cnSources[common%cnSources.length]:sources[common%sources.length],...(s.theme?{theme:s.theme}:{}),avatarSeed:common,views,comments:Math.max(replies.length,Math.floor(views*.009)),reposts:Math.floor(views*.061),credibility:cred,coinIds:linked,trail,replies,fictional:true};
 }
 newsById(id:string):News|null{
  const p=this.studioPosts.get(id);if(p){const target=this.lookup(p.coinId);return target&&target.born<=p.createdTick&&p.createdTick<=this.tick&&p.createdTick<=target.end?this.postNews(p):null}
  if(id.startsWith('launch:')){const c=this.lookup(id.slice(7));return c?.studio?this.newsFor(c):null}
  if(this.npcLaunches){
   const launch=/^nx-news-([0-9a-z]{1,7})-([0-9a-z]{1,6})$/.exec(id);
   if(launch&&launch[1]===this.token){const family=parseInt(launch[2],36),ordinal=family*NPC_LAUNCH_FAMILY_SIZE;if(launch[2]===family.toString(36)&&ordinal<launchCount(this.key,this.tick))return this.newsFor(this.npcSpec(launchAt(this.key,ordinal)))}
  }
  const match=/^news-([0-9a-z]+)-([0-9a-z]{1,3})-([0-9a-z]{1,8})$/.exec(id);
  if(!match||match[1]!==this.token)return null;
  const lane=parseInt(match[2],36)*3, gen=parseInt(match[3],36)-1;
  if(lane>=this.count||gen< -1||gen>this.generation(lane)+1)return null;
  const s=this.spec(lane,gen);
  return s.eventId===id&&s.storyTime<=this.tick?this.newsFor(s):null;
 }
 private eventsFor(s:Spec,broad=false):MarketEvent[]{
  const ev=(t:number,kind:E['kind'],label:string,newsId?:string):E=>({id:s.id+':'+kind+':'+t,time:latestMarketTime(t),kind,label,...newsId?{newsId}:{}});
  const failure=this.failureAt(s,s.end),warning=failure?this.failureAt(s,failure.time-EPOCH-1):undefined;
  return [...(warning?[ev(warning.time-EPOCH,'signal',warning.explanation)]:[]),...(failure?[ev(failure.time-EPOCH,'resolution',failure.explanation)]:[]),ev(s.storyTime,'news',s.npcBirth?familyAt(this.key,s.npcBirth.family,this.tick).name+' · SIM trend':s.studio?s.name+' · Studio':this.storyText(s)[0],s.eventId),ev(s.born,'stage',captions.open),ev(s.born+Math.floor(s.period*.18),'signal',captions.attention),
   ...(s.demandWave?[ev(s.waveStart!,'signal',cnWaveLabel,s.eventId),ev(s.waveEnd!,'signal',cnCoolingLabel,s.eventId)]:[]),...(s.anomaly?[ev(s.event,'signal',patterns[s.category][3]),ev(s.correction,'resolution',patterns[s.category][2])]:[]),ev(s.correction+1,'news',scenarioDescriptions[s.scenario],s.eventId),
   ev(s.born+Math.floor(Math.min(s.period*.68,4400)),'stage',captions.migrate),ev(s.born+Math.floor(s.period*.88),'signal',captions.late),...(broad?this.feedPosts(s).filter(p=>p.broadcast||p.coinId===s.id):this.visiblePosts(s)).map(p=>({...ev(Math.max(s.born,p.createdTick),'news',p.title,p.id),id:p.id+':event'}))]
   .filter(e=>e.time<=latestMarketTime(Math.min(this.tick,s.end))).sort((a,b)=>a.time-b.time);
 }
 private caseFor(s:Spec):Investigation|null{
  if(!s.anomaly||this.tick<s.correction)return null;if(s.caseMemo)return s.caseMemo;const pat=patterns[s.category];const correct=s.h%4;
  const distractors=Array.from(new Set(patterns.map(p=>p[2]).filter(x=>x!==pat[2]&&x!==pat[3])));
  const alternatives=Array.from({length:3},(_,i)=>distractors[(i+s.h)%distractors.length]);alternatives.splice(correct,0,pat[2]);
  return s.caseMemo={id:'case:'+s.id,coinId:s.id,title:pat[1],time:latestMarketTime(s.correction),options:alternatives,signals:[pat[2],pat[3]],explanation:pat[4],timeline:this.eventsFor(s).filter(e=>e.time<=latestMarketTime(s.correction)),kind:pat[0]};
 }
 private *snapshotSteps():Generator<void,MarketSnapshot,void>{
  const coins:Coin[]=[], news:News[]=[],saved=new Set<string>(),cases:Investigation[]=[];
  for(let i=0;i<this.count;i++){const gen=this.generation(i),s=this.spec(i,gen);coins.push(this.facts(s));
   if(!saved.has(s.eventId)){saved.add(s.eventId);news.push(this.newsFor(s))}
   // A story can appear before its first linked coin; the list grows as NPC creations occur.
   if(i%3===0){const next=this.spec(i,gen+1);if(next.storyTime<=this.tick&&!saved.has(next.eventId)){saved.add(next.eventId);news.push(this.newsFor(next))}}
   // Include the most recently resolved case per lane, including completions before observation.
   const cs=this.tick>=s.correction?s:gen>=0?this.spec(i,gen-1):null;
   if(cs){const c=this.caseFor(cs);if(c)cases.push(c)}
   yield;
  }
  for(const s of this.studioCoins.values())if(s.born<=this.tick){if(this.tick<=s.end)coins.push(this.facts(s));news.push(this.newsFor(s));yield}
  const extra=this.npcLaunches?activeLaunches(this.key,this.tick):[];
  for(const birth of extra){const s=this.npcSpec(birth);coins.push(this.facts(s));if(!saved.has(s.eventId)){saved.add(s.eventId);news.push(this.newsFor(s))}
   const c=this.caseFor(s);if(c)cases.push(c);yield;
  }
  const totalLaunches=this.npcLaunches?launchCount(this.key,this.tick):0;
  // Retired coins and older scenarios remain queryable. The feed carries a
  // bounded recent history rather than materializing every past listing.
  if(this.npcLaunches)for(let ordinal=Math.floor((totalLaunches-1)/NPC_LAUNCH_FAMILY_SIZE),n=0;ordinal>=0&&n<16;ordinal--,n++){
   const s=this.npcSpec(launchAt(this.key,ordinal*NPC_LAUNCH_FAMILY_SIZE));
   if(!saved.has(s.eventId)){saved.add(s.eventId);news.push(this.newsFor(s))}
  }
  for(const p of this.studioPosts.values()){const n=this.newsById(p.id);if(n)news.push(n)}
  news.sort((a,b)=>b.time-a.time||(a.id<b.id?-1:a.id>b.id?1:0));cases.sort((a,b)=>b.time-a.time||(a.id<b.id?-1:a.id>b.id?1:0));
  const launchTotal=extra.reduce((n,b)=>n+b.rosterSize,0),canonicalTotal=(coins.length-extra.length)*this.rosterSize;
  const npcPopulation=this.model!=='crowd-2'?{...((this.npcLaunches)?{canonicalTotal,launchTotal}:{}),total:canonicalTotal+launchTotal,perPool:this.rosterSize,active10s:coins.reduce((n,c)=>n+(c.npcActive10s??0),0),active60s:coins.reduce((n,c)=>n+(c.npcActive60s??0),0)}:undefined;
  return {...(this.npcLaunches?{npcLaunches:{total:totalLaunches,active:extra.length,retired:totalLaunches-extra.length,last60s:totalLaunches-launchCount(this.key,this.tick-60)}}:{}),...(npcPopulation?{npcPopulation}:{}),seed:this.seed,tick:this.tick,time:latestMarketTime(this.tick),sentiment:Math.round(100*sentiment(this.tick,this.phase)),coins,news:news.slice(0,180),cases:cases.slice(0,150)};
 }
 snapshot():MarketSnapshot{
  if(this.snapCache)return this.snapCache;
  const work=this.snapshotSteps();
  for(let result=work.next();;result=work.next())if(result.done)return this.snapCache=result.value;
 }
 /** Build the exact same real snapshot in cooperative slices at browser startup.
  * If time or private context changes during a yield, discard partial assembly
  * and use the new revision. No partial data or synthetic quotes are published. */
 async prime():Promise<MarketSnapshot>{
  while(!this.snapCache){
   const revision=this.snapRevision,work=this.snapshotSteps();let deadline=performance.now()+10;
   for(let result=work.next();;result=work.next()){
    if(result.done){if(revision===this.snapRevision)return this.snapCache??(this.snapCache=result.value);break}
    if(performance.now()>=deadline){
     await new Promise<void>(resolve=>setTimeout(resolve,0));
     if(revision!==this.snapRevision||this.snapCache)break;
     deadline=performance.now()+10;
    }
   }
  }
  return this.snapCache;
 }
 coin(id:string):Coin|null{const s=this.lookup(id);return s?this.facts(s):null}
 detail(id:string):CoinDetail|null{
  const s=this.lookup(id);if(!s)return null;const view=this.tape(s),at=view.visibleEnd(this.tick),coin=this.facts(s);
  const resident=view.tape.participants(Math.min(at,s.end));
  const participants=s.npcBirth?resident.map((p,i)=>i===3?{...p,name:launchMetadata(this.key,s.npcBirth!,this.tick).creatorName}:p):resident;
  const fills=view.recent(at,120).reverse();
  const first=view.prints(s.born,s.born+1,1)[0];const latest=fills.slice(0,32);
  if(first&&!latest.some(f=>f.id===first.id))latest.push(first);
  const activity:Activity[]=latest.map(f=>{const idx=participants.findIndex(p=>p.id===f.npcId);return {id:f.id,time:f.time,npcId:f.npcId,action:idx>=0?acts[idx%acts.length]:'Player',volume:f.notional,side:f.side,quantity:f.quantity,price:f.price,markPrice:f.markPrice,source:f.source}});
  const inv=this.caseFor(s);
  return {coin,events:this.eventsFor(s,true),participants,activity,fills,news:[this.newsFor(s),...this.feedPosts(s).map(p=>this.postNews(p))],cases:inv?[inv]:[],developer:participants[3]};
 }
 investigationKind(caseId:string):string|null{
  const s=typeof caseId==='string'&&caseId.startsWith('case:')?this.lookup(caseId.slice(5)):null;return s&&s.anomaly&&this.tick>=s.correction?patterns[s.category][0]:null;
 }
 grade(caseId:string,optionIndex:number):{correct:boolean;explanation:string}|null{
  if(typeof caseId!=='string'||!caseId.startsWith('case:')||!Number.isInteger(optionIndex)||optionIndex<0||optionIndex>=4)return null;
  const s=this.lookup(caseId.slice(5));if(!s||!s.anomaly||this.tick<s.correction)return null;
  return {correct:optionIndex===s.h%4,explanation:patterns[s.category][4]};
 }
 /** Ascending true prints in UTC second interval [from,to), hard bounded. */
 fills(id:string,from:number,to:number,limit=5000):MarketPrint[]{
  const s=this.lookup(id);if(!s||!Number.isFinite(from)||!Number.isFinite(to))return [];
  const view=this.tape(s),a=Math.max(s.born,Math.ceil(from-EPOCH)),b=Math.min(view.visibleEnd(this.tick)+1,Math.ceil(to-EPOCH));
  return view.prints(a,b,finiteInt(limit,1,50_000));
 }
 candles(id:string,frame:Timeframe,limit=120):Candle[]{
  const s=this.lookup(id);if(!s||!TIMEFRAMES.includes(frame))return [];
  const view=this.tape(s),width=seconds[frame],end=view.visibleEnd(this.tick),endAbs=latestMarketTime(end),maxbars=finiteInt(limit,1,500);
  const first=Math.max(Math.floor(latestMarketTime(s.born)/width)*width,Math.floor(endAbs/width)*width-(maxbars-1)*width),bars:Candle[]=[];
  for(let utc=first;utc<=endAbs;utc+=width){
   const key=s.id+':'+width+':'+utc;const cache=this.candleCache.get(key);
   const from=Math.max(s.born,utc-EPOCH),to=Math.min(end,utc+width-1-EPOCH);
   const sealed=to===utc+width-1-EPOCH;
   if(cache&&sealed){bars.push({...cache});continue}
   const previous=view.state(from-1),current=view.state(to),range=view.extrema(from,to+1);
   const close=current.price,open=range.first??close,high=Math.max(open,close,range.high),low=Math.min(open,close,range.low);
   const candle={time:utc,open,high,low,close,volume:current.buys+current.sells===previous.buys+previous.sells?0:Math.max(0,current.volume-previous.volume)};bars.push(candle);
   if(sealed)this.candleCache.set(key,{...candle});
  }
  rangeLimit(this.candleCache,2048);return bars;
 }

}
function authoredTopic(c:StudioCoin,model:MarketModel):StudioTheme{const detected=classifyStudioTopic(c.name+' '+c.description,model);return detected==='classic'?c.theme:detected}
function authoredContext(c:StudioCoin):StudioContext{const context=classifyStudioContext(c.name+' '+c.description);return {...context,topic:context.topic==='classic'?c.theme:context.topic}}

function concentratedRisk(pct:number){return Math.max(0,pct-38)*.7}
export function createMarket(seed=DEFAULT_SEED,options:MarketOptions={}){return new MarketEngine(seed,options)}

// Shared game-only virtual trading model.
export * from './trading';
