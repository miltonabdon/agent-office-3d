import { describe, expect, it } from 'vitest';
import { shouldShowTitleCard, titleCardShown, TITLE_CARD_MS, TITLE_CARD_TEXT } from './titleCard.ts';

const ok = { enabled: true, reducedMotion: false, debugScene: false, alreadyShown: false };

describe('title card gating', () => {
  it('shows only when every condition holds', () => {
    expect(shouldShowTitleCard(ok)).toBe(true);
    expect(shouldShowTitleCard({ ...ok, enabled: false })).toBe(false);
    expect(shouldShowTitleCard({ ...ok, reducedMotion: true })).toBe(false);
    expect(shouldShowTitleCard({ ...ok, debugScene: true })).toBe(false);
    expect(shouldShowTitleCard({ ...ok, alreadyShown: true })).toBe(false);
  });

  it('remembers it was shown for the page load', () => {
    titleCardShown.reset();
    expect(titleCardShown.get()).toBe(false);
    titleCardShown.mark();
    expect(titleCardShown.get()).toBe(true);
    titleCardShown.reset();
  });

  it('has original text in both locales and a ~4 s timer', () => {
    expect(TITLE_CARD_MS).toBe(4000);
    expect(TITLE_CARD_TEXT.en.subtitle).toBe('a parody');
    expect(TITLE_CARD_TEXT['pt-BR'].subtitle).toBe('uma paródia');
  });
});
