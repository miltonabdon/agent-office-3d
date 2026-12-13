/**
 * Role-based speech-bubble quotes (opt-in parody easter egg).
 *
 * Original, paraphrased one-liners inspired by workplace archetypes only (sarcastic sysadmin,
 * gentle PM, visionary exec...). No dialogue from any show is reproduced and nobody is named.
 *
 * Pure TypeScript (no React / three.js): selection and scheduling are deterministic given an
 * injected RNG, so they can be unit-tested without a clock or a renderer.
 */
import type { RoleId } from './roles.ts';

export type QuoteLocale = 'en' | 'pt-BR';

export const QUOTES: Record<QuoteLocale, Record<RoleId, readonly string[]>> = {
  en: {
    dev: [
      'It works on my machine. Therefore, it works.',
      'My tabs-versus-spaces stance is classified.',
      'I will refactor it right after I ship it.',
      'Naming things is the real hard problem.',
      'That is not a bug, that is undocumented excitement.',
    ],
    qa: [
      'I have found a bug. It was also in the last one.',
      'Works fine until a user touches it.',
      'Reproducible 100% of the time, on one laptop.',
      'Edge case? I call it Tuesday.',
      'Closing as "cannot reproduce" would be too easy.',
    ],
    architect: [
      'This needs a diagram. And then another diagram.',
      'Let us not couple ourselves to anything, ever.',
      'The boxes and arrows are load-bearing.',
      'We will revisit this decision in the next decision.',
      'Technically, it is a modular monolith in spirit.',
    ],
    designer: [
      'That is the wrong gray. You can feel it.',
      'The padding is crying. Please hold it.',
      'A button should feel like a promise.',
      'I only said "make the logo bigger" once.',
      'Whitespace is not empty, it is expensive.',
    ],
    devops: [
      'Have you tried turning the cluster off and on?',
      'It is always DNS. Even when it is not.',
      'Production is just staging with consequences.',
      'I am not paged. I am simply aware.',
      'Your pipeline is green. Mine is a lifestyle.',
    ],
    pm: [
      'No pressure at all, just a tiny, gentle deadline.',
      'Could we maybe, if it is not a bother, pivot?',
      'I am just circling back with so much love.',
      'Let us align offline. Warmly. Today.',
      'I believe in this roadmap. Mostly in the dotted parts.',
    ],
    security: [
      'Trust no input. Trust no output. Trust me a little.',
      'That token has been in the logs since March.',
      'Please do not paste secrets. I will know.',
      'Everything is fine. That is what worries me.',
      'I do not do paranoia. I do documentation.',
    ],
    analyst: [
      'Correlation is not causation, but look at that chart.',
      'The data says maybe. Loudly.',
      'I trust the numbers, once I have cleaned them twice.',
      'This outlier has a story to tell.',
      'Give me one more column and I will change the world.',
    ],
    gavin: [
      'We are not building an app. We are building a feeling.',
      'Disrupt first, define "disrupt" later.',
      'I just had an idea. Nobody write it down.',
      'Scale is a mindset, and also a cloud bill.',
      'We are going to make the world a slightly shinier place.',
    ],
  },
  'pt-BR': {
    dev: [
      'Na minha máquina funciona. Logo, funciona.',
      'Minha posição sobre tabs e espaços é confidencial.',
      'Refatoro logo depois de entregar.',
      'Dar nome às coisas é o problema difícil de verdade.',
      'Isso não é bug, é emoção não documentada.',
    ],
    qa: [
      'Achei um bug. Ele também estava no anterior.',
      'Funciona até um usuário encostar.',
      'Reproduz 100% das vezes, em um notebook só.',
      'Caso de borda? Eu chamo de terça-feira.',
      'Fechar como "não reproduzível" seria fácil demais.',
    ],
    architect: [
      'Isso precisa de um diagrama. E depois de outro.',
      'Não vamos nos acoplar a nada, jamais.',
      'As caixinhas e setas são estruturais.',
      'Revisitamos essa decisão na próxima decisão.',
      'Tecnicamente é um monólito modular em espírito.',
    ],
    designer: [
      'Esse cinza está errado. Dá para sentir.',
      'O espaçamento está chorando. Segura aí.',
      'Um botão tem que parecer uma promessa.',
      'Só pedi "aumenta o logo" uma única vez.',
      'Espaço em branco não é vazio, é caro.',
    ],
    devops: [
      'Já tentou desligar e ligar o cluster?',
      'É sempre o DNS. Até quando não é.',
      'Produção é só o staging com consequências.',
      'Não fui acionado. Só estou ciente.',
      'Seu pipeline está verde. O meu é estilo de vida.',
    ],
    pm: [
      'Sem pressão, só um prazozinho bem delicado.',
      'Será que dava, se não for incômodo, para fazer um pivô?',
      'Estou só retomando o assunto, com muito carinho.',
      'Vamos alinhar offline. Com carinho. Hoje.',
      'Eu acredito neste roadmap. Principalmente nas partes pontilhadas.',
    ],
    security: [
      'Não confie na entrada. Nem na saída. Em mim, um pouco.',
      'Esse token está nos logs desde março.',
      'Não cole segredos aqui. Eu fico sabendo.',
      'Está tudo bem. É isso que me preocupa.',
      'Eu não faço paranoia. Eu faço documentação.',
    ],
    analyst: [
      'Correlação não é causa, mas olha esse gráfico.',
      'Os dados dizem talvez. Em voz alta.',
      'Confio nos números depois de limpá-los duas vezes.',
      'Esse outlier tem uma história para contar.',
      'Me dá mais uma coluna e eu mudo o mundo.',
    ],
    gavin: [
      'Não estamos construindo um app. Estamos construindo uma sensação.',
      'Primeiro disrupta, depois a gente define "disruptar".',
      'Tive uma ideia. Ninguém anota.',
      'Escala é mentalidade, e também uma conta de nuvem.',
      'Vamos deixar o mundo um pouquinho mais brilhante.',
    ],
  },
};

/** Picks a quote for a role, never repeating `lastIndex` when the pool has more than one entry. */
export function pickQuote(locale: QuoteLocale, role: RoleId, rng: () => number, lastIndex = -1): { text: string; index: number } {
  const pool = QUOTES[locale]?.[role] ?? QUOTES.en[role];
  let index = Math.min(pool.length - 1, Math.floor(rng() * pool.length));
  if (pool.length > 1 && index === lastIndex) index = (index + 1 + Math.floor(rng() * (pool.length - 1))) % pool.length;
  return { text: pool[index], index };
}

/* -------------------------------- scheduling -------------------------------- */

export interface QuoteCandidate {
  key: string;
  role: RoleId;
  /** Eligible to speak right now (the caller excludes `error`, disconnected and leaving agents). */
  eligible: boolean;
}

export type QuoteEvent = { type: 'show'; key: string; text: string; durationMs: number } | { type: 'hide'; key: string };

export interface QuoteSchedulerOptions {
  rng: () => number;
  /** Interval between bubbles of the same agent: minMs + rng * jitterMs. */
  minIntervalMs?: number;
  jitterMs?: number;
  /** How long a bubble stays visible. */
  visibleMs?: number;
  /** Bubbles visible at once across the whole office. */
  maxVisible?: number;
}

export const QUOTE_DEFAULTS = { minIntervalMs: 25_000, jitterMs: 35_000, visibleMs: 4_000, maxVisible: 2 } as const;

interface AgentState {
  nextAt: number;
  lastIndex: number;
  visibleUntil: number;
}

export interface QuoteScheduler {
  /** Advances the schedule to `now` and returns the bubbles to show / hide. */
  tick: (now: number, candidates: readonly QuoteCandidate[], locale: QuoteLocale) => QuoteEvent[];
  reset: () => void;
}

export function createQuoteScheduler(opts: QuoteSchedulerOptions): QuoteScheduler {
  const { rng } = opts;
  const minIntervalMs = opts.minIntervalMs ?? QUOTE_DEFAULTS.minIntervalMs;
  const jitterMs = opts.jitterMs ?? QUOTE_DEFAULTS.jitterMs;
  const visibleMs = opts.visibleMs ?? QUOTE_DEFAULTS.visibleMs;
  const maxVisible = opts.maxVisible ?? QUOTE_DEFAULTS.maxVisible;
  const agents = new Map<string, AgentState>();
  const interval = () => minIntervalMs + rng() * jitterMs;

  return {
    tick(now, candidates, locale) {
      const events: QuoteEvent[] = [];
      const present = new Set<string>();
      let visible = 0;

      for (const c of candidates) {
        present.add(c.key);
        let st = agents.get(c.key);
        if (!st) {
          st = { nextAt: now + interval(), lastIndex: -1, visibleUntil: 0 };
          agents.set(c.key, st);
        }
        if (st.visibleUntil > now) {
          if (c.eligible) visible++;
          else {
            st.visibleUntil = 0;
            events.push({ type: 'hide', key: c.key });
          }
        } else if (st.visibleUntil !== 0) {
          st.visibleUntil = 0; // expired
          events.push({ type: 'hide', key: c.key });
        }
      }
      for (const key of [...agents.keys()]) {
        if (present.has(key)) continue;
        if (agents.get(key)!.visibleUntil > now) events.push({ type: 'hide', key });
        agents.delete(key);
      }

      // Due agents speak in order of how long they have been due; the visible cap is global.
      const due = candidates.filter((c) => c.eligible && agents.get(c.key)!.visibleUntil === 0 && agents.get(c.key)!.nextAt <= now).sort((a, b) => agents.get(a.key)!.nextAt - agents.get(b.key)!.nextAt);
      for (const c of due) {
        const st = agents.get(c.key)!;
        if (visible >= maxVisible) {
          st.nextAt = now + 2_000 + rng() * 4_000; // try again shortly
          continue;
        }
        const { text, index } = pickQuote(locale, c.role, rng, st.lastIndex);
        st.lastIndex = index;
        st.visibleUntil = now + visibleMs;
        st.nextAt = now + visibleMs + interval();
        visible++;
        events.push({ type: 'show', key: c.key, text, durationMs: visibleMs });
      }
      return events;
    },
    reset: () => agents.clear(),
  };
}
