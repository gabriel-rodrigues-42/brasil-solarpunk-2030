import type { LocalizedText } from '../i18n/translations';
import { assetUrl } from '../services/assetUrl';

export type AllyTypeId =
  | 'bodyguard'
  | 'solar_volunteer'
  | 'audit_drone'
  | 'journalist'
  | 'boto'
  | 'rede'
  | 'brigadista'
  // Phase 5 — 7 new allies (7 -> 14: 3 general civic + 4 Maps 5–8 unlocks)
  | 'bike_courier'
  | 'public_teacher'
  | 'solar_tech'
  | 'eng_cisterna'
  | 'biologa_campo'
  | 'eng_cooperado'
  | 'cientista_aberta';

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
    name: { pt: 'Guarda-Costas Cívico', en: 'Civic Bodyguard' },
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
    name: { pt: 'Voluntário Solar', en: 'Solar Volunteer' },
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
    name: { pt: 'Drone de Auditoria', en: 'Audit Drone' },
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
    name: { pt: 'Jornalista Investigativo', en: 'Investigative Journalist' },
    role: {
      pt: 'Flashes que expõem e empurram inimigos em área.',
      en: 'Exposing flashes that stagger and push back enemies.',
    },
    fireCooldownMs: 1150,
    damage: 30,
    orbitRadius: 64,
    blocksBullets: true,
  },
  {
    id: 'bike_courier',
    icon: '🚲',
    color: 0xf59e0b,
    name: { pt: 'Ciclista do Mutirão', en: 'Mutirão Bike Courier' },
    role: {
      pt: 'Órbita rápida que corta cercos com rajadas ágeis.',
      en: 'Fast orbit slicing through crowds with quick bursts.',
    },
    fireCooldownMs: 540,
    damage: 19,
    orbitRadius: 96,
    blocksBullets: false,
  },
  {
    id: 'public_teacher',
    icon: '📚',
    color: 0x34d399,
    name: { pt: 'Professora da Rede', en: 'Public School Teacher' },
    role: {
      pt: 'Pulso de clareza que desacelera hordas e protege Gabriel.',
      en: 'Clarity pulse that slows crowds and shields Gabriel.',
    },
    fireCooldownMs: 920,
    damage: 25,
    orbitRadius: 68,
    blocksBullets: true,
  },
  {
    id: 'solar_tech',
    icon: '🔋',
    color: 0xfde047,
    name: { pt: 'Técnico Fotovoltaico', en: 'Solar Grid Tech' },
    role: {
      pt: 'Dispara raios em cadeia que atingem múltiplos alvos.',
      en: 'Fires chaining solar arcs hitting multiple foes.',
    },
    fireCooldownMs: 820,
    damage: 23,
    orbitRadius: 82,
    blocksBullets: false,
  },
];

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
    role: {
      pt: 'Vizinhos com uma rede: seguram tiros e prendem quem chega perto.',
      en: 'Neighbours with a net: catch bullets and snare anyone close.',
    },
    fireCooldownMs: 1000,
    damage: 22,
    orbitRadius: 58,
    blocksBullets: true,
    sheet: { key: 'river_ally_rede', path: assetUrl('/assets/maps/river/ally_rede_sheet.webp') },
  },
];

export const BRIGADISTA: AllyDef = {
  id: 'brigadista',
  icon: '🚒',
  color: 0xfacc15,
  name: { pt: 'Brigadista', en: 'Forest Firefighter' },
  role: {
    pt: "Jato d'água: apaga focos perto dele e empurra inimigos.",
    en: 'Water jet: puts out nearby fires and pushes enemies back.',
  },
  fireCooldownMs: 820,
  damage: 22,
  orbitRadius: 76,
  blocksBullets: false,
  sheet: { key: 'fire_ally_brigadista', path: assetUrl('/assets/maps/fire/ally_brigadista_sheet.webp') },
};

/** Phase 5 — Maps 5–8 biome reward allies (1 per chapter). */
export const CAATINGA_ALLY: AllyDef = {
  id: 'eng_cisterna',
  icon: '🌵',
  color: 0xf59e0b,
  name: { pt: 'Engenheira de Cisternas', en: 'Cistern Engineer' },
  role: {
    pt: 'Lança jatos de vapor refrescante que curam e afastam cercos.',
    en: 'Fires cooling mist jets that push back crowds and steady morale.',
  },
  fireCooldownMs: 780,
  damage: 28,
  orbitRadius: 74,
  blocksBullets: true,
};

export const PANTANAL_ALLY: AllyDef = {
  id: 'biologa_campo',
  icon: '🦢',
  color: 0x2dd4bf,
  name: { pt: 'Bióloga do Pantanal', en: 'Pantanal Biologist' },
  role: {
    pt: 'Aciona drones-tuiuiú perfurantes que expõem invasores.',
    en: 'Deploys piercing jabiru drones that expose invaders.',
  },
  fireCooldownMs: 660,
  damage: 27,
  orbitRadius: 86,
  blocksBullets: false,
};

export const ATLANTICA_ALLY: AllyDef = {
  id: 'eng_cooperado',
  icon: '🚊',
  color: 0x10b981,
  name: { pt: 'Operador VLT Cooperado', en: 'Co-op VLT Engineer' },
  role: {
    pt: 'Dispara arcos elétricos explosivos e intercepta projéteis.',
    en: 'Fires explosive rail-arcs and intercepts enemy shots.',
  },
  fireCooldownMs: 860,
  damage: 32,
  orbitRadius: 66,
  blocksBullets: true,
};

export const ARAUCARIA_ALLY: AllyDef = {
  id: 'cientista_aberta',
  icon: '🔬',
  color: 0x38bdf8,
  name: { pt: 'Cientista da Cúpula 2030', en: 'Summit 2030 Scientist' },
  role: {
    pt: 'Relâmpagos hidrossolares em cadeia de alta potência.',
    en: 'High-output chaining hydro-solar lightning arcs.',
  },
  fireCooldownMs: 620,
  damage: 34,
  orbitRadius: 90,
  blocksBullets: true,
};

export const ALL_ALLIES: readonly AllyDef[] = [
  ...ALLIES,
  ...RIVER_ALLIES,
  BRIGADISTA,
  CAATINGA_ALLY,
  PANTANAL_ALLY,
  ATLANTICA_ALLY,
  ARAUCARIA_ALLY,
];

/**
 * Hiring rotation for a run: unlocked map-reward allies lead the rotation (newest biome first)
 * so every earned biome ally is guaranteed reachable within the squad cap, followed by base allies.
 */
export function allyPool(clearedMaps: readonly string[]): AllyDef[] {
  const unlockedSpecial: AllyDef[] = [];
  if (clearedMaps.includes('araucaria')) unlockedSpecial.push(ARAUCARIA_ALLY);
  if (clearedMaps.includes('atlantica')) unlockedSpecial.push(ATLANTICA_ALLY);
  if (clearedMaps.includes('pantanal')) unlockedSpecial.push(PANTANAL_ALLY);
  if (clearedMaps.includes('caatinga')) unlockedSpecial.push(CAATINGA_ALLY);
  if (clearedMaps.includes('fire')) unlockedSpecial.push(BRIGADISTA);
  if (clearedMaps.includes('river')) unlockedSpecial.push(...RIVER_ALLIES);
  return [...unlockedSpecial, ...ALLIES];
}

/** Every ally that has its own sheet (for loading and animation setup). */
export const ALLY_SHEETS = [...RIVER_ALLIES, BRIGADISTA].flatMap((a) => (a.sheet ? [a.sheet] : []));
