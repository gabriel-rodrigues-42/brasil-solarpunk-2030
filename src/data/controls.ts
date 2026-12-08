import type { LocalizedText } from '../i18n/translations';

/** Keyboard map shown in the "Controles" tab. Keep in sync with ArenaScene.setupInputs and the React hotkeys. */
export const CONTROLS: { keys: string[]; action: LocalizedText }[] = [
  { keys: ['W A S D', '← ↑ ↓ →'], action: { pt: 'Mover', en: 'Move' } },
  { keys: ['Espaço', 'Shift'], action: { pt: 'Dash (atravessa balas)', en: 'Dash (passes through bullets)' } },
  { keys: ['1'], action: { pt: 'Comprar Vida', en: 'Buy Heal' } },
  { keys: ['2'], action: { pt: 'Chamar Apoio (aliado)', en: 'Call Support (ally)' } },
  { keys: ['3', 'L'], action: { pt: 'Aprovar Lei', en: 'Pass a Law' } },
  { keys: ['4', 'Q'], action: { pt: 'Mutirão', en: 'Mutirão' } },
  { keys: ['1', '2', '3'], action: { pt: 'Escolher carta (subir de nível / lei)', en: 'Pick a card (level-up / law)' } },
  { keys: ['R'], action: { pt: 'Trocar cartas (reroll)', en: 'Reroll cards' } },
  { keys: ['M'], action: { pt: 'Mapa dos bairros', en: 'District map' } },
  { keys: ['Esc', 'P'], action: { pt: 'Pausar / continuar', en: 'Pause / resume' } },
  { keys: ['Enter'], action: { pt: 'Jogar / jogar novamente / confirmar', en: 'Play / play again / confirm' } },
];
