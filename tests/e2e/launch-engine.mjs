// Independent exact active participant proof. Fictional in-game event only.
import {createMarket,EPOCH,initialStudioState,appendStudioCoin,isStudioState} from '../../engine/src/index.ts';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
const count=120,seed='qa-launch-dec25',createdTick=40,id='sc-00000000-0000-4000-8000-000000000001',meta={id,seed,createdTick,requestId:'launch-fixture'},launchId='launch:'+id;
const early=appendStudioCoin(initialStudioState(),{name:'Private fictional comet',ticker:'COMETQA',description:'Entirely fictional launch.',theme:'space'},meta);assert(early.coins[0].broadcastLaunch===true&&isStudioState(early));assert.equal(early.posts.length,0);
const build=s=>createMarket(seed,{count,model:'crowd-2'}).setStudio(s),old=structuredClone(early);delete old.coins[0].broadcastLaunch;assert(isStudioState(old));
const e=build(early).seek(createdTick-1),baseline=build(old).seek(createdTick-1);
const facts=g=>g.snapshot().coins.map(c=>[c.id,c.price,c.volume]);assert.deepEqual(facts(e),facts(baseline));assert.equal(e.coin(id),null);assert.equal(e.newsById(launchId),null);
for(const c of e.snapshot().coins)assert(e.detail(c.id).participants.every(n=>!n.awareNews?.some(x=>x.id===launchId)));
e.seek(createdTick);baseline.seek(createdTick);assert.deepEqual(facts(e),facts(baseline));const snap=e.snapshot(),news=e.newsById(launchId),active=snap.coins.filter(c=>c.listedAt<=snap.time&&c.listedUntil>=snap.time),found=e.coin(id);
assert(found?.featuredLaunch===true);assert.equal(active.length,121);assert.deepEqual(news.delivery,{scope:'sandbox',at:EPOCH+createdTick,pools:121,recipients:8712});
let checked=0;for(const c of active){const roster=e.detail(c.id).participants;assert.equal(roster.length,72);for(const n of roster){assert(n.awareNews?.some(x=>x.id===launchId&&x.time===EPOCH+createdTick));assert(n.initialCash>0&&n.cash>=0&&n.tokens>=0);checked++}}
assert.equal(checked,8712);assert.equal(baseline.newsById(launchId).delivery,undefined);const lateId='sc-00000000-0000-4000-8000-000000000002',later=appendStudioCoin(early,{name:'Later fictional comet',ticker:'LATQA',description:'New entrant sees retained launch news.',theme:'space'},{id:lateId,seed,createdTick:createdTick+10,requestId:'entrant-fixture'});
e.setStudio(later).seek(createdTick+10);assert(e.detail(lateId).participants.every(n=>n.awareNews?.some(x=>x.id===launchId&&x.time===EPOCH+createdTick+10)));assert.deepEqual(e.newsById(launchId).delivery,news.delivery);
e.setStudio(early).seek(createdTick+89);assert.equal(e.coin(id).featuredLaunch,true);e.seek(createdTick+90);assert(!e.coin(id).featuredLaunch);baseline.seek(createdTick+90);
const common=e.snapshot().coins.filter(c=>active.some(a=>a.id===c.id)).filter((c,i)=>i%8===0||c.id===id);let changed=0,buys=0,sells=0,tagged=0,ohlc=0;
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
for(const c of common){const before=e.fills(c.id,EPOCH,EPOCH+createdTick+1,50000);assert.deepEqual(before,baseline.fills(c.id,EPOCH,EPOCH+createdTick+1,50000));const f=e.fills(c.id,EPOCH+createdTick+1,EPOCH+createdTick+91,50000),plain=baseline.fills(c.id,EPOCH+createdTick+1,EPOCH+createdTick+91,50000);if(hash(f)!==hash(plain))changed++;
 for(const x of f){assert(x.notional>0&&x.quantity>0&&x.markPrice>0&&Math.abs(x.price/(x.notional/x.quantity)-1)<1e-8)}
 const mark=f.filter(x=>x.studioNewsId===launchId);tagged+=mark.length;buys+=mark.filter(x=>x.side==='buy').length;sells+=mark.filter(x=>x.side==='sell').length;
 for(const bar of e.candles(c.id,'1S',90)){const tx=f.filter(x=>x.time===bar.time);assert(bar.low>0&&bar.high>=bar.low);assert(Math.abs(bar.volume-tx.reduce((s,x)=>s+x.notional,0))<Math.max(.0001,bar.volume*1e-7));if(tx.length)assert(Math.abs(bar.close/tx.at(-1).markPrice-1)<1e-8);ohlc++;}
}
assert(changed>1&&tagged>0&&buys>0&&sells>0);
const other=createMarket(seed,{count,model:'crowd-2'}).seek(createdTick+5);assert(!other.newsById(launchId));assert(other.snapshot().coins.every(c=>c.id!==id));e.seek(createdTick-1);assert(!e.newsById(launchId));assert(!e.coin(id));
const report={seed,count,publishTick:createdTick,poolsAtLaunch:121,verifiedNPCs:checked,lateEntrantNPCs:72,featuredThroughExclusiveTick:createdTick+90,priorFillTapeUntouchedAtEvent:true,actualSampledPools:common.length,actualChangedTapes:changed,actualTaggedFills:tagged,actualTaggedBuys:buys,actualTaggedSells:sells,verifiedCandles:ohlc,privateWorldIsolated:true,launchNewsDoesNotConsumePostQuota:true};
const dir=process.env.PULSE_QA_ARTIFACTS||'test-results/launch';await mkdir(dir,{recursive:true});await writeFile(dir+'/engine.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report));
