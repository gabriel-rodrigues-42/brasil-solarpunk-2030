import {
  GEAR_BY_ID,
  RARITY_META,
  type EquippedGearMap,
  type GearItemDef,
  type GearSlot,
} from '../data/gear';
import {
  getGearVisualPalette,
  RARITY_FRAME_STYLE,
  resolveEquippedVisualRig,
} from '../data/gearVisuals';
import { assetUrl } from '../services/assetUrl';

const HERO_BASE_IMG = assetUrl('/assets/expedition/hero_showcase_base.webp');

/**
 * Big, high-contrast RPG SVG artwork for any of the 48 gear items so every item card
 * has a bold, recognizable silhouette colored by its exact biome & rarity.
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
  const primary = locked ? '#64748b' : pal.primary;
  const secondary = locked ? '#94a3b8' : pal.secondary;
  const dark = locked ? '#1e293b' : pal.dark;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 80 80"
      className={`shrink-0 ${locked ? 'opacity-60 grayscale-[0.4]' : ''} ${className}`}
      aria-hidden="true"
    >
      <defs>
        <radialGradient id={`g-bg-${def.id}`} cx="50%" cy="42%" r="58%">
          <stop offset="0%" stopColor={primary} stopOpacity={locked ? 0.16 : 0.42} />
          <stop offset="100%" stopColor={dark} stopOpacity="0.1" />
        </radialGradient>
        <linearGradient id={`g-main-${def.id}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={primary} />
          <stop offset="100%" stopColor={secondary} />
        </linearGradient>
      </defs>

      {/* Subtle rarity aura glow */}
      <circle cx="40" cy="40" r="34" fill={`url(#g-bg-${def.id})`} />
      {!locked && frame.tier >= 3 && (
        <circle
          cx="40"
          cy="40"
          r="31"
          fill="none"
          stroke={frame.border}
          strokeWidth="1.5"
          strokeDasharray="6 4"
          opacity="0.7"
        />
      )}

      {def.slot === 'visor' && (
        <g stroke="#061511" strokeWidth="2.8" strokeLinejoin="round">
          {/* Headband arms */}
          <path d="M12 36 L22 30 L58 30 L68 36 L65 44 L15 44 Z" fill={dark} />
          {/* Sleek curved cyber-solar visor lens */}
          <path
            d="M15 35 Q40 24 65 35 L61 50 Q40 56 19 50 Z"
            fill={`url(#g-main-${def.id})`}
          />
          {/* Specular HUD glint */}
          <path d="M23 36 Q38 30 52 35" fill="none" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" opacity="0.85" />
          {/* Side sensor pods */}
          <rect x="10" y="36" width="7" height="10" rx="2.5" fill={secondary} />
          <rect x="63" y="36" width="7" height="10" rx="2.5" fill={secondary} />
          {/* Center targeting reticle */}
          <circle cx="40" cy="42" r="4" fill="none" stroke="#ffffff" strokeWidth="1.6" opacity="0.85" />
        </g>
      )}

      {def.slot === 'mantle' && (
        <g stroke="#061511" strokeWidth="2.8" strokeLinejoin="round">
          {/* Flowing armored cape / tactical mantle */}
          <path d="M22 20 L58 20 L68 62 Q40 70 12 62 Z" fill={dark} />
          {/* Armored chest/shoulder plates */}
          <path d="M18 22 Q40 12 62 22 L57 42 Q40 48 23 42 Z" fill={`url(#g-main-${def.id})`} />
          {/* High collar */}
          <path d="M28 19 L40 28 L52 19 L48 13 L32 13 Z" fill={secondary} />
          {/* Shoulder pauldrons */}
          <path d="M12 28 Q16 17 28 21 L24 35 Q14 35 12 28 Z" fill={primary} />
          <path d="M68 28 Q64 17 52 21 L56 35 Q66 35 68 28 Z" fill={primary} />
          {/* Center energy seam */}
          <path d="M40 28 L40 62" stroke={secondary} strokeWidth="2.6" strokeLinecap="round" />
        </g>
      )}

      {def.slot === 'tool' && (
        <g stroke="#061511" strokeWidth="2.8" strokeLinejoin="round">
          {/* Armored Solar Gauntlet forearm */}
          <path d="M20 58 L30 28 L54 22 L62 36 L52 64 Z" fill={dark} />
          {/* Metallic outer bracer */}
          <path d="M26 52 L34 30 L52 26 L56 40 L44 58 Z" fill={`url(#g-main-${def.id})`} />
          {/* Glowing solar core crystal */}
          <polygon points="43,32 51,38 43,47 35,38" fill="#ffffff" opacity="0.92" />
          {/* Knuckle emitter spikes / energy arc */}
          <path
            d="M22 26 Q38 10 62 20"
            fill="none"
            stroke={primary}
            strokeWidth="3.2"
            strokeLinecap="round"
          />
          <circle cx="58" cy="24" r="4.5" fill={secondary} />
          <circle cx="32" cy="54" r="3.5" fill={primary} />
        </g>
      )}

      {def.slot === 'emblem' && (
        <g stroke="#061511" strokeWidth="2.6" strokeLinejoin="round">
          {/* Outer ornate shield / crest */}
          <polygon
            points="40,10 64,22 60,52 40,70 20,52 16,22"
            fill={dark}
          />
          <polygon
            points="40,15 59,25 56,50 40,64 24,50 21,25"
            fill={`url(#g-main-${def.id})`}
          />
          {/* Inner biome motif */}
          {pal.motif === 'ipe' || pal.motif === 'sun' ? (
            <circle cx="40" cy="39" r="10" fill="#ffffff" opacity="0.92" />
          ) : pal.motif === 'wave' || pal.motif === 'lotus' ? (
            <path d="M27 42 Q34 30 40 42 Q46 52 53 38" fill="none" stroke="#ffffff" strokeWidth="3.5" strokeLinecap="round" />
          ) : pal.motif === 'flame' ? (
            <path d="M40 24 Q50 38 45 50 Q40 44 35 50 Q30 38 40 24 Z" fill="#ffffff" opacity="0.92" />
          ) : pal.motif === 'dome' ? (
            <path d="M27 45 A13 13 0 0 1 53 45 Z" fill="#ffffff" opacity="0.92" />
          ) : (
            <polygon points="40,25 45,35 55,39 45,43 40,53 35,43 25,39 35,35" fill="#ffffff" opacity="0.92" />
          )}
        </g>
      )}
    </svg>
  );
}

/**
 * Live Paper-Doll of Gabriel with anatomically aligned Visor, Mantle/Cape + Pauldrons,
 * energized Solar Gauntlet, and floating Emblem Holo-Sigil that update immediately as gear is equipped.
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
      {/* Back Layer: Pedestal glow + Flowing Mantle Cape + Orbiting Emblem Holo-Sigil */}
      <svg
        viewBox="0 0 384 512"
        className="absolute inset-0 w-full h-full pointer-events-none z-0"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id="ped-glow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={pedColor} stopOpacity="0.48" />
            <stop offset="100%" stopColor={pedColor} stopOpacity="0" />
          </radialGradient>
          {rig.mantle && (
            <linearGradient id="cape-grad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={rig.mantle.primary} />
              <stop offset="100%" stopColor={rig.mantle.dark} />
            </linearGradient>
          )}
        </defs>

        {/* Glowing RPG Hex Pedestal under boots */}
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

        {/* Equipped Mantle: flowing cape draped behind Gabriel */}
        {rig.mantle && (
          <g className={flashSlot === 'mantle' ? 'animate-pulse' : ''}>
            <path
              d="M140 84 L244 84 L288 372 Q192 406 96 368 Z"
              fill="url(#cape-grad)"
              stroke="#061511"
              strokeWidth="4"
              opacity="0.94"
            />
            <path
              d="M112 356 Q192 384 274 358"
              fill="none"
              stroke={rig.mantle.secondary}
              strokeWidth="6"
              strokeLinecap="round"
            />
          </g>
        )}

        {/* Equipped Emblem: floating Solarpunk holo-sigil behind shoulder */}
        {rig.emblem && (
          <g
            transform="translate(86, 108)"
            className={flashSlot === 'emblem' ? 'animate-bounce' : ''}
          >
            <circle cx="0" cy="0" r="30" fill={rig.emblem.primary} opacity="0.2" />
            <polygon
              points="0,-24 21,-12 21,12 0,24 -21,12 -21,-12"
              fill={rig.emblem.dark}
              stroke={rig.emblem.primary}
              strokeWidth="3.5"
            />
            <polygon
              points="0,-13 11,0 0,13 -11,0"
              fill={rig.emblem.secondary}
            />
          </g>
        )}
      </svg>

      {/* Base Character Sprite */}
      <img
        src={HERO_BASE_IMG}
        alt="Gabriel"
        className={`relative z-10 w-full h-full object-contain drop-shadow-[0_10px_18px_rgba(0,0,0,0.65)] transition-transform duration-300 ${
          flashSlot ? 'scale-[1.04]' : 'scale-100'
        }`}
      />

      {/* Front Anatomical Gear Layer: Visor across eyes, Shoulder Pauldrons, Energized Gauntlet, Chest Core */}
      <svg
        viewBox="0 0 384 512"
        className="absolute inset-0 w-full h-full pointer-events-none z-20"
        aria-hidden="true"
      >
        <defs>
          {rig.visor && (
            <linearGradient id="visor-lens" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor={rig.visor.primary} stopOpacity="0.92" />
              <stop offset="55%" stopColor={rig.visor.secondary} stopOpacity="0.88" />
              <stop offset="100%" stopColor={rig.visor.primary} stopOpacity="0.95" />
            </linearGradient>
          )}
          {rig.tool && (
            <linearGradient id="gauntlet-glow" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor={rig.tool.primary} />
              <stop offset="100%" stopColor={rig.tool.secondary} />
            </linearGradient>
          )}
        </defs>

        {/* 1. Equipped VISOR — sleek cyber-solar visor directly over Gabriel's eyes */}
        {rig.visor && (
          <g className={flashSlot === 'visor' ? 'animate-pulse' : ''}>
            <path
              d="M161 36 Q186 29 211 36 L208 49 Q186 53 164 49 Z"
              fill="url(#visor-lens)"
              stroke="#061511"
              strokeWidth="2.8"
            />
            <path
              d="M168 38 Q186 34 203 38"
              fill="none"
              stroke="#ffffff"
              strokeWidth="2.2"
              strokeLinecap="round"
              opacity="0.85"
            />
            <rect x="157" y="37" width="6" height="9" rx="2" fill={rig.visor.secondary} stroke="#061511" strokeWidth="2" />
            <rect x="209" y="37" width="6" height="9" rx="2" fill={rig.visor.secondary} stroke="#061511" strokeWidth="2" />
          </g>
        )}

        {/* 2. Equipped MANTLE — armored shoulder pauldrons & collar trim */}
        {rig.mantle && (
          <g className={flashSlot === 'mantle' ? 'animate-pulse' : ''}>
            {/* Left shoulder pauldron */}
            <path
              d="M134 102 Q144 82 168 88 L161 114 Q142 116 134 102 Z"
              fill={rig.mantle.primary}
              stroke="#061511"
              strokeWidth="3"
            />
            {/* Right shoulder pauldron */}
            <path
              d="M214 86 Q248 80 264 106 L248 122 Q226 114 214 86 Z"
              fill={rig.mantle.primary}
              stroke="#061511"
              strokeWidth="3"
            />
            <path d="M224 94 L254 106" stroke={rig.mantle.secondary} strokeWidth="3.5" strokeLinecap="round" />
            <path d="M140 99 L160 95" stroke={rig.mantle.secondary} strokeWidth="3" strokeLinecap="round" />
          </g>
        )}

        {/* 3. Equipped TOOL — energized Solar Gauntlet overlay + plasma arc on left forearm */}
        {rig.tool && (
          <g className={flashSlot === 'tool' ? 'animate-pulse' : ''}>
            <path
              d="M258 194 L286 198 L272 264 L244 256 Z"
              fill="url(#gauntlet-glow)"
              stroke="#061511"
              strokeWidth="3"
              opacity="0.86"
            />
            <polygon
              points="268,214 277,226 264,242 256,228"
              fill="#ffffff"
              opacity="0.92"
            />
            {/* Swirling gauntlet energy arc */}
            <path
              d="M236 276 Q268 296 296 254 Q306 218 282 186"
              fill="none"
              stroke={rig.tool.primary}
              strokeWidth={rig.toolTier >= 3 ? '4.5' : '3'}
              strokeLinecap="round"
              opacity="0.9"
            />
          </g>
        )}

        {/* 4. Equipped EMBLEM — radiant chest crest badge */}
        {rig.emblem && (
          <g transform="translate(202, 128)" className={flashSlot === 'emblem' ? 'animate-pulse' : ''}>
            <polygon
              points="0,-12 11,0 0,12 -11,0"
              fill={rig.emblem.primary}
              stroke="#061511"
              strokeWidth="2.4"
            />
            <circle cx="0" cy="0" r="4" fill="#ffffff" />
          </g>
        )}
      </svg>
    </div>
  );
}
