import { useEffect, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Check,
  ChevronRight,
  GraduationCap,
  HardDrive,
  Languages,
  LayoutDashboard,
  LogIn,
  LogOut,
  Monitor,
  ShieldCheck,
  UserRound,
} from 'lucide-react';
import { translateEngineText } from '@engine';
import { auth, logout, market, mutate, tell, useWorld } from './data';
import { number, tr } from './shared';
import { CoinAvatar } from './design/Visuals';
import { offlineEdition } from './edition';
export default function Account({
  page,
  go,
  openCoin,
}: {
  page: string;
  go: (page: string) => void;
  openCoin: (id: string) => void;
}) {
  const p = useWorld((x) => x.progress),
    u = useWorld((x) => x.user),
    s = useWorld((x) => x.snapshot),
    status = useWorld((x) => x.status),
    busy = useWorld((x) => x.busy),
    l = p.settings.language,
    t = (r: string, e: string) => tr(l, r, e);
  const [studyLimit, showMoreStudied] = useState(40),
    [historyLimit, showMoreCases] = useState(40);
  const [mode, setMode] = useState<'login' | 'register'>('login'),
    [username, setName] = useState(''),
    [pass, setPass] = useState(''),
    [error, setError] = useState(''),
    [working, work] = useState(false),
    [step, next] = useState(0),
    [tutorial, showTut] = useState(false);
  const steps = [
    [
      t('Наблюдайте за стадиями', 'Observe the stages'),
      t(
        'В Pulse проекты сгруппированы по стадии внимания. Откройте карточку, затем сравните ликвидность и концентрацию.',
        'Pulse groups projects by their attention stage. Open a card and compare liquidity with ownership concentration.',
      ),
    ],
    [
      t('Читайте источник', 'Read the source'),
      t(
        'Откройте публикацию в News. Проследите её хронологию и сравните время выхода с меткой на графике.',
        'Open a News dispatch. Trace the source timeline and compare its publication with the marker on a chart.',
      ),
    ],
    [
      t('Проверяйте гипотезу', 'Check your hypothesis'),
      t(
        'В расследовании выберите признак, который подтверждается наблюдениями. После ответа откроется разбор.',
        'In Investigations, choose a signal supported by observations. A debrief opens after you submit your decision.',
      ),
    ],
  ];
  useEffect(() => {
    setError('');
    setPass('');
    setName('');
  }, [u?.id]);
  const setting = (v: Partial<typeof p.settings>) =>
    void mutate({ action: 'settings', ...p.settings, ...v });
  if (page === 'settings')
    return (
      <section className="px-page">
        <header className="px-heading">
          <div>
            <div className="eyebrow">
              <Monitor size={13} /> TERMINAL / 11
            </div>
            <h1>{t('Настройки', 'Settings')}</h1>
            <p>
              {t(
                'Настройте пространство исследования и нагрузку на устройство.',
                'Tune your research workspace and device workload.',
              )}
            </p>
          </div>
        </header>
        <div className="panel px-settings">
          <div className="px-setting">
            <Languages />
            <div>
              <h2>{t('Язык интерфейса', 'Interface language')}</h2>
              <p>
                {t(
                  'Имена авторов, названия и тикеры сохраняются в оригинале.',
                  'Names, author identities and tickers stay in their original form.',
                )}
              </p>
            </div>
            <select
              aria-label={t('Язык интерфейса', 'Interface language')}
              value={l}
              disabled={busy}
              onChange={(e) =>
                setting({ language: e.target.value === 'en' ? 'en' : 'ru' })
              }
            >
              <option value="ru">Русский</option>
              <option value="en">English</option>
            </select>
          </div>
          <div className="px-setting">
            <LayoutDashboard />
            <div>
              <h2>{t('Расположение панелей', 'Panel layout')}</h2>
              <p>
                {t(
                  'Выберите плотность терминала или поменяйте колонки местами.',
                  'Choose terminal density or reverse the arrangement of panels.',
                )}
              </p>
            </div>
            <select
              disabled={busy}
              aria-label={t('Расположение панелей', 'Panel layout')}
              value={p.settings.layout}
              onChange={(e) =>
                setting({ layout: e.target.value as typeof p.settings.layout })
              }
            >
              <option value="default">{t('Стандартное', 'Standard')}</option>
              <option value="compact">{t('Компактное', 'Compact')}</option>
              <option value="wide">
                {t('Обратный порядок', 'Reverse order')}
              </option>
            </select>
          </div>
          <div className="px-setting">
            <HardDrive />
            <div>
              <h2>{t('Слабое устройство', 'Low-power mode')}</h2>
              <p>
                {t(
                  'Убирает декоративное движение и снижает визуальную нагрузку.',
                  'Reduces decorative motion and visual detail.',
                )}
              </p>
            </div>
            <button
              role="switch"
              aria-label={t('Слабое устройство', 'Low-power mode')}
              aria-checked={p.settings.lowPower}
              disabled={busy}
              className={'px-switch ' + (p.settings.lowPower ? 'on' : '')}
              onClick={() => setting({ lowPower: !p.settings.lowPower })}
            >
              <span />
            </button>
          </div>
          <div className="px-setting">
            <ShieldCheck />
            <div>
              <h2>{t('Данные игры', 'Data boundary')}</h2>
              <p>
                {t(
                  'Стартовые $500 SIM — только игровые единицы. Вымышленные токены можно покупать и продавать внутри симуляции. Пополнений, вывода и подключения бирж нет.',
                  'Your $500 SIM starting balance has no monetary value. Buy or sell fictional tokens inside the simulation only. No deposits, withdrawals or exchange connections.',
                )}
              </p>
            </div>
            <span className="px-badge">SIM / 01</span>
          </div>
        </div>
      </section>
    );
  const correct = p.investigations.filter((v) => v.correct).length;
  return (
    <section className="px-page">
      <header className="px-heading">
        <div>
          <div className="eyebrow">
            <UserRound size={13} /> OPERATOR FILE / 10
          </div>
          <h1>{t('Профиль', 'Profile')}</h1>
          <p>
            {t(
              'Ваш архив наблюдений, точность выводов и история дел.',
              'Your field archive, research accuracy and case history.',
            )}
          </p>
        </div>
        <span className="px-tag">
          {u ? t('АККАУНТ', 'ACCOUNT') : t('ЛОКАЛЬНЫЙ ГОСТЬ', 'LOCAL GUEST')}
        </span>
      </header>
      <div className="px-split">
        <div className="px-stack">
          <div className="panel px-profile">
            <div className="px-profile-head">
              <CoinAvatar id={u?.id || 'guest'} size={48} />
              <div>
                <div className="eyebrow">OPERATOR</div>
                <h2>
                  {u?.username || t('Гость-исследователь', 'Guest researcher')}
                </h2>
              </div>
              <span className="px-tag">
                LVL {String(p.level).padStart(2, '0')}
              </span>
            </div>
            <div className="px-statline">
              <div>
                <small>{t('Опыт', 'Experience')}</small>
                <strong>{p.xp}</strong>
              </div>
              <div>
                <small>{t('Изучено монет', 'Coins studied')}</small>
                <strong>{p.studied.length}</strong>
              </div>
              <div>
                <small>{t('Точность', 'Accuracy')}</small>
                <strong>
                  {p.investigations.length
                    ? number((correct / p.investigations.length) * 100, l, 0) +
                      '%'
                    : '—'}
                </strong>
              </div>
            </div>
            <progress value={p.xp % 100} max={100} />
            <small>
              {100 - (p.xp % 100)} XP ·{' '}
              {t('до следующего уровня', 'until next level')}
            </small>
          </div>
          <div className="panel px-block">
            <div className="px-panelbar">
              <h2>
                <GraduationCap size={19} />
                {t('Курс наблюдателя', 'Observer brief')}
              </h2>
              {p.tutorial && (
                <span className="px-badge">
                  <Check size={12} />
                  {t('Пройдено', 'Complete')}
                </span>
              )}
            </div>
            {!tutorial ? (
              <>
                <p>
                  {t(
                    'Три коротких шага: стадии рынка, происхождение сообщений и проверяемые признаки.',
                    'Three short modules: market stages, source tracing and verifiable signals.',
                  )}
                </p>
                <button
                  className="px-btn"
                  onClick={() => {
                    next(0);
                    showTut(true);
                  }}
                >
                  <BookOpen size={14} />
                  {p.tutorial
                    ? t('Повторить курс', 'Repeat briefing')
                    : t('Начать обучение', 'Start tutorial')}
                </button>
              </>
            ) : (
              <>
                <small className="eyebrow">{step + 1}/3</small>
                <h3>{steps[step][0]}</h3>
                <p>{steps[step][1]}</p>
                <button
                  className="px-btn primary"
                  disabled={busy}
                  onClick={async () => {
                    if (step < 2) next((x) => x + 1);
                    else if (
                      await mutate({ action: 'tutorial', complete: true })
                    ) {
                      showTut(false);
                      tell('Обучение пройдено', 'Tutorial complete');
                    }
                  }}
                >
                  {step < 2 ? t('Далее', 'Continue') : t('Завершить', 'Finish')}
                  <ChevronRight size={14} />
                </button>
              </>
            )}
          </div>
          <div className="panel px-block">
            <h2>{t('Изученные проекты', 'Studied projects')}</h2>
            <div className="px-flex">
              {p.studied
                .slice(-studyLimit)
                .map(
                  (id) =>
                    s.coins.find((c) => c.id === id) ||
                    market().detail(id)?.coin,
                )
                .filter((c) => c !== undefined)
                .map((c) => (
                  <button
                    key={c.id}
                    className="px-tag"
                    onClick={() => openCoin(c.id)}
                  >
                    {c.ticker}
                    <ArrowRight size={11} />
                  </button>
                ))}
            </div>
            {p.studied.length > studyLimit && (
              <button
                className="px-link"
                onClick={() => showMoreStudied((n) => n + 40)}
              >
                {t('Ещё проекты', 'More projects')}
              </button>
            )}
            {!p.studied.length && (
              <p>
                {t(
                  'Откройте карточку в Pulse, чтобы добавить первое наблюдение.',
                  'Open a project from Pulse to log your first observation.',
                )}
              </p>
            )}
          </div>
          <div className="panel px-block">
            <h2>{t('История расследований', 'Investigation history')}</h2>
            {p.investigations.length ? (
              p.investigations
                .slice()
                .reverse()
                .slice(0, historyLimit)
                .map((v) => (
                  <div className="px-record" key={v.caseId}>
                    <span>
                      {translateEngineText(
                        s.cases.find((c) => c.id === v.caseId)?.title ||
                          market()
                            .detail(v.caseId.replace(/^case:/, ''))
                            ?.cases.find((c) => c.id === v.caseId)?.title ||
                          v.caseId,
                        l,
                      )}
                    </span>
                    <small>
                      {new Date(v.at).toLocaleDateString(
                        l === 'ru' ? 'ru-RU' : 'en-GB',
                      )}
                    </small>
                    <b>
                      {v.correct ? '✓' : '×'} · +{v.xp} XP
                    </b>
                  </div>
                ))
            ) : (
              <p>
                {t(
                  'Отвеченные дела появятся здесь.',
                  'Completed case records will appear here.',
                )}
              </p>
            )}
            {p.investigations.length > historyLimit && (
              <button
                className="px-link"
                onClick={() => showMoreCases((n) => n + 40)}
              >
                {t('Ещё дела', 'More cases')}
              </button>
            )}{' '}
            <button className="px-link" onClick={() => go('investigations')}>
              {t('В картотеку', 'Open case index')} <ArrowRight size={13} />
            </button>
          </div>
        </div>
        <aside className="panel px-side">
          <div className="eyebrow">
            <ShieldCheck size={14} /> ACCESS CONTROL
          </div>
          <h2>
            {u
              ? t('Сеанс активен', 'Signed in')
              : t('Учётная запись', 'Account access')}
          </h2>
          <p>
            {offlineEdition
              ? t(
                  'Этот файл работает без сервера и не отправляет ваши наблюдения в сеть.',
                  'This file works without a server and does not send your research online.',
                )
              : u
                ? t(
                    'Ваш прогресс сохраняется на сервере.',
                    'Your research is saved to your account.',
                  )
                : t(
                    'Гостевой прогресс хранится в этом браузере отдельно от аккаунта. Для синхронизации войдите в профиль.',
                    'Guest progress stays in this browser, separate from your account. Sign in for synced progress.',
                  )}
          </p>
          {offlineEdition ? (
            <div className="px-block px-offline-edition">
              <HardDrive size={19} />
              <h3>{t('Автономная версия', 'Offline edition')}</h3>
              <p>
                {t(
                  'Регистрация и синхронизация отключены в этой сборке. Прогресс хранится только в этом браузере, если локальное хранилище доступно. Для профиля с входом запустите серверную версию.',
                  'Sign-in and sync are disabled in this edition. Progress stays in this browser when local storage is available. Run the server edition to use an account.',
                )}
              </p>
            </div>
          ) : u ? (
            <>
              <strong>@{u.username}</strong>
              <button
                disabled={working}
                className="px-btn"
                onClick={async () => {
                  work(true);
                  await logout();
                  work(false);
                }}
              >
                <LogOut size={14} />
                {t('Выйти', 'Sign out')}
              </button>
            </>
          ) : (
            <>
              <div className="px-tabs">
                <button
                  className={mode === 'login' ? 'selected' : ''}
                  onClick={() => {
                    setMode('login');
                    setError('');
                  }}
                >
                  {t('Вход', 'Sign in')}
                </button>
                <button
                  className={mode === 'register' ? 'selected' : ''}
                  onClick={() => {
                    setMode('register');
                    setError('');
                  }}
                >
                  {t('Регистрация', 'Register')}
                </button>
              </div>
              <form
                className="px-form"
                onSubmit={async (e) => {
                  e.preventDefault();
                  work(true);
                  try {
                    const result = await auth(mode, username, pass);
                    if (result)
                      setError(
                        t(
                          'Не удалось выполнить запрос. Проверьте данные и соединение.',
                          'Could not complete the request. Check your credentials and connection.',
                        ),
                      );
                    else setError('');
                  } finally {
                    work(false);
                  }
                }}
              >
                <label>
                  {t('Имя пользователя', 'Username')}
                  <input
                    required
                    autoComplete="username"
                    value={username}
                    pattern="[a-zA-Z0-9_\x2D]{3,32}"
                    minLength={3}
                    maxLength={32}
                    title="3–32: A–Z, a–z, 0–9, _, -"
                    onChange={(e) => setName(e.target.value)}
                  />
                </label>
                <label>
                  {t('Пароль', 'Password')}
                  <input
                    type="password"
                    maxLength={128}
                    required
                    minLength={mode === 'register' ? 10 : 1}
                    value={pass}
                    autoComplete={
                      mode === 'register' ? 'new-password' : 'current-password'
                    }
                    onChange={(e) => setPass(e.target.value)}
                  />
                </label>
                {mode === 'register' && (
                  <small>
                    {t(
                      'Без почты. Имя: 3–32 латинских символа, цифры, «_» или «-». Пароль: не менее 10 символов.',
                      'No email. Username: 3–32 letters, digits, _ or -. Password: at least 10 characters.',
                    )}
                  </small>
                )}
                {error && (
                  <p role="alert" className="px-error">
                    {error}
                  </p>
                )}
                {status !== 'live' && (
                  <p className="px-error">
                    {t(
                      'Для входа нужен работающий сервер игры.',
                      'A connected game server is required to sign in.',
                    )}
                  </p>
                )}
                <button
                  className="px-btn primary"
                  disabled={working || status !== 'live'}
                >
                  <LogIn size={15} />
                  {working
                    ? t('Подождите…', 'Working…')
                    : mode === 'login'
                      ? t('Войти', 'Sign in')
                      : t('Создать аккаунт', 'Create account')}
                </button>
              </form>
            </>
          )}
        </aside>
      </div>
    </section>
  );
}
