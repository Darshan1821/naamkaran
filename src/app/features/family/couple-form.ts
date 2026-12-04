import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, ValidatorFn, Validators } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { ACCENT_TOKENS, AccentToken, Couple, CoupleInput } from '../../core/models/couple.model';
import { AccentPicker } from '../../shared/components/accent-picker/accent-picker';

export type CoupleForm = FormGroup<{
  partner1Name: FormControl<string>;
  partner2Name: FormControl<string>;
  familyName: FormControl<string>;
  city: FormControl<string>;
  email: FormControl<string>;
  phone: FormControl<string>;
  notes: FormControl<string>;
  teamNote: FormControl<string>;
  coverColor: FormControl<AccentToken>;
}>;

export function createCoupleForm(c: Couple | null, defaultEmail = ''): CoupleForm {
  const text = (v: string | undefined, ...validators: ValidatorFn[]): FormControl<string> =>
    new FormControl(v ?? '', { nonNullable: true, validators });
  return new FormGroup({
    partner1Name: text(c?.partner1Name, Validators.required, Validators.maxLength(60)),
    partner2Name: text(c?.partner2Name, Validators.required, Validators.maxLength(60)),
    familyName: text(c?.familyName, Validators.maxLength(60)),
    city: text(c?.city, Validators.maxLength(60)),
    email: text(c?.email ?? defaultEmail, Validators.email, Validators.maxLength(120)),
    phone: text(c?.phone, Validators.maxLength(30)),
    notes: text(c?.notes, Validators.maxLength(1000)),
    teamNote: text(c?.teamNote, Validators.maxLength(500)),
    coverColor: new FormControl<AccentToken>(
      c?.coverColor ?? ACCENT_TOKENS[Math.floor(Math.random() * ACCENT_TOKENS.length)],
      { nonNullable: true },
    ),
  });
}

export function readCoupleForm(f: CoupleForm): CoupleInput {
  return f.getRawValue();
}

/** Profile fields shared by registration and the family profile page. */
@Component({
  selector: 'app-couple-form-fields',
  imports: [ReactiveFormsModule, MatFormFieldModule, MatInputModule, AccentPicker],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="form-grid" [formGroup]="form()">
      <mat-form-field appearance="outline" subscriptSizing="dynamic">
        <mat-label>Parent 1 name</mat-label>
        <input matInput formControlName="partner1Name" required autocomplete="given-name" />
        <mat-error>Required</mat-error>
      </mat-form-field>
      <mat-form-field appearance="outline" subscriptSizing="dynamic">
        <mat-label>Parent 2 name</mat-label>
        <input matInput formControlName="partner2Name" required />
        <mat-error>Required</mat-error>
      </mat-form-field>
      <mat-form-field appearance="outline" subscriptSizing="dynamic">
        <mat-label>Family name</mat-label>
        <input matInput formControlName="familyName" autocomplete="family-name" />
      </mat-form-field>
      <mat-form-field appearance="outline" subscriptSizing="dynamic">
        <mat-label>City</mat-label>
        <input matInput formControlName="city" autocomplete="address-level2" />
      </mat-form-field>
      <mat-form-field appearance="outline" subscriptSizing="dynamic">
        <mat-label>Contact email</mat-label>
        <input matInput type="email" formControlName="email" autocomplete="email" />
        <mat-error>Enter a valid email</mat-error>
      </mat-form-field>
      <mat-form-field appearance="outline" subscriptSizing="dynamic">
        <mat-label>Phone</mat-label>
        <input matInput type="tel" formControlName="phone" autocomplete="tel" />
      </mat-form-field>
      @if (showTeamNote()) {
        <mat-form-field appearance="outline" subscriptSizing="dynamic" class="span-all">
          <mat-label>A note for the Naamkaran team (optional)</mat-label>
          <textarea matInput rows="2" formControlName="teamNote" maxlength="500"></textarea>
          <mat-hint>e.g. how you heard about us, or when the naming ceremony is.</mat-hint>
        </mat-form-field>
      }
    </div>
    <app-accent-picker [control]="form().controls.coverColor" />
  `,
})
export class CoupleFormFields {
  readonly form = input.required<CoupleForm>();
  readonly showTeamNote = input(true);
}
