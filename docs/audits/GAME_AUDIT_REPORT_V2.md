# Brasil Solarpunk 2030: Gratidão & Reforma
## v3.2 Comparative Re-Audit (Independent Senior Producer & Action-Roguelite Review)

**Build audited:** production bundle `dist/` (built 2026-12-07 19:50:35, newer than every file in `src/`), plus full source-code math verification and live silent playtests.
**Baseline compared against:** [GAME_AUDIT_REPORT.md](GAME_AUDIT_REPORT.md) (v2 baseline: **4.6 / 10**).
**Audit date:** 2026-12-07.

> [!NOTE]
> **Verification methodology (100% silent):** `dist/` was served from an ephemeral local `127.0.0.1` HTTP server and driven exclusively by **muted headless Chrome** (`--headless=new --mute-audio --disable-gpu --no-sandbox`) with `?mute=1` on every URL. Zero game source files were modified. Live probes covered **Tight iPhone Chrome (`390×660 @ DPR 2`)**, **iPhone 14 Pro Max (`430×932 @ DPR 3`)**, and **Desktop (`1280×800 @ DPR 1`)**, including 25+ visually inspected screenshots, real touch-event DPR joystick probes, an early-game standing-still-in-hotspot survivability test, a full real-time 3:14 active run through Boss 1 (`O Despachante-Mor`) and Game Over, and live `curl` HTTP checks of all 16 real proposal URLs. Zero runtime console errors or uncaught exceptions occurred. Both the local HTTP server and Chrome were cleanly terminated after testing.

---

## 1. Executive Verdict & Before-vs-After Scorecard (v2 → v3.2)

**Maturity upgrade:** *Late Playable Vertical Slice / pre-Alpha* → **Playable Beta / Pre-Soft-Launch Candidate**.
**Overall Verdict:** v3.2 is a **massive, genuine leap (+2.3 points, 4.6 → 6.9 / 10)** — not cosmetic window-dressing. The biggest structural blockers from v2 (41-second 100% collapse, bottom-dock clipping on iPhone, blurry 1× canvas, emoji-disc allies, repeated single building, broken off-screen bosses, homepage-only proposal links, zero meta-progression, and zero WhatsApp challenge loop) were tackled directly and mostly solved.

**However, it is NOT yet 8.5/10 soft-launch ready.** Live iPhone screenshots and real playtests caught **six concrete, high-visibility issues** that would hurt a public WhatsApp launch if shipped as-is:
1. **Top-left HUD overlap bug on `390×660` (and border touch on `430×932`):** Whenever Gabriel has a shield (`2.6s` at spawn, `1.5s` after every fix, `2.5s` after heal/law/Mutirão), the `Nv. X` badge overflows outside the HP pill and gets **clipped underneath the center Solarpunk pill** (and `"Fortaleza"` crushes down to `"Fort"`).
2. **Portrait horizontal FOV regression (`TARGET_WORLD_HEIGHT = 760`):** iPhone 14 Pro Max (`430×932`) only sees **`350.6` world px wide** (`175.3` half-width!) vs **`1,216` world px** on Desktop — a **3.47× area disparity** (worse than v2's 2.5×!), keeping horizontal mercenary sniping alive and making the `420 px`-radius Boss Arena Lock 2.4× wider than the screen.
3. **Boss 1 melts in 5.6 seconds** (`1,450 HP` vs Lv. 12 DPS) and its stacked Boss HP Bar + Vignette Toast physically covers Gabriel and the boss during upper-screen fights.
4. **Solarpunk pacing is still ~2× too fast** (`65.1%` by `2:07`, `44/45` buildings transformed by `2:00`, projected `90%` early Final Boss trigger at ~3:15–3:45 — skipping Boss 2 — plus a `nextBossStageIdx = 2` bug that re-spawns Final Boss at `6:30` in Endless Mode).
5. **Early enemy density still misses the horde target** (`8` enemies alive at `0:30` vs ≥20 target), while early-to-mid survivability swung slightly too forgiving once `Cidade Esponja` regen kicks in.
6. **Virality & anti-spam last-mile gaps:** `og:image` uses a **relative URL** (`/assets/og-card.jpg`, which WhatsApp crawlers frequently drop), `og-card.jpg` omits Portuguese accents (`GRATIDAO`, `->`), proposal reading has **0-second dwell**, and tapping all 5 distinct preset deed ideas still unlocks **all 4 cosmetics on Day 1**.

### Scorecard Comparison (1–10, Brawl Stars / Survivor.io Indie-Polish Bar)

| Dimension | v2 | v3.2 | Delta | Honest v3.2 Rationale |
|---|:---:|:---:|:---:|---|
| Core Loop & Fun Factor | 5.5 | **7.0** | **+1.5** | Real Gratitude sinks (Mutirão, Reroll, 1× Revive, meta-bank), 3 weapon evolutions, 45s ring hordes, 60s elites, and a proper Final Boss climax modal. Held back by sparse 0:15–0:40 density (8 alive at 0:30), a 5.6s Boss 1 melt, and low mid-game threat once regen unlocks. |
| Mobile Ergonomics & UI/UX | 6.0 | **7.6** | **+1.6** | `--app-h` VisualViewport sync completely fixed bottom clipping (3- and 4-button docks + 72px DASH fit cleanly on `390×660`), 2× DPR canvas is razor sharp, DPR touch joystick math is spot-on, desktop title split layout is clean. Docked for top-left `Nv. X` pill overflow under shield, `Fort` city truncation, Boss Bar + Toast overlap, and 350px narrow portrait FOV. |
| Visual Assets & Art Direction | 6.0 | **7.5** | **+1.5** | 4 crisp Brawl-Stars-style character ally sprites, 3 distinct grey→solar architectural building pairs, 6 bespoke hotspot beacons, and high-contrast white-core hostile bullets. Still lacks frame animations, `gabriel.png` retains the gem-gauntlet, `og-card.jpg` lacks accents, and 44/45 buildings finish blooming by 2:00. |
| Animations & Game Feel / Juice | 5.0 | **6.6** | **+1.6** | Building X-ray occlusion + roof fade works cleanly; spatial-hash enemy separation (`0` stacked towers) and rooftop collision (`0` rooftop enemies) are rock solid; merged damage numbers + reduced shake toggle + animated title screen feel snappy. Still zero sprite-sheet walk/attack/death frame animations. |
| Economy & Balance Math | 3.0 | **6.2** | **+3.2** | Exponential shop scaling (1,401 ✦ total), uncapped Heal disabled at ≥95% HP, 3 active sinks, and permanent Projetos de Bairro bank cured v2's collapse. Still hits 65.1% Solarpunk by 2:07 (~3:30 to 90% Final Boss), Boss 1 HP (1,450) is ~2.5× too low, and 5 distinct deed taps unlock all cosmetics on Day 1. |
| Storytelling & Civic Authenticity | 4.5 | **7.4** | **+2.9** | All 16 real proposal URLs (8 PT + 8 EN) verified **HTTP 200**; `"Por que importa"` boxes, Brazilian citizen fix vignettes, Gabriel barks, civic-satire bosses (`O Despachante-Mor`), and build summary in Pause. Docked for 0s proposal-read dwell, Day-1 cosmetic unlock, and open P0-12 legal review. |
| Sound & Haptics | 4.0 | **6.4** | **+2.4** | Mid-range phone transients (`460–1,180 Hz`), 20-voice cap, defeat/explosion throttles, procedural Brazilian baião percussion + Solarpunk marimba, and 9-tier haptic priority queue. Still procedural synth (no multi-stem audio or voiced barks), `setInterval(139)` groove jitter, and Phaser still instantiates 1 idle `AudioContext` under `?mute=1`. |
| Virality & Retention | 3.0 | **6.8** | **+3.8** | Daily seeded Brazilian city (8 cities), verified `?desafio=&cidade=&por=` challenge banner & deep link, `navigator.share({ files })` PNG share card with `wa.me` fallback to the *game*, `Projetos de Bairro` meta-upgrades, and OG tags. Docked for relative `og:image` path, accent-free `og-card.jpg`, and localStorage-only leaderboard. |
| **Overall (8-Dim Average)** | **4.6** | **6.9** | **+2.3** | **Solid Beta — one focused 2–3 day polish sprint away from an 8.5+/10 soft-launch build.** |

---

## 2. Direct Verdict on the User's 3 iPhone Pain Points

### Pain Point #1: *"Buttons cut off / wrapping awkwardly on iPhone"* → **MOSTLY FIXED (Bottom Dock 100% Fixed; 1 Top-Bar Overflow Bug Remains)**
- **Bottom Dock & Modals — PASS (0 clipped controls):**
  - On **Tight iPhone Chrome (`390×660 @ DPR 2`)**, `--app-h` synced to `660px` and `.safe-bottom` (`padding-bottom: max(1.45rem, ...)`) lifted every bottom CTA cleanly above the viewport edge.
  - **Title screen** (`01_390x660_title.png`, `02_390x660_title_challenge.png`): `JOGAR AGORA` (`y: 524..583`), `Propostas & Ações`, `Como Jogar`, and the `?desafio=...` banner all fit with zero clipping and generous breathing room.
  - **Gameplay Bottom Dock with 3 buttons AND with 4 buttons when Mutirão unlocks** (`08_390x660_hud_3btn_start.png`, `10_390x660_hud_4btn_mutirao.png`, `24_t65_allies_elite.png`): All 4 shop buttons (`Vida 15`, `Apoio 0/6 24`, `Lei 30`, `Mutirão 100`) plus the `72×72 px` round `DASH` button fit cleanly in one row with **0 clipped buttons and 0 text wrapping/overflow**.
  - **How To Play, Civic Hub (4 tabs), Pause Modal, Weapon Choice Modal, Law Choice Modal, and Game Over Modal**: All verified cleanly framed with pinned footers and smooth internal scrolling (`clipped: 0` on every visible control).
- **Top HUD Bar — FAIL on `390×660` (and cramped on `430×932`):**
  - In [GameHud.tsx](../../src/components/GameHud.tsx#L49-L66), the left HP pill shares `~121 px` width on `390×660` and lacks `overflow-hidden`. Whenever Gabriel has ANY active shield (`2.6s` at spawn, `1.5s` after every civic fix, `2.5s` after heal/law/Mutirão), `❤️ 130/130 🛡 3s Nv. 1` overflows ~18 px past the right border, **burying the level number underneath the Center Solarpunk pill** (visually confirmed in `08`, `10`, `20`, `22`, `24`, `26` — e.g., `Nv. 12` displays only `Nv.`). Even on `430×932` (`14_430x932_hud.png`), `Nv. 1` presses onto the pill border.
  - In the Center pill right next to it ([GameHud.tsx](../../src/components/GameHud.tsx#L101-L108)), `02:07 📍 Fort 26289` truncates `"Fortaleza"` down to 4 letters (`Fort`), and longer city names (`Belo Horizonte`) will crush to 2–3 letters.

### Pain Point #2: *"UI feels too small on phones"* → **FIXED (Strong Pass)**
- **Measured visual sizing on `390×660 @ DPR 2` & `430×932 @ DPR 3`:**
  - Title `JOGAR AGORA` CTA is `364×59 px` (`20px` display font); bottom shop buttons are chunky tactile arcade tiles (`~66–88 px` wide × `78 px` tall); round `DASH` button is `72×72 px`; top Pause button is `50×52 px`; Mini-Radar is `52×52 px`.
  - In-world character readability jumped dramatically: `TARGET_WORLD_HEIGHT = 760` + `2× DPR` backing store renders Gabriel at **`86.3 CSS px` tall on iPhone 14 Pro Max** (`74.1 CSS px` on Desktop) with crisp ink outlines, bespoke hotspot medallions, and large, punchy merged damage numbers.
  - *Minor remaining sizing nits:* Only the `9px–10px` micro-labels inside Game Over / Pause stat boxes (`PONTOS`, `RESOLVIDOS`) and the cramped `11px` center HUD timer/city/score row feel tight; everything interactive is now thumb-friendly and clearly legible.

### Pain Point #3: *"Dying too fast early in the run"* → **FIXED (Arguably Swung Slightly Too Forgiving)**
- **Live Test 2A — Standing 100% Motionless in the First Hotspot (`390×660`):**
  - Gabriel walked into the first hotspot at `t = 1.7s` and **stopped moving completely for 34.2 seconds** (zero dodging, zero heals, Pulso Solar auto-fire only).
  - Result: **Completed the first hotspot fix at `t = 4.7s` at FULL HP (`130/130`)** (receiving `+10 HP` + `1.5s` shield), dipped gently to `67/130 HP` by `t = 11.6s`, and **stayed alive at `67/130 HP` all the way to `t = 34.2s`** (48 kills, never died!).
- **Live Test 2B — Human-Like Active Play (`0:00 → 2:07`):**
  - Starting stats (`130 HP`, `2.6s` spawn shield, `×0.72` enemy damage under `45s`, `700 ms` i-frames, `+10 HP` + `1.5s` shield per fix, no ranged mercenaries until `45s`) kept Gabriel comfortably between `88/130` and `185/185 HP` through the entire opening, including the `0:45` Ring Horde Wave (`25` enemies) and `1:00` Elite.
  - **Honest balance caveat:** Once `Cidade Esponja` (`+2.2 HP/s` regen) + 2 allies are active, Gabriel becomes *almost too hard to kill* — after Boss 1 died at `2:07`, intentionally walking *toward* enemies without healing still took **67.3 seconds** (`2:07 → 3:14`, 1,215 kills) to trigger Game Over. Great for casual mobile accessibility; worth gently tightening mid-game contact/bullet pressure after `1:30`.

---

## 3. P0-1 through P0-12 Verification Matrix

| # | Requirement (from v2 Audit) | Status | Measured Live / Source Evidence in v3.2 |
|---|---|:---:|---|
| **P0-1** | **Retune Solarpunk pacing** (target ~10–12m or clean 6–8m arc; last 10% gated by Final Boss) | **PARTIAL** | 90% cap + Final Boss victory climax modal implemented ([ArenaScene.ts](../../src/game/scenes/ArenaScene.ts#L1236-L1272)), eliminating the 0:41 collapse. **However**, hotspot `solarpunkGain` (`1.6–2.0%` in [civicProblems.ts](../../src/data/civicProblems.ts#L41-L141)) still drove live Solarpunk to **57.1% by 2:00** and **65.1% by 2:07** (projected 90% early Final Boss trigger at ~3:15–3:45, skipping Boss 2), and `44/45` buildings transformed by `2:00`. Also contains `nextBossStageIdx = 2` duplicate-Final-Boss bug in Endless Mode. |
| **P0-2** | **Exponential shop costs, uncapped Heal disabled ≥95% HP, + 3 Gratitude sinks** | **PASS** | Laws `30×1.38^n` (959 ✦), Allies `24×1.45^n` (442 ✦), uncapped Heal `15+8n` disabled as `"Cheio"` at ≥95% HP ([ArenaScene.ts](../../src/game/scenes/ArenaScene.ts#L901-L920)). All 3 sinks live & working: Mutirão (`100 ✦`, `35s` CD), Reroll (`20+10n ✦`), 1× Revive (`180 ✦`), plus 10% permanent meta-bank (`+47 ✦` awarded on Game Over). Bank stayed healthy (`5–96 ✦`) throughout the active run. |
| **P0-3** | **Early density & waves** (≥20 enemies alive by `0:30`, 45s ring hordes, 60s elites) | **PARTIAL** | 45s Ring Horde Wave (`25` enemies at `0:45`, `76` at `3:00`) and 60s Elites (`+10 ✦` drop) work great. **FAIL on 0:30 acceptance bar:** live run measured only **3–9 enemies alive between 0:15 and 0:40** (**8 alive at `0:30`**) because `batch` stays `1` until `28s` ([ArenaScene.ts](../../src/game/scenes/ArenaScene.ts#L2136-L2146)). |
| **P0-4** | **Boss fix** (95% KB resist, in-view telegraph, arena lock, priority target, 3 patterns, 25–45s kill) | **PARTIAL** | Telegraph on-screen at `2:00.0` (`dist 153 px`, `onScreen: true`), spawned on-screen at `2:01.7` with Arena Lock, 95% KB resistance, 35% boss-priority targeting, and 3 patterns implemented ([ArenaScene.ts](../../src/game/scenes/ArenaScene.ts#L2571-L2597)). **FAIL on kill duration:** `O Despachante-Mor` (`1,450 HP`) died in **5.6 seconds** (`121.7s → 127.3s`, before reaching Pattern 2!), far below the 25–45s target. |
| **P0-5** | **DPR-correct rendering + normalized camera zoom** (≥2× backing store, fair FOV across devices) | **PARTIAL** | **DPR PASS:** Backing store measured `780×1320` on `390×660 @ DPR 2` (2×) and `860×1864` on `430×932 @ DPR 3` (2×), with accurate DPR touch joystick coordinates. **FOV PARTIAL/REGRESSION:** Normalizing only vertical height to `TARGET_WORLD_HEIGHT = 760` gave `760 px` height on every device, **but shrank portrait width to `350.6 world px`** on `430×932` vs `1,216 world px` on `1280×800` (**3.47× area disparity** — worse than v2's 2.5×). |
| **P0-6** | **WhatsApp virality basics** (OG tags + card, `?desafio=&cidade=` link to game, `navigator.share({files})`) | **PARTIAL** | `?desafio=42500&cidade=goiania&por=Gabriel` verified live (renders challenge banner + locks city to Goiânia); `shareRunWithCard()` uses `navigator.share({ files })` with `wa.me` fallback pointing to the *game* URL ([shareCard.ts](../../src/services/shareCard.ts#L10-L82)); `1200×630` `og-card.jpg` exists. **Gaps:** `og:image` / `twitter:image` in [index.html](../../index.html#L23-L32) are **relative paths (`/assets/og-card.jpg`)** (WhatsApp requires absolute `https://`), and `og-card.jpg` lacks Portuguese diacritics (`GRATIDAO`, `->`). |
| **P0-7** | **Real proposal deep links (8 URLs) + click-and-dwell read unlock** | **PARTIAL** | **All 16 deep links (8 PT + 8 EN) verified HTTP 200** on `gabriel-rodrigues.com/projetos/...` ([laws.ts](../../src/data/laws.ts#L63-L284)). `"Abra primeiro"` is disabled until click. **Gap:** `handleMarkProposalRead` ([App.tsx](../../src/App.tsx#L176-L179)) only checks `Boolean(openedProposalAt[lawId])` with **0-second dwell** — verified unlocking instantaneously (`0.15s`) after clicking. |
| **P0-8** | **Deed anti-spam** (1/category/day, cosmetics paced over days, 5 taps cannot unlock everything) | **FAIL** | Repeating the *same* button is blocked (`sameBtnDisabledAfter1: true`), **but** `COSMETICS` max requirement is still `5` deeds while `REAL_GOOD_DEEDS_IDEAS` offers **5 distinct preset buttons** (+ 1 custom input) on Day 1. Verified live: tapping all 5 preset ideas in `<1 second` yielded `5/5` deeds and **unlocked all 4 cosmetics on Day 1** (`07_390x660_civichub_cosmetics.png`). |
| **P0-9** | **Readability fixes** (hero occlusion silhouette, spatial-hash separation, bullet outline, merged dmg, heal CTA) | **PASS** | All 5 verified live! Occlusion fades building (`alpha 0.64→0.42`) & draws emerald X-ray silhouette (`25_building_occlusion_xray.png`); spatial hash yielded `0` stacked pairs in 38/39 samples & `0` rooftop enemies across all 39 samples; white-core crimson bullets pop sharply; merged damage numbers (`220ms`) are clean; Heal CTA shows disabled `"Cheio"` at ≥95% HP. |
| **P0-10** | **Juice hygiene** (selective hit-stop/shake, reduce-shake toggle, haptic priority queue) | **PASS** | Minor shockwaves (Onda, journalist, dash) pass `heavyFeel = false` (no hit-stop/shake spam); `"Reduzir tremor de tela"` toggle is wired in `PauseModal` → `ArenaScene`; [haptics.ts](../../src/services/haptics.ts#L12-L120) implements a 9-tier priority queue + per-kind cooldowns (`hit: 120ms`, `crit: 140ms`, iOS `150ms`). |
| **P0-11** | **Audio for phones** (mid-range transients, voice pool, defeat/explosion throttles) | **PASS (code)** | [audio.ts](../../src/services/audio.ts#L10-L437) adds `playMidTransient` (`460–1,180 Hz`) to every impact cue, caps concurrent voices at `20`, and throttles `playEnemyDefeat` (`65ms`) and `playExplosion` (`120ms`). *(Still requires a quick human ear-check on a real iPhone & Android speaker; note Phaser's internal sound manager still spawns 1 idle `AudioContext` under `?mute=1`.)* |
| **P0-12** | **Legal / comms review** (electoral-law exposure, gauntlet likeness) | **OPEN / UNVERIFIED** | Organizational/legal gate cannot be verified in code. Note that [gabriel.png](../../dist/assets/sprites/gabriel.png) in-game sprite still wears a gem-studded golden gauntlet (whereas the title keyart uses a solar wrist-brace), and no non-electoral / civic-education disclaimer appears in the UI. |

**Matrix Tally:** **5 Pass** (P0-2, P0-9, P0-10, P0-11 + DPR half of P0-5) · **5 Partial** (P0-1, P0-3, P0-4, P0-5, P0-6, P0-7 → 6 Partial) · **1 Fail** (P0-8) · **1 Open** (P0-12). *(Exact count across 12 items: 4 full Pass, 6 Partial, 1 Fail, 1 Open.)*

---

## 4. New Regressions & Remaining Bottlenecks Found in v3.2

1. **[NEW REGRESSION — HIGH] Top-Left HUD `Nv. X` Pill Overflows & Clips Behind Center Pill on iPhone (`390×660` & `430×932`)**
   - **Where:** [GameHud.tsx](../../src/components/GameHud.tsx#L49-L66) and [GameHud.tsx](../../src/components/GameHud.tsx#L101-L108).
   - **Evidence:** Whenever `shieldSec > 0.2` (constant during play because every civic fix grants `1.5s` shield!), `185/185 🛡 2s Nv. 12` exceeds the `121 px` pill width and slides straight underneath the center Solarpunk box. Simultaneously, the center pill squeezes `"Fortaleza"` down to `"Fort"`.
   - **Fix:** Move the shield indicator onto the HP bar (glowing emerald bar border / tiny badge overlay on the bar itself) instead of the HP/Level text row, add `overflow-hidden` to pills, and move City Name into a subtle compact tag or abbreviate UF (`FOR` / `GYN` / `BH`) on `<420px` screens so timer + score never collide.

2. **[NEW REGRESSION — HIGH] `TARGET_WORLD_HEIGHT = 760` Shrinks Portrait Horizontal FOV to `350.6 world px` (3.47× Desktop Disparity)**
   - **Where:** [ArenaScene.ts](../../src/game/scenes/ArenaScene.ts#L40) & [L451-L456](../../src/game/scenes/ArenaScene.ts#L451-L456) (note the stale comment still says `~920` while the constant was lowered to `760`!).
   - **Evidence:** Measured live on `430×932 @ DPR 3`: `zoom = 2.4526`, visible world = **`350.6 × 760` (`266,489 px²`)**. On `1280×800 @ DPR 1`: `zoom = 1.0526`, visible world = **`1,216 × 760` (`924,160 px²` — 3.47× larger!)**. On iPhone 14 Pro Max, the central plaza circle nearly touches both screen edges (`14_430x932_hud.png`), mercenaries (`stopDist = 175`, `shootRange = 560`) still snipe off-screen horizontally, and the `420 px`-radius Boss Arena Lock extends far beyond the left/right edges.
   - **Fix:** Compute zoom using a **minimum visible width floor** on portrait phones (e.g., `const zoom = Math.min(h / 860, w / 480)` clamped appropriately, or zoom by geometric mean `Math.sqrt(w * h) / 720` so both portrait and landscape share a ~480+ px minimum width and similar visible world area!).

3. **[REGRESSION / BUG — HIGH] Early 90% Final Boss Trigger Skips Boss 2 AND Duplicates Final Boss at `6:30` in Endless Mode**
   - **Where:** [ArenaScene.ts](../../src/game/scenes/ArenaScene.ts#L1246-L1256) and [L2091-L2096](../../src/game/scenes/ArenaScene.ts#L2091-L2096).
   - **Evidence:** Line 1254 sets `this.nextBossStageIdx = 2` (NOT `3`!) when spawning `BOSS_ROSTER[2]` early at 90% Solarpunk. Because live Solarpunk already reaches `65.1%` at `2:07`, active players hit 90% around `3:15–3:45`, skipping Boss 2 (`4:15`), killing Final Boss early, and if they click `"Continuar no Modo Infinito"`, `updateSpawners` sees `nextBossStageIdx (2) < 3` at `6:30` and spawns `BOSS_ROSTER[2]` a second time!
   - **Fix:** Set `this.nextBossStageIdx = 3` (or `BOSS_ROSTER.length`), and retune hotspot `solarpunkGain` to `1.0–1.2%` + tighten building bloom radius (`440 → 260 px`) so the city blooms progressively over a full 6–7 minute arc instead of finishing 44/45 buildings by `2:00`.

4. **[BALANCE — HIGH] Boss 1 Melts in 5.6 Seconds & Stacked Top Overlays Hide Combat**
   - **Where:** [barks.ts](../../src/data/barks.ts#L20-L36), [GameHud.tsx](../../src/components/GameHud.tsx#L147-L194).
   - **Evidence:** `O Despachante-Mor` (`1,450 HP`) died in **`5.6s`** (`2:01.7 → 2:07.3`), never reaching Pattern 2 (`Contrato Superfaturado`), and during `27_boss1_fight.png` the stacked Boss HP Bar + Citizen Vignette Toast obscured the top 36% of the `390×660` viewport right over Gabriel and the boss.
   - **Fix:** Raise Boss base HPs to `~3,600 / 6,500 / 10,500` (or scale by player DPS/level) for true 25–40s boss fights; suppress/defer non-boss citizen vignette toasts while a Boss HP Bar is visible (and make the Boss Bar a sleek single-line compact strip on `<640px`).

5. **[BALANCE — MEDIUM] Sparse Opening Density (`8` Alive at `0:30`) vs Over-Forgiving Mid-Game Sustain**
   - **Where:** [ArenaScene.ts](../../src/game/scenes/ArenaScene.ts#L2133-L2146), [L2815-L2816](../../src/game/scenes/ArenaScene.ts#L2815-L2816).
   - **Evidence:** Only `3–9` enemies alive from `0:15` to `0:40` (`8` at `0:30`), then `Cidade Esponja` regen (`2.2 HP/s`) + `+10 HP` & `1.5s` shield per fix made dying after `2:00` take `67.3s` even while walking straight into swarms.
   - **Fix:** Start `batch = 2` at `0:12` (not `0:28`) with opening interval `650 ms` so `18–24` soft melee lobbyists fill the screen by `0:30` (high spectacle, low burst damage); cap `Cidade Esponja` regen at `1.2 HP/s` and scale enemy contact/bullet damage slightly steeper after `1:30`.

6. **[VIRALITY & AUTHENTICITY — MEDIUM] Relative `og:image` Path, Accent-Free OG Card, 0s Proposal Dwell, Day-1 Deed Unlock**
   - **Where:** [index.html](../../index.html#L23-L32), [og-card.jpg](../../dist/assets/og-card.jpg), [App.tsx](../../src/App.tsx#L176-L179), [CivicHubModal.tsx](../../src/components/CivicHubModal.tsx#L373-L398).
   - **Fix:** Use full absolute `https://...` URLs for `og:image` & `twitter:image` (and fix `GRATIDÃO` / `Gratidão` accents + arrow glyph on `og-card.jpg`); enforce a real `15s` dwell check (`Date.now() - openedProposalAt[lawId] >= 15000`) with a friendly countdown on `"Marcar como lida"`; limit total logged deeds to **max 1–2 per calendar day** across all categories so the 5-deed final cosmetic spans multiple days.

7. **[MINOR POLISH NITS FOUND IN AUDIT]**
   - Duplicate external-link arrow on proposal buttons: `"Ler proposta real ↗"` + `<ExternalLink />` icon ([CivicHubModal.tsx](../../src/components/CivicHubModal.tsx#L216-L217), [ChoiceModal.tsx](../../src/components/ChoiceModal.tsx#L140-L141)).
   - Desktop controls hint (`TitleScreen` / `HowToPlayModal`) still lists `1/2/3: Loja` without `4: Mutirão` ([translations.ts](../../src/i18n/translations.ts#L50)).
   - Phaser creates 1 idle `AudioContext` on boot even under `?mute=1` (pass `audio: { noAudio: soundEngine.isForceSilent() }` in [createGame.ts](../../src/game/createGame.ts#L15-L33) for true zero-`AudioContext` headless silence).
   - Still **zero sprite-sheet frame animations** (P1-1) and **localStorage-only leaderboard** (P1-3) — the two biggest levers between a 7.5 and a true 9.0/10 indie hit.

---

## 5. Tight Next-Step Action List (Top 7 Surgical Fixes Ranked by ROI → 8.5+/10)

| Priority | Surgical Fix | Effort | Expected Impact |
|:---:|---|:---:|---|
| **1** | **Fix Top HUD Overflow & Boss-Bar Stacking (`GameHud.tsx`):** Move shield badge onto the HP bar, add `overflow-hidden`, compact city label (`UF` or icon-only when score ≥ 4 digits on `<420px`), and hide/compact vignette toasts while a Boss HP bar is active. | **XS (1–2h)** | Fixes the #1 visible iPhone visual bug immediately. |
| **2** | **Fix Portrait Horizontal FOV (`ArenaScene.ts`):** Replace `scale.height / 760` with area-balanced zoom (`Math.min(h / 860, w / 480)`) so iPhone portrait sees `≥480 world px` wide (cutting desktop disparity from 3.47× to ~1.8× and eliminating off-screen mercenary sniping). | **XS (1h)** | Transforms mobile spatial awareness & fairness. |
| **3** | **Fix Boss 1–3 HP, Early 0:30 Density, & Solarpunk 6–7m Curve (`ArenaScene.ts`, `barks.ts`, `civicProblems.ts`):** Raise Boss HPs to `3,600 / 6,500 / 10,500`; set `nextBossStageIdx = BOSS_ROSTER.length` on early Final Boss spawn; drop hotspot `solarpunkGain` to `1.0–1.2%` and bloom radius `440 → 260 px`; move `batch = 2` to `t = 12s` (`interval = 650ms`); trim `Cidade Esponja` regen to `1.2 HP/s`. | **S (3–4h)** | Fixes P0-1, P0-3, P0-4, and Boss-2-skip bug in one tuning pass. |
| **4** | **Fix WhatsApp OG Card & Link Preview (`index.html`, `og-card.jpg`):** Change `og:image` & `twitter:image` to absolute `https://` production URLs and regenerate `og-card.jpg` with proper Portuguese accents (`GRATIDÃO`, `Gratidão`, `▶`). | **XS (1h)** | Prevents broken/ugly WhatsApp link previews at launch. |
| **5** | **Close Anti-Spam Loopholes (`App.tsx`, `CivicHubModal.tsx`):** Cap real-world deeds at **2 per day total** across all categories (pacing the 5-deed skin across ≥3 days) and enforce a **15s dwell timer** after clicking a proposal link before `"Marcar como lida"` unlocks. | **XS (1–2h)** | Turns P0-7 & P0-8 into clean PASSes. |
| **6** | **Plug in a Real Daily-City Global Leaderboard (`leaderboard.ts`):** Wire the existing `LeaderboardAdapter` to Cloudflare D1 / Supabase with basic sanity validation (score vs time/kills) so `"Hoje: Fortaleza"` has real daily competition. | **M (1–2d)** | Biggest D1/D7 retention & WhatsApp bragging-rights multiplier. |
| **7** | **4-Frame Walk Cycles + Legal/Gauntlet Sign-Off (P1-1 + P0-12):** Add even 4-frame sprite-sheet walk cycles for Gabriel + 3 core enemies, swap the sprite's gem-gauntlet to match the title keyart's solar wrist-brace, and complete TSE / electoral-law review before public promotion. | **M–L (3–5d)** | Bridges the visual gap to Survivor.io and clears launch risk. |
