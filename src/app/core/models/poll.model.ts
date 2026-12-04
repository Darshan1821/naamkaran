import { BabySex } from './baby.model';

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
}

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
}

export interface PollNameInput {
  name: string;
  meaning?: string;
  origin?: string;
  gender: NameGender;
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
}

export interface ProxyVoteInput {
  voterName: string;
  note?: string;
  nameIds: string[];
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
  createdAt: Date | null;
  updatedAt: Date | null;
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
export function effectiveStatus(p: Pick<Poll, 'status' | 'closesAt'>, now = Date.now()): PollStatus {
  if (p.status === 'open' && p.closesAt && p.closesAt.getTime() <= now) return 'closed';
  return p.status;
}
