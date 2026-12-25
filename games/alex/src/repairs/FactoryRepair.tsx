import { useEffect, useState, type MouseEvent } from 'react';
import { AlertTriangle, CalendarCheck, CheckCircle2, Factory, RotateCcw } from 'lucide-react';
import { HintBanner, HintButton } from './HintControls';
import { scheduleFocusRecovery } from './focus';
import {
  FACTORY_DAYS,
  FACTORY_DAY_QUOTAS,
  FACTORY_WORKERS,
  analyzeFactory,
  createFactoryState,
  getFactoryBurnoutCells,
  getFactoryHint,
  isFactoryCellLocked,
  toggleFactoryCell,
  type HintLevel,
} from './logic';
import type { ChapterRepairProps } from './types';

export function FactoryRepair({ solved, onComplete }: ChapterRepairProps) {
  const [state, setState] = useState(createFactoryState);
  const [hintLevel, setHintLevel] = useState<HintLevel>(0);

  const analysis = analyzeFactory(state.grid);
  const burnoutCells = getFactoryBurnoutCells(state.grid);
  const anyBurnout = analysis.rowBurnout.some(Boolean);
  const quotasOk = analysis.colQuotaOk.every(Boolean);
  const limitsOk = analysis.rowTargetOk.every(Boolean);
  const hint = !solved && hintLevel !== 0 ? getFactoryHint(state, hintLevel) : null;
  const hintedCell = hint?.level === 2 ? hint.target : undefined;

  useEffect(() => {
    if (analysis.solved && !solved) {
      setHintLevel(0);
      onComplete();
    }
  }, [analysis.solved, solved, onComplete]);

  const handleToggle = (r: number, c: number) => {
    if (solved) return;
    setState((prev) => toggleFactoryCell(prev, r, c));
    setHintLevel(0);
  };

  const handleReset = (e: MouseEvent<HTMLButtonElement>) => {
    if (solved) return;
    const root = e.currentTarget.closest('.ar-root') as HTMLElement | null;
    setState(createFactoryState());
    setHintLevel(0);
    scheduleFocusRecovery(root);
  };

  const handleCycleHint = () => {
    if (solved) return;
    setHintLevel((prev) => ((prev + 1) % 3) as HintLevel);
  };

  const feedbackText = solved
    ? 'Escala justa aprovada! Meta batida, folgas respeitadas e ninguém descosturado.'
    : anyBurnout
      ? 'Alerta de exaustão! Ninguém pode trabalhar 3 dias seguidos (células vermelhas).'
      : !quotasOk
        ? 'Ajuste a equipe para bater exatamente a Meta/dia na última linha.'
        : !limitsOk
          ? 'Confira a carga exata de turnos de cada pessoa (Lia 2, Beto 3, Zé 2).'
          : 'Quase lá!';

  return (
    <>
      <div className="ar-felt" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div className="ar-status-row">
          <span className={`ar-pill ${!anyBurnout ? 'ar-pill-ok' : 'ar-pill-warn'}`}>
            {!anyBurnout ? (
              <CheckCircle2 size={14} aria-hidden="true" />
            ) : (
              <AlertTriangle size={14} aria-hidden="true" />
            )}
            Máx. 2 dias seguidos
          </span>
          <span className={`ar-pill ${quotasOk && limitsOk ? 'ar-pill-ok' : ''}`}>
            <CalendarCheck size={14} aria-hidden="true" />
            Metas: {analysis.colQuotaOk.filter(Boolean).length}/4 dias
          </span>
        </div>

        <div className="ar-roster-wrap" role="grid" aria-label="Quadro de escala da fábrica">
          {/* Header row */}
          <div className="ar-roster-row" role="row">
            <div className="ar-roster-head ar-roster-head-left ar-roster-head-hide-mobile" role="columnheader">
              Operário
            </div>
            {FACTORY_DAYS.map((day) => (
              <div key={day} className="ar-roster-head" role="columnheader">
                {day}
              </div>
            ))}
            <div className="ar-roster-head ar-roster-head-hide-mobile" role="columnheader">
              Turnos
            </div>
          </div>

          {/* Worker rows */}
          {FACTORY_WORKERS.map((worker, r) => {
            const burnout = analysis.rowBurnout[r] ?? false;
            const rowCount = analysis.rowCounts[r] ?? 0;
            const rowOk = analysis.rowTargetOk[r] ?? false;

            return (
              <div key={worker.id} className="ar-roster-row ar-roster-worker-row" role="row">
                <div className="ar-roster-worker" role="rowheader">
                  <span>{worker.name}</span>
                  {burnout && <span className="ar-roster-sub">3 seguidos!</span>}
                </div>

                {FACTORY_DAYS.map((day, c) => {
                  const locked = isFactoryCellLocked(r, c);
                  const on = state.grid[r]?.[c] ?? false;
                  const cellBurnout = burnoutCells[r]?.[c] ?? false;
                  const isHinted = hintedCell?.row === r && hintedCell?.col === c;

                  if (locked) {
                    return (
                      <div
                        key={`${worker.id}-${day}`}
                        className="ar-shift-locked"
                        title={worker.lockReason}
                        role="gridcell"
                        aria-label={`${worker.name} na ${day}: folga fixa (${worker.lockReason})`}
                      >
                        <span>Folga</span>
                        <span style={{ fontSize: 9.5 }}>{worker.id === 'lia' ? 'Curso' : 'SUS'}</span>
                      </div>
                    );
                  }

                  return (
                    <button
                      key={`${worker.id}-${day}`}
                      type="button"
                      disabled={solved}
                      aria-pressed={on}
                      aria-label={`${worker.name} na ${day}: ${on ? 'Turno, toque para dar folga' : 'Folga, toque para escalar'}${cellBurnout ? ', parte de 3 dias seguidos' : ''}${isHinted ? ', sugerido pela dica' : ''}`}
                      className={`ar-btn ar-shift-btn ${
                        on ? (cellBurnout ? 'is-burnout' : 'is-on') : 'is-off'
                      } ${isHinted ? 'is-hint' : ''}`}
                      onClick={() => handleToggle(r, c)}
                    >
                      <span>{on ? 'Turno' : 'Folga'}</span>
                    </button>
                  );
                })}

                <div
                  className={`ar-quota-cell ar-worker-total ${rowOk && !burnout ? 'is-ok' : 'is-bad'}`}
                  aria-label={`Turnos de ${worker.name}: ${rowCount} de ${worker.targetShifts}`}
                >
                  <span className="ar-worker-total-label">Turnos </span>
                  {rowCount}/{worker.targetShifts}
                </div>
              </div>
            );
          })}

          {/* Daily quota footer row */}
          <div className="ar-roster-row" role="row">
            <div className="ar-roster-head ar-roster-head-left ar-roster-quota-label">
              Meta/dia
            </div>
            {FACTORY_DAYS.map((day, c) => {
              const count = analysis.colCounts[c] ?? 0;
              const quota = FACTORY_DAY_QUOTAS[c]!;
              const ok = analysis.colQuotaOk[c] ?? false;
              return (
                <div
                  key={`quota-${day}`}
                  className={`ar-quota-cell ${ok ? 'is-ok' : 'is-bad'}`}
                  aria-label={`Meta de ${day}: ${count} de ${quota} operários`}
                >
                  {count}/{quota}
                </div>
              );
            })}
            <div className="ar-roster-head ar-roster-head-hide-mobile" aria-hidden="true">
              4×3
            </div>
          </div>
        </div>
      </div>

      <div
        className={`ar-feedback ${solved ? 'ar-feedback-ok' : anyBurnout ? 'ar-feedback-warn' : ''}`}
        role="status"
        aria-live="polite"
      >
        <Factory size={16} aria-hidden="true" style={{ flexShrink: 0 }} />
        <span>{feedbackText}</span>
      </div>

      <HintBanner hint={hint} />

      <div className="ar-footer">
        <span className="ar-pill">Ajustes: {state.moves}</span>
        <div className="ar-footer-actions">
          <HintButton
            hintLevel={hintLevel}
            solved={solved}
            suggested={state.moves >= 5}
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
