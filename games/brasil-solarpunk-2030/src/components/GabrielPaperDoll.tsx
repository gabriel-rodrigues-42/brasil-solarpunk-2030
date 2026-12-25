import { GEAR_BY_ID, RARITY_META, type EquippedGearMap, type GearItemDef, type GearSlot } from '../data/gear';
import { getGearVisualPalette, RARITY_FRAME_STYLE, resolveEquippedVisualRig } from '../data/gearVisuals';
import { assetUrl } from '../services/assetUrl';

const HERO_BASE_IMG = assetUrl('/assets/expedition/hero_showcase_base.webp');
const GEAR_SLOT_IMG: Record<GearSlot, string> = {
  visor: assetUrl('/assets/expedition/gear_visor.webp'),
  mantle: assetUrl('/assets/expedition/gear_cape.webp'),
  tool: assetUrl('/assets/expedition/gear_gauntlet.webp'),
  emblem: assetUrl('/assets/expedition/gear_emblem.webp'),
};

/** Subtle CSS hue shift per biome motif so each biome's gear reads distinctly on the illustrated base art. */
const BIOME_HUE_DEG: Record<string, number> = {
  ipe: 0,
  wave: 155,
  flame: -32,
  dome: 245,
  sun: -10,
  lotus: 120,
  rail: 75,
  pine: 205,
};

/**
 * High-detail Comic-Solarpunk illustrated RPG artwork for any of the 48 gear items,
 * framed with biome-tinted glow and rarity tier ring.
 */
export function GearItemArt({
  def,
  size = 64,
  locked = false,
  className = '',
}: {
  def: GearItemDef;
  size?: number;
  locked?: boolean;
  className?: string;
}) {
  const pal = getGearVisualPalette(def);
  const frame = RARITY_FRAME_STYLE[def.rarity];
  const hueDeg = BIOME_HUE_DEG[pal.motif] ?? 0;

  return (
    <div
      style={{
        width: size,
        height: size,
        background: `radial-gradient(circle at 50% 44%, ${locked ? 'rgba(100,116,139,0.22)' : pal.glow} 0%, rgba(6,21,17,0.12) 72%)`,
      }}
      className={`relative shrink-0 rounded-xl flex items-center justify-center overflow-visible ${
        locked ? 'opacity-55 grayscale-[0.7]' : ''
      } ${className}`}
      aria-hidden="true"
    >
      {!locked && frame.tier >= 3 && (
        <span
          className="pointer-events-none absolute inset-0.5 rounded-full border-[1.5px] border-dashed opacity-75"
          style={{ borderColor: frame.border }}
        />
      )}
      <img
        src={GEAR_SLOT_IMG[def.slot]}
        alt=""
        draggable={false}
        style={{
          filter: locked
            ? 'grayscale(0.85) brightness(0.85)'
            : `hue-rotate(${hueDeg}deg) drop-shadow(0 3px 6px rgba(4,16,12,0.65))`,
        }}
        className={`relative z-10 object-contain select-none ${
          def.slot === 'visor' ? 'w-[88%] h-[88%]' : 'w-[86%] h-[86%]'
        }`}
      />
    </div>
  );
}

/**
 * Live Paper-Doll of Gabriel with high-detail Comic-Solarpunk illustrated Visor,
 * flowing Mantle/Cape, energized Solar Gauntlet aura, and floating Emblem Medallion.
 */
export function GabrielPaperDoll({
  equippedGear,
  flashSlot,
  highestRarity,
  className = '',
}: {
  equippedGear: EquippedGearMap;
  flashSlot?: GearSlot | null;
  highestRarity: GearItemDef['rarity'];
  className?: string;
}) {
  const defs: Partial<Record<GearSlot, GearItemDef>> = {
    visor: equippedGear.visor ? GEAR_BY_ID[equippedGear.visor] : undefined,
    mantle: equippedGear.mantle ? GEAR_BY_ID[equippedGear.mantle] : undefined,
    tool: equippedGear.tool ? GEAR_BY_ID[equippedGear.tool] : undefined,
    emblem: equippedGear.emblem ? GEAR_BY_ID[equippedGear.emblem] : undefined,
  };
  const rig = resolveEquippedVisualRig(defs);
  const pedColor = RARITY_META[highestRarity].color;

  return (
    <div className={`relative select-none aspect-[3/4] ${className}`}>
      {/* Back Layer: Pedestal glow */}
      <svg viewBox="0 0 384 512" className="absolute inset-0 w-full h-full pointer-events-none z-0" aria-hidden="true">
        <defs>
          <radialGradient id="ped-glow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={pedColor} stopOpacity="0.48" />
            <stop offset="100%" stopColor={pedColor} stopOpacity="0" />
          </radialGradient>
        </defs>
        <ellipse cx="192" cy="482" rx="122" ry="26" fill="url(#ped-glow)" />
        <ellipse
          cx="192"
          cy="484"
          rx="104"
          ry="17"
          fill="none"
          stroke={pedColor}
          strokeWidth={rig.setActive ? '3.5' : '2'}
          opacity={rig.setActive ? 0.95 : 0.65}
        />
      </svg>

      {/* Back Layer: Illustrated Flowing Mantle/Cape draped cleanly behind Gabriel's shoulders */}
      {rig.mantle && (
        <img
          src={GEAR_SLOT_IMG.mantle}
          alt=""
          draggable={false}
          style={{
            left: '50%',
            top: '13.5%',
            width: '74%',
            transform: 'translateX(-50%)',
            filter: `hue-rotate(${BIOME_HUE_DEG[rig.mantle.motif] ?? 0}deg) drop-shadow(0 8px 14px rgba(4,16,12,0.55))`,
          }}
          className={`pointer-events-none absolute z-[5] object-contain ${flashSlot === 'mantle' ? 'animate-pulse' : ''}`}
          aria-hidden="true"
        />
      )}

      {/* Back Layer: Illustrated Floating Emblem Medallion behind right shoulder */}
      {rig.emblem && (
        <img
          src={GEAR_SLOT_IMG.emblem}
          alt=""
          draggable={false}
          style={{
            left: '14%',
            top: '15%',
            width: '18%',
            filter: `hue-rotate(${BIOME_HUE_DEG[rig.emblem.motif] ?? 0}deg) drop-shadow(0 0 10px ${rig.emblem.glow})`,
          }}
          className={`pointer-events-none absolute z-[6] object-contain ${flashSlot === 'emblem' ? 'animate-bounce' : ''}`}
          aria-hidden="true"
        />
      )}

      {/* Base Character Sprite */}
      <img
        src={HERO_BASE_IMG}
        alt="Gabriel"
        draggable={false}
        className={`relative z-10 w-full h-full object-contain drop-shadow-[0_10px_18px_rgba(0,0,0,0.65)] transition-transform duration-300 ${
          flashSlot ? 'scale-[1.04]' : 'scale-100'
        }`}
      />

      {/* Front Layer: Illustrated Cyber-Solar Visor aligned directly over Gabriel's eyes */}
      {rig.visor && (
        <img
          src={GEAR_SLOT_IMG.visor}
          alt=""
          draggable={false}
          style={{
            left: '48.6%',
            top: '8.3%',
            width: '15.2%',
            transform: 'translate(-50%, -50%)',
            filter: `hue-rotate(${BIOME_HUE_DEG[rig.visor.motif] ?? 0}deg) drop-shadow(0 2px 5px ${rig.visor.glow})`,
          }}
          className={`pointer-events-none absolute z-20 object-contain ${flashSlot === 'visor' ? 'animate-pulse' : ''}`}
          aria-hidden="true"
        />
      )}

      {/* Front Layer: Energized Solar Gauntlet aura on Gabriel's left armored bracer */}
      {rig.tool && (
        <svg
          viewBox="0 0 384 512"
          className={`absolute inset-0 w-full h-full pointer-events-none z-20 ${flashSlot === 'tool' ? 'animate-pulse' : ''}`}
          aria-hidden="true"
        >
          <defs>
            <radialGradient id="bracer-aura" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor={rig.tool.primary} stopOpacity="0.65" />
              <stop offset="100%" stopColor={rig.tool.primary} stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle cx="268" cy="226" r="34" fill="url(#bracer-aura)" />
          <path
            d="M242 266 Q272 284 294 248 Q304 214 282 186"
            fill="none"
            stroke={rig.tool.primary}
            strokeWidth={rig.toolTier >= 3 ? '4' : '2.8'}
            strokeLinecap="round"
            opacity="0.88"
          />
        </svg>
      )}
    </div>
  );
}
