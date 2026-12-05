import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { I18n } from '../../../core/i18n/i18n.service';
import { TPipe } from '../../../core/i18n/t.pipe';
import { countdownParts } from '../../../core/utils/date-utils';

/** Live countdown (d : h : m : s). Emits `reached` once when it hits zero. */
@Component({
  imports: [TPipe],
  selector: 'app-countdown',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="cd" [class.big]="size() === 'big'" role="timer" [attr.aria-label]="ariaLabel()">
      @for (u of units(); track u.label) {
        <div class="unit">
          <span class="num">{{ u.value }}</span>
          <span class="lbl">{{ u.label | t }}</span>
        </div>
      }
    </div>
  `,
  styles: `
    .cd {
      display: inline-flex;
      gap: 8px;
    }
    .unit {
      display: flex;
      flex-direction: column;
      align-items: center;
      min-width: 54px;
      padding: 8px 6px;
      border-radius: 14px;
      background: var(--nk-surface);
      border: 1px solid var(--nk-line);
      box-shadow: var(--nk-shadow);
    }
    .num {
      font-family: var(--nk-font-display);
      font-weight: 600;
      font-size: 1.5rem;
      font-variant-numeric: tabular-nums;
      line-height: 1.1;
    }
    .lbl {
      font-size: 0.75rem;
      text-transform: uppercase;
      letter-spacing: 0.1em;
      color: var(--nk-ink-soft);
    }
    .big {
      gap: clamp(8px, 2.5vw, 18px);
    }
    .big .unit {
      min-width: clamp(64px, 19vw, 110px);
      padding: clamp(10px, 2.5vw, 18px) 8px;
      border-radius: 20px;
    }
    .big .num {
      font-size: clamp(2rem, 8vw, 3.6rem);
    }
  `,
})
export class Countdown {
  protected readonly i18n = inject(I18n);
  readonly target = input.required<Date>();
  readonly size = input<'small' | 'big'>('small');
  readonly reached = output<void>();

  private readonly now = signal(Date.now());
  private fired = false;

  protected readonly parts = computed(() => countdownParts(this.target(), this.now()));
  protected readonly units = computed(() => {
    const p = this.parts();
    const pad = (n: number): string => String(n).padStart(2, '0');
    return [
      { label: 'days', value: String(p.days) },
      { label: 'hrs', value: pad(p.hours) },
      { label: 'min', value: pad(p.minutes) },
      { label: 'sec', value: pad(p.seconds) },
    ];
  });
  protected readonly ariaLabel = computed(() => {
    const p = this.parts();
    return this.i18n.t('{d} days, {h} hours, {m} minutes remaining', { d: p.days, h: p.hours, m: p.minutes });
  });

  constructor() {
    const id = setInterval(() => this.now.set(Date.now()), 1000);
    inject(DestroyRef).onDestroy(() => clearInterval(id));
    effect(() => {
      this.target();
      this.fired = false;
    });
    effect(() => {
      if (this.parts().totalMs <= 0 && !this.fired) {
        this.fired = true;
        this.reached.emit();
      }
    });
  }
}
