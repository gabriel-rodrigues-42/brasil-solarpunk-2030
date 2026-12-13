import type { LocalizedText } from '../../i18n/translations';
import type { MapId } from '../../data/maps';
import type { CosmeticId } from '../../data/cosmetics';
import type { EquippedGearMap, GearRarity, OwnedGearItem } from '../../data/gear';
import type { Lang } from '../../i18n/translations';

export type GameMode = 'arena' | 'expedition';

export type ExpeditionSkillId = 'solar_arc' | 'transparency_lance' | 'civic_slam';

export interface StartExpeditionConfig {
  mapId: MapId;
  lang: Lang;
  cosmetic: CosmeticId;
  reduceShake: boolean;
  equippedGear: EquippedGearMap;
  ownedGear: OwnedGearItem[];
  heroLevel: number;
  heroXp: number;
  playerKey: string;
  nicknameSeed: number;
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
  tier: 1 | 2 | 3;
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

export interface ExpeditionHudSnapshot {
  mapId: MapId;
  chapterNum: number;
  title: LocalizedText;
  tierIndex: 1 | 2 | 3;
  tierName: LocalizedText;
  storyBeat: LocalizedText;
  hp: number;
  maxHp: number;
  level: number;
  xp: number;
  xpToNext: number;
  powerScore: number;
  shardsEarned: number;
  gratitudeEarned: number;
  mobsLeftInTier: number;
  mobsTotalInTier: number;
  nodesGathered: number;
  nodesTotal: number;
  ladderReady: boolean;
  climbing: boolean;
  dashCooldownRatio: number;
  skills: ExpeditionSkillHud[];
  lieutenant: {
    name: LocalizedText;
    subtitle: LocalizedText;
    hp: number;
    maxHp: number;
  } | null;
  bannerText: string | null;
  lootToasts: ExpeditionLootToast[];
  community: {
    restorationPct: number;
    activeBuilders: number;
    source: 'live' | 'offline';
  };
  checkpointTier: 1 | 2 | 3;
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
}
