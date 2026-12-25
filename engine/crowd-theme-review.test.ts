import {createHash} from 'node:crypto';
import {describe,expect,it} from 'vitest';
import {createMarket,EPOCH,applyTrade,initialTradeAccount,isTradeAccount,type TradeAccount} from './src';
import {roles} from './src/content';
import oldTheme from './fixtures/v12-themed-paper-account.json';

// Real v1.2 c27b6e0 identity digests captured independently BEFORE themed changes.
// An ornamental feature must not silently change a durable ledger/watchlist key.
const identityChecks=[
 [0,'80d99a6d8020d2604762f01de542f0525f156bc3bd2df0d1f22d917d36978424'],
 [40,'219affc1c5f9d26776866fe6c531d33b3196e693c10b4d0d8ff3448d93c5d3d2'],
 [120,'9b80c1bfe8fba13dd9c5c03695448a71af3cbe4b4529b1a7fb8545cb4b320fed'],
 [500,'1bcde35a74dc137ec83f97ce939714dbf75969117b3637afb053ee1a79101bea'],
 [1300,'c8ef3e1278a0873aa84e382b1fd1954cb3e0126c34eb4f02eeb7bafcb6644f5b'],
 [2200,'cafa4df317fd7354cbe4c1e44458d3801f2cff2336061e50badaa729345b1982'],
] as const;
const linkedChecks=new Map<number,string>([
 [0,'cce36ce9aebffddcdfaa10a56f23392dc397c2d7626102c8e642c35a31fa021f'],
 [40,'176d121cac53094fa38ecae4685c303147da44262228b93a430728f5abeca24b'],
 [120,'12ec1a08682a0e48eb0d870acf31ab048b9e76945769823066e8013b7f35fa5a'],
 [500,'112ee83885d0c4e2cc034c1b5676e29ac5c88c7260db6ac77c074d4133bb577a'],
 [1300,'3f36abc2071f57e7754492b663bb7679513afa2a47dec88667ecdfd2819c3cbe'],
 [2200,'b42c9c48a286850e9cd77de1c1d7609aae85e909b792e48d9d4c5b4267f12000'],
]);
const seed='pulsex-lab-01';
describe('independent fictional theme identity and execution checks',()=>{
 it('preserves canonical identifiers and accounting tickers at six real prior-release checkpoints',()=>{
  const e=createMarket(seed,{count:120});let themed=0;
  for(const [tick,baseline] of identityChecks){
   const s=e.seek(tick).snapshot();
   expect(new Set(s.coins.map(c=>c.id)).size).toBe(s.coins.length);
   expect(createHash('sha256').update(JSON.stringify(s.coins.map(c=>[c.id,c.ticker]))).digest('hex')).toBe(baseline);
   expect(createHash('sha256').update(JSON.stringify([s.news.map(n=>[n.id,n.coinIds]),s.cases.map(c=>[c.id,c.coinId])])).digest('hex')).toBe(linkedChecks.get(tick));
   for(const c of s.coins.filter(c=>c.theme==='cn')){
    expect(/[\u3400-\u9fff]/u.test(c.themeName??c.name)).toBe(true);
    expect(e.coin(c.id)).toEqual(c);expect(e.coin(c.id+'-cn')).toBeNull();
    themed++;
   }
  }
  expect(themed).toBeGreaterThan(0);
 },30000);
 it('marks only executed, already funded fictional NPC demand-wave buys on the common tape',()=>{
  const e=createMarket(seed,{count:120});let selected:{id:string;tick:number}|undefined;
  for(let tick=0;tick<=2200&&!selected;tick+=10){
   const s=e.seek(tick).snapshot();
   for(const c of s.coins.filter(c=>c.theme==='cn'&&c.waveActive)){
    if(e.fills(c.id,Math.max(c.listedAt,c.marketTime-29),c.marketTime+1,50000).some(f=>f.wave&&f.side==='buy')){
     selected={id:c.id,tick};break;
    }
   }
  }
  expect(selected).toBeTruthy(); const {id,tick}=selected!;
  e.seek(tick);const d=e.detail(id)!, time=EPOCH+tick;
  const roster=new Map(d.participants.map(a=>[a.id,{cash:a.initialCash,tokens:a.initialTokens}]));
  const fills=e.fills(id,d.coin.listedAt,time+1,50000);
  const wave=fills.filter(f=>f.wave);
  expect(wave.length).toBeGreaterThan(0);
  expect(new Set(fills.map(f=>f.id)).size).toBe(fills.length);
  for(const f of fills){
   const a=roster.get(f.npcId)!;expect(a).toBeDefined();
   expect(f.time).toBeLessThanOrEqual(time);
   if(f.wave){expect(f.source).toBe('npc');expect(f.side).toBe('buy');expect(f.theme).toBe('cn');expect(f.role).toBe(roles[2]);}
   if(f.side==='buy'){expect(a.cash+1e-6).toBeGreaterThanOrEqual(f.notional);a.cash-=f.notional;a.tokens+=f.quantity;}
   else{expect(a.tokens+1e-6).toBeGreaterThanOrEqual(f.quantity);a.cash+=f.notional;a.tokens-=f.quantity;}
  }
  for(const actor of d.participants){
   const a=roster.get(actor.id)!;
   expect(actor.cash).toBeCloseTo(a.cash,5);expect(actor.tokens).toBeCloseTo(a.tokens,5);
  }
  const earlier=wave[0].time-EPOCH-1; e.seek(earlier);expect(e.fills(id,wave[0].time,time+1)).toEqual([]);
  e.seek(tick);expect(e.fills(id,d.coin.listedAt,time+1,50000)).toEqual(fills);
  const other=createMarket(seed,{count:120}).seek(tick);expect(other.fills(id,d.coin.listedAt,time+1,50000)).toEqual(fills);
 },30000);
 it('retains and closes a genuinely existing v1.2 position in a listing now carrying Chinese display metadata',()=>{
  const a=oldTheme.account as TradeAccount;
  expect(isTradeAccount(a)).toBe(true);
  const e=createMarket(oldTheme.seed,{count:oldTheme.count}).setPlayerFlow(a.marketFlow).seek(oldTheme.tick+1);
  const c=e.coin(a.positions[0].coinId)!;
  expect(c.theme).toBe('cn');expect(c.ticker).toBe(a.positions[0].ticker);
  expect(e.fills(c.id,EPOCH+oldTheme.tick,EPOCH+e.tick+1).some(f=>f.source==='player')).toBe(false);
  const b=applyTrade(a,{id:'review-new-themed-close',coinId:c.id,revision:1,side:'sell',amount:a.positions[0].quantity},c,EPOCH+e.tick);
  expect(isTradeAccount(b)).toBe(true);expect(b.positions).toEqual([]);expect(b.history[1]).toEqual(a.history[0]);
  expect(Math.round(b.cash*100)).toBe(50_000+Math.round(b.realized*100));
 });
 it('only credits a genuine themed player receipt once, without changing public NPC wallets',()=>{
  const e=createMarket(seed,{count:120}).seek(500);
  const c=e.snapshot().coins.find(x=>x.theme==='cn'&&x.liquidity>1500)!;
  expect(c).toBeDefined();
  const npc=e.detail(c.id)!.participants;
  const order={id:'review-theme-order',coinId:c.id,side:'buy' as const,revision:0,amount:2};
  const a=applyTrade(initialTradeAccount(),order,c,EPOCH+e.tick);
  expect(isTradeAccount(a)).toBe(true);expect(a.positions[0].coinId).toBe(c.id);expect(a.positions[0].ticker).toBe(c.ticker);
  expect(applyTrade(a,order,c,EPOCH+e.tick)).toBe(a);
  expect(()=>applyTrade(initialTradeAccount(),{...order,coinId:c.id+'-cn'},c,EPOCH+e.tick)).toThrow();
  e.setPlayerFlow(a.marketFlow);
  expect(e.detail(c.id)?.participants).toEqual(npc);
  expect(e.fills(c.id,EPOCH+e.tick,EPOCH+e.tick+1).filter(p=>p.source==='player')).toHaveLength(1);
 });
});
