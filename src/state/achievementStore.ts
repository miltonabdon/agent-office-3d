/** Runtime holder for the achievement counters (persisted locally, throttled). */
import { create } from 'zustand';
import type { AgentSnapshot } from '../../shared/protocol.ts';
import { loadData, observeAgents, saveData, type AchievementData, emptyData } from './achievements.ts';

interface AchievementStore {
  data: AchievementData;
  /** Id of the most recently unlocked achievement (drives the optional toast). */
  toast: string | null;
  observe: (agents: readonly AgentSnapshot[]) => void;
  dismissToast: () => void;
}

const lastTools = new Map<string, number>();
let saveTimer: ReturnType<typeof setTimeout> | null = null;

export const useAchievementStore = create<AchievementStore>()((set, get) => ({
  data: typeof window === 'undefined' ? emptyData() : loadData(),
  toast: null,
  observe: (agents) => {
    const res = observeAgents(get().data, agents, lastTools);
    if (!res.changed) return;
    set({ data: res.data, toast: res.newly.length ? res.newly[res.newly.length - 1] : get().toast });
    if (!saveTimer) {
      saveTimer = setTimeout(() => {
        saveTimer = null;
        saveData(get().data);
      }, 2000);
    }
  },
  dismissToast: () => set({ toast: null }),
}));
