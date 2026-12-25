import {describe,expect,it} from 'vitest';
import {createMarket,EPOCH,MAX_TICK,TIMEFRAMES,SCENARIOS,translateEngineText,type Timeframe} from './src';
const count=36;
describe('deterministic educational market',()=>{
 it('replays the whole market and historical candles, including a rewind',()=>{
  const a=createMarket('replay',{count}),b=createMarket('replay',{count});for(let i=0;i<78;i++)a.step(2);b.seek(156);
  expect(a.snapshot()).toEqual(b.snapshot());const id=a.snapshot().coins[0].id;a.candles(id,'1M');a.seek(133);b.seek(133);
  expect(a.candles(id,'1M')).toEqual(b.candles(id,'1M'));expect(a.snapshot()).toEqual(b.snapshot());
 });
 it('separates seeds and never accepts a foreign identifier',()=>{
  const a=createMarket('a'),b=createMarket('b');expect(a.snapshot().coins[0].price).not.toBe(b.snapshot().coins[0].price);
  expect(b.detail(a.snapshot().coins[0].id)).toBeNull();expect(a.grade(b.snapshot().cases[0].id,0)).toBeNull();
 });
 it('bounds time, capacity, and malformed inputs',()=>{
  expect(createMarket('cap',{count:2000}).count).toBe(1000);expect(createMarket('floor',{count:-10}).count).toBe(1);
  const a=createMarket('bounds');expect(a.seek(-1).tick).toBe(0);expect(a.seek(MAX_TICK+1).tick).toBe(MAX_TICK);
  expect(a.seek(NaN).tick).toBe(0);expect(a.detail('not-a-real-coin')).toBeNull();expect(a.grade('bad',0)).toBeNull();
  expect(a.candles(a.snapshot().coins[0].id,'bad' as Timeframe)).toEqual([]);
 });
 it('maintains finite long-horizon invariants on 1000 archived-model pools and the current 120-pool live population',()=>{
  // The repeated 1000-pool sweep retains the archived invariant; the newer
  // 336-person rosters also face every horizon at the actual default size.
  // Causality QA separately checks a current 1000-pool maximum-tick cold seek.
  for(const [count,model] of [[1000,'crowd-2'],[120,'crowd-5']] as const){
   const m=createMarket('long-audit',{count,model});for(const t of [0,1,3599,3600,604800,1e6,MAX_TICK]){
    const s=m.seek(t).snapshot();expect(s.coins).toHaveLength(count);expect(new Set(s.coins.map(c=>c.id)).size).toBe(count);
    let valid=true;for(const c of s.coins){valid&&=c.listedAt<=s.time&&c.price>0&&c.holders>=1&&c.volume>=0&&c.marketCap>0&&
     c.devPct<=c.topPct&&c.topPct<=100&&c.botPct>=0&&c.botPct<=100&&Object.values(c).every(v=>typeof v!=='number'||Number.isFinite(v))&&c.sparkline.every(Number.isFinite)}
    expect(valid).toBe(true);
   }
  }
 },240000);
 it('differentiates all nine named price/participation trajectories',()=>{
  // A quiet second may legitimately share the same mark across scenarios.
  // Compare actual causal price and execution-count paths across three lanes.
  const values=SCENARIOS.map(s=>{const m=createMarket('same',{count:3,scenario:s});return JSON.stringify(Array.from({length:21},(_,i)=>m.seek(i*5).snapshot().coins.map(c=>[c.price,c.buys5m,c.sells5m])))});
  expect(new Set(values).size).toBe(SCENARIOS.length);
 });
 it('links every story to coins actually listed and records news/events in order',()=>{
  const m=createMarket('desk',{count});for(const t of [0,119,404,1380]){const s=m.seek(t).snapshot();for(const n of s.news){
   expect(n.fictional).toBe(true);expect(n.time).toBeLessThanOrEqual(s.time);expect(n.trail.at(-1)!.time).toBeLessThanOrEqual(s.time);
   for(const cid of n.coinIds){const detail=m.detail(cid)!;expect(detail.news.map(x=>x.id)).toContain(n.id);expect(detail.coin.listedAt).toBeGreaterThan(n.time)}
  }}
 });
 it('lets a developing report precede the first two NPC creations',()=>{
  const m=createMarket('news',{count:3});const before=m.seek(108).snapshot();
  const report=before.news.find(n=>n.time===before.time)!;expect(report.coinIds).toEqual([]);
  expect(m.seek(111).snapshot().news.find(n=>n.id===report.id)!.coinIds).toHaveLength(1);
  expect(m.seek(117).snapshot().news.find(n=>n.id===report.id)!.coinIds).toHaveLength(2);
 });
 it('supports all nine NPC archetypes, activity attribution, and launch-time sniper history',()=>{
  const m=createMarket('people',{count}),c=m.snapshot().coins[0],d=m.detail(c.id)!;
  expect(new Set(d.participants.map(p=>p.role)).size).toBe(9);const ids=d.participants.map(p=>p.id);
  for(const a of d.activity)expect(ids).toContain(a.npcId);
  expect(d.activity.at(-1)!.npcId).toBe(d.participants[6].id);expect(d.activity.every(a=>a.time<=EPOCH)).toBe(true);
 });
 it('retains historic delisted coins while denying future listings',()=>{
  const m=createMarket('history',{count:3});const c=m.snapshot().coins[2];const after=m.seek(600).snapshot().coins[2];
  expect(c.id).not.toBe(after.id);expect(m.detail(c.id)?.coin.ticker).toBe(c.ticker);
  expect(m.seek(0).detail(after.id)).toBeNull();
 });
 it('offers evidence-backed cases and rejects invalid grades; benign projects have no case',()=>{
  const m=createMarket('cases');const snap=m.snapshot(),kinds=new Set<string>();
  for(const c of snap.cases){kinds.add(c.kind);expect(new Set(c.options).size).toBe(4);
   expect(c.options.filter((_,i)=>m.grade(c.id,i)?.correct)).toHaveLength(1);expect(m.grade(c.id,-1)).toBeNull();expect(m.grade(c.id,1.2)).toBeNull();
   expect(m.investigationKind(c.id)).toBe(c.kind);expect(m.detail(c.coinId)).not.toBeNull();expect(c.timeline.some(x=>x.kind==='resolution')).toBe(true);
  }
  expect(kinds.size).toBe(9);expect(snap.coins.some(c=>!m.detail(c.id)?.cases.length)).toBe(true);
 });
 it('makes all OHLCV bars well-formed and latest price agrees on every timeframe',()=>{
  const m=createMarket('ohlc').seek(125);for(const c of [m.snapshot().coins[0],m.snapshot().coins[29]])for(const frame of TIMEFRAMES){
   const candles=m.candles(c.id,frame,19);expect(candles.length).toBeGreaterThan(0);expect(candles.length).toBeLessThanOrEqual(19);
   for(const [i,bar] of candles.entries()){
    if(i)expect(bar.time).toBeGreaterThan(candles[i-1].time);expect(bar.low).toBeLessThanOrEqual(Math.min(bar.open,bar.close));expect(bar.high).toBeGreaterThanOrEqual(Math.max(bar.open,bar.close));
    expect(bar.volume).toBeGreaterThanOrEqual(0);expect(Object.values(bar).every(Number.isFinite)).toBe(true);
   }expect(candles.at(-1)!.close).toBe(c.price);
  }
 });
 it('rolls up real lower bars into the exact higher candle incl. volume',()=>{
  const m=createMarket('rollup').seek(120);const id=m.snapshot().coins[29].id;const fine=m.candles(id,'1S',160),coarse=m.candles(id,'1M',8);
  const b=coarse.find(x=>x.time===EPOCH+60)!;const r=fine.filter(x=>x.time>=b.time&&x.time<b.time+60);
  expect(r).toHaveLength(60);expect(b.open).toBe(r[0].open);expect(b.high).toBe(Math.max(...r.map(x=>x.high)));expect(b.low).toBe(Math.min(...r.map(x=>x.low)));
  expect(b.close).toBe(r.at(-1)!.close);expect(b.volume).toBeCloseTo(r.reduce((a,x)=>a+x.volume,0),6);
 });
 it('preserves partial last bucket after looking into a later closed bucket',()=>{
  const m=createMarket('rewind'),n=createMarket('rewind');const id=m.snapshot().coins[29].id;
  m.seek(110).candles(id,'1M',30);expect(m.seek(33).candles(id,'1M',30)).toEqual(n.seek(33).candles(id,'1M',30));
 });
 it('keeps canonical price coherent on sparse-to-live and mature tape boundaries',()=>{
  const m=createMarket('boundaries');for(const t of [2,3598,3599,3600,3601,3619,3701,8192]){
   m.seek(t);const c=m.snapshot().coins[29];expect(m.candles(c.id,'1S',1)[0].close).toBe(c.price);
  }
 });
 it('translates generated narrative elements without changing identity or state',()=>{
  const m=createMarket('lang',{count}),s=m.snapshot(),n=s.news[0],c=s.cases[0];for(const text of [n.title,n.body,...n.trail.map(x=>x.label),c.title,c.explanation,...c.options]){
   expect(translateEngineText(text,'ru')).not.toBe(text);expect(translateEngineText(text,'en')).toBe(text);
  }
  expect(translateEngineText(s.coins[0].name,'ru')).toBe(s.coins[0].name);
 });
});
