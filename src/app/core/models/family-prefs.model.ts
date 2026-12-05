import {
  BLESSINGS_MODES,
  CELEBRATIONS,
  DEFAULT_DISPLAY,
  DEFAULT_POLL_SETTINGS,
  DEFAULT_REVEAL_STYLE,
  NAME_ORDERS,
  PollDisplay,
  PollSettings,
  REVEAL_STYLES,
  ResultsMode,
  ResultsVisibility,
  RevealStyle,
} from './poll.model';

/** Poll length offered as a family default (0 = no end date). */
export const POLL_DURATIONS = [0, 3, 7, 14] as const;
export type PollDuration = (typeof POLL_DURATIONS)[number];

/** Family defaults for new polls (private to the family; each poll can still differ). */
export interface PollDefaults {
  minSelections: number;
  maxSelections: number;
  resultsVisibility: ResultsVisibility;
  resultsMode: ResultsMode;
  durationDays: PollDuration;
  allowSuggestions: boolean;
  maxSuggestionsPerUser: number;
  requireMeaning: boolean;
  allowVoteChange: boolean;
  display: PollDisplay;
}

export const AUTO_ADD = ['off', 'syllables', 'all'] as const;
export type AutoAdd = (typeof AUTO_ADD)[number];
export const AUTO_ADD_LABELS: Readonly<Record<AutoAdd, string>> = {
  off: 'Off: we review every suggestion',
  syllables: 'Add names that start with our syllables',
  all: 'Add every suggestion',
};

export const MAX_BLOCKED = 50;

export interface SuggestionPrefs {
  /** Runs on the family's device when the portal is open (no server on the Spark plan). */
  autoAdd: AutoAdd;
  /** Lower-cased names that are declined kindly and automatically. */
  blocked: string[];
}

/** Stored at `couples/{id}.prefs`. Missing = today's behaviour. */
export interface CouplePrefs {
  defaults: PollDefaults;
  suggestions: SuggestionPrefs;
  reveal: RevealStyle;
}

export const DEFAULT_POLL_DEFAULTS: PollDefaults = {
  minSelections: DEFAULT_POLL_SETTINGS.minSelections,
  maxSelections: DEFAULT_POLL_SETTINGS.maxSelections,
  resultsVisibility: DEFAULT_POLL_SETTINGS.resultsVisibility,
  resultsMode: DEFAULT_POLL_SETTINGS.resultsMode,
  durationDays: 0,
  allowSuggestions: DEFAULT_POLL_SETTINGS.allowSuggestions,
  maxSuggestionsPerUser: DEFAULT_POLL_SETTINGS.maxSuggestionsPerUser,
  requireMeaning: false,
  allowVoteChange: true,
  display: DEFAULT_DISPLAY,
};

export const DEFAULT_COUPLE_PREFS: CouplePrefs = {
  defaults: DEFAULT_POLL_DEFAULTS,
  suggestions: { autoAdd: 'off', blocked: [] },
  reveal: DEFAULT_REVEAL_STYLE,
};

type Raw = Record<string, unknown>;
const obj = (v: unknown): Raw => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Raw) : {});
const bool = (v: unknown, d: boolean): boolean => (typeof v === 'boolean' ? v : d);
const int = (v: unknown, d: number, min: number, max: number): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.round(v))) : d;
function pick<T extends string>(v: unknown, list: readonly T[], d: T): T {
  return list.includes(v as T) ? (v as T) : d;
}

export function readDisplayMap(v: unknown): PollDisplay {
  const d = obj(v);
  const D = DEFAULT_DISPLAY;
  return {
    showDob: bool(d['showDob'], D.showDob),
    showRashi: bool(d['showRashi'], D.showRashi),
    showMessage: bool(d['showMessage'], D.showMessage),
    showVoterCount: bool(d['showVoterCount'], D.showVoterCount),
    showWhoVoted: bool(d['showWhoVoted'], D.showWhoVoted),
    showMeaning: bool(d['showMeaning'], D.showMeaning),
    showOrigin: bool(d['showOrigin'], D.showOrigin),
    showGender: bool(d['showGender'], D.showGender),
    nameOrder: pick(d['nameOrder'], NAME_ORDERS, D.nameOrder),
  };
}

/**
 * Tolerant reader for a reveal look. On a poll (`newFeatures: 'off'`) a missing guessing game or
 * blessings wall stays off, so running polls don't change; family defaults use the new defaults.
 */
export function readRevealStyle(v: unknown, newFeatures: 'off' | 'default' = 'off'): RevealStyle {
  const r = obj(v);
  const D = DEFAULT_REVEAL_STYLE;
  const off = newFeatures === 'off';
  return {
    style: pick(r['style'], REVEAL_STYLES, D.style),
    celebration: pick(r['celebration'], CELEBRATIONS, D.celebration),
    showStats: bool(r['showStats'], D.showStats),
    runnersUp: bool(r['runnersUp'], D.runnersUp),
    thanksNote: typeof r['thanksNote'] === 'string' ? r['thanksNote'].slice(0, 300) : D.thanksNote,
    guessing: bool(r['guessing'], off ? false : D.guessing),
    blessings: pick(r['blessings'], BLESSINGS_MODES, off ? 'off' : D.blessings),
    shagun: r['shagun'] === true,
    upiId: typeof r['upiId'] === 'string' ? r['upiId'] : '',
    upiName: typeof r['upiName'] === 'string' ? r['upiName'].slice(0, 60) : '',
  };
}

/** Tolerant reader for `couples/{id}.prefs` (unknown or missing values fall back to defaults). */
export function readCouplePrefs(v: unknown): CouplePrefs {
  const p = obj(v);
  const d = obj(p['defaults']);
  const s = obj(p['suggestions']);
  const D = DEFAULT_POLL_DEFAULTS;
  const min = int(d['minSelections'], D.minSelections, 1, 50);
  return {
    defaults: {
      minSelections: min,
      maxSelections: int(d['maxSelections'], D.maxSelections, min, 50),
      resultsVisibility: pick<ResultsVisibility>(d['resultsVisibility'], ['after-vote', 'after-close', 'admin-only'], D.resultsVisibility),
      resultsMode: pick<ResultsMode>(d['resultsMode'], ['full', 'top3'], D.resultsMode),
      durationDays: POLL_DURATIONS.includes(d['durationDays'] as PollDuration) ? (d['durationDays'] as PollDuration) : 0,
      allowSuggestions: bool(d['allowSuggestions'], D.allowSuggestions),
      maxSuggestionsPerUser: int(d['maxSuggestionsPerUser'], D.maxSuggestionsPerUser, 1, 20),
      requireMeaning: bool(d['requireMeaning'], D.requireMeaning),
      allowVoteChange: bool(d['allowVoteChange'], D.allowVoteChange),
      display: readDisplayMap(d['display']),
    },
    suggestions: {
      autoAdd: pick(s['autoAdd'], AUTO_ADD, 'off'),
      blocked: Array.isArray(s['blocked'])
        ? s['blocked'].filter((x): x is string => typeof x === 'string').slice(0, MAX_BLOCKED)
        : [],
    },
    reveal: readRevealStyle(p['reveal'], 'default'),
  };
}

/** New-poll settings seeded from the family defaults (title/message/dates come from the caller). */
export function settingsFromDefaults(d: PollDefaults, base: PollSettings): PollSettings {
  let closesAt = base.closesAt;
  if (d.durationDays > 0) {
    closesAt = new Date();
    closesAt.setDate(closesAt.getDate() + d.durationDays);
    closesAt.setHours(21, 0, 0, 0);
  }
  return {
    ...base,
    closesAt,
    minSelections: d.minSelections,
    maxSelections: d.maxSelections,
    resultsVisibility: d.resultsVisibility,
    resultsMode: d.resultsMode,
    allowSuggestions: d.allowSuggestions,
    maxSuggestionsPerUser: d.maxSuggestionsPerUser,
    requireMeaning: d.requireMeaning,
    allowVoteChange: d.allowVoteChange,
    display: { ...d.display },
  };
}

/** The defaults a poll's settings correspond to (to save "this poll" as the family default, or compare). */
export function defaultsFromSettings(s: PollSettings, durationDays: PollDuration): PollDefaults {
  return {
    minSelections: s.minSelections,
    maxSelections: s.maxSelections,
    resultsVisibility: s.resultsVisibility,
    resultsMode: s.resultsMode,
    durationDays,
    allowSuggestions: s.allowSuggestions,
    maxSuggestionsPerUser: s.maxSuggestionsPerUser,
    requireMeaning: s.requireMeaning,
    allowVoteChange: s.allowVoteChange,
    display: { ...s.display },
  };
}

/** Labels of the poll rules that differ from the family defaults (dates and texts excluded). */
export function differencesFromDefaults(s: PollSettings, d: PollDefaults): string[] {
  const out: string[] = [];
  if (s.minSelections !== d.minSelections || s.maxSelections !== d.maxSelections) out.push('Picks per voter');
  if (s.resultsVisibility !== d.resultsVisibility) out.push('Who sees results');
  if (s.resultsMode !== d.resultsMode) out.push('Results detail');
  if (s.allowSuggestions !== d.allowSuggestions || (s.allowSuggestions && s.maxSuggestionsPerUser !== d.maxSuggestionsPerUser)) {
    out.push('Suggestions');
  }
  if (s.requireMeaning !== d.requireMeaning) out.push('Meaning required');
  if (s.allowVoteChange !== d.allowVoteChange) out.push('Changing votes');
  if (s.display.nameOrder !== d.display.nameOrder) out.push('Name order');
  const sd = s.display;
  const dd = d.display;
  if (sd.showMeaning !== dd.showMeaning || sd.showOrigin !== dd.showOrigin || sd.showGender !== dd.showGender) out.push('Name card details');
  if (
    sd.showDob !== dd.showDob ||
    sd.showRashi !== dd.showRashi ||
    sd.showMessage !== dd.showMessage ||
    sd.showVoterCount !== dd.showVoterCount ||
    sd.showWhoVoted !== dd.showWhoVoted
  ) {
    out.push('What voters see');
  }
  return out;
}
