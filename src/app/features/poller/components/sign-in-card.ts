import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { TPipe } from '../../../core/i18n/t.pipe';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { AuthService } from '../../../core/services/auth.service';
import { errorCode, friendlyError } from '../../../core/utils/error-messages';
import { RouterLink } from '@angular/router';
import { InitialsPipe } from '../../../shared/pipes/initials.pipe';

/**
 * Google sign-in gate (follows Google's button branding guidelines) and, once signed in,
 * the voter's identity with "Not you? Switch account".
 */
@Component({
  selector: 'app-sign-in-card',
  imports: [TPipe, MatButtonModule, MatIconModule, MatProgressSpinnerModule, RouterLink, InitialsPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (auth.isGoogleUser() && auth.user(); as u) {
      <div class="who" animate.enter="enter-fade">
        <span class="avatar">
          @if (u.photoURL) {
            <img [src]="u.photoURL" alt="" referrerpolicy="no-referrer" />
          } @else {
            {{ u.displayName ?? u.email | initials }}
          }
        </span>
        <span class="who-text">
          <strong>{{ u.displayName || ('Signed in' | t) }}</strong>
          <span class="muted small">{{ u.email }}</span>
        </span>
        <button mat-button class="switch" (click)="switchAccount()" [disabled]="busy()" [attr.aria-label]="'Not you? Switch account' | t">
          <span class="switch-long">{{ 'Not you? Switch account' | t }}</span><span class="switch-short">{{ 'Switch' | t }}</span>
        </button>
      </div>
    } @else {
      <div class="gate nk-card" animate.enter="enter-up">
        @if (auth.isPasswordUser()) {
          <div class="banner banner-info">
            <mat-icon>admin_panel_settings</mat-icon>
            <span>{{ "You're signed in as admin. Sign in with Google to vote as a guest." | t }}</span>
          </div>
        }
        <h2>{{ heading() | t }}</h2>
        <button type="button" class="gsi-btn" (click)="signIn()" [disabled]="busy()">
          @if (busy()) {
            <mat-spinner diameter="18" />
          } @else {
            <svg class="g-logo" viewBox="0 0 48 48" aria-hidden="true">
              <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
              <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
              <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
              <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
            </svg>
          }
          <span>{{ 'Continue with Google' | t }}</span>
        </button>
        <p class="muted small why">
          <mat-icon>lock</mat-icon>
          {{ note() | t }}
        </p>
        <p class="muted small legal-note">
          {{ 'By continuing, you agree to the' | t }} <a routerLink="/terms" target="_blank">{{ 'Terms' | t }}</a> {{ 'and' | t }}
          <a routerLink="/privacy" target="_blank">{{ 'Privacy policy' | t }}</a>{{ 'legal-note-end' | t }}
        </p>
        @if (proxyHint()) {
          <p class="muted small no-google">{{ 'No Google account? Ask the parents to record your vote for you.' | t }}</p>
        }
        @if (error()) {
          <p class="err" role="alert">{{ error() | t }}</p>
        }
      </div>
    }
  `,
  styles: `
    .who {
      display: flex;
      align-items: center;
      gap: 12px;
      flex-wrap: wrap;
      padding: 10px 14px;
      border-radius: var(--nk-radius);
      background: var(--nk-surface);
      border: 1px solid var(--nk-line);
    }
    .who-text {
      display: flex;
      flex-direction: column;
      min-width: 0;
      flex: 1;
    }
    .who-text strong,
    .who-text .small {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .switch {
      flex: none;
    }
    .switch-short {
      display: none;
    }
    /* Phones: keep name and email on one line each; the switch button gets a short label. */
    @media (max-width: 599.98px) {
      .who {
        flex-wrap: nowrap;
      }
      .switch-long {
        display: none;
      }
      .switch-short {
        display: inline;
      }
    }
    .gate {
      text-align: center;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 14px;
    }
    .gate h2 {
      margin: 0;
    }
    .why {
      display: flex;
      align-items: center;
      gap: 6px;
      margin: 0;
    }
    .no-google {
      margin: 0;
    }
    .legal-note {
      margin: 0;
      font-size: 0.75rem;
    }
    .legal-note a {
      color: inherit;
    }
    .why mat-icon {
      flex: none;
      font-size: 16px;
      width: 16px;
      height: 16px;
    }
    .err {
      color: var(--mat-sys-error);
      margin: 0;
    }
    .gsi-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 12px;
      height: 44px;
      min-width: 240px;
      padding: 0 16px;
      border-radius: 22px;
      border: 1px solid #747775;
      background: #fff;
      color: #1f1f1f;
      font: 500 15px/20px Roboto, var(--nk-font-body);
      letter-spacing: 0.25px;
      cursor: pointer;
      transition:
        box-shadow 160ms ease,
        background-color 160ms ease;
    }
    .gsi-btn:hover:not([disabled]) {
      background: #f8f9fa;
      box-shadow: 0 1px 3px rgba(60, 64, 67, 0.3);
    }
    .gsi-btn[disabled] {
      opacity: 0.7;
      cursor: progress;
    }
    :host-context(html.dark-theme) .gsi-btn {
      background: #131314;
      color: #e3e3e3;
      border-color: #8e918f;
    }
    .g-logo {
      width: 20px;
      height: 20px;
    }
  `,
})
export class SignInCard {
  protected readonly auth = inject(AuthService);
  readonly heading = input('Sign in to vote');
  /** Voting page only: tell people without Google that the parents can record their vote. */
  readonly proxyHint = input(false);
  readonly note = input('So each person votes only once. We only see your name and email.');
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly redirectMessage = computed(() => {
    const e = this.auth.redirectError();
    return e ? this.describe(e) : '';
  });

  constructor() {
    effect(() => {
      const m = this.redirectMessage();
      if (m) this.error.set(m);
    });
  }

  protected async signIn(): Promise<void> {
    this.busy.set(true);
    this.error.set('');
    try {
      await this.auth.signInWithGoogle(this.auth.isPasswordUser());
    } catch (err) {
      this.error.set(this.describe(err));
    } finally {
      this.busy.set(false);
    }
  }

  protected async switchAccount(): Promise<void> {
    this.busy.set(true);
    try {
      await this.auth.switchGoogleAccount();
    } catch (err) {
      this.error.set(this.describe(err));
    } finally {
      this.busy.set(false);
    }
  }

  private describe(err: unknown): string {
    if (err instanceof Error && errorCode(err).startsWith('app/')) return err.message;
    if (errorCode(err) === 'auth/popup-closed-by-user') return '';
    return friendlyError(err, 'Sign-in didn’t work. Please try again.');
  }
}
