import type { GearItemDef, GearRarity, GearSlot } from './gear';
import type { MapId } from './maps';

export interface GearVisualPalette {
  /** Primary accent hex (visor lens, cape body, gauntlet energy, emblem core). */
  primary: string;
  primaryHex: number;
  /** Secondary metallic/trim hex. */
  secondary: string;
  secondaryHex: number;
  /** Deep shadow/lining hex for rich RPG depth. */
  dark: string;
  /** Glow shadow CSS color. */
  glow: string;
  /** Biome visual motif tag for distinct item card silhouettes. */
  motif: 'ipe' | 'wave' | 'flame' | 'dome' | 'sun' | 'lotus' | 'rail' | 'pine';
}

const BIOME_PALETTES: Record<MapId, GearVisualPalette> = {
  goiania: {
    primary: '#facc15',
    primaryHex: 0xfacc15,
    secondary: '#34d399',
    secondaryHex: 0x34d399,
    dark: '#0f3d2e',
    glow: 'rgba(250, 204, 21, 0.6)',
    motif: 'ipe',
  },
  river: {
    primary: '#38bdf8',
    primaryHex: 0x38bdf8,
    secondary: '#2dd4bf',
    secondaryHex: 0x2dd4bf,
    dark: '#0c3547',
    glow: 'rgba(56, 189, 248, 0.6)',
    motif: 'wave',
  },
  fire: {
    primary: '#fb923c',
    primaryHex: 0xfb923c,
    secondary: '#f43f5e',
    secondaryHex: 0xf43f5e,
    dark: '#451a14',
    glow: 'rgba(251, 146, 60, 0.6)',
    motif: 'flame',
  },
  congress: {
    primary: '#fde047',
    primaryHex: 0xfde047,
    secondary: '#a855f7',
    secondaryHex: 0xa855f7,
    dark: '#2e1a47',
    glow: 'rgba(192, 132, 252, 0.6)',
    motif: 'dome',
  },
  caatinga: {
    primary: '#f59e0b',
    primaryHex: 0xf59e0b,
    secondary: '#fef08a',
    secondaryHex: 0xfef08a,
    dark: '#4a2508',
    glow: 'rgba(245, 158, 11, 0.6)',
    motif: 'sun',
  },
  pantanal: {
    primary: '#2dd4bf',
    primaryHex: 0x2dd4bf,
    secondary: '#4ade80',
    secondaryHex: 0x4ade80,
    dark: '#0b3b36',
    glow: 'rgba(45, 212, 191, 0.6)',
    motif: 'lotus',
  },
  atlantica: {
    primary: '#4ade80',
    primaryHex: 0x4ade80,
    secondary: '#38bdf8',
    secondaryHex: 0x38bdf8,
    dark: '#0c3b28',
    glow: 'rgba(74, 222, 128, 0.6)',
    motif: 'rail',
  },
  araucaria: {
    primary: '#818cf8',
    primaryHex: 0x818cf8,
    secondary: '#facc15',
    secondaryHex: 0xfacc15,
    dark: '#1e214d',
    glow: 'rgba(129, 140, 248, 0.65)',
    motif: 'pine',
  },
};

export const RARITY_FRAME_STYLE: Record<
  GearRarity,
  {
    border: string;
    bgFrom: string;
    bgTo: string;
    badgeBg: string;
    badgeText: string;
    glow: string;
    tier: number;
  }
> = {
  common: {
    border: '#10b981',
    bgFrom: '#0d2b22',
    bgTo: '#071a14',
    badgeBg: '#065f46',
    badgeText: '#a7f3d0',
    glow: 'rgba(16, 185, 129, 0.35)',
    tier: 1,
  },
  rare: {
    border: '#38bdf8',
    bgFrom: '#0b2940',
    bgTo: '#071726',
    badgeBg: '#0369a1',
    badgeText: '#e0f2fe',
    glow: 'rgba(56, 189, 248, 0.48)',
    tier: 2,
  },
  epic: {
    border: '#c084fc',
    bgFrom: '#2a1545',
    bgTo: '#140b24',
    badgeBg: '#7e22ce',
    badgeText: '#f3e8ff',
    glow: 'rgba(192, 132, 252, 0.55)',
    tier: 3,
  },
  solar: {
    border: '#facc15',
    bgFrom: '#422c07',
    bgTo: '#1f1404',
    badgeBg: '#ca8a04',
    badgeText: '#fef9c3',
    glow: 'rgba(250, 204, 21, 0.68)',
    tier: 4,
  },
};

/** Resolves a deterministic biome + rarity visual palette for any of the 48 gear items. */
export function getGearVisualPalette(def: GearItemDef): GearVisualPalette {
  const base =
    def.mapOrigin !== 'starter' && def.mapOrigin in BIOME_PALETTES
      ? BIOME_PALETTES[def.mapOrigin]
      : BIOME_PALETTES.goiania;
  if (def.rarity === 'solar') {
    return {
      ...base,
      secondary: '#facc15',
      secondaryHex: 0xfacc15,
      glow: 'rgba(250, 204, 21, 0.72)',
    };
  }
  if (def.rarity === 'epic') {
    return {
      ...base,
      secondary: '#c084fc',
      secondaryHex: 0xc084fc,
    };
  }
  return base;
}

/** Compact RPG visual descriptor for a slot (used in both Paper-Doll & in-game Phaser rig). */
export interface EquippedVisualRig {
  visor: GearVisualPalette | null;
  visorTier: number;
  mantle: GearVisualPalette | null;
  mantleTier: number;
  tool: GearVisualPalette | null;
  toolTier: number;
  emblem: GearVisualPalette | null;
  emblemTier: number;
  setActive: boolean;
  accentHex: number;
}

export function resolveEquippedVisualRig(
  equippedDefs: Partial<Record<GearSlot, GearItemDef>>,
): EquippedVisualRig {
  const visor = equippedDefs.visor ? getGearVisualPalette(equippedDefs.visor) : null;
  const mantle = equippedDefs.mantle ? getGearVisualPalette(equippedDefs.mantle) : null;
  const tool = equippedDefs.tool ? getGearVisualPalette(equippedDefs.tool) : null;
  const emblem = equippedDefs.emblem ? getGearVisualPalette(equippedDefs.emblem) : null;

  const maps = Object.values(equippedDefs)
    .filter((d): d is GearItemDef => Boolean(d) && d.mapOrigin !== 'starter')
    .map((d) => d.mapOrigin);
  const setActive = maps.length === 4 && maps.every((m) => m === maps[0]);
  const accentHex =
    emblem?.primaryHex ?? tool?.primaryHex ?? mantle?.primaryHex ?? visor?.primaryHex ?? 0x34d399;

  return {
    visor,
    visorTier: equippedDefs.visor ? RARITY_FRAME_STYLE[equippedDefs.visor.rarity].tier : 0,
    mantle,
    mantleTier: equippedDefs.mantle ? RARITY_FRAME_STYLE[equippedDefs.mantle.rarity].tier : 0,
    tool,
    toolTier: equippedDefs.tool ? RARITY_FRAME_STYLE[equippedDefs.tool.rarity].tier : 0,
    emblem,
    emblemTier: equippedDefs.emblem ? RARITY_FRAME_STYLE[equippedDefs.emblem.rarity].tier : 0,
    setActive,
    accentHex,
  };
}
