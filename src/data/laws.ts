import type { LocalizedText } from '../i18n/translations';
import type { MapId } from './maps';
import type { WeaponId } from './weapons';

export type LawId =
  | 'cartorio_digital'
  | 'sistema_brasil'
  | 'desafio_dumont'
  | 'transparencia_radical'
  | 'energia_solar'
  | 'reindustrializacao_verde'
  | 'educacao_aberta'
  | 'cerrado_vivo'
  // Maps 1–4 map-specific laws (2 per map)
  | 'orcamento_participativo'
  | 'corredores_verdes'
  | 'drenagem_urbana'
  | 'protecao_mangues'
  | 'brigadas_florestais'
  | 'rastreabilidade_mineral'
  | 'transparencia_ativa'
  | 'regulacao_lobby'
  // Phase 5 — Maps 5–8 map-specific laws (2 per map, +8)
  | 'cisternas_agrivoltaicas'
  | 'arrendamento_eolico'
  | 'estatuto_pantanal'
  | 'corredores_ecologicos'
  | 'tarifa_zero_vlt'
  | 'encostas_vivas'
  | 'rede_limpa_integrada'
  | 'ciencia_aberta'
  // Phase 5 — 8 new national Solarpunk policy laws (16 -> 32 total)
  | 'agricultura_regenerativa'
  | 'saneamento_universal'
  | 'bioeconomia_nativa'
  | 'dados_abertos_ia'
  | 'cultura_viva'
  | 'cooperativas_solares'
  | 'saude_preventiva'
  | 'ferrovias_verdes';

export interface LawEffects {
  fixSpeedMult?: number;
  fixGratitudeMult?: number;
  districtBonusPct?: number;
  districtBonusHeal?: number;
  enemySlowPct?: number;
  fireRateMult?: number;
  moveSpeedMult?: number;
  dashShockwave?: boolean;
  damageMult?: number;
  areaBonus?: number;
  xpMult?: number;
  hpRegenPerSec?: number;
  maxHpBonus?: number;
  extraProjectiles?: number;
  gratitudeMult?: number;
  allyDamageMult?: number;
  // Map 2 (Maré Alta — flood tide)
  floodDurationMult?: number;
  floodDrainRadiusBonus?: number;
  instantDrainAround?: boolean;
  floodPeriodMult?: number;
  floodSlowResist?: number;
  // Map 3 (Serra do Fogo — wildfire & camps)
  fireSpreadMult?: number;
  fireExtinguishMult?: number;
  instantExtinguish?: boolean;
  campIgnitePeriodMult?: number;
  campDamageMult?: number;
  fireDrainMult?: number;
  // Map 4 (Brasília — plenary caucuses)
  zoneCaptureMult?: number;
  zoneVoteGainMult?: number;
  zoneFlipSlowMult?: number;
  flipperGapMult?: number;
  solarpunkInstant: number;
}

export interface LawDef {
  id: LawId;
  icon: string;
  accentColor: string;
  /** When set, only offered on this map (unless `evolutionWeaponId` is owned by the player). */
  mapId?: MapId;
  /** Reward weapon whose evolution requires this law: makes the law offerable on any map while that weapon is owned. */
  evolutionWeaponId?: WeaponId;
  /** Optional short source label for external public-policy references. */
  sourceLabel?: LocalizedText;
  title: LocalizedText;
  shortEffect: LocalizedText;
  realProposalSummary: LocalizedText;
  whyItMatters: LocalizedText;
  proposalUrl: LocalizedText;
  stage: LocalizedText;
  effects: LawEffects;
}

export const LAWS: LawDef[] = [
  {
    id: 'cartorio_digital',
    icon: '📜',
    accentColor: '#34d399',
    title: { pt: 'Cartório Digital', en: 'Digital Notary Office' },
    shortEffect: {
      pt: '+30% velocidade ao resolver Problemas Cívicos e lobistas ficam 14% mais lentos.',
      en: '+30% faster Civic Fixes & slows lobbyists by 14%.',
    },
    realProposalSummary: {
      pt: 'Elimina burocracia física e taxas abusivas na transferência de imóveis e registros com protocolo digital auditável.',
      en: 'Cuts physical red tape and excessive property-transfer fees via an auditable digital registry.',
    },
    whyItMatters: {
      pt: 'Famílias pagam milhares de reais e semanas de fila apenas para registrar um bem que já é delas.',
      en: 'Families spend thousands of reais and weeks in line just to register property they already own.',
    },
    proposalUrl: {
      pt: 'https://gabriel-rodrigues.com/projetos/cartorio-digital/',
      en: 'https://gabriel-rodrigues.com/en/projetos/cartorio-digital/',
    },
    stage: { pt: 'Proposta Aberta', en: 'Open Proposal' },
    effects: { fixSpeedMult: 1.3, enemySlowPct: 0.14, solarpunkInstant: 4 },
  },
  {
    id: 'sistema_brasil',
    icon: '💻',
    accentColor: '#38bdf8',
    title: { pt: 'Sistema Brasil (Linux & IA Fiscal)', en: 'Sistema Brasil (Open OS & Tax AI)' },
    shortEffect: {
      pt: '+22% cadência das armas, +22% dano dos aliados. Evolui Pulso Solar Nv.5!',
      en: '+22% fire rate, +22% ally damage. Evolves Solar Pulse Lv.5!',
    },
    realProposalSummary: {
      pt: 'Sistema operacional aberto brasileiro com loja auditada e IA fiscal baseada em regras claras para acabar com a caixa-preta.',
      en: 'Open national Linux OS with an audited app store and rule-checked tax AI for zero opacity.',
    },
    whyItMatters: {
      pt: 'Infraestrutura pública auditável reduz custos bilionários com licenças e fecha brechas de fraude.',
      en: 'Auditable public software saves billions in licenses and closes procurement loopholes.',
    },
    proposalUrl: {
      pt: 'https://gabriel-rodrigues.com/projetos/sistema-brasil/',
      en: 'https://gabriel-rodrigues.com/en/projetos/sistema-brasil/',
    },
    stage: { pt: 'Pesquisa Aberta', en: 'Open Research' },
    effects: { fireRateMult: 1.22, allyDamageMult: 1.22, solarpunkInstant: 5 },
  },
  {
    id: 'desafio_dumont',
    icon: '🚗',
    accentColor: '#facc15',
    title: { pt: 'Desafio Dumont (Veículo Modular)', en: 'The Dumont Challenge (Modular EV)' },
    shortEffect: {
      pt: '+20% velocidade e Dash dispara onda solar. Evolui Drones Dumont Nv.5!',
      en: '+20% move speed & Dash unleashes solar shockwave. Evolves Dumont Drones Lv.5!',
    },
    realProposalSummary: {
      pt: 'Competição nacional aberta para criar um veículo brasileiro modular, acessível, elétrico e simples de consertar.',
      en: 'Open national competition to design an affordable, modular, easily repairable Brazilian electric vehicle.',
    },
    whyItMatters: {
      pt: 'Mobilidade limpa e nacional barateia o transporte diário e gera engenharia de ponta no país.',
      en: 'Clean domestic mobility lowers daily transport costs and builds world-class local engineering.',
    },
    proposalUrl: {
      pt: 'https://gabriel-rodrigues.com/projetos/desafio-dumont/',
      en: 'https://gabriel-rodrigues.com/en/projetos/desafio-dumont/',
    },
    stage: { pt: 'Proposta Aberta', en: 'Open Proposal' },
    effects: { moveSpeedMult: 1.2, dashShockwave: true, solarpunkInstant: 5 },
  },
  {
    id: 'transparencia_radical',
    icon: '🔍',
    accentColor: '#fbbf24',
    title: { pt: 'Brasil Responde (Transparência)', en: 'Brasil Responde (Transparency)' },
    shortEffect: {
      pt: '+26% dano e +25% XP. Evolui Raio de Transparência Nv.5!',
      en: '+26% weapon damage & +25% XP. Evolves Transparency Beam Lv.5!',
    },
    realProposalSummary: {
      pt: 'Respostas públicas claras, prazos medidos e prestação de contas em tempo real — onde a luz entra, o lobby perde força.',
      en: 'Clear public accountability, measured SLAs, and real-time open data — sunlight beats shady lobbies.',
    },
    whyItMatters: {
      pt: 'Sem dados abertos e cobrança simples, desperdícios seguem invisíveis para quem paga a conta.',
      en: 'Without open data and clear tracking, public waste stays hidden from the taxpayers funding it.',
    },
    proposalUrl: {
      pt: 'https://gabriel-rodrigues.com/projetos/brasil-responde/',
      en: 'https://gabriel-rodrigues.com/en/projetos/brasil-responde/',
    },
    stage: { pt: 'Em Revisão Pública', en: 'In Public Review' },
    effects: { damageMult: 1.26, xpMult: 1.25, solarpunkInstant: 5 },
  },
  {
    id: 'energia_solar',
    icon: '☀️',
    accentColor: '#fde047',
    title: { pt: 'Cidade Esponja & Energia Limpa', en: 'Sponge City & Clean Energy' },
    shortEffect: {
      pt: '+30 Vida Máxima e regenera 1.4 HP por segundo automaticamente. Evolui Canhão Fotovoltaico Nv.5!',
      en: '+30 Max HP and automatically regenerates 1.4 HP per second. Evolves Photovoltaic Mortar Lv.5!',
    },
    realProposalSummary: {
      pt: 'Infraestrutura urbana que absorve chuvas fortes, evita enchentes, resfria bairros e integra energia solar comunitária.',
      en: 'Urban infrastructure that absorbs heavy rain, prevents floods, cools neighborhoods, and integrates solar power.',
    },
    whyItMatters: {
      pt: 'Todo verão enchentes e ilhas de calor destroem comércios e casas — cidades esponja transformam chuva em recurso.',
      en: 'Every summer floods and heat islands devastate neighborhoods — sponge cities turn rain into resilience.',
    },
    proposalUrl: {
      pt: 'https://gabriel-rodrigues.com/projetos/cidade-esponja/',
      en: 'https://gabriel-rodrigues.com/en/projetos/cidade-esponja/',
    },
    stage: { pt: 'Blueprint Solarpunk', en: 'Solarpunk Blueprint' },
    effects: { maxHpBonus: 30, hpRegenPerSec: 1.4, solarpunkInstant: 5 },
  },
  {
    id: 'reindustrializacao_verde',
    icon: '🏭',
    accentColor: '#2dd4bf',
    title: { pt: 'Reindustrialização Verde', en: 'Green Reindustrialization' },
    shortEffect: {
      pt: '+1 projétil extra em todas as armas e +20% Gratidão gerada. Evolui Ciclovia Solar Nv.5!',
      en: '+1 extra projectile on all weapons & +20% Gratitude earned. Evolves Solar Bike Lane Lv.5!',
    },
    realProposalSummary: {
      pt: 'Indústria brasileira de alto valor impulsionada por energia limpa, manufatura avançada e exportação de tecnologia verde.',
      en: 'High-value Brazilian industry powered by clean energy, advanced manufacturing, and green tech exports.',
    },
    whyItMatters: {
      pt: 'Exportar tecnologia limpa em vez de apenas matéria-prima multiplica renda e empregos qualificados.',
      en: 'Exporting clean tech instead of raw commodities multiplies wages and skilled jobs.',
    },
    proposalUrl: {
      pt: 'https://gabriel-rodrigues.com/projetos/reindustrializacao/',
      en: 'https://gabriel-rodrigues.com/en/projetos/reindustrializacao/',
    },
    stage: { pt: 'Proposta + Simulador', en: 'Proposal + Simulator' },
    effects: { extraProjectiles: 1, gratitudeMult: 1.2, solarpunkInstant: 4 },
  },
  {
    id: 'educacao_aberta',
    icon: '📚',
    accentColor: '#a78bfa',
    title: { pt: 'Moradia Que Vira Sua', en: 'Housing That Becomes Yours' },
    shortEffect: {
      pt: '+30% dano dos aliados, +20% XP e +18% Gratidão por ação. Evolui Onda Cívica Nv.5!',
      en: '+30% ally damage, +20% XP & +18% Gratitude earned. Evolves Civic Shockwave Lv.5!',
    },
    realProposalSummary: {
      pt: 'Modelos inteligentes de acesso à casa própria perto do trabalho e da escola, trocando aluguel eterno por patrimônio familiar.',
      en: 'Smart homeownership pathways near jobs and schools, turning endless rent into family equity.',
    },
    whyItMatters: {
      pt: 'Morar dignamente perto de onde você trabalha devolve horas de vida e segurança para cada família.',
      en: 'Dignified housing near work gives families back hours of daily life and lasting stability.',
    },
    proposalUrl: {
      pt: 'https://gabriel-rodrigues.com/projetos/moradia-que-vira-sua/',
      en: 'https://gabriel-rodrigues.com/en/projetos/moradia-que-vira-sua/',
    },
    stage: { pt: 'Proposta Aberta', en: 'Open Proposal' },
    effects: { allyDamageMult: 1.3, xpMult: 1.2, gratitudeMult: 1.18, solarpunkInstant: 4 },
  },
  {
    id: 'cerrado_vivo',
    icon: '🌳',
    accentColor: '#4ade80',
    title: { pt: 'Rua Boa (Sombra & Ipês)', en: 'Rua Boa (Shade & Ipê Streets)' },
    shortEffect: {
      pt: '+25 Vida Máxima, +12% velocidade e +25% velocidade nos consertos. Evolui Bomba de Sementes Nv.5!',
      en: '+25 Max HP, +12% move speed & +25% faster civic fixes. Evolves Seed Bomb Lv.5!',
    },
    realProposalSummary: {
      pt: 'Calçadas acessíveis, árvores nativas com sombra, iluminação segura e ruas pensadas para pessoas — não só carros.',
      en: 'Walkable sidewalks, native shade trees, safe lighting, and vibrant streets designed for people.',
    },
    whyItMatters: {
      pt: 'Ruas arborizadas e bem iluminadas derrubam a temperatura urbana, aquecem o comércio local e aumentam a segurança.',
      en: 'Tree-shaded, well-lit streets cut urban heat, boost neighborhood shops, and improve street safety.',
    },
    proposalUrl: {
      pt: 'https://gabriel-rodrigues.com/projetos/rua-boa/',
      en: 'https://gabriel-rodrigues.com/en/projetos/rua-boa/',
    },
    stage: { pt: 'Blueprint Solarpunk', en: 'Solarpunk Blueprint' },
    effects: { maxHpBonus: 25, moveSpeedMult: 1.12, fixSpeedMult: 1.25, solarpunkInstant: 4 },
  },
  // ---- Map 1 (Goiânia / Prefeitura) ----------------------------------------------------------
  {
    id: 'orcamento_participativo',
    mapId: 'goiania',
    icon: '🗳️',
    accentColor: '#facc15',
    sourceLabel: { pt: 'Wikipédia / Participatory Budgeting Project', en: 'Participatory Budgeting Project' },
    title: { pt: 'Orçamento Participativo', en: 'Participatory Budgeting' },
    shortEffect: {
      pt: '+35% velocidade e +35% Gratidão ao resolver Problemas Cívicos.',
      en: '+35% faster Civic Fixes & +35% Gratitude from Civic Fixes.',
    },
    realProposalSummary: {
      pt: 'Processo democrático em que moradores decidem diretamente onde investir parte do orçamento municipal em obras e serviços de bairro.',
      en: 'A democratic process where residents directly decide how to allocate part of a city budget toward neighborhood priorities.',
    },
    whyItMatters: {
      pt: 'Quem vive no bairro sabe exatamente qual escola, posto ou praça precisa de cuidado primeiro.',
      en: 'People living in a neighborhood know first-hand which clinic, school, or plaza needs funding most.',
    },
    proposalUrl: {
      pt: 'https://pt.wikipedia.org/wiki/Or%C3%A7amento_participativo',
      en: 'https://www.participatorybudgeting.org/about-pb/',
    },
    stage: { pt: 'Política Pública • Mapa 1', en: 'Public Policy • Map 1' },
    effects: { fixSpeedMult: 1.35, fixGratitudeMult: 1.35, solarpunkInstant: 5 },
  },
  {
    id: 'corredores_verdes',
    mapId: 'goiania',
    icon: '🌿',
    accentColor: '#22c55e',
    sourceLabel: { pt: 'Ministério do Meio Ambiente / WRI Cities', en: 'WRI Ross Center for Sustainable Cities' },
    title: { pt: 'Corredores Verdes Urbanos', en: 'Urban Green Corridors' },
    shortEffect: {
      pt: 'Liberar um bairro dá +6% Solarpunk extra e cura +30 HP; +15% velocidade.',
      en: 'Liberating a district gives +6% extra Solarpunk & heals +30 HP; +15% move speed.',
    },
    realProposalSummary: {
      pt: 'Redes contínuas de arborização, parques lineares e ciclovias sombreadas que conectam bairros, reduzem ilhas de calor e protegem nascentes.',
      en: 'Connected networks of street trees, linear parks, and shaded bike lanes that cool urban heat islands and link neighborhoods.',
    },
    whyItMatters: {
      pt: 'Cidades arborizadas chegam a ficar vários graus mais frescas e incentivam o deslocamento a pé e de bicicleta.',
      en: 'Tree-lined corridors noticeably lower urban heat and make walking and cycling safe and comfortable.',
    },
    proposalUrl: {
      pt: 'https://www.gov.br/mma/pt-br/assuntos/meio-ambiente-urbano-recursos-hidricos-qualidade-ambiental/cidades-verdes-resilientes',
      en: 'https://www.wri.org/cities',
    },
    stage: { pt: 'Política Pública • Mapa 1', en: 'Public Policy • Map 1' },
    effects: { districtBonusPct: 6, districtBonusHeal: 30, moveSpeedMult: 1.15, solarpunkInstant: 5 },
  },
  // ---- Map 2 (Maré Alta / Governo do Estado) -------------------------------------------------
  {
    id: 'drenagem_urbana',
    mapId: 'river',
    icon: '💧',
    accentColor: '#38bdf8',
    sourceLabel: { pt: 'ANA — Saneamento Básico', en: 'Sustainable Drainage Systems (SuDS)' },
    title: { pt: 'Plano de Drenagem Urbana', en: 'Urban Drainage Plan' },
    shortEffect: {
      pt: 'Enchentes duram −35%, jardins drenam área maior (drena ao redor agora) e +15% consertos.',
      en: 'Floods last −35%, drainage fixes dry a wider area (drains nearby now) & +15% fix speed.',
    },
    realProposalSummary: {
      pt: 'Planejamento por bacia hidrográfica com jardins de chuva, bacias de retenção e pisos permeáveis para escoar e infiltrar águas pluviais.',
      en: 'Watershed-scale stormwater planning using rain gardens, retention basins, and permeable surfaces to absorb floodwaters.',
    },
    whyItMatters: {
      pt: 'Sem drenagem planejada, cada chuva intensa alaga ruas, interrompe o transporte e causa prejuízos às famílias.',
      en: 'Without planned stormwater management, heavy rains flood streets, stall transit, and damage homes.',
    },
    proposalUrl: {
      pt: 'https://www.gov.br/ana/pt-br/assuntos/saneamento-basico',
      en: 'https://en.wikipedia.org/wiki/Sustainable_drainage_system',
    },
    stage: { pt: 'Política Pública • Mapa 2', en: 'Public Policy • Map 2' },
    effects: {
      floodDurationMult: 0.65,
      floodDrainRadiusBonus: 1,
      instantDrainAround: true,
      fixSpeedMult: 1.15,
      solarpunkInstant: 5,
    },
  },
  {
    id: 'protecao_mangues',
    mapId: 'river',
    icon: '🌊',
    accentColor: '#14b8a6',
    sourceLabel: { pt: 'ICMBio — PAN Manguezal', en: 'Global Mangrove Alliance' },
    title: { pt: 'Proteção de Manguezais e Várzeas', en: 'Mangrove & Floodplain Protection' },
    shortEffect: {
      pt: 'Maré sobe 35% mais devagar, reduz pela metade a lentidão na água e +20 Vida Máxima.',
      en: 'Flood tide rises 35% less often, halves water slow on Gabriel & +20 Max HP.',
    },
    realProposalSummary: {
      pt: 'Conservação e restauração de manguezais, igarapés e áreas de várzea como barreiras naturais contra cheias e erosão costeira.',
      en: 'Conserving and restoring mangroves, creeks, and natural floodplains as living buffers against storm surge and river flooding.',
    },
    whyItMatters: {
      pt: 'Mangues e várzeas preservados absorvem a força das marés e sustentam a pesca e a biodiversidade ribeirinha.',
      en: 'Intact mangroves and floodplains soak up rising tides while sustaining river biodiversity and local fisheries.',
    },
    proposalUrl: {
      pt: 'https://www.gov.br/icmbio/pt-br/assuntos/biodiversidade/pan/pan-manguezal',
      en: 'https://www.mangrovealliance.org/',
    },
    stage: { pt: 'Política Pública • Mapa 2', en: 'Public Policy • Map 2' },
    effects: { floodPeriodMult: 1.35, floodSlowResist: 0.5, maxHpBonus: 20, solarpunkInstant: 5 },
  },
  // ---- Map 3 (Serra do Fogo / Força-Tarefa Federal) ------------------------------------------
  {
    id: 'brigadas_florestais',
    mapId: 'fire',
    evolutionWeaponId: 'aviao_tanque',
    icon: '🚒',
    accentColor: '#0ea5e9',
    sourceLabel: { pt: 'IBAMA — Prevfogo / Manejo Integrado do Fogo', en: 'FAO — Integrated Fire Management' },
    title: { pt: 'Brigadas Florestais Permanentes', en: 'Permanent Forest Brigades' },
    shortEffect: {
      pt: 'Fogo se espalha −40%, alcance de combate ao fogo +45%, +20% dano aliados & +12% área. Evolui Avião-Tanque Nv.5!',
      en: 'Fire spreads −40%, extinguish reach +45%, +20% ally dmg & +12% area. Evolves Water Bomber Lv.5!',
    },
    realProposalSummary: {
      pt: 'Equipes profissionais e comunitárias de manejo integrado do fogo atuando o ano inteiro na prevenção, monitoramento e combate a incêndios florestais.',
      en: 'Year-round professional and community forest brigades trained in fire prevention, monitoring, and rapid wildfire suppression.',
    },
    whyItMatters: {
      pt: 'Brigadas permanentes com equipamento e moradores locais treinados apagam focos antes que virem incêndios gigantes.',
      en: 'Permanent, well-equipped local brigades stop ignitions early before they grow into destructive megafires.',
    },
    proposalUrl: {
      pt: 'https://www.gov.br/ibama/pt-br/assuntos/fiscalizacao-e-protecao-ambiental/manejo-integrado-do-fogo/prevfogo',
      en: 'https://www.fao.org/forestry/firemanagement/en/',
    },
    stage: { pt: 'Política Pública • Mapa 3', en: 'Public Policy • Map 3' },
    effects: {
      fireSpreadMult: 0.6,
      fireExtinguishMult: 1.45,
      instantExtinguish: true,
      allyDamageMult: 1.2,
      areaBonus: 0.12,
      solarpunkInstant: 5,
    },
  },
  {
    id: 'rastreabilidade_mineral',
    mapId: 'fire',
    icon: '🛰️',
    accentColor: '#f59e0b',
    sourceLabel: { pt: 'ANM — Agência Nacional de Mineração', en: 'World Bank — Extractive Governance' },
    title: { pt: 'Rastreabilidade de Minérios', en: 'Mineral Supply Traceability' },
    shortEffect: {
      pt: 'Garimpos acendem focos 45% mais devagar e recebem +40% dano; perda da floresta −25% e +15% dano.',
      en: 'Camps ignite fires 45% slower & take +40% damage; forest drain −25% & +15% weapon damage.',
    },
    realProposalSummary: {
      pt: 'Cadeia de custódia digital, notas fiscais eletrônicas e fiscalização georreferenciada para comprovar a origem legal de minérios e barrar o garimpo ilegal.',
      en: 'Digital chain-of-custody records, electronic invoices, and satellite verification to prove legal mineral origin and halt illegal mining.',
    },
    whyItMatters: {
      pt: 'Sem rastreamento rigoroso, ouro extraído de áreas protegidas entra no mercado formal e financia o desmatamento.',
      en: 'Without strict origin verification, gold mined in protected forests enters formal markets and funds destruction.',
    },
    proposalUrl: {
      pt: 'https://www.gov.br/anm/pt-br',
      en: 'https://www.worldbank.org/ext/en/topic/metals-and-minerals',
    },
    stage: { pt: 'Política Pública • Mapa 3', en: 'Public Policy • Map 3' },
    effects: {
      campIgnitePeriodMult: 1.45,
      campDamageMult: 1.4,
      fireDrainMult: 0.75,
      damageMult: 1.15,
      solarpunkInstant: 5,
    },
  },
  // ---- Map 4 (Brasília / Presidência) --------------------------------------------------------
  {
    id: 'transparencia_ativa',
    mapId: 'congress',
    evolutionWeaponId: 'caneta_reforma',
    icon: '👁️',
    accentColor: '#fbbf24',
    sourceLabel: { pt: 'CGU — Acesso à Informação', en: 'CGU — Public Transparency' },
    title: { pt: 'Lei da Transparência Ativa', en: 'Active Transparency Law' },
    shortEffect: {
      pt: 'Captura bancadas +45% mais rápido, bancadas geram +35% votos, +18% XP & +18% ✦. Evolui Caneta da Reforma Nv.5!',
      en: 'Capture caucuses +45% faster, held zones give +35% votes, +18% XP & +18% ✦. Evolves Reform Pen Lv.5!',
    },
    realProposalSummary: {
      pt: 'Publicação proativa de contratos, emendas, votações e despesas públicas em dados abertos legíveis por máquina, sem depender de pedido prévio.',
      en: 'Proactive publication of public contracts, budget amendments, and legislative votes in open, machine-readable formats.',
    },
    whyItMatters: {
      pt: 'Quando o orçamento e as votações são abertos em tempo real, a sociedade consegue acompanhar e cobrar cada decisão.',
      en: 'When budgets and floor votes are published in real time, citizens can audit and hold every decision accountable.',
    },
    proposalUrl: {
      pt: 'https://www.gov.br/acessoainformacao/pt-br',
      en: 'https://www.gov.br/cgu/pt-br/assuntos/transparencia-publica',
    },
    stage: { pt: 'Política Pública • Mapa 4', en: 'Public Policy • Map 4' },
    effects: {
      zoneCaptureMult: 1.45,
      zoneVoteGainMult: 1.35,
      xpMult: 1.18,
      gratitudeMult: 1.18,
      solarpunkInstant: 5,
    },
  },
  {
    id: 'regulacao_lobby',
    mapId: 'congress',
    icon: '⚖️',
    accentColor: '#a78bfa',
    sourceLabel: { pt: 'Transparência Internacional Brasil', en: 'Public Lobbying Regulation' },
    title: { pt: 'Regulação do Lobby e Conflito de Interesses', en: 'Lobbying & Conflict-of-Interest Rules' },
    shortEffect: {
      pt: 'Lobby vira bancadas −40% mais devagar, ondas de lobistas −35% e inimigos −12% velocidade.',
      en: 'Lobby flips caucuses −40% slower, flipper waves −35% & enemies −12% move speed.',
    },
    realProposalSummary: {
      pt: 'Regras claras de registro de representantes de interesse, agendas públicas de reuniões e quarentena para evitar conflitos de interesses.',
      en: 'Clear registries for interest representatives, public meeting logs, and cooling-off rules to prevent conflicts of interest.',
    },
    whyItMatters: {
      pt: 'Regular a representação de interesses traz as reuniões para a luz do dia e equilibra o acesso entre cidadãos e grandes grupos.',
      en: 'Regulating lobbying brings meetings into the open and levels access between citizens and powerful interest groups.',
    },
    proposalUrl: {
      pt: 'https://transparenciainternacional.org.br/',
      en: 'https://en.wikipedia.org/wiki/Lobbying',
    },
    stage: { pt: 'Política Pública • Mapa 4', en: 'Public Policy • Map 4' },
    effects: {
      zoneFlipSlowMult: 0.6,
      flipperGapMult: 1.35,
      enemySlowPct: 0.12,
      solarpunkInstant: 5,
    },
  },
  // ---- Map 5 (Caatinga — Chapada do Sol) -----------------------------------------------------
  {
    id: 'cisternas_agrivoltaicas',
    mapId: 'caatinga',
    icon: '🏜️',
    accentColor: '#f59e0b',
    sourceLabel: { pt: 'ASA Brasil — Programa Um Milhão de Cisternas', en: 'Semi-Arid Cisterns & Agrivoltaics' },
    title: { pt: 'Cisternas & Agrivoltaica', en: 'Cisterns & Agrivoltaic Shade' },
    shortEffect: {
      pt: '+35 Vida Máxima, +1,8 HP/s regeneração e +25% velocidade em Problemas Cívicos.',
      en: '+35 Max HP, +1.8 HP/s regeneration & +25% faster Civic Fixes.',
    },
    realProposalSummary: {
      pt: 'Combina cisternas familiares de captação de chuva com painéis solares elevados que fazem sombra para hortas produtivas no semiárido.',
      en: 'Pairs rainwater cisterns with elevated solar canopies that shade fertile community crops across the semi-arid Sertão.',
    },
    whyItMatters: {
      pt: 'Convivência inteligente com o semiárido acaba com a indústria da seca e gera água, alimento e energia no mesmo terreno.',
      en: 'Smart semi-arid engineering ends drought dependency by producing water, food, and clean energy on the same land.',
    },
    proposalUrl: { pt: 'https://www.asabrasil.org.br/', en: 'https://www.asabrasil.org.br/' },
    stage: { pt: 'Política Pública • Mapa 5', en: 'Public Policy • Map 5' },
    effects: { maxHpBonus: 35, hpRegenPerSec: 1.8, fixSpeedMult: 1.25, solarpunkInstant: 5 },
  },
  {
    id: 'arrendamento_eolico',
    mapId: 'caatinga',
    evolutionWeaponId: 'turbina_sertaneja',
    icon: '🌬️',
    accentColor: '#fbbf24',
    sourceLabel: { pt: 'Consórcio Nordeste — Energia Justa', en: 'Fair Wind-Royalty Leases' },
    title: { pt: 'Arrendamento Eólico Justo', en: 'Fair Community Wind Royalties' },
    shortEffect: {
      pt: '+22% dano, +18% área das armas & +22% Gratidão. Evolui Turbina Sertaneja Nv.5!',
      en: '+22% weapon damage, +18% area & +22% Gratitude. Evolves Sertão Wind Turbine Lv.5!',
    },
    realProposalSummary: {
      pt: 'Garante contratos transparentes e royalties diretos para famílias agricultoras e municípios onde parques eólicos são instalados.',
      en: 'Guarantees transparent lease contracts and direct revenue sharing for rural families and towns hosting wind farms.',
    },
    whyItMatters: {
      pt: 'A transição energética precisa enriquecer as comunidades sertanejas que cedem terra e vento, não só grandes fundos.',
      en: 'The clean energy transition must lift up the semi-arid communities supplying the land and wind.',
    },
    proposalUrl: { pt: 'https://www.consorcionordeste-ne.com.br/', en: 'https://www.consorcionordeste-ne.com.br/' },
    stage: { pt: 'Política Pública • Mapa 5', en: 'Public Policy • Map 5' },
    effects: { damageMult: 1.22, areaBonus: 0.18, gratitudeMult: 1.22, solarpunkInstant: 5 },
  },
  // ---- Map 6 (Pantanal — Corumbá das Águas) --------------------------------------------------
  {
    id: 'estatuto_pantanal',
    mapId: 'pantanal',
    icon: '🦢',
    accentColor: '#14b8a6',
    sourceLabel: { pt: 'Lei do Pantanal / Bioma Águas Vivas', en: 'Pantanal Wetlands Charter' },
    title: { pt: 'Estatuto das Águas do Pantanal', en: 'Pantanal Living Waters Charter' },
    shortEffect: {
      pt: 'Inimigos −16% vel., reduz lentidão na água pela metade e +25% velocidade nos consertos.',
      en: 'Enemies −16% speed, halves water slow & +25% faster Civic Fixes.',
    },
    realProposalSummary: {
      pt: 'Protege nascentes do planalto, regula o ciclo natural de cheias e financia a conservação das várzeas pantaneiras.',
      en: 'Protects highland headwaters, preserves natural flood pulses, and funds wetland conservation.',
    },
    whyItMatters: {
      pt: 'Sem proteger as cabeceiras dos rios que descem ao Pantanal, a maior planície alagável do planeta seca e queima.',
      en: 'Without protecting the upland springs feeding the Pantanal, the world’s largest tropical wetland dries out.',
    },
    proposalUrl: { pt: 'https://www.gov.br/mma/pt-br', en: 'https://www.gov.br/mma/pt-br' },
    stage: { pt: 'Política Pública • Mapa 6', en: 'Public Policy • Map 6' },
    effects: { enemySlowPct: 0.16, floodSlowResist: 0.5, fixSpeedMult: 1.25, solarpunkInstant: 5 },
  },
  {
    id: 'corredores_ecologicos',
    mapId: 'pantanal',
    evolutionWeaponId: 'drones_tuiuiu',
    icon: '🕊️',
    accentColor: '#2dd4bf',
    sourceLabel: { pt: 'ICMBio — Corredores de Biodiversidade', en: 'Biodiversity Corridors Initiative' },
    title: { pt: 'Corredores Ecológicos Vivos', en: 'Living Ecological Corridors' },
    shortEffect: {
      pt: '+24% cadência, +28% dano dos aliados & +20% XP. Evolui Esquadrão Tuiuiú Nv.5!',
      en: '+24% fire rate, +28% ally damage & +20% XP. Evolves Tuiuiú Wing Swarm Lv.5!',
    },
    realProposalSummary: {
      pt: 'Conecta reservas, matas ciliares e propriedades sustentáveis permitindo a livre travessia da fauna silvestre.',
      en: 'Links protected reserves, riverbanks, and sustainable ranches so wildlife thrives across the watershed.',
    },
    whyItMatters: {
      pt: 'Fauna conectada mantém o equilíbrio ecológico, impulsiona o ecoturismo comunitário e protege a água.',
      en: 'Connected habitats keep ecosystems resilient while powering local ecotourism and clean water.',
    },
    proposalUrl: { pt: 'https://www.gov.br/icmbio/pt-br', en: 'https://www.gov.br/icmbio/pt-br' },
    stage: { pt: 'Política Pública • Mapa 6', en: 'Public Policy • Map 6' },
    effects: { fireRateMult: 1.24, allyDamageMult: 1.28, xpMult: 1.2, solarpunkInstant: 5 },
  },
  // ---- Map 7 (Mata Atlântica — Porto Verde) --------------------------------------------------
  {
    id: 'tarifa_zero_vlt',
    mapId: 'atlantica',
    evolutionWeaponId: 'bonde_solar',
    icon: '🚊',
    accentColor: '#10b981',
    sourceLabel: { pt: 'Mobilidade Limpa — Rede Tarifa Zero', en: 'Zero-Fare Clean Transit Network' },
    title: { pt: 'Tarifa Zero & VLT Solar', en: 'Zero-Fare & Solar VLT Transit' },
    shortEffect: {
      pt: '+22% velocidade, Dash dispara onda solar & +25% Gratidão em consertos. Evolui Bonde VLT Nv.5!',
      en: '+22% move speed, Dash shockwave & +25% Fix Gratitude. Evolves Solar VLT Tram Lv.5!',
    },
    realProposalSummary: {
      pt: 'Substitui ônibus poluentes por bondes elétricos e ônibus a bateria gratuitos integrados a ciclovias e portos limpos.',
      en: 'Replaces smoky diesel buses with fare-free electric trams and clean commuter ferries linked to bike networks.',
    },
    whyItMatters: {
      pt: 'Transporte público gratuito e elétrico libera o orçamento familiar, limpa o ar das metrópoles e aquece o comércio.',
      en: 'Fare-free electric transit saves households money, clears coastal smog, and revitalizes city centers.',
    },
    proposalUrl: {
      pt: 'https://gabriel-rodrigues.com/projetos/desafio-dumont/',
      en: 'https://gabriel-rodrigues.com/en/projetos/desafio-dumont/',
    },
    stage: { pt: 'Política Pública • Mapa 7', en: 'Public Policy • Map 7' },
    effects: { moveSpeedMult: 1.22, dashShockwave: true, fixGratitudeMult: 1.25, solarpunkInstant: 5 },
  },
  {
    id: 'encostas_vivas',
    mapId: 'atlantica',
    icon: '🏔️',
    accentColor: '#34d399',
    sourceLabel: { pt: 'Pacto pela Restauração da Mata Atlântica', en: 'Atlantic Forest Restoration Pact' },
    title: { pt: 'Encostas Vivas & Drenagem Costeira', en: 'Living Slopes & Coastal Buffers' },
    shortEffect: {
      pt: 'Bairros liberados dão +8% Solarpunk & +35 HP; +25 Vida Máxima e +15% área.',
      en: 'Liberated districts give +8% Solarpunk & +35 HP; +25 Max HP & +15% area.',
    },
    realProposalSummary: {
      pt: 'Revegetação de encostas com espécies nativas, sistemas de alerta precoce e moradia segura contra deslizamentos.',
      en: 'Stabilizes urban hillsides with native Atlantic Forest roots, early warning telemetry, and resilient housing.',
    },
    whyItMatters: {
      pt: 'Encostas reflorestadas seguram a chuva extrema e salvam milhares de famílias nas serras litorâneas.',
      en: 'Forested hillsides hold back extreme rainfall and protect coastal hillside communities.',
    },
    proposalUrl: { pt: 'https://www.pactomataatlantica.org.br/', en: 'https://www.pactomataatlantica.org.br/' },
    stage: { pt: 'Política Pública • Mapa 7', en: 'Public Policy • Map 7' },
    effects: { districtBonusPct: 8, districtBonusHeal: 35, maxHpBonus: 25, areaBonus: 0.15, solarpunkInstant: 5 },
  },
  // ---- Map 8 (Serra Geral: Cúpula 2030 — Araucária) ------------------------------------------
  {
    id: 'rede_limpa_integrada',
    mapId: 'araucaria',
    evolutionWeaponId: 'arco_hidrossolar',
    icon: '⚡',
    accentColor: '#38bdf8',
    sourceLabel: { pt: 'SIN 100% Renovável — Integração Sul-Americana', en: '100% Renewable Continental Grid' },
    title: { pt: 'Rede Limpa Continental 2030', en: 'Continental Clean Grid 2030' },
    shortEffect: {
      pt: '+1 projétil extra, +22% dano & +20% cadência. Evolui Arco Hidrossolar Nv.5!',
      en: '+1 extra projectile, +22% damage & +20% fire rate. Evolves Hydro-Solar Arc Lv.5!',
    },
    realProposalSummary: {
      pt: 'Interliga hidrelétricas, parques eólicos do Nordeste, energia solar distribuída e armazenamento limpo em uma malha digital estável.',
      en: 'Interconnects hydro, wind, community solar, and clean storage into a resilient, blackout-proof digital grid.',
    },
    whyItMatters: {
      pt: 'O Brasil tem potencial para liderar o mundo com eletricidade limpa, barata e 100% livre de termelétricas fósseis.',
      en: 'Brazil can lead the world with clean, affordable electricity completely free of fossil backup plants.',
    },
    proposalUrl: {
      pt: 'https://gabriel-rodrigues.com/projetos/reindustrializacao/',
      en: 'https://gabriel-rodrigues.com/en/projetos/reindustrializacao/',
    },
    stage: { pt: 'Política Pública • Mapa 8', en: 'Public Policy • Map 8' },
    effects: { extraProjectiles: 1, damageMult: 1.22, fireRateMult: 1.2, solarpunkInstant: 6 },
  },
  {
    id: 'ciencia_aberta',
    mapId: 'araucaria',
    icon: '🔬',
    accentColor: '#a78bfa',
    sourceLabel: { pt: 'Cúpula 2030 — Ciência & Soberania Tecnológica', en: 'Open Science & Tech Sovereignty' },
    title: { pt: 'Ciência Aberta & Cúpula 2030', en: 'Open Science & Summit 2030' },
    shortEffect: {
      pt: '+30% XP, +25% dano dos aliados, +25% Gratidão e captura de zonas +35%.',
      en: '+30% XP, +25% ally damage, +25% Gratitude & +35% zone capture speed.',
    },
    realProposalSummary: {
      pt: 'Investimento contínuo em universidades públicas, laboratórios abertos e patentes livres para soluções climáticas brasileiras.',
      en: 'Sustained funding for public universities, open labs, and shared climate-tech patents across Brazil.',
    },
    whyItMatters: {
      pt: 'Soberania no século XXI nasce de pesquisa pública forte compartilhada com escolas, startups e cooperativas.',
      en: '21st-century prosperity grows from strong public research shared openly with schools and cooperatives.',
    },
    proposalUrl: {
      pt: 'https://gabriel-rodrigues.com/projetos/sistema-brasil/',
      en: 'https://gabriel-rodrigues.com/en/projetos/sistema-brasil/',
    },
    stage: { pt: 'Política Pública • Mapa 8', en: 'Public Policy • Map 8' },
    effects: { xpMult: 1.3, allyDamageMult: 1.25, gratitudeMult: 1.25, zoneCaptureMult: 1.35, solarpunkInstant: 6 },
  },
  // ---- Phase 5: 8 New National Solarpunk Policy Laws (Global Pool) ---------------------------
  {
    id: 'agricultura_regenerativa',
    icon: '🌾',
    accentColor: '#eab308',
    title: { pt: 'Agricultura Regenerativa', en: 'Regenerative Agriculture' },
    shortEffect: {
      pt: '+20% área das armas, +20 Vida Máxima & +1,2 HP/s. Evolui Cata-Vento do Cerrado Nv.5!',
      en: '+20% weapon area, +20 Max HP & +1.2 HP/s. Evolves Cerrado Pinwheel Lv.5!',
    },
    realProposalSummary: {
      pt: 'Crédito verde premiando fazendas que recuperam o solo, preservam nascentes e reduzem agrotóxicos.',
      en: 'Green farm credit rewarding soil regeneration, watershed protection, and pesticide-free harvests.',
    },
    whyItMatters: {
      pt: 'Solo vivo produz mais alimentos com menos seca, mais água limpa e comida mais saudável na mesa.',
      en: 'Living soil grows healthier food, stores rainwater, and resists extreme heatwaves.',
    },
    proposalUrl: {
      pt: 'https://gabriel-rodrigues.com/projetos/rua-boa/',
      en: 'https://gabriel-rodrigues.com/en/projetos/rua-boa/',
    },
    stage: { pt: 'Proposta Nacional', en: 'National Proposal' },
    effects: { areaBonus: 0.2, maxHpBonus: 20, hpRegenPerSec: 1.2, solarpunkInstant: 5 },
  },
  {
    id: 'saneamento_universal',
    icon: '🚰',
    accentColor: '#06b6d4',
    title: { pt: 'Saneamento & Rios Vivos', en: 'Universal Clean Water' },
    shortEffect: {
      pt: 'Inimigos −14% vel., +30 Vida Máxima & +20% consertos. Evolui Rede de Mangue Nv.5!',
      en: 'Enemies −14% speed, +30 Max HP & +20% fixes. Evolves Mangrove Snare Net Lv.5!',
    },
    realProposalSummary: {
      pt: 'Universaliza água tratada, coleta de esgoto e biorremediação natural de córregos em cada bairro.',
      en: 'Brings clean tap water, full sewage treatment, and natural creek restoration to every neighborhood.',
    },
    whyItMatters: {
      pt: 'Cada real investido em saneamento economiza quatro vezes em internações hospitalares e devolve os rios à cidade.',
      en: 'Every real invested in clean water multiplies public health savings and restores urban rivers.',
    },
    proposalUrl: {
      pt: 'https://gabriel-rodrigues.com/projetos/cidade-esponja/',
      en: 'https://gabriel-rodrigues.com/en/projetos/cidade-esponja/',
    },
    stage: { pt: 'Proposta Nacional', en: 'National Proposal' },
    effects: { enemySlowPct: 0.14, maxHpBonus: 30, fixSpeedMult: 1.2, solarpunkInstant: 5 },
  },
  {
    id: 'bioeconomia_nativa',
    icon: '🍃',
    accentColor: '#22c55e',
    title: { pt: 'Bioeconomia da Floresta em Pé', en: 'Standing-Forest Bioeconomy' },
    shortEffect: {
      pt: '+24% Gratidão, +18% dano & +1,2 HP/s. Evolui Pulso Agroflorestal Nv.5!',
      en: '+24% Gratitude, +18% damage & +1.2 HP/s. Evolves Agroforestry Pulse Lv.5!',
    },
    realProposalSummary: {
      pt: 'Indústria farmacêutica, cosmética e alimentícia de alto valor baseada em biodiversidade nativa e repartição justa.',
      en: 'High-value native bio-industry turning standing forests into lasting jobs and fair community income.',
    },
    whyItMatters: {
      pt: 'A floresta em pé vale muito mais em ciência, alimentos e biotecnologia do que derrubada.',
      en: 'A standing forest is worth vastly more in biotech and food than cleared pasture.',
    },
    proposalUrl: {
      pt: 'https://gabriel-rodrigues.com/projetos/reindustrializacao/',
      en: 'https://gabriel-rodrigues.com/en/projetos/reindustrializacao/',
    },
    stage: { pt: 'Proposta Nacional', en: 'National Proposal' },
    effects: { gratitudeMult: 1.24, damageMult: 1.18, hpRegenPerSec: 1.2, solarpunkInstant: 5 },
  },
  {
    id: 'dados_abertos_ia',
    icon: '🧠',
    accentColor: '#8b5cf6',
    title: { pt: 'IA Pública & Dados Abertos', en: 'Public AI & Open Data' },
    shortEffect: {
      pt: '+22% dano, +22% cadência & +18% XP. Evolui Prisma Cívico Nv.5!',
      en: '+22% damage, +22% fire rate & +18% XP. Evolves Civic Prism Lv.5!',
    },
    realProposalSummary: {
      pt: 'Algoritmos públicos auditáveis para detectar desvios em licitações e acelerar diagnósticos no SUS.',
      en: 'Auditable public AI tools catching procurement fraud and accelerating public-health diagnostics.',
    },
    whyItMatters: {
      pt: 'Tecnologia pública transparente coloca a inteligência artificial a serviço do cidadão comum.',
      en: 'Transparent public technology puts modern AI directly to work for everyday citizens.',
    },
    proposalUrl: {
      pt: 'https://gabriel-rodrigues.com/projetos/sistema-brasil/',
      en: 'https://gabriel-rodrigues.com/en/projetos/sistema-brasil/',
    },
    stage: { pt: 'Proposta Nacional', en: 'National Proposal' },
    effects: { damageMult: 1.22, fireRateMult: 1.22, xpMult: 1.18, solarpunkInstant: 5 },
  },
  {
    id: 'cultura_viva',
    icon: '🥁',
    accentColor: '#f43f5e',
    title: { pt: 'Pontos de Cultura Viva', en: 'Living Culture Hubs' },
    shortEffect: {
      pt: '+32% dano dos aliados, +15% velocidade & +18% área. Evolui Tambor do Mutirão Nv.5!',
      en: '+32% ally damage, +15% speed & +18% area. Evolves Mutirão Drumbeat Lv.5!',
    },
    realProposalSummary: {
      pt: 'Bibliotecas vivas, estúdios comunitários e praças culturais financiados em cada bairro do país.',
      en: 'Community libraries, music workshops, and neighborhood plazas funded across every district.',
    },
    whyItMatters: {
      pt: 'Cultura de bairro aproxima gerações, fortalece a identidade brasileira e movimenta a economia criativa.',
      en: 'Neighborhood culture brings generations together and energizes the local creative economy.',
    },
    proposalUrl: {
      pt: 'https://gabriel-rodrigues.com/projetos/rua-boa/',
      en: 'https://gabriel-rodrigues.com/en/projetos/rua-boa/',
    },
    stage: { pt: 'Proposta Nacional', en: 'National Proposal' },
    effects: { allyDamageMult: 1.32, moveSpeedMult: 1.15, areaBonus: 0.18, solarpunkInstant: 5 },
  },
  {
    id: 'cooperativas_solares',
    icon: '🔆',
    accentColor: '#facc15',
    title: { pt: 'Cooperativas Solares de Bairro', en: 'Neighborhood Solar Co-ops' },
    shortEffect: {
      pt: '+25% Gratidão em consertos, +18% cadência e +1 projétil extra.',
      en: '+25% Gratitude from Civic Fixes, +18% fire rate & +1 extra projectile.',
    },
    realProposalSummary: {
      pt: 'Permite que vizinhos e escolas compartilhem telhados solares e abatam a conta de luz coletivamente.',
      en: 'Lets neighbors and schools share rooftop solar panels and cut household power bills together.',
    },
    whyItMatters: {
      pt: 'Energia limpa deixa de ser luxo de poucos e vira economia imediata para toda a vizinhança.',
      en: 'Clean energy shifts from a luxury into instant bill relief for every household.',
    },
    proposalUrl: {
      pt: 'https://gabriel-rodrigues.com/projetos/cidade-esponja/',
      en: 'https://gabriel-rodrigues.com/en/projetos/cidade-esponja/',
    },
    stage: { pt: 'Proposta Nacional', en: 'National Proposal' },
    effects: { fixGratitudeMult: 1.25, fireRateMult: 1.18, extraProjectiles: 1, solarpunkInstant: 5 },
  },
  {
    id: 'saude_preventiva',
    icon: '🩺',
    accentColor: '#10b981',
    title: { pt: 'SUS Digital & Saúde Preventiva', en: 'Digital SUS & Preventive Care' },
    shortEffect: {
      pt: '+40 Vida Máxima, +1,8 HP/s regeneração e bairros curam +25 HP ao liberar.',
      en: '+40 Max HP, +1.8 HP/s regen & liberating districts heals +25 HP.',
    },
    realProposalSummary: {
      pt: 'Prontuário unificado, telemedicina nas UBS e prevenção ativa para reduzir filas antes da emergência.',
      en: 'Unified health records, neighborhood telemedicine, and proactive care that clears clinic lines.',
    },
    whyItMatters: {
      pt: 'Cuidar cedo na unidade do bairro salva vidas e desafoga os prontos-socorros da cidade inteira.',
      en: 'Early neighborhood care saves lives and keeps city hospitals ready for real emergencies.',
    },
    proposalUrl: {
      pt: 'https://gabriel-rodrigues.com/projetos/brasil-responde/',
      en: 'https://gabriel-rodrigues.com/en/projetos/brasil-responde/',
    },
    stage: { pt: 'Proposta Nacional', en: 'National Proposal' },
    effects: { maxHpBonus: 40, hpRegenPerSec: 1.8, districtBonusHeal: 25, solarpunkInstant: 5 },
  },
  {
    id: 'ferrovias_verdes',
    icon: '🚄',
    accentColor: '#0ea5e9',
    title: { pt: 'Malha Ferroviária Elétrica', en: 'Electric Rail Network' },
    shortEffect: {
      pt: '+18% velocidade, +20% dano & +20% velocidade nos consertos.',
      en: '+18% move speed, +20% weapon damage & +20% faster Civic Fixes.',
    },
    realProposalSummary: {
      pt: 'Reconecta regiões brasileiras por trens elétricos de carga e passageiros movidos a energia renovável.',
      en: 'Reconnects Brazilian regions with fast, clean electric freight and passenger rail.',
    },
    whyItMatters: {
      pt: 'Trens elétricos barateiam alimentos, cortam emissões de diesel e integram o país inteiro.',
      en: 'Electric trains cut food shipping costs, clear highway smog, and unite every region.',
    },
    proposalUrl: {
      pt: 'https://gabriel-rodrigues.com/projetos/reindustrializacao/',
      en: 'https://gabriel-rodrigues.com/en/projetos/reindustrializacao/',
    },
    stage: { pt: 'Proposta Nacional', en: 'National Proposal' },
    effects: { moveSpeedMult: 1.18, damageMult: 1.2, fixSpeedMult: 1.2, solarpunkInstant: 5 },
  },
];

export const LAWS_BY_ID: Record<LawId, LawDef> = Object.fromEntries(LAWS.map((l) => [l.id, l])) as Record<
  LawId,
  LawDef
>;

/**
 * Laws eligible to be offered in the Law Shop during a run:
 * - Global laws (no mapId) are always available.
 * - Map-specific laws are offered on their own map.
 * - Reward-weapon evolution laws also enter the pool on any map once the player owns the matching reward weapon.
 */
export function isLawAvailableForRun(
  law: LawDef,
  mapId: MapId,
  weaponLevels: Partial<Record<WeaponId, number>>,
): boolean {
  if (!law.mapId || law.mapId === mapId) return true;
  if (law.evolutionWeaponId && (weaponLevels[law.evolutionWeaponId] ?? 0) > 0) return true;
  return false;
}
