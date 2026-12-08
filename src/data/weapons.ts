import type { LocalizedText } from '../i18n/translations';
import type { LawId } from './laws';

export type WeaponId =
  | 'solar_pulse'
  | 'transparency_beam'
  | 'dumont_blades'
  | 'civic_nova'
  | 'photovoltaic_cannon';

export interface WeaponEvolutionDef {
  requiredLaw: LawId;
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
      pt: '+22% dano, mais cadência e projéteis extras nos níveis 2 e 4.',
      en: '+22% damage, faster fire rate & extra bolts at Lv.2 and Lv.4.',
    },
    maxLevel: 5,
    baseDamage: 26,
    baseCooldownMs: 490,
    evolution: {
      requiredLaw: 'sistema_brasil',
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
    baseDamage: 22,
    baseCooldownMs: 0,
    evolution: {
      requiredLaw: 'desafio_dumont',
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
    baseDamage: 56,
    baseCooldownMs: 1900,
  },
];

export const WEAPONS_BY_ID: Record<WeaponId, WeaponDef> = Object.fromEntries(
  WEAPONS.map((w) => [w.id, w]),
) as Record<WeaponId, WeaponDef>;
