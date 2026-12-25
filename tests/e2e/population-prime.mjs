// Startup must expose the same actual snapshot; if a revision changes during a
// cooperative yield, no partial/outdated snapshot may escape.
import {createMarket,initialStudioState,appendStudioCoin} from '../../engine/src/index.ts';
import {writeFile,mkdir} from 'node:fs/promises';import assert from 'node:assert/strict';
const seed='qa-chunk-equivalence',count=12,tick=130;
const a=createMarket(seed,{count}).seek(tick),b=createMarket(seed,{count}).seek(tick),direct=a.snapshot(),chunked=await b.prime();
assert.deepEqual(chunked,direct);assert.deepEqual(b.snapshot(),direct);const focus=direct.coins[0];assert.deepEqual(b.detail(focus.id),a.detail(focus.id));
const c=createMarket(seed,{count}).seek(tick);const pending=c.prime();c.seek(tick+1);
const studio=appendStudioCoin(initialStudioState(),{name:'Private fictional star',ticker:'STARTQA',description:'Entirely fictional private listing.',theme:'space'},{id:'sc-00000000-0000-4000-8000-000000000022',seed,createdTick:tick,requestId:'prime-revision-fixture'});c.setStudio(studio);
const result=await pending,control=createMarket(seed,{count}).seek(tick+1).setStudio(studio).snapshot();
assert.deepEqual(result,control);assert(result.coins.some(x=>x.id===studio.coins[0].id));
const o=process.env.PULSE_QA_ARTIFACTS||'test-results/population';await mkdir(o,{recursive:true});await writeFile(o+'/prime.json',JSON.stringify({seed,count,tick,exactSnapshotEqual:true,cachedSnapshotEqual:true,exactFocusDetailEqual:true,restartedOnTickAndPrivateChange:true},null,2)+'\n');console.log('Chunked snapshot, cache & detail exact equality; revision update restarts private snapshot.');
