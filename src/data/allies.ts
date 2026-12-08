import type { LocalizedText } from '../i18n/translations';

export type AllyTypeId = 'bodyguard' | 'solar_volunteer' | 'audit_drone' | 'journalist';

export interface AllyDef {
  id: AllyTypeId;
  icon: string;
  color: number;
  name: LocalizedText;
  role: LocalizedText;
  fireCooldownMs: number;
  damage: number;
  orbitRadius: number;
  blocksBullets: boolean;
}

export const ALLIES: AllyDef[] = [
  {
    id: 'bodyguard',
    icon: '🛡️',
    color: 0x10b981,
    name: {
      pt: 'Guarda-Costas Cívico',
      en: 'Civic Bodyguard',
    },
    role: {
      pt: 'Bloqueia tiros de mercenários e revida de perto.',
      en: 'Intercepts mercenary bullets and strikes close threats.',
    },
    fireCooldownMs: 900,
    damage: 24,
    orbitRadius: 54,
    blocksBullets: true,
  },
  {
    id: 'solar_volunteer',
    icon: '🌻',
    color: 0xfacc15,
    name: {
      pt: 'Voluntário Solar',
      en: 'Solar Volunteer',
    },
    role: {
      pt: 'Dispara raios solares e acelera consertos cívicos.',
      en: 'Fires solar bolts and speeds up civic fixes.',
    },
    fireCooldownMs: 760,
    damage: 20,
    orbitRadius: 72,
    blocksBullets: false,
  },
  {
    id: 'audit_drone',
    icon: '📡',
    color: 0x38bdf8,
    name: {
      pt: 'Drone de Auditoria',
      en: 'Audit Drone',
    },
    role: {
      pt: 'Rajada laser de longo alcance contra lobistas.',
      en: 'Long-range precision laser bursts against lobbyists.',
    },
    fireCooldownMs: 560,
    damage: 18,
    orbitRadius: 88,
    blocksBullets: false,
  },
  {
    id: 'journalist',
    icon: '📸',
    color: 0xa78bfa,
    name: {
      pt: 'Jornalista Investigativo',
      en: 'Investigative Journalist',
    },
    role: {
      pt: 'Flashes que expõem e empurram inimigos em área.',
      en: 'Exposing flashes that stagger and push back enemies.',
    },
    fireCooldownMs: 1150,
    damage: 30,
    orbitRadius: 64,
    blocksBullets: true,
  },
];
