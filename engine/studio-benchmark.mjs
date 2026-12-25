import {createMarket,EPOCH,MAX_TICK} from './src/index.ts';
import {cpus,platform,arch} from 'node:os';
import {writeFileSync} from 'node:fs';
const seed='pulsex-lab-01',results=[];
const pick=(coins,time)=>[...coins.filter(c=>c.liquidity>=5000&&time-c.listedAt>=120&&c.listedUntil-time>=120)].sort((a,b)=>Math.min((b.buys10s+b.sells10s)*6,(b.buys5m+b.sells5m)/5)-Math.min((a.buys10s+a.sells10s)*6,(a.buys5m+a.sells5m)/5)||b.liquidity-a.liquidity)[0];
for(const count of [120,1000]){
  const market=createMarket(seed,{count});let first=performance.now();const initial=market.snapshot();first=performance.now()-first;
  const selected=pick(initial.coins,initial.time);let previous=new Map(initial.coins.map(c=>[c.id,c.price])),changed=0,same=0,live=0,total=0,newLive=0,newTotal=0;
  const times=[],counts=[];for(let t=1;t<=90;t++){
    const begin=performance.now();const snap=market.seek(t).snapshot();times.push(performance.now()-begin);
    for(const c of snap.coins){const old=previous.get(c.id);if(old!==undefined){same++;if(old!==c.price)changed++}
      const didTrade=c.lastTradeTime===c.marketTime;total++;if(didTrade)live++;if(c.stage!=='migrated'){newTotal++;if(didTrade)newLive++}counts.push(c.buys5m+c.sells5m);}
    previous=new Map(snap.coins.map(c=>[c.id,c.price]));
  }
  times.sort((a,b)=>a-b);counts.sort((a,b)=>a-b);global.gc?.();const memory=process.memoryUsage();
  const latest=count===120&&selected?market.fills(selected.id,EPOCH+1,EPOCH+61,50000):[];
  const active=count===120&&selected?{id:selected.id,ticker:selected.ticker,selectedUsingOnlyPastActivity:true,first30:latest.filter(p=>p.time<=EPOCH+30).length,second30:latest.filter(p=>p.time>EPOCH+30).length,sixty:latest.length,distinctActors:new Set(latest.map(p=>p.npcId)).size}:null;
  results.push({count,firstMs:first,p50Ms:times[44],p95Ms:times[85],maxMs:times.at(-1),changedSameId:changed/same,activeSecondsFraction:live/total,newFinalActiveSecondsFraction:newLive/newTotal,medianRolling5m:counts[Math.floor(counts.length*.5)],p75Rolling5m:counts[Math.floor(counts.length*.75)],heapMiB:memory.heapUsed/2**20,arrayBuffersMiB:memory.arrayBuffers/2**20,active});
}
const end=createMarket(seed,{count:1000});const begin=performance.now(),last=end.seek(MAX_TICK).snapshot(),farSeekMs=performance.now()-begin;
const out={node:process.version,cpu:cpus()[0]?.model,platform:platform(),arch:arch(),seed,frames:90,results,farSeek:{tick:MAX_TICK,count:last.coins.length,ms:farSeekMs,allFinite:last.coins.every(c=>Number.isFinite(c.price+c.marketCap+c.liquidity+c.volume)&&c.price>0&&c.baseReserve>0&&c.quoteReserve>0)},limitations:'Synthetic only; concurrent Node.js measurements are not mobile frame rate. The default example is selected only from past simulated counts and a live lifecycle, not future performance. Heap and typed-array buffer memory reported separately.'};
writeFileSync(new URL('./studio-benchmark-results.json',import.meta.url),JSON.stringify(out,null,2)+'\n');process.stdout.write(JSON.stringify(out,null,2)+'\n');
