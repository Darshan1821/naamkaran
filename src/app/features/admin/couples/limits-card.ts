import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { Couple } from '../../../core/models/couple.model';
import { DEFAULT_LIMITS, FamilyLimits, LIMIT_BOUNDS, limitsOf } from '../../../core/models/limits.model';
import { LimitsService } from '../../../core/services/limits.service';
import { ToastService } from '../../../core/services/toast.service';

type LimitForm = FormGroup<Record<keyof FamilyLimits, FormControl<number | null>>>;

/** Admin (couple page): the family's usage against its limits, overrides and a recount. */
@Component({
  selector: 'app-limits-card',
  imports: [ReactiveFormsModule, MatButtonModule, MatFormFieldModule, MatIconModule, MatInputModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="nk-card lc" aria-labelledby="lc-h">
      <h2 id="lc-h"><mat-icon aria-hidden="true">speed</mat-icon> Limits</h2>
      <p class="muted small">
        Babies {{ couple().babyCount }} / {{ limits().maxBabies }} · Polls {{ couple().pollCount }} / {{ limits().maxPolls }} ·
        Up to {{ limits().maxNames }} names per poll. Leave a box empty for the default
        ({{ defaults.maxBabies }} / {{ defaults.maxPolls }} / {{ defaults.maxNames }}). Counts look off for an older family? Recount.
      </p>
      <form class="lc-form" [formGroup]="form" (ngSubmit)="save()">
        @for (f of fields; track f.key) {
          <mat-form-field appearance="outline" subscriptSizing="dynamic">
            <mat-label>{{ f.label }}</mat-label>
            <input matInput type="number" [formControlName]="f.key" [min]="bounds[f.key][0]" [max]="bounds[f.key][1]" [placeholder]="'' + defaults[f.key]" />
          </mat-form-field>
        }
        <button mat-flat-button type="submit" [disabled]="form.invalid || form.pristine || busy()">Save limits</button>
        <button mat-stroked-button type="button" (click)="recount()" [disabled]="busy()"><mat-icon>refresh</mat-icon> Recount</button>
      </form>
    </section>
  `,
  styles: `
    :host {
      display: block;
      margin-bottom: 8px;
    }
    .lc h2 {
      display: flex;
      align-items: center;
      gap: 8px;
      margin: 0 0 4px;
    }
    .lc-form {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 10px;
      margin-top: 10px;
    }
    .lc-form mat-form-field {
      width: 150px;
    }
  `,
})
export class LimitsCard {
  readonly couple = input.required<Couple>();
  private readonly svc = inject(LimitsService);
  private readonly toast = inject(ToastService);

  protected readonly defaults = DEFAULT_LIMITS;
  protected readonly bounds = LIMIT_BOUNDS;
  protected readonly fields: { key: keyof FamilyLimits; label: string }[] = [
    { key: 'maxBabies', label: 'Babies' },
    { key: 'maxPolls', label: 'Polls' },
    { key: 'maxNames', label: 'Names per poll' },
  ];
  protected readonly limits = computed(() => limitsOf(this.couple()));
  protected readonly busy = signal(false);
  protected readonly form: LimitForm = new FormGroup({
    maxBabies: this.control('maxBabies'),
    maxPolls: this.control('maxPolls'),
    maxNames: this.control('maxNames'),
  });

  constructor() {
    effect(() => {
      const l = this.couple().limits ?? {};
      if (this.form.pristine) this.form.reset({ maxBabies: l.maxBabies ?? null, maxPolls: l.maxPolls ?? null, maxNames: l.maxNames ?? null });
    });
  }

  private control(k: keyof FamilyLimits): FormControl<number | null> {
    const [min, max] = LIMIT_BOUNDS[k];
    return new FormControl<number | null>(null, [Validators.min(min), Validators.max(max), Validators.pattern(/^\d*$/)]);
  }

  protected async save(): Promise<void> {
    this.busy.set(true);
    try {
      const v = this.form.getRawValue();
      await this.svc.setLimits(this.couple().id, v);
      this.form.markAsPristine();
      this.toast.success('Limits saved');
    } catch (err) {
      this.toast.error(err);
    } finally {
      this.busy.set(false);
    }
  }

  protected async recount(): Promise<void> {
    this.busy.set(true);
    try {
      const c = await this.svc.recount(this.couple().id);
      this.toast.success(`Recounted: ${c.babies} ${c.babies === 1 ? 'baby' : 'babies'}, ${c.polls} ${c.polls === 1 ? 'poll' : 'polls'}`);
    } catch (err) {
      this.toast.error(err);
    } finally {
      this.busy.set(false);
    }
  }
}
