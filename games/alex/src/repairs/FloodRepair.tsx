import { useEffect, useState, type MouseEvent } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Droplets,
  RotateCcw,
  RotateCw,
  Waves,
} from 'lucide-react';
import { HintBanner, HintButton } from './HintControls';
import { scheduleFocusRecovery } from './focus';
import {
  FLOOD_BOARD,
  analyzeFlood,
  createFloodState,
  getFloodClicksNeeded,
  getFloodHint,
  getPipeOpenings,
  rotateFloodCell,
  type Dir,
  type HintLevel,
  type PipeCellDef,
} from './logic';
import type { ChapterRepairProps } from './types';

const DIR_END: Record<Dir, readonly [number, number]> = {
  N: [50, 0],
  E: [100, 50],
  S: [50, 100],
  W: [0, 50],
};

const DIR_LEAK: Record<Dir, readonly [number, number]> = {
  N: [50, 14],
  E: [86, 50],
  S: [50, 86],
  W: [14, 50],
};

function PipeGraphic({
  cell,
  rotation,
  wet,
  leakDirs,
}: {
  cell: PipeCellDef;
  rotation: number;
  wet: boolean;
  leakDirs: Dir[];
}) {
  if (cell.kind === 'block') {
    return (
      <svg viewBox="0 0 100 100" width="100%" height="100%" aria-hidden="true">
        <rect
          x="14"
          y="14"
          width="72"
          height="58"
          rx="10"
          fill="#7c705f"
          stroke="#3d362c"
          strokeWidth="4"
        />
        <line
          x1="22"
          y1="24"
          x2="78"
          y2="62"
          stroke="#c9bba4"
          strokeWidth="3.5"
          strokeDasharray="5 4"
        />
        <line
          x1="78"
          y1="24"
          x2="22"
          y2="62"
          stroke="#c9bba4"
          strokeWidth="3.5"
          strokeDasharray="5 4"
        />
      </svg>
    );
  }

  const openings = getPipeOpenings(cell.kind, rotation);
  const outerStroke = cell.kind === 'source' || cell.kind === 'drain' ? '#e8c476' : '#d6e7f0';
  const waterStroke = '#5ae4c8';

  return (
    <svg viewBox="0 0 100 100" width="100%" height="100%" aria-hidden="true">
      {/* Pipe walls */}
      {openings.map((dir) => {
        const [x, y] = DIR_END[dir];
        return (
          <line
            key={`wall-${dir}`}
            x1="50"
            y1="50"
            x2={x}
            y2={y}
            stroke={outerStroke}
            strokeWidth="26"
            strokeLinecap="butt"
          />
        );
      })}
      <circle cx="50" cy="50" r="13" fill={outerStroke} />

      {/* Inner pipe channel */}
      {openings.map((dir) => {
        const [x, y] = DIR_END[dir];
        return (
          <line
            key={`inner-${dir}`}
            x1="50"
            y1="50"
            x2={x}
            y2={y}
            stroke={wet ? waterStroke : '#163144'}
            strokeWidth="14"
            strokeLinecap="butt"
          />
        );
      })}
      <circle
        cx="50"
        cy="50"
        r={cell.kind === 'source' || cell.kind === 'drain' ? 16 : 8}
        fill={
          cell.kind === 'source'
            ? '#38c7b3'
            : cell.kind === 'drain'
              ? wet
                ? '#45d6a3'
                : '#c48318'
              : wet
                ? waterStroke
                : '#163144'
        }
        stroke="#18354a"
        strokeWidth="3"
      />

      {/* Leak splash markers */}
      {leakDirs.map((dir) => {
        const [lx, ly] = DIR_LEAK[dir];
        return (
          <circle
            key={`leak-${dir}`}
            cx={lx}
            cy={ly}
            r="9"
            fill="#ff5c45"
            stroke="#fff5dc"
            strokeWidth="2.8"
          />
        );
      })}
    </svg>
  );
}

export function FloodRepair({ solved, onComplete }: ChapterRepairProps) {
  const [state, setState] = useState(createFloodState);
  const [hintLevel, setHintLevel] = useState<HintLevel>(0);

  const analysis = analyzeFlood(state.rotations);
  const hint = !solved && hintLevel !== 0 ? getFloodHint(state, hintLevel) : null;
  const hintedCellIndex = hint?.level === 2 ? (hint.target?.cellIndex ?? null) : null;

  useEffect(() => {
    if (analysis.solved && !solved) {
      setHintLevel(0);
      onComplete();
    }
  }, [analysis.solved, solved, onComplete]);

  const handleRotate = (index: number) => {
    if (solved) return;
    const next = rotateFloodCell(state, index);
    setState(next);
    // If following a level-2 hint on this exact pipe and it still needs rotations, keep hint open
    if (hintLevel === 2 && hintedCellIndex === index) {
      if (getFloodClicksNeeded(index, next.rotations[index] ?? 0) === 0) {
        setHintLevel(0);
      }
    } else {
      setHintLevel(0);
    }
  };

  const handleReset = (e: MouseEvent<HTMLButtonElement>) => {
    if (solved) return;
    const root = e.currentTarget.closest('.ar-root') as HTMLElement | null;
    setState(createFloodState());
    setHintLevel(0);
    scheduleFocusRecovery(root);
  };

  const handleCycleHint = () => {
    if (solved) return;
    setHintLevel((prev) => ((prev + 1) % 3) as HintLevel);
  };

  const feedbackText = solved
    ? 'Enxurrada drenada! Jardim de Chuva e Piscinão operando sem alagar a rua.'
    : analysis.leaks.length > 0
      ? `Atenção: ${analysis.leaks.length} ponto${analysis.leaks.length > 1 ? 's' : ''} vazando água (bolinhas vermelhas). Conecte os canos abertos!`
      : `Sem vazamentos! Agora leve a água até os 2 reservatórios (${analysis.drainsConnected}/${analysis.totalDrains}).`;

  return (
    <>
      <div className="ar-felt ar-felt-dark">
        <div className="ar-status-row" style={{ marginBottom: 8 }}>
          <span
            className={`ar-pill ${analysis.drainsConnected === analysis.totalDrains ? 'ar-pill-ok' : ''}`}
          >
            <Waves size={14} aria-hidden="true" />
            Drenos: {analysis.drainsConnected}/{analysis.totalDrains}
          </span>
          <span
            className={`ar-pill ${analysis.leaks.length === 0 ? 'ar-pill-ok' : 'ar-pill-warn'}`}
          >
            {analysis.leaks.length === 0 ? (
              <CheckCircle2 size={14} aria-hidden="true" />
            ) : (
              <AlertTriangle size={14} aria-hidden="true" />
            )}
            Vazamentos: {analysis.leaks.length}
          </span>
        </div>

        <div className="ar-pipe-grid" role="group" aria-label="Galeria de tubulações">
          {FLOOD_BOARD.map((cell, index) => {
            const rot = state.rotations[index] ?? 0;
            const wet = analysis.wet[index] ?? false;
            const leakDirs = analysis.leaks
              .filter((l) => l.index === index)
              .map((l) => l.dir);

            if (!cell.rotatable) {
              return (
                <div
                  key={`${cell.row}-${cell.col}`}
                  className={`ar-pipe-tile ar-pipe-fixed ${cell.kind === 'block' ? 'is-block' : ''} ${
                    cell.kind === 'drain' && wet ? 'is-drain-ok' : ''
                  }`}
                >
                  <PipeGraphic cell={cell} rotation={rot} wet={wet} leakDirs={leakDirs} />
                  {cell.label && <span className="ar-pipe-label">{cell.label}</span>}
                </div>
              );
            }

            const openings = getPipeOpenings(cell.kind, rot).join('-');
            const isHinted = hintedCellIndex === index;
            return (
              <button
                key={`${cell.row}-${cell.col}`}
                type="button"
                disabled={solved}
                className={`ar-btn ar-pipe-tile ar-pipe-btn ${wet ? 'is-wet' : ''} ${
                  leakDirs.length > 0 ? 'is-leak' : ''
                } ${isHinted ? 'is-hint' : ''}`}
                onClick={() => handleRotate(index)}
                aria-label={`Girar cano linha ${cell.row + 1} coluna ${cell.col + 1}, saídas ${openings}${wet ? ', com água' : ''}${leakDirs.length > 0 ? ', vazando' : ''}${isHinted ? ', sugerido pela dica' : ''}`}
              >
                <PipeGraphic cell={cell} rotation={rot} wet={wet} leakDirs={leakDirs} />
                <span className="ar-pipe-rot-badge" aria-hidden="true">
                  <RotateCw size={10} />
                </span>
              </button>
            );
          })}
        </div>

        <p className="ar-subtip" style={{ marginTop: 8 }}>
          Apenas os blocos azuis giram. Pontos vermelhos indicam vazamento.
        </p>
      </div>

      <div
        className={`ar-feedback ${
          solved ? 'ar-feedback-ok' : analysis.leaks.length > 0 ? 'ar-feedback-warn' : ''
        }`}
        role="status"
        aria-live="polite"
      >
        <Droplets size={16} aria-hidden="true" style={{ flexShrink: 0 }} />
        <span>{feedbackText}</span>
      </div>

      <HintBanner hint={hint} />

      <div className="ar-footer">
        <span className="ar-pill">Giros: {state.moves}</span>
        <div className="ar-footer-actions">
          <HintButton
            hintLevel={hintLevel}
            solved={solved}
            suggested={state.moves >= 8}
            onCycle={handleCycleHint}
          />
          <button
            type="button"
            className="ar-btn ar-btn-secondary"
            onClick={handleReset}
            disabled={solved || state.moves === 0}
          >
            <RotateCcw size={14} aria-hidden="true" />
            Recomeçar
          </button>
        </div>
      </div>
    </>
  );
}
