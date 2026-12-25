import type { LocalizedText } from '../i18n/translations';

/** Unified Keyboard, Mouse & Gamepad map shown in the "Controles" tab (covers both Act I & Act II). */
export const CONTROLS: { keys: string[]; action: LocalizedText }[] = [
  { keys: ['W A S D', '← ↑ ↓ →', 'L-Stick'], action: { pt: 'Mover', en: 'Move' } },
  {
    keys: ['Mouse', 'R-Stick'],
    action: { pt: 'Mirar habilidades / Dash (desktop / controle)', en: 'Aim skills / Dash (desktop / gamepad)' },
  },
  {
    keys: ['Espaço', 'Shift', 'A'],
    action: { pt: 'Dash / OLÉ! (buffer + cancela golpe)', en: 'Dash / OLÉ! (buffered + dash-cancel)' },
  },
  {
    keys: ['1', 'LMB', 'X'],
    action: {
      pt: 'Ato I: Corte Solar • Ato II: Comprar Vida / Apoio',
      en: 'Act I: Solar Arc • Act II: Heal / Support',
    },
  },
  {
    keys: ['2', 'RMB', 'Y'],
    action: { pt: 'Ato I: Lança Clara • Ato II: Apoio / Lei', en: 'Act I: Clear Lance • Act II: Support / Law' },
  },
  {
    keys: ['3', 'E', 'L', 'B'],
    action: {
      pt: 'Ato I: Impacto Cívico • Ato II: Aprovar Lei / Mutirão',
      en: 'Act I: Civic Slam • Act II: Law / Mutirão',
    },
  },
  {
    keys: ['4', 'Q', 'LB'],
    action: { pt: 'Ato I: Frasco Solar • Ato II: Mutirão', en: 'Act I: Solar Flask • Act II: Mutirão' },
  },
  {
    keys: ['1', '2', '3'],
    action: { pt: 'Escolher carta (subir de nível / lei)', en: 'Pick a card (level-up / law)' },
  },
  { keys: ['R'], action: { pt: 'Trocar cartas (reroll)', en: 'Reroll cards' } },
  { keys: ['M'], action: { pt: 'Mapa dos bairros / terraços', en: 'District / terrace map' } },
  { keys: ['Esc', 'P', 'Start'], action: { pt: 'Pausar / continuar', en: 'Pause / resume' } },
  { keys: ['Enter'], action: { pt: 'Jogar / jogar novamente / confirmar', en: 'Play / play again / confirm' } },
];
