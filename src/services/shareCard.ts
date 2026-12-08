import { UI_STRINGS, tText, type Lang } from '../i18n/translations';
import type { RunSummary } from '../game/types';
import { track } from './analytics';
import { getMap } from '../data/maps';

/** The map's own meter name ("Solarpunk", "Floresta em pé", "Votos no plenário"). */
const meterName = (summary: RunSummary, lang: Lang) => getMap(summary.mapId).progressLabel[lang];

export function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/** Score/number with the player's locale grouping (1.234 in PT, 1,234 in EN). */
export function formatScore(n: number, lang: Lang): string {
  return n.toLocaleString(lang === 'pt' ? 'pt-BR' : 'en-US');
}

export function buildChallengeGameUrl(summary: RunSummary, playerName: string): string {
  const base =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}`
      : 'https://gabriel-rodrigues.com/';
  const params = new URLSearchParams();
  params.set('desafio', String(summary.score));
  params.set('cidade', summary.citySlug);
  if (playerName.trim()) {
    params.set('por', playerName.trim().slice(0, 20));
  }
  return `${base}?${params.toString()}`;
}

export function buildShareText(summary: RunSummary, playerName: string, lang: Lang): string {
  const gameUrl = buildChallengeGameUrl(summary, playerName);
  const pts = formatScore(summary.score, lang);
  const pct = Math.round(summary.solarpunkPct);

  if (lang === 'pt') {
    return (
      `Fiz ${pts} pts e deixei ${summary.cityName} em ${pct}% ${meterName(summary, 'pt')} (${summary.lawsPassed.length} leis aprovadas)! ` +
      `Consegue bater meu recorde? ${gameUrl}`
    );
  }
  return (
    `I scored ${pts} pts and got ${summary.cityName} to ${pct}% ${meterName(summary, 'en')} (${summary.lawsPassed.length} laws passed)! ` +
    `Can you beat my score? ${gameUrl}`
  );
}

export function buildWhatsAppShareUrl(summary: RunSummary, playerName: string, lang: Lang): string {
  return `https://wa.me/?text=${encodeURIComponent(buildShareText(summary, playerName, lang))}`;
}

/**
 * Uses native Web Share API with the PNG card attached when supported (iOS/Android),
 * falling back cleanly to WhatsApp link sharing on desktop browsers.
 */
export async function shareRunWithCard(
  summary: RunSummary,
  playerName: string,
  cardDataUrl: string,
  lang: Lang,
): Promise<'native' | 'whatsapp'> {
  const text = buildShareText(summary, playerName, lang);
  const url = buildChallengeGameUrl(summary, playerName);
  track('share_click', { score: summary.score, victory: summary.isVictoryEnd });

  try {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function' && cardDataUrl) {
      const res = await fetch(cardDataUrl);
      const blob = await res.blob();
      const file = new File([blob], `brasil-solarpunk-${summary.citySlug}-${summary.score}.png`, {
        type: 'image/png',
      });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: 'Brasil Solarpunk 2030',
          text,
          files: [file],
        });
        return 'native';
      }
      await navigator.share({ title: 'Brasil Solarpunk 2030', text, url });
      return 'native';
    }
  } catch {
    // user cancelled or browser rejected files -> fall back to WhatsApp
  }

  window.open(buildWhatsAppShareUrl(summary, playerName, lang), '_blank', 'noopener,noreferrer');
  return 'whatsapp';
}

export function generateShareCardDataUrl(
  summary: RunSummary,
  playerName: string,
  realDeedsCount: number,
  lang: Lang,
): string {
  const width = 1080;
  const height = 1080;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  // Rich Solarpunk gradient background
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#061914');
  bg.addColorStop(0.55, '#0e3c2e');
  bg.addColorStop(1, '#166544');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Warm sun burst top-right
  const glow = ctx.createRadialGradient(880, 180, 20, 880, 180, 440);
  glow.addColorStop(0, 'rgba(250, 204, 21, 0.42)');
  glow.addColorStop(0.5, 'rgba(52, 211, 153, 0.16)');
  glow.addColorStop(1, 'rgba(14, 60, 46, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  // Gold metallic border frame
  ctx.strokeStyle = 'rgba(250, 204, 21, 0.55)';
  ctx.lineWidth = 4;
  ctx.strokeRect(36, 36, width - 72, height - 72);

  // Daily Brazilian City Tag
  ctx.fillStyle = '#facc15';
  ctx.font = 'bold 28px system-ui, -apple-system, sans-serif';
  ctx.fillText(
    `${getMap(summary.mapId).id === 'goiania' ? (lang === 'pt' ? 'CIDADE DO DIA' : 'CITY OF THE DAY') : `${lang === 'pt' ? 'MAPA' : 'MAP'} ${getMap(summary.mapId).order}`}: ${summary.cityName.toUpperCase()}  •  GABRIEL-RODRIGUES.COM`,
    78,
    108,
  );

  // Main Title
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 66px system-ui, -apple-system, sans-serif';
  ctx.fillText(tText(UI_STRINGS.titleMain, lang), 78, 192);

  ctx.fillStyle = '#6ee7b7';
  ctx.font = '700 32px system-ui, -apple-system, sans-serif';
  const sub = playerName
    ? `${playerName}  •  ${formatTime(summary.timeSurvivedSec)}`
    : `${summary.cityName}  •  ${formatTime(summary.timeSurvivedSec)}`;
  ctx.fillText(sub, 78, 246);

  // Before/After Solarpunk Meter Hero Box
  ctx.fillStyle = 'rgba(5, 22, 17, 0.72)';
  ctx.beginPath();
  ctx.roundRect(78, 290, width - 156, 178, 24);
  ctx.fill();
  ctx.strokeStyle = 'rgba(52, 211, 153, 0.55)';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.fillStyle = '#a7f3d0';
  ctx.font = 'bold 25px system-ui, -apple-system, sans-serif';
  ctx.fillText(
    lang === 'pt'
      ? `${meterName(summary, 'pt').toUpperCase()} — ${summary.cityName.toUpperCase()}`
      : `${meterName(summary, 'en').toUpperCase()} — ${summary.cityName.toUpperCase()}`,
    112,
    344,
  );

  ctx.fillStyle = '#fde047';
  ctx.font = '900 74px system-ui, -apple-system, sans-serif';
  ctx.fillText(`${Math.round(summary.solarpunkPct)}%`, 112, 428);

  const barX = 365;
  const barY = 384;
  const barW = 580;
  const barH = 38;
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.beginPath();
  ctx.roundRect(barX, barY, barW, barH, 19);
  ctx.fill();

  const fillGrad = ctx.createLinearGradient(barX, 0, barX + barW, 0);
  fillGrad.addColorStop(0, '#10b981');
  fillGrad.addColorStop(1, '#facc15');
  ctx.fillStyle = fillGrad;
  const pct = Math.min(1, Math.max(0.04, summary.solarpunkPct / 100));
  ctx.beginPath();
  ctx.roundRect(barX, barY, barW * pct, barH, 19);
  ctx.fill();

  // 2x2 Stat Grid
  const stats = [
    {
      label: lang === 'pt' ? 'PONTUAÇÃO' : 'SCORE',
      value: formatScore(summary.score, lang),
      accent: '#fde047',
    },
    {
      label: lang === 'pt' ? 'GRATIDÃO GERADA' : 'GRATITUDE EARNED',
      value: `${summary.gratitudeEarned}`,
      accent: '#fbbf24',
    },
    {
      label: lang === 'pt' ? 'LEIS APROVADAS' : 'LAWS PASSED',
      value: `${summary.lawsPassed.length}/8`,
      accent: '#38bdf8',
    },
    {
      label: lang === 'pt' ? 'PROBLEMAS RESOLVIDOS' : 'PROBLEMS FIXED',
      value: `${summary.problemsFixed}`,
      accent: '#34d399',
    },
  ];

  stats.forEach((st, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const x = 78 + col * 476;
    const y = 505 + row * 182;
    ctx.fillStyle = 'rgba(5, 22, 17, 0.65)';
    ctx.beginPath();
    ctx.roundRect(x, y, 448, 152, 22);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#cbd5e1';
    ctx.font = 'bold 23px system-ui, -apple-system, sans-serif';
    ctx.fillText(st.label, x + 32, y + 50);

    ctx.fillStyle = st.accent;
    ctx.font = '900 58px system-ui, -apple-system, sans-serif';
    ctx.fillText(st.value, x + 32, y + 120);
  });

  // Challenge Footer CTA
  ctx.fillStyle = 'rgba(250, 204, 21, 0.16)';
  ctx.beginPath();
  ctx.roundRect(78, 892, width - 156, 108, 22);
  ctx.fill();
  ctx.strokeStyle = 'rgba(250, 204, 21, 0.5)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#fef08a';
  ctx.font = 'bold 28px system-ui, -apple-system, sans-serif';
  ctx.fillText(
    lang === 'pt'
      ? `Consegue bater ${summary.score.toLocaleString('pt-BR')} pts em ${summary.cityName}? • ${realDeedsCount} ações reais`
      : `Can you beat ${summary.score.toLocaleString('en-US')} pts in ${summary.cityName}? • ${realDeedsCount} real deeds`,
    112,
    956,
  );

  return canvas.toDataURL('image/png');
}
