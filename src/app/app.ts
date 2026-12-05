import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationCancel, NavigationEnd, NavigationError, NavigationStart, Router, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import { AnalyticsService } from './core/services/analytics.service';
import { PrefsService } from './core/services/prefs.service';
import { AppFooter } from './shared/components/app-footer/app-footer';

/** The admin and family portals draw the footer inside their own layout (login, landing, register and join don't). */
const IN_PORTAL = /^\/(admin(?!\/login)|family\/(?!register|join\/))[^?#]/;

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, AppFooter],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (navigating()) {
      <div class="route-progress" role="progressbar" aria-label="Loading page"></div>
    }
    <router-outlet />
    @if (showFooter()) {
      <app-footer [showAdmin]="isLanding()" />
    }
  `,
})
export class App {
  // Instantiated at startup so the saved theme, text size, motion and contrast apply before routes render.
  protected readonly prefs = inject(PrefsService);
  // Anonymous page views (route patterns only); no-op in dev, under emulators, or when opted out.
  private readonly analytics = inject(AnalyticsService);
  /** True while a navigation (lazy chunk, guards, resolvers) takes longer than a blink. */
  protected readonly navigating = signal(false);

  private readonly path = toSignal(
    inject(Router).events.pipe(
      filter((e): e is NavigationEnd => e instanceof NavigationEnd),
      map((e) => e.urlAfterRedirects.split(/[?#]/)[0]),
    ),
    { initialValue: '' },
  );
  /** Hidden until the first navigation, so it doesn't flash above a page that's still loading. */
  protected readonly showFooter = computed(() => !!this.path() && !IN_PORTAL.test(this.path()));
  protected readonly isLanding = computed(() => this.path() === '/' || this.path() === '/family');

  constructor() {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const sub = inject(Router).events.subscribe((e) => {
      if (e instanceof NavigationStart) {
        clearTimeout(timer);
        timer = setTimeout(() => this.navigating.set(true), 150);
      } else if (e instanceof NavigationEnd || e instanceof NavigationCancel || e instanceof NavigationError) {
        clearTimeout(timer);
        this.navigating.set(false);
      }
    });
    inject(DestroyRef).onDestroy(() => sub.unsubscribe());
  }
}
