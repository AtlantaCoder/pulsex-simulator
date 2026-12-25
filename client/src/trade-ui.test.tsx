// @vitest-environment jsdom
import {beforeEach,afterEach,describe,it,expect,vi} from 'vitest';
import {cleanup,fireEvent,render,screen,waitFor} from '@testing-library/react';
import { TradeTicket, TradePortfolio, BalanceBadge } from './Trade';
import { market,submitTrade,useWorld } from './data';
import { displayedGuestAccount,executeGuest,GUEST_TRADE_KEY } from './guest-trading';
import { emptyProgress } from '../../server/src/contract';

beforeEach(()=>{
  localStorage.clear();
  Object.defineProperty(navigator,'locks',{configurable:true,value:{request:(_key:string,fn:()=>unknown)=>Promise.resolve().then(fn)}});
  useWorld.setState({user:null,status:'offline',ready:true,notice:'',busy:false,snapshot:market().snapshot(),progress:{...emptyProgress(),settings:{language:'en',lowPower:false,layout:'default'}}});
});
afterEach(()=>{cleanup();vi.unstubAllGlobals();});
const pick=()=>market().snapshot().coins.find(c=>c.liquidity>1500)!;
describe('simulated trade UI + guest accounting',()=>{
  it('previews, confirms and persists a buy, then a 100% sale with receipts',async()=>{
    const coin=pick();
    render(<><BalanceBadge/><TradeTicket coin={coin}/><TradePortfolio openCoin={()=>{}}/></>);
    expect(screen.getByTestId('trade-balance').textContent).toContain('$500.00');
    fireEvent.click(screen.getByTestId('trade-review'));
    expect(localStorage.getItem(GUEST_TRADE_KEY)).toBeNull();
    fireEvent.click(screen.getByTestId('trade-confirm'));
    await waitFor(()=>expect(screen.getByTestId('trade-receipt').textContent).toContain('Filled'));
    const a=displayedGuestAccount();expect(a.cash).toBe(475);expect(a.positions).toHaveLength(1);
    expect(screen.getByTestId('trade-holdings').textContent).toContain(coin.ticker);
    fireEvent.click(screen.getByTestId('trade-sell'));fireEvent.click(screen.getByTestId('trade-fraction-100'));
    fireEvent.click(screen.getByTestId('trade-review'));fireEvent.click(screen.getByTestId('trade-confirm'));
    await waitFor(()=>expect(displayedGuestAccount().revision).toBe(2));
    expect(displayedGuestAccount().positions).toHaveLength(0);
    expect(displayedGuestAccount().cash).toBeLessThan(500);
    expect(screen.getByTestId('trade-history').textContent).toContain('Sell');
  });
  it('rejects invalid amount and cash overspend without offering confirmation',()=>{
    render(<TradeTicket coin={pick()}/>);
    for (const value of ['-2','NaN','0','99999999','1e2']) {
      fireEvent.change(screen.getByTestId('trade-amount'),{target:{value}});
      expect(screen.getByTestId('trade-review').hasAttribute('disabled')).toBe(true);
      expect(screen.queryByTestId('trade-confirm')).toBeNull();
    }
  });
  it('preserves a corrupt existing guest ledger and never issues another grant',async()=>{
    const m=pick();localStorage.setItem(GUEST_TRADE_KEY,'null');expect(displayedGuestAccount().cash).toBe(0);
    await expect(executeGuest({id:'invalid-state',coinId:m.id,side:'buy',amount:20,revision:0},()=>({market:m,time:123}))).rejects.toThrow('BAD_STATE');
    expect(localStorage.getItem(GUEST_TRADE_KEY)).toBe('null');
  });
  it('never applies an account order to the guest purse after a network failure',async()=>{
    const a={id:'account1',username:'player'};useWorld.setState({user:a,status:'live'});
    vi.stubGlobal('fetch',vi.fn(async()=>{throw Error('offline');}));
    const m=pick(), r=await submitTrade({id:'network-failure',coinId:m.id,side:'buy',amount:40,revision:0},a.id);
    expect(r.fill).toBeUndefined();expect(localStorage.getItem(GUEST_TRADE_KEY)).toBeNull();expect(useWorld.getState().user).toEqual(a);
  });
  it('does not execute an order for a different currently active account',async()=>{
    const m=pick();
    const r=await submitTrade({id:'wrong-actor',coinId:m.id,side:'buy',amount:20,revision:0},'other');
    expect(r.error).toBe('IDENTITY_CHANGED');expect(localStorage.getItem(GUEST_TRADE_KEY)).toBeNull();
  });
});
