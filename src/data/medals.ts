import type { LocalizedText } from '../i18n/translations';

/**
 * Achievement medals ("Mural de Conquistas", v7.0 — 36 medals across all 8 maps & both acts).
 * Each medal awards a one-off meta Gratitude bonus (25–250 ✦) when earned.
 */
export type MedalId =
  | 'first_ole'
  | 'combo_max'
  | 'laws_4'
  | 'max_allies'
  | 'evolve_3'
  | 'fixes_20'
  | 'boss_goiania'
  | 'boss_river'
  | 'boss_fire'
  | 'boss_congress'
  | 'clear_goiania'
  | 'clear_river'
  | 'clear_fire'
  | 'clear_congress'
  | 'no_revive_clear'
  | 'win_all_kits'
  | 'free_mandate_5m'
  | 'pacts_3_clear'
  // Phase 5 — 18 new medals (18 -> 36)
  | 'boss_caatinga'
  | 'boss_pantanal'
  | 'boss_atlantica'
  | 'boss_araucaria'
  | 'clear_caatinga'
  | 'clear_pantanal'
  | 'clear_atlantica'
  | 'clear_araucaria'
  | 'clear_all_8_maps'
  | 'laws_8'
  | 'evolve_4'
  | 'relics_3'
  | 'pacts_5_clear'
  | 'pacts_7_clear'
  | 'free_mandate_10m'
  | 'expedition_clear_4'
  | 'expedition_clear_8'
  | 'full_set_4pc';

export interface MedalDef {
  id: MedalId;
  icon: string;
  /** Tailwind gradient classes for the medal medallion when earned. */
  accent: string;
  name: LocalizedText;
  condition: LocalizedText;
  gratitudeBonus: number;
}

export const MEDALS: readonly MedalDef[] = [
  {
    id: 'first_ole',
    icon: '⚡',
    accent: 'from-yellow-300 via-amber-400 to-orange-400',
    name: { pt: 'Primeiro OLÉ!', en: 'First OLÉ!' },
    condition: {
      pt: 'Acerte seu primeiro desvio perfeito OLÉ! com o Dash.',
      en: 'Land your first OLÉ! perfect dodge with Dash.',
    },
    gratitudeBonus: 25,
  },
  {
    id: 'combo_max',
    icon: '🔥',
    accent: 'from-orange-400 via-amber-400 to-yellow-300',
    name: { pt: 'Ritmo de Mutirão', en: 'Max Combo!' },
    condition: {
      pt: 'Alcance o multiplicador de combo ×2.0 em uma partida.',
      en: 'Reach the ×2.0 combo multiplier in a run.',
    },
    gratitudeBonus: 50,
  },
  {
    id: 'laws_4',
    icon: '📜',
    accent: 'from-amber-300 via-yellow-400 to-emerald-400',
    name: { pt: 'Bancada Ativa', en: 'Lawmaker' },
    condition: { pt: 'Aprove 4 leis em uma única partida.', en: 'Pass 4 laws in a single run.' },
    gratitudeBonus: 50,
  },
  {
    id: 'max_allies',
    icon: '🤝',
    accent: 'from-emerald-300 via-teal-400 to-cyan-400',
    name: { pt: 'Equipe Completa', en: 'Full Squad' },
    condition: {
      pt: 'Preencha todas as vagas de aliados em uma partida.',
      en: 'Fill every ally slot in a single run.',
    },
    gratitudeBonus: 50,
  },
  {
    id: 'fixes_20',
    icon: '🔧',
    accent: 'from-lime-300 via-emerald-400 to-green-500',
    name: { pt: 'Mão na Massa', en: 'Civic Hero' },
    condition: {
      pt: 'Resolva 20 problemas cívicos em uma única partida.',
      en: 'Fix 20 civic problems in a single run.',
    },
    gratitudeBonus: 50,
  },
  {
    id: 'evolve_3',
    icon: '⭐',
    accent: 'from-yellow-200 via-amber-400 to-yellow-500',
    name: { pt: 'Arsenal Solarpunk', en: 'Solarpunk Arsenal' },
    condition: { pt: 'Evolua 3 armas diferentes na mesma partida.', en: 'Evolve 3 different weapons in one run.' },
    gratitudeBonus: 100,
  },
  {
    id: 'boss_goiania',
    icon: '🏛️',
    accent: 'from-emerald-300 via-lime-400 to-yellow-300',
    name: { pt: 'Fim da Papelada', en: 'Red Tape Shredded' },
    condition: {
      pt: 'Derrote o Cartel da Burocracia (chefe final do Mapa 1).',
      en: 'Defeat the Bureaucracy Cartel (Map 1 final boss).',
    },
    gratitudeBonus: 50,
  },
  {
    id: 'boss_river',
    icon: '🌊',
    accent: 'from-sky-300 via-cyan-400 to-teal-400',
    name: { pt: 'Água do Povo', en: "People's River" },
    condition: {
      pt: 'Derrote o Governador-Sombra (chefe final do Mapa 2).',
      en: 'Defeat the Shadow Governor (Map 2 final boss).',
    },
    gratitudeBonus: 75,
  },
  {
    id: 'boss_fire',
    icon: '🌳',
    accent: 'from-orange-400 via-emerald-400 to-green-500',
    name: { pt: 'Guardião da Floresta', en: 'Forest Guardian' },
    condition: {
      pt: 'Derrote o Barão do Mercúrio (chefe final do Mapa 3).',
      en: 'Defeat the Mercury Baron (Map 3 final boss).',
    },
    gratitudeBonus: 100,
  },
  {
    id: 'boss_congress',
    icon: '⚖️',
    accent: 'from-violet-300 via-amber-300 to-yellow-400',
    name: { pt: 'Voz do Plenário', en: 'Floor Champion' },
    condition: {
      pt: 'Derrote O Dono do Lobby (chefe final do Mapa 4).',
      en: 'Defeat The Lobby Boss (Map 4 final boss).',
    },
    gratitudeBonus: 125,
  },
  {
    id: 'clear_goiania',
    icon: '☀️',
    accent: 'from-yellow-300 via-emerald-400 to-teal-400',
    name: { pt: 'Prefeitura Iluminada', en: 'City Hall Lit' },
    condition: { pt: 'Conclua o mandato da Prefeitura (Mapa 1).', en: 'Clear City Hall (Map 1).' },
    gratitudeBonus: 50,
  },
  {
    id: 'clear_river',
    icon: '🐬',
    accent: 'from-cyan-300 via-teal-400 to-emerald-400',
    name: { pt: 'Maré Vencida', en: 'Tide Tamed' },
    condition: { pt: 'Conclua o mandato do Governo do Estado (Mapa 2).', en: 'Clear State Government (Map 2).' },
    gratitudeBonus: 75,
  },
  {
    id: 'clear_fire',
    icon: '✈️',
    accent: 'from-emerald-400 via-lime-400 to-amber-300',
    name: { pt: 'Amazônia Viva', en: 'Living Amazon' },
    condition: { pt: 'Conclua o mandato da Força-Tarefa Federal (Mapa 3).', en: 'Clear Federal Task Force (Map 3).' },
    gratitudeBonus: 100,
  },
  {
    id: 'clear_congress',
    icon: '🖋️',
    accent: 'from-amber-300 via-yellow-400 to-orange-400',
    name: { pt: 'Reforma Aprovada', en: 'Reform Signed' },
    condition: { pt: 'Conclua o mandato da Presidência (Mapa 4).', en: 'Clear Presidency (Map 4).' },
    gratitudeBonus: 150,
  },
  {
    id: 'no_revive_clear',
    icon: '🛡️',
    accent: 'from-sky-300 via-emerald-400 to-lime-300',
    name: { pt: 'De Pé Até o Fim', en: 'Standing Tall' },
    condition: { pt: 'Vença qualquer mapa sem usar o reviver.', en: 'Clear any map without using the revive.' },
    gratitudeBonus: 100,
  },
  {
    id: 'win_all_kits',
    icon: '🎯',
    accent: 'from-pink-300 via-amber-300 to-emerald-400',
    name: { pt: 'Mestre do Arsenal', en: 'Kit Master' },
    condition: {
      pt: 'Vença um mapa com cada uma das 4 armas iniciais clássicas.',
      en: 'Win a map with each of the 4 classic starting weapons.',
    },
    gratitudeBonus: 125,
  },
  {
    id: 'free_mandate_5m',
    icon: '♾️',
    accent: 'from-violet-400 via-fuchsia-400 to-amber-300',
    name: { pt: 'Mandato Inabalável', en: 'Unstoppable Mandate' },
    condition: { pt: 'Sobreviva 5 minutos no modo Mandato Livre.', en: 'Survive 5 minutes in Free Mandate mode.' },
    gratitudeBonus: 100,
  },
  {
    id: 'pacts_3_clear',
    icon: '👑',
    accent: 'from-rose-400 via-amber-400 to-yellow-300',
    name: { pt: 'Mandato Lendário ★★★', en: 'Legendary Mandate ★★★' },
    condition: {
      pt: 'Vença qualquer mapa com 3+ pactos do Mandato Difícil ativos.',
      en: 'Clear any map with 3+ Hard Mandate pacts active.',
    },
    gratitudeBonus: 150,
  },
  // ── Phase 5: 18 New Medals (Maps 5–8 + Mastery) ────────────────────────────
  {
    id: 'boss_caatinga',
    icon: '🌵',
    accent: 'from-amber-400 via-orange-400 to-yellow-300',
    name: { pt: 'Fim da Seca Fabricada', en: 'Drought Racket Ended' },
    condition: {
      pt: 'Derrote o Coronel da Seca (chefe final do Mapa 5).',
      en: 'Defeat the Drought Colonel (Map 5 final boss).',
    },
    gratitudeBonus: 125,
  },
  {
    id: 'boss_pantanal',
    icon: '🦢',
    accent: 'from-teal-300 via-cyan-400 to-emerald-400',
    name: { pt: 'Águas Limpas', en: 'Clear Wetlands' },
    condition: {
      pt: 'Derrote o Barão do Veneno (chefe final do Mapa 6).',
      en: 'Defeat the Toxin Baron (Map 6 final boss).',
    },
    gratitudeBonus: 150,
  },
  {
    id: 'boss_atlantica',
    icon: '🚊',
    accent: 'from-emerald-300 via-green-400 to-sky-400',
    name: { pt: 'Porto Eletrificado', en: 'Electrified Harbor' },
    condition: {
      pt: 'Derrote o Magnata do Diesel (chefe final do Mapa 7).',
      en: 'Defeat the Diesel Tycoon (Map 7 final boss).',
    },
    gratitudeBonus: 175,
  },
  {
    id: 'boss_araucaria',
    icon: '⚡',
    accent: 'from-sky-300 via-indigo-400 to-amber-300',
    name: { pt: 'Luz Continental', en: 'Continental Light' },
    condition: {
      pt: 'Derrote o Consórcio Fóssil Global (chefe final do Mapa 8).',
      en: 'Defeat the Global Fossil Consortium (Map 8 final boss).',
    },
    gratitudeBonus: 225,
  },
  {
    id: 'clear_caatinga',
    icon: '🌬️',
    accent: 'from-amber-300 via-yellow-400 to-orange-400',
    name: { pt: 'Chapada do Sol', en: 'Sunlit Chapada' },
    condition: { pt: 'Conclua o Consórcio do Semiárido (Mapa 5).', en: 'Clear the Semi-Arid Consortium (Map 5).' },
    gratitudeBonus: 125,
  },
  {
    id: 'clear_pantanal',
    icon: '🕊️',
    accent: 'from-cyan-300 via-teal-400 to-lime-300',
    name: { pt: 'Pacto das Águas', en: 'Waters Pact' },
    condition: { pt: 'Conclua Corumbá das Águas (Mapa 6).', en: 'Clear Corumbá das Águas (Map 6).' },
    gratitudeBonus: 150,
  },
  {
    id: 'clear_atlantica',
    icon: '🌿',
    accent: 'from-emerald-400 via-teal-400 to-cyan-300',
    name: { pt: 'Porto Verde', en: 'Green Harbor' },
    condition: { pt: 'Conclua a Autoridade Portuária Verde (Mapa 7).', en: 'Clear Green Port Authority (Map 7).' },
    gratitudeBonus: 175,
  },
  {
    id: 'clear_araucaria',
    icon: '🏔️',
    accent: 'from-yellow-200 via-amber-400 to-sky-400',
    name: { pt: 'Brasil 2030 Realizado', en: 'Brasil 2030 Fulfilled' },
    condition: {
      pt: 'Conclua a Cúpula 2030 na Serra Geral (Mapa 8).',
      en: 'Clear Summit 2030 in Serra Geral (Map 8).',
    },
    gratitudeBonus: 250,
  },
  {
    id: 'clear_all_8_maps',
    icon: '🇧🇷',
    accent: 'from-emerald-400 via-yellow-300 to-sky-400',
    name: { pt: 'Oito Biomas Solares', en: 'Eight Solar Biomes' },
    condition: { pt: 'Conclua todos os 8 mapas da campanha Solarpunk.', en: 'Clear all 8 campaign maps.' },
    gratitudeBonus: 250,
  },
  {
    id: 'laws_8',
    icon: '🏛️',
    accent: 'from-yellow-300 via-amber-400 to-emerald-400',
    name: { pt: 'Constituição Solar', en: 'Solar Constitution' },
    condition: { pt: 'Aprove 8 leis em uma única partida.', en: 'Pass 8 laws in a single run.' },
    gratitudeBonus: 100,
  },
  {
    id: 'evolve_4',
    icon: '🌟',
    accent: 'from-amber-200 via-yellow-400 to-orange-400',
    name: { pt: 'Quarteto Evoluído', en: 'Quad Evolution' },
    condition: { pt: 'Evolua todas as 4 armas na mesma partida.', en: 'Evolve all 4 weapon slots in a single run.' },
    gratitudeBonus: 150,
  },
  {
    id: 'relics_3',
    icon: '🧺',
    accent: 'from-orange-300 via-amber-400 to-lime-300',
    name: { pt: 'Colecionador da Feira', en: 'Market Collector' },
    condition: {
      pt: 'Adquira 3 relíquias da Feira Livre na mesma partida.',
      en: 'Buy 3 Street-Market relics in one run.',
    },
    gratitudeBonus: 75,
  },
  {
    id: 'pacts_5_clear',
    icon: '🔥',
    accent: 'from-rose-400 via-orange-400 to-amber-300',
    name: { pt: 'Mandato Titânico', en: 'Titanic Mandate' },
    condition: {
      pt: 'Vença qualquer mapa com 5+ pactos ativos.',
      en: 'Clear any map with 5+ Hard Mandate pacts active.',
    },
    gratitudeBonus: 200,
  },
  {
    id: 'pacts_7_clear',
    icon: '💎',
    accent: 'from-fuchsia-400 via-amber-300 to-cyan-300',
    name: { pt: 'Soberania Absoluta', en: 'Absolute Sovereignty' },
    condition: {
      pt: 'Vença qualquer mapa com todos os 7 pactos ativos.',
      en: 'Clear any map with all 7 Hard Mandate pacts active.',
    },
    gratitudeBonus: 250,
  },
  {
    id: 'free_mandate_10m',
    icon: '⏳',
    accent: 'from-indigo-400 via-violet-400 to-amber-300',
    name: { pt: 'Década Solar', en: 'Solar Decade' },
    condition: { pt: 'Sobreviva 10 minutos no modo Mandato Livre.', en: 'Survive 10 minutes in Free Mandate mode.' },
    gratitudeBonus: 175,
  },
  {
    id: 'expedition_clear_4',
    icon: '🧭',
    accent: 'from-emerald-300 via-teal-400 to-amber-300',
    name: { pt: 'Batedor da Parte I', en: 'Part I Pathfinder' },
    condition: {
      pt: 'Conclua o Ato I (Expedição) em 4 mapas diferentes.',
      en: 'Clear Act I (Expedition) on 4 different maps.',
    },
    gratitudeBonus: 125,
  },
  {
    id: 'expedition_clear_8',
    icon: '🗺️',
    accent: 'from-amber-300 via-emerald-400 to-sky-400',
    name: { pt: 'Explorador do Brasil 2030', en: 'Brasil 2030 Explorer' },
    condition: {
      pt: 'Conclua o Ato I (Expedição) em todos os 8 biomas.',
      en: 'Clear Act I (Expedition) across all 8 biomes.',
    },
    gratitudeBonus: 250,
  },
  {
    id: 'full_set_4pc',
    icon: '✨',
    accent: 'from-yellow-300 via-emerald-300 to-cyan-300',
    name: { pt: 'Conjunto do Bioma 4/4', en: 'Full 4/4 Biome Set' },
    condition: { pt: 'Equipe 4 peças de equipamento do mesmo bioma.', en: 'Equip 4 gear pieces from the same biome.' },
    gratitudeBonus: 100,
  },
];

export const MEDALS_BY_ID: Record<MedalId, MedalDef> = Object.fromEntries(MEDALS.map((m) => [m.id, m])) as Record<
  MedalId,
  MedalDef
>;

export const isMedalId = (id: unknown): id is MedalId => typeof id === 'string' && id in MEDALS_BY_ID;
