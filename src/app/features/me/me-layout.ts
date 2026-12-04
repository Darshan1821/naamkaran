import { BreakpointObserver } from '@angular/cdk/layout';
import { ChangeDetectionStrategy, Component, computed, DestroyRef, DOCUMENT, effect, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { map } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';
import { MyActivityService } from '../../core/services/my-activity.service';
import { Skeleton } from '../../shared/components/skeleton/skeleton';
import { SignInCard } from '../poller/components/sign-in-card';

/** /me pages: sign-in gate, section tabs (larger screens) or bottom navigation (phones). */
@Component({
  selector: 'app-me-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, MatIconModule, SignInCard, Skeleton],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (auth.user() === undefined) {
      <div class="me-page"><app-skeleton variant="cards" [count]="3" /></div>
    } @else if (!auth.isGoogleUser()) {
      <div class="me-page me-gate">
        <app-sign-in-card heading="See all your votes in one place" note="Sign in with the Google account you voted with. We only see your name and email." />
      </div>
    } @else {
      @if (!isMobile()) {
        <nav class="me-tabs" aria-label="Your account">
          @for (item of nav(); track item.link) {
            <a [routerLink]="item.link" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }" ariaCurrentWhenActive="page">
              <mat-icon aria-hidden="true">{{ item.icon }}</mat-icon>{{ item.label }}
              @if (item.badge) {
                <span class="me-tab-count">{{ item.badge }}</span>
              }
            </a>
          }
        </nav>
      }
      <div class="me-page" [class.with-bottom-nav]="isMobile()">
        <router-outlet />
      </div>
      @if (isMobile()) {
        <nav class="bottom-nav" aria-label="Your account">
          @for (item of nav(); track item.link) {
            <a [routerLink]="item.link" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }" ariaCurrentWhenActive="page" class="bn-item">
              <span class="bn-icon"><mat-icon>{{ item.icon }}</mat-icon></span>
              <span class="bn-label">{{ item.short }}</span>
            </a>
          }
        </nav>
      }
    }
  `,
  styles: `
    :host {
      display: block;
    }
    .me-page {
      max-width: 760px;
      margin: 0 auto;
      padding: 16px 16px 40px;
    }
    .me-page.with-bottom-nav {
      padding-bottom: calc(88px + env(safe-area-inset-bottom));
    }
    .me-gate {
      padding-top: 48px;
    }
    .me-tabs {
      max-width: 760px;
      margin: 0 auto;
      padding: 16px 16px 0;
      display: flex;
      gap: 6px;
    }
    .me-tabs a {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      min-height: 40px;
      padding: 0 16px;
      border-radius: 999px;
      color: var(--nk-ink-soft);
      text-decoration: none;
      font-weight: 600;
    }
    .me-tabs a:hover {
      background: var(--nk-surface-2);
    }
    .me-tabs a.active {
      color: var(--nk-ink);
      background: color-mix(in srgb, var(--nk-marigold) 24%, transparent);
    }
    .me-tabs mat-icon {
      font-size: 20px;
      width: 20px;
      height: 20px;
    }
    .me-tab-count {
      font-size: 0.75rem;
      font-weight: 700;
      padding: 0 7px;
      border-radius: 999px;
      background: var(--nk-surface);
    }
  `,
})
export class MeLayout {
  protected readonly auth = inject(AuthService);
  private readonly activity = inject(MyActivityService);

  protected readonly isMobile = toSignal(
    inject(BreakpointObserver)
      .observe('(max-width: 959.98px)')
      .pipe(map((s) => s.matches)),
    { initialValue: false },
  );

  protected readonly nav = computed(() => [
    { link: '/me/votes', icon: 'how_to_vote', label: 'My votes', short: 'My votes', badge: this.activity.votes()?.length ?? 0 },
    { link: '/me/suggestions', icon: 'lightbulb', label: 'My suggestions', short: 'Suggestions', badge: this.activity.suggestions()?.length ?? 0 },
    { link: '/me', icon: 'person', label: 'Profile & settings', short: 'Profile', badge: 0 },
  ]);

  constructor() {
    const doc = inject(DOCUMENT);
    effect(() => doc.body.classList.toggle('has-bottom-nav', !!this.isMobile() && this.auth.isGoogleUser()));
    inject(DestroyRef).onDestroy(() => doc.body.classList.remove('has-bottom-nav'));
  }
}
