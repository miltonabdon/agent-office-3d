import { lazy, Suspense, useCallback, useId, useMemo, useState } from 'react';
import { useLocale, useT } from '../i18n/index.ts';
import { slotOf } from '../office/characters/cast/variants.ts';
import { portraitSpec, signatureQuote } from '../office/characters/portrait.ts';
import { detectWebGL } from '../office/webgl.ts';
import { ROLES, type RoleId } from '../state/roles.ts';
import { castNameFor } from '../state/castNames.ts';
import { useOfficeStore } from '../state/store.ts';

const CastPortrait = lazy(() => import('./CastPortrait.tsx'));

const FRAME = 'h-[132px] w-[104px] shrink-0 overflow-hidden rounded-md border border-ink-700 bg-ink-900';

/** Flat head-and-shoulders icon in the role color: shown while the 3D chunk loads and when WebGL is unavailable. */
function PortraitFallback({ color, text }: { color: string; text?: string }) {
  return (
    <div className={`${FRAME} flex flex-col items-center justify-center gap-1.5 px-1 text-center`}>
      <svg viewBox="0 0 48 48" className="h-12 w-12" aria-hidden="true">
        <circle cx="24" cy="17" r="9" fill={color} opacity="0.85" />
        <path d="M6 44c0-10 8-16 18-16s18 6 18 16z" fill={color} opacity="0.55" />
      </svg>
      {text && <span className="text-[10px] leading-tight text-ink-400">{text}</span>}
    </div>
  );
}

/**
 * "Cast card" in the agent editor: a slowly turning 3D portrait of the character the selected role will wear
 * (the archetype when that setting is on, the agent's own random look otherwise) plus the role's signature line.
 * Updates live as the role select changes. Purely presentational: it never takes keyboard focus.
 */
export function CastCard({ agentKey, roleId, color }: { agentKey: string; roleId: RoleId; color: string }) {
  const t = useT();
  const locale = useLocale();
  const uid = useId();
  const archetypes = useOfficeStore((s) => s.settings.archetypes);
  const agentName = useOfficeStore((s) => s.agents[agentKey]?.name);
  const slot = slotOf(agentKey);
  const castName = castNameFor(roleId, useOfficeStore((s) => s.settings.castNames));
  const spec = useMemo(() => portraitSpec(agentKey, roleId, archetypes, castName ?? agentName, slot), [agentKey, roleId, archetypes, castName, agentName, slot]);
  const [webgl, setWebgl] = useState(() => detectWebGL());
  const onUnavailable = useCallback(() => setWebgl(false), []);

  const roleLabel = t(`role.${roleId}`);
  const archetype = spec.archetype ? t(`app.cast.archetype.${roleId}`) : null;
  const label = archetype ? t('app.cast.portraitLabel', { role: roleLabel, archetype }) : t('app.cast.portraitLabelPlain', { role: roleLabel });
  const quote = signatureQuote(locale, roleId);
  const accent = ROLES[roleId].color;

  return (
    <figure aria-labelledby={`${uid}-cap`} className="flex gap-3 rounded-lg border border-ink-800 bg-ink-950/60 p-2">
      {webgl ? (
        <div className={FRAME}>
          <Suspense fallback={<PortraitFallback color={accent} />}>
            <CastPortrait spec={spec} color={color} label={label} onUnavailable={onUnavailable} />
          </Suspense>
        </div>
      ) : (
        <div role="img" aria-label={label}>
          <PortraitFallback color={accent} text={t('app.cast.noWebgl')} />
        </div>
      )}
      <figcaption id={`${uid}-cap`} className="flex min-w-0 flex-1 flex-col justify-center gap-1">
        <span className="text-[10px] font-medium uppercase tracking-wide text-ink-500">{t('app.cast.title')}</span>
        <span className="text-sm font-medium text-ink-100">
          {castName ? `${castName} · ${roleLabel}` : roleLabel}
          {archetype && <span className="ml-1.5 text-[11px] font-normal text-ink-400">· {archetype}</span>}
        </span>
        <q className="text-[12px] italic leading-snug text-ink-300">{quote}</q>
      </figcaption>
    </figure>
  );
}
