/**
 * Title-card opening (opt-in): full-screen series-style title shown at most once per page load.
 * Skippable by click / Escape / any key, auto-dismisses after ~4 s, never shown with reduced motion,
 * in debug scenes, or when the setting is off. Original text only (no logos/assets).
 */
import { useEffect, useState } from 'react';
import { parseDebugScene } from '../data/debug.ts';
import { useReducedMotion } from '../office/runtime.ts';
import { useOfficeStore, type DataMode } from '../state/store.ts';
import { shouldShowTitleCard, titleCardShown, TITLE_CARD_MS, TITLE_CARD_TEXT } from '../state/titleCard.ts';

export function TitleCard({ mode }: { mode: DataMode }) {
  const enabled = useOfficeStore((s) => s.settings.titleCard);
  const locale = useOfficeStore((s) => s.settings.locale);
  const reduced = useReducedMotion();
  const [visible, setVisible] = useState(() =>
    shouldShowTitleCard({ enabled, reducedMotion: reduced, debugScene: parseDebugScene(window.location.hash, mode) !== null, alreadyShown: titleCardShown.get() }),
  );

  useEffect(() => {
    if (!visible) return;
    titleCardShown.mark();
    const done = () => setVisible(false);
    const id = setTimeout(done, TITLE_CARD_MS);
    window.addEventListener('keydown', done);
    return () => {
      clearTimeout(id);
      window.removeEventListener('keydown', done);
    };
  }, [visible]);

  if (!visible) return null;
  const text = TITLE_CARD_TEXT[locale] ?? TITLE_CARD_TEXT.en;
  return (
    <div
      role="presentation"
      onClick={() => setVisible(false)}
      className="fixed inset-0 z-[60] flex cursor-pointer flex-col items-center justify-center bg-black text-center"
      data-testid="title-card"
    >
      <p role="status" className="sr-only">
        {text.title} — {text.subtitle}
      </p>
      <h1 aria-hidden="true" className="font-serif text-5xl tracking-[0.2em] text-ink-100 uppercase sm:text-7xl">
        {text.title}
      </h1>
      <p aria-hidden="true" className="mt-3 font-serif text-lg text-ink-300 italic">
        {text.subtitle}
      </p>
      <p aria-hidden="true" className="absolute bottom-6 font-mono text-xs text-ink-500">
        {text.skip}
      </p>
    </div>
  );
}
