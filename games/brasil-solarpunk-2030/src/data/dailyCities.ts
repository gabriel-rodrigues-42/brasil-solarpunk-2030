import type { LocalizedText } from '../i18n/translations';

export interface BrazilianCityDef {
  slug: string;
  name: string;
  uf: string;
  tagline: LocalizedText;
  accentHex: string;
  accentNum: number;
  goldenTint: number;
}

export const BRAZILIAN_CITIES: BrazilianCityDef[] = [
  {
    slug: 'goiania',
    name: 'Goiânia',
    uf: 'GO',
    tagline: { pt: 'Capital dos Ipês & Cerrado Solar', en: 'City of Ipês & Solar Cerrado' },
    accentHex: '#facc15',
    accentNum: 0xfacc15,
    goldenTint: 0xfef08a,
  },
  {
    slug: 'brasilia',
    name: 'Brasília',
    uf: 'DF',
    tagline: { pt: 'Congresso Aberto & Transparência', en: 'Open Congress & Transparency' },
    accentHex: '#38bdf8',
    accentNum: 0x38bdf8,
    goldenTint: 0xbae6fd,
  },
  {
    slug: 'recife',
    name: 'Recife',
    uf: 'PE',
    tagline: { pt: 'Pontes Limpas & Porto Digital Verde', en: 'Clean Bridges & Green Digital Hub' },
    accentHex: '#2dd4bf',
    accentNum: 0x2dd4bf,
    goldenTint: 0x99f6e4,
  },
  {
    slug: 'manaus',
    name: 'Manaus',
    uf: 'AM',
    tagline: { pt: 'Bioeconomia & Floresta Viva', en: 'Bioeconomy & Living Rainforest' },
    accentHex: '#4ade80',
    accentNum: 0x4ade80,
    goldenTint: 0xbbf7d0,
  },
  {
    slug: 'salvador',
    name: 'Salvador',
    uf: 'BA',
    tagline: { pt: 'Energia Solar & Cultura Viva', en: 'Solar Power & Vibrant Culture' },
    accentHex: '#fb923c',
    accentNum: 0xfb923c,
    goldenTint: 0xfed7aa,
  },
  {
    slug: 'curitiba',
    name: 'Curitiba',
    uf: 'PR',
    tagline: { pt: 'Cidade Esponja & Mobilidade Limpa', en: 'Sponge City & Clean Mobility' },
    accentHex: '#34d399',
    accentNum: 0x34d399,
    goldenTint: 0xa7f3d0,
  },
  {
    slug: 'belo-horizonte',
    name: 'Belo Horizonte',
    uf: 'MG',
    tagline: { pt: 'Engenharia Aberta & Serras Verdes', en: 'Open Engineering & Green Hills' },
    accentHex: '#a78bfa',
    accentNum: 0xa78bfa,
    goldenTint: 0xddd6fe,
  },
  {
    slug: 'fortaleza',
    name: 'Fortaleza',
    uf: 'CE',
    tagline: { pt: 'Ventos Limpos & Sol o Ano Todo', en: 'Clean Winds & Year-Round Sun' },
    accentHex: '#fbbf24',
    accentNum: 0xfbbf24,
    goldenTint: 0xfde68a,
  },
];

export interface ActiveChallenge {
  targetScore: number;
  challengerName: string;
  citySlug: string;
}

/** Deterministic daily city index based on local calendar day */
export function getDailyCitySeed(): number {
  const now = new Date();
  return now.getFullYear() * 10000 + (now.getMonth() + 1) * 100 + now.getDate();
}

export function getCityBySlug(slug: string | null): BrazilianCityDef | null {
  if (!slug) return null;
  const clean = slug.toLowerCase().trim();
  return BRAZILIAN_CITIES.find((c) => c.slug === clean) ?? null;
}

export function getTodayCity(): BrazilianCityDef {
  const seed = getDailyCitySeed();
  return BRAZILIAN_CITIES[seed % BRAZILIAN_CITIES.length];
}

/** Parses ?desafio=42500&cidade=goiania&por=Gabriel from URL */
export function parseChallengeFromUrl(): { city: BrazilianCityDef; challenge: ActiveChallenge | null } {
  if (typeof window === 'undefined') {
    return { city: getTodayCity(), challenge: null };
  }
  const params = new URLSearchParams(window.location.search);
  const cityParam = getCityBySlug(params.get('cidade'));
  const city = cityParam ?? getTodayCity();

  const scoreRaw = Number(params.get('desafio'));
  if (Number.isFinite(scoreRaw) && scoreRaw > 0) {
    const por = (params.get('por') || 'Amigo').slice(0, 24);
    return {
      city,
      challenge: {
        targetScore: Math.round(scoreRaw),
        challengerName: por,
        citySlug: city.slug,
      },
    };
  }

  return { city, challenge: null };
}

/** Simple seeded Mulberry32 PRNG so every player gets the same daily city layout */
export function createSeededRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
