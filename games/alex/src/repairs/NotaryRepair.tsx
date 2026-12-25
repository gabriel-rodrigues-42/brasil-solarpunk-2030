import { useEffect, useRef, useState, type MouseEvent } from 'react';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Coins,
  FileText,
  PenTool,
  RotateCcw,
  Stamp,
  Undo2,
} from 'lucide-react';
import { HintBanner, HintButton } from './HintControls';
import { scheduleFocusRecovery } from './focus';
import {
  NOTARY_STAMPS,
  applyNotaryStamp,
  createNotaryState,
  evaluateNotaryRules,
  getNotaryHint,
  isNotarySolved,
  undoNotaryStamp,
  type HintLevel,
  type StampId,
} from './logic';
import type { ChapterRepairProps } from './types';

function StampIcon({ id }: { id: StampId }) {
  switch (id) {
    case 'protocolo':
      return <FileText size={15} aria-hidden="true" />;
    case 'selo':
      return <Award size={15} aria-hidden="true" />;
    case 'taxa':
      return <Coins size={15} aria-hidden="true" />;
    case 'visto':
      return <Stamp size={15} aria-hidden="true" />;
    case 'firma':
      return <PenTool size={15} aria-hidden="true" />;
  }
}

export function NotaryRepair({ solved, onComplete }: ChapterRepairProps) {
  const [state, setState] = useState(createNotaryState);
  const [hintLevel, setHintLevel] = useState<HintLevel>(0);
  const [mistakes, setMistakes] = useState(0);

  const stampBtnRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const undoBtnRef = useRef<HTMLButtonElement | null>(null);

  const rules = evaluateNotaryRules(state.sequence);
  const complete = isNotarySolved(state.sequence);
  const hasFail = rules.some((r) => r.status === 'fail');
  const hint = !solved && hintLevel !== 0 ? getNotaryHint(state, hintLevel) : null;

  useEffect(() => {
    if (complete && !solved) {
      setHintLevel(0);
      onComplete();
    }
  }, [complete, solved, onComplete]);

  const handleStamp = (id: StampId, stampIndex: number, e: MouseEvent<HTMLButtonElement>) => {
    if (solved) return;
    const root = e.currentTarget.closest('.ar-root') as HTMLElement | null;
    const nextState = applyNotaryStamp(state, id);
    if (nextState === state) return;

    const nextRules = evaluateNotaryRules(nextState.sequence);
    const nextHasFail = nextRules.some((r) => r.status === 'fail');
    const nextSolved = isNotarySolved(nextState.sequence);

    setState(nextState);
    setHintLevel(0);
    if (nextHasFail) setMistakes((m) => m + 1);

    // Since this stamp button immediately disables, hand focus safely for gamepad/keyboard users
    if (!nextSolved) {
      if (nextHasFail || nextState.sequence.length >= NOTARY_STAMPS.length) {
        scheduleFocusRecovery(root, undoBtnRef.current);
      } else {
        let nextAvailable: HTMLButtonElement | null = null;
        for (let offset = 1; offset < NOTARY_STAMPS.length; offset++) {
          const candidateIdx = (stampIndex + offset) % NOTARY_STAMPS.length;
          const candidate = NOTARY_STAMPS[candidateIdx]!;
          if (!nextState.sequence.includes(candidate.id)) {
            nextAvailable = stampBtnRefs.current[candidateIdx] ?? null;
            break;
          }
        }
        scheduleFocusRecovery(root, nextAvailable);
      }
    }
  };

  const handleUndo = (e: MouseEvent<HTMLButtonElement>) => {
    if (solved || state.sequence.length === 0) return;
    const root = e.currentTarget.closest('.ar-root') as HTMLElement | null;
    const nextState = undoNotaryStamp(state);
    setState(nextState);

    // Keep level-2 hint open if more undos are still needed; otherwise dismiss
    if (hintLevel === 2) {
      const nextHint = getNotaryHint(nextState, 2);
      if (nextHint?.target?.action !== 'undo') {
        setHintLevel(0);
      }
    } else {
      setHintLevel(0);
    }

    if (nextState.sequence.length === 0) {
      scheduleFocusRecovery(root, stampBtnRefs.current[0] ?? null);
    }
  };

  const handleReset = (e: MouseEvent<HTMLButtonElement>) => {
    if (solved) return;
    const root = e.currentTarget.closest('.ar-root') as HTMLElement | null;
    setState(createNotaryState());
    setHintLevel(0);
    scheduleFocusRecovery(root, stampBtnRefs.current[0] ?? null);
  };

  const handleCycleHint = () => {
    if (solved) return;
    setHintLevel((prev) => ((prev + 1) % 3) as HintLevel);
  };

  const hintStampId =
    hint?.level === 2 && hint.target?.action === 'stamp' ? hint.target.stampId : null;
  const hintUndo = hint?.level === 2 && hint.target?.action === 'undo';

  const feedbackText = solved
    ? 'DEFERIDO! Alvará autenticado sem precisar voltar amanhã com 3 cópias.'
    : hasFail
      ? 'INDEFERIDO! Uma norma do mural foi quebrada. Use Desfazer para corrigir.'
      : state.sequence.length === 0
        ? 'Leia as 4 normas do mural e escolha qual carimbo abre o documento.'
        : `Carimbos aplicados: ${state.sequence.length} de 5. Tudo certo até aqui — escolha o ${state.sequence.length + 1}º.`;

  return (
    <>
      <div className="ar-felt" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {/* Official document with 5 stamp boxes */}
        <div className="ar-notary-doc">
          <div className="ar-doc-head">
            <span>REQUERIMENTO Nº 404-B • 2ª VIA</span>
            <span>{state.sequence.length}/5</span>
          </div>

          <div className="ar-stamp-slots" aria-label="Ordem dos carimbos aplicados">
            {[0, 1, 2, 3, 4].map((slot) => {
              const stampedId = state.sequence[slot];
              const def = NOTARY_STAMPS.find((s) => s.id === stampedId);
              const isNext = !solved && !hasFail && slot === state.sequence.length;
              return (
                <div
                  key={slot}
                  className={`ar-stamp-slot ${def ? 'is-filled' : ''} ${isNext ? 'is-next' : ''}`}
                  style={def ? { borderColor: def.color, color: def.color } : undefined}
                >
                  <span style={{ fontSize: 10, opacity: 0.78 }}>{slot + 1}º</span>
                  {def ? (
                    <>
                      <StampIcon id={def.id} />
                      <span className="ar-stamp-mark">{def.short}</span>
                    </>
                  ) : (
                    <span>{isNext ? 'Próximo' : 'Vazio'}</span>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* 4 live bureaucratic rules */}
        <ul className="ar-rules-list" aria-label="Normas do cartório">
          {rules.map((rule) => (
            <li
              key={rule.id}
              className={`ar-rule-item ${
                rule.status === 'pass' ? 'is-pass' : rule.status === 'fail' ? 'is-fail' : ''
              }`}
            >
              {rule.status === 'pass' ? (
                <CheckCircle2
                  size={15}
                  aria-hidden="true"
                  style={{ flexShrink: 0, marginTop: 1 }}
                />
              ) : rule.status === 'fail' ? (
                <AlertTriangle
                  size={15}
                  aria-hidden="true"
                  style={{ flexShrink: 0, marginTop: 1 }}
                />
              ) : (
                <span
                  aria-hidden="true"
                  style={{ fontWeight: 900, minWidth: 15, textAlign: 'center' }}
                >
                  •
                </span>
              )}
              <span>{rule.text}</span>
            </li>
          ))}
        </ul>
      </div>

      {/* 5 tactile rubber stamps */}
      <div className="ar-stamp-tray" role="group" aria-label="Carimbos disponíveis">
        {NOTARY_STAMPS.map((stamp, idx) => {
          const used = state.sequence.includes(stamp.id);
          const isHinted = hintStampId === stamp.id;
          return (
            <button
              key={stamp.id}
              ref={(el) => {
                stampBtnRefs.current[idx] = el;
              }}
              type="button"
              disabled={solved || used}
              className={`ar-btn ar-stamp-btn ${isHinted ? 'is-hint' : ''}`}
              style={{ borderColor: isHinted ? undefined : stamp.color, color: stamp.color }}
              onClick={(e) => handleStamp(stamp.id, idx, e)}
              aria-label={`Aplicar carimbo ${stamp.label}${isHinted ? ', sugerido pela dica' : ''}`}
            >
              <StampIcon id={stamp.id} />
              <span>{stamp.short}</span>
            </button>
          );
        })}
      </div>

      <div
        className={`ar-feedback ${solved ? 'ar-feedback-ok' : hasFail ? 'ar-feedback-warn' : ''}`}
        role="status"
        aria-live="polite"
      >
        <Stamp size={16} aria-hidden="true" style={{ flexShrink: 0 }} />
        <span>{feedbackText}</span>
      </div>

      <HintBanner hint={hint} />

      <div className="ar-footer">
        <span className="ar-pill">Fila: Guichê 13</span>
        <div className="ar-footer-actions">
          <HintButton
            hintLevel={hintLevel}
            solved={solved}
            suggested={hasFail || mistakes >= 2}
            onCycle={handleCycleHint}
          />
          <button
            ref={undoBtnRef}
            type="button"
            className={`ar-btn ar-btn-secondary ${hintUndo ? 'is-hint' : ''}`}
            onClick={handleUndo}
            disabled={solved || state.sequence.length === 0}
          >
            <Undo2 size={14} aria-hidden="true" />
            Desfazer
          </button>
          <button
            type="button"
            className="ar-btn ar-btn-secondary"
            onClick={handleReset}
            disabled={solved || state.sequence.length === 0}
          >
            <RotateCcw size={14} aria-hidden="true" />
            Recomeçar
          </button>
        </div>
      </div>
    </>
  );
}
