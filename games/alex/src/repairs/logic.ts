/* ==========================================================================
   Chapter 1: A Ponte de Papelão (Torque & Overhang Bridge Swap)
   ========================================================================== */

export interface BridgeBayDef {
  id: string;
  label: string;
  pos: number; // distance from fulcrum: -3, -2, -1, +1, +2, +3
  fixedWeight: number | null; // non-null if concrete rubble is bolted here
  maxWeight: number | null; // optional structural cap on overhang
}

export const BRIDGE_BAYS: readonly BridgeBayDef[] = [
  { id: 'E3', label: 'E3', pos: -3, fixedWeight: 3, maxWeight: null },
  { id: 'E2', label: 'E2', pos: -2, fixedWeight: null, maxWeight: null },
  { id: 'E1', label: 'E1', pos: -1, fixedWeight: null, maxWeight: null },
  { id: 'D1', label: 'D1', pos: 1, fixedWeight: 3, maxWeight: null },
  { id: 'D2', label: 'D2', pos: 2, fixedWeight: null, maxWeight: null },
  { id: 'D3', label: 'D3', pos: 3, fixedWeight: null, maxWeight: 2 },
] as const;

export const BRIDGE_MOVABLE_INDICES = [1, 2, 4, 5] as const;

export const BRIDGE_INITIAL_WEIGHTS: readonly number[] = [4, 2, 1, 3]; // weights at E2, E1, D2, D3
export const BRIDGE_TARGET_WEIGHTS: readonly number[] = [1, 4, 3, 2];

export type HintLevel = 0 | 1 | 2;

export interface RepairHint<T = undefined> {
  level: 1 | 2;
  title: string;
  message: string;
  stepsRemaining?: number;
  target?: T;
}

export interface BridgeSideTotals {
  left: number;
  right: number;
  torque: number;
}

export interface BridgeState {
  weights: number[]; // length 4, corresponding to E2, E1, D2, D3
  selectedSlot: number | null; // 0..3
  moves: number;
}

export function createBridgeState(): BridgeState {
  return {
    weights: [...BRIDGE_INITIAL_WEIGHTS],
    selectedSlot: null,
    moves: 0,
  };
}

export function getBridgeSlotWeight(weights: readonly number[], bayIndex: number): number {
  const bay = BRIDGE_BAYS[bayIndex];
  if (!bay) return 0;
  if (bay.fixedWeight !== null) return bay.fixedWeight;
  const movableIdx = BRIDGE_MOVABLE_INDICES.indexOf(
    bayIndex as (typeof BRIDGE_MOVABLE_INDICES)[number],
  );
  return movableIdx >= 0 ? (weights[movableIdx] ?? 0) : 0;
}

export function getBridgeTorque(weights: readonly number[]): number {
  let torque = 0;
  for (let i = 0; i < BRIDGE_BAYS.length; i++) {
    const bay = BRIDGE_BAYS[i]!;
    torque += bay.pos * getBridgeSlotWeight(weights, i);
  }
  return torque;
}

export function getBridgeSideTotals(weights: readonly number[]): BridgeSideTotals {
  let left = 0;
  let right = 0;
  for (let i = 0; i < BRIDGE_BAYS.length; i++) {
    const bay = BRIDGE_BAYS[i]!;
    const w = getBridgeSlotWeight(weights, i);
    if (bay.pos < 0) left += Math.abs(bay.pos) * w;
    else right += bay.pos * w;
  }
  return { left, right, torque: right - left };
}

export function isBridgeOverhangSafe(weights: readonly number[]): boolean {
  const d3Weight = weights[3] ?? 0;
  const maxD3 = BRIDGE_BAYS[5]!.maxWeight ?? Infinity;
  return d3Weight <= maxD3;
}

export function isBridgeSolved(weights: readonly number[]): boolean {
  return getBridgeTorque(weights) === 0 && isBridgeOverhangSafe(weights);
}

export function selectOrSwapBridgeSlot(state: BridgeState, slotIndex: number): BridgeState {
  if (slotIndex < 0 || slotIndex >= state.weights.length) return state;
  if (state.selectedSlot === null) {
    return { ...state, selectedSlot: slotIndex };
  }
  if (state.selectedSlot === slotIndex) {
    return { ...state, selectedSlot: null };
  }
  const nextWeights = [...state.weights];
  const a = nextWeights[state.selectedSlot]!;
  const b = nextWeights[slotIndex]!;
  nextWeights[state.selectedSlot] = b;
  nextWeights[slotIndex] = a;
  return {
    weights: nextWeights,
    selectedSlot: null,
    moves: state.moves + 1,
  };
}

export interface BridgeHintTarget {
  slots: number[];
}

function countMinSwapsToTarget(weights: readonly number[]): number {
  const cur = [...weights];
  let swaps = 0;
  for (let i = 0; i < cur.length; i++) {
    if (cur[i] !== BRIDGE_TARGET_WEIGHTS[i]) {
      const j = cur.indexOf(BRIDGE_TARGET_WEIGHTS[i]!, i + 1);
      if (j > i) {
        const tmp = cur[i]!;
        cur[i] = cur[j]!;
        cur[j] = tmp;
        swaps++;
      }
    }
  }
  return swaps;
}

export function getBridgeHint(
  state: BridgeState,
  level: 1 | 2,
): RepairHint<BridgeHintTarget> | null {
  if (isBridgeSolved(state.weights)) return null;

  const torque = getBridgeTorque(state.weights);
  const overhangSafe = isBridgeOverhangSafe(state.weights);
  const stepsRemaining = countMinSwapsToTarget(state.weights);

  if (level === 1) {
    let message: string;
    if (!overhangSafe) {
      message =
        'Comece aliviando a ponta D3 (+3): ela só aguenta até 2t, então troque a viga dela por uma de 1t ou 2t.';
    } else if (torque < 0) {
      message =
        'Lembre que força = peso × distância. O lado esquerdo puxa mais — traga uma viga menor para E2 (-2) ou maior para D2 (+2).';
    } else if (torque > 0) {
      message =
        'O lado direito puxa mais (força = peso × distância). Leve uma viga mais pesada para E1 (-1) ou aligeire D2/D3.';
    } else {
      message = 'Falta pouco! Ajuste as vigas mantendo D3 com no máximo 2t.';
    }
    return { level: 1, title: 'Pista da engenharia', message, stepsRemaining };
  }

  // Level 2: deterministic minimal next swap toward BRIDGE_TARGET_WEIGHTS
  const sel = state.selectedSlot;
  if (sel !== null) {
    const selBay = BRIDGE_BAYS[BRIDGE_MOVABLE_INDICES[sel]!]!;
    if (state.weights[sel] === BRIDGE_TARGET_WEIGHTS[sel]) {
      return {
        level: 2,
        title: 'Próximo passo',
        message: `O vão ${selBay.label} já está com a viga ideal (${state.weights[sel]}t). Clique em ${selBay.label} de novo para desmarcar.`,
        stepsRemaining,
        target: { slots: [sel] },
      };
    }
    const partnerIdx = state.weights.indexOf(BRIDGE_TARGET_WEIGHTS[sel]!);
    if (partnerIdx >= 0 && partnerIdx !== sel) {
      const partnerBay = BRIDGE_BAYS[BRIDGE_MOVABLE_INDICES[partnerIdx]!]!;
      return {
        level: 2,
        title: 'Próximo passo',
        message: `Agora clique em ${partnerBay.label} (${state.weights[partnerIdx]}t) para completar a troca com ${selBay.label}.`,
        stepsRemaining,
        target: { slots: [partnerIdx] },
      };
    }
  }

  for (let i = 0; i < state.weights.length; i++) {
    if (state.weights[i] !== BRIDGE_TARGET_WEIGHTS[i]) {
      const j = state.weights.indexOf(BRIDGE_TARGET_WEIGHTS[i]!);
      if (j >= 0 && j !== i) {
        const bayA = BRIDGE_BAYS[BRIDGE_MOVABLE_INDICES[i]!]!;
        const bayB = BRIDGE_BAYS[BRIDGE_MOVABLE_INDICES[j]!]!;
        return {
          level: 2,
          title: 'Próximo passo',
          message: `Troque ${bayA.label} (${state.weights[i]}t) com ${bayB.label} (${state.weights[j]}t). Faltam ${stepsRemaining} ${stepsRemaining === 1 ? 'troca' : 'trocas'}.`,
          stepsRemaining,
          target: { slots: [i, j] },
        };
      }
    }
  }

  return null;
}

/* ==========================================================================
   Chapter 2: Cartório 2ª Via Infinita (Bureaucratic Stamp Deduction)
   ========================================================================== */

export type StampId = 'taxa' | 'visto' | 'firma' | 'protocolo' | 'selo';

export interface StampDef {
  id: StampId;
  label: string;
  short: string;
  color: string;
}

export const NOTARY_STAMPS: readonly StampDef[] = [
  { id: 'protocolo', label: 'Protocolo', short: 'PROT.', color: '#2d6a9f' },
  { id: 'selo', label: 'Selo Verde', short: 'SELO', color: '#2c8a6b' },
  { id: 'taxa', label: 'Taxa Paga', short: 'TAXA', color: '#c48318' },
  { id: 'visto', label: 'Visto Chefe', short: 'VISTO', color: '#c94c3e' },
  { id: 'firma', label: 'Firma Rec.', short: 'FIRMA', color: '#7a4585' },
] as const;

export const NOTARY_SOLUTION: readonly StampId[] = [
  'taxa',
  'visto',
  'firma',
  'protocolo',
  'selo',
] as const;

export type RuleStatus = 'pending' | 'pass' | 'fail';

export interface NotaryRuleEval {
  id: string;
  text: string;
  status: RuleStatus;
}

export interface NotaryState {
  sequence: StampId[];
}

export function createNotaryState(): NotaryState {
  return { sequence: [] };
}

export function applyNotaryStamp(state: NotaryState, id: StampId): NotaryState {
  if (state.sequence.includes(id) || state.sequence.length >= NOTARY_STAMPS.length) {
    return state;
  }
  return { sequence: [...state.sequence, id] };
}

export function undoNotaryStamp(state: NotaryState): NotaryState {
  if (state.sequence.length === 0) return state;
  return { sequence: state.sequence.slice(0, -1) };
}

export function evaluateNotaryRules(sequence: readonly StampId[]): NotaryRuleEval[] {
  const pos = (id: StampId): number => sequence.indexOf(id);
  const full = sequence.length === NOTARY_STAMPS.length;

  const pTaxa = pos('taxa');
  const pVisto = pos('visto');
  const pFirma = pos('firma');
  const pProt = pos('protocolo');
  const pSelo = pos('selo');

  // Rule 1: TAXA vem antes do VISTO
  let r1: RuleStatus = 'pending';
  if (pTaxa !== -1 && pVisto !== -1) {
    r1 = pTaxa < pVisto ? 'pass' : 'fail';
  } else if (pVisto !== -1 && pTaxa === -1) {
    // VISTO já entrou sem TAXA antes dele
    r1 = 'fail';
  } else if (full) {
    r1 = 'fail';
  }

  // Rule 2: VISTO vem logo antes da FIRMA (e não pode ser o 1º)
  let r2: RuleStatus = 'pending';
  if (pVisto === 0) {
    r2 = 'fail';
  } else if (pVisto !== -1 && pFirma !== -1) {
    r2 = pFirma === pVisto + 1 ? 'pass' : 'fail';
  } else if (pFirma !== -1 && pVisto === -1) {
    // FIRMA já entrou antes do VISTO
    r2 = 'fail';
  } else if (pVisto !== -1 && (sequence.length > pVisto + 1 || pVisto === NOTARY_STAMPS.length - 1)) {
    // Another stamp already took the slot immediately after VISTO, or no slot remains
    r2 = 'fail';
  } else if (full) {
    r2 = 'fail';
  }

  // Rule 3: FIRMA vem logo antes do PROTOCOLO
  let r3: RuleStatus = 'pending';
  if (pFirma !== -1 && pProt !== -1) {
    r3 = pProt === pFirma + 1 ? 'pass' : 'fail';
  } else if (pProt !== -1 && pFirma === -1) {
    // PROTOCOLO já entrou antes da FIRMA
    r3 = 'fail';
  } else if (pFirma !== -1 && (sequence.length > pFirma + 1 || pFirma === NOTARY_STAMPS.length - 1)) {
    r3 = 'fail';
  } else if (full) {
    r3 = 'fail';
  }

  // Rule 4: SELO vem depois da TAXA, mas com pelo menos 1 carimbo no meio (para secar a tinta)
  let r4: RuleStatus = 'pending';
  if (pTaxa !== -1 && pSelo !== -1) {
    r4 = pSelo >= pTaxa + 2 ? 'pass' : 'fail';
  } else if (pSelo !== -1 && pTaxa === -1) {
    // SELO já entrou antes da TAXA
    r4 = 'fail';
  } else if (pTaxa !== -1 && pTaxa >= NOTARY_STAMPS.length - 2) {
    // Não cabe 1 carimbo de intervalo + SELO depois da TAXA
    r4 = 'fail';
  } else if (full) {
    r4 = 'fail';
  }

  return [
    { id: 'r1', text: 'TAXA deve ser carimbada antes do VISTO.', status: r1 },
    { id: 'r2', text: 'VISTO não pode ser o 1º e vem logo antes da FIRMA.', status: r2 },
    { id: 'r3', text: 'FIRMA vem colada logo antes do PROTOCOLO.', status: r3 },
    { id: 'r4', text: 'SELO vem depois da TAXA, mas sem encostar nela (1+ entre eles).', status: r4 },
  ];
}

export function isNotarySolved(sequence: readonly StampId[]): boolean {
  if (sequence.length !== NOTARY_STAMPS.length) return false;
  return evaluateNotaryRules(sequence).every((r) => r.status === 'pass');
}

export type NotaryHintTarget =
  | { action: 'undo' }
  | { action: 'stamp'; stampId: StampId };

export function getNotaryHint(
  state: NotaryState,
  level: 1 | 2,
): RepairHint<NotaryHintTarget> | null {
  if (isNotarySolved(state.sequence)) return null;

  let mismatchIdx = -1;
  for (let i = 0; i < state.sequence.length; i++) {
    if (state.sequence[i] !== NOTARY_SOLUTION[i]) {
      mismatchIdx = i;
      break;
    }
  }

  if (mismatchIdx !== -1) {
    const undosNeeded = state.sequence.length - mismatchIdx;
    const expected = NOTARY_STAMPS.find((s) => s.id === NOTARY_SOLUTION[mismatchIdx])!;
    const actual = NOTARY_STAMPS.find((s) => s.id === state.sequence[mismatchIdx])!;

    if (level === 1) {
      return {
        level: 1,
        title: 'Pista do cartório',
        message:
          'A ordem já saiu das normas do mural. Lembre que VISTO → FIRMA → PROTOCOLO formam um bloco colado, e quase todos dependem da TAXA antes.',
        stepsRemaining: undosNeeded + (NOTARY_SOLUTION.length - mismatchIdx),
      };
    }

    return {
      level: 2,
      title: 'Próximo passo',
      message: `Use Desfazer ${undosNeeded === 1 ? '1 vez' : `${undosNeeded} vezes`} para tirar ${actual.label}: o ${mismatchIdx + 1}º carimbo precisa ser ${expected.label}.`,
      stepsRemaining: undosNeeded + (NOTARY_SOLUTION.length - mismatchIdx),
      target: { action: 'undo' },
    };
  }

  const nextIdx = state.sequence.length;
  const nextId = NOTARY_SOLUTION[nextIdx]!;
  const nextStamp = NOTARY_STAMPS.find((s) => s.id === nextId)!;
  const stepsRemaining = NOTARY_SOLUTION.length - nextIdx;

  if (level === 1) {
    const clues: readonly string[] = [
      'Quem pode abrir o documento? VISTO, FIRMA, PROTOCOLO e SELO precisam de outro carimbo antes deles.',
      'SELO não pode encostar na TAXA (precisa de espaço para secar). Comece o trio colado agora!',
      'Confira a 2ª norma: quem precisa vir colado logo depois do VISTO?',
      'Confira a 3ª norma: quem vem colado logo depois da FIRMA?',
      'Só sobrou um carimbo para encerrar o requerimento com a tinta já seca!',
    ];
    return {
      level: 1,
      title: 'Pista do cartório',
      message: clues[nextIdx] ?? clues[0]!,
      stepsRemaining,
    };
  }

  return {
    level: 2,
    title: 'Próximo passo',
    message: `Aplique o carimbo ${nextStamp.label} no ${nextIdx + 1}º espaço.`,
    stepsRemaining,
    target: { action: 'stamp', stampId: nextId },
  };
}

/* ==========================================================================
   Chapter 3: Comportas da Enchente (3x4 Pipe Rotation Flow Network)
   ========================================================================== */

export type Dir = 'N' | 'E' | 'S' | 'W';
export type PipeKind = 'source' | 'drain' | 'block' | 'elbow' | 'straight' | 'tee';

export interface PipeCellDef {
  row: number;
  col: number;
  kind: PipeKind;
  rotatable: boolean;
  initialRot: number; // 0..3 clockwise 90deg steps
  label?: string;
}

export const FLOOD_ROWS = 3;
export const FLOOD_COLS = 4;

// Base openings at rotation 0:
// source: ['E']
// drain: ['E'] (rotated as needed by initialRot)
// elbow: ['N', 'E']
// straight: ['N', 'S']
// tee: ['N', 'E', 'S']
const BASE_OPENINGS: Record<PipeKind, readonly Dir[]> = {
  source: ['E'],
  drain: ['E'],
  block: [],
  elbow: ['N', 'E'],
  straight: ['N', 'S'],
  tee: ['N', 'E', 'S'],
};

const DIR_ORDER: readonly Dir[] = ['N', 'E', 'S', 'W'];
const OPPOSITE_DIR: Record<Dir, Dir> = { N: 'S', E: 'W', S: 'N', W: 'E' };
const DIR_DELTA: Record<Dir, readonly [number, number]> = {
  N: [-1, 0],
  E: [0, 1],
  S: [1, 0],
  W: [0, -1],
};

// Solved rotations:
// (0,0) source E (rot 0)
// (0,1) elbow W-S (rot 2)
// (0,2) elbow E-S (rot 1)
// (0,3) elbow S-W (rot 2)
// (1,0) block
// (1,1) tee N-E-S (rot 0)
// (1,2) elbow N-W (rot 3)
// (1,3) straight N-S (rot 0)
// (2,0) drain E (rot 0) -> Jardim de Chuva
// (2,1) elbow N-W (rot 3)
// (2,2) block
// (2,3) drain N (rot 3) -> Piscinão
export const FLOOD_BOARD: readonly PipeCellDef[] = [
  { row: 0, col: 0, kind: 'source', rotatable: false, initialRot: 0, label: 'Bueiro' },
  { row: 0, col: 1, kind: 'elbow', rotatable: true, initialRot: 2 }, // starts connected so water hits tee immediately
  { row: 0, col: 2, kind: 'elbow', rotatable: true, initialRot: 3 },
  { row: 0, col: 3, kind: 'elbow', rotatable: true, initialRot: 0 },

  { row: 1, col: 0, kind: 'block', rotatable: false, initialRot: 0, label: 'Asfalto' },
  { row: 1, col: 1, kind: 'tee', rotatable: true, initialRot: 2 }, // leaks into Asfalto at start!
  { row: 1, col: 2, kind: 'elbow', rotatable: true, initialRot: 1 },
  { row: 1, col: 3, kind: 'straight', rotatable: true, initialRot: 1 },

  { row: 2, col: 0, kind: 'drain', rotatable: false, initialRot: 0, label: 'Jardim' },
  { row: 2, col: 1, kind: 'elbow', rotatable: true, initialRot: 1 },
  { row: 2, col: 2, kind: 'block', rotatable: false, initialRot: 0, label: 'Obra' },
  { row: 2, col: 3, kind: 'drain', rotatable: false, initialRot: 3, label: 'Piscinão' },
] as const;

export interface FloodState {
  rotations: number[]; // length 12
  moves: number;
}

export function createFloodState(): FloodState {
  return {
    rotations: FLOOD_BOARD.map((c) => c.initialRot),
    moves: 0,
  };
}

export function getPipeOpenings(kind: PipeKind, rotation: number): Dir[] {
  const base = BASE_OPENINGS[kind];
  const r = ((rotation % 4) + 4) % 4;
  return base.map((d) => {
    const idx = DIR_ORDER.indexOf(d);
    return DIR_ORDER[(idx + r) % 4]!;
  });
}

export function rotateFloodCell(state: FloodState, index: number): FloodState {
  const cell = FLOOD_BOARD[index];
  if (!cell || !cell.rotatable) return state;
  const next = [...state.rotations];
  next[index] = ((next[index] ?? 0) + 1) % 4;
  return { rotations: next, moves: state.moves + 1 };
}

export interface FloodAnalysis {
  wet: boolean[]; // length 12
  leaks: { index: number; dir: Dir }[];
  drainsConnected: number;
  totalDrains: number;
  solved: boolean;
}

export function analyzeFlood(rotations: readonly number[]): FloodAnalysis {
  const wet = new Array<boolean>(FLOOD_BOARD.length).fill(false);
  const leaks: { index: number; dir: Dir }[] = [];
  const sourceIdx = FLOOD_BOARD.findIndex((c) => c.kind === 'source');

  const queue: number[] = [];
  if (sourceIdx >= 0) {
    wet[sourceIdx] = true;
    queue.push(sourceIdx);
  }

  while (queue.length > 0) {
    const idx = queue.shift()!;
    const cell = FLOOD_BOARD[idx]!;
    const openings = getPipeOpenings(cell.kind, rotations[idx] ?? 0);

    for (const dir of openings) {
      const [dr, dc] = DIR_DELTA[dir];
      const nr = cell.row + dr;
      const nc = cell.col + dc;

      if (nr < 0 || nr >= FLOOD_ROWS || nc < 0 || nc >= FLOOD_COLS) {
        leaks.push({ index: idx, dir });
        continue;
      }

      const nIdx = nr * FLOOD_COLS + nc;
      const neighbor = FLOOD_BOARD[nIdx]!;
      const neighborOpenings = getPipeOpenings(neighbor.kind, rotations[nIdx] ?? 0);

      if (neighborOpenings.includes(OPPOSITE_DIR[dir])) {
        if (!wet[nIdx]) {
          wet[nIdx] = true;
          queue.push(nIdx);
        }
      } else {
        leaks.push({ index: idx, dir });
      }
    }
  }

  let totalDrains = 0;
  let drainsConnected = 0;
  for (let i = 0; i < FLOOD_BOARD.length; i++) {
    if (FLOOD_BOARD[i]!.kind === 'drain') {
      totalDrains++;
      if (wet[i]) drainsConnected++;
    }
  }

  return {
    wet,
    leaks,
    drainsConnected,
    totalDrains,
    solved: drainsConnected === totalDrains && leaks.length === 0,
  };
}

export const FLOOD_TARGET_ROTATIONS: Readonly<Record<number, number>> = {
  1: 2, // (0,1) elbow S-W
  2: 1, // (0,2) elbow E-S
  3: 2, // (0,3) elbow S-W
  5: 0, // (1,1) tee N-E-S
  6: 3, // (1,2) elbow N-W
  7: 0, // (1,3) straight N-S (rot 0 or 2)
  9: 3, // (2,1) elbow N-W
};

// Ordered along water flow from Bueiro -> Jardim and -> Piscinão
export const FLOOD_FLOW_ORDER = [1, 5, 9, 6, 2, 3, 7] as const;

export function getFloodClicksNeeded(cellIndex: number, rotation: number): number {
  const target = FLOOD_TARGET_ROTATIONS[cellIndex];
  const cell = FLOOD_BOARD[cellIndex];
  if (target === undefined || !cell || !cell.rotatable) return 0;
  const cur = ((rotation % 4) + 4) % 4;
  if (cell.kind === 'straight') {
    return ((target - cur) % 2 + 2) % 2;
  }
  return ((target - cur) % 4 + 4) % 4;
}

export interface FloodHintTarget {
  cellIndex: number;
  clicks: number;
}

export function getFloodHint(
  state: FloodState,
  level: 1 | 2,
): RepairHint<FloodHintTarget> | null {
  const analysis = analyzeFlood(state.rotations);
  if (analysis.solved) return null;

  let totalClicks = 0;
  let nextIdx: number | null = null;
  let nextClicks = 0;

  for (const idx of FLOOD_FLOW_ORDER) {
    const c = getFloodClicksNeeded(idx, state.rotations[idx] ?? 0);
    totalClicks += c;
    if (c > 0 && nextIdx === null) {
      nextIdx = idx;
      nextClicks = c;
    }
  }

  if (nextIdx === null) return null;
  const cell = FLOOD_BOARD[nextIdx]!;

  if (level === 1) {
    let message: string;
    if (nextIdx === 1 || nextIdx === 5) {
      message =
        'Siga a água desde o Bueiro: desça pela 2ª coluna e use o cano em T para dividir a água sem bater no Asfalto.';
    } else if (nextIdx === 9) {
      message =
        'A derivação de baixo precisa levar água até o Jardim de Chuva (canto inferior esquerdo) sem bater na Obra.';
    } else {
      message =
        'Para alcançar o Piscinão sem bater na Obra, faça o arco pelo alto na parte direita do tabuleiro.';
    }
    return {
      level: 1,
      title: 'Pista hidráulica',
      message,
      stepsRemaining: totalClicks,
    };
  }

  return {
    level: 2,
    title: 'Próximo passo',
    message: `Gire o cano destacado (linha ${cell.row + 1}, coluna ${cell.col + 1}) ${nextClicks === 1 ? '1 vez' : `${nextClicks} vezes`}.`,
    stepsRemaining: totalClicks,
    target: { cellIndex: nextIdx, clicks: nextClicks },
  };
}

/* ==========================================================================
   Chapter 4: Rede dos Bots-Meia (7-Node Graph Lights-Out)
   ========================================================================== */

export interface BotNodeDef {
  id: number;
  handle: string;
  role: string;
  x: number; // SVG coords in 360x220 viewBox
  y: number;
}

export const BOTNET_NODES: readonly BotNodeDef[] = [
  { id: 0, handle: '@CoachGelo', role: 'Topo', x: 180, y: 34 },
  { id: 1, handle: '@CryptoMeia', role: 'Nordeste', x: 294, y: 74 },
  { id: 2, handle: '@TrendFalsa', role: 'Sudeste', x: 294, y: 158 },
  { id: 3, handle: '@BotTiaZap', role: 'Sul', x: 180, y: 196 },
  { id: 4, handle: '@PubliFake', role: 'Sudoeste', x: 66, y: 158 },
  { id: 5, handle: '@FuroFurado', role: 'Noroeste', x: 66, y: 74 },
  { id: 6, handle: '@HubCentral', role: 'Núcleo', x: 180, y: 115 },
] as const;

export const BOTNET_EDGES: readonly (readonly [number, number])[] = [
  [0, 1],
  [1, 2],
  [2, 3],
  [3, 4],
  [4, 5],
  [5, 0],
  [6, 0],
  [6, 1],
  [6, 2],
  [6, 4],
] as const;

export function getBotNeighbors(nodeId: number): number[] {
  const out = new Set<number>([nodeId]);
  for (const [a, b] of BOTNET_EDGES) {
    if (a === nodeId) out.add(b);
    if (b === nodeId) out.add(a);
  }
  return [...out].sort((a, b) => a - b);
}

// Active at start: nodes 1, 2, 3, 4, 6 -> exact minimum 3 moves: [1, 2, 6]
export const BOTNET_INITIAL_ACTIVE: readonly boolean[] = [
  false,
  true,
  true,
  true,
  true,
  false,
  true,
];

export interface BotnetState {
  active: boolean[];
  moves: number;
  history?: boolean[][];
}

export function createBotnetState(): BotnetState {
  return {
    active: [...BOTNET_INITIAL_ACTIVE],
    moves: 0,
    history: [],
  };
}

export function toggleBotNode(state: BotnetState, nodeId: number): BotnetState {
  if (nodeId < 0 || nodeId >= BOTNET_NODES.length) return state;
  const affected = getBotNeighbors(nodeId);
  const next = [...state.active];
  for (const idx of affected) {
    next[idx] = !next[idx];
  }
  return {
    active: next,
    moves: state.moves + 1,
    history: [...(state.history ?? []), [...state.active]],
  };
}

export function undoBotNode(state: BotnetState): BotnetState {
  const hist = state.history ?? [];
  if (hist.length === 0) return state;
  const prevActive = hist[hist.length - 1]!;
  return {
    active: [...prevActive],
    moves: Math.max(0, state.moves - 1),
    history: hist.slice(0, -1),
  };
}

export function isBotnetSolved(active: readonly boolean[]): boolean {
  return active.length === BOTNET_NODES.length && active.every((v) => !v);
}

const BOTNET_NEIGHBOR_MASKS: readonly number[] = BOTNET_NODES.map((n) =>
  getBotNeighbors(n.id).reduce((mask, idx) => mask | (1 << idx), 0),
);

/**
 * Exact deterministic shortest sequence of node toggles to clear all active bots.
 * Because GF(2) toggles commute and self-invert, every subset of the 7 nodes (128 total)
 * can be checked in <0.05ms, guaranteeing the optimal next move from any reachable state.
 */
export function solveBotnetMinPath(active: readonly boolean[]): number[] | null {
  if (active.length !== BOTNET_NODES.length) return null;
  let targetMask = 0;
  for (let i = 0; i < BOTNET_NODES.length; i++) {
    if (active[i]) targetMask |= 1 << i;
  }
  if (targetMask === 0) return [];

  let bestNodes: number[] | null = null;
  const totalSubsets = 1 << BOTNET_NODES.length;

  for (let subset = 1; subset < totalSubsets; subset++) {
    let xorMask = 0;
    const nodes: number[] = [];
    for (let i = 0; i < BOTNET_NODES.length; i++) {
      if ((subset & (1 << i)) !== 0) {
        xorMask ^= BOTNET_NEIGHBOR_MASKS[i]!;
        nodes.push(i);
      }
    }
    if (xorMask === targetMask) {
      if (
        bestNodes === null ||
        nodes.length < bestNodes.length ||
        (nodes.length === bestNodes.length &&
          nodes.join(',') < bestNodes.join(','))
      ) {
        bestNodes = nodes;
      }
    }
  }

  return bestNodes;
}

export interface BotnetHintTarget {
  nodeId: number;
}

export function getBotnetHint(
  state: BotnetState,
  level: 1 | 2,
): RepairHint<BotnetHintTarget> | null {
  if (isBotnetSolved(state.active)) return null;
  const path = solveBotnetMinPath(state.active);
  if (!path || path.length === 0) return null;

  if (level === 1) {
    const usesHub = path.includes(6);
    const hubTip = usesHub
      ? 'O servidor central #7 (@HubCentral) entra na solução mínima.'
      : 'Você não precisa mexer no #7 (@HubCentral) — foque apenas nos nós da borda.';
    const resetTip =
      path.length > 3 ? ' Se preferir, Recomeçar volta a apenas 3 pulsos do fim.' : '';
    return {
      level: 1,
      title: 'Pista da rede',
      message: `A ordem dos cliques não importa. Faltam no mínimo ${path.length} ${path.length === 1 ? 'pulso' : 'pulsos'}. ${hubTip}${resetTip}`,
      stepsRemaining: path.length,
    };
  }

  const nextId = path[0]!;
  const node = BOTNET_NODES[nextId]!;
  return {
    level: 2,
    title: 'Próximo passo',
    message: `Acione #${nextId + 1} ${node.handle}. Restam ${path.length} ${path.length === 1 ? 'pulso' : 'pulsos'} para limpar a rede.`,
    stepsRemaining: path.length,
    target: { nodeId: nextId },
  };
}

/* ==========================================================================
   Chapter 5: Fábrica na Escala 6x1 (Humane 4-Day Shift Roster CSP)
   ========================================================================== */

export const FACTORY_DAYS = ['Seg', 'Ter', 'Qua', 'Qui'] as const;

export interface FactoryWorkerDef {
  id: string;
  name: string;
  targetShifts: number;
  lockedOffDay: number | null; // day index 0..3 where worker MUST rest
  lockReason?: string;
}

export const FACTORY_WORKERS: readonly FactoryWorkerDef[] = [
  { id: 'lia', name: 'Lia', targetShifts: 2, lockedOffDay: 3, lockReason: 'Curso técnico (Qui)' },
  { id: 'beto', name: 'Beto', targetShifts: 3, lockedOffDay: null },
  { id: 'ze', name: 'Zé', targetShifts: 2, lockedOffDay: 1, lockReason: 'Consulta SUS (Ter)' },
] as const;

export const FACTORY_DAY_QUOTAS: readonly number[] = [2, 2, 1, 2];

// Starts in the cruel boss's burnout schedule (all non-locked cells ON!)
export const FACTORY_INITIAL_GRID: readonly (readonly boolean[])[] = [
  [true, true, true, false],
  [true, true, true, true],
  [true, false, true, true],
];

export interface FactoryState {
  grid: boolean[][]; // 3 x 4
  moves: number;
}

export function createFactoryState(): FactoryState {
  return {
    grid: FACTORY_INITIAL_GRID.map((row) => [...row]),
    moves: 0,
  };
}

export function isFactoryCellLocked(workerIdx: number, dayIdx: number): boolean {
  const worker = FACTORY_WORKERS[workerIdx];
  return worker ? worker.lockedOffDay === dayIdx : true;
}

export function toggleFactoryCell(
  state: FactoryState,
  workerIdx: number,
  dayIdx: number,
): FactoryState {
  if (
    workerIdx < 0 ||
    workerIdx >= FACTORY_WORKERS.length ||
    dayIdx < 0 ||
    dayIdx >= FACTORY_DAYS.length
  ) {
    return state;
  }
  if (isFactoryCellLocked(workerIdx, dayIdx)) return state;
  const nextGrid = state.grid.map((row, r) =>
    r === workerIdx ? row.map((cell, c) => (c === dayIdx ? !cell : cell)) : [...row],
  );
  return {
    grid: nextGrid,
    moves: state.moves + 1,
  };
}

export interface FactoryAnalysis {
  rowCounts: number[];
  rowTargetOk: boolean[];
  rowBurnout: boolean[]; // true if worker has 3+ consecutive days
  colCounts: number[];
  colQuotaOk: boolean[];
  solved: boolean;
}

export function hasThreeConsecutive(row: readonly boolean[]): boolean {
  let streak = 0;
  for (const on of row) {
    streak = on ? streak + 1 : 0;
    if (streak >= 3) return true;
  }
  return false;
}

export function getFactoryBurnoutCells(grid: readonly (readonly boolean[])[]): boolean[][] {
  return grid.map((row) => {
    const flags = row.map(() => false);
    let start = 0;
    while (start < row.length) {
      if (!row[start]) {
        start++;
        continue;
      }
      let end = start;
      while (end < row.length && row[end]) end++;
      if (end - start >= 3) {
        for (let i = start; i < end; i++) flags[i] = true;
      }
      start = end;
    }
    return flags;
  });
}

export function analyzeFactory(grid: readonly (readonly boolean[])[]): FactoryAnalysis {
  const rowCounts = grid.map((row) => row.filter(Boolean).length);
  const rowTargetOk = rowCounts.map((count, r) => count === FACTORY_WORKERS[r]!.targetShifts);
  const rowBurnout = grid.map((row) => hasThreeConsecutive(row));

  const colCounts = FACTORY_DAYS.map((_, c) =>
    grid.reduce((sum, row) => sum + (row[c] ? 1 : 0), 0),
  );
  const colQuotaOk = colCounts.map((count, c) => count === FACTORY_DAY_QUOTAS[c]!);

  const locksRespected = FACTORY_WORKERS.every(
    (w, r) => w.lockedOffDay === null || !grid[r]![w.lockedOffDay],
  );

  const solved =
    locksRespected &&
    rowTargetOk.every(Boolean) &&
    rowBurnout.every((b) => !b) &&
    colQuotaOk.every(Boolean);

  return {
    rowCounts,
    rowTargetOk,
    rowBurnout,
    colCounts,
    colQuotaOk,
    solved,
  };
}

const FACTORY_SOLUTIONS_CACHE: boolean[][][] = (() => {
  const unlocked: [number, number][] = [];
  for (let r = 0; r < FACTORY_WORKERS.length; r++) {
    for (let c = 0; c < FACTORY_DAYS.length; c++) {
      if (!isFactoryCellLocked(r, c)) unlocked.push([r, c]);
    }
  }
  const sols: boolean[][][] = [];
  for (let mask = 0; mask < 1 << unlocked.length; mask++) {
    const grid = FACTORY_WORKERS.map(() => FACTORY_DAYS.map(() => false));
    unlocked.forEach(([r, c], bit) => {
      grid[r]![c] = Boolean((mask >> bit) & 1);
    });
    if (analyzeFactory(grid).solved) sols.push(grid);
  }
  return sols;
})();

export function getFactorySolutions(): boolean[][][] {
  return FACTORY_SOLUTIONS_CACHE.map((sol) => sol.map((row) => [...row]));
}

export interface FactoryHintTarget {
  row: number;
  col: number;
  targetOn: boolean;
}

export function getFactoryHint(
  state: FactoryState,
  level: 1 | 2,
): RepairHint<FactoryHintTarget> | null {
  const analysis = analyzeFactory(state.grid);
  if (analysis.solved) return null;

  // Pick nearest valid solution by Hamming distance
  let bestSol = FACTORY_SOLUTIONS_CACHE[0]!;
  let bestDiffs: FactoryHintTarget[] = [];
  let bestDist = Infinity;

  for (const sol of FACTORY_SOLUTIONS_CACHE) {
    const diffs: FactoryHintTarget[] = [];
    for (let r = 0; r < FACTORY_WORKERS.length; r++) {
      for (let c = 0; c < FACTORY_DAYS.length; c++) {
        if (!isFactoryCellLocked(r, c) && state.grid[r]![c] !== sol[r]![c]) {
          diffs.push({ row: r, col: c, targetOn: sol[r]![c]! });
        }
      }
    }
    if (diffs.length < bestDist) {
      bestDist = diffs.length;
      bestDiffs = diffs;
      bestSol = sol;
    }
  }

  if (bestDiffs.length === 0) return null;

  // Prefer fixing a burnout streak first so visual danger clears right away
  const chosen =
    bestDiffs.find((d) => analysis.rowBurnout[d.row] && !d.targetOn) ?? bestDiffs[0]!;

  if (level === 1) {
    let message: string;
    if (state.grid[1]?.[2] && analysis.rowBurnout[1]) {
      message =
        'Beto precisa de 3 turnos sem fazer 3 seguidos: dar folga no meio da semana (Qua) resolve o cansaço dele!';
    } else if (!analysis.colQuotaOk[1] || !analysis.colQuotaOk[3]) {
      message =
        'Olhe as folgas fixas: Zé folga na Ter e Lia na Qui, então nos dois dias quem está livre precisa cobrir a meta 2/2.';
    } else if (analysis.rowBurnout.some(Boolean)) {
      message =
        'Ainda há 3 dias seguidos na escala — abra uma folga no meio da sequência vermelha.';
    } else {
      const worker = FACTORY_WORKERS[chosen.row]!;
      const needMore = bestSol[chosen.row]!.filter(Boolean).length > (analysis.rowCounts[chosen.row] ?? 0);
      message = `Quase fechou! Faltam ${bestDiffs.length} ${bestDiffs.length === 1 ? 'ajuste' : 'ajustes'} — confira a linha de ${worker.name} (${needMore ? 'falta escalar turno' : 'tem turno sobrando'}).`;
    }
    return {
      level: 1,
      title: 'Pista da escala',
      message,
      stepsRemaining: bestDiffs.length,
    };
  }

  const worker = FACTORY_WORKERS[chosen.row]!;
  const day = FACTORY_DAYS[chosen.col]!;
  return {
    level: 2,
    title: 'Próximo passo',
    message: `Clique em ${worker.name} (${day}) para mudar para ${chosen.targetOn ? 'Turno' : 'Folga'}. Faltam ${bestDiffs.length} ${bestDiffs.length === 1 ? 'ajuste' : 'ajustes'}.`,
    stepsRemaining: bestDiffs.length,
    target: chosen,
  };
}

/* ==========================================================================
   Chapter 6: Relógio do Loop de Brasília (Coupled Modular Gears over Z_5)
   ========================================================================== */

export const BRASILIA_MOD = 5;

export const BRASILIA_STOPS = [
  '2030 ★',
  'CPI',
  'Liminar',
  'Recesso',
  'Gaveta',
] as const;

export const BRASILIA_GEARS = [
  { id: 'planalto', name: 'Planalto', color: '#2f8f7b' },
  { id: 'congresso', name: 'Congresso', color: '#c48318' },
  { id: 'supremo', name: 'Supremo', color: '#7a4585' },
] as const;

export interface BrasiliaLeverDef {
  id: string;
  label: string;
  deltas: readonly [number, number, number];
}

export const BRASILIA_LEVERS: readonly BrasiliaLeverDef[] = [
  { id: 'mp', label: 'Medida Provisória', deltas: [2, 1, 0] },
  { id: 'emenda', label: 'Emenda Relâmpago', deltas: [0, 2, 1] },
  { id: 'plenario', label: 'Pauta no Plenário', deltas: [1, 0, 2] },
] as const;

// Start (4, 1, 0) -> unique minimal solution over Z_5 is 2*MP + 1*Emenda + 2*Plenario = 5 moves!
export const BRASILIA_INITIAL_DIALS: readonly [number, number, number] = [4, 1, 0];

export interface BrasiliaState {
  dials: [number, number, number];
  history: [number, number, number][];
}

export function createBrasiliaState(): BrasiliaState {
  return {
    dials: [...BRASILIA_INITIAL_DIALS] as [number, number, number],
    history: [],
  };
}

export function pullBrasiliaLever(state: BrasiliaState, leverIdx: number): BrasiliaState {
  const lever = BRASILIA_LEVERS[leverIdx];
  if (!lever) return state;
  const nextDials: [number, number, number] = [
    (state.dials[0] + lever.deltas[0]) % BRASILIA_MOD,
    (state.dials[1] + lever.deltas[1]) % BRASILIA_MOD,
    (state.dials[2] + lever.deltas[2]) % BRASILIA_MOD,
  ];
  return {
    dials: nextDials,
    history: [...state.history, state.dials],
  };
}

export function undoBrasiliaLever(state: BrasiliaState): BrasiliaState {
  if (state.history.length === 0) return state;
  const prev = state.history[state.history.length - 1]!;
  return {
    dials: prev,
    history: state.history.slice(0, -1),
  };
}

export function isBrasiliaSolved(dials: readonly [number, number, number]): boolean {
  return dials[0] === 0 && dials[1] === 0 && dials[2] === 0;
}

export function getBrasiliaStepsToZero(dialValue: number): number {
  const v = ((dialValue % BRASILIA_MOD) + BRASILIA_MOD) % BRASILIA_MOD;
  return v === 0 ? 0 : BRASILIA_MOD - v;
}

/**
 * Exact deterministic minimal lever counts [mp, emenda, plenario] in {0..4}^3
 * to align all 3 gears to 0 (2030 ★) from ANY state in Z_5^3.
 * Because det([[2,0,1],[1,2,0],[0,1,2]]) = 9 ≡ 4 (mod 5) is invertible,
 * every one of the 125 states has a unique exact minimal solution tuple.
 */
export function solveBrasiliaMinCounts(
  dials: readonly [number, number, number],
): [number, number, number] {
  const [d0, d1, d2] = dials;
  for (let a = 0; a < BRASILIA_MOD; a++) {
    for (let b = 0; b < BRASILIA_MOD; b++) {
      for (let c = 0; c < BRASILIA_MOD; c++) {
        if (
          (d0 + 2 * a + c) % BRASILIA_MOD === 0 &&
          (d1 + a + 2 * b) % BRASILIA_MOD === 0 &&
          (d2 + b + 2 * c) % BRASILIA_MOD === 0
        ) {
          return [a, b, c];
        }
      }
    }
  }
  return [0, 0, 0];
}

export interface BrasiliaHintTarget {
  leverIdx: number;
  counts: [number, number, number];
}

export function getBrasiliaHint(
  state: BrasiliaState,
  level: 1 | 2,
): RepairHint<BrasiliaHintTarget> | null {
  if (isBrasiliaSolved(state.dials)) return null;
  const counts = solveBrasiliaMinCounts(state.dials);
  const total = counts[0] + counts[1] + counts[2];
  if (total === 0) return null;

  // Choose lever with highest remaining count (deterministic tie-break: lowest index)
  let bestLever = 0;
  for (let i = 1; i < counts.length; i++) {
    if (counts[i]! > counts[bestLever]!) bestLever = i;
  }

  if (level === 1) {
    const resetTip =
      total > 5 ? ' Dica: Recomeçar volta para uma posição a apenas 5 ações de 2030 ★.' : '';
    return {
      level: 1,
      title: 'Pista do relógio',
      message: `A ordem das alavancas não importa — só quantas vezes cada uma é acionada. A partir daqui, faltam no mínimo ${total} ${total === 1 ? 'ação' : 'ações'}.${resetTip}`,
      stepsRemaining: total,
    };
  }

  const lever = BRASILIA_LEVERS[bestLever]!;
  return {
    level: 2,
    title: 'Próximo passo',
    message: `Acione "${lever.label}". Faltam ${total} ${total === 1 ? 'ação' : 'ações'} no total para alinhar em 2030 ★.`,
    stepsRemaining: total,
    target: { leverIdx: bestLever, counts },
  };
}
