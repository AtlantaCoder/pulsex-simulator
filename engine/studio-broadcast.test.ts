import {describe,expect,it} from 'vitest';
import {appendStudioCoin,appendStudioPost,createMarket,EPOCH,initialStudioState,isStudioState,NPC_ROSTER_SIZE,type StudioState} from './src';
const count=9,seed='studio-broadcast-release',uuid=(i:number)=>'cd1b7b08-739b-455f-aba4-'+String(i).padStart(12,'0');
const coinId='sc-'+uuid(1),postId='sn-'+uuid(2),launch=45,tick=95;
const meta=(type:string,n:number,t:number)=>({id:type+'-'+uuid(n),requestId:uuid(n+100),seed,createdTick:t});
const mint=appendStudioCoin(initialStudioState(),{name:'Nebula Petals',ticker:'PETAL',description:'An imaginary drifting flower.',theme:'space'},meta('sc',1,launch));
const post={title:'Fictional pollen flash',body:'The imaginary garden reports a flash in its sky.',kind:'rumor' as const,coinId};
const branch=appendStudioPost(mint,post,meta('sn',2,tick));
const markets=()=>createMarket(seed,{count}).setStudio(mint);
describe('private simulation-wide news bus',()=>{
 it('delivers exactly once to every active fictional roster, immediately, without moving marks at publication',()=>{
  const warm=markets().seek(tick);const original=warm.snapshot();
  const pre=original.coins.map(c=>({id:c.id,rows:warm.fills(c.id,EPOCH+tick-8,EPOCH+tick+1)}));
  warm.setStudio(branch);
  expect(warm.newsById(postId)?.delivery).toEqual({scope:'sandbox',at:EPOCH+tick,pools:count+1,recipients:(count+1)*NPC_ROSTER_SIZE});
  const all=warm.snapshot().coins.flatMap(c=>warm.detail(c.id)!.participants);
  expect(new Set(all.map(a=>a.id)).size).toBe(all.length);expect(all.length).toBe((count+1)*NPC_ROSTER_SIZE);
  expect(all.every(a=>a.awareNews?.some(n=>n.id===postId&&n.time===EPOCH+tick))).toBe(true);
  for(const prev of pre)expect(warm.fills(prev.id,EPOCH+tick-8,EPOCH+tick+1)).toEqual(prev.rows);
  const old=warm.seek(tick-1);expect(old.newsById(postId)).toBeNull();expect(old.snapshot().coins.every(c=>old.detail(c.id)!.participants.every(a=>!a.awareNews?.some(n=>n.id===postId)))).toBe(true);
  const entrant=warm.seek(tick+300).snapshot().coins.find(c=>c.listedAt>EPOCH+tick)!;
  expect(entrant).toBeDefined();expect(warm.detail(entrant.id)!.participants.every(a=>a.awareNews?.some(n=>n.id===postId&&n.time===entrant.listedAt))).toBe(true);
  expect(warm.newsById(postId)?.delivery?.recipients).toBe(all.length);
 });
 it('warm checkpoint and cold private replay agree, including after clearing context and after seeking far ahead',()=>{
  const warm=markets().seek(tick);warm.snapshot();
  const cold=createMarket(seed,{count}).setStudio(branch);
  for(const t of [tick,tick+10,tick+100]){warm.setStudio(branch).seek(t);cold.seek(t);const s=warm.snapshot(),other=cold.snapshot();expect(s.coins).toEqual(other.coins);
   for(const c of s.coins){expect(warm.fills(c.id,EPOCH+t-40,EPOCH+t+1)).toEqual(cold.fills(c.id,EPOCH+t-40,EPOCH+t+1));expect(warm.detail(c.id)?.participants).toEqual(cold.detail(c.id)?.participants);}
  }
  warm.seek(tick+1000).snapshot();warm.setStudio(mint).seek(tick+20);const none=markets().seek(tick+20);
  expect(warm.snapshot()).toEqual(none.snapshot());expect(warm.newsById(postId)).toBeNull();
  warm.setStudio(branch);expect(warm.snapshot()).toEqual(cold.seek(tick+20).snapshot());
 });
 it('keeps old targeted receipts historical and leaves unrelated old curves unchanged',()=>{
  const legacy:StudioState={...branch,posts:branch.posts.map(p=>{const v={...p};delete v.broadcast;delete v.contextual;return v})};
  expect(isStudioState(legacy)).toBe(true);expect(appendStudioPost(legacy,post,meta('sn',2,tick))).toBe(legacy);
  const old=markets().setStudio(legacy).seek(tick+80),baseline=markets().seek(tick+80);
  expect(old.newsById(postId)?.delivery).toBeUndefined();
  for(const c of baseline.snapshot().coins.filter(c=>c.id!==coinId)){
   expect(old.fills(c.id,EPOCH+tick,EPOCH+tick+81)).toEqual(baseline.fills(c.id,EPOCH+tick,EPOCH+tick+81));
   expect(old.detail(c.id)?.participants).toEqual(baseline.detail(c.id)?.participants);
  }
  expect(isStudioState({...branch,posts:[{...branch.posts[0],broadcast:false}]})).toBe(false);
 });
});
