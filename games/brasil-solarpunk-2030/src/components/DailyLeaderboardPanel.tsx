import { useCallback, useEffect, useState } from 'react';
import { Dices, RefreshCw, Trophy, WifiOff, CheckCircle2, Clock } from 'lucide-react';
import type { Lang } from '../i18n/translations';
import { formatDayLabel, getPreviousDayKey } from '../data/dailyChallenge';
import {
  fetchDailyLeaderboard,
  getCurrentDailyNickname,
  getLocalDailyAttempt,
  onDailyChange,
  retryPendingDailySubmissions,
  type DailyLeaderboardResponse,
  type LocalDailyAttempt,
} from '../services/dailyService';
import { formatScore, formatTime } from '../services/shareCard';

interface DailyLeaderboardPanelProps {
  dayKey: string;
  lang: Lang;
  nicknameSeed: number;
  onRerollNickname: () => void;
  /** Increment to force a reload (e.g. right after submitting a run). */
  refreshToken?: number;
  /** Compact mode when embedded inside the Daily End Screen. */
  compact?: boolean;
}

function rankBadge(rank: number): string {
  if (rank === 1) return '🥇';
  if (rank === 2) return '🥈';
  if (rank === 3) return '🥉';
  return `#${rank}`;
}

export function DailyLeaderboardPanel({
  dayKey,
  lang,
  nicknameSeed,
  onRerollNickname,
  refreshToken = 0,
  compact = false,
}: DailyLeaderboardPanelProps) {
  const [data, setData] = useState<DailyLeaderboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [offline, setOffline] = useState(false);
  const [localAttempt, setLocalAttempt] = useState<LocalDailyAttempt | null>(() => getLocalDailyAttempt(dayKey));

  const nickname = getCurrentDailyNickname(nicknameSeed);
  const prevDayKey = getPreviousDayKey(dayKey);

  const load = useCallback(
    async (retryPending = false) => {
      setLoading(true);
      if (retryPending) {
        await retryPendingDailySubmissions();
      }
      const res = await fetchDailyLeaderboard(dayKey, true);
      setLocalAttempt(getLocalDailyAttempt(dayKey));
      if (res) {
        setData(res);
        setOffline(false);
      } else {
        setOffline(true);
      }
      setLoading(false);
    },
    [dayKey],
  );

  useEffect(() => {
    // Fetch on mount / day change / refresh; `load` flips the loading flag before the request starts.
    // eslint-disable-next-line react-hooks/set-state-in-effect -- data fetching effect (external system)
    void load(false);
  }, [load, refreshToken]);

  useEffect(() => {
    return onDailyChange(() => {
      setLocalAttempt(getLocalDailyAttempt(dayKey));
    });
  }, [dayKey]);

  const selfInTop = Boolean(data?.top.some((r) => r.isSelf));
  const selfOutsideTop = data?.self && !selfInTop ? data.self : null;
  const yesterdayTop = data?.yesterday?.top ?? [];
  const alreadySubmittedToday = Boolean(localAttempt?.submitted || data?.self);

  return (
    <div data-daily-leaderboard-panel className="space-y-2.5">
      {/* Generated Nickname Bar (zero free-text names) */}
      <div className="comic-stat-box rounded-2xl px-3 py-2 bg-[#fffdf7] flex items-center justify-between gap-2 flex-wrap">
        <div className="min-w-0">
          <div className="text-[10px] font-black uppercase tracking-wider text-emerald-800 leading-none">
            {lang === 'pt' ? 'Seu apelido anônimo' : 'Your anonymous nickname'}
          </div>
          <div data-daily-nickname className="font-display text-base text-[#0d261e] truncate mt-0.5">
            {localAttempt?.submitted ? localAttempt.nickname : nickname}
          </div>
          {alreadySubmittedToday && nickname !== (localAttempt?.nickname ?? data?.self?.nickname) && (
            <div className="text-[10px] font-bold text-amber-800 leading-tight">
              {lang === 'pt' ? `Próximo desafio: ${nickname}` : `Next challenge: ${nickname}`}
            </div>
          )}
        </div>
        <button
          type="button"
          data-reroll-nickname
          onClick={onRerollNickname}
          title={
            alreadySubmittedToday
              ? lang === 'pt'
                ? 'Trocar apelido para o próximo Desafio do Dia'
                : 'Reroll nickname for the next Daily Challenge'
              : lang === 'pt'
                ? 'Gerar outro apelido aleatório'
                : 'Generate another random nickname'
          }
          className="comic-btn-cream rounded-xl px-2.5 py-1.5 text-xs font-black inline-flex items-center gap-1.5 cursor-pointer shrink-0"
        >
          <Dices className="w-4 h-4 text-emerald-700" />
          <span>{lang === 'pt' ? 'Trocar nome' : 'Reroll'}</span>
        </button>
      </div>

      {/* Today's Top 10 */}
      <div className="comic-stat-box rounded-2xl p-3 bg-[#fffdf7] space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-xs font-black text-[#0d261e]">
            <Trophy className="w-4 h-4 text-amber-600 shrink-0" />
            <span>
              {lang === 'pt'
                ? `Top 10 de Hoje (${formatDayLabel(dayKey, lang)})`
                : `Today's Top 10 (${formatDayLabel(dayKey, lang)})`}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            {data && data.total > 0 && (
              <span className="text-[10px] font-extrabold text-emerald-900/80 tabular-nums">
                {data.total}{' '}
                {lang === 'pt' ? (data.total === 1 ? 'jogador' : 'jogadores') : data.total === 1 ? 'player' : 'players'}
              </span>
            )}
            <button
              type="button"
              onClick={() => void load(true)}
              aria-label={lang === 'pt' ? 'Atualizar ranking' : 'Refresh leaderboard'}
              className="rounded-lg border-2 border-[#0d261e]/40 bg-[#f5e6c5] hover:bg-[#fde68a] p-1 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-[#0d261e] ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {/* Offline / API unavailable banner */}
        {offline && (
          <div className="rounded-xl border-2 border-amber-700/60 bg-amber-100/90 px-2.5 py-2 text-[11px] font-extrabold text-amber-950 flex items-start gap-2">
            <WifiOff className="w-4 h-4 shrink-0 mt-0.5 text-amber-800" />
            <div className="space-y-0.5">
              <div>
                {lang === 'pt'
                  ? 'Ranking online indisponível no momento.'
                  : 'Online leaderboard currently unavailable.'}
              </div>
              {localAttempt && (
                <div className="text-[10px] font-bold text-amber-900">
                  {localAttempt.submitted
                    ? lang === 'pt'
                      ? `Sua pontuação local: ${formatScore(localAttempt.score, lang)} pts (${localAttempt.nickname}).`
                      : `Your local score: ${formatScore(localAttempt.score, lang)} pts (${localAttempt.nickname}).`
                    : lang === 'pt'
                      ? `Resultado salvo localmente (${formatScore(localAttempt.score, lang)} pts) — será enviado automaticamente quando voltar a ficar online.`
                      : `Result saved locally (${formatScore(localAttempt.score, lang)} pts) — will submit automatically when online.`}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Loading skeleton */}
        {loading && !data && !offline && (
          <div className="py-4 text-center text-xs font-extrabold text-[#365246] animate-pulse">
            {lang === 'pt' ? 'Carregando ranking...' : 'Loading leaderboard...'}
          </div>
        )}

        {/* Empty state */}
        {!loading && !offline && data && data.top.length === 0 && (
          <div className="py-3 text-center text-xs font-extrabold text-[#365246]">
            {lang === 'pt'
              ? 'Ninguém enviou pontuação hoje ainda. Seja o #1 do dia!'
              : 'No scores submitted today yet. Claim #1 today!'}
          </div>
        )}

        {/* Top 10 rows */}
        {data && data.top.length > 0 && (
          <div className={`space-y-1 ${compact ? 'max-h-56 overflow-y-auto pr-0.5' : ''}`}>
            {data.top.map((row) => (
              <div
                key={`${row.rank}-${row.nickname}`}
                data-lb-row={row.isSelf ? 'self' : 'other'}
                className={`flex items-center justify-between gap-2 rounded-xl px-2.5 py-1.5 text-xs ${
                  row.isSelf
                    ? 'bg-[#fef3c7] border-2 border-[#0d261e] shadow-[0_2px_0_#0d261e] font-black text-[#0d261e]'
                    : 'bg-[#fbf4e2] border border-[#0d261e]/20 font-bold text-[#1d4234]'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="w-7 text-center font-black tabular-nums text-amber-800 shrink-0">
                    {rankBadge(row.rank)}
                  </span>
                  <span className="truncate">
                    {row.nickname}
                    {row.isSelf && (
                      <span className="ml-1.5 rounded-md bg-emerald-600 text-white px-1 py-[1px] text-[9px] font-black uppercase">
                        {lang === 'pt' ? 'VOCÊ' : 'YOU'}
                      </span>
                    )}
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0 tabular-nums">
                  <span className="text-[10px] font-extrabold text-[#3a5449] hidden sm:inline-flex items-center gap-0.5">
                    {row.completed ? (
                      <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                    ) : (
                      <Clock className="w-3 h-3 text-amber-700" />
                    )}
                    {formatTime(row.timeSec)} • {row.pct}%
                  </span>
                  <span className="font-display text-sm text-[#0d261e]">{formatScore(row.score, lang)}</span>
                </div>
              </div>
            ))}

            {selfOutsideTop && (
              <>
                <div className="text-center text-[10px] font-black text-[#3a5449] tracking-widest leading-none py-0.5">
                  • • •
                </div>
                <div
                  data-lb-row="self"
                  className="flex items-center justify-between gap-2 rounded-xl px-2.5 py-1.5 text-xs bg-[#fef3c7] border-2 border-[#0d261e] shadow-[0_2px_0_#0d261e] font-black text-[#0d261e]"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-7 text-center font-black tabular-nums text-amber-800 shrink-0">
                      #{selfOutsideTop.rank}
                    </span>
                    <span className="truncate">
                      {selfOutsideTop.nickname}
                      <span className="ml-1.5 rounded-md bg-emerald-600 text-white px-1 py-[1px] text-[9px] font-black uppercase">
                        {lang === 'pt' ? 'VOCÊ' : 'YOU'}
                      </span>
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 tabular-nums">
                    <span className="text-[10px] font-extrabold text-[#3a5449] hidden sm:inline">
                      {formatTime(selfOutsideTop.timeSec)} • {selfOutsideTop.pct}%
                    </span>
                    <span className="font-display text-sm text-[#0d261e]">
                      {formatScore(selfOutsideTop.score, lang)}
                    </span>
                  </div>
                </div>
              </>
            )}
          </div>
        )}
      </div>

      {/* Yesterday's Top 3 */}
      {!offline && (
        <div className="comic-stat-box rounded-2xl px-3 py-2 bg-[#faf0d7] space-y-1.5">
          <div className="text-[10px] font-black uppercase tracking-wider text-amber-900">
            {lang === 'pt'
              ? `Pódio de Ontem (${formatDayLabel(prevDayKey, lang)})`
              : `Yesterday's Top 3 (${formatDayLabel(prevDayKey, lang)})`}
          </div>
          {yesterdayTop.length === 0 ? (
            <div className="text-[11px] font-bold text-[#4a6257]">
              {lang === 'pt' ? 'Nenhum registro ontem.' : 'No entries yesterday.'}
            </div>
          ) : (
            <div className="space-y-1">
              {yesterdayTop.map((row) => (
                <div
                  key={`y-${row.rank}-${row.nickname}`}
                  className="flex items-center justify-between gap-2 text-[11px] font-extrabold text-[#1d4234]"
                >
                  <span className="truncate">
                    <span className="mr-1.5">{rankBadge(row.rank)}</span>
                    {row.nickname}
                  </span>
                  <span className="font-black tabular-nums text-[#0d261e]">{formatScore(row.score, lang)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
