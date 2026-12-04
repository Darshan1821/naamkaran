import { ChangeDetectionStrategy, Component, DestroyRef, effect, inject, input, signal, untracked } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { prefersReducedMotion } from '../../../core/utils/motion';

/** KPI tile with an animated count-up. */
@Component({
  selector: 'app-kpi-tile',
  imports: [MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="tile" [style.--accent]="accent()">
      <div class="icon" aria-hidden="true"><mat-icon>{{ icon() }}</mat-icon></div>
      <div>
        <div class="value" aria-live="polite">
          @if (value() === null) {
            <span class="skeleton sk"></span>
          } @else {
            {{ display() }}
          }
        </div>
        <div class="label">{{ label() }}</div>
      </div>
    </div>
  `,
  styles: `
    .tile {
      display: flex;
      align-items: center;
      gap: 14px;
      padding: 16px 18px;
      border-radius: var(--nk-radius);
      background: var(--nk-surface);
      border: 1px solid var(--nk-line);
      box-shadow: var(--nk-shadow);
      height: 100%;
    }
    .icon {
      display: grid;
      place-items: center;
      width: 44px;
      height: 44px;
      border-radius: 14px;
      background: color-mix(in srgb, var(--accent) 22%, transparent);
      color: var(--accent);
      flex: none;
    }
    .value {
      font-family: var(--nk-font-display);
      font-size: 1.9rem;
      font-weight: 600;
      line-height: 1.1;
      font-variant-numeric: tabular-nums;
    }
    .label {
      font-size: 0.82rem;
      color: var(--nk-ink-soft);
    }
    .sk {
      width: 48px;
      height: 28px;
    }
    /* Phones (2 per row): icon above the number, tighter padding. */
    @media (max-width: 599.98px) {
      .tile {
        flex-direction: column;
        align-items: flex-start;
        gap: 8px;
        padding: 12px 14px;
      }
      .icon {
        width: 34px;
        height: 34px;
        border-radius: 11px;
      }
      .icon mat-icon {
        font-size: 20px;
        width: 20px;
        height: 20px;
      }
      .value {
        font-size: 1.6rem;
      }
    }
  `,
})
export class KpiTile {
  readonly label = input.required<string>();
  readonly value = input<number | null>(null);
  readonly icon = input('insights');
  readonly accent = input('#E8A33D');

  protected readonly display = signal(0);
  private frame = 0;

  constructor() {
    inject(DestroyRef).onDestroy(() => cancelAnimationFrame(this.frame));
    effect(() => {
      const target = this.value();
      if (target === null) return;
      cancelAnimationFrame(this.frame);
      const from = untracked(() => this.display());
      if (prefersReducedMotion() || from === target) {
        this.display.set(target);
        return;
      }
      const start = performance.now();
      const duration = 900;
      const step = (t: number): void => {
        const p = Math.min(1, (t - start) / duration);
        const eased = 1 - Math.pow(1 - p, 3);
        this.display.set(Math.round(from + (target - from) * eased));
        if (p < 1) this.frame = requestAnimationFrame(step);
      };
      this.frame = requestAnimationFrame(step);
    });
  }
}
