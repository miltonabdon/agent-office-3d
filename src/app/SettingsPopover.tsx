import { useEffect, useRef, useState } from 'react';
import { useT } from '../i18n/index.ts';
import { SKIN_IDS, type SkinId } from '../office/skins.ts';
import { DEFAULT_SETTINGS, useOfficeStore, type Locale, type Quality } from '../state/store.ts';
import { useRestoreFocus } from './hooks.ts';
import { IconClose } from './icons.tsx';
import { ACHIEVEMENTS, metricValue } from '../state/achievements.ts';
import { useAchievementStore } from '../state/achievementStore.ts';
import { notificationPermission, requestNotificationPermission, type NotifyPermission } from './notifyWaiting.ts';
import { Kbd, Segmented, Switch } from './ui.tsx';

const SHORTCUTS: [string, string][] = [
  ['[', 'app.shortcuts.sidebar'],
  ['R', 'app.shortcuts.reset'],
  ['+ / −', 'app.shortcuts.zoom'],
  ['Q / E', 'app.shortcuts.rotate'],
  ['← ↑ → ↓', 'app.shortcuts.pan'],
  ['F', 'app.shortcuts.fullscreen'],
  ['Esc', 'app.shortcuts.escape'],
];

export function SettingsPopover({ onClose }: { onClose: () => void }) {
  const t = useT();
  const settings = useOfficeStore((s) => s.settings);
  const update = useOfficeStore((s) => s.updateSettings);
  const root = useRef<HTMLDivElement>(null);

  // Esc, outside click and Close give focus back to the settings button.
  useRestoreFocus(true);
  useEffect(() => {
    // Move focus into the dialog for keyboard users.
    root.current?.querySelector<HTMLElement>('button, input')?.focus();
  }, []);

  const row = 'flex items-center justify-between gap-3 py-2';
  const label = 'text-sm text-ink-200';

  return (
    <div
      ref={root}
      id="office-settings"
      role="dialog"
      aria-label={t('app.settings.title')}
      className="max-h-[calc(100dvh-5rem)] w-[min(20rem,calc(100vw-1rem))] overflow-y-auto rounded-lg border border-ink-700 bg-ink-900 p-4 shadow-2xl shadow-black/60"
    >
      <div className="mb-2 flex items-center justify-between">
        <h2 className="font-mono text-xs tracking-wide text-brand">&gt; {t('app.settings.title').toLowerCase()}</h2>
        <button
          type="button"
          onClick={onClose}
          aria-label={t('app.close')}
          className="rounded p-1 text-ink-300 hover:text-ink-100"
        >
          <IconClose size={14} />
        </button>
      </div>

      <div className="divide-y divide-ink-800">
        <div className={row}>
          <span className={label}>{t('app.settings.quality')}</span>
          <Segmented<Quality>
            size="sm"
            label={t('app.settings.quality')}
            value={settings.quality}
            onChange={(quality) => update({ quality })}
            options={[
              { value: 'low', label: t('app.settings.quality.low') },
              { value: 'medium', label: t('app.settings.quality.medium') },
              { value: 'high', label: t('app.settings.quality.high') },
            ]}
          />
        </div>

        <div className={row}>
          <label htmlFor="set-animations" className={label}>
            {t('app.settings.animations')}
          </label>
          <Switch id="set-animations" label={t('app.settings.animations')} checked={settings.animations} onChange={(animations) => update({ animations })} />
        </div>

        <div className="py-2">
          <div className="flex items-center justify-between gap-3">
            <label htmlFor="set-speed" className={label}>
              {t('app.settings.speed')}
            </label>
            <span className="font-mono text-xs text-ink-300">{Number(settings.animationSpeed.toFixed(2))}x</span>
          </div>
          <input
            id="set-speed"
            type="range"
            min={0.5}
            max={2}
            step={0.25}
            value={settings.animationSpeed}
            disabled={!settings.animations}
            onChange={(e) => update({ animationSpeed: Number(e.target.value) })}
            className="mt-2 w-full accent-brand disabled:opacity-40"
          />
          <div className="flex justify-between font-mono text-[10px] text-ink-400" aria-hidden="true">
            <span>0.5x</span>
            <span>1x</span>
            <span>2x</span>
          </div>
        </div>

        <div className={row}>
          <label htmlFor="set-labels" className={label}>
            {t('app.settings.labels')}
          </label>
          <Switch id="set-labels" label={t('app.settings.labels')} checked={settings.showLabels} onChange={(showLabels) => update({ showLabels })} />
        </div>

        <div className={row}>
          <label htmlFor="set-rotate" className={label}>
            {t('app.settings.autoRotate')}
          </label>
          <Switch id="set-rotate" label={t('app.settings.autoRotate')} checked={settings.autoRotate} onChange={(autoRotate) => update({ autoRotate })} />
        </div>

        <div className={row}>
          <label htmlFor="set-phrases" className={label}>
            {t('app.settings.phrases')}
          </label>
          <Switch id="set-phrases" label={t('app.settings.phrases')} checked={settings.phrases} onChange={(phrases) => update({ phrases })} />
        </div>

        <div className={row}>
          <label htmlFor="set-toasts" className={label}>
            {t('app.settings.toasts')}
          </label>
          <Switch id="set-toasts" label={t('app.settings.toasts')} checked={settings.achievementToasts} onChange={(achievementToasts) => update({ achievementToasts })} />
        </div>

        <div className={row}>
          <label htmlFor="set-anton" className={label}>
            {t('app.settings.sonOfAnton')}
          </label>
          <Switch id="set-anton" label={t('app.settings.sonOfAnton')} checked={settings.sonOfAnton} onChange={(sonOfAnton) => update({ sonOfAnton })} />
          <label htmlFor="set-quotes" className={label}>
            {t('app.settings.quotes')}
          </label>
          <Switch id="set-quotes" label={t('app.settings.quotes')} checked={settings.roleQuotes} onChange={(roleQuotes) => update({ roleQuotes })} />
        </div>

        <div className={row}>
          <div className="min-w-0">
            <label htmlFor="set-documentary" className={label}>
              {t('app.settings.documentary')}
            </label>
            <p className="mt-0.5 text-xs text-ink-400">{t('app.settings.documentary.hint')}</p>
          </div>
          <Switch id="set-documentary" label={t('app.settings.documentary')} checked={settings.documentary} onChange={(documentary) => update({ documentary })} />
        </div>

        <div className={row}>
          <div className="min-w-0">
            <label htmlFor="set-titlecard" className={label}>
              {t('app.settings.titleCard')}
            </label>
            <p className="mt-0.5 text-xs text-ink-400">{t('app.settings.titleCard.hint')}</p>
          </div>
          <Switch id="set-titlecard" label={t('app.settings.titleCard')} checked={settings.titleCard} onChange={(titleCard) => update({ titleCard })} />
        </div>

        <div className={row}>
          <div className="min-w-0">
            <label htmlFor="set-fx" className={label}>
              {t('app.settings.eventEffects')}
            </label>
            <p className="mt-0.5 text-xs text-ink-400">{t('app.settings.eventEffects.hint')}</p>
          </div>
          <Switch id="set-fx" label={t('app.settings.eventEffects')} checked={settings.eventEffects} onChange={(eventEffects) => update({ eventEffects })} />
        </div>

        <div className={row}>
          <div className="min-w-0">
            <label htmlFor="set-archetypes" className={label}>
              {t('app.settings.archetypes')}
            </label>
            <p className="mt-0.5 text-xs text-ink-400">{t('app.settings.archetypes.hint')}</p>
          </div>
          <Switch id="set-archetypes" label={t('app.settings.archetypes')} checked={settings.archetypes} onChange={(archetypes) => update({ archetypes })} />
        </div>

        <div className={row}>
          <div className="min-w-0">
            <label htmlFor="set-castnames" className={label}>
              {t('app.settings.castNames')}
            </label>
            <p className="mt-0.5 text-xs text-ink-400">{t('app.settings.castNames.hint')}</p>
          </div>
          <Switch id="set-castnames" label={t('app.settings.castNames')} checked={settings.castNames} onChange={(castNames) => update({ castNames })} />
        </div>

        <div className={row}>
          <span className={label}>{t('app.settings.map')}</span>
          <Segmented<'office' | 'house'>
            size="sm"
            label={t('app.settings.map')}
            value={settings.map}
            onChange={(map) => update({ map })}
            options={[
              { value: 'office', label: t('app.settings.map.office') },
              { value: 'house', label: t('app.settings.map.house') },
            ]}
          />
        </div>

        <div className={row}>
          <Switch id="set-fps" label={t('app.settings.showFps')} checked={settings.showFps} onChange={(showFps) => update({ showFps })} />
        </div>

        <div className={row}>
          <Switch id="set-caricatures" label={t('app.settings.caricatures')} checked={settings.caricatures} onChange={(caricatures) => update({ caricatures })} />
        </div>

        {settings.map === 'house' && (
          <div className={row}>
            <Switch id="set-readymodels" label={t('app.settings.readyModels')} checked={settings.readyModels} onChange={(readyModels) => update({ readyModels })} />
          </div>
        )}

        <div className={row}>
          <span className={label}>{t('app.settings.skin')}</span>
          <Segmented<SkinId>
            size="sm"
            label={t('app.settings.skin')}
            value={settings.skin}
            onChange={(skin) => update({ skin })}
            options={SKIN_IDS.map((id) => ({ value: id, label: t(`app.settings.skin.${id}`) }))}
          />
        </div>

        <NotifyRow />

        <div className={row}>
          <span className={label}>{t('app.language')}</span>
          <Segmented<Locale>
            size="sm"
            label={t('app.language')}
            value={settings.locale}
            onChange={(locale) => update({ locale })}
            options={[
              { value: 'en', label: 'EN', title: 'English' },
              { value: 'pt-BR', label: 'PT-BR', title: 'Português (BR)' },
            ]}
          />
        </div>

        <Achievements />

        <div className="py-2">
          <p className="mb-2 font-mono text-[10px] tracking-wide text-ink-400 uppercase">{t('app.shortcuts.title')}</p>
          <ul className="grid gap-1.5">
            {SHORTCUTS.map(([keys, key]) => (
              <li key={key} className="flex items-center justify-between gap-2 text-xs text-ink-300">
                <span>{t(key)}</span>
                <Kbd>{keys}</Kbd>
              </li>
            ))}
          </ul>
        </div>

        <div className="pt-3">
          <button
            type="button"
            onClick={() =>
              update({
                quality: DEFAULT_SETTINGS.quality,
                animations: DEFAULT_SETTINGS.animations,
                animationSpeed: DEFAULT_SETTINGS.animationSpeed,
                showLabels: DEFAULT_SETTINGS.showLabels,
                autoRotate: DEFAULT_SETTINGS.autoRotate,
              })
            }
            className="w-full rounded-md border border-ink-700 px-2 py-1.5 text-xs text-ink-300 hover:border-ink-500 hover:text-ink-100"
          >
            {t('app.settings.reset')}
          </button>
        </div>
      </div>
    </div>
  );
}

function Achievements() {
  const t = useT();
  const data = useAchievementStore((s) => s.data);
  return (
    <div className="py-2">
      <p className="mb-2 font-mono text-[10px] tracking-wide text-ink-400 uppercase">{t('app.ach.title')}</p>
      <ul className="grid gap-1.5">
        {ACHIEVEMENTS.map((a) => {
          const value = metricValue(data, a.metric);
          const done = value >= a.threshold;
          return (
            <li key={a.id} className={done ? 'text-xs text-ink-100' : 'text-xs text-ink-400'}>
              <div className="flex items-center justify-between gap-2">
                <span>
                  <span aria-hidden="true">{done ? '★ ' : '☆ '}</span>
                  {t(`app.ach.${a.id}`)}
                </span>
                <span className="font-mono text-[11px]">{done ? '✓' : t('app.ach.progress', { value: Math.min(value, a.threshold), goal: a.threshold })}</span>
              </div>
              <div className="text-[11px] text-ink-400">{t(`app.ach.${a.id}.desc`)}</div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** Opt-in notifications: permission is requested only from this click. */
function NotifyRow() {
  const t = useT();
  const enabled = useOfficeStore((s) => s.settings.notifyWaiting);
  const update = useOfficeStore((s) => s.updateSettings);
  const [perm, setPerm] = useState<NotifyPermission>(notificationPermission);
  const onChange = async (on: boolean) => {
    if (!on) return update({ notifyWaiting: false });
    let p = notificationPermission();
    if (p === 'default') p = await requestNotificationPermission();
    setPerm(p);
    update({ notifyWaiting: p === 'granted' });
  };
  const hint = perm === 'unsupported' ? t('app.settings.notify.unsupported') : perm === 'denied' ? t('app.settings.notify.denied') : null;
  return (
    <div className="py-2">
      <div className="flex items-center justify-between gap-3">
        <label htmlFor="set-notify" className="text-sm text-ink-200">
          {t('app.settings.notify')}
        </label>
        <Switch id="set-notify" label={t('app.settings.notify')} checked={enabled && perm === 'granted'} onChange={(v) => void onChange(v)} />
      </div>
      {hint && <p className="mt-1 text-[11px] text-ink-400">{hint}</p>}
    </div>
  );
}
