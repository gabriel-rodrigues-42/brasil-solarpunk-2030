import { getSkin, type SockSkinId } from './skins';

export type ShareCardInput = {
  chapter: number; // 1..6 for case verdict, 0 for season finale, -1 for boss rush, -2 for daily challenge, -3 for surfers
  title: string;
  boss?: string;
  stars: number;
  maxStars: number;
  quote: string;
  yarnEarned?: number;
  skin?: SockSkinId;
  rushMedal?: string;
  rushTimeText?: string;
  dailyCode?: string;
  surfersDist?: number;
  surfersScore?: number;
  surfersSmashed?: number;
  surfersMapId?: number;
  url?: string;
};

const DEFAULT_URL = 'alex-e-as-meias-verdades.pages.dev';

export function wrapLines(text: string, maxCharsPerLine: number): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (next.length > maxCharsPerLine && cur) {
      lines.push(cur);
      cur = w;
    } else {
      cur = next;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

export function cardFilename(chapter: number): string {
  if (chapter === -3) return 'alex-surfers-recorde.png';
  if (chapter === -2) return 'alex-desafio-diario.png';
  if (chapter < 0) return 'alex-maratona-chefes.png';
  return chapter > 0 ? `alex-caso-0${chapter}.png` : 'alex-temporada-01.png';
}

export function buildShareText(input: ShareCardInput): string {
  const base = input.url || `https://${DEFAULT_URL}`;
  if (input.chapter === -3) {
    const mapParam = typeof input.surfersMapId === 'number' ? `&map=${input.surfersMapId + 1}` : '';
    const link = input.url || `https://${DEFAULT_URL}/?mode=surfers${mapParam}`;
    return `Corri ${input.surfersDist ?? 0}m (${input.surfersScore ?? 0} pts) em "${input.title}" no Alex Surfers e quebrei ${input.surfersSmashed ?? 0} barricadas! Bata meu recorde: ${link}`;
  }
  if (input.chapter === -2) {
    const link = input.url || `https://${DEFAULT_URL}/?mode=daily`;
    return `Bati o Desafio Diário #${input.dailyCode ?? 'HOJE'} (${input.rushMedal ?? 'Medalha'}) em ${input.rushTimeText ?? ''} no Alex e as Meias-Verdades! Bata meu recorde: ${link}`;
  }
  if (input.chapter < 0) {
    const link = input.url || `https://${DEFAULT_URL}/?mode=rush`;
    return `Venci a Maratona dos Chefes (${input.rushMedal ?? 'Medalha'}) em ${input.rushTimeText ?? ''} no Alex e as Meias-Verdades! Bata meu recorde: ${link}`;
  }
  if (input.chapter > 0) {
    const link = input.url || `https://${DEFAULT_URL}/?case=${input.chapter}`;
    const starsStr = '★'.repeat(input.stars) + '☆'.repeat(Math.max(0, input.maxStars - input.stars));
    return `Desmascarei ${input.boss ?? 'o chefe'} em "${input.title}" (${starsStr}) no Alex e as Meias-Verdades! Jogue grátis: ${link}`;
  }
  return `Zerei a Temporada 1 de Alex e as Meias-Verdades com ${input.stars}/${input.maxStars}★! Jogue grátis: ${base}`;
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawStar(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, filled: boolean) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const angle = (Math.PI / 5) * i - Math.PI / 2;
    const rad = i % 2 === 0 ? r : r * 0.45;
    const x = cx + Math.cos(angle) * rad;
    const y = cy + Math.sin(angle) * rad;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = filled ? '#ffca44' : '#1b4760';
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = filled ? '#b96238' : '#3a718c';
  ctx.stroke();
}

function drawAlexMedallion(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  cool: boolean,
  skinId: SockSkinId = 0,
) {
  const skin = getSkin(skinId);
  ctx.save();
  // Drop shadow & terracotta rim
  ctx.beginPath();
  ctx.arc(cx, cy + 14, radius, 0, Math.PI * 2);
  ctx.fillStyle = '#b96238';
  ctx.fill();

  // Yellow gradient disc
  const grad = ctx.createLinearGradient(cx, cy - radius, cx, cy + radius);
  grad.addColorStop(0, '#ffdd74');
  grad.addColorStop(1, '#efa046');
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fillStyle = grad;
  ctx.fill();

  // Sunburst rays clipped inside disc
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius - 4, 0, Math.PI * 2);
  ctx.clip();

  ctx.fillStyle = 'rgba(255, 241, 173, 0.24)';
  for (let i = 0; i < 16; i++) {
    const a0 = (i * Math.PI * 2) / 16;
    const a1 = a0 + Math.PI / 16;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, radius * 1.15, a0, a1);
    ctx.closePath();
    ctx.fill();
  }

  // Dashed inner circle
  ctx.beginPath();
  ctx.arc(cx, cy, radius - 18, 0, Math.PI * 2);
  ctx.setLineDash([16, 12]);
  ctx.lineWidth = 5;
  ctx.strokeStyle = 'rgba(161, 80, 45, 0.45)';
  ctx.stroke();
  ctx.setLineDash([]);

  // Illustrated knitted Alex emerging cleanly from bottom rim
  const sx = cx;
  const sy = cy + 28;

  // Hair yarn strands
  ctx.strokeStyle = '#181a1d';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  [
    [-12, -135, -36, -188],
    [2, -140, 8, -198],
    [16, -134, 42, -182],
  ].forEach(([x1, y1, x2, y2]) => {
    ctx.beginPath();
    ctx.moveTo(sx + x1, sy + y1);
    ctx.quadraticCurveTo(sx + (x1 + x2) * 0.5, sy + (y1 + y2) * 0.5 - 12, sx + x2, sy + y2);
    ctx.stroke();
  });

  // Sock body + snout (uses equipped skin colors!)
  ctx.fillStyle = skin.id === 0 ? '#6c7075' : skin.baseHex;
  ctx.beginPath();
  ctx.moveTo(sx - 68, sy + radius);
  ctx.lineTo(sx - 64, sy + 18);
  ctx.quadraticCurveTo(sx - 92, sy - 8, sx - 76, sy - 46);
  ctx.quadraticCurveTo(sx - 66, sy - 140, sx, sy - 142);
  ctx.quadraticCurveTo(sx + 66, sy - 140, sx + 76, sy - 46);
  ctx.quadraticCurveTo(sx + 92, sy - 8, sx + 64, sy + 18);
  ctx.lineTo(sx + 68, sy + radius);
  ctx.closePath();
  ctx.fill();
  if (skin.id !== 0) {
    ctx.save();
    ctx.clip();
    ctx.fillStyle = skin.stripeA;
    ctx.fillRect(sx - 90, sy + 42, 180, 18);
    ctx.fillStyle = skin.stripeB;
    ctx.fillRect(sx - 90, sy + 64, 180, 12);
    ctx.fillStyle = skin.stripeA;
    ctx.fillRect(sx - 90, sy + 80, 180, 14);
    ctx.restore();
  }
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#2d3136';
  ctx.stroke();

  // Horizontal knit rib texture lines
  ctx.strokeStyle = 'rgba(35, 38, 42, 0.24)';
  ctx.lineWidth = 3;
  for (let y = sy - 110; y < sy + radius; y += 16) {
    ctx.beginPath();
    ctx.moveTo(sx - 68, y);
    ctx.lineTo(sx + 68, y);
    ctx.stroke();
  }

  // Expressive smile / mouth crease
  ctx.strokeStyle = '#6e1629';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(sx - 68, sy - 10);
  ctx.quadraticCurveTo(sx, sy + 16, sx + 68, sy - 10);
  ctx.stroke();

  // Eyes
  for (const ox of [-26, 26]) {
    ctx.beginPath();
    ctx.ellipse(sx + ox, sy - 64, 21, 18, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#fffdf5';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#24272b';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(sx + ox + 3, sy - 63, 8, 0, Math.PI * 2);
    ctx.fillStyle = '#15181c';
    ctx.fill();
  }

  // Asymmetric felt eyebrows
  ctx.strokeStyle = '#15181c';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(sx - 48, sy - 92);
  ctx.quadraticCurveTo(sx - 24, sy - 104, sx - 6, sy - 88);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(sx + 8, sy - 88);
  ctx.lineTo(sx + 48, sy - 88);
  ctx.stroke();

  if (cool) {
    // Cool wayfarer shades
    ctx.fillStyle = '#12151a';
    roundRectPath(ctx, sx - 66, sy - 76, 56, 38, 12);
    ctx.fill();
    roundRectPath(ctx, sx + 10, sy - 76, 56, 38, 12);
    ctx.fill();
    ctx.fillRect(sx - 12, sy - 68, 24, 9);
  } else {
    // Wise golden round glasses
    ctx.strokeStyle = '#f2c95c';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(sx - 30, sy - 58, 26, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(sx + 30, sy - 58, 26, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(sx - 4, sy - 58);
    ctx.lineTo(sx + 4, sy - 58);
    ctx.stroke();
  }

  ctx.restore();
  ctx.restore();
}

function getCardEyebrow(input: ShareCardInput): string {
  if (input.chapter === -3) return 'GALERA GAMES  •  ALEX SURFERS';
  if (input.chapter === -2) return `GALERA GAMES  •  DESAFIO DIÁRIO #${input.dailyCode ?? 'HOJE'}`;
  if (input.chapter < 0) return 'GALERA GAMES  •  MARATONA DOS CHEFES';
  if (input.chapter > 0) return `GALERA GAMES  •  CASO 0${input.chapter} ENCERRADO`;
  return 'GALERA GAMES  •  TEMPORADA 01';
}

function getCardSubtitle(input: ShareCardInput): string {
  if (input.chapter === -3) {
    return `${input.surfersDist ?? 0}M  •  ${input.surfersScore ?? 0} PTS  •  ${input.surfersSmashed ?? 0} BARRICADAS`;
  }
  if (input.chapter < 0) {
    return `TEMPO FINAL: ${input.rushTimeText ?? '--'}  •  ${(input.rushMedal ?? 'BRONZE').toUpperCase()}`;
  }
  if (input.boss) return `${input.boss.toUpperCase()} DESMASCARADO!`;
  return 'TODOS OS 6 CASOS DESVENDADOS!';
}

function getCardFooterLink(input: ShareCardInput): string {
  if (input.url) return input.url;
  if (input.chapter === -3) return `${DEFAULT_URL}/?mode=surfers`;
  if (input.chapter === -2) return `${DEFAULT_URL}/?mode=daily`;
  if (input.chapter < 0) return `${DEFAULT_URL}/?mode=rush`;
  return DEFAULT_URL;
}

export function renderVictoryCard(input: ShareCardInput): HTMLCanvasElement {
  const W = 1080;
  const H = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  // 1) Rich teal handcrafted background
  const bg = ctx.createRadialGradient(W * 0.55, H * 0.28, 60, W * 0.5, H * 0.5, H * 0.78);
  bg.addColorStop(0, '#2e9694');
  bg.addColorStop(0.55, '#146779');
  bg.addColorStop(1, '#102e44');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Dashed outer textile border
  roundRectPath(ctx, 34, 34, W - 68, H - 68, 44);
  ctx.setLineDash([18, 14]);
  ctx.lineWidth = 5;
  ctx.strokeStyle = 'rgba(255, 248, 204, 0.35)';
  ctx.stroke();
  ctx.setLineDash([]);

  // 2) Top studio eyebrow
  ctx.fillStyle = '#ffdf78';
  ctx.font = '900 28px Nunito, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(getCardEyebrow(input), W / 2, 96);

  // 3) Alex medallion
  drawAlexMedallion(ctx, W / 2, 305, 168, input.chapter <= 0, input.skin ?? 0);

  // 4) Main cream parchment card
  const cardX = 76;
  const cardY = 516;
  const cardW = W - 152;
  const cardH = 665;

  // Card drop shadow
  roundRectPath(ctx, cardX, cardY + 18, cardW, cardH, 42);
  ctx.fillStyle = '#0e2337';
  ctx.fill();
  roundRectPath(ctx, cardX, cardY + 10, cardW, cardH, 42);
  ctx.fillStyle = '#d89256';
  ctx.fill();

  roundRectPath(ctx, cardX, cardY, cardW, cardH, 42);
  ctx.fillStyle = '#fff5dc';
  ctx.fill();
  ctx.lineWidth = 8;
  ctx.strokeStyle = '#16344a';
  ctx.stroke();

  // Case title
  ctx.fillStyle = '#16344a';
  ctx.font = '700 54px Fredoka, Nunito, system-ui, sans-serif';
  ctx.fillText(input.title, W / 2, cardY + 84);

  // Subtitle / Boss unmasked
  ctx.fillStyle = '#b4442b';
  ctx.font = '900 30px Nunito, system-ui, sans-serif';
  ctx.fillText(getCardSubtitle(input), W / 2, cardY + 144);

  // Stars row
  if (input.maxStars <= 3) {
    const gap = 82;
    for (let i = 0; i < input.maxStars; i++) {
      drawStar(ctx, W / 2 + (i - 1) * gap, cardY + 220, 32, i < input.stars);
    }
  } else {
    ctx.fillStyle = '#b86527';
    ctx.font = '900 44px Fredoka, Nunito, system-ui, sans-serif';
    ctx.fillText(`★ ${input.stars} de ${input.maxStars} estrelas`, W / 2, cardY + 220);
  }

  // Quote parchment box
  const qX = cardX + 46;
  const qY = cardY + 284;
  const qW = cardW - 92;
  const qH = 248;
  roundRectPath(ctx, qX, qY, qW, qH, 26);
  ctx.fillStyle = '#ffe5ad';
  ctx.fill();
  ctx.setLineDash([14, 10]);
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#d9945b';
  ctx.stroke();
  ctx.setLineDash([]);

  const lines = wrapLines(`“${input.quote}”`, 36).slice(0, 5);
  ctx.fillStyle = '#16344a';
  ctx.font = '800 32px Nunito, system-ui, sans-serif';
  const lineH = 44;
  const startY = qY + qH / 2 - ((lines.length - 1) * lineH) / 2;
  lines.forEach((line, idx) => {
    ctx.fillText(line, W / 2, startY + idx * lineH);
  });

  // Reward badge
  if (typeof input.yarnEarned === 'number') {
    ctx.fillStyle = '#16344a';
    ctx.font = '900 30px Nunito, system-ui, sans-serif';
    ctx.fillText(`🧶 +${input.yarnEarned} novelos conquistados`, W / 2, cardY + 594);
  } else {
    ctx.fillStyle = '#16344a';
    ctx.font = '900 30px Nunito, system-ui, sans-serif';
    ctx.fillText('🧦 Alex e as Meias-Verdades • Temporada 1', W / 2, cardY + 594);
  }

  // 5) Footer CTA pill
  const ctaW = 790;
  const ctaH = 74;
  roundRectPath(ctx, (W - ctaW) / 2, 1226, ctaW, ctaH, 37);
  ctx.fillStyle = '#ffca44';
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#16344a';
  ctx.stroke();

  ctx.fillStyle = '#16344a';
  ctx.font = '900 28px Nunito, system-ui, sans-serif';
  ctx.fillText(`Bata meu recorde: ${getCardFooterLink(input)}`, W / 2, 1263);

  return canvas;
}

export async function shareVictoryCard(input: ShareCardInput): Promise<'shared' | 'downloaded' | 'unsupported'> {
  const canvas = renderVictoryCard(input);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) return 'unsupported';

  const filename = cardFilename(input.chapter);
  const text = buildShareText(input);

  try {
    const file = new File([blob], filename, { type: 'image/png' });
    if (typeof navigator !== 'undefined' && navigator.canShare?.({ files: [file] }) && navigator.share) {
      await navigator.share({
        title: 'Alex e as Meias-Verdades',
        text,
        files: [file],
      });
      return 'shared';
    }
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') return 'shared';
  }

  try {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    return 'downloaded';
  } catch {
    return 'unsupported';
  }
}
