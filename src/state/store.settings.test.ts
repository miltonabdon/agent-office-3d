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

describe('sanitizeSettings: documentary, titleCard and eventEffects (opt-in)', () => {
  for (const k of ['documentary', 'titleCard', 'eventEffects'] as const) {
    it(`${k} defaults to false`, () => {
      expect(DEFAULT_SETTINGS[k]).toBe(false);
    });
    it(`${k} keeps a valid persisted value`, () => {
      expect(sanitizeSettings({ [k]: true }, DEFAULT_SETTINGS)[k]).toBe(true);
      expect(sanitizeSettings({ [k]: false }, DEFAULT_SETTINGS)[k]).toBe(false);
    });
    it(`${k} falls back to false on corrupted values and missing field`, () => {
      for (const bad of ['true', 1, 0, null, {}, []]) expect(sanitizeSettings({ [k]: bad }, DEFAULT_SETTINGS)[k]).toBe(false);
      expect(sanitizeSettings({ quality: 'low' }, DEFAULT_SETTINGS)[k]).toBe(false);
    });
  }
});

describe('sanitizeSettings: skin', () => {
  it('defaults to pied-piper', () => {
    expect(DEFAULT_SETTINGS.skin).toBe('pied-piper');
  });
  it('keeps every valid persisted skin', () => {
    for (const skin of ['default', 'pied-piper', 'hooli', 'raviga']) expect(sanitizeSettings({ skin }, DEFAULT_SETTINGS).skin).toBe(skin);
  });
  it('falls back to the plain skin on corrupted values and to the default on a missing field', () => {
    for (const bad of ['nope', '', 'HOOLI', 1, 0, true, null, {}, [], ['hooli']]) expect(sanitizeSettings({ skin: bad }, DEFAULT_SETTINGS).skin).toBe('default');
    expect(sanitizeSettings({ quality: 'low' }, DEFAULT_SETTINGS).skin).toBe('pied-piper');
  });
});

describe('sanitizeSettings: castNames', () => {
  it('is off by default and accepts booleans only', () => {
    expect(DEFAULT_SETTINGS.castNames).toBe(false);
    expect(sanitizeSettings({ castNames: true }, DEFAULT_SETTINGS).castNames).toBe(true);
    expect(sanitizeSettings({ castNames: 'yes' }, DEFAULT_SETTINGS).castNames).toBe(false);
  });
});
