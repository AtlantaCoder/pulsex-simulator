// Independent deterministic private-market QA. No network or live assets.
// node --expose-gc --import tsx tests/e2e/studio-soak.mjs
import assert from 'node:assert/strict';
import {writeFileSync,mkdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {performance} from 'node:perf_hooks';
import {createMarket,EPOCH,initialStudioState,appendStudioCoin,appendStudioPost,isStudioState} from '../../engine/src/index.ts';
const seed='qa-game-studio-v14', meta=(kind,n,t)=>({seed,createdTick:t,id:kind+'-00000000-0000-4000-8000-'+n.toString(16).padStart(12,'0'),requestId:'qa-studio-'+kind+'-'+n});
const a=meta('sc',1,12),b=meta('sc',2,14);
const draft=(ticker)=>({name:'Lunar Badger '+ticker,ticker,description:'A fictional character in a private game scenario.',theme:'space'});
const story=(kind,coinId=a.id)=>({title:'Dispatch '+kind,body:'Fictional studio signal for a synthetic local market.',kind,coinId});
let base=appendStudioCoin(initialStudioState(),draft('BADGER'),a);base=appendStudioCoin(base,draft('MOON'),b);for(const coin of base.coins){delete coin.broadcastLaunch;delete coin.contextual;}
const pair=x=>createMarket(seed,{count:3,model:'crowd-2'}).setStudio(x);
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const close=(a,b)=>Math.abs(a-b)<Math.max(1e-8,Math.abs(a)*1e-6);
const events=[];
for(const [i,kind] of ['report','rumor','fake','debunk'].entries()){
 const m=meta('sn',i+101,133),s=appendStudioPost(base,story(kind),m); // This focused historical test models v1.4 dispatches; v1.4.1 global broadcasts are checked independently.
 delete s.posts.at(-1).broadcast;delete s.posts.at(-1).contextual;const n=pair(s),baseline=pair(base),other=pair(s);
 assert(isStudioState(s));n.seek(11);assert.equal(n.coin(a.id),null);assert.equal(n.detail(a.id),null);assert.deepEqual(n.candles(a.id,'1S',500),[]);assert.equal(n.newsById(m.id),null);
 n.seek(132);baseline.seek(132);assert.equal(n.newsById(m.id),null);assert(!n.snapshot().news.some(v=>v.id===m.id));assert(!n.detail(a.id).events.some(v=>v.newsId===m.id));
 assert.deepEqual(n.fills(a.id,EPOCH+12,EPOCH+133,50000),baseline.fills(a.id,EPOCH+12,EPOCH+133,50000),'future post rewrote old fills');
 n.seek(320);baseline.seek(320);other.seek(320);const news=n.newsById(m.id);
 assert(news&&news.fictional&&news.creator==='player'&&news.studioKind===kind&&news.coinIds.includes(a.id));
 assert(n.detail(a.id).events.some(v=>v.newsId===m.id));assert(n.detail(a.id).news.some(v=>v.id===m.id));
 const tape=n.fills(a.id,EPOCH+133,EPOCH+251,50000),blank=baseline.fills(a.id,EPOCH+133,EPOCH+251,50000);
 const tagged=tape.filter(f=>f.studioNewsId===m.id);assert(tagged.length>0&&tagged.every(f=>f.time>EPOCH+m.createdTick&&f.time<=EPOCH+m.createdTick+90));assert(blank.every(f=>!f.studioNewsId));assert(n.fills(a.id,EPOCH+224,EPOCH+321,50000).every(f=>!f.studioNewsId));assert.notEqual(hash(tape),hash(blank),'must affect actual executions, not a cosmetic badge');
 assert.deepEqual(tape,other.fills(a.id,EPOCH+133,EPOCH+251,50000));
 assert.deepEqual(n.fills(b.id,EPOCH+14,EPOCH+320,50000),baseline.fills(b.id,EPOCH+14,EPOCH+320,50000),'unlinked coin changed');
 const accounts=n.detail(a.id).participants;assert(accounts.length>=64&&new Set(accounts.map(x=>x.id)).size===accounts.length);
 for(const p of accounts)assert(p.initialCash>0&&p.cash>=0&&p.tokens>=0&&Number.isFinite(p.cash+p.tokens+p.costBasis));
 const byTime=new Map();for(const f of tape){
  assert(f.source==='npc'&&f.price>0&&f.markPrice>0&&f.quantity>0&&f.notional>0);assert(close(f.price,f.notional/f.quantity));
  const arr=byTime.get(f.time)||[];arr.push(f);byTime.set(f.time,arr);
 }
 const bars=n.candles(a.id,'1S',500);for(const q of bars.filter(q=>q.time>=EPOCH+133&&q.time<EPOCH+251)){
  const fills=byTime.get(q.time)??[];assert(close(q.volume,fills.reduce((sum,f)=>sum+f.notional,0)));
  if(fills.length){assert(close(q.close,fills.at(-1).markPrice));assert(q.high>=q.low&&q.low>0);}
 }
 n.seek(132);assert(!n.newsById(m.id));assert.deepEqual(n.fills(a.id,EPOCH+12,EPOCH+133,50000),baseline.fills(a.id,EPOCH+12,EPOCH+133,50000));
 events.push({kind,npc:accounts.length,baselineFills:blank.length,affectedPeriodFills:tape.length,directlyTaggedWithin90s:tagged.length,actors:new Set(tape.map(f=>f.npcId)).size,baselineSha256:hash(blank),withDispatchSha256:hash(tape),checked1sBars:bars.filter(q=>q.time>=EPOCH+133&&q.time<EPOCH+251).length});
}
let capped=base;
for(let i=3;i<=12;i++)capped=appendStudioCoin(capped,draft('TOK'+i),meta('sc',i,14+i));
for(let i=1;i<=40;i++)capped=appendStudioPost(capped,story(['report','rumor','fake','debunk'][i%4],capped.coins[i%12].id),meta('sn',i,32+i*3));
assert(isStudioState(capped));assert.throws(()=>appendStudioCoin(capped,draft('EXTRA'),meta('sc',98,300)),{code:'LIMIT'});
assert.throws(()=>appendStudioPost(capped,story('fake'),meta('sn',98,300)),{code:'LIMIT'});
assert.throws(()=>appendStudioPost(base,{...story('rumor'),title:'<em>QA</em>'},meta('sn',80,133)),{code:'INVALID'});
const stats={}, rounds=[[120,60,3600],[1000,360,3600]];
for(const [count,step,end] of rounds){
 const game=createMarket(seed,{count,model:'crowd-2'}).setStudio(capped),times=[],heaps=[];let coinRows=0,rosterRows=0,records=0;let cohort;const started=performance.now();
 for(let t=0;t<=end;t+=step){const before=performance.now(),snap=game.seek(t).snapshot();times.push(performance.now()-before);
  assert.equal(snap.coins.length,count+capped.coins.filter(c=>c.createdTick<=t).length);assert(snap.news.every(n=>n.time<=snap.time&&n.fictional));
  for(const c of snap.coins){assert(c.price>0&&c.baseReserve>0&&c.quoteReserve>0&&c.holders>=0&&Number.isFinite(c.price+c.volume+c.marketCap));assert(close(c.price,c.quoteReserve/c.baseReserve));coinRows++}
  if(t>0){const d=game.detail(a.id);assert(d&&d.events.every(e=>e.time<=snap.time)&&d.fills.every(f=>f.time<=snap.time));const ids=d.participants.map(p=>p.id);if(cohort)assert.deepEqual(ids,cohort);else cohort=ids;
   assert(ids.length>=64);for(const p of d.participants){assert(p.cash>=0&&p.tokens>=0&&p.initialCash>0&&Number.isFinite(p.cash+p.tokens+p.costBasis));rosterRows++}records+=d.fills.length;}
  if(t%(step*5)===0){global.gc?.();heaps.push(+(process.memoryUsage().heapUsed/2**20).toFixed(2))}
 }
 times.sort((a,b)=>a-b);stats[count]={virtualSeconds:end,samplingEverySeconds:step,snapshots:times.length,coinRows,rosterRows,recentFillsInspected:records,wallMs:Math.round(performance.now()-started),snapshotMs:{p50:+times[Math.floor(times.length*.5)].toFixed(2),p95:+times[Math.floor(times.length*.95)].toFixed(2),max:+times.at(-1).toFixed(2)},postGcHeapMiB:heaps};console.log(JSON.stringify(stats[count]));
}
const folder=process.env.PULSE_QA_ARTIFACTS||'test-results/studio';mkdirSync(folder,{recursive:true});writeFileSync(folder+'/engine.json',JSON.stringify({seed,node:process.version,events,stats,limits:{coins:12,posts:40},method:'Accelerated virtual time; repeated observations are not unique fills. Not a real phone measurement.'},null,2)+'\n');
