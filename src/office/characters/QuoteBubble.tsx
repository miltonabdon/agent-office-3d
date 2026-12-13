import { useEffect, useState } from 'react';
import { Html } from '@react-three/drei';
import { quoteBus } from './quoteBus.ts';

interface Props {
  agentKey: string;
  /** Anchor height above the floor (same as the name tag). */
  y: number;
}

/** Short speech bubble above the name tag, driven by the quote director through `quoteBus`. */
export function QuoteBubble({ agentKey, y }: Props) {
  const [text, setText] = useState<string | null>(null);
  useEffect(() => quoteBus.subscribe(agentKey, setText), [agentKey]);
  if (!text) return null;
  return (
    <group position={[0, y, 0]}>
      <Html zIndexRange={[50, 41]} pointerEvents="none">
        <div style={{ transform: 'translate(-50%, calc(-100% - 36px))' }} role="status">
          <div className="flex w-max max-w-52 flex-col items-center">
            <span className="rounded-xl border border-white/20 bg-white/95 px-2.5 py-1.5 text-center font-sans text-[11px] italic leading-snug text-ink-900 shadow-lg shadow-black/40">
              {text}
            </span>
            <span className="-mt-px h-0 w-0 border-x-[5px] border-t-[6px] border-x-transparent border-t-white/95" />
          </div>
        </div>
      </Html>
    </group>
  );
}
