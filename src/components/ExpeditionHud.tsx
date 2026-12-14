import { useEffect, useState } from 'react';
import { Globe, Pause, ShieldAlert, Sparkles, X, Zap } from 'lucide-react';
import { RARITY_META } from '../data/gear';
import type { Lang } from '../i18n/translations';
import { assetUrl } from '../services/assetUrl';
import { useExpeditionHudSnapshot } from '../game/expeditionHudStore';
import type { ExpeditionSkillId } from '../game/expedition/types';
import { HeroPortraitBadge } from './GameIcons';
import { KeyCap } from './KeyCap';
import { UiScale } from './UiScale';

interface ExpeditionHudProps {
  lang: Lang;
  onPause: () => void;
  onOpenGear: () => void;
  onDash: () => void;
  onSkill: (id: ExpeditionSkillId) => void;
}

const ICON_HEART = assetUrl('/assets/expedition/icons/icon_heart.webp');
const ICON_SHARD = assetUrl('/assets/expedition/icons/icon_shard.webp');
const ICON_GRAT = assetUrl('/assets/icons/icon_gratitude.webp');
const ICON_LADDER = assetUrl('/assets/expedition/icons/icon_ladder_up.webp');
const ICON_GEAR_BAG = assetUrl('/assets/expedition/icons/icon_gear_bag.webp');

const SKILL_STYLE: Record<
  ExpeditionSkillId,
  { iconSrc: string; key: string; shortPt: string; shortEn: string; activeClass: string }
> = {
  solar_arc: {
    iconSrc: assetUrl('/assets/expedition/icons/icon_skill_solar_arc.webp'),
    key: '1',
    shortPt: 'Corte',
    shortEn: 'Slash',
    activeClass: 'comic-btn-gold',
  },
  transparency_lance: {
    iconSrc: assetUrl('/assets/icons/weapon_transparency_beam.webp'),
    key: '2',
    shortPt: 'Lança',
    shortEn: 'Lance',
    activeClass: 'comic-btn-cream',
  },
  civic_slam: {
    iconSrc: assetUrl('/assets/icons/weapon_civic_nova.webp'),
    key: '3',
    shortPt: 'Impacto',
    shortEn: 'Slam',
    activeClass: 'comic-btn-emerald',
  },
};

export function ExpeditionHud({ lang, onPause, onOpenGear, onDash, onSkill }: ExpeditionHudProps) {
  const hud = useExpeditionHudSnapshot();
  const [dismissedTierBeat, setDismissedTierBeat] = useState<number>(0);

  // Auto-hide tier story tip after 5.5s so the playfield stays clean (still re-appears on next terrace!)
  useEffect(() => {
    if (!hud) return;
    const tier = hud.tierIndex;
    const t = window.setTimeout(() => setDismissedTierBeat(tier), 5500);
    return () => window.clearTimeout(t);
  }, [hud?.tierIndex]);

  if (!hud) return null;

  const hpPct = Math.max(0, Math.min(100, Math.round((hud.hp / Math.max(1, hud.maxHp)) * 100)));
  const xpPct = Math.max(0, Math.min(100, Math.round((hud.xp / Math.max(1, hud.xpToNext)) * 100)));
  const dashReady = hud.dashCooldownRatio <= 0.01;
  const dashR = 25;
  const dashCirc = 2 * Math.PI * dashR;
  const dashOffset = dashCirc * hud.dashCooldownRatio;
  const showStoryTip = dismissedTierBeat < hud.tierIndex && !hud.lieutenant && !hud.bannerText;

  return (
    <div className="pointer-events-none fixed inset-0 app-viewport z-20 select-none overflow-hidden">
      <UiScale className="flex flex-col justify-between p-2.5 sm:p-4">
        {/* TOP CLUSTER ONLY: Bar + Top-Anchored Boss Bar + Top-Anchored Toasts/Banners (NEVER over Gabriel!) */}
        <div className="safe-top flex flex-col gap-1.5 max-w-3xl w-full mx-auto">
          {/* Top Bar */}
          <div className="flex items-start justify-between gap-2">
            {/* Left: Portrait + HP/XP + Tier status */}
            <div className="flex items-start gap-2 min-w-0 flex-1 max-w-[78%] sm:max-w-md">
              <div className="relative shrink-0">
                <HeroPortraitBadge mood="resolute" className="w-12 h-12" />
                <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 rounded-full bg-[#0d261e] border-2 border-[#facc15] px-1.5 text-[10px] font-black text-[#fde047] leading-tight tabular-nums">
                  {hud.level}
                </span>
              </div>

              <div className="min-w-0 flex-1 rounded-2xl bg-[#0b2019]/92 border-[2.5px] border-[#0d261e] px-2.5 py-1.5 shadow-[0_3px_0_#0d261e]">
                {/* HP + Custom Currencies */}
                <div className="flex items-center justify-between gap-2 text-[11px] font-black text-white leading-none mb-1">
                  <span className="inline-flex items-center gap-1 text-[#fef08a] tabular-nums">
                    <img src={ICON_HEART} alt="" className="w-3.5 h-3.5 object-contain shrink-0" />
                    {hud.hp}/{hud.maxHp}
                  </span>
                  <span className="inline-flex items-center gap-2 shrink-0 tabular-nums">
                    <span className="inline-flex items-center gap-0.5 text-[#38bdf8]">
                      <img src={ICON_SHARD} alt="" className="w-3.5 h-3.5 object-contain" />
                      {hud.shardsEarned}
                    </span>
                    <span className="inline-flex items-center gap-0.5 text-[#fde047]">
                      <img src={ICON_GRAT} alt="" className="w-3.5 h-3.5 object-contain" />
                      {hud.gratitudeEarned}
                    </span>
                  </span>
                </div>
                <div className="h-2.5 w-full rounded-full bg-[#051410] overflow-hidden border border-[#34d399]/30">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#22c55e] to-[#4ade80] transition-all duration-150"
                    style={{ width: `${hpPct}%` }}
                  />
                </div>

                {/* Tier Progress + Objective */}
                <div className="mt-1 flex items-center justify-between gap-2 text-[10px] font-bold text-[#a7f3d0]">
                  <span className="truncate">{hud.tierName[lang]}</span>
                  <span className="inline-flex items-center gap-1 shrink-0 text-[#fde047] font-black">
                    {hud.ladderReady ? (
                      <>
                        <img src={ICON_LADDER} alt="" className="w-3.5 h-3.5 object-contain" />
                        <span>{lang === 'pt' ? 'Escada!' : 'Ladder!'}</span>
                      </>
                    ) : (
                      <span>
                        {hud.mobsLeftInTier}/{hud.mobsTotalInTier} • {hud.nodesGathered}/{hud.nodesTotal}
                      </span>
                    )}
                  </span>
                </div>
                <div className="mt-0.5 h-1.5 w-full rounded-full bg-[#051410] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#38bdf8] transition-all duration-200"
                    style={{ width: `${xpPct}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Right: Pause + Async Community Restoration Pill */}
            <div className="pointer-events-auto flex flex-col items-end gap-1.5 shrink-0">
              <button
                type="button"
                onClick={onPause}
                aria-label={lang === 'pt' ? 'Pausar' : 'Pause'}
                className="w-10 h-10 sm:w-11 sm:h-11 rounded-full comic-btn-cream flex items-center justify-center text-[#0d261e] cursor-pointer"
              >
                <Pause className="w-5 h-5 fill-[#0d261e]" />
              </button>

              <div
                className="inline-flex items-center gap-1 rounded-full bg-[#0b2019]/90 border border-[#34d399]/50 px-2 py-0.5 text-[10px] font-bold text-[#a7f3d0] shadow"
                title={
                  lang === 'pt'
                    ? 'Restauração coletiva assíncrona dos jogadores neste mapa'
                    : 'Async community restoration progress on this map'
                }
              >
                <Globe className="w-3 h-3 text-[#4ade80]" />
                <span className="tabular-nums">{hud.community.restorationPct}%</span>
                <span className="text-[#fde047] tabular-nums">• {hud.community.activeBuilders}</span>
              </div>
            </div>
          </div>

          {/* TOP-ANCHORED NOTIFICATIONS (strictly under Top Bar — never over the hero!) */}
          {hud.lieutenant && (
            <div className="w-full max-w-sm mx-auto rounded-2xl bg-[#270912]/92 border-2 border-[#facc15] px-3 py-1.5 shadow-[0_3px_0_#0d261e]">
              <div className="flex items-center justify-between text-xs font-black text-[#fde047]">
                <span className="inline-flex items-center gap-1 truncate">
                  <ShieldAlert className="w-3.5 h-3.5 text-[#fb7185] shrink-0" />
                  {hud.lieutenant.name[lang]}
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
            <div className="mx-auto max-w-md rounded-full bg-[#064e3b]/95 border-2 border-[#facc15] shadow-[0_3px_0_#0d261e] px-3.5 py-1 text-center text-xs font-extrabold text-[#fef9c3]">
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
            <div className="flex flex-col items-start gap-1">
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
                    {t.shards && !t.gearId && (
                      <span className="text-[#38bdf8] tabular-nums">+{t.shards}</span>
                    )}
                    <Sparkles className="w-3 h-3 opacity-80" />
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* BOTTOM DOCK — 1-for-1 Arena GameHud layout: 3 Active Skills centered, Gear Bag stacked above round DASH on right */}
        <div className="safe-bottom relative flex items-end justify-center max-w-3xl w-full mx-auto pr-[72px] sm:pr-[88px] lg:pr-[100px] min-h-[136px] sm:min-h-[156px]">
          {/* Centered 3 Active Skills (exact same slot position & comic framing as Apoio / Lei / Mutirão!) */}
          <div className="pointer-events-auto flex items-end gap-2 sm:gap-3 mb-1">
            {hud.skills.map((sk) => {
              const st = SKILL_STYLE[sk.id];
              const cdSec = sk.cooldownLeftMs > 0 ? (sk.cooldownLeftMs / 1000).toFixed(1) : null;
              const ratio = sk.cooldownMaxMs > 0 ? sk.cooldownLeftMs / sk.cooldownMaxMs : 0;
              return (
                <div key={sk.id} className="relative flex flex-col items-center">
                  <KeyCap className="absolute -top-3 left-1/2 -translate-x-1/2 z-10 h-5 px-1.5 text-[10px]">
                    {st.key}
                  </KeyCap>
                  <button
                    type="button"
                    onClick={() => onSkill(sk.id)}
                    className={`relative w-[58px] h-[58px] sm:w-[68px] sm:h-[68px] lg:w-[76px] lg:h-[76px] rounded-2xl flex flex-col items-center justify-center p-1 overflow-hidden cursor-pointer ${
                      sk.ready ? st.activeClass : 'comic-btn-disabled'
                    }`}
                  >
                    <img
                      src={st.iconSrc}
                      alt={sk.name[lang]}
                      className="w-8 h-8 sm:w-10 sm:h-10 object-contain drop-shadow-[0_1.5px_0_rgba(13,38,30,0.45)]"
                    />
                    <span className="mt-0.5 rounded-md bg-[#0d261e] px-1.5 py-[1px] text-[9px] sm:text-[10px] font-black text-[#fef08a] leading-none">
                      {lang === 'pt' ? st.shortPt : st.shortEn}
                    </span>
                    {ratio > 0 && (
                      <div
                        className="absolute inset-0 bg-[#051410]/72 flex items-center justify-center text-sm font-black text-white tabular-nums"
                        style={{ clipPath: `inset(${(1 - ratio) * 100}% 0 0 0)` }}
                      >
                        {cdSec}
                      </div>
                    )}
                  </button>
                </div>
              );
            })}
          </div>

          {/* Right thumb column: Gear Bag stacked cleanly above round golden DASH (mirrors Heal above DASH in Arena!) */}
          <div className="pointer-events-auto absolute right-0 bottom-0 flex flex-col items-center gap-3.5 mb-0.5">
            <button
              type="button"
              onClick={onOpenGear}
              aria-label={lang === 'pt' ? 'Equipamento' : 'Gear'}
              className="relative w-[56px] h-[56px] sm:w-[66px] sm:h-[66px] rounded-2xl comic-btn-cream flex flex-col items-center justify-center p-1 cursor-pointer"
            >
              <img src={ICON_GEAR_BAG} alt="" className="w-8 h-8 sm:w-9 sm:h-9 object-contain" />
              <span className="mt-0.5 rounded-md bg-[#0d261e] px-1.5 py-[1px] text-[9px] font-black text-[#fde047] leading-none">
                GEAR
              </span>
            </button>

            <div className="relative">
              <KeyCap className="absolute -top-3 left-1/2 -translate-x-1/2 z-10 h-6 px-1.5 text-[11px]">
                {lang === 'pt' ? 'Espaço' : 'Space'}
              </KeyCap>
              <button
                type="button"
                onClick={onDash}
                disabled={!dashReady}
                className={`relative w-16 h-16 sm:w-[76px] sm:h-[76px] lg:w-[88px] lg:h-[88px] rounded-full flex flex-col items-center justify-center font-display ${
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
                  className={`w-5 h-5 sm:w-6 sm:h-6 lg:w-8 lg:h-8 ${
                    dashReady ? 'fill-[#0d261e] text-[#0d261e]' : 'text-[#3a5449]'
                  }`}
                />
                <span className="text-[10px] sm:text-[11px] lg:text-sm tracking-wider leading-none mt-0.5">
                  DASH
                </span>
              </button>
            </div>
          </div>
        </div>
      </UiScale>
    </div>
  );
}
