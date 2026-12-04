import { computed, DestroyRef, DOCUMENT, effect, inject, Injectable, signal } from '@angular/core';

export type ThemeMode = 'light' | 'dark';
/** What the person chose: a fixed mode, or follow the device ('system'). */
export type ThemePreference = ThemeMode | 'system';
const KEY = 'naamkaran-theme';

@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly document = inject(DOCUMENT);
  private readonly media = typeof matchMedia === 'function' ? matchMedia('(prefers-color-scheme: dark)') : null;
  private readonly systemDark = signal(this.media?.matches ?? false);

  readonly preference = signal<ThemePreference>(this.initial());
  /** The mode actually shown. */
  readonly mode = computed<ThemeMode>(() => {
    const p = this.preference();
    return p === 'system' ? (this.systemDark() ? 'dark' : 'light') : p;
  });

  constructor() {
    const onChange = (e: MediaQueryListEvent) => this.systemDark.set(e.matches);
    this.media?.addEventListener('change', onChange);
    inject(DestroyRef).onDestroy(() => this.media?.removeEventListener('change', onChange));

    effect(() => {
      const mode = this.mode();
      const root = this.document.documentElement;
      root.classList.toggle('dark-theme', mode === 'dark');
      root.style.colorScheme = mode;
      this.document
        .querySelector('meta[name="theme-color"]')
        ?.setAttribute('content', mode === 'dark' ? '#221A2A' : '#FFF9F2');
    });
    effect(() => {
      const pref = this.preference();
      try {
        localStorage.setItem(KEY, pref);
      } catch {
        /* storage unavailable */
      }
    });
  }

  /** Quick toggle (header buttons): switches to the opposite of what is shown. */
  toggle(): void {
    this.preference.set(this.mode() === 'dark' ? 'light' : 'dark');
  }

  set(pref: ThemePreference): void {
    this.preference.set(pref);
  }

  private initial(): ThemePreference {
    try {
      const saved = localStorage.getItem(KEY);
      if (saved === 'light' || saved === 'dark' || saved === 'system') return saved;
    } catch {
      /* storage unavailable */
    }
    // First visit: follow the device.
    return 'system';
  }
}
