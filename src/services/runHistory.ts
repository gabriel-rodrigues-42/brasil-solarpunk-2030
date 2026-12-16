import type { RunSummary } from '../game/types';
import { apiUrl } from './apiOrigin';

/**
 * Personal run history ("Meu histórico").
 *
 * - Every finished run is saved to localStorage right away (works offline, no server needed).
 * - Runs are then synced to the site's Worker (`/api/runs`, backed by Cloudflare D1) under an
 *   anonymous random player key. The key is the only identity: no account, no personal data.
 * - The same key, shown as a "sync code", restores the history on another device.
 * - Sync is off in dev and in bot runs (`?mute=1`), and silently retries on the next run/open.
 */

export interface RunLogEntry {
  id: string;
  /** ISO timestamp of when the run ended. */
  at: string;
  /** Map id (Map 1 = 'goiania' for now; v5 adds more). */
  map: string;
  victory: boolean;
  overtime: boolean;
  causePt: string;
  causeEn: string;
  timeSec: number;
  score: number;
  pct: number;
  laws: number;
  problems: number;
  defeated: number;
  gratitude: number;
  /** Top weapons by damage share. */
  arsenal: { id: string; pct: number; level: number; evolved: boolean }[];
  /** True once the server has stored it. */
  synced?: boolean;
}

const RUNS_KEY = 'brasil_solarpunk_runs_v1';
const PLAYER_KEY = 'brasil_solarpunk_player_key_v1';
const MAX_LOCAL_RUNS = 300;
const API = apiUrl('/api/runs');
const KEY_RE = /^[a-f0-9]{32}$/;

const isBotRun = typeof location !== 'undefined' && new URLSearchParams(location.search).has('mute');
const syncEnabled = !import.meta.env.DEV && !isBotRun;

type Listener = () => void;
const listeners = new Set<Listener>();
let syncing = false;

function notify() {
  listeners.forEach((l) => l());
}

export function onHistoryChange(l: Listener): () => void {
  listeners.add(l);
  return () => listeners.delete(l);
}

function readRuns(): RunLogEntry[] {
  try {
    const raw = localStorage.getItem(RUNS_KEY);
    const parsed = raw ? (JSON.parse(raw) as RunLogEntry[]) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeRuns(runs: RunLogEntry[]) {
  try {
    const sorted = [...runs].sort((a, b) => b.at.localeCompare(a.at)).slice(0, MAX_LOCAL_RUNS);
    localStorage.setItem(RUNS_KEY, JSON.stringify(sorted));
  } catch {
    // quota / private mode: history just isn't kept
  }
  notify();
}

function randomHex(bytes: number) {
  const a = new Uint8Array(bytes);
  crypto.getRandomValues(a);
  return [...a].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** The anonymous player key (also the sync code). Created on first use. */
export function getPlayerKey(): string {
  try {
    const k = localStorage.getItem(PLAYER_KEY);
    if (k && KEY_RE.test(k)) return k;
    const fresh = randomHex(16);
    localStorage.setItem(PLAYER_KEY, fresh);
    return fresh;
  } catch {
    return randomHex(16);
  }
}

/** Sync code as shown to the player: 8 groups of 4 for readability. */
export function formatSyncCode(key: string) {
  return key.match(/.{1,4}/g)?.join('-') ?? key;
}

export function parseSyncCode(input: string): string | null {
  const k = input.toLowerCase().replace(/[^a-f0-9]/g, '');
  return KEY_RE.test(k) ? k : null;
}

export function getRuns(): RunLogEntry[] {
  return readRuns();
}

export function toLogEntry(s: RunSummary, mapId = 'goiania'): RunLogEntry {
  return {
    id: `${Date.now().toString(36)}-${randomHex(4)}`,
    at: new Date().toISOString(),
    map: mapId,
    victory: s.isVictoryEnd,
    overtime: s.overtimeBank > 0,
    causePt: s.causeOfDeathPt,
    causeEn: s.causeOfDeathEn,
    timeSec: Math.round(s.timeSurvivedSec),
    score: Math.round(s.score),
    pct: Math.round(s.solarpunkPct),
    laws: s.lawsPassed.length,
    problems: s.problemsFixed,
    defeated: s.enemiesDefeated,
    gratitude: s.gratitudeEarned,
    arsenal: s.arsenal.slice(0, 6).map((a) => ({ id: a.weaponId, pct: a.pct, level: a.level, evolved: a.evolved })),
  };
}

/** Saves a finished run locally, then tries to sync. */
export function recordRun(s: RunSummary, mapId?: string) {
  writeRuns([toLogEntry(s, mapId), ...readRuns()]);
  void syncPending();
}

/** Pushes unsynced runs to the server. Failures are silent; they retry next time. */
export async function syncPending(): Promise<void> {
  if (!syncEnabled || syncing) return;
  const pending = readRuns().filter((r) => !r.synced);
  if (pending.length === 0) return;
  syncing = true;
  try {
    const batch = pending.slice(0, 20).map(({ synced: _s, ...r }) => r);
    const res = await fetch(API, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-player-key': getPlayerKey() },
      body: JSON.stringify({ runs: batch }),
    });
    if (!res.ok) return;
    const ids = new Set(batch.map((r) => r.id));
    writeRuns(readRuns().map((r) => (ids.has(r.id) ? { ...r, synced: true } : r)));
  } catch {
    // offline or API down: keep pending
  } finally {
    syncing = false;
  }
}

export interface SyncStatus {
  enabled: boolean;
  pending: number;
  synced: number;
}

export function getSyncStatus(): SyncStatus {
  const runs = readRuns();
  const synced = runs.filter((r) => r.synced).length;
  return { enabled: syncEnabled, pending: runs.length - synced, synced };
}

/**
 * Switches this device to another player's sync code and merges that cloud history in.
 * Local runs not yet on the server are kept and will sync under the new key.
 */
export async function restoreFromCode(input: string): Promise<'ok' | 'invalid' | 'error'> {
  const key = parseSyncCode(input);
  if (!key) return 'invalid';
  try {
    const res = await fetch(API, { headers: { 'x-player-key': key } });
    if (!res.ok) return 'error';
    const body = (await res.json()) as { runs?: RunLogEntry[] };
    const remote = (body.runs ?? []).map((r) => ({ ...r, synced: true }));
    try {
      localStorage.setItem(PLAYER_KEY, key);
    } catch {
      return 'error';
    }
    const byId = new Map<string, RunLogEntry>();
    // Runs synced under the old key belong to that key; re-upload them under the new one.
    for (const r of readRuns()) byId.set(r.id, { ...r, synced: false });
    for (const r of remote) byId.set(r.id, r);
    writeRuns([...byId.values()]);
    void syncPending();
    return 'ok';
  } catch {
    return 'error';
  }
}

export interface HistoryStats {
  runs: number;
  wins: number;
  totalTimeSec: number;
  bestByMap: Record<string, { score: number; timeSec: number; victory: boolean }>;
  totalDefeated: number;
}

export function computeStats(runs: RunLogEntry[]): HistoryStats {
  const bestByMap: HistoryStats['bestByMap'] = {};
  let wins = 0;
  let totalTimeSec = 0;
  let totalDefeated = 0;
  for (const r of runs) {
    if (r.victory) wins++;
    totalTimeSec += r.timeSec;
    totalDefeated += r.defeated;
    const b = bestByMap[r.map];
    if (!b || r.score > b.score) bestByMap[r.map] = { score: r.score, timeSec: r.timeSec, victory: r.victory };
  }
  return { runs: runs.length, wins, totalTimeSec, bestByMap, totalDefeated };
}
