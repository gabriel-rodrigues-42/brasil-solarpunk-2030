import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Cloud, CloudOff, Copy, Trophy, Skull } from 'lucide-react';
import type { Lang } from '../i18n/translations';
import { UiScale } from './UiScale';
import { WEAPONS_BY_ID, type WeaponId } from '../data/weapons';
import { WeaponEmblem } from './GameIcons';
import { MAPS } from '../data/maps';
import { useHotkeys } from './KeyCap';
import {
  computeStats,
  formatSyncCode,
  getPlayerKey,
  getRuns,
  getSyncStatus,
  onHistoryChange,
  restoreFromCode,
  syncPending,
  type RunLogEntry,
} from '../services/runHistory';

const MAP_NAMES: Record<string, { pt: string; en: string }> = Object.fromEntries(
  Object.values(MAPS).map((m) => [
    m.id,
    { pt: `Mapa ${m.order} · ${m.cityName}`, en: `Map ${m.order} · ${m.cityName}` },
  ]),
);

const fmtTime = (sec: number) => {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  return h > 0 ? `${h}h${String(m).padStart(2, '0')}` : `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
};

function useHistory() {
  const [runs, setRuns] = useState<RunLogEntry[]>(() => getRuns());
  const [status, setStatus] = useState(() => getSyncStatus());
  useEffect(
    () =>
      onHistoryChange(() => {
        setRuns(getRuns());
        setStatus(getSyncStatus());
      }),
    [],
  );
  return { runs, status };
}

/** Score of the last runs, oldest → newest, as a tiny line with victory dots. */
function ScoreTrend({ runs, lang }: { runs: RunLogEntry[]; lang: Lang }) {
  const pts = [...runs].slice(0, 20).reverse();
  if (pts.length < 2) return null;
  const W = 300;
  const H = 56;
  const max = Math.max(...pts.map((r) => r.score), 1);
  const x = (i: number) => 6 + (i * (W - 12)) / (pts.length - 1);
  const y = (s: number) => H - 6 - (s / max) * (H - 14);
  const d = pts.map((r, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(r.score).toFixed(1)}`).join(' ');
  return (
    <div className="comic-stat-box rounded-2xl p-3">
      <div className="flex items-baseline justify-between">
        <span className="text-[10px] font-black uppercase tracking-wider text-sky-800">
          {lang === 'pt' ? `Pontos nas últimas ${pts.length} partidas` : `Score over the last ${pts.length} runs`}
        </span>
        <span className="text-[10px] font-bold text-[#0d261e]/70">
          {lang === 'pt' ? 'máx' : 'max'} {max.toLocaleString(lang === 'pt' ? 'pt-BR' : 'en-US')}
        </span>
      </div>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full h-14 mt-1"
        role="img"
        aria-label={lang === 'pt' ? 'Tendência de pontos' : 'Score trend'}
      >
        <path d={d} fill="none" stroke="#0d7a55" strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
        {pts.map((r, i) => (
          <circle
            key={r.id}
            cx={x(i)}
            cy={y(r.score)}
            r={r.victory ? 4.5 : 3}
            fill={r.victory ? '#f5b70a' : '#0d7a55'}
            stroke="#0d261e"
            strokeWidth={r.victory ? 1.5 : 0}
          >
            <title>{`${new Date(r.at).toLocaleDateString()} · ${r.score}`}</title>
          </circle>
        ))}
      </svg>
      <div className="flex items-center gap-3 text-[10px] font-bold text-[#0d261e]/70">
        <span className="inline-flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded-full bg-[#f5b70a] border border-[#0d261e]" />
          {lang === 'pt' ? 'vitória' : 'win'}
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="w-2 h-2 rounded-full bg-[#0d7a55]" />
          {lang === 'pt' ? 'derrota' : 'loss'}
        </span>
      </div>
    </div>
  );
}

function RunRow({ r, lang }: { r: RunLogEntry; lang: Lang }) {
  const top = r.arsenal[0];
  const topDef = top ? WEAPONS_BY_ID[top.id as WeaponId] : undefined;
  const date = new Date(r.at);
  return (
    <li className="comic-stat-box rounded-2xl px-3 py-2.5 flex items-center gap-3">
      <div
        className={`shrink-0 w-9 h-9 rounded-xl border-2 border-[#0d261e] flex items-center justify-center ${
          r.victory ? 'bg-[#fde68a]' : 'bg-[#fecaca]'
        }`}
      >
        {r.victory ? <Trophy className="w-5 h-5 text-[#0d261e]" /> : <Skull className="w-5 h-5 text-[#0d261e]" />}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-baseline justify-between gap-2">
          <span className="font-display text-base text-[#0d261e] tabular-nums">
            {r.score.toLocaleString(lang === 'pt' ? 'pt-BR' : 'en-US')}
          </span>
          <span className="text-[10px] font-bold text-[#0d261e]/60 tabular-nums">
            {date.toLocaleDateString(lang === 'pt' ? 'pt-BR' : 'en-US', { day: '2-digit', month: 'short' })}{' '}
            {date.toLocaleTimeString(lang === 'pt' ? 'pt-BR' : 'en-US', { hour: '2-digit', minute: '2-digit' })}
          </span>
        </div>
        <div className="text-[11px] font-bold text-[#0d261e]/80 truncate">
          {fmtTime(r.timeSec)} · {r.pct}% · {r.laws}{' '}
          {lang === 'pt' ? (r.laws === 1 ? 'lei' : 'leis') : r.laws === 1 ? 'law' : 'laws'}
          {r.overtime ? (lang === 'pt' ? ' · prorrogação' : ' · overtime') : ''}
        </div>
        <div className="text-[11px] font-bold text-[#0d261e]/60 truncate">
          {r.victory
            ? (MAP_NAMES[r.map]?.[lang] ?? r.map)
            : `${lang === 'pt' ? 'Caiu para' : 'Fell to'} ${lang === 'pt' ? r.causePt : r.causeEn}`}
        </div>
      </div>
      {top && topDef && (
        <div className="shrink-0 flex flex-col items-center" title={`${topDef.name[lang]} ${top.pct}%`}>
          <WeaponEmblem id={top.id as WeaponId} className="w-8 h-8" />
          <span className="text-[9px] font-black text-[#0d261e]/70 tabular-nums">{top.pct}%</span>
        </div>
      )}
    </li>
  );
}

function SyncPanel({ lang, status }: { lang: Lang; status: ReturnType<typeof getSyncStatus> }) {
  // Not a real dependency: status.synced flips after a sync code is imported, which changes the stored player key.
  // Memoised (rather than read every render) so the code stays stable when localStorage is unavailable.
  // eslint-disable-next-line react-hooks/exhaustive-deps -- cache-buster, see above
  const code = useMemo(() => formatSyncCode(getPlayerKey()), [status.synced]);
  const [copied, setCopied] = useState(false);
  const [input, setInput] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // clipboard blocked: the code is selectable anyway
    }
  };

  const restore = async () => {
    setBusy(true);
    const r = await restoreFromCode(input);
    setBusy(false);
    setMsg(
      r === 'ok'
        ? lang === 'pt'
          ? 'Histórico restaurado!'
          : 'History restored!'
        : r === 'invalid'
          ? lang === 'pt'
            ? 'Código inválido (32 letras/números).'
            : 'Invalid code (32 letters/digits).'
          : lang === 'pt'
            ? 'Não deu para falar com o servidor. Tente de novo.'
            : "Couldn't reach the server. Try again.",
    );
    if (r === 'ok') setInput('');
  };

  return (
    <div className="comic-stat-box rounded-2xl p-3 space-y-2">
      <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-wider text-sky-800">
        {status.enabled ? <Cloud className="w-4 h-4" /> : <CloudOff className="w-4 h-4" />}
        {lang === 'pt' ? 'Backup na nuvem' : 'Cloud backup'}
      </div>
      <p className="text-[11px] font-bold text-[#0d261e]/80 leading-snug">
        {!status.enabled
          ? lang === 'pt'
            ? 'Desligado neste ambiente (só salvo neste navegador).'
            : 'Off in this environment (saved in this browser only).'
          : status.pending === 0
            ? lang === 'pt'
              ? `Tudo salvo na nuvem (${status.synced} partidas).`
              : `All saved to the cloud (${status.synced} runs).`
            : lang === 'pt'
              ? `${status.pending} partida(s) aguardando envio — salvas neste navegador.`
              : `${status.pending} run(s) waiting to upload — saved in this browser.`}
      </p>
      <div>
        <div className="text-[10px] font-bold text-[#0d261e]/70">
          {lang === 'pt'
            ? 'Seu código (use em outro aparelho; guarde como senha):'
            : 'Your code (use it on another device; keep it like a password):'}
        </div>
        <div className="flex items-center gap-2 mt-1">
          <code className="flex-1 min-w-0 select-all whitespace-nowrap overflow-x-auto rounded-lg bg-white border-2 border-[#0d261e] px-2 py-1 text-[10px] tracking-tight font-mono text-[#0d261e]">
            {code}
          </code>
          <button
            type="button"
            onClick={copy}
            className="comic-btn-cream rounded-lg px-2 py-1 text-[11px] font-black inline-flex items-center gap-1 cursor-pointer"
          >
            <Copy className="w-3.5 h-3.5" />
            {copied ? (lang === 'pt' ? 'Copiado' : 'Copied') : lang === 'pt' ? 'Copiar' : 'Copy'}
          </button>
        </div>
      </div>
      <div>
        <div className="text-[10px] font-bold text-[#0d261e]/70">
          {lang === 'pt' ? 'Restaurar com um código:' : 'Restore with a code:'}
        </div>
        <div className="flex items-center gap-2 mt-1">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="xxxx-xxxx-…"
            className="flex-1 min-w-0 rounded-lg bg-white border-2 border-[#0d261e] px-2 py-1 text-[11px] font-mono text-[#0d261e]"
          />
          <button
            type="button"
            disabled={busy || !input.trim()}
            onClick={restore}
            className="comic-btn-gold rounded-lg px-2.5 py-1 text-[11px] font-black cursor-pointer disabled:opacity-50"
          >
            {lang === 'pt' ? 'Restaurar' : 'Restore'}
          </button>
        </div>
        {msg && <p className="text-[11px] font-bold text-[#0d261e] mt-1">{msg}</p>}
      </div>
    </div>
  );
}

interface RunHistoryModalProps {
  lang: Lang;
  onClose: () => void;
}

export function RunHistoryModal({ lang, onClose }: RunHistoryModalProps) {
  const { runs, status } = useHistory();
  const stats = useMemo(() => computeStats(runs), [runs]);

  useEffect(() => {
    void syncPending();
  }, []);

  const onKey = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopImmediatePropagation();
        onClose();
      }
    },
    [onClose],
  );
  useHotkeys(onKey);

  const loc = lang === 'pt' ? 'pt-BR' : 'en-US';
  const bestEntries = Object.entries(stats.bestByMap);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={lang === 'pt' ? 'Histórico de Mandatos' : 'Run History'}
      className="fixed inset-0 app-viewport w-full z-50 text-[#0d261e] animate-modal-pop overflow-hidden"
      style={{
        backgroundColor: '#fbf4e2',
        backgroundImage:
          'radial-gradient(rgba(13, 38, 30, 0.06) 1.25px, transparent 1.25px), linear-gradient(180deg, #fffaf0 0%, #f3e4c3 100%)',
        backgroundSize: '12px 12px, 100% 100%',
      }}
    >
      <UiScale className="flex flex-col">
        <div className="comic-azulejo-strip shrink-0" />
        <div className="shrink-0 flex items-center justify-between gap-3 px-4 py-2.5 safe-top bg-[#efe0bb] border-b-[3px] border-[#0d261e]">
          <button
            type="button"
            onClick={onClose}
            className="comic-btn-cream inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-black cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4 text-[#0d261e]" />
            <span>{lang === 'pt' ? 'Voltar' : 'Back'}</span>
          </button>
          <div className="comic-ribbon-gold rounded-xl px-3 py-0.5 font-display text-sm sm:text-base">
            {lang === 'pt' ? 'Meu histórico' : 'My history'}
          </div>
          <div className="w-16" />
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-4 max-w-xl w-full mx-auto space-y-3">
          <div className="grid grid-cols-3 gap-2">
            {[
              { label: lang === 'pt' ? 'Partidas' : 'Runs', value: stats.runs.toLocaleString(loc) },
              { label: lang === 'pt' ? 'Vitórias' : 'Wins', value: stats.wins.toLocaleString(loc) },
              { label: lang === 'pt' ? 'Tempo total' : 'Total time', value: fmtTime(stats.totalTimeSec) },
            ].map((s) => (
              <div key={s.label} className="comic-stat-box rounded-2xl p-2.5 text-center">
                <div className="text-[10px] font-black uppercase tracking-wider text-sky-800">{s.label}</div>
                <div className="font-display text-xl tabular-nums">{s.value}</div>
              </div>
            ))}
          </div>

          {bestEntries.length > 0 && (
            <div className="comic-stat-box rounded-2xl p-3 space-y-1">
              <div className="text-[10px] font-black uppercase tracking-wider text-sky-800">
                {lang === 'pt' ? 'Recorde por mapa' : 'Best per map'}
              </div>
              {bestEntries.map(([map, b]) => (
                <div key={map} className="flex items-baseline justify-between text-sm font-bold">
                  <span>{MAP_NAMES[map]?.[lang] ?? map}</span>
                  <span className="tabular-nums">
                    {b.score.toLocaleString(loc)}{' '}
                    <span className="text-[11px] text-[#0d261e]/60">
                      · {fmtTime(b.timeSec)}
                      {b.victory ? ' · ★' : ''}
                    </span>
                  </span>
                </div>
              ))}
            </div>
          )}

          <ScoreTrend runs={runs} lang={lang} />

          {runs.length === 0 ? (
            <p className="comic-speech rounded-2xl px-3.5 py-3 text-sm font-bold text-center">
              {lang === 'pt'
                ? 'Nenhuma partida ainda. Jogue uma e ela aparece aqui!'
                : 'No runs yet. Play one and it shows up here!'}
            </p>
          ) : (
            <ul className="space-y-2">
              {runs.slice(0, 50).map((r) => (
                <RunRow key={r.id} r={r} lang={lang} />
              ))}
            </ul>
          )}

          <SyncPanel lang={lang} status={status} />
        </div>
      </UiScale>
    </div>
  );
}
