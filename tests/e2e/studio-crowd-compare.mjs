// Re-run with a local unpacked, unchanged previous release engine; no external source or current market.
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {performance} from 'node:perf_hooks';
import {mkdir,writeFile} from 'node:fs/promises';
import {createMarket,EPOCH} from '../../engine/src/index.ts';
const previous=await import(pathToFileURL(resolve(process.env.PULSE_PREVIOUS_ENGINE)).href);
const seed='pulsex-lab-01',count=120,fromTick=35,toTick=65;
const results=[],coinIds=[],math=[];
for(const [version,create] of [['1.3',previous.createMarket],['1.4',(s,o)=>createMarket(s,{...o,model:'crowd-2'})]]){
 const market=create(seed,{count}).seek(toTick),snapshot=market.snapshot(),begin=performance.now();
 const ids=snapshot.coins.map(c=>c.id);coinIds.push(ids);
 const rows=ids.map(id=>{const tape=market.fills(id,EPOCH+fromTick,EPOCH+toTick+1,50000);const roster=market.detail(id).participants;const actors=new Set(tape.map(f=>f.npcId));assert(roster.every(p=>p.initialCash>0&&p.cash>=0&&p.tokens>=0));return {id,fills:tape.length,actors:actors.size,roles:new Set(roster.map(n=>n.role)).size,roster:roster.length,funded:roster.filter(n=>n.initialCash>0).length,buy:tape.filter(x=>x.side==='buy').length,sell:tape.filter(x=>x.side==='sell').length}});
 math.push(rows);
 const metric=(key)=>{const a=rows.map(r=>r[key]).sort((a,b)=>a-b);return {total:a.reduce((x,v)=>x+v),min:a[0],median:a[Math.floor(a.length/2)],max:a.at(-1)}};
 results.push({version,seed,count,fromTick,toTick,windowSeconds:toTick+1-fromTick,distinctListedAtEnd:rows.length,fills:metric('fills'),actorsWithFillsPerListing:metric('actors'),fundedNPC:metric('funded'),buys:metric('buy').total,sells:metric('sell').total,analysisWallMs:Math.round(performance.now()-begin)});
}
assert.deepEqual(...coinIds);assert(math[1].every((r,i)=>r.roster>=64&&r.roster>math[0][i].roster&&r.roles===math[0][i].roles));assert(results[1].fills.total>results[0].fills.total);
const output=process.env.PULSE_QA_ARTIFACTS||'test-results/studio';await mkdir(output,{recursive:true});await writeFile(output+'/crowd-comparison.json',JSON.stringify({results,method:'A fixed 31-second window for the 120 canonical listings that exist at the end of the window in both builds. A single reproducible game sample, not a population-wide guarantee.'},null,2)+'\n');console.log(JSON.stringify(results));
