import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { I18n } from '../../core/i18n/i18n.service';
import { TPipe } from '../../core/i18n/t.pipe';
import { LangMenu } from '../../shared/components/lang-menu/lang-menu';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { NavigationEnd, Router, RouterLink, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import { hasStoredSession } from '../../core/utils/recent-polls';
import { AccountButton } from './account-button';
import { ComfortMenu } from '../../shared/components/theme-picker/comfort-menu';

const ME_TITLES: Record<string, string> = {
  '/me': 'Profile & settings',
  '/me/votes': 'My votes',
  '/me/suggestions': 'My suggestions',
};
const RETURN_KEY = 'nk-return-to';

/**
 * Layout of the public pages (landing, poll pages, /me): a slim sticky header with the brand,
 * a theme toggle and the account slot.
 */
@Component({
  selector: 'app-public-shell',
  imports: [RouterOutlet, RouterLink, MatButtonModule, MatIconModule, AccountButton, ComfortMenu, LangMenu, TPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="pub-header">
      @if (meTitle(); as title) {
        <!-- /me pages: back to the poll you came from (phones), brand otherwise. -->
        @if (returnTo(); as back) {
          <a mat-icon-button class="back only-phone" [routerLink]="back" aria-label="Back to the poll">
            <mat-icon>arrow_back</mat-icon>
          </a>
        }
        <a class="brand" [class.only-wide]="!!returnTo()" routerLink="/" aria-label="Naamkaran home">
          <img src="favicon.svg" alt="" width="28" height="28" /><span class="brand-text">Naamkaran</span>
        </a>
        <span class="me-title only-phone">{{ title }}</span>
      } @else {
        <a class="brand" routerLink="/" aria-label="Naamkaran home">
          <img src="favicon.svg" alt="" width="28" height="28" /><span class="brand-text">Naamkaran</span>
        </a>
      }
      <span class="spacer"></span>
      @if (i18n.onPoll()) {
        <!-- Deferred so the landing page doesn't download the menu. -->
        @defer (on immediate) {
          <app-lang-menu />
        }
      }
      <!-- Signed-in pollers change the theme and text in the account menu; the comfort menu is for everyone else. -->
      @if (loadAccount()) {
        @defer (on immediate) {
          <app-account-button />
        } @placeholder {
          <span class="avatar avatar-sm skeleton" aria-hidden="true"></span>
        }
      } @else {
        <!-- First visit, no saved session: don't load Firebase on the landing page. The comfort menu
             (theme, text size, motion, contrast) loads once the page is idle. -->
        @defer (on idle) {
          <app-comfort-menu />
        } @placeholder {
          <button mat-icon-button type="button" disabled [attr.aria-label]="'Text & display' | t"><mat-icon>text_fields</mat-icon></button>
        }
        <a mat-flat-button class="sign-in" routerLink="/me/votes">{{ 'Sign in' | t }}</a>
      }
    </header>
    <router-outlet />
  `,
  styles: `
    :host {
      display: block;
      --nk-pub-header-h: 56px;
    }
    .pub-header {
      position: sticky;
      top: 0;
      z-index: 30;
      height: var(--nk-pub-header-h);
      display: flex;
      align-items: center;
      gap: 4px;
      padding: 0 8px 0 12px;
      padding-left: max(12px, env(safe-area-inset-left));
      padding-right: max(8px, env(safe-area-inset-right));
      background: color-mix(in srgb, var(--nk-bg) 86%, transparent);
      backdrop-filter: blur(12px);
      border-bottom: 1px solid color-mix(in srgb, var(--nk-line) 70%, transparent);
      view-transition-name: pub-header;
    }
    .brand {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      min-height: 44px;
      color: var(--nk-ink);
      text-decoration: none;
      font-family: var(--nk-font-display);
      font-weight: 700;
      font-size: 1.15rem;
    }
    .me-title {
      min-width: 0;
      margin-left: 4px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      font-family: var(--nk-font-display);
      font-weight: 600;
      font-size: 1.1rem;
    }
    .spacer {
      flex: 1;
    }
    .sign-in {
      --mat-button-filled-container-height: 36px;
    }
    .only-phone {
      display: none;
    }
    @media (max-width: 599.98px) {
      .only-wide {
        display: none;
      }
      .only-phone {
        display: inline-flex;
      }
      /* /me pages on phones: the page title replaces the wordmark. */
      .brand:has(+ .me-title) .brand-text {
        display: none;
      }
    }
    @media (max-width: 359.98px) {
      .brand-text {
        display: none;
      }
    }
  `,
})
export class PublicShell {
  protected readonly i18n = inject(I18n);
  private readonly router = inject(Router);

  private readonly url = toSignal(
    this.router.events.pipe(
      filter((e): e is NavigationEnd => e instanceof NavigationEnd),
      map((e) => e.urlAfterRedirects),
    ),
    { initialValue: this.router.url },
  );
  private readonly path = computed(() => this.url().split(/[?#]/)[0]);
  private readonly isLanding = computed(() => this.path() === '/');
  protected readonly meTitle = computed(() => ME_TITLES[this.path()] ?? null);

  /** Firebase stays unloaded on the landing page until there's a reason (a saved session or another page). */
  private readonly accountWanted = signal(hasStoredSession());
  protected readonly loadAccount = this.accountWanted.asReadonly();

  /** The last poll page visited in this tab, for the back arrow on /me pages. */
  protected readonly returnTo = signal<string | null>(readReturn());

  constructor() {
    effect(() => {
      if (!this.isLanding()) this.accountWanted.set(true);
    });
    effect(() => {
      const url = this.url();
      if (!url.startsWith('/p/')) return;
      // The poll page itself, without "?change=1" (the poll page decides where to go).
      const back = url.split(/[?#]/)[0];
      this.returnTo.set(back);
      try {
        sessionStorage.setItem(RETURN_KEY, back);
      } catch {
        /* storage unavailable */
      }
    });
  }
}

function readReturn(): string | null {
  try {
    const path = sessionStorage.getItem(RETURN_KEY);
    return path?.startsWith('/p/') ? path : null;
  } catch {
    /* ignore */
  }
  return null;
}
