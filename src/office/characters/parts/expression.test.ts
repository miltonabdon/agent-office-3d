import { describe, expect, it } from 'vitest';
import { ROLE_IDS } from '../../../state/roles.ts';
import { expressionOf, FACES } from './expression.ts';

describe('expressionOf', () => {
  it('gives every role its own resting face', () => {
    const faces = ROLE_IDS.map((r) => JSON.stringify(FACES[r]));
    expect(new Set(faces).size).toBe(ROLE_IDS.length);
  });

  it('frowns on error, flattens while waiting and beams when done, keeping the role eyes', () => {
    expect(expressionOf('designer', 'error').mouth).toBe('frown');
    expect(expressionOf('designer', 'waiting').mouth).toBe('flat');
    expect(expressionOf('security', 'done').mouth).toBe('open');
    expect(expressionOf('security', 'error').eyes).toEqual(FACES.security.eyes);
    expect(expressionOf('qa', 'working')).toEqual(FACES.qa);
  });
});
