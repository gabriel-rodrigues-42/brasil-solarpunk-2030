export type BarkSpeaker = 'alex' | 'boss';

export type Bark = {
  speaker: BarkSpeaker;
  name: string;
  text: string;
  ttl: number;
};

export const ALEX_BARKS = {
  reflect: [
    'Cadê a fonte disso?! Devolvido!',
    'Fake news aqui volta com recibo!',
    'Bateu no óculos, voltou pro remetente!',
    'Checagem em tempo real, bebê!',
  ],
  swapCombo: [
    'Troca de óculos tática!',
    'Três personalidades, zero paciência!',
    'Combo de meia-verdade!',
    'Mudou o estilo, dobrou o estrago!',
  ],
  bicker: [
    'Cool: “Sai da frente, óculos de biblioteca!”',
    'Wise: “Um pouco de método não rasga a costura, Cool.”',
    'Engenheiro: “Vocês brigam, eu construo a torre!”',
    'Cool: “Se o capacete amassar meu topete, vai ter CPI!”',
  ],
  meta: [
    'Ei, cuidado com o dedão no meu olho!',
    'Corta pro patrocinador que essa ficou boa!',
    'Anota esse clipe pro próximo vídeo do canal!',
    'Sem mão visível na câmera, combinado?!',
  ],
  propBreak: [
    'Olha o superfaturamento escondido aqui!',
    'Desmontando a gambiarra na mão!',
    'Mais frágil que orçamento de obra!',
    'Achado auditado não é roubado!',
  ],
  shieldBreak: [
    'Escudo de fake news rasgado!',
    'Sem filtro e sem blindagem agora!',
    'Desmascarado ao vivo!',
  ],
  heal: [
    'Ponto costurado, bora de novo!',
    'Linha reforçada, tô novo em folha!',
  ],
  dodge: [
    'Essa passou raspando na costura!',
    'Hoje eu não viro estatística!',
    'Esquiva nível brasileiro raiz!',
  ],
} as const;

export const BOSS_TAUNTS: Record<number, { start: string; mid: string; phase2: string }> = {
  1: {
    start: 'A inauguração nº 5 não vai atrasar por causa de uma meia!',
    mid: 'Mais um aditivo e eu compro esse viaduto inteiro!',
    phase2: 'Chega! Soltem as vigas e troquem a placa da obra!',
  },
  2: {
    start: 'Cadê sua senha em três vias com firma reconhecida?!',
    mid: 'O sistema caiu! Volte na próxima encarnação!',
    phase2: 'Aprovado o carimbo duplo com taxa de urgência!',
  },
  3: {
    start: 'Isso não é enchente, é piscina olímpica ao ar livre!',
    mid: 'O asfalto tá brilhando, o resto é detalhe!',
    phase2: 'A maré subiu e a verba já foi pros fogos!',
  },
  4: {
    start: 'Você não tem mindset de 4 da manhã pra me vencer!',
    mid: 'Corta pro Reels que isso vai virar publi!',
    phase2: 'Ativando modo viral! Chuva de bots e curtidas!',
  },
  5: {
    start: 'Aqui somos uma família… na escala seis por um!',
    mid: 'Hora extra não se paga, se agradece com bombom!',
    phase2: 'Liga a esteira no máximo! Sem descanso até segunda!',
  },
  6: {
    start: 'Criei uma comissão para arquivar a sua investigação!',
    mid: 'PDF escaneado de cabeça pra baixo é transparência!',
    phase2: 'Loop eterno ativado! Os ponteiros agora mandam aqui!',
  },
};

let pickIdx = 0;
export function pickBark(list: readonly string[]): string {
  const s = list[pickIdx % list.length];
  pickIdx++;
  return s;
}
