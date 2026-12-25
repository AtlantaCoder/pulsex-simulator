import {describe,expect,it} from 'vitest';
import {createMarket,EPOCH,translateEngineText,type MarketPrint} from './src';

// Fictional-only, deterministic language-themed events. The fixture never
// calls a real market or attributes behavior to an ethnicity or nationality.
describe('additive Chinese-language fictional themes and finite demand wave',()=>{
 it('shows new creative labels without replacing old canonical identity',()=>{
  const m=createMarket('pulsex-lab-01',{count:120}),snapshot=m.snapshot(),themed=snapshot.coins.filter(c=>c.theme==='cn');
  expect(themed.length).toBeGreaterThanOrEqual(6);
  expect(snapshot.coins[0]).toMatchObject({id:'px-m6hq1n-0-1',name:'Glitch Finch',ticker:'FINCH'});
  for(const c of themed){expect(c.themeName).toMatch(/[\u4e00-\u9fff]/u);expect(c.ticker).toMatch(/^[A-Z0-9._-]+$/);expect(m.coin(c.id)?.id).toBe(c.id);expect(m.detail(c.id)?.news[0].theme).toBe('cn');}
  m.seek(165);const c=m.coin('px-m6hq1n-0-2')!;expect(c.theme).toBe('cn');expect(c.waveActive).toBe(true);expect(m.coin('px-m6hq1n-0-1')?.ticker).toBe('FINCH');
 });
 it('uses only executed funded large-holder buys to produce wave marks and quote volume',()=>{
  const m=createMarket('pulsex-lab-01',{count:120}),id='px-m6hq1n-0-2';
  const first=m.seek(150).coin(id)!;expect(first.waveActive).toBe(false);
  const c=m.seek(201).coin(id)!;expect(c.waveActive).toBe(true);const d=m.detail(id)!;
  const wave=m.fills(id,EPOCH+151,EPOCH+202,50000),large=wave.filter(p=>p.wave);
  expect(large.length).toBeGreaterThan(10);expect(large.every(p=>p.side==='buy'&&p.role==='Large holder'&&p.theme==='cn'&&p.notional>0&&p.quantity>0)).toBe(true);
  expect(c.price).toBeGreaterThan(first.price*2);
  expect(c.price).toBeCloseTo(c.quoteReserve/c.baseReserve,10);expect(c.marketCap).toBeCloseTo(c.price*c.supply,7);
  const all=m.fills(id,c.listedAt,EPOCH+202,50000),balances=new Map(d.participants.map(a=>[a.id,{cash:a.initialCash,tokens:a.initialTokens}]));
  for(const p of all){const a=balances.get(p.npcId)!;expect(a).toBeDefined();if(p.side==='buy'){a.cash-=p.notional;a.tokens+=p.quantity}else{a.cash+=p.notional;a.tokens-=p.quantity}expect(a.cash).toBeGreaterThanOrEqual(-1e-8);expect(a.tokens).toBeGreaterThanOrEqual(-1e-8);}
  for(const p of d.participants){expect(p.cash).toBeCloseTo(balances.get(p.id)!.cash,6);expect(p.tokens).toBeCloseTo(balances.get(p.id)!.tokens,6);expect(p.theme).toBe('cn')}
  const bars=m.candles(id,'1S',51);for(const b of bars){const f=wave.filter(p=>p.time===b.time),volume=f.reduce((a,p)=>a+p.notional,0);expect(Math.abs(b.volume-volume)).toBeLessThan(1e-7);if(f.length){expect(b.open).toBe(f[0].markPrice);expect(b.close).toBe(f.at(-1)!.markPrice)}else expect(b.volume).toBe(0)}
  expect(d.events.some(e=>e.time===EPOCH+151&&translateEngineText(e.label,'ru').includes('волна спроса'))).toBe(true);
  expect(d.news[0].trail.some(e=>e.time===EPOCH+151&&translateEngineText(e.label,'ru').includes('волна спроса'))).toBe(true);
  expect(m.seek(202).coin(id)?.waveActive).toBe(false);expect(m.seek(150).coin(id)).toEqual(first);
  expect(m.fills(id,EPOCH+151,EPOCH+202,50000)).toEqual([] as MarketPrint[]);
 });
});
