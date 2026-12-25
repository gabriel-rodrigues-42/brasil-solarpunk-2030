# Galera Games (`galera-games`)

A **pnpm** monorepo hosting independent web, mobile, and SteamOS games plus shared packages and apps.

## Workspace Layout

```text
.
├── games/
│   ├── alex/                    # Alex e as Meias-Verdades (Three.js + React Three Fiber + Rapier)
│   └── brasil-solarpunk-2030/   # Brasil Solarpunk 2030 — Gratidão & Reforma (Phaser 3 + React 19 + Worker + SteamOS AppImage)
├── packages/                    # Shared libraries across games (optional / as added)
├── apps/                        # Companion apps or portals (optional / as added)
├── docs/                        # Shared documentation, audits, roadmap & migration notes
├── .claude/                     # Shared agent skills (e.g. Phaser 3)
├── .github/workflows/           # Independent per-game CI & scoped release workflows
├── pnpm-workspace.yaml          # Workspace globs: games/*, packages/*, apps/*
├── lefthook.yml                 # Scoped git hooks
├── LICENSE                      # MIT License (code)
└── LICENSE-ART.md               # CC BY-NC-SA 4.0 (Brasil Solarpunk 2030 art & likeness)
```

## Quick Start

Requires **Node.js 22.13+** and **pnpm 11.3.0**:

```bash
pnpm install
```

### Alex e as Meias-Verdades

Run `pnpm alex:dev` for the six-case campaign. Run `pnpm alex:offline` to build the web edition and an offline HTML copy with embedded fonts and voices. See [the controls and test guide](games/alex/README.md).

### Independent Game Commands (Brasil Solarpunk 2030)

```bash
# Development & production web build
pnpm --filter brasil-solarpunk-2030 run dev
pnpm --filter brasil-solarpunk-2030 run build
pnpm --filter brasil-solarpunk-2030 run preview

# Quality checks & tests
pnpm --filter brasil-solarpunk-2030 run format:check
pnpm --filter brasil-solarpunk-2030 run lint
pnpm --filter brasil-solarpunk-2030 run typecheck
pnpm --filter brasil-solarpunk-2030 run test

# Headless Chrome playtest smoke (requires dev server on :5173)
pnpm --filter brasil-solarpunk-2030 run smoke

# Standalone SteamOS / Linux AppImage (isolated Electron package)
npm --prefix games/brasil-solarpunk-2030/desktop ci
pnpm --filter brasil-solarpunk-2030 run desktop:build
```

Root convenience shortcuts are also available (`pnpm run solarpunk:dev`, `pnpm run solarpunk:build`, `pnpm run solarpunk:test`, etc.) alongside workspace-wide fan-out scripts (`pnpm build`, `pnpm test`, `pnpm typecheck`, `pnpm lint`, `pnpm format:check`).

For full gameplay, SteamOS installer, and architecture details for Brasil Solarpunk 2030, see [games/brasil-solarpunk-2030/README.md](games/brasil-solarpunk-2030/README.md).

## Releases

GitHub Releases are **scoped per game** so one game's release never triggers or overwrites another:

- **Brasil Solarpunk 2030 SteamOS AppImage:** tag with `solarpunk-v<semver>` (e.g. `solarpunk-v0.9.9`) or `brasil-solarpunk-2030-v<semver>`.
- Both `games/brasil-solarpunk-2030/public/install-steamos.sh` and `games/brasil-solarpunk-2030/desktop/updater.cjs` filter GitHub Releases strictly by Solarpunk tags (`solarpunk-v*`, `brasil-solarpunk-2030-v*`, or legacy `v*`) and exact asset filename (`Brasil-Solarpunk-2030-x86_64.AppImage`).

See [docs/MONOREPO_MIGRATION.md](docs/MONOREPO_MIGRATION.md) for migration notes, testing commands, and operational risks.

## License

- **Source Code:** [MIT License](LICENSE)
- **Brasil Solarpunk 2030 Art, Posters & Character Likeness:** [CC BY-NC-SA 4.0](LICENSE-ART.md)
