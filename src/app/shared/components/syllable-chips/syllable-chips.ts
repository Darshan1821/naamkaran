import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** "Names starting with: Chu · Che · Cho · La" as pill chips. */
@Component({
  selector: 'app-syllable-chips',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (syllables().length) {
      @if (label()) {
        <div class="lbl">{{ label() }}</div>
      }
      <ul class="pills" [class.compact]="compact()" aria-label="Starting syllables">
        @for (s of syllables(); track s; let i = $index) {
          <li class="syllable-pill" animate.enter="enter-pop" [style.animation-delay.ms]="i * 60">{{ s }}</li>
        }
      </ul>
    }
  `,
  styles: `
    .lbl {
      font-size: 0.85rem;
      color: var(--nk-ink-soft);
      margin-bottom: 8px;
    }
    .pills {
      list-style: none;
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      padding: 0;
      margin: 0;
    }
    .compact .syllable-pill {
      font-size: 0.9rem;
      padding: 2px 10px;
      min-width: 32px;
      box-shadow: none;
    }
  `,
})
export class SyllableChips {
  readonly syllables = input<readonly string[]>([]);
  readonly label = input<string>('');
  readonly compact = input(false);
}
