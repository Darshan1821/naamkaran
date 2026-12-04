import { NavigationError } from '@angular/router';

/** Browser messages for a lazy chunk that no longer exists (Chrome/Edge, Safari, Firefox). */
const STALE_CHUNK = /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module/i;
const KEY = 'nk-stale-chunk-reload';

/**
 * After a deploy, a tab that's still running the previous build asks for chunk files that are gone
 * (Hosting then serves index.html, which the browser refuses as a module). Instead of a link that
 * silently does nothing, load the target URL fresh, which picks up the new build.
 * At most once per 10 s, so a genuinely broken chunk can't cause a reload loop.
 */
export function reloadOnStaleChunk(e: NavigationError): void {
  const err = e.error as { message?: unknown } | null;
  const message = String(err?.message ?? e.error ?? '');
  if (!STALE_CHUNK.test(message)) return;
  try {
    const last = Number(sessionStorage.getItem(KEY) ?? 0);
    if (Date.now() - last < 10_000) return;
    sessionStorage.setItem(KEY, String(Date.now()));
  } catch {
    /* storage unavailable: still reload once */
  }
  location.assign(e.url);
}
