/**
 * Documentary mode (opt-in): cinematic letterbox bars plus a short narrator caption while an agent is
 * followed or selected. Pure DOM overlay (no 3D work); the bars slide in unless `prefers-reduced-motion`.
 * The caption is a polite live region and never takes focus; everything is pointer-transparent.
 */
import { useT } from '../i18n/index.ts';
import { useReducedMotion } from '../office/runtime.ts';
import { pickCaption } from '../state/documentary.ts';
import { roleIdOf, useOfficeStore } from '../state/store.ts';
import { cx } from './ui.tsx';

export function DocumentaryOverlay() {
  const t = useT();
  const reduced = useReducedMotion();
  const locale = useOfficeStore((s) => s.settings.locale);
  const enabled = useOfficeStore((s) => s.settings.documentary);
  const key = useOfficeStore((s) => {
    const k = s.followKey ?? s.selectedKey;
    return k && s.agents[k] ? k : null;
  });
  const state = useOfficeStore((s) => (key ? s.agents[key]?.state : undefined));
  const role = useOfficeStore((s) => (key ? roleIdOf(s, key) : null));

  if (!enabled) return null;
  const active = !!key && !!state && !!role;
  const caption = active ? pickCaption(locale, { key, role, state }) : '';
  const bar = cx('absolute inset-x-0 bg-black', !reduced && 'transition-[height] duration-500 ease-out');

  return (
    <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden" data-testid="documentary-overlay">
      <div className={cx(bar, 'top-0')} style={{ height: active ? '9%' : 0 }} aria-hidden="true" />
      <div className={cx(bar, 'bottom-0 flex items-center justify-center px-4')} style={{ height: active ? '12%' : 0 }}>
        <p
          role="status"
          aria-live="polite"
          aria-label={active ? t('app.documentary.region') : undefined}
          className="max-w-3xl text-center font-serif text-sm text-ink-100 italic sm:text-base"
        >
          {caption}
        </p>
      </div>
    </div>
  );
}
