import type { LocalizedText } from '../i18n/translations';
import type { MapId } from '../data/maps';
import type { LawId } from '../data/laws';
import type { WeaponId } from '../data/weapons';
import type { PassiveId } from '../data/passives';
import type { CosmeticId } from '../data/cosmetics';
import type { AllyTypeId } from '../data/allies';
import type { MetaUpgradeId } from '../data/metaUpgrades';
import type { MedalId } from '../data/medals';
import type { PactId } from '../data/pacts';
import type { RelicId } from '../data/relics';
import type { DailyTwistId } from '../data/dailyChallenge';
import type { ArenaGearPerks, EquippedGearMap } from '../data/gear';
import type { Lang } from '../i18n/translations';

export type PopUpEventKind = 'feira' | 'escolta' | 'fake_news';

export interface RelicChoiceOption {
  relicId: RelicId;
  cost: number;
}

export interface RelicModalPayload {
  options: RelicChoiceOption[];
  gratitude: number;
}

export interface ActiveEventHudState {
  kind: PopUpEventKind;
  secLeft: number;
  hp?: number;
  maxHp?: number;
  progress?: number;
  escorting?: boolean;
}

export interface HudAlert {
  id: number;
  icon: string;
  /** Full banner text. */
  text: string;
  /** 2-4 word headline for the compact pill. */
  short: string;
}

export interface ShopCosts {
  healCost: number;
  allyCost: number;
  lawCost: number;
  mutiraoCost: number;
  canPassMoreLaws: boolean;
  maxAlliesReached: boolean;
  healUseful: boolean;
  /** True when the Daily Challenge `no_heal` twist disables the Heal skill. */
  healDisabled?: boolean;
  mutiraoReady: boolean;
  mutiraoCooldownRatio: number;
}

export interface BossHudState {
  name: LocalizedText;
  subtitle: LocalizedText | null;
  hp: number;
  maxHp: number;
  /** Seconds left on the arena lock, or null when the player is free to move. */
  lockSecLeft: number | null;
}

export interface ActiveFixState {
  action: LocalizedText;
  progress: number;
}

export type DistrictId = 'nw' | 'ne' | 'sw' | 'se';

export interface DistrictHudState {
  id: DistrictId;
  name: LocalizedText;
  short: LocalizedText;
  fixed: number;
  target: number;
  completed: boolean;
}

export interface AutoUpgradeToast {
  /** Weapon emblem to show, or null for a passive (then `passiveId` / `icon` is used). */
  weaponId: WeaponId | null;
  passiveId?: PassiveId | null;
  icon?: string;
  label: LocalizedText;
}

export interface RadarPoint {
  nx: number;
  ny: number;
  kind: 'hotspot' | 'boss' | 'camp' | 'zone' | 'zone_ours' | 'zone_lobby' | 'event' | 'chest' | 'exit';
}

export interface RadarState {
  playerNx: number;
  playerNy: number;
  points: RadarPoint[];
}

export interface DefeatOverlay {
  titlePt: string;
  titleEn: string;
  reasonPt: string;
  reasonEn: string;
}

export interface RevivePromptPayload {
  cause: 'hp' | 'votes' | 'forest';
  titlePt: string;
  titleEn: string;
  reasonPt: string;
  reasonEn: string;
  revivesLeft: number;
}

export interface HudSnapshot {
  /** The map's main meter: its name and icon ("Solarpunk" sun, or Map 3's "Floresta em pé"). */
  meter: { label: LocalizedText; icon: 'sun' | 'forest' | 'votes' };
  hp: number;
  maxHp: number;
  shieldSec: number;
  xp: number;
  xpToNext: number;
  level: number;
  gratitude: number;
  solarpunkPct: number;
  score: number;
  timeSurvivedSec: number;
  enemiesDefeated: number;
  problemsFixed: number;
  alliesCount: number;
  maxAllies: number;
  maxPassives: number;
  activeAllies: AllyTypeId[];
  dashCooldownRatio: number;
  weapons: Partial<Record<WeaponId, number>>;
  passives: Partial<Record<PassiveId, number>>;
  evolvedWeapons: WeaponId[];
  lawsPassed: LawId[];
  shop: ShopCosts;
  boss: BossHudState | null;
  activeFix: ActiveFixState | null;
  bannerText: string | null;
  vignetteText: string | null;
  /** Live alerts for compact mode (newest last, at most 2). */
  alerts: HudAlert[];
  /** Every story line shown this run (newest last), for the pause-menu News list. */
  news: string[];
  mapId: MapId;
  cityName: string;
  radar: RadarState;
  districts: DistrictHudState[];
  currentDistrictId: DistrictId;
  phase: 1 | 2 | 3;
  /** "O povo te levanta": earned by liberating the 2nd district; auto-revives once. */
  reviveToken: 'locked' | 'ready' | 'used';
  /** One-time contextual hint (first hotspot, chest, law, aim line, revive). */
  hintText: string | null;
  /** Prorrogação countdown and banked bonus; null outside overtime. */
  overtime: { secLeft: number; bank: number } | null;
  autoUpgrade: boolean;
  autoUpgradeToast: AutoUpgradeToast | null;
  /** Civic & OLÉ! combo multiplier (1, 1.25, 1.5, 1.75, 2) + animation trigger. */
  comboMult: number;
  comboSeq: number;
  comboDir: 'up' | 'down' | null;
  /** Direction (radians from viewport center) to an active off-screen boss; null when no boss or boss is on-screen. */
  bossEdge: { angle: number } | null;
  /** Direction (radians from viewport center) to an active off-screen pop-up event (Feira / Escolta). */
  eventEdge: { angle: number; kind: 'feira' | 'escolta' } | null;
  /** Direction (radians from viewport center) to the opened Northern Exit Sanctuary after defeating the final boss. */
  exitEdge?: { angle: number } | null;
  /** True once the final boss is defeated and the Northern Exit Sanctuary is open for free treasure collection. */
  exitSanctuaryOpen?: boolean;
  /** Active mid-run pop-up event state (countdown, cart HP/progress, Fake News bonus chip). */
  activeEvent: ActiveEventHudState | null;
  /** Relics purchased at Feira Livre stalls during this run (shown in Pause). */
  ownedRelics: RelicId[];
  /** Total laws passable on the current run (global + this map's + owned reward-weapon laws). */
  maxLawsInRun: number;
  /** Active hard-mode pacts for this run (v6.4). */
  activePacts: PactId[];
  /** Daily Challenge state when playing Desafio do Dia (v6.6). */
  daily?: {
    dayKey: string;
    secLeft: number;
    twists: DailyTwistId[];
    isPractice: boolean;
  } | null;
  /** Dramatic 1.2s slow-mo defeat callout shown before GameOverModal opens. */
  defeatOverlay?: DefeatOverlay | null;
  /** Interactive Revive prompt when falling with a ready Revive token. */
  revivePrompt?: RevivePromptPayload | null;
}

export interface WeaponChoiceOption {
  weaponId: WeaponId;
  nextLevel: number;
  isNew: boolean;
  willEvolve?: boolean;
}

export interface PassiveChoiceOption {
  passiveId: PassiveId;
  nextLevel: number;
  isNew: boolean;
  /** Owned Lv.5 weapons that will immediately evolve if this passive is picked. */
  completesEvolutions?: WeaponId[];
}

export interface ChoiceModalPayload {
  kind: 'weapon' | 'law';
  weaponOptions?: WeaponChoiceOption[];
  passiveOptions?: PassiveChoiceOption[];
  lawOptions?: LawId[];
  /** Owned Lv.5 weapons that will immediately evolve if the corresponding law is passed. */
  lawCompletesEvolutions?: Partial<Record<LawId, WeaponId[]>>;
  rerollCost: number;
  /** True when the Tier-2 Free Reroll perk covers this level-up reroll (cost = 0). */
  isFreeReroll?: boolean;
  canReroll: boolean;
  gratitude: number;
}

export interface RunSummary {
  mapId: MapId;
  score: number;
  timeSurvivedSec: number;
  solarpunkPct: number;
  lawsPassed: LawId[];
  problemsFixed: number;
  enemiesDefeated: number;
  gratitudeEarned: number;
  metaGratitudeAwarded: number;
  reachedSolarpunk100: boolean;
  isVictoryEnd: boolean;
  causeOfDeathPt: string;
  causeOfDeathEn: string;
  citySlug: string;
  cityName: string;
  /** Owned weapons with their share of total damage, best first ("Seu arsenal"). */
  arsenal: ArsenalEntry[];
  /** Damage dealt by allies, as a % of the total. */
  allyDamagePct: number;
  /** Prorrogação: points banked in overtime (0 if not played). */
  overtimeBank: number;
  /** Active hard-mode pacts in this run (v6.4). */
  activePacts: PactId[];
  /** Starting weapon used in this run (v6.4). */
  startingWeapon: WeaponId;
  /** Whether the auto-revive was consumed during this run (v6.4). */
  reviveUsed: boolean;
  /** Whether Mandato Livre (endless) was active for this run (v6.4). */
  freeMandate: boolean;
  /** Total laws available in this run's pool (v6.5). */
  maxLawsInRun?: number;
  /** True when this run was played in Daily Challenge mode (v6.6). */
  isDaily?: boolean;
  /** YYYY-MM-DD (America/Sao_Paulo) key of the Daily Challenge. */
  dailyDayKey?: string;
  /** Twists active in this Daily Challenge run. */
  dailyTwists?: DailyTwistId[];
  /** True when the Daily run finished cleanly at the 5:00 timer (not death). */
  dailyFinishedByTime?: boolean;
  /** True when the player had already completed an official Daily attempt earlier today. */
  dailyIsPractice?: boolean;
  /** Number of bosses defeated during this Arena run. */
  bossesDefeated?: number;
  /** Solar Shards earned from Arena boss kills & completion (shared with ARPG Gear upgrades). */
  shardsEarned?: number;
  /** New Gear item IDs dropped during this Arena run. */
  lootedGearIds?: string[];
}

export interface ArsenalEntry {
  weaponId: WeaponId;
  level: number;
  evolved: boolean;
  damage: number;
  pct: number;
}

export interface StartRunConfig {
  /** Which map of the mandate ladder (see src/data/maps.ts). */
  mapId: MapId;
  /** Maps already cleared (unlocks allies across maps). */
  clearedMaps: MapId[];
  cosmetic: CosmeticId;
  lang: Lang;
  citySlug: string;
  cityName: string;
  citySeed: number;
  reduceShake: boolean;
  autoUpgrade: boolean;
  metaLevels: Record<MetaUpgradeId, number>;
  /** Mandato Livre: no victory screen; the run keeps escalating until you fall. */
  freeMandate?: boolean;
  /** Starting weapon chosen on the Title Screen (default: solar_pulse). */
  startingWeapon?: WeaponId;
  /** Hard-mode pacts enabled for this run (only valid on cleared maps, v6.4). */
  activePacts?: PactId[];
  /** Medal IDs already earned before this run so in-run detection won't re-toast them. */
  earnedMedals?: MedalId[];
  /** Bounded perks carried over from equipped gear (zeroed in Daily Challenge). */
  gearPerks?: ArenaGearPerks;
  /** Currently equipped gear slots (renders cape/visor on Gabriel in Arena). */
  equippedGear?: EquippedGearMap;
  /** Daily Challenge config (v6.6): fixed 5:00 run, baseline meta (no Civic Hub perks), no pacts. */
  daily?: {
    dayKey: string;
    seed: number;
    twists: DailyTwistId[];
    durationSec: number;
    isPractice: boolean;
  };
}
