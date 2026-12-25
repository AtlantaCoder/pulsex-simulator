import { applyTrade, initialTradeAccount, isTradeAccount } from '../../engine/src/trading';
import type { TradeAccount, TradeOrder, TradeMarket } from '../../engine/src/trade-types';
/** v1.3 owns a distinct wallet key. An already-loaded v1.2 tab cannot
 * overwrite a crowd-ledger with an incompatible, untagged execution. */
export const LEGACY_GUEST_TRADE_KEY = 'pulsex:v1:guestTrading';
export const GUEST_TRADE_KEY = 'pulsex:v1.3:guestTrading';
export const GUEST_MIGRATION_KEY='pulsex:v1.3:walletMigrated';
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
  return decode(rawFor(LEGACY_GUEST_TRADE_KEY));
}
function rememberMigration(){try{if(rawFor(GUEST_MIGRATION_KEY)===null)localStorage.setItem(GUEST_MIGRATION_KEY,'1');}catch{/* The authoritative wallet itself is already durable. */}}
function migrateLocked():TradeAccount {
  const current=rawFor(GUEST_TRADE_KEY);
  if(current!==null){const a=decode(current);rememberMigration();return a;}
  if(rawFor(GUEST_MIGRATION_KEY)!==null)throw Error('BAD_STATE');
  const original=rawFor(LEGACY_GUEST_TRADE_KEY), a=decode(original);
  // Copy precisely once under the original lock. Keep old data as a backup,
  // leave a genuinely new preview unsaved, and never merge stale tab edits.
  if(original!==null)try{localStorage.setItem(GUEST_TRADE_KEY,original);rememberMigration();}catch{throw Error('NO_STORAGE');}
  return a;
}
export function displayedGuestAccount(): TradeAccount {
  try { return readStrict(); } catch { return {...initialTradeAccount(),cash:0}; }
}
async function serialized<T>(fn:()=>T): Promise<T> {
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
export async function migrateGuestAccount():Promise<TradeAccount>{return serialized(migrateLocked);}
export async function executeGuest(order:TradeOrder, resolveQuote:(state:TradeAccount) => {market:TradeMarket;time:number}):Promise<TradeAccount> {
  return serialized(()=>{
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
