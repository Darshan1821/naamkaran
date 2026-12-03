import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/** Skeleton placeholders: `cards` (grid), `rows` (list/table) or `block`. */
@Component({
  selector: 'app-skeleton',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div [class]="'sk-' + variant()" aria-busy="true" aria-label="Loading">
      @for (i of items(); track i) {
        @switch (variant()) {
          @case ('cards') {
            <div class="sk-card">
              <span class="skeleton" style="width: 48px; height: 48px; border-radius: 50%"></span>
              <span class="skeleton" style="width: 70%; height: 20px"></span>
              <span class="skeleton" style="width: 45%; height: 14px"></span>
              <span class="skeleton" style="width: 90%; height: 14px"></span>
            </div>
          }
          @case ('rows') {
            <div class="sk-row">
              <span class="skeleton" style="width: 36px; height: 36px; border-radius: 50%"></span>
              <span class="skeleton" style="flex: 1; height: 16px"></span>
              <span class="skeleton" style="width: 80px; height: 16px"></span>
            </div>
          }
          @default {
            <span class="skeleton" [style.height.px]="height()"></span>
          }
        }
      }
    </div>
  `,
  styles: `
    .sk-cards {
      display: grid;
      gap: 16px;
      grid-template-columns: repeat(auto-fill, minmax(min(100%, 260px), 1fr));
    }
    .sk-card {
      display: flex;
      flex-direction: column;
      gap: 12px;
      padding: 20px;
      border-radius: var(--nk-radius);
      background: var(--nk-surface);
      border: 1px solid var(--nk-line);
    }
    .sk-row {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 12px 4px;
    }
    .sk-block {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
  `,
})
export class Skeleton {
  readonly variant = input<'cards' | 'rows' | 'block'>('cards');
  readonly count = input(3);
  readonly height = input(120);
  protected readonly items = computed(() => Array.from({ length: this.count() }, (_, i) => i));
}
