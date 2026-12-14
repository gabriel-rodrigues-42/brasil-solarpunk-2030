import { useEffect, useMemo, useState } from 'react';
import { ArrowUpCircle, Check, ChevronDown, ChevronUp, Shield, Sparkles, Swords, X } from 'lucide-react';
import {
  ARENA_PERK_CAPS,
  GEAR_BY_ID,
  GEAR_CATALOG,
  GEAR_SLOTS,
  GEAR_SLOT_ICON_URL,
  MAX_GEAR_LEVEL,
  RARITY_META,
  computeArenaGearPerks,
  computeExpeditionStats,
  getGearUpgradeCost,
  scaledItemStats,
  type EquippedGearMap,
  type GearSlot,
  type OwnedGearItem,
} from '../data/gear';
import type { Lang } from '../i18n/translations';
import { assetUrl } from '../services/assetUrl';
import { soundEngine } from '../services/audio';

interface GearShowcaseModalProps {
  lang: Lang;
  heroLevel: number;
  solarShards: number;
  ownedGear: OwnedGearItem[];
  equippedGear: EquippedGearMap;
  onEquip: (slot: GearSlot, gearId: string) => void;
  onUpgrade: (gearId: string) => void;
  onClose: () => void;
}

const ICON_GEAR_BAG = assetUrl('/assets/expedition/icons/icon_gear_bag.webp');
const ICON_SHARD = assetUrl('/assets/expedition/icons/icon_shard.webp');
const ICON_LOCK = assetUrl('/assets/expedition/icons/icon_lock.webp');

const SLOT_LABELS: Record<GearSlot, { pt: string; en: string }> = {
  visor: { pt: 'Visor', en: 'Visor' },
  mantle: { pt: 'Manto', en: 'Mantle' },
  tool: { pt: 'Arma', en: 'Tool' },
  emblem: { pt: 'Brasão', en: 'Emblem' },
};

export function GearShowcaseModal({
  lang,
  heroLevel,
  solarShards,
  ownedGear,
  equippedGear,
  onEquip,
  onUpgrade,
  onClose,
}: GearShowcaseModalProps) {
  const ownedById = useMemo(() => new Map(ownedGear.map((o) => [o.id, o])), [ownedGear]);
  const [selectedId, setSelectedId] = useState<string>(
    equippedGear.tool ?? ownedGear[0]?.id ?? 'tool_manopla_base',
  );
  const [slotFilter, setSlotFilter] = useState<GearSlot | 'all'>('all');
  const [statsOpen, setStatsOpen] = useState(false);
  const [flashSlot, setFlashSlot] = useState<GearSlot | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const stats = useMemo(
    () => computeExpeditionStats(equippedGear, ownedGear, heroLevel),
    [equippedGear, ownedGear, heroLevel],
  );
  const arenaPerks = useMemo(
    () => computeArenaGearPerks(equippedGear, ownedGear),
    [equippedGear, ownedGear],
  );

  const visorDef = equippedGear.visor ? GEAR_BY_ID[equippedGear.visor] : null;
  const mantleDef = equippedGear.mantle ? GEAR_BY_ID[equippedGear.mantle] : null;
  const toolDef = equippedGear.tool ? GEAR_BY_ID[equippedGear.tool] : null;
  const emblemDef = equippedGear.emblem ? GEAR_BY_ID[equippedGear.emblem] : null;

  const selectedDef = GEAR_BY_ID[selectedId] ?? GEAR_BY_ID.tool_manopla_base;
  const selectedOwned = ownedById.get(selectedDef.id) ?? null;
  const selectedEquipped = equippedGear[selectedDef.slot] === selectedDef.id;
  const upgradeCost = selectedOwned ? getGearUpgradeCost(selectedDef, selectedOwned.level) : 0;
  const canUpgrade = Boolean(selectedOwned && selectedOwned.level < MAX_GEAR_LEVEL && solarShards >= upgradeCost);
  const selectedScaled = selectedOwned ? scaledItemStats(selectedDef, selectedOwned.level) : scaledItemStats(selectedDef, 1);

  const filteredCatalog = useMemo(() => {
    const list = slotFilter === 'all' ? GEAR_CATALOG : GEAR_CATALOG.filter((g) => g.slot === slotFilter);
    return [...list].sort((a, b) => {
      const ao = ownedById.has(a.id) ? 0 : 1;
      const bo = ownedById.has(b.id) ? 0 : 1;
      if (ao !== bo) return ao - bo;
      return RARITY_META[b.rarity].powerMult - RARITY_META[a.rarity].powerMult;
    });
  }, [slotFilter, ownedById]);

  const triggerEquip = (slot: GearSlot, id: string) => {
    onEquip(slot, id);
    soundEngine.playGratitudeBurst();
    setFlashSlot(slot);
    window.setTimeout(() => setFlashSlot((cur) => (cur === slot ? null : cur)), 520);
  };

  const highestRarityColor = RARITY_META[stats.highestRarity].color;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={lang === 'pt' ? 'Equipamento de Gabriel' : "Gabriel's Expedition Gear"}
      className="fixed inset-0 app-viewport z-50 md:bg-[#05120e]/82 md:backdrop-blur-sm md:flex md:items-center md:justify-center md:p-5"
    >
      {/* True edge-to-edge full-screen dark sheet on mobile; sleek centered frame on desktop */}
      <div className="w-full h-full md:max-w-4xl md:max-h-[90vh] md:rounded-3xl md:border-[3px] md:border-[#34d399]/40 md:shadow-2xl bg-[#071913] text-[#ecfdf5] flex flex-col overflow-hidden">
        {/* TOP HEADER (sticky, thumb-sized 44x44 close button) */}
        <div className="shrink-0 safe-top bg-gradient-to-r from-[#064e3b] via-[#0c3528] to-[#071913] border-b border-[#34d399]/30 px-3.5 pb-2.5 flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-[#facc15] p-1 border-2 border-[#0d261e] shadow-[0_2px_0_#0d261e] shrink-0">
              <img src={ICON_GEAR_BAG} alt="" className="w-full h-full object-contain" />
            </span>
            <div className="min-w-0">
              <h2 className="font-display text-lg sm:text-xl leading-tight text-[#fef08a] truncate">
                {lang === 'pt' ? 'Equipamento de Gabriel' : "Gabriel's Gear"}
              </h2>
              <div className="text-xs font-bold text-[#a7f3d0] flex items-center gap-2 flex-wrap">
                <span>Lv.{heroLevel}</span>
                <span>•</span>
                <span>
                  PWR <strong className="text-white">{stats.powerScore}</strong>
                </span>
                <span>•</span>
                <span className="inline-flex items-center gap-1">
                  <img src={ICON_SHARD} alt="" className="w-3.5 h-3.5 object-contain" />
                  <strong className="text-[#38bdf8] tabular-nums">{solarShards}</strong>
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={lang === 'pt' ? 'Fechar' : 'Close'}
            className="w-11 h-11 rounded-xl bg-[#103327] active:bg-[#1a4c3b] border-2 border-[#34d399]/45 flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-6 h-6 text-[#ecfdf5]" />
          </button>
        </div>

        {/* HERO SHOWCASE + 2x2 LARGE EQUIPPED SLOTS + EXPANDABLE STATS BAR */}
        <div
          className="shrink-0 border-b border-[#34d399]/25 px-3.5 py-2.5"
          style={{
            background: `radial-gradient(circle at 26% 45%, ${highestRarityColor}26 0%, #091f17 65%, #061510 100%)`,
          }}
        >
          <div className="flex items-center gap-3">
            {/* Left: Standing Gabriel Paper-Doll Showcase */}
            <div className="relative w-32 h-40 sm:w-40 sm:h-48 shrink-0 flex items-center justify-center select-none">
              {mantleDef && (
                <div
                  className="pointer-events-none absolute top-[16%] left-1/2 -translate-x-1/2 w-28 h-36 rounded-full blur-xl transition-all duration-300"
                  style={{
                    backgroundColor: mantleDef.accentColor,
                    opacity: flashSlot === 'mantle' ? 0.55 : 0.25,
                  }}
                />
              )}
              <div
                className="pointer-events-none absolute bottom-1 left-1/2 -translate-x-1/2 w-28 h-6 rounded-full border-2 transition-all duration-300"
                style={{
                  borderColor: emblemDef ? emblemDef.accentColor : '#34d39966',
                  boxShadow: emblemDef ? `0 0 14px ${emblemDef.accentColor}99` : '0 0 8px #34d39944',
                  backgroundColor: emblemDef ? `${emblemDef.accentColor}26` : 'rgba(52,211,153,0.12)',
                }}
              />
              <img
                src={assetUrl('/assets/expedition/hero_showcase_base.webp')}
                alt="Gabriel Solarpunk Showcase"
                className={`relative z-10 h-full w-auto object-contain drop-shadow-[0_8px_10px_rgba(0,0,0,0.65)] transition-transform duration-300 ${
                  flashSlot ? 'scale-105' : 'scale-100'
                }`}
              />
              {visorDef && (
                <div
                  className="pointer-events-none absolute z-20 top-[10.5%] left-1/2 -translate-x-1/2 w-7 h-2 rounded-full border border-white/80"
                  style={{
                    background: `linear-gradient(90deg, ${visorDef.accentColor}cc, #ffffffcc, ${visorDef.accentColor}cc)`,
                    boxShadow: `0 0 10px ${visorDef.accentColor}`,
                  }}
                />
              )}
              {toolDef && (
                <div
                  className="pointer-events-none absolute z-20 top-[44%] right-[16%] w-8 h-8 rounded-full border-2 animate-pulse"
                  style={{
                    borderColor: toolDef.accentColor,
                    background: `radial-gradient(circle, ${toolDef.accentColor}66 0%, transparent 72%)`,
                    boxShadow: `0 0 14px ${toolDef.accentColor}`,
                  }}
                />
              )}
              {emblemDef && (
                <div
                  className="pointer-events-none absolute z-20 bottom-3 right-0.5 w-7 h-7 rounded-full border-2 flex items-center justify-center p-0.5 shadow-lg"
                  style={{
                    borderColor: emblemDef.accentColor,
                    backgroundColor: '#051410ee',
                    boxShadow: `0 0 10px ${emblemDef.accentColor}`,
                  }}
                >
                  <img src={GEAR_SLOT_ICON_URL.emblem} alt="" className="w-full h-full object-contain" />
                </div>
              )}
              {flashSlot && (
                <div
                  className="pointer-events-none absolute inset-0 z-30 rounded-full animate-ping opacity-30"
                  style={{ backgroundColor: highestRarityColor }}
                />
              )}
            </div>

            {/* Right: 2x2 Large Thumb-Sized Equipped Slots */}
            <div className="flex-1 min-w-0 grid grid-cols-2 gap-2">
              {GEAR_SLOTS.map((slot) => {
                const eqId = equippedGear[slot];
                const def = eqId ? GEAR_BY_ID[eqId] : null;
                const owned = eqId ? ownedById.get(eqId) : null;
                const rMeta = def ? RARITY_META[def.rarity] : null;
                const isSel = def?.id === selectedDef.id;
                return (
                  <button
                    key={slot}
                    type="button"
                    onClick={() => {
                      setSlotFilter(slot);
                      if (def) setSelectedId(def.id);
                    }}
                    className={`relative min-h-[68px] rounded-2xl px-2.5 py-2 flex items-center gap-2 border-2 transition cursor-pointer active:scale-[0.98] ${
                      isSel ? 'ring-2 ring-[#fde047]' : ''
                    }`}
                    style={{
                      borderColor: rMeta ? rMeta.border : '#1d3c31',
                      backgroundColor: rMeta ? rMeta.bg : 'rgba(11, 31, 24, 0.85)',
                    }}
                  >
                    <img
                      src={GEAR_SLOT_ICON_URL[slot]}
                      alt={SLOT_LABELS[slot][lang]}
                      className={`w-9 h-9 object-contain shrink-0 ${def ? '' : 'opacity-40 grayscale'}`}
                    />
                    <div className="min-w-0 text-left">
                      <div className="text-[11px] font-black uppercase tracking-wide text-[#a7f3d0] leading-none">
                        {SLOT_LABELS[slot][lang]}
                      </div>
                      <div className="text-xs font-bold text-white truncate mt-1">
                        {def ? def.name[lang] : lang === 'pt' ? 'Vazio' : 'Empty'}
                      </div>
                    </div>
                    {owned && (
                      <span className="absolute -top-1.5 -right-1.5 rounded-lg bg-[#0d261e] border border-[#facc15] px-1.5 py-0.5 text-[10px] font-black text-[#fde047] leading-none">
                        Lv.{owned.level}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Compact 1-Row Tappable Stats Summary Bar (expands full Ato I & Ato II breakdown on tap) */}
          <button
            type="button"
            onClick={() => setStatsOpen((o) => !o)}
            className="mt-2.5 w-full min-h-[40px] rounded-xl bg-[#0b231b] border border-[#34d399]/35 px-3 py-1.5 flex items-center justify-between gap-2 text-xs font-bold text-[#d1fae5] cursor-pointer active:bg-[#103025]"
          >
            <div className="flex items-center gap-2.5 overflow-x-auto no-scrollbar whitespace-nowrap">
              <span className="text-[#fde047] font-black">ATK {stats.atk}</span>
              <span className="text-[#4ade80] font-black">HP {stats.maxHp}</span>
              <span className="text-[#fda4af] font-black">CRIT {stats.critPct}%</span>
              <span className="text-[#93c5fd]">
                Arena: +{arenaPerks.damageBonusPct}%
              </span>
            </div>
            <span className="inline-flex items-center gap-1 text-[11px] font-black text-[#a7f3d0] shrink-0">
              {lang === 'pt' ? 'Status' : 'Stats'}
              {statsOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </span>
          </button>

          {statsOpen && (
            <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-xl bg-[#0d2920] border border-[#34d399]/35 p-2.5">
                <div className="flex items-center gap-1 font-black text-[#4ade80] uppercase text-[10px] tracking-wider mb-1.5">
                  <Swords className="w-3.5 h-3.5" />
                  {lang === 'pt' ? 'Ato I • Expedição' : 'Act I • Expedition'}
                </div>
                <div className="space-y-0.5 text-[#d1fae5]">
                  <div className="flex justify-between"><span>ATK</span><strong>{stats.atk}</strong></div>
                  <div className="flex justify-between"><span>HP / ARM</span><strong>{stats.maxHp} / {stats.armor}</strong></div>
                  <div className="flex justify-between"><span>CRIT / HASTE</span><strong>{stats.critPct}% / {stats.hastePct}%</strong></div>
                  <div className="flex justify-between"><span>SPD / GATHER</span><strong>+{stats.speedPct}% / +{stats.gatherPct}%</strong></div>
                </div>
              </div>
              <div className="rounded-xl bg-[#132620] border border-[#facc15]/40 p-2.5">
                <div className="flex items-center gap-1 font-black text-[#fde047] uppercase text-[10px] tracking-wider mb-1.5">
                  <Shield className="w-3.5 h-3.5" />
                  {lang === 'pt' ? 'Ato II • Bônus Arena' : 'Act II • Arena Perks'}
                </div>
                <div className="space-y-0.5 text-[#fef9c3]/90">
                  <div className="flex justify-between"><span>Max HP</span><strong>+{arenaPerks.bonusMaxHp}/{ARENA_PERK_CAPS.bonusMaxHp}</strong></div>
                  <div className="flex justify-between"><span>{lang === 'pt' ? 'Dano' : 'Damage'}</span><strong>+{arenaPerks.damageBonusPct}%/{ARENA_PERK_CAPS.damageBonusPct}%</strong></div>
                  <div className="flex justify-between"><span>Dash CD</span><strong>-{arenaPerks.dashCdReductionPct}%/{ARENA_PERK_CAPS.dashCdReductionPct}%</strong></div>
                  <div className="flex justify-between"><span>✦ / Magnet</span><strong>+{arenaPerks.startGratitude} / +{arenaPerks.magnetBonusPct}%</strong></div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* SINGLE-ROW HORIZONTALLY SCROLLABLE CHUNKY TAB BAR (44px+ touch height!) */}
        <div
          role="tablist"
          className="shrink-0 bg-[#081d16] border-b border-[#34d399]/25 px-3 py-2 flex items-center gap-2 overflow-x-auto no-scrollbar"
        >
          <button
            type="button"
            role="tab"
            aria-selected={slotFilter === 'all'}
            onClick={() => setSlotFilter('all')}
            className={`shrink-0 min-h-[44px] px-4 rounded-xl text-sm font-black whitespace-nowrap cursor-pointer border-2 transition ${
              slotFilter === 'all'
                ? 'bg-[#facc15] text-[#0d261e] border-[#0d261e] shadow-[0_2px_0_#0d261e]'
                : 'bg-[#0f2c22] text-[#a7f3d0] border-[#34d399]/30'
            }`}
          >
            {lang === 'pt' ? 'Todos' : 'All'} ({ownedGear.length}/{GEAR_CATALOG.length})
          </button>
          {GEAR_SLOTS.map((s) => (
            <button
              key={s}
              type="button"
              role="tab"
              aria-selected={slotFilter === s}
              onClick={() => setSlotFilter(s)}
              className={`shrink-0 min-h-[44px] px-4 rounded-xl text-sm font-black whitespace-nowrap cursor-pointer border-2 inline-flex items-center gap-2 transition ${
                slotFilter === s
                  ? 'bg-[#34d399] text-[#0d261e] border-[#0d261e] shadow-[0_2px_0_#0d261e]'
                  : 'bg-[#0f2c22] text-[#a7f3d0] border-[#34d399]/30'
              }`}
            >
              <img src={GEAR_SLOT_ICON_URL[s]} alt="" className="w-5 h-5 object-contain" />
              <span>{SLOT_LABELS[s][lang]}</span>
            </button>
          ))}
        </div>

        {/* BIG THUMB-FRIENDLY 3-COLUMN SCROLLABLE INVENTORY GRID */}
        <div className="flex-1 min-h-0 overflow-y-auto px-3 py-3 bg-[#05130e]">
          <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
            {filteredCatalog.map((item) => {
              const owned = ownedById.get(item.id);
              const isEq = equippedGear[item.slot] === item.id;
              const isSel = selectedDef.id === item.id;
              const rMeta = RARITY_META[item.rarity];
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedId(item.id)}
                  className={`relative min-h-[108px] rounded-2xl p-2.5 flex flex-col items-center justify-center border-2 transition cursor-pointer active:scale-[0.97] ${
                    isSel ? 'ring-2 ring-white shadow-lg scale-[1.02]' : ''
                  } ${owned ? 'opacity-100' : 'opacity-45 grayscale'}`}
                  style={{
                    borderColor: owned ? rMeta.border : '#1d372e',
                    backgroundColor: owned ? rMeta.bg : 'rgba(11, 27, 21, 0.85)',
                  }}
                >
                  <img
                    src={GEAR_SLOT_ICON_URL[item.slot]}
                    alt={item.name[lang]}
                    className="w-11 h-11 object-contain drop-shadow"
                  />
                  <span className="text-xs font-extrabold text-white mt-1.5 leading-tight text-center line-clamp-2">
                    {item.name[lang]}
                  </span>
                  {owned ? (
                    <span className="text-[11px] font-black mt-0.5" style={{ color: rMeta.color }}>
                      Lv.{owned.level}
                    </span>
                  ) : (
                    <span className="text-[10px] font-bold text-[#94a3b8] mt-0.5">
                      {lang === 'pt' ? 'Bloqueado' : 'Locked'}
                    </span>
                  )}
                  {isEq && (
                    <span className="absolute top-1.5 left-1.5 w-6 h-6 rounded-full bg-[#4ade80] text-[#051410] flex items-center justify-center border-2 border-[#051410] shadow">
                      <Check className="w-3.5 h-3.5 stroke-[3]" />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* STICKY BOTTOM ACTION DOCK — Always right under the user's thumb! */}
        <div
          className="shrink-0 safe-bottom border-t-2 px-3.5 pt-3 bg-[#0a2119]"
          style={{ borderColor: RARITY_META[selectedDef.rarity].border }}
        >
          <div className="flex items-start gap-3 mb-2.5">
            <div
              className="w-12 h-12 rounded-xl flex items-center justify-center p-1.5 border-2 shrink-0"
              style={{
                borderColor: RARITY_META[selectedDef.rarity].border,
                backgroundColor: RARITY_META[selectedDef.rarity].bg,
              }}
            >
              <img src={GEAR_SLOT_ICON_URL[selectedDef.slot]} alt="" className="w-full h-full object-contain" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="font-display text-base sm:text-lg text-white leading-tight">
                  {selectedDef.name[lang]}
                </span>
                <span
                  className="text-[10px] font-black uppercase px-1.5 py-0.5 rounded-md border"
                  style={{
                    color: RARITY_META[selectedDef.rarity].color,
                    borderColor: RARITY_META[selectedDef.rarity].border,
                    backgroundColor: RARITY_META[selectedDef.rarity].bg,
                  }}
                >
                  {RARITY_META[selectedDef.rarity].label[lang]}
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5 mt-1 text-xs font-bold">
                {selectedScaled.atk > 0 && <span className="px-2 py-0.5 rounded-md bg-[#123529] text-[#fde047]">+{selectedScaled.atk} ATK</span>}
                {selectedScaled.maxHp > 0 && <span className="px-2 py-0.5 rounded-md bg-[#123529] text-[#4ade80]">+{selectedScaled.maxHp} HP</span>}
                {selectedScaled.armor > 0 && <span className="px-2 py-0.5 rounded-md bg-[#123529] text-[#93c5fd]">+{selectedScaled.armor} ARM</span>}
                {selectedScaled.critPct > 0 && <span className="px-2 py-0.5 rounded-md bg-[#123529] text-[#fda4af]">+{selectedScaled.critPct}% CRIT</span>}
                {selectedScaled.hastePct > 0 && <span className="px-2 py-0.5 rounded-md bg-[#123529] text-[#c4b5fd]">+{selectedScaled.hastePct}% HASTE</span>}
                {selectedScaled.speedPct > 0 && <span className="px-2 py-0.5 rounded-md bg-[#123529] text-[#67e8f9]">+{selectedScaled.speedPct}% SPD</span>}
                {selectedScaled.gatherPct > 0 && <span className="px-2 py-0.5 rounded-md bg-[#123529] text-[#86efac]">+{selectedScaled.gatherPct}% GATHER</span>}
              </div>
            </div>
          </div>

          {selectedOwned ? (
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={selectedEquipped}
                onClick={() => triggerEquip(selectedDef.slot, selectedDef.id)}
                className={`min-h-[48px] rounded-2xl px-4 font-display text-base inline-flex items-center justify-center gap-2 border-2 border-[#0d261e] ${
                  selectedEquipped
                    ? 'bg-[#15392d] text-[#86efac] cursor-default'
                    : 'comic-btn-gold text-[#0d261e] cursor-pointer'
                }`}
              >
                <Sparkles className="w-5 h-5" />
                <span>
                  {selectedEquipped
                    ? lang === 'pt'
                      ? 'Equipado'
                      : 'Equipped'
                    : lang === 'pt'
                      ? 'Equipar'
                      : 'Equip'}
                </span>
              </button>

              {selectedOwned.level < MAX_GEAR_LEVEL ? (
                <button
                  type="button"
                  disabled={!canUpgrade}
                  onClick={() => {
                    onUpgrade(selectedDef.id);
                    soundEngine.playLawPassed();
                  }}
                  className={`min-h-[48px] rounded-2xl px-4 font-display text-base inline-flex items-center justify-center gap-2 border-2 border-[#0d261e] ${
                    canUpgrade
                      ? 'bg-[#38bdf8] active:bg-[#7dd3fc] text-[#051410] cursor-pointer shadow-[0_3px_0_#0d261e]'
                      : 'bg-[#122b23] text-[#64748b] cursor-not-allowed'
                  }`}
                >
                  <ArrowUpCircle className="w-5 h-5 shrink-0" />
                  <span>{lang === 'pt' ? 'Melhorar' : 'Upgrade'}</span>
                  <span className="inline-flex items-center gap-1">
                    <img src={ICON_SHARD} alt="" className="w-4 h-4 object-contain" />
                    {upgradeCost}
                  </span>
                </button>
              ) : (
                <div className="min-h-[48px] rounded-2xl bg-[#422006] border-2 border-[#facc15] flex items-center justify-center font-display text-sm text-[#fde047]">
                  MAX Lv.{MAX_GEAR_LEVEL}
                </div>
              )}
            </div>
          ) : (
            <div className="min-h-[48px] rounded-xl bg-[#071812] border border-[#34d399]/25 px-3.5 py-2 text-xs font-bold text-[#a7f3d0]/85 flex items-center gap-2.5">
              <img src={ICON_LOCK} alt="" className="w-5 h-5 object-contain shrink-0" />
              <span>
                {lang === 'pt'
                  ? `Encontre este item em pilares de loot nas Expedições de "${selectedDef.mapOrigin}".`
                  : `Find this item from loot pillars in "${selectedDef.mapOrigin}" Expeditions.`}
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
