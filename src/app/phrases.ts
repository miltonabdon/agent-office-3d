/**
 * Rotating one-liner footers for the agent detail panel (original parody wording, EN + pt-BR).
 * Pure and deterministic: the phrase depends only on the agent key and its current state, so it
 * never flickers between renders and changes only when the state does.
 */
import type { AgentState } from '../../shared/protocol.ts';
import { hashString } from '../office/util/random.ts';
import type { Locale } from '../state/store.ts';

type Group = 'working' | 'waiting' | 'done' | 'error' | 'idle';

const PHRASES: Record<Locale, Record<Group, readonly string[]>> = {
  en: {
    working: [
      'Making the world a slightly better place, one tool call at a time.',
      'Disrupting the status quo, politely.',
      'Scaling something. Possibly itself.',
      'Pivoting to whatever compiles.',
    ],
    waiting: [
      'Waiting on a human. Circle back soon?',
      'Blocked on feedback, as is tradition.',
      'Stand-up is paused until someone answers.',
      'Pending approval from the visionary.',
    ],
    done: [
      'Shipped. Awaiting the confetti budget.',
      'Task complete. Moving the goalposts.',
      'Another milestone, no press release.',
      'Done. The whiteboard remains undefeated.',
    ],
    error: [
      'That was a learning opportunity. A loud one.',
      'Failing fast, as promised.',
      'Not a bug, a pre-release feature.',
      'Rolling back the vision.',
    ],
    idle: [
      'Contemplating the pizza situation.',
      'Between sprints, between thoughts.',
      'Idle in a very scalable way.',
      'Reading the room. The room is quiet.',
    ],
  },
  'pt-BR': {
    working: [
      'Tornando o mundo um pouquinho melhor, uma chamada por vez.',
      'Disruptando o status quo, com educação.',
      'Escalando alguma coisa. Talvez a si mesmo.',
      'Fazendo pivô para o que compilar.',
    ],
    waiting: [
      'Esperando um humano. Voltamos a falar?',
      'Travado aguardando feedback, como manda a tradição.',
      'A daily está pausada até alguém responder.',
      'Pendente de aprovação do visionário.',
    ],
    done: [
      'Entregue. Aguardando o orçamento do confete.',
      'Tarefa concluída. Movendo as traves.',
      'Mais um marco, sem press release.',
      'Feito. O quadro branco segue invicto.',
    ],
    error: [
      'Isso foi uma oportunidade de aprendizado. Barulhenta.',
      'Falhando rápido, como prometido.',
      'Não é bug, é recurso de pré-lançamento.',
      'Fazendo rollback da visão.',
    ],
    idle: [
      'Contemplando a situação da pizza.',
      'Entre sprints, entre pensamentos.',
      'Ocioso de um jeito bem escalável.',
      'Lendo o ambiente. O ambiente está quieto.',
    ],
  },
};

export function phraseGroup(state: AgentState): Group {
  switch (state) {
    case 'working':
      return 'working';
    case 'waiting':
      return 'waiting';
    case 'done':
      return 'done';
    case 'error':
      return 'error';
    default:
      return 'idle';
  }
}

export function pickPhrase(locale: Locale, state: AgentState, key: string): string {
  const pool = PHRASES[locale]?.[phraseGroup(state)] ?? PHRASES.en[phraseGroup(state)];
  return pool[hashString(`${key}|${phraseGroup(state)}`) % pool.length];
}

export const PHRASE_POOLS = PHRASES;
