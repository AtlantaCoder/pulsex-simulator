import {createMarket,initialStudioState,appendStudioAttention,EPOCH} from './src/index.ts';
import {writeFileSync} from 'node:fs';
const seed='stress-v18-canonical',count=18,at=0,duration=90,base=createMarket(seed,{count}).seek(at),snapshot=base.snapshot(),chosen=snapshot.coins.map((c,i)=>({c,i})).filter(({c})=>c.listedUntil>=EPOCH+duration).slice(0,6),rows=[];
for(const {c,i} of chosen)for(const direction of ['pump','dump'])for(const strength of ['normal','strong','extreme']){
 const sw='sw-3385fe0f-3341-4ad0-822e-'+String(i+1).padStart(12,'0'),state=appendStudioAttention(initialStudioState(),{coinId:c.id,...(direction==='dump'?{kind:'dump'}:{}),strength,duration},{seed,id:sw,createdTick:at,requestId:'canonical-exercise'});
 const e=createMarket(seed,{count}).setStudio(state).seek(at),before=e.coin(c.id);if(before.price!==c.price||before.quoteReserve!==c.quoteReserve)throw Error('pre-event change');
 const prices=[];for(let t=1;t<=duration;t++)prices.push(e.seek(t).coin(c.id).price);
 const end=e.coin(c.id),f=e.fills(c.id,EPOCH+1,EPOCH+duration+1,50000),peak=direction==='pump'?Math.max(...prices):Math.min(...prices);
 if(![end.price,end.baseReserve,end.quoteReserve].every(x=>Number.isFinite(x)&&x>0))throw Error('bad reserve');
 rows.push({lane:i,direction,strength,initialLiquidity:c.liquidity,initialMarketCap:c.marketCap,peakPct:100*(peak/c.price-1),endPct:100*(end.price/c.price-1),fills:f.length,tagged:f.filter(x=>x.studioNewsId===sw).length});
}
const median=a=>{a.sort((x,y)=>x-y);return (a[Math.floor((a.length-1)/2)]+a[Math.ceil((a.length-1)/2)])/2},summary={};
for(const direction of ['pump','dump'])for(const strength of ['normal','strong','extreme']){
 const r=rows.filter(x=>x.direction===direction&&x.strength===strength);
 summary[direction+':'+strength]={n:r.length,median:median(r.map(x=>x.peakPct)),min:Math.min(...r.map(x=>x.peakPct)),max:Math.max(...r.map(x=>x.peakPct)),fills:r.reduce((a,x)=>a+x.fills,0)};
}
const out={scope:'One fixed fictional seed, first six lane IDs at tick zero with at least 90 SIM seconds remaining; no outcome-based selection, no real asset, no guaranteed direction.',rows,summary};
writeFileSync(new URL('./canonical-stress-sample-results.json',import.meta.url),JSON.stringify(out,null,2)+'\n');console.log(summary);
