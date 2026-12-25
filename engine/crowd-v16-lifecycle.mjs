import {createMarket,EPOCH,NPC_ROSTER_SIZE} from './src/index.ts';
import {writeFileSync} from 'node:fs';
const seed='pulsex-lab-01',count=120,e=createMarket(seed,{count,model:'crowd-3'}),initial=e.snapshot(),indices=[0,5,11,18,24,32,41,53,64,78,95,119];
const start=performance.now(),runs=[];
for(const lane of indices){
 const c=initial.coins[lane],end=c.listedUntil;
 e.seek(end-EPOCH);const detail=e.detail(c.id),fills=e.fills(c.id,c.listedAt,end+1,50000);
 const executed=new Set(fills.map(f=>f.npcId)),actual=detail.participants.filter(n=>n.buys+n.sells>0);
 if(executed.size!==actual.length||detail.participants.length!==NPC_ROSTER_SIZE||detail.participants.some(n=>n.cash<0||n.tokens<0||!Number.isFinite(n.cash+n.tokens)))throw Error('roster mismatch');
 runs.push({lane,ticker:c.ticker,id:c.id,lifetimeSeconds:end-c.listedAt+1,actualFills:fills.length,buys:fills.filter(f=>f.side==='buy').length,sells:fills.filter(f=>f.side==='sell').length,distinctExecuted:executed.size,neverExecuted:NPC_ROSTER_SIZE-executed.size,allNpcFundedInitially:detail.participants.every(n=>n.initialCash>0)});
}
const out={seed,count,selection:'Predetermined 12 lane indices from at-tick-zero live listings, not selected by future gains. Each fixed listing queried from original birth through expiry; all fills retained by the bounded tape.',elapsedMs:performance.now()-start,runs,totalActors:runs.length*NPC_ROSTER_SIZE,totalExecuted:runs.reduce((a,r)=>a+r.distinctExecuted,0),totalNeverExecuted:runs.reduce((a,r)=>a+r.neverExecuted,0),allExecutedPools:runs.filter(r=>r.neverExecuted===0).length};
writeFileSync(new URL('./crowd-v16-lifecycle-results.json',import.meta.url),JSON.stringify(out,null,2)+'\n');console.log(JSON.stringify(out,null,2));
