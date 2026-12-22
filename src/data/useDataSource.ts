/**
 * Connects the global store to a data source:
 *  - 'live': WebSocket to the local Agent Office service (see live.ts)
 *  - 'demo': in-browser simulator (see demo.ts). Never touches the network.
 * Switching mode clears all agents/activity first so the two never mix.
 */
import { useEffect } from 'react';
import { useOfficeStore, type DataMode } from '../state/store.ts';
import { debugAgents, parseArchetypesOverride, parseCastState, parseDebugScene, parseMapOverride, parseSkinOverride } from './debug.ts';
import { DemoSimulator } from './demo.ts';
import { LiveConnection, liveSocketUrl, setActiveConnection } from './live.ts';

export { liveControls } from './live.ts';

export function useDataSource(mode: DataMode): void {
  useEffect(() => {
    const store = useOfficeStore.getState();
    store.clearAll();
    store.setConnection({
      mode,
      status: 'idle',
      attempts: 0,
      nextRetryAt: undefined,
      lastMessageAt: undefined,
      serverVersion: undefined,
      providers: [],
    });

    if (mode === 'demo') {
      const sim = new DemoSimulator({ sink: store });
      store.setConnection({ status: 'open', providers: ['demo'], lastMessageAt: Date.now() });
      const scene = parseDebugScene(window.location.hash, mode);
      // The `props` and `cast` debug scenes are deliberately simulator-free: nothing wanders into frame.
      if (scene !== 'props' && scene !== 'cast') sim.start();
      // `cast&archetypes=0|1`: scene-only override of the setting, set without persisting and restored on cleanup.
      const archetypes = parseArchetypesOverride(window.location.hash, mode);
      const prevArchetypes = useOfficeStore.getState().settings.archetypes;
      if (archetypes !== null) useOfficeStore.setState((s) => ({ settings: { ...s.settings, archetypes } }));
      // `skin=<id>`: same treatment, a preview that never reaches localStorage.
      const skin = parseSkinOverride(window.location.hash, mode);
      const prevSkin = useOfficeStore.getState().settings.skin;
      if (skin !== null) useOfficeStore.setState((s) => ({ settings: { ...s.settings, skin } }));
      // `map=house`: same again.
      const map = parseMapOverride(window.location.hash, mode);
      const prevMap = useOfficeStore.getState().settings.map;
      if (map !== null) useOfficeStore.setState((s) => ({ settings: { ...s.settings, map } }));
      if (scene) for (const a of debugAgents(scene, Date.now(), parseCastState(window.location.hash, mode))) store.upsertAgent(a);
      return () => {
        if (archetypes !== null) useOfficeStore.setState((s) => ({ settings: { ...s.settings, archetypes: prevArchetypes } }));
        if (skin !== null) useOfficeStore.setState((s) => ({ settings: { ...s.settings, skin: prevSkin } }));
        if (map !== null) useOfficeStore.setState((s) => ({ settings: { ...s.settings, map: prevMap } }));
        sim.dispose();
        useOfficeStore.getState().clearAll();
      };
    }

    const conn = new LiveConnection({ url: liveSocketUrl(), sink: store });
    setActiveConnection(conn);
    conn.start();

    // Coming back to the tab / network: don't wait for the backoff timer.
    const onVisible = () => {
      if (document.visibilityState === 'visible') conn.retryNow();
    };
    const onOnline = () => conn.retryNow();
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('online', onOnline);

    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('online', onOnline);
      conn.stop();
      setActiveConnection(null);
      useOfficeStore.getState().clearAll();
    };
  }, [mode]);
}
