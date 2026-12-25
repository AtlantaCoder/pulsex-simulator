import {describe,expect,it} from 'vitest';
import {NewsBus,tokenTimeline} from './src/news-bus';
import {appendStudioAttention,appendStudioCoin,createMarket,EPOCH,initialStudioState,type StudioState,type StudioEvent} from './src';
function event(coinId:string,i:number,createdTick:number,duration?:30|300):StudioEvent {
 return {coinId,seed:'synthetic',id:'s'+i,requestId:'i'+i,createdTick,title:'Fiction',body:'Private fiction',kind:'report',broadcast:true,...(duration?{duration,scenarioKind:'interest-wave'}:{})};
}
describe('bounded reaction indexes',()=>{
 it('the latest target wave supersedes only that target; another still-live long wave survives an unrelated short headline',()=>{
  const retired=event('a',1,10,300),other=event('b',2,10,300),last=event('a',3,20,30),headline=event('b',4,60);
  const bus=new NewsBus([retired,other,last,headline]);
  expect(tokenTimeline([retired,last]).active(20)?.id).toBe(last.id);
  expect(tokenTimeline([retired,last]).active(50)).toBeUndefined();
  expect(bus.latestReaction(21)?.id).toBe(last.id);
  expect(bus.latestReaction(151)?.id).toBe(other.id);
  expect(new NewsBus([retired,last,headline]).latestReaction(151)).toBeUndefined();
  expect(bus.receivedThrough(0,1000,151)).toHaveLength(4);
 });
 it('reordering two persisted same-tick receipts on a warm engine invalidates future tape but not executed history',()=>{
  const seed='warm-serialized-waves',coinId='sc-c2f6dcb1-c5c8-4e31-bd8b-000000000001';
  const base=appendStudioCoin(initialStudioState(),{name:'Ibis',ticker:'IBIS',theme:'nature',description:'Entirely imaginary fixture.'},{seed,id:coinId,requestId:'mint',createdTick:1});
  const m=(n:number)=>({seed,id:'sw-c2f6dcb1-c5c8-4e31-bd8b-'+String(n).padStart(12,'0'),requestId:'receipt'+n,createdTick:10});
  const a=appendStudioAttention(base,{coinId,strength:'extreme',duration:30},m(1)),ab=appendStudioAttention(a,{coinId,kind:'dump',strength:'extreme',duration:30},m(2));
  const ba:StudioState={...ab,attention:[...ab.attention!].reverse()},make=(s:StudioState)=>createMarket(seed,{count:3}).setStudio(s).seek(43);
  const warm=make(ab),trace=(w:typeof warm)=>w.fills(coinId,EPOCH+1,EPOCH+43,8000);
  const old=trace(warm),expected=trace(make(ba));expect(old).not.toEqual(expected);expect(trace(warm.setStudio(ba))).toEqual(expected);
  expect(warm.seek(10).coin(coinId)?.interestWave?.id).toBe(m(1).id);
 });
});
