import { computed, DOCUMENT, effect, inject, Injectable, signal } from '@angular/core';

export type Lang = 'en' | 'hi' | 'gu';
/** A translation table: English text → translated text. Missing keys fall back to English. */
export type Dict = Readonly<Record<string, string>>;
export type Params = Readonly<Record<string, string | number>>;

export const LANGS: readonly { code: Lang; label: string; english: string }[] = [
  { code: 'en', label: 'English', english: 'English' },
  { code: 'hi', label: 'हिंदी', english: 'Hindi' },
  { code: 'gu', label: 'ગુજરાતી', english: 'Gujarati' },
];
export const isLang = (v: unknown): v is Lang => v === 'en' || v === 'hi' || v === 'gu';

const KEY = 'nk-lang';
/** Slot keys whose English isn't the key itself (sentence tails where word order differs). */
const EN: Dict = { 'legal-note-end': '.', 'guess-note-end': '.', 'guessed-end': '.', 'reveal-link-end': '!' };
const LOCALES: Record<Lang, string> = { en: 'en-IN', hi: 'hi-IN', gu: 'gu-IN' };
const LOADERS: Record<Exclude<Lang, 'en'>, () => Promise<Dict>> = {
  hi: () => import('./hi').then((m) => m.HI),
  gu: () => import('./gu').then((m) => m.GU),
};

/**
 * Language for the poll pages (/p/…): the guest's own choice, else the poll's default language,
 * else the browser's, else English. Everywhere else (landing, portals) stays English.
 * Translations are keyed by the English text, so a missing entry simply shows English.
 */
@Injectable({ providedIn: 'root' })
export class I18n {
  private readonly document = inject(DOCUMENT);
  /** What this guest picked from the language menu (saved on the device). */
  readonly chosen = signal<Lang | null>(read());
  /** Set by the poll pages: the language the family picked for this poll. */
  readonly pollDefault = signal<Lang | null>(null);
  /** True while a poll page is showing; only then does the language apply. */
  readonly onPoll = signal(false);

  readonly lang = computed<Lang>(() => this.chosen() ?? this.pollDefault() ?? browserLang(this.document));
  readonly active = computed<Lang>(() => (this.onPoll() ? this.lang() : 'en'));
  readonly locale = computed(() => LOCALES[this.active()]);
  private readonly dicts = signal<Partial<Record<Lang, Dict>>>({});
  private readonly loading = new Set<Lang>();

  constructor() {
    effect(() => {
      const l = this.active();
      this.document.documentElement.lang = l === 'en' ? 'en' : l;
      if (l !== 'en' && !this.dicts()[l] && !this.loading.has(l)) {
        this.loading.add(l);
        LOADERS[l]()
          .then((d) => this.dicts.update((all) => ({ ...all, [l]: d })))
          .catch(() => this.loading.delete(l)); // offline: stay English, retry on the next switch
      }
    });
  }

  choose(lang: Lang): void {
    this.chosen.set(lang);
    try {
      localStorage.setItem(KEY, lang);
    } catch {
      /* private mode: lasts this visit */
    }
  }

  /** Translate `key` (English text) and fill `{name}` placeholders. */
  t(key: string, params?: Params): string {
    const l = this.active();
    const s = (l === 'en' ? undefined : this.dicts()[l]?.[key]) ?? EN[key] ?? key;
    return params ? fill(s, params) : s;
  }
}

function fill(s: string, params: Params): string {
  return s.replace(/\{(\w+)\}/g, (m, k: string) => (k in params ? String(params[k]) : m));
}

function read(): Lang | null {
  try {
    const v = localStorage.getItem(KEY);
    return isLang(v) ? v : null;
  } catch {
    return null;
  }
}

function browserLang(doc: Document): Lang {
  for (const l of doc.defaultView?.navigator.languages ?? []) {
    if (l.startsWith('hi')) return 'hi';
    if (l.startsWith('gu')) return 'gu';
    if (l.startsWith('en')) return 'en';
  }
  return 'en';
}
