import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Repair } from './index';
import {
  BOTNET_NODES,
  BRASILIA_LEVERS,
  BRASILIA_MOD,
  FACTORY_DAYS,
  FACTORY_WORKERS,
  FLOOD_BOARD,
  NOTARY_STAMPS,
  analyzeFactory,
  analyzeFlood,
  applyNotaryStamp,
  createBotnetState,
  createBrasiliaState,
  createBridgeState,
  createFactoryState,
  createFloodState,
  createNotaryState,
  evaluateNotaryRules,
  getBotnetHint,
  getBrasiliaHint,
  getBrasiliaStepsToZero,
  getBridgeHint,
  getBridgeSideTotals,
  getBridgeTorque,
  getFactoryBurnoutCells,
  getFactoryHint,
  getFactorySolutions,
  getFloodClicksNeeded,
  getFloodHint,
  getNotaryHint,
  isBotnetSolved,
  isBrasiliaSolved,
  isBridgeOverhangSafe,
  isBridgeSolved,
  isFactoryCellLocked,
  isNotarySolved,
  pullBrasiliaLever,
  rotateFloodCell,
  selectOrSwapBridgeSlot,
  solveBotnetMinPath,
  solveBrasiliaMinCounts,
  toggleBotNode,
  toggleFactoryCell,
  undoBotNode,
  undoBrasiliaLever,
  undoNotaryStamp,
  type StampId,
} from './logic';
import { scheduleFocusRecovery } from './focus';

function permute<T>(items: readonly T[]): T[][] {
  if (items.length <= 1) return [[...items]];
  const out: T[][] = [];
  for (let i = 0; i < items.length; i++) {
    const rest = [...items.slice(0, i), ...items.slice(i + 1)];
    for (const tail of permute(rest)) {
      out.push([items[i]!, ...tail]);
    }
  }
  return out;
}

describe('Chapter 1 — A Ponte de Papelão (Bridge)', () => {
  it('starts unsolved and has a unique valid solution among all 24 permutations', () => {
    const init = createBridgeState();
    expect(isBridgeSolved(init.weights)).toBe(false);
    expect(getBridgeTorque(init.weights)).toBe(-5);
    expect(isBridgeOverhangSafe(init.weights)).toBe(false);

    const allPerms = permute([1, 2, 3, 4]);
    const validSolutions = allPerms.filter((w) => isBridgeSolved(w));
    expect(validSolutions).toEqual([[1, 4, 3, 2]]);

    // Verify overhang rule blocks the alternative zero-torque arrangement [3, 2, 1, 4]
    expect(getBridgeTorque([3, 2, 1, 4])).toBe(0);
    expect(isBridgeOverhangSafe([3, 2, 1, 4])).toBe(false);
    expect(isBridgeSolved([3, 2, 1, 4])).toBe(false);
  });

  it('is solvable via swaps from initial state in 3 swaps', () => {
    let s = createBridgeState(); // [4, 2, 1, 3]
    s = selectOrSwapBridgeSlot(s, 0);
    s = selectOrSwapBridgeSlot(s, 2); // [1, 2, 4, 3]
    s = selectOrSwapBridgeSlot(s, 1);
    s = selectOrSwapBridgeSlot(s, 3); // [1, 3, 4, 2]
    s = selectOrSwapBridgeSlot(s, 1);
    s = selectOrSwapBridgeSlot(s, 2); // [1, 4, 3, 2]

    expect(s.moves).toBe(3);
    expect(s.weights).toEqual([1, 4, 3, 2]);
    expect(isBridgeSolved(s.weights)).toBe(true);
    expect(getBridgeSideTotals(s.weights)).toEqual({ left: 15, right: 15, torque: 0 });
  });

  it('provides progressive hints and solves every permutation via Level-2 hints in <= 3 swaps', () => {
    const init = createBridgeState();
    const h1 = getBridgeHint(init, 1);
    expect(h1?.level).toBe(1);
    expect(h1?.message).toContain('D3');

    // Every one of the 24 permutations converges to solved following level-2 hints
    for (const perm of permute([1, 2, 3, 4])) {
      let s = { weights: [...perm], selectedSlot: null as number | null, moves: 0 };
      let guard = 0;
      while (!isBridgeSolved(s.weights) && guard < 10) {
        const hint = getBridgeHint(s, 2);
        expect(hint?.target?.slots.length).toBeGreaterThan(0);
        for (const slot of hint!.target!.slots) {
          s = selectOrSwapBridgeSlot(s, slot);
        }
        guard++;
      }
      expect(isBridgeSolved(s.weights)).toBe(true);
      expect(s.moves).toBeLessThanOrEqual(3);
      expect(getBridgeHint(s, 2)).toBeNull();
    }

    // Handles already-selected misplaced slot gracefully
    let selected = selectOrSwapBridgeSlot(init, 0); // selected E2 (4t)
    const partnerHint = getBridgeHint(selected, 2);
    expect(partnerHint?.target?.slots.length).toBe(1);
    selected = selectOrSwapBridgeSlot(selected, partnerHint!.target!.slots[0]!);
    expect(selected.weights[0]).toBe(1);
  });
});

describe('Chapter 2 — Cartório 2ª Via Infinita (Notary)', () => {
  it('has exactly one valid stamp order across all 120 permutations', () => {
    const init = createNotaryState();
    expect(isNotarySolved(init.sequence)).toBe(false);

    const ids: StampId[] = NOTARY_STAMPS.map((s) => s.id);
    const solutions = permute(ids).filter((seq) => isNotarySolved(seq));

    expect(solutions).toEqual([['taxa', 'visto', 'firma', 'protocolo', 'selo']]);
  });

  it('supports stamping, duplicate guard, live failure detection, and undo', () => {
    let s = createNotaryState();
    s = applyNotaryStamp(s, 'visto'); // breaks rule 1 & 2 immediately (1st slot)
    expect(evaluateNotaryRules(s.sequence).some((r) => r.status === 'fail')).toBe(true);

    s = undoNotaryStamp(s);
    expect(s.sequence).toEqual([]);

    const order: StampId[] = ['taxa', 'visto', 'firma', 'protocolo', 'selo'];
    for (const id of order) {
      s = applyNotaryStamp(s, id);
    }
    // Duplicate stamp is ignored
    const afterDup = applyNotaryStamp(s, 'taxa');
    expect(afterDup.sequence).toEqual(order);
    expect(isNotarySolved(s.sequence)).toBe(true);
  });

  it('detects out-of-order rules immediately and guides recovery via progressive hints', () => {
    // Immediate failure on invalid first stamps
    for (const badFirst of ['protocolo', 'firma', 'selo', 'visto'] as const) {
      const rules = evaluateNotaryRules([badFirst]);
      expect(rules.some((r) => r.status === 'fail')).toBe(true);
    }
    // Immediate failure when SELO touches TAXA
    expect(evaluateNotaryRules(['taxa', 'selo']).some((r) => r.status === 'fail')).toBe(true);

    // Start from a wrong sequence and follow level-2 hints to solution
    let s = createNotaryState();
    s = applyNotaryStamp(s, 'taxa');
    s = applyNotaryStamp(s, 'selo');
    s = applyNotaryStamp(s, 'firma');

    const h1 = getNotaryHint(s, 1);
    expect(h1?.level).toBe(1);

    let steps = 0;
    while (!isNotarySolved(s.sequence) && steps < 12) {
      const h2 = getNotaryHint(s, 2);
      expect(h2?.target).toBeDefined();
      if (h2!.target!.action === 'undo') {
        s = undoNotaryStamp(s);
      } else {
        s = applyNotaryStamp(s, h2!.target!.stampId);
      }
      steps++;
    }
    expect(isNotarySolved(s.sequence)).toBe(true);
    expect(getNotaryHint(s, 1)).toBeNull();
  });
});

describe('Chapter 3 — Comportas da Enchente (Flood)', () => {
  it('starts unsolved with leaks and ignores fixed-cell rotations', () => {
    const init = createFloodState();
    const analysis = analyzeFlood(init.rotations);
    expect(analysis.solved).toBe(false);
    expect(analysis.leaks.length).toBeGreaterThan(0);

    // Source (index 0) and block (index 4) cannot rotate
    expect(rotateFloodCell(init, 0)).toEqual(init);
    expect(rotateFloodCell(init, 4)).toEqual(init);
  });

  it('is solvable by rotating only rotatable pipes until both drains fill with zero leaks', () => {
    // Target rotations for indices:
    // 1->2, 2->1, 3->2, 5->0, 6->3, 7->0, 9->3
    const targetRot: Record<number, number> = {
      1: 2,
      2: 1,
      3: 2,
      5: 0,
      6: 3,
      7: 0,
      9: 3,
    };

    let s = createFloodState();
    for (const [idxStr, want] of Object.entries(targetRot)) {
      const idx = Number(idxStr);
      expect(FLOOD_BOARD[idx]!.rotatable).toBe(true);
      while (s.rotations[idx] !== want) {
        s = rotateFloodCell(s, idx);
      }
    }

    const solvedAnalysis = analyzeFlood(s.rotations);
    expect(solvedAnalysis.solved).toBe(true);
    expect(solvedAnalysis.drainsConnected).toBe(2);
    expect(solvedAnalysis.leaks).toEqual([]);

    // Rotating any solved rotatable pipe breaks the solution
    const broken = rotateFloodCell(s, 5);
    expect(analyzeFlood(broken.rotations).solved).toBe(false);
  });

  it('handles straight-pipe symmetry and solves from initial or scrambled boards via Level-2 hints', () => {
    // Straight pipe at index 7: both rot 0 and rot 2 are N-S (0 clicks needed)
    expect(getFloodClicksNeeded(7, 0)).toBe(0);
    expect(getFloodClicksNeeded(7, 2)).toBe(0);
    expect(getFloodClicksNeeded(7, 1)).toBe(1);
    expect(getFloodClicksNeeded(7, 3)).toBe(1);

    const startStates = [
      createFloodState(),
      {
        rotations: FLOOD_BOARD.map((c) => (c.rotatable ? (c.initialRot + 2) % 4 : c.initialRot)),
        moves: 5,
      },
    ];

    for (const start of startStates) {
      let s = start;
      expect(getFloodHint(s, 1)?.level).toBe(1);
      let guard = 0;
      while (!analyzeFlood(s.rotations).solved && guard < 30) {
        const h2 = getFloodHint(s, 2);
        expect(h2?.target).toBeDefined();
        s = rotateFloodCell(s, h2!.target!.cellIndex);
        guard++;
      }
      expect(analyzeFlood(s.rotations).solved).toBe(true);
      expect(getFloodHint(s, 2)).toBeNull();
    }
  });
});

describe('Chapter 4 — Rede dos Bots-Meia (Botnet)', () => {
  it('starts unsolved and has exact minimum solution of 3 toggles via BFS', () => {
    const init = createBotnetState();
    expect(isBotnetSolved(init.active)).toBe(false);

    const toKey = (arr: readonly boolean[]) => arr.map((b) => (b ? '1' : '0')).join('');
    const visited = new Map<string, number[]>([[toKey(init.active), []]]);
    const queue: { active: boolean[]; path: number[] }[] = [{ active: init.active, path: [] }];
    let shortest: number[] | null = null;

    while (queue.length > 0) {
      const cur = queue.shift()!;
      if (isBotnetSolved(cur.active)) {
        shortest = cur.path;
        break;
      }
      for (let i = 0; i < BOTNET_NODES.length; i++) {
        const nxt = toggleBotNode({ active: cur.active, moves: 0 }, i).active;
        const key = toKey(nxt);
        if (!visited.has(key)) {
          const nextPath = [...cur.path, i];
          visited.set(key, nextPath);
          queue.push({ active: nxt, path: nextPath });
        }
      }
    }

    expect(shortest).not.toBeNull();
    expect(shortest!.length).toBe(3);

    // Apply shortest path directly
    let s = createBotnetState();
    for (const nodeId of shortest!) {
      s = toggleBotNode(s, nodeId);
    }
    expect(isBotnetSolved(s.active)).toBe(true);
  });

  it('supports undo and deterministic minimal hints from initial and scrambled reachable states', () => {
    let s = createBotnetState();
    s = toggleBotNode(s, 0);
    s = toggleBotNode(s, 4);
    expect(s.moves).toBe(2);

    const undone = undoBotNode(s);
    expect(undone.moves).toBe(1);
    expect(undoBotNode(undone).active).toEqual(createBotnetState().active);

    // Solve scrambled state via Level-2 hints in exact optimal path length
    const minPath = solveBotnetMinPath(s.active);
    expect(minPath).not.toBeNull();
    const expectedMoves = minPath!.length;
    expect(getBotnetHint(s, 1)?.stepsRemaining).toBe(expectedMoves);

    let clicks = 0;
    while (!isBotnetSolved(s.active) && clicks < 10) {
      const h2 = getBotnetHint(s, 2);
      expect(h2?.target).toBeDefined();
      s = toggleBotNode(s, h2!.target!.nodeId);
      clicks++;
    }
    expect(isBotnetSolved(s.active)).toBe(true);
    expect(clicks).toBe(expectedMoves);
    expect(getBotnetHint(s, 2)).toBeNull();
  });
});

describe('Chapter 5 — Fábrica na Escala 6×1 (Factory)', () => {
  it('starts in burnout state, enforces locked time-off, and has valid humane solutions', () => {
    const init = createFactoryState();
    const initAnalysis = analyzeFactory(init.grid);
    expect(initAnalysis.solved).toBe(false);
    expect(initAnalysis.rowBurnout).toEqual([true, true, false]);

    // Locked cells cannot be toggled
    expect(isFactoryCellLocked(0, 3)).toBe(true);
    expect(isFactoryCellLocked(2, 1)).toBe(true);
    expect(toggleFactoryCell(init, 0, 3).grid).toEqual(init.grid);
    expect(toggleFactoryCell(init, 2, 1).grid).toEqual(init.grid);

    // Exhaustive search over all 10 unlocked cells (1024 schedules)
    const unlocked: [number, number][] = [];
    for (let r = 0; r < FACTORY_WORKERS.length; r++) {
      for (let c = 0; c < FACTORY_DAYS.length; c++) {
        if (!isFactoryCellLocked(r, c)) unlocked.push([r, c]);
      }
    }
    expect(unlocked.length).toBe(10);

    let validCount = 0;
    let firstValid: boolean[][] | null = null;
    for (let mask = 0; mask < 1 << unlocked.length; mask++) {
      const grid = FACTORY_WORKERS.map(() => FACTORY_DAYS.map(() => false));
      unlocked.forEach(([r, c], bit) => {
        grid[r]![c] = Boolean((mask >> bit) & 1);
      });
      if (analyzeFactory(grid).solved) {
        validCount++;
        if (!firstValid) firstValid = grid;
      }
    }

    expect(validCount).toBe(2);
    expect(firstValid).not.toBeNull();

    // Reach firstValid from initial state using toggleFactoryCell
    let s = createFactoryState();
    for (const [r, c] of unlocked) {
      if (s.grid[r]![c] !== firstValid![r]![c]) {
        s = toggleFactoryCell(s, r, c);
      }
    }
    expect(analyzeFactory(s.grid).solved).toBe(true);
  });

  it('marks only 3+ streak burnout cells and converges to nearest valid schedule via Level-2 hints', () => {
    const init = createFactoryState();
    expect(getFactorySolutions().length).toBe(2);
    expect(getFactoryBurnoutCells(init.grid)).toEqual([
      [true, true, true, false],
      [true, true, true, true],
      [false, false, false, false],
    ]);

    expect(getFactoryHint(init, 1)?.level).toBe(1);

    let s = init;
    let guard = 0;
    while (!analyzeFactory(s.grid).solved && guard < 12) {
      const h2 = getFactoryHint(s, 2);
      expect(h2?.target).toBeDefined();
      s = toggleFactoryCell(s, h2!.target!.row, h2!.target!.col);
      guard++;
    }
    expect(analyzeFactory(s.grid).solved).toBe(true);
    expect(guard).toBe(3); // Initial grid has 10 ON, solved has 7 ON -> 3 toggles!
    expect(getFactoryHint(s, 2)).toBeNull();
  });
});

describe('Chapter 6 — Relógio do Loop de Brasília (Brasilia)', () => {
  it('covers all 125 Z_5^3 states (no soft-lock) and solves in exact minimum 5 moves', () => {
    const init = createBrasiliaState();
    expect(isBrasiliaSolved(init.dials)).toBe(false);

    const keyOf = (d: readonly [number, number, number]) => d.join(',');
    const visited = new Map<string, number[]>([[keyOf(init.dials), []]]);
    const queue: { dials: [number, number, number]; path: number[] }[] = [
      { dials: init.dials, path: [] },
    ];
    let shortest: number[] | null = null;

    while (queue.length > 0) {
      const cur = queue.shift()!;
      if (isBrasiliaSolved(cur.dials) && shortest === null) {
        shortest = cur.path;
      }
      for (let l = 0; l < BRASILIA_LEVERS.length; l++) {
        const nxt = pullBrasiliaLever({ dials: cur.dials, history: [] }, l).dials;
        const k = keyOf(nxt);
        if (!visited.has(k)) {
          const p = [...cur.path, l];
          visited.set(k, p);
          queue.push({ dials: nxt, path: p });
        }
      }
    }

    expect(visited.size).toBe(BRASILIA_MOD ** 3);
    expect(shortest).not.toBeNull();
    expect(shortest!.length).toBe(5);

    let s = createBrasiliaState();
    for (const leverIdx of shortest!) {
      s = pullBrasiliaLever(s, leverIdx);
    }
    expect(isBrasiliaSolved(s.dials)).toBe(true);

    // Undo steps back cleanly
    const undone = undoBrasiliaLever(s);
    expect(isBrasiliaSolved(undone.dials)).toBe(false);
    expect(undone.history.length).toBe(4);
  });

  it('deterministically solves every one of the 125 Z_5^3 states via Level-2 hints', () => {
    expect(getBrasiliaStepsToZero(0)).toBe(0);
    expect(getBrasiliaStepsToZero(4)).toBe(1);
    expect(getBrasiliaStepsToZero(1)).toBe(4);

    for (let d0 = 0; d0 < BRASILIA_MOD; d0++) {
      for (let d1 = 0; d1 < BRASILIA_MOD; d1++) {
        for (let d2 = 0; d2 < BRASILIA_MOD; d2++) {
          let s = { dials: [d0, d1, d2] as [number, number, number], history: [] as [number, number, number][] };
          const counts = solveBrasiliaMinCounts(s.dials);
          const expectedMoves = counts[0] + counts[1] + counts[2];

          if (expectedMoves === 0) {
            expect(getBrasiliaHint(s, 2)).toBeNull();
            continue;
          }

          expect(getBrasiliaHint(s, 1)?.stepsRemaining).toBe(expectedMoves);
          let moves = 0;
          while (!isBrasiliaSolved(s.dials) && moves < 15) {
            const h2 = getBrasiliaHint(s, 2);
            expect(h2?.target).toBeDefined();
            s = pullBrasiliaLever(s, h2!.target!.leverIdx);
            moves++;
          }
          expect(isBrasiliaSolved(s.dials)).toBe(true);
          expect(moves).toBe(expectedMoves);
        }
      }
    }
  });
});

describe('Repair component SSR smoke tests', () => {
  const expectedTitles: Record<number, string> = {
    1: 'A Ponte de Papelão',
    2: 'Cartório 2ª Via Infinita',
    3: 'Comportas da Enchente',
    4: 'Rede dos Bots-Meia',
    5: 'Fábrica na Escala 6×1',
    6: 'Relógio do Loop de Brasília',
  };

  for (let chapter = 1; chapter <= 6; chapter++) {
    it(`renders chapter ${chapter} with PT-BR title, progressive hint control, and interactive buttons`, () => {
      const html = renderToStaticMarkup(
        createElement(Repair, { chapter, onSolved: () => undefined }),
      );
      expect(html).toContain(expectedTitles[chapter]!);
      expect(html).toContain('<button');
      expect(html).toContain('Dica');
      expect(html).toContain('Recomeçar');
      expect(html).toContain('role="status"');
    });
  }

  it('gracefully falls back to chapter 1 for out-of-range chapter numbers and safe focus no-ops in SSR', () => {
    const html = renderToStaticMarkup(
      createElement(Repair, { chapter: 99, onSolved: () => undefined }),
    );
    expect(html).toContain('A Ponte de Papelão');
    expect(() => scheduleFocusRecovery(null)).not.toThrow();
  });
});
