import type {
  ChoiceModalPayload,
  HudSnapshot,
  RelicModalPayload,
  RunSummary,
  StartRunConfig,
} from './types';
import type { LawId } from '../data/laws';
import type { WeaponId } from '../data/weapons';
import type { PassiveId } from '../data/passives';
import type { CosmeticId } from '../data/cosmetics';
import type { MedalId } from '../data/medals';
import type { RelicId } from '../data/relics';
import type { Lang } from '../i18n/translations';

type EventMap = {
  // Phaser -> React
  'hud:update': HudSnapshot;
  'modal:choice': ChoiceModalPayload | null;
  'modal:relic': RelicModalPayload | null;
  'modal:victory': RunSummary;
  'run:gameover': RunSummary;
  'scene:ready': void;
  'medal:earned': { id: MedalId; mapOrder: number };

  // React -> Phaser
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
  'cmd:set_lang': Lang;
  'cmd:set_reduce_shake': boolean;
  'cmd:set_auto_upgrade': boolean;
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
