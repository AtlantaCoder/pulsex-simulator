// Independent large-population audit of synthetic, funded in-game accounts.
// Nothing from outside the game is accessed or acted upon.
import {createMarket,EPOCH,applyTrade,isTradeAccount,isStudioState,NPC_ROSTER_SIZE} from '../../engine/src/index.ts';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
const seed='qa-v16-population',count=120,end=220,first=40,expectedRoster=336;
assert.equal(NPC_ROSTER_SIZE,expectedRoster);
const e=createMarket(seed,{count,model:'crowd-3'}).seek(end),begin=performance.now(),snap=e.snapshot(),coldMs=performance.now()-begin;
const pop=snap.npcPopulation;assert(pop&&pop.total===40320&&pop.perPool===336);
assert.equal(snap.coins.length,120);
const ids=new Set(),execIDs=new Set(),goalTypes=new Map(),styles=new Set(),actorIds10=new Set(),actorIds60=new Set(),actorIndices=new Set(),bothSides=new Set();
let totalFills=0,buyFills=0,sellFills=0,checkedBars=0,positiveFunding=0,highIDFills=0,noNaN=0,initialCash=0,initialTokens=0;
const close=(a,b)=>Math.abs(a-b)<Math.max(1e-8,Math.max(Math.abs(a),Math.abs(b))*1e-6);
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
for(const [i,c] of snap.coins.entries()){
 const d=e.detail(c.id);assert(d&&d.participants.length===336&&c.npcCount===336);
 const unique=new Set(d.participants.map(n=>n.id));assert.equal(unique.size,336);
 for(const n of d.participants){
  assert(!ids.has(n.id));ids.add(n.id);
  assert(n.initialCash>0&&n.cash>=0&&n.tokens>=0&&Number.isFinite(n.cash+n.tokens+n.costBasis+n.initialCash+n.initialTokens));
  assert(n.profile&&typeof n.profile.goal==='string'&&n.profile.goal.length>0&&typeof n.profile.style==='string'&&Number.isFinite(n.profile.risk)&&n.profile.risk>=0&&n.profile.risk<=100);
  assert(n.memory&&n.memory.trades===n.buys+n.sells);
  goalTypes.set(n.profile.goal,(goalTypes.get(n.profile.goal)||0)+1);styles.add(n.profile.style);
  positiveFunding++;initialCash+=n.initialCash;initialTokens+=n.initialTokens;
 }
 assert(c.holders<=336&&c.holders>=0&&close(c.price,c.quoteReserve/c.baseReserve)&&close(c.marketCap,c.price*c.supply)&&close(c.liquidity,2*c.quoteReserve));
 const f=e.fills(c.id,Math.max(c.listedAt,EPOCH+first),EPOCH+end+1,50000);
 const a10=new Set(),a60=new Set(),sides=new Map(),byTime=new Map();
 for(const x of f){assert(x.source==='npc'&&unique.has(x.npcId));assert(x.price>0&&x.markPrice>0&&x.quantity>0&&x.notional>0&&Number.isFinite(x.price+x.markPrice+x.quantity+x.notional));assert(close(x.price,x.notional/x.quantity));
  totalFills++;if(x.side==='buy')buyFills++;else sellFills++;
  execIDs.add(x.npcId);const n=Number(x.npcId.split(':').at(-1));actorIndices.add(n);if(n>=256)highIDFills++;
  if(x.time>EPOCH+end-10){a10.add(x.npcId);actorIds10.add(x.npcId)}
  if(x.time>EPOCH+end-60){a60.add(x.npcId);actorIds60.add(x.npcId)}
  const s=sides.get(x.npcId)||new Set();s.add(x.side);sides.set(x.npcId,s);
  const a=byTime.get(x.time)||[];a.push(x);byTime.set(x.time,a);
 }for(const [key,s] of sides)if(s.size===2)bothSides.add(key);
 assert.equal(c.npcActive10s,a10.size);assert.equal(c.npcActive60s,a60.size);
 if(i%8===0){for(const bar of e.candles(c.id,'1S',60)){const arr=byTime.get(bar.time)||[];assert(bar.low>0&&bar.high>=bar.low&&close(bar.volume,arr.reduce((v,p)=>v+p.notional,0)));if(arr.length)assert(close(bar.close,arr.at(-1).markPrice));checkedBars++;}}
 noNaN++;
}
assert.equal(positiveFunding,40320);assert.equal(ids.size,40320);assert(actorIndices.has(335)&&highIDFills>0&&bothSides.size>0&&execIDs.size>10000&&goalTypes.size>1&&styles.size>1);
assert.equal(pop.active10s,actorIds10.size);assert.equal(pop.active60s,actorIds60.size);
const cumulative=performance.now()-begin;
const repeated=createMarket(seed,{count,model:'crowd-3'}).seek(end);const representative=snap.coins.find(c=>c.npcActive60s>50);assert(representative);
const tap=e.fills(representative.id,EPOCH+end-59,EPOCH+end+1,50000);assert.equal(hash(repeated.fills(representative.id,EPOCH+end-59,EPOCH+end+1,50000)),hash(tap));
assert.deepEqual(repeated.detail(representative.id).participants.map(n=>[n.id,n.cash,n.tokens,n.profile,n.memory]),e.detail(representative.id).participants.map(n=>[n.id,n.cash,n.tokens,n.profile,n.memory]));
// Verify the real prior wallet & exact historical crowd-2 model independently.
const old=JSON.parse(await readFile('engine/fixtures/v15-population-qa.json','utf8'));assert(isTradeAccount(old.account)&&isStudioState(old.studio));
const prev=createMarket(old.seed,{count:old.count,model:'crowd-2'}).setStudio(old.studio).setPlayerFlow(old.account.marketFlow).seek(old.tick);assert.equal(prev.detail(old.studio.coins[0].id).participants.length,72);assert.deepEqual(prev.coin(old.studio.coins[0].id),old.oldMarketAtFixture);
const upgraded=createMarket(old.seed,{count:old.count}).setStudio(old.studio).setPlayerFlow(old.account.marketFlow).seek(old.tick),coin=upgraded.coin(old.studio.coins[0].id);assert.equal(upgraded.detail(coin.id).participants.length,336);
const next=applyTrade(old.account,{id:'qa-v16-new-fill',revision:old.account.revision,coinId:coin.id,side:'buy',amount:3},coin,EPOCH+old.tick);assert(isTradeAccount(next)&&next.cash===old.account.cash-3);assert.equal(next.history[0].amm.flow.model,'crowd-5');assert.deepEqual(next.history.slice(1),old.account.history);assert.deepEqual(next.guestGrant,old.account.guestGrant);
// Risk is an outcome of the fictional engine, not a command to steal funds.
let risk, riskMarket=createMarket('qa-failure-case',{count:24,model:'crowd-3'});
for(let t=0;t<=1000&&!risk;t+=30){const s=riskMarket.seek(t).snapshot();const c=s.coins.find(c=>c.failure?.kind==='liquidity-loss'&&c.failure?.phase==='resolved');if(c)risk={id:c.id,tick:t,...c.failure}}
assert(risk&&typeof risk.explanation==='string'&&risk.explanation.length>0);
const rt=risk.time-EPOCH,riskCoin=riskMarket.seek(rt).coin(risk.id);assert(riskCoin&&riskCoin.failure);
const priorRisk=riskMarket.seek(Math.max(0,rt-1)).coin(risk.id);assert(priorRisk&&riskCoin.liquidity<priorRisk.liquidity,'Actual reserve loss must accompany modeled loss');
riskMarket.seek(rt+15);const afterRisk=riskMarket.coin(risk.id),riskTape=riskMarket.fills(risk.id,risk.time,risk.time+16,50000);
assert(riskTape.every(f=>f.notional>0&&f.quantity>0&&close(f.price,f.notional/f.quantity)));assert(afterRisk.quoteReserve>0&&afterRisk.baseReserve>0&&close(afterRisk.price,afterRisk.quoteReserve/afterRisk.baseReserve));
global.gc?.();const beforeHeap=process.memoryUsage().heapUsed,warm=[];
for(let t=end+1;t<=end+30;t++){const a=performance.now();e.seek(t).snapshot();e.candles(representative.id,'1S',60);warm.push(performance.now()-a)}
global.gc?.();const afterHeap=process.memoryUsage().heapUsed;warm.sort((a,b)=>a-b);
const report={seed,count,population:{funded:ids.size,pools:120,perPool:336,actualDistinctExecutingNPCsIn181Seconds:execIDs.size,executedBothSides:bothSides.size,actualUnique10Seconds:actorIds10.size,actualUnique60Seconds:actorIds60.size,totalActualFills:totalFills,buyFills,sellFills,actualFillsWithActorIndexAtLeast256:highIDFills,maxSeenActorIndex:Math.max(...actorIndices),initialCash,initialTokens,goals:Object.fromEntries(goalTypes),styleCount:styles.size},checkedBarCount:checkedBars,finiteCoinRows:noNaN,deterministicSameSeed:true,olderExactCrowd2Tape:true,legacyReceiptsAndBonusPreservedAfterNewTrade:true,fictionalRisk:{...risk,reservesBefore:priorRisk.liquidity,reservesAfter:riskCoin.liquidity,actualRiskWindowFills:riskTape.length},performance:{coldSnapshotMs:coldMs,auditWallMs:cumulative,warmTickChartP50Ms:warm[15],warmTickChartP95Ms:warm[28],warmTickChartMaxMs:warm.at(-1),postGcHeapMiB:[beforeHeap/2**20,afterHeap/2**20],method:'Targeted accelerated Node process. Not physical mobile FPS or server concurrency.'}};
const out=process.env.PULSE_QA_ARTIFACTS||'test-results/population';await mkdir(out,{recursive:true});await writeFile(out+'/engine.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report));
