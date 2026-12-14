import { useMemo, useState } from 'react';
import { ArrowUpCircle, Check, Shield, Sparkles, Swords, X } from 'lucide-react';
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
import { ComicModal } from './ComicModal';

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
  const [flashSlot, setFlashSlot] = useState<GearSlot | null>(null);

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
    // Owned items first, then by rarity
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
    <ComicModal panelClassName="max-w-3xl overflow-y-auto" overlayClassName="z-50 p-3 sm:p-4">
      <div className="bg-[#0b2019] text-[#ecfdf5] rounded-2xl border-[3px] border-[#0d261e] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 py-3 bg-gradient-to-r from-[#064e3b] via-[#0f3d2e] to-[#0b2019] border-b-2 border-[#34d399]/30">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-[#facc15] p-1 border-2 border-[#0d261e] shadow-[0_2px_0_#0d261e]">
              <img src={ICON_GEAR_BAG} alt="" className="w-full h-full object-contain" />
            </span>
            <div className="min-w-0">
              <h2 className="font-display text-lg sm:text-xl leading-tight text-[#fef08a] truncate">
                {lang === 'pt' ? 'Equipamento de Gabriel' : "Gabriel's Expedition Gear"}
              </h2>
              <p className="text-xs text-[#a7f3d0]/90 inline-flex items-center gap-1.5 flex-wrap">
                <span>Lv.{heroLevel}</span>
                <span>•</span>
                <span>
                  PWR <strong className="text-white">{stats.powerScore}</strong>
                </span>
                <span>•</span>
                <span className="inline-flex items-center gap-1">
                  <img src={ICON_SHARD} alt="" className="w-3.5 h-3.5 object-contain" />
                  <strong className="text-[#38bdf8]">{solarShards}</strong>{' '}
                  {lang === 'pt' ? 'Fragmentos' : 'Shards'}
                </span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={lang === 'pt' ? 'Fechar' : 'Close'}
            className="w-9 h-9 rounded-xl bg-[#133529] hover:bg-[#1b4a3a] border-2 border-[#34d399]/40 flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5 text-[#ecfdf5]" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 p-3.5 md:max-h-[78vh] md:overflow-y-auto">
          {/* LEFT: Paper-Doll Hero Showcase (inspired by reference video!) */}
          <div className="md:col-span-5 flex flex-col gap-2.5">
            <div
              className="relative rounded-2xl border-2 border-[#34d399]/40 overflow-hidden px-3 pt-3 pb-4 flex flex-col items-center"
              style={{
                background: `radial-gradient(circle at 50% 42%, ${highestRarityColor}28 0%, #0a1f18 68%, #05110d 100%)`,
              }}
            >
              {/* Equipped Mantle Aura Layer behind Gabriel */}
              {mantleDef && (
                <div
                  className="pointer-events-none absolute top-[18%] left-1/2 -translate-x-1/2 w-44 h-52 rounded-full blur-2xl transition-all duration-300"
                  style={{
                    backgroundColor: mantleDef.accentColor,
                    opacity: flashSlot === 'mantle' ? 0.52 : 0.24,
                  }}
                />
              )}

              {/* Standing Hero Pedestal + Visual Slot Overlays */}
              <div className="relative w-44 h-56 sm:w-48 sm:h-60 flex items-center justify-center select-none">
                {/* Pedestal Emblem Ring */}
                <div
                  className="pointer-events-none absolute bottom-1 left-1/2 -translate-x-1/2 w-36 h-8 rounded-full border-2 transition-all duration-300"
                  style={{
                    borderColor: emblemDef ? emblemDef.accentColor : '#34d39966',
                    boxShadow: emblemDef ? `0 0 18px ${emblemDef.accentColor}99` : '0 0 10px #34d39944',
                    backgroundColor: emblemDef ? `${emblemDef.accentColor}26` : 'rgba(52,211,153,0.12)',
                  }}
                />

                {/* Full-body Gabriel Showcase Base */}
                <img
                  src={assetUrl('/assets/expedition/hero_showcase_base.webp')}
                  alt="Gabriel Solarpunk Showcase"
                  className={`relative z-10 h-full w-auto object-contain drop-shadow-[0_10px_14px_rgba(0,0,0,0.65)] transition-transform duration-300 ${
                    flashSlot ? 'scale-105' : 'scale-100'
                  }`}
                />

                {/* LIVE VISUAL OVERLAY: Visor Band across eyes */}
                {visorDef && (
                  <div
                    className="pointer-events-none absolute z-20 top-[10.5%] left-1/2 -translate-x-1/2 w-9 h-2.5 rounded-full border border-white/80 transition-all duration-300"
                    style={{
                      background: `linear-gradient(90deg, ${visorDef.accentColor}cc, #ffffffcc, ${visorDef.accentColor}cc)`,
                      boxShadow: `0 0 12px ${visorDef.accentColor}`,
                    }}
                  />
                )}

                {/* LIVE VISUAL OVERLAY: Tool Gauntlet Energy Halo */}
                {toolDef && (
                  <div
                    className="pointer-events-none absolute z-20 top-[44%] right-[19%] w-10 h-10 rounded-full border-2 animate-pulse"
                    style={{
                      borderColor: toolDef.accentColor,
                      background: `radial-gradient(circle, ${toolDef.accentColor}66 0%, transparent 72%)`,
                      boxShadow: `0 0 16px ${toolDef.accentColor}`,
                    }}
                  />
                )}

                {/* LIVE VISUAL OVERLAY: Emblem Crest Floating Badge */}
                {emblemDef && (
                  <div
                    className="pointer-events-none absolute z-20 bottom-4 right-2 w-9 h-9 rounded-full border-2 flex items-center justify-center p-1 shadow-lg"
                    style={{
                      borderColor: emblemDef.accentColor,
                      backgroundColor: '#051410ee',
                      boxShadow: `0 0 12px ${emblemDef.accentColor}`,
                    }}
                  >
                    <img src={GEAR_SLOT_ICON_URL.emblem} alt="" className="w-full h-full object-contain" />
                  </div>
                )}

                {/* Equip flash burst */}
                {flashSlot && (
                  <div
                    className="pointer-events-none absolute inset-0 z-30 rounded-full animate-ping opacity-35"
                    style={{ backgroundColor: highestRarityColor }}
                  />
                )}
              </div>

              {/* 4 Equipped Slot Orbs (reference-video left-rail style!) */}
              <div className="grid grid-cols-4 gap-1.5 w-full mt-2">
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
                      className={`relative rounded-xl p-1.5 flex flex-col items-center justify-center border-2 transition cursor-pointer ${
                        isSel ? 'ring-2 ring-[#fde047]' : ''
                      }`}
                      style={{
                        borderColor: rMeta ? rMeta.border : '#1e3a30',
                        backgroundColor: rMeta ? rMeta.bg : 'rgba(15, 38, 30, 0.7)',
                      }}
                    >
                      <img
                        src={GEAR_SLOT_ICON_URL[slot]}
                        alt={SLOT_LABELS[slot][lang]}
                        className={`w-7 h-7 object-contain ${def ? '' : 'opacity-45 grayscale'}`}
                      />
                      <span className="text-[10px] font-bold mt-1 text-[#d1fae5] truncate max-w-full">
                        {SLOT_LABELS[slot][lang]}
                      </span>
                      {owned && (
                        <span className="absolute -top-1.5 -right-1.5 rounded-md bg-[#0d261e] border border-[#facc15] px-1 text-[9px] font-black text-[#fde047]">
                          Lv.{owned.level}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Dual-Mode Stat Readout: Expedition RPG vs Bounded Arena Perks */}
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-xl bg-[#0f2920] border border-[#34d399]/30 p-2.5">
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

              <div className="rounded-xl bg-[#132620] border border-[#facc15]/35 p-2.5">
                <div className="flex items-center gap-1 font-black text-[#fde047] uppercase text-[10px] tracking-wider mb-1.5">
                  <Shield className="w-3.5 h-3.5" />
                  {lang === 'pt' ? 'Ato II • Bônus Arena' : 'Act II • Arena Perks'}
                </div>
                <div className="space-y-0.5 text-[#fef9c3]/90">
                  <div className="flex justify-between">
                    <span>Max HP</span>
                    <strong>+{arenaPerks.bonusMaxHp}/{ARENA_PERK_CAPS.bonusMaxHp}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span>{lang === 'pt' ? 'Dano' : 'Damage'}</span>
                    <strong>+{arenaPerks.damageBonusPct}%/{ARENA_PERK_CAPS.damageBonusPct}%</strong>
                  </div>
                  <div className="flex justify-between">
                    <span>Dash CD</span>
                    <strong>-{arenaPerks.dashCdReductionPct}%/{ARENA_PERK_CAPS.dashCdReductionPct}%</strong>
                  </div>
                  <div className="flex justify-between">
                    <span>✦ / Magnet</span>
                    <strong>+{arenaPerks.startGratitude} / +{arenaPerks.magnetBonusPct}%</strong>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* RIGHT: Inventory Grid + Selected Item Inspector */}
          <div className="md:col-span-7 flex flex-col gap-2.5">
            {/* Slot filter tabs */}
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setSlotFilter('all')}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer border ${
                  slotFilter === 'all'
                    ? 'bg-[#facc15] text-[#0d261e] border-[#0d261e]'
                    : 'bg-[#102b22] text-[#a7f3d0] border-[#34d399]/30'
                }`}
              >
                {lang === 'pt' ? 'Todos' : 'All'} ({ownedGear.length}/{GEAR_CATALOG.length})
              </button>
              {GEAR_SLOTS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setSlotFilter(s)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer border inline-flex items-center gap-1 ${
                    slotFilter === s
                      ? 'bg-[#34d399] text-[#0d261e] border-[#0d261e]'
                      : 'bg-[#102b22] text-[#a7f3d0] border-[#34d399]/30'
                  }`}
                >
                  <img src={GEAR_SLOT_ICON_URL[s]} alt="" className="w-3.5 h-3.5 object-contain" />
                  <span>{SLOT_LABELS[s][lang]}</span>
                </button>
              ))}
            </div>

            {/* Inventory Grid */}
            <div className="grid grid-cols-4 gap-2 bg-[#071611] rounded-xl p-2 border border-[#34d399]/25 max-h-48 overflow-y-auto">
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
                    className={`relative rounded-xl p-2 flex flex-col items-center justify-center border-2 transition cursor-pointer ${
                      isSel ? 'ring-2 ring-white scale-[1.03]' : ''
                    } ${owned ? 'opacity-100' : 'opacity-45 grayscale'}`}
                    style={{
                      borderColor: owned ? rMeta.border : '#1f3b31',
                      backgroundColor: owned ? rMeta.bg : 'rgba(12, 28, 22, 0.8)',
                    }}
                  >
                    <img
                      src={GEAR_SLOT_ICON_URL[item.slot]}
                      alt={item.name[lang]}
                      className="w-8 h-8 object-contain drop-shadow"
                    />
                    <span className="text-[10px] font-bold text-white mt-1 line-clamp-1">
                      {item.name[lang]}
                    </span>
                    {owned && (
                      <span className="text-[9px] font-black" style={{ color: rMeta.color }}>
                        Lv.{owned.level}
                      </span>
                    )}
                    {isEq && (
                      <span className="absolute -top-1.5 -left-1.5 w-5 h-5 rounded-full bg-[#4ade80] text-[#051410] flex items-center justify-center border border-[#051410]">
                        <Check className="w-3 h-3 stroke-[3]" />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Selected Item Detail Card */}
            <div
              className="rounded-xl p-3 border-2 flex flex-col gap-2"
              style={{
                borderColor: RARITY_META[selectedDef.rarity].border,
                backgroundColor: '#0e261e',
              }}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className="w-11 h-11 rounded-xl flex items-center justify-center p-1.5 border-2 shrink-0"
                    style={{
                      borderColor: RARITY_META[selectedDef.rarity].border,
                      backgroundColor: RARITY_META[selectedDef.rarity].bg,
                    }}
                  >
                    <img src={GEAR_SLOT_ICON_URL[selectedDef.slot]} alt="" className="w-full h-full object-contain" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-display text-base text-white">{selectedDef.name[lang]}</span>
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
                    <p className="text-xs text-[#a7f3d0]/85 leading-snug mt-0.5">{selectedDef.description[lang]}</p>
                  </div>
                </div>
              </div>

              {/* Item Stats Pills */}
              <div className="flex flex-wrap gap-1.5 text-[11px] font-bold">
                {selectedScaled.atk > 0 && <span className="px-2 py-0.5 rounded-md bg-[#123529] text-[#fde047]">+{selectedScaled.atk} ATK</span>}
                {selectedScaled.maxHp > 0 && <span className="px-2 py-0.5 rounded-md bg-[#123529] text-[#4ade80]">+{selectedScaled.maxHp} HP</span>}
                {selectedScaled.armor > 0 && <span className="px-2 py-0.5 rounded-md bg-[#123529] text-[#93c5fd]">+{selectedScaled.armor} ARM</span>}
                {selectedScaled.critPct > 0 && <span className="px-2 py-0.5 rounded-md bg-[#123529] text-[#fda4af]">+{selectedScaled.critPct}% CRIT</span>}
                {selectedScaled.hastePct > 0 && <span className="px-2 py-0.5 rounded-md bg-[#123529] text-[#c4b5fd]">+{selectedScaled.hastePct}% HASTE</span>}
                {selectedScaled.speedPct > 0 && <span className="px-2 py-0.5 rounded-md bg-[#123529] text-[#67e8f9]">+{selectedScaled.speedPct}% SPD</span>}
                {selectedScaled.gatherPct > 0 && <span className="px-2 py-0.5 rounded-md bg-[#123529] text-[#86efac]">+{selectedScaled.gatherPct}% GATHER</span>}
              </div>

              {/* Action buttons */}
              {selectedOwned ? (
                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    disabled={selectedEquipped}
                    onClick={() => triggerEquip(selectedDef.slot, selectedDef.id)}
                    className={`flex-1 rounded-xl py-2 px-3 font-display text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer border-2 border-[#0d261e] ${
                      selectedEquipped
                        ? 'bg-[#163a2e] text-[#86efac] cursor-default'
                        : 'comic-btn-gold text-[#0d261e]'
                    }`}
                  >
                    <Sparkles className="w-4 h-4" />
                    {selectedEquipped
                      ? lang === 'pt'
                        ? 'Equipado'
                        : 'Equipped'
                      : lang === 'pt'
                        ? 'Equipar'
                        : 'Equip'}
                  </button>

                  {selectedOwned.level < MAX_GEAR_LEVEL ? (
                    <button
                      type="button"
                      disabled={!canUpgrade}
                      onClick={() => {
                        onUpgrade(selectedDef.id);
                        soundEngine.playLawPassed();
                      }}
                      className={`flex-1 rounded-xl py-2 px-3 font-display text-sm inline-flex items-center justify-center gap-1.5 border-2 border-[#0d261e] ${
                        canUpgrade
                          ? 'bg-[#38bdf8] hover:bg-[#7dd3fc] text-[#051410] cursor-pointer shadow-[0_3px_0_#0d261e]'
                          : 'bg-[#132b24] text-[#64748b] cursor-not-allowed'
                      }`}
                    >
                      <ArrowUpCircle className="w-4 h-4 shrink-0" />
                      <span>{lang === 'pt' ? 'Melhorar' : 'Upgrade'}</span>
                      <span className="inline-flex items-center gap-0.5">
                        <img src={ICON_SHARD} alt="" className="w-3.5 h-3.5 object-contain" />
                        {upgradeCost}
                      </span>
                    </button>
                  ) : (
                    <span className="px-3 py-2 rounded-xl bg-[#422006] border border-[#facc15] text-xs font-black text-[#fde047]">
                      MAX Lv.{MAX_GEAR_LEVEL}
                    </span>
                  )}
                </div>
              ) : (
                <div className="rounded-lg bg-[#091a14] border border-[#34d399]/20 px-3 py-2 text-xs text-[#a7f3d0]/80 inline-flex items-center gap-2">
                  <img src={ICON_LOCK} alt="" className="w-4 h-4 object-contain shrink-0" />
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
      </div>
    </ComicModal>
  );
}
