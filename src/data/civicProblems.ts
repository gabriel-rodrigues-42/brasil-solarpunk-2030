import type { LocalizedText } from '../i18n/translations';

export type CivicProblemId =
  | 'cartorio_queue'
  | 'solar_blackout'
  | 'rigged_contract'
  | 'school_lab'
  | 'polluted_river'
  | 'citizen_rescue'
  // Map 2 (river capital)
  | 'drain_garden'
  | 'river_cleanup'
  | 'clinic_boat'
  | 'school_boat'
  // Map 3 (forest frontier)
  | 'apagar_foco'
  | 'replantar'
  | 'libertar_trabalhadores'
  | 'afundar_balsa'
  // Map 4 (Brasília)
  | 'audiencia_publica'
  | 'derrubar_jabuti'
  | 'abrir_orcamento'
  | 'caravana_do_povo';

/** Map 3: what a finished deed does to the fire grid (FireSystem). */
export type FireDeedEffect = 'extinguish' | 'replant' | 'free_workers' | 'sink_dredge';

/** Map 4: what a finished deed does on the floor (VoteSystem). */
export type VoteDeedEffect = 'hearing' | 'jabuti' | 'budget' | 'caravan';

export interface CivicProblemDef {
  id: CivicProblemId;
  beaconKey: string;
  color: number;
  title: LocalizedText;
  actionLabel: LocalizedText;
  vignette: LocalizedText;
  baseGratitude: number;
  solarpunkGain: number;
  fixDurationSec: number;
  /** Map 2: fixing it permanently dries the flood around the spot. */
  drainsFlood?: boolean;
  /** Map prop drawn at the spot while the deed is open (texture key; skipped if not loaded). */
  propKey?: string;
  /** Map 3: what finishing it does to the forest. */
  fireEffect?: FireDeedEffect;
  /** Map 4: what finishing it does to the vote. */
  voteEffect?: VoteDeedEffect;
  /** Map 4: the prop left behind once it's done (texture key). */
  doneKey?: string;
}

export const CIVIC_PROBLEMS: CivicProblemDef[] = [
  {
    id: 'cartorio_queue',
    beaconKey: 'beacon_cartorio',
    color: 0xfacc15,
    title: {
      pt: 'Fila Gigante no Cartório',
      en: 'Endless Notary Queue',
    },
    actionLabel: {
      pt: 'Digitalizando cartório...',
      en: 'Digitizing notary office...',
    },
    vignette: {
      pt: 'Dona Cida transferiu a casa da filha sem pagar R$ 4.000 de taxa!',
      en: 'Dona Cida transferred her family home with R$ 0 in notary red tape!',
    },
    baseGratitude: 14,
    solarpunkGain: 0.9,
    fixDurationSec: 2.3,
  },
  {
    id: 'solar_blackout',
    beaconKey: 'beacon_solar',
    color: 0x38bdf8,
    title: {
      pt: 'Apagão no Bairro',
      en: 'Neighborhood Blackout',
    },
    actionLabel: {
      pt: 'Instalando micro-rede solar...',
      en: 'Installing solar microgrid...',
    },
    vignette: {
      pt: 'Padaria do Seu João voltou a funcionar com energia solar limpa!',
      en: 'Seu João’s bakery is back online powered by clean neighborhood solar!',
    },
    baseGratitude: 16,
    solarpunkGain: 1.0,
    fixDurationSec: 2.5,
  },
  {
    id: 'rigged_contract',
    beaconKey: 'beacon_audit',
    color: 0xfb923c,
    title: {
      pt: 'Obra Superfaturada',
      en: 'Rigged Public Contract',
    },
    actionLabel: {
      pt: 'Publicando auditoria aberta...',
      en: 'Publishing open audit...',
    },
    vignette: {
      pt: 'R$ 2,4 milhões economizados e redirecionados para o posto de saúde!',
      en: 'R$ 2.4M saved and redirected straight to the neighborhood clinic!',
    },
    baseGratitude: 18,
    solarpunkGain: 1.0,
    fixDurationSec: 2.6,
  },
  {
    id: 'school_lab',
    beaconKey: 'beacon_school',
    color: 0xa78bfa,
    title: {
      pt: 'Escola Sem Laboratório',
      en: 'School Without Tech Lab',
    },
    actionLabel: {
      pt: 'Instalando Sistema Brasil...',
      en: 'Deploying Sistema Brasil...',
    },
    vignette: {
      pt: 'Turma do 9º ano programando seu primeiro robô solar em Linux aberto!',
      en: '9th graders just programmed their first solar robot on open Linux!',
    },
    baseGratitude: 15,
    solarpunkGain: 0.9,
    fixDurationSec: 2.4,
  },
  {
    id: 'polluted_river',
    beaconKey: 'beacon_river',
    color: 0x34d399,
    title: {
      pt: 'Córrego Poluído',
      en: 'Polluted Urban Stream',
    },
    actionLabel: {
      pt: 'Ativando Cidade Esponja...',
      en: 'Activating Sponge City...',
    },
    vignette: {
      pt: 'Água limpa voltou e a praça agora tem sombra fresca de ipês!',
      en: 'Clean water returned and the plaza now blooms with cool ipê shade!',
    },
    baseGratitude: 15,
    solarpunkGain: 1.1,
    fixDurationSec: 2.3,
  },
  {
    id: 'citizen_rescue',
    beaconKey: 'beacon_community',
    color: 0x4ade80,
    title: {
      pt: 'Comunidade Pede Ajuda',
      en: 'Community Needs Help',
    },
    actionLabel: {
      pt: 'Organizando mutirão...',
      en: 'Rallying community aid...',
    },
    vignette: {
      pt: 'Vizinhos se uniram na Rua Boa — a praça ganhou iluminação e ciclovia!',
      en: 'Neighbors rallied on Rua Boa — bright lighting & bike lanes installed!',
    },
    baseGratitude: 19,
    solarpunkGain: 0.9,
    fixDurationSec: 2.2,
  },
];

/** Map 2 deeds: the river capital's flood, water and boat-route problems. */
export const RIVER_CIVIC_PROBLEMS: CivicProblemDef[] = [
  {
    id: 'drain_garden',
    beaconKey: 'beacon_river',
    color: 0x34d399,
    title: { pt: 'Bueiro Entupido de Lixo', en: 'Trash-Clogged Drain' },
    actionLabel: { pt: 'Plantando jardim de chuva...', en: 'Planting a rain garden...' },
    vignette: {
      pt: 'O jardim de chuva segurou a maré: a rua da Dona Raimunda não alaga mais!',
      en: "The rain garden held the tide: Dona Raimunda's street doesn't flood anymore!",
    },
    baseGratitude: 16,
    solarpunkGain: 1.1,
    fixDurationSec: 2.4,
    drainsFlood: true,
    propKey: 'river_drain_broken',
  },
  {
    id: 'river_cleanup',
    beaconKey: 'beacon_community',
    color: 0x4ade80,
    title: { pt: 'Igarapé Virou Lixão', en: 'Creek Turned Into a Dump' },
    actionLabel: { pt: 'Mutirão de limpeza...', en: 'Community cleanup...' },
    vignette: {
      pt: 'Tiramos 2 toneladas de plástico do igarapé. Os peixes voltaram!',
      en: 'We pulled 2 tonnes of plastic out of the creek. The fish are back!',
    },
    baseGratitude: 15,
    solarpunkGain: 1.0,
    fixDurationSec: 2.3,
  },
  {
    id: 'clinic_boat',
    beaconKey: 'beacon_solar',
    color: 0x38bdf8,
    title: { pt: 'Barco-Clínica Sem Combustível', en: 'Clinic Boat Out of Fuel' },
    actionLabel: { pt: 'Instalando motor solar...', en: 'Fitting a solar motor...' },
    vignette: {
      pt: 'O barco-clínica solar chegou às ilhas: vacina em dia sem esperar a balsa!',
      en: 'The solar clinic boat reached the islands: vaccines on time, no ferry needed!',
    },
    baseGratitude: 17,
    solarpunkGain: 1.0,
    fixDurationSec: 2.5,
  },
  {
    id: 'school_boat',
    beaconKey: 'beacon_school',
    color: 0xa78bfa,
    title: { pt: 'Rota do Barco-Escola Cortada', en: 'School-Boat Route Cut' },
    actionLabel: { pt: 'Reabrindo a rota...', en: 'Reopening the route...' },
    vignette: {
      pt: 'A rota do barco-escola voltou: 300 crianças ribeirinhas de volta à aula!',
      en: 'The school-boat route is back: 300 riverside kids back in class!',
    },
    baseGratitude: 15,
    solarpunkGain: 0.9,
    fixDurationSec: 2.4,
  },
];

/** Map 3 deeds: put out a fire, replant, free workers, sink a dredge. */
export const FIRE_CIVIC_PROBLEMS: CivicProblemDef[] = [
  {
    id: 'apagar_foco',
    beaconKey: 'beacon_river',
    color: 0x38bdf8,
    title: { pt: 'Foco de Incêndio', en: 'Wildfire Front' },
    actionLabel: { pt: 'Apagando o foco...', en: 'Putting out the fire...' },
    vignette: {
      pt: 'Fogo apagado! A brigada da vila segurou a linha antes de chegar na roça.',
      en: "Fire's out! The village brigade held the line before it reached the fields.",
    },
    baseGratitude: 16,
    solarpunkGain: 1.4,
    fixDurationSec: 2.3,
    fireEffect: 'extinguish',
  },
  {
    id: 'replantar',
    beaconKey: 'beacon_community',
    color: 0x4ade80,
    title: { pt: 'Clareira Queimada', en: 'Burnt Clearing' },
    actionLabel: { pt: 'Replantando mudas nativas...', en: 'Planting native saplings...' },
    vignette: {
      pt: 'Mil mudas de castanheira e açaí no chão. A floresta volta a respirar!',
      en: 'A thousand Brazil-nut and açaí saplings planted. The forest breathes again!',
    },
    baseGratitude: 15,
    solarpunkGain: 1.6,
    fixDurationSec: 2.5,
    fireEffect: 'replant',
  },
  {
    id: 'libertar_trabalhadores',
    beaconKey: 'beacon_cartorio',
    color: 0xfacc15,
    title: { pt: 'Trabalhadores Presos no Garimpo', en: 'Workers Held at the Mine' },
    actionLabel: { pt: 'Abrindo o cercado...', en: 'Opening the pen...' },
    vignette: {
      pt: 'Libertados! Seu Raimundo e a turma viraram brigadistas com carteira assinada.',
      en: 'Freed! Seu Raimundo and his crew are now brigadistas with real contracts.',
    },
    baseGratitude: 18,
    solarpunkGain: 1.1,
    fixDurationSec: 2.6,
    propKey: 'fire_worker_pen',
    fireEffect: 'free_workers',
  },
  {
    id: 'afundar_balsa',
    beaconKey: 'beacon_audit',
    color: 0xfb923c,
    title: { pt: 'Balsa de Garimpo no Rio', en: 'Mining Dredge on the River' },
    actionLabel: { pt: 'Inutilizando a balsa...', en: 'Disabling the dredge...' },
    vignette: {
      pt: 'Balsa desligada: sem mercúrio, o rio clareou e os peixes voltaram!',
      en: 'Dredge shut down: no more mercury, the river cleared and the fish came back!',
    },
    baseGratitude: 17,
    solarpunkGain: 1.3,
    fixDurationSec: 2.6,
    propKey: 'fire_dredge_raft',
    fireEffect: 'sink_dredge',
  },
];

/** Map 4 deeds: a public hearing, a hidden amendment to take down, a budget to open, the people's caravan. */
export const CONGRESS_CIVIC_PROBLEMS: CivicProblemDef[] = [
  {
    id: 'audiencia_publica',
    beaconKey: 'beacon_community',
    color: 0x4ade80,
    title: { pt: 'Audiência Pública', en: 'Public Hearing' },
    actionLabel: { pt: 'Abrindo a audiência...', en: 'Opening the hearing...' },
    vignette: {
      pt: 'Audiência lotada! Professoras, entregadores e agricultores falaram — e os deputados ouviram.',
      en: 'Packed hearing! Teachers, couriers and farmers spoke up — and the deputies listened.',
    },
    baseGratitude: 17,
    solarpunkGain: 1.5,
    fixDurationSec: 2.5,
    voteEffect: 'hearing',
  },
  {
    id: 'derrubar_jabuti',
    beaconKey: 'beacon_audit',
    color: 0xfb923c,
    title: { pt: 'Jabuti no Projeto', en: 'Hidden Amendment' },
    actionLabel: { pt: 'Derrubando o jabuti...', en: 'Striking the hidden amendment...' },
    vignette: {
      pt: 'Jabuti derrubado! A emenda escondida que isentava os amigos do relator caiu.',
      en: "Amendment struck! The hidden clause exempting the rapporteur's friends is gone.",
    },
    baseGratitude: 16,
    solarpunkGain: 1.3,
    fixDurationSec: 2.4,
    propKey: 'congress_jabuti',
    doneKey: 'congress_jabuti_broken',
    voteEffect: 'jabuti',
  },
  {
    id: 'abrir_orcamento',
    beaconKey: 'beacon_cartorio',
    color: 0xfacc15,
    title: { pt: 'Orçamento Secreto', en: 'Secret Budget' },
    actionLabel: { pt: 'Abrindo o orçamento...', en: 'Opening the budget...' },
    vignette: {
      pt: 'Orçamento aberto! Cada real agora tem nome, endereço e prestação de contas.',
      en: 'Budget opened! Every real now has a name, an address and a receipt.',
    },
    baseGratitude: 17,
    solarpunkGain: 1.4,
    fixDurationSec: 2.6,
    propKey: 'congress_terminal',
    doneKey: 'congress_terminal_open',
    voteEffect: 'budget',
  },
  {
    id: 'caravana_do_povo',
    beaconKey: 'beacon_river',
    color: 0x38bdf8,
    title: { pt: 'Caravana do Povo', en: "People's Caravan" },
    actionLabel: { pt: 'Recebendo a caravana...', en: 'Welcoming the caravan...' },
    vignette: {
      pt: 'A caravana chegou! Gente de Goiânia, Maré Alta e Serra do Fogo lotou o gramado.',
      en: 'The caravan arrived! People from Goiânia, Maré Alta and Serra do Fogo packed the lawn.',
    },
    baseGratitude: 18,
    solarpunkGain: 1.2,
    fixDurationSec: 2.6,
    propKey: 'congress_bus',
    voteEffect: 'caravan',
  },
];
