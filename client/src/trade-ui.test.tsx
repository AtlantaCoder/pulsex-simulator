// @vitest-environment jsdom
import {beforeEach,afterEach,describe,it,expect,vi} from 'vitest';
import {cleanup,fireEvent,render,screen,waitFor} from '@testing-library/react';
import { TradeTicket, TradePortfolio, BalanceBadge } from './Trade';
import { market,submitTrade,useWorld,auth,logout } from './data';
import { displayedGuestAccount,executeGuest,migrateGuestAccount,GUEST_TRADE_KEY,LEGACY_GUEST_TRADE_KEY,GUEST_MIGRATION_KEY } from './guest-trading';
import { emptyProgress } from '../../server/src/contract';
import { applyTrade } from '../../engine/src/trading';
import { createMarket } from '@engine';
import oldFixture from '../../engine/fixtures/v12-retained-paper-account.json';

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
    const a=displayedGuestAccount();expect(a.cash).toBe(475);expect(a.positions).toHaveLength(1);expect(a.marketFlow).toHaveLength(1);
    expect(useWorld.getState().snapshot.coins.find(c=>c.id===coin.id)!.price).toBeGreaterThan(coin.price);
    expect(market().detail(coin.id)!.fills.some(f=>f.source==='player')).toBe(true);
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
  it('an exact accepted guest retry does not need a current quote, even after closure',async()=>{
    const m=pick(),order={id:'replay-test',coinId:m.id,side:'buy' as const,amount:20,revision:0};
    const first=await executeGuest(order,()=>({market:m,time:market().snapshot().time}));
    const retry=await executeGuest(order,()=>{throw Error('NO_ACTIVE_MARKET');});
    expect(retry).toEqual(first);expect(displayedGuestAccount().history).toHaveLength(1);
  });
  it('migrates the real v1.2 guest wallet byte-for-byte, never accepts later stale-tab edits',async()=>{
    const raw=JSON.stringify(oldFixture.account), locks=vi.fn((_key:string,fn:()=>unknown)=>Promise.resolve().then(fn));
    Object.defineProperty(navigator,'locks',{configurable:true,value:{request:locks}});
    expect((await migrateGuestAccount()).cash).toBe(500);
    expect(localStorage.getItem(GUEST_TRADE_KEY)).toBeNull();
    expect(localStorage.getItem(GUEST_MIGRATION_KEY)).toBeNull();
    localStorage.setItem(LEGACY_GUEST_TRADE_KEY,raw);
    const original=await migrateGuestAccount();expect(original).toEqual(oldFixture.account);
    expect(locks.mock.calls.every(call=>call[0]===LEGACY_GUEST_TRADE_KEY)).toBe(true);
    expect(localStorage.getItem(GUEST_TRADE_KEY)).toBe(raw);
    localStorage.setItem(LEGACY_GUEST_TRADE_KEY,'null'); // Simulates stale, incompatible code after the one-time cutover.
    expect(displayedGuestAccount()).toEqual(original);expect(await migrateGuestAccount()).toEqual(original);
    localStorage.removeItem(GUEST_TRADE_KEY); // Partial deletion is not a fresh grant.
    await expect(migrateGuestAccount()).rejects.toThrow('BAD_STATE');expect(displayedGuestAccount().cash).toBe(0);
    expect(localStorage.getItem(GUEST_MIGRATION_KEY)).toBe('1');
  });
  it('fails closed on a malformed legacy source instead of importing a second grant',async()=>{
    localStorage.setItem(LEGACY_GUEST_TRADE_KEY,'null');
    await expect(migrateGuestAccount()).rejects.toThrow('BAD_STATE');
    expect(displayedGuestAccount().cash).toBe(0);expect(localStorage.getItem(GUEST_TRADE_KEY)).toBeNull();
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
  it('login and logout replace the private wallet and catch up to an authenticated fill tick',async()=>{
    const base=emptyProgress(), actor={id:'private-user',username:'player'}, future=createMarket(market().seed,{count:market().count}).seek(market().tick+5), publicCoin=future.snapshot().coins.find(c=>c.liquidity>1500)!;
    const personal=applyTrade(base.trading,{id:'branch-login',revision:0,coinId:publicCoin.id,side:'buy',amount:20},publicCoin,future.snapshot().time);
    vi.stubGlobal('fetch',vi.fn(async(path:string)=>new Response(JSON.stringify(path.endsWith('/logout')?{}:{user:actor,progress:{...base,trading:personal}}),{status:200,headers:{'Content-Type':'application/json'}})));
    expect(await auth('login','player','test-password')).toBe('');expect(market().tick).toBe(future.tick);
    const logged=useWorld.getState().snapshot.coins.find(c=>c.id===publicCoin.id)!;
    expect(logged.price).toBeCloseTo(publicCoin.price*personal.marketFlow![0].factor**2,10);
    expect(await logout()).toBe(true);
    expect(useWorld.getState().progress.trading.cash).toBe(500);
    expect(useWorld.getState().snapshot.coins.find(c=>c.id===publicCoin.id)!.price).toBeCloseTo(publicCoin.price,10);
    expect(market().detail(publicCoin.id)!.fills.some(f=>f.source==='player')).toBe(false);
  });
  it('does not execute an order for a different currently active account' ,async()=>{
    const m=pick();
    const r=await submitTrade({id:'wrong-actor',coinId:m.id,side:'buy',amount:20,revision:0},'other');
    expect(r.error).toBe('IDENTITY_CHANGED');expect(localStorage.getItem(GUEST_TRADE_KEY)).toBeNull();
  });
});
