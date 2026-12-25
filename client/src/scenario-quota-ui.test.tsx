// @vitest-environment jsdom
import {describe,it,expect,afterEach} from 'vitest';
import {cleanup,fireEvent,render,screen,waitFor} from '@testing-library/react';
import {appendStudioCoin,appendStudioAttention,initialStudioState,isTradeAccount,STUDIO_MAX_ATTENTION} from '@engine';
import {applyGuestStudioGrant} from '../../engine/src/trading';
import fixture from '../../engine/fixtures/v13-retained-studio-account.json';

afterEach(()=>{cleanup();localStorage.clear();});
describe('old 16-event guest quota hotfix',()=>{
 it('migrates the old saturated wallet/studio exactly, shows ready at zero cooldown, pages history and adds the seventeenth scenario',async()=>{
   localStorage.clear();let mutex:Promise<unknown>=Promise.resolve();
   Object.defineProperty(navigator,'locks',{configurable:true,value:{request:(_key:string,fn:()=>unknown)=>{const next=mutex.then(fn,fn);mutex=next;return next;}}});
   const seed='quota-ui-v181',coinId='sc-47a69e99-3e59-4a2d-b144-9517c80f5b27';
   let studio=appendStudioCoin(initialStudioState(),{name:'Quota moss',ticker:'MOSS181',description:'Original fictional token',theme:'nature'},{seed,id:coinId,createdTick:0,requestId:'quota-coin'});
   for(let i=0;i<16;i++){
     studio=appendStudioAttention(studio,{coinId,...(i%2===0?{kind:'dump' as const}:{}),strength:'normal',duration:30},{seed,id:'sw-'+crypto.randomUUID(),createdTick:i*120,requestId:'prior-wave-'+i});
   }
   expect(STUDIO_MAX_ATTENTION).toBe(512);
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
   const quota=screen.getByTestId('studio-scenario-quota'),ready=screen.getByTestId('studio-scenario-readiness'),hist=screen.getByTestId('studio-scenario-history');
   expect(quota.getAttribute('data-used')).toBe('16');expect(quota.getAttribute('data-limit')).toBe('512');expect(quota.getAttribute('data-remaining')).toBe('496');
   expect(screen.getByTestId('studio-dump-cooldown').getAttribute('data-seconds')).toBe('0');
   expect(ready.getAttribute('data-ready')).toBe('true');expect(ready.getAttribute('data-reason')).toBe('ready');
   expect(hist.getAttribute('data-total')).toBe('16');expect(hist.querySelectorAll('[data-history-scenario-id]').length).toBe(12);
   fireEvent.click(screen.getByTestId('studio-scenario-history-next'));expect(hist.querySelectorAll('[data-history-scenario-id]').length).toBe(4);
   fireEvent.click(screen.getByTestId('studio-scenario-history-prev'));
   expect(screen.getByTestId('studio-dump-start').hasAttribute('disabled')).toBe(false);fireEvent.click(screen.getByTestId('studio-dump-start'));fireEvent.click(screen.getByTestId('studio-dump-confirm'));
   await waitFor(()=>expect(readGuestStudio().attention?.length).toBe(17),{timeout:40_000});
   expect(readGuestStudio().attention!.slice(0,16)).toEqual(historical);
   expect(displayedGuestAccount()).toEqual(wallet);
   expect(screen.getByTestId('studio-scenario-quota').getAttribute('data-used')).toBe('17');
   expect(screen.getByTestId('studio-scenario-readiness').getAttribute('data-reason')).toBe('cooldown');
   expect(screen.getByTestId('studio-dump-receipt').getAttribute('data-scenario-id')).toBe(readGuestStudio().attention![16].id);
 },90_000);
});
