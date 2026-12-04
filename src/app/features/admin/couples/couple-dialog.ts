import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { ACCENT_TOKENS, AccentToken, Couple } from '../../../core/models/couple.model';
import { AccentPicker } from '../../../shared/components/accent-picker/accent-picker';
import { CouplesService } from '../../../core/services/couples.service';
import { ToastService } from '../../../core/services/toast.service';

@Component({
  selector: 'app-couple-dialog',
  imports: [ReactiveFormsModule, MatDialogModule, MatButtonModule, MatFormFieldModule, MatInputModule, MatProgressSpinnerModule, AccentPicker],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h2 mat-dialog-title>{{ data ? 'Edit couple' : 'Add a couple' }}</h2>
    <form [formGroup]="form" (ngSubmit)="save()">
      <mat-dialog-content>
        <div class="form-grid">
          <mat-form-field appearance="outline" subscriptSizing="dynamic">
            <mat-label>Partner 1 name</mat-label>
            <input matInput formControlName="partner1Name" required cdkFocusInitial />
            <mat-error>Required</mat-error>
          </mat-form-field>
          <mat-form-field appearance="outline" subscriptSizing="dynamic">
            <mat-label>Partner 2 name</mat-label>
            <input matInput formControlName="partner2Name" required />
            <mat-error>Required</mat-error>
          </mat-form-field>
          <mat-form-field appearance="outline" subscriptSizing="dynamic">
            <mat-label>Family name</mat-label>
            <input matInput formControlName="familyName" />
          </mat-form-field>
          <mat-form-field appearance="outline" subscriptSizing="dynamic">
            <mat-label>City</mat-label>
            <input matInput formControlName="city" />
          </mat-form-field>
          <mat-form-field appearance="outline" subscriptSizing="dynamic">
            <mat-label>Email</mat-label>
            <input matInput type="email" formControlName="email" />
            <mat-error>Enter a valid email</mat-error>
          </mat-form-field>
          <mat-form-field appearance="outline" subscriptSizing="dynamic">
            <mat-label>Phone</mat-label>
            <input matInput type="tel" formControlName="phone" />
          </mat-form-field>
          <mat-form-field appearance="outline" subscriptSizing="dynamic" class="span-all">
            <mat-label>Notes</mat-label>
            <textarea matInput rows="2" formControlName="notes"></textarea>
          </mat-form-field>
        </div>
        <app-accent-picker [control]="form.controls.coverColor" />
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button mat-button type="button" mat-dialog-close>Cancel</button>
        <button mat-flat-button type="submit" [disabled]="busy()">
          @if (busy()) {
            <mat-spinner diameter="18" />
          }
          {{ data ? 'Save changes' : 'Add couple' }}
        </button>
      </mat-dialog-actions>
    </form>
  `,
})
export class CoupleDialog {
  protected readonly data = inject<Couple | null>(MAT_DIALOG_DATA);
  private readonly ref = inject(MatDialogRef<CoupleDialog, string>);
  private readonly couples = inject(CouplesService);
  private readonly toast = inject(ToastService);
  private readonly fb = inject(NonNullableFormBuilder);

  protected readonly busy = signal(false);

  protected readonly form = this.fb.group({
    partner1Name: [this.data?.partner1Name ?? '', [Validators.required, Validators.maxLength(60)]],
    partner2Name: [this.data?.partner2Name ?? '', [Validators.required, Validators.maxLength(60)]],
    familyName: [this.data?.familyName ?? ''],
    email: [this.data?.email ?? '', Validators.email],
    phone: [this.data?.phone ?? ''],
    city: [this.data?.city ?? ''],
    notes: [this.data?.notes ?? ''],
    coverColor: [(this.data?.coverColor ?? ACCENT_TOKENS[Math.floor(Math.random() * ACCENT_TOKENS.length)]) as AccentToken],
  });

  protected async save(): Promise<void> {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.busy()) return;
    this.busy.set(true);
    try {
      // The couple's own note to the team isn't edited here; keep it.
      const v = { ...this.form.getRawValue(), teamNote: this.data?.teamNote };
      if (this.data) {
        await this.couples.update(this.data, v);
        this.toast.success('Couple updated');
        this.ref.close(this.data.id);
      } else {
        const id = await this.couples.create(v);
        this.toast.success('Couple added');
        this.ref.close(id);
      }
    } catch (err) {
      this.toast.error(err);
    } finally {
      this.busy.set(false);
    }
  }
}
