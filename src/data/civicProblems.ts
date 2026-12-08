import type { LocalizedText } from '../i18n/translations';

export type CivicProblemId =
  | 'cartorio_queue'
  | 'solar_blackout'
  | 'rigged_contract'
  | 'school_lab'
  | 'polluted_river'
  | 'citizen_rescue';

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
