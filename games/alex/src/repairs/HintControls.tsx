import { Lightbulb, Sparkles } from 'lucide-react';
import type { HintLevel, RepairHint } from './logic';

export function HintBanner({ hint }: { hint: RepairHint<unknown> | null }) {
  if (!hint) return null;
  const isExact = hint.level === 2;
  return (
    <div
      className={`ar-hint-box ${isExact ? 'is-exact' : ''}`}
      role="status"
      aria-live="polite"
    >
      {isExact ? (
        <Sparkles size={16} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
      ) : (
        <Lightbulb size={16} aria-hidden="true" style={{ flexShrink: 0, marginTop: 2 }} />
      )}
      <div className="ar-hint-content">
        <span className="ar-hint-title">
          {hint.title} ({hint.level}/2)
        </span>
        <span>{hint.message}</span>
      </div>
    </div>
  );
}

export function HintButton({
  hintLevel,
  solved,
  suggested = false,
  onCycle,
}: {
  hintLevel: HintLevel;
  solved: boolean;
  suggested?: boolean;
  onCycle: () => void;
}) {
  const label =
    hintLevel === 0 ? 'Dica' : hintLevel === 1 ? 'Próximo passo' : 'Ocultar dica';

  return (
    <button
      type="button"
      className={`ar-btn ar-btn-secondary ar-btn-hint ${suggested && hintLevel === 0 ? 'is-suggested' : ''}`}
      onClick={onCycle}
      disabled={solved}
      aria-pressed={hintLevel > 0}
      aria-label={
        hintLevel === 0
          ? 'Ver pista contextual'
          : hintLevel === 1
            ? 'Mostrar próximo passo exato'
            : 'Ocultar dica'
      }
    >
      <Lightbulb size={14} aria-hidden="true" />
      {label}
    </button>
  );
}
