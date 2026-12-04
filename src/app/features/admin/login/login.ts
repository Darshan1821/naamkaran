import { ChangeDetectionStrategy, Component, inject, input, OnInit, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { Router, RouterLink } from '@angular/router';
import { AdminCheckError, AuthService, NotAdminError } from '../../../core/services/auth.service';
import { ThemeService } from '../../../core/services/theme.service';
import { friendlyError } from '../../../core/utils/error-messages';

@Component({
  selector: 'app-admin-login',
  imports: [ReactiveFormsModule, RouterLink, MatButtonModule, MatFormFieldModule, MatIconModule, MatInputModule, MatProgressSpinnerModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="login hero-bg hero-bg-center">
      <button mat-icon-button class="theme" (click)="theme.toggle()" aria-label="Toggle dark mode">
        <mat-icon>{{ theme.mode() === 'dark' ? 'light_mode' : 'dark_mode' }}</mat-icon>
      </button>
      <form class="card nk-card" [formGroup]="form" (ngSubmit)="submit()" animate.enter="enter-up">
        <div class="brand"><img src="favicon.svg" alt="" width="40" height="40" /></div>
        <h1>Admin sign in</h1>
        <p class="muted">Manage couples, babies and name polls.</p>

        @if (error()) {
          <div class="banner banner-error" role="alert"><mat-icon>error</mat-icon>{{ error() }}</div>
        }
        @if (info()) {
          <div class="banner banner-info" role="status"><mat-icon>mail</mat-icon>{{ info() }}</div>
        }

        <mat-form-field appearance="outline" subscriptSizing="dynamic" class="full-width">
          <mat-label>Email</mat-label>
          <input matInput type="email" formControlName="email" autocomplete="username" />
          @if (form.controls.email.hasError('email')) {
            <mat-error>Enter a valid email address.</mat-error>
          }
        </mat-form-field>

        <mat-form-field appearance="outline" subscriptSizing="dynamic" class="full-width">
          <mat-label>Password</mat-label>
          <input matInput [type]="showPassword() ? 'text' : 'password'" formControlName="password" autocomplete="current-password" />
          <button
            mat-icon-button
            matSuffix
            type="button"
            (click)="showPassword.set(!showPassword())"
            [attr.aria-label]="showPassword() ? 'Hide password' : 'Show password'"
            [attr.aria-pressed]="showPassword()"
          >
            <mat-icon>{{ showPassword() ? 'visibility_off' : 'visibility' }}</mat-icon>
          </button>
        </mat-form-field>

        <button mat-flat-button type="submit" class="submit" [disabled]="busy()" [attr.aria-busy]="busy()">
          @if (busy()) {
            <mat-spinner diameter="18" strokeWidth="2.5" />
            Signing in…
          } @else {
            Sign in
          }
        </button>
        <div class="row links">
          <button mat-button type="button" (click)="forgot()" [disabled]="busy()">Forgot password?</button>
          <span class="spacer"></span>
          <a mat-button routerLink="/">Back to site</a>
        </div>
      </form>
    </main>
  `,
  styles: `
    .login {
      min-height: 100dvh;
      display: grid;
      place-items: center;
      padding: 24px 16px;
    }
    .theme {
      position: absolute;
      top: 12px;
      right: 12px;
    }
    .card {
      width: 100%;
      max-width: 420px;
      display: flex;
      flex-direction: column;
      gap: 12px;
      padding: 28px;
    }
    .brand {
      text-align: center;
    }
    h1,
    p {
      text-align: center;
      margin: 0;
    }
    .submit {
      height: 46px;
    }
    .links {
      gap: 0;
    }
  `,
})
export class Login implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly fb = inject(NonNullableFormBuilder);
  protected readonly theme = inject(ThemeService);

  readonly returnUrl = input<string>();
  readonly denied = input<string>();

  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly info = signal('');
  protected readonly showPassword = signal(false);

  protected readonly form = this.fb.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', Validators.required],
  });

  ngOnInit(): void {
    if (this.denied()) {
      // Signed in, but not an admin (e.g. a Google voter) — sign out of that session.
      void this.auth.signOut();
      this.error.set('This account is not authorized for admin access.');
    }
  }

  protected async submit(): Promise<void> {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    this.info.set('');
    const { email, password } = this.form.getRawValue();
    try {
      await this.auth.signInAdmin(email, password);
      const target = this.returnUrl()?.startsWith('/admin') ? this.returnUrl()! : '/admin/dashboard';
      await this.router.navigateByUrl(target);
    } catch (err) {
      this.error.set(err instanceof NotAdminError || err instanceof AdminCheckError ? err.message : friendlyError(err, 'Sign-in failed. Please try again.'));
    } finally {
      this.busy.set(false);
    }
  }

  protected async forgot(): Promise<void> {
    const email = this.form.controls.email.value.trim();
    this.error.set('');
    this.info.set('');
    if (!email || this.form.controls.email.invalid) {
      this.error.set('Enter your email above first, then tap “Forgot password?”.');
      return;
    }
    this.busy.set(true);
    try {
      await this.auth.sendPasswordReset(email);
      this.info.set('If that email belongs to an admin, a password reset link is on its way.');
    } catch (err) {
      this.error.set(friendlyError(err));
    } finally {
      this.busy.set(false);
    }
  }
}
