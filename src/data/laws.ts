import type { LocalizedText } from '../i18n/translations';

export type LawId =
  | 'cartorio_digital'
  | 'sistema_brasil'
  | 'desafio_dumont'
  | 'transparencia_radical'
  | 'energia_solar'
  | 'reindustrializacao_verde'
  | 'educacao_aberta'
  | 'cerrado_vivo';

export interface LawEffects {
  fixSpeedMult?: number;
  enemySlowPct?: number;
  fireRateMult?: number;
  moveSpeedMult?: number;
  dashShockwave?: boolean;
  damageMult?: number;
  xpMult?: number;
  hpRegenPerSec?: number;
  maxHpBonus?: number;
  extraProjectiles?: number;
  gratitudeMult?: number;
  allyDamageMult?: number;
  solarpunkInstant: number;
}

export interface LawDef {
  id: LawId;
  icon: string;
  accentColor: string;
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
      pt: '+30% velocidade ao resolver Problemas Cívicos e lobistas ficam 14% mais lentos. Evolui Caneta da Reforma Nv.5!',
      en: '+30% faster Civic Fixes & slows lobbyists by 14%. Evolves Reform Pen Lv.5!',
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
      pt: '+30 Vida Máxima e regenera 1.4 HP por segundo automaticamente. Evolui Canhão Fotovoltaico e Avião-Tanque Nv.5!',
      en: '+30 Max HP and automatically regenerates 1.4 HP per second. Evolves Photovoltaic Mortar & Water Bomber Lv.5!',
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
];

export const LAWS_BY_ID: Record<LawId, LawDef> = Object.fromEntries(
  LAWS.map((l) => [l.id, l]),
) as Record<LawId, LawDef>;
