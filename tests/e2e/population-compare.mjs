// Reproduce the same-seed activity comparison of the two supported market
// models. Distinct currently funded rosters are not labeled active unless
// an actual NPC execution exists in the sample interval.
import {createMarket,EPOCH} from '../../engine/src/index.ts';
import {writeFile,mkdir} from 'node:fs/promises';
import assert from 'node:assert/strict';
const seed='qa-v16-population',count=120,end=220,first=40,records=[],identities=[];
for(const model of ['crowd-2','crowd-3']){
 const e=createMarket(seed,{count,model}).seek(end),snap=e.snapshot(),actors=new Set();let fills=0,buys=0,sells=0,roster=0;
 identities.push(snap.coins.map(c=>c.id));
 for(const c of snap.coins){roster+=e.detail(c.id).participants.length;for(const x of e.fills(c.id,Math.max(c.listedAt,EPOCH+first),EPOCH+end+1,50000)){
  assert(x.source==='npc'&&x.quantity>0&&x.notional>0);fills++;actors.add(x.npcId);if(x.side==='buy')buys++;else sells++;
 }}
 records.push({model,funded:roster,actualFills:fills,actualDistinctNPCs:actors.size,buys,sells});
}
assert.deepEqual(...identities);
const [a,b]=records,report={seed,count,fromTick:first,toTick:end,method:'Same 181-second interval, same seed & market listing identities active at end; each model runs own actual deterministic AMM decisions.',oldModel:a.model,oldFunded:a.funded,oldActualFills:a.actualFills,oldActualDistinctNPCs:a.actualDistinctNPCs,oldBuys:a.buys,oldSells:a.sells,newModel:b.model,newFunded:b.funded,newActualFills:b.actualFills,newActualDistinctNPCs:b.actualDistinctNPCs,ratioFills:b.actualFills/a.actualFills};
const out=process.env.PULSE_QA_ARTIFACTS||'test-results/population';await mkdir(out,{recursive:true});await writeFile(out+'/comparison.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report));
