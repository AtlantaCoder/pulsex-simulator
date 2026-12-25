import {describe,it,expect} from 'vitest';
import type {Coin} from '@engine';
import {defaultChart} from './default-chart';
const now=1000;
const coin=(id:string,v10:number,v5:number,depth=10000,until=2000):Coin=>({id,liquidity:depth,listedAt:700,listedUntil:until,buys10s:v10,sells10s:0,buys5m:v5,sells5m:0} as Coin);
describe('Default chart foreground, no future trades',()=>{
 it('selects sustained existing flow over a single burst',()=>{
  const burst=coin('burst',80,240),lasting=coin('lasting',45,1050);
  expect(defaultChart([burst,lasting],now)?.id).toBe('lasting');
 });
 it('does not lead with a depleted or imminently retired pool',()=>{
  const low=coin('low',100,1400,20),retired=coin('retired',90,1300,10000,1001),safe=coin('safe',25,700);
  expect(defaultChart([low,retired,safe],now)?.id).toBe('safe');
 });
 it('falls back to available project when all candidates are quiet',()=>{
  expect(defaultChart([coin('quiet',0,0,500),coin('usable',0,0,2500)],now)?.id).toBe('usable');
  expect(defaultChart([],now)).toBeUndefined();
 });
});
