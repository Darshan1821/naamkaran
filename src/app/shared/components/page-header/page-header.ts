import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'app-page-header',
  // `title` is also a native attribute: drop it from the host so the browser shows no tooltip.
  host: { '[attr.title]': 'null' },
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="ph">
      <div class="text">
        @if (eyebrow()) {
          <div class="eyebrow">{{ eyebrow() }}</div>
        }
        <h1>{{ title() }}</h1>
        @if (subtitle()) {
          <p class="muted sub">{{ subtitle() }}</p>
        }
      </div>
      <div class="actions"><ng-content /></div>
    </header>
  `,
  styles: `
    .ph {
      display: flex;
      flex-wrap: wrap;
      align-items: flex-end;
      gap: 16px;
      margin-bottom: 24px;
    }
    .text {
      flex: 1 1 280px;
      min-width: 0;
    }
    h1 {
      margin: 0;
    }
    .sub {
      margin: 4px 0 0;
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }
    /* Phones: the top bar already names the page, so the header is tighter and its actions span the width. */
    @media (max-width: 599.98px) {
      .ph {
        gap: 12px;
        margin-bottom: 18px;
      }
      h1 {
        font-size: 1.75rem;
      }
      .sub {
        font-size: 0.9rem;
      }
      .actions {
        width: 100%;
      }
      .actions:empty {
        display: none;
      }
      .actions > ::ng-deep * {
        flex: 1 1 auto;
      }
    }
  `,
})
export class PageHeader {
  readonly title = input.required<string>();
  readonly subtitle = input<string>('');
  readonly eyebrow = input<string>('');
}
