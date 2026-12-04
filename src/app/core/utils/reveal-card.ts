import { downloadBlob, slugify } from './download';

/** story: 1080×1920 (WhatsApp status, Instagram/Facebook stories) · post: 1080×1350 (feed, chats). */
export type RevealCardFormat = 'story' | 'post';

export interface RevealCardData {
  name: string;
  meaning?: string;
  coupleDisplayName: string;
  dateLabel: string;
  format?: RevealCardFormat;
  /** "18 votes · #1 of 25 family voters" (only when the family shows the numbers). */
  stats?: { votes: number; rank: number | null; voters: number } | null;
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

/**
 * Renders the announcement card and hands it over: the phone's share sheet when it can share
 * images (straight to WhatsApp status), otherwise a PNG download.
 */
export async function downloadRevealCard(data: RevealCardData): Promise<void> {
  const story = data.format === 'story';
  const W = 1080;
  const H = story ? 1920 : 1350;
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

  // Vertical layout: the post keeps its original positions; the story spreads them over 1920px.
  const y = (post: number, tall: number): number => (story ? tall : post);
  const nameY = y(570, 880);

  const ink = '#3B2A3F';
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#FFF4E3');
  bg.addColorStop(0.55, '#FDE7E4');
  bg.addColorStop(1, '#E6F1EC');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  drawMandala(ctx, W / 2, nameY - 50, 420, 'rgba(232,163,61,0.16)');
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
  ctx.fillText('🎉  OUR LITTLE ONE HAS A NAME  🎉', W / 2, y(220, 420));

  // Name with gold gradient
  let size = story ? 190 : 170;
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
  ctx.fillText(data.name, W / 2, nameY);

  ctx.fillStyle = ink;
  let next = nameY + 130;
  if (data.meaning) {
    ctx.font = 'italic 400 46px Fraunces, Georgia, serif';
    const lines = wrapLines(ctx, `“${data.meaning}”`, W - 260).slice(0, 3);
    lines.forEach((l, i) => ctx.fillText(l, W / 2, next + i * 62));
    next += lines.length * 62 + 40;
  }

  if (data.stats) {
    const s = data.stats;
    const line = `${s.votes} ${s.votes === 1 ? 'vote' : 'votes'}${s.rank ? ` · #${s.rank}` : ''} on the family poll`;
    ctx.font = '600 32px "Plus Jakarta Sans", system-ui, sans-serif';
    const w = ctx.measureText(line).width + 64;
    const top = next + (story ? 40 : 0);
    ctx.fillStyle = 'rgba(232,163,61,0.18)';
    ctx.beginPath();
    ctx.roundRect(W / 2 - w / 2, top - 44, w, 64, 32);
    ctx.fill();
    ctx.fillStyle = '#8A5A12';
    ctx.fillText(line, W / 2, top);
    if (s.voters > 0) {
      ctx.font = '400 28px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillStyle = 'rgba(59,42,63,0.7)';
      ctx.fillText(`Chosen with love by ${s.voters} family ${s.voters === 1 ? 'member' : 'members'} & friends`, W / 2, top + 64);
    }
  }

  ctx.fillStyle = ink;
  ctx.font = '500 38px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillText(`With love, ${data.coupleDisplayName}`, W / 2, H - y(260, 330));
  ctx.font = '400 30px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.fillStyle = 'rgba(59,42,63,0.7)';
  ctx.fillText(data.dateLabel, W / 2, H - y(200, 270));

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('Could not create image');
  const filename = `${slugify(data.name)}-${story ? 'status' : 'post'}.png`;

  // Phones: open the share sheet with the image itself.
  const file = new File([blob], filename, { type: 'image/png' });
  const coarse = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
  if (coarse && typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: `Meet ${data.name}!` });
      return;
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      // Share sheet unavailable (e.g. the tap expired): fall back to a download.
    }
  }
  downloadBlob(blob, filename);
}
