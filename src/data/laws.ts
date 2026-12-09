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
  // v6.5 Map-specific laws (2 per map, Maps 1–4)
  | 'orcamento_participativo'
  | 'corredores_verdes'
  | 'drenagem_urbana'
  | 'protecao_mangues'
  | 'brigadas_florestais'
  | 'rastreabilidade_mineral'
  | 'transparencia_ativa'
  | 'regulacao_lobby';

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
    title: {
      pt: 'Cartório Digital',
      en: 'Digital Notary Office',
    },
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
    effects: {
      fixSpeedMult: 1.3,
      enemySlowPct: 0.14,
      solarpunkInstant: 4,
    },
  },
  {
    id: 'sistema_brasil',
    icon: '💻',
    accentColor: '#38bdf8',
    title: {
      pt: 'Sistema Brasil (Linux & IA Fiscal)',
      en: 'Sistema Brasil (Open OS & Tax AI)',
    },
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
    effects: {
      fireRateMult: 1.22,
      allyDamageMult: 1.22,
      solarpunkInstant: 5,
    },
  },
  {
    id: 'desafio_dumont',
    icon: '🚗',
    accentColor: '#facc15',
    title: {
      pt: 'Desafio Dumont (Veículo Modular)',
      en: 'The Dumont Challenge (Modular EV)',
    },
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
    effects: {
      moveSpeedMult: 1.2,
      dashShockwave: true,
      solarpunkInstant: 5,
    },
  },
  {
    id: 'transparencia_radical',
    icon: '🔍',
    accentColor: '#fbbf24',
    title: {
      pt: 'Brasil Responde (Transparência)',
      en: 'Brasil Responde (Transparency)',
    },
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
    effects: {
      damageMult: 1.26,
      xpMult: 1.25,
      solarpunkInstant: 5,
    },
  },
  {
    id: 'energia_solar',
    icon: '☀️',
    accentColor: '#fde047',
    title: {
      pt: 'Cidade Esponja & Energia Limpa',
      en: 'Sponge City & Clean Energy',
    },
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
    effects: {
      maxHpBonus: 30,
      hpRegenPerSec: 1.4,
      solarpunkInstant: 5,
    },
  },
  {
    id: 'reindustrializacao_verde',
    icon: '🏭',
    accentColor: '#2dd4bf',
    title: {
      pt: 'Reindustrialização Verde',
      en: 'Green Reindustrialization',
    },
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
    effects: {
      extraProjectiles: 1,
      gratitudeMult: 1.2,
      solarpunkInstant: 4,
    },
  },
  {
    id: 'educacao_aberta',
    icon: '📚',
    accentColor: '#a78bfa',
    title: {
      pt: 'Moradia Que Vira Sua',
      en: 'Housing That Becomes Yours',
    },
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
    effects: {
      allyDamageMult: 1.3,
      xpMult: 1.2,
      gratitudeMult: 1.18,
      solarpunkInstant: 4,
    },
  },
  {
    id: 'cerrado_vivo',
    icon: '🌳',
    accentColor: '#4ade80',
    title: {
      pt: 'Rua Boa (Sombra & Ipês)',
      en: 'Rua Boa (Shade & Ipê Streets)',
    },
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
    effects: {
      maxHpBonus: 25,
      moveSpeedMult: 1.12,
      fixSpeedMult: 1.25,
      solarpunkInstant: 4,
    },
  },
  // ---- Map 1 (Goiânia / Prefeitura) — Civic fixes & district bonuses -------------------------
  {
    id: 'orcamento_participativo',
    mapId: 'goiania',
    icon: '🗳️',
    accentColor: '#facc15',
    sourceLabel: { pt: 'Wikipédia / Participatory Budgeting Project', en: 'Participatory Budgeting Project' },
    title: {
      pt: 'Orçamento Participativo',
      en: 'Participatory Budgeting',
    },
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
    effects: {
      fixSpeedMult: 1.35,
      fixGratitudeMult: 1.35,
      solarpunkInstant: 5,
    },
  },
  {
    id: 'corredores_verdes',
    mapId: 'goiania',
    icon: '🌿',
    accentColor: '#22c55e',
    sourceLabel: { pt: 'Ministério do Meio Ambiente / WRI Cities', en: 'WRI Ross Center for Sustainable Cities' },
    title: {
      pt: 'Corredores Verdes Urbanos',
      en: 'Urban Green Corridors',
    },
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
    effects: {
      districtBonusPct: 6,
      districtBonusHeal: 30,
      moveSpeedMult: 1.15,
      solarpunkInstant: 5,
    },
  },
  // ---- Map 2 (Maré Alta / Governo do Estado) — Flood tide & drainage -------------------------
  {
    id: 'drenagem_urbana',
    mapId: 'river',
    icon: '💧',
    accentColor: '#38bdf8',
    sourceLabel: { pt: 'ANA — Saneamento Básico', en: 'Sustainable Drainage Systems (SuDS)' },
    title: {
      pt: 'Plano de Drenagem Urbana',
      en: 'Urban Drainage Plan',
    },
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
    title: {
      pt: 'Proteção de Manguezais e Várzeas',
      en: 'Mangrove & Floodplain Protection',
    },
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
    effects: {
      floodPeriodMult: 1.35,
      floodSlowResist: 0.5,
      maxHpBonus: 20,
      solarpunkInstant: 5,
    },
  },
  // ---- Map 3 (Serra do Fogo / Força-Tarefa Federal) — Wildfire & mining camps ----------------
  {
    id: 'brigadas_florestais',
    mapId: 'fire',
    evolutionWeaponId: 'aviao_tanque',
    icon: '🚒',
    accentColor: '#0ea5e9',
    sourceLabel: { pt: 'IBAMA — Prevfogo / Manejo Integrado do Fogo', en: 'FAO — Integrated Fire Management' },
    title: {
      pt: 'Brigadas Florestais Permanentes',
      en: 'Permanent Forest Brigades',
    },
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
    title: {
      pt: 'Rastreabilidade de Minérios',
      en: 'Mineral Supply Traceability',
    },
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
  // ---- Map 4 (Brasília / Presidência) — Plenary caucuses & vote tug-of-war -------------------
  {
    id: 'transparencia_ativa',
    mapId: 'congress',
    evolutionWeaponId: 'caneta_reforma',
    icon: '👁️',
    accentColor: '#fbbf24',
    sourceLabel: { pt: 'CGU — Acesso à Informação', en: 'CGU — Public Transparency' },
    title: {
      pt: 'Lei da Transparência Ativa',
      en: 'Active Transparency Law',
    },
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
    title: {
      pt: 'Regulação do Lobby e Conflito de Interesses',
      en: 'Lobbying & Conflict-of-Interest Rules',
    },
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
];

export const LAWS_BY_ID: Record<LawId, LawDef> = Object.fromEntries(
  LAWS.map((l) => [l.id, l]),
) as Record<LawId, LawDef>;

/**
 * Laws eligible to be offered in the Law Shop during a run:
 * - Global laws (no mapId) are always available.
 * - Map-specific laws are offered on their own map.
 * - Reward-weapon evolution laws (brigadas_florestais / transparencia_ativa) also enter the pool
 *   on any map once the player owns the matching reward weapon, keeping their civic evolution route reachable everywhere.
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
