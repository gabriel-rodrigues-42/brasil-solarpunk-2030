import { useEffect, useState, type ReactNode } from 'react';
import { KeyCap, isTypingTarget } from './KeyCap';
import { UiScale } from './UiScale';
import { TouchActionCluster } from './hud/TouchActionCluster';
import { useTouchHud } from './hud/touchLayout';
import { Zap, Check, Map as MapIcon, X, Skull, Store, Package, DoorOpen } from 'lucide-react';
import { useHudSnapshot } from '../game/hudStore';
import { gameBus } from '../game/eventBus';
import { getMap } from '../data/maps';
import type { DistrictId, HudSnapshot } from '../game/types';
import { UI_STRINGS, tText, type Lang } from '../i18n/translations';
import type { MedalDef } from '../data/medals';
import { PACTS_BY_ID, pactBonusPct } from '../data/pacts';
import { DAILY_TWISTS_BY_ID } from '../data/dailyChallenge';
import { formatTime, formatScore } from '../services/shareCard';
import { assetUrl } from '../services/assetUrl';
import {
  GratitudeCrestIcon,
  HeroPortraitBadge,
  HudActionComicIcon,
  MeterIcon,
  PassiveEmblem,
  WeaponEmblem,
  type HudActionIconKind,
} from './GameIcons';
import { HeroAvatarXpRing, MeterFill, UnifiedHpCluster, UnifiedPauseButton, pressHandlers } from './UnifiedTopHud';

const ICON_REVIVE = assetUrl('/assets/expedition/icons/icon_revive.webp');

interface GameHudProps {
  lang: Lang;
  onPause: () => void;
  onDash: () => void;
  onBuyHeal: () => void;
  onBuyAlly: () => void;
  onOpenLawShop: () => void;
  onTriggerMutirao: () => void;
  onToggleAutoUpgrade: () => void;
  /** Alerts as icon pills, story lines behind a 📜 button. */
  compactNotifs?: boolean;
  /** Name labels under the skill slots (a player's first 3 runs). */
  showSkillLabels?: boolean;
  /** Compact in-run medal earned toast (top-left, never covers hero). */
  medalToast?: MedalDef | null;
  /** True when a gamepad/SteamOS controller is actively in use (swaps KeyCap glyphs to X/Y/B/LB/A). */
  gamepadActive?: boolean;
}

const QUADRANT_ORDER: DistrictId[] = ['nw', 'ne', 'sw', 'se'];

function CrestCost({ n }: { n: number }) {
  return (
    <>
      <GratitudeCrestIcon className="w-3 h-3 lg:w-3.5 lg:h-3.5" />
      {n}
    </>
  );
}

interface SkillSlotProps {
  hotkey: number | string;
  gamepad?: boolean;
  kind: HudActionIconKind;
  label: string;
  enabled: boolean;
  activeClass: string;
  onPress: () => void;
  /** Bottom badge: a ✦ cost, or a word like MAX. */
  badge: ReactNode;
  /** 0..1 "almost there" fill shown while the slot is locked (gratitude saved, or cooldown). */
  progress: number;
  /** Small top-right counter (e.g. allies 2/6). */
  corner?: string;
  /** Show the 9 px name under the slot (a player's first runs only). */
  showLabel?: boolean;
  /** What it does / why it's locked, shown when a locked slot is tapped. */
  hint?: string;
  /** Optional layout classes (e.g. grid placement in short-landscape). */
  className?: string;
}

/**
 * One skill-bar slot (MMORPG style): a finger-sized square icon with its cost as a badge. Locked
 * slots grey out and fill from the bottom as you get closer to affording them.
 */
function SkillSlot({
  hotkey,
  gamepad = false,
  kind,
  label,
  enabled,
  activeClass,
  onPress,
  badge,
  progress,
  corner,
  showLabel,
  hint,
  className = '',
}: SkillSlotProps) {
  const fill = Math.max(0, Math.min(1, progress));
  // Tapping a locked slot explains it instead of doing nothing.
  const [tip, setTip] = useState(false);
  useEffect(() => {
    if (!tip) return;
    const t = window.setTimeout(() => setTip(false), 1800);
    return () => window.clearTimeout(t);
  }, [tip]);
  return (
    <div className={`relative flex flex-col items-center ${className}`}>
      {/* Badges live on the wrapper, not the button: the comic-btn styles clip their overflow. */}
      <KeyCap
        gamepad={gamepad}
        className="absolute top-1/2 -left-4 -translate-y-1/2 z-20 pointer-events-none short-landscape:!hidden"
      >
        {String(hotkey)}
      </KeyCap>
      {corner && (
        <span className="absolute -top-1.5 -right-1.5 z-20 pointer-events-none rounded-full border border-[#fde047]/60 bg-[#0d261e] px-1.5 py-[1px] text-[9px] lg:text-[10px] short-landscape:text-[8px] font-black text-[#fde047] leading-none tabular-nums">
          {corner}
        </span>
      )}
      {tip && hint && (
        <span className="absolute right-full mr-2 top-1/2 -translate-y-1/2 z-20 w-max max-w-[165px] rounded-lg border-2 border-[#0d261e] bg-[#fffaf0] px-2 py-1 text-[11px] font-black text-[#0d261e] text-center leading-tight shadow-[0_2px_0_#0d261e] animate-modal-pop">
          {label}: {hint}
        </span>
      )}
      <button
        type="button"
        {...pressHandlers(enabled ? onPress : () => setTip(true))}
        aria-disabled={!enabled}
        aria-label={hint ? `${label}: ${hint}` : label}
        title={hint ? `${label}: ${hint}` : label}
        className={`relative w-[52px] h-[52px] sm:w-[60px] sm:h-[60px] lg:w-[68px] lg:h-[68px] short-landscape:w-[46px] short-landscape:h-[46px] shrink-0 rounded-xl overflow-visible flex items-center justify-center ${
          enabled ? `${activeClass} cursor-pointer` : 'comic-btn-disabled'
        }`}
      >
        {!enabled && fill > 0 && (
          <span
            aria-hidden
            className="absolute inset-0 rounded-[9px] bg-amber-300/45 origin-bottom pointer-events-none"
            style={{ transform: `scaleY(${fill})` }}
          />
        )}
        <HudActionComicIcon
          kind={kind}
          className="relative w-7 h-7 sm:w-8 sm:h-8 lg:w-9 lg:h-9 short-landscape:w-6 short-landscape:h-6 -mt-2 short-landscape:-mt-1.5"
        />
        <span
          className={`absolute bottom-1 short-landscape:bottom-0.5 inset-x-0 mx-auto w-fit inline-flex items-center gap-0.5 rounded-full px-1.5 short-landscape:px-1 py-[1px] text-[9px] sm:text-[10px] short-landscape:text-[8px] font-black tabular-nums leading-none ${
            enabled ? 'bg-[#fffaf0] text-[#0d261e]' : 'bg-[#0d261e]/80 text-amber-200'
          }`}
        >
          {badge}
        </span>
      </button>
      {showLabel && (
        <span className="mt-0.5 text-[8.5px] font-black uppercase tracking-wide text-white leading-none [text-shadow:0_1px_0_#0d261e,0_0_3px_#0d261e] short-landscape:hidden">
          {label}
        </span>
      )}
    </div>
  );
}

function formatCombo(mult: number): string {
  return mult === 2 ? '×2.0' : `×${mult}`;
}

/** Off-screen pointer: comic arrow + upright badge clamped inside the HUD-free safe area (red for bosses, gold for events). */
function EdgeArrow({
  angle,
  lang,
  variant,
  eventKind,
}: {
  angle: number;
  lang: Lang;
  variant: 'boss' | 'event' | 'exit';
  eventKind?: 'feira' | 'escolta';
}) {
  const [vp, setVp] = useState(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 430,
    h: typeof window !== 'undefined' ? window.innerHeight : 932,
  }));

  useEffect(() => {
    const onResize = () => setVp({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const isDesktop = vp.w >= 768;
  const padL = 36;
  const padR = 36;
  const padTop = Math.min(isDesktop ? 170 : 140, Math.round(vp.h * 0.24));
  const padBottom = Math.min(isDesktop ? 165 : 140, Math.round(vp.h * 0.24));
  const cx = vp.w / 2;
  const cy = vp.h / 2;
  const ux = Math.cos(angle);
  const uy = Math.sin(angle);
  let t = Infinity;
  if (ux > 1e-4) t = Math.min(t, (vp.w - padR - cx) / ux);
  else if (ux < -1e-4) t = Math.min(t, (padL - cx) / ux);
  if (uy > 1e-4) t = Math.min(t, (vp.h - padBottom - cy) / uy);
  else if (uy < -1e-4) t = Math.min(t, (padTop - cy) / uy);
  const x = Math.max(padL, Math.min(vp.w - padR, cx + ux * t));
  const y = Math.max(padTop, Math.min(vp.h - padBottom, cy + uy * t));
  const deg = (angle * 180) / Math.PI;
  const isGold = variant === 'event';
  const isExit = variant === 'exit';
  const label = isExit
    ? lang === 'pt'
      ? 'Saída do Mandato aberta ao norte'
      : 'Mandate Exit open to the north'
    : isGold
      ? eventKind === 'escolta'
        ? lang === 'pt'
          ? 'Escolta do Baú fora da tela'
          : 'Chest Escort off-screen'
        : lang === 'pt'
          ? 'Feira Livre fora da tela'
          : 'Street Fair off-screen'
      : lang === 'pt'
        ? 'Chefe fora da tela'
        : 'Boss off-screen';

  return (
    <div
      aria-label={label}
      data-edge-arrow={variant}
      className="pointer-events-none fixed left-0 top-0 z-10 transition-transform duration-100 ease-linear will-change-transform"
      style={{ transform: `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%)` }}
    >
      <div className="relative w-11 h-11 flex items-center justify-center">
        {/* Rotated comic arrowhead pointing straight at the target */}
        <div className="absolute inset-0 flex items-center justify-center" style={{ transform: `rotate(${deg}deg)` }}>
          <svg
            width="22"
            height="22"
            viewBox="0 0 22 22"
            className="translate-x-[22px] drop-shadow-[0_2px_0_#0d261e]"
            aria-hidden="true"
          >
            <polygon
              points="20,11 4,2 7,11 4,20"
              fill={isExit ? '#34d399' : isGold ? '#facc15' : '#ef4444'}
              stroke="#0d261e"
              strokeWidth="2.6"
              strokeLinejoin="round"
            />
          </svg>
        </div>
        {/* Upright medallion */}
        <div
          className={`relative w-9 h-9 sm:w-10 sm:h-10 rounded-full border-[2.5px] border-[#0d261e] flex items-center justify-center animate-pulse ${
            isExit
              ? 'bg-gradient-to-b from-emerald-300 to-emerald-500 shadow-[0_3px_0_#0d261e,0_0_14px_rgba(52,211,153,0.9)]'
              : isGold
                ? 'bg-gradient-to-b from-yellow-300 to-amber-500 shadow-[0_3px_0_#0d261e,0_0_12px_rgba(250,204,21,0.85)]'
                : 'bg-gradient-to-b from-red-500 to-rose-700 shadow-[0_3px_0_#0d261e,0_0_12px_rgba(239,68,68,0.8)]'
          }`}
        >
          {isExit ? (
            <DoorOpen className="w-5 h-5 text-[#0d261e] stroke-[2.5]" aria-hidden="true" />
          ) : isGold ? (
            eventKind === 'escolta' ? (
              <Package className="w-5 h-5 text-[#0d261e] stroke-[2.5]" aria-hidden="true" />
            ) : (
              <Store className="w-5 h-5 text-[#0d261e] stroke-[2.5]" aria-hidden="true" />
            )
          ) : (
            <Skull className="w-5 h-5 text-white stroke-[2.5]" aria-hidden="true" />
          )}
        </div>
      </div>
    </div>
  );
}

export function GameHud(props: GameHudProps) {
  const hud = useHudSnapshot();
  return hud ? <GameHudView hud={hud} {...props} /> : null;
}

function GameHudView({
  hud,
  lang,
  onPause,
  onDash,
  onBuyHeal,
  onBuyAlly,
  onOpenLawShop,
  onTriggerMutirao,
  compactNotifs = false,
  showSkillLabels = false,
  medalToast = null,
  gamepadActive = false,
}: GameHudProps & { hud: HudSnapshot }) {
  const [mapOpen, setMapOpen] = useState(false);
  const touchHud = useTouchHud();
  const [dismissedHint, setDismissedHint] = useState<string | null>(null);
  // Compact mode: tapping 📜 reveals the latest story line for a few seconds.
  const [newsOpen, setNewsOpen] = useState(false);
  useEffect(() => {
    if (!newsOpen) return;
    const t = window.setTimeout(() => setNewsOpen(false), 4500);
    return () => window.clearTimeout(t);
  }, [newsOpen]);

  // Press 'M' on desktop or Select/View on controller to toggle the expanded 4-District Map Legend!
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isTypingTarget(e)) return;
      if (e.key === 'm' || e.key === 'M') {
        setMapOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKey);
    const unsubMap = gameBus.on('ui:toggle_map', () => setMapOpen((prev) => !prev));
    return () => {
      window.removeEventListener('keydown', onKey);
      unsubMap();
    };
  }, []);

  const reviveOpen = Boolean(hud.revivePrompt);
  useEffect(() => {
    if (!reviveOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (isTypingTarget(e)) return;
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        gameBus.emit('cmd:confirm_revive');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [reviveOpen]);

  const xpPct = Math.max(0, Math.min(100, (hud.xp / Math.max(1, hud.xpToNext)) * 100));
  const solarPct = Math.max(0, Math.min(100, hud.solarpunkPct));

  const canHeal = !hud.shop.healDisabled && hud.shop.healUseful && hud.gratitude >= hud.shop.healCost;
  const canAlly = hud.gratitude >= hud.shop.allyCost && !hud.shop.maxAlliesReached;
  const canLaw = hud.gratitude >= hud.shop.lawCost && hud.shop.canPassMoreLaws;
  const canMutirao = hud.shop.mutiraoReady;
  const dashReady = hud.dashCooldownRatio >= 0.99;
  const shielded = hud.shieldSec > 0.2;

  const dashR = 26;
  const dashCirc = 2 * Math.PI * dashR;
  const dashOffset = dashCirc * (1 - Math.max(0, Math.min(1, hud.dashCooldownRatio)));

  const districtsById = Object.fromEntries(hud.districts.map((d) => [d.id, d])) as Record<
    DistrictId,
    HudSnapshot['districts'][number]
  >;
  const completedDistricts = hud.districts.filter((d) => d.completed).length;
  const currentDistrict = districtsById[hud.currentDistrictId];

  const allyHint = hud.shop.maxAlliesReached
    ? lang === 'pt'
      ? 'equipe cheia'
      : 'team is full'
    : lang === 'pt'
      ? `chame um aliado (${hud.shop.allyCost} ✦)`
      : `hire an ally (${hud.shop.allyCost} ✦)`;
  const lawHint = lang === 'pt' ? `aprove uma lei (${hud.shop.lawCost} ✦)` : `pass a law (${hud.shop.lawCost} ✦)`;
  const mutiraoHint =
    lang === 'pt'
      ? `ataque coletivo na tela toda (${hud.shop.mutiraoCost} ✦)`
      : `screen-wide team strike (${hud.shop.mutiraoCost} ✦)`;
  const healHint = hud.shop.healDisabled
    ? lang === 'pt'
      ? 'desativado no Desafio do Dia'
      : 'disabled in Daily Challenge'
    : !hud.shop.healUseful
      ? lang === 'pt'
        ? 'vida já está cheia'
        : 'health is full'
      : lang === 'pt'
        ? `cura (${hud.shop.healCost} ✦)`
        : `heal (${hud.shop.healCost} ✦)`;
  const allyLabel = lang === 'pt' ? 'Apoio' : 'Ally';
  const lawLabel = lang === 'pt' ? 'Lei' : 'Law';
  const healLabel = lang === 'pt' ? 'Vida' : 'Heal';
  const healBadge = hud.shop.healDisabled ? (
    lang === 'pt' ? (
      'BLOQ.'
    ) : (
      'OFF'
    )
  ) : !hud.shop.healUseful ? (
    lang === 'pt' ? (
      'CHEIO'
    ) : (
      'FULL'
    )
  ) : (
    <CrestCost n={hud.shop.healCost} />
  );
  const mutiraoBadge =
    hud.shop.mutiraoCooldownRatio < 0.99 ? (
      `${Math.round(hud.shop.mutiraoCooldownRatio * 100)}%`
    ) : (
      <CrestCost n={hud.shop.mutiraoCost} />
    );

  return (
    <div className="fixed inset-0 app-viewport w-full z-20 pointer-events-none overflow-hidden">
      {hud.bossEdge && <EdgeArrow angle={hud.bossEdge.angle} lang={lang} variant="boss" />}
      {hud.eventEdge && (
        <EdgeArrow angle={hud.eventEdge.angle} lang={lang} variant="event" eventKind={hud.eventEdge.kind} />
      )}
      {hud.exitEdge && <EdgeArrow angle={hud.exitEdge.angle} lang={lang} variant="exit" />}
      <UiScale className="flex flex-col justify-between safe-x sm:[--safe-x-min:1.25rem] lg:[--safe-x-min:1.75rem] short-landscape:[--safe-x-min:0.625rem]">
        {/* TOP BAR: MAPA top-left, Avatar+HP centered (max-w-xl), Pause top-right */}
        <div className="safe-top flex flex-col gap-2 short-landscape:gap-1 w-full">
          <div className="flex items-start justify-between gap-2 sm:gap-3 w-full">
            <div className="relative shrink-0">
              <button
                type="button"
                onClick={() => setMapOpen((prev) => !prev)}
                aria-label={lang === 'pt' ? 'Mapa dos Bairros (M)' : 'District Map (M)'}
                title={lang === 'pt' ? 'Clique ou aperte M para ver os bairros' : 'Click or press M for districts'}
                className="pointer-events-auto flex flex-col w-13 sm:w-[76px] lg:w-[88px] short-landscape:w-11 rounded-xl sm:rounded-2xl short-landscape:rounded-xl comic-hud-plaque overflow-hidden cursor-pointer active:scale-95 transition"
              >
                {/* Dedicated 1:1 map canvas so radar markers never sit behind the MAPA footer */}
                <div className="relative w-full aspect-square">
                  {/* 4-Quadrant Color-Coded Map: Emerald = Liberated, Warm Stone = Missing */}
                  <div className="absolute inset-0 grid grid-cols-2 grid-rows-2">
                    {QUADRANT_ORDER.map((qId) => {
                      const d = districtsById[qId];
                      const done = d?.completed;
                      return (
                        <div
                          key={qId}
                          className={`relative border-[0.5px] border-[#0d261e]/25 flex items-center justify-center ${
                            done ? 'bg-emerald-400/75' : 'bg-[#ebe1c7]'
                          }`}
                        >
                          {done && <Check className="w-3 h-3 lg:w-4 lg:h-4 text-[#0d261e] stroke-[3] opacity-75" />}
                        </div>
                      );
                    })}
                  </div>

                  {/* Active Hotspots & Boss Pings */}
                  {hud.radar.points.map((pt, idx) => (
                    <span
                      key={idx}
                      className={`absolute rounded-full -translate-x-1/2 -translate-y-1/2 border border-[#0d261e] ${
                        pt.kind === 'boss'
                          ? 'w-2.5 h-2.5 lg:w-3.5 lg:h-3.5 bg-rose-500 animate-pulse'
                          : pt.kind === 'exit'
                            ? 'w-3 h-2.5 lg:w-3.5 lg:h-3 rounded-sm bg-emerald-400 ring-1 ring-yellow-300 animate-pulse'
                            : pt.kind === 'chest'
                              ? 'w-2 h-2 lg:w-2.5 lg:h-2.5 rounded-[2px] bg-[#facc15] shadow-[0_0_4px_#f59e0b]'
                              : pt.kind === 'event'
                                ? 'w-2.5 h-2.5 lg:w-3 lg:h-3 bg-yellow-300 ring-1 ring-amber-600 animate-pulse'
                                : pt.kind === 'zone_ours'
                                  ? 'w-3 h-3 lg:w-3.5 lg:h-3.5 rounded-full bg-emerald-400 border-2'
                                  : pt.kind === 'zone_lobby'
                                    ? 'w-3 h-3 lg:w-3.5 lg:h-3.5 rounded-full bg-violet-600 border-2 animate-pulse'
                                    : pt.kind === 'zone'
                                      ? 'w-3 h-3 lg:w-3.5 lg:h-3.5 rounded-full bg-white/90 border-2'
                                      : pt.kind === 'camp'
                                        ? 'w-2.5 h-2.5 lg:w-3 lg:h-3 rounded-sm bg-orange-600'
                                        : 'w-2 h-2 lg:w-2.5 lg:h-2.5 bg-amber-400 shadow-[0_0_4px_#f59e0b]'
                      }`}
                      style={{ left: `${pt.nx * 100}%`, top: `${pt.ny * 100}%` }}
                    />
                  ))}

                  {/* Gabriel Live Marker */}
                  <span
                    className="absolute w-2.5 h-2.5 lg:w-3 lg:h-3 rounded-full bg-emerald-600 border-[1.5px] border-white -translate-x-1/2 -translate-y-1/2 shadow"
                    style={{ left: `${hud.radar.playerNx * 100}%`, top: `${hud.radar.playerNy * 100}%` }}
                  />
                </div>

                <span className="shrink-0 w-full border-t border-[#0d261e]/25 text-center text-[7px] lg:text-[9px] font-black tracking-wider text-[#0d261e] bg-[#fffaf0]/95 py-[1px] leading-tight">
                  {lang === 'pt' ? 'MAPA' : 'MAP'}
                </span>
              </button>

              {/* Expandable 4-District Map Legend Popover (Click Radar or Press M) */}
              {mapOpen && (
                <div className="pointer-events-auto !absolute left-0 top-full mt-2 w-64 sm:w-72 max-h-[calc(var(--app-h,100dvh)-5rem)] overflow-y-auto rounded-2xl comic-panel p-3 space-y-2 z-30">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-display text-sm text-[#0d261e]">
                      <MapIcon className="w-4 h-4 text-emerald-700" />
                      {lang === 'pt' ? `Bairros de ${hud.cityName}` : `${hud.cityName} Districts`}
                    </span>
                    <button
                      type="button"
                      onClick={() => setMapOpen(false)}
                      aria-label={lang === 'pt' ? 'Fechar mapa' : 'Close map'}
                      className="w-9 h-9 shrink-0 flex items-center justify-center rounded-lg bg-[#efe0bb] border border-[#0d261e] cursor-pointer"
                    >
                      <X className="w-4 h-4 text-[#0d261e]" />
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-1.5">
                    {QUADRANT_ORDER.map((qId) => {
                      const d = districtsById[qId];
                      if (!d) return null;
                      const isHere = hud.currentDistrictId === qId;
                      return (
                        <div
                          key={qId}
                          className={`rounded-xl border-2 px-2 py-1.5 text-left ${
                            d.completed
                              ? 'bg-emerald-200 border-[#0d261e]'
                              : isHere
                                ? 'bg-[#fef3c7] border-[#0d261e]'
                                : 'bg-[#fffdf7] border-[#0d261e]/60'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="font-display text-xs text-[#0d261e] truncate">{tText(d.short, lang)}</span>
                            <span className="text-[10px] font-black text-emerald-900 shrink-0">
                              {d.completed ? '✓' : `${d.fixed}/${d.target}`}
                            </span>
                          </div>
                          <div className="text-[9px] font-bold text-[#2b5244] truncate">
                            {d.completed
                              ? lang === 'pt'
                                ? 'Solarpunk!'
                                : 'Liberated!'
                              : isHere
                                ? lang === 'pt'
                                  ? 'Você está aqui'
                                  : 'You are here'
                                : lang === 'pt'
                                  ? 'Falta resolver'
                                  : 'Needs fixing'}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  <p className="text-[10px] font-bold text-[#2b5244] text-center">
                    {lang === 'pt'
                      ? 'Verde = concluído • Pontos dourados = missões faltantes'
                      : 'Green = complete • Gold dots = remaining objectives'}
                    {hud.meter.icon === 'forest' &&
                      (lang === 'pt' ? ' • Quadrados laranja = garimpos' : ' • Orange squares = mining camps')}
                    {hud.meter.icon === 'votes' &&
                      (lang === 'pt'
                        ? ' • Círculos: verde = sua bancada, roxo = do lobby'
                        : ' • Circles: green = your caucus, purple = the lobby’s')}
                  </p>
                </div>
              )}
            </div>

            {/* Centered Avatar + Floating Inked HP Cluster (compact max-w-xl on wide desktop) */}
            <div className="flex items-start gap-2 sm:gap-2.5 flex-1 min-w-0 max-w-xl short-landscape:max-w-[min(27rem,52vw)] mx-auto">
              {/* Unified Portrait with XP ring + level badge */}
              <HeroAvatarXpRing
                level={hud.level}
                xpPct={xpPct}
                shielded={shielded}
                title={`${tText(UI_STRINGS.level, lang)} ${hud.level} • XP ${Math.round(xpPct)}%`}
                topLeftBadge={
                  hud.reviveToken === 'ready' ? (
                    <span
                      className="absolute -top-1 -left-1 w-6 h-6 rounded-full bg-lime-300 border-2 border-[#0d261e] grid place-items-center text-xs leading-none shadow-[0_2px_0_#0d261e]"
                      title={
                        lang === 'pt'
                          ? 'Reviver pronto: o povo te levanta 1 vez'
                          : 'Revive ready: the people lift you up once'
                      }
                      aria-label={lang === 'pt' ? 'Reviver pronto' : 'Revive ready'}
                    >
                      ✊
                    </span>
                  ) : undefined
                }
              />

              {/* Unified HP, gratitude and mission stats bar */}
              <UnifiedHpCluster
                hp={hud.hp}
                maxHp={hud.maxHp}
                shieldSec={hud.shieldSec}
                backdropClass={hud.meter.icon === 'votes' ? 'rounded-xl bg-[#0d261e]/55 px-2 py-1' : ''}
                rightHeader={
                  <>
                    {hud.comboMult > 1 && (
                      <span
                        key={hud.comboSeq}
                        className={`inline-flex items-center gap-0.5 rounded-full border-2 border-[#0d261e] px-1.5 py-[1px] text-[10px] sm:text-xs font-black leading-tight tabular-nums shadow-[0_2px_0_#0d261e] [text-shadow:none] ${
                          hud.comboMult >= 2
                            ? 'bg-gradient-to-r from-orange-500 via-amber-400 to-yellow-300 text-[#0d261e]'
                            : hud.comboMult >= 1.5
                              ? 'bg-gradient-to-r from-amber-400 to-yellow-300 text-[#0d261e]'
                              : 'bg-amber-200 text-[#0d261e]'
                        } ${hud.comboDir === 'up' ? 'animate-combo-pop' : hud.comboDir === 'down' ? 'animate-combo-shake' : ''}`}
                        title={
                          lang === 'pt'
                            ? `Combo ${formatCombo(hud.comboMult)} em Gratidão e Pontos`
                            : `${formatCombo(hud.comboMult)} Gratitude & Score combo`
                        }
                      >
                        <span aria-hidden>🔥</span>
                        {formatCombo(hud.comboMult)}
                      </span>
                    )}
                    {hud.reviveToken === 'ready' && (
                      <span
                        data-hud-revive-badge
                        className="inline-flex items-center gap-0.5 rounded-full border-[1.5px] border-[#0d261e] bg-gradient-to-b from-[#fef08a] to-[#facc15] px-1.5 py-[1px] text-[10px] sm:text-xs font-black text-[#0d261e] leading-tight shadow-[0_2px_0_#0d261e] [text-shadow:none]"
                        title={
                          lang === 'pt' ? 'Reviver pronto (1 tentativa restante)' : 'Revive ready (1 attempt remaining)'
                        }
                      >
                        <img src={ICON_REVIVE} alt="" className="w-4 h-4 object-contain shrink-0" />
                        <span>1</span>
                      </span>
                    )}
                    <span
                      className="inline-flex items-center gap-1 text-amber-200"
                      title={lang === 'pt' ? 'Gratidão' : 'Gratitude'}
                    >
                      <GratitudeCrestIcon className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
                      {hud.gratitude}
                    </span>
                  </>
                }
                subRow={
                  <div className="flex items-center flex-wrap gap-x-1 gap-y-0.5 sm:gap-x-1.5 min-w-0 text-[11px] sm:text-xs lg:text-sm short-landscape:text-[10px] short-landscape:flex-nowrap short-landscape:overflow-hidden">
                    <button
                      type="button"
                      data-hud-map-badge
                      onClick={() => setMapOpen((v) => !v)}
                      className="pointer-events-auto inline-flex items-center gap-1 rounded-md bg-[#0d261e]/90 border border-[#fde047]/65 px-1.5 py-[1px] text-[10px] sm:text-[11px] font-black text-[#fef08a] [text-shadow:none] cursor-pointer hover:bg-[#14392d] max-w-[130px] sm:max-w-[185px] truncate shrink-0"
                      title={
                        lang === 'pt'
                          ? 'Mapa e Fase atual (clique para abrir o mapa)'
                          : 'Current Map & Phase (click to open map)'
                      }
                    >
                      <span className="truncate">
                        {(() => {
                          const m = getMap(hud.mapId);
                          return hud.daily
                            ? `M${m.order} • ${hud.cityName}`
                            : lang === 'pt'
                              ? `M${m.order} • ${hud.cityName} • Ato II`
                              : `M${m.order} • ${hud.cityName} • Act II`;
                        })()}
                      </span>
                    </button>
                    <span
                      className={`inline-flex items-center gap-0.5 whitespace-nowrap shrink-0 ${
                        (hud.meter.icon === 'forest' || hud.meter.icon === 'votes') && solarPct < 25
                          ? 'text-rose-300 animate-pulse'
                          : 'text-lime-200'
                      }`}
                      title={hud.meter.label[lang]}
                    >
                      <MeterIcon icon={hud.meter.icon} className="w-3.5 h-3.5 shrink-0" />
                      {Math.round(solarPct)}%
                    </span>
                    <div className="hidden sm:block relative flex-1 min-w-[24px] max-w-[120px] h-1.5 bg-[#0d261e] rounded-full overflow-hidden border border-[#0d261e]">
                      <MeterFill
                        pct={Math.max(3, solarPct)}
                        fillClass={
                          (hud.meter.icon === 'forest' || hud.meter.icon === 'votes') && solarPct < 25
                            ? 'bg-gradient-to-r from-rose-600 via-red-500 to-amber-400'
                            : 'bg-gradient-to-r from-emerald-400 via-lime-300 to-yellow-300'
                        }
                        durationClass="duration-300"
                      />
                    </div>
                    {hud.daily ? (
                      <span
                        data-daily-hud-timer
                        className={`rounded-md px-1.5 py-[1px] whitespace-nowrap shrink-0 font-black [text-shadow:none] ${
                          hud.daily.secLeft <= 15
                            ? 'bg-rose-400 text-[#0d261e] animate-pulse'
                            : 'bg-[#fde047] text-[#0d261e]'
                        }`}
                        title={
                          hud.daily.isPractice
                            ? lang === 'pt'
                              ? 'Desafio do Dia (Treino)'
                              : 'Daily Challenge (Practice)'
                            : lang === 'pt'
                              ? 'Desafio do Dia (5:00)'
                              : 'Daily Challenge (5:00)'
                        }
                      >
                        {hud.daily.isPractice ? (lang === 'pt' ? 'TREINO ' : 'PRAC ') : '⏱ '}
                        {formatTime(hud.daily.secLeft)}
                      </span>
                    ) : hud.overtime ? (
                      <span className="rounded-md bg-amber-300 text-[#0d261e] px-1 whitespace-nowrap shrink-0 animate-pulse [text-shadow:none]">
                        {lang === 'pt' ? 'PRORROG.' : 'OT'} {formatTime(hud.overtime.secLeft)}
                      </span>
                    ) : (
                      <span className="whitespace-nowrap shrink-0">{formatTime(hud.timeSurvivedSec)}</span>
                    )}
                    {hud.daily && hud.daily.twists.length > 0 && (
                      <span
                        className="inline-flex items-center gap-0.5 rounded-md bg-[#0d261e]/85 border border-[#fde047]/60 px-1 py-[1px] text-[10px] leading-none [text-shadow:none] shrink-0"
                        title={hud.daily.twists.map((tId) => tText(DAILY_TWISTS_BY_ID[tId].name, lang)).join(' • ')}
                      >
                        {hud.daily.twists.map((tId) => (
                          <span key={tId} aria-hidden>
                            {DAILY_TWISTS_BY_ID[tId].icon}
                          </span>
                        ))}
                      </span>
                    )}
                    <span
                      className="whitespace-nowrap truncate min-w-0 text-emerald-200"
                      title={currentDistrict ? tText(currentDistrict.name, lang) : hud.cityName}
                    >
                      F{hud.phase}•{completedDistricts}/4
                    </span>
                    {hud.activePacts.length > 0 && (
                      <span
                        className="inline-flex items-center gap-0.5 rounded-full bg-rose-950/90 border border-rose-400 px-1.5 py-[1px] text-[10px] font-black text-[#fde047] leading-none [text-shadow:none] shrink-0"
                        title={
                          (lang === 'pt' ? 'Mandato Difícil: ' : 'Hard Mandate: ') +
                          hud.activePacts.map((p) => tText(PACTS_BY_ID[p].name, lang)).join(' • ') +
                          ` (+${pactBonusPct(hud.activePacts)}%)`
                        }
                      >
                        {hud.activePacts.map((p) => (
                          <span key={p} aria-hidden>
                            {PACTS_BY_ID[p].icon}
                          </span>
                        ))}
                        <span className="text-[9px] text-rose-200">+{pactBonusPct(hud.activePacts)}%</span>
                      </span>
                    )}
                    <span className="whitespace-nowrap shrink-0 text-amber-200 ml-auto">
                      {formatScore(hud.score, lang)}
                    </span>
                  </div>
                }
              />
            </div>

            <UnifiedPauseButton lang={lang} onPause={onPause} />
          </div>

          {/* The build (weapons, items, revive, laws) lives in the pause menu; districts on the minimap. */}

          {/* Non-Blocking Auto-Upgrade Toast Banner */}
          {hud.autoUpgradeToast && !hud.boss && !compactNotifs && (
            <div
              role="status"
              aria-live="polite"
              className="animate-modal-pop mx-auto inline-flex items-center gap-2 rounded-2xl comic-hud-plaque border-[3px] px-3.5 py-1.5 bg-[#fef9c3]"
            >
              {hud.autoUpgradeToast.weaponId ? (
                <WeaponEmblem
                  id={hud.autoUpgradeToast.weaponId}
                  className="w-8 h-8 rounded-xl border-2 shadow-none p-0.5"
                />
              ) : hud.autoUpgradeToast.passiveId ? (
                <PassiveEmblem
                  id={hud.autoUpgradeToast.passiveId}
                  className="w-8 h-8 rounded-xl border-2 shadow-none p-0.5"
                />
              ) : (
                <span className="w-8 h-8 rounded-xl border-2 border-[#0d261e] bg-white grid place-items-center text-lg">
                  {hud.autoUpgradeToast.icon}
                </span>
              )}
              <div className="text-left">
                <div className="text-[9px] font-black uppercase tracking-wider text-emerald-800 leading-none">
                  {lang === 'pt' ? 'AUTO-UPGRADE ATIVADO' : 'AUTO-UPGRADE'}
                </div>
                <div className="font-display text-sm lg:text-base text-[#0d261e] leading-tight">
                  {tText(hud.autoUpgradeToast.label, lang)}
                </div>
              </div>
            </div>
          )}

          {/* Persistent Critical Meter Danger Pill (NEVER hidden by boss bar or compactNotifs) */}
          {(hud.meter.icon === 'votes' || hud.meter.icon === 'forest') && solarPct < 20 && !hud.defeatOverlay && (
            <div
              role="alert"
              className="mx-auto inline-flex items-center gap-1.5 rounded-full border-2 border-[#0d261e] bg-gradient-to-r from-rose-600 to-red-600 shadow-[0_3px_0_#0d261e] px-3 py-1 text-white animate-pulse"
            >
              <span aria-hidden className="text-sm leading-none">
                {hud.boss ? '🛡️' : '⚠️'}
              </span>
              <span className="font-display text-[11px] sm:text-xs uppercase tracking-wide">
                {hud.boss
                  ? hud.meter.icon === 'votes'
                    ? lang === 'pt'
                      ? `Votos (${Math.round(solarPct)}%) pausados durante o chefe`
                      : `Votes (${Math.round(solarPct)}%) paused during boss`
                    : lang === 'pt'
                      ? `Floresta (${Math.round(solarPct)}%) pausada durante o chefe`
                      : `Forest (${Math.round(solarPct)}%) paused during boss`
                  : hud.meter.icon === 'votes'
                    ? lang === 'pt'
                      ? `VOTOS EM PERIGO (${Math.round(solarPct)}%) — Retome as bancadas!`
                      : `VOTES CRITICAL (${Math.round(solarPct)}%) — Retake caucuses!`
                    : lang === 'pt'
                      ? `FLORESTA EM PERIGO (${Math.round(solarPct)}%) — Apague os focos!`
                      : `FOREST CRITICAL (${Math.round(solarPct)}%) — Put out fires!`}
              </span>
            </div>
          )}

          {/* Boss HP Bar: one compact crimson line (the subtitle shows once in the spawn warning) */}
          {hud.boss && (
            <div className="w-full max-w-md lg:max-w-lg mx-auto rounded-xl bg-gradient-to-b from-rose-600 to-red-700 border-2 border-[#0d261e] shadow-[0_3px_0_#0d261e] px-2.5 lg:px-4 py-1 text-white">
              <div className="flex items-center gap-2 text-[11px] lg:text-sm font-black leading-none mb-1">
                <span className="font-display truncate uppercase tracking-wide text-xs lg:text-base game-title-shadow min-w-0 flex-1">
                  {tText(hud.boss.name, lang)}
                </span>
                {hud.boss.lockSecLeft !== null && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] lg:text-xs bg-[#0d261e] shrink-0 ${
                      hud.boss.lockSecLeft <= 3 ? 'text-yellow-300 animate-pulse' : 'text-rose-200'
                    }`}
                    title={lang === 'pt' ? 'Arena trancada' : 'Arena locked'}
                  >
                    🔒 {hud.boss.lockSecLeft}s
                  </span>
                )}
                <span className="tabular-nums shrink-0">
                  {hud.boss.hp}/{hud.boss.maxHp}
                </span>
              </div>
              <div className="relative w-full h-2 lg:h-3 bg-[#0d261e] rounded-full overflow-hidden">
                <MeterFill
                  pct={(hud.boss.hp / Math.max(1, hud.boss.maxHp)) * 100}
                  fillClass="bg-gradient-to-r from-yellow-300 via-amber-400 to-orange-500"
                  durationClass="duration-100"
                />
              </div>
            </div>
          )}

          {/* Active Mid-Run Pop-Up Event Chip (Fake News countdown, Escolta cart HP, Feira timer) */}
          {hud.activeEvent && !hud.boss && (
            <div className="w-full max-w-xs sm:max-w-sm mx-auto" data-event-chip={hud.activeEvent.kind}>
              {hud.activeEvent.kind === 'fake_news' && (
                <div className="mx-auto w-fit inline-flex items-center gap-2 rounded-full border-2 border-[#0d261e] bg-gradient-to-r from-fuchsia-600 via-pink-500 to-rose-500 shadow-[0_3px_0_#0d261e] px-3 py-1 text-white">
                  <span aria-hidden className="text-sm leading-none">
                    📰
                  </span>
                  <span className="font-display text-xs sm:text-sm uppercase tracking-wide">
                    {lang === 'pt' ? 'Fake News' : 'Fake News'}
                  </span>
                  <span className="rounded-full bg-[#fef08a] text-[#0d261e] border border-[#0d261e] px-1.5 py-[1px] text-[10px] sm:text-xs font-black leading-none">
                    +50% XP &amp; ✦
                  </span>
                  <span className="rounded-full bg-[#0d261e] text-[#fde047] px-1.5 py-[1px] text-[11px] font-black tabular-nums leading-none">
                    {hud.activeEvent.secLeft}s
                  </span>
                </div>
              )}
              {hud.activeEvent.kind === 'feira' && (
                <div className="mx-auto w-fit inline-flex items-center gap-1.5 rounded-full border-2 border-[#0d261e] bg-gradient-to-r from-amber-300 to-yellow-200 shadow-[0_3px_0_#0d261e] px-3 py-1 text-[#0d261e]">
                  <span aria-hidden className="text-sm leading-none">
                    🎪
                  </span>
                  <span className="font-display text-xs sm:text-sm uppercase">
                    {lang === 'pt' ? 'Feira Livre' : 'Street Fair'}
                  </span>
                  <span className="rounded-full bg-[#0d261e] text-[#fde047] px-1.5 py-[1px] text-[11px] font-black tabular-nums leading-none">
                    {hud.activeEvent.secLeft}s
                  </span>
                </div>
              )}
              {hud.activeEvent.kind === 'escolta' && (
                <div className="rounded-xl border-2 border-[#0d261e] bg-gradient-to-b from-[#fef3c7] to-[#fde68a] shadow-[0_3px_0_#0d261e] px-2.5 py-1 text-[#0d261e]">
                  <div className="flex items-center justify-between gap-2 text-[11px] font-black leading-none mb-1">
                    <span className="inline-flex items-center gap-1 font-display text-xs uppercase truncate">
                      <span aria-hidden>🛒</span>
                      {hud.activeEvent.escorting
                        ? lang === 'pt'
                          ? 'Escoltando Baú'
                          : 'Escorting Chest'
                        : lang === 'pt'
                          ? 'Escolta (fique perto!)'
                          : 'Escort (stay close!)'}
                    </span>
                    <span className="inline-flex items-center gap-1.5 shrink-0 tabular-nums">
                      <span className="text-emerald-900">{Math.round((hud.activeEvent.progress ?? 0) * 100)}%</span>
                      <span className="rounded-full bg-[#0d261e] text-[#fde047] px-1.5 py-[1px] text-[10px]">
                        {hud.activeEvent.secLeft}s
                      </span>
                    </span>
                  </div>
                  <div className="relative w-full h-2 bg-[#0d261e] rounded-full overflow-hidden">
                    <MeterFill
                      pct={((hud.activeEvent.hp ?? 0) / Math.max(1, hud.activeEvent.maxHp ?? 1)) * 100}
                      fillClass="bg-gradient-to-r from-emerald-500 via-lime-400 to-yellow-300"
                      durationClass="duration-150"
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Active Civic Fix Progress */}
          {hud.activeFix && (
            <div className="w-full max-w-xs lg:max-w-sm mx-auto rounded-2xl comic-hud-plaque px-3.5 py-1.5 lg:py-2">
              <div className="flex justify-between text-xs lg:text-sm font-black text-[#0d261e] mb-1">
                <span className="truncate">{tText(hud.activeFix.action, lang)}</span>
                <span className="tabular-nums ml-2 text-emerald-800">{Math.round(hud.activeFix.progress * 100)}%</span>
              </div>
              <div className="relative w-full h-2.5 lg:h-3 bg-[#0d261e] rounded-full overflow-hidden">
                <MeterFill
                  pct={hud.activeFix.progress * 100}
                  fillClass="bg-gradient-to-r from-yellow-300 to-emerald-400"
                />
              </div>
            </div>
          )}

          {/* Citizen Vignette / Gabriel Bark Toast */}
          {hud.vignetteText && !hud.boss && !hud.autoUpgradeToast && !compactNotifs && (
            <div
              role="status"
              aria-live="polite"
              className="mx-auto max-w-md lg:max-w-lg rounded-2xl comic-hud-plaque px-3.5 py-1.5 text-xs sm:text-sm font-extrabold text-[#0d261e] text-center"
            >
              {hud.vignetteText}
            </div>
          )}

          {/* One-time contextual hint (tap to dismiss) */}
          {hud.hintText && hud.hintText !== dismissedHint && (
            <button
              type="button"
              onClick={() => setDismissedHint(hud.hintText)}
              className={`pointer-events-auto block rounded-2xl border-2 border-[#0d261e] bg-sky-100 shadow-[0_3px_0_#0d261e] font-extrabold text-[#0d261e] cursor-pointer ${
                compactNotifs
                  ? 'self-start max-w-[85%] px-2.5 py-1 text-[11px] leading-snug text-left'
                  : 'mx-auto max-w-md lg:max-w-lg px-3.5 py-1.5 text-xs sm:text-sm text-center'
              }`}
            >
              {hud.hintText} <span className="opacity-60">✕</span>
            </button>
          )}

          {/* Celebration / District Liberation Comic Ribbon */}
          {hud.bannerText && !hud.boss && !compactNotifs && (
            <div
              role="status"
              aria-live="polite"
              className="mx-auto comic-ribbon-gold rounded-2xl font-display text-sm sm:text-base lg:text-lg px-4 lg:px-6 py-1 text-center"
            >
              {hud.bannerText}
            </div>
          )}

          {/* Compact in-run Medal Earned Toast (top-left compact-pill style, never covers hero) */}
          {medalToast && (
            <div className="flex flex-col items-start max-w-3xl w-full mx-auto">
              <div
                role="status"
                data-medal-toast={medalToast.id}
                className="animate-modal-pop inline-flex items-center gap-1.5 max-w-[90%] rounded-full border-2 border-[#0d261e] bg-gradient-to-r from-[#fef08a] via-[#fde047] to-[#facc15] shadow-[0_2px_0_#0d261e] pl-0.5 pr-2.5 py-0.5"
              >
                <span
                  className="w-6 h-6 rounded-full bg-[#0d261e] border border-[#fde047] grid place-items-center text-sm leading-none shrink-0"
                  aria-hidden
                >
                  {medalToast.icon}
                </span>
                <span className="text-[10px] font-black uppercase tracking-wider text-emerald-950 shrink-0">
                  {lang === 'pt' ? 'Conquista!' : 'Medal!'}
                </span>
                <span className="font-display text-xs sm:text-sm text-[#0d261e] truncate">
                  {tText(medalToast.name, lang)}
                </span>
                <span className="rounded-full bg-[#0d261e] px-1.5 py-[1px] text-[10px] font-black text-[#fde047] shrink-0 tabular-nums">
                  +{medalToast.gratitudeBonus} ✦
                </span>
              </div>
            </div>
          )}

          {/* Compact notifications: icon pills on the left, story lines behind 📜 */}
          {compactNotifs && (
            <div aria-live="polite" className="flex flex-col items-start gap-1 max-w-3xl w-full mx-auto">
              {hud.alerts
                .filter((a) => !(hud.boss && a.icon === '👑'))
                .map((a) => (
                  <div
                    key={a.id}
                    title={a.text}
                    className="animate-modal-pop inline-flex items-center gap-1.5 max-w-[85%] rounded-full border-2 border-[#0d261e] bg-[#fef3c7] shadow-[0_2px_0_#0d261e] pl-0.5 pr-2.5 py-0.5"
                  >
                    <span
                      className="w-6 h-6 rounded-full bg-[#fde047] border-2 border-[#0d261e] grid place-items-center text-sm leading-none shrink-0"
                      aria-hidden
                    >
                      {a.icon}
                    </span>
                    <span className="font-display text-xs sm:text-sm text-[#0d261e] uppercase truncate">{a.short}</span>
                  </div>
                ))}
              {hud.autoUpgradeToast && (
                <div className="inline-flex items-center gap-1.5 rounded-full border-2 border-[#0d261e] bg-[#fffaf0] shadow-[0_2px_0_#0d261e] pl-0.5 pr-2.5 py-0.5">
                  {hud.autoUpgradeToast.weaponId ? (
                    <WeaponEmblem
                      id={hud.autoUpgradeToast.weaponId}
                      className="w-6 h-6 rounded-full border-2 shadow-none p-0.5"
                    />
                  ) : hud.autoUpgradeToast.passiveId ? (
                    <PassiveEmblem
                      id={hud.autoUpgradeToast.passiveId}
                      className="w-6 h-6 rounded-full border-2 shadow-none p-0.5"
                    />
                  ) : (
                    <span
                      className="w-6 h-6 rounded-full border-2 border-[#0d261e] bg-white grid place-items-center text-sm"
                      aria-hidden
                    >
                      {hud.autoUpgradeToast.icon}
                    </span>
                  )}
                  <span className="font-display text-xs text-[#0d261e] truncate">
                    ↑ {tText(hud.autoUpgradeToast.label, lang)}
                  </span>
                </div>
              )}
              {hud.news.length > 0 && (
                <div className="flex items-start gap-1.5 max-w-[85%]">
                  <button
                    type="button"
                    onClick={() => setNewsOpen((o) => !o)}
                    aria-label={lang === 'pt' ? 'Notícias' : 'News'}
                    className={`pointer-events-auto relative w-10 h-10 shrink-0 rounded-full border-2 border-[#0d261e] bg-[#fffaf0] shadow-[0_2px_0_#0d261e] grid place-items-center text-base cursor-pointer ${
                      hud.vignetteText && !newsOpen ? 'animate-pulse ring-2 ring-[#fde047]' : ''
                    }`}
                  >
                    📜
                    <span className="absolute -top-1.5 -right-1.5 rounded-full bg-[#0d261e] px-1 text-[9px] font-black text-[#fde047] leading-tight tabular-nums">
                      {hud.news.length}
                    </span>
                  </button>
                  {newsOpen && (
                    <div className="animate-modal-pop rounded-xl comic-hud-plaque px-2.5 py-1 text-[11px] sm:text-xs font-extrabold text-[#0d261e] leading-snug">
                      {hud.news[hud.news.length - 1]}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Interactive Revive Prompt when falling with a ready Revive token */}
        {hud.revivePrompt && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label={lang === 'pt' ? hud.revivePrompt.titlePt : hud.revivePrompt.titleEn}
            className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-[#061812]/70 backdrop-blur-[2px] px-4"
          >
            <div className="animate-modal-pop max-w-md w-full rounded-3xl border-[3.5px] border-[#0d261e] bg-gradient-to-b from-[#fffaf0] to-[#f4ebd4] shadow-[0_8px_0_#0d261e] p-5 text-center space-y-3.5">
              <div className="flex items-center justify-center gap-3">
                <HeroPortraitBadge mood="resolute" className="w-16 h-16 shrink-0" />
                <div className="text-left min-w-0">
                  <div className="inline-block rounded-xl border-2 border-[#0d261e] bg-gradient-to-b from-rose-500 to-red-600 px-3 py-0.5 font-display text-lg sm:text-xl text-white uppercase tracking-wide shadow-[0_3px_0_#0d261e]">
                    {lang === 'pt' ? hud.revivePrompt.titlePt : hud.revivePrompt.titleEn}
                  </div>
                  <p className="text-xs sm:text-sm font-extrabold text-[#1c4234] mt-1 leading-snug">
                    {lang === 'pt' ? hud.revivePrompt.reasonPt : hud.revivePrompt.reasonEn}
                  </p>
                </div>
              </div>

              <div className="rounded-2xl border-2 border-[#0d261e] bg-gradient-to-r from-[#ecfdf5] via-[#fef9c3] to-[#ecfdf5] px-3.5 py-2.5 flex items-center gap-3 text-left">
                <img src={ICON_REVIVE} alt="" className="w-12 h-12 object-contain shrink-0 drop-shadow" />
                <div className="min-w-0">
                  <div className="font-display text-sm sm:text-base text-[#0d261e] leading-tight">
                    {lang === 'pt'
                      ? `${hud.revivePrompt.revivesLeft} Reviver restante`
                      : `${hud.revivePrompt.revivesLeft} Revive remaining`}
                  </div>
                  <p className="text-[11px] sm:text-xs font-bold text-[#1d4234] mt-0.5 leading-snug">
                    {hud.revivePrompt.cause === 'hp'
                      ? lang === 'pt'
                        ? 'O povo te levanta com 75% de vida, escudo e onda de impacto!'
                        : 'The people lift you up with 75% HP, shield, and shockwave!'
                      : hud.revivePrompt.cause === 'votes'
                        ? lang === 'pt'
                          ? 'Recupera os Votos para 25% e limpa bancadas do lobby próximas!'
                          : 'Restores Votes to 25% and clears nearby lobby caucuses!'
                        : lang === 'pt'
                          ? 'Salva a Floresta para 25% e apaga focos de fogo ao redor!'
                          : 'Restores Forest to 25% and extinguishes fires around you!'}
                  </p>
                </div>
              </div>

              <div className="flex flex-col gap-2 pt-0.5">
                <button
                  type="button"
                  data-gp-default="true"
                  data-revive-confirm
                  onClick={() => gameBus.emit('cmd:confirm_revive')}
                  className="comic-btn-gold w-full inline-flex items-center justify-center gap-2 rounded-2xl py-3 font-display text-lg text-[#0d261e] cursor-pointer"
                >
                  <img src={ICON_REVIVE} alt="" className="w-6 h-6 object-contain shrink-0" />
                  <span>{lang === 'pt' ? 'Reviver Agora!' : 'Revive Now!'}</span>
                  <KeyCap gamepad={gamepadActive} className="ml-1">
                    {gamepadActive ? 'A' : lang === 'pt' ? 'Espaço' : 'Space'}
                  </KeyCap>
                </button>
                <button
                  type="button"
                  data-gp-back="true"
                  data-revive-decline
                  onClick={() => gameBus.emit('cmd:decline_revive')}
                  className="comic-btn-cream w-full inline-flex items-center justify-center gap-1.5 rounded-xl py-2 font-display text-xs sm:text-sm text-[#0d261e]/85 cursor-pointer"
                >
                  <span>{lang === 'pt' ? 'Encerrar Partida' : 'End Run'}</span>
                  {gamepadActive && <KeyCap gamepad>B</KeyCap>}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Dramatic 1.2s slow-mo defeat callout before GameOverModal opens */}
        {hud.defeatOverlay && (
          <div
            role="alert"
            className="pointer-events-none fixed inset-0 z-40 flex items-center justify-center bg-rose-950/35 px-4"
          >
            <div className="animate-modal-pop max-w-md w-full rounded-3xl border-[3.5px] border-[#0d261e] bg-gradient-to-b from-[#fffaf0] to-[#fde68a] shadow-[0_6px_0_#0d261e] px-5 py-4 text-center space-y-1.5">
              <div className="inline-block rounded-xl border-2 border-[#0d261e] bg-gradient-to-b from-rose-500 to-red-600 px-4 py-1 font-display text-xl sm:text-2xl text-white uppercase tracking-wide shadow-[0_3px_0_#0d261e]">
                {lang === 'pt' ? hud.defeatOverlay.titlePt : hud.defeatOverlay.titleEn}
              </div>
              <p className="text-sm sm:text-base font-black text-[#0d261e]">
                {lang === 'pt' ? hud.defeatOverlay.reasonPt : hud.defeatOverlay.reasonEn}
              </p>
            </div>
          </div>
        )}

        {/* DESKTOP / MOUSE ACTION STACK (pinned bottom-right so top notifications never push Dash off-screen) */}
        {!touchHud.touch && (
          <div className="pointer-events-none absolute inset-x-0 bottom-0 safe-x sm:[--safe-x-min:1.25rem] lg:[--safe-x-min:1.75rem] short-landscape:[--safe-x-min:0.625rem] safe-bottom flex items-end justify-end">
            <div className="pointer-events-auto flex flex-col items-center gap-2 sm:gap-2.5 mb-0.5 short-landscape:grid short-landscape:grid-cols-3 short-landscape:grid-rows-2 short-landscape:items-end short-landscape:justify-items-center short-landscape:gap-1.5 short-landscape:mb-0">
              <SkillSlot
                hotkey={gamepadActive ? 'X' : 2}
                gamepad={gamepadActive}
                kind="allies"
                enabled={canAlly}
                activeClass="comic-btn-emerald"
                onPress={onBuyAlly}
                className="short-landscape:col-start-1 short-landscape:row-start-1"
                label={lang === 'pt' ? 'Apoio' : 'Ally'}
                showLabel={showSkillLabels}
                hint={
                  hud.shop.maxAlliesReached
                    ? lang === 'pt'
                      ? 'equipe cheia'
                      : 'team is full'
                    : lang === 'pt'
                      ? `chame um aliado (${hud.shop.allyCost} ✦)`
                      : `hire an ally (${hud.shop.allyCost} ✦)`
                }
                corner={`${hud.alliesCount}/${hud.maxAllies}`}
                badge={hud.shop.maxAlliesReached ? 'MAX' : <CrestCost n={hud.shop.allyCost} />}
                progress={hud.shop.maxAlliesReached ? 0 : hud.gratitude / Math.max(1, hud.shop.allyCost)}
              />
              <SkillSlot
                hotkey={gamepadActive ? 'Y' : 3}
                gamepad={gamepadActive}
                kind="law"
                enabled={canLaw}
                activeClass="comic-btn-gold animate-gold-glow"
                onPress={onOpenLawShop}
                className="short-landscape:col-start-2 short-landscape:row-start-1"
                label={lang === 'pt' ? 'Lei' : 'Law'}
                showLabel={showSkillLabels}
                hint={lang === 'pt' ? `aprove uma lei (${hud.shop.lawCost} ✦)` : `pass a law (${hud.shop.lawCost} ✦)`}
                badge={hud.shop.canPassMoreLaws ? <CrestCost n={hud.shop.lawCost} /> : 'MAX'}
                progress={hud.shop.canPassMoreLaws ? hud.gratitude / Math.max(1, hud.shop.lawCost) : 0}
              />
              <SkillSlot
                hotkey={gamepadActive ? 'B' : 4}
                gamepad={gamepadActive}
                kind="mutirao"
                enabled={canMutirao}
                activeClass="comic-btn-gold animate-gold-glow"
                onPress={onTriggerMutirao}
                className="short-landscape:col-start-2 short-landscape:row-start-2"
                label="Mutirão"
                showLabel={showSkillLabels}
                hint={
                  lang === 'pt'
                    ? `ataque coletivo na tela toda (${hud.shop.mutiraoCost} ✦)`
                    : `screen-wide team strike (${hud.shop.mutiraoCost} ✦)`
                }
                badge={
                  hud.shop.mutiraoCooldownRatio < 0.99 ? (
                    `${Math.round(hud.shop.mutiraoCooldownRatio * 100)}%`
                  ) : (
                    <CrestCost n={hud.shop.mutiraoCost} />
                  )
                }
                progress={Math.min(hud.shop.mutiraoCooldownRatio, hud.gratitude / Math.max(1, hud.shop.mutiraoCost))}
              />
              <SkillSlot
                hotkey={gamepadActive ? 'LB' : 1}
                gamepad={gamepadActive}
                kind="heal"
                enabled={canHeal}
                activeClass="comic-btn-emerald"
                onPress={onBuyHeal}
                className="short-landscape:col-start-1 short-landscape:row-start-2"
                label={lang === 'pt' ? 'Vida' : 'Heal'}
                showLabel={showSkillLabels}
                hint={
                  hud.shop.healDisabled
                    ? lang === 'pt'
                      ? 'desativado no Desafio do Dia'
                      : 'disabled in Daily Challenge'
                    : !hud.shop.healUseful
                      ? lang === 'pt'
                        ? 'vida já está cheia'
                        : 'health is full'
                      : lang === 'pt'
                        ? `cura (${hud.shop.healCost} ✦)`
                        : `heal (${hud.shop.healCost} ✦)`
                }
                badge={
                  hud.shop.healDisabled ? (
                    lang === 'pt' ? (
                      'BLOQ.'
                    ) : (
                      'OFF'
                    )
                  ) : !hud.shop.healUseful ? (
                    lang === 'pt' ? (
                      'CHEIO'
                    ) : (
                      'FULL'
                    )
                  ) : (
                    <CrestCost n={hud.shop.healCost} />
                  )
                }
                progress={
                  !hud.shop.healDisabled && hud.shop.healUseful ? hud.gratitude / Math.max(1, hud.shop.healCost) : 0
                }
              />
              <div className="relative mt-1 short-landscape:mt-0 short-landscape:col-start-3 short-landscape:row-start-2">
                <KeyCap
                  gamepad={gamepadActive}
                  className={`absolute top-1/2 ${gamepadActive ? '-left-6' : '-left-12'} -translate-y-1/2 z-10 h-6 px-1.5 text-[11px] short-landscape:!hidden`}
                >
                  {gamepadActive ? 'A' : lang === 'pt' ? 'Espaço' : 'Space'}
                </KeyCap>
                <button
                  type="button"
                  {...pressHandlers(onDash)}
                  aria-label={
                    dashReady
                      ? lang === 'pt'
                        ? 'Dash (pronto)'
                        : 'Dash (ready)'
                      : lang === 'pt'
                        ? 'Dash (em recarga)'
                        : 'Dash (cooling down)'
                  }
                  aria-disabled={!dashReady}
                  className={`pointer-events-auto relative w-[60px] h-[60px] sm:w-[72px] sm:h-[72px] lg:w-[82px] lg:h-[82px] short-landscape:w-[56px] short-landscape:h-[56px] rounded-full flex flex-col items-center justify-center font-display ${
                    dashReady ? 'arcade-dash-gold cursor-pointer' : 'comic-btn-disabled'
                  }`}
                >
                  {!dashReady && (
                    <svg className="absolute inset-0 w-full h-full -rotate-90" viewBox="0 0 60 60">
                      <circle cx="30" cy="30" r={dashR} stroke="rgba(13,38,30,0.16)" strokeWidth="4" fill="none" />
                      <circle
                        cx="30"
                        cy="30"
                        r={dashR}
                        stroke="#059669"
                        strokeWidth="4"
                        fill="none"
                        strokeDasharray={dashCirc}
                        strokeDashoffset={dashOffset}
                        strokeLinecap="round"
                      />
                    </svg>
                  )}
                  <Zap
                    className={`w-5 h-5 sm:w-6 sm:h-6 lg:w-7 lg:h-7 short-landscape:w-5 short-landscape:h-5 ${
                      dashReady ? 'fill-[#0d261e] text-[#0d261e]' : 'text-[#3a5449]'
                    }`}
                  />
                  <span className="text-[10px] sm:text-[11px] lg:text-sm short-landscape:text-[9px] tracking-wider leading-none mt-0.5">
                    {tText(UI_STRINGS.dash, lang)}
                  </span>
                </button>
              </div>
            </div>
          </div>
        )}
      </UiScale>

      {touchHud.touch && (
        <TouchActionCluster
          vw={touchHud.vw}
          vh={touchHud.vh}
          hand={touchHud.hand}
          scale={touchHud.scale}
          gamepadActive={gamepadActive}
          dash={{
            label: tText(UI_STRINGS.dash, lang),
            ariaLabel: dashReady
              ? lang === 'pt'
                ? 'Dash (pronto)'
                : 'Dash (ready)'
              : lang === 'pt'
                ? 'Dash (em recarga)'
                : 'Dash (cooling down)',
            cooldownRatio: 1 - Math.max(0, Math.min(1, hud.dashCooldownRatio)),
            onPress: onDash,
            gpKey: 'A',
          }}
          arc={[
            {
              id: 'ally',
              ariaLabel: `${allyLabel}: ${allyHint}`,
              ready: canAlly,
              readyClass: 'comic-btn-emerald',
              icon: <HudActionComicIcon kind="allies" className="w-full h-full" />,
              label: hud.shop.maxAlliesReached ? 'MAX' : <CrestCost n={hud.shop.allyCost} />,
              onPress: onBuyAlly,
              lockedTip: `${allyLabel}: ${allyHint}`,
              progress: hud.shop.maxAlliesReached ? 0 : hud.gratitude / Math.max(1, hud.shop.allyCost),
              corner: `${hud.alliesCount}/${hud.maxAllies}`,
              gpKey: 'X',
            },
            {
              id: 'law',
              ariaLabel: `${lawLabel}: ${lawHint}`,
              ready: canLaw,
              readyClass: 'comic-btn-gold animate-gold-glow',
              icon: <HudActionComicIcon kind="law" className="w-full h-full" />,
              label: hud.shop.canPassMoreLaws ? <CrestCost n={hud.shop.lawCost} /> : 'MAX',
              onPress: onOpenLawShop,
              lockedTip: `${lawLabel}: ${lawHint}`,
              progress: hud.shop.canPassMoreLaws ? hud.gratitude / Math.max(1, hud.shop.lawCost) : 0,
              gpKey: 'Y',
            },
            {
              id: 'mutirao',
              ariaLabel: `Mutirão: ${mutiraoHint}`,
              ready: canMutirao,
              readyClass: 'comic-btn-gold animate-gold-glow',
              icon: <HudActionComicIcon kind="mutirao" className="w-full h-full" />,
              label: mutiraoBadge,
              onPress: onTriggerMutirao,
              lockedTip: `Mutirão: ${mutiraoHint}`,
              progress: Math.min(hud.shop.mutiraoCooldownRatio, hud.gratitude / Math.max(1, hud.shop.mutiraoCost)),
              gpKey: 'B',
            },
          ]}
          outer={{
            id: 'heal',
            ariaLabel: `${healLabel}: ${healHint}`,
            ready: canHeal,
            readyClass: 'comic-btn-emerald',
            icon: <HudActionComicIcon kind="heal" className="w-full h-full" />,
            label: healBadge,
            onPress: onBuyHeal,
            lockedTip: `${healLabel}: ${healHint}`,
            progress:
              !hud.shop.healDisabled && hud.shop.healUseful ? hud.gratitude / Math.max(1, hud.shop.healCost) : 0,
            gpKey: 'LB',
          }}
        />
      )}
    </div>
  );
}
