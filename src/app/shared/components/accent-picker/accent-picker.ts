import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { ACCENT_COLORS, ACCENT_TOKENS, AccentToken } from '../../../core/models/couple.model';
import { startWith, switchMap } from 'rxjs';

/** Accent colour swatches for a couple (admin dialog and family profile form). */
@Component({
  selector: 'app-accent-picker',
  imports: [ReactiveFormsModule, MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <fieldset class="swatches" [disabled]="control().disabled">
      <legend>
        Accent colour
        <span class="picked">· {{ colors[value()].label }}</span>
      </legend>
      <div class="grid" role="radiogroup" aria-label="Accent colour">
        @for (t of tokens; track t) {
          <label class="swatch" [style.background]="colors[t].bg" [class.on]="value() === t" [attr.title]="colors[t].label">
            <input type="radio" class="visually-hidden" [formControl]="control()" [value]="t" />
            <span class="visually-hidden">{{ colors[t].label }}</span>
            @if (value() === t) {
              <mat-icon [style.color]="colors[t].fg" aria-hidden="true">check</mat-icon>
            }
          </label>
        }
      </div>
      <div class="preview" [style.background]="colors[value()].bg" [style.color]="colors[value()].fg" aria-hidden="true">
        <span class="pv-avatar"><mat-icon>family_restroom</mat-icon></span>
        <span>Your family card</span>
      </div>
    </fieldset>
  `,
  styles: `
    .swatches {
      border: 0;
      padding: 0;
      margin: 12px 0 0;
      min-width: 0;
    }
    legend {
      font-size: 0.85rem;
      color: var(--nk-ink-soft);
      margin-bottom: 8px;
      padding: 0;
    }
    .picked {
      color: var(--nk-ink);
      font-weight: 600;
    }
    .grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, 44px);
      gap: 10px;
    }
    .swatch {
      width: 44px;
      height: 44px;
      border-radius: 50%;
      display: grid;
      place-items: center;
      cursor: pointer;
      border: 3px solid transparent;
      transition: transform 150ms ease;
    }
    .swatch:hover {
      transform: scale(1.08);
    }
    .swatch.on {
      border-color: var(--nk-ink);
    }
    .swatch:focus-within {
      outline: 3px solid var(--nk-marigold);
      outline-offset: 2px;
    }
    .preview {
      display: flex;
      align-items: center;
      gap: 10px;
      margin-top: 12px;
      padding: 10px 14px;
      border-radius: 14px;
      font-weight: 600;
      font-size: 0.9rem;
      transition: background-color 200ms ease;
    }
    .pv-avatar {
      display: grid;
      place-items: center;
      width: 32px;
      height: 32px;
      border-radius: 50%;
      background: rgba(255, 255, 255, 0.55);
    }
    .pv-avatar mat-icon {
      font-size: 18px;
      width: 18px;
      height: 18px;
    }
  `,
})
export class AccentPicker {
  readonly control = input.required<FormControl<AccentToken>>();
  protected readonly tokens = ACCENT_TOKENS;
  protected readonly colors = ACCENT_COLORS;
  protected readonly value = toSignal(
    toObservable(this.control).pipe(switchMap((c) => c.valueChanges.pipe(startWith(c.value)))),
    { initialValue: 'marigold' as AccentToken },
  );
}
