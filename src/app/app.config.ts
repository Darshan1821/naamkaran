import {
  ApplicationConfig,
  provideBrowserGlobalErrorListeners,
  provideZonelessChangeDetection,
} from '@angular/core';
import {
  provideRouter,
  withComponentInputBinding,
  withInMemoryScrolling,
  withNavigationErrorHandler,
  withRouterConfig,
  withViewTransitions,
} from '@angular/router';
import { environment } from '../environments/environment';
import { routes } from './app.routes';
import { APP_ENV } from './core/firebase/firebase-options';
import { reloadOnStaleChunk } from './core/utils/stale-chunk';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideZonelessChangeDetection(),
    provideRouter(
      routes,
      withComponentInputBinding(),
      withViewTransitions({ skipInitialTransition: true }),
      withInMemoryScrolling({ scrollPositionRestoration: 'top', anchorScrolling: 'enabled' }),
      // Child pages (e.g. /p/:pollId/results) receive :pollId as a component input.
      withRouterConfig({ paramsInheritanceStrategy: 'always' }),
      // A tab opened before a deploy can't load the new lazy chunks: reload into the new build.
      withNavigationErrorHandler(reloadOnStaleChunk),
    ),
    // Material defaults are deliberately NOT provided here: importing Material DI tokens into the root
    // config pulls ~150 kB of Material into the initial bundle. Form fields set appearance="outline"
    // in their templates, and the icon font is mapped in CSS (styles/_typography.scss).
    // Firebase config. The SDK itself is initialised lazily (see core/firebase/firebase.ts)
    // so it is only downloaded by the poller/admin chunks, never by the landing page.
    { provide: APP_ENV, useValue: environment },
  ],
};
