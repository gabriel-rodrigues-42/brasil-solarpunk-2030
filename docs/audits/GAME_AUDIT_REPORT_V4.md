# Brasil Solarpunk 2030: Game Director Audit (v4.3)

**Build audited:** `main` at `50cfd86` (PR #1 merged), 2026-12-08.

**Evidence:**
- **Three silent headless playtests** (muted Chrome, `?mute=1`, 430×932) driven by [`scripts/playtest/bot.mjs`](../../scripts/playtest/bot.mjs):
  - `idle`: never moves, the difficulty floor.
  - `bot`: walks to the nearest civic hotspot, dashes when crowded, buys heal, ally, law and Mutirão.
  - `kite`: same as `bot`, but circle-strafes away from bosses. This is the closest to a careful human.
- A full code read of the balance constants and production plumbing.
- `vite build` output.

**What wasn't tested:**
- A real phone.
- A human player.
- Audio.

The bots are deliberately simple, so their numbers are a **floor** for a skilled human, not a ceiling. Frame rates come from software-rendered headless Chrome and **say nothing about phone performance**.

Prior audits: [v1](GAME_AUDIT_REPORT.md) 4.6 → [v3.2](GAME_AUDIT_REPORT_V2.md) 6.9 → [v4.0](GAME_AUDIT_REPORT_V3.md) 7.2.

---

## 0. Verdict

**As a game:** **7.3 / 10.** It is a charming, coherent, visually distinctive vertical slice. The comic-solarpunk identity and the city slowly turning green are real strengths. Few political or civic games look this good.

**As a production product:** **not ready. Readiness is about 45%.** What's missing is mostly *outside* the art:
1. **The core arc is too short and punishes the right behaviour.** A good player clears all 4 districts in **2:03** and meets the final boss at about **2:30**. The design target was a 6–8 minute mandate. Completing your first district at 0:18–0:33 summons the Phase 1 boss right away. The fastest "good citizen" bot died at **0:35**, while the idle player who does nothing outlived it (**1:03**) and scored more points.
2. **There is no build variety.** Every run owns all 5 weapons by level 5 (about **0:33**). After the first minute, runs play the same.
3. **The plumbing a public launch needs is missing:**
   - no hosting (a dev server behind a temporary tunnel);
   - broken WhatsApp previews (relative `og:image`, open since v3.2);
   - no analytics or error monitoring;
   - a leaderboard that only lives in one browser;
   - no tests or CI;
   - no legal review of a game that stars a real person and links to his political proposals.

**Recommendation:**
- **Closed beta (friends, WhatsApp groups) in 1–2 weeks** after the P0 list in §3.
- **Public launch** after the P1 content and economy pass (§4, about 4–6 weeks).

---

## 1. What the playtests showed

All times are in-game times (`timeSurvivedSec`).

| | `idle` (no input) | `bot` (rushes objectives) | `kite` (avoids bosses) |
|---|---|---|---|
| Death | **1:03**, to the 45 s ring wave plus mercenaries | **0:35**, to the Phase 1 boss | **3:10**, to the final boss |
| Civic fixes / districts | 0 / 0 | 3 / 1 | 13 / 4 |
| Solarpunk % at death | 0% | 15% | **77.6%** |
| Level, weapons owned | Lv 8, **5/5** | Lv 5, **5/5 at 0:33** | Lv 13, 5/5 (no evolutions) |
| Score | **5,390** | about 3,300 | 33,706 |
| Gratitude at death | 3 | 58 | 29 (revive costs **180**) |
| Revives used | 0 | 0 | 0 |
| Console errors | 0 | 0 | 0 |

`kite` timeline:

| Time | Event |
|---|---|
| 0:18 | 2 fixes, district 1 done, **Phase 1 boss spawns** |
| 0:48 | 2 districts |
| 1:03 | Phase 1 boss dead |
| 1:18 | 3 districts, **Phase 2 boss** |
| 2:03 | **4/4 districts**, 62% Solarpunk |
| about 2:30 | **Final boss** |
| 3:03 | 78% Solarpunk, 69 enemies on screen, HP 52/185 |
| 3:10 | Dead |

What this means:
- **Pacing:** the "3-phase mandate" happens in about 2.5 minutes. The `spawnAtSec` timers (75 / 185 / 300) never matter, because the district triggers (1 / 3 / 4 districts × 2 fixes × about 2.5 s each) always fire first.
- **Incentives:** standing still is safer than doing good deeds early. That contradicts the Golden Rule the game is built on.
- **Safety net:** the revive (180 Gratitude) is out of reach in normal play. Every bot spent its Gratitude on heals, laws and allies, as the HUD encourages, and ended with 3–58.
- **Score:** kill score dominates. The idle run scored 5,390 with **zero** civic fixes, more than the bot that fixed 3.
- **Late-game readability** (screenshot at 3:03): about 70 sprites and red bullets surround Gabriel, and he is only readable through the white occlusion silhouette. It is exciting, but at phone scale it is close to unreadable.

---

## 2. Scorecard

| Dimension | v4.0 | **v4.3** | Notes |
|---|:---:|:---:|---|
| Art direction & identity | 7.8 | **8.2** | Ivory comic UI is now consistent across title, HUD, dock and modals. The painted city's grey → solarpunk bloom is the hero feature. The desktop title is centred, white and green (PR #2). |
| Animation & game feel | 6.5 | **7.0** | The run cycle, poses and dash ghosts are fixed. Still: no enemy hit/death frames, two-frame enemy cycles, and late-game visual soup. |
| Mobile UX & HUD | 7.7 | **8.0** | Opaque ivory dock, shield badge no longer covers HP, labelled map, pitch bubble on the mobile title. The score still has no label. |
| Core loop & pacing | 7.0 | **5.8** | Measured this time, not estimated: the arc is 2.5 min instead of 6–8, the first boss arrives at 0:18–0:33, and good play is punished early. |
| Economy & progression | n/a | **5.0** | All 5 weapons by 0:33, no evolution reached in 3 min, revive unreachable, score rewards kills over deeds. |
| Content depth & replay | n/a | **5.0** | 5 weapons, 8 laws, 4 enemy types, 3 bosses, 6 civic problems, 4 cosmetics, 4 meta upgrades. Enough for one or two sessions, not a week. |
| Civic integration | 7.4 | **7.4** | Real proposal links, a 10 s read dwell, 2 deeds per day. Proposal reads still count toward cosmetics. |
| Technical hygiene | 7.0 | **7.6** | PR #1 removed duplicate code and per-frame waste. There is now a git repo and vendored Phaser skills. No tests, no CI build. |
| Production readiness | n/a | **3.0** | No hosting, analytics, monitoring, real leaderboard, working OG preview, store/PWA icons or legal review. |
| **Overall (game)** | **7.2** | **7.3** | Craft went up. Measured balance pulled it back down. |

---

## 3. P0: before anyone outside the team plays

| # | Problem | Evidence | Fix |
|---|---|---|---|
| **P0-1** | **Boss 1 is triggered by doing good, at 0:18–0:33** | `ArenaScene.updateSpawners`: `nextBossStageIdx === 0 && completedDistricts >= 1`. Bots met it at 0:18 and 0:33; `bot` died at 0:35. | Gate district triggers behind a time floor: `districtTrigger && t >= minAt[idx]` with `minAt = [60, 150, 270]`. Keep `spawnAtSec` as the fallback. Add a 5 s "boss incoming" warning that the player can use to finish a fix. |
| **P0-2** | **The mandate arc is about 2.5 min, not 6–8** | `targetFixes: 2` per district, `fixDurationSec` 2.3–2.6, district completion gives +8%. `kite` had 4/4 districts at 2:03. | `targetFixes` 2 → 3, then 4 for the last district. Fix duration grows +0.6 s per completed district. Contested hotspots (already coded) from the 2nd district on. Simulate again: target 4/4 at about 5:30, final boss at 6:00–6:30. |
| **P0-3** | **The revive is unreachable** | `REVIVE_COST = 180`; Gratitude at death was 3 / 58 / 29. | Make the first revive cost `min(180, 60 + 40 × phase)`, or keep a "Civic Reserve" of 20% of earned Gratitude that the shop can't spend. Show the reserve on the HUD. |
| **P0-4** | **WhatsApp/Instagram previews are broken** (open since v3.2) | `index.html`: `og:image` and `twitter:image` are `/assets/og-card.jpg`, relative. | Use absolute URLs to the production domain, and add `og:url`. This is the main viral loop, so it must work on day 1. |
| **P0-5** | **No production hosting** | The game is served by `vite --host` through a temporary `trycloudflare.com` tunnel. | Deploy `dist/` to Cloudflare Pages or Vercel at, for example, `jogo.gabriel-rodrigues.com`. Build on every push to `main`, with preview URLs for each PR. |
| **P0-6** | **No CI build gate** | The only check on PRs is GitGuardian. | Add a GitHub Action that runs `npm ci && npm run build` on each PR, plus a 60 s `scripts/playtest` smoke run (zero console errors, survives to 0:30 in `kite` mode). |
| **P0-7** | **Legal / electoral review** | The hero is a real person, the art is an AI-generated likeness, the game links to his political proposals, enemies are "lobbyists" and "mercenaries", and the share card names real cities. | Get a short review by a Brazilian lawyer before the public launch: electoral-propaganda timing rules (Lei 9.504/97 and TSE resolutions) if any candidacy is planned, image rights, and LGPD once the leaderboard collects names. This report is not legal advice. |

---

## 4. P1: to make it a game people come back to

### Economy & progression
1. **Score should reward the Golden Rule.**
   - Today kill score dominates: idle got 5,390 with no deeds.
   - Make civic actions the multiplier: `score = kills × 1 + fixes × 400 + districts × 1,000`, times a Solarpunk% multiplier.
   - Show a "Civic Score" breakdown on Game Over.
2. **Weapon pacing and build choice.**
   - Cap new-weapon offers at 1 per 2 levels, and never offer more than 4 slots.
   - Move evolutions to require **weapon level 5 + a specific law**, so laws become build decisions and not just buffs. Today no evolution happens within 3 minutes.
   - Add **4–6 passives** (cooldown, area, pickup radius, Gratitude find) so level-ups aren't always "+1 to a weapon".
3. **Gratitude sink clarity.** Heal, ally, law, Mutirão and revive all draw from one pool, with no guidance. Add a soft recommendation chip ("Save for Lei: 79") and the reserve from P0-3.

### Content (the cheapest replay gains)
4. **Enemy roster 4 → 8.**
   - Add, for example, a "Despachante" that slows fixes, a "Fake-News Drone" that spawns decoys, a "Grileiro" that walls off hotspots, and a shielded "Advogado de Cartel".
   - Each needs **hit and death frames**. Today enemies just vanish.
5. **Civic problems 6 → 12**, tied to districts (the industrial district gets pollution and factory problems, the waterfront gets flooding and beach problems), each with one unique mini-interaction such as hold, tap rhythm or "escort the volunteer".
6. **One run-modifier per daily city**, for example "Rainy Belém: fixes are 20% slower, allies are 20% cheaper". The daily cities already exist (9 of them) but only change the name and tagline.

### Readability & feel
7. **Late-game density.**
   - Cap on-screen enemies at about 45 on mobile.
   - Merge low-HP lobbyists into a "crowd" sprite.
   - Give enemy bullets a 2 px dark outline so they read over the red boss.
   - Add a hero ground ring that is always visible.
8. **Enemy hit-flash and death pop** (a white tint for 60 ms, then a squash and a coin-like dissolve). This is the single biggest game-feel upgrade left.
9. **Audio pass.**
   - The procedural SFX works, but there is no music identity.
   - Add one forró/baião-meets-synthwave loop per phase, plus a 4-bar sting when a district is liberated.
   - License or commission it.

---

## 5. Production plumbing checklist

| Area | Today | Needed for launch |
|---|---|---|
| Hosting | Dev server + temporary tunnel | Static deploy on Pages/Vercel, custom subdomain, HTTPS, immutable asset caching |
| Load size | 340 KB gzip Phaser + 127 KB app + **about 4 MB assets** (2.1 MB sprites, 276 KB unused single-frame PNGs) | Delete the unused PNGs. Convert sheets to WebP. Pack one atlas. Lazy-load Phaser after the title (the title is React-only). Target < 1.5 MB on first play. |
| Analytics | None | Privacy-friendly events (Plausible, PostHog, or Cloudflare Web Analytics plus custom events): `run_start`, `district_done`, `boss_spawn`, `death{t,cause}`, `share_click`, `proposal_open`. Without these, balance decisions are guesses. |
| Errors | None | Sentry (free tier) or a `window.onerror` beacon |
| Leaderboard / challenges | `localStorage` only; `?desafio=` scores are unverifiable | Supabase or Cloudflare D1 behind the existing `LeaderboardAdapter`, with a daily-city board, server-side sanity checks (score/time ratio), and rate limits |
| PWA / install | Manifest with an SVG icon only, no service worker, no `apple-touch-icon` | 192/512 PNG icons, `apple-touch-icon`, a service worker for offline replay (vite-plugin-pwa) |
| Tests | 0 | Unit tests for the economy formulas (move them to a Phaser-free `rules/` module, as the `phaser-core` skill advises), plus the playtest bot in CI |
| Accessibility | Reduce-shake toggle | `prefers-reduced-motion` (petals, sunbeams, shine), a colour-blind-safe boss/bullet palette, 11 px minimum text |
| Privacy / legal | None | Privacy notice (LGPD) once names or analytics are collected; the legal review from P0-7 |
| Performance on device | Unmeasured | Profile on a low-end Android (for example a Moto G-class phone) at minute 3 with 60+ enemies. Ship a "low effects" auto-fallback when FPS < 45. |

---

## 6. Taking it to the next level (the director's pitch)

The unique asset is not survivor-like gameplay; that genre is crowded. It's that **the game is connected to a real civic platform.** Lean into that:

1. **"Mandato Diário".** One shared seeded city per day for all players, a real leaderboard, and a 30-second share card that shows *your* district map turning green. This is Wordle's loop, with WhatsApp as the channel.
2. **Real deeds that change the game.**
   - Reading a proposal, signing a petition, or registering a real local issue on gabriel-rodrigues.com unlocks a **district skin based on the player's real city**.
   - Pair the existing 2/day cap with verification (a deep-link token from the site), so the civic loop can't be farmed.
3. **Community mandate.** Every run adds to a global "Brazil Solarpunk %" counter. When it crosses milestones, a new law or proposal chapter unlocks for everyone, with a dev or author note. This turns individual sessions into a movement.
4. **Creator & classroom mode.** A shareable custom-city link ("my neighbourhood's 3 real problems") for teachers and community leaders. This is the "engage people to do good things" goal from the original brief.
5. **Stores later, not now.** Ship web first and measure D1/D7 retention through the analytics above. Wrap with Capacitor only after D7 > 10%.

---

## 7. Suggested plan

| Sprint | Scope | Exit criteria |
|---|---|---|
| **1 (1 week)** | P0-1…P0-6: boss gates, longer arc, revive reserve, absolute OG, Pages deploy, CI with build + bot smoke test | `kite` bot reaches 4/4 districts at 5:00–6:00. `idle` dies before 1:30. `bot` survives past 1:30. Previews render in WhatsApp. |
| **2 (1–2 weeks)** | Analytics + Sentry; score formula; weapon pacing + passives; enemy hit/death frames; unused-asset cleanup + WebP | Closed beta with 20–50 players. Funnel data on deaths and shares. |
| **3–4 (2–3 weeks)** | 4 new enemies, 6 new civic problems, daily-city modifiers, Supabase daily leaderboard, PWA, legal review done | Public soft launch on the subdomain |
| **5+** | Mandato Diário meta, verified real-deed tokens, community counter, music | D7 retention ≥ 10%, share rate ≥ 15% of runs |

To repeat the measurements: `npm run dev`, then `scripts/playtest/run.sh kite 480`. The script stays silent, as the user requires.
