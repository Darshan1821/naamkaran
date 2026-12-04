import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { NavigationCancel, NavigationEnd, NavigationError, NavigationStart, Router, RouterOutlet } from '@angular/router';
import { ThemeService } from './core/services/theme.service';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (navigating()) {
      <div class="route-progress" role="progressbar" aria-label="Loading page"></div>
    }
    <router-outlet />
  `,
})
export class App {
  // Instantiated at startup so the saved light/dark preference applies before first paint of routes.
  protected readonly theme = inject(ThemeService);
  /** True while a navigation (lazy chunk, guards, resolvers) takes longer than a blink. */
  protected readonly navigating = signal(false);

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
