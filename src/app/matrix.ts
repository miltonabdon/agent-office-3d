/** Pure helpers for the Matrix-style terminal in the agent detail panel (no React, no DOM). */
import type { ActivityEntry } from '../../shared/protocol.ts';

export interface TerminalLine {
  id: string;
  ts: number;
  /** `$` for a tool starting, `!` for errors/warnings, `>` for everything else. */
  prefix: '$' | '!' | '>';
  text: string;
  level: ActivityEntry['level'];
}

/**
 * Terminal lines from an agent's recent activity. `recent` is newest-first (as in the detail panel);
 * the result is oldest-first so the newest line sits at the bottom, like a real terminal.
 * Only what the service already exposes is shown (tool names, states): never command lines or arguments.
 */
export function terminalLines(
  recent: readonly Pick<ActivityEntry, 'id' | 'ts' | 'kind' | 'level'>[],
  render: (entry: Pick<ActivityEntry, 'id' | 'ts' | 'kind' | 'level'>) => string,
  max = 10,
): TerminalLine[] {
  return recent
    .slice(0, Math.max(0, max))
    .map((e): TerminalLine => ({
      id: e.id,
      ts: e.ts,
      prefix: e.level === 'error' || e.level === 'warning' ? '!' : e.kind === 'tool.start' ? '$' : '>',
      text: render(e),
      level: e.level,
    }))
    .reverse();
}

/** Half-width katakana + digits: the classic falling glyphs. */
export const RAIN_GLYPHS = 'ｦｱｳｴｵｶｷｹｺｻｼｽｾｿﾀﾂﾃﾅﾆﾇﾈﾊﾋﾎﾏﾐﾑﾒﾓﾔﾕﾗﾘﾜ0123456789';

/** Advance every drop one row; a drop that fell past the bottom restarts at the top (maybe delayed by `rand`). */
export function stepDrops(drops: readonly number[], rows: number, rand: () => number): number[] {
  return drops.map((y) => (y > rows && rand() > 0.96 ? 0 : y > rows ? y : y + 1));
}

/** Characters revealed so far for a typing line (reduced motion: the whole line at once). */
export function typedText(text: string, elapsedMs: number, charsPerSecond = 60, reduced = false): string {
  if (reduced) return text;
  return text.slice(0, Math.max(0, Math.floor((elapsedMs / 1000) * charsPerSecond)));
}
