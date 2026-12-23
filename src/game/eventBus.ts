import type { ChoiceModalPayload, HudSnapshot, RelicModalPayload, RunSummary, StartRunConfig } from './types';
import type { LawId } from '../data/laws';
import type { WeaponId } from '../data/weapons';
import type { PassiveId } from '../data/passives';
import type { CosmeticId } from '../data/cosmetics';
import type { MedalId } from '../data/medals';
import type { RelicId } from '../data/relics';
import type { Lang } from '../i18n/translations';
import type {
  ExpeditionBlessingModalPayload,
  ExpeditionHudSnapshot,
  ExpeditionSkillId,
  ExpeditionSummary,
  GameMode,
  StartExpeditionConfig,
} from './expedition/types';
import type { ExpeditionBlessingId } from '../data/expeditionBlessings';
import type { AllocatedTalentsMap } from '../data/expeditionTalents';
import type { ArenaGearPerks, EquippedGearMap, OwnedGearItem } from '../data/gear';
import type { MapId } from '../data/maps';

type EventMap = {
  // Phaser -> React (Shared & Arena)
  'hud:update': HudSnapshot;
  'modal:choice': ChoiceModalPayload | null;
  'modal:relic': RelicModalPayload | null;
  'modal:victory': RunSummary;
  'run:gameover': RunSummary;
  'scene:ready': void;
  'mode:ready': GameMode;
  'medal:earned': { id: MedalId; mapOrder: number };
  'arena:boss_loot': { mapId: MapId; isFinalBoss: boolean };
  'ui:toggle_pause': void;
  'ui:toggle_map': void;

  // Phaser -> React (Expedition Act I)
  'exp:hud': ExpeditionHudSnapshot;
  'exp:complete': ExpeditionSummary;
  'exp:defeat': ExpeditionSummary;
  'exp:loot_picked': { gearId: string | null; shards: number; gratitude: number };
  'exp:modal_blessing': ExpeditionBlessingModalPayload | null;
  'exp:chapter_ready': void;

  // React -> Phaser (Arena Act II)
  'cmd:start': StartRunConfig;
  'cmd:pause': boolean;
  'cmd:dash': void;
  'cmd:buy_heal': void;
  'cmd:buy_ally': void;
  'cmd:open_law_shop': void;
  'cmd:trigger_mutirao': void;
  'cmd:reroll_choice': void;
  'cmd:pick_weapon': WeaponId;
  'cmd:pick_passive': PassiveId;
  'cmd:pick_law': LawId;
  'cmd:pick_relic': RelicId;
  'cmd:close_relic_modal': void;
  'cmd:continue_endless': void;
  'cmd:finish_victory': void;
  'cmd:set_cosmetic': CosmeticId;
  /** Player's world-zoom multiplier (0.8–1.4) from Settings. */
  'cmd:set_world_zoom': number;
  'cmd:set_lang': Lang;
  'cmd:set_reduce_shake': boolean;
  'cmd:set_auto_upgrade': boolean;
  'cmd:gear_updated': { equippedGear: EquippedGearMap; gearPerks: ArenaGearPerks };
  'cmd:confirm_revive': void;
  'cmd:decline_revive': void;

  // React -> Phaser (Expedition Act I)
  'exp:cmd_start': StartExpeditionConfig;
  'exp:cmd_pause': boolean;
  'exp:cmd_dash': void;
  'exp:cmd_heal': void;
  'exp:cmd_skill': ExpeditionSkillId;
  'exp:cmd_ultimate': void;
  'exp:cmd_retry_checkpoint': void;
  'exp:cmd_abort': void;
  'exp:cmd_gear_updated': { equippedGear: EquippedGearMap; ownedGear: OwnedGearItem[] };
  'exp:cmd_talents_updated': { allocatedTalents: AllocatedTalentsMap };
  'exp:cmd_pick_blessing': ExpeditionBlessingId;
};

type Listener<T> = (payload: T) => void;

class TypedEventBus {
  private listeners: { [K in keyof EventMap]?: Set<Listener<EventMap[K]>> } = {};

  on<K extends keyof EventMap>(event: K, fn: Listener<EventMap[K]>): () => void {
    if (!this.listeners[event]) {
      this.listeners[event] = new Set() as never;
    }
    this.listeners[event]!.add(fn);
    return () => {
      this.listeners[event]?.delete(fn);
    };
  }

  emit<K extends keyof EventMap>(event: K, ...args: EventMap[K] extends void ? [] : [EventMap[K]]): void {
    const set = this.listeners[event];
    if (!set) return;
    const payload = args[0] as EventMap[K];
    for (const fn of set) {
      fn(payload);
    }
  }
}

export const gameBus = new TypedEventBus();
