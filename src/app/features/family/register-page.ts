import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { AnalyticsService } from '../../core/services/analytics.service';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { FamilyService } from '../../core/services/family.service';
import { ToastService } from '../../core/services/toast.service';
import { errorCode } from '../../core/utils/error-messages';
import { CoupleFormFields, createCoupleForm, readCoupleForm } from './couple-form';

/** First-time couple profile. Saving creates a pending couple and asks the admin for approval. */
@Component({
  selector: 'app-register-page',
  imports: [ReactiveFormsModule, RouterLink, MatButtonModule, MatCheckboxModule, MatIconModule, MatProgressSpinnerModule, CoupleFormFields],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="reg hero-bg">
      <form class="card nk-card" [formGroup]="form" (ngSubmit)="submit()" animate.enter="enter-up">
        <div class="eyebrow">Step 1 of 2 · Your family</div>
        <h1>Tell us about your family</h1>
        <p class="muted">
          Signed in as <strong>{{ auth.user()?.email }}</strong>.
          After you submit, the Naamkaran team reviews your profile — usually within a day. You can explore and edit
          everything in the meantime.
        </p>

        <app-couple-form-fields [form]="form" />

        <mat-checkbox [formControl]="terms" class="terms">
          I'm a parent or guardian of this baby, and I'll only invite family and friends to the poll.
        </mat-checkbox>
        <p class="muted small legal-note">
          By submitting, you agree to the <a routerLink="/terms" target="_blank">Terms of use</a> and the
          <a routerLink="/privacy" target="_blank">Privacy policy</a>.
        </p>
        @if (terms.touched && terms.invalid) {
          <p class="err" role="alert">Please confirm to continue.</p>
        }

        <div class="row actions">
          <a mat-button routerLink="/family">Back</a>
          <span class="spacer"></span>
          <button mat-flat-button type="submit" [disabled]="busy()">
            @if (busy()) {
              <mat-spinner diameter="18" />
            }
            Submit for approval
          </button>
        </div>
      </form>
    </main>
  `,
  styles: `
    .reg {
      min-height: 100dvh;
      display: grid;
      place-items: start center;
      padding: 32px 16px;
    }
    .card {
      width: 100%;
      max-width: 720px;
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    h1 {
      margin: 0;
    }
    .terms {
      margin-top: 8px;
    }
    .legal-note {
      margin: 0 0 0 40px;
    }
    .err {
      color: var(--mat-sys-error);
      margin: 0;
    }
    .actions {
      margin-top: 8px;
    }
  `,
})
export class RegisterPage {
  protected readonly auth = inject(AuthService);
  private readonly family = inject(FamilyService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly analytics = inject(AnalyticsService);

  protected readonly form = createCoupleForm(null, (this.auth.user()?.email ?? '').toLowerCase());
  protected readonly terms = new FormControl(false, { nonNullable: true, validators: Validators.requiredTrue });
  protected readonly busy = signal(false);

  protected async submit(): Promise<void> {
    this.form.markAllAsTouched();
    this.terms.markAsTouched();
    const user = this.auth.user();
    if (this.form.invalid || this.terms.invalid || this.busy() || !user) return;
    this.busy.set(true);
    try {
      await this.family.register(user, readCoupleForm(this.form));
      this.analytics.event('family_registered');
      this.toast.success('Request sent! We’ll let you know once you’re approved.');
      await this.router.navigateByUrl('/family/overview');
    } catch (err) {
      this.family.forgetOwner(user.uid); // ask afresh: registered from another tab or device?
      if (errorCode(err) === 'permission-denied' && (await this.family.getOwner(user.uid).catch(() => null))) {
        this.toast.info('You’ve already registered — opening your portal.');
        await this.router.navigateByUrl('/family/overview');
      } else {
        this.toast.error(err);
      }
    } finally {
      this.busy.set(false);
    }
  }
}
