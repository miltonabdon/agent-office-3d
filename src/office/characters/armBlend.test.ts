import { describe, expect, it } from 'vitest';
import { armBlend, typingWeight, type ArmBlend, type ArmInput } from './armBlend.ts';

const STEP = 4 / 60;
const run = (from: ArmBlend, input: ArmInput, frames = 30) => {
  const out: ArmBlend[] = [from];
  for (let i = 0; i < frames; i++) out.push(armBlend(out[out.length - 1], input, STEP));
  return out;
};
const sip: ArmInput = { phase: 'idle', walk: 0, holding: true, typing: false };

describe('armBlend', () => {
  it('raises the held pose only once the agent has arrived', () => {
    for (const phase of ['walking', 'settling', 'rising', 'entering', 'exiting'] as const) {
      expect(armBlend({ hold: 0, typing: 0 }, { ...sip, phase }, STEP).hold).toBe(0);
    }
    expect(run({ hold: 0, typing: 0 }, sip).at(-1)!.hold).toBe(1);
  });

  it('eases the old pose out when the activity ends', () => {
    const frames = run({ hold: 1, typing: 0 }, { ...sip, holding: false });
    expect(frames[1].hold).toBeCloseTo(1 - STEP);
    expect(frames.at(-1)!.hold).toBe(0);
  });

  it('crossfades from a held pose into typing without adding the two or jumping', () => {
    const frames = run({ hold: 1, typing: 0 }, { phase: 'idle', walk: 0, holding: false, typing: true });
    for (const [i, f] of frames.entries()) {
      expect(f.hold + typingWeight(f)).toBeLessThanOrEqual(1 + 1e-9);
      if (i > 0) expect(Math.abs(typingWeight(f) - typingWeight(frames[i - 1]))).toBeLessThanOrEqual(2 * STEP + 1e-9);
    }
    expect(typingWeight(frames.at(-1)!)).toBe(1);
  });

  it('does not show a previous typing activity while sitting down somewhere else', () => {
    expect(armBlend({ hold: 0, typing: 0 }, { phase: 'settling', walk: 0, holding: false, typing: true }, STEP).typing).toBe(0);
  });

  it('keeps the typing pose while standing up from the desk', () => {
    expect(armBlend({ hold: 0, typing: 1 }, { phase: 'rising', walk: 0, holding: false, typing: true }, STEP).typing).toBe(1);
  });
});
