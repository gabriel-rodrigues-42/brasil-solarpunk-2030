import { useMemo, useState } from 'react';
import { ArrowUpCircle, Check, Lock, RotateCcw, Shield, Sparkles, Swords, X } from 'lucide-react';
import {
  GEAR_BY_ID,
  GEAR_CATALOG,
  GEAR_SLOTS,
  MAX_GEAR_LEVEL,
  RARITY_META,
  computeArenaGearPerks,
  computeExpeditionStats,
  computeGearItemPower,
  getGearUpgradeCost,
  scaledItemStats,
  type EquippedGearMap,
  type GearItemDef,
  type GearSlot,
  type OwnedGearItem,
} from '../data/gear';
import {
  EXPEDITION_TALENTS,
  TALENT_BRANCHES,
  canAllocateTalent,
  countBranchPoints,
  countSpentTalentPoints,
  getUnspentTalentPoints,
  totalTalentPointsForLevel,
  type AllocatedTalentsMap,
  type ExpeditionTalentId,
} from '../data/expeditionTalents';
import { RARITY_FRAME_STYLE } from '../data/gearVisuals';
import { getMap } from '../data/maps';
import type { Lang } from '../i18n/translations';
import { assetUrl } from '../services/assetUrl';
import { soundEngine } from '../services/audio';
import { ComicModal } from './ComicModal';
import { GabrielPaperDoll, GearItemArt } from './GabrielPaperDoll';
import { useShortLandscape } from './ModalViewport';

interface GearShowcaseModalProps {
  lang: Lang;
  heroLevel: number;
  solarShards: number;
  ownedGear: OwnedGearItem[];
  equippedGear: EquippedGearMap;
  allocatedTalents?: AllocatedTalentsMap;
  onEquip: (slot: GearSlot, gearId: string) => void;
  onUpgrade: (gearId: string) => void;
  onAllocateTalent?: (talentId: ExpeditionTalentId) => void;
  onResetTalents?: () => void;
  onClose: () => void;
}

const ICON_SHARD = assetUrl('/assets/expedition/icons/icon_shard.webp');

const SLOT_LABELS: Record<GearSlot, { pt: string; en: string }> = {
  visor: { pt: 'Visor', en: 'Visor' },
  mantle: { pt: 'Manto', en: 'Mantle' },
  tool: { pt: 'Ferramenta', en: 'Tool' },
  emblem: { pt: 'Insígnia', en: 'Emblem' },
};

function getPrimaryStatChip(def: GearItemDef, level: number, lang: Lang): string {
  const s = scaledItemStats(def, level);
  if (s.atk) return `+${s.atk} ATK`;
  if (s.maxHp) return `+${s.maxHp} HP`;
  if (s.critPct) return `+${s.critPct}% CRIT`;
  if (s.hastePct) return `+${s.hastePct}% ${lang === 'pt' ? 'REC' : 'CDR'}`;
  if (s.armor) return `+${s.armor} DEF`;
  if (s.speedPct) return `+${s.speedPct}% ${lang === 'pt' ? 'VEL' : 'SPD'}`;
  if (s.gatherPct) return `+${s.gatherPct}% ${lang === 'pt' ? 'FRAG' : 'SHD'}`;
  return 'RPG';
}

function getAllStatChips(def: GearItemDef, level: number, lang: Lang): { label: string; tone: string }[] {
  const s = scaledItemStats(def, level);
  const out: { label: string; tone: string }[] = [];
  if (s.atk) out.push({ label: `+${s.atk} ATK`, tone: 'bg-amber-500/20 text-amber-200 border-amber-400/50' });
  if (s.maxHp) out.push({ label: `+${s.maxHp} HP`, tone: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/50' });
  if (s.armor) out.push({ label: `+${s.armor} DEF`, tone: 'bg-slate-400/20 text-slate-200 border-slate-400/50' });
  if (s.critPct) out.push({ label: `+${s.critPct}% CRIT`, tone: 'bg-rose-500/20 text-rose-200 border-rose-400/50' });
  if (s.hastePct)
    out.push({
      label: `+${s.hastePct}% ${lang === 'pt' ? 'REC' : 'CDR'}`,
      tone: 'bg-sky-500/20 text-sky-200 border-sky-400/50',
    });
  if (s.speedPct)
    out.push({
      label: `+${s.speedPct}% ${lang === 'pt' ? 'VEL' : 'SPD'}`,
      tone: 'bg-teal-500/20 text-teal-200 border-teal-400/50',
    });
  if (s.gatherPct)
    out.push({
      label: `+${s.gatherPct}% ${lang === 'pt' ? 'COLETA' : 'YIELD'}`,
      tone: 'bg-yellow-500/20 text-yellow-200 border-yellow-400/50',
    });
  return out;
}

export function GearShowcaseModal({
  lang,
  heroLevel,
  solarShards,
  ownedGear,
  equippedGear,
  allocatedTalents = {},
  onEquip,
  onUpgrade,
  onAllocateTalent,
  onResetTalents,
  onClose,
}: GearShowcaseModalProps) {
  const landscapePhone = useShortLandscape();
  const [section, setSection] = useState<'gear' | 'talents'>('gear');
  const [slotFilter, setSlotFilter] = useState<GearSlot | 'all'>('all');
  const [flashSlot, setFlashSlot] = useState<GearSlot | null>(null);
  const [selectedId, setSelectedId] = useState<string>(equippedGear.tool ?? ownedGear[0]?.id ?? 'tool_manopla_base');
  const unspentTalentPts = useMemo(
    () => getUnspentTalentPoints(heroLevel, allocatedTalents),
    [heroLevel, allocatedTalents],
  );
  const spentTalentPts = useMemo(() => countSpentTalentPoints(allocatedTalents), [allocatedTalents]);
  const totalTalentPts = useMemo(() => totalTalentPointsForLevel(heroLevel), [heroLevel]);

  const ownedById = useMemo(() => {
    const map = new Map<string, OwnedGearItem>();
    for (const o of ownedGear) map.set(o.id, o);
    return map;
  }, [ownedGear]);

  const stats = useMemo(
    () => computeExpeditionStats(equippedGear, ownedGear, heroLevel),
    [equippedGear, ownedGear, heroLevel],
  );
  const arenaPerks = useMemo(() => computeArenaGearPerks(equippedGear, ownedGear), [equippedGear, ownedGear]);

  const selectedDef: GearItemDef = GEAR_BY_ID[selectedId] ?? GEAR_CATALOG[0];
  const selectedOwned = ownedById.get(selectedDef.id) ?? null;
  const selectedLevel = selectedOwned?.level ?? 1;
  const isSelectedEquipped = equippedGear[selectedDef.slot] === selectedDef.id;
  const upgradeCost = selectedOwned ? getGearUpgradeCost(selectedDef, selectedOwned.level) : null;
  const canUpgrade =
    selectedOwned !== null &&
    upgradeCost !== null &&
    selectedOwned.level < MAX_GEAR_LEVEL &&
    solarShards >= upgradeCost;

  // Count matching biome set pieces currently equipped
  const activeSetInfo = useMemo(() => {
    const counts = new Map<string, number>();
    for (const slot of GEAR_SLOTS) {
      const id = equippedGear[slot];
      const def = id ? GEAR_BY_ID[id] : null;
      if (!def || def.mapOrigin === 'starter') continue;
      counts.set(def.mapOrigin, (counts.get(def.mapOrigin) ?? 0) + 1);
    }
    let bestMap: string | null = null;
    let bestCount = 0;
    for (const [m, c] of counts.entries()) {
      if (c > bestCount) {
        bestMap = m;
        bestCount = c;
      }
    }
    return bestMap && bestCount >= 2 ? { map: getMap(bestMap), count: bestCount } : null;
  }, [equippedGear]);

  const filteredItems = useMemo(() => {
    const base = slotFilter === 'all' ? GEAR_CATALOG : GEAR_CATALOG.filter((g) => g.slot === slotFilter);
    return [...base].sort((a, b) => {
      const aEq = equippedGear[a.slot] === a.id ? 1 : 0;
      const bEq = equippedGear[b.slot] === b.id ? 1 : 0;
      if (aEq !== bEq) return bEq - aEq;
      const aOwn = ownedById.has(a.id) ? 1 : 0;
      const bOwn = ownedById.has(b.id) ? 1 : 0;
      if (aOwn !== bOwn) return bOwn - aOwn;
      const rDiff = RARITY_META[b.rarity].powerMult - RARITY_META[a.rarity].powerMult;
      if (rDiff !== 0) return rDiff;
      return a.id.localeCompare(b.id);
    });
  }, [slotFilter, equippedGear, ownedById]);

  const triggerEquip = (def: GearItemDef) => {
    if (!ownedById.has(def.id)) return;
    soundEngine.playGratitudeBurst();
    onEquip(def.slot, def.id);
    setFlashSlot(def.slot);
    window.setTimeout(() => setFlashSlot((cur) => (cur === def.slot ? null : cur)), 540);
  };

  const triggerUpgrade = () => {
    if (!canUpgrade || !selectedOwned) return;
    soundEngine.playLawPassed();
    onUpgrade(selectedDef.id);
    setFlashSlot(selectedDef.slot);
    window.setTimeout(() => setFlashSlot((cur) => (cur === selectedDef.slot ? null : cur)), 540);
  };

  const selFrame = RARITY_FRAME_STYLE[selectedDef.rarity];
  const selRarityMeta = RARITY_META[selectedDef.rarity];

  // ── Building blocks (shared by the stacked portrait/desktop layout and the two-pane landscape-phone layout) ──

  const renderSlots = (dense: boolean) => (
    <div className={`grid grid-cols-2 ${dense ? 'gap-1.5' : 'gap-2'}`}>
      {GEAR_SLOTS.map((slot) => {
        const eqId = equippedGear[slot];
        const def = eqId ? GEAR_BY_ID[eqId] : null;
        const owned = eqId ? ownedById.get(eqId) : null;
        const frame = def ? RARITY_FRAME_STYLE[def.rarity] : null;
        const isSelected = def?.id === selectedDef.id;
        const artSize = dense ? 32 : 42;
        return (
          <button
            key={slot}
            type="button"
            data-armory-slot={slot}
            onClick={() => {
              setSlotFilter(slot);
              if (def) setSelectedId(def.id);
            }}
            style={
              frame
                ? {
                    borderColor: isSelected ? '#facc15' : frame.border,
                    background: `linear-gradient(145deg, ${frame.bgFrom}, ${frame.bgTo})`,
                  }
                : undefined
            }
            className={`relative rounded-xl border-2 text-left flex items-center cursor-pointer transition ${
              dense ? 'p-1.5 gap-1.5' : 'p-2 gap-2'
            } ${!frame ? 'border-emerald-500/20 bg-[#0b211a]/70' : ''} ${
              isSelected ? 'ring-2 ring-[#facc15]/80' : 'hover:brightness-110'
            } ${flashSlot === slot ? 'brightness-125' : ''}`}
          >
            {def ? (
              <GearItemArt def={def} size={artSize} />
            ) : (
              <div
                className="rounded-lg bg-[#061511]/80 border border-dashed border-emerald-500/30 flex items-center justify-center shrink-0"
                style={{ width: artSize, height: artSize }}
              >
                <Shield className={`${dense ? 'w-4 h-4' : 'w-5 h-5'} text-emerald-500/40`} />
              </div>
            )}
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-1">
                <span
                  className={`text-[10px] font-bold uppercase text-emerald-300/80 truncate ${dense ? 'tracking-normal' : 'tracking-wider'}`}
                >
                  {SLOT_LABELS[slot][lang]}
                </span>
                {owned && !dense && (
                  <span className="shrink-0 rounded bg-[#061511] px-1.5 py-px font-display text-[10px] text-[#fde047] tabular-nums">
                    Lv.{owned.level}
                  </span>
                )}
              </div>
              <div
                className={`font-bold text-white truncate ${dense ? 'text-[11px] leading-tight' : 'text-xs mt-0.5'}`}
              >
                {def ? def.name[lang] : lang === 'pt' ? 'Vazio' : 'Empty'}
              </div>
            </div>
          </button>
        );
      })}
    </div>
  );

  const renderStats = (dense: boolean) => (
    <>
      <div className={`grid grid-cols-4 text-center ${dense ? 'gap-1' : 'gap-1.5'}`}>
        {[
          { k: 'ATK', v: `${stats.atk}`, c: 'text-amber-300' },
          { k: 'HP', v: `${stats.maxHp}`, c: 'text-emerald-300' },
          { k: 'CRIT', v: `${stats.critPct}%`, c: 'text-rose-300' },
          { k: lang === 'pt' ? 'VEL' : 'SPD', v: `+${stats.speedPct}%`, c: 'text-sky-300' },
        ].map((s) => (
          <div
            key={s.k}
            className={`rounded-xl bg-[#0d2820] border border-emerald-500/20 px-1 ${dense ? 'py-1' : 'py-1.5'}`}
          >
            <div className="text-[10px] font-bold text-emerald-300/75">{s.k}</div>
            <div className={`font-display tabular-nums ${dense ? 'text-xs' : 'text-sm'} ${s.c}`}>{s.v}</div>
          </div>
        ))}
      </div>

      <div className="rounded-xl bg-[#0a211a] border border-emerald-500/20 px-2.5 py-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[11px] font-semibold text-emerald-200/90 tabular-nums">
        <span className="font-display text-[11px] uppercase tracking-wider text-[#fde047]">
          {lang === 'pt' ? 'Ato II:' : 'Act II:'}
        </span>
        <span>+{arenaPerks.damageBonusPct}% DMG</span>
        <span>+{arenaPerks.bonusMaxHp} HP</span>
        <span>-{arenaPerks.dashCdReductionPct}% Dash</span>
      </div>
    </>
  );

  const renderTabs = (dense: boolean, extraCls: string) => (
    <div
      className={`shrink-0 flex flex-wrap items-center gap-1.5 bg-[#081b15] border-b border-emerald-500/20 ${
        dense ? 'px-2 py-1.5' : 'px-2.5 sm:px-3 py-2'
      } ${extraCls}`}
    >
      {(['all', ...GEAR_SLOTS] as const).map((tab) => {
        const active = slotFilter === tab;
        const label =
          tab === 'all' ? (
            <>
              {lang === 'pt' ? 'Todos' : 'All'} ({ownedGear.length}
              <span className="hidden sm:inline">/{GEAR_CATALOG.length}</span>)
            </>
          ) : (
            SLOT_LABELS[tab][lang]
          );
        return (
          <button
            key={tab}
            type="button"
            role="tab"
            data-gp-tab="true"
            aria-selected={active}
            onClick={() => setSlotFilter(tab)}
            className={`shrink-0 rounded-xl font-bold cursor-pointer transition border ${
              dense ? 'px-2 py-1 text-[11px]' : 'px-2 py-1 text-[11px] sm:px-3 sm:py-1.5 sm:text-xs'
            } ${
              active
                ? 'bg-[#facc15] text-[#061511] border-[#fef08a] shadow-[0_2px_0_#061511]'
                : 'bg-[#0e2a21] text-emerald-100/85 border-emerald-500/25 hover:bg-[#153b2f]'
            }`}
          >
            {label}
          </button>
        );
      })}
    </div>
  );

  const renderItemGrid = (dense: boolean) => (
    <div
      className={
        dense ? 'grid gap-1.5 grid-cols-[repeat(auto-fill,minmax(88px,1fr))]' : 'grid grid-cols-3 gap-2 sm:gap-2.5'
      }
    >
      {filteredItems.map((def) => {
        const owned = ownedById.get(def.id) ?? null;
        const isEquipped = equippedGear[def.slot] === def.id;
        const isSelected = selectedDef.id === def.id;
        const frame = RARITY_FRAME_STYLE[def.rarity];

        const equippedInSlotId = equippedGear[def.slot];
        const equippedInSlotDef = equippedInSlotId ? GEAR_BY_ID[equippedInSlotId] : null;
        const equippedInSlotLv = equippedInSlotId ? (ownedById.get(equippedInSlotId)?.level ?? 1) : 1;
        const curSlotPower = equippedInSlotDef ? computeGearItemPower(equippedInSlotDef, equippedInSlotLv) : 0;
        const itemPower = computeGearItemPower(def, owned?.level ?? 1);
        const powerDelta = itemPower - curSlotPower;

        return (
          <button
            key={def.id}
            type="button"
            data-armory-item={def.id}
            data-gp-default={isSelected ? 'true' : undefined}
            aria-pressed={isSelected}
            onClick={() => setSelectedId(def.id)}
            onDoubleClick={() => triggerEquip(def)}
            style={{
              borderColor: isSelected ? '#facc15' : owned ? frame.border : 'rgba(148,163,184,0.22)',
              background: owned
                ? `linear-gradient(160deg, ${frame.bgFrom}, ${frame.bgTo})`
                : 'linear-gradient(160deg, #0d1d1a, #081310)',
              boxShadow: isSelected ? `0 0 18px ${frame.glow}` : undefined,
            }}
            className={`relative border-2 flex flex-col items-center text-center cursor-pointer transition hover:brightness-110 ${
              dense ? 'rounded-xl p-1.5' : 'rounded-2xl p-2.5'
            } ${isSelected ? 'scale-[1.01]' : ''}`}
          >
            {/* Top micro-badges: Equipped or Lock on left, Delta/Level on right */}
            <div className="w-full flex items-center justify-between gap-1 mb-0.5">
              {isEquipped ? (
                <span className="inline-flex items-center gap-0.5 rounded-md bg-emerald-400 text-[#061511] px-1.5 py-0.5 text-[10px] font-extrabold leading-none">
                  <Check className="w-3 h-3 stroke-[3]" />
                  <span>{lang === 'pt' ? 'EM USO' : 'ON'}</span>
                </span>
              ) : !owned ? (
                <span className="inline-flex items-center gap-0.5 rounded-md bg-slate-800/90 text-slate-300 px-1.5 py-0.5 text-[10px] font-bold leading-none">
                  <Lock className="w-2.5 h-2.5" />
                </span>
              ) : (
                <span
                  className="rounded-md px-1.5 py-0.5 text-[10px] font-bold leading-none"
                  style={{ backgroundColor: frame.badgeBg, color: frame.badgeText }}
                >
                  Lv.{owned.level}
                </span>
              )}

              {!isEquipped && powerDelta > 0 && (
                <span className="rounded-md bg-emerald-500/25 border border-emerald-400/50 text-emerald-200 px-1 py-0.5 text-[10px] font-bold leading-none tabular-nums">
                  +{powerDelta}▲
                </span>
              )}
            </div>

            <GearItemArt def={def} size={dense ? 46 : 68} locked={!owned} className="my-0.5" />

            {/* Compact 1-line Title + Primary Stat Pill */}
            <div
              className={`w-full font-bold text-white leading-tight truncate mt-0.5 ${dense ? 'text-[11px]' : 'text-xs'}`}
            >
              {def.name[lang]}
            </div>
            <div className="mt-1 inline-flex items-center rounded-md bg-[#061511]/85 border border-emerald-400/25 px-1.5 py-0.5 font-display text-[11px] text-[#fde047] leading-none tabular-nums">
              {getPrimaryStatChip(def, owned?.level ?? 1, lang)}
            </div>
          </button>
        );
      })}
    </div>
  );

  const statChips = (
    <>
      {getAllStatChips(selectedDef, selectedLevel, lang).map((chip) => (
        <span
          key={chip.label}
          className={`rounded-md border px-2 py-0.5 text-[11px] font-bold leading-none tabular-nums ${chip.tone}`}
        >
          {chip.label}
        </span>
      ))}
      {!selectedOwned && selectedDef.mapOrigin !== 'starter' && (
        <span className="text-[11px] font-semibold text-emerald-200/80">
          {lang === 'pt'
            ? `Drop: Mapa ${getMap(selectedDef.mapOrigin).order} (${getMap(selectedDef.mapOrigin).cityName})`
            : `Drops in Map ${getMap(selectedDef.mapOrigin).order} (${getMap(selectedDef.mapOrigin).cityName})`}
        </span>
      )}
    </>
  );

  const renderInspector = (dense: boolean) => (
    <>
      <div className={`flex items-center ${dense ? 'gap-2' : 'gap-3'}`}>
        <div
          className="rounded-xl border-2 p-1 shrink-0"
          style={{
            borderColor: selFrame.border,
            background: `linear-gradient(145deg, ${selFrame.bgFrom}, ${selFrame.bgTo})`,
          }}
        >
          <GearItemArt def={selectedDef} size={dense ? 40 : 54} locked={!selectedOwned} />
        </div>

        <div className="min-w-0 flex-1">
          <div className={`font-display text-white leading-tight ${dense ? 'text-sm' : 'hidden'}`}>
            {selectedDef.name[lang]}
          </div>
          <div className={`flex items-center flex-wrap gap-1.5 ${dense ? 'mt-1' : ''}`}>
            {!dense && (
              <span className="font-display text-sm sm:text-base text-white leading-tight truncate">
                {selectedDef.name[lang]}
              </span>
            )}
            <span
              className="rounded-md px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider leading-none"
              style={{ backgroundColor: selFrame.badgeBg, color: selFrame.badgeText }}
            >
              {selRarityMeta.label[lang]}
            </span>
            {selectedOwned && (
              <span className="rounded-md bg-[#061511] border border-[#facc15]/50 px-1.5 py-0.5 font-display text-[11px] text-[#fde047] leading-none tabular-nums">
                Lv.{selectedLevel}/{MAX_GEAR_LEVEL}
              </span>
            )}
          </div>

          {!dense && <div className="flex items-center flex-wrap gap-1.5 mt-1.5">{statChips}</div>}
        </div>
      </div>

      {dense && <div className="flex items-center flex-wrap gap-1">{statChips}</div>}

      <div
        className={`grid ${dense ? 'grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] gap-1.5' : 'grid-cols-2 gap-2.5'}`}
      >
        <button
          type="button"
          disabled={!selectedOwned || isSelectedEquipped}
          onClick={() => triggerEquip(selectedDef)}
          className={`rounded-xl font-display inline-flex items-center justify-center min-w-0 transition border-2 ${
            dense ? 'py-2 px-1.5 min-h-[42px] text-[13px] gap-1' : 'py-2.5 px-3 text-sm gap-1.5'
          } ${
            !selectedOwned
              ? 'bg-slate-800/70 text-slate-400 border-slate-700 cursor-not-allowed'
              : isSelectedEquipped
                ? 'bg-[#102e25] text-emerald-300 border-emerald-500/40 cursor-default'
                : 'bg-gradient-to-b from-[#fde047] to-[#eab308] text-[#061511] border-[#fef08a] cursor-pointer hover:brightness-105 shadow-[0_3px_0_#061511]'
          }`}
        >
          {!dense && <Check className="w-4 h-4 shrink-0" />}
          <span className="truncate">
            {!selectedOwned
              ? lang === 'pt'
                ? 'Bloqueado'
                : 'Locked'
              : isSelectedEquipped
                ? lang === 'pt'
                  ? 'Equipado'
                  : 'Equipped'
                : lang === 'pt'
                  ? 'Equipar'
                  : 'Equip'}
          </span>
        </button>

        <button
          type="button"
          disabled={!canUpgrade}
          onClick={triggerUpgrade}
          className={`rounded-xl font-display inline-flex items-center justify-center min-w-0 transition border-2 ${
            dense ? 'py-2 px-1.5 min-h-[42px] text-[13px] gap-1' : 'py-2.5 px-3 text-sm gap-1.5'
          } ${
            canUpgrade
              ? 'bg-gradient-to-b from-[#34d399] to-[#059669] text-[#051410] border-[#6ee7b7] cursor-pointer hover:brightness-105 shadow-[0_3px_0_#061511]'
              : 'bg-slate-800/70 text-slate-400 border-slate-700 cursor-not-allowed'
          }`}
        >
          {!dense && <ArrowUpCircle className="w-4 h-4 shrink-0" />}
          <span>
            {selectedOwned && selectedOwned.level >= MAX_GEAR_LEVEL ? 'MAX' : lang === 'pt' ? 'Melhorar' : 'Upgrade'}
          </span>
          {upgradeCost !== null && selectedOwned && selectedOwned.level < MAX_GEAR_LEVEL && (
            <span className="shrink-0 inline-flex items-center gap-1 rounded-md bg-[#061511] text-sky-200 px-1.5 py-0.5 text-xs font-bold tabular-nums">
              <img src={ICON_SHARD} alt="" className="w-3.5 h-3.5 object-contain" />
              {upgradeCost}
            </span>
          )}
        </button>
      </div>
    </>
  );

  return (
    <ComicModal
      overlayClassName="p-2 sm:p-3.5 z-50"
      panelClassName="max-w-2xl md:max-w-[1040px] flex flex-col !bg-[#071813] !bg-none !text-emerald-50 !border-[#1e5241]"
      onClose={onClose}
      ariaLabel={lang === 'pt' ? 'Arsenal do Herói' : 'Hero Armory'}
    >
      {/* TOP HEADER: Dark-Emerald Armory Ribbon + Shards + Close (and dedicated mobile section tabs below) */}
      <div
        className={`shrink-0 bg-[#0b231c] border-b border-emerald-500/25 ${
          landscapePhone ? 'px-3 py-1.5 space-y-1.5' : 'px-3 sm:px-4 py-2 sm:py-2.5 space-y-2'
        }`}
      >
        <div className="flex items-center justify-between gap-2 min-w-0">
          <div className="flex items-center gap-2 sm:gap-2.5 min-w-0 flex-1">
            <div
              className={`inline-flex items-center gap-1.5 sm:gap-2 min-w-0 rounded-xl bg-gradient-to-r from-[#facc15] to-[#eab308] text-[#061511] px-2.5 sm:px-3 py-1 font-display leading-none shadow-[0_2px_0_#061511] ${
                landscapePhone ? 'text-xs sm:text-sm' : 'text-sm sm:text-lg'
              }`}
            >
              <Swords className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              <span className="truncate">{lang === 'pt' ? 'ARSENAL DO HERÓI' : 'HERO ARMORY'}</span>
            </div>

            <span className="shrink-0 inline-flex items-center gap-1 sm:gap-1.5 rounded-xl bg-[#061511] border border-sky-400/45 text-sky-200 px-2 sm:px-2.5 py-1 text-xs sm:text-sm font-bold tabular-nums">
              <img src={ICON_SHARD} alt="" className="w-3.5 h-3.5 sm:w-4 sm:h-4 object-contain shrink-0" />
              <span>{solarShards}</span>
            </span>

            <span className="hidden md:inline-flex shrink-0 items-center gap-1 rounded-xl bg-emerald-950/90 border border-emerald-400/35 text-emerald-200 px-2.5 py-1 text-xs font-bold tabular-nums">
              <Sparkles className="w-3.5 h-3.5 text-[#facc15]" />
              <span>PWR {stats.powerScore}</span>
            </span>

            {onAllocateTalent && (
              <div className="hidden md:inline-flex shrink-0 rounded-xl bg-[#061511] border border-emerald-500/35 p-0.5 gap-0.5">
                <button
                  type="button"
                  onClick={() => setSection('gear')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer transition ${
                    section === 'gear' ? 'bg-[#facc15] text-[#061511]' : 'text-emerald-200 hover:text-white'
                  }`}
                >
                  {lang === 'pt' ? 'Equipar' : 'Gear'}
                </button>
                <button
                  type="button"
                  data-armory-talents-tab
                  onClick={() => setSection('talents')}
                  className={`relative px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer transition inline-flex items-center gap-1 ${
                    section === 'talents' ? 'bg-[#facc15] text-[#061511]' : 'text-emerald-200 hover:text-white'
                  }`}
                >
                  <span>{lang === 'pt' ? 'Talentos' : 'Talents'}</span>
                  {unspentTalentPts > 0 && (
                    <span className="rounded-full bg-rose-500 text-white px-1.5 py-px text-[10px] font-black leading-none tabular-nums animate-pulse">
                      +{unspentTalentPts}
                    </span>
                  )}
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            data-gp-back="true"
            aria-label={lang === 'pt' ? 'Fechar' : 'Close'}
            className="w-9 h-9 sm:w-10 sm:h-10 shrink-0 rounded-xl bg-[#113328] hover:bg-[#194738] border border-emerald-400/40 text-emerald-100 flex items-center justify-center cursor-pointer transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Dedicated mobile/tablet section switcher: full-width, thumb-friendly, never collides with close X */}
        {onAllocateTalent && (
          <div className="grid grid-cols-2 gap-1.5 md:hidden rounded-xl bg-[#061511] border border-emerald-500/30 p-1">
            <button
              type="button"
              onClick={() => setSection('gear')}
              className={`py-1.5 px-2.5 rounded-lg text-xs font-extrabold cursor-pointer transition inline-flex items-center justify-center gap-1.5 ${
                section === 'gear'
                  ? 'bg-[#facc15] text-[#061511] shadow-[0_2px_0_#061511]'
                  : 'text-emerald-200 hover:text-white'
              }`}
            >
              <Shield className="w-3.5 h-3.5 shrink-0" />
              <span>{lang === 'pt' ? 'Equipar' : 'Gear'}</span>
              <span
                className={`text-[10px] font-black tabular-nums ${section === 'gear' ? 'text-[#061511]/75' : 'text-emerald-300/70'}`}
              >
                ({ownedGear.length}/{GEAR_CATALOG.length})
              </span>
            </button>
            <button
              type="button"
              data-armory-talents-tab
              onClick={() => setSection('talents')}
              className={`py-1.5 px-2.5 rounded-lg text-xs font-extrabold cursor-pointer transition inline-flex items-center justify-center gap-1.5 ${
                section === 'talents'
                  ? 'bg-[#facc15] text-[#061511] shadow-[0_2px_0_#061511]'
                  : 'text-emerald-200 hover:text-white'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span>{lang === 'pt' ? 'Talentos' : 'Talents'}</span>
              {unspentTalentPts > 0 && (
                <span className="rounded-full bg-rose-500 text-white px-1.5 py-px text-[10px] font-black leading-none tabular-nums animate-pulse">
                  +{unspentTalentPts}
                </span>
              )}
            </button>
          </div>
        )}
      </div>

      {section === 'talents' && onAllocateTalent ? (
        <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain bg-[#071813] p-3 sm:p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#0b231c] border border-emerald-500/30 px-3.5 py-2.5">
            <div className="space-y-0.5">
              <div className="font-display text-sm sm:text-base text-[#fde047]">
                {lang === 'pt' ? `Árvore de Talentos ARPG • Lv.${heroLevel}` : `ARPG Talent Tree • Lv.${heroLevel}`}
              </div>
              <div className="text-xs font-semibold text-emerald-200/85">
                {lang === 'pt'
                  ? `Pontos disponíveis: ${unspentTalentPts} (${spentTalentPts}/${totalTalentPts} gastos — +1 ponto por nível!)`
                  : `Available points: ${unspentTalentPts} (${spentTalentPts}/${totalTalentPts} spent — +1 point per level!)`}
              </div>
            </div>
            {onResetTalents && spentTalentPts > 0 && (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playUiClick();
                  onResetTalents();
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#113328] hover:bg-[#194738] border border-emerald-400/45 px-3 py-1.5 text-xs font-bold text-emerald-100 cursor-pointer transition"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{lang === 'pt' ? 'Redistribuir (Grátis)' : 'Free Respec'}</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {TALENT_BRANCHES.map((branch) => {
              const branchPts = countBranchPoints(allocatedTalents, branch.id);
              const branchTalents = EXPEDITION_TALENTS.filter((t) => t.branch === branch.id).sort(
                (a, b) => a.row - b.row,
              );
              return (
                <div
                  key={branch.id}
                  className="rounded-2xl bg-[#0b231c] border border-emerald-500/25 p-3 flex flex-col gap-2"
                >
                  <div className="flex items-center justify-between gap-2 border-b border-emerald-500/20 pb-2">
                    <div>
                      <div className="font-display text-sm text-white">{branch.name[lang]}</div>
                      <div className="text-[11px] font-semibold text-emerald-300/75">{branch.subtitle[lang]}</div>
                    </div>
                    <span className={`rounded-lg px-2 py-0.5 text-[11px] font-black tabular-nums ${branch.badgeClass}`}>
                      {branchPts} pts
                    </span>
                  </div>

                  {branchTalents.map((t) => {
                    const rank = Math.max(0, Math.min(t.maxRank, Math.floor(allocatedTalents[t.id] ?? 0)));
                    const maxed = rank >= t.maxRank;
                    const lockedByBranch = branchPts < t.branchPointsReq;
                    const canSpend = canAllocateTalent(heroLevel, allocatedTalents, t.id);
                    return (
                      <button
                        key={t.id}
                        type="button"
                        disabled={!canSpend}
                        onClick={() => {
                          if (!canSpend) return;
                          soundEngine.playLawPassed();
                          onAllocateTalent(t.id);
                        }}
                        className={`rounded-xl border-2 p-2.5 text-left transition flex flex-col gap-1 ${
                          maxed
                            ? 'border-[#facc15] bg-[#163628]'
                            : canSpend
                              ? 'border-emerald-400/70 bg-[#0f2e24] hover:border-[#facc15] hover:bg-[#153f31] cursor-pointer'
                              : lockedByBranch
                                ? 'border-emerald-500/15 bg-[#071813]/80 opacity-60 cursor-not-allowed'
                                : 'border-emerald-500/25 bg-[#0a211a] opacity-85 cursor-not-allowed'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="font-display text-xs sm:text-sm text-white flex items-center gap-1.5">
                            {lockedByBranch && <Lock className="w-3.5 h-3.5 text-amber-300/80 shrink-0" />}
                            {t.row === 3 && <Sparkles className="w-3.5 h-3.5 text-[#facc15] shrink-0" />}
                            <span>{t.name[lang]}</span>
                          </span>
                          <span
                            className={`rounded-md px-1.5 py-0.5 text-[10px] font-black tabular-nums ${
                              maxed
                                ? 'bg-[#facc15] text-[#061511]'
                                : rank > 0
                                  ? 'bg-emerald-500/30 text-emerald-200 border border-emerald-400/40'
                                  : 'bg-[#061511] text-emerald-300/70'
                            }`}
                          >
                            {rank}/{t.maxRank}
                          </span>
                        </div>
                        <p className="text-[11px] leading-snug text-emerald-100/85 font-medium">{t.desc[lang]}</p>
                        {lockedByBranch && (
                          <div className="text-[10px] font-bold text-amber-300/90">
                            {lang === 'pt'
                              ? `Requer ${t.branchPointsReq} pts neste ramo`
                              : `Requires ${t.branchPointsReq} pts in this branch`}
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>
      ) : landscapePhone ? (
        /* LANDSCAPE PHONE: two panes side by side, each its own finger-scroll surface.
           Left = equipped slots + inspector (always-reachable Equip/Upgrade) + stats; right = tabs + item grid. */
        <div className="flex-1 min-h-0 flex flex-row bg-[#071813]" data-armory-layout="landscape">
          <div className="w-[clamp(240px,40%,330px)] shrink-0 min-h-0 overflow-y-auto overscroll-contain touch-pan-y flex flex-col gap-2 p-2 bg-gradient-to-b from-[#0b241d] to-[#061511] border-r border-emerald-500/20">
            {renderSlots(true)}
            <div data-armory-inspector className="rounded-xl border border-emerald-500/25 bg-[#0b231c] p-2 space-y-2">
              {renderInspector(true)}
            </div>
            {renderStats(true)}
          </div>

          <div className="flex-1 min-w-0 min-h-0 flex flex-col bg-[#081b15]">
            {renderTabs(true, '')}
            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain touch-pan-y p-2">
              {renderItemGrid(true)}
            </div>
          </div>
        </div>
      ) : (
        /* BODY: 2-Column RPG Armory on Desktop/Handheld. On portrait phones the WHOLE body is one
           scroll surface (hero → sticky tabs → grid → sticky inspector) so the inventory is never a tiny strip. */
        <div
          className="flex-1 min-h-0 flex flex-col md:flex-row overflow-y-auto overflow-x-hidden overscroll-contain md:overflow-hidden bg-[#071813]"
          data-armory-layout="stacked"
        >
          {/* LEFT COLUMN: Live Layered Gabriel Paper-Doll + 4 Equipped Slots + Compact RPG Stats */}
          <div className="md:w-[340px] lg:w-[368px] shrink-0 flex flex-col gap-2 sm:gap-2.5 p-2.5 sm:p-3.5 bg-gradient-to-b from-[#0b241d] to-[#061511] border-b md:border-b-0 md:border-r border-emerald-500/20 md:overflow-y-auto md:overscroll-contain">
            {/* Paper-Doll Pedestal Stage */}
            <div
              className={`relative rounded-2xl border border-emerald-400/25 bg-[radial-gradient(circle_at_50%_42%,rgba(16,185,129,0.22),rgba(4,16,12,0.92))] p-2 sm:p-2.5 flex items-center justify-center ${activeSetInfo ? 'pb-8' : ''}`}
            >
              <span className="absolute top-2.5 left-2.5 rounded-lg bg-[#061511]/90 border border-[#facc15]/55 px-2 py-0.5 font-display text-xs text-[#fde047] tabular-nums">
                Lv.{heroLevel}
              </span>
              <span className="absolute top-2.5 right-2.5 rounded-lg bg-[#061511]/90 border border-emerald-400/45 px-2 py-0.5 font-display text-xs text-emerald-200 tabular-nums">
                PWR {stats.powerScore}
              </span>

              <GabrielPaperDoll
                equippedGear={equippedGear}
                flashSlot={flashSlot}
                highestRarity={stats.highestRarity}
                className="h-[108px] sm:h-[180px] md:h-[245px]"
              />

              {activeSetInfo && (
                <div className="absolute bottom-2 inset-x-2 flex justify-center">
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#061511]/92 border border-[#facc15]/60 px-2.5 py-0.5 text-[11px] font-bold text-[#fde047]">
                    <Sparkles className="w-3 h-3" />
                    <span>
                      {activeSetInfo.map.cityName} ({activeSetInfo.count}/4)
                    </span>
                  </span>
                </div>
              )}
            </div>

            {/* 4 Equipped RPG Armor Slots (2x2 clean grid, zero overlap) */}
            {renderSlots(false)}

            {/* Crisp RPG Stats Summary (ATK / HP / CRIT / VEL + Act II Bonus) */}
            {renderStats(false)}
          </div>

          {/* RIGHT COLUMN: Slot Filter Tabs + Big-Icon 3-Column RPG Grid + Inspector Footer */}
          <div className="md:flex-1 min-w-0 md:min-h-0 flex flex-col bg-[#081b15]">
            {/* Filter Tabs (LB/RB navigable on SteamOS!) */}
            {renderTabs(false, 'sticky top-0 z-10 md:static')}

            {/* 3-Column Big-Icon RPG Inventory Grid (zero clipping!) */}
            <div className="md:flex-1 md:min-h-0 md:overflow-y-auto md:overscroll-contain p-3">
              {renderItemGrid(false)}
            </div>

            {/* BOTTOM RPG INSPECTOR & ACTION FOOTER */}
            <div
              data-armory-inspector
              className="sticky bottom-0 z-10 md:static shrink-0 border-t border-emerald-500/25 bg-[#0b231c] p-3 space-y-2.5 shadow-[0_-8px_18px_rgba(2,10,8,0.65)] md:shadow-none"
            >
              {renderInspector(false)}
            </div>
          </div>
        </div>
      )}
    </ComicModal>
  );
}
