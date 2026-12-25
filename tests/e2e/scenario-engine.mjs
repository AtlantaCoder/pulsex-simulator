// ARCHIVAL: reproduce with fd3f1a1 (v1.5) and the matching bundle; for current no-limit behavior run waves-unlimited-{engine,browser}.mjs.
// Independent bounded sandbox market command proof. No public media, real data or money.
import {createMarket,EPOCH,initialStudioState,appendStudioCoin,appendStudioAttention,classifyStudioTopic,STUDIO_THEMES,STUDIO_MAX_ATTENTION,isStudioState,isTradeAccount} from '../../engine/src/index.ts';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
const count=24,seed='qa-context-lab',at=194,start=11,id=(kind,n)=>kind+'-00000000-0000-4000-8000-'+n.toString(16).padStart(12,'0'),meta=(kind,n,t)=>({seed,createdTick:t,id:id(kind,n),requestId:'scenario-proof-'+kind+'-'+n});
const political={name:'Трамп вымышленный игровой мем',ticker:'POLSIM',description:'Политика и выборы в полностью вымышленной учебной истории.',theme:'politics'},tech={name:'ИИ и роботы',ticker:'AISIM',description:'Artificial intelligence and neural networks.',theme:'ai'};
assert(STUDIO_THEMES.length>=14);
const classExamples=[['Трамп','politics'],['Trump','politics'],['AI neural model','ai'],['Gaming arcade','gaming'],['Football','sports'],['Moon and galaxy','space'],['Hardware','tech'],['Кино','culture'],['Panda','animals'],['Музыка','music'],['Pizza','food'],['Physics','science'],['Forest','nature'],['China','cn'],['Unclassified character','classic']];
const classifications=classExamples.map(([text,want])=>{const seen=classifyStudioTopic(text);assert.equal(seen,want,'classifier: '+text);return{fictionalKeyword:text,category:seen}});
let before=appendStudioCoin(initialStudioState(),political,meta('sc',1,start));before=appendStudioCoin(before,tech,meta('sc',2,start));
const key=before.coins[0].id,second=before.coins[1].id,w=meta('sw',99,at),state=appendStudioAttention(before,{coinId:key},w);assert.equal(state.attention.length,1);assert(isStudioState(state));assert.deepEqual(state.coins,before.coins);assert.deepEqual(state.posts,before.posts);
assert.equal(appendStudioAttention(state,{coinId:key},{...w,createdTick:at+10}),state);
assert.throws(()=>appendStudioAttention(state,{coinId:second},meta('sw',100,at+119)),{code:'COOLDOWN'});
const next=appendStudioAttention(state,{coinId:second},meta('sw',100,at+120));assert.equal(next.attention.length,2);
assert.throws(()=>appendStudioAttention(before,{coinId:id('sc',200)},w),{code:'NOT_FOUND'});
let max=state;for(let i=1;i<STUDIO_MAX_ATTENTION;i++)max=appendStudioAttention(max,{coinId:key},meta('sw',200+i,at+i*120));assert(isStudioState(max));assert.throws(()=>appendStudioAttention(max,{coinId:key},meta('sw',200+STUDIO_MAX_ATTENTION+1,at+STUDIO_MAX_ATTENTION*120)),{code:'LIMIT'});
const build=s=>createMarket(seed,{count,model:'crowd-2'}).setStudio(s),eng=build(state).seek(at-1),control=build(before).seek(at-1);
const facts=e=>e.snapshot().coins.map(c=>[c.id,c.price,c.volume,c.baseReserve,c.quoteReserve]);assert.deepEqual(facts(eng),facts(control));assert(!eng.newsById(w.id));assert(!eng.coin(key).interestWave);assert.equal(eng.coin(key).topic,'politics');assert.equal(eng.coin(second).topic,'ai');
const beforeNPC=eng.detail(key).participants;assert(beforeNPC.length===72&&beforeNPC.every(n=>n.initialCash>0&&n.cash>=0&&n.tokens>=0&&!n.awareNews?.some(x=>x.id===w.id)));
eng.seek(at);control.seek(at);assert.deepEqual(facts(eng),facts(control),'No artificial price, volume or reserve changes on command tick');
const notice=eng.newsById(w.id);assert(notice?.fictional&&notice.scenarioKind==='interest-wave'&&notice.topic==='politics');assert.equal(notice.time,EPOCH+at);
const active=eng.snapshot().coins.filter(c=>c.listedAt<=EPOCH+at&&c.listedUntil>=EPOCH+at);assert.equal(notice.delivery.recipients,active.length*72);assert.equal(notice.delivery.pools,active.length);
assert.equal(eng.coin(key).interestWave.id,w.id);assert(!eng.coin(second).interestWave);
const actors=eng.detail(key).participants;for(const a of actors){assert(a.awareNews?.some(x=>x.id===w.id&&x.time===EPOCH+at));assert(a.cash>=0&&a.tokens>=0&&a.initialCash>0)};
assert.deepEqual(actors.map(a=>[a.id,a.cash,a.tokens]),control.detail(key).participants.map(a=>[a.id,a.cash,a.tokens]));
eng.seek(at+60);control.seek(at+60);const from=EPOCH+at+1,to=EPOCH+at+61,trade=eng.fills(key,from,to,50000),plain=control.fills(key,from,to,50000),hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
assert.notEqual(hash(trade),hash(plain));const marked=trade.filter(x=>x.studioNewsId===w.id),buys=marked.filter(x=>x.side==='buy'),sells=marked.filter(x=>x.side==='sell');assert(marked.length>0&&buys.length>0&&sells.length>0);assert(marked.every(x=>x.source==='npc'&&x.time>=from&&x.time<to));
for(const f of trade){assert(f.notional>0&&f.quantity>0&&f.markPrice>0&&Math.abs(f.price/(f.notional/f.quantity)-1)<1e-8)}
const after=eng.detail(key).participants;assert(after.every(n=>n.cash>=0&&n.tokens>=0&&Number.isFinite(n.cash+n.tokens+n.costBasis)));
const candle=eng.candles(key,'1S',60);for(const q of candle){const tx=trade.filter(x=>x.time===q.time);assert(q.low>0&&q.high>=q.low);assert(Math.abs(q.volume-tx.reduce((s,x)=>s+x.notional,0))<Math.max(.0001,q.volume*1e-7));if(tx.length)assert(Math.abs(q.close/tx.at(-1).markPrice-1)<1e-8);}
assert.deepEqual(eng.fills(key,EPOCH,EPOCH+at+1,50000),control.fills(key,EPOCH,EPOCH+at+1,50000));
const replay=build(state).seek(at+60);assert.deepEqual(replay.fills(key,from,to,50000),trade);
const other=createMarket('private-other-owner',{count,model:'crowd-2'}).setStudio(state).seek(at+60);assert(!other.newsById(w.id));assert(!other.coin(key));assert(!build(before).seek(at+60).newsById(w.id));
eng.seek(at+90);assert(!eng.coin(key).interestWave);eng.seek(at-1);assert(!eng.newsById(w.id));assert.deepEqual(facts(eng),facts(control.seek(at-1)));
const variant=appendStudioCoin(initialStudioState(),{...political,name:'Neural AI',description:'AI neural robot simulation',theme:'ai'},meta('sc',1,start));
const politicalWorld=createMarket(seed,{count,model:'crowd-2'}).setStudio(appendStudioCoin(initialStudioState(),political,meta('sc',1,start))).seek(start+89),aiWorld=createMarket(seed,{count,model:'crowd-2'}).setStudio(variant).seek(start+89);
const politicsTape=politicalWorld.fills(key,EPOCH+start,EPOCH+start+90,50000),aiTape=aiWorld.fills(key,EPOCH+start,EPOCH+start+90,50000);
const executions=rows=>rows.map(f=>[f.time,f.npcId,f.side,f.quantity,f.notional,f.markPrice]);
assert.notDeepEqual(executions(politicsTape),executions(aiTape),'same identity and seed, theme must change actual funded decisions, not only annotation');
const politicalExec=executions(politicsTape),aiExec=executions(aiTape),changedExecutions=politicalExec.filter((row,i)=>JSON.stringify(row)!==JSON.stringify(aiExec[i])).length;
const affinityRoster=politicalWorld.detail(key).participants;assert(affinityRoster.some(a=>a.interests?.includes('politics'))&&affinityRoster.some(a=>a.interests?.includes('ai'))&&affinityRoster.every(a=>a.cash>=0&&a.tokens>=0));
const fixture=JSON.parse(await readFile('engine/fixtures/v141-prior-launch-review.json','utf8'));assert(isStudioState(fixture.studio)&&isTradeAccount(fixture.account));assert(fixture.account.guestGrant&&fixture.account.history.length>0);
const out={seed,count,classification:classifications,totalSupportedThemes:STUDIO_THEMES.length,commandTick:at,receipt:{pools:notice.delivery.pools,recipients:notice.delivery.recipients},initialAndActualNPCs:actors.length,actualExecutionCount:trade.length,themeComparison:{sameCoinId:key,sameSeed:seed,politicalFills:politicsTape.length,aiFills:aiTape.length,changedFundedExecutions:changedExecutions,matchedPoliticalNPCs:affinityRoster.filter(a=>a.interests?.includes('politics')).length,matchedAINPCs:affinityRoster.filter(a=>a.interests?.includes('ai')).length},baselineExecutionCount:plain.length,actualTaggedFills:marked.length,actualTaggedBuys:buys.length,actualTaggedSells:sells.length,uniqueTaggedActors:new Set(marked.map(x=>x.npcId)).size,ohlcBarsChecked:candle.length,sameTickMarkAndFundsUnchanged:true,prePublicationTapeEqual:true,expiryAtTick:at+90,cooldownTicks:120,maxCommands:STUDIO_MAX_ATTENTION,privateIsolation:true,priorLedgerValid:true,allMoneyVirtual:true};
const dir=process.env.PULSE_QA_ARTIFACTS||'test-results/scenario';await mkdir(dir,{recursive:true});await writeFile(dir+'/engine.json',JSON.stringify(out,null,2)+'\n');console.log(JSON.stringify(out));
