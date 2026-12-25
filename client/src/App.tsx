import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { ArrowRight, Search, X } from 'lucide-react';
import Shell from './design/Shell';
import StudioBonus from './StudioBonus';
import Market from './design/Market';
import { TradePortfolio } from './Trade';
import { CoinAvatar } from './design/Visuals';
import { clearNotice, connectWorld, market, mutate, useWorld } from './data';
import { tr } from './shared';
import { defaultChart } from './default-chart';
import { rankCoins, normalizeCoinText } from './market-registry';
const Studio=lazy(()=>import('./Studio'));
const CoinPage = lazy(() => import('./CoinPage'));
const NewsPage = lazy(() => import('./NewsPage'));
const Replay = lazy(() => import('./Replay'));
const Learn = lazy(() => import('./Learn'));
const Account = lazy(() => import('./Account'));
const pages = [
  'pulse',
  'discover',
  'trending',
  'charts',
  'watchlist',
  'portfolio',
  'news',
  'studio',
  'replay',
  'investigations',
  'achievements',
  'profile',
  'settings',
];
function route() {
  const v = location.hash.slice(1).replace(/^\//, '').split('/');
  let id = '';
  try {
    id = decodeURIComponent(v.slice(1).join('/')).slice(0, 160);
  } catch {
    /* Malformed copied links resolve to the page. */
  }
  return { page: pages.includes(v[0]) ? v[0] : 'pulse', id };
}
function navigate(page: string, id = '') {
  if (pages.includes(page))
    location.hash = page + (id ? '/' + encodeURIComponent(id) : '');
}
function Loader() {
  return (
    <div className="px-skeleton" role="status" aria-label="Loading">
      <span />
      <span />
      <span />
      <span />
    </div>
  );
}
export default function App() {
  const [r, setRoute] = useState(route);
  const [search, setSearch] = useState(false),
    [query, setQuery] = useState('');
  const identity=useWorld(x=>x.user?.id||'guest');
  const s = useWorld((x) => x.snapshot),
    p = useWorld((x) => x.progress),
    status = useWorld((x) => x.status),
    notice = useWorld((x) => x.notice),
    ready = useWorld((x) => x.ready);
  const lang = p.settings.language,
    t = (ru: string, en: string) => tr(lang, ru, en);
  const low = p.settings.lowPower;
  const dlg = useRef<HTMLDialogElement>(null),
    searchInput = useRef<HTMLInputElement>(null);
  const showSearch = useCallback(() => {
    setQuery('');
    setSearch(true);
  }, []);
  const go = useCallback((page: string) => navigate(page), []);
  const openCoin = useCallback((id: string) => navigate('charts', id), []);
  const openNews = useCallback((id: string) => navigate('news', id), []);
  useEffect(connectWorld, []);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        if (!dlg.current?.open) showSearch();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showSearch]);
  useEffect(() => {
    const f = () => {
      setRoute(route());
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', f);
    return () => window.removeEventListener('hashchange', f);
  }, []);
  // Open a currently active, adequately liquid simulation project by default.
  // Pin that choice in the route once: do not switch charts as quotes change.
  useEffect(() => {
    if (!ready || r.page !== 'charts' || r.id || !s.coins.length) return;
    const pick = defaultChart(s.coins,s.time);
    if (pick) {
      history.replaceState(null, '', '#charts/' + encodeURIComponent(pick.id));
      setRoute({page:'charts',id:pick.id});
    }
  }, [ready,r.page,r.id,s]);
  useEffect(() => {
    if (search) {
      dlg.current?.showModal();
      searchInput.current?.focus();
    } else {
      dlg.current?.close();
    }
  }, [search]);
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dataset.power = low ? 'low' : 'full';
    document.documentElement.dataset.density = p.settings.layout;
    document.title =
      'PulseX · ' + r.page.charAt(0).toUpperCase() + r.page.slice(1);
  }, [lang, low, p.settings.layout, r.page]);
  useEffect(() => {
    if (!notice) return;
    const id = setTimeout(clearNotice, 4800);
    return () => clearTimeout(id);
  }, [notice]);
  const watch = (id: string) => {
    void mutate({
      action: 'watch',
      coinId: id,
      enabled: !p.watchlist.includes(id),
    });
  };
  const portfolio = (id: string) => {
    void mutate({
      action: 'portfolio',
      coinId: id,
      enabled: !p.portfolio.some((c) => c.coinId === id),
    });
  };
  const collection = useMemo(() => {
    if (r.page !== 'watchlist' && r.page !== 'portfolio') return s;
    const ids =
      r.page === 'watchlist' ? p.watchlist : p.portfolio.map((c) => c.coinId);
    const live = new Set(s.coins.map((c) => c.id)),
      archive = ids
        .filter((id) => !live.has(id))
        .map((id) => market().coin(id))
        .filter((c) => c !== null);
    return archive.length ? { ...s, coins: [...s.coins, ...archive] } : s;
  }, [r.page, s, p.watchlist, p.portfolio]);
  const recentMatches=useMemo(()=>rankCoins(s.coins,query).slice(0,8),[s.coins,query]);
  const archiveMatches=useMemo(()=>search&&query.trim()&&recentMatches.length<8?market().npcRegistry(8,0,{retired:true,query:normalizeCoinText(query),sort:'newest'}):[],[search,query,recentMatches.length,s.seed,s.npcLaunches?.retired]);
  const filtered=rankCoins([...recentMatches,...archiveMatches],query).slice(0,8);
  return (
    <>
      <Shell
        page={r.page}
        go={go}
        lang={lang}
        online={status === 'live'}
        status={status}
        low={low}
        openSearch={showSearch}
      >
        <Suspense key={identity+'|'+s.seed} fallback={<Loader />}>
          {!ready && status === 'connecting' ? (
            <Loader />
          ) : [
              'pulse',
              'discover',
              'trending',
              'watchlist',
              'portfolio',
            ].includes(r.page) ? (
            <>
              {r.page === 'portfolio' && <TradePortfolio openCoin={openCoin} />}
              <Market
                key={r.page}
                page={r.page}
                snapshot={collection}
                liveSnapshot={s}
                lang={lang}
                watch={p.watchlist}
                portfolio={p.portfolio.map((c) => c.coinId)}
                open={openCoin}
                toggleWatch={watch}
                togglePortfolio={portfolio}
                layout={
                  p.settings.layout === 'compact' ? 'compact' : 'comfortable'
                }
                wide={p.settings.layout === 'wide'}
                low={low}
                basis={Object.fromEntries(
                  p.portfolio.map((x) => [x.coinId, x.initialPrice]),
                )}
              />
            </>
          ) : r.page === 'charts' ? (
            !r.id ? (<Loader />) : !market().coin(r.id) ? (
              <section className="px-page">
                <h1>{t('Проект не найден', 'Unknown project')}</h1>
                <p>
                  {t(
                    'Этот идентификатор не относится к доступной истории рынка.',
                    'This identifier is not part of the current simulation history.',
                  )}
                </p>
                <button className="px-btn" onClick={() => go('pulse')}>
                  {t('Вернуться в Pulse', 'Back to Pulse')}
                </button>
              </section>
            ) : (
              <CoinPage
                coinId={r.id}
                openCoin={openCoin}
                openNews={openNews}
              />
            )
          ) : r.page==='studio' ? (
            <Studio key={identity+'|'+s.seed} openCoin={openCoin} openNews={openNews} initialSection={r.id}/>
          ) : r.page === 'news' ? (
            <NewsPage key={identity+'|'+s.seed} id={r.id} openCoin={openCoin} openNews={openNews} />
          ) : r.page === 'replay' ? (
            <Replay />
          ) : r.page === 'achievements' || r.page === 'investigations' ? (
            <Learn page={r.page} id={r.id} openCoin={openCoin} go={go} />
          ) : (
            <Account page={r.page} go={go} openCoin={openCoin} />
          )}
        </Suspense>
      </Shell>
      <StudioBonus/>
      <dialog
        ref={dlg}
        onCancel={() => setSearch(false)}
        onClose={() => setSearch(false)}
        onClick={(e) => {
          if (e.target === dlg.current) setSearch(false);
        }}
        className="px-command"
      >
        <div className="cmd-inner">
          <header>
            <span className="eyebrow">
              {t('ПОИСК ПО РЫНКУ', 'MARKET COMMAND')}
            </span>
            <button
              aria-label={t('Закрыть', 'Close')}
              onClick={() => setSearch(false)}
            >
              <X size={17} />
            </button>
          </header>
          <label className="px-search">
            <Search size={18} />
            <input
              ref={searchInput}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t('Название или тикер…', 'Project or ticker…')}
              aria-label={t('Найти монету', 'Search coins')}
            />
          </label>
          <div>
            {filtered.length ? (
              filtered.map((c) => (
                <button
                  className="cmd-result"
                  key={c.id} data-coin-id={c.id}
                  onClick={() => {
                    setSearch(false);
                    openCoin(c.id);
                  }}
                >
                  <CoinAvatar id={c.id} size={29} />
                  <strong>{c.ticker}</strong>
                  <span title={c.themeName?c.name:undefined}>{c.themeName||c.name}</span>
                  <ArrowRight size={14} />
                </button>
              ))
            ) : (
              <p className="empty-state">{t('Совпадений нет', 'No matches')}</p>
            )}
          </div>
        </div>
      </dialog>
      {notice && (
        <div className="px-toast" role="status">
          {notice}
          <button onClick={clearNotice} aria-label={t('Закрыть', 'Dismiss')}>
            <X size={13} />
          </button>
        </div>
      )}
    </>
  );
}
