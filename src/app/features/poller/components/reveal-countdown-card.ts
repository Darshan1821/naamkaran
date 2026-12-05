import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { TPipe } from '../../../core/i18n/t.pipe';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { Countdown } from '../../../shared/components/countdown/countdown';

/** "The name will be revealed in …" card linking to the reveal page. */
@Component({
  selector: 'app-reveal-countdown-card',
  imports: [TPipe, Countdown, MatButtonModule, MatIconModule, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="rcc hero-bg" animate.enter="enter-up">
      <div class="rcc-text">
        <div class="eyebrow">{{ 'The big reveal' | t }}</div>
        <h3>{{ 'The name will be revealed in' | t }}</h3>
        <app-countdown [target]="revealAt()" />
      </div>
      <a mat-flat-button [routerLink]="['/p', pollId(), 'reveal']">
        <mat-icon>celebration</mat-icon> {{ 'Open reveal page' | t }}
      </a>
    </div>
  `,
  styles: `
    .rcc {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 16px;
      justify-content: space-between;
      padding: 20px;
      border-radius: var(--nk-radius-lg);
      border: 1px solid rgba(232, 163, 61, 0.4);
    }
    h3 {
      margin: 4px 0 10px;
    }
  `,
})
export class RevealCountdownCard {
  readonly pollId = input.required<string>();
  readonly revealAt = input.required<Date>();
}
