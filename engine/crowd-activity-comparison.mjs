import { registerHooks } from 'node:module';
import { pathToFileURL } from 'node:url';
import { writeFileSync } from 'node:fs';
registerHooks({resolve(s,c,next){try{return next(s,c)}catch(e){if(s.startsWith('.')&&!s.endsWith('.ts'))return next(s+'.ts',c);throw e}}});
const src=process.argv[2],file=process.argv[3],label=process.argv[4]||'v1.2';
const {createMarket,EPOCH}=await import(pathToFileURL(src+'/engine/src/index.ts'));
const e=createMarket('pulsex-lab-01',{count:120}),q=(a,p)=>{const s=[...a].sort((a,b)=>a-b);return s[Math.floor((s.length-1)*p)]};
function summary(a){return{n:a.length,p50:q(a,.5),p75:q(a,.75),p90:q(a,.9),p95:q(a,.95),max:Math.max(...a),zero:a.filter(x=>x===0).length}}
const s=e.snapshot(),candidates=s.coins.filter(c=>c.liquidity>=5000&&s.time-c.listedAt>=120),pool=candidates.length?candidates:s.coins.filter(c=>c.liquidity>=2000);
const selected=s.coins[0]?.listedUntil!==undefined?(await import(pathToFileURL(src+'/client/src/default-chart.ts'))).defaultChart(s.coins,s.time):[...(pool.length?pool:s.coins)].sort((a,b)=>(b.buys5m+b.sells5m)-(a.buys5m+a.sells5m)||b.liquidity-a.liquidity)[0];
const windows=[],all30=[],all60=[],active30=[],active60=[],nonzero=[],wicks=[];
for(let t=0;t<=900;t+=30){
 e.seek(t);const snap=e.snapshot();
 for(const coin of snap.coins){
  const from=Math.max(coin.listedAt,coin.marketTime-29),from60=Math.max(coin.listedAt,coin.marketTime-59),to=coin.marketTime+1;
  const f=e.fills(coin.id,from,to,50000),g=e.fills(coin.id,from60,to,50000);all30.push(f.length);all60.push(g.length);
  if(coin.buys5m+coin.sells5m>=100){active30.push(f.length);active60.push(g.length);}
  const b=e.candles(coin.id,'1S',30);nonzero.push(...b.map(x=>+(x.volume>0)));wicks.push(...b.map(x=>+(x.high>Math.max(x.open,x.close)*(1+1e-12)||x.low<Math.min(x.open,x.close)*(1-1e-12))));
 }
}
e.seek(120);
const f=e.fills(selected.id,EPOCH,EPOCH+121,50000);
for(const [a,b] of [[0,30],[0,60],[30,60],[60,90],[90,120]]){
 const tape=f.filter(x=>x.time>=EPOCH+a&&x.time<EPOCH+b),side={buy:0,sell:0};
 for(const x of tape)side[x.side]++;
 windows.push({window:[a,b],prints:tape.length,...side,distinctActors:new Set(tape.map(x=>x.npcId)).size,actorProfilesBothDirections:[...new Set(tape.map(x=>x.npcId))].filter(id=>new Set(tape.filter(x=>x.npcId===id).map(x=>x.side)).size===2).length,activeSeconds:new Set(tape.map(x=>x.time)).size});
}
const result={label,method:'Fictional engine only, seed pulsex-lab-01, default selection at tick 0 and live future intervals; cohort sampled at 31 ticks, repeated overlapping windows, no real market observations.',defaultCoin:{id:selected.id,ticker:selected.ticker,initialLiquidity:selected.liquidity,initial5m:selected.buys5m+selected.sells5m,age:s.time-selected.listedAt,windows},all30:summary(all30),all60:summary(all60),activeCohortDefinition:'rolling 5m fills >=100',active30:summary(active30),active60:summary(active60),sampled1sBars:nonzero.length,nonzero1sBars:nonzero.reduce((a,b)=>a+b,0),barsWithWicks:wicks.reduce((a,b)=>a+b,0)};
writeFileSync(file,JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result,null,2));
