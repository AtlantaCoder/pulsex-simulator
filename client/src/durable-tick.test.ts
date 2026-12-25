import {describe,it,expect} from 'vitest';
import {createMarket,EPOCH,MAX_TICK,initialTradeAccount,initialStudioState,appendStudioCoin,type PlayerMarketFlow} from '@engine';
import {durableTick} from './durable-tick';
const flow=(coinId:string,tick:number):PlayerMarketFlow=>({id:'sim-receipt-'+tick,coinId,time:EPOCH+tick,side:'buy',factor:1,quantity:1,notional:1,price:1,model:'crowd-3'});
describe('durable clock without market projection',()=>{
 it('matches canonical listing identities, owned studio records and valid own fill times only',()=>{
  const seed='clock-alpha',coinId=createMarket(seed,{count:3}).snapshot().coins[0].id,foreign=createMarket('clock-beta',{count:3}).snapshot().coins[0].id;
  const ownId='sc-3f9f6995-1473-4920-a6a2-f486fb343cf9';
  const studio=appendStudioCoin(initialStudioState(),{name:'Clock moss',ticker:'CLOCK7',description:'Private fictional listing',theme:'nature'},{seed,createdTick:15,id:ownId,requestId:'clock-own'});
  const account={...initialTradeAccount(),marketFlow:[flow(coinId,30),flow(ownId,48),flow(foreign,9000),flow(coinId,MAX_TICK+1)]};
  expect(durableTick(seed,1,account,studio)).toBe(48);
  expect(durableTick(seed,70,account,studio)).toBe(70);
  expect(durableTick(seed,1,initialTradeAccount(),studio)).toBe(15);
  expect(durableTick('clock-gamma',2,account,studio)).toBe(2);
 });
});
