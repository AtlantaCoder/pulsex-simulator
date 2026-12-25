// Warm regular one-second market ticks vs deep-seek stress in studio-soak.
import {createMarket,initialStudioState,appendStudioCoin} from '../../engine/src/index.ts';
import {performance} from 'node:perf_hooks';
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const metrics=[];
for(const count of [120,1000]){
 const seed='pulsex-lab-01';let state=initialStudioState();for(let i=0;i<12;i++){
  const id='sc-00000000-0000-4000-8000-'+String(i+1).padStart(12,'0');state=appendStudioCoin(state,{name:'Sim character '+i,ticker:'SIM'+i,description:'Fictional research asset.',theme:'nature'},{seed,createdTick:0,id,requestId:'unit-'+i});
 }
 const e=createMarket(seed,{count}).setStudio(state),t0=performance.now();e.snapshot();const coldMs=performance.now()-t0,ms=[];
 for(let tick=1;tick<=90;tick++){const t=performance.now();const s=e.seek(tick).snapshot();assert.equal(s.coins.length,count+12);const chart=e.candles(state.coins[0].id,'1S',120);assert(chart.length>0&&chart.at(-1).close===e.coin(state.coins[0].id).price);ms.push(performance.now()-t)}
 ms.sort((a,b)=>a-b);metrics.push({baseCount:count,customCount:12,sampleTicks:90,virtualSecondsPerStep:1,coldSnapshotMs:+coldMs.toFixed(2),warmCombinedSnapshotAndCandlesMs:{p50:+ms[45].toFixed(2),p95:+ms[85].toFixed(2),max:+ms[89].toFixed(2)}});
}
const d=process.env.PULSE_QA_ARTIFACTS||'test-results/studio';await mkdir(d,{recursive:true});await writeFile(d+'/live-performance.json',JSON.stringify({seed:'pulsex-lab-01',node:process.version,metrics,method:'Node process; accelerated consecutive one-second market ticks. Not measured physical phone FPS, network latency or maximum simultaneous users.'},null,2)+'\n');console.log(JSON.stringify(metrics));
