// Map ids are validated with isValidMapId (a Set lookup): `id in MAPS` also accepts '__proto__', 'toString', ...
import { isMapUnlocked } from '../data/maps';
import { isValidMapId, type MapId } from '../data/mapIds';
import { isStarterWeaponId, resolveStarterWeapon, type StarterWeaponId } from '../data/rewards';
import type { Lang } from '../i18n/translations';
import type { CosmeticId } from '../data/cosmetics';
import type { LawId } from '../data/laws';
import type { MetaUpgradeId } from '../data/metaUpgrades';
import { MEDALS_BY_ID, isMedalId, type MedalId } from '../data/medals';
import { sanitizePacts, type PactId } from '../data/pacts';
import {
  GEAR_BY_ID,
  GEAR_SLOTS,
  MAX_GEAR_LEVEL,
  isGearId,
  type EquippedGearMap,
  type OwnedGearItem,
} from '../data/gear';
import { sanitizeAllocatedTalents, type AllocatedTalentsMap } from '../data/expeditionTalents';

import type { UiSize } from './uiScale';
import { getDesktopBridge } from './desktopBridge';

const STORAGE_KEY = 'brasil_solarpunk_profile_v2';
export const PROFILE_SCHEMA_VERSION = 3;

export interface RealDeedEntry {
  id: string;
  category: string;
  text: string;
  createdAt: string;
}

export interface PlayerProfile {
  /** Schema version for forward/backward safe migrations (v1/v2 -> v3). */
  schemaVersion?: number;
  lang: Lang;
  muted: boolean;
  /** Music volume 0–100 (default 100 = existing level). */
  musicVolume: number;
  /** Sound effects volume 0–100 (default 100 = existing level). */
  sfxVolume: number;
  hapticsEnabled: boolean;
  reduceShake: boolean;
  /** Alerts as icon pills and story lines as a 📜 log (default: on for phones). */
  compactNotifs: boolean;
  /** Mandato Livre (endless, unlocked by clearing Map 4): runs never end in victory. */
  freeMandate: boolean;
  /** Desktop UI size (phones always use 1×). */
  uiSize: UiSize;
  /** World zoom multiplier (0.8–1.4): bigger hero/map without losing sharpness. Phone + desktop. */
  worldZoom: number;
  /** HUD + touch-control size multiplier (0.8–1.4). Phone + desktop. */
  hudScale: number;
  /** Which thumb holds the skill/DASH cluster ('right' = joystick left, skills right). */
  hudHand: 'right' | 'left';
  /** Touch button opacity (0.5–1). */
  hudOpacity: number;
  /** Runs started, for first-run helpers (skill labels for the first 3). */
  runsStarted: number;
  /** The player switched compact notifications themselves (otherwise it follows the default: on). */
  compactNotifsChosen?: boolean;
  autoUpgrade: boolean;
  playerName: string;
  equippedCosmetic: CosmeticId;
  realGoodDeeds: RealDeedEntry[];
  /** Anti-spam: maps "YYYY-MM-DD" -> array of deed category keys already logged today */
  deedCategoriesByDate: Record<string, string[]>;
  /** Verified proposal reading: timestamp (ms) when user clicked external link */
  openedProposalAt: Partial<Record<LawId, number>>;
  readProposalIds: LawId[];
  /** Permanent Projetos de Bairro meta-progression bank & levels */
  metaGratitude: number;
  metaLevels: Record<MetaUpgradeId, number>;
  bestScore: number;
  bestSolarpunkPct: number;
  totalProblemsFixed: number;
  /** Maps whose mandate was completed (100%). Unlocks the next map on the ladder. */
  clearedMaps: MapId[];
  /** Map the Play button starts. */
  selectedMap: MapId;
  /** Starting weapon chosen on the Title Screen (v6.2). */
  selectedStarter: StarterWeaponId;
  /** Achievement medals earned (id -> YYYY-MM-DD date string, v6.4). */
  earnedMedals: Partial<Record<MedalId, string>>;
  /** Starting weapons the player has cleared a map with (for Kit Master medal, v6.4). */
  wonStarterWeapons: StarterWeaponId[];
  /** Hard-mode pacts remembered per map (v6.4). */
  selectedPactsByMap: Partial<Record<MapId, PactId[]>>;
  /** Best hard-mode crowns earned per map (1..3 = ★..★★★, v6.4). */
  mapCrowns: Partial<Record<MapId, number>>;
  /** Numeric reroll seed for deterministic generated Daily Challenge nicknames (v6.6). */
  dailyNicknameSeed: number;
  /** Maps whose Act I Expedition has been cleared (unlocks Act II Arena Mandate for that map). */
  clearedExpeditions: MapId[];
  /** Maps whose Act I → Act II story prologue comic has already been shown (v0.9). */
  seenPrologues: MapId[];
  /** Biome crafting shards gathered in Act I Expeditions to upgrade gear. */
  solarShards: number;
  /** Owned 4-slot Equipment pieces earned from Expedition drops & chapter clears. */
  ownedGear: OwnedGearItem[];
  /** Currently equipped gear per slot (Visor / Mantle / Tool / Emblem). */
  equippedGear: EquippedGearMap;
  /** Persistent Act I Expedition hero level & XP. */
  expeditionLevel: number;
  expeditionXp: number;
  /** Persistent ARPG Talent Tree ranks allocated via Hero Level-Ups. */
  expeditionTalents: AllocatedTalentsMap;
}

const DEFAULT_META_LEVELS: Record<MetaUpgradeId, number> = {
  solar_clinic: 0,
  community_magnet: 0,
  civic_seed: 0,
  express_bike: 0,
  free_reroll: 0,
  extra_card: 0,
  starting_ally: 0,
  cheaper_laws: 0,
};

const DEFAULT_PROFILE: PlayerProfile = {
  schemaVersion: PROFILE_SCHEMA_VERSION,
  lang: 'pt',
  muted: false,
  musicVolume: 100,
  sfxVolume: 100,
  hapticsEnabled: true,
  reduceShake: false,
  compactNotifs: true,
  freeMandate: false,
  uiSize: 'auto',
  worldZoom: 1,
  hudScale: 1,
  hudHand: 'right',
  hudOpacity: 1,
  runsStarted: 0,
  // New players pick their own upgrades (Interview 11); the choice dialog offers "Auto from now on".
  autoUpgrade: false,
  playerName: '',
  equippedCosmetic: 'default',
  realGoodDeeds: [],
  deedCategoriesByDate: {},
  openedProposalAt: {},
  readProposalIds: [],
  metaGratitude: 0,
  metaLevels: { ...DEFAULT_META_LEVELS },
  bestScore: 0,
  bestSolarpunkPct: 0,
  totalProblemsFixed: 0,
  clearedMaps: [],
  selectedMap: 'goiania',
  selectedStarter: 'solar_pulse',
  earnedMedals: {},
  wonStarterWeapons: [],
  selectedPactsByMap: {},
  mapCrowns: {},
  dailyNicknameSeed: 0,
  clearedExpeditions: [],
  seenPrologues: [],
  solarShards: 15,
  ownedGear: [{ id: 'tool_manopla_base', level: 1, obtainedAt: 'starter' }],
  equippedGear: { tool: 'tool_manopla_base' },
  expeditionLevel: 1,
  expeditionXp: 0,
  expeditionTalents: {},
};

export function getTodayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function clampSetting(v: unknown, min: number, max: number, fallback: number): number {
  return typeof v === 'number' && Number.isFinite(v)
    ? Math.max(min, Math.min(max, Math.round(v * 100) / 100))
    : fallback;
}

function freshProfile(): PlayerProfile {
  return {
    ...DEFAULT_PROFILE,
    metaLevels: { ...DEFAULT_META_LEVELS },
    earnedMedals: {},
    wonStarterWeapons: [],
    selectedPactsByMap: {},
    mapCrowns: {},
    clearedExpeditions: [],
    seenPrologues: [],
    ownedGear: [{ id: 'tool_manopla_base', level: 1, obtainedAt: 'starter' }],
    equippedGear: { tool: 'tool_manopla_base' },
  };
}

function sanitizeOwnedGear(raw: unknown): OwnedGearItem[] {
  const byId = new Map<string, OwnedGearItem>();
  byId.set('tool_manopla_base', { id: 'tool_manopla_base', level: 1, obtainedAt: 'starter' });
  if (Array.isArray(raw)) {
    for (const entry of raw) {
      if (!entry || typeof entry !== 'object') continue;
      const e = entry as Record<string, unknown>;
      if (typeof e.id !== 'string' || !isGearId(e.id)) continue;
      const lv =
        typeof e.level === 'number' && Number.isFinite(e.level)
          ? Math.max(1, Math.min(MAX_GEAR_LEVEL, Math.floor(e.level)))
          : 1;
      const existing = byId.get(e.id);
      if (!existing || lv > existing.level) {
        byId.set(e.id, {
          id: e.id,
          level: lv,
          obtainedAt: typeof e.obtainedAt === 'string' ? e.obtainedAt : getTodayKey(),
        });
      }
    }
  }
  return [...byId.values()];
}

function sanitizeEquippedGear(raw: unknown, owned: readonly OwnedGearItem[]): EquippedGearMap {
  const ownedIds = new Set(owned.map((o) => o.id));
  const out: EquippedGearMap = {};
  if (raw && typeof raw === 'object') {
    const obj = raw as Record<string, unknown>;
    for (const slot of GEAR_SLOTS) {
      const id = obj[slot];
      if (typeof id === 'string' && ownedIds.has(id) && GEAR_BY_ID[id]?.slot === slot) {
        out[slot] = id;
      }
    }
  }
  if (!out.tool && ownedIds.has('tool_manopla_base')) {
    out.tool = 'tool_manopla_base';
  }
  return out;
}

/**
 * Act II (Arena Mandate) is unlocked for a map once its Act I (Expedition) is cleared,
 * OR automatically preserved if the player already cleared that map in a prior version.
 */
export function isArenaUnlocked(
  mapId: MapId,
  profile: Pick<PlayerProfile, 'clearedExpeditions' | 'clearedMaps'>,
): boolean {
  return profile.clearedExpeditions.includes(mapId) || profile.clearedMaps.includes(mapId);
}

function sanitizeEarnedMedals(raw: unknown): Partial<Record<MedalId, string>> {
  if (!raw || typeof raw !== 'object') return {};
  const out: Partial<Record<MedalId, string>> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (isMedalId(k) && typeof v === 'string' && v.length > 0) out[k] = v;
  }
  return out;
}

function sanitizePactsByMap(raw: unknown): Partial<Record<MapId, PactId[]>> {
  if (!raw || typeof raw !== 'object') return {};
  const out: Partial<Record<MapId, PactId[]>> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (isValidMapId(k)) {
      const clean = sanitizePacts(v);
      if (clean.length > 0) out[k as MapId] = clean;
    }
  }
  return out;
}

function sanitizeMapCrowns(raw: unknown): Partial<Record<MapId, number>> {
  if (!raw || typeof raw !== 'object') return {};
  const out: Partial<Record<MapId, number>> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (isValidMapId(k) && typeof v === 'number' && Number.isFinite(v)) {
      const c = Math.max(0, Math.min(7, Math.floor(v)));
      if (c > 0) out[k as MapId] = c;
    }
  }
  return out;
}

/**
 * Pure, unit-testable profile sanitizer & schema migrator (handles v1/v2 -> v3 seamlessly).
 */
export function migrateProfile(rawObj: unknown, extraCleared: readonly MapId[] = []): PlayerProfile {
  if (!rawObj || typeof rawObj !== 'object') return freshProfile();
  const parsed = rawObj as Partial<PlayerProfile>;
  const clearedMaps = Array.isArray(parsed.clearedMaps) ? parsed.clearedMaps.filter(isValidMapId) : [];
  const effectiveCleared = extraCleared.length ? [...new Set([...clearedMaps, ...extraCleared])] : clearedMaps;
  const wonStarterWeapons = Array.isArray(parsed.wonStarterWeapons)
    ? [...new Set(parsed.wonStarterWeapons.filter(isStarterWeaponId))]
    : [];
  // v6.4: maps cleared before medals existed get their "clear" medal (and its bonus) once.
  const earnedMedals = sanitizeEarnedMedals(parsed.earnedMedals);
  let backfillBonus = 0;
  for (const m of clearedMaps) {
    const id = `clear_${m}`;
    if (isMedalId(id) && !earnedMedals[id]) {
      earnedMedals[id] = getTodayKey();
      backfillBonus += MEDALS_BY_ID[id].gratitudeBonus;
    }
  }
  const clearedExpeditions = Array.isArray(parsed.clearedExpeditions)
    ? [...new Set(parsed.clearedExpeditions.filter(isValidMapId))]
    : [];
  const expeditionLevel =
    typeof parsed.expeditionLevel === 'number' && Number.isFinite(parsed.expeditionLevel)
      ? Math.max(1, Math.min(50, Math.floor(parsed.expeditionLevel)))
      : 1;
  const ownedGear = sanitizeOwnedGear(parsed.ownedGear);
  return {
    ...DEFAULT_PROFILE,
    ...parsed,
    schemaVersion: PROFILE_SCHEMA_VERSION,
    musicVolume:
      typeof parsed.musicVolume === 'number' && Number.isFinite(parsed.musicVolume)
        ? Math.max(0, Math.min(100, Math.round(parsed.musicVolume)))
        : 100,
    sfxVolume:
      typeof parsed.sfxVolume === 'number' && Number.isFinite(parsed.sfxVolume)
        ? Math.max(0, Math.min(100, Math.round(parsed.sfxVolume)))
        : 100,
    hapticsEnabled: parsed.hapticsEnabled ?? true,
    reduceShake: parsed.reduceShake ?? false,
    // Compact notifications are the default everywhere now (v5.7), unless the player chose otherwise.
    compactNotifs: parsed.compactNotifsChosen ? (parsed.compactNotifs ?? true) : true,
    uiSize: parsed.uiSize ?? 'auto',
    worldZoom: clampSetting(parsed.worldZoom, 0.8, 1.4, 1),
    hudScale: clampSetting(parsed.hudScale, 0.8, 1.4, 1),
    hudHand: parsed.hudHand === 'left' ? 'left' : 'right',
    hudOpacity: clampSetting(parsed.hudOpacity, 0.5, 1, 1),
    runsStarted: typeof parsed.runsStarted === 'number' ? parsed.runsStarted : (parsed.bestScore ?? 0) > 0 ? 3 : 0,
    autoUpgrade: parsed.autoUpgrade ?? false,
    metaGratitude: (typeof parsed.metaGratitude === 'number' ? parsed.metaGratitude : 0) + backfillBonus,
    metaLevels: {
      ...DEFAULT_META_LEVELS,
      ...(parsed.metaLevels ?? {}),
    },
    deedCategoriesByDate: parsed.deedCategoriesByDate ?? {},
    openedProposalAt: parsed.openedProposalAt ?? {},
    realGoodDeeds: Array.isArray(parsed.realGoodDeeds) ? parsed.realGoodDeeds : [],
    readProposalIds: Array.isArray(parsed.readProposalIds) ? parsed.readProposalIds : [],
    clearedMaps,
    selectedMap:
      isValidMapId(parsed.selectedMap) && isMapUnlocked(parsed.selectedMap, effectiveCleared, clearedExpeditions)
        ? parsed.selectedMap
        : 'goiania',
    selectedStarter: resolveStarterWeapon(parsed.selectedStarter, effectiveCleared),
    earnedMedals,
    wonStarterWeapons,
    selectedPactsByMap: sanitizePactsByMap(parsed.selectedPactsByMap),
    mapCrowns: sanitizeMapCrowns(parsed.mapCrowns),
    dailyNicknameSeed:
      typeof parsed.dailyNicknameSeed === 'number' && Number.isFinite(parsed.dailyNicknameSeed)
        ? Math.max(0, Math.min(999_999, Math.floor(parsed.dailyNicknameSeed)))
        : 0,
    clearedExpeditions,
    seenPrologues: Array.isArray(parsed.seenPrologues) ? [...new Set(parsed.seenPrologues.filter(isValidMapId))] : [],
    solarShards:
      typeof parsed.solarShards === 'number' && Number.isFinite(parsed.solarShards)
        ? Math.max(0, Math.floor(parsed.solarShards))
        : 15,
    ownedGear,
    equippedGear: sanitizeEquippedGear(parsed.equippedGear, ownedGear),
    expeditionLevel,
    expeditionXp:
      typeof parsed.expeditionXp === 'number' && Number.isFinite(parsed.expeditionXp)
        ? Math.max(0, Math.floor(parsed.expeditionXp))
        : 0,
    expeditionTalents: sanitizeAllocatedTalents(parsed.expeditionTalents, expeditionLevel),
  };
}

export function loadProfile(extraCleared: readonly MapId[] = []): PlayerProfile {
  try {
    let raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem('brasil_solarpunk_profile_v1');
    if (!raw) {
      const desktopRaw = getDesktopBridge()?.readProfileSync?.() ?? null;
      if (desktopRaw) {
        raw = desktopRaw;
        try {
          localStorage.setItem(STORAGE_KEY, desktopRaw);
        } catch {
          // ignore
        }
      }
    }
    if (!raw) return freshProfile();
    return migrateProfile(JSON.parse(raw), extraCleared);
  } catch {
    return freshProfile();
  }
}

export function saveProfile(profile: PlayerProfile): void {
  const json = JSON.stringify(profile);
  try {
    localStorage.setItem(STORAGE_KEY, json);
  } catch {
    // ignore storage quota errors
  }
  try {
    void getDesktopBridge()?.writeProfile?.(json);
  } catch {
    // ignore desktop bridge write errors
  }
}
