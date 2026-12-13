import { Backpack, Globe, Pause, ShieldAlert, Sparkles, Zap } from 'lucide-react';
import { RARITY_META } from '../data/gear';
import type { Lang } from '../i18n/translations';
import { useExpeditionHudSnapshot } from '../game/expeditionHudStore';
import type { ExpeditionSkillId } from '../game/expedition/types';
import { HeroPortraitBadge } from './GameIcons';

interface ExpeditionHudProps {
  lang: Lang;
  onPause: () => void;
  onOpenGear: () => void;
  onDash: () => void;
  onSkill: (id: ExpeditionSkillId) => void;
}

const SKILL_STYLE: Record<ExpeditionSkillId, { icon: string; key: string; shortPt: string; shortEn: string; ring: string; bg: string }> = {
  solar_arc: { icon: '⚔️', key: '1', shortPt: 'Corte', shortEn: 'Slash', ring: '#facc15', bg: 'linear-gradient(180deg, #fef08a 0%, #eab308 100%)' },
  transparency_lance: { icon: '🔦', key: '2', shortPt: 'Lança', shortEn: 'Lance', ring: '#38bdf8', bg: 'linear-gradient(180deg, #bae6fd 0%, #0ea5e9 100%)' },
  civic_slam: { icon: '☀️', key: '3', shortPt: 'Impacto', shortEn: 'Slam', ring: '#34d399', bg: 'linear-gradient(180deg, #a7f3d0 0%, #10b981 100%)' },
};

export function ExpeditionHud({ lang, onPause, onOpenGear, onDash, onSkill }: ExpeditionHudProps) {
  const hud = useExpeditionHudSnapshot();
  if (!hud) return null;

  const hpPct = Math.max(0, Math.min(100, Math.round((hud.hp / Math.max(1, hud.maxHp)) * 100)));
  const xpPct = Math.max(0, Math.min(100, Math.round((hud.xp / Math.max(1, hud.xpToNext)) * 100)));

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-2.5 sm:p-4 select-none">
      {/* TOP BAR */}
      <div className="flex items-start justify-between gap-2">
        {/* Left: Portrait + HP/XP + Tier */}
        <div className="flex items-start gap-2 min-w-0 max-w-[74%] sm:max-w-md">
          <div className="relative shrink-0">
            <HeroPortraitBadge mood="resolute" className="w-12 h-12" />
            <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 rounded-full bg-[#0d261e] border-2 border-[#facc15] px-1.5 py-0.2 text-[10px] font-black text-[#fde047] leading-tight">
              {hud.level}
            </span>
          </div>

          <div className="min-w-0 flex-1 rounded-2xl bg-[#0b2019]/90 border-[2.5px] border-[#0d261e] px-2.5 py-1.5 shadow-[0_3px_0_#0d261e]">
            {/* HP Row */}
            <div className="flex items-center justify-between gap-2 text-[11px] font-black text-white leading-none mb-1">
              <span className="truncate text-[#fef08a]">
                ❤️ {hud.hp}/{hud.maxHp}
              </span>
              <span className="shrink-0 text-[#38bdf8]">
                💎 {hud.shardsEarned} • ✦ {hud.gratitudeEarned}
              </span>
            </div>
            <div className="h-2.5 w-full rounded-full bg-[#051410] overflow-hidden border border-[#34d399]/30">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#22c55e] to-[#4ade80] transition-all duration-150"
                style={{ width: `${hpPct}%` }}
              />
            </div>

            {/* XP + Tier Progress */}
            <div className="mt-1 flex items-center justify-between gap-2 text-[10px] font-bold text-[#a7f3d0]">
              <span className="truncate">{hud.tierName[lang]}</span>
              <span className="shrink-0 text-[#fde047]">
                {hud.ladderReady
                  ? lang === 'pt'
                    ? '⬆️ Escada!'
                    : '⬆️ Ladder!'
                  : `${hud.mobsLeftInTier}/${hud.mobsTotalInTier} ${lang === 'pt' ? 'alvos' : 'foes'}`}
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

        {/* Right: Community Pill + Gear + Pause */}
        <div className="pointer-events-auto flex flex-col items-end gap-1.5">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onOpenGear}
              aria-label={lang === 'pt' ? 'Equipamento' : 'Gear'}
              className="w-10 h-10 rounded-full bg-[#fef9c3] border-[2.5px] border-[#0d261e] shadow-[0_3px_0_#0d261e] flex items-center justify-center text-[#0d261e] active:translate-y-0.5 cursor-pointer"
            >
              <Backpack className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={onPause}
              aria-label={lang === 'pt' ? 'Pausar' : 'Pause'}
              className="w-10 h-10 rounded-full bg-[#fef9c3] border-[2.5px] border-[#0d261e] shadow-[0_3px_0_#0d261e] flex items-center justify-center text-[#0d261e] active:translate-y-0.5 cursor-pointer"
            >
              <Pause className="w-5 h-5 fill-[#0d261e]" />
            </button>
          </div>

          <div
            className="inline-flex items-center gap-1 rounded-full bg-[#0b2019]/88 border border-[#34d399]/50 px-2 py-0.5 text-[10px] font-bold text-[#a7f3d0] shadow"
            title={
              lang === 'pt'
                ? 'Restauração coletiva assíncrona dos jogadores neste mapa'
                : 'Async community restoration progress on this map'
            }
          >
            <Globe className="w-3 h-3 text-[#4ade80]" />
            <span>{hud.community.restorationPct}%</span>
            <span className="text-[#fde047]">• {hud.community.activeBuilders}</span>
          </div>
        </div>
      </div>

      {/* CENTER-TOP: Lieutenant Boss Bar, Banner & Loot Toasts */}
      <div className="flex flex-col items-center gap-1.5 mt-1">
        {hud.lieutenant && (
          <div className="w-full max-w-sm rounded-2xl bg-[#270912]/92 border-2 border-[#facc15] px-3 py-1.5 shadow-lg">
            <div className="flex items-center justify-between text-xs font-black text-[#fde047]">
              <span className="inline-flex items-center gap-1 truncate">
                <ShieldAlert className="w-3.5 h-3.5 text-[#fb7185]" />
                {hud.lieutenant.name[lang]}
              </span>
              <span>
                {hud.lieutenant.hp}/{hud.lieutenant.maxHp}
              </span>
            </div>
            <div className="mt-1 h-2.5 w-full rounded-full bg-[#090205] overflow-hidden border border-[#f43f5e]/50">
              <div
                className="h-full bg-gradient-to-r from-[#f43f5e] via-[#fb923c] to-[#facc15] transition-all duration-150"
                style={{ width: `${Math.max(0, Math.min(100, (hud.lieutenant.hp / Math.max(1, hud.lieutenant.maxHp)) * 100))}%` }}
              />
            </div>
          </div>
        )}

        {hud.bannerText && (
          <div className="max-w-md rounded-xl bg-[#064e3b]/92 border-2 border-[#facc15] px-3 py-1.5 text-center text-xs font-bold text-[#fef9c3] shadow-lg">
            {hud.bannerText}
          </div>
        )}

        {hud.lootToasts.length > 0 && (
          <div className="flex flex-col items-center gap-1">
            {hud.lootToasts.map((t) => {
              const rMeta = RARITY_META[t.rarity];
              return (
                <div
                  key={t.id}
                  className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-black border-2 shadow-md"
                  style={{
                    backgroundColor: 'rgba(5, 20, 16, 0.92)',
                    borderColor: rMeta.border,
                    color: rMeta.color,
                  }}
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{t.label[lang]}</span>
                  {t.isNew && (
                    <span className="rounded bg-[#facc15] text-[#051410] px-1 text-[9px] font-black uppercase">
                      {lang === 'pt' ? 'NOVO' : 'NEW'}
                    </span>
                  )}
                  {t.shards && !t.gearId && <span className="text-[#38bdf8]">+{t.shards} 💎</span>}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* BOTTOM BAR: Story Beat hint + Active Skills & Dash */}
      <div className="flex items-end justify-between gap-2 pb-1">
        {/* Left: Compact objective / story beat pill */}
        <div className="max-w-[54%] sm:max-w-xs rounded-2xl bg-[#0b2019]/88 border-2 border-[#0d261e] px-2.5 py-2 text-[11px] leading-snug text-[#d1fae5] shadow">
          <div className="font-black text-[#fde047] text-[10px] uppercase tracking-wider mb-0.5">
            {lang === 'pt'
              ? `Ato I • Coletas ${hud.nodesGathered}/${hud.nodesTotal}`
              : `Act I • Nodes ${hud.nodesGathered}/${hud.nodesTotal}`}
          </div>
          <p className="line-clamp-3">{hud.storyBeat[lang]}</p>
        </div>

        {/* Right: 3 Active ARPG Skills + Dash button */}
        <div className="pointer-events-auto flex flex-col items-end gap-2">
          <div className="flex items-center gap-2">
            {hud.skills.map((sk) => {
              const st = SKILL_STYLE[sk.id];
              const cdSec = sk.cooldownLeftMs > 0 ? (sk.cooldownLeftMs / 1000).toFixed(1) : null;
              const ratio = sk.cooldownMaxMs > 0 ? sk.cooldownLeftMs / sk.cooldownMaxMs : 0;
              return (
                <button
                  key={sk.id}
                  type="button"
                  onClick={() => onSkill(sk.id)}
                  className="relative w-14 h-14 sm:w-16 sm:h-16 rounded-2xl border-[3px] border-[#0d261e] shadow-[0_4px_0_#0d261e] flex flex-col items-center justify-center overflow-hidden active:translate-y-0.5 cursor-pointer"
                  style={{ background: st.bg, opacity: sk.ready ? 1 : 0.72 }}
                >
                  <span className="text-xl leading-none">{st.icon}</span>
                  <span className="text-[10px] font-black text-[#0d261e] mt-0.5 leading-none">
                    {lang === 'pt' ? st.shortPt : st.shortEn}
                  </span>
                  <span className="hidden sm:inline-block absolute top-0.5 left-1 text-[9px] font-black text-[#0d261e]/80">
                    {st.key}
                  </span>
                  {ratio > 0 && (
                    <div
                      className="absolute inset-0 bg-[#051410]/70 flex items-center justify-center text-sm font-black text-white"
                      style={{ clipPath: `inset(${(1 - ratio) * 100}% 0 0 0)` }}
                    >
                      {cdSec}
                    </div>
                  )}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={onDash}
            className="relative w-16 h-16 sm:w-18 sm:h-18 rounded-full border-[3.5px] border-[#0d261e] shadow-[0_4px_0_#0d261e] bg-gradient-to-b from-[#fef08a] to-[#eab308] flex flex-col items-center justify-center overflow-hidden active:translate-y-0.5 cursor-pointer"
          >
            <Zap className="w-6 h-6 text-[#0d261e] fill-[#0d261e]" />
            <span className="font-display text-[11px] text-[#0d261e] leading-none">DASH</span>
            {hud.dashCooldownRatio > 0 && (
              <div
                className="absolute inset-0 bg-[#051410]/65"
                style={{ clipPath: `inset(${(1 - hud.dashCooldownRatio) * 100}% 0 0 0)` }}
              />
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
