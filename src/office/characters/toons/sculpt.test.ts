import { describe, expect, it } from 'vitest';
import { TOONS } from './roster.ts';
import { sculptArm, sculptEye, sculptHead, sculptLeg, sculptTorso, type Sculpted } from './sculpt.ts';

const triangles = (parts: Sculpted) => parts.reduce((n, [, g]) => n + (g.index ? g.index.count : g.attributes.position.count) / 3, 0);

describe('sculpted figures', () => {
  // Every figure is drawn twice (screen and shadow map), so a heavy detail costs frames.
  it.each(TOONS)('$id stays within the triangle budget', (toon) => {
    const total =
      triangles(sculptHead(toon)) + 2 * triangles(sculptEye()) + triangles(sculptTorso(toon)) +
      triangles(sculptArm(toon, 1)) + triangles(sculptArm(toon, -1)) + 2 * triangles(sculptLeg());
    expect(total).toBeLessThan(60_000);
  });
});
