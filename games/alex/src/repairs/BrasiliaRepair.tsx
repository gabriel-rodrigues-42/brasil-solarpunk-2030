import { useEffect, useState, type MouseEvent } from 'react';
import { CheckCircle2, Clock, RotateCcw, Sparkles, Undo2 } from 'lucide-react';
import { HintBanner, HintButton } from './HintControls';
import { scheduleFocusRecovery } from './focus';
import {
  BRASILIA_GEARS,
  BRASILIA_LEVERS,
  BRASILIA_MOD,
  BRASILIA_STOPS,
  createBrasiliaState,
  getBrasiliaHint,
  getBrasiliaStepsToZero,
  isBrasiliaSolved,
  pullBrasiliaLever,
  undoBrasiliaLever,
  type HintLevel,
} from './logic';
import type { ChapterRepairProps } from './types';

const GEAR_CX = [72, 180, 288] as const;
const GEAR_CY = 96;
const GEAR_R = 40;

export function BrasiliaRepair({ solved, onComplete }: ChapterRepairProps) {
  const [state, setState] = useState(createBrasiliaState);
  const [previewLever, setPreviewLever] = useState<number | null>(null);
  const [hintLevel, setHintLevel] = useState<HintLevel>(0);

  const complete = isBrasiliaSolved(state.dials);
  const alignedCount = state.dials.filter((d) => d === 0).length;
  const hint = !solved && hintLevel !== 0 ? getBrasiliaHint(state, hintLevel) : null;
  const hintedLeverIdx = hint?.level === 2 ? (hint.target?.leverIdx ?? null) : null;

  useEffect(() => {
    if (complete && !solved) {
      setHintLevel(0);
      onComplete();
    }
  }, [complete, solved, onComplete]);

  const handlePull = (leverIdx: number) => {
    if (solved) return;
    setState((prev) => pullBrasiliaLever(prev, leverIdx));
    setHintLevel(0);
  };

  const handleUndo = (e: MouseEvent<HTMLButtonElement>) => {
    if (solved || state.history.length === 0) return;
    const root = e.currentTarget.closest('.ar-root') as HTMLElement | null;
    const next = undoBrasiliaLever(state);
    setState(next);
    setHintLevel(0);
    if (next.history.length === 0) {
      scheduleFocusRecovery(root);
    }
  };

  const handleReset = (e: MouseEvent<HTMLButtonElement>) => {
    if (solved) return;
    const root = e.currentTarget.closest('.ar-root') as HTMLElement | null;
    setState(createBrasiliaState());
    setPreviewLever(null);
    setHintLevel(0);
    scheduleFocusRecovery(root);
  };

  const handleCycleHint = () => {
    if (solved) return;
    setHintLevel((prev) => ((prev + 1) % 3) as HintLevel);
  };

  const previewDeltas = previewLever !== null ? BRASILIA_LEVERS[previewLever]!.deltas : null;

  const feedbackText = solved
    ? 'Loop temporal quebrado! Os três poderes alinharam em 2030 e o futuro começou.'
    : previewLever !== null
      ? `"${BRASILIA_LEVERS[previewLever]!.label}" gira: ${BRASILIA_GEARS.map((g, gi) => {
          const d = BRASILIA_LEVERS[previewLever]!.deltas[gi]!;
          if (d === 0) return '';
          const nextStop = BRASILIA_STOPS[(state.dials[gi]! + d) % BRASILIA_MOD];
          return `${g.name} +${d} (→ ${nextStop})`;
        })
          .filter(Boolean)
          .join(' e ')}.`
      : `Alinhe os 3 ponteiros no topo (2030 ★). Alinhados agora: ${alignedCount}/3.`;

  return (
    <>
      <div className="ar-felt ar-felt-dark">
        <div className="ar-status-row" style={{ marginBottom: 6 }}>
          <span className={`ar-pill ${alignedCount === 3 ? 'ar-pill-ok' : ''}`}>
            {alignedCount === 3 ? (
              <CheckCircle2 size={14} aria-hidden="true" />
            ) : (
              <Sparkles size={14} aria-hidden="true" />
            )}
            Alinhados em 2030 ★: {alignedCount}/3
          </span>
          <span className="ar-pill">
            <Clock size={14} aria-hidden="true" />
            Ações: {state.history.length}
          </span>
        </div>

        <svg
          className="ar-clock-svg"
          viewBox="0 0 360 150"
          role="img"
          aria-label={`Relógio de Brasília: Planalto em ${BRASILIA_STOPS[state.dials[0]]}, Congresso em ${BRASILIA_STOPS[state.dials[1]]}, Supremo em ${BRASILIA_STOPS[state.dials[2]]}`}
        >
          {/* Stylized twin-domes silhouette */}
          <path
            d="M 110 28 A 34 20 0 0 1 178 28 Z"
            fill="rgba(255,245,220,0.12)"
            stroke="rgba(255,245,220,0.28)"
            strokeWidth="1.5"
          />
          <path
            d="M 186 15 A 34 20 0 0 0 254 15 Z"
            fill="rgba(255,245,220,0.12)"
            stroke="rgba(255,245,220,0.28)"
            strokeWidth="1.5"
          />

          {/* Coupling brass rod */}
          <line
            x1={GEAR_CX[0]}
            y1={GEAR_CY}
            x2={GEAR_CX[2]}
            y2={GEAR_CY}
            stroke="rgba(255, 217, 125, 0.35)"
            strokeWidth="4"
            strokeDasharray="6 4"
          />

          {BRASILIA_GEARS.map((gear, idx) => {
            const cx = GEAR_CX[idx]!;
            const val = state.dials[idx]!;
            const isAligned = val === 0;
            const angleDeg = (val * 360) / BRASILIA_MOD;
            const delta = previewDeltas ? previewDeltas[idx]! : 0;

            return (
              <g key={gear.id}>
                {/* Preview delta pill placed cleanly above target text */}
                {delta > 0 && (
                  <g>
                    <rect x={cx - 17} y="16" width="34" height="18" rx="9" fill="#ffd166" />
                    <text
                      x={cx}
                      y="29"
                      textAnchor="middle"
                      fill="#18354a"
                      fontSize="12"
                      fontWeight="900"
                    >
                      +{delta}
                    </text>
                  </g>
                )}

                {/* Gear outer ring */}
                <circle
                  cx={cx}
                  cy={GEAR_CY}
                  r={GEAR_R}
                  fill="#173245"
                  stroke={isAligned ? '#5ae4c8' : delta > 0 ? '#ffd166' : gear.color}
                  strokeWidth={isAligned || delta > 0 ? '4.2' : '3'}
                  strokeDasharray="8 4"
                />
                <circle
                  cx={cx}
                  cy={GEAR_CY}
                  r={GEAR_R - 7}
                  fill="#fff5dc"
                  stroke="#18354a"
                  strokeWidth="2"
                />

                {/* 5 stop dots */}
                {[0, 1, 2, 3, 4].map((stop) => {
                  const rad = ((stop * 72 - 90) * Math.PI) / 180;
                  const sx = cx + Math.cos(rad) * 26;
                  const sy = GEAR_CY + Math.sin(rad) * 26;
                  return (
                    <circle
                      key={stop}
                      cx={sx}
                      cy={sy}
                      r={stop === 0 ? 5 : 2.8}
                      fill={stop === 0 ? '#d98f2b' : '#8da3b3'}
                    />
                  );
                })}

                {/* Top 2030 target marker */}
                <text
                  x={cx}
                  y={GEAR_CY - 45}
                  textAnchor="middle"
                  fill={isAligned ? '#5ae4c8' : '#ffd166'}
                  fontSize="10.5"
                  fontWeight="800"
                >
                  ★ 2030
                </text>

                {/* Rotating hand */}
                <g
                  style={{
                    transform: `rotate(${angleDeg}deg)`,
                    transformOrigin: `${cx}px ${GEAR_CY}px`,
                    transition: 'transform 220ms cubic-bezier(.22,1.2,.36,1)',
                  }}
                >
                  <line
                    x1={cx}
                    y1={GEAR_CY + 6}
                    x2={cx}
                    y2={GEAR_CY - 25}
                    stroke={isAligned ? '#247d60' : '#c94c3e'}
                    strokeWidth="4.4"
                    strokeLinecap="round"
                  />
                  <circle cx={cx} cy={GEAR_CY} r="5.5" fill="#18354a" />
                </g>
              </g>
            );
          })}
        </svg>

        {/* Crisp HTML gear readout for 320px mobile legibility & live step distance */}
        <div className="ar-gear-readout" aria-label="Estado atual das engrenagens">
          {BRASILIA_GEARS.map((gear, idx) => {
            const val = state.dials[idx]!;
            const isAligned = val === 0;
            const stepsLeft = getBrasiliaStepsToZero(val);
            const delta = previewDeltas ? previewDeltas[idx]! : 0;
            const nextStop = delta > 0 ? BRASILIA_STOPS[(val + delta) % BRASILIA_MOD] : null;
            return (
              <div
                key={gear.id}
                className={`ar-gear-card ${isAligned ? 'is-aligned' : ''} ${delta > 0 ? 'is-preview' : ''}`}
              >
                <span className="ar-gear-name">{gear.name}</span>
                <span className="ar-gear-stop">{BRASILIA_STOPS[val]}</span>
                <span className="ar-gear-meta">
                  {nextStop
                    ? `→ ${nextStop}`
                    : isAligned
                      ? 'Alinhado!'
                      : `Falta +${stepsLeft}`}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* 3 coupled policy levers */}
      <div className="ar-lever-grid" role="group" aria-label="Alavancas do relógio político">
        {BRASILIA_LEVERS.map((lever, idx) => {
          const isHinted = hintedLeverIdx === idx;
          return (
            <button
              key={lever.id}
              type="button"
              disabled={solved}
              className={`ar-btn ar-lever-btn ${isHinted ? 'is-hint' : ''}`}
              onClick={() => handlePull(idx)}
              onMouseEnter={() => setPreviewLever(idx)}
              onMouseLeave={() => setPreviewLever((cur) => (cur === idx ? null : cur))}
              onFocus={() => setPreviewLever(idx)}
              onBlur={() => setPreviewLever((cur) => (cur === idx ? null : cur))}
              aria-label={`Acionar ${lever.label}: ${BRASILIA_GEARS.map((g, gi) =>
                lever.deltas[gi]! > 0 ? `${g.name} mais ${lever.deltas[gi]}` : '',
              )
                .filter(Boolean)
                .join(', ')}${isHinted ? ', sugerido pela dica' : ''}`}
            >
              <span className="ar-lever-name">{lever.label}</span>
              <span className="ar-lever-badges">
                {BRASILIA_GEARS.map((gear, gi) => {
                  const d = lever.deltas[gi]!;
                  if (d === 0) return null;
                  return (
                    <span
                      key={gear.id}
                      className="ar-delta-chip"
                      style={{ backgroundColor: gear.color }}
                    >
                      {gear.name.slice(0, 4)} +{d}
                    </span>
                  );
                })}
              </span>
            </button>
          );
        })}
      </div>

      <div
        className={`ar-feedback ${solved ? 'ar-feedback-ok' : ''}`}
        role="status"
        aria-live="polite"
      >
        <Clock size={16} aria-hidden="true" style={{ flexShrink: 0 }} />
        <span>{feedbackText}</span>
      </div>

      <HintBanner hint={hint} />

      <div className="ar-footer">
        <span className="ar-pill">Ordem não importa</span>
        <div className="ar-footer-actions">
          <HintButton
            hintLevel={hintLevel}
            solved={solved}
            suggested={state.history.length >= 5}
            onCycle={handleCycleHint}
          />
          <button
            type="button"
            className="ar-btn ar-btn-secondary"
            onClick={handleUndo}
            disabled={solved || state.history.length === 0}
          >
            <Undo2 size={14} aria-hidden="true" />
            Desfazer
          </button>
          <button
            type="button"
            className="ar-btn ar-btn-secondary"
            onClick={handleReset}
            disabled={solved || state.history.length === 0}
          >
            <RotateCcw size={14} aria-hidden="true" />
            Recomeçar
          </button>
        </div>
      </div>
    </>
  );
}
