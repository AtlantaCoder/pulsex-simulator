import {describe,expect,it} from 'vitest';
import {createMarket,EPOCH} from './src';

// The fictional theme is language/graphic flavor only. Use actual deterministic
// future listing and account tape; never construct fake market rows for the test.
describe('fictional language-themed demand episode',()=>{
 it('adds themed labels and funded NPC buy waves without rewriting canonical IDs or injecting marks',()=>{
   const e=createMarket('pulsex-lab-01',{count:120}),base=e.snapshot();
   const earlyIds=new Set(base.coins.map(c=>c.id));
   expect(base.coins.some(c=>c.theme==='cn'&&/[\u3400-\u9fff]/u.test(c.themeName??''))).toBe(true);
   let selected:ReturnType<typeof e.coin>=null;
   for(let tick=0;tick<=2200&&!selected;tick+=10){
     const s=e.seek(tick).snapshot();
     for(const c of s.coins.filter(c=>c.theme==='cn'&&c.waveActive&&c.listedUntil-s.time>=20)){
       const wave=e.fills(c.id,Math.max(c.listedAt,c.marketTime-10),c.marketTime+1,50000);
       if(wave.some(p=>p.wave&&p.side==='buy')){selected=c;break}
     }
   }
   expect(selected).not.toBeNull();const c=selected!,d=e.detail(c.id)!;
   expect(c.id).toMatch(/^px-[a-z0-9]+-[a-z0-9]+-[a-z0-9]+$/);expect(earlyIds.has(c.id)).toBe(false);expect(/[\u3400-\u9fff]/u.test(c.themeName??'')).toBe(true);
   // Frozen v1.2 seed/tick fixture: additive creative theme cannot rename an
   // old canonical listing ID/ticker or introduce a second incompatible pool.
   expect(e.seek(160).coin('px-m6hq1n-0-2')).toMatchObject({name:'Loop Carousel',ticker:'LOCA11'});e.seek(c.marketTime-EPOCH);
   // Reconstruct each hypothetical actor's accounts from actual listing prints.
   const actors=new Map(d.participants.map(a=>[a.id,{cash:a.initialCash,tokens:a.initialTokens,buys:0,sells:0}]));
   const tape=[];
   for(let t=c.listedAt;t<=c.marketTime;t+=15)tape.push(...e.fills(c.id,t,Math.min(t+15,c.marketTime+1),50000));
   const wave=tape.filter(f=>f.wave&&f.side==='buy');expect(wave.length).toBeGreaterThan(0);
   expect(new Set(wave.map(f=>f.npcId)).size).toBeGreaterThan(0);
   let waveNotional=0;
   for(const f of tape){
     const a=actors.get(f.npcId)!;expect(a).toBeDefined();expect(Number.isFinite(f.price+f.quantity+f.notional+f.markPrice)).toBe(true);
     if(f.side==='buy'){expect(a.cash+Math.max(1e-8,a.cash*1e-8)).toBeGreaterThanOrEqual(f.notional);a.cash-=f.notional;a.tokens+=f.quantity;a.buys++;}
     else {expect(a.tokens+Math.max(1e-8,a.tokens*1e-8)).toBeGreaterThanOrEqual(f.quantity);a.tokens-=f.quantity;a.cash+=f.notional;a.sells++;}
     if(f.wave&&f.side==='buy')waveNotional+=f.notional;
   }
   expect(waveNotional).toBeGreaterThan(0);
   for(const a of d.participants){const r=actors.get(a.id)!;expect(Math.abs(a.cash-r.cash)).toBeLessThanOrEqual(Math.max(1e-8,Math.abs(a.cash)*1e-8));expect(Math.abs(a.tokens-r.tokens)).toBeLessThanOrEqual(Math.max(1e-8,Math.abs(a.tokens)*1e-8));expect(a.buys).toBe(r.buys);expect(a.sells).toBe(r.sells);}
   // Wave price and volume must agree with the exact same tape, including
   // partial buckets (there is no separate pump-price trajectory).
   for(const b of e.candles(c.id,'5S',10)){
     const marks=e.fills(c.id,b.time,Math.min(b.time+5,c.marketTime+1),50000);
     expect(Math.abs(b.volume-marks.reduce((sum,f)=>sum+f.notional,0))).toBeLessThanOrEqual(.011);
     if(marks.length){expect(b.open).toBeCloseTo(marks[0].markPrice,8);expect(b.close).toBeCloseTo(marks.at(-1)!.markPrice,8);}
     else expect(b.volume).toBe(0);
   }
   expect(c.price).toBeCloseTo(c.quoteReserve/c.baseReserve,8);expect(c.marketCap).toBeCloseTo(c.supply*c.price,2);
   e.seek(0);expect(e.snapshot().coins.map(c=>[c.id,c.name,c.ticker])).toEqual(base.coins.map(c=>[c.id,c.name,c.ticker]));expect(e.detail(c.id)).toBeNull();
 },60000);
});
