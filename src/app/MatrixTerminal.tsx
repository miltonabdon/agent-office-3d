import { useEffect, useMemo, useRef, useState } from 'react';
import type { ActivityEntry } from '../../shared/protocol.ts';
import { useT } from '../i18n/index.ts';
import { useReducedMotion } from '../office/runtime.ts';
import { useOfficeStore } from '../state/store.ts';
import { activityText, formatClock } from './format.ts';
import { lookupMessage } from './messages.ts';
import { RAIN_GLYPHS, stepDrops, terminalLines, typedText } from './matrix.ts';

const FONT_PX = 12;
const RAIN_FPS = 14;
const GREEN = '#3dff7a';

/**
 * Matrix-style terminal: falling glyphs behind a live feed of the agent's latest actions
 * (tool starts, errors, state changes), newest line typing in at the bottom.
 * Shows tool names and states; real command lines appear only with the opt-in `shareCommands` (masked by the hook).
 * Static when animations are off or the user prefers reduced motion.
 */
export function MatrixTerminal({ recent }: { recent: readonly ActivityEntry[] }) {
  const t = useT();
  const animationsOn = useOfficeStore((s) => s.settings.animations);
  const reduced = useReducedMotion() || !animationsOn;
  const lines = useMemo(() => terminalLines(recent, (e) => activityText(t, lookupMessage, e as ActivityEntry), 9), [recent, t]);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || reduced) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    let w = 0;
    let h = 0;
    let drops: number[] = [];
    const resize = () => {
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = w;
      canvas.height = h;
      drops = Array.from({ length: Math.max(1, Math.floor(w / FONT_PX)) }, () => Math.floor(Math.random() * -20));
    };
    resize();
    const rows = () => Math.ceil(h / FONT_PX);
    const timer = window.setInterval(() => {
      if (document.hidden) return;
      ctx.fillStyle = 'rgba(2, 10, 5, 0.18)';
      ctx.fillRect(0, 0, w, h);
      ctx.font = `${FONT_PX}px "JetBrains Mono", monospace`;
      ctx.fillStyle = GREEN;
      drops.forEach((y, i) => {
        if (y >= 0) ctx.fillText(RAIN_GLYPHS[Math.floor(Math.random() * RAIN_GLYPHS.length)], i * FONT_PX, y * FONT_PX);
      });
      drops = stepDrops(drops, rows(), Math.random);
    }, 1000 / RAIN_FPS);
    return () => window.clearInterval(timer);
  }, [reduced]);

  const last = lines[lines.length - 1];
  const lastId = last?.id;
  const lastText = last?.text;
  const [typed, setTyped] = useState('');
  useEffect(() => {
    if (lastText === undefined) return;
    if (reduced) {
      setTyped(lastText);
      return;
    }
    const start = performance.now();
    const id = window.setInterval(() => {
      const next = typedText(lastText, performance.now() - start);
      setTyped(next);
      if (next.length >= lastText.length) window.clearInterval(id);
    }, 40);
    return () => window.clearInterval(id);
  }, [lastId, lastText, reduced]);

  return (
    <section aria-label={t('app.detail.terminal')} className="mt-5">
      <h3 className="mb-2 font-mono text-[10px] tracking-wide text-ink-400 uppercase">{t('app.detail.terminal')}</h3>
      <div className="relative overflow-hidden rounded border border-[#134d28] bg-[#020a05]">
        {!reduced && <canvas ref={canvasRef} aria-hidden="true" className="absolute inset-0 h-full w-full opacity-30" />}
        <ol className="relative min-h-[7rem] space-y-0.5 p-2 font-mono text-[11px] leading-snug" style={{ color: GREEN, textShadow: '0 0 6px rgba(61,255,122,0.55)' }}>
          {lines.length === 0 && <li className="opacity-70">{t('app.activity.empty')}</li>}
          {lines.map((l) => (
            <li key={l.id} className={l.prefix === '!' ? 'text-[#ff6b6b]' : undefined}>
              <span className="opacity-60">{formatClock(l.ts)} </span>
              <span>{l.prefix} </span>
              {l === last ? typed : l.text}
              {l === last && !reduced && <span className="ml-0.5 inline-block w-1.5 animate-pulse bg-current">&nbsp;</span>}
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
