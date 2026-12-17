export type Lang = 'pt' | 'en';

export interface LocalizedText {
  pt: string;
  en: string;
}

export function tText(text: LocalizedText, lang: Lang): string {
  return text[lang];
}

export const UI_STRINGS = {
  title: {
    pt: 'BRASIL SOLARPUNK 2030',
    en: 'SOLARPUNK BRAZIL 2030',
  },
  titleMain: {
    pt: 'BRASIL SOLARPUNK',
    en: 'SOLARPUNK BRAZIL',
  },
  pitch: {
    pt: 'Resolva problemas reais. Enfrente o lobby. Floresça o Brasil!',
    en: 'Fix real problems. Face the lobby. Make Brazil bloom!',
  },
  subtitle: {
    pt: 'Gratidão & Reforma',
    en: 'Gratitude & Reform',
  },
  tagline: {
    pt: 'Resolva problemas reais, conquiste Gratidão, enfrente lobistas e mercenários e transforme o Brasil em um país Solarpunk.',
    en: 'Fix real civic problems, earn Gratitude, fight off lobbyists and mercenaries, and turn Brazil into a Solarpunk nation.',
  },
  play: {
    pt: 'JOGAR AGORA',
    en: 'PLAY NOW',
  },
  civicHub: {
    pt: 'Propostas e Feitos',
    en: 'Proposals & Deeds',
  },
  civicHubShort: {
    pt: 'Propostas',
    en: 'Proposals',
  },
  howToPlay: {
    pt: 'Como Jogar',
    en: 'How to Play',
  },
  history: {
    pt: 'Histórico',
    en: 'History',
  },
  loadout: {
    pt: 'Missão & Kit',
    en: 'Chapter & Kit',
  },
  done: {
    pt: 'Pronto',
    en: 'Done',
  },
  playNow: {
    pt: 'Jogar Agora',
    en: 'Play Now',
  },
  map: {
    pt: 'Mapa',
    en: 'Map',
  },
  previousMap: {
    pt: 'Mapa anterior',
    en: 'Previous map',
  },
  nextMap: {
    pt: 'Próximo mapa',
    en: 'Next map',
  },
  hardMandate: {
    pt: 'Mandato Difícil',
    en: 'Hard Mandate',
  },
  freeMandate: {
    pt: 'Mandato Livre (sem fim)',
    en: 'Free Mandate (endless)',
  },
  startingWeapon: {
    pt: 'Arma inicial',
    en: 'Starting weapon',
  },
  dailyShort: {
    pt: 'Desafio • 5m',
    en: 'Daily • 5m',
  },
  dailyChallenge: {
    pt: 'Desafio do Dia',
    en: 'Daily Challenge',
  },
  dailyUnplayed: {
    pt: 'Ainda não jogado hoje',
    en: 'Not played today',
  },
  dailyStart: {
    pt: 'Iniciar Desafio',
    en: 'Start Daily',
  },
  dailyPractice: {
    pt: 'Treinar',
    en: 'Practice',
  },
  dailyLeaderboard: {
    pt: 'Ranking',
    en: 'Leaderboard',
  },
  nextChallenge: {
    pt: 'Próximo desafio (00:00 BRT)',
    en: 'Next challenge (00:00 BRT)',
  },
  dailyFairPlay: {
    pt: 'Mesma base para todos: sem melhorias de Bairro nem Pactos. Só a 1ª partida conta no ranking; treinos ilimitados.',
    en: 'Same baseline for everyone: no neighborhood perks or pacts. Only your 1st run ranks; practice is unlimited.',
  },
  howToPlaySubtitle: {
    pt: 'Domine a economia da Gratidão e transforme o Brasil em 100% Solarpunk.',
    en: 'Master the Gratitude loop and transform Brazil into 100% Solarpunk.',
  },
  controlsTitle: {
    pt: 'Controles',
    en: 'Controls',
  },
  controlsMobile: {
    pt: 'Arraste o polegar para mover • Botões inferiores: Loja & Dash',
    en: 'Drag thumb to move • Bottom buttons: Shop & Dash',
  },
  controlsDesktop: {
    pt: 'WASD / Setas: Mover • Espaço: Dash • 1/2/3: Loja • Esc: Pausa',
    en: 'WASD / Arrows: Move • Space: Dash • 1/2/3: Shop • Esc: Pause',
  },
  howItWorksTitle: {
    pt: 'A Regra de Ouro',
    en: 'The Golden Rule',
  },
  howItWorks1: {
    pt: 'Inimigos dão XP para suas armas — mas NÃO dão Gratidão.',
    en: 'Enemies drop XP for your weapons — but NOT Gratitude.',
  },
  howItWorks2: {
    pt: 'Resolva Problemas Cívicos no mapa para gerar Gratidão (✦) e deixar a cidade Solarpunk.',
    en: 'Fix Civic Hotspots on the map to earn Gratitude (✦) and turn the city Solarpunk.',
  },
  howItWorks3: {
    pt: 'Gaste Gratidão a qualquer momento para comprar Vida, Guarda-Costas e aprovar Leis reais.',
    en: 'Spend Gratitude anytime to buy Life, Bodyguards, and pass real Laws.',
  },
  controlsHint: {
    pt: 'Celular: Arraste o polegar • PC: WASD / Setas + Espaço (Dash) + 1/2/3 (Loja)',
    en: 'Mobile: Drag thumb • PC: WASD / Arrows + Space (Dash) + 1/2/3 (Shop)',
  },
  solarpunkMeter: {
    pt: 'Brasil Solarpunk',
    en: 'Solarpunk Brazil',
  },
  gratitude: {
    pt: 'Gratidão',
    en: 'Gratitude',
  },
  lawsPassed: {
    pt: 'Leis',
    en: 'Laws',
  },
  score: {
    pt: 'Pontos',
    en: 'Score',
  },
  level: {
    pt: 'Nv.',
    en: 'Lv.',
  },
  dash: {
    pt: 'DASH',
    en: 'DASH',
  },
  shopHeal: {
    pt: 'Vida + Escudo',
    en: 'Life + Shield',
  },
  shopAlly: {
    pt: 'Apoio Popular',
    en: 'Hire Support',
  },
  shopLaw: {
    pt: 'Aprovar Lei',
    en: 'Pass Law',
  },
  levelUpTitle: {
    pt: 'NOVO NÍVEL DE COMBATE!',
    en: 'COMBAT LEVEL UP!',
  },
  levelUpSub: {
    pt: 'Escolha uma arma ou melhoria para enfrentar lobistas e mercenários.',
    en: 'Pick a weapon or upgrade to hold back lobbyists and mercenaries.',
  },
  passLawTitle: {
    pt: 'CONGRESSO ABERTO — APROVE UMA LEI',
    en: 'OPEN CONGRESS — PASS A LAW',
  },
  passLawSub: {
    pt: 'Cada lei transforma o Brasil em tempo real e liga a propostas abertas ou referências públicas reais.',
    en: 'Each law transforms Brazil in real time and links to open proposals or real public policy references.',
  },
  readProposal: {
    pt: 'Ler proposta real ↗',
    en: 'Read real proposal ↗',
  },
  newBadge: {
    pt: 'NOVA',
    en: 'NEW',
  },
  upgradeBadge: {
    pt: 'UPGRADE',
    en: 'UPGRADE',
  },
  privacyNote: {
    pt: 'Privacidade: sem cookies e sem login. Contamos só eventos anônimos (partidas, distritos, chefes) e relatórios de erro para equilibrar e consertar o jogo. Seu histórico e o ranking do Desafio do Dia usam apenas um código aleatório e apelidos gerados automaticamente, sem nomes digitados nem dados pessoais.',
    en: 'Privacy: no cookies, no login. We only count anonymous events (runs, districts, bosses) and error reports to balance and fix the game. Your run history and Daily Challenge leaderboard use only a random code and auto-generated nicknames, with no free-text names or personal data.',
  },
  paused: {
    pt: 'PAUSADO',
    en: 'PAUSED',
  },
  resume: {
    pt: 'Continuar',
    en: 'Resume',
  },
  restart: {
    pt: 'Reiniciar',
    en: 'Restart',
  },
  backToTitle: {
    pt: 'Voltar ao Início',
    en: 'Back to Title',
  },
  soundOn: {
    pt: 'Som: Ligado',
    en: 'Audio: On',
  },
  soundOff: {
    pt: 'Som: Mudo',
    en: 'Audio: Off',
  },
  activeWeapons: {
    pt: 'Armas Ativas',
    en: 'Active Weapons',
  },
  activeLaws: {
    pt: 'Leis Aprovadas',
    en: 'Passed Laws',
  },
  runOverTitle: {
    pt: 'A LUTA CONTINUA!',
    en: 'THE MISSION CONTINUES!',
  },
  solarpunkVictoryTitle: {
    pt: 'BRASIL 100% SOLARPUNK!',
    en: '100% SOLARPUNK BRAZIL!',
  },
  runOverSubtitle: {
    pt: 'Os mercenários te derrubaram — mas cada lei aprovada mostrou que outro Brasil é possível.',
    en: 'The mercenaries brought you down — yet every law passed proved a better Brazil is possible.',
  },
  solarpunkVictorySub: {
    pt: 'Você atingiu 100% Solarpunk nesta jornada! Continue sobrevivendo pelo recorde ou compartilhe seu impacto.',
    en: 'You reached 100% Solarpunk on this run! Keep surviving for a high score or share your impact.',
  },
  timeSurvived: {
    pt: 'Tempo',
    en: 'Time',
  },
  problemsFixed: {
    pt: 'Problemas Resolvidos',
    en: 'Problems Fixed',
  },
  enemiesDefeated: {
    pt: 'Inimigos Derrotados',
    en: 'Enemies Defeated',
  },
  gratitudeEarned: {
    pt: 'Gratidão Gerada',
    en: 'Gratitude Earned',
  },
  realDeeds: {
    pt: 'Boas Ações Reais',
    en: 'Real Good Deeds',
  },
  saveScoreTitle: {
    pt: 'Salvar no Ranking Local',
    en: 'Save to Local Leaderboard',
  },
  playerNamePlaceholder: {
    pt: 'Seu nome (ex: Gabriel - GO)',
    en: 'Your name (e.g. Gabriel - GO)',
  },
  saveScore: {
    pt: 'Salvar',
    en: 'Save',
  },
  savedScore: {
    pt: 'Salvo!',
    en: 'Saved!',
  },
  leaderboard: {
    pt: 'Ranking Local (Pronto p/ Global)',
    en: 'Local Leaderboard (Global-Ready)',
  },
  noScoresYet: {
    pt: 'Nenhum recorde ainda. Seja o primeiro!',
    en: 'No scores yet. Be the first!',
  },
  shareWhatsApp: {
    pt: 'Compartilhar no WhatsApp',
    en: 'Share on WhatsApp',
  },
  downloadCard: {
    pt: 'Baixar Card PNG',
    en: 'Download PNG Card',
  },
  playAgain: {
    pt: 'Jogar Novamente',
    en: 'Play Again',
  },
  civicHubTitle: {
    pt: 'Central Cívica — Ações Reais',
    en: 'Civic Hub — Real-World Action',
  },
  civicHubDesc: {
    pt: 'Explore as propostas abertas de gabriel-rodrigues.com e registre boas ações reais para desbloquear visuais Solarpunk (100% cosméticos, sem pay-to-win).',
    en: 'Explore open proposals from gabriel-rodrigues.com and log real-world good deeds to unlock Solarpunk cosmetics (100% cosmetic, zero pay-to-win).',
  },
  tabProposals: {
    pt: 'Propostas Reais',
    en: 'Real Proposals',
  },
  tabDeeds: {
    pt: 'Registrar Boa Ação',
    en: 'Log a Good Deed',
  },
  tabCosmetics: {
    pt: 'Visuais Solarpunk',
    en: 'Solarpunk Skins',
  },
  logDeedButton: {
    pt: 'Registrar Boa Ação (+1)',
    en: 'Log Good Deed (+1)',
  },
  deedLoggedToast: {
    pt: 'Boa ação registrada! Obrigado por melhorar o Brasil real.',
    en: 'Good deed logged! Thank you for making real Brazil better.',
  },
  markRead: {
    pt: 'Marcar como lida (+1 Ação)',
    en: 'Mark as read (+1 Deed)',
  },
  alreadyRead: {
    pt: 'Proposta lida ✓',
    en: 'Proposal read ✓',
  },
  equip: {
    pt: 'Equipar',
    en: 'Equip',
  },
  equipped: {
    pt: 'Equipado ✓',
    en: 'Equipped ✓',
  },
  lockedDeeds: {
    pt: 'Requer boas ações:',
    en: 'Requires good deeds:',
  },
  close: {
    pt: 'Fechar',
    en: 'Close',
  },
  bossIncoming: {
    pt: 'CHEFE NA ÁREA!',
    en: 'BOSS INCOMING!',
  },
  milestoneReached: {
    pt: 'FASE SOLARPUNK ATINGIDA!',
    en: 'SOLARPUNK TIER REACHED!',
  },
  fixingProblem: {
    pt: 'RESOLVENDO...',
    en: 'FIXING...',
  },
  problemSolved: {
    pt: 'PROBLEMA RESOLVIDO!',
    en: 'PROBLEM SOLVED!',
  },
  alliesCount: {
    pt: 'Apoio',
    en: 'Allies',
  },
  bestScore: {
    pt: 'Recorde',
    en: 'Best',
  },
  footerCredit: {
    pt: 'Inspirado nas propostas abertas de gabriel-rodrigues.com',
    en: 'Inspired by open public proposals at gabriel-rodrigues.com',
  },
  actOneLabel: {
    pt: 'Ato I • Expedição',
    en: 'Act I • Expedition',
  },
  actTwoLabel: {
    pt: 'Ato II • Mandato',
    en: 'Act II • Mandate',
  },
  playExpedition: {
    pt: 'INICIAR EXPEDIÇÃO',
    en: 'START EXPEDITION',
  },
  gearButton: {
    pt: 'Mochila',
    en: 'Gear',
  },
  unlockActTwoHint: {
    pt: 'Vença o Ato I deste mapa para liberar',
    en: 'Clear Act I on this map to unlock',
  },
  displaySettings: { pt: 'Tela e controles', en: 'Display & controls' },
  displayGameSize: { pt: 'Tamanho do jogo', en: 'Game size' },
  displayButtonSize: { pt: 'Tamanho dos botões', en: 'Button size' },
  displayButtonOpacity: { pt: 'Opacidade dos botões', en: 'Button opacity' },
  displayHand: { pt: 'Mão', en: 'Hand' },
  displayHandRight: { pt: 'Destro', en: 'Right-handed' },
  displayHandLeft: { pt: 'Canhoto', en: 'Left-handed' },
  displayReset: { pt: 'Padrão', en: 'Reset' },
  displayPeekHint: { pt: 'Solte para ver o menu', en: 'Release to see the menu' },
  menuTextSize: { pt: 'Texto dos menus (PC)', en: 'Menu text size (PC)' },
} as const;
