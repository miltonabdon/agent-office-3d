/**
 * Global UI store (zustand). Single contract between:
 *  - data sources (src/data/*): write agents/activity/connection
 *  - the 3D office (src/office/*): reads agents, settings, selection, camera commands
 *  - the app shell (src/app/*): reads everything, dispatches UI actions
 */
import { create } from 'zustand';
import type { ActivityEntry, AgentSnapshot, OfficeSnapshot, ProviderId } from '../../shared/protocol.ts';
import { sanitizeSkinId, type SkinId } from '../office/skins.ts';
import { MAX_PROJECT_PROFILES, deriveRole, effectiveProfile, projectKeyOf, resolveRole, sanitizeProfile, sanitizeProfiles, type AgentProfile, type DerivedRole, type RoleId } from './roles.ts';

export type DataMode = 'live' | 'demo';
export type ConnectionStatus = 'idle' | 'connecting' | 'open' | 'reconnecting' | 'offline';
export type Quality = 'low' | 'medium' | 'high';
export type Locale = 'en' | 'pt-BR';

export interface ConnectionInfo {
  mode: DataMode;
  status: ConnectionStatus;
  /** Epoch ms of the last message received from the data source. */
  lastMessageAt?: number;
  /** Epoch ms of the next reconnect attempt (live mode). */
  nextRetryAt?: number;
  attempts: number;
  serverVersion?: string;
  providers: ProviderId[];
}

export interface Settings {
  quality: Quality;
  animations: boolean;
  /** Global animation speed multiplier (0.5 .. 2). */
  animationSpeed: number;
  showLabels: boolean;
  autoRotate: boolean;
  locale: Locale;
  sidebarOpen: boolean;
  /** Rotating one-liner footer in the agent detail panel. */
  phrases: boolean;
  /** Quiet, silent toast when a parody achievement unlocks (off by default). */
  achievementToasts: boolean;
  /** Occasional role-based speech-bubble quotes above characters (off by default). */
  roleQuotes: boolean;
  /** Opt-in browser notification when an agent starts waiting for the user (off by default). */
  notifyWaiting: boolean;
  /** Opt-in parody speech bubble when an agent enters `error` (off by default). */
  sonOfAnton: boolean;
  /** Series-style cast archetypes (outfit/hair/beard/glasses per role). */
  archetypes: boolean;
  /** Show a character first name per role (parody easter egg, opt-in). */
  castNames: boolean;
  /** Original sculpted characters for the first agents on screen. */
  caricatures: boolean;
  /** Frame rate readout at the top of the office. */
  showFps: boolean;
  /** Opt-in documentary mode: letterbox + narrator captions while following/selecting an agent (off by default). */
  documentary: boolean;
  /** Opt-in title-card opening when the office loads (off by default). */
  titleCard: boolean;
  /** Opt-in event effects: datacenter smoke/sparks while an agent errors, sparks on a rising Weissman score (off by default). */
  eventEffects: boolean;
  /** Office skin (palette + lighting + a few props); unknown values sanitise to `default`. */
  skin: SkinId;
  /** Which place the agents work in; unknown values sanitise to `office`. */
  map: 'office' | 'house';
  /** Incubator house only: ready-made 3D models instead of the procedural characters. */
  readyModels: boolean;
}

export interface Filters {
  project: string | null;
  session: string | null;
}

export type CameraCommandType =
  | 'reset'
  | 'zoomIn'
  | 'zoomOut'
  | 'rotateLeft'
  | 'rotateRight'
  | 'panLeft'
  | 'panRight'
  | 'panUp'
  | 'panDown'
  /** Smoothly frame one agent (requires `key`) without enabling follow mode. */
  | 'focus';

export interface CameraCommand {
  type: CameraCommandType;
  /** Target agent key (only for 'focus'). */
  key?: string;
  /** Increments on every command so identical consecutive commands still trigger. */
  nonce: number;
}

export interface OfficeStore {
  connection: ConnectionInfo;
  /** Agents as shown in the UI: the server snapshot with the user's name override applied. */
  agents: Record<string, AgentSnapshot>;
  /** Agents exactly as the data source sent them (used to re-apply / reset profiles). */
  baseAgents: Record<string, AgentSnapshot>;
  /** User edits (name / role / title) per agent key; persisted. */
  profiles: Record<string, AgentProfile>;
  /** Defaults per project name for new main agents with no own profile; persisted. */
  projectProfiles: Record<string, AgentProfile>;
  /** Live-derived role per agent key (not persisted). */
  derived: Record<string, DerivedRole>;
  activity: ActivityEntry[];
  selectedKey: string | null;
  followKey: string | null;
  hoveredKey: string | null;
  filters: Filters;
  settings: Settings;
  cameraCommand: CameraCommand | null;

  // data source actions
  setConnection: (patch: Partial<ConnectionInfo>) => void;
  applySnapshot: (snapshot: OfficeSnapshot) => void;
  upsertAgent: (agent: AgentSnapshot) => void;
  removeAgent: (key: string) => void;
  pushActivity: (entry: ActivityEntry) => void;
  clearAll: () => void;

  /** Edit an agent: an empty or null profile resets it. */
  setProfile: (key: string, profile: AgentProfile | null) => void;
  /** Set (or clear with null) the default profile inherited by main agents of a project. */
  setProjectProfile: (project: string | undefined, profile: AgentProfile | null) => void;

  // UI actions
  select: (key: string | null) => void;
  follow: (key: string | null) => void;
  hover: (key: string | null) => void;
  setFilters: (patch: Partial<Filters>) => void;
  updateSettings: (patch: Partial<Settings>) => void;
  camera: (type: CameraCommandType) => void;
  /** Frame an agent once with the camera (no follow). */
  focus: (key: string) => void;
}

const MAX_ACTIVITY = 300;
const SETTINGS_KEY = 'agent-office-3d:settings:v1';

function detectLocale(): Locale {
  try {
    const lang = (navigator.languages?.[0] ?? navigator.language ?? 'en').toLowerCase();
    return lang.startsWith('pt') ? 'pt-BR' : 'en';
  } catch {
    return 'en';
  }
}

function defaultQuality(): Quality {
  try {
    const coarse = window.matchMedia?.('(pointer: coarse)').matches;
    return coarse ? 'low' : 'high';
  } catch {
    return 'medium';
  }
}

export const DEFAULT_SETTINGS: Settings = {
  quality: 'high',
  animations: true,
  animationSpeed: 1,
  showLabels: true,
  autoRotate: false,
  locale: 'en',
  sidebarOpen: true,
  phrases: true,
  achievementToasts: false,
  roleQuotes: false,
  notifyWaiting: false,
  sonOfAnton: false,
  archetypes: true,
  castNames: false,
  caricatures: true,
  showFps: true,
  documentary: false,
  titleCard: false,
  eventEffects: false,
  skin: 'pied-piper',
  map: 'office',
  readyModels: true,
};

function loadSettings(): Settings {
  const base: Settings = { ...DEFAULT_SETTINGS, quality: defaultQuality(), locale: detectLocale() };
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return base;
    return sanitizeSettings(JSON.parse(raw), base);
  } catch {
    return base;
  }
}

const QUALITIES: readonly Quality[] = ['low', 'medium', 'high'];
const LOCALES: readonly Locale[] = ['en', 'pt-BR'];

/** Accept only well-typed values from storage; anything else falls back to the defaults. */
export function sanitizeSettings(raw: unknown, base: Settings): Settings {
  if (!raw || typeof raw !== 'object') return base;
  const r = raw as Record<string, unknown>;
  const bool = (v: unknown, d: boolean) => (typeof v === 'boolean' ? v : d);
  const speed = typeof r.animationSpeed === 'number' && Number.isFinite(r.animationSpeed) ? Math.min(2, Math.max(0.5, r.animationSpeed)) : base.animationSpeed;
  return {
    quality: QUALITIES.includes(r.quality as Quality) ? (r.quality as Quality) : base.quality,
    animations: bool(r.animations, base.animations),
    animationSpeed: speed,
    showLabels: bool(r.showLabels, base.showLabels),
    autoRotate: bool(r.autoRotate, base.autoRotate),
    locale: LOCALES.includes(r.locale as Locale) ? (r.locale as Locale) : base.locale,
    sidebarOpen: bool(r.sidebarOpen, base.sidebarOpen),
    phrases: bool(r.phrases, base.phrases),
    achievementToasts: bool(r.achievementToasts, base.achievementToasts),
    roleQuotes: bool(r.roleQuotes, base.roleQuotes),
    notifyWaiting: bool(r.notifyWaiting, base.notifyWaiting),
    sonOfAnton: bool(r.sonOfAnton, base.sonOfAnton),
    archetypes: bool(r.archetypes, base.archetypes),
    castNames: bool(r.castNames, base.castNames),
    caricatures: bool(r.caricatures, base.caricatures),
    showFps: bool(r.showFps, base.showFps),
    documentary: bool(r.documentary, base.documentary),
    titleCard: bool(r.titleCard, base.titleCard),
    eventEffects: bool(r.eventEffects, base.eventEffects),
    skin: r.skin === undefined ? base.skin : sanitizeSkinId(r.skin),
    map: r.map === undefined ? base.map : r.map === 'house' ? 'house' : 'office',
    readyModels: bool(r.readyModels, base.readyModels),
  };
}

function saveSettings(s: Settings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
  } catch {
    // storage unavailable (private mode) — ignore
  }
}

const PROFILES_KEY = 'agent-office-3d:profiles:v1';

function loadProfiles(): Record<string, AgentProfile> {
  try {
    const raw = localStorage.getItem(PROFILES_KEY);
    return raw ? sanitizeProfiles(JSON.parse(raw)) : {};
  } catch {
    return {};
  }
}

function saveProfiles(p: Record<string, AgentProfile>): void {
  try {
    localStorage.setItem(PROFILES_KEY, JSON.stringify(p));
  } catch {
    // storage unavailable — ignore
  }
}

const PROJECT_PROFILES_KEY = 'agent-office-3d:project-profiles:v1';

function loadProjectProfiles(): Record<string, AgentProfile> {
  try {
    const raw = localStorage.getItem(PROJECT_PROFILES_KEY);
    return raw ? sanitizeProfiles(JSON.parse(raw), MAX_PROJECT_PROFILES) : {};
  } catch {
    return {};
  }
}

function saveProjectProfiles(p: Record<string, AgentProfile>): void {
  try {
    localStorage.setItem(PROJECT_PROFILES_KEY, JSON.stringify(p));
  } catch {
    // storage unavailable — ignore
  }
}

type ProfileState = Pick<OfficeStore, 'profiles' | 'projectProfiles'>;

/** Profile in effect for an agent (own > project default for main agents). */
export function profileFor(state: ProfileState, agent: Pick<AgentSnapshot, 'key' | 'kind' | 'projectName'> | undefined, key: string): AgentProfile | undefined {
  const pk = projectKeyOf(agent?.projectName);
  return effectiveProfile(state.profiles[key], pk ? state.projectProfiles[pk] : undefined, agent?.kind);
}

/** The agent as displayed: server snapshot + the user's name override. */
function displayAgent(base: AgentSnapshot, profile: AgentProfile | undefined): AgentSnapshot {
  return profile?.name && profile.name !== base.name ? { ...base, name: profile.name } : base;
}

/** Resolved role id of an agent key (profile > live derivation > default). */
export function roleIdOf(state: Pick<OfficeStore, 'profiles' | 'derived'> & Partial<Pick<OfficeStore, 'projectProfiles' | 'baseAgents'>>, key: string): RoleId {
  const profile = profileFor({ profiles: state.profiles, projectProfiles: state.projectProfiles ?? {} }, state.baseAgents?.[key], key);
  return resolveRole(profile, state.derived[key]);
}

export const useOfficeStore = create<OfficeStore>()((set, get) => ({
  connection: { mode: 'demo', status: 'idle', attempts: 0, providers: [] },
  agents: {},
  baseAgents: {},
  profiles: typeof window === 'undefined' ? {} : loadProfiles(),
  projectProfiles: typeof window === 'undefined' ? {} : loadProjectProfiles(),
  derived: {},
  activity: [],
  selectedKey: null,
  followKey: null,
  hoveredKey: null,
  filters: { project: null, session: null },
  settings: typeof window === 'undefined' ? DEFAULT_SETTINGS : loadSettings(),
  cameraCommand: null,

  setConnection: (patch) => set((s) => ({ connection: { ...s.connection, ...patch } })),

  applySnapshot: (snapshot) =>
    set((st) => {
      const now = Date.now();
      const agents: Record<string, AgentSnapshot> = {};
      const baseAgents: Record<string, AgentSnapshot> = {};
      const derived: Record<string, DerivedRole> = {};
      for (const a of snapshot.agents) {
        baseAgents[a.key] = a;
        agents[a.key] = displayAgent(a, profileFor(st, a, a.key));
        derived[a.key] = deriveRole(a, st.derived[a.key], now);
      }
      const { selectedKey, followKey } = get();
      return {
        agents,
        baseAgents,
        derived,
        activity: snapshot.activity.slice(0, MAX_ACTIVITY),
        selectedKey: selectedKey && agents[selectedKey] ? selectedKey : null,
        followKey: followKey && agents[followKey] ? followKey : null,
      };
    }),

  upsertAgent: (agent) =>
    set((s) => ({
      baseAgents: { ...s.baseAgents, [agent.key]: agent },
      agents: { ...s.agents, [agent.key]: displayAgent(agent, profileFor(s, agent, agent.key)) },
      derived: { ...s.derived, [agent.key]: deriveRole(agent, s.derived[agent.key], Date.now()) },
    })),

  removeAgent: (key) =>
    set((s) => {
      if (!s.agents[key]) return {};
      const agents = { ...s.agents };
      const baseAgents = { ...s.baseAgents };
      const derived = { ...s.derived };
      delete agents[key];
      delete baseAgents[key];
      delete derived[key];
      return {
        agents,
        baseAgents,
        derived,
        selectedKey: s.selectedKey === key ? null : s.selectedKey,
        followKey: s.followKey === key ? null : s.followKey,
        hoveredKey: s.hoveredKey === key ? null : s.hoveredKey,
      };
    }),

  pushActivity: (entry) =>
    set((s) => {
      if (s.activity.length && s.activity[0].id === entry.id) return {};
      const activity = [entry, ...s.activity];
      if (activity.length > MAX_ACTIVITY) activity.length = MAX_ACTIVITY;
      return { activity };
    }),

  // Filters refer to projects/sessions of the previous source, so they are reset too.
  clearAll: () =>
    set({
      agents: {},
      baseAgents: {},
      derived: {},
      activity: [],
      selectedKey: null,
      followKey: null,
      hoveredKey: null,
      filters: { project: null, session: null },
    }),

  setProfile: (key, profile) =>
    set((s) => {
      const clean = sanitizeProfile(profile);
      const profiles = { ...s.profiles };
      if (clean) profiles[key] = clean;
      else delete profiles[key];
      saveProfiles(profiles);
      const base = s.baseAgents[key];
      return base ? { profiles, agents: { ...s.agents, [key]: displayAgent(base, profileFor({ profiles, projectProfiles: s.projectProfiles }, base, key)) } } : { profiles };
    }),

  setProjectProfile: (project, profile) =>
    set((s) => {
      const pk = projectKeyOf(project);
      if (!pk || pk === '__proto__') return {};
      const clean = sanitizeProfile(profile);
      const projectProfiles = { ...s.projectProfiles };
      delete projectProfiles[pk]; // re-insert at the end so the oldest entries are evicted first
      if (clean) projectProfiles[pk] = clean;
      const keys = Object.keys(projectProfiles);
      for (const k of keys.slice(0, Math.max(0, keys.length - MAX_PROJECT_PROFILES))) delete projectProfiles[k];
      saveProjectProfiles(projectProfiles);
      const agents = { ...s.agents };
      for (const [k, base] of Object.entries(s.baseAgents)) {
        if (projectKeyOf(base.projectName) === pk) agents[k] = displayAgent(base, profileFor({ profiles: s.profiles, projectProfiles }, base, k));
      }
      return { projectProfiles, agents };
    }),

  select: (key) => set({ selectedKey: key }),
  follow: (key) => set({ followKey: key }),
  hover: (key) => set({ hoveredKey: key }),
  setFilters: (patch) => set((s) => ({ filters: { ...s.filters, ...patch } })),
  updateSettings: (patch) =>
    set((s) => {
      const settings = { ...s.settings, ...patch };
      saveSettings(settings);
      return { settings };
    }),
  camera: (type) => set((s) => ({ cameraCommand: { type, nonce: (s.cameraCommand?.nonce ?? 0) + 1 } })),
  focus: (key) => set((s) => ({ cameraCommand: { type: 'focus', key, nonce: (s.cameraCommand?.nonce ?? 0) + 1 } })),
}));

/** True when an agent passes the current project/session filters. */
export function matchesFilters(agent: AgentSnapshot, filters: Filters): boolean {
  if (filters.project && agent.projectName !== filters.project) return false;
  if (filters.session && agent.sessionId !== filters.session) return false;
  return true;
}
