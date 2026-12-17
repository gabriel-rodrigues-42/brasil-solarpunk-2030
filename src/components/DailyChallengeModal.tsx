import { Clock, Play, ShieldCheck, Trophy } from 'lucide-react';
import { ComicSheet } from './ComicSheet';
import { WeaponEmblem } from './GameIcons';
import { UI_STRINGS, tText, type Lang } from '../i18n/translations';
import { DAILY_TWISTS_BY_ID, formatCountdown, type DailyChallengeDef } from '../data/dailyChallenge';
import { MAPS } from '../data/maps';
import { WEAPONS_BY_ID } from '../data/weapons';
import type { LocalDailyAttempt } from '../services/dailyService';

interface DailyChallengeModalProps {
  lang: Lang;
  challenge: DailyChallengeDef;
  attempt: LocalDailyAttempt | null;
  /** Score line for today's attempt, or "Not played". */
  statusText: string;
  countdownSec: number;
  onPlayDaily: () => void;
  onOpenLeaderboard: () => void;
  onClose: () => void;
}

export function DailyChallengeModal({
  lang,
  challenge,
  attempt,
  statusText,
  countdownSec,
  onPlayDaily,
  onOpenLeaderboard,
  onClose,
}: DailyChallengeModalProps) {
  const mapDef = MAPS[challenge.mapId];
  const weaponDef = WEAPONS_BY_ID[challenge.startingWeapon];

  return (
    <ComicSheet
      lang={lang}
      title={tText(UI_STRINGS.dailyChallenge, lang)}
      onClose={onClose}
      footer={
        <>
          <button
            type="button"
            data-daily-play-btn
            onClick={() => {
              onClose();
              onPlayDaily();
            }}
            className="flex-1 comic-btn-emerald rounded-2xl py-2.5 px-3 font-display text-base inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <Play className="w-5 h-5 fill-current" />
            <span>{tText(attempt ? UI_STRINGS.dailyPractice : UI_STRINGS.dailyStart, lang)}</span>
          </button>
          <button
            type="button"
            data-daily-lb-btn
            // Closes first: the leaderboard has its own Esc handler and Play button.
            onClick={() => {
              onClose();
              onOpenLeaderboard();
            }}
            className="comic-btn-cream rounded-2xl py-2.5 px-3 font-display text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Trophy className="w-4 h-4 text-amber-600" />
            <span>{tText(UI_STRINGS.dailyLeaderboard, lang)}</span>
          </button>
        </>
      }
    >
      <div data-daily-card="modal" className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span
            data-daily-status
            className={`rounded-lg border-2 border-[#0d261e]/40 px-2 py-1 text-xs font-black tabular-nums ${
              attempt ? 'bg-emerald-200 text-[#0d261e]' : 'bg-[#efe4c8] text-[#2b5244]'
            }`}
          >
            {attempt ? (attempt.submitted ? '✓ ' : '⏳ ') : ''}
            {statusText}
          </span>
          <span
            title={tText(UI_STRINGS.nextChallenge, lang)}
            className="inline-flex items-center gap-1 rounded-lg bg-[#0d261e] px-2 py-1 text-xs font-black text-[#fde047] tabular-nums"
          >
            <Clock className="w-3.5 h-3.5" />
            {formatCountdown(countdownSec)}
          </span>
        </div>

        <div
          style={{
            backgroundImage: `linear-gradient(90deg, rgba(13,38,30,0.93), rgba(13,38,30,0.55)), url(${mapDef.card})`,
          }}
          className="rounded-2xl border-[3px] border-[#0d261e] bg-cover bg-center p-3 shadow-[0_3px_0_#0d261e]"
        >
          <div className="text-[10px] font-black uppercase tracking-wider text-[#fde68a]">
            {tText(UI_STRINGS.map, lang)} {mapDef.order} • {mapDef.cityName} • 5 min
          </div>
          <div className="font-display text-xl leading-tight text-white">{mapDef.mandate[lang]}</div>
          <div className="mt-2 inline-flex items-center gap-1.5 rounded-xl bg-[#fffaf0]/95 border-2 border-[#0d261e] px-2 py-1 text-[#0d261e]">
            <WeaponEmblem
              id={challenge.startingWeapon}
              className="w-7 h-7 rounded-md border-[1.5px] shadow-none p-0.5"
            />
            <span className="text-xs font-black leading-tight">
              {tText(UI_STRINGS.startingWeapon, lang)}: {tText(weaponDef.name, lang)}
            </span>
          </div>
        </div>

        <ul className="space-y-1.5">
          {challenge.twists.map((tId) => {
            const twist = DAILY_TWISTS_BY_ID[tId];
            return (
              <li key={tId} className="comic-stat-box flex items-start gap-2 rounded-xl px-2.5 py-1.5 text-xs">
                <span className="text-base leading-none" aria-hidden>
                  {twist.icon}
                </span>
                <span className="min-w-0 font-bold text-[#1d4537]">
                  <span className="font-black text-[#0d261e]">{tText(twist.name, lang)}: </span>
                  {tText(twist.description, lang)}
                </span>
              </li>
            );
          })}
        </ul>

        <p className="flex items-start gap-1.5 text-[11px] font-extrabold leading-snug text-[#2b5244]">
          <ShieldCheck className="w-4 h-4 shrink-0 text-emerald-700" />
          <span>{tText(UI_STRINGS.dailyFairPlay, lang)}</span>
        </p>
      </div>
    </ComicSheet>
  );
}
