/**
 * "Son of Anton" error gag (original parody wording, EN + pt-BR): when an agent enters `error` a short
 * speech bubble pops up above its name tag. Pure helpers only — no layout, no nav, no 3D objects.
 */
import type { AgentState } from '../../../shared/protocol.ts';
import { hashString } from '../util/random.ts';
import type { Locale } from '../../state/store.ts';

/** How long the bubble stays up (ms). */
export const ANTON_DURATION_MS = 4200;

const LINES: Record<Locale, readonly string[]> = {
  en: [
    'Son of Anton: optimizing… deleted everything',
    'Son of Anton: cleaned up the bug. And the repo.',
    'Son of Anton: minimized errors by removing the code',
  ],
  'pt-BR': [
    'Son of Anton: otimizando… apaguei tudo',
    'Son of Anton: corrigi o bug. E o repositório.',
    'Son of Anton: reduzi os erros removendo o código',
  ],
};

/** True only on the transition into `error` (or on first sight of an agent already in error). */
export function shouldTriggerAnton(prev: AgentState | undefined, next: AgentState, enabled: boolean): boolean {
  return enabled && next === 'error' && prev !== 'error';
}

/** Deterministic line per agent so the text never flickers between renders. */
export function pickAntonLine(locale: Locale, key: string): string {
  const pool = LINES[locale] ?? LINES.en;
  return pool[hashString(`anton|${key}`) % pool.length];
}

export const ANTON_LINES = LINES;
