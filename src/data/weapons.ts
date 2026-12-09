import type { LocalizedText } from '../i18n/translations';
import type { LawId } from './laws';
import type { PassiveId } from './passives';

export type WeaponId =
  | 'solar_pulse'
  | 'transparency_beam'
  | 'dumont_blades'
  | 'civic_nova'
  | 'photovoltaic_cannon'
  | 'ciclovia_solar'
  | 'seed_bomb'
  | 'aviao_tanque'
  | 'caneta_reforma';

export interface WeaponEvolutionDef {
  /** Evolves at max level with EITHER this law passed (civic route) OR this passive owned (build route). */
  requiredLaw: LawId;
  pairedPassive: PassiveId;
  name: LocalizedText;
  description: LocalizedText;
}

export interface WeaponDef {
  id: WeaponId;
  icon: string;
  color: string;
  name: LocalizedText;
  description: LocalizedText;
  upgradeDesc: LocalizedText;
  maxLevel: number;
  baseDamage: number;
  baseCooldownMs: number;
  evolution?: WeaponEvolutionDef;
  /** Only offered once this map has been cleared (a map reward, kept for every map). */
  unlockedBy?: string;
}

export const WEAPONS: WeaponDef[] = [
  {
    id: 'solar_pulse',
    icon: '⚡',
    color: '#fde047',
    name: {
      pt: 'Pulso Solar',
      en: 'Solar Pulse',
    },
    description: {
      pt: 'Dispara rajadas rápidas de energia solar no inimigo mais próximo.',
      en: 'Fires crisp golden solar bolts at the nearest enemy.',
    },
    upgradeDesc: {
      pt: '+16% dano, mais cadência e projéteis extras nos níveis 2 e 4.',
      en: '+16% damage, faster fire rate & extra bolts at Lv.2 and Lv.4.',
    },
    maxLevel: 5,
    baseDamage: 18, // v5.9: was 26 (45–65% of all damage in the audit)
    baseCooldownMs: 490,
    evolution: {
      requiredLaw: 'sistema_brasil',
      pairedPassive: 'cafezinho',
      name: {
        pt: 'Rede Elétrica Nacional',
        en: 'National Solar Grid',
      },
      description: {
        pt: 'EVOLUÇÃO (Sistema Brasil): Cada raio salta em cadeia elétrica para 2 inimigos próximos!',
        en: 'EVOLUTION (Sistema Brasil): Every bolt chains solar lightning to 2 nearby enemies!',
      },
    },
  },
  {
    id: 'transparency_beam',
    icon: '🔦',
    color: '#38bdf8',
    name: {
      pt: 'Raio de Transparência',
      en: 'Transparency Beam',
    },
    description: {
      pt: 'Perfura fileiras inteiras de lobistas e mercenários com luz limpa.',
      en: 'Pierces straight through lines of lobbyists and mercenaries.',
    },
    upgradeDesc: {
      pt: '+30% dano perfurante, maior alcance e disparo duplo.',
      en: '+30% piercing damage, wider reach & multi-beam volley.',
    },
    maxLevel: 5,
    baseDamage: 38,
    baseCooldownMs: 1320,
    evolution: {
      requiredLaw: 'transparencia_radical',
      pairedPassive: 'ima_feira',
      name: {
        pt: 'Portal da Transparência',
        en: 'Open Transparency Portal',
      },
      description: {
        pt: 'EVOLUÇÃO (Brasil Responde): Inimigos atingidos ficam EXPOSTOS e recebem +30% de dano!',
        en: 'EVOLUTION (Brasil Responde): Hit enemies are EXPOSED, taking +30% bonus damage!',
      },
    },
  },
  {
    id: 'dumont_blades',
    icon: '🛸',
    color: '#34d399',
    name: {
      pt: 'Drones Dumont',
      en: 'Dumont Orbit Drones',
    },
    description: {
      pt: 'Drones modulares orbitam Gabriel fatiando quem chegar perto.',
      en: 'Modular drones orbit Gabriel, slicing any threat that gets close.',
    },
    upgradeDesc: {
      pt: '+1 drone em órbita, rotação mais rápida e mais dano.',
      en: '+1 orbiting drone, faster spin speed & higher damage.',
    },
    maxLevel: 5,
    baseDamage: 30, // v5.9: was 22 (1–6% of damage in the audit)
    baseCooldownMs: 0,
    evolution: {
      requiredLaw: 'desafio_dumont',
      pairedPassive: 'havaianas',
      name: {
        pt: 'Frota Dumont Turbo',
        en: 'Dumont Turbo Fleet',
      },
      description: {
        pt: 'EVOLUÇÃO (Desafio Dumont): +2 drones dourados ultrarrápidos com aura solar de impacto!',
        en: 'EVOLUTION (Dumont Challenge): +2 ultra-fast golden drones with blazing solar impact!',
      },
    },
  },
  {
    id: 'civic_nova',
    icon: '💥',
    color: '#4ade80',
    name: {
      pt: 'Onda Cívica',
      en: 'Civic Shockwave',
    },
    description: {
      pt: 'Explode uma onda de energia verde-dourada que empurra cercos.',
      en: 'Emits an expanding green-gold shockwave that blasts back swarms.',
    },
    upgradeDesc: {
      pt: 'Raio maior, empurrão mais forte e recarga mais rápida.',
      en: 'Larger radius, stronger knockback & shorter cooldown.',
    },
    maxLevel: 5,
    baseDamage: 36,
    baseCooldownMs: 2450,
    evolution: {
      requiredLaw: 'educacao_aberta',
      pairedPassive: 'espirito_mutirao',
      name: { pt: 'Onda do Mutirão', en: 'Mutirão Wave' },
      description: {
        pt: 'EVOLUÇÃO: Onda 25% maior que cura 4 de vida a cada pulso!',
        en: 'EVOLUTION: 25% wider wave that heals you 4 HP every pulse!',
      },
    },
  },
  {
    id: 'photovoltaic_cannon',
    icon: '☀️',
    color: '#fb923c',
    name: {
      pt: 'Canhão Fotovoltaico',
      en: 'Photovoltaic Mortar',
    },
    description: {
      pt: 'Lança esferas solares explosivas que limpam grupos de mercenários.',
      en: 'Launches explosive solar shells that clear mercenary squads.',
    },
    upgradeDesc: {
      pt: 'Explosão maior, +30% dano em área e projéteis extras.',
      en: 'Bigger blast radius, +30% AoE damage & extra shells.',
    },
    maxLevel: 5,
    baseDamage: 50, // v5.9: was 56 (took 40% of damage once Solar Pulse was trimmed)
    baseCooldownMs: 1900,
    evolution: {
      requiredLaw: 'energia_solar',
      pairedPassive: 'bandeira',
      name: { pt: 'Usina Solar Móvel', en: 'Mobile Solar Plant' },
      description: {
        pt: 'EVOLUÇÃO: +1 esfera por disparo e explosões 20% maiores!',
        en: 'EVOLUTION: +1 shell per volley and 20% bigger blasts!',
      },
    },
  },
  {
    id: 'ciclovia_solar',
    icon: '🚲',
    color: '#facc15',
    name: { pt: 'Ciclovia Solar', en: 'Solar Bike Lane' },
    description: {
      pt: 'Gabriel deixa um rastro de ciclovia brilhante que queima quem atravessa.',
      en: 'Gabriel leaves a glowing bike-lane trail that burns enemies who cross it.',
    },
    upgradeDesc: {
      pt: '+25% dano por segundo e rastro mais longo.',
      en: '+25% damage per second and a longer trail.',
    },
    maxLevel: 5,
    baseDamage: 24, // damage per second while standing in the trail
    baseCooldownMs: 120, // trail segment drop interval
    evolution: {
      requiredLaw: 'reindustrializacao_verde',
      pairedPassive: 'colete',
      name: { pt: 'Malha Cicloviária', en: 'Bike-Lane Network' },
      description: {
        pt: 'EVOLUÇÃO: Rastro 30% mais largo com +60% de dano!',
        en: 'EVOLUTION: 30% wider trail with +60% damage!',
      },
    },
  },
  {
    id: 'seed_bomb',
    icon: '🌱',
    color: '#84cc16',
    name: { pt: 'Bomba de Sementes', en: 'Seed Bomb' },
    description: {
      pt: 'Arremessa bombas de sementes que explodem em raízes e prendem inimigos por 1,5 s.',
      en: 'Lobs seed bombs that burst into roots, holding enemies in place for 1.5 s.',
    },
    upgradeDesc: {
      pt: '+25% dano, explosão maior e bombas extras nos níveis 3 e 5.',
      en: '+25% damage, bigger burst & extra bombs at Lv.3 and Lv.5.',
    },
    maxLevel: 5,
    baseDamage: 34,
    baseCooldownMs: 2600,
    evolution: {
      requiredLaw: 'cerrado_vivo',
      pairedPassive: 'bandeira',
      name: { pt: 'Reflorestamento Relâmpago', en: 'Flash Reforestation' },
      description: {
        pt: 'EVOLUÇÃO: +1 bomba e raízes que prendem por 2,5 s!',
        en: 'EVOLUTION: +1 bomb and roots that hold for 2.5 s!',
      },
    },
  },
  {
    id: 'aviao_tanque',
    icon: '✈️',
    color: '#38bdf8',
    name: { pt: 'Avião-Tanque', en: 'Water Bomber' },
    description: {
      pt: 'Um avião de combate a incêndio despeja uma cortina d\'água em linha: dano em quem estiver nela e apaga todo fogo que cruzar.',
      en: 'A firefighting plane drops a water curtain in a line: damages everything under it and puts out every fire it crosses.',
    },
    upgradeDesc: {
      pt: '+25% dano, cortina mais larga e passadas mais frequentes.',
      en: '+25% damage, a wider curtain and more frequent passes.',
    },
    maxLevel: 5,
    baseDamage: 60,
    baseCooldownMs: 5200,
    unlockedBy: 'fire',
    evolution: {
      requiredLaw: 'brigadas_florestais',
      pairedPassive: 'colete',
      name: { pt: 'Esquadrilha da Chuva', en: 'Rain Squadron' },
      description: {
        pt: 'EVOLUÇÃO (Brigadas Florestais): Dois aviões cruzam em X e deixam poças de chuva por 4 s que desaceleram inimigos (−40%) e apagam o fogo!',
        en: 'EVOLUTION (Forest Brigades): Two water bombers cross in an X and leave 4 s rain puddles that slow enemies (−40%) and put out fires!',
      },
    },
  },
  {
    id: 'caneta_reforma',
    icon: '🖋️',
    color: '#34d399',
    name: { pt: 'Caneta da Reforma', en: 'Reform Pen' },
    description: {
      pt: 'A caneta carimba LEI no grupo mais denso de inimigos: dano em área e atordoa por um instante.',
      en: 'The pen stamps LAW on the densest group of enemies: area damage and a brief stun.',
    },
    upgradeDesc: {
      pt: '+25% dano, carimbo maior e mais frequente.',
      en: '+25% damage, a bigger and more frequent stamp.',
    },
    maxLevel: 5,
    baseDamage: 48,
    baseCooldownMs: 3000,
    unlockedBy: 'congress',
    evolution: {
      requiredLaw: 'transparencia_ativa',
      pairedPassive: 'espirito_mutirao',
      name: { pt: 'Canetada Final', en: 'Final Stamp' },
      description: {
        pt: 'EVOLUÇÃO (Transparência Ativa): Carimba os 2 grupos mais densos, prende por 1,1 s e inimigos derrotados rendem Gratidão extra!',
        en: 'EVOLUTION (Active Transparency): Stamps the 2 densest spots, roots enemies for 1.1 s, and enemies it defeats drop extra Gratitude!',
      },
    },
  },
];

export const WEAPONS_BY_ID: Record<WeaponId, WeaponDef> = Object.fromEntries(
  WEAPONS.map((w) => [w.id, w]),
) as Record<WeaponId, WeaponDef>;
