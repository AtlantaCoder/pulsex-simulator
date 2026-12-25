// @vitest-environment jsdom
import {describe,it,expect,afterEach} from 'vitest';
import {cleanup,fireEvent,render,screen,waitFor} from '@testing-library/react';
import {appendStudioCoin,appendStudioAttention,initialStudioState,isTradeAccount} from '@engine';
import {applyGuestStudioGrant} from '../../engine/src/trading';
import fixture from '../../engine/fixtures/v13-retained-studio-account.json';

afterEach(()=>{cleanup();localStorage.clear();});
describe('unrestricted SIM wave launches',()=>{
 it('migrates a saturated guest without loss; back-to-back same-tick launches have independent receipts, newest-first pagination and no wait',async()=>{
   localStorage.clear();let mutex:Promise<unknown>=Promise.resolve();
   Object.defineProperty(navigator,'locks',{configurable:true,value:{request:(_key:string,fn:()=>unknown)=>{const next=mutex.then(fn,fn);mutex=next;return next;}}});
   const seed='quota-ui-v181',coinId='sc-47a69e99-3e59-4a2d-b144-9517c80f5b27';
   let studio=appendStudioCoin(initialStudioState(),{name:'Quota moss',ticker:'MOSS181',description:'Original fictional token',theme:'nature'},{seed,id:coinId,createdTick:0,requestId:'quota-coin'});
   for(let i=0;i<16;i++){
     studio=appendStudioAttention(studio,{coinId,...(i%2===0?{kind:'dump' as const}:{}),strength:'normal',duration:30},{seed,id:'sw-'+crypto.randomUUID(),createdTick:i*120,requestId:'prior-wave-'+i});
   }
   const historical=structuredClone(studio.attention!),oldWallet:unknown=fixture.account;
   if(!isTradeAccount(oldWallet))throw Error('Archived fixture invalid');
   const wallet=applyGuestStudioGrant(oldWallet),raw=JSON.stringify(wallet),rawStudio=JSON.stringify(studio);
   localStorage.setItem('pulsex:v1.8:guestTrading',raw);localStorage.setItem('pulsex:v1.8:guestStudio',rawStudio);
   localStorage.setItem('pulsex:v1:clock',JSON.stringify({seed,count:1,tick:16*120,revision:1}));
   const [{default:Studio},{useWorld},{migrateGuestAccount,displayedGuestAccount,GUEST_TRADE_KEY},{migrateGuestStudio,readGuestStudio,GUEST_STUDIO_KEY}]=await Promise.all([import('./Studio'),import('./data'),import('./guest-trading'),import('./guest-studio')]);
   await Promise.all([migrateGuestAccount(),migrateGuestStudio()]);
   expect(localStorage.getItem(GUEST_TRADE_KEY)).toBe(raw);expect(localStorage.getItem(GUEST_STUDIO_KEY)).toBe(rawStudio);
   useWorld.setState({status:'offline',ready:true,busy:false,notice:''});
   render(<Studio openCoin={()=>{}} openNews={()=>{}}/>);
   fireEvent.click(screen.getByTestId('studio-scenario-dump'));
   fireEvent.change(screen.getByTestId('studio-dump-coin'),{target:{value:coinId}});
   const count=screen.getByTestId('studio-scenario-count'),ready=screen.getByTestId('studio-scenario-readiness'),hist=screen.getByTestId('studio-scenario-history');
   expect(count.getAttribute('data-used')).toBe('16');expect(count.hasAttribute('data-limit')).toBe(false);
   expect(screen.queryByTestId('studio-dump-cooldown')).toBeNull();
   expect(ready.getAttribute('data-ready')).toBe('true');expect(ready.getAttribute('data-reason')).toBe('ready');
   expect(hist.getAttribute('data-total')).toBe('16');expect(hist.querySelectorAll('[data-history-scenario-id]').length).toBe(12);
   fireEvent.click(screen.getByTestId('studio-scenario-history-next'));expect(hist.querySelectorAll('[data-history-scenario-id]').length).toBe(4);
   fireEvent.click(screen.getByTestId('studio-scenario-history-prev'));
   expect(screen.getByTestId('studio-dump-start').hasAttribute('disabled')).toBe(false);fireEvent.click(screen.getByTestId('studio-dump-start'));fireEvent.click(screen.getByTestId('studio-dump-confirm'));
   await waitFor(()=>expect(readGuestStudio().attention?.length).toBe(17),{timeout:40_000});
   expect(readGuestStudio().attention!.slice(0,16)).toEqual(historical);
   expect(displayedGuestAccount()).toEqual(wallet);
   expect(count.getAttribute('data-used')).toBe('17');
   expect(screen.getByTestId('studio-scenario-readiness').getAttribute('data-reason')).toBe('ready');
   expect(screen.getByTestId('studio-dump-receipt').getAttribute('data-scenario-id')).toBe(readGuestStudio().attention![16].id);
   fireEvent.click(screen.getByTestId('studio-scenario-pump'));fireEvent.click(screen.getByTestId('studio-pump-start'));fireEvent.click(screen.getByTestId('studio-pump-confirm'));
   await waitFor(()=>expect(count.getAttribute('data-used')).toBe('18'),{timeout:40_000});
   fireEvent.click(screen.getByTestId('studio-pump-start'));fireEvent.click(screen.getByTestId('studio-pump-confirm'));
   await waitFor(()=>expect(count.getAttribute('data-used')).toBe('19'),{timeout:40_000});
   const waves=readGuestStudio().attention!.slice(16);
   expect(new Set(waves.map(w=>w.requestId)).size).toBe(3);expect(new Set(waves.map(w=>w.createdTick)).size).toBe(1);
   const rows=hist.querySelectorAll('[data-history-scenario-id]');
   expect(Array.from(rows).slice(0,3).map(x=>x.getAttribute('data-history-scenario-id'))).toEqual(waves.map(w=>w.id).reverse());
   expect(screen.getByTestId('studio-scenario-readiness').getAttribute('data-ready')).toBe('true');
   expect(screen.getByTestId('studio-wave-status').getAttribute('data-state')).toBe('active');
   fireEvent.click(rows[2]);
   expect(screen.getByTestId('studio-wave-status').getAttribute('data-state')).toBe('replaced');
   expect(readGuestStudio().attention!.slice(0,16)).toEqual(historical);expect(displayedGuestAccount()).toEqual(wallet);

 },90_000);
});
