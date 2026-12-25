# Alex e as Meias-Verdades

Uma aventura em português brasileiro. Alex Cool, Wise e Engenheiro investigam seis casos fictícios numa cidade de tecido.

## Como jogar

Na raiz do repositório, rode `pnpm install --frozen-lockfile` e `pnpm alex:dev`. Abra o endereço do Vite em um navegador com WebGL 2 e WebAssembly. Para jogar offline, rode `pnpm alex:offline` e abra `games/alex/dist/Alex-e-as-Meias-Verdades.html` no navegador. A versão hospedada usa os arquivos de `dist` a partir de `index.html`.

Na lavanderia, aperte **E** para escolher um caso ou ande até um círculo para usar a estação indicada. O guarda-roupa troca acessórios e transforma novelos em melhorias permanentes. O mural guarda provas de casos concluídos. O fliperama tem seu próprio recorde de 30 segundos.

| Ação | Teclado | Controle padrão |
| --- | --- | --- |
| Andar | WASD ou setas | Analógico esquerdo ou direcional |
| Interagir | E ou Enter | A |
| Saltar | Espaço | B |
| Atacar o alvo mais próximo | Segure J | Segure X |
| Trocar de personagem | 1, 2, 3 ou Q | Y ou LB |
| Usar poder carregado | R | RB |
| Pausar ou voltar | Esc | Menu ou B nos menus |

No celular, arraste o controle esquerdo e toque nos ícones. Cool usa um golpe de perto. Wise investiga e reflete tiros ao disparar. Engenheiro deixa uma torre no chão e resolve reparos. Saia das áreas vermelhas antes do impacto.

## Temporada 1

Cada caso usa uma arena, três rodadas de investigação e um chefe. Derrote os guardas e leve o personagem indicado até o marcador. A segunda pista exige um conserto. Depois da terceira, compare as provas e descubra como derrubar o escudo do chefe.

| Caso | Reparo | Perigo |
| --- | --- | --- |
| A Obra Infinita | Equilibrar as vigas da ponte | Carga suspensa |
| O Cartório do Apocalipse | Ordenar carimbos | Carimbo gigante |
| Chuva de Promessas | Ligar tubulações | Enxurrada |
| A República dos Influencers | Desligar a rede de robôs | Câmeras |
| O Império da Escala 6×1 | Reorganizar turnos | Esteiras |
| Brasília em Loop | Sincronizar relógios | Ponteiros |

Uma estrela por vencer, outra por juntar pelo menos nove novelos e outra por acertar a conclusão de primeira. O jogo salva localmente o melhor resultado, os novelos de casos concluídos, as melhorias, a última personalidade, o som, o recorde e o número do caso aberto. Ao reabrir um caso, a tentativa começa do início. O navegador pode isolar dados por endereço ou por arquivo. Sem armazenamento disponível, o progresso vale apenas para a sessão.

## Desenvolvimento

- `pnpm alex:test` executa testes do motor, controles, cenários e lógica dos reparos. A simulação percorre os seis casos e usa o evento de conclusão dos reparos. Os testes de cada quebra-cabeça verificam as soluções separadamente.
- `pnpm alex:build` verifica os tipos e empacota o jogo. `pnpm alex:preview` abre o servidor local do build.
- A simulação de `src/engine.ts` usa Rapier em passos de 1/60 s. O React Three Fiber desenha os cenários e os personagens. A física permanece no plano do chão. A animação de salto dá esquiva temporária.
- As vozes locais de Cool e Wise foram sintetizadas com Piper Cadu e Kokoro Santa via G-Studio. O jogo inclui MP3 e mede a amplitude para animar a boca. Não exige conta, serviço de voz, vídeos do YouTube ou acesso ao estúdio. Verifique as condições de uso das vozes antes de uma distribuição comercial.
- Para homologação, jogue com controle físico e toque em aparelhos reais. Verifique sobreposições da interface, leitura das pistas, resposta dos saltos, sincronização de voz, desempenho e retomada após pausa. Os testes automatizados não medem esses aspectos em hardware móvel.
