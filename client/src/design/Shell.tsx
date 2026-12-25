import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Activity,
  AudioWaveform,
  BellRing,
  Bookmark,
  CandlestickChart,
  ChartNoAxesCombined,
  ChevronRight,
  CircleUserRound,
  Compass,
  FlaskConical,
  FolderClosed,
  Shapes,
  History,
  Menu,
  Newspaper,
  PanelLeftClose,
  PanelLeftOpen,
  Radar,
  Search,
  Settings2,
  ShieldCheck,
  Trophy,
  X,
  type LucideIcon,
} from 'lucide-react';
import { BrandMark } from './Visuals';
import { BalanceBadge } from '../Trade';
type Item = [string, string, string, LucideIcon];
const groups: { en: string; ru: string; items: Item[] }[] = [
  {
    en: 'WORKSPACE',
    ru: 'ТЕРМИНАЛ',
    items: [
      ['discover', 'Discover', 'Обзор', Compass],
      ['pulse', 'Pulse', 'Пульс', Activity],
      ['trending', 'Trending', 'В тренде', ChartNoAxesCombined],
      ['charts', 'Charts', 'Графики', CandlestickChart],
      ['studio', 'Market studio', 'Студия рынка', Shapes],
    ],
  },
  {
    en: 'LIBRARY',
    ru: 'БИБЛИОТЕКА',
    items: [
      ['watchlist', 'Watchlist', 'Избранное', Bookmark],
      ['portfolio', 'Portfolio', 'Портфель', FolderClosed],
      ['news', 'Newsroom', 'Новости', Newspaper],
      ['replay', 'Market Replay', 'Повторы', History],
    ],
  },
  {
    en: 'RESEARCH',
    ru: 'ИССЛЕДОВАНИЯ',
    items: [
      ['investigations', 'Investigations', 'Расследования', Radar],
      ['achievements', 'Achievements', 'Достижения', Trophy],
    ],
  },
];
const account: Item[] = [
  ['profile', 'Profile', 'Профиль', CircleUserRound],
  ['settings', 'Settings', 'Настройки', Settings2],
];
const all = [...groups.flatMap((g) => g.items), ...account];
export type ShellProps = {
  page: string;
  go: (page: string) => void;
  children: ReactNode;
  lang: 'ru' | 'en';
  online: boolean;
  low: boolean;
  openSearch: () => void;
  status?: 'connecting' | 'live' | 'offline';
};
export default function Shell({
  page,
  go,
  children,
  lang,
  online,
  low,
  openSearch,
  status,
}: ShellProps) {
  const ru = lang === 'ru';
  const [mobile, setMobile] = useState(false);
  const [slim, setSlim] = useState(() => {
    try {
      return localStorage.getItem('px:rail') === '1';
    } catch {
      return false;
    }
  });
  const trigger = useRef<HTMLButtonElement>(null);
  const drawer = useRef<HTMLElement>(null);
  const current = all.find((i) => i[0] === page) ?? all[1]!;
  useEffect(() => {
    if (!mobile) return;
    const orig = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const saved = trigger.current;
    drawer.current
      ?.querySelector<HTMLButtonElement>('button:not([disabled])')
      ?.focus();
    const h = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobile(false);
        return;
      }
      if (e.key !== 'Tab') return;
      const buttons = drawer.current?.querySelectorAll<HTMLButtonElement>(
        'button:not([disabled])',
      );
      if (!buttons?.length) return;
      const first = buttons[0]!,
        last = buttons[buttons.length - 1]!;
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener('keydown', h);
    return () => {
      window.removeEventListener('keydown', h);
      document.body.style.overflow = orig;
      saved?.focus();
    };
  }, [mobile]);
  const nav = (id: string) => {
    setMobile(false);
    go(id);
  };
  const toggleRail = () => {
    setSlim(!slim);
    try {
      localStorage.setItem('px:rail', slim ? '0' : '1');
    } catch {
      /* optional preference */
    }
  };
  const item = (i: Item) => {
    const [key, en, local, I] = i;
    return (
      <button
        key={key}
        type="button"
        className={'nav-item' + (key === page ? ' is-active' : '')}
        aria-current={key === page ? 'page' : undefined}
        title={ru ? local : en}
        onClick={() => nav(key)}
      >
        <I size={17} strokeWidth={1.6} />
        <span>{ru ? local : en}</span>
        {key === 'pulse' && <i className="nav-indicator" aria-hidden="true" />}
      </button>
    );
  };
  const rail = (isDrawer: boolean) => (
    <>
      <div className="brand-block">
        <button
          type="button"
          className="brand-home"
          onClick={() => nav('pulse')}
          aria-label="PulseX"
        >
          <BrandMark size={31} />
          <span>
            Pulse<span className="brand-x">X</span>
          </span>
        </button>
        {isDrawer && (
          <button
            type="button"
            className="icon-btn rail-close"
            onClick={() => setMobile(false)}
            aria-label={ru ? 'Закрыть меню' : 'Close menu'}
          >
            <X size={20} />
          </button>
        )}
      </div>
      <div className="rail-sections">
        {groups.map((g) => (
          <div key={g.en} className="nav-group">
            <div className="nav-caption">{ru ? g.ru : g.en}</div>
            <nav aria-label={ru ? g.ru : g.en}>{g.items.map(item)}</nav>
          </div>
        ))}
      </div>
      <div className="rail-tail">
        <nav aria-label={ru ? 'Аккаунт' : 'Account'}>{account.map(item)}</nav>
        <div className="rail-signature">
          <FlaskConical size={15} />
          <span>{ru ? 'Режим симуляции' : 'Simulation mode'}</span>
          <b>LAB</b>
        </div>
      </div>
    </>
  );
  return (
    <div
      className={
        'terminal' + (slim ? ' rail-slim' : '') + (low ? ' low-mode' : '')
      }
    >
      <a
        className="skip"
        href="#px-content"
        onClick={(e) => {
          e.preventDefault();
          document.getElementById('px-content')?.focus();
        }}
      >
        {ru ? 'К содержимому' : 'Skip to content'}
      </a>
      <aside className="desktop-rail">{rail(false)}</aside>
      {mobile && (
        <div className="drawer-layer" onClick={() => setMobile(false)}>
          <aside
            role="dialog"
            aria-modal="true"
            aria-label={ru ? 'Навигация' : 'Navigation'}
            ref={drawer}
            className="drawer"
            onClick={(e) => e.stopPropagation()}
          >
            {rail(true)}
          </aside>
        </div>
      )}
      <div className="terminal-main">
        <header className="topline">
          <button
            type="button"
            className="icon-btn rail-toggle"
            aria-label={ru ? 'Изменить ширину меню' : 'Toggle navigation width'}
            title={ru ? 'Изменить ширину меню' : 'Toggle navigation width'}
            onClick={toggleRail}
          >
            {slim ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}
          </button>
          <button
            type="button"
            className="mobile-launch icon-btn"
            ref={trigger}
            aria-label={ru ? 'Открыть меню' : 'Open menu'}
            onClick={() => setMobile(true)}
          >
            <Menu size={19} />
          </button>
          <button
            className="mini-brand"
            aria-label="PulseX"
            type="button"
            onClick={() => go('pulse')}
          >
            <BrandMark size={24} />
          </button>
          <div className="breadcrumb">
            <span>{ru ? 'Терминал' : 'Workspace'}</span>
            <ChevronRight size={13} />
            <strong>{ru ? current[2] : current[1]}</strong>
          </div>
          <div className="topline-right">
            <button type="button" className="sim-cash-link" onClick={() => go('portfolio')} title={ru ? 'Игровой счёт и открытые позиции' : 'Paper balance and positions'}>
              <BalanceBadge />
            </button>
            <button
              type="button"
              className="search-launch"
              onClick={openSearch}
              aria-label={ru ? 'Поиск по рынку' : 'Search market'}
            >
              <Search size={15} />
              <span>{ru ? 'Найти монету…' : 'Find an asset…'}</span>
              <kbd>⌘ K</kbd>
            </button>
            <span
              className={
                'net-status ' +
                (online
                  ? 'live'
                  : status === 'connecting'
                    ? 'connecting'
                    : 'offline')
              }
            >
              <i />
              {online
                ? ru
                  ? 'В эфире'
                  : 'Live feed'
                : status === 'connecting'
                  ? ru
                    ? 'Связь…'
                    : 'Connecting'
                  : ru
                    ? 'Локально'
                    : 'Local mode'}
            </span>
            <button
              type="button"
              className="head-profile"
              onClick={() => go('profile')}
              aria-label={ru ? 'Открыть профиль' : 'Open profile'}
            >
              <CircleUserRound size={19} />
            </button>
          </div>
        </header>
        <main
          id="px-content"
          tabIndex={-1}
          className="terminal-content"
          key={page}
        >
          {children}
        </main>
        <footer className="terminal-footer">
          <span>
            <ShieldCheck size={12} />
            {ru
              ? 'Вымышленный рынок · Без реальных денег'
              : 'Fictional market · No real funds'}
          </span>
          <span className="footer-signal">
            <AudioWaveform size={13} /> PULSEX / LAB
          </span>
        </footer>
      </div>
      <nav
        className="mobile-dock"
        aria-label={ru ? 'Быстрые разделы' : 'Quick navigation'}
      >
        {[
          ['pulse', Activity, 'Pulse', 'Пульс'],
          ['charts', CandlestickChart, 'Charts', 'Графики'],
          ['news', BellRing, 'News', 'Новости'],
          ['investigations', Radar, 'Cases', 'Дела'],
        ].map(([key, I, en, loc]) => {
          const Icon = I as LucideIcon;
          return (
            <button
              className={page === key ? 'on' : ''}
              key={String(key)}
              onClick={() => go(String(key))}
            >
              <Icon size={18} />
              <span>{String(ru ? loc : en)}</span>
            </button>
          );
        })}
        <button onClick={() => setMobile(true)}>
          <Menu size={19} />
          <span>{ru ? 'Ещё' : 'More'}</span>
        </button>
      </nav>
    </div>
  );
}
