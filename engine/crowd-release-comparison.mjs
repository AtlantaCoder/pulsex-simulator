// Run after install: node --expose-gc --import tsx engine/crowd-release-comparison.mjs
// Internal synthetic game benchmark. No live market connection, prices or advice.
import {createMarket} from './src/index.ts';
import {performance} from 'node:perf_hooks';
import {cpus} from 'node:os';
const q=(xs,p)=>{const a=[...xs].sort((a,b)=>a-b),i=(a.length-1)*p,lo=Math.floor(i);return a.length?+(a[lo]+(a[Math.ceil(i)]-a[lo])*(i-lo)).toPrecision(8):null;};
const distribution=a=>({n:a.length,p25:q(a,.25),p50:q(a,.5),p75:q(a,.75),p90:q(a,.9),p95:q(a,.95),p99:q(a,.99),max:q(a,1)});
const r={release:process.env.PULSEX_BENCH_RELEASE||'1.3.0',seed:'pulsex-lab-01',node:process.version,cpu:cpus()[0]?.model,scope:'Wholly fictional market; consecutive simulated ticks with actual fill counts recovered from candle volume/tape, not a financial market or mobile FPS measurement.',runs:[]};
for(const count of [120,1000]){
  const market=createMarket(r.seed,{count}), times=[], rows=[], active=[], newLive=[], matureLive=[];
  const start=performance.now();let prev=new Map();let total=0;
  let firstDefault='';
  for(let t=0;t<=180;t++){
    const begin=performance.now();const s=market.seek(t).snapshot();times.push(performance.now()-begin);
    if(!t){const modern=s.coins[0]?.buys10s!==undefined, eligible=s.coins.filter(c=>c.liquidity>=5000&&s.time-c.listedAt>=120&&(!modern||c.listedUntil-s.time>=120)), pool=eligible.length?eligible:s.coins.filter(c=>c.liquidity>=2000&&(!modern||c.listedUntil>s.time));const score=c=>modern?Math.min((c.buys10s+c.sells10s)*6,(c.buys5m+c.sells5m)/5):0;firstDefault=[...(pool.length?pool:s.coins)].sort((a,b)=>score(b)-score(a)||b.buys5m+b.sells5m-a.buys5m-a.sells5m||b.liquidity-a.liquidity||a.id.localeCompare(b.id))[0].id;}
    for(const c of s.coins){
      if(!Number.isFinite(c.price)||c.price<=0||!Number.isFinite(c.liquidity)||c.liquidity<=0||!Number.isSafeInteger(c.buys5m+c.sells5m))throw Error('Nonfinite entity');
      const p=prev.get(c.id);const oneChanged=p!==undefined&&Math.abs(c.price/p-1)>1e-10;
      if(t%30===0)rows.push({count:c.buys5m+c.sells5m,stage:c.stage,count10s:(c.buys10s??0)+(c.sells10s??0)});
      if(t>0&&p!==undefined){active.push(oneChanged);(c.stage==='migrated'?matureLive:newLive).push(oneChanged);if(oneChanged)total++;}
    }
    prev=new Map(s.coins.map(c=>[c.id,c.price]));
  }
  const last=market.snapshot(), activeRows=rows.filter(x=>x.stage!=='migrated');
  const stats=a=>({sampledRows:a.length,counts5m:distribution(a.map(x=>x.count)),zeroPct:+(100*a.filter(x=>x.count===0).length/Math.max(1,a.length)).toFixed(2),active500Pct:+(100*a.filter(x=>x.count>=500).length/Math.max(1,a.length)).toFixed(2),...(a.some(x=>x.count10s)?{counts10s:distribution(a.map(x=>x.count10s))}:{})});
  const details=firstDefault?market.detail(firstDefault):null;
  let chart={};if(details){const f60=market.fills(firstDefault,last.time-179,last.time-119,50000), f120=market.fills(firstDefault,last.time-179,last.time-59,50000);const bs=market.candles(firstDefault,'1S',120);const fills=market.fills(firstDefault,last.time-119,last.time+1,50000);chart={coinId:firstDefault,initial60sFills:f60.length,initial120sFills:f120.length,bars:bs.length,nonemptyBars:bs.filter(b=>b.volume>0).length,wickBars:bs.filter(b=>b.high>Math.max(b.open,b.close)*(1+1e-12)||b.low<Math.min(b.open,b.close)*(1-1e-12)).length,fills:fills.length,buys:fills.filter(f=>f.side==='buy').length,sells:fills.filter(f=>f.side==='sell').length,repeatTraders:[...new Set(fills.map(f=>f.npcId))].filter(id=>fills.filter(f=>f.npcId===id).length>1).length,distinctTraders:new Set(fills.map(f=>f.npcId)).size};}
  global.gc?.();r.runs.push({count,sampledSeconds:180,rows:count*181,all:stats(rows),newOrFinal:stats(activeRows),migrated:stats(rows.filter(x=>x.stage==='migrated')),sameIdOneSecondChangedPct:+(100*total/active.length).toFixed(2),newOrFinalOneSecondChangedPct:+(100*newLive.filter(Boolean).length/Math.max(1,newLive.length)).toFixed(2),migratedOneSecondChangedPct:+(100*matureLive.filter(Boolean).length/Math.max(1,matureLive.length)).toFixed(2),selectedChartAtEnd:chart,snapshotMs:distribution(times),wallMs:performance.now()-start,postGcHeapMiB:+(process.memoryUsage().heapUsed/2**20).toFixed(2)});
}
console.log(JSON.stringify(r,null,2));
