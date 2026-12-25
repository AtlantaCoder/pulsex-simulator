import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Award,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronRight,
  ClipboardCheck,
  Crosshair,
  FileSearch,
  Files,
  Fingerprint,
  FlaskConical,
  Layers3,
  Radio,
  ShieldCheck,
  Target,
  Trophy,
} from 'lucide-react';
import { translateEngineText, type Investigation } from '@engine';
import { market, mutate, useWorld } from './data';
import { moment, tr } from './shared';
export default function Learn({
  page,
  id,
  openCoin,
  go,
}: {
  page: string;
  id: string;
  openCoin: (id: string) => void;
  go: (page: string) => void;
}) {
  const s = useWorld((x) => x.snapshot),
    p = useWorld((x) => x.progress),
    busy = useWorld((x) => x.busy),
    l = p.settings.language,
    t = (r: string, e: string) => tr(l, r, e),
    T = (v: string) => translateEngineText(v, l);
  const article = useRef<HTMLElement>(null);
  const [caseLimit, setCaseLimit] = useState(40);
  const [active, setActive] = useState(id || ''),
    [which, setWhich] = useState(-1),
    [filter, setFilter] = useState('all'),
    [past, setPast] = useState<Investigation | null>(null);
  useEffect(() => {
    if (id) {
      setActive(id);
      setWhich(-1);
    }
  }, [id]);
  const completed = new Set(p.investigations.map((v) => v.caseId));
  const matched = s.cases.filter(
    (c) =>
      filter === 'all' ||
      (filter === 'completed' ? completed.has(c.id) : !completed.has(c.id)),
  );
  const current =
      matched.find((c) => c.id === active) ||
      (past && past.id === active ? past : null) ||
      matched[0],
    record = p.investigations.find((v) => v.caseId === current?.id);
  const correct = p.investigations.filter((v) => v.correct).length;
  const countKind = (kind: string) =>
    p.investigations.filter(
      (v) =>
        v.correct && (v.kind || market().investigationKind(v.caseId)) === kind,
    ).length;
  const achievements = [
    {
      icon: FileSearch,
      title: t('Первое дело', 'First case'),
      copy: t('Завершить первое расследование', 'Complete an investigation'),
      n: p.investigations.length,
      max: 1,
    },
    {
      icon: ShieldCheck,
      title: t('Исчезнувший резерв', 'Vanishing reserve'),
      copy: t(
        'Верно распознать первый rug pull',
        'Correctly identify a rug pull',
      ),
      n: countKind('rug'),
      max: 1,
    },
    {
      icon: Radio,
      title: t('Проверка фактов', 'Fact checker'),
      copy: t('Распознать 10 ложных новостей', 'Identify 10 false reports'),
      n: countKind('false-news'),
      max: 10,
    },
    {
      icon: Files,
      title: t('Двойная экспозиция', 'Double exposure'),
      copy: t('Распознать 5 клонов', 'Identify 5 clones'),
      n: countKind('clone'),
      max: 5,
    },
    {
      icon: Layers3,
      title: t('Полевой архив', 'Field archive'),
      copy: t('Изучить 100 разных проектов', 'Study 100 distinct projects'),
      n: p.studied.length,
      max: 100,
    },
    {
      icon: BookOpen,
      title: t('Первый ориентир', 'Orientation'),
      copy: t('Завершить вводный курс', 'Complete the introduction'),
      n: p.tutorial ? 1 : 0,
      max: 1,
    },
  ];
  if (page === 'achievements')
    return (
      <section className="px-page">
        <header className="px-heading">
          <div>
            <div className="eyebrow">
              <Award size={13} /> FIELD RECORD / 09
            </div>
            <h1>{t('Достижения', 'Achievements')}</h1>
            <p>
              {t(
                'Знаки отличия за исследование, а не за изменение цены.',
                'Earn distinctions for evidence and exploration, not price changes.',
              )}
            </p>
          </div>
          <div className="px-tag">
            {achievements.filter((a) => a.n >= a.max).length} /{' '}
            {achievements.length}
          </div>
        </header>
        <div className="px-statline">
          <div>
            <small>{t('Уровень', 'Level')}</small>
            <strong>{String(p.level).padStart(2, '0')}</strong>
          </div>
          <div>
            <small>{t('Опыт', 'Experience')}</small>
            <strong>{p.xp} XP</strong>
          </div>
          <div>
            <small>{t('Точность', 'Accuracy')}</small>
            <strong>
              {p.investigations.length
                ? Math.round((correct / p.investigations.length) * 100) + '%'
                : '—'}
            </strong>
          </div>
        </div>
        <div className="px-achievements">
          {achievements.map((a) => (
            <article
              className={'panel px-ach ' + (a.n >= a.max ? 'earned' : '')}
              key={a.title}
            >
              <div className="px-flex">
                <a.icon size={25} />
                <small>
                  {a.n >= a.max
                    ? t('ПОЛУЧЕНО', 'EARNED')
                    : t('В ПРОЦЕССЕ', 'IN PROGRESS')}
                </small>
              </div>
              <h2>{a.title}</h2>
              <p>{a.copy}</p>
              <progress value={Math.min(a.n, a.max)} max={a.max} />
              <code>
                {Math.min(a.n, a.max)} / {a.max}
              </code>
            </article>
          ))}
        </div>
        <button className="px-btn" onClick={() => go('investigations')}>
          <Crosshair size={15} />
          {t('Открыть расследования', 'Open investigations')}
        </button>
      </section>
    );
  return (
    <section className="px-page">
      <header className="px-heading">
        <div>
          <div className="eyebrow">
            <Fingerprint size={13} /> EVIDENCE LAB / 08
          </div>
          <h1>{t('Расследования', 'Investigations')}</h1>
          <p>
            {t(
              'Отделяйте факты от догадок. Каждое решение по делу можно принять только один раз.',
              'Separate evidence from assumptions. Each case accepts one final answer.',
            )}
          </p>
        </div>
        <span className="px-tag">
          <Target size={13} />
          {p.xp} XP
        </span>
      </header>
      <div className="px-dossiers">
        <aside className="panel px-index">
          <div className="px-panelbar">
            <b>{t('Картотека', 'Case index')}</b>
            <select
              aria-label={t('Статус дела', 'Case status')}
              value={filter}
              onChange={(e) => {
                setFilter(e.target.value);
                setActive('');
                setPast(null);
                setWhich(-1);
              }}
            >
              <option value="all">{t('Все', 'All')}</option>
              <option value="open">{t('Открытые', 'Open')}</option>
              <option value="completed">{t('Решённые', 'Closed')}</option>
            </select>
          </div>
          {matched.slice(0, caseLimit).map((c, i) => (
            <button
              onClick={() => {
                setActive(c.id);
                setPast(c);
                setWhich(-1);
                if (window.matchMedia?.('(max-width:900px)').matches)
                  article.current?.scrollIntoView?.({ block: 'start' });
              }}
              key={c.id}
              className={'px-case ' + (c.id === current?.id ? 'sel' : '')}
            >
              <small>
                {String(i + 1).padStart(2, '0')} /{' '}
                {completed.has(c.id)
                  ? t('ЗАКРЫТО', 'CLOSED')
                  : t('ОТКРЫТО', 'OPEN')}
              </small>
              <strong>{T(c.title)}</strong>
              <ChevronRight size={14} />
            </button>
          ))}
          {matched.length > caseLimit && (
            <button
              className="px-btn"
              onClick={() => setCaseLimit((n) => n + 40)}
            >
              {t('Показать ещё дела', 'Load more cases')}
            </button>
          )}
          {!matched.length && (
            <p className="empty-state">
              {t('Для этого фильтра дел нет.', 'No cases match this filter.')}
            </p>
          )}
        </aside>
        <article ref={article} className="panel px-dossier">
          {current ? (
            <>
              <div className="eyebrow">
                <FlaskConical size={13} />
                {t('МАТЕРИАЛЫ ДЕЛА', 'CASE FILE')}
              </div>
              <h2>{T(current.title)}</h2>
              <p className="muted">
                {moment(current.time, l)} UTC ·{' '}
                {t('Учебный сценарий', 'Fictional exercise')}
              </p>
              <button
                className="px-link"
                onClick={() => openCoin(current.coinId)}
              >
                {t('Осмотреть график проекта', 'Inspect the project chart')}{' '}
                <ArrowRight size={13} />
              </button>
              <h3>{t('Последовательность событий', 'Evidence timeline')}</h3>
              <ol className="px-timeline">
                {current.timeline.map((v, i) => (
                  <li key={v.id + '-' + i}>
                    <small>{moment(v.time, l)}</small>
                    <span>{T(v.label)}</span>
                  </li>
                ))}
              </ol>
              <h3>
                {t(
                  'Какой признак заслуживает проверки?',
                  'Which signal warrants investigation?',
                )}
              </h3>
              <p>
                {t(
                  'Оценивайте источники и поведение участников. Один признак не является доказательством.',
                  'Weigh sources and participant behavior. A single signal is not proof.',
                )}
              </p>
              {record ? (
                <div className="px-verdict">
                  <ClipboardCheck size={20} />
                  <div>
                    <strong>
                      {record.correct
                        ? t('Верно', 'Correct')
                        : t('Разбор ответа', 'Answer debrief')}{' '}
                      · +{record.xp} XP
                    </strong>
                    <p>{T(current.explanation)}</p>
                    <small>{current.signals.map(T).join(' · ')}</small>
                  </div>
                </div>
              ) : (
                <>
                  <fieldset className="px-options">
                    <legend>
                      {t('Выберите один ответ', 'Choose one answer')}
                    </legend>
                    {current.options.map((v, i) => (
                      <label key={v} className={which === i ? 'sel' : ''}>
                        <input
                          type="radio"
                          name={'case-' + current.id}
                          checked={which === i}
                          onChange={() => {
                            // Pin the case when the player starts answering; new live cases may arrive.
                            setActive(current.id);
                            setPast(current);
                            setWhich(i);
                          }}
                        />
                        {T(v)}
                      </label>
                    ))}
                  </fieldset>
                  <button
                    className="px-btn primary"
                    disabled={which < 0 || busy}
                    onClick={async () => {
                      if (
                        await mutate({
                          action: 'investigate',
                          caseId: current.id,
                          optionIndex: which,
                        })
                      ) {
                        setPast(current);
                        setActive(current.id);
                        setWhich(-1);
                      }
                    }}
                  >
                    <Check size={14} />
                    {t('Зафиксировать ответ', 'Submit evidence')}
                  </button>
                </>
              )}
            </>
          ) : (
            <div className="empty-state">
              <CheckCircle2 size={26} />
              <p>
                {t(
                  'Выберите дело из картотеки.',
                  'Choose a case from the index.',
                )}
              </p>
            </div>
          )}
        </article>
      </div>
      <div className="px-foot">
        <Trophy size={15} />
        {t('Прогресс исследования', 'Research progress')}: {correct} /{' '}
        {p.investigations.length} ·{' '}
        <button className="px-link" onClick={() => go('achievements')}>
          {t('Достижения', 'Achievements')}
        </button>
      </div>
    </section>
  );
}
