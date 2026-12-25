/** Independent time/capacity benchmark. Run with node --expose-gc --import tsx tests/e2e/market-realism-soak.mts */
import assert from 'node:assert/strict';
import {writeFileSync,mkdirSync} from 'node:fs';
import {arch,cpus} from 'node:os';
import {createMarket} from '../../engine/src/index';
const seed='pulsex-lab-01';
const describe=(a:number[])=>{
 const s=[...a].sort((a,b)=>a-b);return{n:s.length,p50:+s[Math.floor(s.length*.5)].toFixed(4),p95:+s[Math.floor(s.length*.95)].toFixed(4),p99:+s[Math.floor(s.length*.99)].toFixed(4),max:+s.at(-1)!.toFixed(4)};
};
const check=(c:ReturnType<ReturnType<typeof createMarket>['snapshot']>['coins'][number],time:number)=>{
 assert(c.listedAt<=c.marketTime&&c.marketTime<=time);assert(c.price>0&&c.supply>0&&c.baseReserve>0&&c.quoteReserve>0&&c.volume>=0&&c.volume5m>=0);
 assert(c.holders>=0&&Number.isInteger(c.holders)&&Number.isInteger(c.buys5m)&&c.buys5m>=0&&Number.isInteger(c.sells5m)&&c.sells5m>=0);
 assert(Number.isFinite(c.price+c.marketCap+c.liquidity+c.volume+c.volume5m+c.supply+c.baseReserve+c.quoteReserve+c.risk+c.changePct));
 assert(Math.abs(c.marketCap-c.supply*c.price)<=.011&&Math.abs(c.liquidity-2*c.quoteReserve)<=.011);
 assert(c.sparkline.every(p=>Number.isFinite(p)&&p>0));
};
const output:Record<string,unknown>={release:'1.2',seed,node:process.version,arch:arch(),cpu:cpus()[0]?.model,method:'Accelerated deterministic game-only simulations. Not real venue observations and not mobile FPS.'};
for(const count of [120,1000]){
 const engine=createMarket(seed,{count}),times:number[]=[],changes:number[]=[],changes5:number[]=[],heap:number[]=[],chartTimes:number[]=[];
 const lives=new Map<string,{start:number;max:number;peak:number;draw:number;window:number[]}>();
 let last:ReturnType<typeof engine.snapshot>|undefined,compared=0,wick=0,zeroV=0,sampled=0,coinsChecked=0;
 global.gc?.();const before=process.memoryUsage().heapUsed,t0=performance.now();
 for(let t=0;t<=900;t++){
  const ts=performance.now(),snap=engine.seek(t).snapshot();if(t>=10)times.push(performance.now()-ts);
  assert(snap.coins.length===count&&new Set(snap.coins.map(c=>c.id)).size===count);
  for(let i=0;i<snap.coins.length;i++){
   const c=snap.coins[i];check(c,snap.time);coinsChecked++;
   if(!lives.has(c.id))lives.set(c.id,{start:c.price,max:c.price,peak:c.price,draw:0,window:[]});
   const life=lives.get(c.id)!;life.max=Math.max(life.max,c.price);life.peak=Math.max(life.peak,c.price);life.draw=Math.max(life.draw,1-c.price/life.peak);
   if(count===120){
    const a=last?.coins[i];if(a?.id===c.id){changes.push(100*Math.abs(c.price/a.price-1));compared++}
    life.window.push(c.price);if(life.window.length>5)changes5.push(100*Math.abs(c.price/life.window.shift()!-1));
    if(t>0&&t%15===0&&i%7===0){const bar=engine.candles(c.id,'1S',1)[0];sampled++;if(bar.high>Math.max(bar.open,bar.close)+1e-10||bar.low<Math.min(bar.open,bar.close)-1e-10)wick++;if(bar.volume===0)zeroV++;}
   }
   if(t>0&&t%60===0&&i===29){const a=performance.now();const bar=engine.candles(c.id,'30S',60).at(-1);chartTimes.push(performance.now()-a);assert(bar?.close===c.price);}
  }
  last=snap;
  if(t%150===0){global.gc?.();heap.push(+(process.memoryUsage().heapUsed/2**20).toFixed(2))}
 }
 global.gc?.();
 const row:Record<string,unknown>={count,windowSeconds:900,snapshots:901,checkedCoinRows:coinsChecked,wallMs:Math.round(performance.now()-t0),snapshotMs:describe(times),chart30s60BarsMs:describe(chartTimes),postGcHeapMiB:heap,retainedHeapDeltaMiB:+((process.memoryUsage().heapUsed-before)/2**20).toFixed(2)};
 if(count===120)Object.assign(row,{tokensEverSeen:lives.size,successiveQuotes:compared,absoluteOneSecondPriceChangePct:describe(changes),absoluteFiveSecondPriceChangePct:describe(changes5),maxRunupFromFirstObservedPricePct:Math.max(...[...lives.values()].map(x=>100*(x.max/x.start-1))),maxPeakToLaterTroughPct:Math.max(...[...lives.values()].map(x=>100*x.draw)),tokensWith10xFromFirstSeen:[...lives.values()].filter(x=>x.max/x.start>=10).length,tokensWith50PctDrawdown:[...lives.values()].filter(x=>x.draw>=.5).length,sampled1sBars:sampled,barsWithAnyWick:wick,barsWithZeroVolume:zeroV});
 output[count]=row;console.log(JSON.stringify({[count]:row}));
}
const engine=createMarket('qa-week-observation-04',{count:1000}),weekly:number[]=[];let weekRows=0;global.gc?.();const m0=process.memoryUsage().heapUsed,start=performance.now();
for(let hour=0;hour<24*7;hour++){
 const a=performance.now();const s=engine.seek(hour*3600).snapshot();weekly.push(performance.now()-a);
 for(const coin of s.coins){check(coin,s.time);weekRows++}
 for(const n of s.news){assert(n.fictional&&n.time<=s.time);for(const id of n.coinIds)assert(engine.detail(id)?.coin)}
 const focus=s.coins[hour%s.coins.length],d=engine.detail(focus.id);assert(d&&new Set(d.events.map(v=>v.id)).size===d.events.length);
}
global.gc?.();
output.week={simulatedSeconds:7*86400,spacingSeconds:3600,snapshots:weekly.length,checkedCoinRows:weekRows,snapshotMs:describe(weekly),wallMs:Math.round(performance.now()-start),retainedHeapDeltaMiB:+((process.memoryUsage().heapUsed-m0)/2**20).toFixed(2)};
mkdirSync('docs/qa',{recursive:true});writeFileSync('docs/qa/market-realism-soak.json',JSON.stringify(output,null,2)+'\n');console.log(JSON.stringify(output.week));
