# Brasil Solarpunk 2030 — Expedition ARPG & 2-Act Cohesive Game Blueprint

> **Status:** Approved Design & Implementation Blueprint  
> **Scope:** Merging a new vertical-portrait **2.5D ARPG / Async-MMO mode ("Act I: Expedição")** with the existing **Arena Mandate roguelite ("Act II: Mandato")** into one cohesive, cleanly isolated game across all 4 maps (`goiania`, `river`, `fire`, `congress`).

---

## 1. Executive Vision & Reference Deconstruction

The goal is to elevate **Brasil Solarpunk 2030** from a single-mode top-down survivor roguelite into a cohesive **2-act chapter adventure** where players first explore each Brazilian region on foot in a tactile, vertical-portrait 2.5D ARPG/MMO style — meeting every villain archetype up close in 1-vs-few tactical fights, gathering Solarpunk resources, climbing multi-tier terrain, and equipping visible gear — before unlocking that region's chaotic **Arena Mandate** finale.

### Reference Mechanics Mapped to Solarpunk 2030

| Reference Feature | Solarpunk 2030 Adaptation ("Act I: Expedição") |
|---|---|
| Vertical layered map with cliffs, foliage, barrels & wooden ladders | **3-Tier Vertical Trail** per map connected by interactive **Ladders / Ramps** (`Tier 1 → Tier 2 → Tier 3`), cliff-wall depth occlusion, ambient lighting & biome props |
| Circular gathering ring on glowing world flora | **Civic & Solarpunk Resource Nodes** (auto-gather ring when standing near: Ipê Seed Pods, Solar Cells, Mangrove Saplings, Open-Data Drives) yielding crafting/upgrade materials & Gratitude |
| 1-vs-1 / 1-vs-few tactical fights with red telegraphed AoE cones | **Telegraphed Encounter Pockets**: introduces each map's 5 enemy types in readable packs with crimson ground cones, rush lanes, and shockwave rings — rewarding Dash & **OLÉ!** dodges |
| Directional slash arcs, active skills & floating damage numbers | **Auto-basic strike in range + manual Dash + 3 Active Skills** (Solar Arc, Transparency Lance, Civic Slam) with hitstop, knockback, and merged floating damage numbers |
| Glowing vertical loot pillars & in-world Level Up burst | **Rarity Loot Beams** (Comum / Raro / Épico / Solar) with floating item pills + on-field **LEVEL UP!** ring & stat bump |
| Character showcase + Inventory grid with visible gear swaps | **4-Slot Paper-Doll Hero Showcase** (**Visor / Manto / Ferramenta / Brasão**) with live visual layering over Gabriel, rarity borders, material upgrades, and capped Arena carryover perks |
| MMO nameplate & living world feel | **Solo ARPG + Async Cloudflare D1 Presence**: translucent fellow-builder silhouettes at campfires using deterministic anonymous nicknames + live **Global Brazil Restoration Bar** |

---

## 2. Codebase & Performance Audit Findings

An audit of the current repository (`main`) surfaced both major strengths and specific structural constraints we must respect:

### Strengths to Preserve
- **Rich existing content & art (`public/assets/`):** **4.0 MB on disk (166 files)**, already converted to WebP Q80–83 with content-hashed immutable caching (`__ASSET_REV__` in `vite.config.ts`). Includes **4 complete maps**, **20+ enemy spritesheets** (512×256, 2-frame walk/attack), **10+ boss spritesheets** (640×320), **5 Gabriel outfit sheets** (2048×256, 8-frame poses), grey/solar building pairs, 40+ icons, and 4 ending comic panels.
- **Fast initial load (`docs/PERF_AUDIT_2026-12-09.md`):** Initial JS before Title Screen is **363 kB raw / 114 kB gzip** because Phaser (~1.48 MB raw) and modals are lazy-loaded via dynamic `import()`.
- **Clean React ↔ Phaser bridge:** `src/game/eventBus.ts` (typed `gameBus`) + `src/game/hudStore.ts` (`useSyncExternalStore` at ~10 Hz so React HUD updates never re-render `App.tsx`).
- **Privacy-first Cloudflare Workers + D1 backend (`worker/index.ts`):** Uses a client-generated 128-bit hex key (SHA-256 hashed on server), deterministic anonymous nicknames (`generateDailyNickname`), zero free-text PII, lazy `ensureSchema()`, and per-IP/per-player rate limits.

### Architectural Coupling & Gaps Found
1. **`ArenaScene` (1,284 LOC) is a shared state bag for 16 systems:** Every system in `src/game/arena/systems/*` takes `constructor(readonly s: ArenaScene)` and mutates scene fields directly. Bolting ARPG gameplay into `ArenaScene` would create severe spaghetti and risk regressing Arena balance and smoke tests.
2. **`BootScene` hardcodes `this.scene.start('ArenaScene')`:** `createGame.ts` mounts `[BootScene, ArenaScene]` statically and `App.tsx` assumes one Phaser scene (`scene:ready` + `cmd:start`). Switching between **Expedition** and **Arena** cleanly requires a mode-aware scene router so inactive scenes are fully stopped (zero background update ticks, zero listener leaks).
3. **Reusable primitives live inside `ArenaScene` / `PlayerSystem` / `FxSystem`:** Floating world-space joystick, portrait camera zoom (`TARGET_WORLD_HEIGHT = 840`, `MIN_WORLD_WIDTH = 480`), pooled floating text/rings/debris/decals, and Gabriel's multi-pose animation & skin loader are currently locked inside Arena classes.
4. **No equipment/inventory schema in `PlayerProfile`:** `src/services/storage.ts` tracks `clearedMaps`, `metaLevels`, `equippedCosmetic`, `selectedStarter`, `mapCrowns`, and `earnedMedals`, but does not yet persist `clearedExpeditions`, `inventory`, `equippedGear`, `materials`, or `expeditionStats`.
5. **Visual flatness:** Current Arena maps tile a single 360×360 ground texture (`groundGrey` / `groundSolar`) with flat buildings. Achieving the reference video's depth in Phaser 3 requires layered 2.5D terrain strips (cliff faces, ledges, cast shadows, stairs/ladders, elevation-sorted Y-depth, and atmospheric light cones).

---

## 3. Architecture & Concern Isolation Plan

To keep **Act I (Expedição)** and **Act II (Mandato)** completely decoupled while sharing core engine utilities, content data, and hero state:

```text
src/
  data/
    maps.ts                     # Shared 4-map metadata, art manifests, enemy rosters
    enemies.ts                  # Shared enemy definitions
    gear.ts                     # NEW: 4-slot Equipment catalog, rarities, crafting & Arena perk caps
    expeditions.ts              # NEW: 4-map 3-tier vertical trail layouts, pockets, nodes, lieutenants, story beats
  game/
    createGame.ts               # Mounts [BootScene, ArenaScene, ExpeditionScene]
    eventBus.ts                 # Namespaced events: scene:*, cmd:launch_mode, arena (existing), exp:* (new)
    hudStore.ts                 # Existing Arena HUD store (untouched)
    expeditionHudStore.ts       # NEW: Independent useSyncExternalStore for Expedition HUD
    shared/                     # NEW: Mode-agnostic Phaser primitives (zero Arena/Expedition imports)
      camera.ts                 # Portrait zoom math, safeShake, hitstop/slowmo helpers
      joystick.ts               # World-space floating touch joystick + WASD/Arrow vector reader
      fxPool.ts                 # Pooled floating text, expanding rings, slash arcs, debris & decals
      heroAvatar.ts             # Gabriel sprite, skin/cosmetic loader, aura, shadow, squash/stretch, poses
      mapLoader.ts              # On-demand MapDef art + skin animation loader
    scenes/
      BootScene.ts              # Loads shared textures + initial map art, routes to requested mode scene
      ArenaScene.ts             # Existing Act II Survivor scene (receives bounded gearPerks on StartRunConfig)
      ExpeditionScene.ts        # NEW: Act I 2.5D Vertical ARPG scene (fully isolated lifecycle)
    arena/                      # Existing 16 Arena systems (zero Expedition coupling)
    expedition/                 # NEW: Isolated Act I ARPG systems
      types.ts                  # Expedition entities, tiers, ladders, telegraphs, loot pillars, ghosts
      systems/
        TerrainSystem.ts        # 3-tier 2.5D cliff/ledge world, Y-depth sorting, biome props & lighting
        LadderSystem.ts         # Interactive climbable ladders/ramps between elevation tiers & checkpoints
        CombatSystem.ts         # Auto-basic in range, Dash/OLÉ!, 3 active skills, hitstop & slash VFX
        EncounterSystem.ts      # 1-vs-few mob pockets, AI states, overhead HP/names, red AoE telegraphs
        GatheringSystem.ts      # Auto-gather circular progress rings & biome resource drops
        LootSystem.ts           # Glowing vertical rarity pillars, pickup physics & Level Up burst
        PresenceSystem.ts       # Async MMO builder ghosts at camps & floating preset cheers
  components/
    TitleScreen.tsx             # Updated: 2-Act chapter switcher (Act I Expedição / Act II Mandato) + Gear button
    LoadoutSheet.tsx            # Updated: Act I / Act II selector per map + unlock indicators
    ExpeditionHud.tsx           # NEW (lazy): Portrait ARPG HUD (HP/XP/Tier, 3 Active Skills + Dash, Global Bar)
    GearShowcaseModal.tsx       # NEW (lazy): Paper-Doll Gabriel showcase + Inventory grid + Upgrade + Arena Perks
    ExpeditionResultModal.tsx   # NEW (lazy): Chapter Clear card (Loot summary, "Proceed to Act II: Arena Mandate!")
  services/
    storage.ts                  # Extended PlayerProfile (backward-compatible v2→v3 defaults)
    worldPresence.ts            # NEW: Client for /api/world/state & /api/world/presence with offline fallback
worker/
  index.ts                      # Extended with /api/world/state & /api/world/presence (D1 backed)
migrations/
  0002_world_presence.sql       # NEW: world_presence + world_stats D1 tables
```

### Strict Isolation Guarantees
1. **Mutual Exclusion of Scenes:** Starting `ExpeditionScene` calls `scene.stop('ArenaScene')` (and vice-versa). Each scene cleans up its `gameBus` listeners in `shutdown()`.
2. **Zero Cross-Mode State Leakage:** `ExpeditionScene` never imports from `src/game/arena/*`; `ArenaScene` never imports from `src/game/expedition/*`. They communicate with React strictly through `gameBus` and share only immutable data (`src/data/*`) and `src/game/shared/*`.
3. **Preserved Lazy-Loading Budget:** `ExpeditionHud`, `GearShowcaseModal`, and `ExpeditionResultModal` are `React.lazy()` loaded. Phaser remains dynamically imported only on interaction/warmup.

---

## 4. Cohesive 2-Act Story & 4-Map Design Bible

### Progression & Backward Compatibility
- **New players:** Map 1 (`goiania`) **Act I: Expedição** is open immediately. Clearing a map's **Act I** (defeating its Tier 3 Lieutenant) unlocks that map's **Act II: Mandato (Arena)**. Clearing **Act II** unlocks the next map's **Act I** (`goiania` → `river` → `fire` → `congress`).
- **Returning players:** Any map already in `profile.clearedMaps` automatically keeps its **Act II** unlocked (never locking out progress players already earned), while inviting them to play **Act I** to earn gear and lore!
- **Daily Challenge ("Desafio do Dia"):** Always open regardless of chapter progression, with gear perks standardized off for leaderboard integrity.

### Per-Map 3-Tier Vertical Trail Breakdown (3–5 min per chapter)

Each Expedition map is a **vertical 2.5D ascent** (`width: 960 world px`, `height: 2460 world px`) divided into **3 elevated terraces** separated by cliff faces with **climbable ladders / wooden ramps**. Clearing a tier's encounter pocket unlocks the ladder upward and activates a **Solarpunk Camp Checkpoint** (auto-heals 45% HP + saves pocket checkpoint if knocked out).

#### Map 1 — Goiânia (`Prefeitura` / Municipal)
- **Theme:** Sun-drenched Cerrado terraces transforming from grey bureaucracy into golden ipê plazas.
- **Resource Nodes:** *Semente de Ipê Solar* (Ipê Seed Pod) & *Painel de Bairro* (Neighborhood Solar Cell).
- **Tier 1 (Calçadão Cinza / Grey Promenade):** 1v2 `Lobista` (teaches melee lunge red cone) + 1v2 `Bot de Fake News` (teaches fast rush lane). Gathering node introduces circular gather ring.
- **Tier 2 (Praça das Filas / Queue Square):** 1v3 `Mercenário` + `Influencer Pago` (teaches dodging ranged lines & focusing the shield-buffer first!).
- **Tier 3 (Mirante da Prefeitura / City Hall Overlook):** `Tropa de Choque` (frontal shield — teaches flanking / Civic Slam AoE) + **Lieutenant: Fiscal do Cartório** (uses `boss_baron` scaled with cone slams & summoning 2 Lobbyists).
- **Act I Clear Payoff:** Drops guaranteed Rare **Visor do Cerrado**, awards `+45 ✦ Meta Gratitude`, and unlocks **Act II: Mandato de Goiânia**.

#### Map 2 — Maré Alta (`Governo do Estado` / Amazon River Capital)
- **Theme:** Raised wooden stilt piers (`palafitas`), mangrove boardwalks, and tidal terraces.
- **Resource Nodes:** *Muda de Mangue* (Mangrove Sapling) & *Filtro de Igarapé* (Creek Water Filter).
- **Tier 1 (Trapiche da Feira / Market Pier):** `Grileiro` + `Drone de Fake News` (boardwalk ambush).
- **Tier 2 (Passarela das Palafitas / Stilt Walkway):** `Jagunço` + `Coach de Palco` (crossfire + shield aura).
- **Tier 3 (Dique do Aterro / Landfill Dyke):** `Barqueiro Armado` + **Lieutenant: Capataz do Aterro** (`river_boss_aterro` variant with sweeping tidal shockwaves).
- **Act I Clear Payoff:** Drops Rare/Epic **Manto das Marés**, `+60 ✦`, unlocks **Act II: Mandato de Maré Alta**.

#### Map 3 — Serra do Fogo (`Força-Tarefa Federal` / Amazon Frontier)
- **Theme:** Charred ridge climbing into living emerald canopy, linked by ranger watchtower ladders.
- **Resource Nodes:** *Kit Brigadista* (Firebreak Kit) & *Sensor de Mata* (Canopy Drone Sensor).
- **Tier 1 (Trilha de Cinzas / Ash Trail):** `Escavadeira` + `Drone de Vigilância`.
- **Tier 2 (Acampamento de Borda / Ridge Camp):** `Segurança do Garimpo` + `Certificador Falso`.
- **Tier 3 (Torre da Serra / Summit Watchtower):** `Blindado do Garimpo` + **Lieutenant: Capataz da Draga** (`fire_boss_atravessador` variant with fiery ring slams).
- **Act I Clear Payoff:** Drops Epic **Lança-Chuva Solar**, `+75 ✦`, unlocks **Act II: Mandato da Serra do Fogo**.

#### Map 4 — Brasília (`Presidência` / National Congress)
- **Theme:** Monumental Niemeyer-inspired white marble terraces & reflecting pools turning lush Solarpunk gold.
- **Resource Nodes:** *Dossiê Aberto* (Open-Budget Dossier) & *Petição Popular* (People's Petition).
- **Tier 1 (Alameda dos Ministérios / Ministries Walk):** `Assessor` + `Drone de Fake News`.
- **Tier 2 (Espelho d'Água / Reflecting Pool Terrace):** `Drone Atirador` + `Influenciador de Brasília`.
- **Tier 3 (Rampa do Plenário / Congress Ramp):** `Segurança de Gabinete` + **Lieutenant: Chefe de Gabinete Sombra** (`congress_boss_relator` variant with cross-beam & multi-cone telegraphs).
- **Act I Clear Payoff:** Drops Solar-tier **Brasão da República Solar**, `+100 ✦`, unlocks **Act II: Mandato de Brasília**.

---

## 5. Tactical ARPG Combat, Telegraphs & Gathering Spec

### Controls (Mobile Portrait & Desktop)
- **Move:** Floating world-space virtual joystick (shared with Arena) / `WASD` or Arrow keys.
- **Auto-Basic Attack:** Whenever an enemy is within melee/short-mid range (`155 px`), Gabriel automatically fires rhythmic **Solar Strikes** toward the nearest enemy (visual crescent slash + directional recoil), leaving thumbs free to dodge telegraphs and time skills!
- **Manual Dash (`Space` / `Shift` / Dash button):** Invulnerable burst through attacks; dodging inside a red telegraph just before detonation triggers **OLÉ!** (brief slow-mo, golden burst, +25% skill cooldown refund!).
- **3 Active Skills (Right-hand vertical arc on portrait / `1`, `2`, `3` on desktop):**
  1. **Corte Solar (`Solar Arc`, CD 4.0s):** Wide 140° sweeping emerald-gold cleave with knockback and bonus crit against exposed targets.
  2. **Lança de Transparência (`Transparency Lance`, CD 6.0s):** Piercing cyan-gold beam that slices shields (ignores Enforcer frontal block!) and marks enemies **Exposed (+30% dmg for 4s)**.
  3. **Impacto Cívico (`Civic Slam`, CD 9.5s):** Ground-targeted radiant AoE shockwave around Gabriel that stuns normal mobs (1.2s), interrupts telegraphs, and heals 10% max HP!
- **Auto-Gather:** Standing within `68 px` of a glowing resource node automatically fills a **2.0s circular gathering ring** overhead (matching the reference video) and bursts into Biome Materials + XP + Gratitude.

### Enemy Telegraphs (Readability First)
Every enemy pack uses explicit red ground telegraphs rendered beneath sprites (`depth 6`):
- **Cone Slam (`lobbyist` / `enforcer` / Lieutenants):** Expanding translucent crimson sector (`#ff2a55`) with an inner fill sweep showing exact detonation timing (`0.75s–1.1s`).
- **Rush Lane (`disinfo_bot` / Lieutenants):** Red dashed rectangle locking onto Gabriel's position before a high-speed dash.
- **Sniper Line (`mercenary`):** Crisp red laser sightline locking before projectile volley.
- **Ring Blast (Lieutenants):** Expanding crimson circle with bright outer border.

---

## 6. 4-Slot Equipment Showcase & Capped Arena Perks

### Four Equipment Slots
| Slot | Visual Representation on Gabriel Showcase | Primary Expedition RPG Stat | Capped Arena Mandate Perk (max across all gear) |
|---|---|---|---|
| **Visor (`visor`)** | Tinted solar visor / glasses overlay + cyan scan glow | Crit Chance % & Skill Haste % | Dash cooldown reduction (cap: **−12%**) |
| **Manto (`mantle`)** | Flowing Solarpunk mantle / aura trim behind shoulders | Max HP & Armor | Starting Max HP bonus (cap: **+24 HP**) |
| **Ferramenta (`tool`)** | Radiant weapon emblem & energy gauntlet glow | Attack Power (ATK) | Starting Weapon Damage bonus (cap: **+12%**) |
| **Brasão (`emblem`)** | Floating crest medallion & solar halo ring | Move Speed % & Gather/Loot Luck | Starting Gratitude `✦` & Pickup Magnet (cap: **+15 ✦ / +12%**) |

### Rarities & Upgrading
- **4 Rarities:** `common` (Emerald `#34d399`), `rare` (Sky `#38bdf8`), `epic` (Violet `#a78bfa`), `solar` (Gold `#facc15`).
- **Loot Drops:** Defeated mobs have a chance to drop **Biome Materials** (`solar_shards`) or Gear Pillars; Tier 3 Lieutenants always drop a guaranteed **Rare/Epic/Solar Gear Pillar** + material bundle.
- **Upgrading (Lv. 1 → Lv. 5):** Players spend gathered Biome Materials directly in the **Gear Showcase Modal** to upgrade owned gear, scaling its Expedition RPG stats cleanly while keeping Arena perks strictly bounded by the caps above.
- **Daily Challenge Fairness:** When `isDaily === true`, `gearPerks` are zeroed out and noted transparently in the Daily modal so the leaderboard remains 100% skill-based.

---

## 7. Async MMO Presence Spec (Cloudflare Workers + D1)

Preserves the project's **zero-login, cookieless, zero-PII** architecture while making the Expedition trails feel alive with fellow builders across Brazil:

### D1 Tables (`migrations/0002_world_presence.sql`)
1. `world_presence (map TEXT, player TEXT, nickname TEXT, tier INTEGER, gear_rarity TEXT, cosmetic TEXT, emote_id INTEGER, x INTEGER, y INTEGER, updated_at INTEGER, PRIMARY KEY (map, player))`
2. `world_stats (map TEXT PRIMARY KEY, expeditions_cleared INTEGER, nodes_gathered INTEGER, updated_at INTEGER)`

### Worker API Routes (`worker/index.ts`)
- **`GET /api/world/state?map=<mapId>`:** Returns global restoration metrics (`totalCleared`, `totalNodes`, `restorationPct`, `activeBuilders`) plus up to **6 recent builder ghosts** (`nickname`, `tier`, `gearRarity`, `cosmetic`, `emoteId`, `x`, `y`) active in that map over the past 24 hours.
- **`POST /api/world/presence`:** Accepts `{ map, tier, gearRarity, cosmetic, emoteId, x, y, nodesDelta, cleared, nicknameSeed }` with `x-player-key` header (SHA-256 hashed). Strictly validates ranges, enforces 10-second per-player rate limit, derives anonymous nickname server-side via `generateDailyNickname`, and updates `world_presence` + `world_stats`.
- **Offline / Local Dev Fallback:** When `/api/world/*` is unavailable (e.g., `vite dev` without Wrangler), `worldPresence.ts` generates deterministic seeded Solarpunk NPC/builder echoes so the campfires and Global Restoration bar still feel warm and testable offline.

---

## 8. Asset Reuse Matrix & 2.5D Art Upgrade Plan

### 100% Reused Existing Assets (Zero Redraw Needed)
- **Hero:** `gabriel_sheet.webp` + all 4 skin sheets (`ipe_cape`, `cerrado_visor`, `solar_aura`, `mandato_dourado`) + 4 portraits (`gabriel_resolute`, `gabriel_victory`, `gabriel_coach`, `gabriel_determined`).
- **Enemies (20 sheets):** All 5 base Map 1 enemies + all 15 map-skinned enemies for `river`, `fire`, and `congress`.
- **Lieutenants / Bosses (10 sheets):** Reuses map-specific boss sheets (`boss_baron`, `river_boss_aterro`, `fire_boss_atravessador`, `congress_boss_relator`, etc.) scaled at Lieutenant proportions with distinct tint/aura & new telegraphed attack patterns.
- **Props & Buildings:** Existing grey/solar buildings, ipê trees, açaí palms, forest canopies, stilt walkways, obstacles, and all 40+ UI icons.

### New 2.5D Assets Added (WebP Budget: ~260 KB total)
All new assets follow `docs/ART_BRIEFS.md` (3/4 top-down cel-shaded comic style, `#0d261e` bold dark outlines, top-left warm light, alpha WebP):
1. `public/assets/expedition/cliff_terrace_stone.webp` — 3/4 top-down mossy Solarpunk cliff wall & ledge edge (tileable horizontally, gives instant elevation depth!).
2. `public/assets/expedition/ladder_wood_solar.webp` — Climbable wooden/bamboo ladder with brass Solarpunk rungs & drop shadow.
3. `public/assets/expedition/node_solarpunk_bloom.webp` — Glowing golden-emerald Cerrado ipê blossom & solar crystal gathering node.
4. `public/assets/expedition/camp_solarpunk_beacon.webp` — Cozy Solarpunk camp checkpoint (solar lantern post, recharge pad, banner).
5. `public/assets/expedition/hero_showcase_base.webp` — High-detail full-body standing portrait of Gabriel in 3/4 RPG hero stance for the Paper-Doll Gear Showcase modal!
6. Procedural Canvas Fallbacks in `ExpeditionScene` / `assetManifest.ts` ensure the game renders cleanly even before/if any texture is absent.

---

## 9. Phased Implementation & Verification Roadmap

| Phase | Scope | Verification Gate |
|---|---|---|
| **Milestone 0** | Extract `src/game/shared/*`, namespace `gameBus`, update `BootScene`/`createGame` for multi-scene routing, extend `PlayerProfile` v3 safely | `npm run typecheck` + `npm run build` + Arena smoke check (0 regressions) |
| **Milestone 1** | Build `ExpeditionScene` + 7 isolated systems + `src/data/expeditions.ts` covering all 4 maps (3 tiers, ladders, telegraphs, 3 active skills, gathering rings, loot beams, checkpoints) | Typecheck + live browser test of Map 1–4 trails, climbing, gathering & combat |
| **Milestone 2** | Build `src/data/gear.ts`, `GearShowcaseModal` (paper-doll Gabriel + inventory + upgrades), wire capped `gearPerks` into `ArenaScene` (disabled in Daily) | Equip/upgrade flow verified + Arena perk cap + Daily exclusion verified |
| **Milestone 3** | Add `migrations/0002_world_presence.sql`, Worker `/api/world/state` & `/api/world/presence`, `worldPresence.ts`, in-world camp ghosts & Global Restoration bar | Worker typecheck + offline fallback + live ghost rendering verified |
| **Milestone 4** | Generate & optimize 2.5D WebP art assets, update `TitleScreen` & `LoadoutSheet` for 2-Act flow, complete PT-BR/EN translations, full end-to-end QA | Clean build, bundle budget check, zero console errors across Title / Gear / Expedition / Arena |
