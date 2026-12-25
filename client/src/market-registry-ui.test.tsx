// @vitest-environment jsdom
import {describe,it,expect,vi,afterEach} from 'vitest';
import {cleanup,fireEvent,render,screen} from '@testing-library/react';
import {createMarket} from '@engine';
import Market from './design/Market';

afterEach(()=>{cleanup();vi.unstubAllGlobals();});
describe('live NPC launch UI with deterministic actual market data',()=>{
 it('exposes and filters active NPC launches; displayed token opens its stable route',()=>{
   vi.stubGlobal('ResizeObserver',class {observe(){} disconnect(){}});
   const e=createMarket('px190-ui-registry',{count:3,npcLaunches:true}).seek(30),snapshot=e.snapshot(),open=vi.fn();
   expect(snapshot.npcLaunches!.total).toBeGreaterThan(0);
   const live=snapshot.coins.find(c=>c.creator==='npc');expect(live).toBeTruthy();
   const v=render(<Market page="discover" snapshot={snapshot} lang="en" watch={[]} portfolio={[]} open={open} toggleWatch={()=>{}} togglePortfolio={()=>{}} low={false} layout="comfortable"/>);
   expect(screen.getByTestId('npc-launch-summary').getAttribute('data-total')).toBe(String(snapshot.npcLaunches!.total));
   fireEvent.change(v.container.querySelector('.market-search input')!,{target:{value:live!.ticker}});
   const row=v.container.querySelector('[data-coin-id="'+live!.id+'"] .asset-name')!;
   expect(row).toBeTruthy();fireEvent.click(row);expect(open).toHaveBeenCalledWith(live!.id);
   if(live!.stage==='new'){
    fireEvent.click(screen.getByTestId('market-registry-view-new'));expect(v.container.querySelector('[data-coin-id="'+live!.id+'"]')).toBeTruthy();
   }
   fireEvent.click(screen.getByTestId('market-registry-view-dead'));expect(v.container.querySelector('[data-coin-id="'+live!.id+'"]')).toBeNull();
 },30_000);
});
