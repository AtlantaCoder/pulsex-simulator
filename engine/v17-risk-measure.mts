/** Independent four-snapshot synthetic resource sample; not a mobile/browser benchmark. */
import {performance} from 'node:perf_hooks';
import {createMarket} from './src/index.ts';
const mem=()=>{globalThis.gc?.();const m=process.memoryUsage();return {heapMiB:+(m.heapUsed/2**20).toFixed(2),arrayBufferMiB:+(m.arrayBuffers/2**20).toFixed(2),rssMiB:+(m.rss/2**20).toFixed(2)};};
const e=createMarket('audit-resource-boundary-v17',{count:120});
const observed=[];
for(const tick of [0,1,3,240]){
 const start=performance.now(),s=e.seek(tick).snapshot(),elapsed=performance.now()-start;
 const c=s.coins[0];const detail=e.detail(c.id)!;
 observed.push({tick,snapshotMs:+elapsed.toFixed(2),snapshotBytes:Buffer.byteLength(JSON.stringify(s)),detailBytes:Buffer.byteLength(JSON.stringify(detail)),npc:s.npcPopulation?.total,participants:detail.participants.length,...mem()});
}
console.log(JSON.stringify({scope:'independent small resource sample; Node CPU under concurrent workload, not mobile/browser benchmark',observed},null,2));
