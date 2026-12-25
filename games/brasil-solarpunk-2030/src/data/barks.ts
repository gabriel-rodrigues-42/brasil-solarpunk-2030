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
    subtitle: {
      pt: 'Chefe da Fase 2 • Mestre das Obras Superfaturadas',
      en: 'Phase 2 Boss • Master of Inflated Contracts',
    },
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
    subtitle: {
      pt: 'Chefe da Fase 1 • Aterra o mangue pra vender lote',
      en: 'Phase 1 Boss • Buries the mangroves to sell lots',
    },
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
    subtitle: {
      pt: 'CHEFE FINAL • Vendeu a água do povo. Derrote para 100%!',
      en: "FINAL BOSS • Sold the people's water. Defeat for 100%!",
    },
    baseHp: 12000,
    sheetKey: 'river_boss_sombra',
    tint: 0x7dd3fc,
  },
];

/** Map 3 bosses: the financiers behind the illegal gold mining. */
export const FIRE_BOSS_ROSTER: BossStageDef[] = [
  {
    stage: 1,
    spawnAtSec: 120,
    isFinalBoss: false,
    name: { pt: 'O Atravessador do Ouro', en: 'The Gold Middleman' },
    subtitle: {
      pt: 'Chefe da Fase 1 • Compra o ouro sem perguntar de onde veio',
      en: 'Phase 1 Boss • Buys the gold, never asks where it came from',
    },
    baseHp: 2200,
    sheetKey: 'fire_boss_atravessador',
    tint: 0xfde68a,
  },
  {
    stage: 2,
    spawnAtSec: 270,
    isFinalBoss: false,
    name: { pt: 'O Patrão do Fogo', en: 'The Fire Boss' },
    subtitle: {
      pt: 'Chefe da Fase 2 • Anda no fogo e deixa rastro de chamas',
      en: 'Phase 2 Boss • Walks through fire, leaves a trail of flames',
    },
    baseHp: 7000,
    sheetKey: 'fire_boss_patrao',
    tint: 0xfb923c,
  },
  {
    stage: 3,
    spawnAtSec: 400,
    isFinalBoss: true,
    name: { pt: 'O Barão do Mercúrio', en: 'The Mercury Baron' },
    subtitle: {
      pt: 'CHEFE FINAL • Financia o garimpo e chama os aviões. Derrote para 100%!',
      en: 'FINAL BOSS • Bankrolls the mines and calls in the planes. Defeat for 100%!',
    },
    baseHp: 12800,
    sheetKey: 'fire_boss_barao',
    tint: 0xcbd5e1,
  },
];

/** Map 4 bosses: the lobby trio (roles, never real people). */
export const CONGRESS_BOSS_ROSTER: BossStageDef[] = [
  {
    stage: 1,
    spawnAtSec: 120,
    isFinalBoss: false,
    name: { pt: 'O Relator Fantasma', en: 'The Ghost Rapporteur' },
    subtitle: {
      pt: 'Chefe da Fase 1 • Some do mapa e esconde jabutis no texto',
      en: 'Phase 1 Boss • Vanishes and hides amendments in the bill',
    },
    baseHp: 2300,
    sheetKey: 'congress_boss_relator',
    tint: 0xcbd5e1,
  },
  {
    stage: 2,
    spawnAtSec: 270,
    isFinalBoss: false,
    name: { pt: 'O Rei do Centrão', en: 'The Kingmaker' },
    subtitle: {
      pt: 'Chefe da Fase 2 • Vira bancadas e compra capangas com malas de dinheiro',
      en: 'Phase 2 Boss • Flips caucuses and buys henchmen with cash bags',
    },
    baseHp: 7200,
    sheetKey: 'congress_boss_centrao',
    tint: 0xfde68a,
  },
  {
    stage: 3,
    spawnAtSec: 400,
    isFinalBoss: true,
    name: { pt: 'O Dono do Lobby', en: 'The Lobby Boss' },
    subtitle: {
      pt: 'CHEFE FINAL • Puxa as cordinhas de todos os chefes. Derrote para aprovar a reforma!',
      en: "FINAL BOSS • Pulls every boss's strings. Defeat him to pass the reform!",
    },
    baseHp: 13500,
    sheetKey: 'congress_boss_lobby',
    tint: 0xc4b5fd,
  },
];

/** Map 5 (Caatinga — Chapada do Sol) bosses. */
export const CAATINGA_BOSS_ROSTER: BossStageDef[] = [
  {
    stage: 1,
    spawnAtSec: 95,
    isFinalBoss: false,
    name: { pt: 'Barão do Carro-Pipa', en: 'Water-Truck Baron' },
    subtitle: { pt: 'CHEFE 1/3 • Lucra mantendo vilas sem cisterna!', en: 'BOSS 1/3 • Profits by keeping towns dry!' },
    baseHp: 2100,
    tint: 0xf59e0b,
  },
  {
    stage: 2,
    spawnAtSec: 235,
    isFinalBoss: false,
    name: { pt: 'Grileiro dos Ventos', en: 'Wind-Lease Grabber' },
    subtitle: {
      pt: 'CHEFE 2/3 • Quer roubar os royalties eólicos da comunidade!',
      en: 'BOSS 2/3 • Tries to seize community wind royalties!',
    },
    baseHp: 5600,
    tint: 0xfb923c,
  },
  {
    stage: 3,
    spawnAtSec: 390,
    isFinalBoss: true,
    name: { pt: 'Coronel da Seca', en: 'The Drought Colonel' },
    subtitle: {
      pt: 'CHEFE FINAL • Dono da velha indústria da seca. Derrube-o para iluminar a Chapada!',
      en: 'FINAL BOSS • Master of the manufactured drought. Defeat him to light the Chapada!',
    },
    baseHp: 14500,
    tint: 0xd97706,
  },
];

/** Map 6 (Pantanal — Corumbá das Águas) bosses. */
export const PANTANAL_BOSS_ROSTER: BossStageDef[] = [
  {
    stage: 1,
    spawnAtSec: 95,
    isFinalBoss: false,
    name: { pt: 'Desviador de Nascentes', en: 'Headwater Diverter' },
    subtitle: {
      pt: 'CHEFE 1/3 • Represa os rios antes de chegarem ao Pantanal!',
      en: 'BOSS 1/3 • Dams headwaters before they reach the wetlands!',
    },
    baseHp: 2350,
    tint: 0x2dd4bf,
  },
  {
    stage: 2,
    spawnAtSec: 235,
    isFinalBoss: false,
    name: { pt: 'Piloto da Pulverização', en: 'Toxic Spray Pilot' },
    subtitle: {
      pt: 'CHEFE 2/3 • Despeja agrotóxicos ilegais sobre as baías!',
      en: 'BOSS 2/3 • Dumps illegal agro-toxins over the lagoons!',
    },
    baseHp: 6200,
    tint: 0x14b8a6,
  },
  {
    stage: 3,
    spawnAtSec: 395,
    isFinalBoss: true,
    name: { pt: 'Barão do Veneno', en: 'The Toxin Baron' },
    subtitle: {
      pt: 'CHEFE FINAL • Contamina as águas do Pantanal. Derrote para selar o Pacto das Águas!',
      en: 'FINAL BOSS • Poisons the wetland arteries. Defeat him to seal the Waters Pact!',
    },
    baseHp: 15800,
    tint: 0x0d9488,
  },
];

/** Map 7 (Mata Atlântica — Porto Verde) bosses. */
export const ATLANTICA_BOSS_ROSTER: BossStageDef[] = [
  {
    stage: 1,
    spawnAtSec: 90,
    isFinalBoss: false,
    name: { pt: 'Senhor do Pedágio', en: 'Tollway Overlord' },
    subtitle: {
      pt: 'CHEFE 1/3 • Cobra tarifas abusivas e trava o transporte público!',
      en: 'BOSS 1/3 • Gouges commuters and blocks clean transit!',
    },
    baseHp: 2600,
    tint: 0x10b981,
  },
  {
    stage: 2,
    spawnAtSec: 230,
    isFinalBoss: false,
    name: { pt: 'Especulador de Encosta', en: 'Hillside Speculator' },
    subtitle: {
      pt: 'CHEFE 2/3 • Desmata a Serra do Mar para torres de concreto!',
      en: 'BOSS 2/3 • Clears Atlantic Forest slopes for grey towers!',
    },
    baseHp: 6900,
    tint: 0x059669,
  },
  {
    stage: 3,
    spawnAtSec: 395,
    isFinalBoss: true,
    name: { pt: 'Magnata do Diesel', en: 'The Diesel Tycoon' },
    subtitle: {
      pt: 'CHEFE FINAL • Controla frotas poluentes do cais. Derrote para eletrificar Porto Verde!',
      en: 'FINAL BOSS • Controls smog-belching port fleets. Defeat him to electrify Green Harbor!',
    },
    baseHp: 17200,
    tint: 0x047857,
  },
];

/** Map 8 (Serra Geral: Cúpula 2030 — Araucária) Grand Finale bosses. */
export const ARAUCARIA_BOSS_ROSTER: BossStageDef[] = [
  {
    stage: 1,
    spawnAtSec: 90,
    isFinalBoss: false,
    name: { pt: 'Sabotador do Apagão', en: 'Blackout Saboteur' },
    subtitle: {
      pt: 'CHEFE 1/3 • Corta linhas de transmissão renovável na Serra Geral!',
      en: 'BOSS 1/3 • Cuts renewable transmission lines in the highlands!',
    },
    baseHp: 2900,
    tint: 0x38bdf8,
  },
  {
    stage: 2,
    spawnAtSec: 230,
    isFinalBoss: false,
    name: { pt: 'Cartel Termelétrico', en: 'Coal-Grid Syndicate' },
    subtitle: {
      pt: 'CHEFE 2/3 • Impõe usinas fósseis caras durante a Cúpula 2030!',
      en: 'BOSS 2/3 • Pushes dirty backup plants during Summit 2030!',
    },
    baseHp: 7800,
    tint: 0x6366f1,
  },
  {
    stage: 3,
    spawnAtSec: 400,
    isFinalBoss: true,
    name: { pt: 'Consórcio Fóssil Global', en: 'Global Fossil Consortium' },
    subtitle: {
      pt: 'CHEFE FINAL DA CAMPANHA • A última barreira antes do Brasil Solarpunk 2030!',
      en: 'CAMPAIGN FINAL BOSS • The last barrier before Brasil Solarpunk 2030!',
    },
    baseHp: 19500,
    tint: 0x818cf8,
  },
];
