// @vitest-environment jsdom
import {cleanup,render,screen,act} from '@testing-library/react';
import {afterEach,describe,expect,it,vi} from 'vitest';
import {createMarket,initialStudioState,appendStudioCoin,appendStudioPost,EPOCH} from '@engine';
import {useWorld} from './data';
import NewsPage from './NewsPage';
import {webcrypto} from 'node:crypto';
import {redeemLocalStudioBonus,PRIOR_GUEST_TRADE_KEY,GUEST_TRADE_KEY} from './guest-trading';
import {redeemGuestStudioBonus} from './data';
import fixture from '../../engine/fixtures/v13-retained-studio-account.json';
const full=useWorld.getState(), uuid=(n:number)=>'184785ce-535a-4520-8c31-'+String(n).padStart(12,'0');
const seed='privacy-review',coinId='sc-'+uuid(1),newsId='sn-'+uuid(2),headline='Zinc & moss in a fictional garden';
const coin=appendStudioCoin(initialStudioState(),{ticker:'ZNMX',name:'Zinc moss',description:'Made up for a game.',theme:'nature'},{seed,createdTick:3,id:coinId,requestId:uuid(3)});
const studio=appendStudioPost(coin,{coinId,title:headline,body:'A fictional desk report; this is only part of the game.',kind:'fake'},{seed,id:newsId,createdTick:9,requestId:uuid(4)});
afterEach(()=>{cleanup();useWorld.setState(full,true);localStorage.clear();vi.unstubAllGlobals();});
describe('private dispatch rendering boundary',()=>{
 it('renders private text as text; current reader cannot keep a previous reader’s dispatch after a same-route account switch',()=>{
  const snap=createMarket(seed,{count:3}).setStudio(studio).seek(11).snapshot();
  useWorld.setState({user:{id:'reader-1',username:'readerOne'},snapshot:snap,progress:{...full.progress,studio}});
  render(<NewsPage id={newsId} openCoin={()=>{}} openNews={()=>{}}/>);
  expect(screen.getAllByText(headline).length).toBeGreaterThan(0);
  expect(screen.queryAllByRole('link',{name:headline})).toHaveLength(0);
  const next=createMarket(seed,{count:3}).seek(11).snapshot();
  act(()=>useWorld.setState({user:{id:'reader-2',username:'readerTwo'},snapshot:next,progress:{...full.progress,studio:initialStudioState()}}));
  expect(next.time).toBe(EPOCH+11);
  expect(screen.queryByText(headline)).toBeNull();
 });
 it('invalid private link or non-guest build never migrates or credits the existing wallet',async()=>{
  vi.stubGlobal('crypto',webcrypto);
  const old=JSON.stringify(fixture.account);localStorage.setItem(PRIOR_GUEST_TRADE_KEY,old);
  expect(await redeemLocalStudioBonus('unrelated-nonsecret-test-input',()=>true)).toBe('invalid');
  expect(await redeemLocalStudioBonus('',()=>true)).toBe('invalid');
  expect(await redeemLocalStudioBonus('test-placeholder',()=>false)).toBe('unavailable');
  expect(await redeemGuestStudioBonus('test-placeholder')).toBe('unavailable');
  expect(localStorage.getItem(PRIOR_GUEST_TRADE_KEY)).toBe(old);
  expect(localStorage.getItem(GUEST_TRADE_KEY)).toBeNull();
 });

});
