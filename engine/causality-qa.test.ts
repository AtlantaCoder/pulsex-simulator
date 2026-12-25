import {describe,expect,it} from 'vitest';
import {createMarket,EPOCH,MAX_TICK,TIMEFRAMES,SCENARIOS,applyTrade,initialTradeAccount,type MarketPrint,type Timeframe} from './src';

// Independent invariants: use raw chronological execution tape, never values
// fabricated solely to test the candle generator. All quantities are game-only.
const SEED='pulsex-lab-01';
const timeWidth:Record<Timeframe,number>={'1S':1,'5S':5,'15S':15,'30S':30,'1M':60,'5M':300,'15M':900,'1H':3600,'4H':14400,'1D':86400};
function near(a:number,b:number){expect(Math.abs(a-b)).toBeLessThanOrEqual(Math.max(1e-12,Math.abs(b)*1e-12))}
function sorted(fills:MarketPrint[]) {
  expect(new Set(fills.map(x=>x.id)).size).toBe(fills.length);
  for(let i=0;i<fills.length;i++){
    const p=fills[i]; if(i)expect(p.time>fills[i-1].time||p.time===fills[i-1].time&&p.seq>fills[i-1].seq).toBe(true);
    // Between two prints inside one integer-second window, no LP adjustment
    // occurs. A constant-product swap's mean execution price equals the
    // geometric mean of its before/after marks, independent of order size.
    if(i&&p.time===fills[i-1].time){
      const before=fills[i-1].markPrice;
      expect(p.side==='buy'?p.markPrice>=before:p.markPrice<=before).toBe(true);
      expect(Math.abs(p.price-Math.sqrt(before*p.markPrice))).toBeLessThanOrEqual(Math.max(1e-10,p.price*1e-6));
    }
    expect(p.quantity).toBeGreaterThan(0);expect(p.notional).toBeGreaterThan(0);expect(p.price).toBeGreaterThan(0);expect(p.markPrice).toBeGreaterThan(0);
    expect(Number.isFinite(p.quantity+p.notional+p.price+p.markPrice)).toBe(true);
    expect(Math.abs(p.quantity*p.price-p.notional)).toBeLessThanOrEqual(Math.max(.02, p.notional*1e-6));
  }
}
function pick(e:ReturnType<typeof createMarket>){const s=e.snapshot();return [...s.coins].sort((a,b)=>b.buys5m+b.sells5m-a.buys5m-a.sells5m)[0];}

describe('independent causal fictional market audit',()=>{
  it('uses the same unique chronological fills for all OHLCV timeframes; tests partial/empty buckets too',()=>{
    const e=createMarket(SEED,{count:120}).seek(1234);const coin=[...e.snapshot().coins].filter(c=>c.marketTime-c.listedAt<3600).sort((a,b)=>b.buys5m+b.sells5m-a.buys5m-a.sells5m)[0];expect(coin).toBeDefined();let nonempty=0,empty=0;
    for(const frame of TIMEFRAMES){
      const bars=e.candles(coin.id,frame,5), width=timeWidth[frame];expect(bars.length).toBeGreaterThan(0);
      for(const b of bars){
        const from=Math.max(b.time,coin.listedAt),to=Math.min(b.time+width,coin.marketTime+1);
        const f=e.fills(coin.id,from,to,50000);sorted(f);
        const marks=f.map(x=>x.markPrice);
        const sum=f.reduce((a,x)=>a+x.notional,0);
        expect(Math.abs(b.volume-sum)).toBeLessThanOrEqual(.011);
        // Non-empty mark candles use the first/last post-swap mark and true
        // extrema. Empty candles carry the last mark and exactly zero volume.
        near(b.open,marks[0]??b.open);near(b.high,marks.length?Math.max(...marks):b.open);near(b.low,marks.length?Math.min(...marks):b.open);
        near(b.close,marks.at(-1)??b.open);
        if(f.length)nonempty++;else {empty++;expect(b.volume).toBe(0);near(b.high,b.low);near(b.close,b.open)}
      }
      near(bars.at(-1)!.close,coin.price);
    }
    expect(nonempty).toBeGreaterThan(0);expect(nonempty+empty).toBeGreaterThanOrEqual(TIMEFRAMES.length);
  // The full current 120-pool, 1234-tick OHLCV sweep exceeded the default
  // 30s harness budget under concurrent verification (36s); all assertions are retained.
  },120000);
  it('keeps current reserve ratios, supply, capitalization, trailing flow totals and detail tape coherent',()=>{
    const e=createMarket(SEED,{count:120}).seek(312);const snap=e.snapshot();const ranked=[...snap.coins].sort((a,b)=>b.buys5m+b.sells5m-a.buys5m-a.sells5m);
    for(const coin of [ranked[0],ranked[24],ranked.at(-1)!]){
      expect(coin.baseReserve).toBeGreaterThan(0);expect(coin.quoteReserve).toBeGreaterThan(0);expect(coin.supply).toBeGreaterThan(0);
      expect(Math.abs(coin.quoteReserve/coin.baseReserve-coin.price)).toBeLessThanOrEqual(Math.max(1e-8,coin.price*1e-6));
      expect(Math.abs(coin.marketCap-coin.price*coin.supply)).toBeLessThanOrEqual(.011);expect(Math.abs(coin.liquidity-2*coin.quoteReserve)).toBeLessThanOrEqual(.011);
      const from=Math.max(coin.listedAt,coin.marketTime-299),hourFrom=Math.max(coin.listedAt,coin.marketTime-3599);
      const last=e.fills(coin.id,from,coin.marketTime+1,50000);sorted(last);
      expect(last.filter(f=>f.side==='buy').length).toBe(coin.buys5m);expect(last.filter(f=>f.side==='sell').length).toBe(coin.sells5m);
      expect(Math.abs(coin.volume5m-last.reduce((a,f)=>a+f.notional,0))).toBeLessThanOrEqual(.011);
      const hourly=e.fills(coin.id,hourFrom,coin.marketTime+1,50000);
      expect(Math.abs(coin.volume-hourly.reduce((a,f)=>a+f.notional,0))).toBeLessThanOrEqual(.011);
      if(hourly.length){expect(coin.lastTradeTime).toBe(hourly.at(-1)?.time);near(coin.price,hourly.at(-1)!.markPrice);}
      // Range concatenation has neither duplicate nor omitted boundary prints.
      const mid=Math.floor((from+coin.marketTime+1)/2);
      expect([...e.fills(coin.id,from,mid,50000),...e.fills(coin.id,mid,coin.marketTime+1,50000)]).toEqual(last);
      const detail=e.detail(coin.id)!;expect(detail.coin.price).toBe(coin.price);
      const detailChronological=[...detail.fills].reverse();sorted(detailChronological);
      const lastIds=new Set(hourly.map(x=>x.id));expect(detail.fills.filter(x=>x.time>=hourFrom).every(x=>lastIds.has(x.id))).toBe(true);
    }
  });
  it('does not contaminate replay with future fills, repeated reads or rewind',()=>{
    const a=createMarket(SEED,{count:30}).seek(455),b=createMarket(SEED,{count:30}).seek(311);
    const id=pick(b).id;const baseline={snapshot:b.snapshot(),candles:b.candles(id,'30S',9),fills:b.fills(id,EPOCH+80,EPOCH+312)};
    a.candles(pick(a).id,'1S',90);a.seek(311);expect(a.snapshot()).toEqual(baseline.snapshot);
    expect(a.candles(id,'30S',9)).toEqual(baseline.candles);expect(a.fills(id,EPOCH+80,EPOCH+312)).toEqual(baseline.fills);
    expect(a.fills(id,EPOCH+312,EPOCH+455)).toEqual([]);
    expect(a.fills(id,EPOCH+80,EPOCH+312)).toEqual(baseline.fills);
    expect(a.fills('no-such-listing',EPOCH,EPOCH+311)).toEqual([]);
  });
  it('produces both inactive seconds and clustered executions with actual intrasecond shadows',()=>{
    const e=createMarket(SEED,{count:120}).seek(190);let empty=0,clustered=0,wick=0;
    for(const coin of e.snapshot().coins){
      const f=e.fills(coin.id,Math.max(coin.listedAt,coin.marketTime-119),coin.marketTime+1,50000);const counts=new Map<number,number>();
      for(const p of f)counts.set(p.time,(counts.get(p.time)??0)+1);
      const candles=e.candles(coin.id,'1S',120);
      for(const [i,c] of candles.entries()){
        const n=counts.get(c.time)??0;if(!n){empty++;expect(c.volume).toBe(0);near(c.open,c.close);if(i)near(c.close,candles[i-1].close);}if(n>1)clustered++;
        if(c.high>Math.max(c.open,c.close)*(1+1e-12)||c.low<Math.min(c.open,c.close)*(1-1e-12)){expect(n).toBeGreaterThan(2);wick++;}
      }
    }
    expect(empty).toBeGreaterThan(100);expect(clustered).toBeGreaterThan(10);expect(wick).toBeGreaterThan(10);
  });
  it('preserves same-tick player order sequencing, reserve impact and closed P&L without changing another branch',()=>{
    const e=createMarket(SEED,{count:30}).seek(123),immutable=createMarket(SEED,{count:30}).seek(123);
    const c=e.snapshot().coins.find(v=>v.price>.001&&v.price<500&&v.liquidity>1500)!;expect(c).toBeDefined();
    const t=e.snapshot().time, prior=e.fills(c.id,t,t+1,50000);
    const a=applyTrade(initialTradeAccount(),{coinId:c.id,id:'qa-branch-buy',revision:0,side:'buy',amount:20},c,t);
    e.setPlayerFlow(a.marketFlow);const changed=e.detail(c.id)!.coin;expect(changed.price).toBeGreaterThan(c.price);
    near(changed.baseReserve*changed.quoteReserve,c.baseReserve*c.quoteReserve);
    near(changed.quoteReserve,c.quoteReserve+a.history[0].amm!.flow.notional);
    expect(a.cash).toBe(480);expect(a.positions).toHaveLength(1);
    const b=applyTrade(a,{coinId:c.id,id:'qa-branch-sell',revision:1,side:'sell',amount:a.positions[0].quantity},changed,t);
    e.setPlayerFlow(b.marketFlow);const ended=e.detail(c.id)!.coin;
    expect(ended.price).toBeLessThan(changed.price);expect(b.positions).toHaveLength(0);expect(b.cash).toBeLessThan(500);near(b.realized,b.cash-500);
    const fills=e.fills(c.id,t,t+1,50000);sorted(fills);expect(fills.filter(x=>x.source==='npc')).toEqual(prior);
    expect(fills.filter(x=>x.source==='player').map(x=>[x.side,x.id])).toEqual([['buy','player:qa-branch-buy'],['sell','player:qa-branch-sell']]);
    near(fills.at(-1)!.markPrice,ended.price);const b1=e.candles(c.id,'1S',1)[0];near(b1.close,ended.price);
    expect(Math.abs(b1.volume-fills.reduce((sum,p)=>sum+p.notional,0))).toBeLessThanOrEqual(.011);
    expect(immutable.fills(c.id,t,t+1,50000)).toEqual(prior);near(immutable.detail(c.id)!.coin.price,c.price);
  });
  it('isolates fictional scenario tails while preserving finite reserves at very distant ticks',()=>{
    const ratios:number[]=[],drawdowns:number[]=[];
    for(const scenario of SCENARIOS){const e=createMarket('independent-extremes',{count:9,scenario});const seen=new Map<string,{first:number;peak:number}>();
      for(let t=0;t<=1000;t+=5)for(const coin of e.seek(t).snapshot().coins){
        let last=seen.get(coin.id);if(!last){last={first:coin.price,peak:coin.price};seen.set(coin.id,last)}
        last.peak=Math.max(last.peak,coin.price);ratios.push(coin.price/last.first);drawdowns.push(1-coin.price/last.peak);
        expect(Number.isFinite(coin.price+coin.marketCap+coin.liquidity)).toBe(true);expect(coin.price).toBeGreaterThan(0);
      }
    }
    expect(Math.max(...ratios)).toBeGreaterThanOrEqual(10);
    expect(Math.max(...drawdowns)).toBeGreaterThanOrEqual(.90);
    const coldStarted=performance.now(),end=createMarket(SEED,{count:1000,model:'crowd-5'}).seek(MAX_TICK).snapshot();expect(end.coins).toHaveLength(1000);
    console.info('Current crowd-5 1000-pool MAX_TICK cold seek (ms):',Math.round(performance.now()-coldStarted));
    expect(end.coins.every(c=> c.price>0&&c.baseReserve>0&&c.quoteReserve>0&&Number.isFinite(c.marketCap+c.liquidity+c.volume))).toBe(true);
  },240000);
});
