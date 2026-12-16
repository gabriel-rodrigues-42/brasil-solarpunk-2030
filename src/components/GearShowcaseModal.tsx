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
  computeGearItemPower,
  getGearUpgradeCost,
  scaledItemStats,
  type EquippedGearMap,
  type GearItemDef,
  type GearRarity,
  type GearSlot,
  type OwnedGearItem,
} from '../data/gear';
import { getMap } from '../data/maps';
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
const ICON_GRAT = assetUrl('/assets/icons/icon_gratitude.webp');

const SLOT_LABELS: Record<GearSlot, { pt: string; en: string }> = {
  visor: { pt: 'Visor', en: 'Visor' },
  mantle: { pt: 'Manto', en: 'Mantle' },
  tool: { pt: 'Ferramenta', en: 'Tool' },
  emblem: { pt: 'Insígnia', en: 'Emblem' },
};

const LIGHT_RARITY_STYLE: Record<
  GearRarity,
  {
    cardBg: string;
    iconBg: string;
    badgeBg: string;
    badgeText: string;
    text: string;
    ring: string;
  }
> = {
  common: {
    cardBg: 'bg-emerald-50',
    iconBg: 'bg-emerald-200',
    badgeBg: 'bg-emerald-600',
    badgeText: 'text-white',
    text: 'text-emerald-900',
    ring: 'ring-emerald-500',
  },
  rare: {
    cardBg: 'bg-sky-50',
    iconBg: 'bg-sky-200',
    badgeBg: 'bg-sky-600',
    badgeText: 'text-white',
    text: 'text-sky-900',
    ring: 'ring-sky-500',
  },
  epic: {
    cardBg: 'bg-purple-50',
    iconBg: 'bg-purple-200',
    badgeBg: 'bg-purple-600',
    badgeText: 'text-white',
    text: 'text-purple-900',
    ring: 'ring-purple-500',
  },
  solar: {
    cardBg: 'bg-amber-50',
    iconBg: 'bg-amber-200',
    badgeBg: 'bg-amber-400',
    badgeText: 'text-[#0d261e]',
    text: 'text-amber-900',
    ring: 'ring-amber-500',
  },
};

const MQ_SHORT_LANDSCAPE = '(orientation: landscape) and (max-height: 500px)';

function useIsShortLandscape(): boolean {
  const [matches, setMatches] = useState(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia(MQ_SHORT_LANDSCAPE).matches
      : false,
  );
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia(MQ_SHORT_LANDSCAPE);
    const update = () => setMatches(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);
  return matches;
}

function computeItemPower(def: GearItemDef, level: number): number {
  return computeGearItemPower(def, level);
}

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
  const isShortLandscape = useIsShortLandscape();
  const ownedById = useMemo(() => new Map(ownedGear.map((o) => [o.id, o])), [ownedGear]);
  const [selectedId, setSelectedId] = useState<string>(
    equippedGear.tool ?? ownedGear[0]?.id ?? 'tool_manopla_base',
  );
  const [slotFilter, setSlotFilter] = useState<GearSlot | 'all'>('all');
  const [statsOpen, setStatsOpen] = useState(false);
  const [flashSlot, setFlashSlot] = useState<GearSlot | null>(null);

  const stats = useMemo(
    () => computeExpeditionStats(equippedGear, ownedGear, heroLevel),
    [equippedGear, ownedGear, heroLevel],
  );
  const arenaPerks = useMemo(
    () => computeArenaGearPerks(equippedGear, ownedGear),
    [equippedGear, ownedGear],
  );

  const equippedPowerBySlot = useMemo(() => {
    const map: Record<GearSlot, number> = { visor: 0, mantle: 0, tool: 0, emblem: 0 };
    for (const slot of GEAR_SLOTS) {
      const id = equippedGear[slot];
      if (!id) continue;
      const def = GEAR_BY_ID[id];
      const item = ownedById.get(id);
      if (def) {
        map[slot] = computeItemPower(def, item?.level ?? 1);
      }
    }
    return map;
  }, [equippedGear, ownedById]);

  const visorDef = equippedGear.visor ? GEAR_BY_ID[equippedGear.visor] : null;
  const mantleDef = equippedGear.mantle ? GEAR_BY_ID[equippedGear.mantle] : null;
  const toolDef = equippedGear.tool ? GEAR_BY_ID[equippedGear.tool] : null;
  const emblemDef = equippedGear.emblem ? GEAR_BY_ID[equippedGear.emblem] : null;

  const selectedDef = GEAR_BY_ID[selectedId] ?? GEAR_BY_ID.tool_manopla_base;
  const selectedOwned = ownedById.get(selectedDef.id) ?? null;
  const selectedEquipped = equippedGear[selectedDef.slot] === selectedDef.id;
  const selectedRarityStyle = LIGHT_RARITY_STYLE[selectedDef.rarity];
  const upgradeCost = selectedOwned ? getGearUpgradeCost(selectedDef, selectedOwned.level) : 0;
  const canUpgrade = Boolean(selectedOwned && selectedOwned.level < MAX_GEAR_LEVEL && solarShards >= upgradeCost);
  const selectedScaled = selectedOwned
    ? scaledItemStats(selectedDef, selectedOwned.level)
    : scaledItemStats(selectedDef, 1);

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

  const slotTabsBar = (
    <div
      role="tablist"
      aria-label={lang === 'pt' ? 'Filtrar equipamentos por espaço' : 'Filter gear by slot'}
      className={`${
        isShortLandscape
          ? 'shrink-0 bg-[#f7ebd0] border-b-2 border-[#0d261e]/15 px-3 py-1.5 flex items-center gap-1.5 overflow-x-auto no-scrollbar'
          : 'sticky top-0 z-20 bg-[#f7ebd0] border-b-2 border-[#0d261e]/15 px-4 py-2 flex items-center md:flex-wrap gap-1.5 sm:gap-2 overflow-x-auto md:overflow-visible no-scrollbar'
      }`}
    >
      <button
        type="button"
        role="tab"
        aria-selected={slotFilter === 'all'}
        onClick={() => setSlotFilter('all')}
        className={`shrink-0 ${
          isShortLandscape ? 'min-h-[38px] px-2.5 text-xs' : 'min-h-[44px] px-3.5 text-xs sm:text-sm'
        } rounded-xl font-black whitespace-nowrap cursor-pointer transition ${
          slotFilter === 'all' ? 'comic-btn-gold' : 'comic-btn-cream'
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
          className={`shrink-0 ${
            isShortLandscape ? 'min-h-[38px] px-2.5 text-xs' : 'min-h-[44px] px-3.5 text-xs sm:text-sm'
          } rounded-xl font-black whitespace-nowrap cursor-pointer inline-flex items-center gap-1.5 transition ${
            slotFilter === s ? 'comic-btn-gold' : 'comic-btn-cream'
          }`}
        >
          <img src={GEAR_SLOT_ICON_URL[s]} alt="" className={`${isShortLandscape ? 'w-4 h-4' : 'w-5 h-5'} object-contain shrink-0`} />
          <span>{SLOT_LABELS[s][lang]}</span>
        </button>
      ))}
    </div>
  );

  const inventoryGrid = (
    <div className={isShortLandscape ? 'grid grid-cols-3 gap-2' : 'grid grid-cols-3 sm:grid-cols-4 gap-2.5'}>
      {filteredCatalog.map((item) => {
        const owned = ownedById.get(item.id);
        const isEq = equippedGear[item.slot] === item.id;
        const isSel = selectedDef.id === item.id;
        const rStyle = LIGHT_RARITY_STYLE[item.rarity];
        const itemLevel = owned ? owned.level : 1;
        const delta = computeItemPower(item, itemLevel) - equippedPowerBySlot[item.slot];

        return (
          <button
            key={item.id}
            type="button"
            onClick={() => setSelectedId(item.id)}
            className={`relative ${
              isShortLandscape ? 'min-h-[90px] px-1.5 pt-4 pb-1.5' : 'min-h-[108px] px-2 pt-5 pb-2'
            } rounded-2xl flex flex-col items-center justify-center border-2 border-[#0d261e] shadow-[0_3px_0_#0d261e] transition cursor-pointer active:scale-[0.97] ${
              owned ? rStyle.cardBg : 'bg-[#e9dfca]'
            } ${isSel ? 'ring-[3px] ring-[#f59e0b] ring-offset-1 ring-offset-[#fbf4e2] scale-[1.02]' : ''}`}
          >
            {/* Top Badge: EQUIPPED or Power Delta */}
            {isEq ? (
              <span className="absolute top-1.5 inset-x-1.5 mx-auto w-fit inline-flex items-center gap-0.5 rounded-md bg-emerald-600 text-white border border-[#0d261e] px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider leading-none shadow-[0_1px_0_#0d261e]">
                <Check className="w-2.5 h-2.5 stroke-[3]" />
                <span>{lang === 'pt' ? 'EQUIPADO' : 'EQUIPPED'}</span>
              </span>
            ) : delta > 0 ? (
              <span className="absolute top-1.5 right-1.5 inline-flex items-center rounded-md bg-emerald-600 text-white border border-[#0d261e] px-1.5 py-0.5 text-[9px] font-black leading-none tabular-nums">
                +{delta} ▲
              </span>
            ) : delta < 0 ? (
              <span className="absolute top-1.5 right-1.5 inline-flex items-center rounded-md bg-rose-100 text-rose-800 border border-rose-400 px-1.5 py-0.5 text-[9px] font-black leading-none tabular-nums">
                {delta} ▼
              </span>
            ) : null}

            <span
              className={`${
                isShortLandscape ? 'w-9 h-9 p-1' : 'w-11 h-11 p-1.5'
              } rounded-xl border-[1.5px] border-[#0d261e] flex items-center justify-center ${
                owned ? rStyle.iconBg : 'bg-[#d8ccb0] grayscale opacity-70'
              }`}
            >
              <img
                src={GEAR_SLOT_ICON_URL[item.slot]}
                alt={item.name[lang]}
                className="w-full h-full object-contain"
              />
            </span>

            <span className="text-[11px] font-extrabold text-[#0d261e] mt-1 leading-tight text-center line-clamp-2">
              {item.name[lang]}
            </span>

            {owned ? (
              <span className={`text-[10px] font-black mt-0.5 ${rStyle.text}`}>
                Lv.{owned.level}
              </span>
            ) : (
              <span className="text-[10px] font-bold text-[#1e3d31] mt-0.5">
                {lang === 'pt' ? 'Bloqueado' : 'Locked'}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );

  const selectedItemDockContent = (
    <>
      <div className={`flex items-start gap-2.5 ${isShortLandscape ? 'mb-2' : 'gap-3 mb-2.5'}`}>
        <div
          className={`${
            isShortLandscape ? 'w-10 h-10 p-1' : 'w-12 h-12 p-1.5'
          } rounded-xl flex items-center justify-center border-2 border-[#0d261e] shadow-[0_2px_0_#0d261e] shrink-0 ${selectedRarityStyle.iconBg}`}
        >
          <img src={GEAR_SLOT_ICON_URL[selectedDef.slot]} alt="" className="w-full h-full object-contain" />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className={`font-display ${isShortLandscape ? 'text-sm' : 'text-base sm:text-lg'} text-[#0d261e] leading-tight`}>
              {selectedDef.name[lang]}
            </span>
            <span
              className={`text-[10px] font-black uppercase px-1.5 py-0.5 rounded-md border border-[#0d261e] leading-none ${selectedRarityStyle.badgeBg} ${selectedRarityStyle.badgeText}`}
            >
              {RARITY_META[selectedDef.rarity].label[lang]}
            </span>
            {selectedOwned && (
              <span className="text-[10px] font-black px-1.5 py-0.5 rounded-md bg-[#0d261e] text-[#fde047] leading-none">
                Lv.{selectedOwned.level}
              </span>
            )}
          </div>

          <div className="flex flex-wrap gap-1 mt-1 text-[10px] sm:text-[11px] font-black">
            {selectedScaled.atk > 0 && (
              <span className="px-1.5 sm:px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 border border-[#0d261e]/25">
                +{selectedScaled.atk} ATK
              </span>
            )}
            {selectedScaled.maxHp > 0 && (
              <span className="px-1.5 sm:px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-900 border border-[#0d261e]/25">
                +{selectedScaled.maxHp} HP
              </span>
            )}
            {selectedScaled.armor > 0 && (
              <span className="px-1.5 sm:px-2 py-0.5 rounded-md bg-sky-100 text-sky-900 border border-[#0d261e]/25">
                +{selectedScaled.armor} ARM
              </span>
            )}
            {selectedScaled.critPct > 0 && (
              <span className="px-1.5 sm:px-2 py-0.5 rounded-md bg-rose-100 text-rose-900 border border-[#0d261e]/25">
                +{selectedScaled.critPct}% CRIT
              </span>
            )}
            {selectedScaled.hastePct > 0 && (
              <span className="px-1.5 sm:px-2 py-0.5 rounded-md bg-purple-100 text-purple-900 border border-[#0d261e]/25">
                +{selectedScaled.hastePct}% HASTE
              </span>
            )}
            {selectedScaled.speedPct > 0 && (
              <span className="px-1.5 sm:px-2 py-0.5 rounded-md bg-cyan-100 text-cyan-900 border border-[#0d261e]/25">
                +{selectedScaled.speedPct}% SPD
              </span>
            )}
            {selectedScaled.gatherPct > 0 && (
              <span className="px-1.5 sm:px-2 py-0.5 rounded-md bg-lime-100 text-lime-900 border border-[#0d261e]/25">
                +{selectedScaled.gatherPct}% GATHER
              </span>
            )}
          </div>
        </div>
      </div>

      {selectedOwned ? (
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={selectedEquipped}
            onClick={() => triggerEquip(selectedDef.slot, selectedDef.id)}
            className={`${
              isShortLandscape ? 'min-h-[42px] px-2.5 text-sm' : 'min-h-[48px] px-4 text-base'
            } rounded-2xl font-display inline-flex items-center justify-center gap-1.5 ${
              selectedEquipped ? 'comic-btn-disabled text-emerald-900' : 'comic-btn-gold cursor-pointer'
            }`}
          >
            {selectedEquipped ? (
              <Check className="w-4 h-4 sm:w-5 sm:h-5 shrink-0 stroke-[2.75]" />
            ) : (
              <Sparkles className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
            )}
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
              className={`${
                isShortLandscape ? 'min-h-[42px] px-2 text-sm' : 'min-h-[48px] px-3 text-base'
              } rounded-2xl font-display inline-flex items-center justify-center gap-1.5 ${
                canUpgrade ? 'comic-btn-emerald cursor-pointer' : 'comic-btn-disabled'
              }`}
            >
              <ArrowUpCircle className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
              <span>{lang === 'pt' ? 'Melhorar' : 'Upgrade'}</span>
              <span className="inline-flex items-center gap-1 rounded-lg bg-[#0d261e] text-[#38bdf8] px-1.5 py-0.5 text-xs font-black tabular-nums">
                <img src={ICON_SHARD} alt="" className="w-3.5 h-3.5 object-contain" />
                {upgradeCost}
              </span>
            </button>
          ) : (
            <div
              className={`${
                isShortLandscape ? 'min-h-[42px]' : 'min-h-[48px]'
              } rounded-2xl bg-amber-200 border-2 border-[#0d261e] shadow-[0_3px_0_#0d261e] flex items-center justify-center font-display text-sm text-[#0d261e]`}
            >
              MAX Lv.{MAX_GEAR_LEVEL}
            </div>
          )}
        </div>
      ) : (
        <div
          className={`${
            isShortLandscape ? 'min-h-[42px] px-2.5 py-1.5' : 'min-h-[48px] px-3.5 py-2'
          } rounded-2xl bg-[#f4ebd4] border-2 border-[#0d261e]/40 text-xs font-extrabold text-[#1e3d31] flex items-center gap-2`}
        >
          <img src={ICON_LOCK} alt="" className="w-5 h-5 object-contain shrink-0" />
          <span>
            {(() => {
              const originName =
                selectedDef.mapOrigin === 'starter'
                  ? lang === 'pt'
                    ? 'Equipamento Inicial'
                    : 'Starter Gear'
                  : getMap(selectedDef.mapOrigin).cityName;
              return lang === 'pt'
                ? `Encontre este item em pilares de loot nas Expedições de ${originName}.`
                : `Find this item from loot pillars in ${originName} Expeditions.`;
            })()}
          </span>
        </div>
      )}
    </>
  );

  const statsDetailPanels = statsOpen && (
    <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
      <div className="rounded-xl bg-[#fffdf7] border-2 border-[#0d261e] shadow-[0_2px_0_#0d261e] p-2">
        <div className="flex items-center gap-1 font-black text-emerald-800 uppercase text-[10px] tracking-wider mb-1">
          <Swords className="w-3.5 h-3.5 shrink-0" />
          <span>{lang === 'pt' ? 'Ato I • Expedição' : 'Act I • Expedition'}</span>
        </div>
        <div className="space-y-0.5 text-[#1e3d31]">
          <div className="flex justify-between">
            <span>ATK</span>
            <strong className="text-[#0d261e]">{stats.atk}</strong>
          </div>
          <div className="flex justify-between">
            <span>HP / ARM</span>
            <strong className="text-[#0d261e]">
              {stats.maxHp} / {stats.armor}
            </strong>
          </div>
          <div className="flex justify-between">
            <span>CRIT / HASTE</span>
            <strong className="text-[#0d261e]">
              {stats.critPct}% / {stats.hastePct}%
            </strong>
          </div>
          <div className="flex justify-between">
            <span>SPD / GATHER</span>
            <strong className="text-[#0d261e]">
              +{stats.speedPct}% / +{stats.gatherPct}%
            </strong>
          </div>
        </div>
      </div>

      <div className="rounded-xl bg-[#fffbeb] border-2 border-[#0d261e] shadow-[0_2px_0_#0d261e] p-2">
        <div className="flex items-center gap-1 font-black text-amber-800 uppercase text-[10px] tracking-wider mb-1">
          <Shield className="w-3.5 h-3.5 shrink-0" />
          <span>{lang === 'pt' ? 'Ato II • Bônus Arena' : 'Act II • Arena Perks'}</span>
        </div>
        <div className="space-y-0.5 text-[#422006]">
          <div className="flex justify-between">
            <span>Max HP</span>
            <strong>
              +{arenaPerks.bonusMaxHp}/{ARENA_PERK_CAPS.bonusMaxHp}
            </strong>
          </div>
          <div className="flex justify-between">
            <span>{lang === 'pt' ? 'Dano' : 'Damage'}</span>
            <strong>
              +{arenaPerks.damageBonusPct}%/{ARENA_PERK_CAPS.damageBonusPct}%
            </strong>
          </div>
          <div className="flex justify-between">
            <span>Dash CD</span>
            <strong>
              -{arenaPerks.dashCdReductionPct}%/{ARENA_PERK_CAPS.dashCdReductionPct}%
            </strong>
          </div>
          <div className="flex justify-between items-center">
            <span className="inline-flex items-center gap-1">
              <img src={ICON_GRAT} alt="" className="w-3.5 h-3.5 object-contain" />
              <span>/ Magnet</span>
            </span>
            <strong>
              +{arenaPerks.startGratitude} / +{arenaPerks.magnetBonusPct}%
            </strong>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <ComicModal
      overlayClassName="p-3.5 z-50"
      panelClassName="max-w-xl md:max-w-5xl flex flex-col"
      onClose={onClose}
      ariaLabel={lang === 'pt' ? 'Equipamentos do Herói' : 'Hero Gear'}
    >
      {/* TOP HEADER (sticky, bold gold ribbon, solar shards pill, 44x44 close button) */}
      <div className="shrink-0 border-b-[2.5px] border-[#0d261e]/15 bg-[#fffdf7]/90 px-4 py-2.5 short-landscape:px-3 short-landscape:py-1.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="comic-ribbon-gold rounded-xl px-3 py-1 short-landscape:py-0.5 text-base sm:text-lg short-landscape:text-sm font-display leading-none shrink-0">
            <img src={ICON_GEAR_BAG} alt="" className="w-5 h-5 short-landscape:w-4 short-landscape:h-4 object-contain shrink-0" />
            <span>{lang === 'pt' ? 'Equipamentos' : 'Hero Gear'}</span>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-xl bg-[#0d261e] text-[#38bdf8] border-2 border-[#0d261e] shadow-[0_2px_0_rgba(13,38,30,0.35)] px-2.5 py-1 short-landscape:py-0.5 text-xs sm:text-sm font-black tabular-nums shrink-0">
            <img src={ICON_SHARD} alt="" className="w-4 h-4 object-contain shrink-0" />
            <span>{solarShards}</span>
          </span>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label={lang === 'pt' ? 'Fechar' : 'Close'}
          className="w-11 h-11 min-w-[44px] min-h-[44px] short-landscape:w-10 short-landscape:h-10 short-landscape:min-w-[40px] short-landscape:min-h-[40px] comic-btn-cream rounded-xl flex items-center justify-center cursor-pointer shrink-0"
        >
          <X className="w-5 h-5 text-[#0d261e] stroke-[2.75]" />
        </button>
      </div>

      {isShortLandscape ? (
        /* SHORT LANDSCAPE 2-COLUMN SPLIT: Left = Tabs + 3-col Grid, Right = Compact Hero + Selected Item + CTA Dock */
        <div className="flex-1 min-h-0 grid grid-cols-[1.25fr_1fr] overflow-hidden short-landscape:grid short-landscape:grid-cols-[1.25fr_1fr] short-landscape:overflow-hidden">
          {/* Left Pane: Sticky slot tabs + scrollable 3-col inventory grid */}
          <div className="flex flex-col min-h-0 border-r-2 border-[#0d261e]/15">
            {slotTabsBar}
            <div className="flex-1 min-h-0 overflow-y-auto px-3 py-2">{inventoryGrid}</div>
          </div>

          {/* Right Pane: Compact Hero Summary + Selected Item Stats + Equip/Upgrade CTA Dock */}
          <div className="flex flex-col min-h-0 overflow-y-auto bg-[#fffaf0]/95 px-3 py-2 space-y-2">
            {/* Compact Hero Summary + 4 Mini Equipped Slots */}
            <div className="rounded-2xl border-2 border-[#0d261e]/20 bg-[#fbf4e2]/85 p-2 space-y-1.5">
              <div className="flex items-center gap-2">
                <div
                  className="relative w-11 h-11 shrink-0 rounded-xl border-2 border-[#0d261e] overflow-hidden flex items-center justify-center p-0.5 select-none"
                  style={{
                    background: `radial-gradient(circle at 50% 42%, ${highestRarityColor}30 0%, #ecfdf5 55%, #fef3c7 100%)`,
                  }}
                >
                  <img
                    src={assetUrl('/assets/expedition/hero_showcase_base.webp')}
                    alt="Gabriel Solarpunk Showcase"
                    className={`h-full w-auto object-contain transition-transform duration-300 ${
                      flashSlot ? 'scale-110' : 'scale-100'
                    }`}
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="rounded-md bg-[#0d261e] text-[#fde047] px-1.5 py-0.5 text-[10px] font-black leading-none tabular-nums">
                      Lv.{heroLevel}
                    </span>
                    <span className="rounded-md bg-[#fffdf7] border border-[#0d261e] text-[#0d261e] px-1.5 py-0.5 text-[10px] font-black leading-none tabular-nums">
                      PWR {stats.powerScore}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 mt-1 text-[10px] font-black text-[#1e3d31] tabular-nums">
                    <span className="text-amber-800">ATK {stats.atk}</span>
                    <span className="text-emerald-800">HP {stats.maxHp}</span>
                    <span className="text-rose-700">CRIT {stats.critPct}%</span>
                  </div>
                </div>
                <button
                  type="button"
                  aria-expanded={statsOpen}
                  onClick={() => setStatsOpen((o) => !o)}
                  className="shrink-0 min-h-[34px] rounded-xl bg-[#fffdf7] border-2 border-[#0d261e] px-2 py-1 text-[10px] font-black text-emerald-900 inline-flex items-center gap-0.5 cursor-pointer"
                >
                  <span>{lang === 'pt' ? 'Status' : 'Stats'}</span>
                  {statsOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                </button>
              </div>

              {statsDetailPanels}

              {/* 4 Mini Equipped Slot Chips */}
              <div className="grid grid-cols-4 gap-1">
                {GEAR_SLOTS.map((slot) => {
                  const eqId = equippedGear[slot];
                  const def = eqId ? GEAR_BY_ID[eqId] : null;
                  const owned = eqId ? ownedById.get(eqId) : null;
                  const rStyle = def ? LIGHT_RARITY_STYLE[def.rarity] : null;
                  const isSel = def?.id === selectedDef.id;
                  return (
                    <button
                      key={slot}
                      type="button"
                      title={def ? `${SLOT_LABELS[slot][lang]}: ${def.name[lang]}` : SLOT_LABELS[slot][lang]}
                      onClick={() => {
                        setSlotFilter(slot);
                        if (def) setSelectedId(def.id);
                      }}
                      className={`relative rounded-xl px-1 py-1 flex flex-col items-center justify-center border-2 border-[#0d261e] cursor-pointer ${
                        rStyle ? rStyle.cardBg : 'bg-[#f4ebd4]'
                      } ${isSel ? 'ring-2 ring-[#f59e0b]' : ''}`}
                    >
                      <span
                        className={`w-6 h-6 rounded-lg border border-[#0d261e] flex items-center justify-center p-0.5 ${
                          rStyle ? rStyle.iconBg : 'bg-[#e5dac0]'
                        }`}
                      >
                        <img
                          src={GEAR_SLOT_ICON_URL[slot]}
                          alt={SLOT_LABELS[slot][lang]}
                          className={`w-full h-full object-contain ${def ? '' : 'opacity-45 grayscale'}`}
                        />
                      </span>
                      <span className="text-[9px] font-black text-[#0d261e] truncate max-w-full mt-0.5 leading-none">
                        {owned ? `Lv.${owned.level}` : SLOT_LABELS[slot][lang]}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Selected Item + Equip / Upgrade CTA Dock */}
            <div className="flex-1 flex flex-col justify-end">{selectedItemDockContent}</div>
          </div>
        </div>
      ) : (
        <div className="flex-1 min-h-0 flex flex-col md:grid md:grid-cols-[360px_1fr] overflow-hidden">
          {/* LEFT PANE (Desktop) / TOP SECTION (Mobile): Hero Paper-Doll + 2x2 Equipped Slots + Stats */}
          <div className="shrink-0 md:shrink md:min-h-0 md:overflow-y-auto px-4 pt-3 pb-2.5 space-y-2.5 border-b-2 md:border-b-0 md:border-r-2 border-[#0d261e]/15 bg-[#fbf4e2]/75">
            <div className="flex md:flex-col items-stretch gap-2.5 sm:gap-3">
              {/* Framed Standing Gabriel Paper-Doll Showcase */}
              <div
                className="relative w-24 sm:w-36 md:w-full shrink-0 rounded-2xl border-2 border-[#0d261e] shadow-[0_3px_0_#0d261e] overflow-hidden flex flex-col items-center justify-between pt-2 pb-2 px-2 select-none"
                style={{
                  background: `radial-gradient(circle at 50% 42%, ${highestRarityColor}30 0%, #ecfdf5 55%, #fef3c7 100%)`,
                }}
              >
                {/* Top Lv.X + PWR Badges */}
                <div className="relative z-20 w-full flex items-center justify-between gap-1">
                  <span className="rounded-md bg-[#0d261e] text-[#fde047] px-1.5 py-0.5 text-[10px] font-black leading-none tabular-nums">
                    Lv.{heroLevel}
                  </span>
                  <span className="rounded-md bg-[#fffdf7] border border-[#0d261e] text-[#0d261e] px-1.5 py-0.5 text-[10px] font-black leading-none tabular-nums">
                    PWR {stats.powerScore}
                  </span>
                </div>

                {/* Paper-Doll Canvas (clean corner gear medallions, no floating CSS circles over Gabriel's legs) */}
                <div className="relative w-full h-24 sm:h-32 md:h-44 flex items-center justify-center">
                  {mantleDef && (
                    <div
                      className="pointer-events-none absolute top-[14%] left-1/2 -translate-x-1/2 w-20 sm:w-28 md:w-36 h-24 sm:h-28 md:h-36 rounded-full blur-xl transition-all duration-300"
                      style={{
                        backgroundColor: mantleDef.accentColor,
                        opacity: flashSlot === 'mantle' ? 0.58 : 0.3,
                      }}
                    />
                  )}
                  <div
                    className="pointer-events-none absolute bottom-1 left-1/2 -translate-x-1/2 w-20 sm:w-28 md:w-36 h-4 sm:h-5 rounded-full border-2 transition-all duration-300"
                    style={{
                      borderColor: emblemDef ? emblemDef.accentColor : '#059669',
                      backgroundColor: emblemDef ? `${emblemDef.accentColor}33` : 'rgba(16,185,129,0.18)',
                    }}
                  />
                  <img
                    src={assetUrl('/assets/expedition/hero_showcase_base.webp')}
                    alt="Gabriel Solarpunk Showcase"
                    className={`relative z-10 h-full w-auto object-contain drop-shadow-[0_4px_5px_rgba(13,38,30,0.38)] transition-transform duration-300 ${
                      flashSlot ? 'scale-105' : 'scale-100'
                    }`}
                  />
                  {toolDef && (
                    <div
                      title={toolDef.name[lang]}
                      className="pointer-events-none absolute z-20 bottom-1.5 left-1 w-6 h-6 sm:w-7 sm:h-7 rounded-full border-2 border-[#0d261e] flex items-center justify-center p-1 shadow"
                      style={{ backgroundColor: toolDef.accentColor }}
                    >
                      <img src={GEAR_SLOT_ICON_URL.tool} alt="" className="w-full h-full object-contain" />
                    </div>
                  )}
                  {visorDef && (
                    <div
                      title={visorDef.name[lang]}
                      className="pointer-events-none absolute z-20 top-1.5 right-1 w-6 h-6 sm:w-7 sm:h-7 rounded-full border-2 border-[#0d261e] flex items-center justify-center p-1 shadow"
                      style={{ backgroundColor: visorDef.accentColor }}
                    >
                      <img src={GEAR_SLOT_ICON_URL.visor} alt="" className="w-full h-full object-contain" />
                    </div>
                  )}
                  {emblemDef && (
                    <div
                      title={emblemDef.name[lang]}
                      className="pointer-events-none absolute z-20 bottom-1.5 right-1 w-6 h-6 sm:w-7 sm:h-7 rounded-full border-2 border-[#0d261e] flex items-center justify-center p-1 shadow"
                      style={{ backgroundColor: emblemDef.accentColor }}
                    >
                      <img src={GEAR_SLOT_ICON_URL.emblem} alt="" className="w-full h-full object-contain" />
                    </div>
                  )}
                  {flashSlot && (
                    <div
                      className="pointer-events-none absolute inset-0 z-30 rounded-full animate-ping opacity-35"
                      style={{ backgroundColor: highestRarityColor }}
                    />
                  )}
                </div>
              </div>

              {/* 2x2 Equipped Slot Buttons */}
              <div className="flex-1 min-w-0 grid grid-cols-2 gap-2">
                {GEAR_SLOTS.map((slot) => {
                  const eqId = equippedGear[slot];
                  const def = eqId ? GEAR_BY_ID[eqId] : null;
                  const owned = eqId ? ownedById.get(eqId) : null;
                  const rStyle = def ? LIGHT_RARITY_STYLE[def.rarity] : null;
                  const isSel = def?.id === selectedDef.id;
                  return (
                    <button
                      key={slot}
                      type="button"
                      onClick={() => {
                        setSlotFilter(slot);
                        if (def) setSelectedId(def.id);
                      }}
                      className={`relative min-h-[58px] rounded-2xl px-1.5 sm:px-2 py-2 flex items-center gap-1.5 sm:gap-2 border-2 border-[#0d261e] shadow-[0_2.5px_0_#0d261e] transition cursor-pointer active:translate-y-0.5 ${
                        rStyle ? rStyle.cardBg : 'bg-[#f4ebd4]'
                      } ${isSel ? 'ring-2 ring-[#f59e0b] ring-offset-1 ring-offset-[#fbf4e2]' : ''}`}
                    >
                      <span
                        className={`w-7 h-7 sm:w-9 sm:h-9 rounded-lg sm:rounded-xl border-[1.5px] border-[#0d261e] flex items-center justify-center p-1 shrink-0 ${
                          rStyle ? rStyle.iconBg : 'bg-[#e5dac0]'
                        }`}
                      >
                        <img
                          src={GEAR_SLOT_ICON_URL[slot]}
                          alt={SLOT_LABELS[slot][lang]}
                          className={`w-full h-full object-contain ${def ? '' : 'opacity-45 grayscale'}`}
                        />
                      </span>
                      <div className="flex-1 min-w-0 text-left">
                        <div className="text-[9px] sm:text-[10px] font-black uppercase tracking-wide text-emerald-900/75 leading-none truncate">
                          {SLOT_LABELS[slot][lang]}
                        </div>
                        <div className="text-xs font-extrabold text-[#0d261e] truncate mt-1">
                          {def ? def.name[lang] : lang === 'pt' ? 'Vazio' : 'Empty'}
                        </div>
                      </div>
                      {owned && (
                        <span className="absolute -top-1.5 -right-1.5 rounded-lg bg-[#0d261e] border border-[#fde047] px-1.5 py-0.5 text-[10px] font-black text-[#fde047] leading-none">
                          Lv.{owned.level}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Expandable Stats Strip on Mobile; Always-Visible Full Stats on Desktop */}
            <div>
              <button
                type="button"
                aria-expanded={statsOpen}
                onClick={() => setStatsOpen((o) => !o)}
                className="w-full min-h-[40px] rounded-xl bg-[#fffdf7] border-2 border-[#0d261e] shadow-[0_2px_0_#0d261e] px-3 py-1.5 flex items-center justify-between gap-2 text-xs font-bold text-[#0d261e] cursor-pointer active:translate-y-0.5 md:hidden"
              >
                <div className="flex items-center gap-2.5 overflow-x-auto no-scrollbar whitespace-nowrap">
                  <span className="text-amber-800 font-black">ATK {stats.atk}</span>
                  <span className="text-emerald-800 font-black">HP {stats.maxHp}</span>
                  <span className="text-rose-700 font-black">CRIT {stats.critPct}%</span>
                  <span className="text-sky-800 font-extrabold">
                    Arena: +{arenaPerks.damageBonusPct}%
                  </span>
                </div>
                <span className="inline-flex items-center gap-1 text-[11px] font-black text-emerald-900 shrink-0">
                  {lang === 'pt' ? 'Status' : 'Stats'}
                  {statsOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                </span>
              </button>

              <div className="md:hidden">{statsDetailPanels}</div>
              <div className="hidden md:block">
                <div className="grid grid-cols-2 gap-2">
                  <div className="rounded-xl bg-[#fffdf7] border-2 border-[#0d261e]/25 p-2 space-y-0.5 text-[11px] font-bold text-[#1e3d31]">
                    <div className="text-[10px] font-black uppercase tracking-wider text-emerald-900">
                      {lang === 'pt' ? 'Ato I • Expedição' : 'Act I • Expedition'}
                    </div>
                    <div className="flex justify-between"><span>ATK</span><strong className="text-amber-800">{stats.atk}</strong></div>
                    <div className="flex justify-between"><span>HP</span><strong className="text-emerald-800">{stats.maxHp}</strong></div>
                    <div className="flex justify-between"><span>CRIT</span><strong className="text-rose-700">{stats.critPct}%</strong></div>
                    <div className="flex justify-between"><span>{lang === 'pt' ? 'Vel.' : 'Speed'}</span><strong>+{stats.speedPct}%</strong></div>
                  </div>
                  <div className="rounded-xl bg-sky-50 border-2 border-sky-700/35 p-2 space-y-0.5 text-[11px] font-bold text-[#0c4a6e]">
                    <div className="text-[10px] font-black uppercase tracking-wider text-sky-900">
                      {lang === 'pt' ? 'Bônus Ato II (Arena)' : 'Act II Arena Perks'}
                    </div>
                    <div className="flex justify-between"><span>{lang === 'pt' ? 'Dano' : 'Damage'}</span><strong>+{arenaPerks.damageBonusPct}%/{ARENA_PERK_CAPS.damageBonusPct}%</strong></div>
                    <div className="flex justify-between"><span>HP</span><strong>+{arenaPerks.bonusMaxHp}/{ARENA_PERK_CAPS.bonusMaxHp}</strong></div>
                    <div className="flex justify-between"><span>Dash CD</span><strong>-{arenaPerks.dashCdReductionPct}%/{ARENA_PERK_CAPS.dashCdReductionPct}%</strong></div>
                    <div className="flex justify-between"><span>✦ / Mag</span><strong>+{arenaPerks.startGratitude} / +{arenaPerks.magnetBonusPct}%</strong></div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* RIGHT PANE (Desktop) / BOTTOM SCROLL + DOCK (Mobile): Unclipped Tabs + Spacious Grid + Sticky Action Dock */}
          <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
            <div className="flex-1 min-h-0 overflow-y-auto">
              {slotTabsBar}
              <div className="px-4 py-3">{inventoryGrid}</div>
            </div>

            <div className="shrink-0 border-t-2 border-[#0d261e]/15 bg-[#fffaf0]/95 px-4 pt-3 pb-3">
              {selectedItemDockContent}
            </div>
          </div>
        </div>
      )}
    </ComicModal>
  );
}
