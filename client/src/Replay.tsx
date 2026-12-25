import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive,
  BookmarkPlus,
  ChevronLeft,
  FastForward,
  Pause,
  Play,
  Rewind,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import {
  createMarket,
  SCENARIOS,
  translateEngineText,
  type Timeframe,
  type Scenario,
} from '@engine';
import { mutate, tell, useWorld } from './data';
import MarketChart from './market-chart';
import { mergeFills, personalPrints } from './market-history';
import { compact, pct, time, tr } from './shared';
const sceneNames: Record<Scenario, [string, string]> = {
  growth: ['Медленный рост', 'Quiet growth'],
  viral: ['Вирусный интерес', 'Viral attention'],
  fade: ['Спад интереса', 'Fading attention'],
  panic: ['Паника', 'Panic wave'],
  recovery: ['Восстановление', 'Recovery'],
  sideways: ['Боковое движение', 'Sideways drift'],
  abandoned: ['Заброшенный проект', 'Abandoned project'],
  fraud: ['Раскрытие обмана', 'Fraud exposed'],
  comeback: ['Возвращение мема', 'Meme comeback'],
};
export default function Replay() {
  const p = useWorld((x) => x.progress),
    l = p.settings.language,
    s = useWorld((x) => x.snapshot),
    busy = useWorld((x) => x.busy),
    identity = useWorld(x => x.user?.id || 'guest');
  const t = (r: string, e: string) => tr(l, r, e);
  const [seed, setSeed] = useState(s.seed),
    [seedDraft, setDraft] = useState(s.seed),
    [model,setModel]=useState<'crowd-2'|'crowd-3'|'crowd-4'|'crowd-5'>('crowd-5'),
    [npcLaunches,setNpcLaunches]=useState(true),
    [tick, seek] = useState(s.tick),
    [speed, setSpeed] = useState(1),
    [playing, setPlaying] = useState(false),
    [range, setRange] = useState(Math.max(180, s.tick)),
    [index, setIndex] = useState(0),
    [tf, setTf] = useState<Timeframe>('5S'),
    [point, setPoint] = useState('analyst'),
    [label, setLabel] = useState('');
  const [erase, setErase] = useState('');
  const engine = useMemo(() => {
    const sc = seed.startsWith('px-scene:') ? seed.slice(9) : '';
    const market = createMarket(seed, {
      count: 120,model,npcLaunches,
      ...(SCENARIOS.includes(sc as Scenario)
        ? { scenario: sc as Scenario }
        : {}),
    });
    // Personal orders affect the matching saved live seed only. Unrelated seeded
    // scenarios remain canonical independently reproducible worlds.
    if(seed===s.seed){market.setStudio(p.studio);market.setPlayerFlow(p.trading.marketFlow??[]);}
    return market;
  }, [seed, model, npcLaunches, s.seed, p.trading.marketFlow, p.studio, identity]);
  const memo = useRef({ engine, tick: -1, ss: engine.snapshot() });
  if (memo.current.engine !== engine || memo.current.tick !== tick) {
    if (engine.tick !== tick) {
      if (tick > engine.tick && tick - engine.tick <= 10)
        engine.step(tick - engine.tick);
      else engine.seek(tick);
    }
    memo.current = { engine, tick, ss: engine.snapshot() };
  }
  const ss = memo.current.ss,
    c = ss.coins[index] || ss.coins[0];
  const detail = c ? engine.detail(c.id) : null;
  const flows = seed===s.seed?p.trading.marketFlow:undefined;
  const latestVisibleOwn=(flows??[]).reduce((last,f)=>f.coinId===c?.id&&f.time<=ss.time&&!f.anchor?Math.max(last,f.time):last,-Infinity);
  const ownFills=useMemo(()=>c?personalPrints(engine,c.id,flows,latestVisibleOwn):[],[engine,c?.id,flows,latestVisibleOwn]);
  const chartFills=mergeFills(detail?.fills??[],ownFills);
  useEffect(() => {
    if (!playing) return;
    const id = setInterval(
      () => seek((v) => Math.min(range, v + 1)),
      1000 / speed,
    );
    return () => clearInterval(id);
  }, [playing, speed, range]);
  useEffect(() => {
    if (tick >= range) setPlaying(false);
  }, [tick, range]);
  const choose = (k: string, n: number, version:'crowd-2'|'crowd-3'|'crowd-4'|'crowd-5'='crowd-5',launches=true) => {
    setPlaying(false);
    setSeed(k);setModel(version);setNpcLaunches(launches&&version==='crowd-5');
    setDraft(k);
    seek(n);
    setIndex(0);
    setRange(Math.max(180, n + 60));
  };
  const canSave = label.trim().length > 0 && !busy;
  return (
    <section className="px-page">
      <header className="px-heading">
        <div>
          <div className="eyebrow">
            <Archive size={13} /> SESSION ARCHIVE / 07
          </div>
          <h1>{t('Повтор рынка', 'Market Replay')}</h1>
          <p>
            {t(
              'Исследуйте одну и ту же историю по кадрам. Повтор не меняет живой рынок.',
              'Inspect the same history frame by frame. Replay never changes the live market.',
            )}
          </p>
        </div>
        <span className="px-tag" data-testid="replay-model" data-model={model} data-npc-launches={npcLaunches}>REPLAY / {npcLaunches?'1.9':model==='crowd-2'?'LEGACY 1.5':model==='crowd-3'?'LEGACY 1.6':model==='crowd-4'?'LEGACY 1.7':'1.8'} / {playing ? 'RUN' : 'HOLD'}</span>
      </header>
      <div className="px-split">
        <div className="panel px-replay">
          <div className="px-tools">
            <select data-testid="replay-model-select" aria-label={t('Версия рынка','Market model')} value={npcLaunches?'npc-launches':model} onChange={e=>{setPlaying(false);setNpcLaunches(e.target.value==='npc-launches');setModel(e.target.value==='npc-launches'?'crowd-5':e.target.value as 'crowd-2'|'crowd-3'|'crowd-4'|'crowd-5');setIndex(0);}}><option value="npc-launches">{t('Рынок 1.9','Market 1.9')}</option><option value="crowd-5">{t('Рынок 1.8','Market 1.8')}</option><option value="crowd-4">{t('Архив 1.7','Archive 1.7')}</option><option value="crowd-3">{t('Архив 1.6','Archive 1.6')}</option><option value="crowd-2">{t('Архив 1.5','Archive 1.5')}</option></select>
            <select
              value={index}
              aria-label={t('Проект повтора', 'Replay project')}
              onChange={(e) => setIndex(Number(e.target.value))}
            >
              {ss.coins.map((v, i) => (
                <option key={v.id} value={i}>
                  {v.ticker} · {v.name}
                </option>
              ))}
            </select>
            <select
              aria-label={t('Точка зрения', 'Perspective')}
              value={point}
              onChange={(e) => setPoint(e.target.value)}
            >
              <option value="analyst">{t('Аналитик', 'Analyst')}</option>
              <option value="source">{t('Редакция', 'News desk')}</option>
              <option value="npc">NPC</option>
            </select>
          </div>
          {c && detail && (
            <>
              <div className="px-quote">
                <b>{c.ticker}</b>
                <span>{pct(c.changePct)}</span>
                <small>
                  {compact(c.volume, l)} SIM · {t('объём свопов', 'swap volume')}
                </small>
              </div>
              <MarketChart
                coinId={c.id}
                contextId={seed + '|' + identity+'|'+model+'|'+npcLaunches}
                candles={engine.candles(c.id, tf, 160)}
                events={detail.events}
                fills={chartFills}
                activity={{buys:c.buys10s,sells:c.sells10s}}
                waveActive={c.waveActive}
                timeframe={tf}
                onTimeframe={setTf}
                language={l}
                price={c.price}
                supply={c.supply}
                ticker={c.ticker}
                lowPower={p.settings.lowPower}
              />
            </>
          )}
          <div className="replay-deck">
            <div className="px-flex">
              <button
                aria-label={t('В начало', 'Go to start')}
                className="px-iconbtn"
                onClick={() => {
                  seek(0);
                  setPlaying(false);
                }}
              >
                <Rewind size={16} />
              </button>
              <button
                aria-label={t('Назад на один такт', 'Previous tick')}
                className="px-iconbtn"
                disabled={!tick}
                onClick={() => {
                  seek((x) => Math.max(0, x - 1));
                  setPlaying(false);
                }}
              >
                <ChevronLeft size={16} />
              </button>
              <button
                className="px-btn primary"
                onClick={() => {
                  if (!playing && tick >= range) seek(0);
                  setPlaying((v) => !v);
                }}
              >
                {playing ? <Pause size={15} /> : <Play size={15} />}{' '}
                {playing ? t('Пауза', 'Pause') : t('Пуск', 'Play')}
              </button>
              <button
                className="px-iconbtn"
                aria-label={t('Далее на десять тактов', 'Advance ten ticks')}
                onClick={() => {
                  seek((x) => Math.min(range, x + 10));
                  setPlaying(false);
                }}
              >
                <FastForward size={15} />
              </button>
              <select
                aria-label={t('Скорость повтора', 'Replay speed')}
                value={speed}
                onChange={(e) => setSpeed(Number(e.target.value))}
              >
                {[0.5, 1, 2, 5, 10].map((v) => (
                  <option key={v} value={v}>
                    {v}×
                  </option>
                ))}
              </select>
              <code>T + {tick}</code>
            </div>
            <input
              aria-label={t('Перемотка', 'Timeline scrubber')}
              type="range"
              min="0"
              max={range}
              value={tick}
              onChange={(e) => {
                setPlaying(false);
                seek(Number(e.target.value));
              }}
            />
          </div>
          <div className="px-evidence">
            <h3>
              {point === 'analyst'
                ? t('События проекта', 'Project events')
                : point === 'source'
                  ? t('Публикации', 'Dispatches')
                  : t('История участников', 'Actor history')}
            </h3>
            {point === 'analyst'
              ? detail?.events
                  .slice(-8)
                  .reverse()
                  .map((v) => (
                    <p key={v.id}>
                      <code>{time(v.time)}</code>{' '}
                      {translateEngineText(v.label, l)}
                    </p>
                  ))
              : point === 'source'
                ? detail?.news.slice(0, 6).map((v) => (
                    <p key={v.id}>
                      <code>{time(v.time)}</code>{' '}
                      {translateEngineText(v.title, l)}
                    </p>
                  ))
                : detail?.activity.slice(0, 8).map((v) => (
                    <p key={v.id}>
                      <code>{time(v.time)}</code>{' '}
                      {detail.participants.find((x) => x.id === v.npcId)
                        ?.name || v.npcId}{' '}
                      · {translateEngineText(v.action, l)}
                    </p>
                  ))}
          </div>
        </div>
        <aside className="panel px-side">
          <div className="eyebrow">SEED LAB</div>
          <h2>{t('Сценарии', 'Scenario library')}</h2>
          <p>
            {t(
              'Одинаковые seed и такт дают одинаковый рынок.',
              'The same seed and tick reconstruct the same market.',
            )}
          </p>
          <select
            aria-label={t('Готовый сценарий', 'Preset scenario')}
            value={seed.startsWith('px-scene:') ? seed : ''}
            onChange={(e) => {
              if (e.target.value) choose(e.target.value, 48);
            }}
          >
            <option value="">
              {t('Пользовательский / живой', 'Custom / live')}
            </option>
            {SCENARIOS.map((sc) => (
              <option key={sc} value={'px-scene:' + sc}>
                {sceneNames[sc][l === 'ru' ? 0 : 1]}
              </option>
            ))}
          </select>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (seedDraft.trim()) choose(seedDraft.trim(), 0,model,npcLaunches);
            }}
            className="px-form"
          >
            <label>
              Seed
              <input
                required
                maxLength={64}
                pattern="[a-zA-Z0-9_.:\x2D]{1,64}"
                title="A-Z, a-z, 0-9, _ . : -"
                value={seedDraft}
                onChange={(e) => setDraft(e.target.value)}
              />
            </label>
            <button className="px-btn" type="submit">
              <RotateCcw size={14} />
              {t('Загрузить seed', 'Load seed')}
            </button>
          </form>
          <button className="px-link" onClick={() => choose(s.seed, s.tick)}>
            {t('Открыть текущий кадр рынка', 'Open current live frame')}
          </button>
          <h3>{t('Сохранить кадр', 'Save frame')}</h3>
          <form
            className="px-form"
            onSubmit={async (e) => {
              e.preventDefault();
              if (
                canSave &&
                (await mutate({
                  action: 'saveReplay',
                  label: label.trim(),
                  seed,
                  tick,model,...(npcLaunches?{npcLaunches:true as const}:{}),
                }))
              ) {
                setLabel('');
                tell('Кадр сохранён', 'Frame saved');
              }
            }}
          >
            <label>
              {t('Название', 'Label')}
              <input
                maxLength={64}
                required
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder={t(
                  'Например: спад после новости',
                  'e.g. After the headline',
                )}
              />
            </label>
            <button className="px-btn" disabled={!canSave}>
              <BookmarkPlus size={14} />
              {t('Сохранить', 'Save frame')}
            </button>
          </form>
          <h3>
            {t('Архив', 'Saved frames')} · {p.replays.length}
          </h3>
          {!p.replays.length && (
            <p>
              {t(
                'Сохраните первый кадр, чтобы вернуться к нему позже.',
                'Save a frame to revisit it later.',
              )}
            </p>
          )}
          {p.replays.map((v) => (
            <div className="px-save" key={v.id}>
              <button onClick={() => choose(v.seed, v.tick,v.model??'crowd-2',v.npcLaunches===true)}>
                <b>{v.label}</b>
                <small>
                  T+{v.tick} · {v.seed} · {v.npcLaunches?'1.9':v.model==='crowd-5'?'1.8':v.model==='crowd-4'?'1.7':v.model==='crowd-3'?'1.6':'1.5'}
                </small>
              </button>
              <button
                className="px-iconbtn"
                aria-label={t('Удалить кадр', 'Delete frame')}
                onClick={() => {
                  if (erase === v.id) {
                    void mutate({ action: 'deleteReplay', id: v.id });
                    setErase('');
                  } else setErase(v.id);
                }}
              >
                {erase === v.id ? 'OK' : <Trash2 size={14} />}
              </button>
            </div>
          ))}
        </aside>
      </div>
    </section>
  );
}
