import {createMarket,initialStudioState,appendStudioPost,EPOCH,NPC_ROSTER_SIZE} from './src/index.ts';
import {writeFileSync} from 'node:fs';
import {cpus} from 'node:os';
const runs=[];
for(const count of [120,1000]){
 const seed='pulsex-lab-01',at=88,e=createMarket(seed,{count}).seek(at);
 const start=performance.now(),before=e.snapshot(),warmMs=performance.now()-start;
 const chosen=before.coins[12]??before.coins[0];
 const post=appendStudioPost(initialStudioState(),{coinId:chosen.id,title:'A fictional garden dispatch',body:'Imaginary flower blossoms in this simulated world.',kind:'report'},{id:'sn-59d771ed-14ee-4341-b315-abcdef123456',seed,createdTick:at,requestId:'benchmark-dispatch'});
 const begin=performance.now();e.setStudio(post);const after=e.snapshot();const delivery=e.newsById(post.posts[0].id).delivery,deliveryMs=performance.now()-begin;
 const unchanged=before.coins.every((c,i)=>c.price===after.coins[i].price&&c.volume===after.coins[i].volume&&c.baseReserve===after.coins[i].baseReserve);
 const readStart=performance.now();const roster=e.detail(chosen.id).participants;const sampleAwareAll=roster.every(p=>p.awareNews?.[0]?.time===EPOCH+at),readMs=performance.now()-readStart;
 const ticks=[];let changed=0,allFinite=true;
 for(let t=at+1;t<=at+30;t++){const a=performance.now();const s=e.seek(t).snapshot();ticks.push(performance.now()-a);if(t===at+30)changed=s.coins.filter(c=>c.price!==after.coins.find(p=>p.id===c.id)?.price).length;allFinite&&=s.coins.every(c=>Number.isFinite(c.price+c.volume+c.liquidity)&&c.price>0)}
 ticks.sort((a,b)=>a-b);global.gc?.();const memory=process.memoryUsage();
 runs.push({count,warmMs,deliveryMs,delivery,unchanged,sampleRoster:NPC_ROSTER_SIZE,sampleAwareAll,readMs,p50Ms:ticks[14],p95Ms:ticks[28],changedAfter30s:changed,allFinite,heapMiB:memory.heapUsed/2**20,arrayBuffersMiB:memory.arrayBuffers/2**20});
}
const out={node:process.version,cpu:cpus()[0]?.model,scope:'In-memory fictional market; publication awareness and deterministic chart recalculation. Concurrent CPU load, not a mobile/network timing guarantee.',runs};
writeFileSync(new URL('./studio-broadcast-benchmark-results.json',import.meta.url),JSON.stringify(out,null,2)+'\n');console.log(JSON.stringify(out,null,2));
