# Brasil Solarpunk 2030 — Game Audit Report (2026-12-08)

**Auditor perspective:** Experienced game developer & player  
**Build audited:** `main` (`79637d3`) + live deployment at `https://solarpunk2030.gabriel-rodrigues.com/?mute=1`  
**Test coverage:** Live desktop (`1440×900`) & mobile touch (`390×844`) from fresh profiles; local dev runs of Maps 1–4 (`1280×720` & `1440×900`, manual & auto-upgrade); headless bot telemetry (`idle` Map 1, `kite` Map 3 & Map 4); full static review of scene systems, data tables, UI components, Worker API, and audio engine (`audio.ts` code-only, machine kept muted throughout).

---

## 1. Verdict

**Closed-beta ready now (for ~20 invited testers); not ready for a public launch yet — overall readiness: 7/10.**  
The core roguelite loop is genuinely fun, warm, and structurally sound: zero uncaught exceptions or failed asset requests occurred across all four maps and live desktop/mobile playtests, the city-to-solarpunk visual transformation feels rewarding, and the 4-map mandate ladder with its animated reward reveal and 4-panel Brasília ending comic gives the game a real arc that most browser survivors-likes lack. However, shipping publicly today would lose desktop and first-time players to avoidable friction: unlocking Maps 2–4 pushes `JOGAR AGORA` completely off-screen below the fold on `1440×900` desktops; `Auto-Upgrade: ON` by default hides the game's best screen (weapon/item level-up cards) while unlabelled bottom icons, a colour-mismatched first hint, and a completely invisible revive token confuse new players; `GameOverModal` offers no way back to the Title Screen; `Pulso Solar` / `Rede Elétrica Nacional` hogs 45–65% of all damage while `Ciclovia Solar` and `Drones Dumont` contribute 1–6%; Maps 1–2 bosses recycle one identical 3-move loop; and pausing does not pause Phaser tweens or timers. Fix the top desktop/onboarding/pause bugs before scaling beyond a small beta, and complete the pending legal review of real-world policy links before public launch.

---

## 2. Scorecard

| Category | Score | One-Line Justification |
|---|---:|---|
| Fun and game feel | **7/10** | Snappy i-frame dash, satisfying city bloom, hit-stop, and spatial enemy separation, damped by default Auto-Upgrade stealing build agency and lopsided weapon DPS. |
| Clarity and onboarding | **5/10** | First-run hint calls a green hotspot a "círculo dourado", bottom skill buttons lack text labels, `F1•0/4` is cryptic, and the earned revive token is never rendered anywhere. |
| Difficulty curve | **7/10** | Threat clock and stall pressure pace Map 1 well (`idle` dies at 1:16, active manual run clears in 4:52), though evolved `Pulso Solar` flattens late-run tension. |
| Progression and rewards | **8/10** | The 4-map reward ladder (+2 allies/map, permanent perks, unlockable allies/weapons, animated reward chips) feels empowering, though Map 3–4 reward weapons lack evolutions. |
| Boss design | **5/10** | Telegraphs and 15 s arena locks read well and Map 4's trio has distinct mechanics, but all 6 bosses across Maps 1–2 (and Map 3 Boss 1) share one identical 3-attack pattern. |
| Map variety (Maps 1–4) | **8/10** | Four distinct Brazilian biomes with real systemic twists (bloom, tide, wildfire + camps, caucus tug-of-war), though Map 2's water lacks contrast and Map 4's vote rates feel timid. |
| Art consistency | **7/10** | Cohesive cel-shaded comic look across sprites, portraits, and the ending comic, marred by the urban Copacabana plaza medallion in the Amazon, hard-edged river ellipses, rotated vertical walkways, and emoji passives. |
| UI/UX on desktop | **5/10** | Crisp comic styling and `UiScale`, but `1440×900` clips fresh-profile buttons and pushes `JOGAR AGORA` entirely off-screen once maps unlock, and `GameOverModal` has no Back to Title button. |
| UI/UX on mobile | **8/10** | App-Store-grade portrait title cover, responsive world-space touch joystick, multi-touch-safe `onPointerDown` skill bar, and full-screen modals; minor snags in Pause (keyboard icon, 34×36 icons). |
| Performance | **7/10** | 45–60 fps at phone viewport and ~18–24 fps in headless desktop software GL with pooled text/rings, but Map 2 keeps ~70 `TileSprite`s visible at `alpha: 0` and Map 4 spawns ground decals every second. |
| Bugs and stability | **6/10** | Zero console errors or 404s across all runs, but Phaser tweens/timers run while paused, Map 3 fire drains the meter in Overtime, and Map 4 lobbyist retargeting strands units. |
| Audio *(code only)* | **7/10** | Smart Web Audio architecture (compressor, 20-voice cap, phone-audible transients, 3 phased Brazilian grooves), weakened by `setInterval` sequencer jitter, one alarm reused 6 ways, no Map 4 theme, and abrupt `stop()` clicks. |
| Tone and theme | **9/10** | Warm, hopeful Brazilian solarpunk satire that punches strictly up at roles/machinery, weaves real open proposals naturally into play, and sticks the landing with the 4-panel finale comic. |
| Launch readiness | **7/10** | Ready for a 20-player closed beta today; needs desktop fold fixes, onboarding polish, weapon balance, pause-tween hygiene, and legal sign-off before public launch. |

---

## 3. What Works

- **The dual-currency core loop is genuinely clever.** Separating XP (combat power from enemies) from Gratitude `✦` (heals, allies, laws, Mutirão from civic deeds) gives the player a constant macro reason to move across the city instead of corner-camping. Rewarding each deed with a `+16 HP` micro-heal and `1.5 s` Public Trust Shield (`MandateSystem.ts:368-369`) makes risky objectives feel fair and heroic.
- **Visual transformation as progress feedback.** Watching grey Goiânia blocks burst into green-roofed solar buildings with blooming yellow and pink ipês (`audit/11_desktop_map1_boss_bloom.png`), or Brasília's cracked grey concrete sprout lawn joints and solar paving (`audit/19_map4_congress_boss_zones.png`), delivers immediate emotional payoff without needing a word of exposition.
- **Mobile-first engineering discipline.** Using `onPointerDown` instead of `onClick` on skill slots and DASH (`GameHud.tsx:59-70`) solves the notorious iOS multi-touch lock while holding a virtual joystick. The world-space joystick (`audit/06_mobile_joystick_channel.png`) is crisp, and the portrait title cover (`audit/03_mobile_title_fresh.png`, `audit/04_mobile_title_unlocked.png`) fits all controls cleanly inside `390×844` with zero horizontal or vertical overflow.
- **Fairness mechanics that teach through play.** The 0.4 s red mercenary aim line (`EnemySystem.ts:643-650`, visible in `audit/16_map2_river_phase2.png`), the 6-shooter on-screen cap (`MAX_ACTIVE_SHOOTERS = 6`), the `"DESVIOU!"` dash i-frame callout (`ProjectileSystem.ts:48-56`), and non-rewinding hotspot hit-stuns (`PlayerSystem.ts:57-61`) are all high-craft genre decisions.
- **Reward ladder + victory celebration + ending comic.** Clearing Map 1 pops in permanent global rewards (`+2 aliados`, always-ready revive, `+150 ✦`) above an illustrated `"Próximo: Mapa 2"` button (`audit/12_desktop_map1_victory_rewards.png`), and beating Map 4 pays off the entire campaign with a genuinely heartwarming 4-panel illustrated comic (`audit/20_map4_congress_ending_comic.png`).
- **Privacy & architecture hygiene.** Clean separation between Phaser systems (`src/game/arena/systems/*`), typed `gameBus`, `useSyncExternalStore` HUD store, cookieless memory-only PostHog analytics, and hashed anonymous D1 run-history sync (`worker/index.ts`).

---

## 4. Problems Found

### Blockers (must fix before public launch)

1. **`JOGAR AGORA` is pushed completely off-screen on `1440×900` desktops once Map 1 is cleared** *(Blocker — Desktop UX)*  
   - **Where:** `src/components/TitleScreen.tsx:482-588`  
   - **Repro:** Clear Map 1 (or seed `clearedMaps: ['goiania', ...]` in `localStorage`) and open the Title Screen at `1440×900`. Even on a fresh profile (`audit/01_desktop_title_fresh.png`), `Propostas & Ações` / `Como Jogar` clip at `y=906` and `Meu histórico` sits below the fold (`y=916-968`). Once the 4-map selector (and `Mandato Livre` toggle) renders (`audit/02_desktop_title_unlocked.png`), the entire Play button disappears below `900 px` with no obvious scroll indicator.  
   - **Why it matters:** Desktop players who beat Map 1 and return to the lobby literally cannot see how to start Map 2 without discovering the right pane scrolls.

   ![Desktop title screen with all 4 maps unlocked — Play button pushed off-screen](audit/02_desktop_title_unlocked.png)

2. **Pausing does not pause Phaser tweens or timed events** *(Blocker — Bugs & Stability)*  
   - **Where:** `src/game/scenes/ArenaScene.ts:475-486`, `src/game/arena/systems/WeaponSystem.ts:364-389, 479-522`, `src/game/arena/systems/FireSystem.ts:668-718`, `src/game/arena/systems/MandateSystem.ts:102-106`  
   - **Repro:** Pause the game (or open a Law / Level-Up modal) while a `Bomba de Sementes` projectile, `Avião-Tanque` pass, or Map 3 smuggler plane warning/fly-over is in flight. `ArenaScene` only sets `this.paused = true` and returns early in `update()` without pausing `this.tweens` or `this.time`.  
   - **Why it matters:** Mid-flight `Seed Bomb` tweens still explode and damage enemies while paused; `Avião-Tanque` flies off-screen skipping its `onUpdate` damage and wasting its 5.2 s cooldown; Map 3 smuggler plane warning timers keep ticking down while paused and are not cancelled by `FireSystem.clear()`, so quitting/restarting mid-warning can launch a phantom plane into a new run; and the `1700 ms` `window.setTimeout` in `MandateSystem.ts:102` can pop a stale victory modal if the player quits to title during the celebration.

3. **No "Back to Title" button on `GameOverModal`, and "Jogar Novamente" silently changes maps after a victory** *(Blocker — Desktop & Mobile UX)*  
   - **Where:** `src/components/GameOverModal.tsx:364-382`, `src/App.tsx:140-145, 619-633`  
   - **Repro:** Finish any run (win or lose — see `audit/13_desktop_map1_victory_summary.png` and `audit/14_desktop_defeat_gameover.png`). The sticky footer has only `Jogar Novamente` and the Proposals icon. Also, after clearing Map 1 and clicking `Finalizar & Compartilhar Vitória`, `profile.selectedMap` silently switches to `'river'`, so clicking `Jogar Novamente` starts Map 2 instead of replaying Map 1.  
   - **Why it matters:** Players cannot reach the map selector, `Mandato Livre` toggle, or `Meu histórico` after a run without starting a new run, pausing it, and clicking `Voltar ao Início` (or refreshing the page).

   ![Map 1 victory summary — missing Back to Title button and 64% Solar Pulse dominance](audit/13_desktop_map1_victory_summary.png)

### Major Issues

4. **Severe weapon imbalance: `Pulso Solar` / `Rede Elétrica Nacional` dominates 45–65% of all damage** *(Major — Balance / Progression)*  
   - **Where:** `src/game/arena/systems/WeaponSystem.ts:26-70, 110-147, 295-336`, `src/game/arena/systems/ProjectileSystem.ts:115-126`  
   - **Evidence:** Directly contradicts `ROADMAP.md`'s exit check ("no weapon above 35% of total damage"):
     - Map 1 manual victory (`t=285`, `audit/13_desktop_map1_victory_summary.png`): `Rede Elétrica Nacional ★` **64%** (`83.2k`) vs `Bomba de Sementes Nv4` 11%, `Canhão Fotovoltaico Nv4` 11%, `Frota Dumont Turbo ★` **6%** (`6.8k`).
     - Map 3 `kite` bot (`t=450`, all 4 evolved): `solar_pulse` **44.5%** (`282k`) vs `civic_nova` 28.2%, `transparency_beam` 16.1%, evolved `ciclovia_solar` **1.8%** (`11.6k`).
     - Map 4 `kite` bot (`t=390`, all 4 evolved): `solar_pulse` **48.5%** (`261k`) vs `civic_nova` 25.1%, `transparency_beam` 13.6%, evolved `dumont_blades` **3.6%** (`19.4k`).
   - **Why it matters:** Build choices barely matter when your Level 1 starter weapon out-damages three other maxed/evolved weapons combined, and `Ciclovia Solar` / `Drones Dumont` feel like dead slots.

5. **`Auto-Upgrade: ON` by default hides the roguelite's signature decision loop from new players** *(Major — Onboarding & Fun)*  
   - **Where:** `src/services/storage.ts:68` (`autoUpgrade: true`)  
   - **Repro:** Start a fresh run on desktop or mobile (`audit/05_mobile_gameplay_start.png`). Gabriel levels up automatically (`↑ NOVA ARMA: Ciclovia Solar!`) without ever showing `ChoiceModal` (`audit/09_desktop_choice_modal.png`).  
   - **Why it matters:** Picking level-up cards and discovering evolution pairings is the primary dopamine hook of the survivors-like genre—and `ChoiceModal` is one of the best-looking screens in the game. Auto-Upgrade is a great accessibility/speedrun option, not a good first-run default.

   ![Level-up ChoiceModal — great design that fresh players never see because Auto-Upgrade defaults ON](audit/09_desktop_choice_modal.png)

6. **First-60-seconds onboarding contradictions & invisible revive token** *(Major — Clarity)*  
   - **Where:** `src/game/arena/shared.ts:34-45`, `src/components/GameHud.tsx:429, 587-616`, `src/components/PauseModal.tsx`  
   - **Evidence:**
     - First hint says `"Fique dentro do círculo dourado..."` while the hotspot right under it (`Comunidade Pede Ajuda`) is a **green** circle (`audit/05_mobile_gameplay_start.png`, `audit/08_desktop_map1_start.png`).
     - Law hint says `Toque em "Lei" lá embaixo` (`audit/11_desktop_map1_boss_bloom.png`), yet bottom skill slots (`GameHud.tsx:91-127`) render **no text labels**—only icons and numbers (`24`, `30`, `100`, `CHEIO`).
     - `hud.reviveToken` (`'locked' | 'ready' | 'used'`) is computed and emitted every frame, and a comment at `GameHud.tsx:429` claims `"revive ... lives in the pause menu"`, yet **neither `GameHud.tsx` nor `PauseModal.tsx` ever renders it** (`audit/07_mobile_pause.png`).
     - `F1•0/4` in the HUD is unexplained shorthand for "Phase 1 • 0/4 districts".
   - **Why it matters:** First-time players don't know what the 3 bottom buttons spend Gratitude on, look for a "golden circle" when the ring is green/blue/purple, and never know whether their free revive is active.

   ![Mobile opening frame — "golden circle" hint pointing at a green circle, unlabelled skill bar, red-left full HP bar](audit/05_mobile_gameplay_start.png)

7. **Map 2 flood tide is visually too faint, renders ~70 `TileSprite`s even when dry, and rotates vertical walkways sideways** *(Major — Map 2 Visuals & Perf)*  
   - **Where:** `src/game/arena/systems/HazardSystem.ts:76-89, 165-167, 200-213`  
   - **Evidence:** See `audit/15_map2_river_tide_walkways.png` captured while `tideUp === true`: the flood water barely tints the muddy ground, so flooded vs dry cells are hard to read mid-combat. Worse, `HazardSystem` creates ~70 separate `TileSprite` objects (each breaking WebGL sprite batching) and hides them with `setAlpha(0)` instead of `setVisible(false)`, so Phaser submits ~70 extra draw calls every frame even when the map is dry. Finally, `placeWalkways()` rotates the 3/4-perspective horizontal stilt walkway by `90°` (`setAngle(90)`), leaving wooden stilts sticking sideways out to the left.  
   - **Why it matters:** Map 2's signature mechanic ("avoid flooded water, stay on stilt walkways") fails visually if players can't see the water boundary and hurts mobile GPU performance.

   ![Map 2 Maré Alta during rising tide — faint water contrast, sideways vertical stilt legs, urban plaza medallion](audit/15_map2_river_tide_walkways.png)

8. **Boss variety is shallow across Maps 1–2 (and Map 3 Boss 1)** *(Major — Boss Design)*  
   - **Where:** `src/game/arena/systems/EnemySystem.ts:653-678`  
   - **Evidence:** All 3 Map 1 bosses (`O Despachante-Mor`, `O Barão do Aditivo`, `O Cartel da Burocracia`), all 3 Map 2 bosses (`O Rei do Aterro`, `O Coronel da Balsa`, `O Governador-Sombra`), and Map 3 Boss 1 (`O Atravessador do Ouro`) execute the exact same 3-move cycle: 320 px/s lunge → 9-bullet radial ring → summon 2 mercenaries. Even Map 3 Boss 3 (`O Barão do Mercúrio`) lacks the poison pools planned in `ROADMAP.md` (he only shortens the smuggler-plane timer).  
   - **Why it matters:** By Map 2, players realize bosses are HP-scaled reskins until Map 4's trio finally introduces real mechanical variety.

9. **Map 3–4 art & prop mismatches break biome immersion** *(Major — Art Consistency & Clarity)*  
   - **Where:** `src/game/scenes/ArenaScene.ts:291-294`, `src/data/maps.ts:265-273, 310-321`, `src/game/arena/systems/FireSystem.ts:554-563`  
   - **Evidence:**
     - `plaza_solar_medallion.png` (an urban Goiânia/Copacabana wave mosaic) sits in the middle of Map 2's stilt river city and Map 3's burning Amazon forest (`audit/15_map2_river_tide_walkways.png`, `audit/18_map3_fire_pools_plaza.png`).
     - Map 3 river dredge pools use a razor-sharp `GeometryMask` ellipse (`fillEllipse`), looking like blue/grey stickers pasted onto the forest floor (`audit/18_map3_fire_pools_plaza.png`).
     - Map 3 maps `propBarricade` to `fire_ash` (identical to ground ash cells, yet solid and destructible for `+3 ✦`), and Map 4 maps `propBarricade` to `congress_pool` (players shoot and shatter reflecting pools into rubble!).
     - Map 3 skins all 3 building slots (`A`, `B`, `C`) to one identical burnt tree on a strict 360 px city grid.
     - Map 4 skins both `mercenary` (shooter) and `disinfo_bot` (fast melee dasher) to the exact same `congress_enemy_drone` sprite, and loads `building_rodoviaria.png` without ever placing it on the map.
   - **Why it matters:** Destructible pools/ash confuse spatial collision rules, and reusing one drone sprite for melee + ranged enemies hurts combat readability on the finale map.

   ![Map 3 Serra do Fogo — hard-edged blue river ellipse, Copacabana plaza medallion in the jungle, yellow-on-yellow star icon](audit/18_map3_fire_pools_plaza.png)

10. **Map 4 white HUD text loses contrast on the sunlit concrete plaza, and vote-rate math undercuts the tug-of-war** *(Major — Map 4 UX & Balance)*  
    - **Where:** `src/components/GameHud.tsx:367`, `src/game/arena/systems/VoteSystem.ts:26-28, 265-300, 260-262`  
    - **Evidence:** Over Brasília's bright white-grey concrete (`audit/19_map4_congress_boss_zones.png`), white/pale-yellow HUD numbers (`01:05 F1•1/4`, `7.332`) lose legibility compared to dark Maps 1–3. Mechanically, `OURS_RATE = 0.02%/s` and `LOBBY_RATE = 0.05%/s` are dwarfed by `+2%–8%` deed/law/district lumps—in our local run, holding 2 zones against 5 lobby zones still saw the meter climb from `84.6%` to `86.8%`. In `VoteSystem.ts:283`, every positive-net second calls `addSolarpunkProgress`, spawning a 12-second ground decal (`ArenaScene` / `MandateSystem.ts:52`) stacked on the same caucus zone and re-running `updateAtmosphere` every second. Also, `flipZone` (`VoteSystem.ts:260-262`) only retargets lobbyists already within `ZONE_R + 40`, so lobbyists walking from afar toward an already-flipped zone stall there forever, consuming the `MAX_FLIPPERS` cap.  
    - **Why it matters:** Low HUD contrast strains readability in the finale, and stalled flippers + weak zone rates weaken Map 4's best idea.

### Minor Issues

11. **Map 3 wildfire continues draining `Floresta em pé %` during Prorrogação (Overtime)** *(Minor — Bug)*  
    - **Where:** `src/game/arena/systems/FireSystem.ts:416-441`  
    - **Repro:** Enter Overtime after clearing Map 3. In our Map 3 `kite` bot run, `solarpunkPct` dropped from `100%` back down to `95.9%` at `t=420` because `updateMeter` lacks the `!this.s.reachedSolarpunk100` guard that `VoteSystem.ts:284` has.

12. **4 of 7 evolving laws omit their weapon evolution in `shortEffect`, and law icons are mismatched** *(Minor — Clarity & Art)*  
    - **Where:** `src/data/laws.ts:176-272`, `src/components/GameIcons.tsx:175-184` (`audit/10_desktop_law_modal.png`)  
    - **Details:** `energia_solar`, `reindustrializacao_verde`, `educacao_aberta`, and `cerrado_vivo` all evolve Lv 5 weapons, yet never say so on their Law card. Meanwhile `Moradia Que Vira Sua` (housing) uses `law_tech_schools.png` (a graduation cap), `Rua Boa` uses `law_sponge_city.png`, and `Reindustrialização Verde` uses `law_anti_cartel.png` (scales of justice).

13. **Enemy names in Cause of Death, Minimap legend, GameOver victory copy, and Share Cards stay hardcoded to Map 1** *(Minor — Polish & i18n)*  
    - **Where:** `src/data/enemies.ts`, `src/game/arena/systems/ProjectileSystem.ts:58`, `src/components/GameHud.tsx:317-319`, `src/components/GameOverModal.tsx:119-144`, `src/services/shareCard.ts:37, 130, 160`, `src/components/TitleScreen.tsx:464`  
    - **Details:** Dying on Maps 2–4 reports `"Tiro de Mercenário"` / `"Lobista"` instead of the map's enemies; the minimap popover never explains Map 3 orange camp squares or Map 4 caucus circles; `GameOverModal` and `shareCard.ts` say `"100% Solarpunk"` even for Map 3 (`Floresta em pé`) and Map 4 (`Votos no plenário`), and `shareCard.ts:130` hardcodes Portuguese `"CIDADE DO DIA:"` even in English mode; desktop Title Screen's left hero ribbon keeps saying `"GOIÂNIA (GO)"` when Maps 2–4 are selected (`audit/02_desktop_title_unlocked.png`).

14. **HP bar gradient looks damaged at full health; yellow-on-yellow star in compact evolution pill; raw OS emojis on Passive cards** *(Minor — Visual Polish)*  
    - **Where:** `src/components/GameHud.tsx:383, 541`, `src/components/ChoiceModal.tsx:186-192`  
    - **Details:** `from-rose-500 via-emerald-400 to-lime-300` leaves the left third of a full `130/130` HP bar bright pink-red (`audit/05_mobile_gameplay_start.png`). In compact alerts, `⭐` sits inside a `#fde047` circle and disappears (`audit/18_map3_fire_pools_plaza.png`). Passive items use raw OS emojis next to hand-illustrated weapon emblems (`audit/09_desktop_choice_modal.png`).

15. **Modal layout & mobile polish snags** *(Minor — UI/UX)*  
    - **Where:** `src/components/PauseModal.tsx:113-121`, `src/components/HowToPlayModal.tsx:50`, `src/components/RunHistoryModal.tsx:271`, `src/App.tsx:467-566`, `src/components/TitleScreen.tsx:584`  
    - **Details:** Mobile Pause shows a Keyboard Controls button (`audit/07_mobile_pause.png`) and its quick icons are `34×36 px` (below 44 px touch guidelines); `HowToPlayModal` and `RunHistoryModal` put `max-w-xl mx-auto` on the scroll container itself, floating the scrollbar mid-screen on desktop; Map 4's ending comic sits *below* the `Finalizar` button so players may miss panels 3–4 without scrolling; Map 1's 3 reward chips leave an orphan empty grid cell (`audit/12_desktop_map1_victory_rewards.png`); desktop title footer omits `4` (Mutirão); `App.tsx:138` calls `setVictoryRewards` inside a `setProfile` state updater.

16. **Minor gameplay/seed/perf edge cases** *(Minor — Code Hygiene)*  
    - **Where:** `src/game/arena/systems/MandateSystem.ts:127`, `src/game/arena/systems/WeaponSystem.ts:357`, `src/game/arena/systems/ProgressionSystem.ts:254, 281`, `src/game/arena/systems/PickupSystem.ts:73-79`, `src/game/arena/systems/ProjectileSystem.ts:115-126`, `src/data/weapons.ts:247-281`, `src/services/audio.ts:204-239`  
    - **Details:** `Phaser.Utils.Array.GetRandom`/`Shuffle` use `Math.random()` instead of seeded `rand()`, breaking `?seed=` determinism; picking up two level-crossing XP orbs in one frame with manual cards overwrites the first modal; `hero-keyart.jpg` LCP competes with Phaser's background `BootScene` preload on slow links (needs `fetchPriority="high"` / `<link rel="preload">`); `Avião-Tanque` and `Caneta da Reforma` have no evolutions (unlike the 7 base weapons); `audio.ts` uses `setInterval` for music steps, calls `breezeSource.stop()` without waiting for the 150 ms gain fade (click risk), and reuses `playBossWarning()` for 6 unrelated alerts.

---

## 5. Map-by-Map Notes

### Map 1 — Goiânia (Prefeitura / City Hall)
- **What shines:** Best visual cohesion and clearest before/after transformation in the game (`audit/08_desktop_map1_start.png` → `audit/11_desktop_map1_boss_bloom.png`). Pacing is well-calibrated: our `idle` bot died at `1:16` (zero errors, 45–60 fps), and our fresh-profile manual-cards run cleared all 4 districts and defeated `O Cartel da Burocracia` in **4:52** (`55,121` pts, 18 fixes, 4 laws, 2 evolutions, `audit/12_desktop_map1_victory_rewards.png`).
- **What hurts:** First-time players hit the sharpest onboarding friction here (Auto-Upgrade hiding `ChoiceModal`, "círculo dourado" vs green ring, unlabelled skill bar, invisible revive after District 2). Bosses 1–3 all play identically despite great satirical names.

### Map 2 — Maré Alta (Governo do Estado / Amazon River Capital)
- **What shines:** Fantastic biome art—palafita stilt houses, colourful floating market boats, waterworks, açaí palms, and river enemies (`Grileiro`, `Jagunço`, hoverboard `Coach`, fish `Drone Fake`, `audit/16_map2_river_phase2.png`). Turning clogged drains into permanent dry rain gardens is a great thematic loop, and `Boto Guardião` + `Rede Comunitária` are genuinely creative unlocks.
- **What hurts:** During high tide (`audit/15_map2_river_tide_walkways.png`), `tile_flood_water.png` is too faint to read at a glance, ~70 `TileSprite`s stay `visible: true` even when dry, the vertical stilt walkway is rotated 90° sideways, the central plaza still shows the Copacabana medallion, and all 3 bosses reuse Map 1's exact attack pattern.

### Map 3 — Serra do Fogo (Força-Tarefa Federal / Amazon Wildfire)
- **What shines:** Strongest systemic tension of Maps 1–3. Mining camps (`camp_garimpo.png`) with HP bars (`audit/17_map3_fire_camp_flames.png`), worker pens that free Brigadistas who actually extinguish fires, smuggler plane strafing lines, and the dynamic `Floresta em pé %` meter (which dipped from `45%` to `33.8%` before recovering to `100%` with peak burn `11%` in our `kite` bot run) make Map 3 feel genuinely distinct. The tone guardrails (fighting machinery/crime/financiers, freeing workers) land cleanly.
- **What hurts:** Hard-edged oval river stickers (`audit/18_map3_fire_pools_plaza.png`), Copacabana plaza medallion in the rainforest, `fire_ash` doubling as solid destructible barricades, uniform grid of identical burnt trees, synchronized flame-flicker frames, `Barão do Mercúrio` missing his planned poison pools, and fire still draining the meter during Overtime (`95.9%` at `t=420`).

### Map 4 — Brasília (Presidência / Congress Finale)
- **What shines:** Visually striking modernist Esplanada art, awesome caucus zone rings (`neutral` / `ours` / `lobby`) with live progress arcs and colour-coded minimap dots (`audit/19_map4_congress_boss_zones.png`), and the **best bosses in the game**—`O Relator Fantasma` (invisibility + jabuti slow traps), `O Rei do Centrão` (flips 2 zones + buys henchmen), and `O Dono do Lobby` (puppet enforcer shadows + 14-bullet cash storm). In our `kite` bot run, votes genuinely swung back and forth (`45% → 90% → 58% → 75% → 67%`). The 4-panel ending comic (`audit/20_map4_congress_ending_comic.png`) is a wonderful payoff.
- **What hurts:** White HUD numbers lose contrast against the pale Esplanada slabs; `prop_reflecting_pool` acts as a destructible barricade; `mercenary` and `disinfo_bot` share `congress_enemy_drone`; `building_rodoviaria.png` goes unused; zone vote rates (`+0.02/-0.05%/s`) are too small compared to deed lumps; lobbyists walking to an already-flipped zone stall permanently; Map 4 reuses Map 1's `baiao` music; and the ending comic sits below the Finish button.

---

## 6. Top 10 Improvements (Ranked by Impact ÷ Effort)

| Rank | Improvement | Concrete Change & Where in Code | Impact / Effort |
|---:|---|---|---|
| **1** | **Fix desktop Title Screen overflow (keep `JOGAR AGORA` above the fold at `1440×900` and `1280×720`)** | Tighten vertical spacing/logo size in the right lobby column, move the 2×2 district preview into a compact strip or collapsible badge once maps unlock, and bind the left hero ribbon to `selectedMapDef` instead of `city.name` (`src/components/TitleScreen.tsx:460-588`). | Huge / Low |
| **2** | **Add "Voltar ao Início" to `GameOverModal` & clarify "Jogar Novamente" vs "Próximo Mapa"** | Pass an `onBackToTitle` prop from `src/App.tsx:619-633` into `src/components/GameOverModal.tsx:364-382` as a secondary footer button; only advance `selectedMap` when the player clicks the "Próximo: Mapa N" button rather than silently hijacking `Jogar Novamente` (`src/App.tsx:140-145`). | Huge / Very Low |
| **3** | **Fix first-60-seconds clarity: default `Auto-Upgrade: OFF`, add short skill-bar labels, fix "círculo" hint, show revive token** | Set `autoUpgrade: false` in `src/services/storage.ts:68`; change hint text in `src/game/arena/shared.ts:35` from "círculo dourado" to "círculo brilhante" and mention the scroll icon; add 1-word labels (`Apoio`, `Lei`, `Mutirão`, `Vida`) inside `SkillSlot` (`src/components/GameHud.tsx:91-127`); render a compact `✊` revive badge near the portrait when `hud.reviveToken === 'ready'` (`src/components/GameHud.tsx:326-364`) and in `src/components/PauseModal.tsx:152`. | Huge / Low |
| **4** | **Pause Phaser tweens & timers cleanly on pause/exit** | On `cmd:pause` (`src/game/scenes/ArenaScene.ts:475-486`) and modal pause, toggle `this.tweens.pauseAll()`/`resumeAll()` and `this.time.paused = this.paused`; track and cancel `FireSystem`'s smuggler-plane `warnEvt`/delayedCall inside `FireSystem.clear()` (`src/game/arena/systems/FireSystem.ts:167-197, 668-683`); replace `window.setTimeout` in `src/game/arena/systems/MandateSystem.ts:102` with a scene timer cancelled in `clearRunEntities()`. | High / Low |
| **5** | **Rebalance weapons so no weapon exceeds 35% of total damage** | Tone down `solar_pulse` evolved chain lightning from 2 jumps at `0.65×` (`src/game/arena/systems/ProjectileSystem.ts:115-126`) to 1–2 jumps at `0.35×` and slightly raise its base cooldown (`490 → 560 ms` in `src/data/weapons.ts:58`); buff `ciclovia_solar` tick damage + trail width (`src/game/arena/systems/WeaponSystem.ts:311, 328`) and `dumont_blades` base damage/hit-cooldown (`22 → 32`, `300 → 200 ms` at `WeaponSystem.ts:138`). Re-verify over 5 seeded bot runs. | High / Low |
| **6** | **Fix Map 2 flood readability, `TileSprite` perf, and sideways vertical walkways** | In `src/game/arena/systems/HazardSystem.ts:76-89, 200-213`, call `w.setVisible(visible)` when dry and replace ~70 `TileSprite`s with batched `Image` sprites + a stronger animated ripple/foam outline (`alpha` + tint) so flooded cells pop clearly; draw a proper vertical walkway asset (or simple wooden plank rect without rotated stilts) at `HazardSystem.ts:166`. | High / Low-Med |
| **7** | **Improve Map 4 HUD legibility, vote pacing, and lobbyist retargeting** | Add a subtle dark translucent pill backdrop behind the HUD stats (`src/components/GameHud.tsx:367`) for crisp contrast on Brasília's white concrete; double `OURS_RATE`/`LOBBY_RATE` (`0.04`/`0.10`) and stop spawning ground decals on passive vote ticks (`src/game/arena/systems/VoteSystem.ts:26-28, 283`); retarget *all* flippers aiming at a newly flipped zone (`VoteSystem.ts:260-262`); move the 4-panel ending comic above the CTA buttons (`src/App.tsx:544-566`). | High / Low |
| **8** | **Clean up biome immersion mismatches across Maps 2–4** | Hide or skin `plazaMedallion` per map (`src/game/scenes/ArenaScene.ts:291-294, 647`); replace Map 3's hard-edged ellipse `GeometryMask` with a feathered shoreline sprite/alpha mask (`src/game/arena/systems/FireSystem.ts:554-563`) and stagger fire-cell flicker phases (`FireSystem.ts:344`); stop mapping `propBarricade` to `fire_ash` / `congress_pool` (`src/data/maps.ts:273, 316`); place `building_rodoviaria.png` in Map 4 SW and give Map 4's `mercenary` a distinct visual tint/sprite from `disinfo_bot`; guard `FireSystem.updateMeter` with `if (this.s.reachedSolarpunk100) return;` (`FireSystem.ts:417`). | High / Medium |
| **9** | **Give Maps 1–2 bosses distinct signature moves** | Mirror `VoteSystem.updateBosses` in `src/game/arena/systems/BossSystem.ts` or `EnemySystem.ts:653-678`: e.g., `O Despachante-Mor` drops slow "stamp/queue" zones, `O Barão do Aditivo` spawns destructible barricade walls, `O Rei do Aterro` raises temporary mud-slow patches, `O Coronel da Balsa` fires sweeping wave volleys, and `O Barão do Mercúrio` drops the planned mercury poison pools (`FireSystem.ts:642`). | High / Medium |
| **10** | **Fix law card metadata, map-aware copy, audio variety, and `hero-keyart.jpg` LCP** | Add evolution callouts to the 4 missing laws (`src/data/laws.ts:176-272`) and align `LAW_ICON_META` (`src/components/GameIcons.tsx:175-184`); map enemy names, minimap legends, GameOver copy, and `shareCard.ts` labels per `MapDef`; add `fetchPriority="high"` to `hero-keyart.jpg`; add distinct warning tones for tide/plane/lobby flips and a Map 4 `marcha`/`samba` groove in `src/services/audio.ts`, fixing `breezeSource.stop(now + 0.25)` to prevent clicks. | Medium / Low-Med |

---

## 7. Launch Checklist

### Before inviting ~20 closed-beta players
- [ ] **Fix desktop title screen vertical overflow** so `JOGAR AGORA` stays visible above the fold on `1440×900` and `1366×768` both before and after unlocking Maps 2–4 (`TitleScreen.tsx`).
- [ ] **Add a "Voltar ao Início" button** to `GameOverModal` and stop silently changing `selectedMap` on `Jogar Novamente` (`GameOverModal.tsx`, `App.tsx`).
- [ ] **Fix first-60-second onboarding:** switch `autoUpgrade` default to `false` (or ask on first level-up), add 1-word labels to the 4 skill-bar buttons, fix the `"círculo dourado"` hint copy, and display the `reviveToken` status on HUD/Pause.
- [ ] **Pause Phaser tweens & timers** when `paused === true`, and cancel pending timers/tweens on restart/quit (`ArenaScene.ts`, `FireSystem.ts`, `MandateSystem.ts`).
- [ ] **Verify production analytics & D1 run history** (`VITE_POSTHOG_KEY`, `SITE_URL`, `/api/runs`, and `FeedbackPanel` delivery on live Cloudflare Workers—not tested with live submissions during this audit).
- [ ] **Hide the Keyboard Controls icon** on mobile in `PauseModal` and fix `HowToPlayModal` / `RunHistoryModal` scrollbar placement.

### Before a public launch
- [ ] **Complete legal review** of real-world names, policy proposals, and links in `src/data/laws.ts` (already flagged in `ROADMAP.md`).
- [ ] **Pass the weapon-balance exit check:** tune `solar_pulse`, `ciclovia_solar`, and `dumont_blades` until no weapon exceeds 35% of total damage across 5 seeded bot runs on Maps 1–4.
- [ ] **Polish Maps 2–4 biome visuals & performance:** visible flood water + batched `Image` water tiles + proper vertical walkways on Map 2; feathered river pools + non-urban plaza + non-ash/non-pool barricades on Maps 3–4; distinct Map 4 shooter vs bot visuals; high-contrast HUD pill on Map 4; guard Map 3 meter drain during Overtime.
- [ ] **Differentiate Maps 1–2 bosses** (and add `Barão do Mercúrio`'s poison pools) so every mandate feels like a unique climax.
- [ ] **Upgrade audio polish:** add a Map 4 groove, replace the shared `playBossWarning()` alarm with distinct event cues, fix `stopMusic()` fade click, and move the sequencer to Web Audio lookahead scheduling.
- [ ] **Real-device smoke test** on one mid-range Android phone (Chrome) and one iPhone (Safari) covering touch joystick + simultaneous DASH, audio unlock, WhatsApp/Web Share PNG card (with map-accurate English & Portuguese labels), and 100% completion of at least Maps 1 and 2.
