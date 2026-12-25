import type { MapId } from '../data/maps';
import type { CosmeticId } from '../data/cosmetics';
import type { GearRarity } from '../data/gear';
import type { LocalizedText } from '../i18n/translations';
import type { ExpeditionTierIndex, WorldCommunityState, WorldPresenceGhost } from '../game/expedition/types';
import { getExpedition } from '../data/expeditions';
import { apiUrl } from './apiOrigin';

export const BUILDER_EMOTES: LocalizedText[] = [
  { pt: 'Bora iluminar esse terraço!', en: 'Let’s light up this terrace!' },
  { pt: 'Coletando sementes solares!', en: 'Gathering solar seeds!' },
  { pt: 'Cuidado com o cone vermelho!', en: 'Watch out for the red cone!' },
  { pt: 'Mutirão ativo no Brasil todo!', en: 'Mutirão active across Brazil!' },
  { pt: 'Foca no Influencer primeiro!', en: 'Focus the Influencer first!' },
  { pt: 'Rumo ao Ato II: Mandato!', en: 'Onward to Act II: Mandate!' },
];

const OFFLINE_NAMES = [
  'Ipê Solar #04',
  'Cerrado Vivo #12',
  'Brisa Verde #27',
  'Lagoa Clara #39',
  'Mangue Forte #51',
  'Sol do Norte #68',
];

const COSMETIC_POOL: CosmeticId[] = ['default', 'ipe_cape', 'cerrado_visor', 'solar_aura'];
const RARITY_POOL: GearRarity[] = ['common', 'rare', 'epic', 'solar'];

function buildOfflineCommunityState(mapId: MapId): WorldCommunityState {
  const exp = getExpedition(mapId);
  const seed = mapId.split('').reduce((acc, c) => acc + c.charCodeAt(0), 0);
  const ghosts: WorldPresenceGhost[] = exp.tiers.map((tier, idx) => {
    const offsetX = idx % 2 === 0 ? -140 : 140;
    return {
      nickname: OFFLINE_NAMES[(seed + idx * 2) % OFFLINE_NAMES.length],
      tier: tier.index,
      gearRarity: RARITY_POOL[(idx + exp.chapterNum - 1) % RARITY_POOL.length],
      cosmetic: COSMETIC_POOL[(seed + idx) % COSMETIC_POOL.length],
      emoteId: (seed + idx) % BUILDER_EMOTES.length,
      x: Math.max(130, Math.min(exp.worldWidth - 130, tier.campPos.x + offsetX)),
      y: tier.campPos.y + 8,
    };
  });

  const baseCleared = 128 + (seed % 70);
  const baseNodes = 640 + (seed % 210);
  return {
    mapId,
    totalCleared: baseCleared,
    totalNodes: baseNodes,
    restorationPct: Math.min(99, 42 + ((baseCleared % 48) + exp.chapterNum * 4)),
    activeBuilders: 14 + (seed % 19),
    ghosts,
    source: 'offline',
  };
}

export async function fetchWorldCommunityState(mapId: MapId): Promise<WorldCommunityState> {
  if (import.meta.env.DEV && !location.search.includes('liveApi=1')) {
    return buildOfflineCommunityState(mapId);
  }
  try {
    const ctrl = new AbortController();
    const timer = window.setTimeout(() => ctrl.abort(), 2500);
    const res = await fetch(apiUrl(`/api/world/state?map=${encodeURIComponent(mapId)}`), {
      signal: ctrl.signal,
      headers: { accept: 'application/json' },
    });
    window.clearTimeout(timer);
    if (!res.ok) return buildOfflineCommunityState(mapId);
    const data = (await res.json()) as Partial<WorldCommunityState>;
    if (!Array.isArray(data.ghosts)) return buildOfflineCommunityState(mapId);
    const fallback = buildOfflineCommunityState(mapId);
    return {
      mapId,
      totalCleared: typeof data.totalCleared === 'number' ? data.totalCleared : fallback.totalCleared,
      totalNodes: typeof data.totalNodes === 'number' ? data.totalNodes : fallback.totalNodes,
      restorationPct:
        typeof data.restorationPct === 'number'
          ? Math.max(1, Math.min(100, data.restorationPct))
          : fallback.restorationPct,
      activeBuilders:
        typeof data.activeBuilders === 'number' ? Math.max(1, data.activeBuilders) : fallback.activeBuilders,
      ghosts: data.ghosts.length > 0 ? data.ghosts : fallback.ghosts,
      source: 'live',
    };
  } catch {
    return buildOfflineCommunityState(mapId);
  }
}

export interface WorldPresenceUpdate {
  mapId: MapId;
  playerKey: string;
  nicknameSeed: number;
  tier: ExpeditionTierIndex;
  gearRarity: GearRarity;
  cosmetic: CosmeticId;
  emoteId: number;
  x: number;
  y: number;
  nodesDelta?: number;
  cleared?: boolean;
}

export async function publishWorldPresence(update: WorldPresenceUpdate): Promise<void> {
  if (import.meta.env.DEV && !location.search.includes('liveApi=1')) return;
  if (!/^[a-f0-9]{32}$/i.test(update.playerKey)) return;
  try {
    await fetch(apiUrl('/api/world/presence'), {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-player-key': update.playerKey,
      },
      body: JSON.stringify({
        map: update.mapId,
        nicknameSeed: update.nicknameSeed,
        tier: update.tier,
        gearRarity: update.gearRarity,
        cosmetic: update.cosmetic,
        emoteId: update.emoteId,
        x: Math.round(update.x),
        y: Math.round(update.y),
        nodesDelta: update.nodesDelta ?? 0,
        cleared: Boolean(update.cleared),
      }),
    });
  } catch {
    // Graceful silent fallback when offline
  }
}
