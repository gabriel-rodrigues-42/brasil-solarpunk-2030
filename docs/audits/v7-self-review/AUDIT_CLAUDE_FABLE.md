# v7 Self-Review: Engineering, Physics, Combat and Hybrid 2× Plan

**Scope:** live telemetry, physics and controls, combat/AI/balance, architecture, and the engineering plan for the hybrid 2× expansion.
**Out of scope:** visuals, animation, VFX/audio, HUD layout and the creative direction of Maps 5–8, which the Gemini 4 Carbon half covers. Names for Maps 5–8 here are placeholders.
**Build audited:** `main` at `bebfe38`, dev server on `:5173`, 2026-12-16. No game source was changed.

---

## 1. Summary

1. **P0: the second Arena entry in a page session crashes to an empty screen.** The normal campaign path hits it: chapter 1 Act II, chapter 2 Act I, chapter 2 Act II. I reproduced it using only UI buttons (§3.1). Fix this before anything else.
2. **Act I is far too short and too safe.** A bot clears each chapter in 64–76 s of game time, against a "~4–5 min" design comment. A bot that never used a skill, dash or flask still cleared Goiânia without dying. The Goiânia boss lasted 4.3 s.
3. **Controls drop input.** Dash and skills pressed 120 ms before cooldown ended fired 0 times out of 6 each. There is no buffer, no gamepad support and no mouse-aimed dash, and any mouse click grabs the touch joystick.
4. **Collision pins the player.** Running head-on into a landmark cost 1.84 s of a 2.2 s input. Pushout never slides.
5. **The maps cannot simply be enlarged.** World-sized ground textures are already 46 MB of Act I's 68 MB of textures and 48 MB of Arena's 70 MB. They roughly double at the target size and exceed common mobile texture limits.
6. **CPU is not the bottleneck.** With 200 Arena enemies, the scene update took 1.0 ms median. Spend the performance work on texture memory, asset unloading and allocation, not on rewriting simulation loops.
7. **4→8 maps needs a registry first.** Map ids are string literals in 29 files, districts are fixed at four quadrants, and expedition tiers are a fixed 4-tuple.

### Scorecard

Scores are my judgement, based on the evidence below. Each target is at least 1.5× the current score.

| Area | Current | Target | Main reason for the current score | What earns the target |
|---|---:|---:|---|---|
| Physics & Collision | 4.5 | 8.0 | Good acceleration and knockback basics; head-on pinning, no slide, cover blocks nothing | Shared motor with slide, real cover, player knockback, destructibles in both acts |
| Controls & Input Feel | 4.5 | 8.5 | One-thumb play works; no buffer, no gamepad, the acts feel different | One input layer, 130 ms buffer, dash-cancel, mouse aim, gamepad |
| Combat & AI Depth | 5.0 | 8.0 | OLÉ, telegraphs and 12 bosses are a strong base; bosses die in seconds and share patterns | Stagger, boss scripts, squad AI, 3-hit combo |
| Map Scale & Exploration | 4.0 | 8.0 | Act I is one corridor with four terraces; Arena has four equal quadrants | Sector graph, side clearings, shortcuts, 6+ districts |
| Progression & Synergy | 5.5 | 8.5 | Many systems exist; Act I → II perks are small and nothing flows back | Sets, affixes, two-way carryover, build-defining blessings |
| Architecture & Performance | 5.0 | 8.5 | Fast bundle, cheap updates, few draw calls; P0 crash, leaks, god-scenes | Map plugins, run-state reset, texture budget, real tests |
| **Average** | **4.75** | **8.25** | | **+74%** |

---

## 2. Corrections to the brief

Several starting assumptions do not match the code. Planning on them would waste work.

| Assumption | What the code does |
|---|---|
| Movement is instant velocity | Both acts ease velocity exponentially: Act I 16/s up and 13/s down (`src/game/scenes/ExpeditionScene.ts:1181`), Arena 14/11 (`src/game/arena/systems/PlayerSystem.ts:219-222`). Tune and share this; do not invent it. |
| Arena needs a spatial hash | It has a 64 px one for separation (`src/game/arena/systems/EnemySystem.ts:443-498`). It is just not reused for projectiles or targeting. |
| Arena needs knockback and bounce | It has decaying knockback with building ricochet (`EnemySystem.ts:680-717`). Act I has knockback without bounce (`src/game/expedition/systems/EncounterSystem.ts:359-361`). |
| Arena needs destructible props | It has up to 24 barricades that dashing smashes (`src/game/arena/systems/WorldSystem.ts:82-104, 197-223`). **Act I** has none. |
| Desktop has no mouse aim | Act I has an undocumented version for keyboard skills 1–3. It switches off after 4.5 s without mouse movement (`ExpeditionScene.ts:684-690`). |
| Phaser physics is in use | Arcade is configured (`src/game/createGame.ts:65-70`) but never called. All collision is hand-written. |

**Recommendation:** keep the hand-written physics. Extract it into one shared, tested motor instead of moving to Arcade or Matter. It costs almost nothing today, and circle colliders suit this game.

---

## 3. Live telemetry

### 3.1 P0: Arena re-entry crash

**Steps (UI buttons only):** Arena → Play → pause → Back to Title → Expedition → Play → pause → Back to Title → Arena → Play.

**Result:** `TypeError: Cannot read properties of null (reading 'setSize')`. No scene is active, the world is blank, and the HUD shows frozen values from the old run.

**Cause:** Phaser reuses the scene instance. `create()` calls `updateCameraZoom()` (`src/game/scenes/ArenaScene.ts:350`), which calls `this.oleFlashRect?.setSize(...)` (`:459`). On re-entry that field still points to the rectangle destroyed with the previous session, so `?.` does not help. The new rectangle is only made at `:418`.

**Who hits it:** anyone who enters Arena, then an Expedition, then Arena again without reloading. "Next map" after a first Arena clear leads there. A reload recovers, and profile progress is saved separately.

**Why CI missed it:** the smoke test runs one 30 s Arena session on Map 1 and never changes mode.

**Fix:** clear the reference in `shutdown()` and create the rectangle before the first zoom update. The lasting fix is a `RunState` object rebuilt on every `create()` (§6.2).

Evidence: `fable-shots/arena-reentry-crash/` (`arena_reentry.json`, `step3_arena.jpg`).

### 3.2 Re-entry leaks

To measure past the crash, I cleared the stale reference in page memory only, then cycled Arena through all four maps.

| After entering Arena on | `resize` listeners | Petal objects | Textures (MB) | Texture keys |
|---|---:|---:|---:|---:|
| goiania | 6 | 28 | 69.7 | 67 |
| river | 7 | 56 | 78.3 | 92 |
| fire | 8 | 84 | 87.5 | 117 |
| congress | 9 | 112 | 96.7 | 143 |

- The anonymous resize handler (`ArenaScene.ts:351`) is never removed in `shutdown()` (`:540-544`).
- `petals` is appended to in `create()` (`:428-446`) and never reset, so later runs also update destroyed sprites.
- Nothing calls `textures.remove`. Each map adds about 9 MB, so eight maps would add about 36 MB more on top of the current 97 MB.

### 3.3 Arena kite run (goiania, seed 1, 120 s)

0 errors, 0 deaths, 60–61 fps on the Canvas renderer.

| Metric | Value |
|---|---|
| Kills at 30 / 60 / 75 / 120 s | 41 / 125 / 178 / 356 |
| Enemies alive | 24–33 (cap is 95) |
| Lowest HP in the 15 s samples | 122 of 130 |
| Stage 1 boss | spawned 79 s, dead 85 s; its arena lock lasts 15 s |
| First evolution | 104 s |
| Damage share | Solar Pulse 44%, Transparency Beam 26%, allies 16%, others 14% |

**Reading:** the first two minutes put no pressure on a kiting player, and the first boss dies before its arena matters. One seed on one map is a signal, not a balance verdict.

### 3.4 Act I runs

The bot reacts almost perfectly, so human times will be longer. Hero level was set by hand for maps 2–4, with starter gear.

| Run | Hero Lv | Clear | Boss fight | Hits / damage | OLÉs | Deaths | Stuck |
|---|---:|---:|---:|---|---:|---:|---:|
| goiania | 1 | 63.6 s | 4.3 s | 1 / 26 | 5 | 0 | 0 |
| river | 7 | 75.9 s | 4.2 s | 0 / 0 | 7 | 0 | 0 |
| fire | 11 | 72.7 s | 4.2 s | 2 / 22 | 6 | 0 | 0 |
| congress | 14 | 74.9 s | 5.6 s | 6 / 47 | 6 | 0 | 0 |
| **goiania, movement and auto-attack only** | 1 | 101.6 s | 12.1 s | 11 / 172 | 0 | 0 | 0 |
| goiania, Canvas, 4× CPU throttle | 1 | 73.4 s | 3.5 s | 2 / – | 4 | 0 | 0 |

Boss time runs from first engagement to the end of the run. There were no game errors in any run.

- **Skills, dash and flask are optional at level 1.** That is the main depth problem in Act I.
- **Loot repeats.** One goiania clear dropped 11 gear items, only 5 of them different.
- **Death costs nothing.** With the boss at 264 of 1320 HP, dying and retrying gave full HP and 3 flasks, and the boss stayed at 264 (`ExpeditionScene.ts:894`; `fable-shots/act1-death-retry.json`). Any boss can be worn down by dying.

### 3.5 Performance

**No claim about real-device frame rate is possible from this machine.** It has no GPU, so WebGL ran in software, and some runs shared the CPU. The CPU cost of game code and the draw counts are useful; the frame times are not.

| Scene update CPU | p50 | p95 |
|---|---:|---:|
| Act I, four normal WebGL runs | 0.3–0.4 ms | 1.1–2.0 ms |
| Act I, Canvas, 4× CPU throttle | 0.8 ms | 2.8 ms |
| Arena, 40 enemies | 0.7 ms | 5.6 ms |
| Arena, 95 enemies (current cap) | 0.8 ms | 8.4 ms |
| Arena, 200 enemies | 1.0 ms | 6.9 ms |

- **Draw calls are excellent:** 9–14 in Act I and 3–6 in Arena.
- The Arena p95 is far above its median and does not grow with enemy count. That points to bursts (spawning, allocation, garbage collection), not per-enemy cost. Pooling is the likely fix, to be confirmed with a profiler.
- **The project's playtest harness never tests WebGL on this Chrome.** `scripts/playtest/run.sh` lacks `--use-angle=swiftshader --enable-unsafe-swiftshader`, so Phaser falls back to Canvas. Its "60 fps" says nothing about GPU cost.

---

## 4. Physics, collision and controls

### 4.1 Measured feel (Act I)

| Measure | Result | Target |
|---|---:|---:|
| Time to 90% speed | 212 ms | 90–120 ms |
| Stop to 10% speed | 188–287 ms | 90–130 ms |
| Dash distance | 112 px (123 nominal) | 135–150 px |
| Dash pressed 120 ms early | **0 of 6 fired** | 6 of 6 |
| Skill pressed 120 ms early | **0 of 6 fired** | 6 of 6 |
| Head-on obstacle, 0 px offset | **1837 ms pinned** | ≤ 150 ms |
| Head-on obstacle, 4 px offset | 322 ms pinned | ≤ 100 ms |
| Head-on obstacle, 12 px offset | 30 ms pinned | ≤ 50 ms |
| Reversing away from a wall | 37–50 ms | keep |

### 4.2 Physics findings

| # | Sev. | Finding | Where | Fix |
|---|---|---|---|---|
| P1 | High | Pushout is one radial pass. It moves the hero but keeps velocity, so head-on contact cancels all progress | `ExpeditionScene.ts:1212-1230`; `PlayerSystem.ts:241-255` | Project velocity onto the tangent; add a nudge when input is near-perpendicular |
| P2 | High | Act I shots, cones and rings ignore solid props. A hit landed through cover for 10 HP in both tests | `EncounterSystem.ts:402-424, 634-658` | Segment-vs-circle test against `blocksShots` colliders; let AoE opt out |
| P3 | Med | Arena bullets also pass through buildings | `src/game/arena/systems/ProjectileSystem.ts:121-187` | Same test, through the static grid |
| P4 | Med | Hits never push the player, except one river boss wave | `BossSignatureSystem.ts:209-212` | Impulse of 120–260 px/s by hit class, limited during i-frames |
| P5 | Med | The Act I disinfo bot "lunge" teleports up to 140 px in one frame | `EncounterSystem.ts:609-612` | 160–200 ms swept charge that stops at walls |
| P6 | Med | Terrace clamp leaves velocity at full speed into the wall | `src/game/expedition/systems/TerrainSystem.ts:372-377` | Zero the blocked axis |
| P7 | Med | Arena spawns are clamped to world bounds, so enemies can appear on screen near an edge | `EnemySystem.ts:31-36` | Re-roll the angle until off-camera |
| P8 | Low | Effects and camera damping use fixed per-frame factors, so they change on 90/120 Hz screens | `src/game/shared/fxPool.ts:134, 149-150` | `1 - exp(-k·dt)` |
| P9 | Low | Act I separation compares every pair of enemies | `EncounterSystem.ts:516-540` | Fine at today's counts; use the shared grid before enlarging |

### 4.3 Control findings

| # | Sev. | Finding | Where | Fix |
|---|---|---|---|---|
| C1 | High | Early presses are discarded | `ExpeditionScene.ts:603-605`; `PlayerSystem.ts:14-16`; `src/game/expedition/systems/CombatSystem.ts:152` | 130 ms action buffer |
| C2 | High | Left or right mouse click grabs the floating joystick. A click moved the hero about 143 px | `src/game/shared/joystick.ts:51-60`; `ArenaScene.ts:573-580` | Joystick only for `pointerType === 'touch'` |
| C3 | High | No gamepad support | whole of `src/` | Add as an input source |
| C4 | Med | The acts use different joysticks. At 430×932 @1.5, full tilt is about 40 CSS px in Act I and 60 in Arena | `joystick.ts:72`; `ArenaScene.ts:573-634` | One controller, radius in CSS px |
| C5 | Med | The Arena ring does not match the input radius; the knob reaches the rim at about 78% tilt | `ArenaScene.ts:618` | Draw from the same radius |
| C6 | Med | The joystick origin never follows the thumb, so after an overshoot a reversal must travel all the way back | `joystick.ts:56, 68-75` | Drag the origin once past the radius |
| C7 | Med | Dash only follows the last movement direction | `ExpeditionScene.ts:611-612` | Stick first, then optional mouse aim, then facing |
| C8 | Med | Nothing can be cancelled into anything | both acts | Dash cancels skill recovery; skills queue from a dash |
| C9 | Low | The Controls tab lists only Arena keys, and there is no rebinding | `src/data/controls.ts` | Generate it from the binding table |

### 4.4 Shared motor and input layer

Both acts should consume the same two modules in `src/game/shared/`.

```ts
// input/InputIntent.ts: the only thing gameplay reads
interface InputIntent {
  move: { x: number; y: number; mag: number };          // deadzone and curve applied
  aim: { x: number; y: number; source: 'mouse' | 'stick' | 'move' } | null;
  device: 'touch' | 'keyboard' | 'gamepad';
}
interface ActionBuffer {
  press(a: ActionId, nowMs: number): void;
  /** Runs `tryFire` while the press is younger than windowMs; clears it on success. */
  consume(a: ActionId, nowMs: number, tryFire: () => boolean, windowMs?: number): void;
}

// physics/CharacterMotor.ts: pure, no Phaser imports, unit-testable
interface MotorTuning { maxSpeed: number; accel: number; brake: number; turnBoost: number }
interface Body { x: number; y: number; vx: number; vy: number; kx: number; ky: number; r: number }
function stepMotor(b: Body, i: InputIntent, t: MotorTuning, dt: number, w: StaticGrid): Contact[];
```

**Starting values to tune on a real phone**

| Parameter | Value |
|---|---|
| Accel / brake rate | 22/s and 24/s (t90 about 105 and 96 ms) |
| Turn boost when input opposes velocity | 1.6× |
| Joystick radius / deadzone | 56 CSS px / 8% |
| Response curve | `t^0.85` |
| Action buffer | 130 ms, cleared on pause, death and modals |
| Dash cancel window | from 60 ms into skill recovery |
| Knockback decay / cap | 9/s / 420 px/s |

**Slide rule:** up to 3 iterations. Push out along normal `n`, then `v -= min(0, v·n)·n`. If `input·n < -0.97`, steer along the tangent nearest the aim, and keep that side until contact ends so the hero does not jitter.

**Default bindings** (rebindable, the same in both acts where the action exists)

| Action | Keyboard and mouse | Gamepad |
|---|---|---|
| Move | WASD / arrows | Left stick |
| Aim (optional) | Mouse | Right stick |
| Dash | Space / Shift | A |
| Skills 1 / 2 / 3 | 1 / 2 / 3, or LMB / RMB / E with mouse aim on | X / Y / B |
| Heal | 4 / Q | LB |
| Pause | Esc / P | Start |

---

## 5. Combat, AI, progression and balance

### 5.1 What already works
OLÉ dodges with cooldown refunds, readable telegraphs, stun interrupting a charging telegraph, the lance exposing targets for +30% damage, civic fixes as an Arena objective, dual-route weapon evolutions, and one signature move per Arena boss. Build on these.

### 5.2 Findings

| # | Sev. | Finding | Where |
|---|---|---|---|
| B1 | High | Act I bosses have 1320–2480 HP against roughly 300 bot DPS | `src/data/expeditions.ts` |
| B2 | High | All four lieutenants share one cone / ring / fan rotation. Phase 2 only changes numbers | `EncounterSystem.ts:718-770, 363-369` |
| B3 | High | Dying keeps boss damage and refills everything | `ExpeditionScene.ts:894` |
| B4 | High | Every mob exists from the start and pulls by radius. No patrols, reinforcements, squads or leash | `EncounterSystem.ts:132` onward |
| B5 | Med | All 12 Arena bosses share charge / volley / summon every 2.1 s | `EnemySystem.ts:820-847` |
| B6 | Med | The Act I enforcer "frontal guard" is a flat ×0.72 from every side | `EncounterSystem.ts:342-343` |
| B7 | Med | The Arena shield always faces the player, so player shots cannot flank it | `ProjectileSystem.ts:147-157` |
| B8 | Med | Basic attack is one repeated hit, while blessing text mentions combos | `CombatSystem.ts:69-129`; `src/data/expeditionBlessings.ts:26-27` |
| B9 | Med | Only two blessing picks per run, from a pool of six | `ExpeditionScene.ts:1146-1148` |
| B10 | Low | "Solar bolts pierce targets" on Prismatic Lance adds only crit and damage; the lance already pierces | `expeditionBlessings.ts:37-38`; `CombatSystem.ts:206-208` |
| B11 | Med | Gear perks in Arena cap at +24 HP, +12% damage, −12% dash cooldown. No build-changing effects | `src/data/gear.ts:78-84` |
| B12 | Low | Laser pillars hurt only the player; ember vents hurt enemies too | `src/game/expedition/systems/BiomeHazardSystem.ts` |

### 5.3 Combat changes

**Stagger.** Every elite and boss gets a Pressure bar. Skills, OLÉs, wall slams and hazards fill it. Full means 2.5 s stunned and +40% damage taken. It rewards active play without simply adding HP.

**Boss scripts as data.** Each boss has an opener, two phase tables, one arena change at 60% and one desperation move. Never repeat a move twice in a row. Phase 2 must add at least one new move.

**Basic attack.** A three-hit chain of 80%, 90% and 150% damage, with a wider, heavier third hit. Dashing between hits keeps the chain. Auto-attack stays for mobile.

**Squads.** At most two enemies attack at once on normal and three on heroic; the rest reposition. Give each kind a job:

| Kind | Role | New behaviour |
|---|---|---|
| Lobbyist | Pressure | Flanks; flees to call help below 25% HP |
| Mercenary | Ranged | Moves to a clear sightline; cover breaks its aim |
| Disinfo bot | Disruptor | Swept charge; stunned if it hits a wall |
| Influencer | Support | Links one ally; breaking the link staggers both |
| Enforcer | Tank | Real 120° shield, 140°/s turn rate, in both acts |

**Fair failure.** Retrying resets the boss and living elites, keeps loot and opened shortcuts, and refills two of three flasks.

### 5.4 Balance targets

| Metric | Now | Target |
|---|---:|---:|
| Act I clear, bot | 64–76 s | 180–240 s |
| Act I first clear, human median | not measured | 6–8 min |
| Act I boss, bot | 4–6 s | 25–40 s |
| Movement-only bot at Lv1 | clears, 0 deaths | dies by tier 3 |
| Arena boss 1, bot | 6 s | 18–25 s |
| Largest weapon damage share at 120 s | 44% | ≤ 35% |
| Duplicate gear per clear | 6 of 11 | ≤ 2, rest become shards |

Reach boss times with about 2.5× HP plus stagger and real defensive moves, not HP alone.

### 5.5 Act I ↔ Act II synergy

- **I → II, scouting:** each side clearing finished in Act I gives one chosen boon in that map's Arena: a pre-placed ally, one law discount, or a revealed district.
- **I → II, set bonuses:** 2 pieces change Act I; 4 pieces add one capped Arena rule, such as "OLÉ drops a wind pad".
- **II → I, civic works:** restored districts permanently open a shortcut, vendor or camp upgrade in that map's Expedition.
- **II → I, laws:** the last law passed becomes a one-run blessing option.
- **Guardrail:** Daily Challenge keeps zeroing carryover. Total Arena power from Act I stays within about 20%.

---

## 6. Hybrid 2× engineering plan

### 6.1 Map scale

| | Now | Target | Area |
|---|---|---|---:|
| Act I | 1480×4400, 4 terraces in a line | 2400×6400, 6 sectors in a graph | 2.36× |
| Act II | 2520², 7×7 blocks, 4 districts | 3600², 10×10 blocks, 6 districts and 2 landmark arenas | 2.04× |
| Maps | 4 | 8 | 2× |

**Act I sector graph.** Replace the 4-tuple with data:

```ts
interface SectorDef {
  id: string; bounds: Rect; elevation: number;
  role: 'path' | 'clearing' | 'shrine' | 'camp' | 'summit';
  pockets: PocketDef[]; props: PropDef[]; hazards: HazardDef[];
}
interface LinkDef {
  from: string; to: string; kind: 'ladder' | 'ramp' | 'zipline' | 'drop' | 'barricade';
  a: Vec2; b: Vec2; gate?: GateDef; oneWay?: boolean;
}
```

- Four main-path sectors, two optional clearings and one mini-boss shrine per map.
- Two shortcuts per map: one zipline back to camp, and one barricade with HP that stays open after it breaks.
- Wandering events from the run seed: ambush, rescue, supply drop or rival elite, at most two per run.
- Walking end to end takes about 28 s at 230 px/s, so add length through activities, not empty ground.
- Aim for something to do within one screen at all times. The captures show large areas of bare paving even at the current size.

**Act II.** World size and districts become per-map data:

- `districts: DistrictDef[]` with polygon or block lists replaces `'nw'|'ne'|'sw'|'se'`.
- Boss triggers use shares of districts (25%, 60%, 100%) instead of 1, 3 and 4 (`EnemySystem.ts:353-357`).
- Two landmark arenas per map with their own rules, plus a transit loop (bus, boat or tram by biome) that boosts speed for 3 s.
- Keep the 95-enemy cap. Spawns follow the camera, so density on screen does not depend on world size.

### 6.2 Map plugins

Today a new map means editing hazard checks in at least eight systems, 13 per-map modifier fields on the scene (`ArenaScene.ts:209-221`), `'mapId:stage'` switches in `BossSignatureSystem`, and the Worker's own list (`worker/index.ts:46`).

```ts
interface MapMechanicPlugin<S = unknown> {
  id: MechanicId;
  create(ctx: MechanicContext): S;              // ctx: world, rng, fx, pools, hud, events
  update(state: S, dt: number): void;
  modifyMove?(state: S, b: Body): MoveModifiers;
  onEvent?(state: S, e: GameplayEvent): void;   // districtFixed, enemyDied, ole, lawPassed
  hud?(state: S): HazardHud | null;
  applyLaw?(state: S, mods: Record<string, number>): void;
  destroy(state: S): void;                      // required
}

interface MapPackage {
  meta: MapMeta; arena: ArenaLayout; expedition: ExpeditionGraph;
  mechanics: MechanicId[]; enemies: EnemySkinSet; bosses: BossScript[];
  art: { core: ArtFile[]; deferred: ArtFile[] };
}
const MAP_REGISTRY: Record<MapId, () => Promise<MapPackage>>;   // dynamic import per map
```

**Migration order, one change at a time:** flood → wildfire → vote, then the four Act I hazards. Compare a seeded run before and after each step. `BossScript` replaces the signature switch.

**Run state.** Move mutable run fields from `ArenaScene` into a `RunState` built in `create()` and dropped in `shutdown()`. This removes the cause of the P0 crash and the petal leak, and lets systems depend on small interfaces instead of the whole scene.

**Also required:**
- One shared `MAP_IDS` module for client and Worker. Deploy the Worker first so it accepts new ids before clients send them.
- A profile schema version and migration test, since saves hold map ids, gear and expedition clears.
- Deletion of `PresenceSystem.ts` (not imported), and one asset queue instead of the copies in `ArenaScene.ts:760-799` and `src/game/shared/mapLoader.ts`.

### 6.3 Mechanic slots for Maps 5–8

These are engineering contracts. Names and fiction belong to the creative half.

| Slot (placeholder) | Arena mechanic | Act I hazard | New engine need |
|---|---|---|---|
| 5 Sertão | Heat meter; shade and cisterns cool you | Dust gusts that push bodies | Wind field in the motor |
| 6 Pantanal | Water rises by sector; animal stampede lanes | Current and deep water | Reuses flood; adds lane hazards |
| 7 Litoral | Tides open and close sandbars | Moving rafts | Moving platforms |
| 8 Metrópole | Grid blackouts; powered blocks buff you | Crossing traffic | Power graph; lane hazards from slot 6 |

Build order 6 → 5 → 7 → 8: start with the most reuse and leave moving platforms until the motor is proven.

### 6.4 Content doubling

| Content | Now | Target | How it stays cheap |
|---|---:|---:|---|
| Arena weapons | 9 | 18 | Behaviour templates (bolt, orbit, zone, beam, summon) plus data |
| Passives | 6 | 12 | Effect list |
| Laws | 16 | 32 | 16 global and 2 per map |
| Relics | 8 | 16 | Add trigger effects, not only stats |
| Pacts | 3 | 7 | Rule flags |
| Allies | 7 | 14 | Shared ally brain |
| Arena bosses | 12 | 24 | `BossScript` |
| Lieutenants | 4 | 8, plus 8 shrine mini-bosses | Same script format |
| Enemy kinds | 5 | 10–11 | Roles plus map skins |
| Gear | 16 | 48, in 8 sets | 4 slots per set; 1–2 affixes by rarity |
| Blessings | 6 | 20, with 4 picks per run | Tags that combine |
| Act I skills | 3 | 6, equip 3 | Same skill interface |
| Pop-up events | 3 | 8 | Event plugin |
| Medals | 18 | 36 | Data only |

Use one effect vocabulary, `{ trigger, condition, effect, value }`, for passives, laws, relics, blessings and sets. Validate it at build time, so a description cannot promise something the code does not do (B10).

### 6.5 Performance and memory

**Ground textures block map enlargement.** Phaser 3.90 gives every `TileSprite` a canvas of its full size and uploads it as a texture.

| Ground | Now | At target size | Fixed |
|---|---:|---:|---:|
| Act I (`TerrainSystem.ts:120-122`) | 2760×4400, 46 MB | 3680×6400, 90 MB | about 2–8 MB |
| Arena, two layers (`ArenaScene.ts:353-359`) | 2×2520², 48 MB | 2×3600², 99 MB | about 4–16 MB |

The fixed range depends on viewport and DPR. Use one screen-sized `TileSprite` with `scrollFactor 0` and move `tilePosition` with the camera. 4400 px already exceeds the 4096 px limit of some older phones.

**Budgets**

| Budget | Target |
|---|---|
| Texture memory, any map | ≤ 60 MB |
| Growth after cycling all 8 maps | ≤ 5 MB |
| Scene update on a mid-range phone | p95 ≤ 5 ms |
| Draw calls | ≤ 30 |
| JS before the title screen | ≤ 120 KB gzip (last measured 114 KB on 2026-12-09) |
| Per-map download | ≤ 900 KB |

**Work, in order of value**
1. Screen-sized ground.
2. Reference-counted textures per map, released on map change. Keep hero and shared effects.
3. Pools for Arena enemies, all projectiles and pickups. `EnemySystem.ts:111-120` creates a sprite and shadow per spawn; `:860-876` allocates a `Set` per bullet.
4. One `StaticGrid` for colliders and one `DynamicGrid` for enemies, reused by projectiles, targeting and chain lightning.
5. Act I scenery split into chunks of about 800 px and culled on both axes. The rim is a single `Graphics` object today (`TerrainSystem.ts:130-195`).

### 6.6 Tests

The repo has no unit tests, and CI plays 30 s of Arena Map 1. Type-checking passes today. Before refactoring, add:

- **Unit:** motor slide, action buffer, effect engine, profile migration, registry completeness.
- **Scene cycle:** Arena ↔ Expedition three times across all maps; fail on any error, listener growth or texture growth.
- **Act I bot** on every map, with time and death bounds.
- **WebGL flags** in `run.sh`, plus one Canvas run to cover the fallback.
- **Real device pass** on one mid-range Android phone and one iPhone per phase. Headless runs cannot prove 60 fps.

---

## 7. Roadmap

Each phase ships on its own. Sizes are relative.

### Phase 1: Stabilise and measure (S)
- **Build:** P0 fix, listener and petal leaks, retry rule (B3), screen-sized ground, WebGL flags, scene-cycle test, Act I bot in CI.
- **Gate:** three full Arena ↔ Expedition cycles on four maps with 0 errors and flat listener counts; Act I textures ≤ 30 MB; baseline frame times from two real phones.
- **Risk:** visible seams when the ground scrolls. Compare screenshots at several zooms and DPRs.

### Phase 2: Motor and input (M)
- **Build:** `CharacterMotor`, `ActionBuffer`, one input controller for both acts, mouse aim, gamepad, rebinding, player knockback, cover that blocks shots.
- **Gate:** every target in §4.1; mouse clicks never move the hero unless bound; the same stick travel gives the same speed in both acts; one-thumb play still clears every map.
- **Risk:** players used to the current feel. Keep the old tuning behind a setting for one release.

### Phase 3: Architecture for eight maps (L)
- **Build:** `RunState`, `MAP_REGISTRY`, mechanic plugins, `BossScript`, sector graph, N districts, effect engine, texture release, pools.
- **Gate:** the four current maps run through plugins with seeded results within 5% of baseline; a small test map can be added with no edits outside its own folder and the id list; texture growth ≤ 5 MB after cycling all maps.
- **Risk:** the largest refactor, with the most regressions. Migrate one mechanic per change and add no new content in this phase.

### Phase 4: Deepen and enlarge the four current maps (L)
- **Build:** Act I at 2400×6400 with sectors, shrines, shortcuts and events; Arena at 3600² with six districts; stagger, squads, combo, boss scripts, sets, two-way synergy.
- **Gate:** balance targets in §5.4; the movement-only bot fails; no stuck events over 20 seeded runs per map; first-clear median of 6–8 min from real playtests.
- **Risk:** larger maps feeling emptier. Start with Goiânia only, and enlarge the others once it passes.

### Phase 5: Maps 5–8 and content doubling (XL)
- **Build:** maps in the order 6, 5, 7, 8, each with its enemies, bosses, weapon, laws and gear sets; the rest of §6.4.
- **Gate per map:** budgets in §6.5, the bot suite, a device pass, and Portuguese and English text complete. Worker deployed before the client.
- **Risk:** art volume and balance spread. Release one map at a time rather than all four together.

**Do not start Phase 5 early.** Adding maps before Phase 3 would copy the current coupling into four more places.

---

## 8. Limits of this audit

- **No real device, GPU, touch hardware or human playtest.** Feel targets need checking on a phone.
- Arena gameplay was played only on goiania, for 120 s with one seed. The other maps were loaded and briefly run; their hazards and later bosses were reviewed in code only.
- Act I bot levels on maps 2–4 were assumed, and heroic mode was not played.
- The crowd test used each target count for 5 s, on congress, with the hero kept alive.
- The P0 crash was reproduced on the dev build. The faulty code is the same in production, but I did not run it there.

## 9. Evidence

All under `docs/audits/v7-self-review/fable-shots/`:

| Folder or file | Contents |
|---|---|
| `arena-reentry-crash/` | P0 reproduction, state log, screenshots |
| `arena-webgl-probe/` | Leak cycle, texture growth, crowd cost |
| `arena-kite-goiania/` | 120 s Arena run |
| `act1-physics/`, `act1-physics-canvas60/` | Motor, buffer, snag, mouse and cover probes |
| `act1-bot-*/` | Four map clears and the movement-only run |
| `act1-perf-canvas-cpu4x/` | Throttled CPU run |
| `act1-death-retry.json` | Boss HP kept after death |
