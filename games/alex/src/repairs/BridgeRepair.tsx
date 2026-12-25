import { useEffect, useState, type MouseEvent } from 'react';
import { AlertTriangle, ArrowRightLeft, CheckCircle2, RotateCcw, Scale } from 'lucide-react';
import { HintBanner, HintButton } from './HintControls';
import { scheduleFocusRecovery } from './focus';
import {
  BRIDGE_BAYS,
  BRIDGE_MOVABLE_INDICES,
  createBridgeState,
  getBridgeHint,
  getBridgeSideTotals,
  getBridgeSlotWeight,
  isBridgeOverhangSafe,
  isBridgeSolved,
  selectOrSwapBridgeSlot,
  type HintLevel,
} from './logic';
import type { ChapterRepairProps } from './types';

const BAY_X = [48, 102, 156, 224, 278, 332] as const;
const WEIGHT_COLORS: Record<number, string> = {
  1: '#3d997b',
  2: '#3b73a5',
  3: '#d98f2b',
  4: '#c95342',
};

export function BridgeRepair({ solved, onComplete }: ChapterRepairProps) {
  const [state, setState] = useState(createBridgeState);
  const [hintLevel, setHintLevel] = useState<HintLevel>(0);

  const { left, right, torque } = getBridgeSideTotals(state.weights);
  const overhangSafe = isBridgeOverhangSafe(state.weights);
  const isComplete = isBridgeSolved(state.weights);
  const hint = !solved && hintLevel !== 0 ? getBridgeHint(state, hintLevel) : null;
  const hintedSlots = new Set(hint?.level === 2 ? (hint.target?.slots ?? []) : []);

  useEffect(() => {
    if (isComplete && !solved) {
      setHintLevel(0);
      onComplete();
    }
  }, [isComplete, solved, onComplete]);

  const tiltDeg = Math.max(-13, Math.min(13, torque * 1.45));
  const bubbleX = 190 + Math.max(-34, Math.min(34, torque * 4));

  const handleSlotClick = (slotIdx: number) => {
    if (solved) return;
    const next = selectOrSwapBridgeSlot(state, slotIdx);
    const didSwap = next.moves > state.moves;
    setState(next);
    if (didSwap || hintLevel === 1) {
      setHintLevel(0);
    }
  };

  const handleReset = (e: MouseEvent<HTMLButtonElement>) => {
    if (solved) return;
    const root = e.currentTarget.closest('.ar-root') as HTMLElement | null;
    setState(createBridgeState());
    setHintLevel(0);
    scheduleFocusRecovery(root);
  };

  const handleCycleHint = () => {
    if (solved) return;
    setHintLevel((prev) => ((prev + 1) % 3) as HintLevel);
  };

  const feedbackText = solved
    ? 'Ponte nivelada e firme! Até o fiscal de papelão aplaudiu.'
    : state.selectedSlot !== null
      ? `Vão ${BRIDGE_BAYS[BRIDGE_MOVABLE_INDICES[state.selectedSlot]!]!.label} (${state.weights[state.selectedSlot]}t) selecionado. Toque em outro vão para trocar.`
      : torque === 0 && !overhangSafe
        ? 'Balanço zerado, mas a ponta D3 passou do limite (máximo 2t)!'
        : torque < 0
          ? `Lado esquerdo mais pesado (${left} contra ${right}). Traga peso para a direita.`
          : `Lado direito mais pesado (${right} contra ${left}). Traga peso para a esquerda.`;

  return (
    <>
      <div className="ar-felt">
        <div className="ar-status-row" style={{ marginBottom: 6 }}>
          <span className={`ar-pill ${torque === 0 ? 'ar-pill-ok' : 'ar-pill-warn'}`}>
            <Scale size={14} aria-hidden="true" />
            Esq {left} • Dir {right} ({torque === 0 ? 'Nivelada' : torque > 0 ? `+${torque}` : torque})
          </span>
          <span className={`ar-pill ${overhangSafe ? 'ar-pill-ok' : 'ar-pill-warn'}`}>
            {overhangSafe ? (
              <CheckCircle2 size={14} aria-hidden="true" />
            ) : (
              <AlertTriangle size={14} aria-hidden="true" />
            )}
            D3: {state.weights[3]}t / máx 2t
          </span>
        </div>

        <svg
          className="ar-bridge-svg"
          viewBox="0 0 380 164"
          role="img"
          aria-label={`Diagrama da ponte: força esquerda ${left}, força direita ${right}, balanço ${torque}, ponta D3 com ${state.weights[3]} toneladas`}
        >
          {/* Water / gorge */}
          <path
            d="M 10 148 Q 95 139 190 148 T 370 148 L 370 164 L 10 164 Z"
            fill="#88c2cf"
            opacity="0.65"
          />
          <path
            d="M 28 153 Q 70 148 112 153 M 255 153 Q 295 148 345 153"
            stroke="#fff5dc"
            strokeWidth="2"
            strokeLinecap="round"
            fill="none"
          />

          {/* Central felt fulcrum pier */}
          <polygon
            points="164,150 190,98 216,150"
            fill="#6c5a3b"
            stroke="#18354a"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <polygon
            points="172,145 190,108 208,145"
            fill="none"
            stroke="#fff5dc"
            strokeWidth="1.4"
            strokeDasharray="4 3"
          />

          {/* Tilting bridge deck & loads */}
          <g
            style={{
              transform: `rotate(${tiltDeg}deg)`,
              transformOrigin: '190px 98px',
              transition: 'transform 260ms cubic-bezier(.22,1.2,.36,1)',
            }}
          >
            {/* Main girder deck */}
            <rect
              x="22"
              y="88"
              width="336"
              height="16"
              rx="6"
              fill="#d5a35a"
              stroke="#18354a"
              strokeWidth="2.5"
            />
            <line
              x1="30"
              y1="96"
              x2="350"
              y2="96"
              stroke="#fff5dc"
              strokeWidth="1.6"
              strokeDasharray="6 4"
            />

            {/* Six bay slots */}
            {BRIDGE_BAYS.map((bay, i) => {
              const x = BAY_X[i]!;
              const w = getBridgeSlotWeight(state.weights, i);
              const isFixed = bay.fixedWeight !== null;
              const movableIdx = BRIDGE_MOVABLE_INDICES.indexOf(
                i as (typeof BRIDGE_MOVABLE_INDICES)[number],
              );
              const isSelected = movableIdx >= 0 && state.selectedSlot === movableIdx;
              const isHinted = movableIdx >= 0 && hintedSlots.has(movableIdx);
              const isDanger = bay.maxWeight !== null && w > bay.maxWeight;
              const blockH = 22 + w * 7;
              const blockY = 88 - blockH;
              const fill = isFixed ? '#7d7365' : (WEIGHT_COLORS[w] ?? '#3b73a5');

              return (
                <g key={bay.id}>
                  {isHinted && (
                    <rect
                      x={x - 24}
                      y={blockY - 4}
                      width="48"
                      height={blockH + 8}
                      rx="10"
                      fill="none"
                      stroke="#d98a00"
                      strokeWidth="3"
                      strokeDasharray="5 3"
                    />
                  )}
                  <rect
                    x={x - 20}
                    y={blockY}
                    width="40"
                    height={blockH}
                    rx="7"
                    fill={fill}
                    stroke={isSelected ? '#ffd97d' : isDanger ? '#ff3b2f' : '#18354a'}
                    strokeWidth={isSelected || isDanger ? '3.2' : '2.2'}
                  />
                  <rect
                    x={x - 16}
                    y={blockY + 4}
                    width="32"
                    height={blockH - 8}
                    rx="4"
                    fill="none"
                    stroke="rgba(255,245,220,0.6)"
                    strokeWidth="1.2"
                    strokeDasharray={isFixed ? '2 2' : '4 3'}
                  />
                  <text
                    x={x}
                    y={blockY + blockH / 2 + 5}
                    textAnchor="middle"
                    fill="#fff5dc"
                    fontSize="14"
                    fontWeight="800"
                    fontFamily="Fredoka, Nunito, sans-serif"
                  >
                    {w}t
                  </text>
                  <text
                    x={x}
                    y={119}
                    textAnchor="middle"
                    fill="#18354a"
                    fontSize="11"
                    fontWeight="800"
                  >
                    {bay.label} ({bay.pos > 0 ? `+${bay.pos}` : bay.pos})
                  </text>
                  {isFixed && (
                    <text
                      x={x}
                      y={blockY - 6}
                      textAnchor="middle"
                      fill="#524838"
                      fontSize="10"
                      fontWeight="800"
                    >
                      FIXO
                    </text>
                  )}
                  {bay.maxWeight !== null && (
                    <text
                      x={x}
                      y={blockY - 6}
                      textAnchor="middle"
                      fill={isDanger ? '#b8251a' : '#1b634b'}
                      fontSize="10"
                      fontWeight="800"
                    >
                      MÁX {bay.maxWeight}t
                    </text>
                  )}
                </g>
              );
            })}
          </g>

          {/* Spirit level bubble */}
          <rect x="148" y="8" width="84" height="16" rx="8" fill="#18354a" />
          <line
            x1="190"
            y1="8"
            x2="190"
            y2="24"
            stroke="#fff5dc"
            strokeWidth="1.5"
            strokeDasharray="2 2"
          />
          <circle
            cx={bubbleX}
            cy="16"
            r="5.5"
            fill={torque === 0 ? '#5ce1b8' : '#ffd166'}
            style={{ transition: 'cx 220ms ease' }}
          />
        </svg>

        <p className="ar-subtip">
          Força de cada viga = peso × distância do centro (E3 e D1 são fixos).
        </p>
      </div>

      {/* 4 movable bay swap buttons */}
      <div className="ar-bridge-grid" role="group" aria-label="Vãos móveis da ponte">
        {BRIDGE_MOVABLE_INDICES.map((bayIndex, slotIdx) => {
          const bay = BRIDGE_BAYS[bayIndex]!;
          const weight = state.weights[slotIdx]!;
          const isSelected = state.selectedSlot === slotIdx;
          const isSwapTarget = state.selectedSlot !== null && state.selectedSlot !== slotIdx;
          const isDanger = bay.maxWeight !== null && weight > bay.maxWeight;
          const isHinted = hintedSlots.has(slotIdx);
          return (
            <button
              key={bay.id}
              type="button"
              disabled={solved}
              aria-pressed={isSelected}
              aria-label={`Vão ${bay.label}, posição ${bay.pos > 0 ? `mais ${bay.pos}` : bay.pos}, viga de ${weight} toneladas${bay.maxWeight ? `, máximo ${bay.maxWeight} toneladas` : ''}${isHinted ? ', sugerido pela dica' : ''}`}
              className={`ar-btn ar-bay-btn ${isSelected ? 'is-selected' : ''} ${
                isSwapTarget ? 'is-swap-target' : ''
              } ${isDanger ? 'is-danger' : ''} ${isHinted ? 'is-hint' : ''}`}
              onClick={() => handleSlotClick(slotIdx)}
            >
              <span className="ar-bay-tag">
                {bay.label} ({bay.pos > 0 ? `+${bay.pos}` : bay.pos})
              </span>
              <span className="ar-bay-weight">{weight}t</span>
              <span className="ar-bay-note">
                {isSelected
                  ? 'Selecionado'
                  : isSwapTarget
                    ? 'Trocar aqui'
                    : bay.maxWeight
                      ? `Máx ${bay.maxWeight}t`
                      : 'Selecionar'}
              </span>
            </button>
          );
        })}
      </div>

      <div
        className={`ar-feedback ${solved ? 'ar-feedback-ok' : !overhangSafe ? 'ar-feedback-warn' : ''}`}
        role="status"
        aria-live="polite"
      >
        <ArrowRightLeft size={16} aria-hidden="true" style={{ flexShrink: 0 }} />
        <span>{feedbackText}</span>
      </div>

      <HintBanner hint={hint} />

      <div className="ar-footer">
        <span className="ar-pill">Trocas: {state.moves}</span>
        <div className="ar-footer-actions">
          <HintButton
            hintLevel={hintLevel}
            solved={solved}
            suggested={state.moves >= 4}
            onCycle={handleCycleHint}
          />
          <button
            type="button"
            className="ar-btn ar-btn-secondary"
            onClick={handleReset}
            disabled={solved || (state.moves === 0 && state.selectedSlot === null)}
          >
            <RotateCcw size={14} aria-hidden="true" />
            Recomeçar
          </button>
        </div>
      </div>
    </>
  );
}
