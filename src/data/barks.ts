import type { LocalizedText } from '../i18n/translations';

export interface BossStageDef {
  stage: number;
  spawnAtSec: number;
  isFinalBoss: boolean;
  name: LocalizedText;
  subtitle: LocalizedText;
  baseHp: number;
  /** Map art: texture key of this boss's own sheet (falls back to the Map 1 boss, tinted). */
  sheetKey?: string;
  tint?: number;
}

/** 3 escalating civic-satire bosses tied cleanly to the 4-District & 3-Phase Mandato arc */
export const BOSS_ROSTER: BossStageDef[] = [
  {
    stage: 1,
    spawnAtSec: 120,
    isFinalBoss: false,
    name: { pt: 'O Despachante-Mor', en: 'The Grand Red-Tape Broker' },
    subtitle: { pt: 'Chefe da Fase 1 • Guardião das Filas & Taxas', en: 'Phase 1 Boss • Keeper of Queues & Fees' },
    baseHp: 1800,
  },
  {
    stage: 2,
    spawnAtSec: 270,
    isFinalBoss: false,
    name: { pt: 'O Barão do Aditivo', en: 'The Kickback Baron' },
    subtitle: { pt: 'Chefe da Fase 2 • Mestre das Obras Superfaturadas', en: 'Phase 2 Boss • Master of Inflated Contracts' },
    baseHp: 6000,
  },
  {
    stage: 3,
    spawnAtSec: 400,
    isFinalBoss: true,
    name: { pt: 'O Cartel da Burocracia', en: 'The Bureaucracy Cartel' },
    subtitle: { pt: 'CHEFE FINAL • Derrote para 100% Solarpunk!', en: 'FINAL BOSS • Defeat for 100% Solarpunk!' },
    baseHp: 11000,
  },
];

export const GABRIEL_BARKS_LAW: LocalizedText[] = [
  { pt: '“Isso aqui é luz do sol, não é lobby!”', en: '“That’s pure sunlight, not backroom lobbying!”' },
  { pt: '“Medir, testar e consertar em público funciona!”', en: '“Measure, test, and fix in the open — it works!”' },
  { pt: '“Menos papelada, mais futuro pro Brasil!”', en: '“Less red tape, more future for Brazil!”' },
  { pt: '“Quando a regra é clara, o país avança!”', en: '“When the rules are transparent, the country moves!”' },
];

export const GABRIEL_BARKS_BOSS: LocalizedText[] = [
  { pt: '“Acabou o monopólio da burocracia!”', en: '“The monopoly on red tape ends today!”' },
  { pt: '“O Brasil merece transparência real!”', en: '“Brazil deserves real transparency!”' },
];

export const GABRIEL_BARKS_MUTIRAO: LocalizedText[] = [
  { pt: '“MUTIRÃO SOLAR! Todo mundo junto!”', en: '“SOLAR MUTIRÃO! Everyone together!”' },
  { pt: '“A força da gratidão limpa a cidade!”', en: '“The power of gratitude clears the streets!”' },
];

/** Map 2 (river capital): the flood profiteers. */
export const RIVER_BOSS_ROSTER: BossStageDef[] = [
  {
    stage: 1,
    spawnAtSec: 120,
    isFinalBoss: false,
    name: { pt: 'O Rei do Aterro', en: 'The Landfill King' },
    subtitle: { pt: 'Chefe da Fase 1 • Aterra o mangue pra vender lote', en: 'Phase 1 Boss • Buries the mangroves to sell lots' },
    baseHp: 2000,
    sheetKey: 'river_boss_aterro',
    tint: 0xd6b48a,
  },
  {
    stage: 2,
    spawnAtSec: 270,
    isFinalBoss: false,
    name: { pt: 'O Coronel da Balsa', en: 'The Ferry Colonel' },
    subtitle: { pt: 'Chefe da Fase 2 • Dono da única travessia', en: 'Phase 2 Boss • Owns the only crossing' },
    baseHp: 6600,
    sheetKey: 'river_boss_balsa',
    tint: 0xfdba74,
  },
  {
    stage: 3,
    spawnAtSec: 400,
    isFinalBoss: true,
    name: { pt: 'O Governador-Sombra', en: 'The Shadow Governor' },
    subtitle: { pt: 'CHEFE FINAL • Vendeu a água do povo. Derrote para 100%!', en: "FINAL BOSS • Sold the people's water. Defeat for 100%!" },
    baseHp: 12000,
    sheetKey: 'river_boss_sombra',
    tint: 0x7dd3fc,
  },
];
