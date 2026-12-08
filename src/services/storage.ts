import { MAPS, isMapUnlocked, type MapId } from '../data/maps';
import type { Lang } from '../i18n/translations';
import type { CosmeticId } from '../data/cosmetics';
import type { LawId } from '../data/laws';
import type { MetaUpgradeId } from '../data/metaUpgrades';

const STORAGE_KEY = 'brasil_solarpunk_profile_v2';

/** Phones get compact notifications by default; desktop has room for the full text. */
function isPhoneViewport(): boolean {
  try {
    return typeof window !== 'undefined' && window.matchMedia('(max-width: 767px)').matches;
  } catch {
    return false;
  }
}

export interface RealDeedEntry {
  id: string;
  category: string;
  text: string;
  createdAt: string;
}

export interface PlayerProfile {
  lang: Lang;
  muted: boolean;
  hapticsEnabled: boolean;
  reduceShake: boolean;
  /** Alerts as icon pills and story lines as a 📜 log (default: on for phones). */
  compactNotifs: boolean;
  /** Mandato Livre (endless, unlocked by clearing Map 4): runs never end in victory. */
  freeMandate: boolean;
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
}

const DEFAULT_META_LEVELS: Record<MetaUpgradeId, number> = {
  solar_clinic: 0,
  community_magnet: 0,
  civic_seed: 0,
  express_bike: 0,
};

const DEFAULT_PROFILE: PlayerProfile = {
  lang: 'pt',
  muted: false,
  hapticsEnabled: true,
  reduceShake: false,
  compactNotifs: isPhoneViewport(),
  freeMandate: false,
  autoUpgrade: true,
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
};

export function getTodayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function freshProfile(): PlayerProfile {
  return { ...DEFAULT_PROFILE, metaLevels: { ...DEFAULT_META_LEVELS } };
}

export function loadProfile(): PlayerProfile {
  try {
    const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem('brasil_solarpunk_profile_v1');
    if (!raw) return freshProfile();
    const parsed = JSON.parse(raw) as Partial<PlayerProfile>;
    return {
      ...DEFAULT_PROFILE,
      ...parsed,
      hapticsEnabled: parsed.hapticsEnabled ?? true,
      reduceShake: parsed.reduceShake ?? false,
      compactNotifs: parsed.compactNotifs ?? isPhoneViewport(),
      autoUpgrade: parsed.autoUpgrade ?? true,
      metaGratitude: typeof parsed.metaGratitude === 'number' ? parsed.metaGratitude : 0,
      metaLevels: {
        ...DEFAULT_META_LEVELS,
        ...(parsed.metaLevels ?? {}),
      },
      deedCategoriesByDate: parsed.deedCategoriesByDate ?? {},
      openedProposalAt: parsed.openedProposalAt ?? {},
      realGoodDeeds: Array.isArray(parsed.realGoodDeeds) ? parsed.realGoodDeeds : [],
      readProposalIds: Array.isArray(parsed.readProposalIds) ? parsed.readProposalIds : [],
      clearedMaps: Array.isArray(parsed.clearedMaps) ? parsed.clearedMaps.filter((m) => m in MAPS) : [],
      selectedMap: parsed.selectedMap && parsed.selectedMap in MAPS && isMapUnlocked(parsed.selectedMap, parsed.clearedMaps ?? []) ? parsed.selectedMap : 'goiania',
    };
  } catch {
    return freshProfile();
  }
}

export function saveProfile(profile: PlayerProfile): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // ignore storage quota errors
  }
}
