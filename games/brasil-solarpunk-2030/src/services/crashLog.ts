/**
 * Tiny on-device crash recorder (no network).
 *
 * While a run is live the scenes write a heartbeat every few seconds. A clean exit
 * (run end, tab hidden, page hide) marks it closed. If the page next boots with an
 * open heartbeat, the previous session froze or was killed mid-run (iOS Safari does
 * this on memory pressure), so we keep a short report the player can copy from the Menu.
 */
const HB_KEY = 'bs_crash_heartbeat_v1';
const REPORT_KEY = 'bs_crash_report_v1';
const MAX_ERRORS = 6;

export interface Heartbeat {
  at: number;
  mode: 'arena' | 'expedition';
  map: string;
  t: number;
  fps: number;
  enemies: number;
  objects: number;
  open: boolean;
  errors: string[];
  version: string;
  ua: string;
}

export interface CrashReport {
  detectedAt: number;
  last: Heartbeat;
}

const VERSION = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : 'dev';
let current: Heartbeat | null = null;
let lastWrite = 0;
let installed = false;

function read<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function write(key: string, v: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(v));
  } catch {
    // storage full / private mode
  }
}

function pushError(msg: string) {
  const hb = current ?? read<Heartbeat>(HB_KEY);
  if (!hb) return;
  hb.errors = [...(hb.errors ?? []), msg.slice(0, 220)].slice(-MAX_ERRORS);
  current = hb;
  write(HB_KEY, hb);
}

function markClosed() {
  if (!current) return;
  current.open = false;
  write(HB_KEY, current);
}

/** Call once at startup: promotes an unclosed heartbeat to a crash report and hooks error capture. */
export function installCrashLog() {
  if (installed || typeof window === 'undefined') return;
  installed = true;
  const prev = read<Heartbeat>(HB_KEY);
  if (prev?.open && Date.now() - prev.at < 30 * 60 * 1000) {
    write(REPORT_KEY, { detectedAt: Date.now(), last: prev } satisfies CrashReport);
  }
  try {
    localStorage.removeItem(HB_KEY);
  } catch {
    // ignore
  }
  window.addEventListener('error', (e) =>
    pushError(`${e.message} @${(e.filename ?? '').split('/').pop()}:${e.lineno}`),
  );
  window.addEventListener('unhandledrejection', (e) => pushError(`unhandled: ${String(e.reason).slice(0, 200)}`));
  window.addEventListener('pagehide', markClosed);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') markClosed();
    else if (current) current.open = true;
  });
}

/** Scenes call this every frame; it writes at most every 4 s. */
export function crashHeartbeat(data: Pick<Heartbeat, 'mode' | 'map' | 't' | 'fps' | 'enemies' | 'objects'>) {
  const now = Date.now();
  if (now - lastWrite < 4000) return;
  lastWrite = now;
  current = {
    ...data,
    at: now,
    open: document.visibilityState !== 'hidden',
    errors: current?.errors ?? [],
    version: VERSION,
    ua: navigator.userAgent.slice(0, 160),
  };
  write(HB_KEY, current);
}

/** Scenes call this when a run ends normally / the scene shuts down. */
export function crashRunEnded() {
  markClosed();
  current = null;
}

export function getCrashReport(): CrashReport | null {
  return read<CrashReport>(REPORT_KEY);
}

export function clearCrashReport() {
  try {
    localStorage.removeItem(REPORT_KEY);
  } catch {
    // ignore
  }
}

export function formatCrashReport(r: CrashReport): string {
  const l = r.last;
  const mm = String(Math.floor(l.t / 60)).padStart(2, '0');
  const ss = String(Math.floor(l.t % 60)).padStart(2, '0');
  return [
    `Brasil Solarpunk ${l.version} — crash report`,
    `when: ${new Date(l.at).toISOString()}`,
    `run: ${l.mode} • ${l.map} • ${mm}:${ss}`,
    `fps ${l.fps} • enemies ${l.enemies} • objects ${l.objects}`,
    `errors: ${l.errors.length ? l.errors.join(' | ') : 'none'}`,
    `device: ${l.ua}`,
  ].join('\n');
}
