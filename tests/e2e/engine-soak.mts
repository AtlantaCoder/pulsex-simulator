/** Optional independent snapshot invariant soak. Run: node --expose-gc --import tsx tests/e2e/engine-soak.mts */
import assert from 'node:assert/strict';
import {writeFileSync,mkdirSync} from 'node:fs';
import {createMarket} from '../../engine/src/index';
const sim=createMarket('qa-week-observation-04',{count:1000});
const times:number[]=[];let inspected=0,hmin=Infinity;const start=performance.now();global.gc?.();
const initialHeap=process.memoryUsage().heapUsed;
for(let hour=0;hour<24*7;hour++){
 const clock=performance.now();sim.seek(hour*3600);const s=sim.snapshot();times.push(performance.now()-clock);const ids=new Set<string>();
 for(const c of s.coins){assert(!ids.has(c.id));ids.add(c.id);assert(Number.isInteger(c.holders)&&c.holders>=0);hmin=Math.min(c.holders,hmin);
  for(const n of [c.price,c.marketCap,c.volume,c.liquidity,c.risk,c.changePct,...c.sparkline])assert(Number.isFinite(n));inspected++;}
 for(const n of s.news){assert(n.fictional&&n.time<=s.time);for(const id of n.coinIds)assert(sim.detail(id)?.coin)}
 const focus=s.coins[hour%s.coins.length];const d=sim.detail(focus.id);assert(d&&new Set(d.events.map(v=>v.id)).size===d.events.length);
}
global.gc?.();const retainedHeapDelta=process.memoryUsage().heapUsed-initialHeap;times.sort((a,b)=>a-b);
const data={node:process.version,coins:1000,snapshots:168,spacing:'hourly snapshots of a simulated week, accelerated (not seven elapsed days)',checkedCoinRows:inspected,minimumHolders:hmin,elapsedMs:Math.round(performance.now()-start),p50SnapshotMs:+times[84].toFixed(2),p95SnapshotMs:+times[159].toFixed(2),maxSnapshotMs:+times[167].toFixed(2),retainedHeapDeltaBytes:retainedHeapDelta};
mkdirSync('docs/qa',{recursive:true});writeFileSync('docs/qa/week-soak.json',JSON.stringify(data,null,2)+'\n');console.log(data);
