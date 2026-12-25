import { applyGuestStudioGrant, applyTrade, initialTradeAccount, isTradeAccount } from '../../engine/src/trading';
import type { TradeAccount, TradeOrder, TradeMarket } from '../../engine/src/trade-types';
/** Current versions own a distinct wallet key. A previous-version tab cannot
 * overwrite a crowd-ledger with an incompatible, untagged execution. */
export const LEGACY_GUEST_TRADE_KEY = 'pulsex:v1:guestTrading';
export const PRIOR_GUEST_TRADE_KEY='pulsex:v1.3:guestTrading';
const PRIOR_MIGRATION_KEY='pulsex:v1.3:walletMigrated';
export const V14_GUEST_TRADE_KEY='pulsex:v1.4:guestTrading';
const V14_MIGRATION_KEY='pulsex:v1.4:walletMigrated';
export const V141_GUEST_TRADE_KEY='pulsex:v1.4.1:guestTrading';
const V141_MIGRATION_KEY='pulsex:v1.4.1:walletMigrated';
export const V142_GUEST_TRADE_KEY='pulsex:v1.4.2:guestTrading';
const V142_MIGRATION_KEY='pulsex:v1.4.2:walletMigrated';
export const V15_GUEST_TRADE_KEY='pulsex:v1.5:guestTrading';
const V15_MIGRATION_KEY='pulsex:v1.5:walletMigrated';
export const V16_GUEST_TRADE_KEY='pulsex:v1.6:guestTrading';
const V16_MIGRATION_KEY='pulsex:v1.6:walletMigrated';
export const V17_GUEST_TRADE_KEY='pulsex:v1.7:guestTrading';
const V17_MIGRATION_KEY='pulsex:v1.7:walletMigrated';
export const V171_GUEST_TRADE_KEY='pulsex:v1.7.1:guestTrading';
const V171_MIGRATION_KEY='pulsex:v1.7.1:walletMigrated';
export const V18_GUEST_TRADE_KEY='pulsex:v1.8:guestTrading';
const V18_MIGRATION_KEY='pulsex:v1.8:walletMigrated';
export const V181_GUEST_TRADE_KEY='pulsex:v1.8.1:guestTrading';
const V181_MIGRATION_KEY='pulsex:v1.8.1:walletMigrated';
export const V182_GUEST_TRADE_KEY='pulsex:v1.8.2:guestTrading';
const V182_MIGRATION_KEY='pulsex:v1.8.2:walletMigrated';
export const GUEST_TRADE_KEY='pulsex:v1.9:guestTrading';
export const GUEST_MIGRATION_KEY='pulsex:v1.9:walletMigrated';
function previousRaw(){
 const v182=rawFor(V182_GUEST_TRADE_KEY);if(v182!==null)return v182;
 if(rawFor(V182_MIGRATION_KEY)!==null)throw Error('BAD_STATE');
 const v181=rawFor(V181_GUEST_TRADE_KEY);if(v181!==null)return v181;
 if(rawFor(V181_MIGRATION_KEY)!==null)throw Error('BAD_STATE');
 const v18=rawFor(V18_GUEST_TRADE_KEY);if(v18!==null)return v18;
 if(rawFor(V18_MIGRATION_KEY)!==null)throw Error('BAD_STATE');
 const v171=rawFor(V171_GUEST_TRADE_KEY);if(v171!==null)return v171;
 if(rawFor(V171_MIGRATION_KEY)!==null)throw Error('BAD_STATE');
 const v17=rawFor(V17_GUEST_TRADE_KEY);if(v17!==null)return v17;
 if(rawFor(V17_MIGRATION_KEY)!==null)throw Error('BAD_STATE');
 const v16=rawFor(V16_GUEST_TRADE_KEY);if(v16!==null)return v16;
 if(rawFor(V16_MIGRATION_KEY)!==null)throw Error('BAD_STATE');
 const v15=rawFor(V15_GUEST_TRADE_KEY);if(v15!==null)return v15;
 if(rawFor(V15_MIGRATION_KEY)!==null)throw Error('BAD_STATE');
 const v142=rawFor(V142_GUEST_TRADE_KEY);if(v142!==null)return v142;
 if(rawFor(V142_MIGRATION_KEY)!==null)throw Error('BAD_STATE');
 const v141=rawFor(V141_GUEST_TRADE_KEY);if(v141!==null)return v141;
 if(rawFor(V141_MIGRATION_KEY)!==null)throw Error('BAD_STATE');
 const v14=rawFor(V14_GUEST_TRADE_KEY);if(v14!==null)return v14;
 if(rawFor(V14_MIGRATION_KEY)!==null)throw Error('BAD_STATE');
 const prev=rawFor(PRIOR_GUEST_TRADE_KEY);if(prev!==null)return prev;
 if(rawFor(PRIOR_MIGRATION_KEY)!==null)throw Error('BAD_STATE');
 return rawFor(LEGACY_GUEST_TRADE_KEY);
}
function rawFor(key:string):string|null {
  try {return localStorage.getItem(key);} catch{throw Error('NO_STORAGE');}
}
function decode(raw:string|null):TradeAccount {
  if(raw===null)return initialTradeAccount();
  try { const a:unknown=JSON.parse(raw); if(isTradeAccount(a)) return a; }
  catch { /* Corrupt data is not a new account. */ }
  throw Error('BAD_STATE');
}
function readStrict(): TradeAccount {
  const current=rawFor(GUEST_TRADE_KEY);if(current!==null)return decode(current);
  // Partial deletion of a migrated wallet is not a request for a second grant.
  if(rawFor(GUEST_MIGRATION_KEY)!==null)throw Error('BAD_STATE');
  return decode(previousRaw());
}
function rememberMigration(){try{if(rawFor(GUEST_MIGRATION_KEY)===null)localStorage.setItem(GUEST_MIGRATION_KEY,'1');}catch{/* The authoritative wallet itself is already durable. */}}
function migrateLocked():TradeAccount {
  const current=rawFor(GUEST_TRADE_KEY);
  if(current!==null){const a=decode(current);rememberMigration();return a;}
  if(rawFor(GUEST_MIGRATION_KEY)!==null)throw Error('BAD_STATE');
  const original=previousRaw(), a=decode(original);
  // Copy precisely once under the original lock. Keep old data as a backup,
  // leave a genuinely new preview unsaved, and never merge stale tab edits.
  if(original!==null)try{localStorage.setItem(GUEST_TRADE_KEY,original);rememberMigration();}catch{throw Error('NO_STORAGE');}
  return a;
}
export function displayedGuestAccount(): TradeAccount {
  try { return readStrict(); } catch { return {...initialTradeAccount(),cash:0}; }
}
export async function withGuestLock<T>(fn:()=>T): Promise<T> {
  if(typeof navigator !== 'undefined' && navigator.locks?.request)
    return navigator.locks.request(LEGACY_GUEST_TRADE_KEY, fn);
  // Where Web Locks are unavailable, a single IDB readwrite transaction for this
  // store acts as a cross-tab mutex. Never silently trade without durable storage.
  if(typeof indexedDB==='undefined') throw Error('NO_STORAGE');
  return new Promise<T>((resolve,reject)=>{
    const req=indexedDB.open('pulsex-guest-coordination',1);
    req.onupgradeneeded=()=>req.result.createObjectStore('lock');
    req.onerror=()=>reject(Error('NO_STORAGE'));
    req.onsuccess=()=>{
      const db=req.result;
      const tx=db.transaction('lock','readwrite');
      let value:T, error:unknown;
      const read=tx.objectStore('lock').get('trade');
      read.onsuccess=()=>{
        try {value=fn();} catch(e) {error=e;tx.abort();}
      };
      tx.oncomplete=()=>{db.close();resolve(value);};
      tx.onabort=tx.onerror=()=>{db.close();reject(error||Error('NO_STORAGE'));};
    };
  });
}
export async function migrateGuestAccount():Promise<TradeAccount>{return withGuestLock(migrateLocked);}
export async function executeGuest(order:TradeOrder, resolveQuote:(state:TradeAccount) => {market:TradeMarket;time:number}):Promise<TradeAccount> {
  return withGuestLock(()=>{
    const state=migrateLocked();
    // Retry an already accepted exact intent even if its coin has since closed.
    // The ledger validates identical intent before needing a current quote.
    const prior=state.history.find(f=>f.id===order.id);
    if(prior)return applyTrade(state,order,{id:prior.coinId,ticker:prior.ticker,price:prior.referencePrice,liquidity:1,volume:0},prior.time);
    const q=resolveQuote(state), updated=applyTrade(state,order,q.market,q.time);
    try { localStorage.setItem(GUEST_TRADE_KEY,JSON.stringify(updated));rememberMigration(); } catch { throw Error('NO_STORAGE'); }
    return updated;
  });
}

/** A bearer link is a convenience for a local simulation, not identity or money.
 * Hash before taking the wallet mutex; the raw link never enters storage. */
export async function redeemLocalStudioBonus(code:string, allowed:()=>boolean):Promise<'claimed'|'already'|'invalid'|'unavailable'>{
  if(!allowed()||!globalThis.crypto?.subtle)return 'unavailable';
  if(typeof code!=='string'||code.length===0||code.length>256)return 'invalid';
  try {
    const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(code));
    const hash=Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
    if(hash!=='f91705a8f41213c4f306c8ade7ab71da7462d37a5e80ff503e93409a53119336')return 'invalid';
    return await withGuestLock(()=>{
      if(!allowed())return 'unavailable';
      const before=migrateLocked();if(before.guestGrant)return 'already';
      const next=applyGuestStudioGrant(before);
      localStorage.setItem(GUEST_TRADE_KEY,JSON.stringify(next));rememberMigration();
      return 'claimed';
    });
  }catch{return 'unavailable';}
}
