import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { Suggestion } from '../../../core/models/poll.model';
import { NAME_PATTERN, tidyName } from '../../../core/utils/name-utils';

export interface ApproveResult {
  name: string;
  meaning: string;
}

@Component({
  selector: 'app-approve-dialog',
  imports: [ReactiveFormsModule, MatDialogModule, MatButtonModule, MatFormFieldModule, MatInputModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2 mat-dialog-title>Approve suggestion</h2>
    <form [formGroup]="form">
      <mat-dialog-content>
        <p class="muted">Suggested by {{ data.suggestedByName || data.suggestedByEmail }}. Tidy it up before it goes on the ballot.</p>
        @if (data.note) {
          <blockquote class="note">“{{ data.note }}”</blockquote>
        }
        <mat-form-field appearance="outline" subscriptSizing="dynamic" class="full-width">
          <mat-label>Name</mat-label>
          <input matInput formControlName="name" maxlength="40" />
          <mat-error>Use 2–40 letters, spaces, hyphens or apostrophes.</mat-error>
        </mat-form-field>
        <mat-form-field appearance="outline" subscriptSizing="dynamic" class="full-width">
          <mat-label>Meaning</mat-label>
          <input matInput formControlName="meaning" />
        </mat-form-field>
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-button type="button" mat-dialog-close>Cancel</button>
        <button mat-flat-button type="button" [disabled]="form.invalid" [mat-dialog-close]="result()">Approve &amp; add to ballot</button>
      </mat-dialog-actions>
    </form>
  `,
  styles: `
    .note {
      margin: 0 0 16px;
      padding: 10px 14px;
      border-left: 3px solid var(--nk-rose);
      background: var(--nk-surface-2);
      font-style: italic;
    }
  `,
})
export class ApproveDialog {
  protected readonly data = inject<Suggestion>(MAT_DIALOG_DATA);
  protected readonly form = inject(NonNullableFormBuilder).group({
    name: [tidyName(this.data.name), [Validators.required, Validators.pattern(NAME_PATTERN)]],
    meaning: [this.data.meaning ?? ''],
  });

  protected result(): ApproveResult {
    const v = this.form.getRawValue();
    return { name: tidyName(v.name), meaning: v.meaning };
  }
}
