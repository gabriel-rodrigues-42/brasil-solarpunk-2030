import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { KeyCap, openModalCount, useHotkeys } from './KeyCap';
import { formatScore } from '../services/shareCard';
import {
  Play,
  Trophy,
  Swords,
  Sparkles,
  MapPin,
  History,
  Settings,
  X,
  Calendar,
  CircleHelp,
  SlidersHorizontal,
  ChevronRight,
  Backpack,
  Compass,
  Lock,
  Flame,
} from 'lucide-react';
import { UI_STRINGS, tText, type Lang } from '../i18n/translations';
import { SettingsQuickButtons } from './SettingsQuickButtons';
import { VolumeSliders } from './VolumeSliders';
import type { PlayerProfile } from '../services/storage';
import type { ActiveChallenge, BrazilianCityDef } from '../data/dailyCities';
import { formatCountdown, getSecondsUntilNextDaily, type DailyChallengeDef } from '../data/dailyChallenge';
import type { LocalDailyAttempt } from '../services/dailyService';
import { MAPS, MAP_LADDER, isMapUnlocked, type MapId } from '../data/maps';
import { computeExpeditionStats } from '../data/gear';
import type { GameMode } from '../game/expedition/types';
import { STARTER_WEAPONS, isStarterWeaponUnlocked, type StarterWeaponId } from '../data/rewards';
import type { PactId } from '../data/pacts';
import { GratitudeCrestIcon, HeroPortraitBadge, HudActionComicIcon, SolarpunkSunIcon } from './GameIcons';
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
      <source
        type="image/webp"
        srcSet={`${HERO_KEYART_480_WEBP} 480w, ${HERO_KEYART_WEBP} 768w`}
        sizes={sizes}
      />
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
          background:
            'repeating-conic-gradient(from 0deg, rgba(254,240,138,0.24) 0deg 14deg, transparent 14deg 36deg)',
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

  const onEnter = useCallback(
    (e: KeyboardEvent) => {
      // A keyboard-focused button or link keeps Enter for itself, so the pills open instead of starting a run.
      if (e.target instanceof Element && e.target.matches('button:focus-visible, a:focus-visible')) return;
      if (e.key === 'Enter' && openModalCount() === 0) {
        e.preventDefault();
        if (selectedAct === 'expedition') onPlayExpedition();
        else onPlay();
      }
    },
    [onPlay, onPlayExpedition, selectedAct],
  );
  useHotkeys(onEnter);

  const selectedMapDef = MAPS[profile.selectedMap] ?? MAPS.goiania;
  const missionCity = selectedMapDef.id === 'goiania' ? city.name : selectedMapDef.cityName;

  const [menuOpen, setMenuOpen] = useState(false);
  const [desktopMenuOpen, setDesktopMenuOpen] = useState(false);
  const [sheet, setSheet] = useState<'loadout' | 'daily' | null>(null);
  const closeSheet = useCallback(() => setSheet(null), []);

  const dailyStatusText = dailyAttempt
    ? `${formatScore(dailyAttempt.score, lang)} pts${
        dailyAttempt.submitted ? (dailyAttempt.rank ? ` • #${dailyAttempt.rank}` : '') : ' (offline)'
      }`
    : lang === 'pt'
      ? 'Não jogado'
      : 'Not played';

  const totalMetaLevels = useMemo(
    () => Object.values(profile.metaLevels).reduce((a, b) => a + b, 0),
    [profile.metaLevels],
  );
  const expStats = useMemo(
    () => computeExpeditionStats(profile.equippedGear, profile.ownedGear, profile.expeditionLevel),
    [profile.equippedGear, profile.ownedGear, profile.expeditionLevel],
  );
  const actOneCleared = profile.clearedExpeditions.includes(selectedMapDef.id);

  // Progressive disclosure: a first-time player has nothing to choose, so the Loadout pill stays hidden.
  const hasLoadoutChoices =
    clearedMaps.length > 0 ||
    MAP_LADDER.filter((id) => isMapUnlocked(id, clearedMaps)).length > 1 ||
    STARTER_WEAPONS.filter((k) => isStarterWeaponUnlocked(k.id, clearedMaps)).length > 1;
  const activePactCount = clearedMaps.includes(selectedMapDef.id)
    ? (profile.selectedPactsByMap[selectedMapDef.id]?.length ?? 0)
    : 0;
  const freeMandateOn = profile.freeMandate && clearedMaps.includes('congress');
  const starterName = STARTER_WEAPONS.find((k) => k.id === selectedStarter)?.shortName;
  const loadoutSummary = `${tText(UI_STRINGS.map, lang)} ${selectedMapDef.order}${
    starterName ? ` • ${tText(starterName, lang)}` : ''
  }`;

  const pillClass = isCompactLandscape
    ? 'comic-btn-cream min-w-0 min-h-[40px] rounded-xl px-2 py-1 flex items-center gap-1.5 text-left cursor-pointer'
    : 'comic-btn-cream min-w-0 min-h-[52px] rounded-2xl px-2.5 py-1 flex items-center gap-1.5 text-left cursor-pointer';
  const captionClass =
    'flex items-center gap-1 text-[10px] font-black uppercase tracking-wider leading-none text-emerald-800 whitespace-nowrap';

  const pillRow = (
    <div className={`flex items-stretch ${isCompactLandscape ? 'gap-1.5' : 'gap-2'}`}>
      {hasLoadoutChoices && (
        <button
          type="button"
          data-loadout-pill
          data-gp-x="true"
          onClick={() => setSheet('loadout')}
          aria-haspopup="dialog"
          className={`${pillClass} flex-[1.5]`}
        >
          <SlidersHorizontal className="w-4 h-4 shrink-0 text-emerald-700" aria-hidden />
          <span className="flex-1 min-w-0">
            <span className={captionClass}>
              {tText(UI_STRINGS.loadout, lang)}
              {activePactCount > 0 && (
                <span data-loadout-pacts className="rounded bg-rose-700 px-1 py-px text-[#fde047] tabular-nums">
                  ⚔ {activePactCount}/3
                </span>
              )}
              {freeMandateOn && <span className="rounded bg-violet-300 px-1 text-[#0d261e]">♾</span>}
            </span>
            <span
              className={`block truncate font-black leading-tight mt-0.5 ${
                isCompactLandscape ? 'text-[11px]' : 'text-[12px] lg:text-sm'
              }`}
            >
              {loadoutSummary}
            </span>
          </span>
          <ChevronRight className="hidden md:block w-4 h-4 shrink-0 text-[#0d261e]/60" aria-hidden />
        </button>
      )}

      <button
        type="button"
        data-daily-pill
        onClick={() => setSheet('daily')}
        aria-haspopup="dialog"
        className={`${pillClass} flex-1 relative !overflow-visible`}
      >
        <Calendar className="w-4 h-4 shrink-0 text-amber-700" aria-hidden />
        <span className="flex-1 min-w-0">
          <span className={captionClass}>{tText(UI_STRINGS.dailyShort, lang)}</span>
          <span
            className={`block truncate font-black leading-tight mt-0.5 tabular-nums ${
              isCompactLandscape ? 'text-[11px]' : 'text-[12px] lg:text-sm'
            }`}
          >
            {dailyAttempt ? (
              `${dailyAttempt.submitted ? '✓' : '⏳'} ${formatScore(dailyAttempt.score, lang)} pts`
            ) : (
              <DailyCountdown />
            )}
          </span>
        </span>
        <ChevronRight
          className={`${hasLoadoutChoices ? 'hidden md:block' : ''} w-4 h-4 shrink-0 text-[#0d261e]/60`}
          aria-hidden
        />
        {!dailyAttempt && (
          <span
            data-daily-unplayed
            className="absolute -top-1.5 -right-1 w-3.5 h-3.5 rounded-full bg-rose-500 border-2 border-[#0d261e]"
          >
            <span className="sr-only">{tText(UI_STRINGS.dailyUnplayed, lang)}</span>
          </span>
        )}
      </button>
    </div>
  );

  const iconButtonClass = isCompactLandscape
    ? 'comic-btn-cream rounded-xl w-10 shrink-0 inline-flex items-center justify-center cursor-pointer'
    : 'comic-btn-cream rounded-xl w-11 shrink-0 inline-flex items-center justify-center cursor-pointer';

  const hotkeysHintText = gamepadActive
    ? lang === 'pt'
      ? '🎮 D-Pad/Stick: Navegar • A: Confirmar • B: Voltar • X: Capítulos • LB/RB: Ato I/II'
      : '🎮 D-Pad/Stick: Navigate • A: Confirm • B: Back • X: Chapters • LB/RB: Act I/II'
    : selectedAct === 'expedition'
      ? lang === 'pt'
        ? 'WASD/Setas: Mover • Espaço: Dash • 1/2/3: Habilidades • 4: Vida • M: Mapa'
        : 'WASD/Arrows: Move • Space: Dash • 1/2/3: Skills • 4: Heal • M: Map'
      : lang === 'pt'
        ? 'WASD / Setas: Mover • Espaço: Dash • 1/2/3: Loja • M: Mapa • Esc: Pausa'
        : 'WASD / Arrows: Move • Space: Dash • 1/2/3: Shop • M: Map • Esc: Pause';

  // Shared by portrait cover, compact split landscape, and desktop lobby.
  const actionDock = (
    <div className={`animate-dock-up w-full ${isCompactLandscape ? 'space-y-1.5' : 'space-y-2.5'}`}>
      {/* Friend Challenge Comic Stamp (?desafio=...) */}
      {challenge && (
        <div
          className={`comic-panel rounded-2xl text-center ${
            isCompactLandscape ? 'px-2.5 py-1' : 'px-3.5 py-2'
          }`}
        >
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
      )}

      {pillRow}

      {/* 2-Act Cohesive Story Switcher: Act I (2.5D ARPG Expedition) -> unlocks Act II (Arena Mandate) */}
      <div className="grid grid-cols-2 gap-1.5 rounded-2xl bg-[#0d261e]/92 p-1 border-[2.5px] border-[#0d261e] shadow-[0_3px_0_#0d261e]">
        <button
          type="button"
          data-act-tab="expedition"
          data-gp-tab="true"
          data-gp-tab-active={selectedAct === 'expedition' ? 'true' : 'false'}
          onClick={() => onSelectAct('expedition')}
          className={`rounded-xl ${
            isCompactLandscape ? 'px-2 py-1' : 'px-2.5 py-1.5'
          } text-left transition flex items-center gap-1.5 cursor-pointer ${
            selectedAct === 'expedition'
              ? 'bg-gradient-to-b from-[#6ee7b7] to-[#10b981] text-[#051410] shadow-inner'
              : 'bg-transparent text-[#a7f3d0] hover:bg-[#14392d]'
          }`}
        >
          <Compass className="w-4 h-4 shrink-0" />
          <span className="min-w-0 flex-1">
            <span className="block text-[9px] font-black uppercase tracking-wider leading-none opacity-80">
              {lang === 'pt' ? 'ARPG • 4 Terraços' : 'ARPG • 4 Terraces'}
            </span>
            <span className="block text-[11px] sm:text-xs font-black leading-tight truncate">
              {tText(UI_STRINGS.actOneLabel, lang)} {actOneCleared ? '✓' : ''}
            </span>
          </span>
        </button>

        <button
          type="button"
          data-act-tab="arena"
          data-gp-tab="true"
          data-gp-tab-active={selectedAct === 'arena' ? 'true' : 'false'}
          disabled={!arenaUnlocked}
          title={!arenaUnlocked ? tText(UI_STRINGS.unlockActTwoHint, lang) : undefined}
          onClick={() => {
            if (arenaUnlocked) onSelectAct('arena');
          }}
          className={`rounded-xl ${
            isCompactLandscape ? 'px-2 py-1' : 'px-2.5 py-1.5'
          } text-left transition flex items-center gap-1.5 ${
            !arenaUnlocked
              ? 'bg-[#091a14] text-[#64748b] cursor-not-allowed opacity-75'
              : selectedAct === 'arena'
                ? 'bg-gradient-to-b from-[#fef08a] to-[#facc15] text-[#051410] shadow-inner cursor-pointer'
                : 'bg-transparent text-[#fef08a] hover:bg-[#14392d] cursor-pointer'
          }`}
        >
          {arenaUnlocked ? <Swords className="w-4 h-4 shrink-0" /> : <Lock className="w-4 h-4 shrink-0" />}
          <span className="min-w-0 flex-1">
            <span className="block text-[9px] font-black uppercase tracking-wider leading-none opacity-80">
              {arenaUnlocked
                ? 'Arena Roguelite'
                : lang === 'pt'
                  ? 'Vença o Ato I'
                  : 'Clear Act I'}
            </span>
            <span className="block text-[11px] sm:text-xs font-black leading-tight truncate">
              {tText(UI_STRINGS.actTwoLabel, lang)}
            </span>
          </span>
        </button>
      </div>

      {suspendedRun && onResumeSuspendedRun && (
        <button
          type="button"
          data-resume-run-btn
          data-gp-default="true"
          onClick={onResumeSuspendedRun}
          className={`w-full comic-btn-gold rounded-2xl ${
            isCompactLandscape ? 'py-1.5 px-3 text-sm' : 'py-2.5 px-4 text-base'
          } font-display inline-flex items-center justify-between gap-2 cursor-pointer`}
        >
          <span className="inline-flex items-center gap-2 min-w-0">
            <Play className="w-4 h-4 fill-[#0d261e] shrink-0" />
            <span className="truncate">
              {lang === 'pt' ? 'Continuar Partida' : 'Resume Current Run'}
            </span>
          </span>
          <span className="rounded-lg bg-[#0d261e] text-[#fde047] px-2 py-0.5 text-[10px] font-black shrink-0 max-w-[54%] truncate">
            {lang === 'pt' ? suspendedRun.labelPt : suspendedRun.labelEn}
          </span>
        </button>
      )}

      <button
        type="button"
        data-primary-play-btn
        data-gp-default={suspendedRun ? undefined : 'true'}
        onClick={selectedAct === 'expedition' ? onPlayExpedition : onPlay}
        className={`w-full btn-shine animate-cta-pulse rounded-2xl ${
          isCompactLandscape
            ? 'py-2 px-4 text-xl gap-2'
            : 'py-3.5 px-6 text-2xl lg:text-3xl gap-2.5'
        } font-display tracking-wide inline-flex items-center justify-center cursor-pointer ${
          selectedAct === 'expedition' ? 'comic-btn-emerald text-[#051410]' : 'comic-btn-gold'
        }`}
      >
        <Play
          className={`${isCompactLandscape ? 'w-5 h-5' : 'w-6 h-6 lg:w-7 lg:h-7'} fill-[#0d261e] shrink-0`}
        />
        <span>{selectedAct === 'expedition' ? tText(UI_STRINGS.playExpedition, lang) : tText(UI_STRINGS.play, lang)}</span>
        <KeyCap className="ml-1">Enter</KeyCap>
      </button>

      {selectedAct === 'expedition' && arenaUnlocked && onToggleHeroicExpedition && (
        <button
          type="button"
          data-heroic-toggle
          aria-pressed={heroicExpedition}
          onClick={onToggleHeroicExpedition}
          className={`w-full rounded-xl border-2 border-[#0d261e] px-3 ${
            isCompactLandscape ? 'py-1 text-[10px]' : 'py-1.5 text-[11px] sm:text-xs'
          } font-black tracking-wide inline-flex items-center justify-center gap-1.5 cursor-pointer transition shadow-[0_2px_0_#0d261e] active:translate-y-0.5 ${
            heroicExpedition
              ? 'bg-gradient-to-r from-[#881337] via-[#9f1239] to-[#b45309] text-[#fef08a]'
              : 'bg-[#fffaf0]/95 text-[#1d4537] hover:bg-[#fef3c7]'
          }`}
        >
          <Flame
            className={`w-3.5 h-3.5 shrink-0 ${
              heroicExpedition ? 'text-[#facc15] fill-[#facc15]/30' : 'text-rose-600'
            }`}
            aria-hidden
          />
          <span className="truncate">
            {heroicExpedition
              ? lang === 'pt'
                ? 'MODO HERÓICO ATIVO • +35% Ameaça • 2× Frag.'
                : 'HEROIC MODE ON • +35% Threat • 2× Shards'
              : lang === 'pt'
                ? 'Modo Normal • Ativar Heróico (2× Frag.)'
                : 'Normal Mode • Enable Heroic (2× Shards)'}
          </span>
        </button>
      )}

      <div className={`flex items-stretch ${isCompactLandscape ? 'gap-1.5 h-10' : 'gap-2 h-11'}`}>
        <button
          type="button"
          data-gear-btn
          onClick={onOpenGear}
          className={`comic-btn-cream flex-1 min-w-0 rounded-xl px-2 font-display ${
            isCompactLandscape ? 'text-xs' : 'text-sm'
          } inline-flex items-center justify-center gap-1 cursor-pointer`}
        >
          <Backpack className="w-4 h-4 text-emerald-700 shrink-0" />
          <span className="truncate">{tText(UI_STRINGS.gearButton, lang)}</span>
          <span className="rounded-md bg-[#0d261e] text-[#fde047] px-1.5 py-0.5 text-[10px] font-black leading-none shrink-0 tabular-nums">
            {expStats.powerScore}
          </span>
        </button>
        <button
          type="button"
          onClick={onOpenCivicHub}
          aria-label={tText(UI_STRINGS.civicHub, lang)}
          title={tText(UI_STRINGS.civicHub, lang)}
          className={`comic-btn-cream flex-1 min-w-0 rounded-xl px-2 font-display ${
            isCompactLandscape ? 'text-xs' : 'text-sm'
          } inline-flex items-center justify-center gap-1 cursor-pointer`}
        >
          <HudActionComicIcon kind="law" className={`${isCompactLandscape ? 'w-4 h-4' : 'w-5 h-5'} shrink-0`} />
          <span className="truncate">{tText(UI_STRINGS.civicHubShort, lang)}</span>
        </button>
        <button
          type="button"
          onClick={onOpenHowToPlay}
          aria-label={tText(UI_STRINGS.howToPlay, lang)}
          title={tText(UI_STRINGS.howToPlay, lang)}
          className={iconButtonClass}
        >
          <CircleHelp className="w-5 h-5 text-[#0d261e]" />
        </button>
        <button
          type="button"
          onClick={onOpenHistory}
          aria-label={tText(UI_STRINGS.history, lang)}
          title={tText(UI_STRINGS.history, lang)}
          className={iconButtonClass}
        >
          <History className="w-5 h-5 text-[#0d261e]" />
        </button>
      </div>
    </div>
  );

  const audioPopover = desktopMenuOpen && (
    <>
      <button
        type="button"
        aria-label={lang === 'pt' ? 'Fechar' : 'Close'}
        onClick={() => setDesktopMenuOpen(false)}
        className="fixed inset-0 z-20 cursor-default"
      />
      <div data-gp-popover="true" className="absolute right-0 top-full mt-2 z-30 w-64 sm:w-72">
        <div className="comic-panel rounded-2xl overflow-hidden text-left animate-modal-pop">
          <div className="comic-azulejo-strip" />
          <div className="p-3 space-y-2">
            <VolumeSliders
              lang={lang}
              musicVolume={profile.musicVolume}
              sfxVolume={profile.sfxVolume}
              muted={profile.muted}
              onChangeMusicVolume={onChangeMusicVolume}
              onChangeSfxVolume={onChangeSfxVolume}
              compact
            />
          </div>
        </div>
      </div>
    </>
  );

  const utilityBar = (
    <div className="w-full flex items-center justify-between gap-2 relative">
      <a
        href="https://gabriel-rodrigues.com/"
        target="_blank"
        rel="noreferrer"
        className="comic-btn-cream inline-flex items-center gap-1.5 rounded-xl px-2.5 lg:px-3.5 py-1 lg:py-1.5 text-[11px] lg:text-xs font-black tracking-tight"
      >
        <SolarpunkSunIcon className="w-4 h-4 lg:w-5 lg:h-5 shrink-0" />
        <span>gabriel-rodrigues.com</span>
      </a>

      <div className="flex items-center gap-1.5 lg:gap-2 relative">
        <SettingsQuickButtons
          lang={lang}
          muted={profile.muted}
          hapticsEnabled={profile.hapticsEnabled}
          onToggleLang={onToggleLang}
          onToggleHaptics={onToggleHaptics}
          onToggleMute={onToggleMute}
          responsive
          className="gap-1.5 lg:gap-2"
        />
        <button
          type="button"
          onClick={() => setDesktopMenuOpen((o) => !o)}
          aria-label={lang === 'pt' ? 'Configurações de áudio' : 'Audio settings'}
          title={lang === 'pt' ? 'Configurações de áudio' : 'Audio settings'}
          aria-expanded={desktopMenuOpen}
          className="comic-btn-cream min-w-[40px] min-h-[40px] inline-flex items-center justify-center rounded-xl p-1.5 lg:p-2 cursor-pointer"
        >
          {desktopMenuOpen ? <X className="w-4 h-4 text-[#0d261e]" /> : <Settings className="w-4 h-4 text-emerald-700" />}
        </button>

        {audioPopover}
      </div>
    </div>
  );

  return (
    <div className="fixed inset-0 app-viewport z-30 overflow-hidden bg-[#102c22]">
      {layoutMode === 'portrait' && (
        /* PORTRAIT COMIC GAME COVER (phones & portrait tablets like 768×1024) */
        <div className="relative w-full h-full flex flex-col">
          <HeroKeyartPicture
            onHeroLoad={onHeroLoad}
            sizes="100vw"
            className="animate-hero-breathe absolute inset-0 w-full h-full object-cover object-[50%_20%]"
          />
          <AnimatedPetalsLayer />

          <div className="pointer-events-none absolute inset-x-0 top-0 h-[18%] bg-gradient-to-b from-[#0b231b]/55 via-[#0b231b]/20 to-transparent z-[5]" />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[30%] bg-gradient-to-t from-[#091e17]/95 via-[#0b241c]/60 to-transparent z-[5]" />

          {/* Gear menu backdrop */}
          {menuOpen && (
            <button
              type="button"
              aria-label={lang === 'pt' ? 'Fechar' : 'Close'}
              onClick={() => setMenuOpen(false)}
              className="absolute inset-0 z-20 bg-[#071812]/40 cursor-default"
            />
          )}

          <div
            className={`relative ${
              menuOpen ? 'z-30' : 'z-10'
            } max-w-lg w-full mx-auto px-3.5 pt-2 safe-top flex flex-col items-center`}
          >
            {/* Phone top bar: site badge + 44x44 gear */}
            <div className="w-full flex items-center justify-between gap-2">
              <a
                href="https://gabriel-rodrigues.com/"
                target="_blank"
                rel="noreferrer"
                className="comic-btn-cream inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-[11px] font-black tracking-tight"
              >
                <SolarpunkSunIcon className="w-4 h-4 shrink-0" />
                <span>gabriel-rodrigues.com</span>
              </a>
              <button
                type="button"
                onClick={() => setMenuOpen((o) => !o)}
                aria-label={lang === 'pt' ? 'Configurações' : 'Settings'}
                aria-expanded={menuOpen}
                className="comic-btn-cream inline-flex items-center justify-center rounded-xl w-11 h-11 cursor-pointer shrink-0"
              >
                {menuOpen ? <X className="w-5 h-5 text-[#0d261e]" /> : <Settings className="w-5 h-5 text-emerald-700" />}
              </button>
            </div>

            <div className="relative w-full">
              {menuOpen && (
                <div className="absolute inset-x-0 top-2 comic-panel rounded-2xl overflow-hidden text-left">
                  <div className="comic-azulejo-strip" />
                  <div className="p-3.5 space-y-3">
                    <div className="flex items-center gap-2.5">
                      <HeroPortraitBadge mood="coach" className="w-11 h-11 shrink-0" />
                      <p className="text-[13px] font-extrabold leading-snug text-[#0d261e]">{tText(UI_STRINGS.pitch, lang)}</p>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div className="comic-stat-box rounded-xl px-2.5 py-1.5">
                        <div className="text-[9px] font-black uppercase tracking-wider text-[#0d261e]/60">
                          {lang === 'pt' ? 'Recorde' : 'Record'}
                        </div>
                        <div className="inline-flex items-center gap-1.5 text-sm font-black tabular-nums">
                          <Trophy className="w-4 h-4 text-amber-600" />
                          {formatScore(profile.bestScore, lang)}
                        </div>
                      </div>
                      <div className="comic-stat-box rounded-xl px-2.5 py-1.5">
                        <div className="text-[9px] font-black uppercase tracking-wider text-[#0d261e]/60">
                          {lang === 'pt' ? 'Gratidão' : 'Gratitude'}
                        </div>
                        <div className="inline-flex items-center gap-1.5 text-sm font-black tabular-nums">
                          <GratitudeCrestIcon className="w-4 h-4" />
                          {profile.metaGratitude}
                        </div>
                      </div>
                    </div>
                    <div>
                      <div className="text-[9px] font-black uppercase tracking-wider text-[#0d261e]/60 mb-1">
                        {lang === 'pt' ? 'Idioma • vibração • som' : 'Language • vibration • sound'}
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
                    </div>
                    <VolumeSliders
                      lang={lang}
                      musicVolume={profile.musicVolume}
                      sfxVolume={profile.sfxVolume}
                      muted={profile.muted}
                      onChangeMusicVolume={onChangeMusicVolume}
                      onChangeSfxVolume={onChangeSfxVolume}
                      compact
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="mt-2 text-center animate-logo-pop">
              <div className="animate-logo-float flex flex-col items-center">
                <div className="comic-ribbon-emerald rounded-xl px-3 py-0.5 text-[10px] font-black tracking-widest uppercase">
                  <span>
                    {lang === 'pt'
                      ? `EDIÇÃO ${missionCity.toUpperCase()}`
                      : `${missionCity.toUpperCase()} EDITION`}
                  </span>
                </div>
                <h1 className="game-logo-text mt-1 text-[28px] leading-[0.96] tracking-wide">
                  <span className="text-[#fffdf5] block">{tText(UI_STRINGS.titleMain, lang)}</span>
                  <span className="text-[#fde047] text-[32px] inline-block -mt-0.5">2030</span>
                </h1>
              </div>
            </div>
          </div>

          <div className="flex-1" />

          <div className="relative z-10 max-w-lg w-full mx-auto px-3.5 safe-bottom">{actionDock}</div>
        </div>
      )}

      {layoutMode === 'short-landscape' && (
        /* COMPACT SPLIT LANDSCAPE (phones in landscape <= 500px tall — 100% above the fold!) */
        <div className="w-full h-full flex bg-[#fbf4e2] overflow-hidden">
          {/* Left 40% Hero Art Pane */}
          <div className="w-[40%] shrink-0 relative overflow-hidden border-r-[3px] border-[#0d261e] bg-[#102c22]">
            <HeroKeyartPicture
              onHeroLoad={onHeroLoad}
              sizes="40vw"
              className="animate-hero-breathe w-full h-full object-cover object-[center_20%]"
            />
            <AnimatedPetalsLayer />
            <div className="pointer-events-none absolute inset-x-0 top-0 h-14 bg-gradient-to-b from-[#081c16]/70 to-transparent z-[5]" />
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#081c16]/90 via-[#081c16]/45 to-transparent z-[5]" />

            <div className="absolute top-2 left-2 right-2 z-10 safe-left">
              <a
                href="https://gabriel-rodrigues.com/"
                target="_blank"
                rel="noreferrer"
                className="comic-btn-cream inline-flex items-center gap-1 rounded-xl px-2 py-1 text-[10px] font-black tracking-tight max-w-full"
              >
                <SolarpunkSunIcon className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">gabriel-rodrigues.com</span>
              </a>
            </div>

            <div className="absolute bottom-2 left-2 right-2 z-10 safe-left">
              <div className="flex flex-col items-start">
                <div className="comic-ribbon-emerald rounded-lg px-2 py-0.5 text-[9px] font-black tracking-wider uppercase max-w-full">
                  <span className="truncate">
                    {lang === 'pt'
                      ? `EDIÇÃO ${missionCity.toUpperCase()}`
                      : `${missionCity.toUpperCase()} EDITION`}
                  </span>
                </div>
                <div className="game-logo-text mt-0.5 text-lg leading-[0.95] tracking-wide">
                  <span className="text-[#fffdf5]">{tText(UI_STRINGS.titleMain, lang)} </span>
                  <span className="text-[#fde047]">2030</span>
                </div>
              </div>
            </div>
          </div>

          {/* Right 60% Compact Action Dock Pane */}
          <div className="flex-1 min-w-0 flex flex-col overflow-hidden" style={LOBBY_HALFTONE_STYLE}>
            <div className="comic-azulejo-strip shrink-0" />
            <div className="flex-1 min-h-0 overflow-y-auto py-2 px-3 safe-right flex flex-col justify-between gap-1.5">
              {/* Top Row: Mini Title + Quick Settings + Audio Gear */}
              <div className="flex items-center justify-between gap-1.5 relative shrink-0">
                <div className="min-w-0">
                  <h1 className="font-display text-base leading-none text-[#0d261e] truncate">
                    {tText(UI_STRINGS.titleMain, lang)} <span className="text-emerald-700">2030</span>
                  </h1>
                  <div className="flex items-center gap-2 mt-0.5 text-[10px] font-black text-[#1d4537] tabular-nums">
                    <span className="inline-flex items-center gap-0.5">
                      <Trophy className="w-3 h-3 text-amber-600 shrink-0" />
                      {formatScore(profile.bestScore, lang)}
                    </span>
                    <span className="inline-flex items-center gap-0.5 text-amber-800">
                      <GratitudeCrestIcon className="w-3 h-3 shrink-0" />
                      {profile.metaGratitude}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0 relative">
                  <SettingsQuickButtons
                    lang={lang}
                    muted={profile.muted}
                    hapticsEnabled={profile.hapticsEnabled}
                    onToggleLang={onToggleLang}
                    onToggleHaptics={onToggleHaptics}
                    onToggleMute={onToggleMute}
                    showControls={false}
                    className="gap-1"
                  />
                  <button
                    type="button"
                    onClick={() => setDesktopMenuOpen((o) => !o)}
                    aria-label={lang === 'pt' ? 'Configurações de áudio' : 'Audio settings'}
                    title={lang === 'pt' ? 'Configurações de áudio' : 'Audio settings'}
                    aria-expanded={desktopMenuOpen}
                    className="comic-btn-cream inline-flex items-center justify-center rounded-xl w-10 h-10 cursor-pointer shrink-0"
                  >
                    {desktopMenuOpen ? (
                      <X className="w-4 h-4 text-[#0d261e]" />
                    ) : (
                      <Settings className="w-4 h-4 text-emerald-700" />
                    )}
                  </button>
                  {audioPopover}
                </div>
              </div>

              <div className="my-auto">{actionDock}</div>

              <div className="hidden [@media(hover:hover)_and_(pointer:fine)]:flex items-center justify-between gap-2 text-[10px] font-extrabold text-[#2b5848] shrink-0">
                <span className="truncate">{hotkeysHintText}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {layoutMode === 'desktop' && (
        /* DESKTOP WIDESCREEN BALANCED COMIC LOBBY */
        <div className="flex w-full h-full bg-[#fbf4e2]">
          {/* Left Hero Art Panel (~47%) */}
          <div className="w-[46%] lg:w-[47%] relative overflow-hidden border-r-[4px] border-[#0d261e] shrink-0">
            <HeroKeyartPicture
              onHeroLoad={onHeroLoad}
              sizes="(max-width: 640px) 100vw, 46vw"
              className="animate-hero-breathe w-full h-full object-cover object-top"
            />
            <AnimatedPetalsLayer />
            <div className="pointer-events-none absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-[#081c16]/70 to-transparent z-[5]" />
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#081c16]/60 to-transparent z-[5]" />
            <div className="absolute top-4 left-4 right-4 z-10 flex items-center justify-between gap-2">
              <div className="comic-ribbon-gold rounded-xl px-3.5 py-1 text-xs font-black uppercase tracking-wider truncate">
                <MapPin className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">
                  {selectedMapDef.id === 'goiania'
                    ? `${city.name} (${city.uf}) — ${tText(city.tagline, lang)}`
                    : `${lang === 'pt' ? 'Mapa' : 'Map'} ${selectedMapDef.order} • ${selectedMapDef.mandate[lang]} — ${selectedMapDef.cityName}`}
                </span>
              </div>
            </div>
          </div>

          {/* Right Centered Comic Lobby Dashboard (~53%) */}
          <div className="flex-1 flex flex-col overflow-y-auto" style={LOBBY_HALFTONE_STYLE}>
            <div className="comic-azulejo-strip shrink-0" />

            <div className="flex-1 w-full max-w-2xl mx-auto px-7 lg:px-12 py-4 lg:py-5 flex flex-col justify-between gap-3">
              {utilityBar}

              <div className="my-auto space-y-3 lg:space-y-3.5">
                {/* Heroic Title Lockup */}
                <div className="animate-logo-pop flex flex-col items-center text-center">
                  <div className="comic-ribbon-outline rounded-xl px-3.5 py-0.5 text-xs lg:text-sm font-black tracking-widest uppercase">
                    <span>{tText(UI_STRINGS.subtitle, lang)}</span>
                  </div>
                  {/* White comic lettering with a green ink border; only 2030 gets a yellow paint splash */}
                  <h1 className="game-logo-light mt-2 text-5xl lg:text-[52px] xl:text-6xl leading-[0.98]">
                    <span className="block">{tText(UI_STRINGS.titleMain, lang)}</span>
                    <span className="logo-splash mt-1">2030</span>
                  </h1>
                  <p className="mt-2.5 max-w-md text-sm lg:text-base font-bold text-[#1d4537] leading-snug">
                    {tText(UI_STRINGS.tagline, lang)}
                  </p>
                </div>

                {/* Record, banked Gratitude, neighborhood perks and the auto-build switch */}
                <div className="comic-stat-box rounded-2xl px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs font-black">
                  <span className="inline-flex items-center gap-1">
                    <Trophy className="w-4 h-4 text-amber-600" />
                    {lang === 'pt' ? 'Recorde:' : 'Best:'} {formatScore(profile.bestScore, lang)}
                  </span>
                  <span title={tText(UI_STRINGS.gratitude, lang)} className="inline-flex items-center gap-1 text-amber-800">
                    <GratitudeCrestIcon className="w-4 h-4" />
                    {profile.metaGratitude}
                  </span>
                  <span className="text-emerald-800">
                    {lang === 'pt' ? `Bairro: Nv. ${totalMetaLevels}` : `Perks: Lv. ${totalMetaLevels}`}
                  </span>
                  <button
                    type="button"
                    onClick={onToggleAutoUpgrade}
                    aria-pressed={profile.autoUpgrade}
                    className={`inline-flex items-center gap-1.5 rounded-xl border-2 border-[#0d261e] px-2.5 py-1 cursor-pointer transition shadow-[0_2px_0_#0d261e] active:translate-y-0.5 ${
                      profile.autoUpgrade ? 'bg-[#fde047] text-[#0d261e]' : 'bg-[#efe4c8] text-[#3a5449]'
                    }`}
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    {lang === 'pt' ? 'Auto-Upgrade' : 'Auto-Build'}: {profile.autoUpgrade ? 'ON' : 'OFF'}
                  </button>
                </div>

                {actionDock}
              </div>

              <div className="hidden [@media(hover:hover)_and_(pointer:fine)]:flex items-center justify-between gap-2 text-xs font-extrabold text-[#2b5848]">
                <span>{hotkeysHintText}</span>
              </div>
            </div>
          </div>
        </div>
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
            onPlay={selectedAct === 'expedition' ? onPlayExpedition : onPlay}
            onClose={closeSheet}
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
