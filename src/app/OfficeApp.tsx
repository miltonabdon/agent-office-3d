/**
 * The 3D office application shell: top bar, demo banner, sidebar (agents / activity),
 * agent detail panel, camera controls, settings and the offline overlay.
 * The 3D scene itself lives in src/office/OfficeCanvas.tsx and reads everything from the store.
 */
import { useCallback, useEffect, useState } from 'react';
import { goToLanding, IS_PAGES_BUILD } from '../Router.tsx';
import { useDataSource } from '../data/useDataSource.ts';
import { useT } from '../i18n/index.ts';
import OfficeCanvas from '../office/OfficeCanvas.tsx';
import { FpsMeter } from './FpsMeter.tsx';
import { useAchievementStore } from '../state/achievementStore.ts';
import { useOfficeStore, type DataMode } from '../state/store.ts';
import { CameraControls } from './CameraControls.tsx';
import { DetailPanel } from './DetailPanel.tsx';
import { DocumentaryOverlay } from './DocumentaryOverlay.tsx';
import { TitleCard } from './TitleCard.tsx';
import { useFullscreen, useMediaQuery, useStaleLive } from './hooks.ts';
import { IconArrowUpRight } from './icons.tsx';
import { OfflineOverlay } from './OfflineOverlay.tsx';
import { Sidebar } from './Sidebar.tsx';
import { TopBar, type OpenMenu } from './TopBar.tsx';
import { useKeyboardShortcuts } from './useKeyboardShortcuts.ts';
import { cx } from './ui.tsx';
import { cleanLabel, createWaitingNotifier, notificationPermission } from './notifyWaiting.ts';

export default function OfficeApp({ mode }: { mode: DataMode }) {
  useDataSource(mode);
  const t = useT();
  const locale = useOfficeStore((s) => s.settings.locale);
  const sidebarSetting = useOfficeStore((s) => s.settings.sidebarOpen);
  const updateSettings = useOfficeStore((s) => s.updateSettings);
  const selectedKey = useOfficeStore((s) => s.selectedKey);
  const hasSelection = useOfficeStore((s) => (s.selectedKey ? !!s.agents[s.selectedKey] : false));
  const status = useOfficeStore((s) => s.connection.status);
  const agentCount = useOfficeStore((s) => Object.keys(s.agents).length);
  const stale = useStaleLive();
  const toastsOn = useOfficeStore((s) => s.settings.achievementToasts);
  const toast = useAchievementStore((s) => s.toast);

  // Fold agent state into the local achievement counters (no sensitive data is read).
  useEffect(() => {
    const feed = () => useAchievementStore.getState().observe(Object.values(useOfficeStore.getState().baseAgents));
    feed();
    return useOfficeStore.subscribe((s, prev) => {
      if (s.baseAgents !== prev.baseAgents) feed();
    });
  }, []);

  // Opt-in browser notification when an agent starts waiting (live mode only, never for demo).
  const notifyOn = useOfficeStore((s) => s.settings.notifyWaiting);
  useEffect(() => {
    if (mode !== 'live' || !notifyOn || notificationPermission() !== 'granted') return;
    const body = t('app.notify.body');
    const notifier = createWaitingNotifier({
      now: Date.now,
      isFocused: () => document.visibilityState === 'visible' && document.hasFocus(),
      show: ({ key, title, project }) => {
        try {
          const n = new Notification(title, { body: project ? `${project} · ${body}` : body, tag: `ao3d-wait-${key}`, silent: true });
          n.onclick = () => {
            window.focus();
            const s = useOfficeStore.getState();
            if (s.agents[key]) {
              s.select(key);
              s.focus(key);
            }
            n.close();
          };
        } catch {
          // Notification constructor can throw on some platforms; ignore.
        }
      },
    });
    const feed = () => {
      const s = useOfficeStore.getState();
      if (s.connection.status !== 'open') return notifier.reset();
      notifier.observe(Object.values(s.agents).map((a) => ({ key: a.key, state: a.state, stateSince: a.stateSince, name: cleanLabel(a.name), projectName: a.projectName })));
    };
    feed();
    return useOfficeStore.subscribe((s, prev) => {
      if (s.agents !== prev.agents || s.connection.status !== prev.connection.status) feed();
    });
  }, [mode, notifyOn, t]);

  // The toast is silent and clears itself.
  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => useAchievementStore.getState().dismissToast(), 5000);
    return () => clearTimeout(id);
  }, [toast]);

  const isDesktop = useMediaQuery('(min-width: 1024px)');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [openMenu, setOpenMenu] = useState<OpenMenu>(null);
  const [offlineDismissed, setOfflineDismissed] = useState(false);
  const fullscreen = useFullscreen();

  const sidebarOpen = isDesktop ? sidebarSetting : drawerOpen;
  const toggleSidebar = useCallback(() => {
    if (isDesktop) updateSettings({ sidebarOpen: !useOfficeStore.getState().settings.sidebarOpen });
    else setDrawerOpen((o) => !o);
  }, [isDesktop, updateSettings]);

  const closeDetail = useCallback(() => {
    const s = useOfficeStore.getState();
    s.follow(null);
    s.select(null);
  }, []);

  const onEscape = useCallback(() => {
    if (openMenu) return setOpenMenu(null);
    if (!isDesktop && drawerOpen) return setDrawerOpen(false);
    closeDetail();
  }, [openMenu, isDesktop, drawerOpen, closeDetail]);

  useKeyboardShortcuts({ toggleSidebar, toggleFullscreen: fullscreen.toggle, onEscape });

  // Re-show the offline card whenever the connection comes back and drops again.
  useEffect(() => {
    if (status === 'open') setOfflineDismissed(false);
  }, [status]);

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  useEffect(() => {
    const prev = document.title;
    document.title = `${t('brand.name')} — ${mode === 'demo' ? t('app.mode.demo') : t('app.mode.live')}`;
    return () => {
      document.title = prev;
    };
  }, [mode, t]);

  const showOffline = mode === 'live' && (status === 'offline' || status === 'reconnecting') && agentCount === 0 && !offlineDismissed;

  return (
    <div className="flex h-dvh w-full flex-col overflow-hidden bg-ink-950 text-ink-100">
      <TitleCard mode={mode} />
      {mode === 'demo' && <DemoBanner />}
      <TopBar
        mode={mode}
        sidebarOpen={sidebarOpen}
        onToggleSidebar={toggleSidebar}
        openMenu={openMenu}
        setOpenMenu={setOpenMenu}
        fullscreen={fullscreen}
      />

      <div className="relative flex min-h-0 flex-1">
        <Sidebar mode={mode} open={sidebarOpen} docked={isDesktop} onClose={() => setDrawerOpen(false)} />

        <main className="relative min-w-0 flex-1 overflow-hidden" aria-label={t('app.office.label')}>
          <OfficeCanvas variant="app" className="absolute inset-0 h-full w-full" />
          <DocumentaryOverlay />
          <FpsMeter />

          {mode === 'demo' && (
            <span
              className="pointer-events-none absolute top-3 left-3 rounded border border-dashed border-state-waiting/60 bg-ink-950/70 px-1.5 py-0.5 font-mono text-[10px] tracking-wide text-state-waiting uppercase"
              aria-hidden="true"
            >
              {t('app.demo.watermark')}
            </span>
          )}

          {stale && (
            <span
              role="status"
              className="pointer-events-none absolute top-3 left-3 z-10 inline-flex items-center gap-1.5 rounded border border-state-error/60 bg-ink-950/80 px-1.5 py-0.5 font-mono text-[10px] tracking-wide text-state-error uppercase"
              title={t('app.stale.title')}
            >
              <span className="inline-flex size-1.5 rounded-full bg-state-error" aria-hidden="true" />
              {t('app.stale.chip')}
              <span className="sr-only">: {t('app.stale.title')}</span>
            </span>
          )}

          {toastsOn && toast && (
            <p
              role="status"
              className="pointer-events-none absolute bottom-3 left-3 z-10 rounded border border-brand/50 bg-ink-950/85 px-2 py-1 text-xs text-ink-100"
            >
              ★ {t('app.ach.unlocked', { name: t(`app.ach.${toast}`) })}
            </p>
          )}

          {showOffline && <OfflineOverlay onDismiss={() => setOfflineDismissed(true)} />}

          <CameraControls
            className={cx(
              'absolute right-3 bottom-3 z-10',
              // keep clear of the overlay detail panel on tablets; hide behind the bottom sheet on phones
              hasSelection && 'max-sm:hidden sm:right-[352px] xl:right-3',
            )}
          />
        </main>

        {selectedKey && <DetailPanel onClose={closeDetail} />}
      </div>
    </div>
  );
}

function DemoBanner() {
  const t = useT();
  // Rendered on every viewport size and never covered: the sidebar drawer is positioned inside
  // the office area (below the top bar) and the phone detail sheet is anchored to the bottom.
  return (
    <div
      role="status"
      className="flex shrink-0 flex-wrap items-center justify-center gap-x-3 gap-y-0.5 bg-state-waiting px-3 py-1 text-center font-mono text-[11px] font-semibold tracking-wider text-ink-950 uppercase"
    >
      <span>{t('demo.badge')}</span>
      <span className="hidden font-normal tracking-normal normal-case opacity-80 md:inline">{t('app.demo.explain')}</span>
      {IS_PAGES_BUILD && (
        <a
          href="#install"
          onClick={(e) => {
            e.preventDefault();
            goToLanding('install');
          }}
          className="inline-flex shrink-0 items-center gap-1 rounded border border-ink-950/40 px-1.5 py-px font-normal tracking-normal normal-case hover:bg-ink-950/10"
        >
          {t('app.demo.getLive')}
          <IconArrowUpRight size={12} />
        </a>
      )}
    </div>
  );
}
