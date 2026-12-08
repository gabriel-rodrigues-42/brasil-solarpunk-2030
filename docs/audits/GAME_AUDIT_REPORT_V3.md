# Brasil Solarpunk 2030 — Gratidão & Reforma
## v4.0 Independent Game Audit (Art Direction · Animation · Mobile UX · Roguelite Production)

**Build audited:** v4.0 source in `src/` plus `public/assets/`, and the `dist/` bundle built 2026-12-08 04:00:01. That build is newer than every source file, and `npm run build` runs `tsc --noEmit` first, so the current source compiles.
**Evidence:** the 7 live v4.0 captures (taken 04:00:04–04:00:11, after the last source edit), the QA contact sheet, a full read of the key UI and scene files, and **pixel measurements of every v4.0 sprite sheet and tile** (alpha bounding boxes, per-frame head/torso/foot anchors, tile edge-continuity deltas). The scratch scripts are in this audit's scratch folder.
**Silence:** no browser was opened, no audio played, and no source file was changed. Balance findings are **checked in the code only**. They were not playtested live in this pass.
**Prior audits:** [GAME_AUDIT_REPORT.md](GAME_AUDIT_REPORT.md) (v1, 4.6) and [GAME_AUDIT_REPORT_V2.md](GAME_AUDIT_REPORT_V2.md) (v3.2, 6.9).

---

## 0. Executive Verdict

**v4.0 is a real visual identity upgrade.** The menus no longer look like generic dark Tailwind cards. The title, pause screen and civic hub now look like they belong to one specific, warm, Brazilian comic game. The new Gabriel portraits are the best illustrations in the project. The game now has sprite-sheet animation for the first time.

**But the most-seen 70% of the experience — the gameplay screen — still undercuts the overhaul:**
1. **The hero's run cycle is a two-pose shuffle.** Frame 0 (idle) is interleaved into the cycle, frames 1 and 2 are nearly identical, and the frames drift sideways between each other.
2. **The ground tiles are not seamless.** Every block is hard-cut on its right and bottom edges.
3. **The bottom shop dock is still translucent dark-green slabs** whenever you can't afford something, which is most of the run. This is the exact look the user complained about.
4. **Enemy "walk" animations are really idle ↔ attack flipbooks.** Mercenaries flash a muzzle every 200 ms without firing. The boss throws a phantom punch every 220 ms.
5. **The new victory frame never plays.** No code path ever sets `playerVictoryPoseMs`.

**Overall: 7.2 / 10** (up from 6.8 when v3.2 is rescored on these six dimensions; v3.2's official 8-dimension score was 6.9). Fixing the five items above is about two focused days of work and is worth roughly +0.8–1.0.

---

## 1. Scorecard Progression (v1 → v3.2 → v4.0)

> [!NOTE]
> The six dimensions below differ from the earlier 8-dimension rubrics. I rescored v1 and v3.2 on these six from the evidence in those reports. On this rubric v1 rescores to 4.7 (official 4.6) and v3.2 to 6.8 (official 6.9).

| Dimension | v1 | v3.2 | **v4.0** | Δ | Honest v4.0 rationale |
|---|:---:|:---:|:---:|:---:|---|
| **Art Direction & Anti-"AI-Slop" Craft** | 5.0 | 6.8 | **7.8** | +1.0 | Ivory halftone panels, ink outlines, hard offset shadows, Lilita/Fredoka type, tilted ribbons and speech-bubble portraits give the menus a real identity ([v4_pause_mobile.png](/home/gabriel/.t3/userdata/providers/antigravity/ac0a3dfd6dddb20962cecff6ee5fe65e19d3923be20e52c5ab52ff877f7e4c32/antigravity-acp/brain/d0660d55-d813-4895-a797-7edca8b979a2/scratch/v4_pause_mobile.png), [v4_civichub_mobile.png](/home/gabriel/.t3/userdata/providers/antigravity/ac0a3dfd6dddb20962cecff6ee5fe65e19d3923be20e52c5ab52ff877f7e4c32/antigravity-acp/brain/d0660d55-d813-4895-a797-7edca8b979a2/scratch/v4_civichub_mobile.png)). Docked because: the "azulejo" strip is a 135° hazard-tape stripe, not azulejo; the in-game dock and radar still use dark translucent slabs; the hotspot label is a plain dark Phaser text box; the icons are generic glossy "mobile-game icon" style, and some don't match their proposal. |
| **Character & World Animation Quality** | 4.5 | 5.6 | **6.5** | +0.9 | Real sprite sheets for 9 characters and a dedicated back-view north run. But the side run is effectively 2 poses with idle mixed in, frames drift sideways, the gauntlet swaps hands in the back-view cycle, enemy walk cycles are idle ↔ attack, the victory frame is dead, the drone grows 27% between frames, the journalist sheet has a stray artifact, and the ground tiles have seams. |
| **Mobile UI/HUD Polish** | 6.0 | 7.4 | **7.7** | +0.3 | The v3.2 `Nv. X` overflow is fixed (`overflow-hidden`, city hidden below `sm`), the plaques are crisp, and the Pause/Hub layouts are clean. But the disabled dock is see-through dark green, the shield badge covers the whole HP bar, the radar is an unexplained dark box, the score has no label, and stat micro-labels are 9–10 px. |
| **Gameplay Feel & Balance** | 4.5 | 6.6 | **7.0** | +0.4 | Every v3.2 balance P0 is in the code: boss HP 3600/6500/10500 ([barks.ts:20-36](../../src/data/barks.ts:20)), `nextBossStageIdx = 3` ([ArenaScene.ts:1280](../../src/game/scenes/ArenaScene.ts:1280)), hotspot gain 0.9–1.0%, spawn batch 2 from 12 s, regen 1.4 HP/s, and a 480-px minimum world width. Held back because none of it is playtested live yet, and the hero shrank about 25% on screen (see P1-5). |
| **Civic Integration & Shareability** | 3.8 | 7.1 | **7.4** | +0.3 | 10 s proposal-read dwell ([App.tsx:200](../../src/App.tsx:200)), a cap of 2 deeds per day, and a coach portrait with a speech bubble in the Hub. Docked because: `og:image` is still a relative URL; proposal reads count as deeds and get around cosmetic pacing; the mobile title has no pitch line; some law icons don't match their proposals. |
| **Technical Hygiene** | 4.5 | 7.0 | **7.0** | 0 | The build passes, sheets load correctly, and frame sizes are consistent (256/320). But 276 KB of unused single-frame PNGs still ship, JPG tiles aren't seamless, Phaser text renders at 1× resolution on a 2× canvas, Phaser still creates an `AudioContext` under `?mute=1`, and the controls hint still lacks `4: Mutirão`. |
| **Overall** | **4.7** | **6.8** | **7.2** | **+0.4** | **A strong identity pass with a soft execution layer in-world.** It is not 8.5 yet, but the gap is now craft, not concept. |

---

## 2. What Genuinely Improved in v4.0

1. **The "AI-slop dark card" problem is solved in the menus.**
   - [v4_pause_mobile.png](/home/gabriel/.t3/userdata/providers/antigravity/ac0a3dfd6dddb20962cecff6ee5fe65e19d3923be20e52c5ab52ff877f7e4c32/antigravity-acp/brain/d0660d55-d813-4895-a797-7edca8b979a2/scratch/v4_pause_mobile.png) is now a warm ivory panel: halftone dot grain (`.comic-panel`, [index.css:52-65](../../src/index.css:52)), a 3.5 px ink border, a 9 px hard drop shadow, a gold `PAUSADO` ribbon and a Gabriel portrait badge.
   - The three stat tiles and the `Continuar` CTA are chunky and tactile. This reads as a game, not a dashboard.
2. **The Civic Hub has a voice.** In [v4_civichub_mobile.png](/home/gabriel/.t3/userdata/providers/antigravity/ac0a3dfd6dddb20962cecff6ee5fe65e19d3923be20e52c5ab52ff877f7e4c32/antigravity-acp/brain/d0660d55-d813-4895-a797-7edca8b979a2/scratch/v4_civichub_mobile.png), the coach portrait and comic speech bubble (`.comic-speech`, [index.css:121-139](../../src/index.css:121)) turn a list into a character talking to you. The proposal cards have consistent painted icon trays and stage tags.
3. **The portraits are excellent.** The four 384² portraits (`determined`, `resolute`, `victory`, `coach`) are expressive, on-model with the key art, and well cut out. They are the strongest anti-slop asset in the project.
4. **The mobile title is a proper cover.** [v4_title_mobile.png](/home/gabriel/.t3/userdata/providers/antigravity/ac0a3dfd6dddb20962cecff6ee5fe65e19d3923be20e52c5ab52ff877f7e4c32/antigravity-acp/brain/d0660d55-d813-4895-a797-7edca8b979a2/scratch/v4_title_mobile.png) has full-bleed key art, an ink-stroked logo with hard extrusion, a city-edition ribbon and a thumb-zone gold CTA. It would make a good store screenshot.
5. **Animation now exists.**
   - [BootScene.ts:75-105](../../src/game/scenes/BootScene.ts:75) registers 14 animations.
   - [ArenaScene.ts:2009-2026](../../src/game/scenes/ArenaScene.ts:2009) runs a real state machine: dash > victory > major cast > run (side or north) > cast > idle.
   - The back-view north run with the sun emblem ([v4_gameplay_run_up.png](/home/gabriel/.t3/userdata/providers/antigravity/ac0a3dfd6dddb20962cecff6ee5fe65e19d3923be20e52c5ab52ff877f7e4c32/antigravity-acp/brain/d0660d55-d813-4895-a797-7edca8b979a2/scratch/v4_gameplay_run_up.png)) is a nice touch that most indie survivors-likes skip.
   - The occlusion silhouette correctly mirrors the current frame (`setFrame(this.player.frame.name)`, [ArenaScene.ts:2061](../../src/game/scenes/ArenaScene.ts:2061)).
6. **The sheets are built correctly.** Every frame shares the same foot baseline (alpha bbox bottom = 238 on all 8 hero frames and all enemy frames). Hero head width is a constant 44–45 px across frames 0–5. Bboxes are horizontally centred. So there is **no vertical bounce bug and no scale pop on the hero.**
7. **The v3.2 HUD overflow is fixed.** The plaques use `overflow-hidden` and `min-w-0`, the shield moved onto the HP bar, and the city name is hidden below `sm` ([GameHud.tsx:49-115](../../src/components/GameHud.tsx:49)). `Nv. 1` sits cleanly in [v4_gameplay_mobile.png](/home/gabriel/.t3/userdata/providers/antigravity/ac0a3dfd6dddb20962cecff6ee5fe65e19d3923be20e52c5ab52ff877f7e4c32/antigravity-acp/brain/d0660d55-d813-4895-a797-7edca8b979a2/scratch/v4_gameplay_mobile.png).
8. **The v3.2 balance and anti-spam P0s landed in code:** boss HP, the Endless boss-index bug, Solarpunk gain, 0:30 spawn density, regen trim, a 10 s dwell and 2 deeds per day (all cited in §1).

---

## 3. Remaining Issues

### P0 — Fix before calling v4.0 "done" (these are what the user will see in the first 10 seconds)

#### P0-1 · The hero side-run cycle is a stutter-shuffle, not a run
- **Where:** [BootScene.ts:88](../../src/game/scenes/BootScene.ts:88) — `def('gabriel_run_side', player, [1, 0, 2, 0], 10)`.
- **Evidence:**
  - **Frame 0 (standing idle) is played every other step,** so the hero alternates run pose → idle pose → run pose → idle pose at 10 fps. That reads as a hopping skate, not a run.
  - Frames 1 and 2 are **almost the same drawing** (same leg forward, same arm swing; see [gabriel_sheet.png](../../public/assets/sprites/gabriel_sheet.png)). There is no opposite-leg pose, so the cycle never alternates legs.
  - **Measured sideways drift:** head centre-x is 139 / 153 / 151 px in frames 0 / 1 / 2. That is a 14 px source jump each swap, about **3.7 CSS px of head jitter at 10 Hz** on a 390×660 phone (0.34 scale × 0.786 zoom).
- **Surgical fix:**
  1. **Now:** `[1, 2]` at 8 fps (drop the idle frames). Keep the existing procedural `strideBob` and rotation ([ArenaScene.ts:2038-2041](../../src/game/scenes/ArenaScene.ts:2038)), which already sells the cadence.
  2. **Asset fix:** repaint frame 2 as the **opposite-leg contact pose** (left leg forward, gauntlet arm forward). Ideally add 2 passing frames for a 4-frame cycle `[contact-R, pass, contact-L, pass]`.
  3. **Re-anchor the sheet by the pelvis or torso, not the bbox centre.** Shift each frame so torso centre-x is 128 in every frame. Torso cx currently ranges 124–144.

#### P0-2 · The bottom dock is still the "dark Tailwind card" look the user rejected, and it is see-through
- **Where:** [GameHud.tsx:225-229 / 257-261 / 289-293 / 322-326](../../src/components/GameHud.tsx:225) set disabled buttons to `comic-hud-dark opacity-75`. `.comic-hud-dark` is itself only 94–96% alpha ([index.css:255-263](../../src/index.css:255)), so the effective opacity is about 71%.
- **Evidence:**
  - In both gameplay captures, all three shop buttons are dark teal slabs with **building sprites showing through** (a black tower behind `Apoio`/`Lei`, a barricade behind `Cheio`).
  - Because the shop is unaffordable for most of a run, this is the HUD state players see most. The top bar is ivory and the bottom is dark, so the HUD looks like two design systems.
  - `opacity-75` also fades the new painted icons.
- **Surgical fix:** add a `.comic-btn-disabled` class:
  - ivory plaque background (`#efe6cf → #e2d6b8`), solid at 100% opacity, the same 2.5 px ink border, `border-bottom-width: 3px`;
  - apply `filter: grayscale(.85) opacity(.7)` **to the icon `<img>` only**;
  - render cost text in `#7a6a4a`.
  - Never use `opacity-*` on the button container.
  - Do the same for the dash cooldown state: an ivory disc with a gold progress ring.

#### P0-3 · The painted ground tiles are not seamless (visible straight-line seams on every block)
- **Where:** [tile_city_grey.jpg](../../public/assets/tiles/tile_city_grey.jpg) and [tile_city_solar.jpg](../../public/assets/tiles/tile_city_solar.jpg), tiled by `tileSprite` at [ArenaScene.ts:380-386](../../src/game/scenes/ArenaScene.ts:380).
- **Evidence (mean RGB difference across the wrap edge vs. between two neighbouring interior rows/columns):**

  | Tile | Left↔Right wrap | Interior neighbour | Top↔Bottom wrap | Interior neighbour |
  |---|:---:|:---:|:---:|:---:|
  | grey | **18.0** | 3.4 | **36.2** | 0.9 |
  | solar | **42.8** | 6.2 | **38.3** | 1.3 |

  - Each tile paints road and curbs **only on its top and left edges**, with a rounded curb only on the top-left corner. The right and bottom edges cut straight through the sidewalk (grey) or the calçadão mosaic (solar).
  - When tiled, every block hits the next road with **no curb, no rounded corner, and crosswalks on one side only**. You can see hard horizontal cut lines at y≈375 and y≈940 in [v4_gameplay_mobile.png](/home/gabriel/.t3/userdata/providers/antigravity/ac0a3dfd6dddb20962cecff6ee5fe65e19d3923be20e52c5ab52ff877f7e4c32/antigravity-acp/brain/d0660d55-d813-4895-a797-7edca8b979a2/scratch/v4_gameplay_mobile.png).
  - The ground covers about 80% of gameplay pixels, so this is the biggest reason the world still reads as "basic".
- **Surgical fix:**
  - Re-author both tiles as **block-centred**: the block in the middle with a full curb ring and four rounded corners, and **half a road width on all four edges** with the lane dashes on the exact edge. All four edges then match by construction.
  - Run an offset-by-50% check (`magick tile.jpg -roll +180+180 check.png`) before shipping.
  - Save as PNG or high-quality JPG (q ≥ 92). JPG ringing makes the wrap mismatch worse.
  - Optionally add a second variant and choose per block from `citySeed` to break up repetition.

### P1 — High-visibility polish and animation-state bugs

| # | Issue | Exact location & evidence | Surgical fix |
|---|---|---|---|
| **P1-1** | **The victory fist-pump frame never plays** (dead feature) | `playerVictoryPoseMs` is only reset to 0 ([ArenaScene.ts:834](../../src/game/scenes/ArenaScene.ts:834)) and decremented ([:2000](../../src/game/scenes/ArenaScene.ts:2000)). **No code ever sets it above 0**, so frame 7 is unreachable. | Set `this.playerVictoryPoseMs = 700` on civic-fix completion, boss kill and level-up. Only let it override the run when `speedMag < 24`. |
| **P1-2** | **Enemy "walk" cycles are idle ↔ attack flipbooks** (false telegraphs) | [BootScene.ts:96-98](../../src/game/scenes/BootScene.ts:96): `enemy_mercenary_run [0,1]` at 5 fps flashes the **firing frame with muzzle flash every 200 ms** even when no bullet is fired. `enemy_boss_walk [0,1]` at 4.5 fps throws a **phantom smash every 220 ms**, so the real charge telegraph (frame 1 hold, [ArenaScene.ts:2579-2588](../../src/game/scenes/ArenaScene.ts:2579)) can't be told apart from walking. In a bullet-dodging game this is a readability bug, not a style choice. | Walk = `[0]` plus procedural bob/squash (as the hero has). Show frame 1 **only** through the existing `shootAnimTimerMs` / `bossChargeTimer` overrides. Add a 120 ms white tint flash on the real shot frame. |
| **P1-3** | **Sideways "swim" between 2-frame enemy and ally frames** | Measured head centre-x shift between frames: lobbyist 131→164 (**≈7 CSS px**), mercenary 123→96 (**≈6 CSS px**), bodyguard 117→141, journalist 126→150. The lobbyist's two frames are **different drawings** (2 briefcases at 3/4 view vs. 1 briefcase in side profile). | Re-anchor each sheet on torso centre-x. Repaint lobbyist frame 1 to match frame 0's costume and angle (2 briefcases, 3/4 view, opposite leg). |
| **P1-4** | **The gauntlet teleports between hands in the north run** | [gabriel_sheet.png](../../public/assets/sprites/gabriel_sheet.png): frame 4 has the gold gauntlet on the viewer-right arm, frame 5 on the viewer-left arm (frame 5 is effectively a mirror). At 8 fps (`gabriel_run_up [4,5]`) the brightest pixel cluster on the hero flips sides every 125 ms. | Repaint frame 5 with the gauntlet on the same arm (swing it back instead of swapping). Interim: `gabriel_run_up [4]` plus `strideBob`. |
| **P1-5** | **The hero shrank about 25% on screen and is now too small for the new art** | `TARGET_WORLD_HEIGHT` went 760→840 and `MIN_WORLD_WIDTH = 480` ([ArenaScene.ts:40-41](../../src/game/scenes/ArenaScene.ts:40)). With `playerBaseScale = 0.34` ([:244](../../src/game/scenes/ArenaScene.ts:244)) the hero is **≈57 CSS px tall on 390×660** and ≈65 px on 430×932 (v3.2: 86 px). His face is about 10 CSS px, so the 8-frame acting is mostly invisible. The 315-world-px plaza medallion is 4.3× his height and dominates the opening frame. | Raise `playerBaseScale` to **0.40**. Add a 2 px dark ink outline or pale rim (a pre-baked outline in the sheet, or a `postFX` glow when available). Shrink the medallion to `setScale(0.72)` so the hero is the focal point. |
| **P1-6** | **The shield badge covers the whole HP bar** | [GameHud.tsx:68-73](../../src/components/GameHud.tsx:68): `absolute inset-0 … bg-emerald-300/85` replaces the HP fill with a mint "1s" bar (visible in both gameplay captures). Shields are granted after every fix, heal, law and Mutirão, so **HP is hidden for long stretches of play.** | Show the shield as a 2 px emerald **outline glow** on the bar (`ring-2 ring-emerald-300 animate-pulse`) plus a small `🛡2` chip at the bar's right end. Never cover the fill. |
| **P1-7** | **The in-world hotspot label is a generic dark slab with soft text** | [ArenaScene.ts:1324-1335](../../src/game/scenes/ArenaScene.ts:1324): 13 px Fredoka on `rgba(6,23,18,.88)` with no resolution override, so a 1× text texture is upscaled on the 2× camera. "Comunidade Pede Ajuda" looks like a debug tooltip next to the new comic HUD. | Use `.setResolution(2)`, ivory fill `#fffaf0`, `color:#0d261e`, `stroke:'#0d261e'` with a 2 px ink-border rectangle behind it via `Graphics`, plus a small speech-bubble tail pointing at the beacon. |
| **P1-8** | **The journalist sheet has a stray artifact** | [ally_journalist_sheet.png](../../public/assets/sprites/ally_journalist_sheet.png), frame 1: a **clipped green-and-white ring fragment** at frame-local x≈24–54, y≈115–150 (bbox starts at x=24, while frame 0 starts at x=57). It flickers beside the journalist every other frame. | Clear that alpha region. Also normalise the **drone**: frame 1 is **27% taller** (bbox h 143→181) and off-model (solar panel added, rotor colours change), so it visibly pulses in size. |
| **P1-9** | **The mini-radar is an unexplained dark box** | [GameHud.tsx:119-139](../../src/components/GameHud.tsx:119): `aria-hidden`, `comic-hud-dark`, dots with no frame or legend. It's another dark slab in the ivory top bar, and new players can't tell what the 3 dots mean. | Make it an ivory plaque with an ink compass ring: a small `N` tick, the player as a gold triangle, hotspots as heart pins matching the in-world beacon, the boss as a red skull. |
| **P1-10** | **The mobile title has no pitch line and no "Gratidão & Reforma"** | [TitleScreen.tsx:204-223](../../src/components/TitleScreen.tsx:204) renders only the edition ribbon and logo. The `subtitle` and `tagline` exist only in the desktop branch ([:265, :274](../../src/components/TitleScreen.tsx:265)). Mobile is the WhatsApp entry point, and v1 already flagged the missing pitch. | Add a one-line speech bubble from Gabriel above the CTA (`.comic-speech`, 13 px): *"Resolva problemas reais. Enfrente o lobby. Floresça o Brasil!"* Put the `GRATIDÃO & REFORMA` ribbon under the logo. |
| **P1-11** | **The WhatsApp preview is still broken (carried over from v3.2)** | [index.html](../../index.html): `og:image` and `twitter:image` are still the relative `/assets/og-card.jpg`. | Use absolute `https://<prod-domain>/assets/og-card.jpg`. Regenerate the card with the new ivory comic style and correct accents (`GRATIDÃO`). |

### P2 — Craft nits (cheap, but they add up to "premium")

1. **The "azulejo" strip is caution tape.** `.comic-azulejo-strip` ([index.css:68-84](../../src/index.css:68)) is a 135° yellow/green/ivory diagonal stripe. Brazilian readers will read it as *fita zebrada* (construction tape), not azulejo.
   - Fix: a 14 px repeating SVG `background-image` of a real blue/white azulejo quatrefoil (`#1d4ed8` on `#fffaf0`).
   - Or a Burle Marx calçadão wave, which you already own in `tile_city_solar.jpg`. That is the strongest Brazilian motif in the project, so reuse it as the UI border.
2. **The desktop title shows a 4 px pale strip at the top of the key art.** `hero-breathe` keyframe 0% is `translateY(2%) scale(1.03)` ([index.css:332-339](../../src/index.css:332)). The net top-edge offset is +0.5% (≈4 px at 800 px), which uncovers the background ([v4_title_desktop.png](/home/gabriel/.t3/userdata/providers/antigravity/ac0a3dfd6dddb20962cecff6ee5fe65e19d3923be20e52c5ab52ff877f7e4c32/antigravity-acp/brain/d0660d55-d813-4895-a797-7edca8b979a2/scratch/v4_title_desktop.png), top-left). Fix: `translateY(0) scale(1.06)` → `translateY(-1%) scale(1.09)`.
3. **The desktop logo has a muddy halo.** In `.game-logo-text`, the second `drop-shadow(0 10px 18px rgba(0,0,0,.55))` smears grey on the ivory background. Keep only the hard 5 px ink extrusion on light backgrounds (add a `.on-light` variant).
4. **The desktop right column is about 40% empty space** above the logo. Put the daily-city leaderboard teaser or a coach speech bubble there, and move the controls hint into a footer chip that includes `4: Mutirão` ([translations.ts:50](../../src/i18n/translations.ts:50)).
5. **One sun icon means four things.** `SolarpunkSunIcon` *is* `hud_mutirao.png` ([GameIcons.tsx:70](../../src/components/GameIcons.tsx:70)), so the same sun stands for Solarpunk %, Mutirão, "Como Jogar" and the site chip. Give Solarpunk % its own leaf-sun icon and use a book icon for Como Jogar.
6. **Some law icons don't match their proposals** ([GameIcons.tsx:130-139](../../src/components/GameIcons.tsx:130)):
   - `reindustrializacao_verde` uses **scales + broken chain** (anti-cartel); it needs a green factory with a leaf.
   - `sistema_brasil` (Linux & IA Fiscal) uses a generic star shield; it needs a penguin-in-shield or a chip-and-coin.
   - `weapon_photovoltaic_cannon` is a **fireball**; it needs a PV-panel barrel.
   - `weapon_civic_nova` is a megaphone (it reads as "Journalist").
7. **The Pause weapon chip has low contrast:** a yellow Pulso Solar icon on a `bg-amber-200` tray ([v4_pause_mobile.png](/home/gabriel/.t3/userdata/providers/antigravity/ac0a3dfd6dddb20962cecff6ee5fe65e19d3923be20e52c5ab52ff877f7e4c32/antigravity-acp/brain/d0660d55-d813-4895-a797-7edca8b979a2/scratch/v4_pause_mobile.png)). Use a contrasting tray (`bg-emerald-200`) for gold icons.
8. **The Pause "Como Jogar" button is the only dark slab** in an ivory modal (`comic-btn-ink`, [PauseModal.tsx:237](../../src/components/PauseModal.tsx:237)). Switch it to `comic-btn-cream`.
9. **`hud_allies.png` has a translucent green fringe** and its top edge is clipped. At 28 px on dark green it turns to mush (green on green).
10. **The plaza already looks solarpunk at 0%, and has a stray double ring.**
    - The medallion keeps a saturated green and gold even with tint `0x94a3b8`. Use a true desaturation (`setTint(0x8a8f96)` and alpha 0.6, or a pre-baked grey variant) so the 0%→100% bloom pays off.
    - The slate ring at r=178 ([ArenaScene.ts:490-491](../../src/game/scenes/ArenaScene.ts:490)) floats about 21 world px outside the medallion edge (r≈157). Align it to r=158 or remove it.
    - The medallion sits at `HALF_WORLD` (tile phase 180) while blocks centre at tile phase ≈215. It overlaps a road and crosswalk stubs, so it reads as a sticker. Offset it by +35 px or carve a dedicated plaza tile.
11. **The world's lighting is cold.** `lightOverlay` `0x0b1622 @ 0.22` ([ArenaScene.ts:432, :711](../../src/game/scenes/ArenaScene.ts:432)) on a blue-slate grey tile makes the opening feel like a different game from the warm menus. Warm the grey tile toward sepia concrete (`#8f8a80`) and drop the overlay to 0.12. The grey→solar contrast still works.
12. **HUD micro-legibility:**
    - The score (`32`, `99`) has no label (add a ★ or "pts").
    - The XP bar has no label.
    - Stat labels in Game Over and Hub are 9 px ([GameOverModal.tsx:162-208](../../src/components/GameOverModal.tsx:162), [CivicHubModal.tsx:199](../../src/components/CivicHubModal.tsx:199)); 11 px is the floor.
    - Hub inactive tabs (`Bairro`, `Ações`, `Visuais`) are low contrast on tan; raise them to `#0d261e` at 80%.
    - The Hub's skinned scrollbar ([index.css:510-519](../../src/index.css:510), 35% ink thumb) still reads as grey desktop chrome in the mobile capture. Hide it on touch devices (`@media (pointer: coarse) { scrollbar-width: none }`) or tint the thumb emerald.
13. **Pose overrides slide.** `playerMajorCastMs` (420–450 ms after a law or Mutirão) outranks running ([ArenaScene.ts:2016](../../src/game/scenes/ArenaScene.ts:2016)), so Gabriel glides across the ground frozen in the cast pose. Either cut the hold to 250 ms or let the run win when `speedMag > 60`.
14. **Proposal reads count as deeds**, which gets around cosmetic pacing.
    - `deedsCount = profile.realGoodDeeds.length` ([CivicHubModal.tsx:53, :455](../../src/components/CivicHubModal.tsx:53)) includes `read-*` entries, which skip the 2-per-day cap.
    - Result: 5 reads × 10 s dwell unlock every cosmetic within about a minute on day 1.
    - If that's intended (reading proposals *is* the civic goal), say so in the UI. If not, count only `deed-*` toward cosmetics.
15. **Technical:**
    - Remove the unused single-frame PNGs (`gabriel.png`, `lobbyist.png`, `mercenary.png`, `boss_baron.png`, `disinfo_bot.png`, `ally_*.png`; **276 KB**, none referenced in `src/`).
    - Pack all sheets into one texture atlas (saves 9 requests).
    - Pass `audio: { noAudio: true }` to Phaser when `?mute=1` ([createGame.ts](../../src/game/createGame.ts)).
    - The idle animation is a single frame (`gabriel_idle [0]` at 2 fps). Add a 2-frame breathe or blink, or drop the anim and rely on the bob.

---

## 4. Top 5 Highest-Leverage Surgical Fixes (to reach about 8.2 now, with a clear path to 9)

| Rank | Fix | Files | Effort | Impact |
|:---:|---|---|:---:|---|
| **1** | **Animation-state pass (code only, no new art):** `gabriel_run_side → [1,2] @ 8fps`; `gabriel_run_up → [4]` until frame 5 is repainted; enemy and boss walk `→ [0]` with frame 1 only on real shot/charge; set `playerVictoryPoseMs = 700` on fix/boss/level-up; let running beat the major-cast hold above `speedMag > 60`. | [BootScene.ts:87-98](../../src/game/scenes/BootScene.ts:87), [ArenaScene.ts:2009-2026](../../src/game/scenes/ArenaScene.ts:2009) | **XS (1 h)** | Removes the stutter, the false telegraphs and the dead frame. The game immediately feels animated on purpose. |
| **2** | **Seamless block-centred ground tiles** (grey and solar, matching geometry so the crossfade doesn't ghost), plus medallion alignment, desaturation and scale 0.72. | `public/assets/tiles/*`, [ArenaScene.ts:380-395, 479-495](../../src/game/scenes/ArenaScene.ts:380) | **S (3–4 h)** | Fixes the 80%-of-screen surface. This is the single biggest step from "basic" to "painted". |
| **3** | **Make the gameplay HUD fully ivory:** an ivory disabled state for the dock and dash, an ivory compass radar, the shield as an outline glow, and the hotspot label as an ivory comic bubble at `setResolution(2)`. | [GameHud.tsx](../../src/components/GameHud.tsx), [index.css](../../src/index.css), [ArenaScene.ts:1324](../../src/game/scenes/ArenaScene.ts:1324) | **S (2–3 h)** | Carries the v4.0 menu identity into the screen players actually stare at, and fully resolves the user's "dark Tailwind card" complaint. |
| **4** | **Hero readability and sheet re-anchoring:** `playerBaseScale 0.34 → 0.40`, a baked 2 px ink outline, re-anchor every sheet on torso centre-x, repaint hero frame 2 (opposite leg), hero frame 5 (gauntlet arm), lobbyist frame 1 (on-model), clean the journalist artifact, normalise the drone frame 1 scale. | `public/assets/sprites/*_sheet.png`, [ArenaScene.ts:244](../../src/game/scenes/ArenaScene.ts:244) | **M (1 day of art)** | The animation investment finally reads at phone scale. A true 4-frame cycle is the single biggest "this is a real game" signal. |
| **5** | **First-impression and share last mile:** mobile title pitch bubble plus `GRATIDÃO & REFORMA` ribbon; a real azulejo or calçadão-wave border replacing the hazard tape; absolute `og:image` with a regenerated ivory-comic OG card; fix the 4 icon mismatches. | [TitleScreen.tsx:204-223](../../src/components/TitleScreen.tsx:204), [index.css:68-84](../../src/index.css:68), [index.html](../../index.html), [GameIcons.tsx:130-139](../../src/components/GameIcons.tsx:130) | **S (2–3 h)** | Makes the Brazilian identity specific rather than decorative, and makes WhatsApp previews actually render. |

**Projected score after fixes 1–3 (about 1 day): ≈7.9. After all 5: ≈8.3–8.5.** The rest of the road to 9/10 is beyond surgical scope:
- a live daily-city leaderboard (carried over from v3.2);
- hit, death and dissolve frames for enemies;
- a silent-safe live balance playtest confirming the new boss-HP and 6–7 minute Solarpunk arc;
- sound stems.

---

*Auditor's note: every pixel figure above comes from alpha-channel measurement of the shipped PNGs and JPGs (scripts in this audit's scratch folder). On-screen sizes use the live camera math: `zoom = clamp(min(h/840, w/480), 0.65, 2.2)` applied to 0.27–0.46 sprite scales.*
