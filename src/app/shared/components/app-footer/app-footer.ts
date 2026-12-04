import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { APP_INFO, DEVELOPER, copyrightYears } from '../../../core/config/app-info';

/** Site-wide footer: copyright, the developer and the About page. No Firebase, so it's safe on the landing page. */
@Component({
  selector: 'app-footer',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <footer class="app-footer" [class.compact]="compact()">
      <p class="copy">© {{ years }} {{ app.name }}. All rights reserved.</p>
      <nav class="links" aria-label="Footer">
        <span>Made with <span class="heart" aria-label="love">♥</span> by <a routerLink="/about" fragment="developer">{{ dev.name }}</a></span>
        <span class="dot" aria-hidden="true">·</span>
        <a routerLink="/about">About</a>
        @if (showAdmin()) {
          <span class="dot" aria-hidden="true">·</span>
          <a routerLink="/admin">Admin</a>
        }
      </nav>
    </footer>
  `,
  styles: `
    :host {
      display: block;
    }
    .app-footer {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 4px 16px;
      padding: 18px max(20px, env(safe-area-inset-right)) calc(18px + env(safe-area-inset-bottom)) max(20px, env(safe-area-inset-left));
      border-top: 1px solid color-mix(in srgb, var(--nk-line) 70%, transparent);
      color: var(--nk-ink-soft);
      font-size: 0.82rem;
      line-height: 1.5;
    }
    .app-footer.compact {
      padding-bottom: 18px;
    }
    .copy {
      margin: 0;
    }
    .links {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 4px 8px;
    }
    a {
      color: inherit;
      font-weight: 600;
      text-decoration: underline;
      text-decoration-color: color-mix(in srgb, currentColor 35%, transparent);
      text-underline-offset: 3px;
      /* Comfortable tap target without changing the line height. */
      padding: 6px 0;
    }
    a:hover {
      color: var(--nk-ink);
    }
    .heart {
      color: var(--nk-rose-deep, #c2416c);
    }
    @media (max-width: 599.98px) {
      .app-footer {
        flex-direction: column;
        align-items: center;
        text-align: center;
      }
      .links {
        justify-content: center;
      }
    }
  `,
})
export class AppFooter {
  /** Show the Admin link (landing pages only). */
  readonly showAdmin = input(false);
  /** Inside the portal: no safe-area padding (the bottom bar handles it). */
  readonly compact = input(false);

  protected readonly app = APP_INFO;
  protected readonly dev = DEVELOPER;
  protected readonly years = copyrightYears();
}
