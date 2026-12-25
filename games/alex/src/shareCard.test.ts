import { describe, expect, it } from 'vitest';
import { buildShareText, cardFilename, wrapLines } from './shareCard';

describe('shareCard', () => {
  it('wraps long Brazilian verdict quotes cleanly within character budgets', () => {
    const quote =
      'Escudo quebrado. Ninguém paga multa por obra atrasada, mas todo mundo ganha foto e aditivo por pedra fundamental.';
    const lines = wrapLines(quote, 36);
    expect(lines.length).toBeGreaterThanOrEqual(3);
    expect(lines.every((l) => l.length <= 36)).toBe(true);
    expect(lines.join(' ')).toBe(quote);
  });

  it('builds case and season filenames and share messages', () => {
    expect(cardFilename(1)).toBe('alex-caso-01.png');
    expect(cardFilename(0)).toBe('alex-temporada-01.png');

    const caseMsg = buildShareText({
      chapter: 1,
      title: 'A Obra Infinita',
      boss: 'Doutor Tapume',
      stars: 2,
      maxStars: 3,
      quote: 'Teste',
    });
    expect(caseMsg).toContain('Doutor Tapume');
    expect(caseMsg).toContain('★★☆');
    expect(caseMsg).toContain('alex-e-as-meias-verdades.pages.dev');

    const finaleMsg = buildShareText({
      chapter: 0,
      title: 'Lavamos a roupa suja!',
      stars: 18,
      maxStars: 18,
      quote: 'Fim',
    });
    expect(finaleMsg).toContain('18/18★');

    expect(cardFilename(-1)).toBe('alex-maratona-chefes.png');
    const rushMsg = buildShareText({
      chapter: -1,
      title: 'Maratona dos Chefes',
      stars: 3,
      maxStars: 3,
      quote: 'Seis chefes em sequência!',
      rushMedal: 'Ouro',
      rushTimeText: '01:42.5',
    });
    expect(rushMsg).toContain('Maratona dos Chefes');
    expect(rushMsg).toContain('Ouro');
    expect(rushMsg).toContain('01:42.5');
  });
});
