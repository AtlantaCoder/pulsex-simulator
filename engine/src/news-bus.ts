import {STUDIO_NEWS_DURATION,type StudioEvent} from './studio';

/** The shared event log lives inside one private MarketEngine. No copied per-agent
 * mailboxes or per-pool world history. Binary search limits reads to relevant time. */
function upper(posts:readonly StudioEvent[],tick:number){let lo=0,hi=posts.length;while(lo<hi){const m=(lo+hi)>>>1;if(posts[m].createdTick<=tick)lo=m+1;else hi=m}return lo}
export class NewsBus {
 readonly posts:readonly StudioEvent[];
 constructor(posts:readonly StudioEvent[]=[]){this.posts=posts.filter(p=>p.broadcast===true).sort((a,b)=>a.createdTick-b.createdTick)}
 latestReaction(tick:number):StudioEvent|undefined {
  const post=this.posts[upper(this.posts,tick-1)-1];
  return post&&tick<=post.createdTick+STUDIO_NEWS_DURATION?post:undefined;
 }
 /** All posts received by a living participant, including retained headlines
  * delivered on entry. Earlier, retired rosters never hear future posts. */
 receivedThrough(born:number,end:number,tick:number):readonly StudioEvent[]{
  if(tick<born)return [];
  return this.posts.slice(0,upper(this.posts,Math.min(end,tick)));
 }
}
export const EMPTY_NEWS_BUS=new NewsBus();
