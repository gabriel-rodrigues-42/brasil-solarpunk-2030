import type { LocalizedText } from '../../i18n/translations';
import type { MapId } from '../../data/maps';
import type { CosmeticId } from '../../data/cosmetics';
import type { EquippedGearMap, GearRarity, OwnedGearItem } from '../../data/gear';
import type { ExpeditionBlessingDef } from '../../data/expeditionBlessings';
import type { AllocatedTalentsMap } from '../../data/expeditionTalents';
import type { Lang } from '../../i18n/translations';

export type GameMode = 'arena' | 'expedition';

export type ExpeditionTierIndex = 1 | 2 | 3 | 4 | 5 | 6;

export type ExpeditionSkillId = 'solar_arc' | 'transparency_lance' | 'civic_slam';

export interface StartExpeditionConfig {
  mapId: MapId;
  lang: Lang;
  cosmetic: CosmeticId;
  reduceShake: boolean;
  equippedGear: EquippedGearMap;
  ownedGear: OwnedGearItem[];
  allocatedTalents?: AllocatedTalentsMap;
  heroLevel: number;
  heroXp: number;
  playerKey: string;
  nicknameSeed: number;
  heroic?: boolean;
}

export interface ExpeditionBlessingModalPayload {
  tierIndex: ExpeditionTierIndex;
  options: ExpeditionBlessingDef[];
}

export interface ExpeditionSkillHud {
  id: ExpeditionSkillId;
  name: LocalizedText;
  cooldownLeftMs: number;
  cooldownMaxMs: number;
  ready: boolean;
}

export interface ExpeditionLootToast {
  id: number;
  gearId: string | null;
  rarity: GearRarity;
  label: LocalizedText;
  isNew: boolean;
  shards?: number;
}

export interface WorldPresenceGhost {
  nickname: string;
  tier: ExpeditionTierIndex;
  gearRarity: GearRarity;
  cosmetic: CosmeticId;
  emoteId: number;
  x: number;
  y: number;
}

export interface WorldCommunityState {
  mapId: MapId;
  totalCleared: number;
  totalNodes: number;
  restorationPct: number;
  activeBuilders: number;
  ghosts: WorldPresenceGhost[];
  source: 'live' | 'offline';
}

export interface ExpeditionRadarPoint {
  nx: number;
  ny: number;
  kind: 'enemy' | 'elite' | 'boss' | 'node' | 'chest' | 'ladder' | 'camp' | 'exit' | 'relay' | 'shrine';
}

export interface ExpeditionTierOverview {
  index: ExpeditionTierIndex;
  name: LocalizedText;
  cleared: boolean;
  active: boolean;
  mobsLeft: number;
  mobsTotal: number;
}

export interface ExpeditionHudSnapshot {
  mapId: MapId;
  chapterNum: number;
  title: LocalizedText;
  tierIndex: ExpeditionTierIndex;
  totalTiers: number;
  tierName: LocalizedText;
  storyBeat: LocalizedText;
  hp: number;
  maxHp: number;
  level: number;
  xp: number;
  xpToNext: number;
  powerScore: number;
  timeSec: number;
  shardsEarned: number;
  gratitudeEarned: number;
  mobsLeftInTier: number;
  mobsTotalInTier: number;
  nodesGathered: number;
  nodesTotal: number;
  chestsOpened: number;
  chestsTotal: number;
  ladderReady: boolean;
  climbing: boolean;
  dashCooldownRatio: number;
  flask: {
    charges: number;
    maxCharges: number;
    cooldownRatio: number; // 0 = ready, 1 = just used
    healUseful: boolean;
  };
  skills: ExpeditionSkillHud[];
  /** Charge-based 4th Ultimate Skill ('Alvorada Solar', 0..100). */
  ultimate: {
    charge: number; // 0..100
    ready: boolean;
    overdriveSecLeft: number;
  };
  /** True once Tier 6 Summit Boss is defeated and the Northern Exit Sanctuary is open for free treasure collection. */
  exitSanctuaryOpen: boolean;
  /** Unspent ARPG Talent Points available to allocate. */
  unspentTalentPoints: number;
  lieutenant: {
    name: LocalizedText;
    subtitle: LocalizedText;
    hp: number;
    maxHp: number;
    phase2?: boolean;
  } | null;
  bannerText: string | null;
  lootToasts: ExpeditionLootToast[];
  community: {
    restorationPct: number;
    activeBuilders: number;
    source: 'live' | 'offline';
  };
  checkpointTier: ExpeditionTierIndex;
  heroic?: boolean;
  blessingsCount?: number;
  windBoostActive?: boolean;
  radar: {
    playerNx: number;
    playerNy: number;
    points: ExpeditionRadarPoint[];
    tiers: ExpeditionTierOverview[];
  };
}

export interface ExpeditionSummary {
  mapId: MapId;
  victory: boolean;
  timeSec: number;
  mobsDefeated: number;
  nodesGathered: number;
  shardsEarned: number;
  metaGratitudeEarned: number;
  xpEarned: number;
  newHeroLevel: number;
  newHeroXp: number;
  lootedGearIds: string[];
  firstClear: boolean;
  unlockedArena: boolean;
  heroic?: boolean;
}
