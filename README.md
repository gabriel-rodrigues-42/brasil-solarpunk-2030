# Brasil Solarpunk 2030 — Gratidão & Reforma

A mobile-web-first, top-down action-survival roguelite, inspired by the open public-policy proposals at [gabriel-rodrigues.com](https://gabriel-rodrigues.com/).

**Stack:** Phaser 3.90, React 19, TypeScript, Vite 6, Tailwind v4.

- Roadmap: [docs/ROADMAP.md](docs/ROADMAP.md)
- Latest audit: [docs/audits/GAME_AUDIT_REPORT_V4.md](docs/audits/GAME_AUDIT_REPORT_V4.md)

## The core loop

- **Enemies** (lobbyists, mercenaries, disinfo bots, mandate bosses) drop **XP**, which levels up your weapons. They never drop Gratitude.
- **Good deeds** drop **Gratitude (✦)**: fixing civic hotspots such as notary queues, solar microgrids, rigged contracts, school labs and polluted streams. Each fix also turns the city greener, toward 100% Solarpunk.
- **Spending Gratitude:** healing, allies, laws (real proposals with links) or Mutirão. Liberating a 2nd district earns one free revive ("O povo te levanta").
- **The mandate:**
  - complete all 4 districts (NW/NE/SW/SE) and survive 3 telegraphed bosses;
  - bosses arrive by district progress after time floors (1:00 / 2:30 / 4:30), never within 45 s of each other;
  - each boss locks the arena for 15 s, with a countdown.

## Running locally

Node 22+:

```bash
npm install
npm run dev        # http://localhost:5173 (also on your LAN via --host)
npm run build      # typecheck + production build into dist/
npm run preview    # serve dist/
```

URL flags:
- `?mute=1` starts silent, and also turns analytics off.
- Dev builds expose the Phaser game as `window.__game` for debugging and the playtest bot.

## Codebase map

```
index.html                 Meta/OG tags (%SITE_URL% is filled in at build time by vite.config.ts)
vite.config.ts             SITE_URL plugin, hashed bundles in /build, manual chunks (phaser, react)
public/
  _headers                 Cloudflare static-asset cache rules (/build immutable, /assets 1 day)
  assets/                  Unhashed art: sprites, tiles, portraits, icons, og-card.jpg, hero-keyart.jpg
src/
  main.tsx                 React root, viewport-height sync, analytics init
  App.tsx                  Screen state (title / run / modals) and the bridge to the game bus
  game/
    createGame.ts          Phaser config and boot (window.__game in dev only)
    eventBus.ts            Typed gameBus: hud:*, modal:*, run:* (scene → UI) and cmd:* (UI → scene)
    hudStore.ts            useSyncExternalStore HUD store, so React re-renders only what changed
    types.ts               Shared types: HudSnapshot, RunSummary, StartRunConfig, …
    assetManifest.ts       TEXTURE_KEYS for every sprite
    scenes/
      BootScene.ts         Loads art, generates procedural fallback textures
      ArenaScene.ts        Run state and lifecycle (start, update loop, bus commands); map art loading
    arena/
      shared.ts            Tuning constants and entity types shared by the scene and its systems
      mapArt.ts            Clones Map 1 animations onto a map's own sheets
      systems/             Behaviour, one class per concern, each holding a reference to the scene:
                           World, Progression (cards/laws/chests), Fx, Mandate (hotspots, districts,
                           threat, overtime), Boss, Enemy, Weapon, Projectile, Pickup, Player, Hud,
                           Hazard (Map 2 flood tide), Fire (Map 3 wildfire, camps, planes, forest meter)
  components/              React UI: TitleScreen, GameHud, ChoiceModal (level-up/laws), CivicHubModal,
                           PauseModal, GameOverModal, HowToPlayModal, the title's LoadoutSheet and
                           DailyChallengeModal, plus shared ComicModal, ComicSheet,
                           SettingsQuickButtons and GameIcons
  data/                    Game content as plain data: maps (the mandate ladder), weapons, laws, enemies,
                           barks (boss rosters), districts, civicProblems, allies, cosmetics,
                           metaUpgrades, dailyCities
  i18n/translations.ts     PT-BR (default) and EN strings, via tText()
  services/
    analytics.ts           Cookieless PostHog capture (memory-only id, off in dev/bot runs)
    audio.ts               Procedural Web Audio SFX and music
    haptics.ts             Vibration patterns
    leaderboard.ts         Pluggable adapter (localStorage now), per map
    runHistory.ts          "Meu histórico": local run log + D1 sync
    seed.ts                ?seed= replayable RNG (rand/randInt/randFloat)
    shareCard.ts           1080×1080 share-card PNG, Web Share / WhatsApp
    storage.ts             Persistent meta progress and settings
scripts/playtest/          Headless, muted Chrome bots (see below)
.github/workflows/         ci.yml (build + smoke); deploys run on Cloudflare Workers Builds
.claude/skills/            Vendored Phaser agent skills (phaser-core, phaser-arcade-physics)
docs/                      ROADMAP.md and audits/
```

**Where to change things:**
- Tuning lives in `src/data/*` (content) and `src/game/arena/shared.ts`: boss pacing, arena lock, boss chest, threat clock.
- **A new map** is a `MapDef` in `src/data/maps.ts`: districts, deeds, bosses, threat multiplier, art skin, hazard, victory line. Art files go in `public/assets/maps/<map>/`; list each landed file in that map's `*_ART_READY` array, and anything missing falls back to tinted Map 1 art.
- Gameplay randomness must use `rand()` / `randInt()` / `randFloat()` from `services/seed.ts`, never `Math.random`, so `?seed=` runs stay replayable.
- New UI text goes in `src/i18n/translations.ts` in both languages.
- The scene and React talk only through `gameBus`. Add new events to `EventMap` in `eventBus.ts`.

## Playtest bots

These need `npm run dev` running and `google-chrome`. They always run headless with `--mute-audio` and `?mute=1`.

```bash
scripts/playtest/run.sh kite 480     # modes: bot | kite (strafes bosses) | idle (never moves)
scripts/playtest/smoke.sh            # CI gate: kite run must reach 0:30 of game time with zero console errors
SEED=1 scripts/playtest/run.sh bot   # replayable: same spawns, drops and card offers (?seed=1)
MAP=river scripts/playtest/run.sh bot  # play a specific map (dev-only ?map=goiania|river|fire, ignores unlocks)
```

**Refactor baselines:** before changing gameplay code, record `SEED=1` and `SEED=2` runs of bot, kite and idle, then compare each change against them. Seeded runs are still real-time, so expect small drift; look for changed district times, victory time and errors, not exact scores.

Logs and screenshots go to `playtest-out/` (gitignored). `<mode>_log.json` includes a boss and lock timeline (`bossEvents`).

## CI and deploy

- **`ci.yml`** runs on every PR and every push to `main`: `npm ci`, typecheck and build, then the headless smoke run. Playtest output is uploaded as an artifact.
- **Deploys** run on **Cloudflare Workers Builds**, connected to this GitHub repo:
  - every push to `main` builds with `npm run build` and deploys with `npx wrangler deploy`, using `wrangler.jsonc`: static assets from `dist/` with a single-page-app fallback, plus a small Worker (`worker/index.ts`) that only handles `/api/*`. Without that file, `wrangler deploy` fails because it doesn't know what to upload;
  - run history (`/api/runs`) is stored in the D1 database `solarpunk-runs` (binding `DB`). The Worker creates its table on first use, so no migration step is needed. PR preview builds share the same database;
  - test the Worker and API locally with `npm run build && npx wrangler dev --local`. That uses a local D1 copy, and the vite dev server has no API, so sync is off there;
  - the live URL is `https://brasil-solarpunk-2030.gabrielr47.workers.dev` until a custom domain is added.

### Cloudflare settings (Workers & Pages → `brasil-solarpunk-2030` → Settings → Build)

- **Build variables** (all optional, baked in at build time):
  - `SITE_URL`: the public origin used in `og:image` / `og:url`, so WhatsApp previews work. It defaults to `https://jogo.gabriel-rodrigues.com`. **Set it to the workers.dev URL until that domain is live**, or the previews will point at a domain that doesn't exist yet.
  - `VITE_POSTHOG_KEY`: a PostHog project API key, which turns analytics on. Without it, the deployed game sends nothing.
  - `VITE_POSTHOG_HOST`: only for EU cloud projects (`https://eu.i.posthog.com`).
- **Custom domain:** **Settings → Domains & Routes → Add → Custom domain** → `jogo.gabriel-rodrigues.com`. If the zone is on Cloudflare DNS, the record and certificate are created for you. Then remove the `SITE_URL` override, or set it to the new domain.
- **Check after deploying:** the game loads, and a pasted link shows the preview card in WhatsApp (or check it with the Facebook Sharing Debugger).

## Privacy

Analytics are cookieless:
- the visitor id lives in memory only, so a reload counts as a new visitor;
- there are no person profiles, and analytics stores nothing on the device (posthog-js runs with in-memory persistence);
- only gameplay events are sent (for example `run_start`, `district_done`, `boss_spawn`, `death`, `arsenal`, `hint`, `feedback`, `share_click`, `proposal_open`), plus crash reports for uncaught errors. The optional feedback text asks players not to include personal data;
- autocapture, pageviews, session replay and surveys are disabled in code, whatever the PostHog dashboard says;
- the SDK is lazy-loaded only when `VITE_POSTHOG_KEY` is set at build time, and never in dev or `?mute=1` bot runs;
- one-time hints remember what you've seen in localStorage, on this device only, and that is never sent anywhere;
- **run history** ("Meu histórico") is saved in localStorage and synced to D1 under a random 128-bit player key. The server stores only a SHA-256 of that key and whitelisted game stats (score, time, %, laws, arsenal, cause of death), so no names and no personal data. The key doubles as the sync code that restores history on another device. Sync is off in dev and `?mute=1` bot runs.

The pause menu tells players this.

## Custom sprites

Every texture key is in `src/game/assetManifest.ts`. To use your own art, preload a key in `BootScene.ts`, for example `this.load.image(TEXTURE_KEYS.player, '/assets/gabriel.png')`. The procedural generator skips any key that already exists.
