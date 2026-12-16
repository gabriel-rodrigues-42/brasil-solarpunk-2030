# Brasil Solarpunk 2030 — v7 Master Self-Review Audit & 2× / +50% Evolution Plan

- **Date:** 2026-12-16 (`main` @ `bebfe38`)
- **Review Panel:**
  - **Gemini 4 Carbon** (Visuals, Animation Pipeline, Assets, VFX/Lighting/Audio, UI/UX Readability & Maps 5–8 Creative Direction) — [Full Report](AUDIT_GEMINI_CARBON.md) · [19 Live Screenshots](carbon-shots/)
  - **Claude Fable 5.2** (Live Telemetry, Physics & Collision, Controls, Combat/AI/Balance, Architecture, 2× Map Engineering & Performance) — [Full Report](AUDIT_CLAUDE_FABLE.md) · [12 Live Probes & Captures](fable-shots/)
  - **Synthesized by:** Antigravity Coordinator (cross-checked, reconciled & phased for execution)
- **Locked Scope (from `/grill-me` alignment):**
  1. **Both Acts:** Evolve **Act I (Expedição)** and **Act II (Mandato)** together, with heavier polish on newly shipped Act I and shared engine/art upgrades lifting both.
  2. **Hybrid 2× Size Expansion:** Enlarge existing Maps 1–4 footprints/layouts **AND** add **4 new Brazilian biome chapters (Maps 5–8)**.
  3. **Dual-First Controls & Physics:** Preserve effortless one-thumb mobile play while adding true desktop controls (mouse-aim, hotkeys, gamepad) and a shared physics motor with wall-sliding, knockback, cover, and destructibles.
  4. **Web-Smart +50% Visual & Animation Leap:** Upgrade Gabriel + skins, Maps 1–4 enemies, and all bosses to true 4–8 frame cycles with packed per-map WebP atlases, rich VFX/atmosphere, and dynamic audio — keeping cold load fast (`≤ 120 KB gzip` JS, `< 580 KB` Frame-1 art, `≤ 60 MB` VRAM).
  5. **No Code Modified Yet:** Audit & plan only; paused for sign-off before Phase 1 execution.

---

## 1. Combined Quality & Size Scorecard

### 1.1 Perceived & Technical Quality (+58.5% Overall Leap)

| Pillar | Auditor | Current | Target | Gain | Primary Driver of the Leap |
|---|---|---:|---:|---:|---|
| **Character & Enemy Animation** | Carbon | 4.8 | 8.6 | +79% | True 24f hero/skins + 8f (`4f walk + 1f windup + 2f strike + 1f hurt`) enemies & bosses; fix backwards windup poses |
| **Art, Props & World Scale** | Carbon | 6.4 | 9.0 | +41% | Fix mobile `antialias:false`, 32px backpack chests, waist-high buildings & cloned Congress domes |
| **VFX, Lighting & Atmosphere** | Carbon | 5.6 | 8.8 | +57% | Fix Act I `setTintFill` hit-flash, 3f additive slash smears, textured hazards, foliage sway & canopy dapple |
| **Audio & Game-Feel Juice** | Carbon | 6.8 | 9.2 | +35% | Wire Act I `setMusicPhase`/`setBossActive`, bespoke skill/telegraph/surface foley, 4 new regional grooves |
| **UI / UX Readability** | Carbon | 7.1 | 9.3 | +31% | Fix Loadout wrong-act launch, PT/EN naming collision, 2-col Gear Showcase, camera `-68px` Y-offset & pill de-overlap |
| **Biome & World Identity** | Carbon | 6.2 | 9.2 | +48% | Branching multi-lane sectors, unique district landmarks & Maps 5–8 (*Part II: Brasil 2030 no Território*) |
| **Physics & Collision** | Fable | 4.5 | 8.0 | +78% | Shared `CharacterMotor` with tangent wall-slide, shot-blocking cover, player knockback, Act I destructibles |
| **Controls & Input Feel** | Fable | 4.5 | 8.5 | +89% | Unified `InputIntent`, 130 ms `ActionBuffer`, dash-cancel, touch-only joystick, optional mouse aim & gamepad |
| **Combat & AI Depth** | Fable | 5.0 | 8.0 | +60% | Pressure/Stagger bar, data-driven `BossScript`s, 3-hit basic combo, squad attack slots & directional shields |
| **Map Scale & Exploration** | Fable | 4.0 | 8.0 | +100% | 6-sector branching Act I graph (`2400×6400`) + 6-district Arena (`3600²`) with shortcuts, shrines & events |
| **Progression & Synergy** | Fable | 5.5 | 8.5 | +55% | Two-way Act I ↔ Act II carryover, 48-item 8-set gear with affixes, unified data-validated effect vocabulary |
| **Architecture & Performance** | Fable | 5.0 | 8.5 | +70% | Fix P0 re-entry crash, `RunState`, screen-sized ground (`48 MB → 4–16 MB`), texture release, `MAP_REGISTRY` & CI tests |
| **OVERALL COMBINED QUALITY** | **Both** | **5.45 / 10** | **8.64 / 10** | **+58.5%** | Exceeds the **+50% quality** target across both visual craft and mechanical depth |

### 1.2 Game Size Expansion (≥ 2× Across Every Axis)

| Dimension | Current (`main`) | v7 Target | Multiplier |
|---|---:|---:|---:|
| **Campaign Chapters (Biomes)** | 4 (`goiania`, `river`, `fire`, `congress`) | 8 (+ `caatinga`, `pantanal`, `atlantica`, `araucaria`) | **2.0×** |
| **Act I Playable Area / Map** | `1480×4400` (4 linear terraces) | `2400×6400` (6-sector branching graph + shrine) | **2.36×** |
| **Act II Playable Area / Map** | `2520×2520` (7×7 blocks, 4 districts) | `3600×3600` (10×10 blocks, 6 districts + 2 landmarks) | **2.04×** |
| **Total Campaign Playable World** | ~51.4M px² across 4 chapters | ~226.6M px² across 8 chapters | **4.4×** |
| **Arena Weapons / Passives / Laws** | 9 / 6 / 16 | 18 / 12 / 32 | **2.0×** |
| **Relics / Pacts / Allies / Events / Medals** | 8 / 3 / 7 / 3 / 18 | 16 / 7 / 14 / 8 / 36 | **2.0–2.7×** |
| **Mandate Bosses / Act I Lieutenants** | 12 / 4 | 24 / 8 (+ 8 shrine mini-bosses) | **2.0–4.0×** |
| **Gear Items / Blessings / Act I Skills** | 16 / 6 / 3 | 48 (8 sets) / 20 / 6 (equip 3) | **2.0–3.3×** |

---

## 2. Critical P0 Findings (Fix Before Any Expansion)

Both live playtests uncovered **7 urgent P0 defects** affecting live players today — including a hard crash on normal campaign progression:

1. **P0 Crash — Second Arena Entry Breaks to Blank Screen (`ArenaScene.ts:459`):**
   - *Repro (UI buttons only):* Arena → Title → Expedition → Title → Arena (also hit by clicking "Next map" after clearing an Arena!).
   - *Cause:* Phaser reuses the scene instance; `create()` calls `updateCameraZoom()` before rebuilding `this.oleFlashRect`, calling `setSize` on a destroyed rectangle (`TypeError: Cannot read properties of null (reading 'setSize')`).
   - *Related Leaks:* Anonymous `resize` listener (`ArenaScene.ts:351`) is never removed on `shutdown()`, `petals` (`:428-446`) accumulates destroyed sprites (`28 → 56 → 84 → 112`), and zero map textures are ever unloaded (`+9 MB` per map visited).
   - *Evidence:* [`fable-shots/arena-reentry-crash/step3_arena.jpg`](fable-shots/arena-reentry-crash/step3_arena.jpg).
2. **P0 VRAM Blocker — Giant Baked Ground `TileSprite`s Prevent 2× Maps (`TerrainSystem.ts:120-122`, `ArenaScene.ts:353-359`):**
   - Phaser 3.90 allocates full-size canvas textures for world-sized `TileSprite`s: currently **46 MB in Act I** (`2760×4400`, already exceeding 4096 px mobile GPU limits!) and **48 MB in Arena** (`2×2520²`). Enlarging 2× would spike to **90–99 MB VRAM** and crash phones.
   - *Fix:* Replace with a screen-sized `scrollFactor(0)` `TileSprite` advancing `tilePosition` with the camera (**drops ground VRAM to 2–8 MB / 4–16 MB**).
3. **P0 Visual Bug — Mobile Retina Antialiasing Disabled (`createGame.ts:14,59`):**
   - `dpr` clamps to `1.5` and sets `antialias: dpr < 1.5` → **`false` on every `@2x`/`@3x` smartphone**, creating jagged pixelated sprites next to crisp React buttons ([`10_exp_river_tidal_bridge_mobile_390x844.png`](carbon-shots/10_exp_river_tidal_bridge_mobile_390x844.png)).
4. **P0 Feel Bug — Act I Hit-Flash Is a Silent No-Op (`EncounterSystem.ts:455,470`):**
   - Calls multiplicative `setTint(0xffffff)` (no-op in Phaser 3 WebGL) with zero hit-squash, instead of Act II's `setTintFill(0xffffff)` + directional squash.
5. **P0 UX Bug — Loadout Launches Wrong Act (`TitleScreen.tsx:1001`):**
   - Selecting Act I (`Expedição`), opening `LoadoutSheet`, and pressing `Jogar Agora` launches Act II Arena instead of Act I. Also PT-BR `"EQUIPAMENTO"` collides with untranslated `"Gear 272"` on the Title Screen.
6. **P0 Pacing & Fairness — Act I Clears in ~68 s With Zero Skills/Dash & Free Boss Cheese (`ExpeditionScene.ts:894`):**
   - A movement-only bot cleared Goiânia Act I at Lv 1 without casting a single skill, dash, or flask; Summit Lieutenants die in **4–6 s**; and dying + retrying refills 3/3 flasks while **leaving the boss damaged**.
7. **P0 Animation & Readability — 1-Frame Bosses, Backwards Windups, Skin Downgrades & Top-HUD Boss Occlusion:**
   - All 10 bosses slide on `frames: [0]` and freeze on *post-impact* Frame 1 during windup; Maps 2–4 rushers swing clubs non-stop while walking; equipping *any* Gabriel skin disables his 4-frame walk cycle and reverts to a 2-frame same-leg-forward hop; Act I Solar Chests render as a 32 px yellow backpack icon; and the Top HUD covers Summit Lieutenants when fighting northward (`11_exp_fire_lieutenant_vents_desktop_1440x900.png`).

---

## 3. Reconciled Engineering Reality Checks (What Exists vs. What to Build)

Claude Fable 5.2 verified six codebase facts that save weeks of wasted rewrites:
- **Keep hand-written physics (don't migrate to Phaser Arcade/Matter):** Arcade is configured in `createGame.ts:65-70` but unused; hand-written circle colliders cost **~1.0 ms median even at 200 enemies** (with only 3–14 draw calls). Extract it into one pure, unit-tested `CharacterMotor` instead.
- **Tune & unify existing acceleration/knockback/hash instead of reinventing:** Both acts already ease velocity exponentially (`16/13` in Act I, `14/11` in Arena — currently sluggish at `212 ms` to 90% speed; tighten to `22/24` + `1.6×` turn boost for `~105 ms`). Arena already has a 64 px spatial hash (`EnemySystem.ts:443-498`), knockback+ricochet (`:680-717`), and 24 destructible barricades (`WorldSystem.ts:82-104`) — extend and share them across projectiles, targeting, player knockback, and Act I.
- **Promote hidden mouse aim & fix desktop click hijack:** Act I already has undocumented mouse aim for keyboard skills 1–3 (`ExpeditionScene.ts:684-690`), while `joystick.ts:51-60` hijacks desktop mouse clicks (moving the hero ~143 px per click!). Gate the floating joystick strictly to `pointerType === 'touch'`, make desktop mouse-aim explicit & optional (with cursor reticle + LMB/RMB/E + Space/Shift), add **130 ms `ActionBuffer`** (currently 0/6 early presses fire!), add **dash-cancel** (60 ms into skill recovery), and add **Gamepad API** support.
- **Fix head-on pinning & fake cover:** Head-on landmark collision currently pins the hero for **1.84 s out of 2.2 s** because radial pushout keeps velocity into the wall; add 3-iteration tangent velocity projection (`v -= min(0, v·n)·n`) + perpendicular nudge. Add segment-vs-circle shot blocking on `blocksShots` props/buildings so cover actually blocks enemy fire in both acts.
- **Remove dead code & preload leaks:** Delete unused `PresenceSystem.ts` (or properly re-architect campfire NPC ghosts later), deduplicate the asset queue (`ArenaScene.ts:760-799` vs. `mapLoader.ts`), and stop `BootScene.ts:36` from preloading `163 KB` of Map 1 enemy sheets on Maps 2–8.

---

## 4. Animation, Asset, VFX & Audio Upgrade Spec (+50% Perceived Quality)

### 4.1 Web-Smart Packed WebP Atlas Standards

| Asset Class | Current | v7 Target Spec | Est. Size |
|---|---|---|---|
| **Gabriel + Every Skin** | 8f strip + default-only 12f walk | Unified **24-frame `6×4` (`1536×1024` @ `256²`)**: 4f idle, 6f side, 4f up, 4f down, 3f attack combo, 2f climb, 1f dash + 1f hurt | ~145 KB base / ~95 KB skin |
| **Standard Enemies (5 × 8 Maps)** | 1–2f (Maps 2–4), 4f walk-only (Map 1) | **8-frame `4×2` (`768×384` @ `192²`)**: 4f clean walk + 1f windup + 2f strike + 1f hit-stagger | ~180 KB per map (all 5 packed) |
| **Bosses & Lieutenants (3 × 8 Maps)** | 2f (`640×320`, 1f walk + backwards f1) | **8-frame `4×2` (`1024×512` @ `256²`)**: 4f stride + 2f charge coil + 2f slam/barrage (deferred load) | ~195 KB per map (3 bosses) |
| **Support Allies (7 → 14)** | 2f non-stop loop | **4-frame `4×1` (`768×192` @ `192²`)**: 2f orbit + 2f cast/shoot (triggered only on attack) | ~24 KB each |
| **Shared Combat VFX Atlas** | Uniform `Graphics.arc()` strokes | **`fx_solar_atlas.webp` (`1024×512`)**: 3f tapered additive slash smears, gauntlet-anchored beams, slam decals, cone sparks | ~52 KB (loaded once) |
| **Biome Props, Nodes & Hazards** | 32px backpack chest, flat vector canals/vents, waist-high bldgs | Biome sub-atlas: 2f `160²` Solar Chest, 3f biome resource nodes, animated ember fissures, scrolling water tiles + end-capped boardwalks, street-scale cover props (move full buildings to rims/unique landmarks) | ~120 KB per map |

- **Download & Memory Budgets:** Initial JS `≤ 120 KB gzip`; Frame-1 art `≤ 580 KB` in **1 core per-map WebP atlas** (down from 18–22 HTTP requests on Maps 2–4); total 8-map disk size `~7.8–8.4 MB`; active VRAM `≤ 60 MB`; growth after cycling all 8 maps `≤ 5 MB`; draw calls `≤ 30`; scene update `p95 ≤ 5 ms` on mid-range mobile.

### 4.2 High-Leverage Juice, Camera, Audio & HUD Wins
- **Camera Framing:** Shift Act I `cameras.main.setFollowOffset(0, -68)` + subtle `±35 px` lookahead so the Top HUD & Boss HP bar never cover Summit Lieutenants or northern ladders.
- **Living Biomes:** Staggered sine wind-sway on visible trees, dappled top-left canopy light shafts, organic rounded flood shorelines + boardwalk end-caps, unique district landmark setpieces (eliminating cloned Congress domes).
- **Audio Escalation:** Wire `soundEngine.setMusicPhase(tier)`, `setSolarpunkPct`, and `setBossActive(true)` into `ExpeditionScene`; stop reusing `playLawPassed()` for 6 unrelated events by adding `playTelegraphWarn()`, `playCivicSlam()`, `playLanceBeam()`, and surface footsteps/ladder rung clacks; add 4 regional grooves (`xote`, `guarania`, `samba_funk`, `milonga_epica`).
- **HUD & Modals:** Hide Act II world hotspot plaques while actively channeling; suppress duplicate Boss alert pills during Arena Lock; add vertical pill de-overlapper (`-22 px` stagger) for floating text & loot drops; give `GearShowcaseModal` a 2-column desktop layout with bespoke icons + real paper-doll sprite layers; add a compact Owned Arsenal bar to `ChoiceModal` and an **8-Chapter Interactive Map of Brazil** selector.

---

## 5. Unified 8-Chapter Campaign & Hybrid 2× Expansion Plan

### 5.1 Part I — Deepening & Enlarging Existing Maps 1–4
- **Act I (`1480×4400` → `2400×6400` 6-Sector Graph):** Replace the fixed 4-tuple with data-driven `SectorDef` + `LinkDef` (`ladder | ramp | zipline | drop | barricade`): 4 main sectors, 2 optional side clearings (granting Act II scouting boons!), 1 mini-boss shrine, 2 shortcuts (return zipline + destructible barricade), and up to 2 seeded wandering events. Keep activity within 1 screen at all times so bigger never feels empty.
- **Act II (`2520²` → `3600²` 6-District Arena):** Replace hardcoded `'nw'|'ne'|'sw'|'se'` with polygon/block `DistrictDef[]` + 2 special landmark arenas + a biome transit speed loop (bus/boat/tram granting 3 s haste). Bosses trigger at district shares (`25% / 60% / 100%`); 95-enemy cap stays camera-relative.
- **Combat & Two-Way Synergy:** Add **Pressure/Stagger bar** on elites/bosses (filled by skills, OLÉ!, wall slams & hazards → 2.5 s stun + `+40%` dmg), data-driven multi-phase **`BossScript`s**, **3-hit basic combo** (80%/90%/150%, preserved across dash), **squad attack slots** (max 2–3 simultaneous attackers), real 120° directional shields, **Act I → II scouting boons & 2/4-piece set perks** (capped ~20%, zeroed in Daily Challenge), and **Act II → I civic works** (liberated districts permanently open Act I shortcuts/vendors + last passed law as a one-run blessing).

### 5.2 Part II — Maps 5–8 (*"Construindo o Brasil 2030 no Território"*)

Passing the 2030 Reform in Brasília (`Map 4`) kicks off Part II: turning the approved law into real infrastructure across Brazil's remaining continental biomes before the **2030 Global Clean-Grid Summit**.

| # | Map ID & Region | Biome & Groove | Act I Hazard (Engine Need) | Act II Hazard (Engine Need) | Reward Weapon → Evolution & Ally | Eng. Build Order |
|---:|---|---|---|---|---|---:|
| **5** | `caatinga` · Chapada do Sol (NE) | Caatinga & Sertão · *Xote* | Sun-glare squalls + Agrivoltaic shade pergolas (**motor wind/gust field**) | Drought heatwaves vs. Cistern oases (**heat/cooling meter**) | **Turbina Sertaneja → Parque Eólico Comunitário** · *Eng. de Cisterna* | **2nd** |
| **6** | `pantanal` · Corumbá das Águas (MS/MT) | Pantanal Alagado · *Guarânia 6/8* | Vitória-régia rafts & drifting toxic currents (**flood reuse + lane hazards**) | Agro-toxin plumes vs. Aguapé biofilters (**sector flood/cleanse**) | **Esquadrão Tuiuiú → Corredor da Biodiversidade** · *Bióloga de Campo* | **1st** *(highest reuse)* |
| **7** | `atlantica` · Porto Verde (SP/RJ) | Mata Atlântica & Porto · *Samba-Funk* | Automated port cargo-rail viaducts (**sweeping traffic lane hazards**) | Diesel smog & tolls vs. VLT Tarifa Zero trams (**tram sweeps + barricades**) | **Bonde VLT Solar → Malha Tarifa Zero** · *Eng. Cooperado* | **3rd** |
| **8** | `araucaria` · Serra Geral 2030 (Sul) | Mata de Araucárias & Cânions · *Milonga Épica* | Minuano frost gales & pairable relay arc pylons (**wind + relay tether**) | Blackout jammers vs. Continental Clean Grid (**power/tether graph**) | **Arco Hidrossolar → Integração Continental 2030** · *Cientista Aberta* | **4th** *(Grand Finale)* |

*(Shared `MAP_IDS` module between client & Cloudflare Worker; deploy Worker before client for each new chapter so `/api/runs` & leaderboards accept new map IDs cleanly.)*

---

## 6. Phased Execution Roadmap (With Exit Gates)

> **Rule:** Never add Maps 5–8 before Phase 3's plugin architecture lands, or today's 29-file hardcoded map coupling gets copied into four more chapters.

### Phase 1 — Stabilize, Fix P0 Bugs & Unblock VRAM *(Size: S)*
- **Engineering:** Fix `ArenaScene.ts:459` re-entry crash, `resize` listener & `petals` leaks, Act I boss retry reset, and replace world-sized `TileSprite` grounds with screen-sized `scrollFactor(0)` scrolling grounds (`48 MB → 4–16 MB`). Add WebGL flags to `run.sh`, add scene-cycle CI test (`Arena ↔ Expedition × 3` across all maps), and add Act I bot CI gate.
- **Visual/UX Quick Wins:** Fix mobile `antialias: true` (`createGame.ts`), Act I `setTintFill(0xffffff)` hit-flash + hit-squash (`EncounterSystem.ts`), `LoadoutSheet` wrong-act launch (`TitleScreen.tsx:1001`), PT/EN Title naming collision, Act I `-68px` camera offset, real `chest_mandato` sprite for Solar Chests, and Act I `setMusicPhase`/`setBossActive` audio wiring.
- **Exit Gate:** 3 full `Arena ↔ Expedition` cycles across all 4 maps with **0 errors & flat listeners**; Act I textures `≤ 30 MB`; crisp mobile screenshots on `@2x`; real-phone baseline FPS captured (1 Android + 1 iPhone).

### Phase 2 — Shared Motor, Dual-First Controls & Combat Feel *(Size: M)*
- **Engineering:** Extract `src/game/shared/physics/CharacterMotor.ts` (pure, unit-tested: 3-pass tangent wall-slide, accel/brake `22/24`, `1.6×` turn boost, player knockback, shot-blocking cover) and `src/game/shared/input/InputIntent.ts` + `ActionBuffer` (`130 ms` buffer, dash-cancel, touch-only floating joystick with dynamic drag origin, explicit desktop mouse-aim + reticle, Gamepad API, rebindable controls table).
- **Visual/Audio Juice:** Fix enemy/boss attack phase order (anticipation during windup → strike on detonation), ship `fx_solar_atlas.webp` (3f additive slash smears, gauntlet-anchored lance, directional cone sparks, ground decals), add world-pill de-overlapper, HUD boss-lock deduplication, and 4 new Web Audio combat/surface foley cues.
- **Exit Gate:** Early dash/skill press fires **6/6**; head-on obstacle pin `≤ 150 ms`; desktop clicks never hijack joystick; cover blocks enemy shots in both acts; one-thumb mobile still clears all 4 maps.

### Phase 3 — Modular 8-Map Architecture & Memory Management *(Size: L)*
- **Engineering:** Extract `RunState` from `ArenaScene`, build `MAP_REGISTRY` (dynamic per-map import), pluggable `MapMechanicPlugin` (migrate flood → wildfire → vote → 4 Act I hazards one commit at a time), data-driven `BossScript`, Act I `SectorDef`/`LinkDef` graph, N-district Arena support, unified build-validated `{ trigger, condition, effect, value }` engine, reference-counted per-map texture disposal, shared `MAP_IDS` (client + Worker), and enemy/projectile/pickup pooling.
- **Asset Pipeline:** Remove `BootScene` 163 KB Map 1 leak; convert Maps 1–4 art loading to packed per-map WebP atlases; upgrade **Gabriel Master Rig + all 4 Skins** to unified 24-frame sheets + 2-col desktop `GearShowcaseModal` with bespoke gear icons.
- **Exit Gate:** Maps 1–4 run through plugins matching seeded baselines within 5%; texture growth `≤ 5 MB` after cycling all maps; a dummy test map adds cleanly without touching scene files.

### Phase 4 — Deepen, Animate & Enlarge Maps 1–4 *(Size: L — Pilot Goiânia First!)*
- **Engineering & Gameplay:** Enlarge Goiânia first to `2400×6400` (6 sectors, 2 clearings, 1 shrine, 2 shortcuts, destructibles) and `3600²` (6 districts, 2 landmarks, transit loop); add Pressure/Stagger bar, 3-hit basic combo, squad attack slots, multi-phase `BossScript`s, gear sets/affixes, and two-way Act I ↔ Act II synergy. Roll out to Maps 2–4 once Goiânia passes playtests.
- **Animation & World Polish:** Ship 8-frame (`4f walk + 1f windup + 2f strike + 1f hurt`) packed atlases for Maps 1–4 enemies & all 10 bosses, 4f allies, textured animated Act I hazards, tree wind-sway, dappled canopy shadows, rounded flood shorelines, and unique district landmarks (no cloned Congress domes).
- **Exit Gate:** Act I bot clear `180–240 s` (human first-clear `6–8 min`); Act I boss `25–40 s`; Arena boss 1 `18–25 s`; movement-only Lv 1 bot dies by Tier 3; max weapon damage share `≤ 35%`; 0 stuck events across 20 seeded runs/map.

### Phase 5 — Maps 5–8 & Full 2× Content Doubling *(Size: XL — Ship One Map at a Time)*
- **Order:** **Map 6 (`pantanal`) → Map 5 (`caatinga`) → Map 7 (`atlantica`) → Map 8 (`araucaria`)**, shipping each chapter end-to-end (Act I + Act II + 8f enemies/bosses + regional groove + reward weapon/evolution + 2 laws + ally + gear set + PT/EN strings + Worker deploy first).
- **Content Doubling:** Complete expansion to 18 weapons, 12 passives, 32 laws, 16 relics, 7 pacts, 14 allies, 48 gear items (8 sets), 20 blessings, 6 Act I skills, 8 pop-up events, 36 medals, Interactive 8-Chapter Map of Brazil selector, and the **8-Biome Brazil 2030 Grand Finale Comic**.
- **Exit Gate (per map):** VRAM `≤ 60 MB`, per-map download `≤ 900 KB`, `p95 ≤ 5 ms` scene update on mid-range phone, full bot & scene-cycle suite green, PT-BR + EN 100% complete.

---

## 7. Audit Limits & Verification Notes
- Headless environment had no hardware GPU, so real mobile 60 FPS must be verified on **1 mid-range Android + 1 iPhone** starting in Phase 1.
- No human playtesters ran this audit; bot clear times (64–76 s) are lower bounds — Phase 4 tuning requires real human playtests targeting 6–8 min first clears.
- Full evidence files:
  - [`AUDIT_GEMINI_CARBON.md`](AUDIT_GEMINI_CARBON.md) & [`carbon-shots/`](carbon-shots/)
  - [`AUDIT_CLAUDE_FABLE.md`](AUDIT_CLAUDE_FABLE.md) & [`fable-shots/`](fable-shots/)
