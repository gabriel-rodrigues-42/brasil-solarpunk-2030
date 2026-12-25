import type { CSSProperties, ReactNode } from 'react';

/**
 * Scales a full-screen layer by `--ui-scale` (set by useUiScale: 1 on phones, up to 1.6 on big
 * desktop screens). The box is shrunk by the same factor before scaling, so it still fills its
 * fixed parent exactly and percentage / flex layouts inside work unchanged.
 */
const SCALED: CSSProperties = {
  width: 'calc(100% / var(--ui-scale, 1))',
  height: 'calc(100% / var(--ui-scale, 1))',
  transform: 'scale(var(--ui-scale, 1))',
  transformOrigin: '0 0',
};

export function UiScale({ className = '', children }: { className?: string; children: ReactNode }) {
  return (
    <div className={`absolute left-0 top-0 ${className}`} style={SCALED}>
      {children}
    </div>
  );
}
