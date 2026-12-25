import {describe,expect,it} from 'vitest';
import {defaultChart} from '../client/src/default-chart';
import {createMarket,EPOCH,applyTrade,initialTradeAccount,type Coin,type MarketPrint,type NPC} from './src';

// Independent audit: reconstruct individual NPC wallets from complete ordered
// execution tape, not just role labels, aggregate counts or screenshots.
const seed='pulsex-lab-01';
type Account={cash:number;tokens:number;buys:number;sells:number;last:number|null};
function near(a:number,b:number){expect(Math.abs(a-b)).toBeLessThanOrEqual(Math.max(1e-8,Math.abs(b)*1e-8))}
function allFills(e:ReturnType<typeof createMarket>,coin:Coin){
  const f:MarketPrint[]=[];
  for(let t=coin.listedAt;t<=coin.marketTime;t+=30)f.push(...e.fills(coin.id,t,Math.min(t+30,coin.marketTime+1),50000));
  return f;
}
function auditActorWallets(e:ReturnType<typeof createMarket>,coin:Coin){
  const d=e.detail(coin.id)!,actors=d.participants,byId=new Map<string,Account>();
  expect(actors.length).toBeGreaterThan(9);expect(new Set(actors.map(a=>a.id)).size).toBe(actors.length);
  for(const a of actors){expect(a.initialCash).toBeGreaterThanOrEqual(0);expect(a.initialTokens).toBeGreaterThanOrEqual(0);
    expect(Number.isFinite(a.initialCash+a.initialTokens+a.cash+a.tokens+a.costBasis)).toBe(true);
    byId.set(a.id,{cash:a.initialCash,tokens:a.initialTokens,buys:0,sells:0,last:null});
  }
  const tape=allFills(e,coin);expect(new Set(tape.map(f=>f.id)).size).toBe(tape.length);
  let prev:MarketPrint|undefined;
  for(const f of tape){
    expect(f.source).toBe('npc');expect(f.notional).toBeGreaterThan(0);expect(f.quantity).toBeGreaterThan(0);near(f.price*f.quantity,f.notional);
    if(prev)expect(f.time>prev.time||f.time===prev.time&&f.seq>prev.seq).toBe(true);
    const w=byId.get(f.npcId)!;expect(w,'fill belongs to one persistent NPC account').toBeDefined();
    if(f.side==='buy'){
      expect(w.cash+Math.max(1e-7,w.cash*1e-8)).toBeGreaterThanOrEqual(f.notional);
      w.cash-=f.notional;w.tokens+=f.quantity;w.buys++;
    }else{
      expect(w.tokens+Math.max(1e-7,w.tokens*1e-8)).toBeGreaterThanOrEqual(f.quantity);
      w.tokens-=f.quantity;w.cash+=f.notional;w.sells++;
    }
    w.last=f.time;prev=f;
  }
  // Each account can be independently reconciled; exhausted cash/holdings don't
  // mysteriously replenish in order to carry out another synthetic trade.
  for(const a of actors){
    const w=byId.get(a.id)!;near(a.cash,w.cash);near(a.tokens,w.tokens);expect(a.cash).toBeGreaterThanOrEqual(0);expect(a.tokens).toBeGreaterThanOrEqual(0);expect(a.costBasis).toBeGreaterThanOrEqual(0);
    expect(a.buys).toBe(w.buys);expect(a.sells).toBe(w.sells);expect(a.lastTradeTime).toBe(w.last);
  }
  return {actors,tape,both:actors.filter(a=>a.buys>0&&a.sells>0).length};
}
function activeChoice(e:ReturnType<typeof createMarket>){const s=e.snapshot();return defaultChart(s.coins,s.time)!;}
function compareRoster(before:NPC[],after:NPC[]){
 expect(after.map(a=>[a.id,a.name,a.role,a.initialCash,a.initialTokens])).toEqual(before.map(a=>[a.id,a.name,a.role,a.initialCash,a.initialTokens]));
}
describe('persistent crowd independent audit',()=>{
 it('reconstructs actual cash, owned tokens and fill counts of each independent actor through its lifecycle',()=>{
   const e=createMarket(seed,{count:120}).seek(445),coins=e.snapshot().coins.filter(c=>c.marketTime-c.listedAt>=60&&c.marketTime-c.listedAt<700);
   const ranked=[...coins].sort((a,b)=>b.buys5m+b.sells5m-a.buys5m-a.sells5m);expect(ranked.length).toBeGreaterThan(3);
   let both=0,prints=0;
   for(const c of [ranked[0],ranked[2],ranked.at(-1)!]){const r=auditActorWallets(e,c);both+=r.both;prints+=r.tape.length;}
   expect(prints).toBeGreaterThan(120);expect(both).toBeGreaterThan(5);
 },60000);
 it('keeps actors stable across tick/rewind/restart and registers real fresh two-sided active fills',()=>{
   const e=createMarket(seed,{count:120}),coin=activeChoice(e),initial=e.detail(coin.id)!.participants;
   e.seek(60);const d=e.detail(coin.id)!;expect(d).toBeDefined();compareRoster(initial,d.participants);
   const f=e.fills(coin.id,EPOCH,EPOCH+60,50000);expect(f.length).toBeGreaterThan(230);
   const ids=new Set(f.map(p=>p.npcId));expect(ids.size).toBeGreaterThan(9);
   expect(f.filter(x=>x.side==='buy').length).toBeGreaterThan(0);expect(f.filter(x=>x.side==='sell').length).toBeGreaterThan(0);
   expect(new Set(f.filter(x=>x.side==='buy').map(x=>x.npcId)).size).toBeGreaterThan(3);
   expect(new Set(f.filter(x=>x.side==='sell').map(x=>x.npcId)).size).toBeGreaterThan(3);
   const first30=f.filter(p=>p.time<EPOCH+30),last30=f.filter(p=>p.time>=EPOCH+30);
   expect(first30.length).toBeGreaterThan(70);expect(last30.length).toBeGreaterThan(70);
   // Reconcile weighted cost basis between two observed snapshots. The
   // starting cost can include actual initial inventory valuation, so use the
   // already-observed basis and every subsequent swap, not an assumed zero.
   const basis=new Map(initial.map(a=>[a.id,{qty:a.tokens,total:a.costBasis}]));
   for(const p of e.fills(coin.id,EPOCH+1,EPOCH+61,50000)){
     const a=basis.get(p.npcId)!;
     if(p.side==='buy'){a.qty+=p.quantity;a.total+=p.notional}
     else {a.total=Math.max(0,a.total*(1-p.quantity/a.qty));a.qty=Math.max(0,a.qty-p.quantity)}
   }
   for(const a of d.participants){near(a.costBasis,basis.get(a.id)!.total);near(a.tokens,basis.get(a.id)!.qty);}
   const roster=d.participants,other=createMarket(seed,{count:120}).seek(60);
   expect(other.detail(coin.id)?.participants).toEqual(roster);expect(other.fills(coin.id,EPOCH,EPOCH+60,50000)).toEqual(f);
   e.seek(0);expect(e.detail(coin.id)?.participants).toEqual(initial);e.seek(60);expect(e.detail(coin.id)?.participants).toEqual(roster);
 });
 it('derives 10s flow counters from the NPC tape and never confuses the human private branch with the public actor state',()=>{
   const e=createMarket(seed,{count:120}).seek(199),coin=activeChoice(e),unaffected=createMarket(seed,{count:120}).seek(199);
   const a=e.detail(coin.id)!,time=coin.marketTime,f=e.fills(coin.id,Math.max(coin.listedAt,time-9),time+1,50000);
   expect(coin.buys10s).toBe(f.filter(p=>p.side==='buy').length);expect(coin.sells10s).toBe(f.filter(p=>p.side==='sell').length);near(coin.volume10s,f.reduce((sum,p)=>sum+p.notional,0));
   const held=applyTrade(initialTradeAccount(),{coinId:coin.id,id:'qa-crowd-buy',side:'buy',amount:10,revision:0},coin,time);
   e.setPlayerFlow(held.marketFlow);
   const p=e.detail(coin.id)!,f2=e.fills(coin.id,Math.max(coin.listedAt,time-9),time+1,50000);
   expect(p.coin.price).toBeGreaterThan(coin.price);expect(p.coin.buys10s).toBe(coin.buys10s+1);expect(p.coin.sells10s).toBe(coin.sells10s);near(p.coin.volume10s,f2.reduce((sum,x)=>sum+x.notional,0));
   expect(f2.filter(x=>x.source==='player')).toHaveLength(1);
   expect(a.participants).toEqual(unaffected.detail(coin.id)?.participants);expect(p.participants).toEqual(a.participants);
   expect(unaffected.fills(coin.id,Math.max(coin.listedAt,time-9),time+1,50000)).toEqual(f);
 });
});
