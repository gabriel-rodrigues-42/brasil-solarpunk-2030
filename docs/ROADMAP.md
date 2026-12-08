# Brasil Solarpunk 2030 — Roadmap to v5.0

Set on 2026-12-08 in a `/grill-me` interview, after the v4.3 game-director audit
([docs/audits/GAME_AUDIT_REPORT_V4.md](audits/GAME_AUDIT_REPORT_V4.md)) and two playtest reports from Gabriel:

1. after killing a big boss, another boss spawned right after it;
2. the red boss ring that locks movement had no visible timer;
3. all 4 districts were done, so beating the boss should "level up" to a new map.

Order agreed: **Fix → Build → Map 2.** Each release must pass its exit check before the next starts.

---

## Decisions

| # | Topic | Decision |
|---|---|---|
| 1 | Map flow | Clearing a map (4/4 districts + the final boss) **unlocks the next map**. The run ends in victory; the next map is picked from a map-select screen. Meta upgrades carry over between maps. |
| 2 | Theme | **Mandate ladder + biomes.** Map 1: Cerrado city / City Hall (today's game). Map 2: State government in an Amazon river capital. Map 3: Brasília / Congress. |
| 3 | Scope | **Map 2 now, Map 3 as a teaser** (locked card on map select). |
| 4 | Map 2 hook | **River flood tide.** About every 60 s the river rises and low streets flood: the player moves slower in water and stilt walkways stay dry. Drainage-garden fixes permanently shrink the flood zone. Enemies are also slowed in water. |
| 5 | Build system | **Slots + passives + evolutions.** 4 weapon slots + 4 passive slots. A weapon evolves at Lv 5 when you own its paired passive. Law evolutions stay as the civic route. |
| 6 | Arena lock | **15 s lock with a countdown** on the ring and on the boss bar, then it fades. No re-lock within 45 s. |
| 7 | Hosting | **Cloudflare Pages** on a subdomain (default `jogo.gabriel-rodrigues.com`; needs a CNAME). |
| 8 | Sequencing | v4.4 fixes → v4.5 build depth → v5.0 Map 2. |
| 9 | Analytics | **PostHog, cookieless**: memory-only id, no person profiles, privacy note in the pause menu. Events: `run_start`, `district_done`, `boss_spawn`, `death{t,cause,map}`, `map_clear`, `share_click`, `proposal_open`. |
| 10 | New content | The weapon and passive list below, approved as proposed. |

Defaults set during the interview (change any of them with a PR to this file):

- Bosses never chain: at least **45 s** between one boss dying and the next being queued.
- District triggers for bosses only fire after the time floors **1:00 / 2:30 / 4:30**. The time fallbacks are 2:00 / 4:30 / 6:40.
- Map 2 unlocks by beating the Map 1 final boss.

---

## v4.4: Fix and ship (about 1 week)

Goal: a public build that's fair, paced at 6–8 minutes, and measurable.

| Item | Status |
|---|---|
| Boss chain: 45 s gap, time floors on district triggers, 4 s telegraph so the player can finish a fix | ✅ this PR |
| Arena lock: 15 s, draining arc + `🔒 Ns` label on the ring, chip on the boss bar, fade out, 45 s no-re-lock | ✅ this PR |
| Pacing (P0-2), first step: `targetFixes` 3/3/3/4, fix time +0.6 s per completed district | ✅ PR #4 |
| Pacing (P0-2), real fix: threat clock tied to mandate progress, stall pressure, paced hotspot refills, `targetFixes` 4/4/4/5, fix channel ×1.8 | ✅ PR #5 (bot clears 4/4 at ~4:15 and beats the final boss) |
| Revive (P0-3): first revive costs `min(180, 60 + 40 × phase)` | ✅ this PR |
| Absolute `og:image` / `twitter:image` + `og:url` (P0-4), via `SITE_URL` at build time | ✅ this PR |
| Cloudflare Pages deploy workflow + PR previews + cache headers (P0-5) | ✅ workflow in this PR. **Needs:** Pages project, secrets, CNAME. |
| CI: typecheck + build + 60 s headless smoke run (P0-6) | ✅ this PR |
| PostHog cookieless analytics + privacy note | ✅ code in this PR. **Needs:** `POSTHOG_KEY` repo variable. |
| Score rewards deeds over kills (audit P1): kills ×0.4, fix 600, district 1500, law 800, boss 1500 | ✅ PR #5 |
| Legal review of real names, proposals and party references before going public | ⏳ owner: Gabriel |
| Closed beta with 10–20 players; read the death and district funnels in PostHog | ⏳ |

**Pacing note (measured 2026-12-08, solved in PR #5).** Gating hotspot refills (max 2 open, 10–18 s gaps) slowed districts as intended, but both bots then died at 1:15–1:46. The player gets stronger by completing districts, while enemy scaling runs on the clock. So the arc can't be stretched to 5–6 min until spawn pressure follows mandate progress (districts and boss phase) instead of elapsed time. PR #5 does exactly that. See "Threat clock" below.

| Bot run (this PR) | Result |
|---|---|
| `idle` | died at 1:03 (target < 1:30 ✅) |
| `bot` | 4/4 districts at 1:31, boss 1 at 1:04, boss 2 at 2:34, died at 3:25 (target > 1:30 ✅) |
| `kite` | 4/4 districts at 1:46, boss 1 at 1:04, boss 2 at 2:34 (78 s after boss 1 died), died at 3:49 at 83.8% |
| Boss chain | none: every boss was ≥ 45 s after the previous kill. Locks ended at 15 s or on the kill. |

**Exit check:** `kite` bot reaches 4/4 districts at 5:00–6:00, `idle` dies before 1:30, `bot` survives past 1:30, no boss chains, WhatsApp preview renders from the production URL.

### Threat clock (PR #5)

All enemy scaling (HP, damage, speed, spawn rate, crowd size, enemy mix, bullet damage, horde size) reads `threatSec` instead of wall time:

- **Rate:** 0.45×, plus 0.1× per mandate step (district done or boss down), capped at 1.0×.
- **Floor:** never below 20 s × steps, so rushing districts still raises the heat.
- **Stall pressure:** +0.5× when there has been no civic fix for 30 s. Idling is punished.
- **Hotspots:** at most 2 open. Refills come back in the district you just fixed, after 10 s + 4 s per completed district (4 s when the map is empty).
- **Ring hordes:** every 55 s.

| Bot run (PR #5, `kite`/`bot` ×2–3 each) | Result |
|---|---|
| `idle` | died at 1:14 (target < 1:30 ✅) |
| `bot` | best: 4/4 at ~4:15, final boss beaten at 4:45. Others died at 2:52–3:16 (target > 1:30 ✅) |
| `kite` | died at 4:14–4:38 with 3–4 districts. One run reached 4/4 at ~4:15 |
| Bosses | boss 1 at ~1:20–1:30 (12–21 s fight), boss 2 at ~3:00 (9–41 s), final ≥ 4:30 |
| Main killer | Mercenary fire in the late game (the bots don't dodge bullets; people do) |

### Manual setup still needed (Gabriel)

1. Cloudflare → Pages → create project `brasil-solarpunk-2030` (Direct Upload).
2. GitHub repo → Settings → Secrets: `CLOUDFLARE_API_TOKEN` (Pages:Edit) and `CLOUDFLARE_ACCOUNT_ID`.
3. Pages → Custom domains → `jogo.gabriel-rodrigues.com`, then add the CNAME it shows at your DNS host.
4. Optional repo variables: `SITE_URL` (if the domain differs), `POSTHOG_KEY` (project API key; EU cloud users also set `VITE_POSTHOG_HOST`).

---

## v4.5: Build depth (core landed in PR #5)

Goal: a build that keeps changing through a 7-minute run, instead of "all 5 weapons by 0:33".

**Done in PR #5:** 4+4 slots, all 6 passives, Ciclovia Solar and Bomba de Sementes, and evolutions for all 7 weapons (Lv 5 + paired passive *or* law). Pairing hints show on the level-up cards, passives show in the HUD and pause menu, and the XP curve is gentler (×1.22 + 22). **Still to do:** Boto Guardião and Rede Comunitária (they unlock with Map 2), and real art for the 2 new weapon icons (they're SVG placeholders).

| Weapon | Paired passive | Law (civic route) | Evolution |
|---|---|---|---|
| Pulso Solar | ☕ Cafezinho | Sistema Brasil | Rede Elétrica Nacional |
| Raio de Transparência | 🧲 Ímã da Feira | Transparência Radical | (existing) |
| Lâminas Dumont | 🩴 Havaianas Turbo | Desafio Dumont | (existing) |
| Nova Cívica | 🤝 Espírito de Mutirão | Educação Aberta | Onda do Mutirão (+25% radius, heals 4 HP per pulse) |
| Canhão Fotovoltaico | 🚩 Bandeira do Bairro | Energia Solar | Usina Solar Móvel (+1 shell, +20% blast) |
| Ciclovia Solar | 🦺 Colete Comunitário | Reindustrialização Verde | Malha Cicloviária (+30% width, +60% damage) |
| Bomba de Sementes | 🚩 Bandeira do Bairro | Cerrado Vivo | Reflorestamento Relâmpago (+1 bomb, 2.5 s roots) |

### Slots

- 4 weapon slots, 4 passive slots. When the slots are full, level-up offers only upgrades of what you own (plus Gratitude as a fallback).
- Weapon levels 1–5. **Evolution = weapon Lv 5 + its paired passive**, offered in a boss chest.
- Law evolutions stay as the "civic" route and don't use slots.

### New weapons (9 in total)

| Weapon | Unlock | What it does |
|---|---|---|
| **Ciclovia Solar** | Map 1 | Gabriel leaves a glowing bike-lane trail that burns enemies who cross it |
| **Bomba de Sementes** | Map 1 | Lobbed seed bombs burst into roots that hold enemies in place for 1.5 s |
| **Boto Guardião** | Map 2 clear | A pink river-dolphin spirit dives through the nearest enemy line, then circles back |
| **Rede Comunitária** | Map 2 clear | A thrown fishing net that slows a crowd and pulls pickups toward you |

### Passives

| Passive | Effect per level |
|---|---|
| **Cafezinho** | −8% cooldowns |
| **Bandeira do Bairro** | +10% area |
| **Ímã da Feira** | +30% pickup radius |
| **Espírito de Mutirão** | +15% Gratitude found |
| **Havaianas Turbo** | +8% move speed |
| **Colete Comunitário** | −1 damage taken per hit |

Example evolution: Pulso Solar + Cafezinho → *Supernova Cidadã*. The full pairing table is written when v4.5 starts, so it can account for v4.4 telemetry.

**Exit check:** the `kite` bot fills its slots by about 3:00 and reaches at least one evolution before the final boss. No weapon is above 35% of total damage in 5 bot runs.

---

## v5.0: Map 2, the Amazon river capital

- **Map select** after the Map 1 victory: Map 1 (replayable), Map 2 (unlocked), Map 3 Brasília (locked teaser card).
- **Biome:** river capital. Palafitas (stilt houses), floating market, açaí boats, mangrove-green palette. New tileset and 4 districts.
- **Flood tide:** about every 60 s the water rises for ~15 s, with a telegraph (water-line ripple + sound). Flooded tiles slow the player and enemies. Stilt walkways and fixed drainage gardens stay dry. Each drainage fix permanently shrinks the flood mask.
- **Civic problems:** drainage gardens, river cleanup, riverside clinic boat, school-boat route.
- **Enemies and bosses:** themed river variants of the current roster, plus a Map 2 boss trio on the same 1:00 / 2:30 / 4:30 floors. Bosses still never chain.
- **Unlocks on clear:** Boto Guardião and Rede Comunitária join the pool for every map.
- **Analytics:** every event already carries `map`, so Map 2 funnels come for free.

**Exit check:** a first-time player clears Map 2 in 7–9 minutes in about 30–40% of attempts (PostHog), and the flood tide is named in at least half of beta feedback as "what makes Map 2 different".

---

## Not now

- Map 3 gameplay (Brasília / Congress). Teaser only until v5.0 data is in.
- Accounts, cloud saves, cookies. They would break the "no login, no cookies" promise in the privacy note.
- The daily mandate and community counter from the audit's next-level pitch. Revisit after v5.0.
