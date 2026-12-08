# Brasil Solarpunk 2030: Gratidão & Reforma
## Studio production audit (Senior Producer + action-roguelite player review)

**Build audited:** production bundle `dist/` (built 2026-12-07 18:25:02, newer than every file in `src/`), plus a full read of the source.
**Benchmark:** a public mobile-web launch on `gabriel-rodrigues.com` that people actually pass around on WhatsApp, held to Brawl Stars / Survivor.io indie polish.
**Audit date:** 2026-12-07.

> [!NOTE]
> **How the playtest was run, and what changed along the way.** I opened the T3 preview tab in the background with `?mute=1`, as instructed. Every `preview_snapshot` call failed with *"The browser is not producing screenshot frames"* because the T3 window was minimised. A few minutes later the `vite` dev server on `:5173` stopped: the process was gone and the port was closed. I did not restart it. Instead I served the fresh `dist/` build from a private localhost port and drove a **muted headless Chrome** against it (`--mute-audio` plus `?mute=1`, so `SoundEngine.forceSilent` was on and no `AudioContext` was ever created). Movement, dash and shop presses were sent as real keyboard events through CDP. Navigation was a scripted "seek the nearest hotspot" autopilot, and I made the purchase decisions. Total: about 10 minutes of game time over 3 mobile runs (430×932 @ DPR 3, iPhone 14 Pro Max metrics) and 1 desktop run (1280×800). I closed the preview tab, the headless browser and the static server at the end. Frame rate in the software-rendered headless browser was about 28 FPS, so **I make no claims about performance**. Screenshots are linked below as evidence.

---

## 1. Executive verdict and current maturity

**Maturity: late Playable Vertical Slice. Feature-complete in shape, pre-Alpha in content depth and balance. Not ready for soft launch.**

The core idea is good and genuinely different. A survivor-like where combat feeds XP and **civic repair feeds a second currency** you spend mid-run on survival, allies and real policy laws is a hook nobody else in the genre has. The UI shell (title, hub, modals, HUD) looks like a product. The city visibly "blooming" from grey concrete to solar rooftops and ipê trees is the best moment in the game.

The run itself falls apart at the economy layer:

- **You reach the stated victory condition, "100% Solarpunk", at 0:41.** I measured 0:41 in run A and about 0:56 in run B, both by buying 3 laws.
- **Every law and ally is bought by about 3:30.** After that, Gratitude piles up with nothing to spend it on (**1,085 ✦ banked at 5:45**).
- The first 2 minutes show **3 to 16 enemies on screen**. That is nowhere near the "horde" fantasy the genre promises.
- Bosses spawn off-screen, have **no knockback resistance**, and get juggled out of view. One sat at full HP for 27 s, and another sat at 31 HP for about 20 s.
- On retina phones the game renders at **one third of native resolution** (canvas 430×932 at DPR 3).

### Scorecard (1–10, against the Brawl Stars / Survivor.io indie-polish bar)

| Dimension | Score | One-line rationale |
|---|:---:|---|
| Core Loop & Fun Factor | **5.5** | Novel two-currency loop and good moment-to-moment pickups, but the goal collapses at 0:41 and early density is too low to create tension. |
| Mobile Ergonomics & UI/UX | **6.0** | Floating joystick, thumb-reachable shop and dash, clean modals. But the 1× DPR canvas is blurry, portrait FOV is 2.5× smaller than desktop, and the heal button is a trap at full HP. |
| Visual Assets & Art Direction | **6.0** | Strong key art and a lovely grey→solar building swap. Undercut by static 3/4-view sprites, one building model repeated about 45×, emoji-disc allies and a generic "!" on every hotspot. |
| Animations & Game Feel / Juice | **5.0** | Squash-stretch, hit-stop, debris and afterimages exist, but there are no frame animations at all, hit-stop and shake are overused, and the player gets hidden behind buildings. |
| Economy & Balance Math | **3.0** | Laws alone add up to 121% Solarpunk. Shop costs are flat and linear. Heal is capped at 36 ✦. There is no late Gratitude sink, and cosmetics can be unlocked with 5 taps. |
| Storytelling & Civic Authenticity | **4.5** | Mapping laws to real proposals is the right instinct, but every "real proposal" link goes to the homepage, there is no narrative arc, and the villains are generic. |
| Sound & Haptics | **4.0** | Silent-mode handling is excellent and the foley is tasteful. But there is no music, the sub-bass cues are inaudible on phone speakers, voices are unthrottled, and the haptic engine has no priority system. |
| Virality & Retention | **3.0** | Text-only `wa.me` share that links to the homepage, not the game. No Open Graph tags. Local-only leaderboard, no daily hook, no meta-progression. |
| **Weighted overall** | **≈4.6** | A good prototype that needs a balance-and-virality sprint before any public push. |

---

## 2. What "the next level" looks like

What separates this build from a game Brazilians forward in family groups and replay 10+ times:

1. **A run with an arc and an ending.** Today, "100% Solarpunk" fires at 0:41 and then the copy says *"Continue pelo recorde"*. Hit games pace the fantasy instead: a **10–12 minute "Mandato"** where the city fills in district by district, three boss beats (min 3 / 7 / 11), and a **final boss plus a "Brasil 2030" ending moment** at 100%. Reaching 100% should be the reason people replay, not something that happens in the first minute.
2. **Something worth sending.** Brazilians share *their own result*, *a challenge to a friend*, and *a city they recognise*. Needed:
   - a dynamic Open Graph preview card;
   - a `?desafio=<score>&cidade=<seed>` deep link back into **the game**;
   - a **daily seeded city** ("Hoje: Recife — 34.120 pts, me bate?");
   - a before/after image of *your* city attached through `navigator.share({ files })`.
3. **Something that grows between runs.** Survivor.io and Brawl Stars run on persistent goals. The only persistence here is 4 cosmetics behind an honour-system counter that 5 taps fills. Add a light meta layer: permanent "Projetos de Bairro" bought with banked Gratitude, unlockable starting allies or weapons, and per-law mastery.
4. **Characters that move.** Every sprite is a single static frame being squashed. Even 4-frame walk cycles, a 3-frame attack and a death pop on the hero plus 4 enemies would change how the game is perceived more than any other art task.
5. **A sound that is recognisably Brazilian.** Right now it is a pink-noise breeze plus marimba ticks. A short adaptive loop (baião/forró/samba-reggae percussion) that adds layers as the Solarpunk % rises would give the game a sonic identity, and that is what makes short clips of it shareable.
6. **Authenticity you can check.** Each law should link to the *specific* proposal page, show real status and date, and give a one-sentence "why it matters" in plain Portuguese. Today all 8 links point to `https://gabriel-rodrigues.com/`.

---

## 3. Live playtest report (mobile and desktop)

### 3.1 Front end (mobile portrait, 430×932)

| Screen | Evidence | Impressions |
|---|---|---|
| Title | ![Title](/home/gabriel/.t3/userdata/providers/antigravity/ac0a3dfd6dddb20962cecff6ee5fe65e19d3923be20e52c5ab52ff877f7e4c32/antigravity-acp/brain/f1aed256-3d2b-4ef7-b7cc-c627f47b2b33/scratch/shots/01_title_mobile.jpg) | **Best screen in the game.** The key art is warm, readable and on-brand, and the "JOGAR AGORA" CTA sits right under the thumb. Missing: a one-line pitch of what you *do* ("Conserte o Brasil, enfrente o lobby"). The "Boas Ações Reais: 0" chip is unexplained to a new player. |
| Como Jogar | [02_howto_mobile.jpg](/home/gabriel/.t3/userdata/providers/antigravity/ac0a3dfd6dddb20962cecff6ee5fe65e19d3923be20e52c5ab52ff877f7e4c32/antigravity-acp/brain/f1aed256-3d2b-4ef7-b7cc-c627f47b2b33/scratch/shots/02_howto_mobile.jpg) | Clear 4-card explainer with good contrast. "Inimigos NÃO dão Gratidão" is the key rule and it is stated well. It is text-only; a 3-panel illustrated version, or an in-run first-time tutorial, would teach better. |
| Propostas & Ações | ![Hub](/home/gabriel/.t3/userdata/providers/antigravity/ac0a3dfd6dddb20962cecff6ee5fe65e19d3923be20e52c5ab52ff877f7e4c32/antigravity-acp/brain/f1aed256-3d2b-4ef7-b7cc-c627f47b2b33/scratch/shots/05_civichub_expanded.jpg) | Very scannable accordion with good icon colour-coding and stage tags ("EM DEBATE"). Expanding a card shows the real summary plus the in-game effect, which is a smart pairing. **However:** "Ler proposta real ↗" goes to the homepage, and "Marcar como lida (+1 Ação)" works without opening anything. |
| Ações tab | [06_civichub_deeds.jpg](/home/gabriel/.t3/userdata/providers/antigravity/ac0a3dfd6dddb20962cecff6ee5fe65e19d3923be20e52c5ab52ff877f7e4c32/antigravity-acp/brain/f1aed256-3d2b-4ef7-b7cc-c627f47b2b33/scratch/shots/06_civichub_deeds.jpg) | Good deed prompts. **Exploit confirmed live:** I tapped "Ajudei um vizinho…" 5 times in under 1 s, the counter went to 5, and **all 4 cosmetics unlocked** ([43_desktop_cosmetics_after_5taps.jpg](/home/gabriel/.t3/userdata/providers/antigravity/ac0a3dfd6dddb20962cecff6ee5fe65e19d3923be20e52c5ab52ff877f7e4c32/antigravity-acp/brain/f1aed256-3d2b-4ef7-b7cc-c627f47b2b33/scratch/shots/43_desktop_cosmetics_after_5taps.jpg)). |

### 3.2 Run A, minute by minute (mobile, autopilot to hotspots, laws bought first)

| Time | What happened | Evidence |
|---|---|---|
| 0:00–0:03 | Spawn in the dark plaza with 4 lobbyists off to the sides. The golden arrow points at the first hotspot (about 248 px away). **Readable, but sleepy:** muted blue-grey palette and only 5–7 enemies. | ![3s](/home/gabriel/.t3/userdata/providers/antigravity/ac0a3dfd6dddb20962cecff6ee5fe65e19d3923be20e52c5ab52ff877f7e4c32/antigravity-acp/brain/f1aed256-3d2b-4ef7-b7cc-c627f47b2b33/scratch/shots/11_run_3s.jpg) |
| 0:05 | Standing in "Escola Sem Laboratório". The ring fill and the top bar ("Instalando Sistema Brasil… 50%") both show progress, which is clear. The beacon is the same generic "!" used for all 6 problem types. | [13_fixing_hotspot.jpg](/home/gabriel/.t3/userdata/providers/antigravity/ac0a3dfd6dddb20962cecff6ee5fe65e19d3923be20e52c5ab52ff877f7e4c32/antigravity-acp/brain/f1aed256-3d2b-4ef7-b7cc-c627f47b2b33/scratch/shots/13_fixing_hotspot.jpg) |
| 0:06–0:07 | **First fix: +15 ✦ and +6%.** Nearby buildings pop into solar versions and ipê trees sprout. **This is the hook moment and it lands.** However, "Vida + Escudo" lights up as a glowing green CTA *at full HP*, which invites wasting 12 ✦ on a 3 s shield. | ![fix](/home/gabriel/.t3/userdata/providers/antigravity/ac0a3dfd6dddb20962cecff6ee5fe65e19d3923be20e52c5ab52ff877f7e4c32/antigravity-acp/brain/f1aed256-3d2b-4ef7-b7cc-c627f47b2b33/scratch/shots/14_after_fix.jpg) |
| 0:11–0:13 | Second fix (35 ✦). First level-up at 0:12.9 with a clean 3-card modal. First law (24 ✦) takes Solarpunk to **25%**. | ![lvl](/home/gabriel/.t3/userdata/providers/antigravity/ac0a3dfd6dddb20962cecff6ee5fe65e19d3923be20e52c5ab52ff877f7e4c32/antigravity-acp/brain/f1aed256-3d2b-4ef7-b7cc-c627f47b2b33/scratch/shots/12_first_modal.jpg) |
| 0:19 | Second law, **53%**. | — |
| 0:28 | Dashed through a lobbyist barricade (+3 ✦, debris, ring). Satisfying, but the "+3 ✦" text is tiny. | [24_dash_barricade.jpg](/home/gabriel/.t3/userdata/providers/antigravity/ac0a3dfd6dddb20962cecff6ee5fe65e19d3923be20e52c5ab52ff877f7e4c32/antigravity-acp/brain/f1aed256-3d2b-4ef7-b7cc-c627f47b2b33/scratch/shots/24_dash_barricade.jpg) |
| 0:28 | Third law, **78%**. Law modal: three cards, each showing the real summary, the effect and the "+14%" chip. Readable, but the run is paused while you read paragraphs. | ![law](/home/gabriel/.t3/userdata/providers/antigravity/ac0a3dfd6dddb20962cecff6ee5fe65e19d3923be20e52c5ab52ff877f7e4c32/antigravity-acp/brain/f1aed256-3d2b-4ef7-b7cc-c627f47b2b33/scratch/shots/20_law_modal.jpg) |
| **0:41** | **"BRASIL 100% SOLARPUNK! Continue pelo recorde!"** Screen flash, every building transforms. *The game's thesis is complete 41 seconds in, with 3 laws and 10 fixes.* | ![100](/home/gabriel/.t3/userdata/providers/antigravity/ac0a3dfd6dddb20962cecff6ee5fe65e19d3923be20e52c5ab52ff877f7e4c32/antigravity-acp/brain/f1aed256-3d2b-4ef7-b7cc-c627f47b2b33/scratch/shots/28_solarpunk100.jpg) |
| 0:44 | First ally, the "Guarda-Costas Cívico": a small shield-icon disc, not a character. **Zero enemies on screen.** | [L_23_after_ally.jpg](/home/gabriel/.t3/userdata/providers/antigravity/ac0a3dfd6dddb20962cecff6ee5fe65e19d3923be20e52c5ab52ff877f7e4c32/antigravity-acp/brain/f1aed256-3d2b-4ef7-b7cc-c627f47b2b33/scratch/shots/L_23_after_ally.jpg) |
| 1:00 | Green, fully bloomed city. It looks good, but nothing is left to change visually for the rest of the run. Ally discs and pickups are similar in size and add noise. | ![60](/home/gabriel/.t3/userdata/providers/antigravity/ac0a3dfd6dddb20962cecff6ee5fe65e19d3923be20e52c5ab52ff877f7e4c32/antigravity-acp/brain/f1aed256-3d2b-4ef7-b7cc-c627f47b2b33/scratch/shots/26_t60.jpg) |
| 1:45 | Boss banner and HP bar (1,823). **The boss is not on screen.** Gabriel is **hidden behind a building**; only a "-11" floating text gives him away. Uncollected XP diamonds litter the map. | ![boss](/home/gabriel/.t3/userdata/providers/antigravity/ac0a3dfd6dddb20962cecff6ee5fe65e19d3923be20e52c5ab52ff877f7e4c32/antigravity-acp/brain/f1aed256-3d2b-4ef7-b7cc-c627f47b2b33/scratch/shots/25_boss_105.jpg) |
| 2:10 | Boss still at 1,019 / 1,823 after 25 s. Level 9, 232 kills, 29 fixes, 576 ✦ earned. | — |
| 2:10–2:22 | Autopilot stopped (idle). **Died in 12 s from 119/125 HP** with the boss alive. Game over still says *"Continue sobrevivendo pelo recorde"*, which is the wrong copy for a death screen. | ![go](/home/gabriel/.t3/userdata/providers/antigravity/ac0a3dfd6dddb20962cecff6ee5fe65e19d3923be20e52c5ab52ff877f7e4c32/antigravity-acp/brain/f1aed256-3d2b-4ef7-b7cc-c627f47b2b33/scratch/shots/29_gameover.jpg) |

### 3.3 Run B, late game to 5:56 (mobile)

| Time | Data point |
|---|---|
| 0:56 | 100% Solarpunk (3 laws). |
| 2:12 | Boss 1 at 730/1,823. Damage numbers stack into unreadable clumps ("556!56!"). [L_25_boss_132.jpg](/home/gabriel/.t3/userdata/providers/antigravity/ac0a3dfd6dddb20962cecff6ee5fe65e19d3923be20e52c5ab52ff877f7e4c32/antigravity-acp/brain/f1aed256-3d2b-4ef7-b7cc-c627f47b2b33/scratch/shots/L_25_boss_132.jpg) |
| 2:18–2:37 | Boss 1 **stuck at 31 HP for about 20 s**: off-screen and never targeted. Mercenaries **stack into towers**, and some stand on rooftops. ![stack](/home/gabriel/.t3/userdata/providers/antigravity/ac0a3dfd6dddb20962cecff6ee5fe65e19d3923be20e52c5ab52ff877f7e4c32/antigravity-acp/brain/f1aed256-3d2b-4ef7-b7cc-c627f47b2b33/scratch/shots/L_31_t150.jpg) |
| 2:55 | 6/6 allies. |
| **3:27** | **All 8 laws passed.** Both shop buttons now read "MAX". |
| 3:30–3:57 | Boss 2 at **2,797/2,797 for ≥27 s**: never engaged. ![boss2](/home/gabriel/.t3/userdata/providers/antigravity/ac0a3dfd6dddb20962cecff6ee5fe65e19d3923be20e52c5ab52ff877f7e4c32/antigravity-acp/brain/f1aed256-3d2b-4ef7-b7cc-c627f47b2b33/scratch/shots/L2_25_boss_238.jpg) |
| 5:00 | Boss 2 dies (about 90 s after spawning). Level 15, **908 ✦ banked with nothing to buy**. ![t300](/home/gabriel/.t3/userdata/providers/antigravity/ac0a3dfd6dddb20962cecff6ee5fe65e19d3923be20e52c5ab52ff877f7e4c32/antigravity-acp/brain/f1aed256-3d2b-4ef7-b7cc-c627f47b2b33/scratch/shots/L2_31_t300.jpg) |
| 5:45 | HP 153/155 (barely threatened while moving). Bank: **1,085 ✦**. 50–65 enemies alive. 2,075 ✦ earned in total. |
| 5:45–5:56 | Idle again → dead in about 11 s. Final: 98,123 pts, 1,794 kills, 84 fixes. ![go2](/home/gabriel/.t3/userdata/providers/antigravity/ac0a3dfd6dddb20962cecff6ee5fe65e19d3923be20e52c5ab52ff877f7e4c32/antigravity-acp/brain/f1aed256-3d2b-4ef7-b7cc-c627f47b2b33/scratch/shots/40_desktop_ingame.jpg) |

**Takeaway on difficulty:** both runs go from "never in danger while moving" to "dead within about 12 s of standing still". Difficulty is binary rather than a rising curve, and there is no point where I had to make a hard choice.

### 3.4 Pause and modals

![pause](/home/gabriel/.t3/userdata/providers/antigravity/ac0a3dfd6dddb20962cecff6ee5fe65e19d3923be20e52c5ab52ff877f7e4c32/antigravity-acp/brain/f1aed256-3d2b-4ef7-b7cc-c627f47b2b33/scratch/shots/32_pause_modal.jpg)

The pause modal is clean, with big targets and language, haptics and mute toggles. It lists weapons but **not laws passed, allies or run stats**, so it is a missed chance to remind players of their build and of the civic story.

### 3.5 Desktop (1280×800)

| Evidence | Notes |
|---|---|
| ![desk-title](/home/gabriel/.t3/userdata/providers/antigravity/ac0a3dfd6dddb20962cecff6ee5fe65e19d3923be20e52c5ab52ff877f7e4c32/antigravity-acp/brain/f1aed256-3d2b-4ef7-b7cc-c627f47b2b33/scratch/shots/41_desktop_title.jpg) | **Bad framing.** The 768×1376 portrait key art is stretched to cover 1280 px wide: soft, upscaled, and Gabriel's face is cut off at the chin by the CTA. Desktop needs its own landscape key art, or a split layout with the portrait on the left and the CTA on the right. |
| ![desk-run](/home/gabriel/.t3/userdata/providers/antigravity/ac0a3dfd6dddb20962cecff6ee5fe65e19d3923be20e52c5ab52ff877f7e4c32/antigravity-acp/brain/f1aed256-3d2b-4ef7-b7cc-c627f47b2b33/scratch/shots/44_desktop_run.jpg) | Keyboard works (WASD, Space, 1/2/3, Esc) and the hotkey numerals appear on the shop buttons, which is nice. **But the camera has no zoom adaptation:** desktop sees about 1280×800 world px, while mobile portrait sees 430×932 (**≈2.5× less area**). The hero is about 70 px tall on a 1280 px screen. The red arena border is visible. Score comparisons between mobile and desktop are not fair. |

### 3.6 30-second hook analysis

| Second | Ideal (Survivor.io / Brawl Stars) | This build |
|---|---|---|
| 0–3 | Instant threat and an instant power fantasy | Calm plaza, 5 enemies, dark palette ❌ |
| 3–10 | First "wow" | **First civic fix transforms buildings ✅ (strongest beat)** |
| 10–20 | First meaningful choice | Level-up at 12 s ✅, first law at 13 s ✅ |
| 20–30 | Escalation and a screen full of enemies | Still 5–9 enemies; Solarpunk already at 53% ❌ |

**Verdict:** the hook *idea* is strong (fix → bloom → buy a law). The *pressure* is missing, and spending the main progress meter in 40 seconds wipes out the "one more run" pull.

### 3.7 UI and visual bugs spotted

1. **Blurry rendering on retina phones**: canvas 430×932 at DPR 3. Measured live; cause in [createGame.ts:9-10](../../src/game/createGame.ts:9).
2. **Player hidden behind buildings** by the y-sort ([ArenaScene.ts:521](../../src/game/scenes/ArenaScene.ts:521) vs [:1462](../../src/game/scenes/ArenaScene.ts:1462)). There is no silhouette or x-ray outline.
3. **Enemies stack into towers.** Separation only compares enemy `i` with `i-1` ([ArenaScene.ts:1856-1879](../../src/game/scenes/ArenaScene.ts:1856)).
4. **Enemies drawn on rooftops**: the building collision circle (64 px) is smaller than the building sprite footprint.
5. **Heal CTA glows at full HP** ([ArenaScene.ts:788](../../src/game/scenes/ArenaScene.ts:788), [GameHud.tsx:30](../../src/components/GameHud.tsx:30)).
6. **"+N ✦ GRATIDÃO!" is hard-coded in Portuguese** and appears even in EN ([ArenaScene.ts:2091](../../src/game/scenes/ArenaScene.ts:2091)).
7. **Damage-number clumping**: 48% of hits spawn text with no merging ([ArenaScene.ts:1206](../../src/game/scenes/ArenaScene.ts:1206)).
8. **Wrong death-screen copy** when you die after reaching 100% ("Continue sobrevivendo…").
9. **XP litter**: 155 px magnet and 18 s lifetime ([ArenaScene.ts:2115](../../src/game/scenes/ArenaScene.ts:2115), [:1074](../../src/game/scenes/ArenaScene.ts:1074)). Lots of XP expires uncollected.
10. **Desktop title crop and upscale** (see 3.5).

---

## 4. Incentives, economy and balance math

All numbers below come from code, and are confirmed by the live runs where marked ✔.

### 4.1 Gratitude income vs. shop costs

**Income sources**
- **Hotspots** ([civicProblems.ts](../../src/data/civicProblems.ts)): base 14–20, paid as 5 stars of `max(2, round(total/5))` ([ArenaScene.ts:2075-2077](../../src/game/scenes/ArenaScene.ts:2075)).
  - Effective payout is **15 / 15 / 20 / 15 / 15 / 20**: the rounding quietly pays 14→15 but 16→15.
  - Fix time is 2.2–2.6 s, and a new hotspot spawns 360–780 px away. At 225 px/s that is a **cycle of about 5 s**, so roughly 12 fixes/min if you never fight.
- **Barricades:** +3 each, 22 total, finite.
- **Bosses:** +36 each.
- **Measured income ✔:**
  - Run A: 576 ✦ in 2:22, about **243 ✦/min**.
  - Run B: 2,075 ✦ in 5:45, about **360 ✦/min**. After both Gratitude laws (×1.25 × ×1.2 = ×1.5) it rises to about **450 ✦/min**.

**Costs** ([ArenaScene.ts:741-751](../../src/game/scenes/ArenaScene.ts:741))

| Item | Formula | Sequence | Total to max |
|---|---|---|---|
| Heal (45% max HP + 3 s shield) | `min(36, 12 + 4n)` | 12, 16, 20, 24, 28, 32, 36, 36… | ∞, **capped at 36** |
| Ally (max 6) | `18 + 10n` | 18, 28, 38, 48, 58, 68 | **258** |
| Law (8) | `24 + 12n` | 24, 36, 48, 60, 72, 84, 96, 108 | **528** |

**Result:** the whole shop costs **786 ✦**, about **2.5–3.5 minutes of income**. Measured ✔: all 8 laws by **3:27**, 6/6 allies by about 2:55. From then on the only sink is a heal capped at 36 ✦ (45% HP). At 450 ✦/min that is **12+ heals per minute available**, which amounts to soft immortality. The bank at 5:45 was **1,085 ✦** ✔.

### 4.2 Solarpunk % pacing (the biggest balance defect)

- Laws: `solarpunkInstant` = 14, 14, 14, 14, 16, 16, 15, 18. **Sum: 121%** ([laws.ts](../../src/data/laws.ts)).
- Hotspots: +5 to +7 each (average 5.8%). Bosses: +10.
- **Time to 100% ✔: 0:41 (run A) and 0:56 (run B)**, from 3 laws (≈45%) plus about 10 fixes (≈58%).
- After 100%, laws still grant % that goes nowhere, buildings have nothing left to transform, and only the score is still moving.

### 4.3 Enemy scaling (from [ArenaScene.ts:1012-1063](../../src/game/scenes/ArenaScene.ts:1012) and [:1514-1548](../../src/game/scenes/ArenaScene.ts:1514))

HP scales linearly at `1 + 0.34·min`. Speed is `+5%/min`, capped at +45%. Contact damage is `+12%/min`. **Enemy bullets do not scale** (11 dmg; boss 14).

| Min | Lobbyist HP | Mercenary HP | Bot HP | Lobbyist contact | Max alive | Spawn interval | Batch |
|---|---|---|---|---|---|---|---|
| 0 | 38 | 68 | 28 | 10 | 22 | 1,260 ms | 1 |
| 1 | 51 | 91 | 38 | 11 | 29 | 870 ms | 1 |
| 2 | 64 | 114 | 47 | 12 | 37 | 480 ms | 2 |
| 3 | 77 | 137 | 57 | 14 | 44 | 270 ms (floor) | 2 |
| 5 | 103 | 184 | 76 | 16 | 59 | 270 ms | 3 |
| 10 | 167 | 299 | 123 | 22 | 90 (cap) | 270 ms | 3 |
| 15 | 232 | 415 | 171 | 28 | 90 | 270 ms | 3 |

**Observed density ✔:** only **3–16 alive between 0:40 and 1:45** (the cap was 27–35), and 50–65 at 5:00+. The opening is far too sparse. Linear HP growth (6.1× at 15 min) also cannot keep up with the player's *multiplicative* stacking (see below), so the late game gets easier.

### 4.4 Player power curve

Single-target DPS by weapon level, before laws (from [ArenaScene.ts:1563-1723](../../src/game/scenes/ArenaScene.ts:1563)):

| Lv | Pulso Solar | Raio (per target, pierce 5→9) | Drones (per enemy, 300 ms i-frame) | Onda (AoE, r 162→258) | Canhão (AoE, r 103→163) |
|---|---|---|---|---|---|
| 1 | 39 | 28 | 73 | 14 | 29 |
| 3 | 149 | 58 | 117 | 28 | 115 |
| 5 | 375 | 197 | 161 | 49 | 192 |

**Law multipliers stack multiplicatively:** ×1.3 damage, ×1.25 fire rate, +1 projectile on *every* weapon, plus ally ×1.25 × ×1.35. Pulso Solar L5 with the laws comes to about **810 DPS**, against enemy HP that grew only 2.7× by minute 5.

Other curve issues:
- **Pulso Solar L1→L2 is nearly worthless** (+16 DPS). L2→L3 is a huge spike (+94) because the extra bolt only arrives at odd levels. Smooth this out.
- **XP curve** `xp × 1.28 + 25`: level 10 = 3,432 XP, level 16 = 19,038 XP. Measured ✔: level 9 at 2:10, level 16 at 5:35. Fine early, but there are **no weapon evolutions or synergies**, so builds stop being interesting after the 5 weapons are picked.

### 4.5 Bosses

- Spawn every 105 s with HP `850 × (1 + 0.34·min + 0.55·k)`: **1,823 / 2,797 / 3,770 / 4,743 / … / 8,636 (boss 8 at 14:00)**.
- **Spawn distance** = `0.56·max(w,h) + 100` = **622 px** in portrait ([ArenaScene.ts:1015](../../src/game/scenes/ArenaScene.ts:1015)). The visible half-width in portrait is only 215 px, so the boss arrives off-screen.
- **No knockback resistance.** Onda (355–495 knockback), projectiles (185) and Drones (210) shove the boss around; boss entities go through the same `vxKnock` path as regular enemies.
- Weapons target **nearest** enemy only ([ArenaScene.ts:1550](../../src/game/scenes/ArenaScene.ts:1550)), so a boss behind a wall of mobs is ignored. Measured ✔: boss 2 at full HP for ≥27 s, boss 1 at 31 HP for about 20 s.
- There is one attack, an 8-way ring every 1.8 s, with no telegraph and no second phase. Bosses can stack (no cap), and the HUD only shows the first one.

### 4.6 Dominant strategies and exploits

| # | Exploit / dominant line | Why it works | Fix |
|---|---|---|---|
| E1 | **Laws first → 100% in <1 min** | Laws are cheap and carry +14–18% each | Retune (4.7) |
| E2 | **Heal-spam immortality after min 3.5** | Heal capped at 36 ✦ and income is about 450 ✦/min | Remove the cap and add sinks |
| E3 | **Hotspot treadmill** | Fixing pays more than fighting, and hotspots are never contested | Contested hotspots |
| E4 | **Deed spam unlocks every cosmetic** | `triggerDeed` has no cooldown and no de-duplication ([CivicHubModal.tsx:43-49](../../src/components/CivicHubModal.tsx:43)) | 1 deed per category per day, plus a reflection prompt |
| E5 | **"Read" proposals without reading** | "Marcar como lida" works without the link ever being opened ([App.tsx:150](../../src/App.tsx:150)) | Unlock only after the link is clicked plus about 20 s dwell, or a one-question quiz |
| E6 | **Desktop FOV advantage** | 2.5× the visible area | Normalise the camera to a fixed world height |
| E7 | **Ignore bosses** | They are off-screen and never forced | Arena lock plus boss-priority targeting |

### 4.7 Exact tuning proposals (first pass)

**Solarpunk pacing.** Target 100% at about 11–12 minutes.
- Hotspot gain **5–7% → 1.0–1.4%**.
- Law `solarpunkInstant` **14–18 → 4–5** (8 laws ≈ 36%).
- Boss **+10 → +8** (with 4 bosses by 11 min ≈ 32%).
- Plus about 30 fixes × 1.2% ≈ 36%. **Total ≈ 104% at about 11 min.**
- Gate the last 10% behind the **final boss** at 11:00 so that 100% is a climax, not a side effect.

**Hotspot escalation.** `fixDurationSec × (1 + 0.06·problemsFixed)`, capped at ×2.5. Enemies spawn in a ring around an active hotspot. Progress decays at 0.35/s (currently 0.12) while the player is hit.

**Costs.**
| Item | Formula | Sequence | Total |
|---|---|---|---|
| Law | `30 × 1.42^n` | 30, 43, 61, 86, 122, 173, 246, 349 | ≈1,110 |
| Ally | `25 × 1.5^n` | 25, 38, 56, 84, 127, 190 | ≈520 |
| Heal | `15 + 8n`, **no cap**; disabled when HP ≥ 95% | — | — |

**New Gratitude sinks** (so income is never wasted):
- **Mutirão** (screen-clearing civic wave): 120 ✦, 45 s cooldown.
- **Level-up reroll**: 20 ✦, +10 per use.
- **One revive**: 300 ✦.
- **Law rank II**: 1.5× effect, cost ×1.6.
- **Banked ✦ → meta currency** at 10:1 for permanent "Projetos de Bairro".

**Income target:** 120–180 ✦/min mid-game, with sinks absorbing about 90% of it.

**Enemy density.**
- Spawn interval `max(220, 900 − 4·t)`.
- Batch 2 from 0:20, 3 from 1:30.
- A **ring horde wave every 45 s** (12–24 lobbyists).
- **Elite every 60 s** (×4 HP, drops a 10 ✦ chest).

**Enemy HP.** `1 + 0.22·min + 0.045·min²`: ×2.4 at 5 min, ×5.5 at 10, ×14.4 at 15. This matches multiplicative player growth.

**Bosses.**
- 95% knockback resistance.
- Spawn at `0.38·min(w,h)` *inside* the view after a 1.5 s ground telegraph.
- Laser fence ring (radius 420) for 25 s.
- 35% of auto-aim shots prioritise the boss when it is within 650 px.
- Three telegraphed patterns:
  - *Mala de Dinheiro* charge;
  - *Fake News* 3-arm spiral;
  - *Contrato Superfaturado* (summons barricades with mercenaries).
- HP `1,500 × (1 + 0.6k)`.

**Weapon curve.** Pulso Solar gets an extra bolt at L2 and L4, with damage +22% per level. Add **3 evolutions**, for example:
- Pulso Solar L5 + Sistema Brasil → **"Rede Elétrica Nacional"** (chain lightning);
- Drones Dumont L5 + Desafio Dumont → **"Frota Dumont"**;
- Raio L5 + Transparência Radical → **"Portal da Transparência"** (exposes enemies: +25% damage taken).

---

## 5. Storytelling, emotional arc and civic authenticity

### What works
- **Mechanics carry the message.** You fix a notary queue and a building turns solar; you pass "Transparência Radical" and do more damage. Changing the city by doing good is shown through play rather than told, which is the right instinct.
- **Pairing a real summary with its in-game effect** in the law cards and the hub is a smart, low-friction way to inform.
- **Specifically Brazilian civic pains** (cartório, apagão, obra superfaturada, córrego poluído, escola sem laboratório) are recognisable to the audience.
- **Ipês, Cerrado and mutirão vocabulary** give the setting real local flavour.

### Where it feels superficial or preachy
1. **Every "real proposal" link goes to the homepage** (`proposalUrl: 'https://gabriel-rodrigues.com/'` on all 8 laws in [laws.ts](../../src/data/laws.ts)). That undercuts "real" at the exact moment a curious player clicks.
2. **Honour-system deeds** (5 taps unlock everything) make the "act in real life" layer feel gamified in the bad sense.
3. **Hotspots carry no story.** A label and a "!" disappear in 2.5 s. There is no citizen, no face and no before/after, so there is nothing to feel grateful *to*.
4. **The villains are cardboard.** Identical suited "lobistas" and armoured "mercenários" read as caricature and partisan. Disinformation bots are the most defensible metaphor; the others need wit (a lobbyist carrying "Taxa de Cartório" briefcases, a boss called "O Despachante-Mor") rather than menace.
5. **The arc ends at 0:41.** There is no act structure, no turning point and no climax.
6. **Gabriel has no voice.** He never speaks, reacts or celebrates. For a game built around a real person, that is the biggest missed emotional lever.

### How to deepen environmental and mechanical storytelling
- **Citizen vignettes:** each fix spawns a 1-line NPC bubble ("Dona Cida finalmente transferiu a casa da filha: R$ 0 de taxa! 💛") with a short heart animation. This is what Gratitude actually means.
- **District identity:** split the 7×7 map into 4 bairros (Centro, Periferia, Ribeirinho, Escolar), each with its own problems, building art and a "district restored" ceremony.
- **Law consequences in the world:** Energia Solar adds solar canopies over avenues, Cerrado Vivo creates shade corridors that slow enemies, Transparência Radical puts glass on building roofs and lets you see through walls (which also fixes the occlusion bug).
- **Gabriel barks:** 10–15 short lines on law pass, boss kill and 100% ("Isso aqui é luz do sol, não é lobby!").
- **A "Por que isso importa?" pop-over** with one real statistic per law and a source.
- **Tone guardrail:** keep the humour civic and aspirational rather than adversarial.

> [!CAUTION]
> **Legal and communications risk.** If Gabriel Rodrigues is, or may become, a candidate, a game hosted on his site that features his likeness, "laws" and villain archetypes could be read as electoral propaganda under Brazilian law (Lei 9.504/97 and TSE resolutions, especially outside the official campaign window). Get legal review before a public push, and avoid explicit party or opponent references. Separately, the hero's golden gauntlet strongly resembles a well-known film prop; consider redesigning it into something like a "solar tool-glove".

---

## 6. Animations, assets, VFX, audio and feel

### 6.1 Sprites and animation
- **Every character is one static PNG**: Gabriel 160², lobbyist 144², mercenary 152², bot 128², boss 240². Motion is faked with squash-stretch (`±4%` stride bob, ±0.06 rad tilt) and flip-X ([ArenaScene.ts:1448-1463](../../src/game/scenes/ArenaScene.ts:1448)).
  - It reads as "paper dolls sliding", which is acceptable for a prototype but well below Survivor.io.
  - Minimum viable set: **hero** (idle 4, run 6, hit 2, victory 4); **each enemy** (walk 4, death 4); **boss** (walk 4, two attack telegraphs, death 6).
- **The perspective clashes.** Characters are 3/4 *front* view while buildings are *isometric*. Enemies walking "up" the screen still face the camera. Use top-down 3/4 *back/front* pairs, or at least front and back variants.
- **Allies are emoji-style discs** (shield, sun, lens, camera icons). They are not characters, and they look too much like pickups.
- **The world repeats.** One grey building and one solar building model, about 45 instances each on a perfect grid, plus a tiled ground. Two variants per state and per district (8–10 total), with rotation and a tint jitter, would fix most of this.
- **Hotspots all use the same "!" beacon.** Six bespoke beacon props (a queue of people, a dark transformer, a crane, a school, a polluted stream, a crowd) would teach the problem without any text.

### 6.2 VFX and readability in swarms
- **Good:** debris with fake Z-gravity, white hit flash, afterimage dash, expanding rings, petals that build up with the Solarpunk %, a lighting overlay that moves from smog to golden hour.
- **Overused:** **every** `triggerShockwave` (each mortar shell, each Onda pulse, *each journalist-ally hit*, each dash with the Dumont law) fires a **32 ms hit-stop, a 170 ms camera shake and a "crit" vibration** ([ArenaScene.ts:1165-1169](../../src/game/scenes/ArenaScene.ts:1165)).
  - With a mid-game build of Onda L3, Canhão L2 plus 1 projectile and 2 journalists, that is about **4 shockwaves per second**: roughly 13% of frames frozen and a camera that never stops shaking.
  - It is also a motion-sickness risk. Reserve hit-stop and shake for player damage, kills of 45+ damage, bosses and laws, and add a "Reduzir tremor" toggle.
- **Contrast:** the dark-suited lobbyists on the 0% asphalt are the weakest read on screen, saved only by the red rim. At 100% the field turns green and the red mercenaries read well, but **enemy bullets are 8 px red dots** that get lost among pickups and ally discs. Add a white core and a 2 px dark outline to hostile projectiles, and keep hostile = red/magenta and friendly = gold/cyan as a strict rule.
- **Occlusion:** the hero disappears behind buildings (shots 25_boss_105 and L_31_t150). Fix with a silhouette pass (draw the hero again at depth 999 with tint and 35% alpha when occluded) or by fading buildings near the hero.

### 6.3 Rendering
- **Resolution:** `width: window.innerWidth` and no `resolution` or zoom ([createGame.ts](../../src/game/createGame.ts)). Measured live: **430×932 backing store on a DPR-3 screen**. Render at `min(devicePixelRatio, 2)` with a camera zoom that compensates.
- **Camera:** normalise to about **900 world px of visible height** on every device (portrait zoom ≈1.0, desktop ≈0.89). That fixes the FOV disparity and the mercenaries sniping from the screen edge (they stop at 210 px and the portrait half-width is 215 px; [ArenaScene.ts:1816](../../src/game/scenes/ArenaScene.ts:1816)).
- **Payload:** the Phaser chunk is **1.48 MB raw on disk** (an estimated 340 KB gzipped) plus 300 KB of key art plus Google Fonts. Preload the key art and subset the fonts; budget for 3G links shared from WhatsApp.

### 6.4 Audio architecture ([audio.ts](../../src/services/audio.ts))
- ✅ **Silent mode is excellent.** `?mute=1` / `?silent=1` sets `forceSilent`, and `unlock()` returns before an `AudioContext` is ever created. The master chain (compressor plus 6.2 kHz warmth low-pass) is sensible, and shots, hits, ricochets and XP are throttled. The pentatonic XP streak is a lovely detail.
- ❌ **There is no music.** The "ambient" is band-passed pink noise with an LFO plus random bird chirps. That gives no tempo, no energy curve and no Brazilian identity.
- ❌ **Phone speakers will not reproduce the important cues.** `playSubThump` sweeps **155→58 Hz** (hit), **128→36 Hz** (explosion) and **130→38 Hz** (hurt), but phone speakers roll off below about 200–300 Hz, so on the target device the "visceral" feedback is close to silent. Layer a 600–2,000 Hz transient (click, crack, wood knock) on every cue.
- ❌ **Unthrottled voice spikes.** `playEnemyDefeat` (3 oscillators) and `playExplosion` have no throttle. An Onda pulse killing 20 enemies starts about 60 oscillators in the same frame, which pumps the compressor and risks CPU spikes on low-end Android. Add a voice pool (max about 24) and per-cue cooldowns.
- **Recommendation:** commission or generate a 60–90 s loop in 3 stems (percussion, bass, melody) at about 110 BPM, mixed in by Solarpunk % and threat level, plus a boss stinger. Add a few voiced barks.

### 6.5 Haptics ([haptics.ts](../../src/services/haptics.ts))
- **No priority.** A single shared `lastFireAt` means a 12 ms "hit" can swallow a "hurt", "law" or "boss" pattern fired 25 ms later. And `navigator.vibrate()` *replaces* any pattern already playing, so the 280 ms "boss" pattern gets cut by the next hit 65 ms later. Add priorities (boss > law > hurt > gratitude > crit > dash > hit > tap) and never let a lower priority interrupt a higher one.
- **Constant buzz:** "hit" fires on every damage instance and "crit" on every shockwave, so late-game Android is effectively vibrating non-stop. Throttle "hit" to 1 per 120 ms and only for player-sourced hits on screen; reserve "crit" for 45+ damage.
- The iOS 18 `<input switch>` trick gives a single tick per call. That is fine, but rate-limit it harder (≥150 ms).

---

## 7. Prioritised production roadmap

**Effort:** S ≤ 1 day · M 2–4 days · L 1–2 weeks (one engineer or artist). **Impact:** ★ to ★★★★★.

### P0: before any public link goes out (≈2–3 weeks)

| # | Task | Effort | Impact | Notes / acceptance |
|---|---|:---:|:---:|---|
| P0-1 | **Retune Solarpunk pacing**: 100% at about 11–12 min, last 10% gated by a final boss | S | ★★★★★ | Values in §4.7. Acceptance: median 100% between 10:30 and 12:30 across 10 bot runs. |
| P0-2 | **Exponential shop costs, uncapped heal, heal disabled at ≥95% HP, plus 3 Gratitude sinks** | M | ★★★★★ | Acceptance: banked ✦ never above 250 for more than 30 s in a test run. |
| P0-3 | **Early density and waves**: new spawn curve, horde every 45 s, elites | S | ★★★★★ | ≥20 enemies alive by 0:30. |
| P0-4 | **Boss fix**: knockback resistance, in-view telegraphed spawn, arena lock, priority targeting, 2–3 patterns | M | ★★★★ | Boss on screen within 3 s of the banner, killed in 25–45 s. |
| P0-5 | **DPR-correct rendering plus normalised camera zoom** | S | ★★★★ | Canvas backing store ≥ 2× CSS on retina; same world height on every device. |
| P0-6 | **WhatsApp virality basics**: OG/Twitter meta plus a dynamic OG image; the share link points to the *game* with `?desafio=` and `?cidade=`; `navigator.share({files:[card]})` with `wa.me` as fallback; punchier share copy ("Fiz 98 mil e deixei Recife 100% Solarpunk. Me bate? 👉 link") | M | ★★★★★ | The link preview shows the card and a tap opens straight into a run. |
| P0-7 | **Real proposal deep links** (8 URLs) plus a "read" unlock that requires a click and dwell | S | ★★★★ | No more homepage links. |
| P0-8 | **Deed anti-spam**: 1 per category per day, an optional free-text reflection, cosmetics paced over days | S | ★★★ | 5 taps can no longer unlock everything. |
| P0-9 | **Readability fixes**: hero silhouette when occluded, enemy separation (spatial hash, all pairs within 64 px), hostile bullet outline, merged damage numbers, heal CTA state | M | ★★★★ | — |
| P0-10 | **Juice hygiene**: hit-stop and shake only for meaningful events, a shake-reduction toggle, haptic priority queue | S | ★★★ | — |
| P0-11 | **Audio for phones**: mid-range transient layers, voice pool, defeat/explosion throttles | S | ★★★ | Verify on a real Android and iPhone speaker. |
| P0-12 | **Legal/comms review** (electoral-law exposure, gauntlet likeness) | S | ★★★★ (risk) | Required before launch. |

### P1: what makes people replay and share (≈3–5 weeks)

| # | Task | Effort | Impact |
|---|---|:---:|:---:|
| P1-1 | **Frame animations**: hero (idle/run/hit/victory) plus 4 enemies (walk/death) plus boss telegraphs | L (art) | ★★★★★ |
| P1-2 | **Adaptive Brazilian music** (3 stems, Solarpunk-driven) plus a boss stinger plus 10–15 Gabriel barks | M–L | ★★★★ |
| P1-3 | **Daily seeded city** (rotating real Brazilian city names and palettes) plus a **global leaderboard** (the adapter already exists in `leaderboard.ts`; plug in Supabase or D1 with basic score validation) | M | ★★★★★ |
| P1-4 | **Weapon evolutions** (3–4 law × weapon combos) plus a smoothed Pulso Solar curve | M | ★★★★ |
| P1-5 | **Citizen vignettes** on every fix, and **6 bespoke hotspot beacons** | M | ★★★★ |
| P1-6 | **District structure** (4 bairros, each with its own art set and a "restored" ceremony) and **8–10 building variants** | L | ★★★★ |
| P1-7 | **Meta-progression**: banked ✦ → "Projetos de Bairro" permanent perks; starting-ally unlocks | M | ★★★★ |
| P1-8 | **Ending moment** at 100%: final-boss defeat → city fly-over → before/after share card | M | ★★★★ |
| P1-9 | **Desktop layout**: landscape key art, split title, HUD anchored to the corners | S–M | ★★★ |
| P1-10 | **Death screen**: cause of death, a "new record!" moment, a comparison with your best, correct copy | S | ★★★ |
| P1-11 | **First-run tutorial** (3 contextual prompts: move → fix → buy a law) | S | ★★★ |

### P2: polish and live ops (ongoing)

| # | Task | Effort | Impact |
|---|---|:---:|:---:|
| P2-1 | Allies as real characters with roles shown on the HUD; a pause screen showing laws, allies and stats | M | ★★★ |
| P2-2 | Law consequences in the world (solar canopies, shade corridors, glass roofs) | M | ★★★ |
| P2-3 | Weekly "Pauta da Semana" event tied to a newly published proposal on gabriel-rodrigues.com | M | ★★★★ |
| P2-4 | PWA install prompt, offline caching, real PNG icons in the manifest (currently only an SVG) | S | ★★ |
| P2-5 | Accessibility: colour-blind safe hostile/friendly palette, reduced motion, text size | S | ★★ |
| P2-6 | Analytics funnel (time to first fix, D1/D7, shares per run, link-click-through to proposals) | S | ★★★★ |
| P2-7 | Bundle diet (Phaser custom build, font subsetting) for 3G cold starts | M | ★★ |

---

### Appendix: key file references
- Core loop, economy and spawns: [ArenaScene.ts](../../src/game/scenes/ArenaScene.ts). Costs at L741–751, laws at L845–885, spawns at L1012–1063 and L1514–1548, shockwave juice at L1157–1194, enemy update and separation at L1790–1911, hotspots at L2025–2098.
- Data: [laws.ts](../../src/data/laws.ts), [weapons.ts](../../src/data/weapons.ts), [enemies.ts](../../src/data/enemies.ts), [allies.ts](../../src/data/allies.ts), [civicProblems.ts](../../src/data/civicProblems.ts), [cosmetics.ts](../../src/data/cosmetics.ts).
- Rendering config: [createGame.ts](../../src/game/createGame.ts). Assets: [assetManifest.ts](../../src/game/assetManifest.ts), `public/assets/sprites/*`.
- Audio and haptics: [audio.ts](../../src/services/audio.ts), [haptics.ts](../../src/services/haptics.ts).
- Virality: [shareCard.ts](../../src/services/shareCard.ts), [index.html](../../index.html) (no OG tags), [leaderboard.ts](../../src/services/leaderboard.ts) (local only).
- UI: [GameHud.tsx](../../src/components/GameHud.tsx), [CivicHubModal.tsx](../../src/components/CivicHubModal.tsx), [GameOverModal.tsx](../../src/components/GameOverModal.tsx), [ChoiceModal.tsx](../../src/components/ChoiceModal.tsx), [TitleScreen.tsx](../../src/components/TitleScreen.tsx).
