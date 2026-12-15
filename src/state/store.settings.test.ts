// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, sanitizeSettings } from './store.ts';

describe('sanitizeSettings: archetypes', () => {
  it('defaults to true', () => {
    expect(DEFAULT_SETTINGS.archetypes).toBe(true);
  });

  it('keeps a valid persisted value', () => {
    expect(sanitizeSettings({ archetypes: false }, DEFAULT_SETTINGS).archetypes).toBe(false);
    expect(sanitizeSettings({ archetypes: true }, DEFAULT_SETTINGS).archetypes).toBe(true);
  });

  it('falls back to the default (true) on an invalid type', () => {
    for (const bad of ['false', 0, 1, null, {}, []]) {
      expect(sanitizeSettings({ archetypes: bad }, DEFAULT_SETTINGS).archetypes).toBe(true);
    }
  });

  it('turns on for old storage without the field', () => {
    const legacy = { quality: 'low', animations: false, locale: 'pt-BR' };
    const out = sanitizeSettings(legacy, DEFAULT_SETTINGS);
    expect(out.archetypes).toBe(true);
    expect(out.quality).toBe('low');
  });
});
