/**
 * Deterministic, privacy-safe nickname generator for the Daily Challenge leaderboard.
 *
 * - Derived solely from the anonymous 128-bit player key + an integer reroll seed.
 * - Uses bilingual-neutral Brazilian nature/solarpunk words + "#1..#99" (gender-invariant pairs).
 * - Zero free-text input, zero personal data, zero profanity risk.
 * - Shared between the frontend and Cloudflare Worker so the server computes the exact same name.
 */

const NOUNS = [
  'Ipê',
  'Capivara',
  'Tucano',
  'Arara',
  'Boto',
  'Onça',
  'Sabiá',
  'Araucária',
  'Buriti',
  'Açaí',
  'Caju',
  'Jatobá',
  'Pequi',
  'Guaraná',
  'Bem-te-vi',
  'Tamanduá',
  'Tatu',
  'Lobo-Guará',
  'Quati',
  'Bromélia',
  'Vitória-Régia',
  'Mangaba',
  'Paineira',
  'Jacarandá',
] as const;

const TAGS = [
  'Solar',
  'Verde',
  'Brisa',
  'Luz',
  'Sol',
  'Zen',
  'Eco',
  'Raio',
  'Flor',
  'Rio',
  'Céu',
  'Forte',
  'Ágil',
  'Livre',
  'Brilho',
  'Vento',
] as const;

function fnv1a32(input: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

export function sanitizeNicknameSeed(seed: unknown): number {
  if (typeof seed !== 'number' || !Number.isFinite(seed)) return 0;
  return Math.max(0, Math.min(999_999, Math.floor(seed)));
}

/** Deterministic nickname like "Ipê Solar #42" or "Capivara Verde #7". */
export function generateDailyNickname(playerKey: string, seed = 0): string {
  const cleanSeed = sanitizeNicknameSeed(seed);
  const h1 = fnv1a32(`nick-noun:${playerKey}:${cleanSeed}`);
  const h2 = fnv1a32(`nick-tag:${playerKey}:${cleanSeed}`);
  const h3 = fnv1a32(`nick-num:${playerKey}:${cleanSeed}`);
  const noun = NOUNS[h1 % NOUNS.length];
  const tag = TAGS[h2 % TAGS.length];
  const num = (h3 % 99) + 1;
  return `${noun} ${tag} #${num}`;
}
