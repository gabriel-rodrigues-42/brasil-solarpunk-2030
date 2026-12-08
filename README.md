# Brasil Solarpunk 2030 — Gratidão & Reforma

A mobile-web-first top-down action-survival roguelite built with **Phaser 3 + TypeScript + Vite + React/Tailwind**, inspired by the open public-policy proposals at [gabriel-rodrigues.com](https://gabriel-rodrigues.com/).

## The Golden Rule

- **Enemies** (Lobbyists, Mercenaries, Disinfo Bots, Mega-Lobbyist Bosses) drop **XP** to upgrade your arcade weapons — **they do NOT drop Gratitude**.
- **Doing Good Actions** (fixing Civic Problem Hotspots on the map: digitizing notary queues, restoring solar microgrids, auditing rigged contracts, deploying Sistema Brasil school labs, cleaning urban streams) drops **Gratitude (✦)** and visually transforms the city toward **100% Solarpunk Brazil** in real time.
- Spend **Gratitude (✦)** anytime during a run to buy **Life + Public Trust Shield**, hire **Support Allies / Bodyguards**, and **Pass Real Laws** from `gabriel-rodrigues.com`.

## Stack

- **Game Engine:** Phaser 3 (WebGL/Canvas 2D, Arcade Physics, procedural pixel/vector textures, <500 KB total gzipped bundle for instant WhatsApp/Instagram mobile-web loading)
- **UI & Modals:** React 19 + TypeScript + Tailwind CSS v4
- **Audio:** Zero-dependency procedural Web Audio retro-solarpunk SFX (`src/services/audio.ts`)
- **Localization:** PT-BR default + instant EN toggle (`src/i18n/translations.ts`)
- **Leaderboard:** Pluggable `LeaderboardAdapter` (`src/services/leaderboard.ts`) using `localStorage` now, ready for Supabase or Cloudflare D1
- **Sharing:** Canvas-rendered 1080×1080 PNG Share Card + one-tap WhatsApp share (`src/services/shareCard.ts`)

## Running Locally

```bash
npm install
npm run dev
```

Build for production (static output in `dist/`, ready to host on a subpath/subdomain of `gabriel-rodrigues.com` or wrap with Capacitor for iOS/Android):

```bash
npm run build
npm run preview
```

## Replacing Procedural Art with Custom Sprites

All sprite texture keys are defined in `src/game/assetManifest.ts` (`TEXTURE_KEYS`). To drop in custom PNG sprite sheets later, preload any key in `src/game/scenes/BootScene.ts` (`this.load.image(TEXTURE_KEYS.player, '/assets/gabriel.png')`) — `generateProceduralTextures()` automatically skips any key that already exists.
