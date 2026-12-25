<p align="center">
  <img src="public/assets/posters/banner-readme-hero.jpg" alt="Brasil Solarpunk 2030 — Gratidão & Reforma" width="100%" />
</p>

<h1 align="center">Brasil Solarpunk 2030 — Gratidão & Reforma</h1>

<p align="center">
  <strong>A 2-Act Brazilian Solarpunk action-RPG &amp; roguelite built with Phaser 3, React 19, TypeScript, Vite 6, Tailwind v4, and Cloudflare Workers.</strong><br/>
  Inspired by the open public-policy proposals at <a href="https://gabriel-rodrigues.com/">gabriel-rodrigues.com</a>.
</p>

<p align="center">
  <a href="https://brasil-solarpunk-2030.gabrielr47.workers.dev"><strong>▶ Play Live (Web &amp; Mobile)</strong></a>
  &nbsp;•&nbsp;
  <a href="https://github.com/gabriel-rodrigues-42/brasil-solarpunk-2030/releases"><strong>🎮 Download SteamOS / Linux AppImage</strong></a>
  &nbsp;•&nbsp;
  <a href="../../LICENSE"><strong>MIT License (Code)</strong></a>
  &nbsp;•&nbsp;
  <a href="../../LICENSE-ART.md"><strong>CC BY-NC-SA 4.0 (Art)</strong></a>
</p>

---

## What is Brasil Solarpunk 2030?

Transform Brazil across **8 iconic regional biomes** in a cohesive 2-Act loop:

- **Act I — 2.5D ARPG Expedition (4 Terraces):** Climb elevated civic terraces, clear lobbyist & disinfo ambushes, gather **Solar Shards**, craft & upgrade 4-slot **Hero Gear** (48 biome set pieces), pick Shrine Blessings, and defeat the Summit Lieutenant to unlock Act II.
- **Act II — Arena Roguelite Mandate:** Defend the city while solving real civic hotspots (notary queues, solar microgrids, rigged contracts, school labs, polluted rivers) to earn **Gratitude (✦)**. Spend Gratitude on allies (14), real public-policy laws (32), relics (16), and **Mutirão** — pushing the city to **100% Solarpunk** through 3 telegraphed Mandate Bosses.

### 8 Brazilian Biome Chapters

| # | Biome & Setting | Act I / Act II Signature | Procedural Groove |
|---|---|---|---|
| **1** | **Goiânia** — *Prefeitura & Cerrado Solar* | Ipê terraces, civic hotspots & solar microgrids | *Baião* |
| **2** | **Belém (Maré Alta)** — *Governo do Estado* | Tidal bridges, river floods & sponge drainage | *Carimbó* |
| **3** | **Amazônia (Serra do Fogo)** — *Força-Tarefa Federal* | Wildfire vents, fire-spread suppression & brigades | *Boi-Bumbá* |
| **4** | **Brasília** — *Congresso & Presidência* | Laser grids, caucus vote zones & reform showdown | *Marcha* |
| **5** | **Caatinga (Chapada do Sol)** — *Consórcio do Semiárido* | Sun-glare squalls, agrivoltaic pergolas & cisterns | *Xote* |
| **6** | **Pantanal (Corumbá das Águas)** — *Pacto das Águas* | Vitória-régia crossings, agro-plumes & biofilters | *Guarânia* |
| **7** | **Mata Atlântica (Porto Verde)** — *Autoridade Portuária* | Cargo-rail viaducts & zero-fare solar VLT trams | *Samba-Funk* |
| **8** | **Serra Geral (Cúpula 2030)** — *Grand Finale* | Highland frost gales, blackout jammers & clean grid | *Milonga Épica* |

---

## Play on SteamOS (Steam Deck / Lenovo Legion Go S)

Full controller navigation across every menu/modal, right-stick skill aiming, dual-rumble haptics, and Gamescope fullscreen support — **100% free, no Steam store purchase required**:

### 1-Command Auto-Installer (Desktop Mode → Konsole)

```bash
curl -fsSL https://brasil-solarpunk-2030.gabrielr47.workers.dev/install-steamos.sh | bash
```

This automatically downloads the standalone offline `Brasil-Solarpunk-2030-x86_64.AppImage`, installs the official Steam Library cover art & hero banner, and adds **Brasil Solarpunk 2030** to your Steam Library. Switch back to **Gaming Mode** and press Play!

### Controller Layout

| Input | Menus / Modals | Gameplay (Act I &amp; Act II) |
|---|---|---|
| **Left Stick / D-Pad** | Spatial menu navigation | Move Gabriel |
| **Right Stick** | Scroll modal content | Aim skills (Act I) |
| **A / RB** | Confirm (`A`) | Dash / Olé! Dodge |
| **X / RT** | Chapters / Reroll (`X`) | Skill 1 / Hire Ally |
| **Y** | — | Skill 2 / Pass Law |
| **B** | Back / Close | Skill 3 / Mutirão |
| **LB** | Previous Tab (`LB/RB`) | Solar Flask / Heal |
| **Start** | Play on Title Screen | Pause / Resume |

---

## Poster & Artwork Gallery

<table>
  <tr>
    <td width="45%" align="center">
      <img src="public/assets/posters/steamos-capsule-vertical.jpg" alt="SteamOS Vertical Box Art" width="260" /><br/>
      <sub><strong>SteamOS Vertical Cover</strong> (<code>600×900</code>)</sub>
    </td>
    <td width="55%" align="center">
      <img src="public/assets/posters/poster-social-vertical.jpg" alt="Brasil Solarpunk 2030 Theatrical Poster" width="320" /><br/>
      <sub><strong>Theatrical Promo Poster</strong> (<code>1080×1350</code>)</sub>
    </td>
  </tr>
  <tr>
    <td colspan="2" align="center">
      <img src="public/assets/posters/steamos-library-hero.jpg" alt="SteamOS Library Hero Banner" width="100%" /><br/>
      <sub><strong>SteamOS Library Hero Banner</strong> (<code>1920×620</code>)</sub>
    </td>
  </tr>
</table>

---

## Running & Building Locally

This game lives at `games/brasil-solarpunk-2030/` inside the `galera-games` **pnpm** monorepo. Requires **Node.js 22.13+** and **pnpm 11.3.0** (standalone `npm ci` inside `games/brasil-solarpunk-2030/` is also kept reproducible via `package-lock.json`):

```bash
# From the monorepo root (recommended):
pnpm install
pnpm --filter brasil-solarpunk-2030 run dev      # http://localhost:5173 (LAN enabled via --host)
pnpm --filter brasil-solarpunk-2030 run build    # TypeScript check + production Vite bundle into dist/
pnpm --filter brasil-solarpunk-2030 run preview  # Preview dist/ locally

# Or standalone from games/brasil-solarpunk-2030/:
npm ci
npm run dev
npm run build
```

### Build the Standalone SteamOS / Linux `.AppImage`

```bash
npm --prefix games/brasil-solarpunk-2030/desktop ci
pnpm --filter brasil-solarpunk-2030 run desktop:build  # Outputs games/brasil-solarpunk-2030/desktop/release/Brasil-Solarpunk-2030-x86_64.AppImage
```

### Development

```bash
pnpm --filter brasil-solarpunk-2030 run lint          # ESLint (typescript-eslint type-aware rules, React Hooks, React Refresh)
pnpm --filter brasil-solarpunk-2030 run lint:fix      # ESLint with autofix
pnpm --filter brasil-solarpunk-2030 run format        # Prettier: rewrite files
pnpm --filter brasil-solarpunk-2030 run format:check  # Prettier: check only (CI)
pnpm --filter brasil-solarpunk-2030 run typecheck     # tsc for the game, worker/, tests/ and the tool configs
pnpm --filter brasil-solarpunk-2030 test              # Vitest unit tests (tests/**/*.test.ts, Node environment)
pnpm --filter brasil-solarpunk-2030 run test:watch    # Vitest in watch mode
```

Git hooks are managed by [lefthook](https://lefthook.dev) at the monorepo root (`../../lefthook.yml`) and are scoped so staging files in `games/brasil-solarpunk-2030/` runs Solarpunk's Prettier, ESLint, and typecheck independently:

- **pre-commit**: Prettier check + ESLint on staged Solarpunk files, and `typecheck` when TypeScript is staged.
- **pre-push**: workspace tests (`pnpm -r --if-present run test`).

Skip them once with `git commit --no-verify` or `LEFTHOOK=0 git push`. To hide the one-time Prettier reformat from `git blame`, run `git config blame.ignoreRevsFile .git-blame-ignore-revs`.

CI (`../../.github/workflows/ci.yml`) runs independently for Solarpunk (`quality`, `audit`, then `build-and-smoke`). SteamOS releases (`../../.github/workflows/release-steamos.yml`) are scoped to `solarpunk-v*` / `brasil-solarpunk-2030-v*` tags.

### Tests & Verification

```bash
# Unit tests: storage migration, daily challenge, seeded RNG, music composer, data invariants, worker validation…
pnpm --filter brasil-solarpunk-2030 test

# Headless Chrome playtest smoke gate (with dev server running on :5173)
pnpm --filter brasil-solarpunk-2030 run smoke
```

URL flags for development:
- `?mute=1` — silent mode + disables analytics.
- `?seed=1` — deterministic seeded run.
- `?map=<id>&cleared=goiania,river` — dev-only map & unlock preview (`window.__game` & `window.__soundEngine` exposed in dev).

---

## Architecture & Deploy

- **`src/game/`** — Phaser 3 scenes (`BootScene`, `ExpeditionScene`, `ArenaScene`), shared `CharacterMotor` & `SharedInputController`, pluggable `MapRegistry` / `MechanicRegistry` / `EffectEngine`.
- **`src/components/`** — React 19 Comic-Solarpunk HUD & modals synced via typed `gameBus` and `useSyncExternalStore`.
- **`src/services/`** — Procedural Web Audio lookahead synthesizer (`audio.ts`, 8 Brazilian regional grooves), dual-rumble `haptics.ts`, spatial `gamepadUi.ts`, and local/desktop profile storage.
- **`worker/index.ts`** — Cloudflare Worker serving static assets + D1-backed `/api/runs`, `/api/daily`, and `/api/world/*` (anonymous SHA-256 player keys, zero personal data).
- **`desktop/`** — Isolated Electron x64 AppImage wrapper for SteamOS & Linux desktops.

---

## License

This project uses a **dual license** so developers can freely learn from and reuse the code while protecting the original character likeness and art:

- **Source Code (`src/`, `worker/`, `desktop/`, `scripts/`, `migrations/`):** [MIT License](../../LICENSE)
- **Original Art, Posters & Character Likeness (`public/assets/`, `desktop/icon.png`):** [CC BY-NC-SA 4.0](../../LICENSE-ART.md)
