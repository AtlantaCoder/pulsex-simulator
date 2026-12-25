// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { emptyProgress } from '../../server/src/contract';
import { logout, mutate, useWorld } from './data';
const a = { id: 'a', username: 'one' },
  b = { id: 'b', username: 'two' };
const json = (obj: unknown, status = 200) =>
  new Response(JSON.stringify(obj), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
beforeEach(() => {
  useWorld.setState({
    user: a,
    progress: emptyProgress(),
    status: 'live',
    busy: false,
    notice: '',
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  useWorld.setState({
    user: null,
    progress: emptyProgress(),
    status: 'offline',
  });
});
describe('identity drift between browser tabs', () => {
  it('attaches acting identity, refreshes after change and does not apply the stale action', async () => {
    const p = emptyProgress();
    let posted = 0;
    const fake = vi.fn(async (path: string, opts: RequestInit) => {
      if (path === '/api/progress') {
        posted++;
        expect((opts.headers as Record<string, string>)['X-PulseX-Actor']).toBe(
          'a',
        );
        return json({ error: 'Account changed' }, 409);
      }
      expect(path).toBe('/api/me');
      return json({ user: b, progress: p });
    });
    vi.stubGlobal('fetch', fake);
    const ok = await mutate({ action: 'tutorial', complete: true });
    expect(ok).toBe(false);
    expect(posted).toBe(1);
    expect(useWorld.getState().user).toEqual(b);
    expect(useWorld.getState().progress.tutorial).toBe(false);
  });
  it('a stale sign-out cannot close a different identity', async () => {
    const fake = vi.fn(async (path: string, opts: RequestInit) => {
      if (path === '/api/auth/logout') {
        expect((opts.headers as Record<string, string>)['X-PulseX-Actor']).toBe(
          'a',
        );
        return json({ error: 'Account changed' }, 409);
      }
      return json({ user: b, progress: emptyProgress() });
    });
    vi.stubGlobal('fetch', fake);
    expect(await logout()).toBe(false);
    expect(useWorld.getState().user?.id).toBe('b');
  });
});
