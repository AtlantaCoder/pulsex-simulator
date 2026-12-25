import { applyTrade, initialTradeAccount, isTradeAccount } from '../../engine/src/trading';
import type { TradeAccount, TradeOrder, TradeMarket } from '../../engine/src/trade-types';
/** Independent from observational settings so stale writes cannot replace a ledger. */
export const GUEST_TRADE_KEY = 'pulsex:v1:guestTrading';
function readStrict(): TradeAccount {
  let raw: string | null;
  try { raw=localStorage.getItem(GUEST_TRADE_KEY); } catch { throw Error('NO_STORAGE'); }
  if(raw===null) return initialTradeAccount();
  try { const a:unknown=JSON.parse(raw); if(isTradeAccount(a)) return a; }
  catch { /* Corrupt data is not a new account. */ }
  throw Error('BAD_STATE');
}
export function displayedGuestAccount(): TradeAccount {
  try { return readStrict(); } catch { return {...initialTradeAccount(),cash:0}; }
}
async function serialized<T>(fn:()=>T): Promise<T> {
  if(typeof navigator !== 'undefined' && navigator.locks?.request)
    return navigator.locks.request(GUEST_TRADE_KEY, fn);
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
export async function executeGuest(order:TradeOrder, resolveQuote:() => {market:TradeMarket;time:number}):Promise<TradeAccount> {
  return serialized(()=>{
    const state=readStrict(), q=resolveQuote(), updated=applyTrade(state,order,q.market,q.time);
    try { localStorage.setItem(GUEST_TRADE_KEY,JSON.stringify(updated)); } catch { throw Error('NO_STORAGE'); }
    return updated;
  });
}
