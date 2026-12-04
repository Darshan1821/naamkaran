import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';

/** Friendly illustrated empty state; project a call-to-action button inside. */
@Component({
  selector: 'app-empty-state',
  // `title` is also a native attribute: drop it from the host so the browser shows no tooltip.
  host: { '[attr.title]': 'null' },
  imports: [MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="empty hero-bg hero-bg-center" animate.enter="enter-fade">
      <div class="art" aria-hidden="true">
        <svg viewBox="0 0 120 120" width="120" height="120">
          <circle cx="60" cy="60" r="54" fill="var(--nk-surface)" stroke="var(--nk-marigold)" stroke-width="2" stroke-dasharray="4 6" />
          <circle cx="60" cy="60" r="38" fill="rgba(232,163,61,.12)" />
        </svg>
        <mat-icon class="icon-filled">{{ icon() }}</mat-icon>
      </div>
      <h3>{{ title() }}</h3>
      @if (message()) {
        <p class="muted">{{ message() }}</p>
      }
      <div class="actions"><ng-content /></div>
    </div>
  `,
  styles: `
    .empty {
      text-align: center;
      padding: 40px 20px;
      border-radius: var(--nk-radius-lg);
      border: 1px dashed var(--nk-line);
    }
    .art {
      position: relative;
      width: 120px;
      height: 120px;
      margin: 0 auto 12px;
    }
    .art mat-icon {
      position: absolute;
      inset: 0;
      margin: auto;
      width: 48px;
      height: 48px;
      font-size: 48px;
      color: var(--nk-gold-ink);
    }
    p {
      max-width: 420px;
      margin: 0 auto 16px;
    }
    .actions:empty {
      display: none;
    }
  `,
})
export class EmptyState {
  readonly icon = input('spa');
  readonly title = input.required<string>();
  readonly message = input<string>('');
}
