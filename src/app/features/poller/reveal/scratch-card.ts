import { afterNextRender, ChangeDetectionStrategy, Component, DestroyRef, ElementRef, inject, input, output, signal, viewChild } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { I18n } from '../../../core/i18n/i18n.service';
import { TPipe } from '../../../core/i18n/t.pipe';
import { PrefsService } from '../../../core/services/prefs.service';

/** Share of the foil that must be scratched off before the card reveals itself. */
const DONE_AT = 0.45;

/**
 * Scratch-card reveal: a gold foil over the name that guests rub off with a finger or mouse.
 * Past ~45% it fades away by itself. "Reveal without scratching" is there for keyboards and
 * screen readers (the name under the foil is hidden from them until then).
 */
@Component({
  selector: 'app-scratch-card',
  imports: [TPipe, MatButtonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="rx-scratch">
      <span class="rx-scratch-name name-display" aria-hidden="true">{{ name() }}</span>
      <canvas
        #foil
        role="img"
        [class.gone]="gone()"
        [attr.aria-label]="'Scratch card hiding the name' | t"
        (pointerdown)="down($event)"
        (pointermove)="move($event)"
        (pointerup)="up()"
        (pointercancel)="up()"
      ></canvas>
    </div>
    <p class="rx-tap">{{ 'Scratch the card with your finger' | t }}</p>
    <button mat-button type="button" class="rx-scratch-skip" (click)="finish()" [disabled]="gone()">{{ 'Reveal without scratching' | t }}</button>
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 4px;
    }
    .rx-scratch {
      position: relative;
      display: grid;
      place-items: center;
      width: min(340px, 86vw);
      height: 168px;
      border-radius: 20px;
      overflow: hidden;
      background: radial-gradient(circle, var(--nk-surface) 40%, color-mix(in srgb, var(--nk-marigold) 14%, var(--nk-surface)));
      border: 2px solid color-mix(in srgb, var(--nk-marigold) 60%, transparent);
      box-shadow: 0 12px 32px -12px rgb(0 0 0 / 0.35);
    }
    canvas {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      touch-action: none;
      cursor: grab;
      transition: opacity 0.5s ease;
    }
    canvas.gone {
      opacity: 0;
      pointer-events: none;
    }
    .rx-scratch-name {
      padding: 0 14px;
      font-size: clamp(2rem, 9vw, 3rem);
      line-height: 1.1;
      color: var(--nk-ink);
      overflow-wrap: anywhere;
    }
    .rx-scratch-skip {
      font-size: 0.9rem;
    }
  `,
  host: { class: 'rx-scratch-wrap' },
})
export class ScratchCard {
  readonly name = input.required<string>();
  /** The foil is off: play the name. */
  readonly revealed = output<void>();

  private readonly i18n = inject(I18n);
  private readonly prefs = inject(PrefsService);
  private readonly foil = viewChild.required<ElementRef<HTMLCanvasElement>>('foil');
  protected readonly gone = signal(false);

  private ctx: CanvasRenderingContext2D | null = null;
  private dpr = 1;
  private last: { x: number; y: number } | null = null;
  private moves = 0;
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    afterNextRender(() => this.paint());
    inject(DestroyRef).onDestroy(() => clearTimeout(this.timer));
  }

  private paint(): void {
    const c = this.foil().nativeElement;
    const box = c.getBoundingClientRect();
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    c.width = Math.round(box.width * this.dpr);
    c.height = Math.round(box.height * this.dpr);
    const ctx = c.getContext('2d', { willReadFrequently: true });
    if (!ctx) {
      this.finish(); // no canvas: just show the name
      return;
    }
    this.ctx = ctx;
    const { width: w, height: h } = c;
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, '#B8860B');
    g.addColorStop(0.35, '#F3D47F');
    g.addColorStop(0.55, '#D9A93C');
    g.addColorStop(0.8, '#F6E2A4');
    g.addColorStop(1, '#A87412');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    // Fixed sparkle so every guest sees the same card.
    ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
    for (let i = 0; i < 70; i++) {
      const x = ((i * 97) % 100) / 100;
      const y = ((i * 53) % 100) / 100;
      ctx.beginPath();
      ctx.arc(x * w, y * h, ((i % 3) + 1) * this.dpr, 0, Math.PI * 2);
      ctx.fill();
    }
    const font = getComputedStyle(c).fontFamily || 'sans-serif';
    ctx.fillStyle = '#5A3D0A';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `700 ${18 * this.dpr}px ${font}`;
    ctx.fillText(`✦ ${this.i18n.t('Scratch here')} ✦`, w / 2, h / 2, w - 24 * this.dpr);
    ctx.globalCompositeOperation = 'destination-out';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 38 * this.dpr;
  }

  private point(e: PointerEvent): { x: number; y: number } {
    const box = this.foil().nativeElement.getBoundingClientRect();
    return { x: (e.clientX - box.left) * this.dpr, y: (e.clientY - box.top) * this.dpr };
  }

  protected down(e: PointerEvent): void {
    if (!this.ctx || this.gone()) return;
    e.preventDefault();
    try {
      this.foil().nativeElement.setPointerCapture(e.pointerId);
    } catch {
      /* no capture (old browser or synthetic pointer): scratching still works inside the card */
    }
    if (this.prefs.haptics()) navigator.vibrate?.(8);
    this.last = this.point(e);
    this.stroke(this.last, this.last);
  }

  protected move(e: PointerEvent): void {
    if (!this.last || !this.ctx || this.gone()) return;
    const p = this.point(e);
    this.stroke(this.last, p);
    this.last = p;
    if (++this.moves % 6 === 0) this.check();
  }

  protected up(): void {
    if (!this.last) return;
    this.last = null;
    this.check();
  }

  private stroke(a: { x: number; y: number }, b: { x: number; y: number }): void {
    const ctx = this.ctx!;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x + 0.01, b.y);
    ctx.stroke();
  }

  /** Samples the foil on a grid and finishes once enough of it is clear. */
  private check(): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const { width: w, height: h } = ctx.canvas;
    const data = ctx.getImageData(0, 0, w, h).data;
    const step = Math.max(4, Math.round(10 * this.dpr));
    let clear = 0;
    let total = 0;
    for (let y = step / 2; y < h; y += step) {
      for (let x = step / 2; x < w; x += step) {
        total++;
        if (data[(Math.floor(y) * w + Math.floor(x)) * 4 + 3] < 128) clear++;
      }
    }
    if (total && clear / total >= DONE_AT) this.finish();
  }

  protected finish(): void {
    if (this.gone()) return;
    this.gone.set(true);
    this.last = null;
    // Let the foil fade before the name plays.
    this.timer = setTimeout(() => this.revealed.emit(), 550);
  }
}
