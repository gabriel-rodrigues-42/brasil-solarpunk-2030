export type Case = {
  title: string;
  boss: string;
  intro: string;
  excuse: string;
  clues: [string, string, string];
  question: string;
  answers: [string, string, string];
  roasts: [string, string, string];
  correct: number;
  verdict: string;
};

export const cases: Case[] = [
  {
    title: 'A Obra Infinita',
    boss: 'Doutor Tapume',
    intro:
      'Doze anos num viaduto de quatrocentos metros? Relaxa, o concreto nacional só seca em ano eleitoral e com placa nova!',
    excuse: '“O viaduto tá 98% pronto! Só faltou o concreto secar com calma… por doze anos.”',
    clues: [
      "Foto: dezessete cones cercam uma poça d'água onde só existe meia rampa de concreto.",
      'Contrato: quatro aditivos saltaram o custo de dezoito para noventa e quatro milhões.',
      'Recibo: a gráfica trocou a placa da obra quatro vezes, sempre antes de inaugurar.',
    ],
    question: 'Cadê o recibo? Como o Doutor Tapume lucra sem terminar o viaduto?',
    answers: [
      "Aluga a poça d'água para campeonatos de jet ski.",
      'Cobra aditivos e reinaugura placas mantendo a obra parada.',
      'Esqueceu de comprar cimento na primeira licitação.',
    ],
    roasts: [
      '“Jet ski?! Meu amigo, eu nem terminei a rampa! Olha o contrato dos aditivos!”',
      'DESMENTIDO! Quatro aditivos e quatro placas novas provam que o negócio é nunca terminar!',
      '“Esqueci nada! Quem esquece de cobrar aditivo milionário?”',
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
    excuse: '“A fila é longa porque prezamos pela segurança jurídica! O sistema caiu por acaso…”',
    clues: [
      'Documento: o formulário exige selo holográfico vendido apenas no guichê ao lado.',
      'Foto: a fila dá três voltas no quarteirão enquanto o sistema cai às duas da tarde.',
      'Planilha: a taxa de urgência custa o triplo e libera o papel em cinco minutos.',
    ],
    question: 'Cadê o recibo? Qual é o verdadeiro negócio do Tabelião Carimbão?',
    answers: [
      'Fabricar burocracia lenta para vender a taxa de urgência.',
      'Economizar tinta de carimbo fechando cedo toda tarde.',
      'Treinar cidadãos para maratonas de fila em pé.',
    ],
    roasts: [
      'DESMENTIDO! O sistema cai às duas, mas pagando o triplo sai em cinco minutos!',
      '“Tinta de carimbo eu tenho de sobra! Olha a planilha da taxa de urgência!”',
      '“Maratona de fila não dá lucro… o que dá lucro tá no recibo do guichê!”',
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
    excuse: '“Essa chuva foi fora da curva! Fizemos o maior plano de asfalto brilhante da história!”',
    clues: [
      'Foto: bueiros lacrados sob asfalto recém-pintado na véspera da chuva de verão.',
      'Contrato: a verba de drenagem foi toda desviada para um palco de fogos de artifício.',
      'Relatório: o alerta de enchente chegou três dias antes, mas ninguém abriu o anexo.',
    ],
    question: 'Cadê o recibo? Por que o bairro alagou com orçamento milionário?',
    answers: [
      'As nuvens ignoraram o decreto municipal de sol pleno.',
      'Faltou construir um píer turístico no centro da avenida.',
      'Torraram a drenagem em festa e taparam os bueiros com asfalto.',
    ],
    roasts: [
      '“Eu bem que assinei o decreto do sol… mas olha onde foi parar a verba de drenagem!”',
      '“Píer turístico fica pra reeleição! Releia o contrato dos fogos e a foto dos bueiros!”',
      'DESMENTIDO! Asfaltaram os bueiros e torraram a drenagem em palco de fogos!',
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
    excuse: '“Meu império veio de pura disciplina, banho gelado e zero mimimi! Arrasta pra cima!”',
    clues: [
      'Foto: a mansão dos stories tem etiqueta de diária por hora e carrão alugado.',
      'Contrato: uma agência paga verba de publi disfarçada de dica espontânea de sucesso.',
      'Recibo: o livro secreto de riqueza é um arquivo copiado de receitas de bolo.',
    ],
    question: 'Cadê o recibo? De onde vem a fortuna ostentada pelo Coach Pixinho?',
    answers: [
      'Da rotina matinal de banho gelado às quatro da manhã.',
      'De cenário alugado, publi oculta e curso vazio vendido caro.',
      'De uma fazenda secreta de bolos gourmet.',
    ],
    roasts: [
      '“Banho gelado só encolhe a meia! Olha a etiqueta da mansão e o contrato de publi!”',
      'DESMENTIDO! Mansão por hora, publi disfarçada e livro copiado de receita de bolo!',
      '“O bolo era só CTRL+C no PDF! Releia as três provas, campeão!”',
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
    excuse: '“Aqui ninguém trabalha demais — a gente só tem paixão por bater meta em família!”',
    clues: [
      'Planilha: horas extras somem magicamente no banco que só vence a favor da empresa.',
      'Documento: o manual premia quem faz turno dobrado com um bombom e um abraço.',
      'Mensagem: o RH cortou o ar-condicionado e chamou o calor de espírito empreendedor.',
    ],
    question: 'Cadê o recibo? Como o Barão do Ponto lucra sem contratar equipe?',
    answers: [
      'Instalando cafeteiras turbinadas que duplicam a semana.',
      'Dando dois dias extras de folga para descansar o relógio.',
      'Extraindo horas extras não pagas disfarçadas de cultura da firma.',
    ],
    roasts: [
      '“Café é cortesia só até acabar o pó! Olha a planilha do banco de horas!”',
      '“Dois dias de folga?! Que absurdo! Leia o manual do bombom e do abraço!”',
      'DESMENTIDO! Banco de horas que some e turno dobrado pago em bombom!',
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
    excuse: '“Total transparência! O relatório completo foi publicado conforme o regimento interno!”',
    clues: [
      'Documento: o parecer final veio num arquivo escaneado de cabeça pra baixo sem busca.',
      'Ata: toda sexta-feira a relatoria transfere o dossiê para um novo grupo de trabalho.',
      'Contrato: a consultoria do grupo pertence ao mesmo endereço de quem é investigado.',
    ],
    question: 'Cadê o recibo? Como o Ministro Protocolo escapa de qualquer resposta?',
    answers: [
      'Criar comissões circulares e esconder dados em arquivos ilegíveis.',
      'Perder a chave da sala de reuniões toda sexta-feira.',
      'Publicar tudo em fonte gigante no painel do plenário.',
    ],
    roasts: [
      'DESMENTIDO! Comissões em loop, consultoria no mesmo endereço e PDF de ponta-cabeça!',
      '“A chave tá no bolso, o que some toda sexta é o dossiê na ata!”',
      '“Fonte gigante? Só se for escaneada de cabeça pra baixo sem busca!”',
    ],
    correct: 0,
    verdict:
      'Ciclo quebrado. Transparência escondida em papelada confusa é só silêncio bem vestido, e agora o dossiê está aberto.',
  },
];
