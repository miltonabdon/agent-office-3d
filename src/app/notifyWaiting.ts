/**
 * Opt-in browser notifications when an agent transitions into `waiting` (needs the user).
 *
 * Privacy: the payload only ever carries the displayed agent name and project folder name plus a
 * generic localized line; never prompts, tools, tool inputs or file names. The pure transition /
 * dedupe logic lives here so it can be unit-tested with an injected clock and notifier.
 */
import type { AgentState } from '../../shared/protocol.ts';

export interface WaitingAgentView {
  key: string;
  state: AgentState;
  stateSince: number;
  name: string;
  projectName?: string;
}

export interface WaitingPayload {
  key: string;
  title: string;
  /** Project folder name, or empty. The caller appends the generic localized line. */
  project: string;
}

export interface WaitingNotifierDeps {
  now: () => number;
  /** Returns true when the tab is visible and focused (then nothing is shown). */
  isFocused: () => boolean;
  show: (payload: WaitingPayload) => void;
  cooldownMs?: number;
  /** Unknown agents count as a fresh transition only if they entered waiting this recently. */
  freshMs?: number;
}

const MAX_LEN = 40;

/** Strip control characters and cap the length of a label shown in an OS notification. */
export function cleanLabel(text: string | undefined): string {
  // eslint-disable-next-line no-control-regex
  const s = (text ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();
  return s.length > MAX_LEN ? `${s.slice(0, MAX_LEN - 1)}…` : s;
}

export function createWaitingNotifier(deps: WaitingNotifierDeps) {
  const cooldown = deps.cooldownMs ?? 20_000;
  const fresh = deps.freshMs ?? 10_000;
  let prev: Map<string, AgentState> | null = null;
  const lastShown = new Map<string, number>();

  function fire(a: WaitingAgentView) {
    const t = deps.now();
    const last = lastShown.get(a.key);
    if (last !== undefined && t - last < cooldown) return;
    if (deps.isFocused()) return;
    lastShown.set(a.key, t);
    deps.show({ key: a.key, title: cleanLabel(a.name) || 'Agent', project: cleanLabel(a.projectName) });
  }

  return {
    /** Feed the current agents. The very first call only records a baseline. */
    observe(agents: Iterable<WaitingAgentView>): void {
      const next = new Map<string, AgentState>();
      const list = [...agents];
      for (const a of list) next.set(a.key, a.state);
      const before = prev;
      prev = next;
      if (!before) return;
      for (const a of list) {
        if (a.state !== 'waiting') continue;
        const was = before.get(a.key);
        if (was === 'waiting') continue;
        if (was === undefined && deps.now() - a.stateSince > fresh) continue;
        fire(a);
      }
      for (const k of lastShown.keys()) if (!next.has(k)) lastShown.delete(k);
    },
    /** Forget the baseline (e.g. on disconnect) so a reconnect snapshot is not treated as news. */
    reset(): void {
      prev = null;
    },
  };
}

export type NotifyPermission = 'unsupported' | 'default' | 'granted' | 'denied';

export function notificationPermission(): NotifyPermission {
  if (typeof Notification === 'undefined') return 'unsupported';
  return Notification.permission as NotifyPermission;
}

/** Must be called from a user gesture. Never throws. */
export async function requestNotificationPermission(): Promise<NotifyPermission> {
  if (typeof Notification === 'undefined') return 'unsupported';
  try {
    return (await Notification.requestPermission()) as NotifyPermission;
  } catch {
    return notificationPermission();
  }
}
