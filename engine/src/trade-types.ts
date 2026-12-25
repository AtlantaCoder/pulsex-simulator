import type { PlayerMarketFlow } from './types';
/** All money in this module is nonredeemable fictional SIM, never currency. */
export type TradeSide = 'buy' | 'sell';
export interface TradeOrder { id:string; revision:number; coinId:string; side:TradeSide; amount:number; limitPrice?:number }
// amount = total SIM budget (including fee) for buys; token units for sells.
export interface TradeMarket { id:string; ticker:string; price:number; liquidity:number; volume:number; baseReserve?:number; quoteReserve?:number; impactTime?:number }
export interface TradePosition { coinId:string; ticker:string; quantity:number; cost:number }
export interface TradeFill { id:string; revision:number; coinId:string; ticker:string; side:TradeSide; amount:number; limitPrice?:number; time:number; referencePrice:number; price:number; quantity:number; gross:number; fee:number; impactBps:number; cashDelta:number; realized:number; amm?:{baseReserve:number;quoteReserve:number;flow:PlayerMarketFlow} }
export interface GuestGrant {id:'studio-owner-1000';cents:100000;afterRevision:number}
export interface TradeAccount { guestGrant?:GuestGrant;version:1; revision:number; cash:number; realized:number; fees:number; positions:TradePosition[]; history:TradeFill[]; marketFlow?:PlayerMarketFlow[] }
export type TradeErrorCode = 'BAD_STATE'|'INVALID_ORDER'|'INVALID_MARKET'|'STALE_ORDER'|'DUPLICATE_CONFLICT'|'INSUFFICIENT_CASH'|'INSUFFICIENT_TOKENS'|'TOO_SMALL'|'LIMIT'|'PRICE_LIMIT'|'NUMERIC_RANGE'|'STORAGE_FULL';
