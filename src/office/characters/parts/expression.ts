/** Faces of the house-map cast: a resting expression per role, overridden by what the agent is going through. */
import type { AgentState } from '../../../../shared/protocol.ts';
import type { RoleId } from '../../../state/roles.ts';

export type Mouth = 'smile' | 'smirk' | 'flat' | 'frown' | 'open';

export interface Expression {
  /** Eye width / height multipliers (half-lidded = low height). */
  eyes: [number, number];
  /** Per brow [left, right]: tilt (positive = inner end lower) and lift above the resting line (m). */
  tilt: [number, number];
  lift: [number, number];
  thick: number;
  mouth: Mouth;
}

const face = (eyes: [number, number], tilt: [number, number], lift: [number, number], thick: number, mouth: Mouth): Expression => ({ eyes, tilt, lift, thick, mouth });

export const FACES: Record<RoleId, Expression> = {
  dev: face([1, 1], [-0.2, -0.2], [0.01, 0.01], 0.018, 'flat'),
  qa: face([0.95, 0.8], [0.3, -0.25], [-0.008, 0.028], 0.02, 'smirk'),
  architect: face([0.85, 0.75], [-0.05, -0.05], [0, 0], 0.03, 'smile'),
  designer: face([1.2, 1.2], [-0.15, -0.15], [0.025, 0.025], 0.012, 'open'),
  devops: face([1, 0.55], [0.05, 0.05], [-0.012, -0.012], 0.024, 'flat'),
  pm: face([1.1, 1.05], [-0.1, -0.1], [0.015, 0.015], 0.016, 'smile'),
  security: face([1, 0.65], [0.4, 0.4], [-0.01, -0.01], 0.024, 'flat'),
  analyst: face([1.15, 1.15], [-0.25, -0.25], [0.02, 0.02], 0.015, 'open'),
  gavin: face([0.9, 0.85], [0.1, -0.15], [0.02, 0.03], 0.022, 'smirk'),
};

export function expressionOf(role: RoleId, state: AgentState): Expression {
  const base = FACES[role];
  switch (state) {
    case 'error':
      return { ...base, tilt: [-0.45, -0.45], lift: [0.012, 0.012], mouth: 'frown' };
    case 'waiting':
      return { ...base, lift: [base.lift[0], base.lift[1] + 0.025], mouth: 'flat' };
    case 'done':
      return { ...base, tilt: [-0.1, -0.1], lift: [0.025, 0.025], mouth: 'open' };
    default:
      return base;
  }
}
