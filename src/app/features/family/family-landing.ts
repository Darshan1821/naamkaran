import { ChangeDetectionStrategy, Component, effect, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { FamilyService } from '../../core/services/family.service';
import { ThemeService } from '../../core/services/theme.service';
import { friendlyError, isPermissionDenied } from '../../core/utils/error-messages';
import { SignInCard } from '../poller/components/sign-in-card';

/** /family: what couples get, and Google sign-in that leads to registration or the portal. */
@Component({
  selector: 'app-family-landing',
  imports: [RouterLink, MatButtonModule, MatIconModule, MatProgressSpinnerModule, SignInCard],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="fl hero-bg">
      <header class="top">
        <a class="brand" routerLink="/"><img src="favicon.svg" alt="" width="28" height="28" /> Naamkaran</a>
        <button mat-icon-button (click)="theme.toggle()" [attr.aria-label]="theme.mode() === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'">
          <mat-icon>{{ theme.mode() === 'dark' ? 'light_mode' : 'dark_mode' }}</mat-icon>
        </button>
      </header>

      <main class="center" animate.enter="enter-up">
        <div class="eyebrow">For parents</div>
        <h1>Start your family's <span class="gold-text">naming poll</span></h1>
        <p class="lead muted">
          Add your baby's birth details to get the traditional starting syllables, shortlist names, let the whole family
          vote, and reveal the chosen name at the naming ceremony.
        </p>

        <ul class="steps">
          <li><mat-icon class="icon-filled">person_add</mat-icon><span>Sign up with Google</span></li>
          <li><mat-icon class="icon-filled">verified_user</mat-icon><span>We approve your profile</span></li>
          <li><mat-icon class="icon-filled">how_to_vote</mat-icon><span>Create &amp; share your poll</span></li>
          <li><mat-icon class="icon-filled">celebration</mat-icon><span>Reveal the name</span></li>
        </ul>

        <app-sign-in-card
          heading="Continue with Google to get started"
          note="Only you, and anyone you invite, can manage your family's polls."
        />
        @if (auth.isGoogleUser()) {
          <div class="go">
            <button mat-flat-button (click)="continue()" [disabled]="busy()">
              @if (busy()) {
                <mat-spinner diameter="18" />
              }
              Continue
            </button>
          </div>
        }
        @if (error()) {
          <p class="err" role="alert">{{ error() }}</p>
        }
      </main>

      <footer class="foot">
        <a routerLink="/">Have a poll link? Vote here</a>
        <a routerLink="/how-to">Watch how it works</a>
      </footer>
    </div>
  `,
  styles: `
    .fl {
      min-height: 100dvh;
      display: flex;
      flex-direction: column;
    }
    .top,
    .foot {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 16px 20px;
    }
    .brand {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      font-family: var(--nk-font-display);
      font-weight: 600;
      font-size: 1.2rem;
      color: inherit;
      text-decoration: none;
    }
    .center {
      flex: 1;
      width: 100%;
      max-width: 640px;
      margin: 0 auto;
      padding: 16px 20px 40px;
      text-align: center;
    }
    h1 {
      font-size: clamp(2rem, 6.5vw, 3.2rem);
      margin: 10px 0 14px;
    }
    .lead {
      font-size: 1.05rem;
      margin: 0 auto 20px;
    }
    .steps {
      list-style: none;
      padding: 0;
      margin: 0 0 24px;
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(130px, 1fr));
      gap: 12px;
    }
    .steps li {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 6px;
      font-size: 0.9rem;
    }
    .steps mat-icon {
      color: var(--nk-gold-ink);
    }
    .go {
      margin-top: 16px;
    }
    .err {
      color: var(--mat-sys-error);
    }
    .foot {
      font-size: 0.85rem;
    }
    .foot a {
      color: var(--nk-ink-soft);
    }
  `,
})
export class FamilyLanding {
  protected readonly auth = inject(AuthService);
  protected readonly theme = inject(ThemeService);
  private readonly family = inject(FamilyService);
  private readonly router = inject(Router);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  private autoContinued = false;

  constructor() {
    // Right after signing in (popup or redirect), move on automatically.
    effect(() => {
      if (this.auth.isGoogleUser() && !this.autoContinued) {
        this.autoContinued = true;
        void this.continue();
      }
    });
  }

  protected async continue(): Promise<void> {
    const user = this.auth.user();
    if (!user) return;
    this.busy.set(true);
    this.error.set('');
    try {
      const owner = await this.family.getOwner(user.uid);
      await this.router.navigateByUrl(owner ? '/family/overview' : '/family/register');
    } catch (err) {
      console.error('Family sign-in check failed', err);
      this.error.set(
        isPermissionDenied(err)
          ? 'We couldn’t check your family profile. The site’s database rules may be out of date: please ask the Naamkaran team to deploy them.'
          : friendlyError(err),
      );
    } finally {
      this.busy.set(false);
    }
  }
}
