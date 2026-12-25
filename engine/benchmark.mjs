// Re-run: node --expose-gc --import tsx engine/benchmark.mjs
import { performance } from 'node:perf_hooks';
import { arch, cpus } from 'node:os';
import { createMarket } from './src/index.ts';
function summarize(v){const a=[...v].sort((a,b)=>a-b);return{samples:a.length,p50Ms:+a[Math.floor(a.length*.5)].toFixed(3),p95Ms:+a[Math.min(a.length-1,Math.floor(a.length*.95))].toFixed(3),maxMs:+a.at(-1).toFixed(3)}}
function track(v,fn){const t=performance.now();fn();v.push(performance.now()-t)}
const results={environment:{node:process.version,arch:arch(),cpu:cpus()[0]?.model,worker:'single Node process; not a mobile or UI frame-rate measurement'},run:{}};
for(const count of [120,1000]){
 const world=createMarket('instrument-lab',{count});const snap=[],detail=[],chart=[],seek=[];for(let i=0;i<5;i++)world.seek(i).snapshot();
 for(let i=0;i<80;i++){
  const t=i*13+1;track(seek,()=>world.seek(t));let ss;track(snap,()=>ss=world.snapshot());const id=ss.coins[29].id;
  track(detail,()=>world.detail(id));track(chart,()=>world.candles(id,'1M',120));
 }
 results.run[count]={seek:summarize(seek),snapshot:summarize(snap),detail:summarize(detail),chart:summarize(chart)};
}
const sim=createMarket('endurance',{count:120});const t0=performance.now();
let frames=0;for(let tick=0;tick<7*86400;tick+=600){sim.seek(tick).snapshot();frames++}
results.endurance={sessionSpanSeconds:7*86400,strideSeconds:600,snapshots:frames,wallMs:+(performance.now()-t0).toFixed(2),method:'one sampled snapshot per 10 simulated minutes, not 7 wall-clock days'};
const heap=[];for(let i=0;i<6;i++){for(let j=0;j<90;j++){const s=sim.seek(605000+i*90+j).snapshot();sim.candles(s.coins[29].id,'15S',120)}globalThis.gc?.();heap.push(+(process.memoryUsage().heapUsed/2**20).toFixed(1))}
results.postGcHeapMiB=heap;results.heapNote='Six samples after 90 snapshot+chart reads each. Bounded caches; this is not proof of no leaks.';
console.log(JSON.stringify(results,null,2));
