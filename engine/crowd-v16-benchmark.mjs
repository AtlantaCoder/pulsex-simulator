import {createMarket,EPOCH,MAX_TICK,NPC_ROSTER_SIZE} from './src/index.ts';
import {writeFileSync} from 'node:fs';
import {performance} from 'node:perf_hooks';
import {cpus} from 'node:os';
const seed='pulsex-lab-01',count=120,q=(a,p)=>[...a].sort((x,y)=>x-y)[Math.floor((a.length-1)*p)];
const out={node:process.version,cpu:cpus()[0]?.model,scope:'Wholly fictional market, 120 live pools. Active counts measured from actual executed NPC fills, not UI labels. Node process timings under concurrent workload, not mobile FPS.',runs:[]};
for(const model of ['crowd-2','crowd-3']){
 const e=createMarket(seed,{count,model}),firstAt=performance.now(),initial=e.snapshot(),coldMs=performance.now()-firstAt;
 const snapshots=[],actors=new Set(),distinctByPool=new Map(),samples=[];
 let prints=0,buys=0,sells=0,activePoolSeconds=0,visiblePoolSeconds=0,checkedRows=0;
 for(let tick=1;tick<=90;tick++){
  const t=performance.now(),s=e.seek(tick).snapshot();snapshots.push(performance.now()-t);
  for(const c of s.coins){
   if(!Number.isFinite(c.price+c.volume+c.baseReserve+c.quoteReserve)||c.price<=0)throw Error('invalid market');
   const f=e.fills(c.id,EPOCH+tick,EPOCH+tick+1,50000);if(f.length)activePoolSeconds++;visiblePoolSeconds++;
   const by=distinctByPool.get(c.id)??new Set();for(const p of f){actors.add(p.npcId);by.add(p.npcId);prints++;p.side==='buy'?buys++:sells++}distinctByPool.set(c.id,by);
   checkedRows++;
  }
  if(tick===30||tick===60||tick===90)samples.push({tick,population:s.npcPopulation??null,cumulativeDistinctActors:actors.size,cumulativeFills:prints});
 }
 const stable=initial.coins.filter(c=>c.listedUntil>EPOCH+90),coverage=stable.map(c=>distinctByPool.get(c.id)?.size??0);
 const selected=initial.coins.filter(c=>c.listedUntil>EPOCH+90).sort((a,b)=>(b.buys10s+b.sells10s)-(a.buys10s+a.sells10s))[0];
 const selectedFills=e.fills(selected.id,EPOCH+1,EPOCH+91,50000),distinctSelected=new Set(selectedFills.map(f=>f.npcId));
 global.gc?.();const memory=process.memoryUsage();
 out.runs.push({model,rosterPerPool:model==='crowd-3'?NPC_ROSTER_SIZE:72,coldMs,p50Ms:q(snapshots,.5),p95Ms:q(snapshots,.95),maxMs:Math.max(...snapshots),prints,buys,sells,activePoolSecondsRatio:activePoolSeconds/visiblePoolSeconds,checkedRows,totalDistinctActors:actors.size,distinctListings:distinctByPool.size,stablePools:stable.length,stableCoverage:{min:Math.min(...coverage),median:q(coverage,.5),p90:q(coverage,.9),max:Math.max(...coverage)},selected:{ticker:selected.ticker,id:selected.id,priorSelectedFromPast:true,fills:selectedFills.length,actors:distinctSelected.size},samples,heapMiB:memory.heapUsed/2**20,arrayBuffersMiB:memory.arrayBuffers/2**20});
}
const e=createMarket(seed,{count:1000,model:'crowd-3'});const farAt=performance.now();const distant=e.seek(MAX_TICK).snapshot();out.farSeek={count:distant.coins.length,ms:performance.now()-farAt,allFinite:distant.coins.every(c=>Number.isFinite(c.price+c.volume+c.liquidity)&&c.price>0),population:distant.npcPopulation};
writeFileSync(new URL('./crowd-v16-benchmark-results.json',import.meta.url),JSON.stringify(out,null,2)+'\n');console.log(JSON.stringify(out,null,2));
