import { useCallback, useEffect, useState } from 'react';
import { KeyCap, openModalCount, useHotkeys } from './KeyCap';
import { ComicModal } from './ComicModal';
import { Download, RotateCcw, Home, Share2, Trophy, Check, Sparkles } from 'lucide-react';
import type { RunSummary } from '../game/types';
import { UI_STRINGS, tText, type Lang } from '../i18n/translations';
import { leaderboardService, type LeaderboardEntry } from '../services/leaderboard';
import { formatTime, generateShareCardDataUrl, shareRunWithCard, formatScore } from '../services/shareCard';
import { LAWS_BY_ID } from '../data/laws';
import {
  GratitudeCrestIcon,
  HeroPortraitBadge,
  HudActionComicIcon,
  LawEmblem,
  SolarpunkSunIcon,
  WeaponEmblem,
} from './GameIcons';
import { WEAPONS_BY_ID } from '../data/weapons';
import { track } from '../services/analytics';
import { FeedbackPanel } from './FeedbackPanel';

interface GameOverModalProps {
  summary: RunSummary;
  lang: Lang;
  defaultPlayerName: string;
  previousBestScore: number;
  realDeedsCount: number;
  onSavePlayerName: (name: string) => void;
  onPlayAgain: () => void;
  onOpenCivicHub: () => void;
  onBackToTitle: () => void;
  /** The map "Play again" will start (it can differ from the one just played after a clear). */
  nextMapLabel: string;
}

export function GameOverModal({
  summary,
  lang,
  defaultPlayerName,
  previousBestScore,
  realDeedsCount,
  onSavePlayerName,
  onPlayAgain,
  onOpenCivicHub,
  onBackToTitle,
  nextMapLabel,
}: GameOverModalProps) {
  const [name, setName] = useState(defaultPlayerName);
  const [saved, setSaved] = useState(false);
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [cardUrl, setCardUrl] = useState<string>('');
  const [displayScore, setDisplayScore] = useState(0);

  const isNewRecord = summary.score > previousBestScore && summary.score > 0;
  const onEnter = useCallback(
    (e: KeyboardEvent) => {
      // Only when this is the only modal (not while How to Play / Civic Hub is on top).
      if (e.key === 'Enter' && openModalCount() <= 1) {
        e.preventDefault();
        onPlayAgain();
      }
    },
    [onPlayAgain],
  );
  useHotkeys(onEnter);

  useEffect(() => {
    let rafId = 0;
    const start = performance.now();
    const duration = 900;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplayScore(Math.round(summary.score * eased));
      if (t < 1) rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [summary.score]);

  useEffect(() => {
    void leaderboardService.getTopEntries(5, summary.mapId).then(setEntries);
  }, []);

  useEffect(() => {
    const url = generateShareCardDataUrl(summary, name.trim(), realDeedsCount, lang);
    setCardUrl(url);
  }, [summary, name, realDeedsCount, lang]);

  const handleSave = async () => {
    const clean = name.trim() || (lang === 'pt' ? 'Cidadão Solarpunk' : 'Solarpunk Citizen');
    onSavePlayerName(clean);
    await leaderboardService.submitEntry({
      playerName: clean,
      score: summary.score,
      solarpunkPct: Math.round(summary.solarpunkPct),
      lawsPassed: summary.lawsPassed.length,
      problemsFixed: summary.problemsFixed,
      timeSurvivedSec: summary.timeSurvivedSec,
      gratitudeEarned: summary.gratitudeEarned,
      mapId: summary.mapId,
    });
    setSaved(true);
    const updated = await leaderboardService.getTopEntries(5, summary.mapId);
    setEntries(updated);
  };

  const handleDownloadCard = () => {
    if (!cardUrl) return;
    const link = document.createElement('a');
    link.href = cardUrl;
    link.download = `brasil-solarpunk-${summary.citySlug}-${summary.score}.png`;
    link.click();
  };

  const handleShare = () => {
    void shareRunWithCard(summary, name.trim(), cardUrl, lang);
  };

  const titleText = summary.isVictoryEnd
    ? tText(UI_STRINGS.solarpunkVictoryTitle, lang)
    : tText(UI_STRINGS.runOverTitle, lang);

  const subText = summary.isVictoryEnd
    ? lang === 'pt'
      ? `Transformamos ${summary.cityName} em 100% Solarpunk!${summary.overtimeBank > 0 ? ` Prorrogação: +${summary.overtimeBank} pts no banco.` : ''} Compartilhe seu card e desafie amigos.`
      : `We transformed ${summary.cityName} into 100% Solarpunk!${summary.overtimeBank > 0 ? ` Overtime: +${summary.overtimeBank} pts banked.` : ''} Share your card & challenge friends.`
    : lang === 'pt'
      ? `Derrubado por: ${summary.causeOfDeathPt}. Cada reforma deixou ${summary.cityName} mais Solarpunk!`
      : `Defeated by: ${summary.causeOfDeathEn}. Every reform brought ${summary.cityName} closer to Solarpunk!`;

  return (
    <ComicModal
      overlayClassName="p-3 sm:p-5 safe-top safe-bottom"
      panelClassName="max-w-xl flex flex-col"
    >
      <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3.5">
        {/* Illustrated Gabriel Victory / Resolute Comic Header */}
        <div className="flex items-center gap-3">
          <HeroPortraitBadge
            mood={summary.isVictoryEnd ? 'victory' : 'resolute'}
            className="w-20 h-20 sm:w-24 sm:h-24"
          />
          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 mb-1">
              <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-200 border-2 border-[#0d261e] px-2 py-0.5 text-[11px] font-black text-[#0d261e]">
                <SolarpunkSunIcon className="w-3.5 h-3.5" />
                {summary.cityName} • {Math.round(summary.solarpunkPct)}%
              </span>
              {isNewRecord && (
                <span className="inline-flex items-center gap-1 rounded-lg bg-[#facc15] border-2 border-[#0d261e] px-2 py-0.5 text-[10px] font-black text-[#0d261e]">
                  <Sparkles className="w-3 h-3" />
                  {lang === 'pt' ? 'NOVO RECORDE!' : 'NEW BEST!'}
                </span>
              )}
            </div>

            <div
              className={`${
                summary.isVictoryEnd ? 'comic-ribbon-gold' : 'comic-ribbon-crimson'
              } rounded-xl px-3 py-0.5 text-lg sm:text-xl font-display leading-tight`}
            >
              {titleText}
            </div>

            <div className="comic-speech rounded-2xl px-3 py-1.5 mt-2 text-xs font-bold leading-snug">
              {subText}
            </div>
          </div>
        </div>

        {/* Banked Meta-Progression Reward Banner */}
        <div className="rounded-2xl bg-[#fef3c7] border-[2.5px] border-[#0d261e] shadow-[0_3px_0_#0d261e] px-3 py-2 flex items-center justify-between text-xs">
          <span className="font-extrabold text-[#0d261e]">
            {lang === 'pt' ? 'Fundo Projetos de Bairro recebido:' : 'Neighborhood Fund earned:'}
          </span>
          <span className="inline-flex items-center gap-1 font-display text-amber-800 text-base">
            <GratitudeCrestIcon className="w-4 h-4" />+{summary.metaGratitudeAwarded}
          </span>
        </div>

        {/* 3x2 Comic Stat Boxes */}
        <div className="grid grid-cols-3 gap-2">
          <div className="comic-stat-box rounded-2xl p-2 text-center">
            <div className="text-[9px] font-black uppercase tracking-wider text-emerald-800">
              {tText(UI_STRINGS.score, lang)}
            </div>
            <div className="font-display text-lg text-amber-700 tabular-nums">
              {formatScore(displayScore, lang)}
            </div>
          </div>

          <div className="comic-stat-box rounded-2xl p-2 text-center">
            <div className="text-[9px] font-black uppercase tracking-wider text-emerald-800">
              {tText(UI_STRINGS.timeSurvived, lang)}
            </div>
            <div className="font-display text-lg text-[#0d261e] tabular-nums">
              {formatTime(summary.timeSurvivedSec)}
            </div>
          </div>

          <div className="comic-stat-box rounded-2xl p-2 text-center bg-[#fffbeb]">
            <div className="text-[9px] font-black uppercase tracking-wider text-amber-800">
              {tText(UI_STRINGS.gratitude, lang)}
            </div>
            <div className="font-display text-lg text-amber-700 inline-flex items-center justify-center gap-1 tabular-nums">
              <GratitudeCrestIcon className="w-4 h-4" />
              {summary.gratitudeEarned}
            </div>
          </div>

          <div className="comic-stat-box rounded-2xl p-2 text-center">
            <div className="text-[9px] font-black uppercase tracking-wider text-emerald-800">
              {lang === 'pt' ? 'Resolvidos' : 'Fixed'}
            </div>
            <div className="font-display text-lg text-emerald-700 tabular-nums">
              {summary.problemsFixed}
            </div>
          </div>

          <div className="comic-stat-box rounded-2xl p-2 text-center">
            <div className="text-[9px] font-black uppercase tracking-wider text-emerald-800">
              {tText(UI_STRINGS.lawsPassed, lang)}
            </div>
            <div className="font-display text-lg text-sky-700 tabular-nums">
              {summary.lawsPassed.length}/{summary.maxLawsInRun ?? 10}
            </div>
          </div>

          <div className="comic-stat-box rounded-2xl p-2 text-center">
            <div className="text-[9px] font-black uppercase tracking-wider text-emerald-800">
              {lang === 'pt' ? 'Derrotados' : 'Defeated'}
            </div>
            <div className="font-display text-lg text-rose-600 tabular-nums">
              {summary.enemiesDefeated}
            </div>
          </div>
        </div>

        {summary.arsenal.length > 0 && (
          <div className="comic-stat-box rounded-2xl p-3 space-y-1.5 bg-[#fffdf7]">
            <div className="text-xs font-black text-[#0d261e]">{lang === 'pt' ? 'Seu arsenal' : 'Your arsenal'}</div>
            {summary.arsenal.map((a) => {
              const def = WEAPONS_BY_ID[a.weaponId];
              const name = tText(a.evolved && def.evolution ? def.evolution.name : def.name, lang);
              return (
                <div key={a.weaponId} className="flex items-center gap-2">
                  <WeaponEmblem id={a.weaponId} className="w-7 h-7 rounded-lg border-2 shadow-none p-0.5" />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2 text-[11px] font-extrabold text-[#0d261e]">
                      <span className="truncate">
                        {name} <span className="text-emerald-800">{a.evolved ? '★' : `Nv${a.level}`}</span>
                      </span>
                      <span className="tabular-nums">{a.pct}%</span>
                    </div>
                    <div className="h-2 rounded-full bg-[#0d261e]/15 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${a.evolved ? 'bg-amber-400' : 'bg-emerald-500'}`}
                        style={{ width: `${Math.max(2, a.pct)}%` }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
            {summary.allyDamagePct > 0 && (
              <div className="text-[10px] font-bold text-[#1c4234] text-right">
                {lang === 'pt' ? `Aliados: ${summary.allyDamagePct}%` : `Allies: ${summary.allyDamagePct}%`}
              </div>
            )}
          </div>
        )}

        {summary.lawsPassed.length > 0 && (
          <div className="flex flex-wrap justify-center gap-1.5">
            {summary.lawsPassed.map((id) => {
              const law = LAWS_BY_ID[id];
              return (
                <a
                  key={id}
                  href={tText(law.proposalUrl, lang)}
                  target="_blank"
                  rel="noreferrer"
                  onClick={() => track('proposal_open', { law: law.id, from: 'gameover' })}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-amber-100 border-2 border-[#0d261e] px-2.5 py-1 text-[11px] font-extrabold text-[#0d261e] hover:bg-amber-200"
                >
                  <LawEmblem id={id} className="w-5 h-5 rounded-md border-[1.5px] shadow-none p-0.5" />
                  <span>{tText(law.title, lang)}</span>
                </a>
              );
            })}
          </div>
        )}

        <FeedbackPanel lang={lang} where="gameover" runSec={summary.timeSurvivedSec} score={summary.score} />

        {/* Save to Ranking */}
        <div className="comic-stat-box rounded-2xl p-3 space-y-2 bg-[#fffdf7]">
          <div className="text-xs font-black text-[#0d261e] flex items-center gap-1.5">
            <Trophy className="w-4 h-4 text-amber-600" />
            <span>{tText(UI_STRINGS.saveScoreTitle, lang)}</span>
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              disabled={saved}
              placeholder={tText(UI_STRINGS.playerNamePlaceholder, lang)}
              className="flex-1 rounded-xl bg-[#fbf4e2] border-2 border-[#0d261e] px-3 py-2 text-xs font-bold text-[#0d261e] placeholder:text-[#5b7469] focus:outline-none focus:bg-white"
            />
            <button
              type="button"
              onClick={() => void handleSave()}
              disabled={saved}
              className={`inline-flex items-center gap-1 rounded-xl px-4 py-2 text-xs font-display ${
                saved
                  ? 'bg-emerald-200 text-[#0d261e] border-2 border-[#0d261e] cursor-default'
                  : 'comic-btn-gold cursor-pointer'
              }`}
            >
              {saved && <Check className="w-3.5 h-3.5" />}
              <span>{saved ? tText(UI_STRINGS.savedScore, lang) : tText(UI_STRINGS.saveScore, lang)}</span>
            </button>
          </div>

          {entries.length > 0 && (
            <div className="pt-2 border-t-2 border-dashed border-[#0d261e]/15 space-y-1">
              {entries.map((entry, idx) => (
                <div
                  key={entry.id}
                  className="flex items-center justify-between text-[11px] font-bold text-[#1d4234]"
                >
                  <span className="truncate">
                    <span className="font-black text-amber-700 mr-1.5">#{idx + 1}</span>
                    {entry.playerName}
                  </span>
                  <span className="font-black tabular-nums text-[#0d261e]">
                    {formatScore(entry.score, lang)} • {entry.solarpunkPct}%
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Share & PNG Card */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={handleShare}
            className="comic-btn-emerald inline-flex items-center justify-center gap-1.5 rounded-2xl py-2.5 px-3 font-display text-xs sm:text-sm cursor-pointer"
          >
            <Share2 className="w-4 h-4" />
            <span>{lang === 'pt' ? 'Desafiar Amigos' : 'Challenge Friends'}</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadCard}
            className="comic-btn-cream inline-flex items-center justify-center gap-1.5 rounded-2xl py-2.5 px-3 font-display text-xs sm:text-sm cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>{tText(UI_STRINGS.downloadCard, lang)}</span>
          </button>
        </div>
      </div>

      {/* Sticky Primary Play Again + Civic Hub Footer */}
      <div className="shrink-0 px-4 py-3 bg-[#efe0bb] border-t-[3px] border-[#0d261e] flex items-center gap-2">
        <button
          type="button"
          onClick={onPlayAgain}
          className="flex-1 comic-btn-gold inline-flex items-center justify-center gap-2 rounded-2xl py-3 font-display text-lg cursor-pointer"
        >
          <RotateCcw className="w-5 h-5 shrink-0" />
          <span className="flex flex-col items-start leading-tight min-w-0">
            <span>{tText(UI_STRINGS.playAgain, lang)}</span>
            <span className="text-[11px] font-black opacity-75 truncate max-w-full">{nextMapLabel}</span>
          </span>
          <KeyCap className="ml-1">Enter</KeyCap>
        </button>
        <button
          type="button"
          onClick={onBackToTitle}
          aria-label={lang === 'pt' ? 'Voltar ao Início' : 'Back to Title'}
          title={lang === 'pt' ? 'Voltar ao Início' : 'Back to Title'}
          className="comic-btn-cream rounded-2xl p-2.5 cursor-pointer"
        >
          <Home className="w-7 h-7 text-[#0d261e]" />
        </button>
        <button
          type="button"
          onClick={onOpenCivicHub}
          aria-label={tText(UI_STRINGS.civicHub, lang)}
          className="comic-btn-cream rounded-2xl p-2.5 cursor-pointer"
        >
          <HudActionComicIcon kind="law" className="w-7 h-7" />
        </button>
      </div>
    </ComicModal>
  );
}
