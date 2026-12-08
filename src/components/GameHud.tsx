import { useEffect, useState, type ReactNode } from 'react';
import { KeyCap } from './KeyCap';
import { Pause, Shield, Heart, Zap, MapPin, Check, Map as MapIcon, X } from 'lucide-react';
import { useHudSnapshot } from '../game/hudStore';
import type { DistrictId, HudSnapshot } from '../game/types';
import type { WeaponId } from '../data/weapons';
import { PASSIVES_BY_ID, type PassiveId } from '../data/passives';
import { UI_STRINGS, tText, type Lang } from '../i18n/translations';
import { formatTime, formatScore } from '../services/shareCard';
import { LAWS } from '../data/laws';
import { GratitudeCrestIcon, HudActionComicIcon, MeterIcon, WeaponChip, WeaponEmblem, type HudActionIconKind } from './GameIcons';

interface GameHudProps {
  lang: Lang;
  onPause: () => void;
  onDash: () => void;
  onBuyHeal: () => void;
  onBuyAlly: () => void;
  onOpenLawShop: () => void;
  onTriggerMutirao: () => void;
  onToggleAutoUpgrade: () => void;
}

const QUADRANT_ORDER: DistrictId[] = ['nw', 'ne', 'sw', 'se'];

/**
 * A full-width gradient fill revealed by sliding an ink-coloured cover with `transform`,
 * so HUD bars animate on the compositor instead of re-laying-out `width` ~10×/s.
 * The gradient is cropped (not squashed), exactly like a width-based fill.
 * The parent must be `relative overflow-hidden` with a `bg-[#0d261e]` track.
 */
function MeterFill({ pct, fillClass, durationClass }: { pct: number; fillClass: string; durationClass?: string }) {
  const clamped = Math.max(0, Math.min(100, pct));
  return (
    <>
      <div className={`h-full w-full ${fillClass}`} />
      <div
        className={`absolute inset-0 bg-[#0d261e] ${durationClass ? `transition-transform ${durationClass}` : ''}`}
        style={{ transform: `translateX(${clamped}%)` }}
      />
    </>
  );
}

function CrestCost({ n }: { n: number }) {
  return (
    <>
      <GratitudeCrestIcon className="w-3.5 h-3.5 lg:w-4 lg:h-4" />
      {n}
    </>
  );
}

interface DockButtonProps {
  hotkey: number;
  kind: HudActionIconKind;
  enabled: boolean;
  activeClass: string;
  onClick: () => void;
  label: ReactNode;
  cost: ReactNode;
}

/**
 * Fire on touch-down, not on click: iOS drops `click` while another finger is down, so DASH and the
 * shop never fired while the player held the joystick. Keyboard activation (Enter/Space) still works
 * through onClick, whose `detail` is 0 for keyboard presses.
 */
function pressHandlers(action: () => void) {
  return {
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.preventDefault();
      action();
    },
    onClick: (e: React.MouseEvent<HTMLButtonElement>) => {
      if (e.detail === 0) action();
    },
  };
}

/** One bottom-dock shop button. The disabled look (icon dimming, cursor) lives in `.comic-btn-disabled`. */
function DockButton({ hotkey, kind, enabled, activeClass, onClick, label, cost }: DockButtonProps) {
  return (
    <button
      type="button"
      {...pressHandlers(onClick)}
      disabled={!enabled}
      className={`relative flex flex-col items-center justify-center rounded-2xl py-2 sm:py-2.5 lg:py-3 px-1.5 sm:px-2.5 ${
        enabled ? `${activeClass} cursor-pointer` : 'comic-btn-disabled'
      }`}
    >
      <KeyCap className="absolute top-1 left-1.5">{String(hotkey)}</KeyCap>
      <HudActionComicIcon kind={kind} className="w-7 h-7 sm:w-8 sm:h-8 lg:w-10 lg:h-10 mb-0.5" />
      <span className="font-display text-xs sm:text-sm lg:text-base leading-none whitespace-nowrap">{label}</span>
      <span
        className={`mt-1 inline-flex items-center gap-0.5 text-xs lg:text-sm font-black tabular-nums ${
          enabled ? 'text-[#0d261e]' : 'text-amber-900'
        }`}
      >
        {cost}
      </span>
    </button>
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
}: GameHudProps & { hud: HudSnapshot }) {
  const [mapOpen, setMapOpen] = useState(false);
  const [dismissedHint, setDismissedHint] = useState<string | null>(null);

  // Press 'M' on desktop to toggle the expanded 4-District Map Legend!
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'm' || e.key === 'M') {
        setMapOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const hpPct = Math.max(0, Math.min(100, (hud.hp / Math.max(1, hud.maxHp)) * 100));
  const xpPct = Math.max(0, Math.min(100, (hud.xp / Math.max(1, hud.xpToNext)) * 100));
  const solarPct = Math.max(0, Math.min(100, hud.solarpunkPct));

  const canHeal = hud.shop.healUseful && hud.gratitude >= hud.shop.healCost;
  const canAlly = hud.gratitude >= hud.shop.allyCost && !hud.shop.maxAlliesReached;
  const canLaw = hud.gratitude >= hud.shop.lawCost && hud.shop.canPassMoreLaws;
  const canMutirao = hud.shop.mutiraoReady;
  const showMutirao = hud.gratitude >= 75 || hud.lawsPassed.length >= 2 || hud.shop.mutiraoCooldownRatio < 0.99;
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
  const activeWeapons = Object.entries(hud.weapons) as [WeaponId, number][];

  return (
    <div className="fixed inset-0 app-viewport w-full z-20 pointer-events-none flex flex-col justify-between px-2.5 sm:px-5 lg:px-7">
      {/* TOP BAR — Responsive Mobile + Larger Desktop-Scale Comic HUD Plaques */}
      <div className="safe-top flex flex-col gap-2 max-w-6xl w-full mx-auto">
        {/* One aligned row: HP, mission and minimap plaques share a height; pause sits on the map's corner. */}
        <div className="flex items-stretch justify-between gap-1.5 sm:gap-3">
          {/* Left: HP + XP + Level */}
          <div className="flex-1 min-w-0 max-w-[200px] sm:max-w-[280px] lg:max-w-[340px] h-[76px] sm:h-[88px] lg:h-[96px] rounded-2xl comic-hud-plaque px-2.5 sm:px-3.5 lg:px-4 py-2 flex flex-col justify-between overflow-hidden">
            <div className="flex items-center justify-between gap-1 text-sm sm:text-base lg:text-lg font-black tabular-nums">
              <span className="flex items-center gap-1 text-[#0d261e] whitespace-nowrap min-w-0 truncate">
                <Heart className="w-4 h-4 sm:w-5 sm:h-5 text-rose-600 fill-rose-500 shrink-0" />
                <span>
                  {hud.hp}/{hud.maxHp}
                </span>
              </span>
              <span className="whitespace-nowrap shrink-0 rounded-lg bg-[#0d261e] px-1.5 lg:px-2 py-0.5 text-[10px] sm:text-xs lg:text-xs font-black text-[#fde047] leading-none">
                {tText(UI_STRINGS.level, lang)} {hud.level}
              </span>
            </div>

            {/* HP Bar with glowing shield outline + compact right badge */}
            <div
              className={`relative w-full h-5 sm:h-6 bg-[#0d261e] rounded-full overflow-hidden ${
                shielded
                  ? 'border-[2px] border-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.85)]'
                  : 'border-[1.5px] border-[#0d261e]'
              }`}
            >
              <MeterFill pct={hpPct} fillClass="bg-gradient-to-r from-rose-500 via-emerald-400 to-lime-300" durationClass="duration-150" />
              {shielded && (
                <span className="absolute right-0.5 top-1/2 -translate-y-1/2 inline-flex items-center gap-0.5 rounded-full bg-[#0d261e]/92 border border-emerald-300 px-1.5 py-[1px] text-[8px] lg:text-[10px] font-black text-emerald-200 leading-none">
                  <Shield className="w-2 h-2 lg:w-2.5 lg:h-2.5 fill-emerald-300/40" />
                  {Math.ceil(hud.shieldSec)}s
                </span>
              )}
            </div>

            {/* XP Bar */}
            <div className="w-full h-2 bg-[#0d261e]/85 rounded-full overflow-hidden">
              <div
                className="h-full w-full origin-left bg-gradient-to-r from-sky-400 to-cyan-300 transition-transform duration-150"
                style={{ transform: `scaleX(${xpPct / 100})` }}
              />
            </div>
          </div>

          {/* Center: Phase + Districts + Solarpunk % + Gratitude + Timer/Score */}
          <div className="flex-1 min-w-0 max-w-[200px] sm:max-w-[300px] lg:max-w-[400px] h-[76px] sm:h-[88px] lg:h-[96px] rounded-2xl comic-hud-plaque px-2.5 sm:px-3.5 lg:px-4 py-2 flex flex-col justify-between overflow-hidden">
            <div className="flex items-center justify-between gap-1 text-sm sm:text-base font-black tabular-nums">
              <span
                className={`inline-flex items-center gap-1 whitespace-nowrap ${
                  hud.meter.icon === 'forest' && solarPct < 25 ? 'text-rose-700 animate-pulse' : 'text-emerald-900'
                }`}
                title={hud.meter.label[lang]}
              >
                <MeterIcon icon={hud.meter.icon} className="w-4 h-4 lg:w-5 lg:h-5 shrink-0" />
                <span>{Math.round(solarPct)}%</span>
                {hud.meter.icon === 'forest' && (
                  <span className="hidden sm:inline text-[10px] lg:text-xs font-black uppercase tracking-wide">{hud.meter.label[lang]}</span>
                )}
              </span>

              {hud.overtime ? (
                <span className="inline-flex items-center gap-1 rounded-lg bg-amber-300 border border-[#0d261e] px-2 py-0.5 text-[10px] lg:text-xs font-black text-[#0d261e] whitespace-nowrap animate-pulse">
                  {lang === 'pt' ? 'PRORROGAÇÃO' : 'OVERTIME'} {formatTime(hud.overtime.secLeft)} • +{hud.overtime.bank}
                </span>
              ) : (
                <span className="hidden sm:inline-flex items-center gap-1 rounded-lg bg-emerald-200 border border-[#0d261e] px-2 py-0.5 text-[10px] lg:text-xs font-black text-[#0d261e] whitespace-nowrap">
                  {lang === 'pt'
                    ? `Fase ${hud.phase}/3 • ${completedDistricts}/4 Bairros`
                    : `Phase ${hud.phase}/3 • ${completedDistricts}/4 Zones`}
                </span>
              )}

              <span className="inline-flex items-center gap-1 text-amber-800 whitespace-nowrap">
                <GratitudeCrestIcon className="w-4 h-4 lg:w-5 lg:h-5 shrink-0" />
                <span>{hud.gratitude}</span>
              </span>
            </div>

            <div className="relative w-full h-4 sm:h-5 bg-[#0d261e] rounded-full overflow-hidden border-[1.5px] border-[#0d261e]">
              <MeterFill pct={Math.max(4, solarPct)} fillClass="bg-gradient-to-r from-emerald-400 via-lime-300 to-yellow-300" durationClass="duration-300" />
            </div>

            <div className="flex items-center justify-between text-[10px] sm:text-xs lg:text-xs text-[#1c4234] font-extrabold tabular-nums gap-1">
              <span className="shrink-0">{formatTime(hud.timeSurvivedSec)}</span>
              <span className="hidden sm:inline-flex items-center gap-0.5 text-emerald-900 truncate">
                <MapPin className="w-3 h-3 lg:w-3.5 lg:h-3.5 shrink-0 text-emerald-700" />
                {currentDistrict ? tText(currentDistrict.name, lang) : hud.cityName}
              </span>
              <span className="sm:hidden text-emerald-900 font-black whitespace-nowrap">
                F{hud.phase}•{completedDistricts}/4
              </span>
              <span className="text-amber-800 font-black truncate">
                {formatScore(hud.score, lang)}
              </span>
            </div>
          </div>

          {/* Right: Interactive Color-Coded 4-District Radar + Comic Pause Button */}
          <div className="relative flex items-start shrink-0">
            <button
              type="button"
              onClick={() => setMapOpen((prev) => !prev)}
              aria-label={lang === 'pt' ? 'Mapa dos Bairros (M)' : 'District Map (M)'}
              title={lang === 'pt' ? 'Clique ou aperte M para ver os bairros' : 'Click or press M for districts'}
              className="pointer-events-auto relative w-[76px] h-[76px] sm:w-[88px] sm:h-[88px] lg:w-[96px] lg:h-[96px] rounded-2xl comic-hud-plaque overflow-hidden cursor-pointer active:scale-95 transition"
            >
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
                      {done && (
                        <Check className="w-3 h-3 lg:w-4 lg:h-4 text-[#0d261e] stroke-[3] opacity-75" />
                      )}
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

              <span className="absolute bottom-[1px] inset-x-0 text-center text-[7px] lg:text-[9px] font-black tracking-wider text-[#0d261e] bg-[#fffaf0]/80 leading-tight">
                {lang === 'pt' ? 'MAPA' : 'MAP'}
              </span>
            </button>

            <button
              type="button"
              onClick={onPause}
              aria-label="Pause"
              className="pointer-events-auto comic-btn-cream !absolute -top-1.5 -right-1.5 z-10 rounded-full w-9 h-9 lg:w-11 lg:h-11 flex items-center justify-center cursor-pointer"
            >
              <Pause className="w-4 h-4 lg:w-5 lg:h-5 text-[#0d261e] fill-[#0d261e]" />
            </button>

            {/* Expandable 4-District Map Legend Popover (Click Radar or Press M) */}
            {mapOpen && (
              <div className="pointer-events-auto !absolute right-0 top-full mt-2 w-64 sm:w-72 rounded-2xl comic-panel p-3 space-y-2 z-30">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 font-display text-sm text-[#0d261e]">
                    <MapIcon className="w-4 h-4 text-emerald-700" />
                    {lang === 'pt' ? `Bairros de ${hud.cityName}` : `${hud.cityName} Districts`}
                  </span>
                  <button
                    type="button"
                    onClick={() => setMapOpen(false)}
                    className="rounded-lg bg-[#efe0bb] border border-[#0d261e] p-0.5 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5 text-[#0d261e]" />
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
                          <span className="font-display text-xs text-[#0d261e] truncate">
                            {tText(d.short, lang)}
                          </span>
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
                </p>
              </div>
            )}
          </div>
        </div>

        {/* LIVE BUILD STRIP (desktop only; auto-upgrade lives in the pause menu) */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center flex-wrap gap-1.5">

            {/* Desktop Live Weapon Arsenal Strip */}
            <div className="hidden md:flex items-center flex-wrap gap-1.5">
              {activeWeapons.map(([id, lv]) => {
                const evolved = hud.evolvedWeapons.includes(id);
                return (
                  <WeaponChip
                    key={id}
                    id={id}
                    level={lv}
                    evolved={evolved}
                    lang={lang}
                    className={`shadow-[0_2px_0_#0d261e] px-2 py-0.5 ${evolved ? 'bg-amber-300' : 'bg-[#fffaf0]/95'}`}
                  />
                );
              })}
              {(Object.entries(hud.passives) as [PassiveId, number][]).map(([id, lv]) => (
                <span
                  key={id}
                  title={tText(PASSIVES_BY_ID[id].name, lang)}
                  className="inline-flex items-center gap-1 rounded-xl border-2 border-[#0d261e] shadow-[0_2px_0_#0d261e] px-1.5 py-0.5 text-xs font-black text-[#0d261e] bg-orange-100"
                >
                  <span aria-hidden>{PASSIVES_BY_ID[id].icon}</span>
                  {lv}
                </span>
              ))}
              {hud.reviveToken !== 'locked' && (
                <span
                  title={
                    lang === 'pt'
                      ? 'O povo te levanta: 1 reviver grátis (ganho ao libertar 2 bairros)'
                      : 'The people lift you up: 1 free revive (earned by liberating 2 districts)'
                  }
                  className={`inline-flex items-center gap-1 rounded-xl border-2 border-[#0d261e] shadow-[0_2px_0_#0d261e] px-1.5 py-0.5 text-xs font-black text-[#0d261e] ${
                    hud.reviveToken === 'ready' ? 'bg-lime-300 animate-pulse' : 'bg-stone-300 opacity-60 line-through'
                  }`}
                >
                  <TokenPovoIcon />
                  {lang === 'pt' ? 'Reviver' : 'Revive'}
                </span>
              )}
              {hud.lawsPassed.length > 0 && (
                <span className="inline-flex items-center gap-1 rounded-xl bg-emerald-200 border-2 border-[#0d261e] shadow-[0_2px_0_#0d261e] px-2.5 py-0.5 text-xs font-black text-[#0d261e]">
                  {tText(UI_STRINGS.lawsPassed, lang)}: {hud.lawsPassed.length}/{LAWS.length}
                </span>
              )}
            </div>
          </div>

          {/* Desktop 4-District Mini Status Chips (always glanceable without opening map!) */}
          <div className="hidden lg:flex items-center gap-1.5 shrink-0">
            {hud.districts.map((d) => (
              <span
                key={d.id}
                className={`inline-flex items-center gap-1 rounded-xl border-2 border-[#0d261e] shadow-[0_2px_0_#0d261e] px-2 py-0.5 text-[11px] font-black ${
                  d.completed
                    ? 'bg-emerald-300 text-[#0d261e]'
                    : hud.currentDistrictId === d.id
                      ? 'bg-[#fef3c7] text-[#0d261e]'
                      : 'bg-[#fffaf0]/92 text-[#325145]'
                }`}
              >
                <span>{tText(d.short, lang)}</span>
                <span className="text-emerald-900">{d.completed ? '✓' : `${d.fixed}/${d.target}`}</span>
              </span>
            ))}
          </div>
        </div>

        {/* Non-Blocking Auto-Upgrade Toast Banner */}
        {hud.autoUpgradeToast && !hud.boss && (
          <div className="animate-modal-pop mx-auto inline-flex items-center gap-2 rounded-2xl comic-hud-plaque border-[3px] px-3.5 py-1.5 bg-[#fef9c3]">
            {hud.autoUpgradeToast.weaponId ? (
              <WeaponEmblem
                id={hud.autoUpgradeToast.weaponId}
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

        {/* Boss HP Bar — Bold Comic-Crimson Plaque */}
        {hud.boss && (
          <div className="w-full max-w-md lg:max-w-lg mx-auto rounded-2xl bg-gradient-to-b from-rose-600 to-red-700 border-[3px] border-[#0d261e] shadow-[0_5px_0_#0d261e] px-3.5 lg:px-5 py-2 text-white">
            <div className="flex justify-between items-baseline text-xs lg:text-sm font-black mb-0.5">
              <span className="font-display truncate uppercase tracking-wide text-sm lg:text-base game-title-shadow">
                {tText(hud.boss.name, lang)}
              </span>
              <span className="tabular-nums shrink-0 ml-2 flex items-baseline gap-2">
                {hud.boss.lockSecLeft !== null && (
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] lg:text-xs bg-[#0d261e] ${
                      hud.boss.lockSecLeft <= 3 ? 'text-yellow-300 animate-pulse' : 'text-rose-200'
                    }`}
                    title={lang === 'pt' ? 'Arena trancada' : 'Arena locked'}
                  >
                    🔒 {hud.boss.lockSecLeft}s
                  </span>
                )}
                {hud.boss.hp}/{hud.boss.maxHp}
              </span>
            </div>
            {hud.boss.subtitle && (
              <div className="text-[11px] lg:text-xs font-bold text-yellow-200 mb-1 truncate">
                {tText(hud.boss.subtitle, lang)}
              </div>
            )}
            <div className="relative w-full h-3 lg:h-3.5 bg-[#0d261e] rounded-full overflow-hidden border border-[#0d261e]">
              <MeterFill
                pct={(hud.boss.hp / Math.max(1, hud.boss.maxHp)) * 100}
                fillClass="bg-gradient-to-r from-yellow-300 via-amber-400 to-orange-500"
                durationClass="duration-100"
              />
            </div>
          </div>
        )}

        {/* Active Civic Fix Progress */}
        {hud.activeFix && (
          <div className="w-full max-w-xs lg:max-w-sm mx-auto rounded-2xl comic-hud-plaque px-3.5 py-1.5 lg:py-2">
            <div className="flex justify-between text-xs lg:text-sm font-black text-[#0d261e] mb-1">
              <span className="truncate">
                {tText(hud.activeFix.action, lang)}
              </span>
              <span className="tabular-nums ml-2 text-emerald-800">
                {Math.round(hud.activeFix.progress * 100)}%
              </span>
            </div>
            <div className="relative w-full h-2.5 lg:h-3 bg-[#0d261e] rounded-full overflow-hidden">
              <MeterFill pct={hud.activeFix.progress * 100} fillClass="bg-gradient-to-r from-yellow-300 to-emerald-400" />
            </div>
          </div>
        )}

        {/* Citizen Vignette / Gabriel Bark Toast */}
        {hud.vignetteText && !hud.boss && !hud.autoUpgradeToast && (
          <div className="mx-auto max-w-md lg:max-w-lg rounded-2xl comic-hud-plaque px-3.5 py-1.5 text-xs sm:text-sm font-extrabold text-[#0d261e] text-center">
            {hud.vignetteText}
          </div>
        )}

        {/* One-time contextual hint (tap to dismiss) */}
        {hud.hintText && hud.hintText !== dismissedHint && (
          <button
            type="button"
            onClick={() => setDismissedHint(hud.hintText)}
            className="pointer-events-auto mx-auto block max-w-md lg:max-w-lg rounded-2xl border-2 border-[#0d261e] bg-sky-100 shadow-[0_3px_0_#0d261e] px-3.5 py-1.5 text-xs sm:text-sm font-extrabold text-[#0d261e] text-center cursor-pointer"
          >
            {hud.hintText} <span className="opacity-60">✕</span>
          </button>
        )}

        {/* Celebration / District Liberation Comic Ribbon */}
        {hud.bannerText && !hud.boss && (
          <div className="mx-auto comic-ribbon-gold rounded-2xl font-display text-sm sm:text-base lg:text-lg px-4 lg:px-6 py-1 text-center">
            {hud.bannerText}
          </div>
        )}
      </div>

      {/* BOTTOM DOCK — Solid Opaque Sunlit Comic Buttons Scaled Generously on Desktop */}
      <div className="safe-bottom flex items-end justify-between gap-2 sm:gap-4 max-w-6xl w-full mx-auto">
        <div
          className="pointer-events-auto flex-1 max-w-[300px] sm:max-w-[460px] lg:max-w-[600px] grid gap-2 sm:gap-3"
          style={{
            gridTemplateColumns: showMutirao ? 'repeat(4, minmax(0, 1fr))' : 'repeat(3, minmax(0, 1fr))',
          }}
        >
          <DockButton hotkey={1} kind="heal" enabled={canHeal} activeClass="comic-btn-emerald" onClick={onBuyHeal}
            label={!hud.shop.healUseful ? (lang === 'pt' ? 'Cheio' : 'Full') : lang === 'pt' ? 'Vida' : 'Heal'}
            cost={<CrestCost n={hud.shop.healCost} />}
          />
          <DockButton hotkey={2} kind="allies" enabled={canAlly} activeClass="comic-btn-emerald" onClick={onBuyAlly}
            label={`${lang === 'pt' ? 'Apoio' : 'Ally'} ${hud.alliesCount}/${hud.maxAllies}`}
            cost={hud.shop.maxAlliesReached ? 'MAX' : <CrestCost n={hud.shop.allyCost} />}
          />
          <DockButton hotkey={3} kind="law" enabled={canLaw} activeClass="comic-btn-gold animate-gold-glow" onClick={onOpenLawShop}
            label={lang === 'pt' ? 'Lei' : 'Law'}
            cost={hud.shop.canPassMoreLaws ? <CrestCost n={hud.shop.lawCost} /> : 'MAX'}
          />
          {showMutirao && (
            <DockButton hotkey={4} kind="mutirao" enabled={canMutirao} activeClass="comic-btn-gold animate-gold-glow" onClick={onTriggerMutirao}
              label="Mutirão"
              cost={
                hud.shop.mutiraoCooldownRatio < 0.99
                  ? `${Math.round(hud.shop.mutiraoCooldownRatio * 100)}%`
                  : <CrestCost n={hud.shop.mutiraoCost} />
              }
            />
          )}
        </div>

        {/* Right: Chunky Comic Round DASH Button (key badge sits outside: the button clips its overflow) */}
        <div className="pointer-events-auto relative shrink-0 mb-0.5">
          <KeyCap className="absolute -top-3 left-1/2 -translate-x-1/2 z-10 h-6 px-1.5 text-[11px]">
            {lang === 'pt' ? 'Espaço' : 'Space'}
          </KeyCap>
          <button
            type="button"
            {...pressHandlers(onDash)}
            disabled={!dashReady}
            className={`pointer-events-auto relative w-[72px] h-[72px] sm:w-[84px] sm:h-[84px] lg:w-[96px] lg:h-[96px] rounded-full flex flex-col items-center justify-center font-display ${
              dashReady
                ? 'arcade-dash-gold cursor-pointer'
                : 'comic-btn-disabled'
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
              className={`w-6 h-6 lg:w-8 lg:h-8 ${
                dashReady ? 'fill-[#0d261e] text-[#0d261e]' : 'text-[#3a5449]'
              }`}
            />
            <span className="text-[11px] lg:text-sm tracking-wider leading-none mt-0.5">
              {tText(UI_STRINGS.dash, lang)}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}

/** "O povo te levanta" token art, with an emoji fallback until the PNG ships. */
function TokenPovoIcon() {
  const [failed, setFailed] = useState(false);
  if (failed) return <span aria-hidden>✊</span>;
  return (
    <img
      src="/assets/icons/token_povo.png"
      alt=""
      aria-hidden
      className="w-4 h-4 object-contain"
      onError={() => setFailed(true)}
    />
  );
}
