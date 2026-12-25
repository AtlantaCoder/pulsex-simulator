// ARCHIVAL: reproduce with 246fb9d (v1.7) and the matching bundle; for current no-limit behavior run waves-unlimited-{engine,browser}.mjs.
// Independent proof of fictional risk vs attention scenarios and neutral
// contextual analysis. All trades, actors, geopolitical references and
// values in this fixture are synthetic in-game data.
import {createMarket,EPOCH,initialStudioState,appendStudioCoin,appendStudioPost,appendStudioAttention,classifyStudioContext,isStudioState,isTradeAccount,applyTrade,STUDIO_MAX_ATTENTION,NPC_ROSTER_SIZE} from '../../engine/src/index.ts';
import {readFile,mkdir,writeFile} from 'node:fs/promises';import {createHash} from 'node:crypto';import assert from 'node:assert/strict';import {performance} from 'node:perf_hooks';
const seed='qa-v17-fictional-risk',count=18,start=12,at=200,id=(kind,n)=>kind+'-00000000-0000-4000-8000-'+n.toString(16).padStart(12,'0'),meta=(kind,n,t)=>({seed,createdTick:t,id:id(kind,n),requestId:'v17-fiction-proof-'+kind+'-'+n});
const countryExamples=['Россия','Japan','USA','China','Germany','India','United States','United Kingdom','Fictional election in Japan','Вымышленная политика и выборы в России'];
const classifications=countryExamples.map(text=>({text,...classifyStudioContext(text)}));
assert(classifications.every(x=>Array.isArray(x.labels)&&x.labels.length));
assert(classifications.slice(0,6).some(x=>x.topic==='world'));assert.equal(classifications.at(-1).topic,'politics');assert.notDeepEqual(classifications[0].labels,classifications[1].labels);assert.deepEqual(classifyStudioContext('Join us for a fictional character').labels,[]);
const draft={name:'Япония — вымышленная история выборов',ticker:'WORLDSIM',description:'Полностью вымышленная политическая игровая ситуация.',theme:'politics'};
let base=appendStudioCoin(initialStudioState(),draft,meta('sc',1,start));base=appendStudioCoin(base,{name:'Synthetic lab',ticker:'LABQA',description:'A wholly fictional AI simulation.',theme:'ai'},meta('sc',2,start));
base=appendStudioPost(base,{coinId:base.coins[0].id,title:'Игровая выдумка о выборах в Германии',body:'Полностью воображаемая заметка, не реальная новость.',kind:'fake'},meta('sn',3,60));
const coin=base.coins[0].id,other=base.coins[1].id,w=meta('sw',99,at),dump=appendStudioAttention(base,{coinId:coin,kind:'dump'},w),pump=appendStudioAttention(base,{coinId:coin},w);
assert(isStudioState(dump)&&isStudioState(pump));assert.equal(dump.attention[0].kind,'dump');assert.equal(pump.attention[0].kind,undefined);assert.deepEqual(dump.coins,base.coins);assert.deepEqual(dump.posts,base.posts);
assert.equal(appendStudioAttention(dump,{coinId:coin,kind:'dump'},{...w,createdTick:at+10}),dump);
assert.throws(()=>appendStudioAttention(dump,{coinId:coin},{...w,createdTick:at+10}),{code:'CONFLICT'});
assert.throws(()=>appendStudioAttention(dump,{coinId:other},meta('sw',100,at+119)),{code:'COOLDOWN'});
assert.throws(()=>appendStudioAttention(pump,{coinId:other,kind:'dump'},meta('sw',100,at+119)),{code:'COOLDOWN'});
assert.equal(appendStudioAttention(dump,{coinId:other},meta('sw',100,at+120)).attention.length,2);
assert.throws(()=>appendStudioAttention(base,{coinId:id('sc',900),kind:'dump'},w),{code:'NOT_FOUND'});
let capped=dump;for(let i=1;i<STUDIO_MAX_ATTENTION;i++)capped=appendStudioAttention(capped,{coinId:coin,...(i%2?{kind:'dump'}:{})},meta('sw',100+i,at+i*120));assert(isStudioState(capped));assert.throws(()=>appendStudioAttention(capped,{coinId:coin},meta('sw',100+STUDIO_MAX_ATTENTION+1,at+STUDIO_MAX_ATTENTION*120)),{code:'LIMIT'});
const build=s=>createMarket(seed,{count}).setStudio(s),eng=build(dump).seek(at-1),up=build(pump).seek(at-1),ref=build(base).seek(at-1),facts=m=>m.snapshot().coins.map(c=>[c.id,c.price,c.volume,c.baseReserve,c.quoteReserve]);
assert.deepEqual(facts(eng),facts(ref));assert.deepEqual(facts(up),facts(ref));assert(!eng.newsById(w.id)&&!eng.coin(coin).interestWave);assert(eng.coin(coin).context?.labels.length);
const themedNews=eng.newsById(base.posts[0].id);assert(themedNews.fictional&&themedNews.context?.labels.length);
const oldActors=eng.detail(coin).participants;assert.equal(oldActors.length,336);assert(oldActors.every(a=>a.cash>=0&&a.tokens>=0&&a.initialCash>0&&!a.awareNews?.some(x=>x.id===w.id)));
eng.seek(at);up.seek(at);ref.seek(at);assert.deepEqual(facts(eng),facts(ref));assert.deepEqual(facts(up),facts(ref));
const n=eng.newsById(w.id);assert(n.fictional&&n.scenarioKind==='risk-wave'&&n.context?.labels.length);assert.equal(n.delivery.recipients,(count+2)*336);assert.equal(n.delivery.pools,count+2);assert.equal(n.time,EPOCH+at);
assert.equal(up.newsById(w.id).scenarioKind,'interest-wave');assert.equal(eng.coin(coin).interestWave.kind,'dump');assert.equal(up.coin(coin).interestWave.kind,undefined);assert(!eng.coin(other).interestWave);
const a=eng.detail(coin).participants,b=ref.detail(coin).participants;assert.deepEqual(a.map(p=>[p.id,p.cash,p.tokens]),b.map(p=>[p.id,p.cash,p.tokens]));
let aware=0;for(const c of eng.snapshot().coins){const roster=eng.detail(c.id).participants;assert.equal(roster.length,NPC_ROSTER_SIZE);assert(roster.every(p=>p.awareNews?.some(x=>x.id===w.id&&x.time===EPOCH+at)));aware+=roster.length}assert.equal(aware,n.delivery.recipients);
const begin=performance.now(),from=EPOCH+at+1,to=EPOCH+at+90,hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex'),project=f=>[f.time,f.npcId,f.side,f.quantity,f.notional,f.markPrice];
for(const m of [eng,up,ref])m.seek(at+89);const rows=[eng,up,ref].map(m=>m.fills(coin,from,to,50000));const [dr,pr,rr]=rows;
assert.notDeepEqual(dr.map(project),pr.map(project));assert.notDeepEqual(dr.map(project),rr.map(project));
for(const f of rows.flat())assert(f.quantity>0&&f.notional>0&&f.price>0&&f.markPrice>0&&Math.abs(f.price/(f.notional/f.quantity)-1)<1e-8);
const summarize=(name,m,r)=>{const tagged=r.filter(x=>x.studioNewsId===w.id);const pa=m.detail(coin).participants;assert(pa.every(p=>p.cash>=0&&p.tokens>=0&&Number.isFinite(p.cash+p.tokens+p.costBasis)));return {name,allFills:r.length,actualBuys:r.filter(f=>f.side==='buy').length,actualSells:r.filter(f=>f.side==='sell').length,actualTaggedFills:tagged.length,taggedBuys:tagged.filter(f=>f.side==='buy').length,taggedSells:tagged.filter(f=>f.side==='sell').length,distinctTaggedNPCs:new Set(tagged.map(f=>f.npcId)).size,finalMark:m.coin(coin).price,actualExecutionSHA256:hash(r.map(project))}};
const summaries=[summarize('dump',eng,dr),summarize('pump',up,pr),summarize('control',ref,rr)];assert(summaries[0].taggedBuys>0&&summaries[0].taggedSells>0&&summaries[1].taggedBuys>0&&summaries[1].taggedSells>0);
const actors=eng.detail(coin).participants;assert(actors.every(p=>p.profile.expertise?.length&&p.analysis&&Number.isFinite(p.analysis.riskPerception)&&p.analysis.riskPerception>=0&&p.analysis.riskPerception<=100&&Number.isFinite(p.analysis.confidence)&&Array.isArray(p.analysis.evidence)&&p.analysis.evidence.length));
const stances=[...new Set(actors.map(x=>x.analysis.stance))],perceptions=new Set(actors.map(x=>x.analysis.riskPerception));assert(stances.length>=2&&perceptions.size>1);
const bars=eng.candles(coin,'1S',89);for(const q of bars){const tx=dr.filter(f=>f.time===q.time);assert(q.low>0&&q.high>=q.low);assert(Math.abs(q.volume-tx.reduce((s,x)=>s+x.notional,0))<Math.max(.0001,q.volume*1e-7));if(tx.length)assert(Math.abs(q.close/tx.at(-1).markPrice-1)<1e-8);}
assert.deepEqual(eng.fills(coin,EPOCH,EPOCH+at+1,50000),ref.fills(coin,EPOCH,EPOCH+at+1,50000));assert.deepEqual(build(dump).seek(at+89).fills(coin,from,to,50000),dr);
eng.seek(at+90);assert(!eng.coin(coin).interestWave);eng.seek(at-1);assert(!eng.newsById(w.id));assert.deepEqual(facts(eng),facts(ref.seek(at-1)));assert(!createMarket('another-owner-world',{count}).setStudio(dump).seek(at+60).coin(coin));
const comparisonSeeds=['qa-v17-neutral-2','qa-v17-neutral-3','qa-v17-neutral-4'],extra=[];
for(const trialSeed of comparisonSeeds){
 const source=structuredClone(base);for(const row of [...source.coins,...source.posts])row.seed=trialSeed;
 const tm={...w,seed:trialSeed},variants=[appendStudioAttention(source,{coinId:coin,kind:'dump'},tm),appendStudioAttention(source,{coinId:coin},tm),source];
 const evidence=variants.map((s,i)=>{const m=createMarket(trialSeed,{count}).setStudio(s).seek(at+89),r=m.fills(coin,from,to,50000);return {kind:['dump','pump','control'][i],fills:r.length,sells:r.filter(f=>f.side==='sell').length,mark:m.coin(coin).price,executionSHA256:hash(r.map(project))}});
 extra.push({seed:trialSeed,actualExecutionDiffers:evidence[0].executionSHA256!==evidence[1].executionSHA256,comparisons:evidence});
}
assert(extra.some(x=>x.actualExecutionDiffers));
// Geography labels are context, not a directional signal or nationality stereotype.
const neutralMeta=meta('sc',77,start),neutralId=neutralMeta.id;
const neutralStates=['Japan','Russia'].map(country=>appendStudioCoin(initialStudioState(),{name:country+' fictional exercise',ticker:'GEOQA',description:'Entirely fictional study setting.',theme:'world'},neutralMeta));
const neutralWorlds=neutralStates.map(s=>build(s).seek(start+89));assert(neutralWorlds.every(m=>m.coin(neutralId).topic==='world'));assert.notDeepEqual(neutralWorlds[0].coin(neutralId).context.labels,neutralWorlds[1].coin(neutralId).context.labels);
const neutralTapes=neutralWorlds.map(m=>m.fills(neutralId,EPOCH+start,EPOCH+start+90,50000).map(project));assert.deepEqual(...neutralTapes);
const neutralRisk=neutralWorlds.map(m=>m.detail(neutralId).participants.map(a=>[a.id,a.analysis.riskPerception,a.analysis.stance]));assert.deepEqual(...neutralRisk);
const fixture=JSON.parse(await readFile('engine/fixtures/v16-dump-qa.json','utf8'));assert(isStudioState(fixture.studio)&&isTradeAccount(fixture.account));const oldCoin=fixture.studio.coins[0].id,old=createMarket(fixture.seed,{count:fixture.count,model:'crowd-3'}).setStudio(fixture.studio).setPlayerFlow(fixture.account.marketFlow).seek(fixture.tick);assert.deepEqual(old.coin(oldCoin),fixture.oldMarketAtFixture);assert.equal(hash(old.fills(oldCoin,EPOCH+90,EPOCH+211,50000)),fixture.oldMarketFillSHA256);
const live=createMarket(fixture.seed,{count:fixture.count}).setStudio(fixture.studio).setPlayerFlow(fixture.account.marketFlow).seek(fixture.tick),newFill=applyTrade(fixture.account,{id:'qa-v17-fill',revision:fixture.account.revision,coinId:oldCoin,side:'buy',amount:3},live.coin(oldCoin),EPOCH+fixture.tick);assert(isTradeAccount(newFill));assert.equal(newFill.history[0].amm.flow.model,'crowd-5');assert.deepEqual(newFill.history.slice(1),fixture.account.history);assert.deepEqual(newFill.guestGrant,fixture.account.guestGrant);
const report={seed,count,classification:classifications,publishedContext:eng.seek(at).coin(coin).context,fictionalNewsContext:themedNews.context,affectedPools:n.delivery.pools,immediateAwareness:aware,rosterPerPool:NPC_ROSTER_SIZE,actualComparisons:summaries,additionalPredeterminedSeedComparisons:extra,distinctNPCStances:stances,distinctPerceptionValues:perceptions.size,actualBarsChecked:bars.length,sameTickMarkAndFundsUnchanged:true,prePublicationTapeUnchanged:true,sharedCooldown120:true,sharedLimit16:true,directionCollisionRejected:true,expiry90:true,privateIsolation:true,countryLabelNeutrality:{equalActualExecutions:neutralTapes[0].length,equalNPCPerceptionAndStance:neutralRisk[0].length},exactOldCrowd3Tape:true,oldLedgerAndBonusPreservedAfterNewFill:true,elapsedAuditMs:performance.now()-begin,method:'Seeded fictional game model, no real-world claims, nationality targeting, live markets or external activity; not a physical-device speed measurement.'};
const out=process.env.PULSE_QA_ARTIFACTS||'test-results/dump';await mkdir(out,{recursive:true});await writeFile(out+'/engine.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report));
