import {studioEventDuration,type StudioEvent} from './studio';

/** The shared event log lives inside one private MarketEngine. No copied per-agent
 * mailboxes or per-pool world history. Binary search limits reads to relevant time. */
function upper(posts:readonly StudioEvent[],tick:number){let lo=0,hi=posts.length;while(lo<hi){const m=(lo+hi)>>>1;if(posts[m].createdTick<=tick)lo=m+1;else hi=m}return lo}
// The replay ledger is never collapsed. Only the derived causal index coalesces
// multiple same-token waves published on the same tick (last insertion wins).
export class TokenTimeline {
 readonly waves:StudioEvent[]=[];
 readonly other:StudioEvent[]=[];
 constructor(posts:readonly StudioEvent[]){
  for(const p of posts)if(p.scenarioKind){
   const last=this.waves.length-1;
   if(last>=0&&this.waves[last].createdTick===p.createdTick)this.waves[last]=p;else this.waves.push(p);
  }else this.other.push(p);
 }
 active(publishedThrough:number){
  const w=this.waves[upper(this.waves,publishedThrough)-1];
  return w&&publishedThrough<w.createdTick+studioEventDuration(w)?w:undefined;
 }
 forEachRange(from:number,until:number,visit:(p:StudioEvent,first:number,last:number)=>void){
  const waves=this.waves;
  for(let i=upper(waves,from-301);i<waves.length&&waves[i].createdTick<until-1;i++){
   const p=waves[i],first=Math.max(from,p.createdTick+1),last=Math.min(until-1,p.createdTick+studioEventDuration(p),waves[i+1]?.createdTick??Infinity);
   if(first<=last)visit(p,first,last);
  }
  for(const p of this.other){const first=Math.max(from,p.createdTick+1),last=Math.min(until-1,p.createdTick+studioEventDuration(p));if(first<=last)visit(p,first,last)}
 }
}
const localIndexes=new WeakMap<readonly StudioEvent[],TokenTimeline>();
export function tokenTimeline(posts:readonly StudioEvent[]){let index=localIndexes.get(posts);if(!index){index=new TokenTimeline(posts);localIndexes.set(posts,index)}return index}

export class NewsBus {
 readonly posts:readonly StudioEvent[];
 private readonly leaf:number;private readonly fallbackEnds:Float64Array;
 constructor(posts:readonly StudioEvent[]=[]){
  this.posts=posts.filter(p=>p.broadcast===true).sort((a,b)=>a.createdTick-b.createdTick);
  let size=1;while(size<this.posts.length)size*=2;this.leaf=size;
  this.fallbackEnds=new Float64Array(2*size).fill(-Infinity);
  const next=new Map<string,number>();
  for(let i=this.posts.length-1;i>=0;i--){
   const p=this.posts[i];
   // A previous configured long exercise may outlast an unrelated headline.
   // A newer wave for the same token supersedes it permanently.
   if(p.duration!==undefined)this.fallbackEnds[size+i]=Math.min(p.createdTick+studioEventDuration(p),p.scenarioKind?(next.get(p.coinId)??Infinity):Infinity);
   if(p.scenarioKind)next.set(p.coinId,p.createdTick);
  }
  for(let i=size-1;i>0;i--)this.fallbackEnds[i]=Math.max(this.fallbackEnds[i*2],this.fallbackEnds[i*2+1]);
 }
 latestReaction(tick:number):StudioEvent|undefined {
  const count=upper(this.posts,tick-1),post=this.posts[count-1];
  if(!post)return undefined;if(tick<=post.createdTick+studioEventDuration(post))return post;
  // Rightmost already-published configured event whose effective end covers
  // this tick. Range-max pruning avoids scanning a same-tick burst per fill.
  const seek=(node:number,lo:number,hi:number):number=>{
   if(lo>=count||this.fallbackEnds[node]<tick)return -1;
   if(hi-lo===1)return lo;const mid=(lo+hi)>>>1;
   const right=seek(node*2+1,mid,hi);return right>=0?right:seek(node*2,lo,mid);
  };
  return this.posts[seek(1,0,this.leaf)];
 }
 /** All posts received by a living participant, including retained headlines
  * delivered on entry. Earlier, retired rosters never hear future posts. */
 receivedThrough(born:number,end:number,tick:number):readonly StudioEvent[]{
  if(tick<born)return [];
  return this.posts.slice(0,upper(this.posts,Math.min(end,tick)));
 }
}
export const EMPTY_NEWS_BUS=new NewsBus();
