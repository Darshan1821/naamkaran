import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { PrefsService, TEXT_SIZES } from '../../../core/services/prefs.service';

const LABELS = { md: 'Standard', lg: 'Large', xl: 'Extra large' } as const;

/** A− / A+ quick control for the account menu. */
@Component({
  selector: 'app-text-size-stepper',
  imports: [MatButtonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="stepper" role="group" aria-label="Text size">
      <button mat-stroked-button type="button" class="step" (click)="prefs.stepText(-1)" [disabled]="index() === 0" aria-label="Smaller text">
        <span class="a-sm">A</span>−
      </button>
      <span class="val" aria-live="polite">{{ label() }}</span>
      <button mat-stroked-button type="button" class="step" (click)="prefs.stepText(1)" [disabled]="index() === last" aria-label="Larger text">
        <span class="a-lg">A</span>+
      </button>
    </div>
  `,
  styles: `
    .stepper {
      display: grid;
      grid-template-columns: 56px 1fr 56px;
      align-items: center;
      gap: 8px;
    }
    .step {
      min-width: 0;
      height: 44px;
      padding: 0;
      font-weight: 700;
    }
    .a-sm {
      font-size: 0.85rem;
    }
    .a-lg {
      font-size: 1.15rem;
    }
    .val {
      text-align: center;
      font-weight: 600;
      font-size: 0.9rem;
    }
  `,
})
export class TextSizeStepper {
  protected readonly prefs = inject(PrefsService);
  protected readonly last = TEXT_SIZES.length - 1;
  protected readonly index = computed(() => TEXT_SIZES.indexOf(this.prefs.textSize()));
  protected readonly label = computed(() => LABELS[this.prefs.textSize()]);
}
