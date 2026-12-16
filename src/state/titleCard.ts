/**
 * Title-card opening (opt-in parody): a short, skippable "series title" shown once when the office loads.
 * Original text only; no logos or assets. Pure logic here, the overlay lives in `src/app/TitleCard.tsx`.
 */
export type TitleLocale = 'en' | 'pt-BR';

/** Auto-dismiss delay (ms). */
export const TITLE_CARD_MS = 4000;

export const TITLE_CARD_TEXT: Record<TitleLocale, { title: string; subtitle: string; skip: string }> = {
  en: { title: 'Pied Piper', subtitle: 'a parody', skip: 'Press any key or click to skip' },
  'pt-BR': { title: 'Pied Piper', subtitle: 'uma paródia', skip: 'Pressione qualquer tecla ou clique para pular' },
};

export interface TitleCardContext {
  enabled: boolean;
  reducedMotion: boolean;
  /** A `#/office?...&debug=<scene>` scene is active. */
  debugScene: boolean;
  alreadyShown: boolean;
}

/** Shown only when opted in, motion is allowed, not in a debug scene and not yet shown this page load. */
export function shouldShowTitleCard(ctx: TitleCardContext): boolean {
  return ctx.enabled && !ctx.reducedMotion && !ctx.debugScene && !ctx.alreadyShown;
}

let shownThisLoad = false;
/** Module-level flag: survives remounts, resets with a page reload. */
export const titleCardShown = {
  get: () => shownThisLoad,
  mark: () => {
    shownThisLoad = true;
  },
  reset: () => {
    shownThisLoad = false;
  },
};
