import { BabySex } from './baby.model';
import { AccentToken, HeadingFont, PollPattern } from './couple.model';
import { Relation } from './relation.model';

export type PollStatus = 'draft' | 'open' | 'closed';
export type ResultsVisibility = 'after-vote' | 'after-close' | 'admin-only';
export type ResultsMode = 'full' | 'top3';
export type RevealStatus = 'none' | 'scheduled' | 'revealed';
export type NameGender = 'boy' | 'girl' | 'unisex';
export type NameSource = 'admin' | 'suggestion';
export type SuggestionStatus = 'pending' | 'approved' | 'rejected';

export interface Poll {
  id: string;
  coupleId: string;
  babyId: string;
  title: string;
  message?: string;
  coupleDisplayName: string;
  /** Admin-facing label for the baby (nickname or "Girl · born …"). */
  babyLabel: string;
  /** The parents' nickname for the baby, shown to pollers. */
  babyNickname?: string;
  babySex: BabySex;
  babyDob: Date | null;
  rashiLabel: string;
  nakshatraLabel: string;
  syllables: string[];
  status: PollStatus;
  opensAt: Date | null;
  closesAt: Date | null;
  minSelections: number;
  maxSelections: number;
  allowSuggestions: boolean;
  maxSuggestionsPerUser: number;
  resultsVisibility: ResultsVisibility;
  resultsMode: ResultsMode;
  revealStatus: RevealStatus;
  revealAt: Date | null;
  createdAt: Date | null;
  updatedAt: Date | null;
  /** Family look, copied from the couple. accent null = Naamkaran gold. */
  appearance: PollAppearance;
  /** What pollers see. Missing on older polls = everything shown. */
  display: PollDisplay;
  /** Voters may change their picks while the poll is open (missing = true). */
  allowVoteChange: boolean;
  /** Suggestions must include a meaning (missing = false). */
  requireMeaning: boolean;
  /** Default language of the poll pages (missing/null = each guest's phone language). */
  language: PollLanguage | null;
  /** Who can vote, suggest and guess (missing = anyone with the link). */
  access: PollAccess;
  /** B5: reactions & comments on names, for people who voted (missing = off). */
  reactions: boolean;
  /** How the name reveal looks (missing = today's envelope + confetti). */
  revealStyle: RevealStyle;
  /** B2: a final round on the family's shortlist (missing = a one-round poll). */
  finalRound: FinalRound | null;
}

/**
 * B2: the final round. Starting it moves round 1 votes to `round1Votes` / `round1Ballots`
 * (family only); the final round then uses the normal votes and ballots.
 */
export interface FinalRound {
  /** The only names on the final ballot (2–5). */
  shortlist: string[];
  /** False while round 1 votes are still being moved (the poll stays closed until then). */
  started: boolean;
  /** Round 1 voters and picks per voter, as they were when it ended. */
  round1Voters: number;
  round1Min: number;
  round1Max: number;
  /** Round 1 votes per shortlisted name, shown to voters (empty when results are family-only). */
  round1Tally: Record<string, number>;
}

export const SHORTLIST_MIN = 2;
export const SHORTLIST_MAX = 5;

/** The names on the ballot: the shortlist once the final round is under way. */
export function inFinalRound(p: Poll): boolean {
  return !!p.finalRound?.started;
}

export interface PollAppearance {
  accent: AccentToken | null;
  pattern: PollPattern;
  headingFont: HeadingFont;
  /** A cover photo is stored at polls/{id}/media/cover. */
  hasCover: boolean;
}
export const DEFAULT_APPEARANCE: PollAppearance = { accent: null, pattern: 'mandala', headingFont: 'classic', hasCover: false };

/** Who can take part: anyone with the link, or only people on the family's guest list. */
export const POLL_ACCESS = ['open', 'guests'] as const;
export type PollAccess = (typeof POLL_ACCESS)[number];

/** Language of the poll pages for guests who haven't picked one (null = their phone's language). */
export const POLL_LANGUAGES = ['en', 'hi', 'gu'] as const;
export type PollLanguage = (typeof POLL_LANGUAGES)[number];
export const POLL_LANGUAGE_LABELS: Readonly<Record<PollLanguage, string>> = { en: 'English', hi: 'हिंदी (Hindi)', gu: 'ગુજરાતી (Gujarati)' };

/** Order of names on the ballot: the family's order, A–Z, or shuffled per voter (stable across reloads). */
export const NAME_ORDERS = ['ours', 'az', 'shuffle'] as const;
export type NameOrder = (typeof NAME_ORDERS)[number];
export const NAME_ORDER_LABELS: Readonly<Record<NameOrder, string>> = {
  ours: 'Our order',
  az: 'A to Z',
  shuffle: 'Shuffled for each voter',
};

export interface PollDisplay {
  showDob: boolean;
  showRashi: boolean;
  showMessage: boolean;
  showVoterCount: boolean;
  /** Public list of voters who chose to be listed (names and relations only, never picks). */
  showWhoVoted: boolean;
  /** Name cards: meaning, origin and gender tags. */
  showMeaning: boolean;
  showOrigin: boolean;
  showGender: boolean;
  nameOrder: NameOrder;
}
export const DEFAULT_DISPLAY: PollDisplay = {
  showDob: true,
  showRashi: true,
  showMessage: true,
  showVoterCount: true,
  showWhoVoted: false,
  showMeaning: true,
  showOrigin: true,
  showGender: true,
  nameOrder: 'ours',
};

export const REVEAL_STYLES = ['envelope', 'scratch', 'simple'] as const;
export type RevealAnimation = (typeof REVEAL_STYLES)[number];
export const REVEAL_STYLE_LABELS: Readonly<Record<RevealAnimation, string>> = {
  envelope: 'Envelope, letter by letter',
  scratch: 'Scratch card: guests scratch to see it',
  simple: 'Simple, no envelope',
};
export const CELEBRATIONS = ['confetti', 'petals', 'diyas', 'none'] as const;
export type Celebration = (typeof CELEBRATIONS)[number];
export const CELEBRATION_LABELS: Readonly<Record<Celebration, string>> = {
  confetti: 'Confetti & petals',
  petals: 'Flower petals',
  diyas: 'Diyas',
  none: 'None',
};

export interface RevealStyle {
  style: RevealAnimation;
  celebration: Celebration;
  /** "18 votes (#1 on the family poll)". */
  showStats: boolean;
  /** Other family favourites (top 3), saved with the reveal. */
  runnersUp: boolean;
  /** Shown to everyone on the reveal page. */
  thanksNote: string;
  /** "Guess the name": voters predict the final name while the poll is open (missing = off). */
  guessing: boolean;
  /** Blessings wall on the reveal page (missing = off). */
  blessings: BlessingsMode;
  /** Shagun: the parents' UPI QR on the reveal page (missing = off). Money goes straight to them. */
  shagun: boolean;
  /** UPI ID (name@bank) and the name guests should see in their UPI app. Stored only while shagun is on. */
  upiId: string;
  upiName: string;
}

/** name@bank: 2–256 letters, digits, dots, hyphens or underscores, then @ and the handle. Same check as the rules. */
export const UPI_ID_PATTERN = /^[A-Za-z0-9._-]{2,256}@[A-Za-z]{2,64}$/;

/** off: no wall · review: the family approves each wish first · open: wishes show straight away. */
export const BLESSINGS_MODES = ['off', 'review', 'open'] as const;
export type BlessingsMode = (typeof BLESSINGS_MODES)[number];
export const BLESSINGS_MODE_LABELS: Readonly<Record<BlessingsMode, string>> = {
  off: 'Off',
  review: 'On, I approve each one first',
  open: 'On, show them straight away',
};

export const DEFAULT_REVEAL_STYLE: RevealStyle = {
  style: 'envelope',
  celebration: 'confetti',
  showStats: true,
  runnersUp: false,
  thanksNote: '',
  guessing: true,
  blessings: 'review',
  shagun: false,
  upiId: '',
  upiName: '',
};

/** Fields the admin edits in the create stepper / settings tab. */
export interface PollSettings {
  title: string;
  message: string;
  opensAt: Date | null;
  closesAt: Date | null;
  minSelections: number;
  maxSelections: number;
  allowSuggestions: boolean;
  maxSuggestionsPerUser: number;
  resultsVisibility: ResultsVisibility;
  resultsMode: ResultsMode;
  display: PollDisplay;
  allowVoteChange: boolean;
  requireMeaning: boolean;
  /** Missing/null = each guest's phone language. */
  language: PollLanguage | null;
  access: PollAccess;
  reactions: boolean;
}

export interface PollName {
  id: string;
  name: string;
  nameLower: string;
  meaning?: string;
  origin?: string;
  gender: NameGender;
  startsWithSyllable: boolean;
  source: NameSource;
  suggestedByEmail?: string;
  order: number;
  isActive: boolean;
  createdAt: Date | null;
  /** The parents' own spelling in Devanagari / Gujarati (missing = automatic). */
  deva?: string;
  gujr?: string;
}

export interface PollNameInput {
  name: string;
  meaning?: string;
  origin?: string;
  gender: NameGender;
  deva?: string;
  gujr?: string;
}

export interface Vote {
  id: string;
  pollId: string;
  uid: string;
  email: string;
  displayName: string;
  photoURL: string;
  nameIds: string[];
  createdAt: Date | null;
  /** Set when the voter changed their picks after first voting. */
  updatedAt?: Date | null;
  userAgent?: string;
  /** 'proxy': entered by an admin/owner for someone without Google (id `proxy_…`, no email). */
  source?: 'proxy';
  recordedByUid?: string;
  recordedByName?: string;
  note?: string;
  /** How the voter relates to the family (Nani, Mama, Friend…), if they said. */
  relation?: Relation;
}

export interface ProxyVoteInput {
  voterName: string;
  note?: string;
  nameIds: string[];
}

/** polls/{id}/voters/{uid}: a voter who chose to appear in the public "who voted" list. */
export interface ListedVoter {
  uid: string;
  name: string;
  relation?: Relation;
  createdAt: Date | null;
}

export interface Ballot {
  id: string;
  nameIds: string[];
  createdAt: Date | null;
}

export interface Suggestion {
  id: string;
  pollId: string;
  name: string;
  nameLower: string;
  meaning?: string;
  note?: string;
  suggestedByUid: string;
  suggestedByEmail: string;
  suggestedByName: string;
  status: SuggestionStatus;
  reviewedBy?: string;
  reviewedAt?: Date | null;
  rejectReason?: string;
  createdAt: Date | null;
}

export interface Reveal {
  finalName: string;
  meaning?: string;
  origin?: string;
  revealMessage?: string;
  babyPhotoUrl?: string;
  revealAt: Date | null;
  revealedBy: string;
  /** Snapshot of how the name fared in the poll (computed by the admin at reveal time). */
  onBallot: boolean;
  voteCount: number;
  rank: number | null;
  totalVoters: number;
  matchedSyllable?: string | null;
  nakshatraLabel?: string;
  /** Other favourites (only when the family chose to show them). */
  runnersUp?: RunnerUp[];
  /** "Guess the name" results (only when the family ran the game). */
  guesses?: GuessStats | null;
  createdAt: Date | null;
  updatedAt: Date | null;
}

/** Snapshot of the guessing game saved with the reveal (guesses themselves stay private). */
export interface GuessStats {
  total: number;
  correct: number;
  /** Names of the people who guessed right, as they chose to be shown (first 40). */
  names: string[];
}

export interface RunnerUp {
  name: string;
  votes: number;
}

export type RevealInput = Omit<Reveal, 'revealAt' | 'revealedBy' | 'createdAt' | 'updatedAt'>;

export const GENDER_LABELS: Readonly<Record<NameGender, string>> = {
  boy: 'Boy',
  girl: 'Girl',
  unisex: 'Unisex',
};

export const STATUS_LABELS: Readonly<Record<PollStatus, string>> = {
  draft: 'Draft',
  open: 'Open',
  closed: 'Closed',
};

export const VISIBILITY_LABELS: Readonly<Record<ResultsVisibility, string>> = {
  'after-vote': 'Right after they vote',
  'after-close': 'Only after the poll closes',
  'admin-only': 'Only me (admin)',
};

export const DEFAULT_POLL_SETTINGS: PollSettings = {
  title: 'Help us name our little one!',
  message: '',
  opensAt: null,
  closesAt: null,
  minSelections: 1,
  maxSelections: 5,
  allowSuggestions: true,
  maxSuggestionsPerUser: 3,
  resultsVisibility: 'after-vote',
  resultsMode: 'full',
  display: DEFAULT_DISPLAY,
  allowVoteChange: true,
  requireMeaning: false,
  language: null,
  access: 'open',
  reactions: true,
};

/** True when the reveal can be shown to the public right now (client clock). */
export function isRevealLive(p: Pick<Poll, 'revealStatus' | 'revealAt'>, now = Date.now()): boolean {
  if (p.revealStatus === 'revealed') return true;
  return p.revealStatus === 'scheduled' && !!p.revealAt && p.revealAt.getTime() <= now;
}

/** True when the poll currently accepts votes (client clock; the rules re-check server-side). */
export function isPollAcceptingVotes(p: Pick<Poll, 'status' | 'opensAt' | 'closesAt'>, now = Date.now()): boolean {
  if (p.status !== 'open') return false;
  if (p.opensAt && p.opensAt.getTime() > now) return false;
  if (p.closesAt && p.closesAt.getTime() <= now) return false;
  return true;
}

/** Effective status for display: an open poll past its closesAt reads as closed. */
/** A poll's editable settings, as its Settings tab shows them. */
export function pollSettingsOf(p: Poll): PollSettings {
  return {
    title: p.title,
    message: p.message ?? '',
    opensAt: p.opensAt,
    closesAt: p.closesAt,
    minSelections: p.minSelections,
    maxSelections: p.maxSelections,
    allowSuggestions: p.allowSuggestions,
    maxSuggestionsPerUser: p.maxSuggestionsPerUser,
    resultsVisibility: p.resultsVisibility,
    resultsMode: p.resultsMode,
    display: p.display,
    allowVoteChange: p.allowVoteChange,
    requireMeaning: p.requireMeaning,
    language: p.language,
    access: p.access,
    reactions: p.reactions,
  };
}

export function effectiveStatus(p: Pick<Poll, 'status' | 'closesAt'>, now = Date.now()): PollStatus {
  if (p.status === 'open' && p.closesAt && p.closesAt.getTime() <= now) return 'closed';
  return p.status;
}
