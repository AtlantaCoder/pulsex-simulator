// @vitest-environment jsdom
import {describe,it,expect,beforeEach,afterEach} from 'vitest';
import {cleanup,fireEvent,render,screen} from '@testing-library/react';
import {TradeTicket} from './Trade';
import {market,useWorld} from './data';
import {emptyProgress} from '../../server/src/contract';
import {applyTrade,quoteTrade,initialTradeAccount,isTradeAccount,applyGuestStudioGrant} from '@engine';
import {GUEST_TRADE_KEY,V17_GUEST_TRADE_KEY,migrateGuestAccount} from './guest-trading';
import {GUEST_STUDIO_KEY,V17_GUEST_STUDIO_KEY,migrateGuestStudio} from './guest-studio';
import {initialStudioState,type Coin} from '@engine';
import fixture from '../../engine/fixtures/v13-retained-studio-account.json';

beforeEach(()=>{
 localStorage.clear();let mutex:Promise<unknown>=Promise.resolve();
 Object.defineProperty(navigator,'locks',{configurable:true,value:{request:(_key:string,fn:()=>unknown)=>{const next=mutex.then(fn,fn);mutex=next;return next;}}});
});
afterEach(cleanup);
const id=()=>crypto.randomUUID();

function controlledIlliquid(quoteReserve:number){
 const snap=market().snapshot(),c=snap.coins[0],time=snap.time;
 const before={...c,baseReserve:1000,quoteReserve:1000,price:1,liquidity:2000,impactTime:time};
 const old=applyTrade(initialTradeAccount(),{id:id(),revision:0,coinId:c.id,side:'buy',amount:300},before,time);
 const coin:Coin={...c,baseReserve:20,quoteReserve,price:quoteReserve/20,liquidity:quoteReserve*2};
 useWorld.setState({user:null,status:'offline',ready:true,notice:'',busy:false,snapshot:{...snap,coins:snap.coins.map(x=>x.id===coin.id?coin:x)},progress:{...emptyProgress(),trading:old}});
 return {coin,old,time,qty:old.positions[0].quantity};
}
function numberAttr(key:string){return Number(screen.getByTestId(key).getAttribute('data-value'));}
describe('illiquid full-position SIM liquidation UI',()=>{
 it('one click selects entire exact lot even well above the former liquidity cap, renders actual AMM quote and warning',()=>{
   const {coin,old,time,qty}=controlledIlliquid(2),order={id:id(),revision:old.revision,coinId:coin.id,side:'sell' as const,amount:qty};
   expect(qty>coin.baseReserve*.5).toBe(true);
   const quoted=quoteTrade(old,order,{...coin,impactTime:time},time);
   render(<TradeTicket coin={coin}/>);
   fireEvent.click(screen.getByTestId('trade-sell'));fireEvent.change(screen.getByTestId('trade-amount'),{target:{value:'1'}});fireEvent.click(screen.getByTestId('trade-fraction-100'));
   expect(Number((screen.getByTestId('trade-amount') as HTMLInputElement).value)).toBe(qty);
   expect(numberAttr('trade-net-proceeds')).toBe(quoted.cashDelta);expect(numberAttr('trade-gross')).toBe(quoted.gross);expect(numberAttr('trade-fee')).toBe(quoted.fee);
   expect(numberAttr('trade-slippage')).toBe(quoted.impactBps/100);
   expect(screen.getByTestId('trade-sell-impact-alert')).toBeTruthy();
   expect(screen.getByTestId('trade-review').hasAttribute('disabled')).toBe(false);fireEvent.click(screen.getByTestId('trade-review'));
   expect(screen.getByTestId('trade-confirm').hasAttribute('disabled')).toBe(false);
   const settled=applyTrade(old,order,{...coin,impactTime:time},time);expect(settled.positions).toHaveLength(0);expect(settled.history[0].cashDelta).toBe(quoted.cashDelta);
 });
 it('rejects a truly sub-cent SIM settlement without consuming tokens or pretending a payout exists',()=>{
   const {coin,old,time,qty}=controlledIlliquid(.006),order={id:id(),revision:old.revision,coinId:coin.id,side:'sell' as const,amount:qty};
   expect(()=>quoteTrade(old,order,{...coin,impactTime:time},time)).toThrow('TOO_SMALL');
   render(<TradeTicket coin={coin}/>);fireEvent.click(screen.getByTestId('trade-sell'));fireEvent.click(screen.getByTestId('trade-fraction-100'));
   expect(Number((screen.getByTestId('trade-amount') as HTMLInputElement).value)).toBe(qty);
   expect(screen.queryByTestId('trade-net-proceeds')).toBeNull();
   expect(screen.getByTestId('trade-sell-lot-note').textContent).toContain('0.01 SIM');
   expect(screen.getByTestId('trade-review').hasAttribute('disabled')).toBe(true);
   expect(()=>applyTrade(old,order,{...coin,impactTime:time},time)).toThrow('TOO_SMALL');
   expect(old.positions[0].quantity).toBe(qty);
 });
 it('migrates 1.7 guest studio/wallet exact bytes and existing one-time bonus under lock',async()=>{
   const old:unknown=fixture.account;if(!isTradeAccount(old))throw Error('Archived fixture invalid');
   const state=initialStudioState(),wallet=applyGuestStudioGrant(old),raw=JSON.stringify(wallet),studio=JSON.stringify(state);
   localStorage.setItem(V17_GUEST_TRADE_KEY,raw);localStorage.setItem(V17_GUEST_STUDIO_KEY,studio);
   await Promise.all([migrateGuestAccount(),migrateGuestStudio()]);
   expect(localStorage.getItem(GUEST_TRADE_KEY)).toBe(raw);expect(localStorage.getItem(GUEST_STUDIO_KEY)).toBe(studio);
   localStorage.setItem(V17_GUEST_TRADE_KEY,'null');localStorage.setItem(V17_GUEST_STUDIO_KEY,'null');
   expect(await migrateGuestAccount()).toEqual(wallet);expect(await migrateGuestStudio()).toEqual(state);
 });
});
