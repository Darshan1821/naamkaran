import { downloadBlob, slugify } from './csv-export';

export interface RevealCardData {
  name: string;
  meaning?: string;
  coupleDisplayName: string;
  dateLabel: string;
  dark?: boolean;
}

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = w;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function drawMandala(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, color: string): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  for (let ring = 1; ring <= 4; ring++) {
    ctx.beginPath();
    ctx.arc(0, 0, (r * ring) / 4, 0, Math.PI * 2);
    ctx.stroke();
  }
  const petals = 16;
  for (let i = 0; i < petals; i++) {
    ctx.rotate((Math.PI * 2) / petals);
    ctx.beginPath();
    ctx.ellipse(0, -r * 0.62, r * 0.09, r * 0.3, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

/** Renders a 1080×1350 announcement card (Instagram/WhatsApp friendly) and downloads it as PNG. */
export async function downloadRevealCard(data: RevealCardData): Promise<void> {
  const W = 1080;
  const H = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas not supported');

  try {
    await Promise.all([
      document.fonts.load('600 150px Fraunces'),
      document.fonts.load('italic 400 44px Fraunces'),
      document.fonts.load('500 34px "Plus Jakarta Sans"'),
    ]);
  } catch {
    /* fall back to system fonts */
  }

  const ink = '#3B2A3F';
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#FFF4E3');
  bg.addColorStop(0.55, '#FDE7E4');
  bg.addColorStop(1, '#E6F1EC');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  drawMandala(ctx, W / 2, 520, 420, 'rgba(232,163,61,0.16)');
  drawMandala(ctx, 0, H, 300, 'rgba(143,185,168,0.25)');
  drawMandala(ctx, W, 0, 300, 'rgba(233,166,166,0.3)');

  // Border
  ctx.strokeStyle = 'rgba(232,163,61,0.7)';
  ctx.lineWidth = 4;
  ctx.strokeRect(48, 48, W - 96, H - 96);
  ctx.lineWidth = 1.5;
  ctx.strokeRect(64, 64, W - 128, H - 128);

  ctx.textAlign = 'center';
  ctx.fillStyle = ink;
  ctx.font = '500 34px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText('🎉  OUR LITTLE ONE HAS A NAME  🎉', W / 2, 220);

  // Name with gold gradient
  let size = 170;
  ctx.font = `600 ${size}px Fraunces, Georgia, serif`;
  while (ctx.measureText(data.name).width > W - 200 && size > 60) {
    size -= 6;
    ctx.font = `600 ${size}px Fraunces, Georgia, serif`;
  }
  const gold = ctx.createLinearGradient(W / 2 - 300, 0, W / 2 + 300, 0);
  gold.addColorStop(0, '#B7791F');
  gold.addColorStop(0.5, '#E8A33D');
  gold.addColorStop(1, '#A86A12');
  ctx.fillStyle = gold;
  ctx.fillText(data.name, W / 2, 570);

  ctx.fillStyle = ink;
  if (data.meaning) {
    ctx.font = 'italic 400 46px Fraunces, Georgia, serif';
    const lines = wrapLines(ctx, `“${data.meaning}”`, W - 260).slice(0, 3);
    lines.forEach((l, i) => ctx.fillText(l, W / 2, 700 + i * 62));
  }

  ctx.font = '500 38px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(`With love, ${data.coupleDisplayName}`, W / 2, H - 260);
  ctx.font = '400 30px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillStyle = 'rgba(59,42,63,0.7)';
  ctx.fillText(data.dateLabel, W / 2, H - 200);

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('Could not create image');
  downloadBlob(blob, `${slugify(data.name)}-name-announcement.png`);
}
