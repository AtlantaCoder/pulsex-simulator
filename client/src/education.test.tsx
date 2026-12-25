// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import Account from './Account';
import Learn from './Learn';
import NewsPage from './NewsPage';
import { market, mutate, useWorld } from './data';
import { emptyProgress } from '../../server/src/contract';
import { tr } from './shared';
beforeEach(() => {
  localStorage.clear();
  useWorld.setState({
    user: null,
    status: 'offline',
    snapshot: market().snapshot(),
    progress: {
      ...emptyProgress(),
      settings: { language: 'en', layout: 'default', lowPower: false },
    },
    busy: false,
    notice: '',
  });
});
afterEach(cleanup);
describe('research terminal, guest path', () => {
  it('switches language and stores the preference separately from account data', async () => {
    render(<Account page="settings" go={() => {}} openCoin={() => {}} />);
    fireEvent.change(screen.getByLabelText('Interface language'), {
      target: { value: 'ru' },
    });
    await waitFor(() =>
      expect(screen.getByRole('heading', { name: 'Настройки' })).toBeTruthy(),
    );
    expect(localStorage.getItem('pulsex:v1:guestProgress')).toContain(
      '"language":"ru"',
    );
  });
  it('can change physical arrangement and enable low-power mode', async () => {
    render(<Account page="settings" go={() => {}} openCoin={() => {}} />);
    fireEvent.change(screen.getByLabelText('Panel layout'), {
      target: { value: 'wide' },
    });
    await waitFor(() =>
      expect(useWorld.getState().progress.settings.layout).toBe('wide'),
    );
    fireEvent.click(screen.getByRole('switch'));
    await waitFor(() =>
      expect(screen.getByRole('switch').getAttribute('aria-checked')).toBe(
        'true',
      ),
    );
  });
  it('runs the complete three-part field briefing', async () => {
    render(<Account page="profile" go={() => {}} openCoin={() => {}} />);
    fireEvent.click(screen.getByText('Start tutorial'));
    fireEvent.click(screen.getByText('Continue'));
    fireEvent.click(screen.getByText('Continue'));
    fireEvent.click(screen.getByText('Finish'));
    await waitFor(() =>
      expect(useWorld.getState().progress.tutorial).toBe(true),
    );
    expect(screen.getByText('Repeat briefing')).toBeTruthy();
  });
  it('records a case only once and keeps notes as literal text', async () => {
    const c = market().snapshot().cases[0];
    expect(c).toBeTruthy();
    render(
      <Learn
        page="investigations"
        id={c.id}
        openCoin={() => {}}
        go={() => {}}
      />,
    );
    fireEvent.click(screen.getAllByRole('radio')[0]);
    fireEvent.click(screen.getByText('Submit evidence'));
    await waitFor(() =>
      expect(useWorld.getState().progress.investigations.length).toBe(1),
    );
    const xp = useWorld.getState().progress.xp;
    await mutate({ action: 'investigate', caseId: c.id, optionIndex: 0 });
    expect(useWorld.getState().progress.xp).toBe(xp);
    const note = 'The observer wrote <angle brackets> in a note.';
    await mutate({ action: 'note', coinId: c.coinId, text: note });
    expect(useWorld.getState().progress.notes[c.coinId]).toBe(note);
  });
  it('renders actual fictional news and filters results', () => {
    render(<NewsPage id="" openCoin={() => {}} openNews={() => {}} />);
    expect(screen.getByText('FICTION · NOT REAL NEWS')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Search news'), {
      target: { value: 'unmatched string 002' },
    });
    expect(screen.getByText('No dispatches match these filters.')).toBeTruthy();
  });
  it('records observation baseline and a deterministic replay once', async () => {
    const s = market().snapshot(),
      c = s.coins[0];
    await mutate({ action: 'portfolio', enabled: true, coinId: c.id });
    expect(useWorld.getState().progress.portfolio[0].initialPrice).toBe(
      c.price,
    );
    const frame = {
      action: 'saveReplay' as const,
      label: 'Observed frame',
      seed: s.seed,
      tick: s.tick,
    };
    await Promise.all([mutate(frame), mutate(frame)]);
    expect(useWorld.getState().progress.replays).toHaveLength(1);
    expect(tr('ru', 'Локально', 'Local')).toBe('Локально');
  });
});
