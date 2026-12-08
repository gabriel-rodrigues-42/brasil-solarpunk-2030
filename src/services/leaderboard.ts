export interface LeaderboardEntry {
  id: string;
  playerName: string;
  score: number;
  solarpunkPct: number;
  lawsPassed: number;
  problemsFixed: number;
  timeSurvivedSec: number;
  gratitudeEarned: number;
  /** Map of the run; entries saved before v5 have none and count as Map 1. */
  mapId?: string;
  createdAt: string;
}

/**
 * Clean persistence interface so Supabase / Cloudflare D1 can be plugged in
 * without changing any game or UI code.
 */
export interface LeaderboardAdapter {
  getTopEntries(limit?: number, mapId?: string): Promise<LeaderboardEntry[]>;
  submitEntry(entry: Omit<LeaderboardEntry, 'id' | 'createdAt'>): Promise<LeaderboardEntry>;
}

const LB_STORAGE_KEY = 'brasil_solarpunk_leaderboard_v1';

class LocalStorageLeaderboardAdapter implements LeaderboardAdapter {
  private readAll(): LeaderboardEntry[] {
    try {
      const raw = localStorage.getItem(LB_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw) as LeaderboardEntry[];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  private writeAll(entries: LeaderboardEntry[]) {
    try {
      localStorage.setItem(LB_STORAGE_KEY, JSON.stringify(entries.slice(0, 50)));
    } catch {
      // ignore quota errors
    }
  }

  async getTopEntries(limit = 10, mapId?: string): Promise<LeaderboardEntry[]> {
    return this.readAll()
      .filter((e) => !mapId || (e.mapId ?? 'goiania') === mapId)
      .sort((a, b) => b.score - a.score)
      .slice(0, limit);
  }

  async submitEntry(entry: Omit<LeaderboardEntry, 'id' | 'createdAt'>): Promise<LeaderboardEntry> {
    const full: LeaderboardEntry = {
      ...entry,
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      createdAt: new Date().toISOString(),
    };
    const next = [...this.readAll(), full].sort((a, b) => b.score - a.score);
    this.writeAll(next);
    return full;
  }
}

export const leaderboardService: LeaderboardAdapter = new LocalStorageLeaderboardAdapter();
