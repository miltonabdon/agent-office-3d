import { describe, expect, it } from 'vitest';
import { stepDrops, terminalLines, typedText } from './matrix.ts';

const e = (id: string, kind: string, level: 'info' | 'error' | 'warning' | 'success' = 'info') => ({ id, ts: Number(id), kind: kind as never, level });

describe('terminalLines', () => {
  it('returns oldest first and prefixes by kind/level', () => {
    const lines = terminalLines([e('3', 'tool.start'), e('2', 'tool.error', 'error'), e('1', 'session.start')], (x) => `k${x.id}`);
    expect(lines.map((l) => l.id)).toEqual(['1', '2', '3']);
    expect(lines.map((l) => l.prefix)).toEqual(['>', '!', '$']);
  });
  it('caps the number of lines and tolerates empty input', () => {
    expect(terminalLines([], () => '')).toEqual([]);
    expect(terminalLines([e('1', 'a'), e('2', 'a'), e('3', 'a')], () => 'x', 2)).toHaveLength(2);
    expect(terminalLines([e('1', 'a')], () => 'x', 0)).toEqual([]);
  });
});

describe('terminalLines: shared commands', () => {
  it('shows the command text when the entry carries one, the rendered text otherwise', () => {
    const lines = terminalLines(
      [{ ...e('2', 'tool.start'), params: { tool: 'Bash', command: 'npm test' } }, { ...e('1', 'tool.start'), params: { tool: 'Read' } }],
      () => 'Using Read',
    );
    expect(lines.map((l) => l.text)).toEqual(['Using Read', 'npm test']);
    expect(lines[1].prefix).toBe('$');
  });
});

describe('stepDrops', () => {
  it('moves drops down and restarts a fallen drop only on a low roll', () => {
    expect(stepDrops([0, 5], 10, () => 0)).toEqual([1, 6]);
    expect(stepDrops([11], 10, () => 0.99)).toEqual([0]);
    expect(stepDrops([11], 10, () => 0.1)).toEqual([11]);
  });
});

describe('typedText', () => {
  it('reveals progressively, fully when reduced', () => {
    expect(typedText('hello', 0)).toBe('');
    expect(typedText('hello', 50)).toBe('hel');
    expect(typedText('hello', 5000)).toBe('hello');
    expect(typedText('hello', 0, 60, true)).toBe('hello');
  });
});
