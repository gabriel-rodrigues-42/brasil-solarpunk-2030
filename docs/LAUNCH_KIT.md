# Launch kit: closed beta and legal review

This kit supports the "Then (after v5.9)" steps in `docs/ROADMAP.md`. Gabriel owns every step below; this file makes each one quick to do.

---

## 1. Before inviting anyone (about 10 minutes, Cloudflare and PostHog)

- [ ] **PostHog:** revoke the `phx_…` key, which is a *personal* API key and reached the public bundle. Go to **Settings → Personal API keys**.
- [ ] **PostHog:** copy the **Project API key** (`phc_…`) from **Project settings**. It's designed to be public.
- [ ] **Cloudflare → Workers → brasil-solarpunk-2030 → Settings → Builds → Variables:**
  - `VITE_POSTHOG_KEY` = the `phc_…` key;
  - `SITE_URL` = `https://solarpunk2030.gabriel-rodrigues.com`;
  - `VITE_POSTHOG_HOST` = `https://eu.i.posthog.com`, but **only** if the project is on PostHog EU.
- [ ] **Deployments → Retry build.** Then ask Claude to confirm that the live bundle contains `phc_` and the new `og:url`.
- [ ] **Smoke test on your phone:** play 1 run, open the pause menu, send feedback, and check that the events appear in PostHog → Activity within a minute.

## 2. Closed beta (about 20 players, 1–2 weeks)

### Invite message (WhatsApp / e-mail)

**PT:**
> Oi! Estou testando um jogo que fiz: **Brasil Solarpunk 2030**. Você é o prefeito-herói que conserta problemas reais da cidade enquanto lobistas tentam te parar. Roda no navegador do celular ou do computador, sem instalar nada e sem login:
> https://solarpunk2030.gabriel-rodrigues.com
> Joga 2–3 partidas quando puder e, no fim, toca em **"Dar feedback"** (no menu de pausa ou na tela final). Toda opinião ajuda, principalmente o que te irritou ou confundiu. Valeu! 💚

**EN:**
> Hi! I'm testing a game I made: **Brasil Solarpunk 2030**. You play a hero-mayor fixing real city problems while lobbyists try to stop you. It runs in the phone or desktop browser, with no install and no login:
> https://solarpunk2030.gabriel-rodrigues.com
> Play 2–3 runs when you can, then tap **"Give feedback"** (in the pause menu or on the end screen). Every opinion helps, especially whatever annoyed or confused you. Thanks! 💚

### Who to invite (mix)
- About 8 people who play phone games casually, about 6 who play PC games, and about 6 who don't play games at all.
- At least 5 on iPhone and 5 on Android.
- At least 3 who play in English.

### What testers should try (optional checklist to send to the keen ones)
1. Your first run on Map 1, with no help. Was it clear what to do in the first minute?
2. Pick your own upgrades for a while, then try "Auto from now on".
3. Clear Map 1. Did the rewards and the "Next map" button feel good?
4. Maps 2–4 if you get there: tide, fire, the Brasília vote.
5. Pause → Proposals & Deeds → read one proposal; equip a skin.

### What to measure (PostHog events the game already sends)

| Question | Events | Healthy target |
|---|---|---|
| Do people get past the first minute? | `run_start`, `death` (t, cause) | fewer than 30% of first runs die before 1:00 |
| Do they understand deeds? | `district_done`, `hint` | most first runs complete ≥ 1 district |
| Do they clear Map 1? | `map_clear` | ≥ 40% of players clear Map 1 within 3 runs |
| Do they come back for Map 2+? | `run_start` with `map` | ≥ 50% of Map 1 clearers start Map 2 |
| Is the vote map readable? | `zone_won`, `zone_flipped`, `reform_shelved` | flips happen, but `reform_shelved` is rare |
| Is auto-upgrade wanted? | choice-dialog clicks, plus `arsenal` | (decide whether cards should appear less often) |
| What hurts? | `feedback` (fun 1–5, issues, text) | average fun ≥ 3.5 |

After 1–2 weeks, ask Claude to read the funnels and the feedback and propose a balance and UX pass.

---

## 3. Legal review checklist (before the public launch)

Everything in the game that touches the real world, for a lawyer to review.

### People and identity
- **Gabriel Rodrigues** appears as the hero: his name, portraits and caricature, plus the credit "um jogo de Gabriel Rodrigues". Owned by the author; confirm the use of likeness in a political-satire context.
- **No other real person** is named or depicted. All 12 bosses are *roles* (satire of positions, not individuals):
  - Map 1: O Despachante-Mor, O Barão do Aditivo, O Cartel da Burocracia.
  - Map 2: O Rei do Aterro, O Coronel da Balsa, O Governador-Sombra.
  - Map 3: O Atravessador do Ouro, O Patrão do Fogo, O Barão do Mercúrio.
  - Map 4: O Relator Fantasma, O Rei do Centrão, O Dono do Lobby.
- ⚠️ **"Centrão"** is the common nickname of a real bloc of Brazilian parties. Confirm that "O Rei do Centrão", as satire of a role, is acceptable, or rename it (e.g. "O Rei do Balcão").
- **Tone guardrails** (ROADMAP and ART_BRIEFS): workers, Indigenous people, voters and public servants are never enemies; the villains are machinery, armed crime and lobby roles.

### Proposals and links
The 8 in-game laws link to real proposal pages on the author's site:

| Law | Link |
|---|---|
| Cartório Digital | `/projetos/cartorio-digital/` |
| Sistema Brasil (Linux & IA Fiscal) | `/projetos/sistema-brasil/` |
| Desafio Dumont (Veículo Modular) | `/projetos/desafio-dumont/` |
| Brasil Responde (Transparência) | `/projetos/brasil-responde/` |
| Cidade Esponja & Energia Limpa | `/projetos/cidade-esponja/` |
| Reindustrialização Verde | `/projetos/reindustrializacao/` |
| Moradia Que Vira Sua | `/projetos/moradia-que-vira-sua/` |
| Rua Boa (Sombra & Ipês) | `/projetos/rua-boa/` |

- Confirm that linking a game to the author's own policy proposals is fine under **electoral rules**. If Gabriel is or will be a candidate, check the rules on electoral advertising (propaganda eleitoral), the timing, and any required disclaimers.
- The in-game effects (+30% speed, etc.) are game mechanics, not policy claims. Consider a one-line disclaimer on the title screen or in How to Play.

### Places and architecture
- **Real cities:** Goiânia (Map 1), plus a rotating "city of the day" from a list of real Brazilian cities (`src/data/dailyCities.ts`). Maps 2–4 use fictional places (Maré Alta, Serra do Fogo) and Brasília.
- ⚠️ **Brasília buildings:** the art is "inspired by" the modernist capital (domes, twin towers) and briefed as *no exact replicas*. Niemeyer's works may carry architectural copyright and image rights, so confirm stylised depiction is fine.
- **Flags:** the Brazilian flag appears on Gabriel's jacket. No party flags or logos appear anywhere.

### Privacy (LGPD)
- No cookies, no login, no accounts. Analytics are anonymous PostHog events (cookieless); run history sits under a random code.
- ⚠️ **Free-text feedback** can contain personal data even though the field says not to enter any. Confirm the retention and processing basis, or strip e-mails and phone numbers before sending.
- The in-game privacy note (pause menu) describes all of this. Confirm that its wording is sufficient for the LGPD.

### Assets and code
- The art is AI-generated (Gemini 4 Neon) from written briefs (`docs/ART_BRIEFS.md`), and the music is procedural Web Audio code. No third-party samples, fonts or images beyond Google Fonts and the npm libraries in `package.json`.
- Confirm the licence and terms of use for the AI-generated art, and the licences of the dependencies (Phaser MIT, React MIT, etc.).

---

## 4. Public launch
- [ ] Legal review signed off; any renames or disclaimers shipped.
- [ ] Beta balance and UX pass shipped.
- [ ] Final check: custom domain, OG preview on WhatsApp, PostHog dashboard saved.
- [ ] Announce.
