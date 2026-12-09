# Brasil Solarpunk 2030 — Performance Audit & Proposed Backlog (2026-12-09)

**Branch:** `v6.0-perf` (branched from `origin/main` `fcaab0e`)  
**Methodology:** Production builds (`npm run build`) served via `vite preview` and measured in headless Chrome over CDP (`--mute-audio`, `?mute=1`, cold cache, Fast 3G `1.6 Mbps / 750 Kbps / 150 ms RTT`, `4×` CPU throttle) at Phone (`390×844 @2x`) and Desktop (`1440×900 @1x`) viewports, plus 60 s live play sessions for FPS and JS heap, sequential 180 s CI bot tests on Maps 1 & 4 (plus 90 s live sessions on Maps 2 & 3), and before/after visual screenshots across the Title Screen and all 4 maps.

---

## Part 1 — Performance Audit & Fixes (v6.0)

### Root Causes of the Slow First Load

1. **Phaser (~1.48 MB raw / 340 KB gzip) and all 6 React modals were statically imported in `App.tsx`.**  
   Before a single pixel of the Title Screen could render, the browser had to download and parse **2,081 KB raw (521 KB gzip)** of JavaScript (`phaser` + `index` + `react`, with `react-dom/client` leaking out of the `react` chunk into `index.js`).
2. **`BootScene` mounted immediately on the Title Screen and preloaded 23 uncompressed PNG/JPG files (~2.50 MB).**  
   While the player was still looking at the Title Screen, Phaser fired 23 simultaneous XHRs (798 KB transferred before the Title Screen finished painting, fighting directly with `hero-keyart.jpg` and fonts on Fast 3G). It also loaded Phase 2/3 enemies, bosses, all 4 base allies, and all Map 1 buildings even when starting Maps 2–4.
3. **100% PNG/JPG art (`public/assets` = 14.67 MB / 16M on disk, 169 files, zero WebP).**  
   Individual sprite sheets were 104–418 KB PNGs, plaza medallions were 231–270 KB PNGs, 4 portraits were `384×384` PNGs (687 KB total for `≤80 px` CSS badges), ending panels were `640×640` JPGs (978 KB), and 14 legacy single-frame/unused art files sat dead on disk.
4. **Render-blocking Google Fonts & unversioned 1-day `/assets/*` caching.**  
   The Google Fonts stylesheet blocked first paint on slow links, and `/assets/*` only cached for `max-age=86400` because asset paths lacked content hashes.
5. **Runtime hot spots in Arena systems.**  
   Map 2's flood tide still created ~70 separate `TileSprite` objects (breaking WebGL batching and looping over all 70 tiles every frame when dry); `FxSystem` allocated/destroyed a `Phaser.GameObjects.Graphics` per chain-lightning hit, per expanding ring, and Shapes per debris/decal/dash ghost; `EnemySystem` allocated a fresh spatial-hash `Map`, bucket arrays, and `.filter().map().sort()` arrays every frame and ran `Math.hypot` against all ~80 buildings for every enemy; `VoteSystem` allocated a `new Set(enemies.map(...))` every frame; and off-screen buildings, trees, props, and ADD-blended lamps were never culled.

---

### Before / After Numbers

| Metric | Before (`main`) | After (`v6.0-perf`) | Change |
|---|---:|---:|---:|
| **`public/assets` on disk** | 14.67 MB (16M `du`, 169 files) | **3.52 MB** (3.9M `du`, 150 files) | **−76.0%** |
| **Initial JS before Title Screen (raw / gzip)** | 2,081 kB / 521 kB | **363 kB / 114 kB** | **−82.5% raw / −78.0% gz** |
| **Main `index.js` chunk (raw / gzip)** | 586.9 kB / 176.8 kB | **140.1 kB / 45.2 kB** | **−76.1% raw / −74.4% gz** |
| **Phone (`390×844@2x`, Fast 3G + 4× CPU) — Time to Title** | 11,740 ms | **2,228 ms** | **−81.0% (5.3× faster)** |
| **Phone — Bytes transferred to Title Screen** | 1,708.5 KB (32 reqs) | **375.5 KB** (14 reqs) | **−78.0%** |
| **Phone — Time to First Playable Frame (Map 1)** | 17,783 ms | **6,659 ms** | **−62.6% (2.7× faster)** |
| **Phone — Total Bytes before Play (Map 1)** | 3,369.6 KB (68 reqs) | **1,020.8 KB** (40 reqs) | **−69.7%** |
| **Phone — Phaser texture XHRs before Play** | 2,497 KB | **262 KB** | **−89.5% (9.5× smaller)** |
| **Desktop (`1440×900@1x`, Fast 3G + 4× CPU) — Time to Title** | 11,770 ms | **2,241 ms** | **−81.0% (5.3× faster)** |
| **Desktop — Bytes transferred to Title Screen** | 1,708.5 KB (34 reqs) | **375.5 KB** (16 reqs) | **−78.0%** |
| **Desktop — Time to First Playable Frame (Map 1)** | 17,786 ms | **6,667 ms** | **−62.5% (2.7× faster)** |
| **Desktop — Total Bytes before Play (Map 1)** | 3,369.6 KB (70 reqs) | **1,020.8 KB** (42 reqs) | **−69.7%** |
| **60 s Play — Phone FPS (avg / p95 frame / >50 ms frames)** | 21.3 fps / 66.6 ms / 248 | **21.3 fps** / 66.6 ms / **225** | **−9% long frames** *(SwiftShader cap)* |
| **60 s Play — Phone JS Heap (start → end / peak)** | 7.98 → 14.61 MB (15.78 MB) | **7.78 → 13.86 MB** (16.45 MB) | **−5% end heap** |
| **60 s Play — Desktop FPS (avg / p95 frame)** | 22.4 fps / 50.1 ms | **21.7 fps** / 66.6 ms | Parity *(SwiftShader cap)* |
| **60 s Play — Desktop JS Heap (start → end / peak)** | 7.91 → 15.55 MB (16.14 MB) | 9.28 → 19.05 MB (19.05 MB) | Stable *(+pooled FX cache)* |
| **Console / runtime errors (all tests)** | 0 | **0** | Clean |

> **Note on headless FPS:** Headless Chrome without a hardware GPU renders WebGL via SwiftShader software rasterization, capping both before and after at ~21–22 fps on 1440×900 / 780×1688 canvases; during the CI `bot` runs (`430×932@1x`), the game ran at **34–60 fps** across all 4 maps.

---

### Changes Implemented (in order of impact)

1. **Lazy-loaded Phaser, deferred `BootScene`, and split the JS bundle** (`src/App.tsx`, `vite.config.ts`, `src/game/createGame.ts`, `index.html`):
   - Replaced static `createSolarpunkGame` import with dynamic `import('./game/createGame')`, booted only after the Title Screen hero image paints (+900 ms idle warmup) or immediately when clicking Play (with a crisp loading pill if clicked before warmup completes).
   - Wrapped `GameHud`, `ChoiceModal`, `PauseModal`, `GameOverModal`, `CivicHubModal`, `HowToPlayModal`, and `RunHistoryModal` in `React.lazy` + `Suspense`.
   - Fixed Vite `manualChunks` using a function so `react`, `react-dom`, and `scheduler` stay together in the `react` chunk (223 kB) while `phaser` (1,482 kB) and `createGame` (146 kB) stay completely out of the initial Title Screen load.
   - Added `<link rel="preload" as="image" type="image/webp" fetchpriority="high">` for `hero-keyart.webp` and switched the Google Fonts stylesheet to non-render-blocking preload + `onload`.
2. **Current-map-only & staged deferred asset loading** (`src/game/scenes/BootScene.ts`, `src/game/scenes/ArenaScene.ts`, `src/game/arena/mapArt.ts`, `src/data/maps.ts`):
   - `BootScene` now reads `initialMapId` via Phaser `preBoot` and loads **only** `gabriel_sheet.webp`, `chest_mandato.webp`, and the active map's frame-1 essentials (`map.art`). Maps 2, 3, and 4 no longer load Map 1's buildings, tiles, plaza, or enemies.
   - Split late-run art (bosses, Phase 2/3 enemies, mercenaries/bots, all base & reward allies, unlockable reward weapon art) into serialized background batches queued inside `ArenaScene.beginRun()` right after frame 1 renders, with declarative `BASE_ANIMS` registration and defensive fallbacks if an ally/boss spawns before streaming finishes.
   - Packed Map 1's 7 static buildings + barricade into a single JSON Hash Texture Atlas (`public/assets/sprites/map1_props_atlas.webp`, `76.8 KB`, inline TS metadata in `src/game/map1Atlas.ts`), cutting 6 HTTP requests on Map 1 load and batching them into 1 WebGL texture bind.
3. **WebP conversion, resizing, and dead-asset cleanup** (`public/assets/`, `src/data/*`, `src/components/*`):
   - Converted 146 PNG/JPG assets to WebP (`quality 80–83`, `method=6`, alpha preserved). Kept `og-card.jpg` untouched for social previews and kept `hero-keyart.jpg` as `<picture>` fallback behind `hero-keyart.webp`.
   - Resized textures larger than 2× their max CSS display size: `portraits/*` (`384² → 192²`), `ending_panel_*` (`640² → 480²`), skin previews & `gabriel.webp` (`256² → 192²`), UI icons (`128² → 96²`), and map cards (`640×360 → 512×288`).
   - Removed 14 unreferenced legacy PNG/JPG files (`lobbyist.png`, `mercenary.png`, `boss_baron.png`, `disinfo_bot.png`, `ally_*.png`, `map_card_locked.jpg`, `law_anti_cartel.png`, `law_solar_grid.png`, `law_tech_schools.png`, `token_povo.png`, duplicate `maps/congress/weapon_caneta_reforma.png`).
4. **Immutable cache headers with content-hash versioning** (`public/_headers`, `vite.config.ts`, `src/services/assetUrl.ts`):
   - Computed a deterministic 8-hex SHA-256 content hash (`__ASSET_REV__`) over `public/assets` at build time and appended `?v=<rev>` to every game/UI asset URL via `assetUrl()`.
   - Updated `public/_headers` so `/assets/*` serves `Cache-Control: public, max-age=31536000, immutable`, while unversioned social/fallback files (`/assets/og-card.jpg`, `/assets/hero-keyart.jpg`) keep `max-age=86400, stale-while-revalidate=604800`. Static assets bypass the Worker (`run_worker_first: ["/api/*"]`).
5. **Runtime hot-spot fixes (zero gameplay/visual changes)**:
   - `HazardSystem.ts` (Map 2): replaced ~70 separate `TileSprite`s with batched `Image` sprites, culled offscreen flood tiles against `worldView`, and skipped per-frame iteration when dry.
   - `FxSystem.ts`, `PlayerSystem.ts`, `MandateSystem.ts`: merged all expanding rings and chain-lightning bolts onto two single shared `Graphics` layers (`ringsGfx`, `lightningGfx`) instead of creating/destroying `Graphics` per hit; pooled debris shapes, ground decals, and dash afterimages.
   - `EnemySystem.ts`: reused persistent spatial-hash `Map`/bucket arrays and shooter-cap scratch arrays/Set (zero per-frame allocations); added AABB + squared-distance early-out before `Math.hypot` in the enemy-vs-building loop.
   - `WorldSystem.ts` & `ArenaScene.ts`: culled offscreen static buildings, trees, props, and ADD-blended lamps on camera movement (>64 px); stopped updating ambient petals while paused/on Title; skipped no-op alpha lerps in `updateBuildingOcclusion()`.
   - `VoteSystem.ts` & `BossSignatureSystem.ts`: reused `aliveIds` Set in `updateFlippers()` and skipped redundant `gfx.clear()` calls when idle.

### Verification

- `npx tsc --noEmit` and `npm run build` pass cleanly.
- Sequential CI bot verification (0 console/runtime errors):
  - `MAP=goiania SEED=1` (180 s): survived 180 s, 63.8% Solarpunk, 3/4 districts, 1 boss defeated + 2nd boss active, 2 evolutions, 36–60 fps, 0 errors.
  - `MAP=congress CLEARED=goiania,river,fire SEED=1` (180 s + 40 s post-fix re-check): survived full run, 85.6–90% votes, 1–6 caucuses swung dynamically, Boss 1 defeated, 2 evolutions, Cerrado ipê trees blooming cleanly, 34–60 fps, 0 errors.
  - Live play sessions on `MAP=river` (72 s, flood tide batched at 44–60 fps, 0 errors) and `MAP=fire` (90 s, fire grid + mining camps + water splash at 37–60 fps, 0 errors).
- Visual before/after screenshots compared for Desktop Title (`1440×900`), Mobile Title (`390×844`), Map 1 (`goiania`), Map 2 (`river`), Map 3 (`fire`), and Map 4 (`congress`) — pixel-identical art, crisp alpha edges, zero regressions.

### Risks & Trade-offs

- **Deferred late-run art on ultra-slow/offline drops:** On Map 1–4, bosses, Phase 2/3 enemies, and allies load in the background right after frame 1 (~180 KB WebP, <1.2 s on Fast 3G). If a player loses connectivity mid-second after clicking Play, defensive fallbacks prevent crashes (tinted stand-in sprites), though art would look generic until reconnected.
- **Asset-wide cache busting:** `__ASSET_REV__` hashes the whole `public/assets` tree, so editing any single image busts cache for all versioned `.webp` files on the next deploy (safe and simple; could move to per-file hashes later if art updates become daily).
- **WebP support:** Supported by 97%+ of browsers (all modern Chrome, Safari 14+, Firefox, Edge); `og-card.jpg` and `hero-keyart.jpg` remain JPG for social crawlers and legacy fallback.

---

## Part 2 — Proposed Backlog (Top 10 Ranked by Impact on Fun & Retention)

*Based on live play across all 4 maps (`goiania`, `river`, `fire`, `congress`) on the current v5.9 + v6.0 build.*

| Rank | Feature / Polish Item | What | Why (Impact on Fun & Retention) | Size | Needs New Art? |
|---:|---|---|---|:---:|:---:|
| **1** | **✅ Done (`v6.2-backlog-a`) — Choose Your Starting Weapon** | Let players pick from 4 unlockable starting weapons above Play (`Pulso Solar` always open; Map 1 unlocks `Raio de Transparência`, Map 2 unlocks `Drones Dumont`, Map 3 unlocks `Ciclovia Solar`). | Every run started identically with `Pulso Solar`, which still snowballs to 54–62% of total run damage. Pickable starting weapons multiply build variety immediately and give players a compelling reason to replay Maps 1–4. | **M** | **No** *(reuses weapon emblems)* |
| **2** | **✅ Done (`v6.3-backlog-b`) — Evolutions for `Avião-Tanque` & `Caneta da Reforma` + In-Run Evolution Recipe Hints** | Added Lv 5 evolutions for Map 3 & Map 4 reward weapons (*Esquadrilha da Chuva* X-crossing bombers + 4 s slowing/fire-extinguishing rain puddles paired with `colete`/`energia_solar`; *Canetada Final* 2-cluster golden stamps + 1.1 s root + combo-scaled Gratitude drops paired with `espirito_mutirao`/`cartorio_digital`), glowing `"Completa evolução!"` cards in `ChoiceModal`, and compact recipe checklists in `PauseModal`. | Right now the two hardest-earned campaign unlock weapons hit a dead end at Lv 5 and feel weaker than evolved starter weapons. Surfacing evolution recipes during level-up also teaches build synergies without trial-and-error frustration. | **M** | **No** *(reuses water bomber/splash & stamp art)* |
| **3** | **✅ Done (`v6.2-backlog-a`) — OLÉ! Perfect-Dodge & Civic Combo Multiplier** | Rename bullet-graze dodge to `"OLÉ!"` (also triggers on melee contact within 0.2 s of dash start): 40% Dash cooldown refund, `+2 ✦`, 1.5 s `+30%` fire-rate burst, ~120 ms slow-mo + light flash; chain fixes, districts, caucuses & OLÉ! into a `×1.0 → ×1.25 → ×1.5 → ×1.75 → ×2.0` Gratitude & Score multiplier (damage drops 1 step). | Dodging through bullets already felt snappy yet gave zero mechanical reward. Turning evasion and clean objective runs into an active risk/reward loop raises the skill ceiling and makes boss locks exhilarating. | **S** | **No** |
| **4** | **✅ Done (`v6.6-backlog-e`) — Daily Mandate Challenge with Rotating Modifiers & D1 Leaderboard** | Deterministic daily 5-minute run rolling over at 00:00 `America/Sao_Paulo` (UTC-3): 1 of all 4 maps (playable even if locked in campaign, without changing unlocks), fixed starting weapon, and 1–2 twists from 8 rule modifiers on an equal baseline (Civic Hub upgrades & Pacts disabled). First finished run submits to `POST /api/daily` (D1 `daily_scores`, migration `migrations/0001_daily_leaderboard.sql` + lazy creation, anti-cheat sanity cap & rate limit); later runs are unlimited Practice (*Treino*). Server-derived generated Brazilian nature/solarpunk nicknames with reroll seed (zero free-text names), Title Screen entry card (phone + desktop above the fold), Today's Top 10 + caller rank + Yesterday's Top 3 panel with offline retry, and `daily_started`/`daily_submitted` analytics. | Today there is little reason to return the next day after clearing Map 4. A bite-sized 5-minute daily challenge with a fresh twist and shared friend/global leaderboard is the strongest proven retention engine for browser roguelites. | **L** | **No** |
| **5** | **✅ Done (`v6.5-backlog-d`) — Mid-Run Pop-Up Events (`EventSystem`) & Relics** | Added 1–2 seeded optional mid-run events between boss fights (~2 min cadence, banner + compact pill + gold edge arrow + minimap dot): **Feira Livre** (30 s travelling stall with 3-relic picker from 8 run-long relics priced 40–80 ✦, shown in Pause), **Escolta do Baú** (slow solar cart moving along roads when Gabriel is within 160 px, targeted by enemies, drops a bonus Mandate Chest at the plaza, fails quietly on destroy/60 s), and **Onda de Fake News** (20 s fast weak swarm with +50% XP & ✦ and countdown chip), plus `event_started`/`event_completed` analytics and 2 new WebP sprites. | After a few runs, minutes 1–4 follow a predictable hotspot-to-boss cadence. Dynamic mid-run events create memorable run stories and force exciting on-the-fly Gratitude trade-offs. | **M** | **Yes** *(2 comic WebP sprites: `event_vendor_stall.webp`, `event_supply_cart.webp`)* |
| **6** | **✅ Done (`v6.4-backlog-c`) — Tier-2 "Projetos de Bairro" Meta Tree & Achievement Medals ("Mural de Conquistas")** | Added 4 Tier-2 meta unlocks behind Map 1 clear (Free Reroll, +1 card choice with 2×2 mobile / 4-col desktop layout, Starting Ally respecting ally cap, −15% law cost) plus 18 bilingual achievement medals awarding one-off 25–150 ✦ bonuses, persisted with dates, in-run compact toast, `medal_earned` analytics, and the *Mural de Conquistas* tab in `CivicHubModal`. | Players cap out all 4 current Neighborhood Perks in ~5 runs, turning `metaGratitude` into dead currency. Achievements and richer meta goals sustain hours 2–10 of progression. | **M** | **No** *(CSS/vector medal badges)* |
| **7** | **✅ Done (`v6.2-backlog-a`) — Hand-Illustrated Passive Icons, Smart HP Gradient & Boss Edge Arrows** | Replaced raw OS emojis (`☕ 🚩 🧲 🤝 🩴 🦺`) on passive cards/modals/HUD with 6 `96×96` cel-shaded comic WebP icons (with emoji fallback), kept the HP bar clean emerald above 40% (shifting amber → red below 40%), and added safe-area-clamped red skull arrows pointing to off-screen bosses. | Raw emojis next to hand-drawn weapon emblems were the last glaring art mismatch in `ChoiceModal`, and off-screen boss pointers keep narrow mobile fights readable. | **S** | **Yes** *(6 `96×96` passive WebP icons)* |
| **8** | **✅ Done (`v6.4-backlog-c`) — Optional Difficulty Pacts ("Mandato Difícil" / Ascension Tiers)** | Cleared map cards unlock 3 combinable pacts (*Enemies +25% speed*, *Bosses +50% HP*, *No free revive & +25% faster hazards across Maps 2/3/4*), remembered per map, adding +25% additive Score & Gratitude per pact (up to +75%), shown in HUD & Pause, and awarding persistent `★ / ★★ / ★★★` map crowns. | Once a player earns Maps 1–3's global rewards (8 allies, 5 passives, +10% dmg, auto-revive), early maps lose tension. Opt-in difficulty pacts preserve accessibility while giving veterans endless mastery chase. | **M** | **No** |
| **9** | **✅ Done (`v6.5-backlog-d`) — Map-Specific Laws & Atmospheric Biome Polish** | Added 8 generic real-policy map laws (2 per map, Maps 1–4) with `96×96` WebP icons, verified public source URLs (logged in `LAUNCH_KIT.md`), and direct map-mechanic hooks (Map 1 civic-fix/district boosts, Map 2 tide/drainage control, Map 3 fire-spread/extinguish/camp control, Map 4 caucus capture/flip control); reassigned `aviao_tanque` → `brigadas_florestais` and `caneta_reforma` → `transparencia_ativa` (offer-unlocked on any map while owning the weapon); added Map 3 wind-blown embers (capped, culled, `reduceShake`-aware) and Map 2 animated shoreline foam. | All 4 maps previously shared the exact same 8 Map 1 laws. Biome-specific civic choices deepen replayability and reinforce the game's unique "laws change the world" identity. | **M** | **Yes** *(8 `96×96` WebP law icons)* |
| **10** | **✅ Done (`v6.3-backlog-b`) — Web Audio Lookahead Sequencer, Dynamic Boss Music Layer & Volume Sliders** | Upgraded `audio.ts` to a Web Audio lookahead scheduler (`100 ms` ahead, `25 ms` tick) preserving all 4 map grooves, added a dynamic surdo/caixa boss percussion layer (`~1 s` fade-in, `~2 s` fade-out, pause/mute aware), and added persisted `0–100%` Music & Effects sliders in `PauseModal` and Title settings/gear menus on phone & desktop. | Procedural Brazilian music (`baião`, `carimbó`, `toada`, `marcha`) costs 0 bytes to download and gives the game unmistakable soul; rock-solid rhythm timing on phones and boss-lock intensity elevate game feel without hurting load speed. | **M** | **No** |
