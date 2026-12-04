import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { map, startWith, switchMap } from 'rxjs';
import { FormControl, FormGroup, ReactiveFormsModule, ValidatorFn, Validators } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import {
  ACCENT_COLORS,
  ACCENT_TOKENS,
  AccentToken,
  Couple,
  CoupleInput,
  DEFAULT_LOOK,
  PATTERN_LABELS,
  PATTERNS,
  PollPattern,
} from '../../core/models/couple.model';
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
  /** Poll page look (family portal only). */
  useAccent: FormControl<boolean>;
  pattern: FormControl<PollPattern>;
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
    useAccent: new FormControl((c?.pollLook ?? DEFAULT_LOOK).useAccent, { nonNullable: true }),
    pattern: new FormControl<PollPattern>((c?.pollLook ?? DEFAULT_LOOK).pattern, { nonNullable: true }),
  });
}

export function readCoupleForm(f: CoupleForm): CoupleInput {
  const { useAccent, pattern, ...profile } = f.getRawValue();
  return { ...profile, pollLook: { useAccent, pattern } };
}

/** Profile fields shared by registration and the family profile page. */
@Component({
  selector: 'app-couple-form-fields',
  imports: [ReactiveFormsModule, MatFormFieldModule, MatInputModule, MatSlideToggleModule, AccentPicker],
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

    @if (showLook()) {
      <fieldset class="look" [formGroup]="form()">
        <legend>Your poll page</legend>
        <mat-slide-toggle formControlName="useAccent">Use this colour on our poll pages</mat-slide-toggle>
        <p class="hint">Otherwise your poll pages use Naamkaran gold.</p>
        <span class="sub" id="pattern-lbl">Background pattern</span>
        <div class="patterns" role="radiogroup" aria-labelledby="pattern-lbl">
          @for (p of patterns; track p) {
            <label class="pattern" [class.on]="look().pattern === p">
              <input type="radio" class="visually-hidden" formControlName="pattern" [value]="p" />
              <span
                class="pt-tile"
                [style.--pt-ink]="tint().ink"
                [style.--pt-bg]="tint().bg"
                [attr.data-pattern]="p"
              ></span>
              <span class="pt-label">{{ labels[p] }}</span>
            </label>
          }
        </div>
        <p class="hint">Applies to all your poll pages as soon as you save.</p>
      </fieldset>
    }
  `,
  styles: `
    .look {
      border: 0;
      padding: 0;
      margin: 20px 0 0;
      display: grid;
      gap: 8px;
      min-width: 0;
    }
    legend {
      font-weight: 600;
      margin-bottom: 4px;
      padding: 0;
    }
    .hint {
      margin: 0;
      font-size: 0.8rem;
      color: var(--nk-ink-soft);
    }
    .sub {
      font-size: 0.85rem;
      color: var(--nk-ink-soft);
      margin-top: 6px;
    }
    .patterns {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(92px, 1fr));
      gap: 10px;
    }
    .pattern {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 6px;
      cursor: pointer;
      font-size: 0.8rem;
      text-align: center;
    }
    .pt-tile {
      width: 100%;
      height: 64px;
      border-radius: 12px;
      border: 2px solid var(--nk-line);
      background: color-mix(in srgb, var(--pt-bg) 35%, var(--nk-surface));
      position: relative;
      overflow: hidden;
    }
    .pt-tile::after {
      content: '';
      position: absolute;
      inset: -40%;
      background: var(--pt-ink);
      opacity: 0.55;
      mask: var(--pt-mask) center / var(--pt-size, 120%) no-repeat;
    }
    .pt-tile[data-pattern='mandala'] { --pt-mask: url('/mandala.svg'); }
    .pt-tile[data-pattern='florals'] { --pt-mask: url('/pattern-florals.svg'); }
    .pt-tile[data-pattern='stars'] { --pt-mask: url('/pattern-stars.svg'); --pt-size: 64%; }
    .pt-tile[data-pattern='rangoli'] { --pt-mask: url('/pattern-rangoli.svg'); }
    .pt-tile[data-pattern='plain']::after { display: none; }
    .pattern.on .pt-tile {
      border-color: var(--nk-ink);
    }
    .pattern.on .pt-label {
      font-weight: 700;
    }
    .pattern:focus-within .pt-tile {
      outline: 3px solid var(--nk-marigold);
      outline-offset: 2px;
    }
  `,
})
export class CoupleFormFields {
  readonly form = input.required<CoupleForm>();
  readonly showTeamNote = input(true);
  /** Poll page look: shown on the family profile, not at registration. */
  readonly showLook = input(false);
  protected readonly patterns = PATTERNS;
  protected readonly labels = PATTERN_LABELS;
  /** Live form values (the colour is picked in a child component). */
  protected readonly look = toSignal(
    toObservable(this.form).pipe(switchMap((f) =>
        f.valueChanges.pipe(
          startWith(null),
          map(() => {
            const v = f.getRawValue();
            return { useAccent: v.useAccent, pattern: v.pattern, coverColor: v.coverColor };
          }),
        ),
      ),
    ),
    { initialValue: { useAccent: false, pattern: 'mandala' as PollPattern, coverColor: 'marigold' as AccentToken } },
  );
  protected readonly tint = computed(() => {
    const v = this.look();
    return v.useAccent ? { ink: ACCENT_COLORS[v.coverColor].fg, bg: ACCENT_COLORS[v.coverColor].bg } : { ink: '#B7791F', bg: '#F6C56F' };
  });
}
