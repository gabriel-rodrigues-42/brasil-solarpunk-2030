import type { LocalizedText } from '../i18n/translations';
import { assetUrl } from '../services/assetUrl';

export type CosmeticId = 'default' | 'ipe_cape' | 'cerrado_visor' | 'solar_aura' | 'mandato_dourado';

export interface CosmeticDef {
  id: CosmeticId;
  icon: string;
  name: LocalizedText;
  description: LocalizedText;
  requiredDeeds: number;
  ringColor: number;
  trailColor: number;
  /** Unlocked by clearing this map instead of by real-world deeds. */
  requiresMap?: string;
  /** Tints Gabriel's sprite until/unless the outfit sheet is available. */
  playerTint?: number;
  /** Gabriel's 9-frame outfit sheet (2304×256, frame 8 = run passing pose, same poses as gabriel_sheet.png). */
  sheet?: string;
  /** 256² idle preview for the skin card. */
  preview?: string;
}

export const COSMETICS: CosmeticDef[] = [
  {
    id: 'default',
    icon: '🇧🇷',
    name: {
      pt: 'Jaqueta Reforma 2030',
      en: 'Reform 2030 Jacket',
    },
    description: {
      pt: 'Visual clássico de Gabriel em campo.',
      en: 'Gabriel’s classic fieldwork look.',
    },
    requiredDeeds: 0,
    ringColor: 0x34d399,
    trailColor: 0x34d399,
  },
  {
    id: 'ipe_cape',
    icon: '🌼',
    name: {
      pt: 'Manto Ipê Amarelo',
      en: 'Golden Ipê Mantle',
    },
    description: {
      pt: 'Rastro dourado de pétalas de ipê no Dash e aura brilhante.',
      en: 'Golden ipê-blossom Dash trail and bright golden aura.',
    },
    requiredDeeds: 1,
    ringColor: 0xfacc15,
    trailColor: 0xfde047,
    sheet: assetUrl('/assets/sprites/skins/gabriel_ipe_cape_sheet9.webp'),
    preview: assetUrl('/assets/sprites/skins/gabriel_ipe_cape_preview.webp'),
  },
  {
    id: 'cerrado_visor',
    icon: '🕶️',
    name: {
      pt: 'Visor Solarpunk Cerrado',
      en: 'Cerrado Solarpunk Visor',
    },
    description: {
      pt: 'Halo ciano futurista com partículas de energia limpa.',
      en: 'Futuristic cyan solar halo with clean-energy sparks.',
    },
    requiredDeeds: 3,
    ringColor: 0x38bdf8,
    trailColor: 0x7dd3fc,
    sheet: assetUrl('/assets/sprites/skins/gabriel_cerrado_visor_sheet9.webp'),
    preview: assetUrl('/assets/sprites/skins/gabriel_cerrado_visor_preview.webp'),
  },
  {
    id: 'solar_aura',
    icon: '✨',
    name: {
      pt: 'Aura Brasil 100% Solarpunk',
      en: '100% Solarpunk Brazil Aura',
    },
    description: {
      pt: 'Halo esmeralda & ouro radiante para quem age dentro e fora do jogo.',
      en: 'Radiant emerald & gold halo for builders inside and outside the game.',
    },
    requiredDeeds: 5,
    ringColor: 0x4ade80,
    trailColor: 0xfacc15,
    sheet: assetUrl('/assets/sprites/skins/gabriel_solar_aura_sheet9.webp'),
    preview: assetUrl('/assets/sprites/skins/gabriel_solar_aura_preview.webp'),
  },
  {
    id: 'mandato_dourado',
    icon: '🥇',
    name: { pt: 'Traje Dourado do Mandato', en: 'Golden Mandate Suit' },
    description: {
      pt: 'Para quem aprovou a reforma em Brasília: Gabriel em ouro, com rastro dourado.',
      en: 'For those who passed the reform in Brasília: Gabriel in gold, with a golden trail.',
    },
    requiredDeeds: 0,
    requiresMap: 'congress',
    ringColor: 0xfacc15,
    trailColor: 0xfde047,
    playerTint: 0xffe39a,
    sheet: assetUrl('/assets/sprites/skins/gabriel_mandato_dourado_sheet9.webp'),
    preview: assetUrl('/assets/sprites/skins/gabriel_mandato_dourado_preview.webp'),
  },
];

export const COSMETICS_BY_ID = Object.fromEntries(COSMETICS.map((c) => [c.id, c])) as Record<CosmeticId, CosmeticDef>;

export const REAL_GOOD_DEEDS_IDEAS: LocalizedText[] = [
  {
    pt: 'Li e analisei uma proposta pública em gabriel-rodrigues.com',
    en: 'Read and reviewed a public proposal on gabriel-rodrigues.com',
  },
  {
    pt: 'Ajudei um vizinho, colega ou comércio local hoje',
    en: 'Helped a neighbor, friend, or local business today',
  },
  {
    pt: 'Plantei uma árvore, cuidei de plantas ou recolhi lixo na rua',
    en: 'Planted a tree, tended greenery, or picked up street litter',
  },
  {
    pt: 'Compartilhei informação verificada contra fake news',
    en: 'Shared fact-checked info to counter misinformation',
  },
  {
    pt: 'Sugeri uma melhoria prática para minha cidade ou escola',
    en: 'Suggested a practical improvement for my city or school',
  },
];

/** Texture key for a skin's outfit sheet. */
export const skinTextureKey = (id: CosmeticId) => `skin_${id}`;
