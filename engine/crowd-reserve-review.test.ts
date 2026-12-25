import {describe,expect,it} from 'vitest';
import {CausalTape,type TapeSpec} from './src/causal-market';
import {EPOCH,MAX_TICK,type Scenario} from './src';
const fixture=(born:number,h:number,scenario:Scenario='growth'):TapeSpec=>({
 id:'review-bounded-crowd',h,born,period:1000,base:.5,supply:100_000,liq:.65,attention:.9,community:.9,auto:.4,control:.5,
 weights:Array(9).fill(1),scenario,anomaly:scenario==='fraud',category:0,event:born+350,correction:born+500,phase:0
});
function near(a:number,b:number){expect(Math.abs(a-b)).toBeLessThan(Math.max(1e-8,Math.abs(b)*1e-9))}
describe('independent fictional exchange treasury & numeric limits',()=>{
 it('preserves aggregate minted inventory and finite combined cash through LP changes, ordinary and adverse simulations',()=>{
  let count=0;
  for(const s of [fixture(-700,427,'fraud'),fixture(0,1234,'growth'),fixture(100,545,'panic'),fixture(1200,3131,'viral')]){
   const t=new CausalTape(s,EPOCH,0), initial=t.participants(s.born-1);
   const cash=initial.reduce((sum,a)=>sum+a.cash,0)+t.initialY*1.6;
   const before=t.state(s.born-1);near(before.x,t.initialX);near(before.y,t.initialY);
   let liquidityChanges=0;
   let k0=before.x*before.y;
   for(let at=s.born;at<s.born+s.period;at++){
    const state=t.state(at);
    expect(Number.isFinite(state.x+state.y+state.price)).toBe(true);
    expect(state.x).toBeGreaterThan(0);expect(state.y).toBeGreaterThan(0);
    near(state.price,state.y/state.x);
    const actors=t.participants(at);
    const remainingTokens=s.supply-state.x-actors.reduce((sum,a)=>sum+a.tokens,0);
    const remainingCash=cash-state.y-actors.reduce((sum,a)=>sum+a.cash,0);
    // The LP's implied free treasury must remain funded after *every* tick.
    // This observes the public invariant rather than accessing implementation-private fields.
    expect(remainingTokens).toBeGreaterThanOrEqual(-1e-6);
    expect(remainingCash).toBeGreaterThanOrEqual(-1e-6);
    if(Math.abs(state.x*state.y/k0-1)>1e-7){liquidityChanges++;k0=state.x*state.y;}
    count++;
   }
   // Compare also the actual treasury fields once the lifecycle is fully materialized.
   // Their values are private runtime fields, not part of the browser UI contract.
   const treasury=t as unknown as {lpX:number;lpY:number}, end=t.state(s.born+s.period-1), actors=t.participants(end.time);
   expect(treasury.lpX).toBeGreaterThanOrEqual(0);expect(treasury.lpY).toBeGreaterThanOrEqual(0);
   near(s.supply,end.x+treasury.lpX+actors.reduce((sum,a)=>sum+a.tokens,0));
   near(cash,end.y+treasury.lpY+actors.reduce((sum,a)=>sum+a.cash,0));
   expect(liquidityChanges).toBeGreaterThan(0);
  }
  expect(count).toBe(4000);
 },20000);
 for(const born of [-700,MAX_TICK-47]){
  it('keeps exact ordered tape times and cumulative counts near '+born,()=>{
   const s=fixture(born,1234),e=new CausalTape(s,EPOCH,0);
   const stop=born+s.period-1, st=e.state(stop);
   const f=e.prints(born,stop+1,50000);
   expect(f.length).toBe(st.buys+st.sells);
   expect(f.length).toBeGreaterThan(10);
   near(f.reduce((sum,x)=>sum+x.notional,0),st.volume);
   expect(f.at(-1)?.time).toBe(EPOCH+st.last);
   let previous=born+EPOCH;
   const ids=new Set<string>();
   for(const p of f){
    expect(p.time).toBeGreaterThanOrEqual(previous);
    expect(p.time).toBeLessThanOrEqual(stop+EPOCH);
    expect(ids.has(p.id)).toBe(false);ids.add(p.id);previous=p.time;
   }
   const partial=e.state(born+30), subset=e.prints(born,born+31,50000);
   expect(subset.length).toBe(partial.buys+partial.sells);
   expect(subset).toEqual(f.filter(x=>x.time<=born+30+EPOCH));
  });
 }
});
