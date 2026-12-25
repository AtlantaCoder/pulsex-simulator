// @vitest-environment jsdom
import {describe,it,expect,vi,beforeEach,afterEach} from 'vitest';
import {cleanup,fireEvent,render,screen,waitFor} from '@testing-library/react';
import Studio from './Studio';
import NewsPage from './NewsPage';
import {useWorld,market,submitStudio,submitTrade} from './data';
import {displayedGuestAccount,migrateGuestAccount,GUEST_TRADE_KEY,PRIOR_GUEST_TRADE_KEY} from './guest-trading';
import {readGuestStudio,GUEST_STUDIO_KEY} from './guest-studio';
import {emptyProgress} from '../../server/src/contract';
import {initialStudioState} from '@engine';
import fixture from '../../engine/fixtures/v12-retained-paper-account.json';
const sample={action:'createToken' as const,name:'Lunar Moss',ticker:'MO5S',description:'A bouncy fictional garden mascot',theme:'nature' as const};
const input=(id:string,v:string)=>fireEvent.change(screen.getByTestId(id),{target:{value:v}});
const req=()=>crypto.randomUUID();
beforeEach(()=>{
  localStorage.clear();let lock:Promise<unknown>=Promise.resolve();
  Object.defineProperty(navigator,'locks',{configurable:true,value:{request:(_key:string,fn:()=>unknown)=>{const next=lock.then(fn,fn);lock=next;return next;}}});
  market().setStudio(initialStudioState()).setPlayerFlow([]);
  useWorld.setState({user:null,status:'offline',ready:true,notice:'',busy:false,snapshot:market().snapshot(),progress:emptyProgress()});
});
afterEach(()=>{cleanup();vi.unstubAllGlobals();});
describe('private creator studio client',()=>{
 it('runs the forms end-to-end: active launch, intact 500, buy on chart, author fake dispatch, inspect news and actual affected fills',async()=>{
   const oc=vi.fn(),on=vi.fn();const view=render(<Studio openCoin={oc} openNews={on}/>);
   input('studio-token-name',sample.name);input('studio-token-ticker','mo5s');input('studio-token-description',sample.description);input('studio-token-theme','nature');
   fireEvent.click(screen.getByTestId('studio-token-create'));
   await waitFor(()=>expect(screen.getByTestId('studio-open-coin')).toBeTruthy());
   const listing=readGuestStudio().coins[0];expect(listing.ticker).toBe('MO5S');expect(useWorld.getState().snapshot.coins.some(c=>c.id===listing.id)).toBe(true);
   fireEvent.click(screen.getByTestId('studio-open-coin'));expect(oc).toHaveBeenCalledWith(listing.id);
   expect(displayedGuestAccount().cash).toBe(500);
   input('studio-news-coin',listing.id);input('studio-news-kind','fake');input('studio-news-title','Studio mascot lands on a moon');input('studio-news-body','An invented report for the game.');
   fireEvent.click(screen.getByTestId('studio-news-publish'));await waitFor(()=>expect(screen.getByTestId('studio-open-news')).toBeTruthy());
   const post=readGuestStudio().posts[0];expect(post.kind).toBe('fake');fireEvent.click(screen.getByTestId('studio-open-news'));expect(on).toHaveBeenCalledWith(post.id);
   view.unmount();const trade=await submitTrade({coinId:listing.id,id:req(),side:'buy',amount:3,revision:0},'guest');expect(trade.fill?.ticker).toBe('MO5S');
   expect(displayedGuestAccount().cash).toBeLessThan(500);market().step(15);useWorld.setState({snapshot:market().snapshot()});
   render(<NewsPage id={post.id} openCoin={oc} openNews={on}/>);
   expect(screen.getAllByText(/Fictional falsehood/).length).toBeGreaterThan(0);
   const actual=market().fills(listing.id,market().snapshot().time-15,market().snapshot().time+1).filter(f=>f.studioNewsId===post.id);
   expect(screen.getByTestId('studio-news-effect').textContent).toContain('buys '+actual.filter(x=>x.side==='buy').length);
   expect(market().detail(listing.id)?.events.some(e=>e.newsId===post.id)).toBe(true);
 },20000);
 it('rejects links, nonexistent listings and replayed changed intent without overwriting existing state',async()=>{
   const m={...sample,requestId:req()};const created=await submitStudio(m,'guest');expect(created.id).toBeTruthy();
   expect(await submitStudio(m,'guest')).toEqual(created);
   expect((await submitStudio({...m,name:'Other name'},'guest')).error).toBe('CONFLICT');
   expect((await submitStudio({...sample,ticker:'URLS',description:'https://example.com',requestId:req()},'guest')).error).toBe('INVALID');
   expect((await submitStudio({action:'publishNews',coinId:'sc-'+req(),kind:'report',title:'Unrelated',body:'Not my token',requestId:req()},'guest')).error).toBe('NOT_FOUND');
   expect(readGuestStudio().coins.length).toBe(1);expect(readGuestStudio().posts.length).toBe(0);
 });
 it('separates local / account writes and refuses a damaged studio key',async()=>{
   localStorage.setItem(GUEST_STUDIO_KEY,'null');expect((await submitStudio({...sample,requestId:req()},'guest')).error).toBe('BAD_STATE');
   expect(localStorage.getItem(GUEST_STUDIO_KEY)).toBe('null');useWorld.setState({user:{id:'private',username:'Alice'},status:'offline'});
   expect((await submitStudio({...sample,requestId:req()},'private')).error).toBe('OFFLINE');expect((await submitStudio({...sample,requestId:req()},'guest')).error).toBe('IDENTITY_CHANGED');
   expect(localStorage.getItem(GUEST_STUDIO_KEY)).toBe('null');
 });
 it('migrates the 1.3 guest wallet exactly once; stale tabs cannot replace it or mint a new grant',async()=>{
   const raw=JSON.stringify(fixture.account);localStorage.setItem(PRIOR_GUEST_TRADE_KEY,raw);
   expect(await migrateGuestAccount()).toEqual(fixture.account);expect(localStorage.getItem(GUEST_TRADE_KEY)).toBe(raw);
   localStorage.setItem(PRIOR_GUEST_TRADE_KEY,'null');expect(await migrateGuestAccount()).toEqual(fixture.account);
   localStorage.removeItem(GUEST_TRADE_KEY);await expect(migrateGuestAccount()).rejects.toThrow('BAD_STATE');
 });
});
