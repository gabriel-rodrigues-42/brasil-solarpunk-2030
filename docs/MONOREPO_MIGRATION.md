# Monorepo Migration Notes (`galera-games`)

This document records the migration of `brasil-solarpunk-2030` from a single-package npm repository into the `galera-games` pnpm workspace monorepo.

## Directory Mapping

Tracked Solarpunk application files were moved with `git mv` (preserving file history) into `games/brasil-solarpunk-2030/`:

| Previous Path | New Path | Notes |
|---|---|---|
| `src/`, `public/`, `tests/`, `worker/`, `migrations/`, `scripts/` | `games/brasil-solarpunk-2030/<dir>/` | Moved via `git mv`; all relative imports unchanged |
| `desktop/{icon.png,main.cjs,package.json,package-lock.json,preload.cjs,updater.cjs}` | `games/brasil-solarpunk-2030/desktop/` | Isolated Electron npm project (excluded from `pnpm-workspace.yaml`) |
| `index.html`, `package.json`, `package-lock.json`, `tsconfig*.json`, `vite.config.ts`, `vitest.config.ts`, `eslint.config.js`, `wrangler.jsonc`, `.env.example`, `.prettierrc.json`, `.prettierignore`, `README.md` | `games/brasil-solarpunk-2030/` | Independent build, lint, format, test, and Worker config |
| `.github/`, `.claude/`, `.gitignore`, `.git-blame-ignore-revs`, `lefthook.yml`, `LICENSE`, `LICENSE-ART.md`, `docs/` | Retained at repo root | Updated for monorepo paths and scoped CI/hooks |

## Preserved Production Contracts

- **Web / Worker URLs:** `https://brasil-solarpunk-2030.gabrielr47.workers.dev` and `https://jogo.gabriel-rodrigues.com` unchanged.
- **Cloudflare Worker & D1:** `games/brasil-solarpunk-2030/wrangler.jsonc` keeps Worker name `brasil-solarpunk-2030`, D1 database `solarpunk-runs` (`2051077f-1c74-4d44-8b9a-7733522a5d81`), and relative `worker/index.ts`, `./dist`, and `migrations`.
- **Save IDs & Profile Storage:** Browser storage keys, desktop `appId` (`br.solarpunk2030.game`), `app://solarpunk` origin, `~/.local/share/brasil-solarpunk-2030`, and Steam shortcut identity (`Brasil Solarpunk 2030`) unchanged.
- **Standalone npm Reproducibility:** `games/brasil-solarpunk-2030/package-lock.json` and `games/brasil-solarpunk-2030/desktop/package-lock.json` are preserved with unchanged dependency trees so `npm ci` inside `games/brasil-solarpunk-2030/` or `games/brasil-solarpunk-2030/desktop/` remains reproducible if needed.

## Release Scoping & Multi-Game Safety

In a multi-game repository, GitHub's repo-wide `/releases/latest` endpoint points to whichever game released most recently. To prevent cross-game breakage or accidental downloads:

1. **Workflow trigger (`.github/workflows/release-steamos.yml`):**
   - Scoped to `solarpunk-v*` and `brasil-solarpunk-2030-v*` tags (no longer triggers on generic `v*`).
   - Validates the tag prefix in `workflow_dispatch` before building or publishing.
   - Builds from `games/brasil-solarpunk-2030/` and uploads `Brasil-Solarpunk-2030-x86_64.AppImage` + `SHA256SUMS.txt`.
2. **SteamOS Installer (`games/brasil-solarpunk-2030/public/install-steamos.sh`):**
   - Queries `/repos/<owner>/<repo>/releases?per_page=30` and filters strictly to non-draft, non-prerelease tags matching `solarpunk-v*`, `brasil-solarpunk-2030-v*`, or legacy `v*` that contain the exact asset `Brasil-Solarpunk-2030-x86_64.AppImage` on an official GitHub release host.
   - Picks the highest semver match, verifies ELF magic (`\x7fELF`), and verifies `SHA256SUMS.txt` when present.
   - Never uses a wildcard `*.AppImage` match; never downloads another game's release.
3. **Desktop Auto-Updater (`games/brasil-solarpunk-2030/desktop/updater.cjs`):**
   - Queries `/releases?per_page=30` instead of `/releases/latest`.
   - Removes the legacy wildcard `/(?:x86_64|amd64)\.AppImage$/i` fallback and requires exact `Brasil-Solarpunk-2030-x86_64.AppImage` + Solarpunk tag (`parseSolarpunkReleaseTag`).
   - Allows both `gabriel-rodrigues-42/brasil-solarpunk-2030` and future renamed `gabriel-rodrigues-42/galera-games` download paths while rejecting untrusted repos/hosts.

## Testing & Verification Commands

After running `pnpm install` at the monorepo root:

```bash
# Independent Solarpunk quality suite
pnpm --filter brasil-solarpunk-2030 run format:check
pnpm --filter brasil-solarpunk-2030 run lint
pnpm --filter brasil-solarpunk-2030 run typecheck
pnpm --filter brasil-solarpunk-2030 run test
pnpm --filter brasil-solarpunk-2030 run build

# Standalone npm check (optional, in Solarpunk directory)
(cd games/brasil-solarpunk-2030 && npm ci && npm test && npm run build)

# Desktop Electron build (isolated npm project)
npm --prefix games/brasil-solarpunk-2030/desktop ci
pnpm --filter brasil-solarpunk-2030 run desktop:build

# Headless Chrome playtest smoke (with dev server running on :5173)
pnpm --filter brasil-solarpunk-2030 run dev --port 5173 --strictPort &
pnpm --filter brasil-solarpunk-2030 run smoke

# Cloudflare Worker deploy (run from Solarpunk directory, never root)
(cd games/brasil-solarpunk-2030 && npx wrangler deploy)
```

## Risks & Follow-Ups

1. **Pre-migration installed AppImages (`<= v0.9.8`):** Older installed AppImages still query `/releases/latest` with a wildcard `*.AppImage` fallback. Until users upgrade to a release containing the updated `updater.cjs`, avoid publishing another game's Linux `x86_64.AppImage` as GitHub's repo-wide "Latest" release (`gh release create --latest=false` is recommended for non-Solarpunk releases in this repo while legacy clients exist).
2. **Legacy build output.** A root-level `dist/` or `desktop/release/` may still contain the last pre-migration build. The current artifacts are under `games/brasil-solarpunk-2030/`. New installs use the workspace lockfile.
3. **Remote rename.** The workspace name is local. Before renaming the repository on GitHub, check the Cloudflare project root, required checks and SSH remote. Update repository references in the installer, updater and package metadata as part of the cutover. Keep the existing web origins, including the proposal site's link at `https://solarpunk2030.gabriel-rodrigues.com/`. The installer and updater currently inspect the latest 30 releases.
4. **Alex.** The new CI workflow builds a workflow artifact. It does not publish a release or change the Solarpunk deployment.
5. **Cloudflare Wrangler / CI working directory:** `wrangler` commands (deploy, D1 migrations) must now run with working directory `games/brasil-solarpunk-2030` (or `-c games/brasil-solarpunk-2030/wrangler.jsonc`). Any Cloudflare Dashboard Git integration should set Root Directory to `games/brasil-solarpunk-2030`.
6. **Dual lockfile drift:** `pnpm-lock.yaml` at root is the monorepo source of truth, while `games/brasil-solarpunk-2030/package-lock.json` is retained for optional standalone `npm ci`. Whenever Solarpunk dependencies change, refresh both lockfiles (or drop `package-lock.json` once standalone npm support is no longer needed).
7. **CI branch protection checks:** `.github/workflows/ci.yml` is now path-filtered to Solarpunk and shared workspace files (`games/brasil-solarpunk-2030/**`, `packages/**`, root workspace files). If GitHub branch protection marks `quality` or `build-and-smoke` as required checks, PRs that only edit another game (e.g. `games/alex/**`) will skip `ci.yml` unless branch protection is adjusted or an always-run gate job is used.
