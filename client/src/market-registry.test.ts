import {describe,it,expect} from 'vitest';
import {coinMatchScore,rankCoins,registryEligible} from './market-registry';
import type {Coin} from '@engine';

const base={id:'fictional-x',name:'Mooncake comet',ticker:'MOONX',themeName:'月饼彗星',listedUntil:999,stage:'new',changePct:10,buys10s:1,sells10s:0} as Coin;
describe('market categories and multilingual search',()=>{
 it('uses exact displayed Unicode title over ASCII or partial matches without normalizing away Chinese',()=>{
  const similar={...base,id:'similar',themeName:'月饼彗星 clone'},unrelated={...base,id:'wrong',name:'Sonic Turnip',ticker:'SOTU2L2',themeName:undefined};
  expect(rankCoins([unrelated,similar,base],'月饼彗星').map(c=>c.id)).toEqual([base.id,similar.id]);
  expect(coinMatchScore(unrelated,'月饼彗星')).toBe(0);
  expect(rankCoins([similar,base],'ＭＯＯＮＸ').length).toBe(2);
  expect(rankCoins([unrelated,base],'mooncake comet')[0]).toBe(base);
 });
 it('separates live gainers, losers and completed/archive tokens',()=>{
  expect(registryEligible(base,'new',5)).toBe(true);
  expect(registryEligible(base,'gainers',5)).toBe(true);
  expect(registryEligible(base,'trending',5)).toBe(true);
  expect(registryEligible({...base,changePct:-85},'losers',5)).toBe(true);
  expect(registryEligible({...base,stage:'migrated'},'graduated',5)).toBe(true);
  expect(registryEligible(base,'dead',1000)).toBe(true);
  expect(registryEligible(base,'trending',1000)).toBe(false);
 });
});
