import { useCallback, useEffect, useState } from 'react';
import { Calendar, Clock, Play, ShieldCheck, X } from 'lucide-react';
import { ComicModal } from './ComicModal';
import { useHotkeys } from './KeyCap';
import { DailyLeaderboardPanel } from './DailyLeaderboardPanel';
import { WeaponEmblem } from './GameIcons';
import {
  DAILY_TWISTS_BY_ID,
  formatCountdown,
  formatDayLabel,
  getSecondsUntilNextDaily,
  type DailyChallengeDef,
} from '../data/dailyChallenge';
import { MAPS } from '../data/maps';
import { WEAPONS_BY_ID } from '../data/weapons';
import { tText, type Lang } from '../i18n/translations';
import { getLocalDailyAttempt } from '../services/dailyService';

interface DailyLeaderboardModalProps {
  challenge: DailyChallengeDef;
  lang: Lang;
  nicknameSeed: number;
  onRerollNickname: () => void;
  onPlayDaily: () => void;
  onClose: () => void;
}

export function DailyLeaderboardModal({
  challenge,
  lang,
  nicknameSeed,
  onRerollNickname,
  onPlayDaily,
  onClose,
}: DailyLeaderboardModalProps) {
  const [secLeft, setSecLeft] = useState(() => getSecondsUntilNextDaily());

  useEffect(() => {
    const id = window.setInterval(() => setSecLeft(getSecondsUntilNextDaily()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const onEscape = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    },
    [onClose],
  );
  useHotkeys(onEscape);

  const mapDef = MAPS[challenge.mapId];
  const weaponDef = WEAPONS_BY_ID[challenge.startingWeapon];
  const localAttempt = getLocalDailyAttempt(challenge.dayKey);

  return (
    <ComicModal overlayClassName="p-3 sm:p-5 safe-top safe-bottom" panelClassName="max-w-lg flex flex-col">
      <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 space-y-3">
        {/* Header */}
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-lg bg-amber-200 border-2 border-[#0d261e] px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-[#0d261e]">
              <Calendar className="w-3.5 h-3.5" />
              <span>{formatDayLabel(challenge.dayKey, lang)} • 5:00</span>
            </div>
            <h2 className="font-display text-2xl text-[#0d261e] leading-tight mt-1">
              {lang === 'pt' ? 'Desafio do Dia' : 'Daily Challenge'}
            </h2>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="inline-flex items-center gap-1 rounded-xl bg-[#0d261e] text-[#fde047] px-2.5 py-1 text-xs font-black tabular-nums">
              <Clock className="w-3.5 h-3.5" />
              {formatCountdown(secLeft)}
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label={lang === 'pt' ? 'Fechar' : 'Close'}
              className="comic-btn-cream rounded-xl p-1.5 cursor-pointer"
            >
              <X className="w-4 h-4 text-[#0d261e]" />
            </button>
          </div>
        </div>

        {/* Today's Rules Card: Map + Starting Weapon + 1-2 Twists */}
        <div
          style={{
            backgroundImage: `linear-gradient(90deg, rgba(13,38,30,0.93), rgba(13,38,30,0.58)), url(${mapDef.card})`,
          }}
          className="rounded-2xl border-[3px] border-[#0d261e] bg-cover bg-center p-3 text-white space-y-2 shadow-[0_3px_0_#0d261e]"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-[10px] font-black uppercase tracking-wider text-[#fde68a]">
                {lang === 'pt'
                  ? `Mapa ${mapDef.order} • ${mapDef.cityName}`
                  : `Map ${mapDef.order} • ${mapDef.cityName}`}
              </div>
              <div className="font-display text-lg leading-tight truncate">{mapDef.mandate[lang]}</div>
            </div>
            <div className="flex items-center gap-1.5 rounded-xl bg-[#fffaf0]/95 border-2 border-[#0d261e] px-2 py-1 text-[#0d261e] shrink-0">
              <WeaponEmblem
                id={challenge.startingWeapon}
                className="w-6 h-6 rounded-md border-[1.5px] shadow-none p-0.5"
              />
              <span className="text-[11px] font-black leading-tight max-w-[110px] truncate">
                {tText(weaponDef.name, lang)}
              </span>
            </div>
          </div>

          <div className="space-y-1">
            {challenge.twists.map((tId) => {
              const tw = DAILY_TWISTS_BY_ID[tId];
              return (
                <div
                  key={tId}
                  className="flex items-start gap-2 rounded-xl bg-[#0d261e]/80 border border-[#fde047]/45 px-2.5 py-1.5 text-xs"
                >
                  <span className="text-sm leading-none mt-0.5" aria-hidden>
                    {tw.icon}
                  </span>
                  <div className="min-w-0">
                    <span className="font-black text-[#fde047]">{tText(tw.name, lang)}: </span>
                    <span className="font-bold text-emerald-50/95">{tText(tw.description, lang)}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Fair Play Baseline Note */}
        <div className="rounded-xl border-2 border-emerald-800/35 bg-emerald-100/80 px-3 py-2 flex items-start gap-2 text-[11px] font-extrabold text-[#12382b]">
          <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
          <span>
            {lang === 'pt'
              ? 'Mesma base para todos: melhorias do Bairro e Pactos ficam desativados no Desafio do Dia. Apenas sua 1ª partida conta no ranking (treinos ilimitados).'
              : 'Equal baseline for everyone: Civic Hub upgrades & Pacts are disabled in the Daily Challenge. Only your 1st run counts for the leaderboard (unlimited practice).'}
          </span>
        </div>

        {/* Leaderboard Panel */}
        <DailyLeaderboardPanel
          dayKey={challenge.dayKey}
          lang={lang}
          nicknameSeed={nicknameSeed}
          onRerollNickname={onRerollNickname}
        />
      </div>

      {/* Footer */}
      <div className="shrink-0 px-4 py-3 bg-[#efe0bb] border-t-[3px] border-[#0d261e] flex items-center gap-2">
        <button
          type="button"
          data-daily-modal-play
          onClick={() => {
            onClose();
            onPlayDaily();
          }}
          className="flex-1 comic-btn-gold inline-flex items-center justify-center gap-2 rounded-2xl py-2.5 px-4 font-display text-lg cursor-pointer"
        >
          <Play className="w-5 h-5 fill-[#0d261e]" />
          <span>
            {localAttempt
              ? lang === 'pt'
                ? 'Treinar Desafio (5 min)'
                : 'Practice Daily (5 min)'
              : lang === 'pt'
                ? 'Jogar Desafio (5 min)'
                : 'Play Daily (5 min)'}
          </span>
        </button>
        <button
          type="button"
          onClick={onClose}
          className="comic-btn-cream rounded-2xl py-2.5 px-4 font-display text-sm cursor-pointer"
        >
          {lang === 'pt' ? 'Fechar' : 'Close'}
        </button>
      </div>
    </ComicModal>
  );
}
