import * as THREE from 'three';

type TextureKey =
  | 'feltBump'
  | 'linenBump'
  | 'azulejoMint'
  | 'caquinhoTerracotta'
  | 'dirtConcrete'
  | 'granilite'
  | 'wetCobble'
  | 'herringboneParquet'
  | 'factorySlate'
  | 'brasiliaTravertine'
  | 'athosMural'
  | 'portalVortex'
  | 'tvBars'
  | 'queueSign'
  | 'kpiChart'
  | 'brazilFlag'
  | 'calcadaoWave'
  | 'stuccoWall'
  | 'clayRoof'
  | 'clayRoofBump'
  | 'woodPlank'
  | 'brickFacade'
  | 'litWindow';

const textureCache = new Map<string, THREE.CanvasTexture>();

function createCanvas(size: number): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
} | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  return { canvas, ctx };
}

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function drawTextileGrain(
  ctx: CanvasRenderingContext2D,
  size: number,
  seed: number,
  alpha = 0.06,
  step = 4,
): void {
  const rand = seededRand(seed);
  for (let y = 0; y < size; y += step) {
    ctx.fillStyle = rand() > 0.5 ? `rgba(255,255,255,${alpha})` : `rgba(40,25,15,${alpha})`;
    ctx.fillRect(0, y, size, 1);
  }
  for (let x = 0; x < size; x += step) {
    ctx.fillStyle = rand() > 0.5 ? `rgba(255,255,255,${alpha * 0.85})` : `rgba(40,25,15,${alpha * 0.85})`;
    ctx.fillRect(x, 0, 1, size);
  }
}

function drawStitchDashedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
  dash = 6,
  gap = 5,
): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  ctx.setLineDash([dash, gap]);
  ctx.strokeRect(x, y, w, h);
  ctx.restore();
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  isColor: boolean,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.needsUpdate = true;
  return tex;
}

export function getTexture(
  key: TextureKey,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture | null {
  const cacheId = `${key}:${repeatX}:${repeatY}`;
  const existing = textureCache.get(cacheId);
  if (existing) return existing;

  const isArch =
    key === 'stuccoWall' ||
    key === 'clayRoof' ||
    key === 'clayRoofBump' ||
    key === 'woodPlank' ||
    key === 'brickFacade';
  const size = isArch ? 512 : 256;
  const pair = createCanvas(size);
  if (!pair) return null;
  const { canvas, ctx } = pair;
  let isColor = true;

  switch (key) {
    case 'feltBump': {
      isColor = false;
      const rand = seededRand(101);
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, size, size);
      for (let i = 0; i < 2400; i++) {
        const x = rand() * size;
        const y = rand() * size;
        const len = 3 + rand() * 8;
        const angle = rand() * Math.PI * 2;
        const shade = Math.floor(95 + rand() * 70);
        ctx.strokeStyle = `rgb(${shade},${shade},${shade})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + Math.cos(angle) * len, y + Math.sin(angle) * len);
        ctx.stroke();
      }
      break;
    }

    case 'linenBump': {
      isColor = false;
      ctx.fillStyle = '#7e7e7e';
      ctx.fillRect(0, 0, size, size);
      for (let y = 0; y < size; y += 4) {
        ctx.fillStyle = y % 8 === 0 ? '#969696' : '#6c6c6c';
        ctx.fillRect(0, y, size, 2);
      }
      for (let x = 0; x < size; x += 4) {
        ctx.fillStyle = x % 8 === 0 ? 'rgba(175,175,175,0.55)' : 'rgba(90,90,90,0.55)';
        ctx.fillRect(x, 0, 2, size);
      }
      break;
    }

    case 'azulejoMint': {
      // Classic Brazilian retro laundry mint & cream quilted tiles
      ctx.fillStyle = '#eef5ef';
      ctx.fillRect(0, 0, size, size);
      const tile = 64;
      for (let gy = 0; gy < 4; gy++) {
        for (let gx = 0; gx < 4; gx++) {
          const x = gx * tile;
          const y = gy * tile;
          const alt = (gx + gy) % 2 === 0;
          ctx.fillStyle = alt ? '#e8f3eb' : '#d5eadc';
          ctx.fillRect(x + 2, y + 2, tile - 4, tile - 4);

          // Tiny diamond embroidered tile motif
          ctx.fillStyle = alt ? '#8ac4b2' : '#f4e4c1';
          ctx.beginPath();
          ctx.moveTo(x + tile * 0.5, y + tile * 0.34);
          ctx.lineTo(x + tile * 0.66, y + tile * 0.5);
          ctx.lineTo(x + tile * 0.5, y + tile * 0.66);
          ctx.lineTo(x + tile * 0.34, y + tile * 0.5);
          ctx.closePath();
          ctx.fill();

          drawStitchDashedRect(ctx, x + 5, y + 5, tile - 10, tile - 10, 'rgba(95,135,120,0.28)', 4, 4);
        }
      }
      ctx.strokeStyle = '#c4d8cc';
      ctx.lineWidth = 3;
      for (let i = 0; i <= size; i += tile) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i, size);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, i);
        ctx.lineTo(size, i);
        ctx.stroke();
      }
      drawTextileGrain(ctx, size, 202, 0.04, 4);
      break;
    }

    case 'caquinhoTerracotta': {
      // Iconic Brazilian quintal red terracotta shard floor (piso de caquinho)
      const rand = seededRand(303);
      ctx.fillStyle = '#d6c8b4';
      ctx.fillRect(0, 0, size, size);
      const palette = ['#c75b3f', '#b84b32', '#d46b48', '#a8442e', '#d97a54'];
      const cells = 6;
      const step = size / cells;
      for (let gy = 0; gy < cells; gy++) {
        for (let gx = 0; gx < cells; gx++) {
          const cx = (gx + 0.5) * step;
          const cy = (gy + 0.5) * step;
          ctx.fillStyle = palette[Math.floor(rand() * palette.length)];
          ctx.beginPath();
          const sides = 5 + Math.floor(rand() * 2);
          for (let s = 0; s < sides; s++) {
            const ang = (s / sides) * Math.PI * 2 + rand() * 0.35;
            const r = step * (0.34 + rand() * 0.14);
            const px = cx + Math.cos(ang) * r;
            const py = cy + Math.sin(ang) * r;
            if (s === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.fill();
        }
      }
      drawTextileGrain(ctx, size, 304, 0.05, 4);
      break;
    }

    case 'dirtConcrete': {
      // Construction site ochre earth & patched stitched concrete
      const rand = seededRand(404);
      ctx.fillStyle = '#c9a37b';
      ctx.fillRect(0, 0, size, size);
      for (let i = 0; i < 450; i++) {
        const x = rand() * size;
        const y = rand() * size;
        const r = 2 + rand() * 10;
        ctx.fillStyle =
          rand() > 0.5 ? 'rgba(181,132,88,0.22)' : 'rgba(220,192,155,0.22)';
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
      // Subtle concrete slab seam stitches
      ctx.strokeStyle = 'rgba(120,92,68,0.32)';
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 6]);
      ctx.strokeRect(4, 4, size - 8, size - 8);
      ctx.setLineDash([]);
      drawTextileGrain(ctx, size, 405, 0.06, 4);
      break;
    }

    case 'granilite': {
      // Brazilian public office / cartório speckled granilite terrazzo
      const rand = seededRand(505);
      ctx.fillStyle = '#ded8c8';
      ctx.fillRect(0, 0, size, size);
      const chips = ['#7b8577', '#b5aa94', '#5c584e', '#f2ede0', '#9ea694', '#8e6c54'];
      for (let i = 0; i < 750; i++) {
        ctx.fillStyle = chips[Math.floor(rand() * chips.length)];
        const x = rand() * size;
        const y = rand() * size;
        const w = 2 + rand() * 5;
        const h = 2 + rand() * 5;
        ctx.fillRect(x, y, w, h);
      }
      // Brass terrazzo divider joints
      ctx.strokeStyle = '#b89a5a';
      ctx.lineWidth = 3;
      ctx.strokeRect(1.5, 1.5, size - 3, size - 3);
      ctx.beginPath();
      ctx.moveTo(size / 2, 0);
      ctx.lineTo(size / 2, size);
      ctx.moveTo(0, size / 2);
      ctx.lineTo(size, size / 2);
      ctx.stroke();
      drawTextileGrain(ctx, size, 506, 0.04, 4);
      break;
    }

    case 'wetCobble': {
      // Brazilian paralelepípedo cobblestone with wet sheen
      const rand = seededRand(606);
      ctx.fillStyle = '#384b5c';
      ctx.fillRect(0, 0, size, size);
      const rows = 8;
      const cols = 4;
      const rh = size / rows;
      const cw = size / cols;
      for (let r = 0; r < rows; r++) {
        const offset = (r % 2) * (cw * 0.5);
        for (let c = -1; c <= cols; c++) {
          const x = c * cw + offset + 3;
          const y = r * rh + 3;
          const v = 96 + Math.floor(rand() * 28);
          ctx.fillStyle = `rgb(${v - 14}, ${v - 2}, ${v + 14})`;
          ctx.fillRect(x, y, cw - 6, rh - 6);
          // subtle wet highlight on top edge
          ctx.fillStyle = 'rgba(180,225,240,0.18)';
          ctx.fillRect(x + 2, y + 2, cw - 10, 4);
        }
      }
      drawTextileGrain(ctx, size, 607, 0.04, 4);
      break;
    }

    case 'herringboneParquet': {
      // Classic São Paulo taco de madeira herringbone floor
      const rand = seededRand(707);
      ctx.fillStyle = '#c89b6e';
      ctx.fillRect(0, 0, size, size);
      const unit = 32;
      const tones = ['#d2a475', '#c79665', '#ddb182', '#be8b5b'];
      for (let y = 0; y < size; y += unit) {
        for (let x = 0; x < size; x += unit) {
          ctx.fillStyle = tones[Math.floor(rand() * tones.length)];
          ctx.fillRect(x + 1, y + 1, unit - 2, unit * 0.5 - 2);
          ctx.fillStyle = tones[Math.floor(rand() * tones.length)];
          ctx.fillRect(x + 1, y + unit * 0.5 + 1, unit - 2, unit * 0.5 - 2);
        }
      }
      ctx.strokeStyle = 'rgba(110,72,38,0.22)';
      ctx.lineWidth = 1.5;
      for (let i = 0; i <= size; i += unit) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i, size);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, i);
        ctx.lineTo(size, i);
        ctx.stroke();
      }
      drawTextileGrain(ctx, size, 708, 0.05, 4);
      break;
    }

    case 'factorySlate': {
      // Industrial textile denim-slate epoxy concrete floor
      ctx.fillStyle = '#53606e';
      ctx.fillRect(0, 0, size, size);
      // Subtle stitched panel lines
      ctx.strokeStyle = '#3f4b57';
      ctx.lineWidth = 3;
      ctx.strokeRect(2, 2, size - 4, size - 4);
      drawStitchDashedRect(ctx, 10, 10, size - 20, size - 20, 'rgba(215,225,235,0.22)', 6, 6);
      // Subtle diagonal denim twill
      ctx.strokeStyle = 'rgba(255,255,255,0.035)';
      ctx.lineWidth = 2;
      for (let i = -size; i < size * 2; i += 10) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i + size, size);
        ctx.stroke();
      }
      break;
    }

    case 'brasiliaTravertine': {
      // Sunlit Brasília limestone & travertine modernist pavers
      const rand = seededRand(909);
      ctx.fillStyle = '#efe8d8';
      ctx.fillRect(0, 0, size, size);
      const step = 64;
      for (let gy = 0; gy < 4; gy++) {
        for (let gx = 0; gx < 4; gx++) {
          const tint = Math.floor((rand() - 0.5) * 10);
          ctx.fillStyle = `rgb(${238 + tint}, ${231 + tint}, ${214 + tint})`;
          ctx.fillRect(gx * step + 2, gy * step + 2, step - 4, step - 4);
          drawStitchDashedRect(
            ctx,
            gx * step + 6,
            gy * step + 6,
            step - 12,
            step - 12,
            'rgba(175,160,132,0.24)',
            5,
            5,
          );
        }
      }
      ctx.strokeStyle = '#d3c9b4';
      ctx.lineWidth = 2;
      for (let i = 0; i <= size; i += step) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i, size);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, i);
        ctx.lineTo(size, i);
        ctx.stroke();
      }
      drawTextileGrain(ctx, size, 910, 0.035, 4);
      break;
    }

    case 'athosMural': {
      // Iconic Athos Bulcão Brasília geometric azulejo mural
      const rand = seededRand(1010);
      ctx.fillStyle = '#f8f6f0';
      ctx.fillRect(0, 0, size, size);
      const step = 32;
      const colors = ['#1d4ed8', '#eab308', '#0284c7', '#1e3a8a'];
      for (let gy = 0; gy < 8; gy++) {
        for (let gx = 0; gx < 8; gx++) {
          const x = gx * step;
          const y = gy * step;
          const mode = Math.floor(rand() * 4);
          const col = colors[Math.floor(rand() * colors.length)];
          ctx.fillStyle = col;
          ctx.beginPath();
          if (mode === 0) {
            ctx.moveTo(x, y);
            ctx.lineTo(x + step, y);
            ctx.lineTo(x, y + step);
          } else if (mode === 1) {
            ctx.moveTo(x + step, y);
            ctx.lineTo(x + step, y + step);
            ctx.lineTo(x, y + step);
          } else if (mode === 2) {
            ctx.rect(x, y, step, step * 0.48);
          } else {
            ctx.arc(x + step * 0.5, y + step * 0.5, step * 0.34, 0, Math.PI * 2);
          }
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = 'rgba(200,205,215,0.45)';
          ctx.lineWidth = 1;
          ctx.strokeRect(x, y, step, step);
        }
      }
      break;
    }

    case 'calcadaoWave': {
      // Iconic Brazilian Portuguese pavement wave pattern
      ctx.fillStyle = '#f2ede2';
      ctx.fillRect(0, 0, size, size);
      ctx.strokeStyle = '#2b2d34';
      ctx.lineWidth = 22;
      for (let row = 0; row < 4; row++) {
        const baseY = row * 64 + 32;
        ctx.beginPath();
        for (let x = 0; x <= size; x += 8) {
          const y = baseY + Math.sin((x / size) * Math.PI * 2) * 18;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      drawTextileGrain(ctx, size, 1111, 0.05, 4);
      break;
    }

    case 'portalVortex': {
      // Swirling magical textile washing-machine portal
      const cx = size / 2;
      const cy = size / 2;
      const grad = ctx.createRadialGradient(cx, cy, 8, cx, cy, size * 0.5);
      grad.addColorStop(0, '#fff7cc');
      grad.addColorStop(0.24, '#38bdf8');
      grad.addColorStop(0.55, '#6366f1');
      grad.addColorStop(0.82, '#1e1b4b');
      grad.addColorStop(1, '#0f172a');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);

      // Embroidered spiral arms
      const armColors = ['#fde047', '#34d399', '#fb7185', '#7dd3fc'];
      for (let arm = 0; arm < 4; arm++) {
        ctx.strokeStyle = armColors[arm];
        ctx.lineWidth = 7;
        ctx.setLineDash([12, 8]);
        ctx.beginPath();
        for (let t = 0; t < 55; t++) {
          const f = t / 55;
          const angle = arm * (Math.PI / 2) + f * Math.PI * 3.8;
          const r = 10 + f * (size * 0.45);
          const x = cx + Math.cos(angle) * r;
          const y = cy + Math.sin(angle) * r;
          if (t === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      ctx.setLineDash([]);
      break;
    }

    case 'tvBars': {
      // Classic Brazilian retro CRT SMPTE-like color bars + scanlines
      const bars = ['#e5e7eb', '#facc15', '#22d3ee', '#4ade80', '#e879f9', '#ef4444', '#3b82f6'];
      const bw = size / bars.length;
      bars.forEach((c, i) => {
        ctx.fillStyle = c;
        ctx.fillRect(i * bw, 0, bw + 1, size * 0.72);
      });
      ctx.fillStyle = '#1f2937';
      ctx.fillRect(0, size * 0.72, size, size * 0.28);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(size * 0.12, size * 0.78, size * 0.22, size * 0.14);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(size * 0.42, size * 0.78, size * 0.44, size * 0.14);
      // Scanlines
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      for (let y = 0; y < size; y += 6) {
        ctx.fillRect(0, y, size, 2);
      }
      break;
    }

    case 'queueSign': {
      // Cartório LED queue display: SENHA 4092 - GUICHÊ 03
      ctx.fillStyle = '#171717';
      ctx.fillRect(0, 0, size, size);
      ctx.strokeStyle = '#525252';
      ctx.lineWidth = 8;
      ctx.strokeRect(6, 6, size - 12, size - 12);
      ctx.fillStyle = '#ef4444';
      ctx.font = 'bold 34px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('SENHA', size / 2, 72);
      ctx.fillStyle = '#fb923c';
      ctx.font = 'bold 72px monospace';
      ctx.fillText('4092', size / 2, 152);
      ctx.fillStyle = '#fde047';
      ctx.font = 'bold 26px monospace';
      ctx.fillText('GUICHE 03', size / 2, 214);
      break;
    }

    case 'kpiChart': {
      // Satirical corporate textile KPI board
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, size, size);
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 4;
      ctx.strokeRect(6, 6, size - 12, size - 12);
      ctx.fillStyle = '#38bdf8';
      ctx.font = 'bold 24px sans-serif';
      ctx.fillText('META: 110%', 20, 42);
      const heights = [62, 95, 80, 128, 152];
      const barCols = ['#38bdf8', '#22d3ee', '#a78bfa', '#f472b6', '#34d399'];
      heights.forEach((h, i) => {
        ctx.fillStyle = barCols[i];
        ctx.fillRect(24 + i * 44, size - 24 - h, 30, h);
      });
      break;
    }

    case 'brazilFlag': {
      // Stylized handcrafted Brazilian textile banner
      ctx.fillStyle = '#15803d';
      ctx.fillRect(0, 0, size, size);
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.moveTo(size * 0.5, size * 0.14);
      ctx.lineTo(size * 0.88, size * 0.5);
      ctx.lineTo(size * 0.5, size * 0.86);
      ctx.lineTo(size * 0.12, size * 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#1d4ed8';
      ctx.beginPath();
      ctx.arc(size * 0.5, size * 0.5, size * 0.21, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.arc(size * 0.45, size * 0.65, size * 0.26, Math.PI * 1.18, Math.PI * 1.78);
      ctx.stroke();
      drawTextileGrain(ctx, size, 1212, 0.06, 4);
      break;
    }

    case 'stuccoWall': {
      // Handcrafted Brazilian painted plaster with soft baked base AO & micro plaster grain
      const grad = ctx.createLinearGradient(0, 0, 0, size);
      grad.addColorStop(0.0, '#ffffff');
      grad.addColorStop(0.12, '#fcfbf7');
      grad.addColorStop(0.76, '#f4f0e8');
      grad.addColorStop(0.92, '#d8cfc4');
      grad.addColorStop(1.0, '#b5a89d');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);
      const rand = seededRand(404);
      for (let i = 0; i < 4200; i++) {
        const x = rand() * size;
        const y = rand() * size;
        const r = 1 + rand() * 3.5;
        ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(60,42,30,0.055)';
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
      // Subtle molded cornice highlight near top & baseboard trim near bottom
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.fillRect(0, 0, size, 16);
      ctx.fillStyle = 'rgba(50,36,28,0.12)';
      ctx.fillRect(0, 16, size, 5);
      ctx.fillStyle = 'rgba(40,30,25,0.16)';
      ctx.fillRect(0, size - 26, size, 26);
      break;
    }

    case 'clayRoof': {
      // Classic Brazilian telha colonial scalloped terracotta clay roof courses
      ctx.fillStyle = '#c45836';
      ctx.fillRect(0, 0, size, size);
      const cols = 8;
      const rows = 8;
      const cw = size / cols;
      const rh = size / rows;
      const rand = seededRand(505);
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const x = c * cw;
          const y = r * rh;
          const tint = (rand() - 0.5) * 18;
          const g = ctx.createLinearGradient(x, y, x + cw, y);
          g.addColorStop(0, `rgb(${Math.round(162 + tint)},${Math.round(64 + tint * 0.5)},${Math.round(40 + tint * 0.4)})`);
          g.addColorStop(0.45, `rgb(${Math.round(212 + tint)},${Math.round(98 + tint * 0.5)},${Math.round(62 + tint * 0.4)})`);
          g.addColorStop(1, `rgb(${Math.round(145 + tint)},${Math.round(54 + tint * 0.5)},${Math.round(35 + tint * 0.4)})`);
          ctx.fillStyle = g;
          ctx.fillRect(x, y, cw, rh);
          // Shadow under overlapping tile lip
          ctx.fillStyle = 'rgba(48, 18, 12, 0.42)';
          ctx.fillRect(x, y + rh - 7, cw, 7);
          // Sunlit curved ridge highlight
          ctx.fillStyle = 'rgba(255, 224, 188, 0.22)';
          ctx.fillRect(x + cw * 0.34, y + 3, cw * 0.24, rh - 10);
        }
      }
      break;
    }

    case 'clayRoofBump': {
      isColor = false;
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, size, size);
      const cols = 8;
      const rows = 8;
      const cw = size / cols;
      const rh = size / rows;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const x = c * cw;
          const y = r * rh;
          const g = ctx.createLinearGradient(x, y, x + cw, y);
          g.addColorStop(0, '#383838');
          g.addColorStop(0.5, '#e8e8e8');
          g.addColorStop(1, '#383838');
          ctx.fillStyle = g;
          ctx.fillRect(x, y, cw, rh - 5);
          ctx.fillStyle = '#202020';
          ctx.fillRect(x, y + rh - 5, cw, 5);
        }
      }
      break;
    }

    case 'woodPlank': {
      ctx.fillStyle = '#d8b48a';
      ctx.fillRect(0, 0, size, size);
      const planks = 6;
      const ph = size / planks;
      const rand = seededRand(606);
      for (let p = 0; p < planks; p++) {
        const y = p * ph;
        const delta = Math.round((rand() - 0.5) * 24);
        ctx.fillStyle = `rgb(${212 + delta},${174 + delta},${132 + delta})`;
        ctx.fillRect(0, y, size, ph - 3);
        for (let g = 0; g < 18; g++) {
          const gy = y + rand() * (ph - 4);
          ctx.fillStyle = rand() > 0.5 ? 'rgba(92,54,26,0.12)' : 'rgba(255,238,210,0.12)';
          ctx.fillRect(0, gy, size, 1.5);
        }
        ctx.fillStyle = 'rgba(58,34,16,0.45)';
        ctx.fillRect(0, y + ph - 3, size, 3);
      }
      break;
    }

    case 'brickFacade': {
      ctx.fillStyle = '#dfd4c4';
      ctx.fillRect(0, 0, size, size);
      const rows = 10;
      const cols = 5;
      const rh = size / rows;
      const cw = size / cols;
      const rand = seededRand(707);
      for (let r = 0; r < rows; r++) {
        const offset = r % 2 === 0 ? 0 : cw * 0.5;
        for (let c = -1; c <= cols; c++) {
          const x = c * cw + offset + 3;
          const y = r * rh + 3;
          const v = Math.round((rand() - 0.5) * 26);
          ctx.fillStyle = `rgb(${205 + v},${106 + Math.round(v * 0.6)},${74 + Math.round(v * 0.5)})`;
          ctx.fillRect(x, y, cw - 6, rh - 6);
          ctx.fillStyle = 'rgba(255,235,215,0.16)';
          ctx.fillRect(x, y, cw - 6, 4);
        }
      }
      // Subtle base AO
      const ao = ctx.createLinearGradient(0, size * 0.72, 0, size);
      ao.addColorStop(0, 'rgba(30,18,12,0)');
      ao.addColorStop(1, 'rgba(30,18,12,0.28)');
      ctx.fillStyle = ao;
      ctx.fillRect(0, size * 0.72, size, size * 0.28);
      break;
    }

    case 'litWindow': {
      // Cozy glowing Brazilian colonial window with wooden mullions & diagonal sky glass glint
      ctx.fillStyle = '#3b2416';
      ctx.fillRect(0, 0, size, size);
      const pad = 16;
      const gw = size - pad * 2;
      const gh = size - pad * 2;
      const glow = ctx.createLinearGradient(0, pad, 0, pad + gh);
      glow.addColorStop(0, '#fff7c2');
      glow.addColorStop(0.55, '#ffd466');
      glow.addColorStop(1, '#f59e0b');
      ctx.fillStyle = glow;
      ctx.fillRect(pad, pad, gw, gh);
      // Crisp sky glass reflection band
      ctx.fillStyle = 'rgba(255, 255, 255, 0.34)';
      ctx.beginPath();
      ctx.moveTo(pad, pad + gh * 0.42);
      ctx.lineTo(pad + gw * 0.58, pad);
      ctx.lineTo(pad + gw * 0.82, pad);
      ctx.lineTo(pad, pad + gh * 0.66);
      ctx.closePath();
      ctx.fill();
      // Wooden window mullions
      ctx.fillStyle = '#4a2e1d';
      ctx.fillRect(size / 2 - 7, pad, 14, gh);
      ctx.fillRect(pad, size / 2 - 7, gw, 14);
      // Warm sill highlight
      ctx.fillStyle = '#fff5dc';
      ctx.fillRect(pad - 6, size - 14, gw + 12, 10);
      break;
    }
  }

  const tex = finalizeTexture(canvas, repeatX, repeatY, isColor);
  textureCache.set(cacheId, tex);
  return tex;
}
