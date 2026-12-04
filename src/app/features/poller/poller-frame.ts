import { ChangeDetectionStrategy, Component, computed, effect, inject, input } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { ACCENT_COLORS } from '../../core/models/couple.model';
import { PollerContext } from './poller-context';

/**
 * Wraps every page of one poll and applies the family's look (accent colour + hero pattern).
 * Polls without `appearance` (created before Phase 4) render exactly as before.
 */
@Component({
  selector: 'app-poller-frame',
  imports: [RouterOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'poller-frame',
    '[attr.data-accent]': 'accent() ? "" : null',
    '[attr.data-pattern]': 'pattern()',
    '[style.--acc-bg]': 'colors()?.bg ?? null',
    '[style.--acc-fg]': 'colors()?.fg ?? null',
  },
  template: `<router-outlet />`,
})
export class PollerFrame {
  readonly pollId = input.required<string>();
  private readonly ctx = inject(PollerContext);

  protected readonly accent = computed(() => this.ctx.poll()?.appearance.accent ?? null);
  protected readonly colors = computed(() => {
    const a = this.accent();
    return a ? ACCENT_COLORS[a] : null;
  });
  /** Mandala is the default look, so no attribute is needed for it. */
  protected readonly pattern = computed(() => {
    const p = this.ctx.poll()?.appearance.pattern;
    return p && p !== 'mandala' ? p : null;
  });

  constructor() {
    effect(() => this.ctx.use(this.pollId()));
  }
}
