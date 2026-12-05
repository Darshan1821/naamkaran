import { ChangeDetectionStrategy, Component, computed, DestroyRef, DOCUMENT, effect, inject, input } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { I18n } from '../../core/i18n/i18n.service';
import { ACCENT_COLORS } from '../../core/models/couple.model';
import { loadScriptFont } from '../../core/utils/fonts';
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
    '[attr.data-font]': 'font()',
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

  /** Classic serif is the default, so no attribute is needed for it. */
  protected readonly font = computed(() => {
    const f = this.ctx.poll()?.appearance.headingFont;
    return f && f !== 'classic' ? f : null;
  });

  constructor() {
    effect(() => this.ctx.use(this.pollId()));
    // The guest's language applies on poll pages only.
    const i18n = inject(I18n);
    i18n.onPoll.set(true);
    effect(() => i18n.pollDefault.set(this.ctx.poll()?.language ?? null));
    inject(DestroyRef).onDestroy(() => {
      i18n.onPoll.set(false);
      i18n.pollDefault.set(null);
    });
    // The script face is the only extra font, fetched only for families who chose it.
    const doc = inject(DOCUMENT);
    effect(() => {
      if (this.font() === 'script') loadScriptFont(doc);
    });
  }
}
