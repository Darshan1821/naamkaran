import { DestroyRef, DOCUMENT, inject, Injectable, signal } from '@angular/core';
import { ActivatedRouteSnapshot, NavigationEnd, Router } from '@angular/router';
import { APP_ENV } from '../firebase/firebase-options';

const KEY = 'nk-analytics';

/** The few product events we count. They never carry names, emails, IDs or baby details. */
export type AnalyticsEvent = 'family_registered' | 'poll_published' | 'vote_cast' | 'name_revealed';

type Gtag = (...args: unknown[]) => void;
type GtagWindow = Window & { dataLayer?: unknown[]; gtag?: Gtag } & Record<string, unknown>;

/**
 * Anonymous usage stats through Google Analytics (gtag.js, not the Firebase SDK, so the landing page
 * stays light). On by default in production, with a per-device opt-out; off under the emulators,
 * in dev builds, and when the browser sends Global Privacy Control or Do Not Track.
 *
 * Privacy: page views report the route *pattern* (/p/:pollId/reveal) and its fixed title, never the
 * real address or document.title, so poll IDs, invite tokens and poll titles don't reach Google.
 * No user ID is set, and Google signals and ad personalisation are off.
 */
@Injectable({ providedIn: 'root' })
export class AnalyticsService {
  private readonly env = inject(APP_ENV, { optional: true });
  private readonly document = inject(DOCUMENT);
  private readonly router = inject(Router);
  private readonly win = this.document.defaultView as GtagWindow | null;
  private readonly id = this.env?.firebase.measurementId ?? '';

  /** Whether analytics can run on this build/browser at all (so the setting is worth showing). */
  readonly available = !!(this.env?.production && !this.env.useEmulators && this.id && this.win) && !browserOptOut(this.win);
  /** The person's choice on this device. */
  readonly enabled = signal(this.available && read() !== 'off');

  private loaded = false;

  constructor() {
    if (!this.available) return;
    const sub = this.router.events.subscribe((e) => {
      if (e instanceof NavigationEnd) this.pageView();
    });
    inject(DestroyRef).onDestroy(() => sub.unsubscribe());
  }

  setEnabled(on: boolean): void {
    if (!this.available || !this.win) return;
    write(on ? 'on' : 'off');
    this.enabled.set(on);
    // Google's documented kill switch: gtag stops sending for this property.
    this.win[`ga-disable-${this.id}`] = !on;
    if (on) this.pageView();
  }

  event(name: AnalyticsEvent): void {
    if (this.enabled()) this.gtag('event', name);
  }

  private pageView(): void {
    const w = this.win;
    if (!this.enabled() || !w) return;
    const leaf = deepest(this.router.routerState.snapshot.root);
    const path = pattern(leaf);
    // 'set' before anything else, so every hit (incl. gtag's automatic ones) carries the pattern,
    // never document.location (which holds poll IDs, invite tokens and query strings).
    const page = {
      page_location: w.location.origin + path,
      page_path: path,
      page_title: typeof leaf.routeConfig?.title === 'string' ? leaf.routeConfig.title : 'Naamkaran',
      page_referrer: '',
    };
    if (!this.loaded) this.load(w, page);
    w.gtag!('set', page);
    w.gtag!('event', 'page_view');
  }

  private gtag(...args: unknown[]): void {
    // Events before the first page view can't happen (a NavigationEnd always comes first).
    if (this.loaded) this.win?.gtag?.(...args);
  }

  /** Queue calls at once; fetch the script when the browser is idle. */
  private load(w: GtagWindow, page: Record<string, string>): void {
    this.loaded = true;
    w[`ga-disable-${this.id}`] = false;
    w.dataLayer = w.dataLayer ?? [];
    // gtag.js reads `arguments` objects from dataLayer, so this must be a function, not an arrow.
    w.gtag = function () {
      // eslint-disable-next-line prefer-rest-params
      w.dataLayer!.push(arguments);
    };
    // Measured (see PROGRESS): only a global 'set' stops gtag's automatic page_view, which would send the
    // real address and document.title. send_page_view inside 'config' alone is ignored.
    w.gtag('set', 'send_page_view', false);
    w.gtag('js', new Date());
    w.gtag('set', page);
    w.gtag('config', this.id, {
      ...page,
      send_page_view: false,
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
    });
    const add = () => {
      const s = this.document.createElement('script');
      s.async = true;
      s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(this.id)}`;
      this.document.head.appendChild(s);
    };
    if ('requestIdleCallback' in w) w.requestIdleCallback(add, { timeout: 4000 });
    else setTimeout(add, 2000);
  }
}

function deepest(r: ActivatedRouteSnapshot): ActivatedRouteSnapshot {
  while (r.firstChild) r = r.firstChild;
  return r;
}

/** '/p/:pollId/reveal' from the matched route configs; wildcard routes report as '/not-found'. */
function pattern(leaf: ActivatedRouteSnapshot): string {
  const parts: string[] = [];
  for (const r of leaf.pathFromRoot) {
    const p = r.routeConfig?.path;
    if (p === '**') return '/not-found';
    if (p) parts.push(p);
  }
  return '/' + parts.join('/');
}

function browserOptOut(w: Window): boolean {
  const n = w.navigator as Navigator & { globalPrivacyControl?: boolean };
  return n.globalPrivacyControl === true || n.doNotTrack === '1';
}

function read(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

function write(v: string): void {
  try {
    localStorage.setItem(KEY, v);
  } catch {
    /* private mode: the choice lasts this visit */
  }
}
