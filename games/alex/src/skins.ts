export type SockSkinId = 0 | 1 | 2 | 3 | 4;

export interface SockSkin {
  id: SockSkinId;
  name: string;
  starsRequired: number;
  baseHex: string;
  stripeA: string;
  stripeB: string;
  cuffHex: string;
  stitchHex: string;
  swatch: string;
  metalness: number;
  roughness: number;
  quip: string;
}

export const SOCK_SKINS: readonly SockSkin[] = [
  {
    id: 0,
    name: 'Cinza Clássica',
    starsRequired: 0,
    baseHex: '#7e8287',
    stripeA: '#7e8287',
    stripeB: '#7e8287',
    cuffHex: '#464a50',
    stitchHex: '#f5dc99',
    swatch: '#7e8287',
    metalness: 0,
    roughness: 0.94,
    quip: 'O clássico cinza do estúdio — zero filtro!',
  },
  {
    id: 1,
    name: 'Listrada Brasil',
    starsRequired: 3,
    baseHex: '#1f9d55',
    stripeA: '#facc15',
    stripeB: '#1d4ed8',
    cuffHex: '#166534',
    stitchHex: '#fde047',
    swatch: 'linear-gradient(135deg,#1f9d55 0 55%,#facc15 55% 80%,#1d4ed8 80%)',
    metalness: 0.04,
    roughness: 0.9,
    quip: 'Listrada de Brasil! Pronta pra Copa e pra CPI!',
  },
  {
    id: 2,
    name: 'Retrô Basquete',
    starsRequired: 6,
    baseHex: '#efe5ce',
    stripeA: '#d63649',
    stripeB: '#1e3a5f',
    cuffHex: '#d9cbb0',
    stitchHex: '#d63649',
    swatch: 'linear-gradient(135deg,#efe5ce 0 55%,#d63649 55% 78%,#1e3a5f 78%)',
    metalness: 0,
    roughness: 0.93,
    quip: 'Retrô de quadra: enterrada no orçamento secreto!',
  },
  {
    id: 3,
    name: 'Neon Influencer',
    starsRequired: 12,
    baseHex: '#5b2c86',
    stripeA: '#38f6ff',
    stripeB: '#ff56c8',
    cuffHex: '#351754',
    stitchHex: '#38f6ff',
    swatch: 'linear-gradient(135deg,#5b2c86 0 52%,#38f6ff 52% 76%,#ff56c8 76%)',
    metalness: 0.14,
    roughness: 0.78,
    quip: 'Brilho neon sem precisar vender curso de 4h da manhã!',
  },
  {
    id: 4,
    name: 'Meia de Ouro',
    starsRequired: 18,
    baseHex: '#f0bd38',
    stripeA: '#fff3a8',
    stripeB: '#c98816',
    cuffHex: '#b37412',
    stitchHex: '#fff9d6',
    swatch: 'linear-gradient(135deg,#fff3a8 0 35%,#f0bd38 35% 75%,#b37412 75%)',
    metalness: 0.42,
    roughness: 0.42,
    quip: '18 estrelas! Meia de Ouro auditada e aprovada!',
  },
] as const;

export function totalStars(stars: readonly number[]): number {
  return stars.reduce((acc, n) => acc + (Number.isFinite(n) ? n : 0), 0);
}

export function isSkinUnlocked(skinId: number, stars: readonly number[]): boolean {
  const skin = SOCK_SKINS[skinId];
  return !!skin && totalStars(stars) >= skin.starsRequired;
}

export function getSkin(skinId: number): SockSkin {
  return SOCK_SKINS[skinId] ?? SOCK_SKINS[0];
}
