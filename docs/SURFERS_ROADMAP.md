# Alex Surfers — Pesquisa Técnica, Arquitetura Dual-Mode e Roadmap de 6 Mapas

> **Projeto:** Galera Games — *Alex e as Meias-Verdades* (`games/alex`)
> **Branch:** `feat/alex-surfers-mode`
> **Objetivo:** Transformar a **Máquina de Aventuras** da Lavanderia do Alex em um hub **Dual-Mode** contínuo que oferece a campanha investigativa original (6 Casos) e o novo modo **Alex Surfers** — um endless runner 3D em perspectiva clássica de 3 faixas com coleta de novelos, acessórios de pista, arremessáveis destrutivos contra barricadas e progressão 100% compartilhada.

---

## 1. Pesquisa da Base Atual (`games/alex`)

A auditoria técnica da base em `main` revelou uma infraestrutura pronta para escalar sem adicionar dependências de risco:

| Módulo existente | Localização | Reaproveitamento no Alex Surfers |
|---|---|---|
| **Rig 3D do Alex** | `src/actors/Alex.tsx`, `src/actors/alexRig.ts` | Reutilizado integralmente no corredor 3D: malha tricotada, 5 skins de meia (`skins.ts`), 3 personas/óculos e animações elásticas de corrida, salto, rolamento e arremesso. |
| **Materiais PBR Toy-Diorama** | `src/world/materials.ts`, `src/world/textures.ts` | Texturas procedurais 512px (`stuccoWall`, `clayRoof`, `clayRoofBump`, `woodPlank`, `brickFacade`, `litWindow`, `dirtConcrete`, `wetCobble`, `brasiliaTravertine`) e `RoundedBoxGeometry` dão identidade artesanal consistente nos cenários e vagões. |
| **Iluminação IBL + Presets** | `src/effects/ChapterLighting.tsx` | PMREM studio IBL + presets dos capítulos 1, 3 e 6 reaproveitados diretamente para iluminação diurna, chuvosa e pôr do sol dos 3 mapas jogáveis. |
| **Áudio Procedural Web Audio** | `src/audio.ts` | Grooves brasileiros de 32 passos (`ch1`, `ch3`, `ch6`), SFX (`pick`, `dash`, `shatter`, `combo`, `ouch`, `win`, `switch`) e háptica (`vibrate`). |
| **Persistência Unificada** | `src/save.ts` | Chave `galera.alex.season1.v1` estendida de forma retrocompatível com `surfersBest`, `surfersDist` e `surfersUpgrades`, mantendo `yarn`, `skin`, `stars` e `persona` compartilhados. |
| **Card 4:5 Compartilhável** | `src/shareCard.ts` | Estendido com modo Surfers (`chapter = -3`) para gerar PNG 1080×1350 com distância, pontos, barricadas quebradas, skin equipada e deep-link `?mode=surfers`. |

### Decisão de Câmera e Ciclo de Vida 3D (Sem Regressão)
O jogo investigativo usa `<Stage>` com **câmera ortográfica isométrica** (`orthographic`) e física 2D/3D Rapier na arena fechada. Já o **Alex Surfers** exige **câmera perspectiva 3D clássica atrás do Alex** (`fov: 58`, profundidade até `150m`) e pista infinita de 3 faixas (`-1 | 0 | 1`).

Para garantir **zero regressão** na campanha e 60 FPS estáveis no mobile:
- `<Stage>` permanece intocado para Título, Lavanderia, 6 Casos, Maratona, Diário e Fliperama.
- `<SurfersStage>` monta seu próprio `<Canvas>` em perspectiva somente quando `g.panel === 'surfers' || g.panel === 'surfersPause' || g.panel === 'surfersOver'`, reaproveitando os mesmos caches de geometria, texturas PBR, PMREM IBL e rig `<Alex>`.
- A simulação do runner (`SurfersRun` em `src/surfers/surfersEngine.ts`) é **100% TypeScript puro e determinístico**, desacoplada do React e testável em Vitest a 60Hz fixos.

---

## 2. Integração Dual-Mode na Lavanderia

```mermaid
flowchart LR
    Hub["Lavanderia do Alex (Hub 3D)"] --> Machine["Máquina de Aventuras"]
    Hub --> Wardrobe["Guarda-Roupa (Skins + Upgrades)"]
    Machine --> Tab1["Aba 1: Investigação (6 Casos)"]
    Machine --> Tab2["Aba 2: Alex Surfers (3 Mapas)"]
    Tab1 --> Save["Save Compartilhado (Novelos, Skins, Estrelas)"]
    Tab2 --> Save
    Save --> Wardrobe
    Wardrobe --> Tab1
    Wardrobe --> Tab2
```

### Fluxo sem Atrito (Zero-Scroll em `390×660`)
1. **Máquina de Aventuras:** Exibe 2 abas compactas no topo — **Investigação (6)** e **Alex Surfers (3)**. Ambas cabem em `390×660` sem rolagem vertical.
2. **Acesso Imediato:** Todos os 3 mapas da Fase 1 estão liberados desde o primeiro acesso, com metas de distância, recordes individuais e link direto `?mode=surfers&map=1..3`.
3. **Economia Unificada:** Todo novelo coletado na pista (ou derrubado ao explodir barricadas) é depositado automaticamente no saldo único `save.yarn` ao fim da corrida e pode ser gasto no **Guarda-Roupa** em upgrades de Combate ou upgrades de Surfers (**Ímã +**, **Tábua +**, **Munição +**). Skins desbloqueadas por estrelas na Investigação equipam o Alex 3D também nas pistas do Surfers.

---

## 3. Core Loop do Alex Surfers

### Controles Universais
| Ação | Mobile / Touch | Teclado | Gamepad |
|---|---|---|---|
| **Trocar de faixa** | Deslizar `← / →` (ou botões opcionais) | `A / D` ou `← / →` | D-Pad / Analógico |
| **Pular / Subir em vagões** | Deslizar `↑` | `W`, `↑` ou `Espaço` | Botão `A / B` |
| **Rolar / Queda rápida** | Deslizar `↓` | `S` ou `↓` | D-Pad `↓` |
| **Arremessar (quebrar barricada)** | Botão dedicado **Arremessar** (polegar direito) | `J`, `F` ou `Enter` | Botão `X / RB` |
| **Pausar** | Botão Pause no topo | `Esc` ou `P` | Start / Menu |

### Arremessáveis, Barricadas e Acessórios de Pista
- **Arremessáveis (`Carimbos / Novelos Turbinados`):** Alex inicia cada corrida com `2 + nível(Munição +)` cargas e coleta recargas brilhantes na pista (até 9 cargas). Arremessar dispara um projétil rápido na faixa atual que **estilhaça barricadas destrutivas** (e barreiras baixas), garantindo **+120 pontos**, **+2 novelos** na hora, combo em sequência e impacto visual com fragmentos + camera shake.
- **Acessórios Temporários na Pista:**
  1. **Ímã de Novelos:** Atrai automaticamente todos os novelos das 3 faixas para o Alex (`8s` base, até `14s` com upgrade **Ímã +**).
  2. **Tábua de Passar (Hoverboard):** Alex surfa sobre uma tábua de passar flutuante; se bater em um obstáculo, a tábua **absorve a batida**, dispara onda de choque que limpa obstáculos à frente e dá `1.5s` de invencibilidade (`14s` base, até `22s` com upgrade **Tábua +**).
  3. **Mola de Meia (Super Salto + 2× Pontos):** Salto turbinado que permite subir direto no teto de vagões/ônibus e pular barricadas inteiras, dobrando o multiplicador de pontuação durante o efeito (`9s` base, até `13s` com upgrade **Ímã +**).

---

## 4. Roadmap Completo de 6 Mapas Brasileiros

| # | Mapa | Fase | Ambientação Visual & Iluminação | Veículos / Tetos Surfáveis | Obstáculo Aéreo (Rolar) | Barricada Destrutível (Arremessar) | Velocidade (m/s) |
|---|---|---|---|---|---|---|---|
| **01** | **Obra Infinita** *(Trilhos do Viaduto)* | **Fase 1 (Jogável Agora)** | Sol forte de meio-dia, viaduto de concreto, prédios de tijolinho e guindastes | Vagões de metrô/obra com rampa frontal | Pórtico *"INAUGURAÇÃO Nº 5"* | Cavalete de tijolos e cones zebrados | `16.5 → 29.0` |
| **02** | **Avenida Alagada** *(Veneza de Chinelo)* | **Fase 1 (Jogável Agora)** | Chuva estilizada, sobrados coloridos com janelas acesas e pista alagada reflexiva | Ônibus municipais e kombis na enchente | Varal de faixas e cabos baixos | Barricada de sacos de areia e boias | `17.5 → 30.5` |
| **03** | **Expresso Brasília 2030** | **Fase 1 (Jogável Agora)** | Pôr do sol dourado no Eixo Monumental, travertino, arcos modernistas e ipês-amarelos | Trens expressos do dossiê | Arco *"COMISSÃO EM LOOP"* | Muralha de pilhas de processos | `18.5 → 32.0` |
| **04** | **Corredor do Cartório Infinito** | **Fase 2 (Próximo Update)** | Iluminação fluorescente âmbar, arquivos infinitos e balcões de mogno | Carrinhos gigantes de protocolo | Cancela *"VOLTE AMANHÃ"* | Parede de pastas com selo vencido | `18.0 → 31.5` |
| **05** | **Passarela dos Influencers** | **Fase 2 (Próximo Update)** | Estúdio neon magenta/ciano, ring-lights e tapete vermelho | Dollies de câmera e caminhões de LED | Braço de microfone / faixa *"PUBLI"* | Barricada de tripés e caixas de unboxing | `19.0 → 33.0` |
| **06** | **Esteira da Escala 6×1** | **Fase 3 (Final da Temporada)** | Galpão industrial âmbar, engrenagens gigantes e vapor | Vagões de paletes em esteiras rápidas | Relógio de ponto suspenso | Empilhamento de caixas de hora extra | `20.0 → 34.5` |

### Próximos Passos Pós-Fase 1 (Fases 2 e 3)
- **Fase 2:** Mapas 04 e 05 + **Missões Diárias do Surfers** (ex.: *"Quebre 5 barricadas na Avenida Alagada"*) premiando novelos extras e skins temáticas.
- **Fase 3:** Mapa 06 + **Fuga do Chefe** (perseguidor temático atrás do Alex como o guarda clássico do Subway Surfers, trocando conforme o mapa: Doutor Tapume, Prefeita Garoa, Ministro Protocolo) + Modo Revezamento de Mapas (*Portal da Máquina de Lavar* a cada 1.000m).

---

## 5. Critérios de Qualidade e Verificação (Fase 1)

1. **Zero Regressão:** Todos os testes existentes de `games/brasil-solarpunk-2030` (228) e `games/alex` (57+) permanecem verdes.
2. **Testes Unitários do Surfers:** Cobertura completa de faixas, salto/teto de vagões, rolamento/queda rápida, coleta de novelos/acessórios, arremesso destruindo barricadas, proteção da Tábua de Passar, persistência compartilhada e card PNG.
3. **Zero-Scroll Mobile (`390×660`):** Ambas as abas da Máquina de Aventuras, ambas as abas de upgrades no Guarda-Roupa, Pausa e Fim de Corrida do Surfers validados no Playwright (`scrollHeight - clientHeight <= 2`).
4. **Entregáveis de Produção:** Build web limpa, build offline single-file (`Alex-e-as-Meias-Verdades.html`), deploy verificado ao vivo em `https://alex-e-as-meias-verdades.pages.dev` e merge limpo na `main`.
