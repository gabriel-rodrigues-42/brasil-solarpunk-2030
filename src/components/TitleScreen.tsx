import { clearCrashReport, formatCrashReport, getCrashReport } from '../services/crashLog';
import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { KeyCap, openModalCount, useHotkeys } from './KeyCap';
import { formatScore } from '../services/shareCard';
import {
  Play,
  Trophy,
  Swords,
  Sparkles,
  History,
  Settings,
  Calendar,
  CircleHelp,
  Backpack,
  Map as MapIcon,
  Menu as MenuIcon,
  RotateCcw,
  RefreshCw,
  Download,
  Check,
} from 'lucide-react';
import {
  checkDesktopUpdates,
  getDesktopAppVersion,
  installDesktopUpdate,
  isDesktopApp,
  openExternalUrl,
  subscribeDesktopUpdateProgress,
  type DesktopUpdateCheckResult,
  type DesktopUpdateProgress,
} from '../services/desktopBridge';
import { UI_STRINGS, tText, type Lang } from '../i18n/translations';
import { SettingsQuickButtons } from './SettingsQuickButtons';
import { VolumeSliders } from './VolumeSliders';
import { DisplaySettings, type DisplayPrefs } from './DisplaySettings';
import type { PlayerProfile } from '../services/storage';
import type { ActiveChallenge, BrazilianCityDef } from '../data/dailyCities';
import { formatCountdown, getSecondsUntilNextDaily, type DailyChallengeDef } from '../data/dailyChallenge';
import type { LocalDailyAttempt } from '../services/dailyService';
import { MAPS, type MapId } from '../data/maps';
import { computeExpeditionStats } from '../data/gear';
import { getUnspentTalentPoints } from '../data/expeditionTalents';
import type { GameMode } from '../game/expedition/types';
import type { StarterWeaponId } from '../data/rewards';
import type { PactId } from '../data/pacts';
import { GratitudeCrestIcon, HudActionComicIcon, SolarpunkSunIcon } from './GameIcons';
import { ComicSheet } from './ComicSheet';
import { assetUrl } from '../services/assetUrl';

const LoadoutSheet = lazy(() => import('./LoadoutSheet').then((m) => ({ default: m.LoadoutSheet })));
const DailyChallengeModal = lazy(() =>
  import('./DailyChallengeModal').then((m) => ({ default: m.DailyChallengeModal })),
);

const HERO_KEYART_WEBP = assetUrl('/assets/hero-keyart.webp');
const HERO_KEYART_480_WEBP = assetUrl('/assets/hero-keyart-480.webp');

type TitleLayoutMode = 'short-landscape' | 'desktop' | 'portrait';

const MQ_SHORT_LANDSCAPE = '(orientation: landscape) and (max-height: 500px)';
const MQ_DESKTOP_WIDE = '(min-width: 1024px) and (min-height: 501px)';
const MQ_DESKTOP_LANDSCAPE = '(min-width: 768px) and (min-height: 501px) and (orientation: landscape)';

function getTitleLayoutMode(): TitleLayoutMode {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return 'portrait';
  if (window.matchMedia(MQ_SHORT_LANDSCAPE).matches) return 'short-landscape';
  if (window.matchMedia(MQ_DESKTOP_WIDE).matches || window.matchMedia(MQ_DESKTOP_LANDSCAPE).matches) {
    return 'desktop';
  }
  return 'portrait';
}

function useTitleLayoutMode(): TitleLayoutMode {
  const [mode, setMode] = useState<TitleLayoutMode>(getTitleLayoutMode);
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mqs = [
      window.matchMedia(MQ_SHORT_LANDSCAPE),
      window.matchMedia(MQ_DESKTOP_WIDE),
      window.matchMedia(MQ_DESKTOP_LANDSCAPE),
    ];
    const update = () => setMode(getTitleLayoutMode());
    update();
    for (const mq of mqs) mq.addEventListener('change', update);
    return () => {
      for (const mq of mqs) mq.removeEventListener('change', update);
    };
  }, []);
  return mode;
}

/** Isolated 1Hz countdown component — mounts & ticks ONLY when the daily challenge hasn't been played yet. */
function DailyCountdown() {
  const [sec, setSec] = useState(() => getSecondsUntilNextDaily());
  useEffect(() => {
    const id = window.setInterval(() => setSec(getSecondsUntilNextDaily()), 1000);
    return () => window.clearInterval(id);
  }, []);
  return <>{formatCountdown(sec)}</>;
}

/** Isolated wrapper for DailyChallengeModal so its 1Hz countdown never re-renders TitleScreen. */
function DailySheetWithCountdown({
  lang,
  challenge,
  attempt,
  statusText,
  onPlayDaily,
  onOpenLeaderboard,
  onClose,
}: {
  lang: Lang;
  challenge: DailyChallengeDef;
  attempt: LocalDailyAttempt | null;
  statusText: string;
  onPlayDaily: () => void;
  onOpenLeaderboard: () => void;
  onClose: () => void;
}) {
  const [countdownSec, setCountdownSec] = useState(() => getSecondsUntilNextDaily());
  useEffect(() => {
    const id = window.setInterval(() => setCountdownSec(getSecondsUntilNextDaily()), 1000);
    return () => window.clearInterval(id);
  }, []);
  return (
    <DailyChallengeModal
      lang={lang}
      challenge={challenge}
      attempt={attempt}
      statusText={statusText}
      countdownSec={countdownSec}
      onPlayDaily={onPlayDaily}
      onOpenLeaderboard={onOpenLeaderboard}
      onClose={onClose}
    />
  );
}

function HeroKeyartPicture({
  onHeroLoad,
  className,
  sizes = '(max-width: 640px) 100vw, 46vw',
}: {
  onHeroLoad?: () => void;
  className: string;
  sizes?: string;
}) {
  return (
    <picture>
      <source type="image/webp" srcSet={`${HERO_KEYART_480_WEBP} 480w, ${HERO_KEYART_WEBP} 768w`} sizes={sizes} />
      <img
        src="/assets/hero-keyart.jpg"
        fetchPriority="high"
        decoding="async"
        onLoad={onHeroLoad}
        alt="Brasil Solarpunk 2030"
        className={className}
      />
    </picture>
  );
}

interface TitleScreenProps {
  lang: Lang;
  profile: PlayerProfile;
  city: BrazilianCityDef;
  challenge: ActiveChallenge | null;
  onToggleLang: () => void;
  onToggleMute: () => void;
  onChangeMusicVolume: (val: number) => void;
  onChangeSfxVolume: (val: number) => void;
  onToggleHaptics: () => void;
  onToggleAutoUpgrade: () => void;
  onPlay: () => void;
  onPlayExpedition: () => void;
  selectedAct: GameMode;
  arenaUnlocked: boolean;
  onSelectAct: (act: GameMode) => void;
  heroicExpedition?: boolean;
  onToggleHeroicExpedition?: () => void;
  onOpenGear: () => void;
  onOpenCivicHub: () => void;
  onOpenHowToPlay: () => void;
  onOpenHistory: () => void;
  onSelectMap: (id: MapId) => void;
  clearedMaps: readonly MapId[];
  selectedStarter: StarterWeaponId;
  onSelectStarter: (id: StarterWeaponId) => void;
  onTogglePact: (mapId: MapId, pactId: PactId) => void;
  onToggleFreeMandate: () => void;
  /** Game size / Button size / Hand / Button opacity (Menu → Settings). */
  onChangeDisplayPrefs?: (patch: Partial<DisplayPrefs>) => void;
  dailyChallenge: DailyChallengeDef;
  dailyAttempt: LocalDailyAttempt | null;
  onPlayDaily: () => void;
  onOpenDailyLeaderboard: () => void;
  onHeroLoad?: () => void;
  gamepadActive?: boolean;
  suspendedRun?: {
    mode: GameMode;
    mapId: MapId;
    labelPt: string;
    labelEn: string;
  } | null;
  onResumeSuspendedRun?: () => void;
}

const FLOATING_PETALS = [
  { left: '8%', delay: '0s', dur: '8.5s', size: 12, color: '#fde047' },
  { left: '22%', delay: '-2.2s', dur: '10.2s', size: 10, color: '#f472b6' },
  { left: '38%', delay: '-4.8s', dur: '9.4s', size: 13, color: '#fde047' },
  { left: '54%', delay: '-1.3s', dur: '11.0s', size: 9, color: '#86efac' },
  { left: '68%', delay: '-6.1s', dur: '8.8s', size: 12, color: '#f472b6' },
  { left: '82%', delay: '-3.4s', dur: '9.8s', size: 11, color: '#fde047' },
  { left: '15%', delay: '-5.5s', dur: '12.2s', size: 9, color: '#fef08a' },
  { left: '46%', delay: '-7.2s', dur: '10.6s', size: 11, color: '#f472b6' },
  { left: '75%', delay: '-0.8s', dur: '9.1s', size: 10, color: '#fde047' },
  { left: '91%', delay: '-4.0s', dur: '11.4s', size: 11, color: '#86efac' },
];

function AnimatedPetalsLayer() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden z-[4]" aria-hidden="true">
      <div
        className="animate-sunbeam absolute left-1/2 top-[38%] w-[560px] h-[560px] rounded-full"
        style={{
          background: 'repeating-conic-gradient(from 0deg, rgba(254,240,138,0.24) 0deg 14deg, transparent 14deg 36deg)',
          maskImage: 'radial-gradient(circle, black 10%, transparent 66%)',
          WebkitMaskImage: 'radial-gradient(circle, black 10%, transparent 66%)',
        }}
      />
      {FLOATING_PETALS.map((p, idx) => (
        <span
          key={idx}
          className="animate-petal-drift absolute top-0 block rounded-full shadow-sm"
          style={{
            left: p.left,
            width: `${p.size}px`,
            height: `${Math.round(p.size * 0.62)}px`,
            backgroundColor: p.color,
            animationDelay: p.delay,
            animationDuration: p.dur,
            boxShadow: `0 0 8px ${p.color}`,
          }}
        />
      ))}
    </div>
  );
}

const LOBBY_HALFTONE_STYLE = {
  backgroundColor: '#fbf4e2',
  backgroundImage:
    'radial-gradient(rgba(13, 38, 30, 0.07) 1.4px, transparent 1.4px), linear-gradient(180deg, #fffaf0 0%, #f5e6c5 100%)',
  backgroundSize: '14px 14px, 100% 100%',
} as const;

export function TitleScreen({
  lang,
  profile,
  city,
  challenge,
  onToggleLang,
  onToggleMute,
  onChangeMusicVolume,
  onChangeSfxVolume,
  onToggleHaptics,
  onToggleAutoUpgrade,
  onPlay,
  onPlayExpedition,
  selectedAct,
  arenaUnlocked,
  onSelectAct,
  heroicExpedition = false,
  onToggleHeroicExpedition,
  onOpenGear,
  onOpenCivicHub,
  onOpenHowToPlay,
  onOpenHistory,
  onSelectMap,
  clearedMaps,
  selectedStarter,
  onSelectStarter,
  onTogglePact,
  onToggleFreeMandate,
  onChangeDisplayPrefs,
  dailyChallenge,
  dailyAttempt,
  onPlayDaily,
  onOpenDailyLeaderboard,
  onHeroLoad,
  gamepadActive = false,
  suspendedRun = null,
  onResumeSuspendedRun,
}: TitleScreenProps) {
  const layoutMode = useTitleLayoutMode();
  const isCompactLandscape = layoutMode === 'short-landscape';

  /** Menu (everything that is not "play") and its two sub-sheets; sub-sheets return to the Menu on close. */
  const [sheet, setSheet] = useState<'menu' | 'loadout' | 'daily' | null>(null);
  const closeSheet = useCallback(() => setSheet((cur) => (cur === 'menu' || cur === null ? null : 'menu')), []);

  const playSelected = useCallback(() => {
    if (selectedAct === 'expedition') onPlayExpedition();
    else onPlay();
  }, [onPlay, onPlayExpedition, selectedAct]);

  const onTitleKey = useCallback(
    (e: KeyboardEvent) => {
      if (openModalCount() > 0) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        setSheet('menu');
        return;
      }
      // A keyboard-focused button or link keeps Enter for itself.
      if (e.target instanceof Element && e.target.matches('button:focus-visible, a:focus-visible')) return;
      if (e.key === 'Enter') {
        e.preventDefault();
        if (suspendedRun && onResumeSuspendedRun) onResumeSuspendedRun();
        else playSelected();
      }
    },
    [onResumeSuspendedRun, playSelected, suspendedRun],
  );
  useHotkeys(onTitleKey);

  const selectedMapDef = MAPS[profile.selectedMap] ?? MAPS.goiania;
  const missionCity = selectedMapDef.id === 'goiania' ? city.name : selectedMapDef.cityName;

  const dailyStatusText = dailyAttempt
    ? `${formatScore(dailyAttempt.score, lang)} pts${
        dailyAttempt.submitted ? (dailyAttempt.rank ? ` • #${dailyAttempt.rank}` : '') : ' (offline)'
      }`
    : lang === 'pt'
      ? 'Não jogado'
      : 'Not played';

  // What the main button starts: the campaign's next step (Act I ARPG until it is cleared, then Act II Roguelite).
  const effectiveAct: GameMode = arenaUnlocked ? selectedAct : 'expedition';
  const actLabel =
    effectiveAct === 'expedition'
      ? lang === 'pt'
        ? 'Ato I • Expedição'
        : 'Act I • Expedition'
      : lang === 'pt'
        ? 'Ato II • Mandato'
        : 'Act II • Mandate';
  const campaignLabel = `${tText(UI_STRINGS.map, lang)} ${selectedMapDef.order} • ${actLabel}`;

  const glyph = (pad: string, key: string, className = 'ml-1') =>
    gamepadActive ? (
      <KeyCap gamepad className={className}>
        {pad}
      </KeyCap>
    ) : (
      <KeyCap className={className}>{key}</KeyCap>
    );

  const big = !isCompactLandscape;

  const renderMenuButton = (compact: boolean) => (
    <button
      type="button"
      data-title-menu-btn
      data-gp-x="true"
      onClick={() => setSheet('menu')}
      aria-haspopup="dialog"
      aria-label="Menu"
      title="Menu"
      className={`comic-btn-cream !overflow-visible relative shrink-0 inline-flex items-center justify-center cursor-pointer ${
        compact ? 'w-11 h-11 rounded-2xl' : 'rounded-2xl px-3.5 py-2 gap-1.5'
      }`}
    >
      <MenuIcon className="w-5 h-5 text-[#0d261e]" aria-hidden />
      {!compact && (
        <span className="text-[11px] font-black uppercase tracking-wider text-emerald-900 leading-none">Menu</span>
      )}
      {!dailyAttempt && (
        <span
          data-daily-unplayed
          className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-rose-500 border-2 border-[#0d261e]"
        >
          <span className="sr-only">{tText(UI_STRINGS.dailyUnplayed, lang)}</span>
        </span>
      )}
    </button>
  );

  const primaryCtaText = big ? 'text-xl lg:text-2xl' : 'text-base';
  const primaryCtaPad = big ? 'py-3 px-4 lg:py-3.5 lg:px-5' : 'py-2 px-3';
  const secondaryCtaText = big ? 'text-base lg:text-lg' : 'text-sm';
  const secondaryCtaPad = big ? 'py-2 px-4 lg:py-2.5 lg:px-5' : 'py-1.5 px-3';
  const subText =
    'block text-[10px] lg:text-[11px] font-black uppercase tracking-wider leading-snug opacity-80 whitespace-normal';

  // Stacked CTAs when a run is suspended ([▶ Continue] above [↻ New Run]), or single full-width [▶ Play].
  // Menu lives in the top-right corner of the TitleScreen so CTAs always have full width without ellipsis.
  const actionRow = (
    <div className={`animate-dock-up w-full flex flex-col ${big ? 'gap-2.5' : 'gap-2'}`}>
      {suspendedRun && onResumeSuspendedRun ? (
        <>
          <button
            type="button"
            data-resume-run-btn
            data-gp-default="true"
            onClick={onResumeSuspendedRun}
            className={`w-full comic-btn-gold btn-shine rounded-2xl ${primaryCtaPad} inline-flex items-center gap-3 cursor-pointer text-left`}
          >
            <Play className={`${big ? 'w-6 h-6' : 'w-5 h-5'} fill-[#0d261e] shrink-0`} aria-hidden />
            <span className="min-w-0 flex-1">
              <span className={`block font-display leading-tight ${primaryCtaText}`}>
                {lang === 'pt' ? 'Continuar' : 'Continue'}
              </span>
              <span className={`${subText} mt-0.5`}>{lang === 'pt' ? suspendedRun.labelPt : suspendedRun.labelEn}</span>
            </span>
            {glyph('A', 'Enter', 'hidden sm:inline-flex shrink-0')}
          </button>
          <button
            type="button"
            data-primary-play-btn
            onClick={playSelected}
            className={`w-full comic-btn-emerald text-[#051410] rounded-2xl ${secondaryCtaPad} inline-flex items-center gap-2.5 cursor-pointer text-left`}
          >
            <RotateCcw className={`${big ? 'w-4 h-4 lg:w-5 lg:h-5' : 'w-4 h-4'} shrink-0`} aria-hidden />
            <span className="min-w-0 flex-1">
              <span className={`block font-display leading-tight ${secondaryCtaText}`}>
                {lang === 'pt' ? 'Nova Partida' : 'New Run'}
              </span>
              <span className={`${subText} mt-0.5`}>{campaignLabel}</span>
            </span>
          </button>
        </>
      ) : (
        <button
          type="button"
          data-primary-play-btn
          data-gp-default="true"
          onClick={playSelected}
          className={`w-full btn-shine animate-cta-pulse rounded-2xl ${primaryCtaPad} inline-flex items-center justify-center gap-2.5 cursor-pointer ${
            effectiveAct === 'expedition' ? 'comic-btn-emerald text-[#051410]' : 'comic-btn-gold'
          }`}
        >
          <Play className={`${big ? 'w-7 h-7' : 'w-5 h-5'} fill-[#0d261e] shrink-0`} aria-hidden />
          <span className="min-w-0 text-left">
            <span
              className={`block font-display tracking-wide leading-none ${big ? 'text-2xl lg:text-3xl' : 'text-lg'}`}
            >
              {lang === 'pt' ? 'JOGAR' : 'PLAY'}
            </span>
            <span className={`${subText} mt-1`}>{campaignLabel}</span>
          </span>
          {glyph('A', 'Enter', 'ml-1 shrink-0')}
        </button>
      )}
    </div>
  );

  const challengeStamp = challenge && (
    <div className={`comic-panel rounded-2xl text-center mb-2 ${isCompactLandscape ? 'px-2.5 py-1' : 'px-3.5 py-2'}`}>
      <div className="inline-flex items-center gap-1 text-[10px] lg:text-xs font-black uppercase tracking-wider text-rose-700">
        <Swords className="w-3.5 h-3.5" />
        <span>{lang === 'pt' ? 'DESAFIO RECEBIDO!' : 'FRIEND CHALLENGE!'}</span>
      </div>
      <p className={`${isCompactLandscape ? 'text-[11px]' : 'text-xs lg:text-sm'} font-extrabold text-[#0d261e]`}>
        {lang === 'pt'
          ? `${challenge.challengerName} fez ${challenge.targetScore.toLocaleString('pt-BR')} pts em ${city.name}. Consegue bater?`
          : `${challenge.challengerName} scored ${challenge.targetScore.toLocaleString('en-US')} pts in ${city.name}. Can you beat it?`}
      </p>
    </div>
  );

  const editionRibbon = (className: string) => (
    <div className={`comic-ribbon-emerald rounded-xl font-black tracking-widest uppercase ${className}`}>
      <span className="truncate">
        {lang === 'pt' ? `EDIÇÃO ${missionCity.toUpperCase()}` : `${missionCity.toUpperCase()} EDITION`}
      </span>
    </div>
  );

  return (
    <div className="fixed inset-0 app-viewport z-30 overflow-hidden bg-[#102c22]">
      {layoutMode === 'portrait' && (
        /* PORTRAIT COVER: full-bleed hero art, logo on top, one action row at the bottom. */
        <div className="relative w-full h-full flex flex-col">
          <HeroKeyartPicture
            onHeroLoad={onHeroLoad}
            sizes="100vw"
            className="animate-hero-breathe absolute inset-0 w-full h-full object-cover object-[50%_20%]"
          />
          <AnimatedPetalsLayer />
          <div className="pointer-events-none absolute inset-x-0 top-0 h-[22%] bg-gradient-to-b from-[#0b231b]/60 via-[#0b231b]/20 to-transparent z-[5]" />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[20%] bg-gradient-to-t from-[#091e17]/90 via-[#0b241c]/45 to-transparent z-[5]" />

          <div className="absolute top-3 right-3 safe-top z-20">{renderMenuButton(true)}</div>

          <div className="relative z-10 max-w-lg w-full mx-auto px-14 pt-3 safe-top flex flex-col items-center text-center animate-logo-pop">
            <div className="animate-logo-float flex flex-col items-center">
              {editionRibbon('px-3 py-0.5 text-[10px]')}
              <h1 className="game-logo-text mt-1 text-[30px] leading-[0.96] tracking-wide">
                <span className="text-[#fffdf5] block">{tText(UI_STRINGS.titleMain, lang)}</span>
                <span className="text-[#fde047] text-[34px] inline-block -mt-0.5">2030</span>
              </h1>
            </div>
          </div>

          <div className="flex-1" />

          <div className="relative z-10 max-w-lg w-full mx-auto px-4 pb-3 safe-bottom">
            {challengeStamp}
            {actionRow}
          </div>
        </div>
      )}

      {layoutMode === 'short-landscape' && (
        /* COMPACT LANDSCAPE PHONES: hero art left, title + one action row right. */
        <div className="w-full h-full flex bg-[#fbf4e2] overflow-hidden">
          <div className="w-[46%] shrink-0 relative overflow-hidden border-r-[3px] border-[#0d261e] bg-[#102c22]">
            <HeroKeyartPicture
              onHeroLoad={onHeroLoad}
              sizes="46vw"
              className="animate-hero-breathe w-full h-full object-cover object-[center_20%]"
            />
            <AnimatedPetalsLayer />
          </div>
          <div className="flex-1 min-w-0 relative flex flex-col overflow-hidden" style={LOBBY_HALFTONE_STYLE}>
            <div className="comic-azulejo-strip shrink-0" />
            <div className="absolute top-4 right-3 safe-right z-20">{renderMenuButton(false)}</div>
            <div className="flex-1 min-h-0 overflow-y-auto px-4 py-3 safe-right flex flex-col justify-center gap-3">
              <div className="flex flex-col items-center text-center animate-logo-pop">
                {editionRibbon('px-2.5 py-0.5 text-[9px]')}
                <h1 className="game-logo-light mt-1 text-[28px] leading-[0.95]">
                  <span className="block">{tText(UI_STRINGS.titleMain, lang)}</span>
                  <span className="logo-splash mt-0.5">2030</span>
                </h1>
              </div>
              <div>
                {challengeStamp}
                {actionRow}
              </div>
            </div>
          </div>
        </div>
      )}

      {layoutMode === 'desktop' && (
        /* DESKTOP / HANDHELD: hero art left, a calm title + one action row right. */
        <div className="flex w-full h-full bg-[#fbf4e2]">
          <div className="w-[46%] lg:w-[48%] relative overflow-hidden border-r-[4px] border-[#0d261e] shrink-0">
            <HeroKeyartPicture
              onHeroLoad={onHeroLoad}
              sizes="(max-width: 640px) 100vw, 48vw"
              className="animate-hero-breathe w-full h-full object-cover object-top"
            />
            <AnimatedPetalsLayer />
          </div>

          <div className="flex-1 relative flex flex-col overflow-y-auto" style={LOBBY_HALFTONE_STYLE}>
            <div className="comic-azulejo-strip shrink-0" />
            <div className="absolute top-5 right-5 lg:top-6 lg:right-6 z-20">{renderMenuButton(false)}</div>
            <div className="flex-1 w-full max-w-xl mx-auto px-8 lg:px-12 py-8 flex flex-col justify-center gap-8">
              <div className="animate-logo-pop flex flex-col items-center text-center">
                {editionRibbon('px-3.5 py-0.5 text-xs lg:text-sm')}
                <h1 className="game-logo-light mt-3 text-5xl lg:text-[56px] xl:text-6xl leading-[0.98]">
                  <span className="block">{tText(UI_STRINGS.titleMain, lang)}</span>
                  <span className="logo-splash mt-1">2030</span>
                </h1>
                <p className="mt-4 max-w-md text-sm lg:text-base font-bold text-[#1d4537] leading-snug">
                  {tText(UI_STRINGS.pitch, lang)}
                </p>
              </div>
              <div>
                {challengeStamp}
                {actionRow}
              </div>
            </div>
          </div>
        </div>
      )}

      {sheet === 'menu' && (
        <TitleMenuSheet
          lang={lang}
          profile={profile}
          dailyAttempt={dailyAttempt}
          arenaEverUnlocked={profile.clearedExpeditions.length > 0 || clearedMaps.length > 0}
          onClose={() => setSheet(null)}
          onOpenChapters={() => setSheet('loadout')}
          onOpenDaily={() => setSheet('daily')}
          onOpenGear={() => {
            setSheet(null);
            onOpenGear();
          }}
          onOpenCivicHub={() => {
            setSheet(null);
            onOpenCivicHub();
          }}
          onOpenHowToPlay={() => {
            setSheet(null);
            onOpenHowToPlay();
          }}
          onOpenHistory={() => {
            setSheet(null);
            onOpenHistory();
          }}
          onToggleLang={onToggleLang}
          onToggleMute={onToggleMute}
          onChangeDisplayPrefs={onChangeDisplayPrefs}
          onToggleHaptics={onToggleHaptics}
          onToggleAutoUpgrade={onToggleAutoUpgrade}
          onChangeMusicVolume={onChangeMusicVolume}
          onChangeSfxVolume={onChangeSfxVolume}
        />
      )}

      <Suspense fallback={null}>
        {sheet === 'loadout' && (
          <LoadoutSheet
            lang={lang}
            profile={profile}
            clearedMaps={clearedMaps}
            selectedStarter={selectedStarter}
            onSelectMap={onSelectMap}
            onSelectStarter={onSelectStarter}
            onTogglePact={onTogglePact}
            onToggleFreeMandate={onToggleFreeMandate}
            onPlay={playSelected}
            onClose={closeSheet}
            selectedAct={effectiveAct}
            arenaUnlocked={arenaUnlocked}
            onSelectAct={onSelectAct}
            heroicExpedition={heroicExpedition}
            onToggleHeroicExpedition={onToggleHeroicExpedition}
          />
        )}
        {sheet === 'daily' && (
          <DailySheetWithCountdown
            lang={lang}
            challenge={dailyChallenge}
            attempt={dailyAttempt}
            statusText={dailyStatusText}
            onPlayDaily={onPlayDaily}
            onOpenLeaderboard={onOpenDailyLeaderboard}
            onClose={closeSheet}
          />
        )}
      </Suspense>
    </div>
  );
}

/** Everything that is not "play": Armory, Chapters, Daily, Proposals, Help, History, settings and stats. */
function TitleMenuSheet({
  lang,
  profile,
  dailyAttempt,
  arenaEverUnlocked,
  onClose,
  onOpenChapters,
  onOpenDaily,
  onOpenGear,
  onOpenCivicHub,
  onOpenHowToPlay,
  onOpenHistory,
  onToggleLang,
  onToggleMute,
  onToggleHaptics,
  onToggleAutoUpgrade,
  onChangeMusicVolume,
  onChangeSfxVolume,
  onChangeDisplayPrefs,
}: {
  lang: Lang;
  profile: PlayerProfile;
  dailyAttempt: LocalDailyAttempt | null;
  arenaEverUnlocked: boolean;
  onClose: () => void;
  onOpenChapters: () => void;
  onOpenDaily: () => void;
  onOpenGear: () => void;
  onOpenCivicHub: () => void;
  onOpenHowToPlay: () => void;
  onOpenHistory: () => void;
  onToggleLang: () => void;
  onToggleMute: () => void;
  onToggleHaptics: () => void;
  onToggleAutoUpgrade: () => void;
  onChangeMusicVolume: (val: number) => void;
  onChangeSfxVolume: (val: number) => void;
  onChangeDisplayPrefs?: (patch: Partial<DisplayPrefs>) => void;
}) {
  const expStats = useMemo(
    () => computeExpeditionStats(profile.equippedGear, profile.ownedGear, profile.expeditionLevel),
    [profile.equippedGear, profile.ownedGear, profile.expeditionLevel],
  );
  const unspentTalentPts = useMemo(
    () => getUnspentTalentPoints(profile.expeditionLevel, profile.expeditionTalents),
    [profile.expeditionLevel, profile.expeditionTalents],
  );
  const totalMetaLevels = useMemo(
    () => Object.values(profile.metaLevels).reduce((a, b) => a + b, 0),
    [profile.metaLevels],
  );
  const selectedMapDef = MAPS[profile.selectedMap] ?? MAPS.goiania;

  const tile =
    'comic-btn-cream relative min-w-0 rounded-2xl px-3 py-2.5 flex items-center gap-2.5 text-left cursor-pointer min-h-[60px]';
  const tileTitle = 'block font-display text-[15px] leading-tight text-[#0d261e] truncate';
  const tileSub = 'block text-[10px] font-black uppercase tracking-wider text-emerald-900/75 truncate mt-0.5';

  return (
    <ComicSheet
      lang={lang}
      title="Menu"
      panelClassName="max-w-md md:max-w-3xl short-landscape:max-w-[600px]"
      onClose={onClose}
      footer={
        <>
          <a
            href="https://gabriel-rodrigues.com/"
            target="_blank"
            rel="noreferrer"
            className="comic-btn-cream min-w-0 inline-flex items-center gap-1.5 rounded-2xl px-3 text-[11px] font-black tracking-tight"
          >
            <SolarpunkSunIcon className="w-4 h-4 shrink-0" />
            <span className="truncate">gabriel-rodrigues.com</span>
          </a>
          <button
            type="button"
            onClick={onClose}
            className="flex-1 comic-btn-gold rounded-2xl py-2.5 px-4 font-display text-base cursor-pointer"
          >
            {lang === 'pt' ? 'Voltar' : 'Back'}
          </button>
        </>
      }
    >
      <CrashNotice lang={lang} />
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 md:gap-4 items-start">
        <div className="grid grid-cols-2 gap-2">
          <button type="button" data-gear-btn onClick={onOpenGear} className={`${tile} !overflow-visible`}>
            <Backpack className="w-6 h-6 shrink-0 text-emerald-700" aria-hidden />
            <span className="min-w-0">
              <span className={tileTitle}>{lang === 'pt' ? 'Arsenal' : 'Armory'}</span>
              <span className={tileSub}>
                {unspentTalentPts > 0
                  ? lang === 'pt'
                    ? `+${unspentTalentPts} Talento${unspentTalentPts > 1 ? 's' : ''}`
                    : `+${unspentTalentPts} Talent${unspentTalentPts > 1 ? 's' : ''}`
                  : `PWR ${expStats.powerScore}`}
              </span>
            </span>
            {unspentTalentPts > 0 && (
              <span className="absolute -top-1.5 -right-1.5 rounded-full border-2 border-[#0d261e] bg-rose-500 px-1.5 py-px text-[10px] font-black text-white tabular-nums animate-pulse">
                +{unspentTalentPts}
              </span>
            )}
          </button>
          <button type="button" data-loadout-pill onClick={onOpenChapters} className={tile}>
            <MapIcon className="w-6 h-6 shrink-0 text-emerald-700" aria-hidden />
            <span className="min-w-0">
              <span className={tileTitle}>{lang === 'pt' ? 'Capítulos' : 'Chapters'}</span>
              <span className={tileSub}>
                {tText(UI_STRINGS.map, lang)} {selectedMapDef.order} • {selectedMapDef.cityName}
              </span>
            </span>
          </button>
          <button type="button" data-daily-pill onClick={onOpenDaily} className={`${tile} !overflow-visible`}>
            <Calendar className="w-6 h-6 shrink-0 text-amber-700" aria-hidden />
            <span className="min-w-0">
              <span className={tileTitle}>{lang === 'pt' ? 'Desafio do Dia' : 'Daily Challenge'}</span>
              <span className={`${tileSub} tabular-nums`}>
                {dailyAttempt ? (
                  `${dailyAttempt.submitted ? '✓' : '⏳'} ${formatScore(dailyAttempt.score, lang)} pts`
                ) : (
                  <DailyCountdown />
                )}
              </span>
            </span>
            {!dailyAttempt && (
              <span className="absolute -top-1.5 -right-1 w-3.5 h-3.5 rounded-full bg-rose-500 border-2 border-[#0d261e]" />
            )}
          </button>
          <button type="button" onClick={onOpenCivicHub} className={tile}>
            <HudActionComicIcon kind="law" className="w-6 h-6 shrink-0" />
            <span className="min-w-0">
              <span className={tileTitle}>{tText(UI_STRINGS.civicHubShort, lang)}</span>
              <span className={tileSub}>
                {lang === 'pt' ? `Bairro Nv. ${totalMetaLevels}` : `Perks Lv. ${totalMetaLevels}`}
              </span>
            </span>
          </button>
          <button type="button" onClick={onOpenHowToPlay} className={tile}>
            <CircleHelp className="w-6 h-6 shrink-0 text-[#0d261e]" aria-hidden />
            <span className="min-w-0">
              <span className={tileTitle}>{tText(UI_STRINGS.howToPlay, lang)}</span>
              <span className={tileSub}>{lang === 'pt' ? 'Controles' : 'Controls'}</span>
            </span>
          </button>
          <button type="button" onClick={onOpenHistory} className={tile}>
            <History className="w-6 h-6 shrink-0 text-[#0d261e]" aria-hidden />
            <span className="min-w-0">
              <span className={tileTitle}>{tText(UI_STRINGS.history, lang)}</span>
              <span className={`${tileSub} tabular-nums`}>
                <Trophy className="inline w-3 h-3 -mt-0.5 mr-0.5 text-amber-600" aria-hidden />
                {formatScore(profile.bestScore, lang)}
              </span>
            </span>
          </button>
        </div>

        <div className="rounded-2xl border-[2.5px] border-[#0d261e] bg-[#fffaf0]/95 shadow-[0_2.5px_0_#0d261e] px-3 py-3 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-display text-base text-[#0d261e]">
              <Settings className="w-4 h-4 text-emerald-700" aria-hidden />
              <span>{lang === 'pt' ? 'Configurações' : 'Settings'}</span>
              <span
                data-app-version
                className="rounded-md border border-[#0d261e]/25 bg-[#efe4c8] px-1.5 py-0.5 font-sans text-[10px] font-black tracking-wide text-emerald-900/80 tabular-nums"
              >
                v{getDesktopAppVersion()}
              </span>
            </span>
            <span
              className="inline-flex items-center gap-1 text-xs font-black text-amber-800 tabular-nums"
              title={tText(UI_STRINGS.gratitude, lang)}
            >
              <GratitudeCrestIcon className="w-4 h-4" />
              {profile.metaGratitude}
            </span>
          </div>
          <SettingsQuickButtons
            lang={lang}
            muted={profile.muted}
            hapticsEnabled={profile.hapticsEnabled}
            onToggleLang={onToggleLang}
            onToggleHaptics={onToggleHaptics}
            onToggleMute={onToggleMute}
            showControls={false}
            className="gap-2"
          />
          <VolumeSliders
            lang={lang}
            musicVolume={profile.musicVolume}
            sfxVolume={profile.sfxVolume}
            muted={profile.muted}
            onChangeMusicVolume={onChangeMusicVolume}
            onChangeSfxVolume={onChangeSfxVolume}
            compact
          />
          {onChangeDisplayPrefs && (
            <DisplaySettings lang={lang} prefs={profile} onChange={onChangeDisplayPrefs} compact />
          )}
          {arenaEverUnlocked && (
            <button
              type="button"
              role="switch"
              aria-checked={profile.autoUpgrade}
              onClick={onToggleAutoUpgrade}
              className={`w-full inline-flex items-center justify-between gap-2 rounded-xl border-2 border-[#0d261e] px-3 py-2 text-xs font-black cursor-pointer transition shadow-[0_2px_0_#0d261e] ${
                profile.autoUpgrade ? 'bg-[#fde047] text-[#0d261e]' : 'bg-[#efe4c8] text-[#3a5449]'
              }`}
            >
              <span className="inline-flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" aria-hidden />
                {lang === 'pt' ? 'Auto-Upgrade no Ato II' : 'Auto-Build in Act II'}
              </span>
              <span>{profile.autoUpgrade ? 'ON' : 'OFF'}</span>
            </button>
          )}
          <DesktopUpdateControl lang={lang} />
        </div>
      </div>
    </ComicSheet>
  );
}

/** SteamOS / Linux AppImage self-updater inside Settings (hidden on Web/Mobile). */
function DesktopUpdateControl({ lang }: { lang: Lang }) {
  const [phase, setPhase] = useState<'idle' | 'checking' | 'up-to-date' | 'available' | 'installing' | 'error'>('idle');
  const [info, setInfo] = useState<DesktopUpdateCheckResult | null>(null);
  const [progress, setProgress] = useState<DesktopUpdateProgress | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isDesktopApp()) return;
    return subscribeDesktopUpdateProgress((p) => setProgress(p));
  }, []);

  if (!isDesktopApp()) return null;

  const currentVersion = info?.currentVersion ?? getDesktopAppVersion();

  const handleCheck = async () => {
    setPhase('checking');
    setErrorMsg(null);
    setProgress(null);
    const res = await checkDesktopUpdates();
    setInfo(res);
    if (res.status === 'available') {
      setPhase('available');
    } else if (res.status === 'up-to-date') {
      setPhase('up-to-date');
    } else {
      setErrorMsg(res.error ?? (lang === 'pt' ? 'Sem conexão com o GitHub.' : 'Could not reach GitHub.'));
      setPhase('error');
    }
  };

  const handleInstall = async () => {
    if (!info) return;
    if (!info.canAutoUpdate) {
      if (info.releaseUrl) openExternalUrl(info.releaseUrl);
      return;
    }
    setPhase('installing');
    setErrorMsg(null);
    setProgress({ phase: 'downloading', receivedBytes: 0, totalBytes: info.assetSize ?? 0, pct: 0 });
    const res = await installDesktopUpdate();
    if (!res.ok) {
      setErrorMsg(res.error ?? (lang === 'pt' ? 'Falha ao atualizar.' : 'Update failed.'));
      setPhase('error');
    }
  };

  const sizeMb = info?.assetSize ? `${Math.round(info.assetSize / (1024 * 1024))} MB` : null;

  return (
    <div className="pt-1 border-t border-[#0d261e]/15 space-y-1.5" data-desktop-updater>
      {phase === 'installing' ? (
        <div className="rounded-xl border-2 border-[#0d261e] bg-[#efe4c8] px-3 py-2 space-y-1.5">
          <div className="flex items-center justify-between text-xs font-black text-[#0d261e]">
            <span>
              {progress?.phase === 'applying'
                ? lang === 'pt'
                  ? 'Aplicando atualização e reiniciando...'
                  : 'Applying update and restarting...'
                : lang === 'pt'
                  ? `Baixando v${info?.latestVersion ?? ''}...`
                  : `Downloading v${info?.latestVersion ?? ''}...`}
            </span>
            <span className="tabular-nums">{progress?.pct ?? 0}%</span>
          </div>
          <div className="h-2 w-full rounded-full bg-[#0d261e]/15 overflow-hidden">
            <div
              className="h-full bg-emerald-600 transition-all duration-150"
              style={{ width: `${Math.max(4, progress?.pct ?? 0)}%` }}
            />
          </div>
        </div>
      ) : phase === 'available' && info?.latestVersion ? (
        <button
          type="button"
          onClick={() => void handleInstall()}
          className="w-full comic-btn-gold rounded-xl px-3 py-2 text-xs font-black inline-flex items-center justify-between gap-2 cursor-pointer"
        >
          <span className="inline-flex items-center gap-1.5">
            <Download className="w-4 h-4 shrink-0" aria-hidden />
            {info.canAutoUpdate
              ? lang === 'pt'
                ? `Atualizar para v${info.latestVersion}`
                : `Update to v${info.latestVersion}`
              : lang === 'pt'
                ? `Baixar v${info.latestVersion}`
                : `Download v${info.latestVersion}`}
          </span>
          <span className="text-[10px] opacity-80 tabular-nums">{sizeMb ?? `v${currentVersion}`}</span>
        </button>
      ) : (
        <button
          type="button"
          disabled={phase === 'checking'}
          onClick={() => void handleCheck()}
          className="w-full inline-flex items-center justify-between gap-2 rounded-xl border-2 border-[#0d261e] bg-[#efe4c8] hover:bg-[#e7d9b5] disabled:opacity-70 px-3 py-2 text-xs font-black text-[#0d261e] cursor-pointer transition shadow-[0_2px_0_#0d261e]"
        >
          <span className="inline-flex items-center gap-1.5">
            {phase === 'up-to-date' ? (
              <Check className="w-3.5 h-3.5 text-emerald-700 shrink-0" aria-hidden />
            ) : (
              <RefreshCw
                className={`w-3.5 h-3.5 text-emerald-800 shrink-0 ${phase === 'checking' ? 'animate-spin' : ''}`}
                aria-hidden
              />
            )}
            {phase === 'checking'
              ? lang === 'pt'
                ? 'Verificando atualizações...'
                : 'Checking for updates...'
              : phase === 'up-to-date'
                ? lang === 'pt'
                  ? 'Jogo atualizado!'
                  : 'Game is up to date!'
                : phase === 'error'
                  ? lang === 'pt'
                    ? 'Tentar verificar novamente'
                    : 'Retry update check'
                  : lang === 'pt'
                    ? 'Verificar atualizações'
                    : 'Check for updates'}
          </span>
          <span className="text-[10px] font-black text-emerald-900/75 tabular-nums">v{currentVersion}</span>
        </button>
      )}
      {phase === 'error' && errorMsg && (
        <p className="text-[11px] font-bold text-rose-700 leading-snug px-1">{errorMsg}</p>
      )}
    </div>
  );
}

/** Shown in the Menu only after the previous session froze or was killed mid-run. */
function CrashNotice({ lang }: { lang: Lang }) {
  const [report, setReport] = useState(() => getCrashReport());
  const [copied, setCopied] = useState(false);
  if (!report) return null;
  const text = formatCrashReport(report);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      window.prompt(lang === 'pt' ? 'Copie o relatório:' : 'Copy the report:', text);
    }
  };
  return (
    <div
      className="mb-3 rounded-2xl border-[2.5px] border-[#0d261e] bg-rose-50 shadow-[0_2.5px_0_#0d261e] px-3 py-2.5 text-[#0d261e]"
      data-crash-notice
    >
      <p className="font-display text-sm leading-tight">
        {lang === 'pt' ? 'O jogo travou na última partida' : 'The game froze last session'}
      </p>
      <p className="text-[11px] font-bold text-[#3a5449] mt-0.5">
        {lang === 'pt'
          ? 'Copie o relatório e envie para ajudar a corrigir.'
          : 'Copy the report and send it to help fix it.'}
      </p>
      <div className="flex gap-2 mt-2">
        <button
          type="button"
          onClick={copy}
          className="flex-1 comic-btn-gold rounded-xl py-1.5 text-xs font-black cursor-pointer"
        >
          {copied ? (lang === 'pt' ? 'Copiado!' : 'Copied!') : lang === 'pt' ? 'Copiar relatório' : 'Copy report'}
        </button>
        <button
          type="button"
          onClick={() => {
            clearCrashReport();
            setReport(null);
          }}
          className="comic-btn-cream rounded-xl px-3 py-1.5 text-xs font-black cursor-pointer"
        >
          {lang === 'pt' ? 'Dispensar' : 'Dismiss'}
        </button>
      </div>
    </div>
  );
}
