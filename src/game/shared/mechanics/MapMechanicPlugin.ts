/**
 * Pluggable MapMechanicPlugin contract & registry.
 * Allows both Arena (Act II) and Expedition (Act I) biome hazards/mechanics to run through a uniform lifecycle
 * instead of scattered `if (mapDef.hazard === ...)` branches across scene systems.
 */

export type MechanicId =
  'flood' | 'fire' | 'vote' | 'wind_pad' | 'tidal_water' | 'ember_vent' | 'laser_pillar' | (string & {});

export interface MoveModifiers {
  speedMult?: number;
  forceX?: number;
  forceY?: number;
}

export type GameplayEvent =
  | { type: 'districtFixed'; districtId: string; x: number; y: number }
  | { type: 'enemyDied'; x: number; y: number; isBoss: boolean }
  | { type: 'ole'; x: number; y: number }
  | { type: 'lawPassed'; lawId: string }
  | { type: 'reset' };

export interface MechanicHudState {
  id: MechanicId;
  label?: string;
  valuePct?: number;
  danger?: boolean;
}

export interface MechanicContext {
  mapId: string;
  /** Optional scene-provided host bridge (typed per scene consumer). */
  host?: unknown;
}

export interface MapMechanicPlugin<S = unknown> {
  readonly id: MechanicId;
  create(ctx: MechanicContext): S;
  update(state: S, dtSec: number): void;
  modifyMove?(state: S, x: number, y: number, isPlayer: boolean): MoveModifiers;
  onEvent?(state: S, event: GameplayEvent): void;
  hud?(state: S): MechanicHudState | null;
  applyLaw?(state: S, mods: Record<string, number>): void;
  destroy(state: S): void;
}

export interface ActiveMechanicInstance<S = unknown> {
  plugin: MapMechanicPlugin<S>;
  state: S;
}

/**
 * Registry mapping `MechanicId` -> plugin factory. New biome mechanics (Maps 5-8) register here
 * without editing ArenaScene or ExpeditionScene update loops.
 */
// Plugins carry different private state types; the registry stores them side by side, and `unknown` would
// reject them (state appears in parameter position, so MapMechanicPlugin<S> is not assignable to <unknown>).
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- heterogeneous plugin state, see above
type AnyMechanicPlugin = MapMechanicPlugin<any>;

export class MechanicRegistry {
  private readonly plugins = new Map<MechanicId, AnyMechanicPlugin>();

  register<S>(plugin: MapMechanicPlugin<S>): void {
    this.plugins.set(plugin.id, plugin);
  }

  has(id: MechanicId): boolean {
    return this.plugins.has(id);
  }

  get(id: MechanicId): AnyMechanicPlugin | undefined {
    return this.plugins.get(id);
  }

  listIds(): MechanicId[] {
    return [...this.plugins.keys()];
  }

  /** Instantiates a set of registered plugins for a run. Unknown IDs are skipped safely. */
  mount(ids: readonly MechanicId[], ctx: MechanicContext): ActiveMechanicInstance[] {
    const active: ActiveMechanicInstance[] = [];
    for (const id of ids) {
      const plugin = this.plugins.get(id);
      if (!plugin) continue;
      active.push({ plugin, state: plugin.create(ctx) });
    }
    return active;
  }

  /** Destroys all active mechanic instances cleanly on run reset or scene shutdown. */
  unmountAll(instances: ActiveMechanicInstance[]): void {
    for (const inst of instances) {
      inst.plugin.destroy(inst.state);
    }
    instances.length = 0;
  }
}

export const sharedMechanicRegistry = new MechanicRegistry();
