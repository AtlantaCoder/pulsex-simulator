import { create } from 'zustand';
import {durableTick} from './durable-tick';
import { displayedStudio, editGuestStudio, GUEST_STUDIO_KEY, V182_GUEST_STUDIO_KEY, V181_GUEST_STUDIO_KEY, V18_GUEST_STUDIO_KEY, V171_GUEST_STUDIO_KEY, V17_GUEST_STUDIO_KEY, V16_GUEST_STUDIO_KEY, V15_GUEST_STUDIO_KEY, V142_GUEST_STUDIO_KEY, V141_GUEST_STUDIO_KEY, LEGACY_GUEST_STUDIO_KEY, migrateGuestStudio, readGuestStudio } from './guest-studio';
import { initialStudioState, appendStudioCoin, appendStudioPost, appendStudioAttention, validateCoinDraft, validatePostDraft, type StudioState } from '@engine';
import { offlineEdition } from './edition';
import { redeemLocalStudioBonus, displayedGuestAccount, executeGuest, migrateGuestAccount, GUEST_TRADE_KEY, V182_GUEST_TRADE_KEY, V181_GUEST_TRADE_KEY, V18_GUEST_TRADE_KEY, V171_GUEST_TRADE_KEY, V17_GUEST_TRADE_KEY, V16_GUEST_TRADE_KEY, V15_GUEST_TRADE_KEY, V142_GUEST_TRADE_KEY, V141_GUEST_TRADE_KEY, V14_GUEST_TRADE_KEY, PRIOR_GUEST_TRADE_KEY, LEGACY_GUEST_TRADE_KEY } from './guest-trading';
import type { TradeOrder, TradeFill, TradeAccount } from '../../engine/src/trade-types';
import { createMarket, EPOCH, type MarketSnapshot } from '@engine';
import { safeGet, safeSet, type Lang } from './shared';
import type { Progress, User, Mutation } from '../../server/src/contract';

const PKEY = 'guestProgress';
const defaults = (): Progress => ({
  trading: displayedGuestAccount(),
  studio:displayedStudio(),
  watchlist: [],
  portfolio: [],
  notes: {},
  studied: [],
  investigations: [],
  replays: [],
  settings: { language: 'ru', layout: 'default', lowPower: false },
  xp: 0,
  level: 1,
  tutorial: false,
});
function guestProgress(): Progress {
  try {
    const p: unknown = JSON.parse(safeGet(PKEY) || 'null');
    if (!p || typeof p !== 'object') return defaults();
    const m = { ...defaults(), ...p, studio:displayedStudio(), trading: displayedGuestAccount() } as Progress;
    if (
      ![m.watchlist, m.portfolio, m.studied, m.investigations, m.replays].every(
        Array.isArray,
      ) ||
      !m.settings ||
      !['ru', 'en'].includes(m.settings.language) ||
      !Number.isFinite(m.xp) ||
      !Number.isFinite(m.level) ||
      !m.notes ||
      typeof m.notes !== 'object'
    )
      return defaults();
    return m;
  } catch {
    return defaults();
  }
}
const initialSeed = 'pulsex-lab-01';
type Clock = { seed: string; tick: number; count: number; revision: number };
function validClock(c: Clock) {
  return (
    c &&
    c.revision === 1 &&
    typeof c.seed === 'string' &&
    c.seed.length > 0 &&
    c.seed.length <= 128 &&
    Number.isSafeInteger(c.tick) &&
    c.tick >= 0 &&
    c.tick <= 0x7fffffff &&
    Number.isInteger(c.count) &&
    c.count > 0 &&
    c.count <= 1000
  );
}
function storedClock(): Clock | null {
  try {
    const c = JSON.parse(safeGet('clock') || 'null');
    return validClock(c) ? c : null;
  } catch {
    return null;
  }
}
const cachedClock = storedClock();
type Engine = ReturnType<typeof createMarket>;
let eng: Engine = createMarket(cachedClock?.seed || initialSeed, {
  count: cachedClock?.count || 120, npcLaunches:true,
});
// A durable receipt time is a known observed tick, even if a throttled tab
// or crashing browser's clock checkpoint lags. Never jump across seed identities.
function catchUpToOwnFills(account:TradeAccount, studio:StudioState){
  const tick=durableTick(eng.seed,eng.tick,account,studio);
  if(tick>eng.tick)eng.seek(tick);
}
const loadedGuest=displayedGuestAccount();
if(cachedClock)eng.seek(cachedClock.tick);
const initialStudio=displayedStudio();
eng.setStudio(initialStudio);
catchUpToOwnFills(loadedGuest, initialStudio);
eng.setPlayerFlow(loadedGuest.marketFlow??[]);
export const market = () => eng;
type Conn = 'connecting' | 'live' | 'offline';
interface State {
  snapshot: MarketSnapshot;
  status: Conn;
  user: User | null;
  progress: Progress;
  busy: boolean;
  notice: string;
  ready: boolean;
}
// Only test fixtures use synchronous eager state. A real browser starts with
// the static preparation message and mounts interactive controls after real prime.
const testBoot=import.meta.env?.MODE==='test';
export const useWorld = create<State>(() => ({
  snapshot: testBoot?eng.snapshot():{seed:eng.seed,tick:eng.tick,time:EPOCH+eng.tick,sentiment:0,coins:[],news:[],cases:[]},
  status: 'connecting',
  user: null,
  progress: guestProgress(),
  busy: false,
  notice: '',
  ready: false,
}));
const set = useWorld.setState,
  get = useWorld.getState;
// All account transitions replace the personal projection together with the
// wallet, rather than letting an old identity's price influence survive login.
let personalSignature=JSON.stringify(loadedGuest.marketFlow??[]);
let studioSignature=JSON.stringify(initialStudio);
const installProjection = (a:TradeAccount, studio:StudioState=initialStudioState()) => {
  const next=JSON.stringify(studio), changed=next!==studioSignature;
  if(changed){eng.setStudio(studio);studioSignature=next;}
  const flow=a.marketFlow??[], signature=JSON.stringify(flow);
  if(changed||signature!==personalSignature){catchUpToOwnFills(a,studio);eng.setPlayerFlow(flow);personalSignature=signature;}
};
const projected=(a:TradeAccount,studio?:StudioState)=>{installProjection(a,studio);return eng.snapshot();};
let startup:Promise<void>|undefined;
export function prepareWorld():Promise<void>{
  if(testBoot)return Promise.resolve();
  return startup??=(async()=>{
    await new Promise<void>(resolve=>setTimeout(resolve,0));
    let progress=guestProgress();installProjection(progress.trading,progress.studio);
    let snapshot=await eng.prime();
    // Another tab may have migrated/updated records while this tab warmed its
    // exact model. Reconcile once before exposing any interactive controls.
    const latest=guestProgress();
    if(JSON.stringify(latest.trading.marketFlow??[])!==personalSignature||JSON.stringify(latest.studio??initialStudioState())!==studioSignature){
      installProjection(latest.trading,latest.studio);snapshot=await eng.prime();
    }
    progress=latest;set({snapshot,progress});
  })().catch(error=>{startup=undefined;throw error;});
}
function accountState(p:Progress){return {progress:p,snapshot:projected(p.trading,p.studio)};}
function rememberClock(){safeSet('clock',JSON.stringify({seed:eng.seed,tick:eng.tick,count:eng.count,revision:1}));}
export function tell(ru: string, en: string) {
  set({ notice: get().progress.settings.language === 'ru' ? ru : en });
}
export function clearNotice() {
  set({ notice: '' });
}
async function request<T>(
  path: string,
  body?: unknown,
  actor?: string,
): Promise<T> {
  const res = await fetch(path, {
    method: body === undefined ? 'GET' : 'POST',
    credentials: 'same-origin',
    headers:
      body === undefined
        ? { Accept: 'application/json' }
        : {
            Accept: 'application/json',
            'Content-Type': 'application/json',
            ...(actor ? { 'X-PulseX-Actor': actor } : {}),
          },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(9000),
  });
  if (!res.ok) {
    const e = await res.json().catch(() => ({}));
    throw Object.assign(
      new Error(typeof e.error === 'string' ? e.error : 'HTTP ' + res.status),
      { status: res.status },
    );
  }
  return res.json() as Promise<T>;
}
let activeCount = cachedClock?.count || 120;
let authEpoch = 0;
async function syncIdentity(active: () => boolean = () => true) {
  const captured = authEpoch;
  try {
    const x = await request<{ user: User | null; progress: Progress | null }>(
      '/api/me',
    );
    if (captured === authEpoch && active()) {
      if (get().user?.id !== x.user?.id) authEpoch++;
      const previous=get();
      const p=x.progress || guestProgress();
      // A slower /me issued before a fill must not roll a newer wallet back.
      if(x.user&&previous.user?.id===x.user.id&&previous.progress.trading?.revision>p.trading?.revision) p.trading=previous.progress.trading;
      if(x.user&&previous.user?.id===x.user.id&&p.studio&&previous.progress.studio){
        const prev=previous.progress.studio;
        if(prev.coins.length+prev.posts.length+(prev.attention?.length??0)>p.studio.coins.length+p.studio.posts.length+(p.studio.attention?.length??0))p.studio=prev;
      }
      set({ user: x.user, ...accountState(p) });
      return true;
    }
  } catch {
    /* Keep the current identity; a failed network read is not a sign-out. */
  }
  return false;
}

function sync(c: Clock) {
  if (!validClock(c)) return;
  const previous = get().snapshot;
  if (c.seed !== previous.seed || c.count !== activeCount) {
    eng = createMarket(c.seed, { count: c.count, npcLaunches:true });
    const flow=get().progress.trading.marketFlow??[];
    const studio=get().progress.studio??initialStudioState();eng.setStudio(studio);studioSignature=JSON.stringify(studio);
    eng.setPlayerFlow(flow);personalSignature=JSON.stringify(flow);
    activeCount = c.count;
  }
  if (eng.tick !== c.tick) {
    if (c.tick > eng.tick && c.tick - eng.tick <= 10)
      eng.step(c.tick - eng.tick);
    else eng.seek(c.tick);
  }
  if (c.tick % 8 === 0 || previous.seed !== c.seed)
    safeSet('clock', JSON.stringify(c));
  set({ snapshot: eng.snapshot(), ready: true });
}
let revision = 0;
export function connectWorld() {
  let guestActive=true;
  const syncGuest=()=>{if(guestActive&&!get().user)set(accountState({...get().progress,studio:displayedStudio(),trading:displayedGuestAccount()}));};
  // Copy on the same legacy mutex before current writes. Read back the latest
  // authoritative wallet, not a stale migration result racing another tab.
  const migrate=()=>{void Promise.allSettled([migrateGuestAccount(),migrateGuestStudio()]).then(syncGuest);};
  const guestStorage = (event:StorageEvent) => {
    if(!get().user){
      if(event.key===LEGACY_GUEST_TRADE_KEY||event.key===PRIOR_GUEST_TRADE_KEY||event.key===V14_GUEST_TRADE_KEY||event.key===LEGACY_GUEST_STUDIO_KEY||event.key===V141_GUEST_TRADE_KEY||event.key===V141_GUEST_STUDIO_KEY||event.key===V142_GUEST_STUDIO_KEY||event.key===V142_GUEST_TRADE_KEY||event.key===V15_GUEST_TRADE_KEY||event.key===V15_GUEST_STUDIO_KEY||event.key===V16_GUEST_STUDIO_KEY||event.key===V16_GUEST_TRADE_KEY||event.key===V17_GUEST_TRADE_KEY||event.key===V17_GUEST_STUDIO_KEY||event.key===V171_GUEST_STUDIO_KEY||event.key===V171_GUEST_TRADE_KEY||event.key===V18_GUEST_STUDIO_KEY||event.key===V18_GUEST_TRADE_KEY||event.key===V181_GUEST_STUDIO_KEY||event.key===V181_GUEST_TRADE_KEY||event.key===V182_GUEST_STUDIO_KEY||event.key===V182_GUEST_TRADE_KEY)migrate();
      else if(event.key===GUEST_TRADE_KEY||event.key===GUEST_STUDIO_KEY||event.key===null)syncGuest();
    }
  };
  window.addEventListener('storage',guestStorage);
  migrate();
  if (offlineEdition) {
    set({
      status: 'offline',
      ready: true,
      user: null,
      ...accountState(guestProgress()),
    });
    const persistFrame = () =>
      safeSet(
        'clock',
        JSON.stringify({
          revision: 1,
          seed: eng.seed,
          count: eng.count,
          tick: eng.tick,
        }),
      );
    const timer = window.setInterval(() => {
      eng.step(1);
      if (eng.tick % 8 === 0) persistFrame();
      set({ snapshot: eng.snapshot() });
    }, 1000);
    window.addEventListener('pagehide', persistFrame);
    return () => {
      guestActive=false;
      window.clearInterval(timer);
      window.removeEventListener('pagehide', persistFrame);
      window.removeEventListener('storage',guestStorage);
      persistFrame();
    };
  }

  let disposed = false,
    ws: WebSocket | null = null,
    rt = 0,
    local = 0,
    attempt = 0,
    opening = false,
    everSynced = false,
    lastFrame = 0;
  const current = ++revision;
  const live = () => !disposed && current === revision;
  const schedule = () => {
    if (!live() || rt) return;
    rt = window.setTimeout(
      () => {
        rt = 0;
        void open();
      },
      Math.min(15000, 1000 * 2 ** Math.min(4, attempt++)),
    );
  };
  function fail() {
    if (!live()) return;
    set({ status: 'offline', ready: true });
    schedule();
  }
  async function open() {
    if (!live() || opening || ws?.readyState === WebSocket.OPEN) return;
    opening = true;
    try {
      const c = await request<Clock>('/api/market');
      if (!live()) return;
      if (!validClock(c)) throw Error('Invalid clock');
      sync(c);
      everSynced = true;
      void syncIdentity(live);
      const s = new WebSocket(
        (location.protocol === 'https:' ? 'wss:' : 'ws:') +
          '//' +
          location.host +
          '/ws',
      );
      ws = s;
      lastFrame = Date.now();
      s.onmessage = (e) => {
        if (!live() || typeof e.data !== 'string' || e.data.length > 2048)
          return;
        try {
          const x = JSON.parse(e.data);
          if (validClock(x) && (x.type === 'snapshot' || x.type === 'tick')) {
            if (
              x.type === 'tick' &&
              x.seed === get().snapshot.seed &&
              x.tick < eng.tick
            )
              return;
            lastFrame = Date.now();
            sync(x);
            set({ status: 'live' });
            attempt = 0;
          }
        } catch {
          /* Ignore malformed frames. */
        }
      };
      s.onerror = () => s.close();
      s.onclose = () => {
        if (ws === s) ws = null;
        fail();
      };
    } catch {
      fail();
    } finally {
      opening = false;
    }
  }
  void open();
  local = window.setInterval(() => {
    if (!live()) return;
    // Some mobile networks silently drop half-open sockets without firing close.
    if (
      ws &&
      Date.now() - lastFrame > 15000 &&
      ws.readyState < WebSocket.CLOSING
    ) {
      ws.close();
      set({ status: 'offline', ready: true });
    }
    if (get().status !== 'live' && !everSynced) {
      eng.step(1);
      if (eng.tick % 8 === 0)
        safeSet(
          'clock',
          JSON.stringify({
            seed: eng.seed,
            tick: eng.tick,
            count: eng.count,
            revision: 1,
          }),
        );
      set({ snapshot: eng.snapshot(), ready: true });
    }
  }, 1000);
  const wake = () => {
    if (live() && (!ws || ws.readyState === WebSocket.CLOSED)) {
      clearTimeout(rt);
      rt = 0;
      void open();
    }
  };
  window.addEventListener('online', wake);
  const focus = () => {
    if (live() && get().status === 'live') void syncIdentity(live);
  };
  window.addEventListener('focus', focus);
  return () => {
    disposed = true;guestActive=false;
    clearTimeout(rt);
    clearInterval(local);
    window.removeEventListener('online', wake);
    window.removeEventListener('focus', focus);
    window.removeEventListener('storage',guestStorage);
    ws?.close();
  };
}
export async function auth(
  mode: 'login' | 'register',
  username: string,
  password: string,
) {
  const epoch = ++authEpoch;
  try {
    const x = await request<{ user: User; progress: Progress }>(
      '/api/auth/' + mode,
      { username, password },
    );
    if (epoch === authEpoch) {
      ++authEpoch;
      set({ user: x.user, ...accountState(x.progress) });
    }
    return '';
  } catch (e) {
    return (e as Error).message;
  }
}
export async function logout() {
  const epoch = ++authEpoch;
  try {
    await request('/api/auth/logout', {}, get().user?.id);
    if (epoch === authEpoch) {
      ++authEpoch;
      set({ user: null, ...accountState(guestProgress()) });
    }
    return true;
  } catch (e) {
    if (
      (e as { status?: number }).status === 409 ||
      (e as { status?: number }).status === 401
    )
      await syncIdentity();
    tell(
      'Не удалось выйти. Восстановите соединение и повторите.',
      'Could not sign out. Reconnect and try again.',
    );
    return false;
  }
}
function localMutation(p: Progress, m: Mutation): Progress {
  const next = structuredClone(p);
  const snap = get().snapshot;
  const list = (a: string[], id: string, on: boolean) =>
    on ? Array.from(new Set([...a, id])) : a.filter((x) => x !== id);
  switch (m.action) {
    case 'watch':
      next.watchlist = list(next.watchlist, m.coinId, m.enabled);
      break;
    case 'portfolio': {
      const c =
        snap.coins.find((c) => c.id === m.coinId) || eng.detail(m.coinId)?.coin;
      if (c && m.enabled && !next.portfolio.some((x) => x.coinId === m.coinId))
        next.portfolio.push({
          coinId: m.coinId,
          initialPrice: c.price,
          addedTick: snap.tick,
        });
      if (!m.enabled)
        next.portfolio = next.portfolio.filter((x) => x.coinId !== m.coinId);
      break;
    }
    case 'note':
      if (m.text.trim()) next.notes[m.coinId] = m.text.slice(0, 1000);
      else delete next.notes[m.coinId];
      break;
    case 'study':
      if (!next.studied.includes(m.coinId)) {
        next.studied.push(m.coinId);
        next.xp += 2;
      }
      break;
    case 'investigate': {
      if (next.investigations.some((x) => x.caseId === m.caseId)) break;
      const result = eng.grade(m.caseId, m.optionIndex);
      if (result) {
        const xp = result.correct ? 25 : 0;
        next.investigations.push({
          caseId: m.caseId,
          kind: eng.investigationKind(m.caseId) || 'unknown',
          correct: result.correct,
          xp,
          at: new Date().toISOString(),
        });
        next.xp += xp;
      }
      break;
    }
    case 'saveReplay':
      if (
        next.replays.some(
          (r) => r.seed === m.seed && r.tick === m.tick && r.label === m.label && (r.model??'crowd-2')===(m.model??'crowd-2')&&Boolean(r.npcLaunches)===Boolean(m.npcLaunches),
        )
      )
        break;
      if (next.replays.length >= 60) throw Error('Replay limit: 60');
      next.replays.unshift({
        id: crypto.randomUUID(),
        label: m.label.slice(0, 72),
        seed: m.seed,
        tick: m.tick,...(m.model?{model:m.model}:{}),...(m.npcLaunches?{npcLaunches:true as const}:{}),
      });
      break;
    case 'deleteReplay':
      next.replays = next.replays.filter((x) => x.id !== m.id);
      break;
    case 'settings':
      next.settings = {
        language: m.language,
        lowPower: m.lowPower,
        layout: m.layout,
      };
      break;
    case 'tutorial':
      next.tutorial = true;
      break;
  }
  next.level = 1 + Math.floor(next.xp / 100);
  return next;
}
let queue: Promise<unknown> = Promise.resolve();
export function mutate(m: Mutation): Promise<boolean> {
  if(m.action==='createToken'||m.action==='publishNews'||m.action==='pump'||m.action==='dump')return submitStudio(m,get().user?.id||'guest').then(r=>Boolean(r.id));
  if(m.action==='trade') return submitTrade(m,get().user?.id||'guest').then(r=>Boolean(r.fill));
  const expected = get().user?.id || 'guest';
  const run = async () => {
    if ((get().user?.id || 'guest') !== expected) return false;
    set({ busy: true });
    try {
      const old = get();
      if (old.user && old.status !== 'live') throw Error('offline');
      const p = old.user
        ? await request<Progress>('/api/progress', m, expected)
        : localMutation(old.progress, m);
      if ((get().user?.id || 'guest') !== expected) return false;
      if (!old.user) { p.trading=displayedGuestAccount(); p.studio=displayedStudio();safeSet(PKEY, JSON.stringify({...p,trading:undefined,studio:undefined})); }
      set(accountState(p));
      return true;
    } catch (e) {
      if (
        (e as { status?: number }).status === 409 ||
        (e as { status?: number }).status === 401
      ) {
        await syncIdentity();
        if ((get().user?.id || 'guest') !== expected) {
          tell(
            'Аккаунт изменился. Действие не выполнено.',
            'Account changed. Action not applied.',
          );
          return false;
        }
      }
      tell(
        'Изменение не сохранено. Проверьте соединение и повторите.',
        'Change not saved. Check your connection and retry.',
      );
      return false;
    } finally {
      set({ busy: false });
    }
  };
  const result = queue.then(run, run);
  queue = result;
  return result;
}
export function changeLanguage(lang: Lang) {
  const s = get().progress.settings;
  return mutate({ action: 'settings', ...s, language: lang });
}

type TradeResult = {fill?:TradeFill;error?:string};
export function submitTrade(order:TradeOrder, expected:string):Promise<TradeResult> {
  const epoch=authEpoch;
  const same=()=> (get().user?.id||'guest')===expected && epoch===authEpoch;
  const run=async():Promise<TradeResult>=>{
    if(!same()) return {error:'IDENTITY_CHANGED'};
    set({busy:true});
    try {
      const current=get(); let next:Progress;
      if(current.user) {
        if(current.status!=='live') return {error:'OFFLINE'};
        next=await request<Progress>('/api/progress',{...order,action:'trade'},expected);
      } else {
        const trading=await executeGuest(order,(account)=>{
          if(!same()) throw Error('IDENTITY_CHANGED');
          const snap=projected(account,readGuestStudio()), active=snap.coins.find(c=>c.id===order.coinId);
          const coin=active || (order.side==='sell' ? eng.coin(order.coinId) : undefined);
          if(!coin) throw Error('INVALID_MARKET');
          return {market:{...coin,impactTime:snap.time},time:snap.time};
        });
        next={...get().progress,studio:displayedStudio(),trading};
      }
      if(!same()) return {error:'IDENTITY_CHANGED'};
      if(!current.user) rememberClock();
      set(accountState(next));
      const fill=next.trading.history.find(f=>f.id===order.id);
      if(!fill) return {error:'NO_RECEIPT'};
      return {fill};
    } catch (e) {
      if((e as {status?:number}).status===401 || (e as {status?:number}).status===409) {
        await syncIdentity(); if(!same()) return {error:'IDENTITY_CHANGED'};
      }
      if(!get().user) set(accountState({...get().progress,studio:displayedStudio(),trading:displayedGuestAccount()}));
      return {error:(e as {code?:string})?.code || (e as Error)?.message || 'UNKNOWN'};
    } finally {set({busy:false});}
  };
  const result=queue.then(run,run); queue=result; return result;
}

type StudioMutation=Extract<Mutation,{action:'createToken'|'publishNews'|'pump'|'dump'}>;
export function submitStudio(m:StudioMutation, expected:string):Promise<{id?:string;error?:string}> {
  const epoch=authEpoch, same=()=>epoch===authEpoch&&(get().user?.id||'guest')===expected;
  const run=async()=>{
    if(!same())return {error:'IDENTITY_CHANGED'};
    set({busy:true});
    try{
      const current=get();let next:Progress;
      if(current.user){
        if(current.status!=='live')return {error:'OFFLINE'};
        next=await request<Progress>('/api/progress',m,expected);
      }else{
        const studio=await editGuestStudio(state=>{
          if(!same())throw Error('IDENTITY_CHANGED');
          const snap=projected(displayedGuestAccount(),state);
          const meta={id:(m.action==='createToken'?'sc-':m.action==='publishNews'?'sn-':'sw-')+crypto.randomUUID(),requestId:m.requestId,seed:eng.seed,createdTick:eng.tick};
          if(m.action==='createToken'){
            const {name,ticker,description,theme}=validateCoinDraft(m);
            if(!state.coins.some(c=>c.requestId===m.requestId)&&snap.coins.some(c=>c.ticker.toUpperCase()===ticker.trim().toUpperCase()))throw Error('CONFLICT');
            return appendStudioCoin(state,{name,ticker,description,theme},meta);
          }
          if(m.action==='pump'||m.action==='dump'){
            if(!state.attention?.some(p=>p.requestId===m.requestId)&&!snap.coins.some(c=>c.id===m.coinId))throw Error('NOT_FOUND');
            return appendStudioAttention(state,{coinId:m.coinId,...(m.action==='dump'?{kind:'dump' as const}:{}),...(m.strength!==undefined?{strength:m.strength}:{}),...(m.duration!==undefined?{duration:m.duration}:{})},meta);
          }
          if(!state.posts.some(p=>p.requestId===m.requestId)&&!snap.coins.some(c=>c.id===m.coinId))throw Error('NOT_FOUND');
          const {title,body,coinId,kind}=validatePostDraft(m);
          return appendStudioPost(state,{coinId,title,body,kind},meta);
        });
        next={...get().progress,studio,trading:displayedGuestAccount()};rememberClock();
      }
      if(!same())return {error:'IDENTITY_CHANGED'};
      set(accountState(next));
      const created=(m.action==='createToken'?next.studio.coins:m.action==='publishNews'?next.studio.posts:next.studio.attention??[]).find(x=>x.requestId===m.requestId);
      return created?{id:created.id}:{error:'NO_RECEIPT'};
    }catch(error){
      const e=error as Error&{status?:number;code?:string};
      if(e.status===401||e.status===409){await syncIdentity();if(!same())return {error:'IDENTITY_CHANGED'};}
      return {error:e.code||e.message||'UNKNOWN'};
    }finally{set({busy:false});}
  };
  const result=queue.then(run,run);queue=result;return result;
}

export async function redeemGuestStudioBonus(code:string):Promise<'claimed'|'already'|'invalid'|'unavailable'>{
  const epoch=authEpoch,allowed=()=>offlineEdition&&!get().user&&epoch===authEpoch;
  const result=await redeemLocalStudioBonus(code,allowed);
  if(allowed()&&(result==='claimed'||result==='already'))set(accountState({...get().progress,trading:displayedGuestAccount(),studio:displayedStudio()}));
  return result;
}
