import { describe, expect, it } from 'vitest';
import { cleanLabel, createWaitingNotifier, type WaitingAgentView, type WaitingPayload } from './notifyWaiting.ts';

function setup(over: { focused?: boolean } = {}) {
  let t = 100_000;
  const shown: WaitingPayload[] = [];
  const state = { focused: over.focused ?? false };
  const n = createWaitingNotifier({ now: () => t, isFocused: () => state.focused, show: (p) => shown.push(p) });
  const ag = (state_: WaitingAgentView['state'], key = 'a', since = t): WaitingAgentView => ({ key, state: state_, stateSince: since, name: 'Ada', projectName: 'proj' });
  return { n, shown, ag, state, advance: (ms: number) => (t += ms), now: () => t };
}

describe('waiting notifier', () => {
  it('does not fire on the initial snapshot', () => {
    const s = setup();
    s.n.observe([s.ag('waiting')]);
    expect(s.shown).toHaveLength(0);
  });

  it('fires on a transition into waiting, once', () => {
    const s = setup();
    s.n.observe([s.ag('working')]);
    s.n.observe([s.ag('waiting')]);
    s.n.observe([s.ag('waiting')]);
    expect(s.shown).toEqual([{ key: 'a', title: 'Ada', project: 'proj' }]);
  });

  it('applies a per-agent cooldown', () => {
    const s = setup();
    s.n.observe([s.ag('working')]);
    s.n.observe([s.ag('waiting')]);
    s.n.observe([s.ag('working')]);
    s.advance(5_000);
    s.n.observe([s.ag('waiting')]);
    expect(s.shown).toHaveLength(1);
    s.n.observe([s.ag('working')]);
    s.advance(20_000);
    s.n.observe([s.ag('waiting')]);
    expect(s.shown).toHaveLength(2);
  });

  it('skips when the tab is focused', () => {
    const s = setup({ focused: true });
    s.n.observe([s.ag('working')]);
    s.n.observe([s.ag('waiting')]);
    expect(s.shown).toHaveLength(0);
  });

  it('new agents only count when freshly waiting', () => {
    const s = setup();
    s.n.observe([]);
    s.n.observe([s.ag('waiting', 'old', s.now() - 60_000)]);
    expect(s.shown).toHaveLength(0);
    s.n.observe([s.ag('waiting', 'old', s.now() - 60_000), s.ag('waiting', 'new')]);
    expect(s.shown.map((p) => p.key)).toEqual(['new']);
  });

  it('reset makes the next observation a baseline again', () => {
    const s = setup();
    s.n.observe([s.ag('working')]);
    s.n.reset();
    s.n.observe([s.ag('waiting')]);
    expect(s.shown).toHaveLength(0);
  });

  it('payload carries no more than name and project, sanitized', () => {
    const s = setup();
    s.n.observe([]);
    s.n.observe([{ key: 'x', state: 'waiting', stateSince: s.now(), name: 'A\nB'.padEnd(80, 'z'), projectName: 'p', ...({ currentTool: 'Bash', currentTask: 'rm -rf' } as object) }]);
    expect(Object.keys(s.shown[0]).sort()).toEqual(['key', 'project', 'title']);
    expect(s.shown[0].title.length).toBeLessThanOrEqual(40);
    expect(s.shown[0].title).not.toMatch(/\n/);
  });

  it('cleanLabel handles empties', () => {
    expect(cleanLabel(undefined)).toBe('');
  });
});
