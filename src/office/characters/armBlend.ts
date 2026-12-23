/**
 * How much of each posed arm layer a ready-made model (GlbBody.tsx) shows this frame.
 *
 * `sim.activity` keeps the previous value while the agent walks and sits down, so both layers
 * only start to rise once it has arrived (`idle`), and typing never adds on top of the old pose.
 */
import type { Phase } from './crowd.ts';
import { approach } from '../util/random.ts';

export interface ArmBlend {
  /** Cup, book, paddle, VR or arcade pose, 0..1. */
  hold: number;
  /** Eased seated typing, 0..1. */
  typing: number;
}

export interface ArmInput {
  phase: Phase;
  /** Walk cycle amplitude of the sim. */
  walk: number;
  /** The current activity has an arm pose of its own. */
  holding: boolean;
  /** The current activity is typing. */
  typing: boolean;
}

export function armBlend(prev: ArmBlend, { phase, walk, holding, typing }: ArmInput, step: number): ArmBlend {
  const arrived = phase === 'idle';
  return {
    hold: approach(prev.hold, holding && arrived && walk < 0.2 ? 1 : 0, step),
    // Standing up keeps the typing pose, which then leaves together with the seat.
    typing: approach(prev.typing, typing && (arrived || phase === 'rising') ? 1 : 0, step),
  };
}

/** Weight of the typing pose, before the sit amount: it only gets what the old pose has let go of. */
export const typingWeight = ({ hold, typing }: ArmBlend) => typing * (1 - hold);
