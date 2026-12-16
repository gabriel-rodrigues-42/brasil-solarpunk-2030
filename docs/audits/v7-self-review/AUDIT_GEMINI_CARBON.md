# Brasil Solarpunk 2030 — v7 Self-Review & +50% Visual/UX Evolution Blueprint (Gemini 4 Carbon)

- **Auditor:** Gemini 4 Carbon (Visuals, Animation Pipeline, VFX/Lighting/Audio Feel, UI/UX Readability & Maps 5–8 Creative Direction)
- **Paired Counterpart:** Claude Fable 5.2 (Engine Architecture, Physics, Controls, AI, Map-Expansion Engineering & Performance)
- **Date:** 2026-12-16
- **Live Playtest Evidence:** 19 headless Chrome screenshots (`1440×900` Desktop + `390×844` `@2x` Mobile, `0` console/runtime errors) saved in [`docs/audits/v7-self-review/carbon-shots/`](/home/dev/projects/brasil-solarpunk-2030/docs/audits/v7-self-review/carbon-shots/)
- **Source Code Rule Verification:** Zero game source files modified (`src/`, `public/`, `worker/`, `index.html` untouched).

---

## Executive Summary & Current vs. Target (+50%) Quality Scorecard

**Brasil Solarpunk 2030** already has an unusually warm, distinctive Brazilian comic-book identity, a fast lazy-loaded web architecture (**194 files / 4.322 MB** total under `public/assets/`), a smart procedural Web Audio regional percussion engine (`baiao`, `carimbo`, `boi`, `marcha`), and a clean 2-Act loop (**Act I: Expedição** 2.5D vertical ARPG → **Act II: Mandato** top-down survivor roguelite).

However, live visual playtesting across desktop and mobile viewports plus direct frame-by-frame inspection of the raw `.webp` spritesheets exposed **why the in-motion game currently reads ~35–40% stiffer and flatter than its cover art and UI modals**:

1. **Mobile Retina Aliasing Bug (P0):** [`createGame.ts:14,59`](/home/dev/projects/brasil-solarpunk-2030/src/game/createGame.ts:14) clamps mobile DPR to `1.5` and sets `antialias: dpr < 1.5` (`false` on every `@2x`/`@3x` smartphone!), causing harsh pixel stair-stepping on scaled 256×256 sprites and world text right next to razor-sharp React HUD buttons.
2. **Broken Hit-Flash in Act I (P0):** [`EncounterSystem.ts:455,470`](/home/dev/projects/brasil-solarpunk-2030/src/game/expedition/systems/EncounterSystem.ts:455) calls `e.sprite.setTint(0xffffff)` instead of `setTintFill(0xffffff)` (which [`EnemySystem.ts:228`](/home/dev/projects/brasil-solarpunk-2030/src/game/arena/systems/EnemySystem.ts:228) uses in Act II). In Phaser 3 WebGL, multiplicative `setTint(0xffffff)` is a visual no-op — **Act I enemies have zero white hit-flash and zero hit-squash when struck**.
3. **1-Frame & Backwards-Pose Animation Bottlenecks (P0):**
   - **All 10 Bosses & 4 Act I Lieutenants** play a **1-frame static pose (`frames: [0]`)** while moving ([`mapArt.ts:37`](/home/dev/projects/brasil-solarpunk-2030/src/game/arena/mapArt.ts:37)), freeze on their *post-impact* Frame 1 (with baked-in ground splash / flying cash!) *during* windup, and snap back to idle Frame 0 on detonation.
   - **Maps 2–4 Enemies:** 3 of 5 archetypes (`mercenary`, `influencer`, `enforcer` equivalents) walk on **1 static frame (`frames: [0]`)**, while `lobbyist` equivalents (`Grileiro`, `Escavadeira`, `Assessor`) loop `[0, 1]` at 7 fps — **swinging their club / slamming their excavator bucket non-stop while casually walking**. Meanwhile, on **Map 1**, 4-frame walk sheets lack attack frames, so telegraph windup freezes them mid-walk on stride frame 1!
   - **Gabriel Skin Downgrade:** Unlocking any of Gabriel's 4 cosmetic skins **downgrades him from 12-frame directional walk (`gabriel_walk_sheet.webp`) back to the legacy 8-pose strip**, where `gabriel_run_side` (`frames: [1, 2]`) has the *same right leg forward in both frames* and **zero downward-walk frames**. Even default `gabriel_walk_sheet.webp` has a duplicated leg phase on frame 2 (`frames: [0, 1, 3, 1]` workaround) and a hands-on-hips hitch on frame 5.
4. **World Scale, Flat Vector Hazards & HUD Occlusion (P0/P1):**
   - Act I "Solar Chests" render as a **32 px yellow-tinted HUD backpack icon** (`icon_gear_bag.webp`) smaller than a flower bush; miniature 8-story Brasília ministries sit inside corridors at **human waist height**; Act II `Escavadeira` mining excavators are smaller than infantry guards; flat MS-Paint vector rectangles/bullseyes represent tidal channels and volcanic vents over hand-painted floors; and top-anchored Boss/HUD bars cover Summit Lieutenants and cliff ladders when fighting northward.

### Current vs. Target (+50%) Quality Scorecard (0–10)

| Dimension | Current Score | Target Score (+50% Leap) | Key Evidence & What Unlocks the Jump |
|---|---:|---:|---|
| **1. Character & Enemy Animation** | **4.8 / 10** | **8.6 / 10** | Fix 1-frame boss/enemy sliding, backwards telegraph poses, skin walk-cycle downgrade, and non-alternating leg frames via true **6-frame hero / 4+3-frame enemy / 6+4-frame boss** cycles + layered procedural anticipation/recoil. |
| **2. Art, Props & World Scale** | **6.4 / 10** | **9.0 / 10** | Strong cel-shaded character & modal art held back by mobile `antialias:false`, 32px backpack "chests", waist-high miniature buildings in Act I, cloned Congress domes on 360px grids, and CSS-circle paper-doll placeholders. |
| **3. VFX, Lighting & Atmosphere** | **5.6 / 10** | **8.8 / 10** | Fix `setTintFill` hit-flash in Act I; replace flat vector vents/canals with textured shader/sprite decals; add 3-frame tapered slash smears, cast canopy shadows, vertex-sway foliage, water foam masks, and biome weather particles. |
| **4. Audio & Game-Feel Juice** | **6.8 / 10** | **9.2 / 10** | Sample-accurate Web Audio grooves are great; needs Act I dynamic boss-layer activation (`setBossActive(true)` is never called in Act I!), distinct weapon/biome foley, telegraph warning risers, ladder/footstep surface foley, and 4 new regional grooves for Maps 5–8. |
| **5. UI/UX Readability & Polish** | **7.1 / 10** | **9.3 / 10** | Modals (`ChoiceModal`, `LawShop`) are 9/10, but PT-BR "EQUIPAMENTO" vs English "Gear" collides on Title Screen, Loadout `Jogar Agora` launches Act II even when Act I is selected, Gear Showcase clips tabs/grid when Status opens, and top HUD/world pills stack over bosses & Gabriel. |
| **6. Biome & World Identity (2× Scale)** | **6.2 / 10** | **9.2 / 10** | Upgrade straight-corridor Act I & uniform 360px checkerboard Act II into branching multi-path terraces + multi-sector landmarks, and expand from 4 to **8 Brazilian Biomes** (adding Caatinga, Pantanal, Mata Atlântica Port, and Araucária Highlands). |
| **OVERALL PERCEIVED QUALITY** | **6.15 / 10** | **9.02 / 10 (+47–50%)** | Achievable within a **Web-Smart < 380 KB initial art boot** and **~0.85–1.15 MB lazy-loaded per-map WebP atlas** budget. |

---

## 1. Live Visual & UX Playtest Audit (Desktop 1440×900 & Mobile 390×844)

All 19 screenshots below were captured live from `http://localhost:5173/?mute=1&seed=1` via headless Chromium CDP and visually inspected pixel-by-pixel.

### 1.1 Title Screen, Gear Showcase & Loadout Modal

| Screenshot File | Viewport | Visual & UX Findings |
|---|---|---|
| [`01_title_desktop_1440x900.png`](/home/dev/projects/brasil-solarpunk-2030/docs/audits/v7-self-review/carbon-shots/01_title_desktop_1440x900.png) | `1440×900` | **Strongest Moment:** Split 47%/53% comic book cover + cream halftone dashboard (`#fbf4e2`) with azulejo border, drifting ipê petals, and clear 2-Act tab switcher (`Ato I • Expedição` vs `Ato II • Mandato`).<br>**Defect 1 (Naming Collision & Untranslated Label):** In `PT` mode, the middle pill reads **`EQUIPAMENTO` (`Mapa 1 • Pulso Solar`)** (which is actually Map & Starter Loadout), while the bottom-left RPG equipment button reads **`Gear 272`** in untranslated English (and opens a modal titled **`Equipamentos`**). Rename Loadout to **`MISSÃO & KIT` / `CHAPTER & KIT`** and RPG Gear to **`MOCHILA` / `ARSENAL`**. |
| [`04_title_mobile_390x844.png`](/home/dev/projects/brasil-solarpunk-2030/docs/audits/v7-self-review/carbon-shots/04_title_mobile_390x844.png) | `390×844 @2x` | **Strongest Moment:** Full-bleed portrait comic cover frames Gabriel heroically between the top `EDIÇÃO GOIÂNIA` logo and bottom dock with zero vertical scroll.<br>**Defect 2 (Label Truncation):** On standard 390 px mobile width, `"Propostas e Feitos"` truncates to **`Propostas ...`**. Shorten mobile label to **`Propostas`** or **`Leis & Skins`**. |
| [`02_gear_showcase_desktop_1440x900.png`](/home/dev/projects/brasil-solarpunk-2030/docs/audits/v7-self-review/carbon-shots/02_gear_showcase_desktop_1440x900.png) & [`05_gear_showcase_mobile_390x844.png`](/home/dev/projects/brasil-solarpunk-2030/docs/audits/v7-self-review/carbon-shots/05_gear_showcase_mobile_390x844.png) | `1440×900` & `390×844 @2x` | **Defect 3 (Fake Paper-Doll Overlay):** In the standing hero box (`hero_showcase_base.webp`), equipping a Tool draws a **hollow pulsing green CSS circle floating beside Gabriel's left thigh** ([`GearShowcaseModal.tsx:722`](/home/dev/projects/brasil-solarpunk-2030/src/components/GearShowcaseModal.tsx:722)), equipping a Visor draws a tiny `20×6 px` CSS pill (`top-[10.5%]`), and all 16 items in `GEAR_CATALOG` reuse the same **4 generic slot icons** (`Manopla Solar`, `Lança-Chuva Solar`, and `Manopla do Sol 2030` all show the exact same green glove icon!).<br>**Defect 4 (Crushed Grid & Clipped Tab):** When `Status ^` is expanded on `1440×900` (`02`), the 5th tab (`Insígnia`) clips mid-word (`Insígn`) on the right edge and the scrollable inventory grid collapses to **~65 px of visible height** (half of 1 row!). On desktop (`>= 768px`), `GearShowcaseModal` should use a **2-column side-by-side RPG layout** (Left: tall Gabriel paper-doll + 4 slots + always-visible stats; Right: full 4×4 item grid + detail dock). |
| [`03_loadout_desktop_1440x900.png`](/home/dev/projects/brasil-solarpunk-2030/docs/audits/v7-self-review/carbon-shots/03_loadout_desktop_1440x900.png) | `1440×900` | **Defect 5 (Wrong Mode Launch Bug):** [`TitleScreen.tsx:1001`](/home/dev/projects/brasil-solarpunk-2030/src/components/TitleScreen.tsx:1001) passes `onPlay={onPlay}` into `LoadoutSheet` even when `selectedAct === 'expedition'`. If a player selects Act I, opens Loadout to switch maps, and clicks `▶ Jogar Agora`, it **launches Act II Arena instead of Act I Expedition**!<br>**Defect 6 (Map Carousel Slit):** The map picker shows a tiny 56px-tall cropped strip of 1 map card at a time (`< 1/4 >`). Scaling to **8 biome chapters** requires a visual **2×4 Brazilian Biome World Map / Chapter Grid** showing both Act I & Act II clear badges per chapter. |

### 1.2 Act I (`ExpeditionScene`) Live Playtest Findings (Maps 1, 2, 3, 4)

| Screenshot File | Map & Viewport | Specific Visual Defects, Depth/Readability Issues & Highlights |
|---|---|---|
| [`06_exp_goiania_start_desktop_1440x900.png`](/home/dev/projects/brasil-solarpunk-2030/docs/audits/v7-self-review/carbon-shots/06_exp_goiania_start_desktop_1440x900.png) | `goiania` (`1440×900`) | **Defect 7 (Giant Repetitive Pavers & Empty Straight Floor):** `tile_terrace_stone.webp` tiles giant boulders/cobblestones **wider than Gabriel's torso** across the entire `1480 px` width with zero path borders, grass tufts, plaza mosaics, benches, or light pools. Notice top-left: `Bot de Fake News` spawns right under the `MAPA` widget, clipping its nameplate (`t de Fake News`). |
| [`07_exp_goiania_combat_cliff_desktop_1440x900.png`](/home/dev/projects/brasil-solarpunk-2030/docs/audits/v7-self-review/carbon-shots/07_exp_goiania_combat_cliff_desktop_1440x900.png) | `goiania` (`1440×900`) | **Strongest Moment:** `Corte Solar` golden crescent arc + bold floating crit text (`116!`) + crisp 4-frame `Lobista` silhouette read clearly.<br>**Defect 8 (Architectural Scale Inversion):** Look right of Gabriel: a 3-story solar apartment building (`building_solar_b` at `scale = 0.54`) is **literally the same height (`~95 px`) as the human `Lobista` standing beside it**! Buildings shouldn't be dropped onto courtyard tiles like waist-high monopoly pieces.<br>**Defect 9 (Hard Cliff Seam & Translucent Rim Circles):** The top of `cliff_terrace_stone.webp` meets the upper terrace with a razor-straight horizontal seam (no overhanging grass lip or stone coping), and the right viewport border reveals semi-transparent overlapping `fillEllipse` circles (`alpha 0.56`) plus half-sliced flanking buildings. |
| [`08_exp_goiania_gather_chest_mobile_390x844.png`](/home/dev/projects/brasil-solarpunk-2030/docs/audits/v7-self-review/carbon-shots/08_exp_goiania_gather_chest_mobile_390x844.png) | `goiania` (`390×844 @2x`) | **Strongest Moment:** The lifted radial auto-gather ring (`15%`) above `Baú Solar do Calçadão` never overlaps Gabriel's head.<br>**Defect 10 ("Solar Chest" is a Tiny 32px UI Backpack Icon):** [`GatheringSystem.ts:69`](/home/dev/projects/brasil-solarpunk-2030/src/game/expedition/systems/GatheringSystem.ts:69) renders `isChest` nodes using `EXP_TEX.iconGearBag` (`96×96` UI icon at `0.34` scale = **32×32 px** tinted yellow!). It looks like a dropped UI sticker half the size of `Semente de Ipê Solar` below it, despite `chest_mandato.webp` (`128×128`) already being loaded in `BootScene`! |
| [`09_exp_goiania_ladder_loot_mobile_390x844.png`](/home/dev/projects/brasil-solarpunk-2030/docs/audits/v7-self-review/carbon-shots/09_exp_goiania_ladder_loot_mobile_390x844.png) | `goiania` (`390×844 @2x`) | **Strongest Moment:** Vertical cyan/emerald rarity loot beams (`Visor do Cerrado`, `Colete de Mutirão`) deliver instant ARPG dopamine.<br>**Defect 11 (World-Pill & Nameplate Pileup):** When loot drops near the unlocked ladder, `SUBIR ESCADA`, `Visor do Cerrado`, `Colete de Mutirão`, `Gabriel • Lv.1`, and `36` damage text **stack directly over Gabriel's head and torso** with zero vertical collision offset. Also, the wooden ladder (`ladder_wood_solar.webp`) floats flat over the grass ledge without top mooring posts or depth shadow. |
| [`10_exp_river_tidal_bridge_mobile_390x844.png`](/home/dev/projects/brasil-solarpunk-2030/docs/audits/v7-self-review/carbon-shots/10_exp_river_tidal_bridge_mobile_390x844.png) | `river` (`390×844 @2x`) | **Defect 12 (P0 Mobile Canvas Pixelation):** Compare the jagged, stair-stepped outlines on `Gabriel`, `Grileiro`, and `Gabriel • Lv.1` against the ultra-crisp React `Corte / Lança / DASH` buttons! Caused by `createGame.ts:14,59` (`dpr = 1.5` → `antialias: dpr < 1.5 === false`).<br>**Defect 13 (Flat Vector Canal & Shin-Height Beam):** The tidal water channel and wooden bridge (`BiomeHazardSystem.ts:282`) are unshaded flat `Graphics` rectangles clashing sharply with the detailed wood-grain `tile_terrace_river.webp` below; and `Transparency Lance` fires from `py - 8` (**Gabriel's knee/shin**) instead of his outstretched solar gauntlet (`py - 36`). |
| [`11_exp_fire_lieutenant_vents_desktop_1440x900.png`](/home/dev/projects/brasil-solarpunk-2030/docs/audits/v7-self-review/carbon-shots/11_exp_fire_lieutenant_vents_desktop_1440x900.png) | `fire` (`1440×900`) | **Defect 14 (Top HUD Covers Summit Boss!):** When fighting northward at the Tier 4 summit (`y = 340`), the React Lieutenant HP bar (`Capataz da Draga 2050/2050`) + green chapter banner **completely cover the Lieutenant's head and shoulders** (his in-world nameplate is visible bleeding dimly behind the dark red bar!).<br>**Defect 15 (Bullseye Vents & Cobblestone "Forest"):** Serra do Fogo's floor (`tile_terrace_fire.webp`) looks like red city cobblestones rather than burnt/recovering Amazon forest soil, and the 3 `ember_vent` hazards render as flat brown/red concentric circles ("fried-egg/bullseye" vectors). |
| [`18_exp_congress_lasers_desktop_1440x900.png`](/home/dev/projects/brasil-solarpunk-2030/docs/audits/v7-self-review/carbon-shots/18_exp_congress_lasers_desktop_1440x900.png) | `congress` (`1440×900`) | **Strongest Moment:** `tile_terrace_congress.webp` (emerald/cream inlaid marble) and `cliff_terrace_congress.webp` (balustrade) feel truly presidential.<br>**Defect 16 (Waist-High Congress Twins, Mirrored Text & Jungle Crystals):** Miniature `Congresso Nacional` twin towers sit on the marble tiles **smaller than the `Segurança de Gabinete` guard**; flipping the guard (`setFlipX(true)`) mirrors **`SIGILO` backwards** on his shield; `"Dossiê Aberto"` & `"Petição Popular"` use glowing jungle flower bushes on a marble floor; `"Petição Popular"` clips behind the right `Corte` skill button; and the top elite captain + locked ladder sit occluded behind the green player HP bar! |

### 1.3 Act II (`ArenaScene`) Live Playtest Findings (Maps 1, 2, 3, 4)

| Screenshot File | Map & Viewport | Specific Visual Defects, Depth/Readability Issues & Highlights |
|---|---|---|
| [`12_arena_goiania_hotspot_mobile_390x844.png`](/home/dev/projects/brasil-solarpunk-2030/docs/audits/v7-self-review/carbon-shots/12_arena_goiania_hotspot_mobile_390x844.png) | `goiania` (`390×844 @2x`) | **Strongest Moment:** Mercenary red laser aim telegraph + purple school beacon + top `Instalando Sistema Brasil... 20%` bar communicate urgency clearly.<br>**Defect 17 (Hotspot Plaque Blocks Gabriel's Face):** The opaque grey world plaque `Centro • Escola Sem Laboratório` draws directly across Gabriel's eyes and hides enemies behind him while standing in the circle — redundant once the top HUD fix bar is active! |
| [`13_arena_choice_modal_mobile_390x844.png`](/home/dev/projects/brasil-solarpunk-2030/docs/audits/v7-self-review/carbon-shots/13_arena_choice_modal_mobile_390x844.png) & [`17_arena_law_shop_modal_desktop_1440x900.png`](/home/dev/projects/brasil-solarpunk-2030/docs/audits/v7-self-review/carbon-shots/17_arena_law_shop_modal_desktop_1440x900.png) | `390×844` & `1440×900` | **Strongest UI in the Game (9.2/10):** Crisp bespoke icons, clear evolution callouts (`★ Evolui no Nv. 5 com...`), and real policy links (`Ler proposta real ↗`).<br>**Polish Opportunity:** Use the empty ~150 px cream space at the bottom of `ChoiceModal` (`13`) to display a **compact Owned Arsenal & Passives Bar (4 weapon slots + 4 passive slots)** so players can verify their current build and pairings before choosing! |
| [`14_arena_river_flood_bloom_desktop_1440x900.png`](/home/dev/projects/brasil-solarpunk-2030/docs/audits/v7-self-review/carbon-shots/14_arena_river_flood_bloom_desktop_1440x900.png) | `river` (`1440×900`) | **Strongest Moment:** Liberated `building_market_solar` awning boats + `building_palafita_solar` + solid white `setTintFill(0xffffff)` hit-flash silhouette on `Grileiro` look vibrant.<br>**Defect 18 (Square Flood Cells, Abrupt Boardwalk Ends & Overlapping Float Text):** `CELL = 180` flood tiles render as isolated **sharp 90° rectangular boxes** with straight white lines; `prop_stilt_walkway` stops abruptly 300 px from the plaza with raw cut planks; and hiring two allies stacks `+ Voluntário Solar!` directly on top of `+ Guarda-Costas Cívico!` into garbled text. |
| [`15_arena_fire_boss_telegraph_desktop_1440x900.png`](/home/dev/projects/brasil-solarpunk-2030/docs/audits/v7-self-review/carbon-shots/15_arena_fire_boss_telegraph_desktop_1440x900.png) & [`16_arena_fire_boss_fight_lock_desktop_1440x900.png`](/home/dev/projects/brasil-solarpunk-2030/docs/audits/v7-self-review/carbon-shots/16_arena_fire_boss_fight_lock_desktop_1440x900.png) | `fire` (`1440×900`) | **Strongest Moment:** The golden Arena Lock ring (`🔒 15s`) + crimson Boss HP bar create a dramatic duel space.<br>**Defect 19 (4-Way Top Notification Collision & Toy-Sized Excavators):** In `16`, four labels collide in the upper-left quadrant: the red Boss HP bar (`O ATRAVESSADOR DO OURO`), the hint pill (`💡 O povo está com você...`), a redundant boss alert pill (`👑 O ATRAVESSADOR DO OURO`), and a duplicate world-space `🔒 15s` timer — all overlapping `Rio • Trabalhadores Presos no Garimpo`! Meanwhile, the `Escavadeira` (`scale: 0.27`) looks like a **toy RC tractor half the size of an infantry guard**, and burnt trees sit on a sparse 360px urban grid rather than a forest canopy. |
| [`19_arena_congress_vote_zone_desktop_1440x900.png`](/home/dev/projects/brasil-solarpunk-2030/docs/audits/v7-self-review/carbon-shots/19_arena_congress_vote_zone_desktop_1440x900.png) | `congress` (`1440×900`) | **Defect 20 (Cloned National Congress Buildings):** Because `WorldSystem.buildCityLayout` ([`WorldSystem.ts:53`](/home/dev/projects/brasil-solarpunk-2030/src/game/arena/systems/WorldSystem.ts:53)) stamps `variant 0 | 1 | 2` on every 360 px cell, **dozens of identical National Congress twin-tower domes** appear repeated block after block (`19`, left column shows two Congress domes 360 px apart!). Iconic landmarks must be unique district centerpieces. |

---

## 2. Animation Pipeline & Complete Asset Inventory Audit

### 2.1 Disk & Memory Asset Inventory (`public/assets/**`)

Total repository asset footprint: **194 files — 4,531,757 bytes (4.426 × 1024 KB = 4.322 MB)**.

| Asset Category / Folder | File Count | Total KB | Total MB | Dimensions & Format | Loading Strategy Today |
|---|---:|---:|---:|---|---|
| **Hero Keyart & OG (`public/assets/*`)** | 4 | 770.5 KB | 0.752 MB | `hero-keyart.webp` (768×1376, 192 KB), `-480.webp` (94 KB), `.jpg` fallback (293 KB), `og-card.jpg` (191 KB) | Responsive `<picture>` on Title Screen; `.jpg` never downloaded by WebP browsers |
| **Hero, Map 1 Mobs, Base Allies & Atlas (`sprites/`)** | 22 | 707.6 KB | 0.691 MB | `gabriel_sheet` (2048×256), `gabriel_walk_sheet` (1024×768), 4× `*_walk_4f` (1024×256), 5× Map 1 mobs (512×256), 4× base allies (512×256), `boss_baron` (640×320), `map1_props_atlas` (672×576) | **Leak:** `BootScene` unconditionally preloads all 4 Map 1 `*_walk_4f.webp` sheets (**163.0 KB**) even when playing Maps 2–4! |
| **Gabriel Cosmetic Skins (`sprites/skins/`)** | 8 | 359.8 KB | 0.351 MB | 4× `*_sheet.webp` (2048×256, 73–100 KB) + 4× `*_preview.webp` (192×192, 7.5–9.1 KB) | Lazy-loaded on demand via `applyHeroCosmeticSheet` |
| **Gabriel Portraits (`portraits/`)** | 4 | 43.1 KB | 0.042 MB | 4× `192×192` WebP (`coach`, `determined`, `resolute`, `victory`) | Loaded by React HUD / Modals |
| **Map 1 Tiles & Card (`tiles/`, `maps/goiania/`)** | 4 | 121.7 KB | 0.119 MB | 2× `360×360` tiles (`grey` 10 KB, `solar` 31 KB), `plaza` (`380×380` 48 KB), `map_card` (`512×288` 32.5 KB) | Loaded on Map 1 Arena start (1 packed prop atlas + 4 core files) |
| **Map 2 — Maré Alta (`maps/river/`)** | 28 | 530.8 KB | 0.518 MB | 3× `360²` tiles, 8× `220²` buildings/walkways, 5× `128²` props, 5× `512×256` enemies, 3× `640×320` bosses, 2× `512×256` allies, plaza, card | **Unpacked:** 18 individual HTTP files on Frame 1 + 8 deferred |
| **Map 3 — Serra do Fogo (`maps/fire/`)** | 31 | 584.7 KB | 0.571 MB | 4× `360²` tiles, 8× `220²` trees/camps/plane/curtain, 6× `128²` props/icons, 5× `512×256` enemies, `fire_cell` (`512×256`), 3× `640×320` bosses, 1× `512×256` ally, plaza, card | **Unpacked:** 20 individual HTTP files on Frame 1 + 6 deferred |
| **Map 4 — Brasília (`maps/congress/`)** | 34 | 771.3 KB | 0.753 MB | 2× `360²` tiles, 3× `256²` zones, 8× `220²` buildings/bus/pool/stamp, 5× `128²` props, 6× `512×256` enemies, 3× `640×320` bosses, 4× `480²` ending comic panels (249 KB), plaza, card, icon | **Unpacked:** 22 individual HTTP files on Frame 1 + 8 deferred |
| **Act I Expedition Shared & Biomes (`expedition/`)** | 12 | 328.9 KB | 0.321 MB | 4× `tile_terrace_*` (`360²`/`384²`, 114 KB), 4× `cliff_terrace_*` (`320×160` to `1024×256`, 143 KB), `ladder` (`128×224`), `node` (`160²`), `camp` (`192²`), `hero_showcase_base` (`384×512`) | Selective per-chapter load via `ExpeditionScene.collectChapterMapArt()` |
| **UI & Skill/Law/Weapon Icons (`icons/`, `expedition/icons/`)** | 47 | 207.2 KB | 0.202 MB | 45× `96×96` WebP + 2× `128×128` WebP (`chest_mandato`, etc.) | Lazy-loaded by React HUD & Modals |
| **Procedural Canvas Textures (`assetManifest.ts`)** | 21 keys | 0 KB disk | ~1.1 MB VRAM | `cityBlockDark/Solar` fallbacks, `shadowOval`, `lampGlow`, 2× petals, 6× civic beacons, 5× projectiles, 2× blades, `xpOrb`, `gratitudeStar`, `particleSoft` | Generated synchronously in `BootScene.create()` |
| **TOTAL ON DISK** | **194** | **4,425.5 KB** | **4.322 MB** | 192 WebP + 2 JPG (`hero-keyart.jpg`, `og-card.jpg`) | Clean immutable `__ASSET_REV__` cache-busting |

### 2.2 Frame-Count & Animation Stiffness Audit Table

Every character, skin, enemy, boss, ally, and prop sheet was audited against [`src/game/arena/mapArt.ts`](/home/dev/projects/brasil-solarpunk-2030/src/game/arena/mapArt.ts), [`EnemySystem.ts`](/home/dev/projects/brasil-solarpunk-2030/src/game/arena/systems/EnemySystem.ts), [`PlayerSystem.ts`](/home/dev/projects/brasil-solarpunk-2030/src/game/arena/systems/PlayerSystem.ts), and [`EncounterSystem.ts`](/home/dev/projects/brasil-solarpunk-2030/src/game/expedition/systems/EncounterSystem.ts):

| Entity Group | Current Sheet(s) & Dimensions | Registered Walk/Idle Frames | Registered Attack / Special Frames | Concrete Stiffness & Defect Diagnosis |
|---|---|---|---|---|
| **Gabriel (Default Outfit)** | `gabriel_sheet.webp` (`2048×256`, 8f) + `gabriel_walk_sheet.webp` (`1024×768`, 12f) | Idle: **1f** (`[0]`)<br>Side: **4f** (`[0,1,3,1]`)<br>Up: **4f** (`[4,5,6,7]`)<br>Down: **4f** (`[8,9,10,11]`) | Cast: **1f** (`[3]`)<br>Dash: **1f** (`[6]`)<br>Victory: **1f** (`[7]`)<br>Climb/Hurt/Die: **0f** | 1) `gabriel_walk_sheet` Frame 2 is a bad duplicate of Frame 0 (patched via `[0,1,3,1]` ping-pong, which lacks a true passing-leg recovery).<br>2) Up-walk Frame 5 stands upright with hands on hips, causing a visible 10 fps hitch.<br>3) Cast is a single static punch pose (`[3]`) shared by sword-arc `Corte Solar`, beam `Lança`, and ground-pound `Impacto Cívico`.<br>4) Ladder climbing reuses `walk_up` with a 4 px sine wiggle; zero hurt/knockdown frames. |
| **Gabriel (4 Unlockable Skins)**<br>(`ipe_cape`, `cerrado_visor`, `solar_aura`, `mandato_dourado`) | 4× `*_sheet.webp` (`2048×256`, 8f each). **Missing `*_walk_sheet`!** | Idle: **1f** (`[0]`)<br>Side: **2f** (`[1,2]`)<br>Up: **2f** (`[4,5]`)<br>Down: **0f** (uses side!) | Cast: **1f** (`[3]`)<br>Dash: **1f** (`[6]`)<br>Victory: **1f** (`[7]`) | **Severe Reward Regression:** Equipping any unlocked skin disables `use4FrameWalk` (`PlayerSystem.ts:292`, `ExpeditionScene.ts:1100`). Worse, in `gabriel_sheet` & all 4 skin sheets, **Frames 1 and 2 (`run_side`) have the exact same right leg forward**, so Gabriel hops on one leg with zero leg alternation and has **no downward-facing walk animation at all**! |
| **Map 1 Core Enemies (4 Walk-Upgraded)**<br>(`lobbyist`, `mercenary`, `influencer`, `enforcer`) | 4× `enemy_*_walk_4f.webp` (`1024×256`, 4f) + 4× legacy `*_sheet.webp` (`512×256`, 2f) | Walk: **4f** (`[0,1,2,3]` @ 8–9.5 fps) | Attack: **BROKEN** (freezes on **walk frame 1**!) | `EnemySystem.ts:104` and `EncounterSystem.ts:238` play `enemy_*_walk_4f`, binding the sprite's texture to the 4-frame walk sheet (which has **no attack frames**). When attacking/telegraphing (`EnemySystem.ts:674`, `EncounterSystem.ts:553`), `sprite.setFrame(1)` freezes them on **walk stride frame 1** instead of switching to the attack pose in `*_sheet.webp`! |
| **Map 1 `disinfo_bot` + Maps 2–4 Swarm Drones** | 4× `512×256` (2f) | Hover: **2f** (`[0,1]` @ 6 fps) | Dive/Blast: **Frame 1** (already playing in hover loop!) | Because `enemy_bot_hover` loops `[0, 1]`, Frame 1 (spotlight/sound-blast attack pose) flashes continuously 3 times per second even while passively hovering. |
| **Maps 2–4 `lobbyist` Slot**<br>(`grileiro`, `escavadeira`, `assessor`) + Map 4 `lobista_mala` | 4× `512×256` (2f: f0=stand, f1=full attack swing) | Run: **2f** (`[0,1]` @ 7 fps) | Windup freezes on **f1** | **Non-Stop Attack Looping:** Frame 1 has a huge baked-in yellow club-swing arc (`enemy_grileiro_sheet.webp`), slamming excavator sparks, or flying purple cash! Looping `[0, 1]` as a walk cycle makes them violently swing weapons at empty air 7 times/sec while walking! |
| **Maps 2–4 `mercenary`, `influencer`, `enforcer` Slots** (10 sheets incl. `drone_shooter`) | 10× `512×256` (2f: f0=idle, f1=fire/shout/bash) | Run: **1f** (`frames: [0]`!) | Windup freezes on **f1** (`240–920 ms`) | **Pure 1-Frame Sliding:** 60% of the enemy roster in Maps 2–4 has **zero walk frames** (`frames: [0]`). Only procedural `scaleX/Y` sine bobbing (`±6%`) and `±3.5°` rotation disguise the static PNG sliding across the ground. |
| **All 10 Mandate Bosses + 4 Act I Lieutenants** | 10× `640×320` (2f: f0=stand, f1=impact explosion/cash storm) | Walk: **1f** (`frames: [0]`!) | Windup freezes on **f1**; impact snaps to **f0**! | **Biggest Perceived-Quality Bottleneck in the Game:** Bosses are large (`320×320` drawn at `~150–160 px`) focal-point villains, yet they glide around on **1 static standing frame**, and their attack animation plays **backwards** (showing the baked-in ground-slam/coin-explosion Frame 1 frozen *before* the hit lands, then snapping back to neutral Frame 0 at detonation!). |
| **All 7 Support Allies**<br>(4 base + `boto`, `rede`, `brigadista`) | 7× `512×256` (2f) | Orbit/Act: **2f** (`[0,1]` @ 4.5–6 fps) | None (loops `[0,1]` continuously) | `Brigadista` sprays water and `Boto` leaps continuously even when zero enemies or fires are in range. |
| **World Tiles, Trees, Buildings & Props** | `360²` tiles, `220²` bldgs, `160²` ipês, `128²` props | **1f static** (`fire_cell` is 2f) | Grey→Solar 1-shot `Back.easeOut` scale tween | Trees (`tree_ipe_*`, `acai_palm`, `tree_canopy_alive`), river tiles (`tile_river_clean`, `tile_flood_water`), reflecting pools, camp lanterns, and resource crystals are **100% static images** with zero wind sway, water UV scroll, or idle shimmer. |

---

## 3. Game Feel, VFX, Lighting, Camera, Audio & HUD Audit (+50% Quality Leap)

### 3.1 Combat Game Feel & Procedural Animation Layering
- **P0 Bug — Restore True White Hit-Flash & Impact Squash in Act I (`EncounterSystem.ts:347,470`):**
  - Change `e.sprite.setTint(0xffffff)` (multiplicative no-op) to `e.sprite.setTintFill(0xffffff)` for `85 ms`, paired with `clearTint()` on expiry (matching [`EnemySystem.ts:228`](/home/dev/projects/brasil-solarpunk-2030/src/game/arena/systems/EnemySystem.ts:228)).
  - Add directional impact deformation in `EncounterSystem.damageEnemy`: compress perpendicular to hit angle (`scaleX = baseScale * 1.18, scaleY = baseScale * 0.84`, lerping back over `140 ms`) so every auto-strike and skill visibly *dents* the target.
- **P0 — Fix Attack Phase Order (Anticipation → Smear Impact → Recovery):**
  - Never display `Frame 1` (impact/explosion frame) during telegraph windup! During windup (`0..85%` of telegraph), pull the enemy/boss slightly backward (`-8 px` along attack vector), compress vertically (`scaleY * 0.88`), and tint-pulse an amber/crimson rim. Trigger the **Attack Strike Frame(s)** at `85..100%` + `+180 ms` follow-through *as* the telegraph detonates!
- **P1 — Add Dash Afterimage Ghosts & Fist-Origin Anchor to Act I (`ExpeditionScene.ts`):**
  - Port `ArenaScene`'s pooled 45 ms translucent `trailColor` dash afterimages ([`PlayerSystem.ts:190`](/home/dev/projects/brasil-solarpunk-2030/src/game/arena/systems/PlayerSystem.ts:190)) into `SharedFxPool` so Act I dashes feel equally electric.
  - Offset `CombatSystem` slash arcs and `Transparency Lance` beam start from `(px, py - 8)` (Gabriel's shin, seen in `10_exp_river_tidal_bridge_mobile_390x844.png`) to Gabriel's **gauntlet socket** `(px + (flipLeft ? -20 : 20), py - 36)`.
- **P1 — Asymmetric Velocity Lean & Braking Skid:**
  - Layer subtle horizontal velocity lean (`rotation = clamp(vx / maxSpeed, -1, 1) * 0.065`) + 3-particle braking dust puff on >120° sharp direction reversals in both scenes.

### 3.2 Combat VFX & Telegraph Readability (`SharedFxPool` & `FxSystem`)
- **Upgrade Vector Arcs to Tapered Multi-Frame Slash Smears:**
  - Currently [`SharedFxPool.spawnSlashArc`](/home/dev/projects/brasil-solarpunk-2030/src/game/shared/fxPool.ts:92) strokes two uniform-width `Graphics.arc()` lines (`width = 8–16 px`), which look like UI progress arcs (`07_exp_goiania_combat_cliff_desktop_1440x900.png`). Replace with a **3-frame pre-rendered 256×256 WebP crescent slash smear** (additive blend, tapered razor tips, trailing solar sparks, tinted per skill/crit) — 1 textured quad draw call instead of multi-segment `Graphics` tessellation, with 3× higher visual punch!
- **Elemental Ground Decals & Directional Hit Sparks:**
  - `SharedFxPool.spawnSparks` currently emits `Math.PI * 2` omnidirectional circles (`fxPool.ts:111`). Bias spark emission into a **±40° forward impact cone** along the attack vector so hits spray *through* enemies!
  - Leave brief 1.8 s scorched/solar-bloom ground decals under `Impacto Cívico` slams and Lieutenant ring blasts.
- **Crisper Telegraph Progress Grammar (`EncounterSystem.ts`):**
  - Add a **high-contrast outer border + converging inner timing edge** + final `120 ms` white-gold flash window (marking the exact `OLÉ!` perfect-dodge window!) so players intuitively feel when to press `Space / DASH`.

### 3.3 World Atmosphere, Lighting, Foliage & Camera
- **P0 — Fix Mobile Retina Canvas Filtering (`createGame.ts:14,59`):**
  - Change `antialias: dpr < 1.5` to **`antialias: true`** (WebGL MSAA on modern mobile GPUs costs <0.3 ms on 2D quads, or enable `mipmapFilter: 'LINEAR'` / linear texture filtering + `Math.min(dpr, 2)` on phones with `deviceMemory >= 4`). This single 1-line fix eliminates the jagged sprite/text aliasing seen in `08`, `10`, and `12`!
- **P1 — Living Foliage Sway, Water Shimmer & Cast Canopy Shadows:**
  - Apply a cheap staggered **wind-sway sine shear/rotation** (`rotation = Math.sin(t * 1.8 + x * 0.02) * 0.028`, `scaleX` breath `±1.5%`) to visible culled trees (`tree_ipe_*`, `acai_palm`, `fire_tree_alive`) in both `TerrainSystem` and `WorldSystem` — zero extra draw calls, immediate breathing life!
  - Replace `TerrainSystem`'s overlapping translucent `fillEllipse` rim circles (`07`, `08`) with tiled **hand-painted canopy border strips** casting soft diagonal top-left dappled sunlight/leaf shadows (`lampGlow` / `canopy_dapple` additive light shafts at `alpha 0.12`).
  - Replace Act I's flat `Graphics` tidal rectangles & bullseye ember vents (`10`, `11`) with **hand-painted WebP hazard sprites** (`hazard_tidal_channel.webp` scrolling `TileSprite` + `prop_wood_footbridge.webp`, and `hazard_ember_fissure_4f.webp` animated lava crack + rising smoke particles).
- **P1 — Lookahead & Combat Framing Camera (`camera.ts` / `ExpeditionScene.ts:457`):**
  - Currently `ExpeditionScene` locks `startFollow(this.player, true, 0.14, 0.14)` centered at `(0, 0)`. Because players ascend **northward (up the screen)** while the Top HUD + Boss HP bar + Banner occupy the **top 18–22% of the viewport**, upward enemies, ladders, and Summit Lieutenants get hidden behind the top HUD (`11`, `18`)!
  - **Fix:** Shift `cameras.main.setFollowOffset(0, -68)` (framing Gabriel slightly lower at ~58% screen height during ascent so 68+ world px more of the northern battlefield is visible below the Top HUD!) plus a subtle `±35 px` aim/movement lookahead.

### 3.4 Audio & Haptics Richness (`src/services/audio.ts` & `haptics.ts`)
- **Strengths:** `audio.ts` is super clean — zero audio files to download, sample-accurate `100 ms` lookahead scheduler, phone-audible `600–2000 Hz` wood transients, 4 authentic regional grooves (`baiao`, `carimbo`, `boi`, `marcha`), and priority-gated Android + iOS 18 `<input switch>` haptics!
- **Concrete Audio Upgrades for the +50% Jump:**
  1. **Wire `soundEngine.setBossActive(true)` & `setMusicPhase(tier)` into Act I (`ExpeditionScene.ts`)!** Currently `ExpeditionScene` never calls `setMusicPhase()` or `setBossActive()` — so ascending from Terrace 1 → 4 and fighting the Tier 4 Summit Lieutenant stays stuck on quiet Phase 1 background percussion (`solarpunkPct = 0` muffled `340 Hz` breeze filter!). Mapping Terrace `1→2→3→4` to `musicPhase 1→2→3` + `solarpunkPct 25→50→75→100` and triggering `setBossActive(true)` on Tier 4 Lieutenant aggro will immediately unlock existing code!
  2. **Distinct Skill & Telegraph Foley Cues:** Right now `Impacto Cívico`, `Level Up`, `Blessing Pick`, `Boss Phase 2`, `Terrace Clear`, and `Expedition Victory` in `ExpeditionScene` **all call `soundEngine.playLawPassed()`** (6 different events playing the exact same C-major 6-note arpeggio!). Synthesize 4 dedicated Web Audio cues:
     - `playTelegraphWarn()` — subtle rising 220→440 Hz filtered pulse so off-center sniper/boss windups have an audio tell.
     - `playCivicSlam()` — deep sub-drop (140→38 Hz) + crystalline chime burst.
     - `playLanceBeam()` — shimmering high-Q resonant sweep (900→2400 Hz).
     - `playFootstep(surface)` — ultra-quiet (`vol 0.016`) wood-plank tap on `river` bridges, crunch on `fire` ash, crisp stone tick on `congress` marble, and rung-clack during `LadderSystem` climbs.
  3. **Add 4 New Regional Procedural Grooves for Maps 5–8:** `xote` (Nordeste zabumba/triângulo/sanfona FM reed), `guarania` (Pantanal 6/8 arpeggiated viola/harp), `samba_funk` (Sudeste tamborim/cuíca pitch-bend/cavaquinho), and `milonga_epica` (Sul bombo legüero + grand finale brass).

### 3.5 HUD & UX Readability Polish (`ExpeditionHud.tsx`, `GameHud.tsx`, `GearShowcaseModal.tsx`)
1. **Eliminate World/HUD Text Collisions (`09`, `11`, `12`, `14`, `16`, `18`):**
   - **Act II Active Hotspot (`12`):** Hide the in-world grey title plaque (`Centro • Escola Sem Laboratório`) whenever Gabriel is actively channeling inside the ring (since the top HUD bar already displays the active fix & percentage!).
   - **Act II Boss Lock (`16`):** Suppress the redundant compact `👑 Boss Name` alert pill while the red Boss HP bar is mounted, and remove the duplicate world-space `🔒 15s` label when the red Boss HP bar's `🔒 15s` pill is visible.
   - **Floating Text & Loot Pill De-Overlapper (`09`, `14`):** In `SharedFxPool.spawnText`, `FxSystem.spawnFloatingText`, and `LootSystem.createPill`, check active labels within `48 px` and stagger `y` upward by `-22 px` per neighbor so simultaneous ally hires or multi-drop loot pills never render on top of each other.
2. **Fix Title / Loadout / GearShowcase Flows (`01`–`05`):**
   - Fix `LoadoutSheet` `onPlay` in `TitleScreen.tsx:1001` to respect `selectedAct === 'expedition' ? onPlayExpedition : onPlay`.
   - Fix PT-BR button naming (`MISSÃO & KIT` vs `MOCHILA` / `EQUIPAMENTOS`) and shorten mobile `Propostas e Feitos` so it never truncates to `Propostas ...` on 390 px screens.
   - Redesign `GearShowcaseModal` on `>= 768px` into a 2-pane horizontal split and give all 16+ gear items bespoke icons + real aligned paper-doll PNG/WebP sprite layers on Gabriel!

---

## 4. Actionable Web-Smart Asset & Animation Overhaul Blueprint

### 4.1 Target Spritesheet Standards (True 4–6 Frame Cycles, Zero Backwards Poses)

To hit a genuine **+50% animation & visual leap** while keeping per-map downloads fast on Brazilian 4G mobile networks, standardize all spritesheets into **packed per-map WebP Q82 atlases** (`Phaser.Loader.FileTypes.AtlasJSONFile` with inline TS JSON Hash metadata, just like [`src/game/map1Atlas.ts`](/home/dev/projects/brasil-solarpunk-2030/src/game/map1Atlas.ts)):

| Asset Class | Current Spec | New v7 Target Spec | Frame Breakdown & Resolution | Est. Packed WebP Size |
|---|---|---|---|---|
| **Gabriel Master Rig + Every Skin** | `2048×256` (8f) + default-only `1024×768` (12f) | **Unified 24-Frame `6×4` Sheet (`1536×1024` @ `256×256`/f)** for Default AND every Skin (or **Base Body + Modular Gear/Skin Layer Sheet**!) | • `idle_breathe`: **4f** (subtle chest/cape/gauntlet pulse)<br>• `run_side`: **6f** (true alternating contact → down → pass → up ×2)<br>• `run_up`: **4f** (clean alternating arms/boots)<br>• `run_down`: **4f** (clear knee lift & jacket bounce)<br>• `attack_combo`: **3f** (windup → slash release → follow-through)<br>• `climb_ladder`: **2f** (hand-over-hand back climb)<br>• `dash_hurt`: **1f** dash lunge + **1f** hurt/kneel | **~135–155 KB** for default hero; **~95 KB** per lazy-loaded skin |
| **Standard Enemies (5 per Map × 8 Maps)** | Map 1: 4f walk (no attack!)<br>Maps 2–4: 2f (`512×256`, 1f walk + 1f attack) | **8-Frame `4×2` Sheet (`768×384` @ `192×192`/f)** *(note: enemies render at `65–110 px` on screen, so `192²` crisp cel-art at `dpr=2` has 1.7× oversampling while cutting VRAM 44%!)* | • Row 0 (`0..3`): **4-frame true walk/hover cycle** (never contains weapon-swing smears!)<br>• Row 1 (`4..7`): **1f windup anticipation** + **2f attack strike/fire** + **1f hit-stagger/recoil** | **~32–42 KB** per enemy (**~180 KB** for all 5 map enemies packed in the map atlas!) |
| **Mandate Bosses & Lieutenants (3 per Map × 8 Maps)** | `640×320` (2f: 1f stand + 1f post-impact) | **8-Frame `4×2` Sheet (`1024×512` @ `256×256`/f, or `1280×640` @ `320²`)** | • Row 0 (`0..3`): **4-frame heavy boss stride / menacing hover**<br>• Row 1 (`4..5`): **2-frame telegraph windup / charge coil**<br>• Row 1 (`6..7`): **2-frame signature slam / barrage release** | **~58–72 KB** per boss (deferred-loaded in background after Frame 1!) |
| **Support Allies (7 existing + 4 new)** | `512×256` (2f continuous loop) | **4-Frame `4×1` Strip (`768×192` @ `192×192`/f)** | • `0..1`: **2f idle/orbit locomotion**<br>• `2..3`: **2f active cast / shot / water-spray** (triggered only when firing!) | **~24 KB** per ally |
| **Animated World Props, Nodes & Hazards** | Static `128²`–`220²` or flat `Graphics` | **Biome Prop & Hazard Sub-Atlas (`1024×1024`)** | • **2-frame Solar Chest** (`closed_glow` → `open_empty`, `160×160`)<br>• **4 Biome-Specific Resource Nodes** (3f shimmer, `160×160`: Seed/Panel, Mangrove/Filter, Ranger Kit/Sensor, Dossier/Terminal)<br>• **Animated Hazards** (4f ember fissure, scrolling water tile + end-capped boardwalks, 3f camp lantern flame) | **~110–140 KB** per biome atlas |
| **Shared Combat VFX Atlas (`fx_solar_atlas.webp`)** | Procedural `Graphics` circles/arcs | **1 Shared `1024×512` Additive/Alpha VFX Atlas** | • 3f tapered crescent slash smear<br>• 3f piercing lance muzzle + beam core<br>• 4f ground slam shockwave & dust puff<br>• 3f elemental hit sparks & scorch/bloom decals | **~52 KB** (loaded once in `BootScene`) |

### 4.2 Web-Smart Network & VRAM Budget Math (Fast Initial Boot Preserved!)

1. **Remove the 163 KB Map-1 Enemy Preload Leak from `BootScene.ts`:**
   - Stop loading `enemy_*_walk_4f.webp` in `BootScene.preload()` ([`BootScene.ts:36–51`](/home/dev/projects/brasil-solarpunk-2030/src/game/scenes/BootScene.ts:36)); move Map 1's enemy sheets into Map 1's own atlas so Maps 2–8 pay **0 bytes** for Map 1 mobs!
2. **Initial Cold Boot Before Frame 1 (Any Map, Act I or Act II):**
   - Title Screen: `~114 KB gzip` JS + `94–192 KB` `hero-keyart.webp` (**< 310 KB total**).
   - Entering Gameplay Frame 1: `gabriel_master_24f.webp` (`~145 KB`) + `fx_solar_atlas.webp` (`~52 KB`) + Active Biome Core Atlas (`~320–380 KB`, 1 single HTTP request!) = **~520–580 KB of art for Frame 1** (down from 18–22 separate HTTP requests on Maps 2–4 today!).
3. **Background Deferred Stream (+200 ms after Frame 1 renders):**
   - Map Boss Atlas (3 bosses × ~65 KB = `~195 KB`) + Unlocked Allies Atlas (`~110 KB`) = **~305 KB** streamed invisibly via `SerializedAssetQueue` well before `t = 45s` or Terrace 4!
4. **Total 8-Map Campaign Disk Size:**
   - Even after **doubling the game from 4 to 8 maps** AND upgrading every hero, boss, and enemy to 4–8 frame animations, total `public/assets/` disk size stays at **~7.8–8.4 MB across all 8 maps combined**, while any single player session downloads **< 1.1 MB** per map played!

### 4.3 Priority Implementation Tiers (P0 / P1 / P2)

- **P0 — Immediate High-Impact Visual & Feel Fixes (Engine + Core Assets):**
  1. Fix mobile WebGL aliasing (`antialias: true` + DPR 2 cap on modern phones in `createGame.ts`) and Act I white hit-flash (`setTintFill(0xffffff)` + hit squash in `EncounterSystem.ts`).
  2. Fix attack frame timing so Bosses & Enemies show *anticipation* during windup and *attack strike frames* on detonation — never looping weapon-swing frames during idle walk or freezing Map 1 mobs on walk-frame 1.
  3. Upgrade **Gabriel Master Rig + 4 Skins** to full 4-direction walk + 3-frame attack combo + 2-frame ladder climb parity; fix `LoadoutSheet` wrong-act launch bug and PT-BR `"EQUIPAMENTO" / "Gear"` naming collision.
  4. Replace Act I's 32 px backpack "Solar Chest" with a real 2-frame `160×160` **Solar Chest** sprite, fix waist-high miniature buildings in Act I (move full buildings to canyon rims/setpieces and use true street-scale cover props like solar kiosks, planters, battery banks, and fountains inside lanes!), and shift Act I camera follow offset `(0, -68)` so the Top HUD never covers Summit Lieutenants (`11`, `18`).
- **P1 — +50% Quality Leap (Boss/Enemy 8-Frame Atlases, VFX Atlas, Living World & Hybrid Layout Expansion):**
  1. Ship 8-frame (`4f walk + 1f windup + 2f attack + 1f hurt`) packed WebP atlases for **Maps 1–4 enemies & all 10 bosses**, plus `fx_solar_atlas.webp` (3-frame slash smears, gauntlet-anchored beams, directional hit sparks).
  2. Replace flat `Graphics` hazards in Act I (`tidal_water`, `ember_vent`) with textured/animated WebP hazards; add vertex/transform tree wind-sway, dappled canopy shadows, organic rounded flood shorelines + boardwalk end-caps in Act II (`14`), and unique Landmark Setpieces per district (no more cloned Congress domes in `19`!).
  3. Enlarge Maps 1–4 footprints (**Hybrid 2× Expansion Part A**): widen Act I terraces from linear `1480×4400` corridors into **branching `2100×5200` 2-lane / optional side-alcove trails** (choice between high-risk Elite shrine path or resource/chest flank), and expand Act II Arena sectors with distinct district plazas & biome landmarks.
  4. Wire Act I dynamic music escalation (`setMusicPhase`, `setSolarpunkPct`, `setBossActive`) + 4 new combat/surface foley synths in `audio.ts`; redesign `GearShowcaseModal` into a 2-column desktop showcase with bespoke icons for all 16+ gear pieces and real layered paper-doll equipment sprites.
- **P2 — Full 8-Chapter Campaign Expansion (Maps 5–8) & Async Camp Life:**
  1. Build and ship **Maps 5–8** (`caatinga`, `pantanal`, `atlantica`, `araucaria`) across both Act I and Act II with 4 new regional procedural grooves, 20 new enemy sheets, 12 new bosses, 4 new reward weapons + evolutions, 8 real-policy laws, and an 8-Chapter interactive Map of Brazil selector.
  2. Re-enable and polish `PresenceSystem.ts` at Terrace 1 & 3 campfires using distinct builder NPC/player silhouettes (seated/waving poses, never confusing clones of Gabriel during combat) + Owned Arsenal strip inside `ChoiceModal`.

---

## 5. Creative Direction & Design Bible: Maps 5–8 (Doubling the Campaign)

### Cohesive 8-Chapter Narrative Arc
- **Part I — Conquistando a Reforma (Maps 1–4, Shipped):**
  `1. Goiânia` (Prefeitura / Cerrado Urbano) → `2. Maré Alta` (Governo do Estado / Estuário Amazônico) → `3. Serra do Fogo` (Força-Tarefa Federal / Floresta Amazônica) → `4. Brasília` (Presidência / Aprovação da Reforma no Congresso).
- **Part II — Construindo o Brasil 2030 no Território (Maps 5–8, Expansion):**
  Passing the 2030 Reform in Brasília (`Map 4`) triggers the second half of the journey: **taking the approved law off paper and building real Solarpunk infrastructure across Brazil's remaining continental biomes** before the **2030 Global Clean-Grid Summit**, dismantling the entrenched regional oligarchies trying to sabotage implementation!

*(All villains strictly follow `docs/ART_BRIEFS.md` guardrails: cartoon oligarch roles, automated rigs, and corporate mercenaries — never poor workers, rural communities, or ethnic groups.)*

---

### Map 5 — Chapada do Sol (`caatinga`) • Sertão & Semiárido Solar
- **Mandate / Chapter Role:** **Consórcio do Semiárido** (Chapter 5 • Regional Water & Clean-Energy Pact)
- **Brazilian Biome:** **Caatinga & Chapadas do Nordeste** — Sun-baked ochre sandstone mesas, white-barked *caatinga* trees, towering *mandacaru* & *xique-xique* cacti, underground crystal *chafarizes*, and cobalt-blue **Agrivoltaic Pergolas** shading lush community melon/caju agroforestry beds.
- **Audio Groove (`xote`):** Syncopated Northeastern *zabumba* low-high pulse + crisp metallic *triângulo* 16ths + warm dual-oscillator *sanfona* (accordion) melody brightening as cisterns fill.
- **Signature Hazards:**
  - **Act I (`solar_glare`):** Cyclic **Rajada de Sol a Pino** heatwaves sweep exposed sandstone every `7s` (`1.2s` amber horizon shimmer telegraph → `2.2s` heat wave causing slow + burn tick unless standing inside **Sombra Agrivoltaica** canopy pools; dashing across the flare front triggers **OLÉ!** + 3s Solar Overcharge `+25% Crit`).
  - **Act II (`drought` — Onda de Seca vs. Cisternas Solares):** Main meter: *Água & Energia do Povo* (`startPct: 20%`). Periodic drought waves superheat unshaded cells (hasting enemies `+20%` and slowing Gabriel); completing water deeds activates permanent **Cisterna & Agrofloresta** oases that cool surrounding blocks and regenerate `+1.5 HP/s`.
- **5 Map-Specific Enemy Archetypes:**
  1. **`Fiscal da Cerca` (`lobbyist` rusher):** Water-hoarding thug in mirrored aviators and dust coat swinging a heavy padlocked chain.
  2. **`Artilheiro do Caminhão-Pipa` (`mercenary` shooter):** Private water-cartel guard firing pressurized mud/brine slugs from a portable pump cannon.
  3. **`Drone Espantalho` (`disinfo_bot` swarm):** Rusted crow-shaped propaganda drone blasting heat-panic sirens.
  4. **`Corretor dos Ventos` (`influencer` buffer):** Predatory land-lease broker waving abusive 50-year wind contracts that project amber shields onto nearby guards.
  5. **`Guarda do Açude Privado` (`enforcer` shield):** Burly dam guard behind a riveted iron sluice-wheel riot shield.
- **Boss Roster (1 Act I Lieutenant + 3 Act II Mandate Bosses):**
  - *Act I Summit Lieutenant:* **Capataz do Açude Trancado** — guards the mesa reservoir valve; slams radial mud-shockwaves and fires 3-way brine bursts.
  - *Act II Boss 1 (2:00):* **O Coronel do Caminhão-Pipa** — rides an armored water-tanker cab; charges in straight lanes leaving slippery mud slicks.
  - *Act II Boss 2 (4:30):* **O Especulador Eólico** — wears a twin-turbine gyro-pack generating pushback gale rings that deflect slow projectiles.
  - *Act II Boss 3 Final (6:40):* **O Barão da Seca** — towering reservoir-mech hoarding a giant glass water tank on its back; cracking it unleashes a map-wide oasis bloom!
- **Signature Reward Weapon, Evolution & Ally:**
  - **Weapon:** **Turbina Sertaneja (`turbina_sertaneja`)** — Hurls curving boomerang wind-vortex blades that slice through packs and vacuum pickups/enemies slightly inward on return.
  - **Evolution:** **Parque Eólico Comunitário** *(requires Law `cisternas_agrivoltaicas` OR Passive `havaianas`)* — Fires 3 wide gale crescents that spawn lingering electrified dust-devil whirlwinds shredding enemy shields!
  - **Unlockable Ally:** **Engenheira de Cisterna** — Orbits Gabriel and drops refreshing solar-mist puddles every `4s` that cool heatwaves and heal `+6 HP`.
- **Civic Deeds (4) & Public-Policy Laws (2):**
  - *Deeds:* `Destrancar Açude Comunitário`, `Instalar Horta Agrivoltaica`, `Dessalinizador Solar da Vila`, `Cooperativa Eólica Justa`.
  - *Law 1:* **Cisternas & Agrofloresta Solar** *(ref: Programa Um Milhão de Cisternas / ASA)* — Oasis zones `+45%` wider, `+1.8 HP/s` regen, heatwaves `-35%` duration; evolves *Turbina Sertaneja*.
  - *Law 2:* **Arrendamento Eólico Justo** *(ref: Cooperativas de Energia Solar & Eólica no NE)* — `+22%` weapon knockback, `+25%` Gratitude from civic fixes, `-15%` enemy speed.
- **Visual Palette:** Bleached sandstone `#ebd5b3`, cracked red earth `#9a3412`, rusted iron `#57534e` **→** mandacaru emerald `#10b981`, photovoltaic cobalt `#0284c7`, caju gold `#facc15`, bougainvillea magenta `#db2777`.

---

### Map 6 — Corumbá das Águas (`pantanal`) • Planície Alagada & Bio-Corredores
- **Mandate / Chapter Role:** **Pacto das Águas & Biodiversidade** (Chapter 6 • Interstate Wetland Bio-Corridor)
- **Brazilian Biome:** **Pantanal (Tropical Wetland Savanna)** — Shimmering shallow floodplains dotted with giant *vitória-régia* water lilies, *ipê-roxo* & *carandá* palm hammocks (*cordilheiras*), timber eco-research piers, capybaras, and *tuiuiú* storks.
- **Audio Groove (`guarania`):** Rolling 6/8 *viola caipira* + *harpa pantaneira* dual-pluck arpeggios over deep water-gourd percussion and soft nocturnal tree-frog/bird harmonics.
- **Signature Hazards:**
  - **Act I (`lily_currents`):** Wide lagoon channels crossed via **Balsas & Vitórias-Régias Gigantes** while purple agro-toxin slicks drift downstream (`1.0s` upstream bubble warning → drifting toxic wave that can be dashed over for **OLÉ!** or bypassed via lily-pad stepping stones).
  - **Act II (`runoff` — Pluma de Agrotóxico vs. Biofiltros de Aguapé):** Main meter: *Pantanal Vivo* (`startPct: 35%`). Illegal drainage pipes periodically release creeping violet chemical plumes across wetland cells (halving healing & applying `-20%` speed); fixing **Biofiltros de Aguapé** permanently converts toxic cells into sparkling turquoise lily lagoons that grant Gabriel `+18%` glide speed!
- **5 Map-Specific Enemy Archetypes:**
  1. **`Trator de Valeta` (`lobbyist` rusher):** Compact mud-treaded trenching machine trying to drain wetland pockets.
  2. **`Pulverizador Clandestino` (`mercenary` shooter):** Hazmat agro-runner lobbing corrosive violet chemical globs.
  3. **`Drone Caçador` (`disinfo_bot` swarm):** Camouflaged poaching quadcopter darting in erratic S-curves with a laser snare.
  4. **`Despachante de Licença Falsa` (`influencer` buffer):** Smug broker in spotless safari whites stamping bogus green permits that shield nearby machines.
  5. **`Guarda da Cerca Elétrica` (`enforcer` shield):** Heavy mercenary carrying an insulated shock-gate riot shield.
- **Boss Roster:**
  - *Act I Summit Lieutenant:* **Chefe do Dique Clandestino** — blocks the headwater river mouth; sweeps mud-wave cones and lobs toxic barrels.
  - *Act II Boss 1 (2:00):* **O Rei do Veneno** — pressurized crop-sprayer walker leaving temporary violet hazard trails.
  - *Act II Boss 2 (4:30):* **O Atravessador de Fauna** — armored swamp-hovercraft deploying net-traps (destructible in 2 hits) and poaching drones.
  - *Act II Boss 3 Final (6:40):* **O Magnata da Drenagem** — giant twin-auger canal dredger attempting to suck water out of the central sanctuary plaza.
- **Signature Reward Weapon, Evolution & Ally:**
  - **Weapon:** **Esquadrão Tuiuiú (`drones_tuiuiu`)** — Biomimetic white-and-emerald glider drones swoop across the screen in V-formation, piercing lines of enemies and cleansing toxic ground cells beneath their flight path.
  - **Evolution:** **Corredor da Biodiversidade** *(requires Law `estatuto_pantanal` OR Passive `bandeira`)* — Doubles V-wing span, marks hit enemies **Exposed (+30% dmg)**, and drops healing lotus spores!
  - **Unlockable Ally:** **Bióloga de Campo** — Fires high-crit sensor darts that prioritize Elite/Influencer buffers first.
- **Civic Deeds (4) & Public-Policy Laws (2):**
  - *Deeds:* `Romper Dique Ilegal`, `Plantar Biofiltro de Aguapés`, `Resgatar Viveiro Silvestre`, `Passagem de Fauna Solar`.
  - *Law 1:* **Estatuto do Pantanal & Bioinsumos** *(ref: Programa Nacional de Bioinsumos / Proteção de Áreas Úmidas)* — Toxic plumes shrink `-45%`, biofilters purify `2×` radius, `+22%` weapon damage; evolves *Esquadrão Tuiuiú*.
  - *Law 2:* **Corredores Ecológicos & Ecoturismo** *(ref: ICMBio Corredores da Biodiversidade)* — Purified lagoons grant `+25%` move speed, `+25%` ally fire rate, `+20%` XP.
- **Visual Palette:** Stagnant olive `#3b4238`, toxic violet `#7e22ce`, dark peat `#451a03` **→** lagoon turquoise `#06b6d4`, lily-pad chartreuse `#84cc16`, pantanal sunset coral `#fb923c`, ipê-roxo `#e879f9`.

---

### Map 7 — Porto Verde (`atlantica`) • Mata Atlântica Costeira & Metrópole Portuária
- **Mandate / Chapter Role:** **Autoridade Metropolitana & Portuária** (Chapter 7 • Green Transit, Hillside Resilience & Clean Industry)
- **Brazilian Biome:** **Serra do Mar (Coastal Mata Atlântica) & Port Metropolis** — Lush steep Atlantic Forest granite hillsides (*morros*) meeting historic azulejo viaducts, bustling container terminals, solar cable-cars (*teleféricos*), and sleek electric **VLT** tram avenues (inspired by Santos / Rio / São Paulo coast).
- **Audio Groove (`samba_funk`):** Crisp *tamborim* syncopated clave + melodic *cuíca*-style pitch-bent synth + percussive *cavaquinho* pluck + punchy funk-carioca sub-bass!
- **Signature Hazards:**
  - **Act I (`cargo_rail`):** Automated port cargo-rail tracks cut across viaduct terraces (`1.1s` crossing bell + flashing amber rail strip → fast container flatcar glides across, bowling over **both enemies and players** unless dodged for **OLÉ!**).
  - **Act II (`smog_gridlock` — Inversão Térmica & Pedágios vs. VLT Tarifa Zero):** Main meter: *Metrópole Limpa* (`startPct: 25%`). Diesel freight lobbies blanket avenues in grey smog clouds (spawning toll-barricades and buffing ranged mercenaries); liberating transit deeds powers up **Trilhos de VLT Solar** where friendly golden light-rail trams periodically sweep the avenues, crushing enemies and dispersing smog!
- **5 Map-Specific Enemy Archetypes:**
  1. **`Cobrador da Máfia do Pedágio` (`lobbyist` rusher):** Corrupt transit-cartel thug swinging a striped metal toll-barrier pole.
  2. **`Segurança do Pátio Cinza` (`mercenary` shooter):** Black-market container-yard guard firing stun-slugs from behind hazard vests.
  3. **`Drone de Entrega Pirata` (`disinfo_bot` swarm):** Overloaded neon-orange quadcopter dive-bombing with spark parcels.
  4. **`Lobista do Diesel` (`influencer` buffer):** Suit-and-hard-hat oil lobbyist puffing dark exhaust-shield rings onto nearby squads.
  5. **`Demolidor Imobiliário` (`enforcer` shield):** Heavy exo-vest guard carrying a reinforced concrete-and-rebar slab shield.
- **Boss Roster:**
  - *Act I Summit Lieutenant:* **Gerente do Terminal Clandestino** — fights atop the harbor crane overlook with container-drop circle telegraphs and sweeping hook arcs.
  - *Act II Boss 1 (2:00):* **O Barão do Pedágio** — armored luxury SUV turret dropping lines of toll barricades across streets.
  - *Act II Boss 2 (4:30):* **O Rei da Especulação** — mobile wrecking-ball crane mech slamming heavy AoE craters.
  - *Act II Boss 3 Final (6:40):* **O Cartel do Porto Fóssil** — massive straddle-carrier port gantry firing multi-lane salvos until converted into the Green Tech Export Hub.
- **Signature Reward Weapon, Evolution & Ally:**
  - **Weapon:** **Bonde VLT Solar (`bonde_solar`)** — Summons a radiant emerald-gold light-rail energy carriage that charges straight through the densest enemy line with massive knockback and barricade-shattering damage.
  - **Evolution:** **Malha Tarifa Zero** *(requires Law `tarifa_zero_vlt` OR Passive `cafezinho`)* — Dispatches twin crossing VLT trams in an `X` every volley, leaving golden commuter speed-tracks that boost Gabriel's fire rate & speed by `+25%`!
  - **Unlockable Ally:** **Engenheiro Cooperado** — Collects scrap from shattered props & bots, granting bonus Gratitude `✦` bursts and firing ricocheting rivet-bolts.
- **Civic Deeds (4) & Public-Policy Laws (2):**
  - *Deeds:* `Eletrificar Linha de VLT`, `Encosta Viva da Serra do Mar`, `Cooperativa de Reciclagem Tech`, `Estação Tarifa Zero`.
  - *Law 1:* **Tarifa Zero & Eletrificação de Frotas** *(ref: Cidades com Tarifa Zero no Brasil / Ônibus Elétricos)* — `+18%` move speed, `-20%` weapon cooldowns, VLT avenue sweeps `+40%` more frequent; evolves *Bonde VLT Solar*.
  - *Law 2:* **Encostas Vivas & Restauração Atlântica** *(ref: Pacto pela Restauração da Mata Atlântica)* — `+35` Max HP, smog clears `50%` faster, liberating a district triggers a healing shockwave.
- **Visual Palette:** Smog slate `#1e293b`, rust container `#c2410c`, concrete grey `#64748b` **→** Serra do Mar emerald `#059669`, Atlantic bay blue `#0284c7`, azulejo cream-gold `#fef3c7`, manacá blossom pink-violet `#ec4899`.

---

### Map 8 — Serra Geral: Cúpula 2030 (`araucaria`) • Planalto das Araucárias & Rede Continental
- **Mandate / Chapter Role:** **Cúpula Global Solarpunk 2030** (Chapter 8 • Grand Campaign Finale — Continental Clean Grid & Open-Science Accord)
- **Brazilian Biome:** **Mata de Araucárias & Cânions dos Campos de Cima da Serra (Sul)** — Dramatic basalt canyon cliffs with silver waterfalls, silhouette groves of iconic umbrella-crowned *Araucária* pines, timber-and-glass geodesic Eco-Summit domes, and golden HVDC clean-energy transmission relays linking all of South America.
- **Audio Groove (`milonga_epica`):** Driving Southern *bombo legüero* 3+3+2 pulse + heroic *gaita ponto* accordion + soaring Solarpunk brass synth that weaves melodic callbacks to Goiânia's *Baião* and Brasília's *Marcha* in Phase 3!
- **Signature Hazards:**
  - **Act I (`minuano_conduits`):** **Vento Minuano & Relés Hidrossolares** — Highland frost-wind gusts push diagonally across canyon bridges while pairable **Clean-Grid Pylons** let Gabriel strike/touch two relays to discharge a screen-clearing golden arc across the terrace (while enemy saboteurs attempt to overload them into crimson EMP rings!).
  - **Act II (`grid_sabotage` — Sabotagem de Blefe vs. Rede Continental 2030):** Main meter: *Acordo Global 2030* (`startPct: 30%`, `threatMult: 1.38`). Transnational fossil/patent saboteurs drop **Torres de Blefe (Blackout Jammers)** that shroud blocks in frost-fog and drain the Summit meter; activating **Subestações Hidrossolares** links live golden energy tethers between liberated buildings that sear enemies crossing the grid!
- **5 Map-Specific Enemy Archetypes:**
  1. **`Sabotador de Subestação` (`lobbyist` rusher):** Corporate grid-raider in insulated stealth gear rushing relays with an EMP crowbar.
  2. **`Contratado Offshore` (`mercenary` shooter):** Elite silver-armored mercenary firing cryo-EMP bolts that briefly slow turn/move speed.
  3. **`Enxame Deepfake` (`disinfo_bot` swarm):** Glitching holographic cube-drones projecting counterfeit alert icons.
  4. **`Consultor de Patente Fechada` (`influencer` buffer):** Monocle-visor corporate envoy projecting hexagonal violet "IP-Lock" shields over squads.
  5. **`Mecha Quebra-Rede` (`enforcer` shield):** Heavy corporate security frame carrying a refractive prism shield (blocks frontal basic shots; shattered instantly by `Transparency` beams, `Slam`, or flanking!).
- **Boss Roster (Grand Finale):**
  - *Act I Summit Lieutenant:* **Comandante do Blefe Energético** — guards the canyon suspension bridge to the Summit Dome with rotating cross-lasers and frost-ring slams.
  - *Act II Boss 1 (2:00):* **O Diretor de Deepfake** — conjures 2 translucent holographic decoys alongside himself (any `Transparency` hit exposes the real boss in bright cyan!).
  - *Act II Boss 2 (4:30):* **O Barão do Monopólio Tech** — drops 2 tethered Patent Pylons that shield him by 60% until shattered (rewarding mobile target-switching).
  - *Act II Boss 3 — TRUE CAMPAIGN FINAL BOSS (6:40):* **O Consórcio Fóssil Global** — monumental 3-stage corporate mega-rig attempting to black out the 2030 Summit; defeating him triggers the **8-Biome Brazil 2030 Ending Comic** celebrating every restored region from Goiânia to the Araucária canyons!
- **Signature Reward Weapon, Evolution & Ally:**
  - **Weapon:** **Arco Hidrossolar (`arco_hidrossolar`)** — Projects a continuous crackling clean-energy tether between Gabriel and his nearest Ally (or central Summit spire), slicing every enemy clotheslined by the beam as you move!
  - **Evolution:** **Integração Continental 2030** *(requires Law `rede_limpa_integrada` OR Passive `espirito_mutirao`)* — Links Gabriel and **all active allies** into a blazing golden-cyan polygon web of clean power that pulses shockwaves every `2.5s`!
  - **Unlockable Ally:** **Cientista de Código Aberto** — Emits an open-source haste aura (`+18%` weapon & skill cooldown speed) and fires piercing prism bolts.
- **Civic Deeds (4) & Public-Policy Laws (2):**
  - *Deeds:* `Religar Interligação Continental`, `Banco de Sementes de Araucária`, `Desmascarar Central Deepfake`, `Assinar Tratado de Ciência Aberta 2030`.
  - *Law 1:* **Rede Elétrica 100% Limpa & Integrada** *(ref: ONS / Integração Energética Renovável)* — Grid tethers deal `+50%` damage, `+22%` weapon area, blackout jammers drain `-45%` slower; evolves *Arco Hidrossolar*.
  - *Law 2:* **Ciência Aberta & Soberania Digital** *(ref: Ciência Aberta / Software Público Livre)* — `+25%` XP, `+18%` cooldown haste, all allies gain `+30%` damage & shield-pierce.
- **Visual Palette:** Basalt canyon slate `#1e293b`, frost silver `#cbd5e1`, jammer violet `#4c1d95` **→** araucária pine `#065f46`, waterfall cyan `#22d3ee`, highland sunset gold `#f59e0b`, summit aurora `#fde047`.

---

## 6. Summary Matrix: 8-Map Campaign Progression (Maps 1–8)

| # | Map ID | City / Region | Biome | Mandate Tier | Groove | Act I Terrace Hazard | Act II Arena Hazard | Signature Reward Weapon / Ally |
|---:|---|---|---|---|---|---|---|---|
| **1** | `goiania` | Goiânia (GO) | Cerrado Urbano | Prefeitura | `baiao` | Solar Wind Haste Pads | Urban Barricades | Starter Kits (`Pulso`, `Lança`, `Dumont`, `Ciclovia`) |
| **2** | `river` | Maré Alta (PA/AM) | Estuário & Mangue | Governo do Estado | `carimbo` | Tidal Channels & Bridges | Rising Flood Tide | Allies: `Boto Guardião` + `Rede Comunitária` |
| **3** | `fire` | Serra do Fogo (AM) | Floresta Amazônica | Força-Tarefa Federal | `boi` | Volcanic Ember Vents | Spreading Wildfire & Camps | Weapon: `Avião-Tanque` + Ally: `Brigadista` |
| **4** | `congress` | Brasília (DF) | Esplanada Cerrado | Presidência (Votação) | `marcha` | Rotating Security Lasers | Plenary Caucus Vote Tug-of-War | Weapon: `Caneta da Reforma` + *Mandato Livre* |
| **5** | `caatinga` | Chapada do Sol (NE) | Caatinga & Sertão | Consórcio Semiárido | `xote` | Sun-Glare Squalls & Shade Pergolas | Drought Heatwaves vs. Cistern Oases | Weapon: `Turbina Sertaneja` + Ally: `Eng. de Cisterna` |
| **6** | `pantanal` | Corumbá das Águas (MS/MT) | Pantanal Alagado | Pacto das Águas | `guarania` | Lily-Pad Rafts & Toxic Currents | Pesticide Plumes vs. Aguapé Biofilters | Weapon: `Esquadrão Tuiuiú` + Ally: `Bióloga de Campo` |
| **7** | `atlantica` | Porto Verde (SP/RJ) | Mata Atlântica & Porto | Autoridade Metropolitana | `samba_funk` | Port Cargo-Rail Viaducts | Diesel Smog & Tolls vs. VLT Trams | Weapon: `Bonde VLT Solar` + Ally: `Eng. Cooperado` |
| **8** | `araucaria` | Serra Geral 2030 (RS/SC/PR) | Mata de Araucárias & Cânions | Cúpula Global 2030 | `milonga_epica` | Frost Gales & Relay Arc Pylons | Blackout Jammers vs. Continental Clean Grid | Weapon: `Arco Hidrossolar` + Ally: `Cientista Aberta` |
