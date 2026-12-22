import { useEffect, useRef, useState } from 'react';
import { Html } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import type * as THREE from 'three';
import type { AgentSnapshot, AgentState } from '../../../shared/protocol.ts';
import { useT } from '../../i18n/index.ts';
import { useIdentity } from '../../app/identity.ts';
import { useOfficeStore } from '../../state/store.ts';
import { castNameFor } from '../../state/castNames.ts';
import type { AgentSim } from './crowd.ts';
import { ANTON_DURATION_MS, pickAntonLine, shouldTriggerAnton } from './anton.ts';
import { hashIsDemo, parseDebugScene } from '../../data/debug.ts';
import { useLabelLayout, type LabelEntry } from './labelLayout.ts';

const STATE_TEXT: Record<AgentState, string> = {
  available: 'text-state-available',
  working: 'text-state-working',
  waiting: 'text-state-waiting',
  done: 'text-state-done',
  error: 'text-state-error',
  disconnected: 'text-state-disconnected',
  unknown: 'text-state-unknown',
};

const STATE_DOT: Record<AgentState, string> = {
  available: 'bg-state-available',
  working: 'bg-state-working',
  waiting: 'bg-state-waiting',
  done: 'bg-state-done',
  error: 'bg-state-error',
  disconnected: 'bg-state-disconnected',
  unknown: 'bg-state-unknown',
};

const COMPACT_Z: [number, number] = [30, 10];
const EXPANDED_Z: [number, number] = [40, 31];

/** States that need the user's attention keep their text even in the compact tag. */
const LOUD_STATES: ReadonlySet<AgentState> = new Set(['waiting', 'error']);

interface Props {
  agent: AgentSnapshot;
  sim: AgentSim<AgentSnapshot>;
  selected: boolean;
  hovered: boolean;
  /** Anchor height above the floor (character root space). */
  y: number;
}

/**
 * Floating HTML name tag above a character.
 *  - compact (default): color dot, name and a state dot — several agents at one desk cluster
 *    stay readable; waiting/error also keep their state text (they need attention);
 *  - expanded (selected or hovered): name · state text · current tool.
 * Position/scale/opacity are driven by the shared LabelLayout (overlap-free stacking).
 */
export function AgentLabel({ agent, sim, selected, hovered, y }: Props) {
  const t = useT();
  const identity = useIdentity(agent);
  const layout = useLabelLayout();
  const anchor = useRef<THREE.Group>(null);
  const inner = useRef<HTMLDivElement>(null);
  const entry = useRef<LabelEntry | null>(null);
  const dirty = useRef(true);

  // Son of Anton gag: opt-in setting (or the demo debug scene); short, DOM-only, never affects layout.
  const antonSetting = useOfficeStore((st) => st.settings.sonOfAnton);
  const locale = useOfficeStore((st) => st.settings.locale);
  const antonOn = antonSetting || parseDebugScene(window.location.hash, hashIsDemo(window.location.hash) ? 'demo' : 'live') === 'anton';
  const prevState = useRef<AgentState | undefined>(undefined);
  const [antonUntil, setAntonUntil] = useState(0);
  useEffect(() => {
    const trigger = shouldTriggerAnton(prevState.current, agent.state, antonOn);
    prevState.current = agent.state;
    if (!trigger) return;
    setAntonUntil(Date.now() + ANTON_DURATION_MS);
    const id = setTimeout(() => setAntonUntil(0), ANTON_DURATION_MS);
    return () => clearTimeout(id);
  }, [agent.state, antonOn]);
  const antonShown = antonOn && antonUntil > 0 && agent.state === 'error';

  const expanded = selected || hovered;
  const showState = expanded || LOUD_STATES.has(agent.state);
  const showTool = expanded && agent.state === 'working' && !!agent.currentTool;
  const name = agent.name.length > 22 ? `${agent.name.slice(0, 21)}…` : agent.name;
  const stateText = t(`state.${agent.state}`);
  const castName = castNameFor(identity.roleId, useOfficeStore((st) => st.settings.castNames));
  const roleText = expanded ? (castName ? `${castName} · ${identity.label}` : identity.label) : identity.short;

  // Content changed → re-measure on the next frame.
  useEffect(() => {
    dirty.current = true;
  }, [name, stateText, showState, showTool, agent.currentTool, selected, roleText]);

  useEffect(
    () => () => {
      if (entry.current && layout) layout.unregister(entry.current);
      entry.current = null;
    },
    [layout],
  );

  // Register lazily: Html renders its children in a separate root, so the element may appear a frame later.
  useFrame(() => {
    const el = inner.current;
    const a = anchor.current;
    if (!el || !a || !layout) return;
    if (!entry.current) {
      entry.current = layout.register({
        key: agent.key,
        anchor: a,
        el,
        w: el.offsetWidth,
        h: el.offsetHeight,
        opacity: () => sim.fade * (sim.state === 'disconnected' || sim.leaving ? 1.3 : 1),
      });
      dirty.current = false;
    } else if (dirty.current) {
      entry.current.w = el.offsetWidth;
      entry.current.h = el.offsetHeight;
      dirty.current = false;
    }
  });

  return (
    <group ref={anchor} position={[0, y, 0]}>
      {/* Expanded (hovered/selected) tags render above the compact ones. */}
      <Html zIndexRange={expanded ? EXPANDED_Z : COMPACT_Z} pointerEvents="none">
        <div style={{ transform: 'translate(-50%, -100%)' }}>
          <div ref={inner} style={{ transformOrigin: '50% 100%' }} className="relative flex flex-col items-center">
            {antonShown && (
              <div
                role="status"
                className="anton-bubble pointer-events-none absolute bottom-full left-1/2 mb-1 w-max max-w-56 -translate-x-1/2 rounded-lg border border-state-error/70 bg-ink-900/95 px-2 py-1 text-center font-mono text-[10px] leading-tight text-state-error shadow-lg shadow-black/50"
              >
                {pickAntonLine(locale, agent.key)}
              </div>
            )}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                useOfficeStore.getState().select(agent.key);
              }}
              onPointerEnter={() => useOfficeStore.getState().hover(agent.key)}
              onPointerLeave={() => {
                const st = useOfficeStore.getState();
                if (st.hoveredKey === agent.key) st.hover(null);
              }}
              className={`pointer-events-auto flex cursor-pointer select-none items-center gap-1.5 whitespace-nowrap rounded-full border bg-ink-900/85 px-2.5 py-1 font-sans text-[11px] leading-none text-ink-100 shadow-lg shadow-black/40 backdrop-blur-sm transition-colors ${
                selected ? 'border-brand/80 ring-1 ring-brand/40' : hovered ? 'border-white/30' : 'border-white/10'
              }`}
              aria-label={`${agent.name} (${identity.label}) — ${stateText}`}
            >
              <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: agent.color, boxShadow: `0 0 6px ${agent.color}` }} />
              <span className="font-medium">{name}</span>
              <span
                className="max-w-28 truncate rounded px-1 py-0.5 text-[9px] font-bold uppercase leading-none tracking-wide"
                style={{ color: identity.def.color, backgroundColor: `${identity.def.color}22`, boxShadow: `inset 0 0 0 1px ${identity.def.color}55` }}
              >
                {roleText}
              </span>
              {showState ? (
                <span className={`font-medium ${STATE_TEXT[agent.state]}`}>· {stateText}</span>
              ) : (
                <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${STATE_DOT[agent.state]}`} title={stateText} />
              )}
              {showTool && <span className="max-w-30 truncate font-mono text-[10px] text-ink-300">{agent.currentTool}</span>}
            </button>
            <span className="-mt-px h-1.5 w-px bg-white/25" />
          </div>
        </div>
      </Html>
    </group>
  );
}
