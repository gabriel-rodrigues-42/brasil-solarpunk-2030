import type { LocalizedText } from '../i18n/translations';
import type { MapId } from './maps';

/**
 * Act I → Act II story bridge: a short, skippable 3-panel comic shown once per map
 * right after its Expedition (ARPG) is cleared and before its Mandate (Roguelite) starts.
 *
 * Panel moods drive the art treatment of the map card (see StoryPrologue):
 *  - `triumph`: warm daylight on the card's restored (right) half — what Gabriel just won in Act I.
 *  - `threat`:  dusk/red grade on the card's polluted (left) half — who is really behind it (the Act II boss).
 *  - `call`:    golden grade + Gabriel close-up — the mandate begins.
 */
export type PrologueMood = 'triumph' | 'threat' | 'call';
export type ProloguePortrait = 'determined' | 'resolute' | 'victory' | 'coach';

export interface ProloguePanel {
  mood: PrologueMood;
  /** Narration box (top-left yellow caption). */
  caption: LocalizedText;
  /** Optional speech balloon spoken by Gabriel. */
  speech?: LocalizedText;
  portrait?: ProloguePortrait;
  /** CSS object-position focus on the 16:9 map card, so each panel frames a different part of the art. */
  focus: string;
}

export interface PrologueDef {
  mapId: MapId;
  title: LocalizedText;
  panels: [ProloguePanel, ProloguePanel, ProloguePanel];
}

export const PROLOGUES: Record<MapId, PrologueDef> = {
  goiania: {
    mapId: 'goiania',
    title: { pt: 'Goiânia acende', en: 'Goiânia Lights Up' },
    panels: [
      {
        mood: 'triumph',
        focus: '88% 50%',
        portrait: 'victory',
        caption: {
          pt: 'Os quatro terraços do Cerrado estão livres. Os painéis voltam a girar para o sol.',
          en: 'The four Cerrado terraces are free. The solar panels turn back toward the sun.',
        },
        speech: { pt: 'Isso foi só o reconhecimento.', en: 'That was just the scouting run.' },
      },
      {
        mood: 'threat',
        focus: '10% 45%',
        caption: {
          pt: 'Mas na Prefeitura, carimbos e contratos travam tudo. O Cartel da Burocracia quer a cidade no escuro.',
          en: 'But at City Hall, stamps and contracts jam everything. The Bureaucracy Cartel wants the city dark.',
        },
      },
      {
        mood: 'call',
        focus: '62% 45%',
        portrait: 'determined',
        caption: { pt: 'ATO II • O MANDATO COMEÇA', en: 'ACT II • THE MANDATE BEGINS' },
        speech: {
          pt: 'Bairro por bairro. Vamos ligar Goiânia inteira!',
          en: 'Block by block. We are lighting up all of Goiânia!',
        },
      },
    ],
  },
  river: {
    mapId: 'river',
    title: { pt: 'A maré vira', en: 'The Tide Turns' },
    panels: [
      {
        mood: 'triumph',
        focus: '88% 50%',
        portrait: 'victory',
        caption: {
          pt: 'As palafitas de Maré Alta respiram. A barragem ilegal caiu e o rio voltou a correr.',
          en: "Maré Alta's stilt homes breathe again. The illegal dam fell and the river runs free.",
        },
      },
      {
        mood: 'threat',
        focus: '10% 45%',
        caption: {
          pt: 'Rio abaixo, o Governador-Sombra vende a água do povo em balsas lacradas.',
          en: "Downriver, the Shadow Governor sells the people's water on sealed barges.",
        },
      },
      {
        mood: 'call',
        focus: '62% 45%',
        portrait: 'resolute',
        caption: { pt: 'ATO II • GOVERNO DO ESTADO', en: 'ACT II • STATE GOVERNMENT' },
        speech: { pt: 'Água é direito, não mercadoria. Bora!', en: "Water is a right, not a product. Let's go!" },
      },
    ],
  },
  fire: {
    mapId: 'fire',
    title: { pt: 'Brasas na serra', en: 'Embers on the Ridge' },
    panels: [
      {
        mood: 'triumph',
        focus: '88% 50%',
        portrait: 'victory',
        caption: {
          pt: 'A torre da draga caiu. Brigadistas sobem a Serra do Fogo com mudas e baldes.',
          en: 'The dredge tower is down. Firefighters climb Serra do Fogo with saplings and buckets.',
        },
      },
      {
        mood: 'threat',
        focus: '10% 45%',
        caption: {
          pt: 'Mas o mercúrio ainda escorre no rio. O Barão do Mercúrio paga o fogo para esconder o garimpo.',
          en: 'But mercury still seeps into the river. The Mercury Baron pays for the fires to hide his mines.',
        },
      },
      {
        mood: 'call',
        focus: '62% 45%',
        portrait: 'determined',
        caption: { pt: 'ATO II • FORÇA-TAREFA FEDERAL', en: 'ACT II • FEDERAL TASK FORCE' },
        speech: { pt: 'A floresta fica de pé. Hoje.', en: 'The forest stays standing. Today.' },
      },
    ],
  },
  congress: {
    mapId: 'congress',
    title: { pt: 'A marcha chega ao Planalto', en: 'The March Reaches the Plateau' },
    panels: [
      {
        mood: 'triumph',
        focus: '88% 50%',
        portrait: 'victory',
        caption: {
          pt: 'A Esplanada está cheia de gente. A rampa foi liberada pela marcha.',
          en: 'The Esplanade is packed with people. The march has cleared the ramp.',
        },
      },
      {
        mood: 'threat',
        focus: '10% 45%',
        caption: {
          pt: 'Lá dentro, o Dono do Lobby compra votos para enterrar a reforma solar.',
          en: 'Inside, the Lobby Boss buys votes to bury the solar reform.',
        },
      },
      {
        mood: 'call',
        focus: '62% 45%',
        portrait: 'resolute',
        caption: { pt: 'ATO II • PRESIDÊNCIA', en: 'ACT II • PRESIDENCY' },
        speech: { pt: 'O plenário vai votar com o povo.', en: 'The floor will vote with the people.' },
      },
    ],
  },
  caatinga: {
    mapId: 'caatinga',
    title: { pt: 'Sol de chapada', en: 'Mesa Sunrise' },
    panels: [
      {
        mood: 'triumph',
        focus: '88% 50%',
        portrait: 'victory',
        caption: {
          pt: 'As comportas da serra se abriram. Pela primeira vez em anos, a cisterna da vila enche.',
          en: 'The ridge floodgates are open. For the first time in years, the village cistern is filling.',
        },
      },
      {
        mood: 'threat',
        focus: '10% 45%',
        caption: {
          pt: 'Mas o Coronel da Seca lucra com cada carro-pipa e não vai largar o sertão.',
          en: 'But the Drought Colonel profits from every water truck and will not let go of the backlands.',
        },
      },
      {
        mood: 'call',
        focus: '62% 45%',
        portrait: 'determined',
        caption: { pt: 'ATO II • CONSÓRCIO DO SEMIÁRIDO', en: 'ACT II • SEMI-ARID CONSORTIUM' },
        speech: {
          pt: 'Vento, sol e cisterna: o sertão é nosso!',
          en: 'Wind, sun and cisterns: the backlands are ours!',
        },
      },
    ],
  },
  pantanal: {
    mapId: 'pantanal',
    title: { pt: 'Águas de Corumbá', en: 'Corumbá Waters' },
    panels: [
      {
        mood: 'triumph',
        focus: '88% 50%',
        portrait: 'victory',
        caption: {
          pt: 'A baía foi limpa. Os tuiuiús voltaram a pousar nos aguapés.',
          en: 'The bay is clean. The jabirus are landing on the water hyacinths again.',
        },
      },
      {
        mood: 'threat',
        focus: '10% 45%',
        caption: {
          pt: 'Nas nascentes, o Barão do Veneno pulveriza e desvia os rios do Pantanal.',
          en: "At the headwaters, the Toxin Baron sprays poison and diverts the Pantanal's rivers.",
        },
      },
      {
        mood: 'call',
        focus: '62% 45%',
        portrait: 'resolute',
        caption: { pt: 'ATO II • PACTO DAS ÁGUAS', en: 'ACT II • WATERS PACT' },
        speech: {
          pt: 'Sem nascente não tem Pantanal. Vamos selar o Pacto!',
          en: "No springs, no Pantanal. Let's seal the Pact!",
        },
      },
    ],
  },
  atlantica: {
    mapId: 'atlantica',
    title: { pt: 'Porto em transe', en: 'Harbor on the Edge' },
    panels: [
      {
        mood: 'triumph',
        focus: '88% 50%',
        portrait: 'victory',
        caption: {
          pt: 'A subestação do cais está livre. O bonde elétrico apita na plataforma.',
          en: 'The dock substation is free. The electric tram whistles at the platform.',
        },
      },
      {
        mood: 'threat',
        focus: '10% 45%',
        caption: {
          pt: 'Mas o Magnata do Diesel ainda controla o porto, os pedágios e a encosta da Mata Atlântica.',
          en: 'But the Diesel Tycoon still controls the port, the tollways and the Atlantic Forest hillside.',
        },
      },
      {
        mood: 'call',
        focus: '62% 45%',
        portrait: 'determined',
        caption: { pt: 'ATO II • PORTO VERDE', en: 'ACT II • GREEN HARBOR' },
        speech: { pt: 'Tarifa zero e mata em pé. Eletrifica!', en: 'Zero fares and standing forest. Electrify it!' },
      },
    ],
  },
  araucaria: {
    mapId: 'araucaria',
    title: { pt: 'A última cúpula', en: 'The Final Summit' },
    panels: [
      {
        mood: 'triumph',
        focus: '88% 50%',
        portrait: 'victory',
        caption: {
          pt: 'O Arquiteto do Apagão caiu. Delegações dos oito biomas sobem os Arcos Hidrossolares.',
          en: 'The Blackout Architect has fallen. Delegations from all eight biomes climb the Hydro-Solar Arches.',
        },
      },
      {
        mood: 'threat',
        focus: '10% 45%',
        caption: {
          pt: 'O Consórcio Fóssil Global aposta tudo para derrubar a Rede Limpa Continental.',
          en: 'The Global Fossil Consortium is going all-in to bring down the Continental Clean Grid.',
        },
      },
      {
        mood: 'call',
        focus: '62% 45%',
        portrait: 'resolute',
        caption: { pt: 'ATO II • CÚPULA 2030 • FINAL', en: 'ACT II • SUMMIT 2030 • FINALE' },
        speech: {
          pt: 'De Goiânia até aqui. Vamos fechar o Brasil Solarpunk!',
          en: 'From Goiânia to here. Let us finish Brasil Solarpunk!',
        },
      },
    ],
  },
};

export function getPrologue(mapId: MapId): PrologueDef {
  return PROLOGUES[mapId];
}
