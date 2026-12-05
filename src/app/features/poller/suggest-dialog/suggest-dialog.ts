import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { TPipe } from '../../../core/i18n/t.pipe';
import { AbstractControl, NonNullableFormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { User } from 'firebase/auth';
import { startsWithSyllable } from '../../../core/data/jyotish.data';
import { SuggestionsService } from '../../../core/services/suggestions.service';
import { isPermissionDenied, friendlyError } from '../../../core/utils/error-messages';
import { NAME_PATTERN, nameKey, tidyName } from '../../../core/utils/name-utils';

export interface SuggestDialogData {
  pollId: string;
  user: User;
  existingKeys: string[];
  syllables: string[];
  remaining: number;
  /** The family asks for the meaning of every suggestion. */
  requireMeaning?: boolean;
}

@Component({
  selector: 'app-suggest-dialog',
  imports: [TPipe, 
    ReactiveFormsModule,
    MatDialogModule,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatIconModule,
    MatProgressSpinnerModule,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2 mat-dialog-title>{{ 'Suggest a name' | t }}</h2>
    <form [formGroup]="form" (ngSubmit)="submit()">
      <mat-dialog-content>
        <p class="muted intro">
          {{ "Have a favourite that's not on the list? The parents will review it." | t }}
          @if (data.syllables.length) {
            {{ 'Names starting with' | t }} <strong>{{ data.syllables.join(' · ') }}</strong> {{ 'are traditional for this little one.' | t }}
          }
        </p>
        <mat-form-field appearance="outline" subscriptSizing="dynamic" class="full-width">
          <mat-label>{{ 'Name' | t }}</mat-label>
          <input matInput formControlName="name" maxlength="40" autocomplete="off" cdkFocusInitial />
          <mat-hint align="end">{{ form.controls.name.value.length }}/40</mat-hint>
          @if (form.controls.name.hasError('required')) {
            <mat-error>{{ 'Please enter a name.' | t }}</mat-error>
          } @else if (form.controls.name.hasError('pattern')) {
            <mat-error>{{ 'Use 2–40 letters, spaces, hyphens or apostrophes.' | t }}</mat-error>
          } @else if (form.controls.name.hasError('duplicate')) {
            <mat-error>{{ 'That name is already on the list.' | t }}</mat-error>
          }
        </mat-form-field>
        @if (form.controls.name.valid && matches() === false && data.syllables.length) {
          <p class="hint small"><mat-icon>info</mat-icon> {{ "This doesn't start with the suggested syllables — that's okay!" | t }}</p>
        }
        <mat-form-field appearance="outline" subscriptSizing="dynamic" class="full-width">
          <mat-label>{{ (data.requireMeaning ? 'Meaning' : 'Meaning (optional)') | t }}</mat-label>
          <input matInput formControlName="meaning" maxlength="200" [required]="!!data.requireMeaning" />
          @if (data.requireMeaning) {
            <mat-hint>{{ 'The parents would love to know what it means' | t }}</mat-hint>
          }
          @if (data.requireMeaning) {
            <mat-error>{{ 'Please add the meaning (at least 2 letters)' | t }}</mat-error>
          }
        </mat-form-field>
        <mat-form-field appearance="outline" subscriptSizing="dynamic" class="full-width">
          <mat-label>{{ 'A note to the parents (optional)' | t }}</mat-label>
          <textarea matInput formControlName="note" rows="2" maxlength="300"></textarea>
        </mat-form-field>
        <p class="muted small">{{ (data.remaining === 1 ? 'You can suggest {n} more name.' : 'You can suggest {n} more names.') | t: { n: data.remaining } }}</p>
        @if (error()) {
          <p class="err" role="alert">{{ error() | t }}</p>
        }
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-button type="button" mat-dialog-close>{{ 'Cancel' | t }}</button>
        <button mat-flat-button type="submit" [disabled]="busy()">
          @if (busy()) {
            <mat-spinner diameter="18" />
          } @else {
            {{ 'Send suggestion' | t }}
          }
        </button>
      </mat-dialog-actions>
    </form>
  `,
  styles: `
    .intro {
      margin-top: 0;
    }
    .hint {
      display: flex;
      align-items: center;
      gap: 6px;
      color: var(--nk-ink-soft);
      margin: 0 0 8px;
    }
    .hint mat-icon {
      font-size: 18px;
      width: 18px;
      height: 18px;
    }
    .err {
      color: var(--mat-sys-error);
    }
  `,
})
export class SuggestDialog {
  protected readonly data = inject<SuggestDialogData>(MAT_DIALOG_DATA);
  private readonly ref = inject(MatDialogRef<SuggestDialog, boolean>);
  private readonly suggestions = inject(SuggestionsService);
  private readonly fb = inject(NonNullableFormBuilder);

  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly matches = signal<boolean | null>(null);

  protected readonly form = this.fb.group({
    name: ['', [Validators.required, Validators.pattern(NAME_PATTERN), (c: AbstractControl) => this.duplicate(c)]],
    meaning: ['', this.data.requireMeaning ? [Validators.required, Validators.minLength(2), Validators.maxLength(200)] : Validators.maxLength(200)],
    note: ['', Validators.maxLength(300)],
  });

  constructor() {
    this.form.controls.name.valueChanges.subscribe((v) =>
      this.matches.set(v.trim().length >= 2 ? startsWithSyllable(v, this.data.syllables) : null),
    );
  }

  private duplicate(c: AbstractControl): ValidationErrors | null {
    const v = typeof c.value === 'string' ? c.value : '';
    return v && this.data?.existingKeys.includes(nameKey(v)) ? { duplicate: true } : null;
  }

  protected async submit(): Promise<void> {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.busy()) return;
    if (this.data.remaining <= 0) {
      this.error.set('You’ve reached the suggestion limit for this poll.');
      return;
    }
    this.busy.set(true);
    this.error.set('');
    const v = this.form.getRawValue();
    try {
      await this.suggestions.create(this.data.pollId, this.data.user, {
        name: tidyName(v.name),
        meaning: v.meaning,
        note: v.note,
      });
      this.ref.close(true);
    } catch (err) {
      this.error.set(
        isPermissionDenied(err)
          ? 'Suggestions are closed for this poll right now.'
          : friendlyError(err, 'We couldn’t send your suggestion. Please try again.'),
      );
    } finally {
      this.busy.set(false);
    }
  }
}
