import { useEffect, useMemo, useState } from 'react';
import { Check, DoorOpen, Flame, Globe, Map as MapIcon, ShieldAlert, Sparkles, Sun, X, Zap } from 'lucide-react';
import { RARITY_META } from '../data/gear';
import { getMap } from '../data/maps';
import type { Lang } from '../i18n/translations';
import { assetUrl } from '../services/assetUrl';
import { formatTime } from '../services/shareCard';
import { gameBus } from '../game/eventBus';
import { useExpeditionHudSnapshot } from '../game/expeditionHudStore';
import type { ExpeditionSkillId } from '../game/expedition/types';
import { HudActionComicIcon } from './GameIcons';
import { KeyCap, isTypingTarget } from './KeyCap';
import { UiScale } from './UiScale';
import { TouchActionCluster, type ClusterSlot } from './hud/TouchActionCluster';
import { useTouchHud } from './hud/touchLayout';
import { HeroAvatarXpRing, UnifiedHpCluster, UnifiedPauseButton, pressHandlers } from './UnifiedTopHud';

interface ExpeditionHudProps {
  lang: Lang;
  hasNewGear?: boolean;
  gamepadActive?: boolean;
  onPause: () => void;
  onDash: () => void;
  onHeal: () => void;
  onSkill: (id: ExpeditionSkillId) => void;
  onUltimate: () => void;
}

const ICON_SHARD = assetUrl('/assets/expedition/icons/icon_shard.webp');
const ICON_GRAT = assetUrl('/assets/icons/icon_gratitude.webp');
const ICON_LADDER = assetUrl('/assets/expedition/icons/icon_ladder_up.webp');
const ICON_GEAR_BAG = assetUrl('/assets/expedition/icons/icon_gear_bag.webp');

const SKILL_STYLE: Record<
  ExpeditionSkillId,
  {
    iconSrc: string;
    key: string;
    gpKey: string;
    shortPt: string;
    shortEn: string;
    activeClass: string;
    landscapeCell: string;
  }
> = {
  solar_arc: {
    iconSrc: assetUrl('/assets/expedition/icons/icon_skill_solar_arc.webp'),
    key: '1',
    gpKey: 'X',
    shortPt: 'Corte',
    shortEn: 'Slash',
    activeClass: 'comic-btn-gold',
    landscapeCell: 'short-landscape:col-start-1 short-landscape:row-start-1',
  },
  transparency_lance: {
    iconSrc: assetUrl('/assets/icons/weapon_transparency_beam.webp'),
    key: '2',
    gpKey: 'Y',
    shortPt: 'Lança',
    shortEn: 'Lance',
    activeClass: 'comic-btn-cream',
    landscapeCell: 'short-landscape:col-start-2 short-landscape:row-start-1',
  },
  civic_slam: {
    iconSrc: assetUrl('/assets/icons/weapon_civic_nova.webp'),
    key: '3',
    gpKey: 'B',
    shortPt: 'Impacto',
    shortEn: 'Slam',
    activeClass: 'comic-btn-emerald',
    landscapeCell: 'short-landscape:col-start-2 short-landscape:row-start-2',
  },
};

export function ExpeditionHud({
  lang,
  hasNewGear = false,
  gamepadActive = false,
  onPause,
  onDash,
  onHeal,
  onSkill,
  onUltimate,
}: ExpeditionHudProps) {
  const hud = useExpeditionHudSnapshot();
  const [dismissedTierBeat, setDismissedTierBeat] = useState<number>(0);
  const [mapOpen, setMapOpen] = useState(false);
  const [flaskTip, setFlaskTip] = useState(false);
  const touchHud = useTouchHud();

  // Auto-hide tier story tip after 5.5s so the playfield stays clean
  const tierIndex = hud?.tierIndex;
  useEffect(() => {
    if (tierIndex === undefined) return;
    const t = window.setTimeout(() => setDismissedTierBeat(tierIndex), 5500);
    return () => window.clearTimeout(t);
  }, [tierIndex]);

  useEffect(() => {
    if (!flaskTip) return;
    const t = window.setTimeout(() => setFlaskTip(false), 1800);
    return () => window.clearTimeout(t);
  }, [flaskTip]);

  // Press 'M' on desktop or Select/View on controller to toggle the 4-Terrace Map Legend
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isTypingTarget(e)) return;
      if (e.key === 'm' || e.key === 'M') setMapOpen((prev) => !prev);
    };
    window.addEventListener('keydown', onKey);
    const unsubMap = gameBus.on('ui:toggle_map', () => setMapOpen((prev) => !prev));
    return () => {
      window.removeEventListener('keydown', onKey);
      unsubMap();
    };
  }, []);

  // Render terraces top-to-bottom on minimap (Tier 4 summit at top, Tier 1 start at bottom)
  const radarTiers = hud?.radar.tiers;
  const tiersTopDown = useMemo(
    () => (radarTiers ? [...radarTiers].sort((a, b) => b.index - a.index) : []),
    [radarTiers],
  );

  if (!hud) return null;

  const isHeroic = Boolean(hud.heroic);
  const blessingsCount = hud.blessingsCount ?? 0;

  const xpPct = Math.max(0, Math.min(100, (hud.xp / Math.max(1, hud.xpToNext)) * 100));
  const dashReady = hud.dashCooldownRatio <= 0.01;
  const dashR = 26;
  const dashCirc = 2 * Math.PI * dashR;
  const dashOffset = dashCirc * hud.dashCooldownRatio;
  const showStoryTip = dismissedTierBeat < hud.tierIndex && !hud.lieutenant && !hud.bannerText;

  const flaskReady = hud.flask.charges > 0 && hud.flask.cooldownRatio <= 0.01 && hud.flask.healUseful;
  const flaskCdSec = hud.flask.cooldownRatio > 0.01 ? (hud.flask.cooldownRatio * 3.5).toFixed(1) : null;
  const flaskHint =
    hud.flask.charges <= 0
      ? lang === 'pt'
        ? 'Recarregue no acampamento (3/3)'
        : 'Refill at any camp beacon (3/3)'
      : !hud.flask.healUseful
        ? lang === 'pt'
          ? 'Vida já está cheia'
          : 'Health is already full'
        : lang === 'pt'
          ? 'Frasco Solar: cura 40% HP'
          : 'Solar Flask: heals 40% HP';
  const flaskAriaStatus = flaskCdSec
    ? lang === 'pt'
      ? `recarga ${flaskCdSec}s`
      : `cooldown ${flaskCdSec}s`
    : flaskReady
      ? lang === 'pt'
        ? `pronto (${hud.flask.charges}/${hud.flask.maxCharges})`
        : `ready (${hud.flask.charges}/${hud.flask.maxCharges})`
      : flaskHint;

  return (
    <div className="pointer-events-none fixed inset-0 app-viewport z-20 select-none overflow-hidden">
      <UiScale className="flex flex-col justify-between safe-x sm:[--safe-x-min:1.25rem] lg:[--safe-x-min:1.75rem] short-landscape:[--safe-x-min:0.625rem]">
        {/* UNIFIED TOP CLUSTER: MAPA top-left, Avatar+HP centered (max-w-xl), Pause top-right */}
        <div className="safe-top flex flex-col gap-1.5 short-landscape:gap-1 w-full">
          <div className="flex items-start justify-between gap-2 sm:gap-3 w-full">
            {/* Top-Left Live 4-Terrace MAPA Minimap (vertical ~4:7 ratio matching the 4-tier expedition world) */}
            <div className="relative shrink-0">
              <button
                type="button"
                onClick={() => setMapOpen((v) => !v)}
                aria-label={lang === 'pt' ? 'Abrir mapa dos terraços' : 'Open terrace map'}
                className="pointer-events-auto flex flex-col w-12 h-[84px] sm:w-14 sm:h-[98px] lg:w-16 lg:h-[112px] short-landscape:w-11 short-landscape:h-[76px] rounded-xl border-[2.5px] border-[#0d261e] bg-[#f4ebd4] shadow-[0_3px_0_#0d261e] overflow-hidden cursor-pointer active:translate-y-0.5 transition-transform"
              >
                {/* Shared 6-terrace canvas: background bands and live pins use the exact same 0..100% coordinate space */}
                <div className="relative flex-1 w-full min-h-0">
                  <div
                    className="absolute inset-0 grid"
                    style={{ gridTemplateRows: `repeat(${Math.max(1, tiersTopDown.length)}, minmax(0, 1fr))` }}
                  >
                    {tiersTopDown.map((tr) => (
                      <div
                        key={tr.index}
                        className={`relative border-b border-[#0d261e]/25 last:border-b-0 flex items-center justify-end pr-0.5 ${
                          tr.cleared ? 'bg-emerald-400/70' : tr.active ? 'bg-[#fef3c7]' : 'bg-[#e7dcc1]'
                        }`}
                      >
                        {tr.cleared && <Check className="w-2 h-2 text-[#0d261e] stroke-[3] opacity-75" />}
                      </div>
                    ))}
                  </div>

                  {hud.radar.points.map((pt, idx) => (
                    <span
                      key={idx}
                      className={`absolute -translate-x-1/2 -translate-y-1/2 border border-[#0d261e] ${
                        pt.kind === 'boss'
                          ? 'w-2 h-2 lg:w-2.5 lg:h-2.5 rounded-full bg-rose-500 animate-pulse'
                          : pt.kind === 'exit'
                            ? 'w-2.5 h-2 rounded-sm bg-emerald-400 ring-1 ring-yellow-300 animate-pulse'
                            : pt.kind === 'relay'
                              ? 'w-2 h-2 rounded-full bg-sky-400 ring-1 ring-white animate-pulse'
                              : pt.kind === 'shrine'
                                ? 'w-2 h-2 rounded-full bg-purple-400 ring-1 ring-yellow-300'
                                : pt.kind === 'elite'
                                  ? 'w-2 h-2 rounded-full bg-amber-400 ring-1 ring-rose-500 animate-pulse'
                                  : pt.kind === 'chest'
                                    ? 'w-1.5 h-1.5 lg:w-2 lg:h-2 rounded-[2px] bg-[#facc15] shadow-[0_0_4px_#f59e0b]'
                                    : pt.kind === 'ladder'
                                      ? 'w-2 h-1.5 rounded-sm bg-lime-400'
                                      : pt.kind === 'node'
                                        ? 'w-1.5 h-1.5 rounded-full bg-sky-400'
                                        : pt.kind === 'camp'
                                          ? 'w-1.5 h-1.5 lg:w-2 lg:h-2 rounded-full bg-emerald-300'
                                          : 'w-1.5 h-1.5 rounded-full bg-rose-500/90'
                      }`}
                      style={{ left: `${pt.nx * 100}%`, top: `${pt.ny * 100}%` }}
                    />
                  ))}

                  {/* Gabriel Live Marker */}
                  <span
                    className="absolute w-2 h-2 lg:w-2.5 lg:h-2.5 rounded-full bg-emerald-600 border-[1.5px] border-white -translate-x-1/2 -translate-y-1/2 shadow"
                    style={{
                      left: `${hud.radar.playerNx * 100}%`,
                      top: `${hud.radar.playerNy * 100}%`,
                    }}
                  />
                </div>

                <span className="shrink-0 w-full border-t border-[#0d261e]/25 text-center text-[7px] lg:text-[9px] font-black tracking-wider text-[#0d261e] bg-[#fffaf0]/95 py-[1px] leading-tight">
                  {lang === 'pt' ? 'MAPA' : 'MAP'}
                </span>
              </button>

              {/* Expandable 4-Terrace Map Legend Popover */}
              {mapOpen && (
                <div className="pointer-events-auto !absolute left-0 top-full mt-2 w-64 sm:w-72 max-h-[calc(var(--app-h,100dvh)-5rem)] overflow-y-auto rounded-2xl comic-panel p-3 space-y-2 z-30">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-display text-sm text-[#0d261e]">
                      <MapIcon className="w-4 h-4 text-emerald-700" />
                      {lang === 'pt' ? 'Mapa da Expedição' : 'Expedition Map'}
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

                  <div className="space-y-1.5">
                    {tiersTopDown.map((tr) => (
                      <div
                        key={tr.index}
                        className={`rounded-xl border-2 px-2.5 py-1.5 flex items-center justify-between gap-2 ${
                          tr.cleared
                            ? 'bg-emerald-200 border-[#0d261e]'
                            : tr.active
                              ? 'bg-[#fef3c7] border-[#0d261e]'
                              : 'bg-[#fffdf7] border-[#0d261e]/50'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="font-display text-xs text-[#0d261e] truncate">{tr.name[lang]}</div>
                          <div className="text-[10px] font-bold text-[#2b5244]">
                            {tr.cleared
                              ? lang === 'pt'
                                ? 'Terraço limpo!'
                                : 'Terrace cleared!'
                              : tr.active
                                ? lang === 'pt'
                                  ? 'Você está aqui'
                                  : 'You are here'
                                : lang === 'pt'
                                  ? 'Bloqueado acima'
                                  : 'Locked above'}
                          </div>
                        </div>
                        <span className="text-[11px] font-black text-emerald-950 shrink-0 tabular-nums">
                          {tr.cleared ? '✓' : `${tr.mobsLeft}/${tr.mobsTotal}`}
                        </span>
                      </div>
                    ))}
                  </div>

                  <p className="text-[10px] font-bold text-[#2b5244] text-center leading-snug">
                    {lang === 'pt'
                      ? `Baús Solares: ${hud.chestsOpened}/${hud.chestsTotal} • Amarelo = Baú/Elite • Azul = Recurso • Verde = Escada`
                      : `Solar Chests: ${hud.chestsOpened}/${hud.chestsTotal} • Gold = Chest/Elite • Blue = Node • Green = Ladder`}
                  </p>
                </div>
              )}
            </div>

            {/* Centered Avatar + Floating Inked HP Cluster (compact max-w-xl on wide desktop) */}
            <div className="flex items-start gap-2 sm:gap-2.5 flex-1 min-w-0 max-w-xl short-landscape:max-w-[min(27rem,52vw)] mx-auto">
              {/* Unified Circular XP-Ring Avatar + Level Badge */}
              <HeroAvatarXpRing level={hud.level} xpPct={xpPct} title={`Lv.${hud.level} • XP ${Math.round(xpPct)}%`} />

              {/* Unified Floating Inked HP Bar + Currencies + Terrace Progress */}
              <UnifiedHpCluster
                hp={hud.hp}
                maxHp={hud.maxHp}
                rightHeader={
                  <>
                    <span
                      className="inline-flex items-center gap-0.5 text-sky-200"
                      title={lang === 'pt' ? 'Fragmentos Solares' : 'Solar Shards'}
                    >
                      <img src={ICON_SHARD} alt="" className="w-3.5 h-3.5 sm:w-4 sm:h-4 object-contain shrink-0" />
                      {hud.shardsEarned}
                    </span>
                    <span
                      className="inline-flex items-center gap-0.5 text-amber-200"
                      title={lang === 'pt' ? 'Gratidão' : 'Gratitude'}
                    >
                      <img src={ICON_GRAT} alt="" className="w-3.5 h-3.5 sm:w-4 sm:h-4 object-contain shrink-0" />
                      {hud.gratitudeEarned}
                    </span>
                  </>
                }
                subRow={
                  <div className="flex items-center flex-wrap gap-1 sm:gap-1.5 min-w-0 text-[11px] sm:text-xs lg:text-sm short-landscape:text-[10px]">
                    <button
                      type="button"
                      data-hud-map-badge
                      onClick={() => setMapOpen((v) => !v)}
                      className="pointer-events-auto inline-flex items-center gap-1 rounded-md bg-[#0d261e]/90 border border-[#fde047]/65 px-1.5 py-[1px] text-[10px] sm:text-[11px] font-black text-[#fef08a] [text-shadow:none] cursor-pointer hover:bg-[#14392d] max-w-[175px] sm:max-w-[240px] truncate"
                      title={
                        lang === 'pt'
                          ? 'Mapa e Fase atual (clique para abrir o mapa)'
                          : 'Current Map & Phase (click to open map)'
                      }
                    >
                      <span className="truncate">
                        {(() => {
                          const m = getMap(hud.mapId);
                          return lang === 'pt'
                            ? `M${m.order} • ${m.cityName} • Ato I`
                            : `M${m.order} • ${m.cityName} • Act I`;
                        })()}
                      </span>
                    </button>
                    <span className="whitespace-nowrap text-lime-200">
                      T{hud.tierIndex}/{hud.totalTiers}
                    </span>
                    <span className="inline-flex items-center gap-1 whitespace-nowrap text-[#fde047]">
                      {hud.ladderReady ? (
                        <>
                          <img src={ICON_LADDER} alt="" className="w-3.5 h-3.5 object-contain" />
                          <span>{lang === 'pt' ? 'Escada!' : 'Ladder!'}</span>
                        </>
                      ) : (
                        <span>
                          {hud.mobsLeftInTier}/{hud.mobsTotalInTier}
                        </span>
                      )}
                    </span>
                    <span className="whitespace-nowrap text-emerald-200">{formatTime(hud.timeSec)}</span>
                    {isHeroic && (
                      <span
                        className="inline-flex items-center gap-0.5 rounded-full bg-gradient-to-r from-[#881337] to-[#9f1239] border border-[#facc15] px-1.5 py-[1px] text-[9.5px] font-black tracking-wide text-[#fef08a] [text-shadow:none] shrink-0"
                        title={
                          lang === 'pt'
                            ? 'Modo Heróico ativo (+35% ameaça • 2× Fragmentos)'
                            : 'Heroic Mode active (+35% threat • 2× Shards)'
                        }
                      >
                        <Flame className="w-2.5 h-2.5 text-[#facc15]" />
                        <span>{lang === 'pt' ? 'HERÓICO • 2×' : 'HEROIC • 2×'}</span>
                      </span>
                    )}
                    {blessingsCount > 0 && (
                      <span
                        className="inline-flex items-center gap-0.5 rounded-full bg-[#451a03]/90 border border-[#facc15]/80 px-1.5 py-[1px] text-[9.5px] font-black text-[#fde047] [text-shadow:none] shrink-0 tabular-nums"
                        title={lang === 'pt' ? 'Bênçãos Solares ativas' : 'Active Solar Blessings'}
                      >
                        <Sparkles className="w-2.5 h-2.5 text-[#facc15]" />
                        <span>{blessingsCount}</span>
                      </span>
                    )}
                    <span
                      className="ml-auto inline-flex items-center gap-0.5 rounded-full bg-[#0b2019]/85 border border-[#34d399]/50 px-1.5 py-[1px] text-[10px] font-bold text-[#a7f3d0] [text-shadow:none] shrink-0"
                      title={
                        lang === 'pt'
                          ? 'Restauração coletiva assíncrona dos jogadores neste mapa'
                          : 'Async community restoration progress on this map'
                      }
                    >
                      <Globe className="w-2.5 h-2.5 text-[#4ade80]" />
                      <span>{hud.community.restorationPct}%</span>
                    </span>
                  </div>
                }
              />
            </div>

            {/* Unified Pause Button (pinned top-right) — also pulses when new gear or unspent Talent Points await! */}
            <UnifiedPauseButton lang={lang} onPause={onPause} hasNewBadge={hasNewGear || hud.unspentTalentPoints > 0} />
          </div>

          {hud.exitSanctuaryOpen && (
            <div className="mx-auto max-w-md rounded-full bg-gradient-to-r from-emerald-600 via-emerald-500 to-amber-400 border-2 border-[#0d261e] shadow-[0_3px_0_#0d261e] px-3 py-1 inline-flex items-center justify-center gap-1.5 text-[11px] font-black text-[#0d261e] animate-pulse">
              <DoorOpen className="w-3.5 h-3.5 shrink-0" />
              <span>
                {(() => {
                  const left = Math.max(0, hud.chestsTotal - hud.chestsOpened);
                  return lang === 'pt'
                    ? `Portão Norte Aberto! ${left > 0 ? `(${left} baú${left > 1 ? 's' : ''} restante${left > 1 ? 's' : ''})` : 'Entre na Saída!'}`
                    : `North Exit Open! ${left > 0 ? `(${left} chest${left > 1 ? 's' : ''} left)` : 'Step into Portal!'}`;
                })()}
              </span>
            </div>
          )}

          {/* TOP-ANCHORED NOTIFICATIONS (strictly under Top Bar — never over Gabriel!) */}
          {hud.lieutenant && (
            <div className="w-full max-w-sm mx-auto rounded-2xl bg-[#270912]/92 border-2 border-[#facc15] px-3 py-1.5 shadow-[0_3px_0_#0d261e]">
              <div className="flex items-center justify-between text-xs font-black text-[#fde047]">
                <span className="inline-flex items-center gap-1 truncate">
                  <ShieldAlert className="w-3.5 h-3.5 text-[#fb7185] shrink-0" />
                  {hud.lieutenant.name[lang]}
                  {hud.lieutenant.phase2 && (
                    <span className="rounded bg-[#f43f5e] text-white px-1 py-[1px] text-[9px] uppercase animate-pulse">
                      {lang === 'pt' ? 'Fase 2' : 'Phase 2'}
                    </span>
                  )}
                </span>
                <span className="tabular-nums">
                  {hud.lieutenant.hp}/{hud.lieutenant.maxHp}
                </span>
              </div>
              <div className="mt-1 h-2.5 w-full rounded-full bg-[#090205] overflow-hidden border border-[#f43f5e]/50">
                <div
                  className="h-full bg-gradient-to-r from-[#f43f5e] via-[#fb923c] to-[#facc15] transition-all duration-150"
                  style={{
                    width: `${Math.max(0, Math.min(100, (hud.lieutenant.hp / Math.max(1, hud.lieutenant.maxHp)) * 100))}%`,
                  }}
                />
              </div>
            </div>
          )}

          {hud.bannerText && (
            <div
              role="status"
              aria-live="polite"
              className="mx-auto max-w-sm rounded-full bg-[#064e3b]/95 border-2 border-[#facc15] shadow-[0_2px_0_#0d261e] px-3 py-0.5 text-center text-[11px] font-extrabold text-[#fef9c3] leading-tight"
            >
              {hud.bannerText}
            </div>
          )}

          {showStoryTip && (
            <button
              type="button"
              onClick={() => setDismissedTierBeat(hud.tierIndex)}
              className="pointer-events-auto self-start max-w-[88%] sm:max-w-md rounded-xl border-2 border-[#0d261e] bg-[#fffaf0]/95 shadow-[0_3px_0_#0d261e] px-2.5 py-1 text-left text-[11px] font-extrabold text-[#0d261e] leading-snug inline-flex items-center gap-1.5 cursor-pointer"
            >
              <span className="flex-1">{hud.storyBeat[lang]}</span>
              <X className="w-3.5 h-3.5 shrink-0 opacity-60" />
            </button>
          )}

          {hud.lootToasts.length > 0 && (
            <div role="status" aria-live="polite" className="flex flex-col items-start gap-1">
              {hud.lootToasts.map((t) => {
                const rMeta = RARITY_META[t.rarity];
                return (
                  <div
                    key={t.id}
                    className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-black border-2 shadow-[0_2px_0_#0d261e]"
                    style={{
                      backgroundColor: 'rgba(5, 20, 16, 0.94)',
                      borderColor: rMeta.border,
                      color: rMeta.color,
                    }}
                  >
                    {t.gearId ? (
                      <img src={ICON_GEAR_BAG} alt="" className="w-4 h-4 object-contain" />
                    ) : (
                      <img src={ICON_SHARD} alt="" className="w-4 h-4 object-contain" />
                    )}
                    <span>{t.label[lang]}</span>
                    {t.isNew && (
                      <span className="rounded bg-[#facc15] text-[#051410] px-1 text-[9px] font-black uppercase">
                        {lang === 'pt' ? 'NOVO' : 'NEW'}
                      </span>
                    )}
                    {t.shards && t.shards > 0 && <span className="text-[#38bdf8] tabular-nums">+{t.shards}</span>}
                    <Sparkles className="w-3 h-3 opacity-80" />
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* DESKTOP / MOUSE ACTION STACK (pinned bottom-right so top notifications never push Dash off-screen) */}
        {!touchHud.touch && (
          <div className="pointer-events-none absolute inset-x-0 bottom-0 safe-x sm:[--safe-x-min:1.25rem] lg:[--safe-x-min:1.75rem] short-landscape:[--safe-x-min:0.625rem] safe-bottom flex items-end justify-end">
            <div className="pointer-events-auto flex flex-col items-center gap-2 sm:gap-2.5 mb-0.5 short-landscape:grid short-landscape:grid-cols-3 short-landscape:grid-rows-2 short-landscape:items-end short-landscape:justify-items-center short-landscape:gap-1.5 short-landscape:mb-0">
              {/* Charge-Based 4th Ultimate: ALVORADA SOLAR (R / RB) */}
              <div className="relative flex items-center short-landscape:col-start-3 short-landscape:row-start-1">
                <KeyCap
                  gamepad={gamepadActive}
                  className="absolute top-1/2 -left-4 -translate-y-1/2 z-10 h-5 px-1.5 text-[10px] short-landscape:!hidden"
                >
                  {gamepadActive ? 'RB' : 'R'}
                </KeyCap>
                <button
                  type="button"
                  {...pressHandlers(onUltimate)}
                  aria-label={
                    hud.ultimate.ready
                      ? lang === 'pt'
                        ? 'Alvorada Solar (pronta!)'
                        : 'Solar Dawn Ultimate (ready!)'
                      : lang === 'pt'
                        ? `Alvorada Solar (${hud.ultimate.charge}%)`
                        : `Solar Dawn (${hud.ultimate.charge}%)`
                  }
                  aria-disabled={!hud.ultimate.ready}
                  className={`relative w-[52px] h-[52px] sm:w-[60px] sm:h-[60px] lg:w-[68px] lg:h-[68px] short-landscape:w-[46px] short-landscape:h-[46px] rounded-xl flex flex-col items-center justify-center p-1 short-landscape:p-0.5 overflow-hidden ${
                    hud.ultimate.ready
                      ? 'comic-btn-gold ring-2 ring-[#fef08a] animate-pulse cursor-pointer'
                      : 'comic-btn-disabled'
                  }`}
                >
                  {!hud.ultimate.ready && (
                    <div
                      aria-hidden
                      className="absolute inset-0 bg-amber-400/35 origin-bottom pointer-events-none"
                      style={{ transform: `scaleY(${Math.max(0, Math.min(1, hud.ultimate.charge / 100))})` }}
                    />
                  )}
                  <Sun
                    className={`relative w-6 h-6 sm:w-7 sm:h-7 short-landscape:w-5 short-landscape:h-5 ${
                      hud.ultimate.ready ? 'text-[#0d261e] stroke-[2.5]' : 'text-amber-300/80'
                    }`}
                  />
                  <span className="relative mt-0.5 rounded-md bg-[#0d261e] px-1 py-[1px] text-[8px] sm:text-[9px] short-landscape:text-[7px] font-black text-[#fef08a] leading-none tabular-nums">
                    {hud.ultimate.ready ? (lang === 'pt' ? 'SOLAR!' : 'DAWN!') : `${hud.ultimate.charge}%`}
                  </span>
                </button>
              </div>

              {hud.skills.map((sk) => {
                const st = SKILL_STYLE[sk.id];
                const cdSec = sk.cooldownLeftMs > 0 ? (sk.cooldownLeftMs / 1000).toFixed(1) : null;
                const ratio = sk.cooldownMaxMs > 0 ? Math.max(0, Math.min(1, sk.cooldownLeftMs / sk.cooldownMaxMs)) : 0;
                const skillStatus = sk.ready
                  ? lang === 'pt'
                    ? 'pronto'
                    : 'ready'
                  : lang === 'pt'
                    ? `recarga ${cdSec}s`
                    : `cooldown ${cdSec}s`;
                return (
                  <div key={sk.id} className={`relative flex items-center ${st.landscapeCell}`}>
                    <KeyCap
                      gamepad={gamepadActive}
                      className="absolute top-1/2 -left-4 -translate-y-1/2 z-10 h-5 px-1.5 text-[10px] short-landscape:!hidden"
                    >
                      {gamepadActive ? st.gpKey : st.key}
                    </KeyCap>
                    <button
                      type="button"
                      {...pressHandlers(() => onSkill(sk.id))}
                      aria-label={`${sk.name[lang]} (${skillStatus})`}
                      aria-disabled={!sk.ready}
                      className={`relative w-[52px] h-[52px] sm:w-[60px] sm:h-[60px] lg:w-[68px] lg:h-[68px] short-landscape:w-[46px] short-landscape:h-[46px] rounded-xl flex flex-col items-center justify-center p-1 short-landscape:p-0.5 overflow-hidden cursor-pointer ${
                        sk.ready ? st.activeClass : 'comic-btn-disabled'
                      }`}
                    >
                      <img
                        src={st.iconSrc}
                        alt=""
                        className="w-7 h-7 sm:w-8 sm:h-8 lg:w-9 lg:h-9 short-landscape:w-6 short-landscape:h-6 object-contain drop-shadow-[0_1.5px_0_rgba(13,38,30,0.45)]"
                      />
                      <span className="mt-0.5 rounded-md bg-[#0d261e] px-1.5 short-landscape:px-1 py-[1px] text-[8.5px] sm:text-[9.5px] short-landscape:text-[7.5px] font-black text-[#fef08a] leading-none">
                        {lang === 'pt' ? st.shortPt : st.shortEn}
                      </span>
                      {ratio > 0 && (
                        <>
                          <div
                            aria-hidden
                            className="absolute inset-0 bg-[#051410]/72 origin-bottom pointer-events-none"
                            style={{ transform: `scaleY(${ratio})` }}
                          />
                          <div className="absolute inset-0 flex items-center justify-center text-xs short-landscape:text-[10px] font-black text-white tabular-nums pointer-events-none [text-shadow:0_1px_2px_#051410]">
                            {cdSec}
                          </div>
                        </>
                      )}
                    </button>
                  </div>
                );
              })}

              {/* Refillable Solar Flask Heart (VIDA) — 3 charges per terrace, refills at Camp! */}
              <div className="relative flex items-center short-landscape:col-start-1 short-landscape:row-start-2">
                <KeyCap
                  gamepad={gamepadActive}
                  className="absolute top-1/2 -left-4 -translate-y-1/2 z-20 pointer-events-none h-5 px-1.5 text-[10px] short-landscape:!hidden"
                >
                  {gamepadActive ? 'LB' : '4'}
                </KeyCap>
                <span className="absolute -top-1.5 -right-1.5 z-20 pointer-events-none rounded-full border border-[#fde047]/70 bg-[#0d261e] px-1.5 py-[1px] text-[9px] short-landscape:text-[8px] font-black text-[#fde047] leading-none tabular-nums">
                  {hud.flask.charges}/{hud.flask.maxCharges}
                </span>
                {flaskTip && (
                  <span className="absolute right-full mr-2 top-1/2 -translate-y-1/2 z-20 w-max max-w-[165px] rounded-lg border-2 border-[#0d261e] bg-[#fffaf0] px-2 py-1 text-[11px] font-black text-[#0d261e] text-center leading-tight shadow-[0_2px_0_#0d261e] animate-modal-pop">
                    {lang === 'pt' ? 'Vida' : 'Heal'}: {flaskHint}
                  </span>
                )}
                <button
                  type="button"
                  {...pressHandlers(flaskReady ? onHeal : () => setFlaskTip(true))}
                  aria-label={`${lang === 'pt' ? 'Vida' : 'Heal'} (${flaskAriaStatus})`}
                  aria-disabled={!flaskReady}
                  className={`relative w-[52px] h-[52px] sm:w-[60px] sm:h-[60px] lg:w-[68px] lg:h-[68px] short-landscape:w-[46px] short-landscape:h-[46px] rounded-xl flex flex-col items-center justify-center p-1 short-landscape:p-0.5 overflow-hidden ${
                    flaskReady ? 'comic-btn-emerald cursor-pointer' : 'comic-btn-disabled'
                  }`}
                >
                  <HudActionComicIcon
                    kind="heal"
                    className="w-7 h-7 sm:w-8 sm:h-8 lg:w-9 lg:h-9 short-landscape:w-6 short-landscape:h-6 -mt-1.5"
                  />
                  <span
                    className={`absolute bottom-1 short-landscape:bottom-0.5 inset-x-0 mx-auto w-fit rounded-full px-1.5 short-landscape:px-1 py-[1px] text-[8.5px] sm:text-[9.5px] short-landscape:text-[7.5px] font-black leading-none ${
                      flaskReady ? 'bg-[#fffaf0] text-[#0d261e]' : 'bg-[#0d261e]/85 text-amber-200'
                    }`}
                  >
                    {hud.flask.charges <= 0
                      ? 'CAMP'
                      : !hud.flask.healUseful
                        ? lang === 'pt'
                          ? 'CHEIO'
                          : 'FULL'
                        : lang === 'pt'
                          ? 'VIDA'
                          : 'HEAL'}
                  </span>
                  {flaskCdSec && (
                    <>
                      <div
                        aria-hidden
                        className="absolute inset-0 bg-[#051410]/72 origin-bottom pointer-events-none"
                        style={{ transform: `scaleY(${Math.max(0, Math.min(1, hud.flask.cooldownRatio))})` }}
                      />
                      <div className="absolute inset-0 flex items-center justify-center text-xs short-landscape:text-[10px] font-black text-white tabular-nums pointer-events-none [text-shadow:0_1px_2px_#051410]">
                        {flaskCdSec}
                      </div>
                    </>
                  )}
                </button>
              </div>

              {/* Golden DASH button */}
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
                  className={`relative w-[60px] h-[60px] sm:w-[72px] sm:h-[72px] lg:w-[82px] lg:h-[82px] short-landscape:w-[56px] short-landscape:h-[56px] rounded-full flex flex-col items-center justify-center font-display ${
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
                    DASH
                  </span>
                </button>
              </div>
            </div>
          </div>
        )}
      </UiScale>

      {touchHud.touch && (
        <>
          <div
            className={`pointer-events-auto fixed bottom-44 z-30 ${touchHud.hand === 'left' ? 'left-3' : 'right-3'}`}
          >
            <button
              type="button"
              {...pressHandlers(onUltimate)}
              aria-label={
                lang === 'pt' ? `Alvorada Solar (${hud.ultimate.charge}%)` : `Solar Dawn (${hud.ultimate.charge}%)`
              }
              aria-disabled={!hud.ultimate.ready}
              className={`relative w-12 h-12 rounded-full border-2 border-[#0d261e] flex flex-col items-center justify-center overflow-hidden shadow-[0_3px_0_#0d261e] ${
                hud.ultimate.ready
                  ? 'bg-gradient-to-b from-yellow-300 to-amber-500 animate-pulse cursor-pointer'
                  : 'bg-[#0b2019]/85 text-amber-200'
              }`}
            >
              {!hud.ultimate.ready && (
                <span
                  aria-hidden
                  className="absolute inset-0 bg-amber-400/35 origin-bottom pointer-events-none"
                  style={{ transform: `scaleY(${Math.max(0, Math.min(1, hud.ultimate.charge / 100))})` }}
                />
              )}
              <Sun className={`relative w-5 h-5 ${hud.ultimate.ready ? 'text-[#0d261e]' : 'text-amber-300'}`} />
              <span className="relative text-[8px] font-black leading-none tabular-nums">
                {hud.ultimate.ready ? (lang === 'pt' ? 'SOL' : 'ULT') : `${hud.ultimate.charge}%`}
              </span>
            </button>
          </div>
          <TouchActionCluster
            vw={touchHud.vw}
            vh={touchHud.vh}
            hand={touchHud.hand}
            scale={touchHud.scale}
            gamepadActive={gamepadActive}
            dash={{
              label: 'DASH',
              ariaLabel: dashReady
                ? lang === 'pt'
                  ? 'Dash (pronto)'
                  : 'Dash (ready)'
                : lang === 'pt'
                  ? 'Dash (em recarga)'
                  : 'Dash (cooling down)',
              cooldownRatio: hud.dashCooldownRatio,
              onPress: onDash,
              gpKey: 'A',
            }}
            arc={
              hud.skills.slice(0, 3).map((sk): ClusterSlot => {
                const st = SKILL_STYLE[sk.id];
                const cdSec = sk.cooldownLeftMs > 0 ? (sk.cooldownLeftMs / 1000).toFixed(1) : null;
                return {
                  id: sk.id,
                  ariaLabel: `${sk.name[lang]} (${sk.ready ? (lang === 'pt' ? 'pronto' : 'ready') : lang === 'pt' ? `recarga ${cdSec}s` : `cooldown ${cdSec}s`})`,
                  ready: sk.ready,
                  readyClass: st.activeClass,
                  icon: (
                    <img
                      src={st.iconSrc}
                      alt=""
                      draggable={false}
                      className="w-full h-full object-contain drop-shadow-[0_1.5px_0_rgba(13,38,30,0.45)]"
                    />
                  ),
                  label: lang === 'pt' ? st.shortPt : st.shortEn,
                  onPress: () => onSkill(sk.id),
                  cooldownRatio: sk.cooldownMaxMs > 0 ? sk.cooldownLeftMs / sk.cooldownMaxMs : 0,
                  cooldownText: cdSec,
                  gpKey: st.gpKey,
                };
              }) as [ClusterSlot, ClusterSlot, ClusterSlot]
            }
            outer={{
              id: 'flask',
              ariaLabel: `${lang === 'pt' ? 'Vida' : 'Heal'} (${flaskAriaStatus})`,
              ready: flaskReady,
              readyClass: 'comic-btn-emerald',
              icon: <HudActionComicIcon kind="heal" className="w-full h-full" />,
              label:
                hud.flask.charges <= 0
                  ? 'CAMP'
                  : !hud.flask.healUseful
                    ? lang === 'pt'
                      ? 'CHEIO'
                      : 'FULL'
                    : lang === 'pt'
                      ? 'VIDA'
                      : 'HEAL',
              onPress: onHeal,
              lockedTip: flaskCdSec ? null : `${lang === 'pt' ? 'Vida' : 'Heal'}: ${flaskHint}`,
              cooldownRatio: hud.flask.cooldownRatio > 0.01 ? hud.flask.cooldownRatio : 0,
              cooldownText: flaskCdSec,
              corner: `${hud.flask.charges}/${hud.flask.maxCharges}`,
              gpKey: 'LB',
            }}
          />
        </>
      )}
    </div>
  );
}
