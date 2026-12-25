// Reproduce with: node --import tsx engine/market-comparison.mjs
// Compares wholly fictional generated values with public aggregate research, not live data.
import { createMarket } from './src/index.ts';
import { performance } from 'node:perf_hooks';
import { arch, cpus } from 'node:os';
const pct = (values, p) => {
  const a = [...values].sort((a,b)=>a-b), ix=(a.length-1)*p, lo=Math.floor(ix);
  return a.length ? +(a[lo]+(a[Math.ceil(ix)]-a[lo])*(ix-lo)).toPrecision(8) : null;
};
const q = (a) => ({n:a.length,min:pct(a,0),p10:pct(a,.1),p25:pct(a,.25),p50:pct(a,.5),p75:pct(a,.75),p90:pct(a,.9),p95:pct(a,.95),p99:pct(a,.99),max:pct(a,1)});
// Ignore sub-display relative floating-point noise (less than 1e-8 percent).
const move = (a,b) => {const r=(a/b-1)*100;return Math.abs(r)<1e-8?0:r;};
const rate = (a, f) => +(100*a.filter(f).length/Math.max(1,a.length)).toFixed(2);
const stat = rows => ({rows:rows.length, distinctPairs:new Set(rows.map(r=>r.id)).size, counts5m:q(rows.map(r=>r.count)), volume5mSIM:q(rows.map(r=>r.volume)), zeroCountPct:rate(rows,r=>r.count===0), buyFraction:q(rows.filter(r=>r.count>0).map(r=>r.buys/r.count)), meanFillSizeProxySIM:q(rows.filter(r=>r.count>0).map(r=>r.volume/r.count)), liquiditySIM:q(rows.map(r=>r.liq)), capSIM:q(rows.map(r=>r.cap)), liquidityOverCap:q(rows.map(r=>r.liq/r.cap)), volume5mOverLiquidity:q(rows.map(r=>r.volume/r.liq)), absolute30sMarkReturnPct:q(rows.flatMap(r=>r.ret===null?[]:[Math.abs(r.ret)])), unchangedMarkPct:rate(rows.filter(r=>r.ret!==null),r=>r.ret===0)});
const t0=performance.now(), world=createMarket('pulsex-lab-01',{count:120}), rows=[], trajectories=new Map();
const snapTimes=[];
let prior=new Map();
for(let tick=0;tick<=900;tick+=30){
  const start=performance.now();const {coins,time}=world.seek(tick).snapshot();snapTimes.push(performance.now()-start);
  for(const c of coins){
    const count=c.buys5m+c.sells5m;
    if(!Number.isSafeInteger(count)||count<0||!Number.isFinite(c.volume5m)||c.volume5m<0||!(c.liquidity>0)||!(c.marketCap>0))throw Error('Missing/invalid canonical 5-minute market metrics');
    rows.push({id:c.id, age:time-c.listedAt, stage:c.stage, count, buys:c.buys5m, volume:c.volume5m, liq:c.liquidity, cap:c.marketCap, ret:prior.has(c.id)?move(c.price,prior.get(c.id)):null});
    const past=trajectories.get(c.id)??{first:c.price,peak:c.price,trough:c.price,runup:0,drawdown:0,n:0};
    past.peak=Math.max(c.price,past.peak);past.trough=Math.min(c.price,past.trough);past.runup=Math.max(past.runup,move(c.price,past.trough));past.drawdown=Math.max(past.drawdown,-move(c.price,past.peak));past.last=c.price;past.n++;trajectories.set(c.id,past);
  }
  prior=new Map(coins.map(c=>[c.id,c.price]));
}
const pairs=[...trajectories.values()], full=pairs.filter(r=>r.n>=28);
const lastCoins=world.snapshot().coins, ordered=[...lastCoins].sort((a,b)=>a.buys5m+a.sells5m-b.buys5m-b.sells5m), bars=[];
for(let i=0;i<12;i++){const c=ordered[Math.floor(i*(ordered.length-1)/11)];bars.push(...world.candles(c.id,'1S',90));}
const barMetrics={n:bars.length,withWicks:bars.filter(b=>move(b.high,Math.max(b.open,b.close))>0||move(b.low,Math.min(b.open,b.close))<0).length,zeroVolume:bars.filter(b=>b.volume===0).length,zeroVolumeNonflat:bars.filter(b=>b.volume===0&&(move(b.open,b.close)!==0||move(b.high,b.low)!==0)).length};
const volMap={all:stat(rows),ageUnder1h:stat(rows.filter(r=>r.age<3600)),age1to24h:stat(rows.filter(r=>r.age>=3600&&r.age<86400)),age24hPlus:stat(rows.filter(r=>r.age>=86400)),lowLiquidityUnder10kSIM:stat(rows.filter(r=>r.liq<10000)),mediumLiquidity10kTo100kSIM:stat(rows.filter(r=>r.liq>=10000&&r.liq<100000)),highLiquidity100kPlusSIM:stat(rows.filter(r=>r.liq>=100000)),quiet0to9:stat(rows.filter(r=>r.count<10)),active500Plus:stat(rows.filter(r=>r.count>=500))};
console.log(JSON.stringify({version:'1.2.0',seed:world.seed,environment:{node:process.version,arch:arch(),cpu:cpus()[0]?.model},method:'Fictional 31 snapshots, 30 simulated seconds cadence, all 120 live lanes per snapshot, consecutive same-ID mark returns (tiny floating noise <1e-8 percentage points is zero); source observation cohorts are purposive and not the same ages/weights. Exact source microstructure unobserved, rare synthetic stress events not fitted probabilities.',sourceAggregate:{document:'docs/research/market-observation.md',elapsedSeconds:908.893,rows:745,distinctPairs:25,rolling5mCounts:{p50:3,p75:28,p90:243.2,p95:1318,max:2756},zeroCountPct:35.44,absolute30sPriceChangePct:{p90:2.81,p95:6.46,p99:14.63},unchangedDisplayedPct:74.54,cohortWindowReturnMinPct:-12.68,cohortWindowReturnMaxPct:65.02,ageUnder1h:{rows:104,median:1,p95:2514.4},age1to24h:{rows:486,median:3.5,p95:465.25},age24hPlus:{rows:155,median:3,p95:105},knownLiquidityUnder10k:{rows:93,median:1,p95:33},knownLiquidity10kTo100k:{rows:341,median:10,p95:2231},visibleCohort:{elapsedSeconds:908.310,pairs:5,samples:58,youngRangePct:31.60,youngFlatSteps:0,matureQuietRangePct:0.15,matureQuietFlatSteps:55,activeRangePct:18.50,activeFlatSteps:10}},synthetic:volMap,syntheticTails:{distinctTokensSeen:pairs.length,fullCoverageCount:full.length,fullCoverageSignedReturnPct:q(full.map(r=>move(r.last,r.first))),allObservedRunupPct:q(pairs.map(r=>r.runup)),allObservedDrawdownMagnitudePct:q(pairs.map(r=>r.drawdown)),tokensWith10xTroughToLaterPeak:pairs.filter(r=>r.runup>=900).length,tokensWith50PctPeakToLaterDrawdown:pairs.filter(r=>r.drawdown>=50).length,tokensWith99PctPeakToLaterDrawdown:pairs.filter(r=>r.drawdown>=99).length},sampled1sBars:barMetrics,snapshotMs:q(snapTimes),elapsedMs:performance.now()-t0},null,2));
