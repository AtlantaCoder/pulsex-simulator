import {createMarket,initialStudioState,appendStudioCoin,appendStudioAttention,EPOCH} from './src/index.ts';
import {writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const seeds=['risk-context-01','risk-context-02','risk-context-03','risk-context-04','risk-context-05','risk-context-06'];
const count=3,at=70,end=at+85,id='sc-3385fe0f-3341-4ad0-822e-000000000001',sw='sw-3385fe0f-3341-4ad0-822e-000000000002';
const rows=[],hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
for(const seed of seeds){
 const draft={name:'Imaginary Russia TrumpCoin',ticker:'FICTION',description:'Entirely fictional private simulation.',theme:'classic'};
 const stamp={seed,id,createdTick:15,requestId:'mint'};
 const state=appendStudioCoin(initialStudioState(),draft,stamp),other=appendStudioCoin(initialStudioState(),{...draft,name:'Imaginary neural AI theme'},stamp),meta={seed,id:sw,createdTick:at,requestId:'scenario'};
 const scenarios={control:state,pump:appendStudioAttention(state,{coinId:id},meta),dump:appendStudioAttention(state,{coinId:id,kind:'dump'},meta),other};
 const analyze=(s,model='crowd-4')=>{
  const e=createMarket(seed,{count,model}).setStudio(s).seek(at),before=e.coin(id).price;
  e.seek(end);const c=e.coin(id),d=e.detail(id),f=e.fills(id,EPOCH+at+1,EPOCH+end+1),numeric=f.map(x=>[x.time,x.side,x.quantity,x.notional,x.markPrice]);
  if(!d.participants.every(x=>Number.isFinite(x.cash+x.tokens)&&x.cash>=0&&x.tokens>=0))throw Error('invalid actor');
  return {hash:hash(numeric),fills:f.length,buys:f.filter(p=>p.side==='buy').length,sells:f.filter(p=>p.side==='sell').length,tagged:f.filter(p=>p.studioNewsId===sw).length,priceChangePct:100*(c.price/before-1)};
 };
 const results=Object.fromEntries(Object.entries(scenarios).map(([k,s])=>[k,analyze(s)])),old=analyze(state,'crowd-3');
 rows.push({seed,...results,old,controlVsOldDifferent:results.control.hash!==old.hash,countryThemeVsAI:results.control.hash!==results.other.hash,pumpVsDumpDifferent:results.pump.hash!==results.dump.hash,dumpVsControlDifferent:results.dump.hash!==results.control.hash});
}
const out={scope:'Six predetermined seeds, 3 canonical pools plus one custom fictional listing, true simulated swaps only. No price outcome guarantee; percentages are observations from these fictional samples, not prices or advice.',rows,comparison:{total:rows.length,controlVsOld:rows.filter(r=>r.controlVsOldDifferent).length,countryThemeVsAI:rows.filter(r=>r.countryThemeVsAI).length,pumpVsDump:rows.filter(r=>r.pumpVsDumpDifferent).length,dumpVsControl:rows.filter(r=>r.dumpVsControlDifferent).length,dumpObservedPositive:rows.filter(r=>r.dump.priceChangePct>0).length,dumpObservedNegative:rows.filter(r=>r.dump.priceChangePct<0).length}};
writeFileSync(new URL('./risk-context-comparison-results.json',import.meta.url),JSON.stringify(out,null,2)+'\n');console.log(JSON.stringify(out.comparison));
