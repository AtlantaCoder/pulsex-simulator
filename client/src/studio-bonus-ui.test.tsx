// @vitest-environment jsdom
import {act,cleanup,fireEvent,render,screen,waitFor} from '@testing-library/react';
import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import StudioBonus from './StudioBonus';
const mock=vi.hoisted(()=>({redeem:vi.fn(),offline:true}));
vi.mock('./data',()=>({redeemGuestStudioBonus:mock.redeem,useWorld:(pick:(s:unknown)=>unknown)=>pick({progress:{settings:{language:'en'},trading:{cash:498}}})}));
vi.mock('./edition',()=>({get offlineEdition(){return mock.offline;}}));
beforeEach(()=>{
 window.history.replaceState(null,'','/#pulse');mock.offline=true;mock.redeem.mockReset();
 Object.defineProperty(HTMLDialogElement.prototype,'showModal',{configurable:true,value:function(this:HTMLDialogElement){this.open=true;}});
 Object.defineProperty(HTMLDialogElement.prototype,'close',{configurable:true,value:function(this:HTMLDialogElement){this.open=false;}});
});
afterEach(()=>{cleanup();window.history.replaceState(null,'','/');});
describe('guest studio SIM credit links',()=>{
 it('consumes the fragment without logging/persisting its contents and waits for explicit claim',async()=>{
  const fixture='synthetic-receipt-fixture';history.replaceState(null,'','/#bonus='+fixture);mock.redeem.mockResolvedValue('claimed');render(<StudioBonus/>);
  expect(location.hash).toBe('#portfolio');expect(mock.redeem).not.toHaveBeenCalled();expect(document.body.textContent).not.toContain(fixture);
  fireEvent.click(screen.getByRole('button',{name:'Claim 1,000 SIM $'}));await screen.findByText('Bonus added to your guest balance.');expect(mock.redeem.mock.calls).toEqual([[fixture]]);
  expect(JSON.stringify(localStorage)).not.toContain(fixture);
 });
 it('handles a second fragment in the active app and reports a prior receipt without claiming success again',async()=>{
  mock.redeem.mockResolvedValue('already');render(<StudioBonus/>);
  await act(async()=>{history.replaceState(null,'','/#bonus=synthetic-repeat');window.dispatchEvent(new Event('hashchange'));});
  fireEvent.click(screen.getByRole('button',{name:'Claim 1,000 SIM $'}));await screen.findByText(/already received/);expect(mock.redeem).toHaveBeenCalledTimes(1);
 });
 it('never forwards an account-edition link to the redemption action',async()=>{
  mock.offline=false;history.replaceState(null,'','/#bonus=synthetic-no-server');render(<StudioBonus/>);
  await waitFor(()=>expect(screen.getByRole('status').textContent).toContain('guest edition'));expect(screen.queryByText('Claim 1,000 SIM $')).toBeNull();expect(mock.redeem).not.toHaveBeenCalled();
 });
});
