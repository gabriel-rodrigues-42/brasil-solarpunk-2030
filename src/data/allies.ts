import type { LocalizedText } from '../i18n/translations';
import { assetUrl } from '../services/assetUrl';

export type AllyTypeId = 'bodyguard' | 'solar_volunteer' | 'audit_drone' | 'journalist' | 'boto' | 'rede' | 'brigadista';

export interface AllyDef {
  id: AllyTypeId;
  icon: string;
  color: number;
  name: LocalizedText;
  role: LocalizedText;
  fireCooldownMs: number;
  damage: number;
  orbitRadius: number;
  blocksBullets: boolean;
  /** The ally's own 2-frame sheet (512×256), loaded at run start once the ally is unlocked. */
  sheet?: { key: string; path: string };
}

export const ALLIES: AllyDef[] = [
  {
    id: 'bodyguard',
    icon: '🛡️',
    color: 0x10b981,
    name: {
      pt: 'Guarda-Costas Cívico',
      en: 'Civic Bodyguard',
    },
    role: {
      pt: 'Bloqueia tiros de mercenários e revida de perto.',
      en: 'Intercepts mercenary bullets and strikes close threats.',
    },
    fireCooldownMs: 900,
    damage: 24,
    orbitRadius: 54,
    blocksBullets: true,
  },
  {
    id: 'solar_volunteer',
    icon: '🌻',
    color: 0xfacc15,
    name: {
      pt: 'Voluntário Solar',
      en: 'Solar Volunteer',
    },
    role: {
      pt: 'Dispara raios solares e acelera consertos cívicos.',
      en: 'Fires solar bolts and speeds up civic fixes.',
    },
    fireCooldownMs: 760,
    damage: 20,
    orbitRadius: 72,
    blocksBullets: false,
  },
  {
    id: 'audit_drone',
    icon: '📡',
    color: 0x38bdf8,
    name: {
      pt: 'Drone de Auditoria',
      en: 'Audit Drone',
    },
    role: {
      pt: 'Rajada laser de longo alcance contra lobistas.',
      en: 'Long-range precision laser bursts against lobbyists.',
    },
    fireCooldownMs: 560,
    damage: 18,
    orbitRadius: 88,
    blocksBullets: false,
  },
  {
    id: 'journalist',
    icon: '📸',
    color: 0xa78bfa,
    name: {
      pt: 'Jornalista Investigativo',
      en: 'Investigative Journalist',
    },
    role: {
      pt: 'Flashes que expõem e empurram inimigos em área.',
      en: 'Exposing flashes that stagger and push back enemies.',
    },
    fireCooldownMs: 1150,
    damage: 30,
    orbitRadius: 64,
    blocksBullets: true,
  },
];

/**
 * Allies earned by clearing Map 2 (river capital). Once unlocked they join the hiring rotation on
 * every map. Until their own sheets land they wear the drone / volunteer sprites, tinted.
 */
export const RIVER_ALLIES: AllyDef[] = [
  {
    id: 'boto',
    icon: '🐬',
    color: 0xf9a8d4,
    name: { pt: 'Boto Guardião', en: 'Guardian River Dolphin' },
    role: { pt: 'Salta sobre os inimigos com golpes rápidos e fortes.', en: 'Leaps at enemies with fast, heavy hits.' },
    fireCooldownMs: 640,
    damage: 26,
    orbitRadius: 80,
    blocksBullets: false,
    sheet: { key: 'river_ally_boto', path: assetUrl('/assets/maps/river/ally_boto_sheet.webp') },
  },
  {
    id: 'rede',
    icon: '🕸️',
    color: 0x5eead4,
    name: { pt: 'Rede Comunitária', en: 'Community Net' },
    role: { pt: 'Vizinhos com uma rede: seguram tiros e prendem quem chega perto.', en: 'Neighbours with a net: catch bullets and snare anyone close.' },
    fireCooldownMs: 1000,
    damage: 22,
    orbitRadius: 58,
    blocksBullets: true,
    sheet: { key: 'river_ally_rede', path: assetUrl('/assets/maps/river/ally_rede_sheet.webp') },
  },
];

/** Earned by clearing Map 3 (and freed from the mining camps while playing it): puts out nearby fires. */
export const BRIGADISTA: AllyDef = {
  id: 'brigadista',
  icon: '🚒',
  color: 0xfacc15,
  name: { pt: 'Brigadista', en: 'Forest Firefighter' },
  role: { pt: 'Jato d\'água: apaga focos perto dele e empurra inimigos.', en: 'Water jet: puts out nearby fires and pushes enemies back.' },
  fireCooldownMs: 820,
  damage: 22,
  orbitRadius: 76,
  blocksBullets: false,
  sheet: { key: 'fire_ally_brigadista', path: assetUrl('/assets/maps/fire/ally_brigadista_sheet.webp') },
};

/** Hiring rotation for a run: the base four, plus map-clear unlocks. */
export function allyPool(clearedMaps: readonly string[]): AllyDef[] {
  const pool = [...ALLIES];
  if (clearedMaps.includes('river')) pool.push(...RIVER_ALLIES);
  if (clearedMaps.includes('fire')) pool.push(BRIGADISTA);
  return pool;
}

/** Every ally that has its own sheet (for loading and animation setup). */
export const ALLY_SHEETS = [...RIVER_ALLIES, BRIGADISTA].flatMap((a) => (a.sheet ? [a.sheet] : []));
