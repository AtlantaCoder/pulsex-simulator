import {createMarket,initialStudioState,appendStudioCoin,appendStudioAttention,EPOCH,STUDIO_STRESS_TARGETS} from './src/index.ts';
import {writeFileSync} from 'node:fs';
const seeds=['stress-v18-01','stress-v18-02','stress-v18-03','stress-v18-04','stress-v18-05','stress-v18-06'];
const at=80,duration=90,count=3,id='sc-3385fe0f-3341-4ad0-822e-000000000001',sw='sw-3385fe0f-3341-4ad0-822e-000000000002',rows=[],start=performance.now();
for(const seed of seeds){
 const draft={name:'Imaginary garden theme',ticker:'FICTION',description:'Entirely fictional private simulation.',theme:'nature'};
 const state=appendStudioCoin(initialStudioState(),draft,{seed,id,createdTick:15,requestId:'mint'});
 const baseline=createMarket(seed,{count}).setStudio(state).seek(at),before=baseline.coin(id),initialActors=baseline.detail(id).participants;
 for(const direction of ['pump','dump'])for(const strength of ['normal','strong','extreme']){
  const configured=appendStudioAttention(state,{coinId:id,...(direction==='dump'?{kind:'dump'}:{}),strength,duration},{seed,id:sw,createdTick:at,requestId:'exercise'});
  const e=createMarket(seed,{count}).setStudio(configured).seek(at),same=e.coin(id);
  if(before.price!==same.price||before.volume!==same.volume||before.baseReserve!==same.baseReserve||before.quoteReserve!==same.quoteReserve)throw Error('pre-event change');
  const prices=[];for(let t=at+1;t<=at+duration;t++)prices.push(e.seek(t).coin(id).price);
  const c=e.coin(id),d=e.detail(id),f=e.fills(id,EPOCH+at+1,EPOCH+at+duration+1,50000),tag=f.filter(x=>x.studioNewsId===sw);
  if(!d.participants.every(x=>Number.isFinite(x.cash+x.tokens)&&x.cash>=0&&x.tokens>=0)||![c.price,c.baseReserve,c.quoteReserve].every(x=>Number.isFinite(x)&&x>0))throw Error('invalid actor or reserves');
  const delta=p=>100*(p/before.price-1),peak=direction==='pump'?Math.max(...prices):Math.min(...prices);
  rows.push({seed,direction,strength,duration,initialPrice:before.price,initialLiquidity:before.liquidity,initialFundedCash:initialActors.reduce((sum,a)=>sum+a.cash,0),endPrice:c.price,peakPct:delta(peak),endPct:delta(c.price),actualFills:f.length,buys:f.filter(p=>p.side==='buy').length,sells:f.filter(p=>p.side==='sell').length,tagged:tag.length,distinctActors:new Set(f.map(p=>p.npcId)).size,finalBaseReserve:c.baseReserve,finalQuoteReserve:c.quoteReserve});
 }
}
const median=a=>(a[Math.floor((a.length-1)/2)]+a[Math.ceil((a.length-1)/2)])/2;
const stats={};for(const direction of ['pump','dump'])for(const strength of ['normal','strong','extreme']){
 const rr=rows.filter(r=>r.direction===direction&&r.strength===strength),ends=rr.map(r=>r.endPct).sort((a,b)=>a-b),peaks=rr.map(r=>r.peakPct).sort((a,b)=>a-b),target=STUDIO_STRESS_TARGETS[direction][strength];
 stats[direction+':'+strength]={target,peakMin:peaks[0],peakMedian:median(peaks),peakMax:peaks.at(-1),endMin:ends[0],endMedian:median(ends),endMax:ends.at(-1),peaksInTarget:peaks.filter(x=>x>=target[0]&&x<=target[1]).length,actualFills:rr.reduce((sum,r)=>sum+r.actualFills,0)};
}
const out={scope:'Six predetermined synthetic seeds and one fixed custom fictional listing per seed. Same pre-event market state for all six strength/direction options, independent actual funded simulation trades, 90 SIM seconds. Targets are illustrative stress objectives; no forced price or guaranteed result.',elapsedMs:performance.now()-start,rows,stats};
writeFileSync(new URL('./scenario-stress-benchmark-results.json',import.meta.url),JSON.stringify(out,null,2)+'\n');console.log(JSON.stringify(stats,null,2));
