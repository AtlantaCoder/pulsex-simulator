// Fixed 12 synthetic listings sampled every 30 SIM seconds for 900 ticks,
// comparable rolling-window definition; includes non-overlapping 60s returns
// because deduplicated public pair snapshots arrived irregularly near 60s.
// The units are SIM, not dollars; overlapping rolling windows are not summed.
import {createMarket,EPOCH,NPC_ROSTER_SIZE} from '../../engine/src/index.ts';
import {writeFile,mkdir} from 'node:fs/promises';import {performance} from 'node:perf_hooks';import assert from 'node:assert/strict';
const seed='qa-v18-synthetic-baseline-panel',count=120,end=900,interval=30,e=createMarket(seed,{count}).seek(0);
const started=performance.now(),initial=e.snapshot(),eligible=initial.coins.filter(c=>c.listedUntil>=EPOCH+end).sort((a,b)=>a.id.localeCompare(b.id));assert(eligible.length>=12);
const ids=Array.from({length:12},(_,i)=>eligible[Math.floor(i*(eligible.length-1)/11)].id);assert.equal(new Set(ids).size,12);
const quantiles=a=>{const s=[...a].sort((a,b)=>a-b),q=f=>s[Math.min(s.length-1,Math.floor((s.length-1)*f))];return {min:s[0],p25:q(.25),median:q(.5),p75:q(.75),p90:q(.9),p95:q(.95),max:s.at(-1),count:s.length}};
const last=new Map(),last60=new Map(),sampled=[],returns=[],returns60=[],counts=[],liq=[];let fillChecks=0;
for(let t=0;t<=end;t+=interval){
 e.seek(t);for(const [i,id] of ids.entries()){
  const c=e.coin(id);assert(c&&c.listedUntil>=EPOCH+t&&c.price>0&&c.liquidity>0);
  const total=c.buys5m+c.sells5m;assert(Number.isInteger(total)&&total>=0);
  if(i<3){const fills=e.fills(id,Math.max(c.listedAt,EPOCH+t-299),EPOCH+t+1,50000);assert.equal(total,fills.length);fillChecks++}
  const prior=last.get(id);if(prior!==undefined)returns.push(100*(c.price/prior-1));last.set(id,c.price);if(t%60===0){const prev60=last60.get(id);if(prev60!==undefined)returns60.push(100*(c.price/prev60-1));last60.set(id,c.price);}counts.push(total);liq.push(c.liquidity);sampled.push({tick:t,id,rolling5mBuys:c.buys5m,rolling5mSells:c.sells5m,mark:c.price,liquiditySIM:c.liquidity});
 }
}
const initialPanel=samples=>({rolling5mCount:quantiles(counts),rolling5mZeroFraction:counts.filter(n=>!n).length/counts.length,liquiditySIM:quantiles(liq),sampled30sSignedReturnPct:quantiles(returns),sampled30sAbsoluteReturnPct:quantiles(returns.map(Math.abs)),sampledReturnZeroFraction:returns.filter(n=>Math.abs(n)<1e-10).length/returns.length,sampledReturnAbs10PctFraction:returns.filter(n=>Math.abs(n)>=10).length/returns.length,sampled60sSignedReturnPct:quantiles(returns60),sampled60sAbsoluteReturnPct:quantiles(returns60.map(Math.abs)),sampled60sReturnZeroFraction:returns60.filter(n=>Math.abs(n)<1e-10).length/returns60.length,sampled60sReturnAbs10PctFraction:returns60.filter(n=>Math.abs(n)>=10).length/returns60.length,rows:samples.length,actualFillResummations:fillChecks});
const benchmarkSeed='qa-v18-population',bench=createMarket(benchmarkSeed,{count}).seek(200);const coldStart=performance.now(),snap=bench.snapshot(),coldMs=performance.now()-coldStart,allIds=new Set(),recent10=new Set(),recent60=new Set();let checkFills=0;
assert(snap.npcPopulation?.total===40320&&snap.npcPopulation.perPool===336);
for(const c of snap.coins){
 const detail=bench.detail(c.id);assert.equal(detail.participants.length,NPC_ROSTER_SIZE);for(const a of detail.participants){assert(!allIds.has(a.id)&&a.initialCash>0&&a.cash>=0&&a.tokens>=0&&a.psychology&&a.psychology.decisions===a.buys+a.sells);allIds.add(a.id)}
 for(const f of bench.fills(c.id,EPOCH+141,EPOCH+201,50000)){assert(f.source==='npc'&&f.price>0&&f.quantity>0);recent60.add(f.npcId);if(f.time>=EPOCH+191)recent10.add(f.npcId);checkFills++;}
}
assert.equal(allIds.size,40320);assert.equal(recent10.size,snap.npcPopulation.active10s);assert.equal(recent60.size,snap.npcPopulation.active60s);
global.gc?.();const beforeHeap=process.memoryUsage().heapUsed,warm=[];const target=snap.coins[0].id;
for(let t=201;t<=230;t++){const at=performance.now();bench.seek(t).snapshot();if(bench.coin(target))bench.candles(target,'1S',90);warm.push(performance.now()-at)}
global.gc?.();const afterHeap=process.memoryUsage().heapUsed;
const report={method:'Fixed 12 listings surviving the full 900-SIM-second panel. Selected evenly from sorted eligible IDs, not cherry-picked by market action. Rolling5m counts overlap, reported per observation only. Both exact 30s and non-overlapping 60s returns included because deduplicated public intervals are irregular. Compared timings are synthetic; liquidity in fictional SIM, not real currency.',seed,intervalTicks:interval,snapshotTicks:end,listingIDs:ids,panel:initialPanel(sampled),marketPopulation:{seed:benchmarkSeed,fundedUnique:allIds.size,actualUnique10s:recent10.size,actualUnique60s:recent60.size,actual60sFills:checkFills},performance:{coldSnapshotMs:coldMs,warmSnapshotChartMs:quantiles(warm),postGCHeapMiB:[beforeHeap/2**20,afterHeap/2**20],elapsedAllChecksMs:performance.now()-started,method:'Node process, not physical-device FPS or live hosting latency.'},samples:sampled};
const dir=process.env.PULSE_QA_ARTIFACTS||'test-results/stress';await mkdir(dir,{recursive:true});await writeFile(dir+'/synthetic-panel.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify({panel:report.panel,marketPopulation:report.marketPopulation,performance:report.performance}));
