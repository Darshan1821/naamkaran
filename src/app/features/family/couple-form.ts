import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, ValidatorFn, Validators } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { ACCENT_COLORS, ACCENT_TOKENS, AccentToken, Couple, CoupleInput } from '../../core/models/couple.model';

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
  imports: [ReactiveFormsModule, MatFormFieldModule, MatInputModule, MatIconModule],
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
    <fieldset class="swatches" [formGroup]="form()" [disabled]="form().disabled">
      <legend>Accent colour</legend>
      @for (t of tokens; track t) {
        <label class="swatch" [style.background]="colors[t].bg" [class.on]="form().controls.coverColor.value === t">
          <input type="radio" class="visually-hidden" formControlName="coverColor" [value]="t" />
          <span class="visually-hidden">{{ colors[t].label }}</span>
          @if (form().controls.coverColor.value === t) {
            <mat-icon [style.color]="colors[t].fg">check</mat-icon>
          }
        </label>
      }
    </fieldset>
  `,
  styles: `
    .swatches {
      border: 0;
      padding: 0;
      margin: 12px 0 0;
      display: flex;
      gap: 10px;
      flex-wrap: wrap;
    }
    legend {
      font-size: 0.85rem;
      color: var(--nk-ink-soft);
      margin-bottom: 8px;
    }
    .swatch {
      width: 40px;
      height: 40px;
      border-radius: 50%;
      display: grid;
      place-items: center;
      cursor: pointer;
      border: 3px solid transparent;
    }
    .swatch.on {
      border-color: var(--nk-ink);
    }
    .swatch:focus-within {
      outline: 3px solid var(--nk-marigold);
      outline-offset: 2px;
    }
  `,
})
export class CoupleFormFields {
  readonly form = input.required<CoupleForm>();
  readonly showTeamNote = input(true);
  protected readonly tokens = ACCENT_TOKENS;
  protected readonly colors = ACCENT_COLORS;
}
