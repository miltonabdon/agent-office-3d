/**
 * Documentary-mode captions (opt-in parody): short nature-documentary-narrator lines shown in the
 * letterbox while following / selecting an agent. Original wording only (EN + pt-BR), nobody is named.
 *
 * Pure TypeScript (no React / three.js): the pick is deterministic per (agent key, role, state group),
 * with no clock and no Math.random, so it never flickers between renders and is trivially testable.
 */
import type { AgentState } from '../../shared/protocol.ts';
import { hashString } from '../office/util/random.ts';
import type { RoleId } from './roles.ts';

export type DocLocale = 'en' | 'pt-BR';

/** Which pool a state draws from: `working` is role-specific, the rest are generic. */
export type CaptionGroup = 'working' | 'waiting' | 'done' | 'error' | 'idle';

export function captionGroup(state: AgentState): CaptionGroup {
  if (state === 'working' || state === 'waiting' || state === 'done' || state === 'error') return state;
  return 'idle';
}

export const WORKING_CAPTIONS: Record<DocLocale, Record<RoleId, readonly string[]>> = {
  en: {
    dev: ['Here, the developer hunches over the keys, in its natural habitat.', 'It types with purpose. Nobody knows which one.'],
    qa: ['The tester circles the build, patient, looking for a weakness.', 'It pokes the button again. The button knows what is coming.'],
    architect: ['The architect surveys the boxes and arrows, and finds them wanting.', 'It draws a diagram. Then a diagram of the diagram.'],
    designer: ['The designer studies a margin. The margin studies back.', 'It nudges one pixel and sighs, satisfied for now.'],
    devops: ['The operator watches the pipeline, as its ancestors watched the river.', 'It tends the servers, and the servers tolerate it.'],
    pm: ['The manager gathers the herd for a brief, unscheduled sync.', 'It moves a card across the board. The board is changed forever.'],
    security: ['The guardian sniffs the air for anything unsigned.', 'It trusts nobody, least of all itself.'],
    analyst: ['The analyst sifts the data, hoping the data is feeling honest.', 'It squints at a chart until the chart confesses.'],
    gavin: ['The visionary speaks to no one in particular. The room listens anyway.', 'It disrupts something. Possibly itself.'],
  },
  'pt-BR': {
    dev: ['Aqui, o desenvolvedor se curva sobre o teclado, em seu habitat natural.', 'Digita com propósito. Ninguém sabe qual.'],
    qa: ['O testador rodeia o build, paciente, em busca de uma fraqueza.', 'Aperta o botão de novo. O botão sabe o que vem por aí.'],
    architect: ['O arquiteto observa as caixas e setas, e as considera insuficientes.', 'Desenha um diagrama. Depois o diagrama do diagrama.'],
    designer: ['A designer estuda uma margem. A margem a estuda de volta.', 'Move um pixel e suspira, satisfeita por enquanto.'],
    devops: ['O operador vigia o pipeline, como seus ancestrais vigiavam o rio.', 'Cuida dos servidores, e os servidores o toleram.'],
    pm: ['A gerente reúne a manada para um alinhamento rápido e não agendado.', 'Move um cartão pelo quadro. O quadro nunca mais será o mesmo.'],
    security: ['O guardião fareja o ar atrás de qualquer coisa não assinada.', 'Não confia em ninguém, muito menos em si mesmo.'],
    analyst: ['A analista peneira os dados, torcendo para que estejam honestos.', 'Franze os olhos para um gráfico até ele confessar.'],
    gavin: ['O visionário fala com ninguém em particular. A sala escuta mesmo assim.', 'Disrompe alguma coisa. Possivelmente a si mesmo.'],
  },
};

export const STATE_CAPTIONS: Record<DocLocale, Record<Exclude<CaptionGroup, 'working'>, readonly string[]>> = {
  en: {
    waiting: ['It waits, motionless, for a human to make a decision.', 'Patience is the oldest survival strategy. It is also the slowest.'],
    done: ['The task is complete. The creature rests, quietly pleased.', 'Another one finished. The herd moves on.'],
    error: ['Something has gone terribly, instructively wrong.', 'A moment of silence for the build, which fought bravely.'],
    idle: ['Between tasks, it conserves energy. Wise, really.', 'It idles, scanning the horizon for the next prompt.'],
  },
  'pt-BR': {
    waiting: ['Aguarda, imóvel, que um humano tome uma decisão.', 'A paciência é a estratégia de sobrevivência mais antiga. E a mais lenta.'],
    done: ['A tarefa está completa. A criatura descansa, discretamente satisfeita.', 'Mais uma concluída. A manada segue em frente.'],
    error: ['Algo deu terrivelmente errado, e de forma instrutiva.', 'Um minuto de silêncio para o build, que lutou bravamente.'],
    idle: ['Entre tarefas, poupa energia. Sábio, aliás.', 'Descansa, vasculhando o horizonte atrás do próximo prompt.'],
  },
};

export interface CaptionInput {
  key: string;
  role: RoleId;
  state: AgentState;
}

/** Deterministic caption for an agent: same inputs, same line, always. */
export function pickCaption(locale: DocLocale, { key, role, state }: CaptionInput): string {
  const group = captionGroup(state);
  const l = locale === 'pt-BR' ? 'pt-BR' : 'en';
  const pool = group === 'working' ? WORKING_CAPTIONS[l][role] : STATE_CAPTIONS[l][group];
  return pool[hashString(`doc|${key}|${group}|${role}`) % pool.length];
}
