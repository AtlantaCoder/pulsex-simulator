// Independent v1.4.1 engine proof. Only fictional, deterministic local markets.
import {createMarket,EPOCH,initialStudioState,appendStudioCoin,appendStudioPost,isStudioState} from '../../engine/src/index.ts';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {performance} from 'node:perf_hooks';
const seed='qa-bulletin-dec25',publishTick=40,count=120,createdTick=10;
const id=(kind,n)=>kind+'-00000000-0000-4000-8000-'+n.toString(16).padStart(12,'0');
const meta=(kind,n,t)=>({seed,createdTick:t,id:id(kind,n),requestId:'bulletin-'+kind+'-'+n});
const mint=(ticker)=>({name:'Orbital marmot '+ticker,ticker,description:'Synthetic virtual game character.',theme:'space'});
const a=meta('sc',1,createdTick),b=meta('sc',2,createdTick),late=meta('sc',3,publishTick+10);
let pre=appendStudioCoin(initialStudioState(),mint('ORBQA'),a);pre=appendStudioCoin(pre,mint('NESTQA'),b);pre=appendStudioCoin(pre,mint('LATEQA'),late);for(const coin of pre.coins){delete coin.broadcastLaunch;delete coin.contextual;}
const draft=(kind)=>({coinId:a.id,title:'Fictional studio signal '+kind,body:'A synthetic exercise about imagined orbital marmots.',kind});
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const build=state=>createMarket(seed,{count,model:'crowd-2'}).setStudio(state);
const market=build(pre).seek(publishTick),snap=market.snapshot(),active=snap.coins.filter(c=>c.listedAt<=snap.time&&c.listedUntil>=snap.time),activeIds=active.map(c=>c.id);
assert(activeIds.includes(a.id)&&activeIds.includes(b.id)&&!activeIds.includes(late.id));
let recipientCount=0;for(const c of active){const roster=market.detail(c.id).participants;assert.equal(roster.length,72);assert(roster.every(p=>p.initialCash>0&&p.cash>=0&&p.tokens>=0));recipientCount+=roster.length}
const events=[],postIds=[],priorHealth=build(pre).seek(publishTick-1);const prior=priorHealth.snapshot().coins.map(c=>[c.id,c.price,c.volume]);
let replayChecks=0,recipientChecks=0,entrantChecks=0;
for(const [i,kind] of ['fake'].entries()){
 const p=meta('sn',101+i,publishTick),state=appendStudioPost(pre,draft(kind),p),newsId=p.id;
 assert.equal(state.posts[0].broadcast,true);assert(isStudioState(state));postIds.push(newsId);
 const warmed=build(pre).seek(publishTick+90);warmed.snapshot();for(const id of activeIds.slice(0,12))warmed.detail(id);warmed.seek(publishTick).setStudio(state);
 const eng=build(state).seek(publishTick-1);
 assert(!eng.newsById(newsId));assert.deepEqual(eng.snapshot().coins.map(c=>[c.id,c.price,c.volume]),prior);
 for(const c of eng.snapshot().coins){const d=eng.detail(c.id);assert(d.participants.every(x=>!x.awareNews?.some(a=>a.id===newsId)));replayChecks++;}
 eng.seek(publishTick);
 const news=eng.newsById(newsId),receipt=news.delivery;
 assert(news.fictional&&news.studioKind===kind);assert.deepEqual(receipt,{scope:'sandbox',at:EPOCH+publishTick,pools:activeIds.length,recipients:recipientCount});
 assert.deepEqual(eng.snapshot().coins.map(c=>[c.id,c.price,c.volume]),snap.coins.map(c=>[c.id,c.price,c.volume]),'No instant direct reprice/forced fill at publish second');
 for(const c of active){
  const d=eng.detail(c.id);assert.equal(d.participants.length,72);for(const n of d.participants){assert(n.awareNews?.some(x=>x.id===newsId&&x.time===EPOCH+publishTick));recipientChecks++}
 }
 assert(!eng.coin(late.id));assert(!eng.detail(late.id));
 // Later entrants read the extant bulletin; they were not counted as recipients at publication.
 eng.seek(publishTick+12);const newcomer=eng.detail(late.id);
 for(const n of newcomer.participants){assert(n.awareNews?.some(x=>x.id===newsId&&x.time===EPOCH+late.createdTick));entrantChecks++}
 assert.deepEqual(eng.newsById(newsId).delivery,receipt);
 eng.seek(publishTick+90);warmed.seek(publishTick+90);
 assert.deepEqual(warmed.snapshot().coins.map(c=>[c.id,c.price,c.volume]),eng.snapshot().coins.map(c=>[c.id,c.price,c.volume]),'Hot-cache insert diverges from cold replay');
 const control=build(pre).seek(publishTick+90),after=new Map(eng.snapshot().coins.map(c=>[c.id,c]));let alteredPools=0,tagged=0,buys=0,sells=0,checkedBars=0;
 const stable=activeIds.filter(id=>after.has(id)).filter((id,i)=>i%8===0||id.startsWith('sc-'));let controlHash=[],postHash=[];for(const id of stable){
  const f=eng.fills(id,EPOCH+publishTick+1,EPOCH+publishTick+91,50000),plain=control.fills(id,EPOCH+publishTick+1,EPOCH+publishTick+91,50000);
  const old=eng.fills(id,EPOCH,EPOCH+publishTick+1,50000);assert.deepEqual(old,control.fills(id,EPOCH,EPOCH+publishTick+1,50000),'Backward history changed after broadcast');
  if(hash(f)!==hash(plain))alteredPools++;
  controlHash.push(hash(plain));postHash.push(hash(f));
  for(const x of f){assert(x.notional>0&&x.quantity>0&&x.price>0&&x.markPrice>0&&Math.abs(x.price/(x.notional/x.quantity)-1)<1e-8);}
  const relevant=f.filter(x=>x.studioNewsId===newsId);tagged+=relevant.length;buys+=relevant.filter(x=>x.side==='buy').length;sells+=relevant.filter(x=>x.side==='sell').length;
  for(const bar of eng.candles(id,'1S',90)){const tx=f.filter(x=>x.time===bar.time);assert(bar.low>0&&bar.high>=bar.low);assert(Math.abs(bar.volume-tx.reduce((s,x)=>s+x.notional,0))<Math.max(.0001,bar.volume*1e-7));if(tx.length)assert(Math.abs(bar.close/tx.at(-1).markPrice-1)<1e-8);checkedBars++}
  for(const n of eng.detail(id).participants)assert(n.cash>=0&&n.tokens>=0&&Number.isFinite(n.cash+n.tokens+n.costBasis));
 }
 assert(alteredPools>1&&tagged>0&&buys>0&&sells>0);
 eng.seek(publishTick+100);for(const id of activeIds.filter(id=>eng.coin(id)))assert(eng.fills(id,EPOCH+publishTick+91,EPOCH+publishTick+101,50000).every(x=>x.studioNewsId!==newsId));
 const another=build(pre).seek(publishTick+90);assert(!another.newsById(newsId));assert(another.detail(a.id).participants.every(x=>!x.awareNews?.some(n=>n.id===newsId)));
 eng.seek(publishTick-1);assert(!eng.newsById(newsId));assert.deepEqual(eng.snapshot().coins.map(c=>[c.id,c.price,c.volume]),prior);
 events.push({kind,publishPools:receipt.pools,immediateRecipients:receipt.recipients,stablePoolsChecked:stable.length,actualAlteredPools:alteredPools,actualTaggedFills:tagged,actualTaggedBuys:buys,actualTaggedSells:sells,checkedOHLCBars:checkedBars,controlSHA256:hash(controlHash),broadcastSHA256:hash(postHash)});
}
// Explicit absence of marker on a real-era legacy post preserves focused behavior.
const legacyMeta=meta('sn',330,publishTick),legacyNew=appendStudioPost(pre,draft('fake'),legacyMeta),legacy=JSON.parse(JSON.stringify(legacyNew));
delete legacy.posts[0].broadcast;assert(isStudioState(legacy));assert.deepEqual(appendStudioPost(legacy,draft('fake'),legacyMeta),legacy);
const old=build(legacy).seek(publishTick+90),untouched=build(pre).seek(publishTick+90);
assert(!old.newsById(legacyMeta.id).delivery);assert.deepEqual(old.fills(b.id,EPOCH,EPOCH+publishTick+91,50000),untouched.fills(b.id,EPOCH,EPOCH+publishTick+91,50000));
const performanceRecords=[];for(const [baseN,stepN] of [[120,15]]){
 const state=appendStudioPost(pre,draft('fake'),meta('sn',777,publishTick)),e=createMarket(seed,{count:baseN}).setStudio(state).seek(publishTick);
 const start=performance.now(),receipt=e.newsById(id('sn',777)).delivery,issueMs=performance.now()-start,times=[];
 // Warm every tick (cold initial taken separately). This is a node process not mobile FPS.
 const cold=performance.now();e.snapshot();const coldMs=performance.now()-cold;let coins=0;
 for(let tick=publishTick+1;tick<=publishTick+stepN;tick++){const t=performance.now(),s=e.seek(tick).snapshot();assert(s.coins.every(c=>c.price>0&&c.baseReserve>0&&c.quoteReserve>0&&c.volume>=0));times.push(performance.now()-t);coins+=s.coins.length}
 times.sort((a,b)=>a-b);performanceRecords.push({baseN,publishRecipientCount:receipt.recipients,deliveryQueryMs:issueMs,coldSnapshotMs:coldMs,checkedCoinRows:coins,sampleTicks:stepN,p50WarmTickMs:times[Math.floor(times.length*.5)],p95WarmTickMs:times[Math.floor(times.length*.95)],maxWarmTickMs:times.at(-1)});
}
const out={node:process.version,seed,publishTick,immediateRecipientChecks:recipientChecks,prePublicationRosterChecks:replayChecks,lateEntrantRecipientChecks:entrantChecks,events,legacyFocusedPostRetained:true,performance:performanceRecords,method:'Real engine, deterministic synthetic market and actual swaps only; no external sources; no physical-device FPS claims.'};
const dir=process.env.PULSE_QA_ARTIFACTS||'test-results/broadcast';await mkdir(dir,{recursive:true});await writeFile(dir+'/engine.json',JSON.stringify(out,null,2)+'\n');console.log(JSON.stringify(out,null,2));
