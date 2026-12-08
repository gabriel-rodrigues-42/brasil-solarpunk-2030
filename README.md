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
  _headers                 Cloudflare Pages cache rules (/build immutable, /assets 1 day)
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
      ArenaScene.ts        The whole run: player, weapons, enemies, bosses, hotspots, districts,
                           economy, arena lock, HUD snapshots (~3.4k lines; split it in v4.5)
  components/              React UI: TitleScreen, GameHud, ChoiceModal (level-up/laws), CivicHubModal,
                           PauseModal, GameOverModal, HowToPlayModal, plus shared ComicModal,
                           SettingsQuickButtons and GameIcons
  data/                    Game content as plain data: weapons, laws, enemies, barks (boss roster),
                           districts, civicProblems, allies, cosmetics, metaUpgrades, dailyCities
  i18n/translations.ts     PT-BR (default) and EN strings, via tText()
  services/
    analytics.ts           Cookieless PostHog capture (memory-only id, off in dev/bot runs)
    audio.ts               Procedural Web Audio SFX and music
    haptics.ts             Vibration patterns
    leaderboard.ts         Pluggable adapter (localStorage now)
    shareCard.ts           1080×1080 share-card PNG, Web Share / WhatsApp
    storage.ts             Persistent meta progress and settings
scripts/playtest/          Headless, muted Chrome bots (see below)
.github/workflows/         ci.yml (build + smoke), deploy.yml (Cloudflare Pages)
.claude/skills/            Vendored Phaser agent skills (phaser-core, phaser-arcade-physics)
docs/                      ROADMAP.md and audits/
```

**Where to change things:**
- Tuning lives in `src/data/*` (content) and the constants at the top of `ArenaScene.ts`: boss pacing, arena lock, boss chest.
- New UI text goes in `src/i18n/translations.ts` in both languages.
- The scene and React talk only through `gameBus`. Add new events to `EventMap` in `eventBus.ts`.

## Playtest bots

These need `npm run dev` running and `google-chrome`. They always run headless with `--mute-audio` and `?mute=1`.

```bash
scripts/playtest/run.sh kite 480     # modes: bot | kite (strafes bosses) | idle (never moves)
scripts/playtest/smoke.sh            # CI gate: kite run must reach 0:30 of game time with zero console errors
```

Logs and screenshots go to `playtest-out/` (gitignored). `<mode>_log.json` includes a boss and lock timeline (`bossEvents`).

## CI and deploy

- **`ci.yml`** runs on every PR and every push to `main`: `npm ci`, typecheck and build, then the headless smoke run. Playtest output is uploaded as an artifact.
- **`deploy.yml`** builds and deploys `dist/` to Cloudflare Pages:
  - production on every push to `main`;
  - a preview URL, commented on the PR, for each PR from this repo.
  - It skips cleanly until the Cloudflare secrets exist.

### Cloudflare Pages setup (one time)

1. **Create the Pages project.**
   1. In the Cloudflare dashboard, go to **Workers & Pages → Create → Pages → Upload assets** ("Direct Upload").
   2. Name it exactly **`brasil-solarpunk-2030`**.
   3. Upload any folder once (for example a local `npm run build` → `dist/`) to finish creating it. GitHub Actions does every deploy after that.
2. **Create an API token.**
   1. Go to **My Profile → API Tokens → Create Token → Custom token**.
   2. Permission: **Account → Cloudflare Pages → Edit**, scoped to your account.
   3. Copy the token.
3. **Find your account ID.** It's in the right sidebar of **Workers & Pages**, or in the dashboard URL.
4. **Add GitHub secrets.** In the repo, go to **Settings → Secrets and variables → Actions → New repository secret**:
   - `CLOUDFLARE_API_TOKEN`: the token from step 2;
   - `CLOUDFLARE_ACCOUNT_ID`: the ID from step 3.
5. **Add the custom domain.**
   1. In Pages, open `brasil-solarpunk-2030` → **Custom domains → Set up a custom domain** → `jogo.gabriel-rodrigues.com`.
   2. If `gabriel-rodrigues.com` is on Cloudflare DNS, the record is created for you.
   3. Otherwise, add this record at your DNS provider: **CNAME `jogo` → `brasil-solarpunk-2030.pages.dev`**.
   4. Wait for the certificate to go "Active". This usually takes minutes.
6. **Optional: set repo variables** under **Settings → Secrets and variables → Actions → Variables**:
   - `SITE_URL`: only if you use a different domain. It's baked into `og:image` / `og:url`, so WhatsApp previews work.
   - `POSTHOG_KEY`: a PostHog project API key, which turns analytics on.
     - Without it, the deployed game sends nothing.
     - EU cloud projects also need `VITE_POSTHOG_HOST=https://eu.i.posthog.com` added to the build env in `deploy.yml`.
7. **Deploy.** Re-run the latest **Deploy (Cloudflare Pages)** workflow on `main` (Actions tab), or push a commit. Then check:
   - `https://jogo.gabriel-rodrigues.com` loads;
   - a pasted link shows the preview card in WhatsApp (or check it with the Facebook Sharing Debugger).

## Privacy

Analytics are cookieless:
- the visitor id lives in memory only, so a reload counts as a new visitor;
- there are no person profiles, and analytics stores nothing on the device (posthog-js runs with in-memory persistence);
- only gameplay events are sent (for example `run_start`, `district_done`, `boss_spawn`, `death`, `map_clear`, `share_click`, `proposal_open`), plus crash reports for uncaught errors;
- autocapture, pageviews, session replay and surveys are disabled in code, whatever the PostHog dashboard says;
- the SDK is lazy-loaded only when `VITE_POSTHOG_KEY` is set at build time, and never in dev or `?mute=1` bot runs.

The pause menu tells players this.

## Custom sprites

Every texture key is in `src/game/assetManifest.ts`. To use your own art, preload a key in `BootScene.ts`, for example `this.load.image(TEXTURE_KEYS.player, '/assets/gabriel.png')`. The procedural generator skips any key that already exists.
