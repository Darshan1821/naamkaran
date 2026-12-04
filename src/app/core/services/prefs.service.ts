import { DOCUMENT, effect, inject, Injectable, signal } from '@angular/core';
import { ThemePreference, ThemeService } from './theme.service';

export type TextSize = 'md' | 'lg' | 'xl';
export type MotionPref = 'system' | 'reduced';

/** Comfort settings. Theme lives in ThemeService and is included here for syncing. */
export interface Prefs {
  theme: ThemePreference;
  textSize: TextSize;
  motion: MotionPref;
  haptics: boolean;
  contrast: boolean;
}

export const DEFAULT_PREFS: Prefs = { theme: 'system', textSize: 'md', motion: 'system', haptics: true, contrast: false };
export const TEXT_SIZES: readonly TextSize[] = ['md', 'lg', 'xl'];

const KEY = 'nk-prefs';

interface Stored {
  prefs: Omit<Prefs, 'theme'>;
  /** When the person last changed something (ms). 0 = never changed on this device. */
  updatedAt: number;
}

/**
 * Comfort preferences, applied before any page renders (no Firebase here, so the landing page stays
 * light). Signed-in pollers also get them synced to `users/{uid}` by PrefsSync.
 */
@Injectable({ providedIn: 'root' })
export class PrefsService {
  private readonly document = inject(DOCUMENT);
  private readonly theme = inject(ThemeService);
  private readonly stored = read();

  readonly textSize = signal<TextSize>(this.stored.prefs.textSize);
  readonly motion = signal<MotionPref>(this.stored.prefs.motion);
  readonly haptics = signal(this.stored.prefs.haptics);
  readonly contrast = signal(this.stored.prefs.contrast);
  /** Bumped on every change the person makes (not on syncs from the server). */
  readonly localChange = signal(0);
  updatedAt = this.stored.updatedAt;

  constructor() {
    effect(() => {
      const root = this.document.documentElement;
      const size = this.textSize();
      root.classList.toggle('nk-text-lg', size === 'lg');
      root.classList.toggle('nk-text-xl', size === 'xl');
      root.classList.toggle('nk-reduce-motion', this.motion() === 'reduced');
      root.classList.toggle('nk-contrast', this.contrast());
      write({ prefs: this.snapshotWithoutTheme(), updatedAt: this.updatedAt });
    });
  }

  snapshot(): Prefs {
    return { theme: this.theme.preference(), ...this.snapshotWithoutTheme() };
  }

  /** A change made by the person on this device. */
  update(patch: Partial<Prefs>): void {
    this.apply(patch);
    this.updatedAt = Date.now();
    write({ prefs: this.snapshotWithoutTheme(), updatedAt: this.updatedAt });
    this.localChange.update((n) => n + 1);
  }

  /** Values from the account (another device was newer). */
  applyRemote(patch: Partial<Prefs>, updatedAt: number): void {
    this.apply(patch);
    this.updatedAt = updatedAt;
    write({ prefs: this.snapshotWithoutTheme(), updatedAt });
  }

  stepText(delta: 1 | -1): void {
    const i = TEXT_SIZES.indexOf(this.textSize());
    const next = TEXT_SIZES[Math.min(TEXT_SIZES.length - 1, Math.max(0, i + delta))];
    if (next !== this.textSize()) this.update({ textSize: next });
  }

  /** Short vibration, if the device supports it and the person hasn't turned it off. */
  vibrate(ms = 15): void {
    if (this.haptics()) navigator.vibrate?.(ms);
  }

  private apply(p: Partial<Prefs>): void {
    if (p.theme) this.theme.set(p.theme);
    if (p.textSize) this.textSize.set(p.textSize);
    if (p.motion) this.motion.set(p.motion);
    if (typeof p.haptics === 'boolean') this.haptics.set(p.haptics);
    if (typeof p.contrast === 'boolean') this.contrast.set(p.contrast);
  }

  private snapshotWithoutTheme(): Omit<Prefs, 'theme'> {
    return { textSize: this.textSize(), motion: this.motion(), haptics: this.haptics(), contrast: this.contrast() };
  }
}

function read(): Stored {
  const fallback: Stored = { prefs: { ...DEFAULT_PREFS }, updatedAt: 0 };
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<Stored> | null;
    if (!raw?.prefs) return fallback;
    return { prefs: sanitize(raw.prefs), updatedAt: typeof raw.updatedAt === 'number' ? raw.updatedAt : 0 };
  } catch {
    return fallback;
  }
}

function write(s: Stored): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* storage unavailable */
  }
}

/** Keeps only known values (anything else falls back to the default). */
export function sanitize(p: Partial<Record<keyof Prefs, unknown>>): Prefs {
  return {
    theme: p.theme === 'light' || p.theme === 'dark' || p.theme === 'system' ? p.theme : DEFAULT_PREFS.theme,
    textSize: p.textSize === 'lg' || p.textSize === 'xl' ? p.textSize : 'md',
    motion: p.motion === 'reduced' ? 'reduced' : 'system',
    haptics: p.haptics !== false,
    contrast: p.contrast === true,
  };
}
