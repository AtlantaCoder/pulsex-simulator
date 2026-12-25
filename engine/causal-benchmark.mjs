import {createMarket} from './src/index.ts';
import {cpus,platform,arch} from 'node:os';
import {writeFileSync} from 'node:fs';

// Synthetic-only reproducible measurement of actual engine calls. No market API,
// no wall-clock trading, and no reuse of measured real token identifiers.
const perf=[];
for(const count of [120,1000]){
  const market=createMarket('market-v2-perf',{count}), times=[];
  let first=performance.now();market.snapshot();first=performance.now()-first;
  for(let tick=1;tick<=90;tick++){const start=performance.now();market.seek(tick).snapshot();times.push(performance.now()-start)}
  times.sort((a,b)=>a-b);global.gc?.();
  perf.push({count,firstMs:first,p50Ms:times[44],p95Ms:times[85],maxMs:times.at(-1),postGcHeapMiB:process.memoryUsage().heapUsed/2**20});
}
const stress=[];
for(const [seed,scenario,direction] of [['stress-viral','viral','up'],['stress-fraud','fraud','down']]){
  const market=createMarket(seed,{count:1000,scenario}), extrema=new Map();let value=0,example=null;
  for(let tick=0;tick<=3600;tick+=30)for(const coin of market.seek(tick).snapshot().coins){
    const old=extrema.get(coin.id)??coin.price,extreme=direction==='up'?Math.min(old,coin.price):Math.max(old,coin.price);
    extrema.set(coin.id,extreme);
    const pct=direction==='up'?(coin.price/extreme-1)*100:(1-coin.price/extreme)*100;
    if(pct>value){value=pct;example={coinId:coin.id,tick,pct,fromMark:extreme,toMark:coin.price}}
  }
  stress.push({seed,scenario,count:1000,fromTick:0,toTick:3600,sampleEverySeconds:30,metric:direction==='up'?'trough-to-peak percentage':'peak-to-trough drawdown percentage',example});
}
const result={source:'synthetic PulseX engine only',node:process.version,cpu:cpus()[0]?.model,platform:platform(),arch:arch(),sampleCount:90,benchmarkSeed:'market-v2-perf',perf,stress,limitations:'Non-isolated Node.js measurements, not real-device FPS or market observation. Stress cohorts are deliberately synthetic, not calibrated evidence of actual returns.'};
writeFileSync(new URL('./causal-benchmark-results.json',import.meta.url),JSON.stringify(result,null,2)+'\n');
process.stdout.write(JSON.stringify(result,null,2)+'\n');
