import {describe,expect,it,vi} from 'vitest';
import {appendStudioCoin,createMarket,initialStudioState} from './src';

describe('cooperative genuine cold-start snapshot',()=>{
 it('matches synchronous results and does not publish partially built stale revisions',async()=>{
  const seed='prime-parity',count=9,tick=130;
  const studio=appendStudioCoin(initialStudioState(),{name:'Private fictional mint',ticker:'PRIME',description:'Only a fictional exercise.',theme:'space'},{id:'sc-cd1b7b08-739b-455f-aba4-000000000001',requestId:'prime-test',seed,createdTick:80});
  const expected=createMarket(seed,{count}).seek(tick).setStudio(studio).snapshot();
  const e=createMarket(seed,{count}).seek(tick).setStudio(studio);
  let time=0;const clock=vi.spyOn(performance,'now').mockImplementation(()=>time+=11);
  try{
   const asyncSnapshot=await e.prime();
   expect(JSON.stringify(asyncSnapshot)).toBe(JSON.stringify(expected));
   expect(e.snapshot()).toBe(asyncSnapshot);expect(e.tick).toBe(tick);
   const moving=createMarket(seed,{count}).seek(10),pending=moving.prime();
   // An account/tick update while the first cooperative slice is pending.
   moving.seek(tick).setStudio(studio);
   expect(JSON.stringify(await pending)).toBe(JSON.stringify(expected));
   expect(moving.tick).toBe(tick);
  }finally{clock.mockRestore()}
 });
});
