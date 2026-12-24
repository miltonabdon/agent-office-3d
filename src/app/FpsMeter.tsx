/** Frame rate readout at the top centre of the office. */
import { useT } from '../i18n/index.ts';
import { FPS_FOCUSED } from '../office/frameRate.ts';
import { useFpsStore } from '../office/fpsMeter.ts';
import { useOfficeStore } from '../state/store.ts';
import { cx } from './ui.tsx';

export function FpsMeter() {
  const t = useT();
  const on = useOfficeStore((s) => s.settings.showFps);
  const sample = useFpsStore((s) => s.sample);
  if (!on || !sample) return null;
  const { fps, ms, target } = sample;
  return (
    <div
      className={cx(
        'pointer-events-none absolute top-3 left-1/2 z-10 -translate-x-1/2 rounded border bg-ink-950/80 px-2 py-0.5 font-mono text-[11px] whitespace-nowrap tabular-nums',
        fps >= target * 0.9 ? 'border-ink-100/30 text-ink-100' : fps >= target * 0.7 ? 'border-state-waiting/60 text-state-waiting' : 'border-state-error/60 text-state-error',
      )}
      title={t('app.fps.title')}
    >
      {fps}/{target} FPS · {ms} ms
      {target < FPS_FOCUSED && <span> · {t('app.fps.unfocused')}</span>}
    </div>
  );
}
