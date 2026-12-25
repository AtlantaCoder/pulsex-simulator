import {describe,expect,it} from 'vitest';
import {appendStudioAttention,appendStudioCoin,createMarket,EPOCH,initialStudioState,isStudioState,NPC_ROSTER_SIZE,STUDIO_STRESS_TARGETS} from './src';
import {CausalTape,type TapeSpec} from './src/causal-market';
const seed='stress-v18-02',count=3,at=80,id='sc-3385fe0f-3341-4ad0-822e-000000000001',sw='sw-3385fe0f-3341-4ad0-822e-000000000002';
const mint=appendStudioCoin(initialStudioState(),{name:'Imaginary garden theme',ticker:'FICTION',description:'Entirely fictional private simulation.',theme:'nature'},{seed,id,createdTick:15,requestId:'mint'});
const stamp={seed,id:sw,createdTick:at,requestId:'exercise'};
const close=(a:number,b:number)=>expect(Math.abs(a-b)/Math.max(1e-8,Math.abs(a),Math.abs(b))).toBeLessThan(1e-7);
describe('configured fictional stress exercises',()=>{
 it('strictly validates persisted metadata, equivalent defaults, bounded duration and immediate replacement',()=>{
  const old=appendStudioAttention(mint,{coinId:id},stamp);
  expect(appendStudioAttention(old,{coinId:id,strength:'normal',duration:90},stamp)).toBe(old);
  const e=appendStudioAttention(mint,{coinId:id,strength:'extreme',duration:300},stamp);
  expect(isStudioState(e)).toBe(true);
  expect(()=>appendStudioAttention(e,{coinId:id,strength:'strong',duration:300},stamp)).toThrow('CONFLICT');
  expect(()=>appendStudioAttention(e,{coinId:id,strength:'extreme',kind:'dump',duration:300},stamp)).toThrow('CONFLICT');
  const next={...stamp,id:'sw-3385fe0f-3341-4ad0-822e-000000000003',requestId:'next'};
  expect(appendStudioAttention(e,{coinId:id,kind:'dump'},{...next,createdTick:at}).attention).toHaveLength(2);
  expect(isStudioState(appendStudioAttention(e,{coinId:id,kind:'dump'},{...next,createdTick:at+330}))).toBe(true);
  expect(isStudioState({...e,attention:[{...e.attention![0],duration:301}]})).toBe(false);
  expect(isStudioState({...e,attention:[{...e.attention![0],strength:'guaranteed'}]})).toBe(false);
  expect(STUDIO_STRESS_TARGETS.dump.extreme).toEqual([-99.9,-95]);
 });
 it('does not move any reserve or mark at publication and retains actual duration, receipt, funded awareness and no retroactive fills',()=>{
  const state=appendStudioAttention(mint,{coinId:id,kind:'dump',strength:'extreme',duration:180},stamp);
  const warm=createMarket(seed,{count}).setStudio(mint).seek(at),prev=warm.snapshot();
  warm.setStudio(state);
  expect(warm.newsById(sw)).toMatchObject({scenarioKind:'risk-wave',scenarioStrength:'extreme',scenarioDuration:180,delivery:{at:EPOCH+at,pools:count+1,recipients:(count+1)*NPC_ROSTER_SIZE}});
  expect(warm.coin(id)?.interestWave).toEqual({id:sw,kind:'dump',strength:'extreme',duration:180,startsAt:EPOCH+at,endsAt:EPOCH+at+180});
  for(const old of prev.coins){const c=warm.coin(old.id)!;expect([c.price,c.volume,c.baseReserve,c.quoteReserve]).toEqual([old.price,old.volume,old.baseReserve,old.quoteReserve]);}
  const cold=createMarket(seed,{count}).setStudio(state).seek(at+125);warm.seek(at+125);
  expect(warm.snapshot()).toEqual(cold.snapshot());expect(warm.fills(id,EPOCH+at+1,EPOCH+at+126)).toEqual(cold.fills(id,EPOCH+at+1,EPOCH+at+126));
  expect(warm.fills(id,EPOCH+at+91,EPOCH+at+126).some(f=>f.studioNewsId===sw)).toBe(true);
  expect(warm.detail(id)!.participants.every(p=>p.psychology&&p.psychology.decisions===p.buys+p.sells&&p.psychology.experience>=0&&p.psychology.experience<=100&&p.cash>=0&&p.tokens>=0)).toBe(true);
  warm.seek(at+180);expect(warm.coin(id)?.interestWave).toBeUndefined();warm.seek(at-1);expect(warm.newsById(sw)).toBeNull();
  const prior=createMarket(seed,{count,model:'crowd-4'}).setStudio(mint).seek(at+125),archive=createMarket(seed,{count,model:'crowd-4'}).setStudio(state).seek(at+125);
  expect(archive.snapshot()).toEqual(prior.snapshot());expect(archive.newsById(sw)).toBeNull();
 });
 it('reconstructs actual funded actor wallets and constant-product swap outcomes after extreme simulated stress',()=>{
  const spec:TapeSpec={id,h:12345,born:1,period:420,base:.5,supply:100_000,liq:.65,attention:.9,community:.9,auto:.4,control:.5,weights:Array(9).fill(1),scenario:'growth',anomaly:false,category:0,event:130,correction:250,phase:0,model:'crowd-5',
   studioPosts:[{...stamp,coinId:id,title:'Fictional stress exercise',body:'Only a fictional exercise',kind:'report',scenarioKind:'risk-wave',broadcast:true,contextual:true,strength:'extreme',duration:180}]};
  const tape=new CausalTape(spec,EPOCH,0),initial=tape.participants(0),f=tape.prints(1,421,50000),after=tape.participants(420);
  const actual=new Map(initial.map(p=>[p.id,{cash:p.cash,tokens:p.tokens}]));
  for(const trade of f){const a=actual.get(trade.npcId)!;if(trade.side==='buy'){a.cash-=trade.notional;a.tokens+=trade.quantity}else{a.cash+=trade.notional;a.tokens-=trade.quantity}expect(a.cash).toBeGreaterThanOrEqual(-1e-7);expect(a.tokens).toBeGreaterThanOrEqual(-1e-7);}
  expect(f.filter(x=>x.studioNewsId===sw).length).toBeGreaterThan(0);
  for(const p of after){const a=actual.get(p.id)!;close(p.cash,a.cash);close(p.tokens,a.tokens);}
  const end=tape.state(420),treasury=tape as unknown as {lpX:number;lpY:number};
  close(end.x+treasury.lpX+after.reduce((s,n)=>s+n.tokens,0),spec.supply);
  close(end.y+treasury.lpY+after.reduce((s,n)=>s+n.cash,0),tape.initialY*1.6+initial.reduce((s,n)=>s+n.cash,0));
 });
});
