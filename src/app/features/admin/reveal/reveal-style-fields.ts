import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { AbstractControl, FormControl, FormGroup, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatRadioModule } from '@angular/material/radio';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import {
  BLESSINGS_MODE_LABELS,
  BLESSINGS_MODES,
  BlessingsMode,
  Celebration,
  CELEBRATION_LABELS,
  CELEBRATIONS,
  REVEAL_STYLE_LABELS,
  REVEAL_STYLES,
  RevealAnimation,
  RevealStyle,
  UPI_ID_PATTERN,
} from '../../../core/models/poll.model';

export type RevealStyleForm = FormGroup<{
  style: FormControl<RevealAnimation>;
  celebration: FormControl<Celebration>;
  showStats: FormControl<boolean>;
  runnersUp: FormControl<boolean>;
  thanksNote: FormControl<string>;
  guessing: FormControl<boolean>;
  blessings: FormControl<BlessingsMode>;
  shagun: FormControl<boolean>;
  upiId: FormControl<string>;
  upiName: FormControl<string>;
}>;

/** With shagun on, a UPI ID is needed (the pattern check on the field covers its shape). */
function upiNeeded(g: AbstractControl): ValidationErrors | null {
  const v = g.value as { shagun?: boolean; upiId?: string };
  const ctl = g.get('upiId');
  const missing = !!v.shagun && !v.upiId?.trim();
  if (ctl) {
    const { upiMissing: _, ...rest } = ctl.errors ?? {};
    const next = missing ? { ...rest, upiMissing: true } : rest;
    if (JSON.stringify(next) !== JSON.stringify(ctl.errors ?? {})) ctl.setErrors(Object.keys(next).length ? next : null);
  }
  return missing ? { upiMissing: true } : null;
}

export function createRevealStyleForm(r: RevealStyle): RevealStyleForm {
  const nn = { nonNullable: true } as const;
  return new FormGroup({
    style: new FormControl<RevealAnimation>(r.style, nn),
    celebration: new FormControl<Celebration>(r.celebration, nn),
    showStats: new FormControl(r.showStats, nn),
    runnersUp: new FormControl(r.runnersUp, nn),
    thanksNote: new FormControl(r.thanksNote, { ...nn, validators: Validators.maxLength(300) }),
    guessing: new FormControl(r.guessing, nn),
    blessings: new FormControl<BlessingsMode>(r.blessings, nn),
    shagun: new FormControl(r.shagun, nn),
    upiId: new FormControl(r.upiId, { ...nn, validators: Validators.pattern(UPI_ID_PATTERN) }),
    upiName: new FormControl(r.upiName, { ...nn, validators: Validators.maxLength(60) }),
  }, { validators: upiNeeded });
}

export function readRevealStyleForm(f: RevealStyleForm): RevealStyle {
  const v = f.getRawValue();
  return { ...v, thanksNote: v.thanksNote.trim(), upiId: v.upiId.trim(), upiName: v.upiName.trim() };
}

/** Reveal look: animation, celebration, stats, runners-up, a thank-you note, and (optionally) the games. */
@Component({
  selector: 'app-reveal-style-fields',
  imports: [ReactiveFormsModule, MatRadioModule, MatSlideToggleModule, MatFormFieldModule, MatInputModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div [formGroup]="form()" class="rs">
      <div class="rs-block">
        <span class="lbl" [id]="uid + '-style'">How the name appears</span>
        <mat-radio-group formControlName="style" [attr.aria-labelledby]="uid + '-style'">
          @for (s of styles; track s.key) {
            <mat-radio-button [value]="s.key">{{ s.label }}</mat-radio-button>
          }
        </mat-radio-group>
      </div>
      <div class="rs-block">
        <span class="lbl" [id]="uid + '-cel'">Celebration</span>
        <mat-radio-group formControlName="celebration" [attr.aria-labelledby]="uid + '-cel'">
          @for (c of celebrations; track c.key) {
            <mat-radio-button [value]="c.key">{{ c.label }}</mat-radio-button>
          }
        </mat-radio-group>
      </div>
      <div class="rs-toggles">
        <mat-slide-toggle formControlName="showStats">Show how the name did in the poll (“18 votes, #1”)</mat-slide-toggle>
        <mat-slide-toggle formControlName="runnersUp">Show the other family favourites (top 3)</mat-slide-toggle>
      </div>
      <mat-form-field appearance="outline" subscriptSizing="dynamic" class="rs-note">
        <mat-label>Thank-you note to everyone who voted (optional)</mat-label>
        <textarea matInput formControlName="thanksNote" rows="2" maxlength="300" placeholder="Thank you for helping us choose 💛"></textarea>
        <mat-hint align="end">{{ form().controls.thanksNote.value.length }}/300</mat-hint>
      </mat-form-field>
      @if (showGames()) {
        <div class="rs-toggles">
          <mat-slide-toggle formControlName="guessing">Guess the name: voters predict your pick while voting is open</mat-slide-toggle>
        </div>
        <div class="rs-block">
          <span class="lbl" [id]="uid + '-bl'">Blessings wall after the reveal</span>
          <mat-radio-group formControlName="blessings" [attr.aria-labelledby]="uid + '-bl'">
            @for (b of blessingModes; track b.key) {
              <mat-radio-button [value]="b.key">{{ b.label }}</mat-radio-button>
            }
          </mat-radio-group>
        </div>
      }
      <div class="rs-toggles">
        <mat-slide-toggle formControlName="shagun">Shagun: show your UPI QR on the reveal page</mat-slide-toggle>
      </div>
      @if (form().controls.shagun.value) {
        <div class="rs-upi">
          <mat-form-field appearance="outline" subscriptSizing="dynamic">
            <mat-label>Your UPI ID</mat-label>
            <input matInput formControlName="upiId" placeholder="name@okbank" autocomplete="off" autocapitalize="off" spellcheck="false" inputmode="email" />
            @if (form().controls.upiId.invalid) {
              <mat-error>Enter a UPI ID like name@okbank</mat-error>
            }
          </mat-form-field>
          <mat-form-field appearance="outline" subscriptSizing="dynamic">
            <mat-label>Name guests see (optional)</mat-label>
            <input matInput formControlName="upiName" maxlength="60" placeholder="Priya Sharma" />
          </mat-form-field>
          <p class="rs-hint">Guests scan it in any UPI app and the money goes straight to you; Naamkaran never touches it. Anyone with the poll link can see this UPI ID.</p>
        </div>
      }
    </div>
  `,
  styles: `
    .rs {
      display: grid;
      gap: 12px;
    }
    .rs-block {
      display: flex;
      flex-direction: column;
    }
    .rs-block mat-radio-group {
      display: flex;
      flex-wrap: wrap;
      gap: 0 12px;
    }
    .lbl {
      font-weight: 600;
      font-size: 0.9rem;
    }
    .rs-toggles {
      display: grid;
      gap: 6px;
    }
    .rs-toggles mat-slide-toggle {
      min-height: 40px;
      display: flex;
      align-items: center;
    }
    .rs-note {
      width: 100%;
    }
    .rs-upi {
      display: grid;
      gap: 10px;
    }
    .rs-hint {
      margin: 0;
      font-size: 0.85rem;
      opacity: 0.8;
    }
  `,
})
export class RevealStyleFields {
  readonly form = input.required<RevealStyleForm>();
  /** Guess-the-name and blessings options (the poll's Reveal tab shows them in their own card). */
  readonly showGames = input(true);
  protected readonly uid = `rs${Math.random().toString(36).slice(2, 8)}`;
  protected readonly styles = REVEAL_STYLES.map((key) => ({ key, label: REVEAL_STYLE_LABELS[key] }));
  protected readonly celebrations = CELEBRATIONS.map((key) => ({ key, label: CELEBRATION_LABELS[key] }));
  protected readonly blessingModes = BLESSINGS_MODES.map((key) => ({ key, label: BLESSINGS_MODE_LABELS[key] }));
}
