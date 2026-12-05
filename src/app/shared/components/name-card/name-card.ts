import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { NativePipe } from '../../../core/i18n/native.pipe';
import { TPipe } from '../../../core/i18n/t.pipe';
import { MatIconModule } from '@angular/material/icon';
import { GENDER_LABELS, PollName } from '../../../core/models/poll.model';

/** Ballot card: a toggle button (aria-pressed) with the name in large display type. */
@Component({
  selector: 'app-name-card',
  imports: [TPipe, NativePipe, MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button
      type="button"
      class="name-card"
      [class.selected]="selected()"
      [attr.aria-pressed]="selected()"
      [attr.aria-label]="name().meaning && showMeaning() ? ('{name}, meaning {meaning}' | t: { name: name().name, meaning: name().meaning! }) : name().name"
      (click)="toggle.emit()"
    >
      <span class="check" aria-hidden="true">
        <mat-icon class="icon-filled">{{ selected() ? 'check_circle' : 'radio_button_unchecked' }}</mat-icon>
      </span>
      <span class="name-display nm">{{ name().name }}</span>
      @if (name().name | native: name().gender : name(); as nat) {
        <span class="nm-native">{{ nat }}</span>
      }
      @if (name().meaning && showMeaning()) {
        <span class="meaning">{{ name().meaning }}</span>
      }
      <span class="tags">
        @if (showGender()) {
          <span class="tag" [class]="'tag tag-' + name().gender">{{ genderLabels[name().gender] | t }}</span>
        }
        @if (name().origin && showOrigin()) {
          <span class="tag">{{ name().origin }}</span>
        }
        @if (isNew()) {
          <span class="tag tag-new"><mat-icon>fiber_new</mat-icon>{{ 'New since you voted' | t }}</span>
        }
        @if (name().source === 'suggestion') {
          <span class="tag tag-suggested"><mat-icon>favorite</mat-icon>{{ 'Suggested by family' | t }}</span>
        }
      </span>
    </button>
  `,
})
export class NameCard {
  readonly name = input.required<PollName>();
  readonly selected = input(false);
  /** Added after the voter last voted. */
  readonly isNew = input(false);
  /** The family chooses which details appear on the cards. */
  readonly showMeaning = input(true);
  readonly showOrigin = input(true);
  readonly showGender = input(true);
  readonly toggle = output<void>();
  protected readonly genderLabels = GENDER_LABELS;
}
