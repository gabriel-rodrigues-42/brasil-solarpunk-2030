export type Case = {
  title: string;
  boss: string;
  intro: string;
  clues: [string, string, string];
  question: string;
  answers: [string, string, string];
  correct: number;
  verdict: string;
};

export const cases: Case[] = [
  {
    title: 'A Obra Infinita',
    boss: 'Doutor Tapume',
    intro:
      'Doze anos num viaduto de quatrocentos metros? Relaxa, o concreto nacional só seca em ano eleitoral e com placa nova!',
    clues: [
      "Foto: dezessete cones cercam uma poça d'água onde só existe meia rampa de concreto.",
      'Contrato: quatro aditivos saltaram o custo de dezoito para noventa e quatro milhões.',
      'Recibo: a gráfica trocou a placa da obra quatro vezes, sempre antes de inaugurar.',
    ],
    question: 'Como o Doutor Tapume lucra sem nunca terminar o viaduto?',
    answers: [
      "Aluga a poça d'água para campeonatos de jet ski.",
      'Cobra aditivos e reinaugura placas mantendo a obra parada.',
      'Esqueceu de comprar cimento na primeira licitação.',
    ],
    correct: 1,
    verdict:
      'Escudo quebrado. Ninguém paga multa por obra atrasada, mas todo mundo ganha foto e aditivo por pedra fundamental.',
  },
  {
    title: 'O Cartório do Apocalipse',
    boss: 'Tabelião Carimbão',
    intro:
      'Pra provar que você está vivo, o cartório exige firma reconhecida em três vias e uma testemunha do século passado!',
    clues: [
      'Documento: o formulário exige selo holográfico vendido apenas no guichê ao lado.',
      'Foto: a fila dá três voltas no quarteirão enquanto o sistema cai às duas da tarde.',
      'Planilha: a taxa de urgência custa o triplo e libera o papel em cinco minutos.',
    ],
    question: 'Qual é o verdadeiro negócio do Tabelião Carimbão?',
    answers: [
      'Fabricar burocracia lenta para vender a taxa de urgência.',
      'Economizar tinta de carimbo fechando cedo toda tarde.',
      'Treinar cidadãos para maratonas de fila em pé.',
    ],
    correct: 0,
    verdict:
      'Caso encerrado. Quando a fila vira modelo de negócio, a lentidão nunca é acidente, ela é o produto principal.',
  },
  {
    title: 'Chuva de Promessas',
    boss: 'Prefeito Garoa',
    intro:
      'Prometeram metrô voador e piscinão solar, mas bastou garoar dez minutos pra avenida virar Veneza de chinelo!',
    clues: [
      'Foto: bueiros lacrados sob asfalto recém-pintado na véspera da chuva de verão.',
      'Contrato: a verba de drenagem foi toda desviada para um palco de fogos de artifício.',
      'Relatório: o alerta de enchente chegou três dias antes, mas ninguém abriu o anexo.',
    ],
    question: 'Por que o bairro alagou mesmo com orçamento milionário contra chuvas?',
    answers: [
      'As nuvens ignoraram o decreto municipal de sol pleno.',
      'Faltou construir um píer turístico no centro da avenida.',
      'Torraram a drenagem em festa e taparam os bueiros com asfalto.',
    ],
    correct: 2,
    verdict:
      'Verdade à tona. Asfalto maquiado rende manchete rápida, mas na primeira tempestade a água sempre entrega o recibo.',
  },
  {
    title: 'A República dos Influencers',
    boss: 'Coach Pixinho',
    intro:
      'Acordar às quatro da manhã e beber água morna resolve tudo? Só falta o curso de como vender curso sem entregar nada!',
    clues: [
      'Foto: a mansão dos stories tem etiqueta de diária por hora e carrão alugado.',
      'Contrato: uma agência paga verba de publi disfarçada de dica espontânea de sucesso.',
      'Recibo: o livro secreto de riqueza é um arquivo copiado de receitas de bolo.',
    ],
    question: 'De onde vem, de fato, a fortuna ostentada pelo Coach Pixinho?',
    answers: [
      'Da rotina matinal de banho gelado às quatro da manhã.',
      'De cenário alugado, publi oculta e curso vazio vendido caro.',
      'De uma fazenda secreta de bolos gourmet.',
    ],
    correct: 1,
    verdict:
      'Filtro desligado. O segredo do sucesso instantâneo era simples: alugar o brilho e cobrar ingresso pela ilusão.',
  },
  {
    title: 'O Império da Escala 6×1',
    boss: 'Barão do Ponto',
    intro:
      'Trabalhe seis dias, descanse meio domingo e chame isso de família! Só faltou cobrar aluguel da cadeira do escritório.',
    clues: [
      'Planilha: horas extras somem magicamente no banco que só vence a favor da empresa.',
      'Documento: o manual premia quem faz turno dobrado com um bombom e um abraço.',
      'Mensagem: o RH cortou o ar-condicionado e chamou o calor de espírito empreendedor.',
    ],
    question: 'Como o Barão do Ponto mantém o império lucrando sem contratar equipe?',
    answers: [
      'Instalando cafeteiras turbinadas que duplicam a semana.',
      'Dando dois dias extras de folga para descansar o relógio.',
      'Extraindo horas extras não pagas disfarçadas de cultura da firma.',
    ],
    correct: 2,
    verdict:
      'Cartão batido. Produtividade de verdade nasce de descanso e respeito, nunca de discurso motivacional sobre exaustão.',
  },
  {
    title: 'Brasília em Loop',
    boss: 'Ministro Protocolo',
    intro:
      'Criaram uma comissão pra investigar a comissão que arquivou a comissão anterior! Brasília inventou a máquina do tempo.',
    clues: [
      'Documento: o parecer final veio num arquivo escaneado de cabeça pra baixo sem busca.',
      'Ata: toda sexta-feira a relatoria transfere o dossiê para um novo grupo de trabalho.',
      'Contrato: a consultoria do grupo pertence ao mesmo endereço de quem é investigado.',
    ],
    question: 'Qual é a tática do Ministro Protocolo para escapar de qualquer resposta?',
    answers: [
      'Criar comissões circulares e esconder dados em arquivos ilegíveis.',
      'Perder a chave da sala de reuniões toda sexta-feira.',
      'Publicar tudo em fonte gigante no painel do plenário.',
    ],
    correct: 0,
    verdict:
      'Ciclo quebrado. Transparência escondida em papelada confusa é só silêncio bem vestido, e agora o dossiê está aberto.',
  },
];
