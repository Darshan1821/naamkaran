import { DocumentData, FirestoreDataConverter, QueryDocumentSnapshot } from 'firebase/firestore';
import { NakshatraKey, Pada, RashiKey } from '../data/jyotish.data';
import { Baby, BabySex, BabyStatus } from '../models/baby.model';
import {
  ACCENT_TOKENS,
  AccentToken,
  ApprovalStatus,
  Couple,
  CoupleOrigin,
  DEFAULT_LOOK,
  HEADING_FONTS,
  HeadingFont,
  PATTERNS,
  PollLook,
  PollPattern,
} from '../models/couple.model';
import { readCouplePrefs, readDisplayMap, readRevealStyle } from '../models/family-prefs.model';
import { isRelation } from '../models/relation.model';
import { FamilyLimits } from '../models/limits.model';
import { Guest, GUEST_STATUSES, GuestStatus } from '../models/guest.model';
import { Blessing, BlessingStatus, Guess } from '../models/keepsake.model';
import { CommentStatus, NameComment, NameReactions, ReactionKey, REACTIONS } from '../models/talk.model';
import { FEEDBACK_STATUSES, FEEDBACK_TYPES, Feedback, FeedbackStatus, FeedbackType } from '../models/feedback.model';
import { AppNotification, AuditEntry, AuditRole, Invite, NotificationType, OWNER_ROLES, OwnerRecord, OwnerRole } from '../models/family.model';
import {
  Ballot,
  DEFAULT_APPEARANCE,
  GuessStats,
  ListedVoter,
  FinalRound,
  NameGender,
  NameSource,
  Poll,
  PollAppearance,
  PollDisplay,
  PollName,
  PollStatus,
  ResultsMode,
  ResultsVisibility,
  Reveal,
  RevealStatus,
  Suggestion,
  SuggestionStatus,
  Vote,
  POLL_LANGUAGES,
  PollLanguage,
} from '../models/poll.model';
import { num, str, strList, toDate } from './firestore-rx';

/**
 * Typed read converters. Writes go through explicit payload objects in the services
 * (they need FieldValues such as serverTimestamp()), so toFirestore is a pass-through.
 */
function readConverter<T>(read: (id: string, d: DocumentData, snap: QueryDocumentSnapshot) => T): FirestoreDataConverter<T> {
  return {
    toFirestore: (model) => model as DocumentData,
    fromFirestore: (snap) => read(snap.id, snap.data(), snap),
  };
}

function oneOf<T extends string>(v: unknown, allowed: readonly T[], fallback: T): T {
  return typeof v === 'string' && (allowed as readonly string[]).includes(v) ? (v as T) : fallback;
}

function parentId(snap: QueryDocumentSnapshot, levelsUp: number): string {
  let ref = snap.ref.parent.parent;
  for (let i = 1; i < levelsUp && ref; i++) ref = ref.parent.parent;
  return ref?.id ?? '';
}

function readLimits(v: unknown): Partial<FamilyLimits> | undefined {
  if (!v || typeof v !== 'object') return undefined;
  const o = v as Record<string, unknown>;
  const out: Partial<FamilyLimits> = {};
  for (const k of ['maxBabies', 'maxPolls', 'maxNames'] as const) {
    if (typeof o[k] === 'number' && Number.isInteger(o[k])) out[k] = o[k];
  }
  return Object.keys(out).length ? out : undefined;
}

export const coupleConverter = readConverter<Couple>((id, d) => ({
  id,
  partner1Name: str(d['partner1Name']) ?? '',
  partner2Name: str(d['partner2Name']) ?? '',
  familyName: str(d['familyName']),
  email: str(d['email']),
  phone: str(d['phone']),
  city: str(d['city']),
  notes: str(d['notes']),
  coverColor: oneOf<AccentToken>(d['coverColor'], ACCENT_TOKENS, 'marigold'),
  babyCount: num(d['babyCount'], 0),
  pollCount: num(d['pollCount'], 0),
  limits: readLimits(d['limits']),
  createdAt: toDate(d['createdAt']),
  updatedAt: toDate(d['updatedAt']),
  createdBy: str(d['createdBy']) ?? '',
  origin: oneOf<CoupleOrigin>(d['origin'], ['admin', 'self'], 'admin'),
  ownerUids: strList(d['ownerUids']),
  ownerEmails: strList(d['ownerEmails']),
  approvalStatus: oneOf<ApprovalStatus>(d['approvalStatus'], ['pending', 'approved', 'rejected', 'suspended'], 'approved'),
  teamNote: str(d['teamNote']),
  submittedAt: toDate(d['submittedAt']),
  resubmittedAt: toDate(d['resubmittedAt']),
  reviewedBy: str(d['reviewedBy']),
  reviewedAt: toDate(d['reviewedAt']),
  rejectReason: str(d['rejectReason']),
  welcomeNote: str(d['welcomeNote']),
  pollLook: readLook(d['pollLook']),
  prefs: d['prefs'] ? readCouplePrefs(d['prefs']) : undefined,
}));

export const ownerConverter = readConverter<OwnerRecord>((id, d) => ({
  uid: id,
  coupleId: str(d['coupleId']) ?? '',
  email: str(d['email']) ?? '',
  displayName: str(d['displayName']) ?? '',
  photoURL: str(d['photoURL']),
  inviteId: str(d['inviteId']),
  role: oneOf<OwnerRole>(d['role'], OWNER_ROLES, 'coparent'),
  createdAt: toDate(d['createdAt']),
}));

export const inviteConverter = readConverter<Invite>((id, d) => ({
  id,
  coupleId: str(d['coupleId']) ?? '',
  coupleDisplayName: str(d['coupleDisplayName']) ?? '',
  createdBy: str(d['createdBy']) ?? '',
  createdByEmail: str(d['createdByEmail']) ?? '',
  createdAt: toDate(d['createdAt']),
  expiresAt: toDate(d['expiresAt']),
  usedBy: str(d['usedBy']) ?? null,
  usedByEmail: str(d['usedByEmail']),
  usedAt: toDate(d['usedAt']),
  role: oneOf<OwnerRole>(d['role'], OWNER_ROLES, 'coparent'),
}));

export const notificationConverter = readConverter<AppNotification>((id, d) => ({
  id,
  type: oneOf<NotificationType>(
    d['type'],
    ['couple-approved', 'couple-rejected', 'couple-suspended', 'couple-reinstated', 'partner-joined', 'info'],
    'info',
  ),
  title: str(d['title']) ?? '',
  body: str(d['body']) ?? '',
  link: str(d['link']) ?? '/',
  coupleId: str(d['coupleId']),
  actorUid: str(d['actorUid']) ?? '',
  actorName: str(d['actorName']) ?? '',
  read: d['read'] === true,
  createdAt: toDate(d['createdAt']),
}));

export const auditConverter = readConverter<AuditEntry>((id, d) => ({
  id,
  action: str(d['action']) ?? '',
  summary: str(d['summary']) ?? '',
  coupleId: str(d['coupleId']) ?? '',
  pollId: str(d['pollId']),
  babyId: str(d['babyId']),
  actorUid: str(d['actorUid']) ?? '',
  actorEmail: str(d['actorEmail']) ?? '',
  actorRole: oneOf<AuditRole>(d['actorRole'], ['admin', 'owner'], 'admin'),
  createdAt: toDate(d['createdAt']),
}));

export const babyConverter = readConverter<Baby>((id, d, snap) => {
  const pada = d['pada'];
  return {
    id,
    coupleId: parentId(snap, 1),
    nickname: str(d['nickname']),
    sex: oneOf<BabySex>(d['sex'], ['male', 'female', 'unspecified'], 'unspecified'),
    dob: toDate(d['dob']) ?? new Date(),
    tob: str(d['tob']) ?? '00:00',
    placeOfBirth: str(d['placeOfBirth']),
    rashi: (str(d['rashi']) ?? 'mesha') as RashiKey,
    nakshatra: (str(d['nakshatra']) ?? 'ashwini') as NakshatraKey,
    pada: pada === 1 || pada === 2 || pada === 3 || pada === 4 ? (pada as Pada) : null,
    computedSyllables: strList(d['computedSyllables']),
    finalSyllables: strList(d['finalSyllables']),
    finalName: str(d['finalName']),
    status: oneOf<BabyStatus>(d['status'], ['naming', 'named'], 'naming'),
    photoUrl: str(d['photoUrl']),
    createdAt: toDate(d['createdAt']),
    updatedAt: toDate(d['updatedAt']),
  };
});

/**
 * Polls written before `babyNickname` existed only have `babyLabel`, which is the nickname when one
 * was set, or a generated "Boy · born …" label otherwise.
 */
function pollNickname(d: DocumentData): string | undefined {
  if ('babyNickname' in d) return str(d['babyNickname'])?.trim() || undefined;
  const label = str(d['babyLabel'])?.trim();
  return label && !label.includes(' · born ') ? label : undefined;
}

export const pollConverter = readConverter<Poll>((id, d) => ({
  id,
  coupleId: str(d['coupleId']) ?? '',
  babyId: str(d['babyId']) ?? '',
  title: str(d['title']) ?? 'Help us name our little one!',
  message: str(d['message']),
  coupleDisplayName: str(d['coupleDisplayName']) ?? '',
  babyLabel: str(d['babyLabel']) ?? 'Baby',
  babyNickname: pollNickname(d),
  babySex: oneOf<BabySex>(d['babySex'], ['male', 'female', 'unspecified'], 'unspecified'),
  babyDob: toDate(d['babyDob']),
  rashiLabel: str(d['rashiLabel']) ?? '',
  nakshatraLabel: str(d['nakshatraLabel']) ?? '',
  syllables: strList(d['syllables']),
  status: oneOf<PollStatus>(d['status'], ['draft', 'open', 'closed'], 'draft'),
  opensAt: toDate(d['opensAt']),
  closesAt: toDate(d['closesAt']),
  minSelections: num(d['minSelections'], 1),
  maxSelections: num(d['maxSelections'], 5),
  allowSuggestions: d['allowSuggestions'] !== false,
  maxSuggestionsPerUser: num(d['maxSuggestionsPerUser'], 3),
  resultsVisibility: oneOf<ResultsVisibility>(
    d['resultsVisibility'],
    ['after-vote', 'after-close', 'admin-only'],
    'after-vote',
  ),
  resultsMode: oneOf<ResultsMode>(d['resultsMode'], ['full', 'top3'], 'full'),
  revealStatus: oneOf<RevealStatus>(d['revealStatus'], ['none', 'scheduled', 'revealed'], 'none'),
  revealAt: toDate(d['revealAt']),
  createdAt: toDate(d['createdAt']),
  updatedAt: toDate(d['updatedAt']),
  appearance: readAppearance(d['appearance']),
  display: readDisplay(d['display']),
  allowVoteChange: d['allowVoteChange'] !== false,
  reactions: d['reactions'] === true,
  requireMeaning: d['requireMeaning'] === true,
  language: (POLL_LANGUAGES as readonly unknown[]).includes(d['language']) ? (d['language'] as PollLanguage) : null,
  access: d['access'] === 'guests' ? 'guests' : 'open',
  revealStyle: readRevealStyle(d['revealStyle']),
  finalRound: readFinalRound(d['finalRound']),
}));

function readFinalRound(v: unknown): FinalRound | null {
  if (!v || typeof v !== 'object') return null;
  const f = v as Record<string, unknown>;
  const tally: Record<string, number> = {};
  for (const [k, n] of Object.entries(obj(f['round1Tally']))) if (typeof n === 'number') tally[k] = n;
  return {
    shortlist: strList(f['shortlist']),
    started: f['started'] === true,
    round1Voters: num(f['round1Voters'], 0),
    round1Min: num(f['round1Min'], 1),
    round1Max: num(f['round1Max'], 5),
    round1Tally: tally,
  };
}

function obj(v: unknown): Record<string, unknown> {
  return v && typeof v === 'object' ? (v as Record<string, unknown>) : {};
}

export function readAppearance(v: unknown): PollAppearance {
  const a = obj(v);
  return {
    accent: (ACCENT_TOKENS as readonly unknown[]).includes(a['accent']) ? (a['accent'] as AccentToken) : null,
    pattern: oneOf<PollPattern>(a['pattern'], PATTERNS, DEFAULT_APPEARANCE.pattern),
    headingFont: oneOf<HeadingFont>(a['headingFont'], HEADING_FONTS, 'classic'),
    hasCover: a['hasCover'] === true,
  };
}

/** Missing flags mean "shown" and "our order" (polls from before Phase 4). */
export function readDisplay(v: unknown): PollDisplay {
  return readDisplayMap(v);
}

export function readLook(v: unknown): PollLook | undefined {
  if (!v || typeof v !== 'object') return undefined;
  const l = obj(v);
  return {
    useAccent: l['useAccent'] === true,
    pattern: oneOf<PollPattern>(l['pattern'], PATTERNS, DEFAULT_LOOK.pattern),
    headingFont: oneOf<HeadingFont>(l['headingFont'], HEADING_FONTS, 'classic'),
  };
}

export const pollNameConverter = readConverter<PollName>((id, d) => ({
  id,
  name: str(d['name']) ?? '',
  nameLower: str(d['nameLower']) ?? '',
  meaning: str(d['meaning']),
  origin: str(d['origin']),
  gender: oneOf<NameGender>(d['gender'], ['boy', 'girl', 'unisex'], 'unisex'),
  startsWithSyllable: d['startsWithSyllable'] === true,
  source: oneOf<NameSource>(d['source'], ['admin', 'suggestion'], 'admin'),
  suggestedByEmail: str(d['suggestedByEmail']),
  order: num(d['order'], 0),
  isActive: d['isActive'] !== false,
  createdAt: toDate(d['createdAt']),
  deva: str(d['deva']),
  gujr: str(d['gujr']),
}));

export const voteConverter = readConverter<Vote>((id, d, snap) => ({
  id,
  pollId: parentId(snap, 1),
  uid: str(d['uid']) ?? id,
  email: str(d['email']) ?? '',
  displayName: str(d['displayName']) ?? '',
  photoURL: str(d['photoURL']) ?? '',
  nameIds: strList(d['nameIds']),
  createdAt: toDate(d['createdAt']),
  updatedAt: toDate(d['updatedAt']),
  userAgent: str(d['userAgent']),
  source: d['source'] === 'proxy' ? 'proxy' : undefined,
  recordedByUid: str(d['recordedByUid']),
  recordedByName: str(d['recordedByName']),
  note: str(d['note']),
  relation: isRelation(d['relation']) ? d['relation'] : undefined,
}));

export const listedVoterConverter = readConverter<ListedVoter>((id, d) => ({
  uid: id,
  name: str(d['name']) ?? '',
  relation: isRelation(d['relation']) ? d['relation'] : undefined,
  createdAt: toDate(d['createdAt']),
}));

export const ballotConverter = readConverter<Ballot>((id, d) => ({
  id,
  nameIds: strList(d['nameIds']),
  createdAt: toDate(d['createdAt']),
}));

export const suggestionConverter = readConverter<Suggestion>((id, d, snap) => ({
  id,
  pollId: parentId(snap, 1),
  name: str(d['name']) ?? '',
  nameLower: str(d['nameLower']) ?? '',
  meaning: str(d['meaning']),
  note: str(d['note']),
  suggestedByUid: str(d['suggestedByUid']) ?? '',
  suggestedByEmail: str(d['suggestedByEmail']) ?? '',
  suggestedByName: str(d['suggestedByName']) ?? '',
  status: oneOf<SuggestionStatus>(d['status'], ['pending', 'approved', 'rejected'], 'pending'),
  reviewedBy: str(d['reviewedBy']),
  reviewedAt: toDate(d['reviewedAt']),
  rejectReason: str(d['rejectReason']),
  createdAt: toDate(d['createdAt']),
}));

export const revealConverter = readConverter<Reveal>((_id, d) => ({
  finalName: str(d['finalName']) ?? '',
  meaning: str(d['meaning']),
  origin: str(d['origin']),
  revealMessage: str(d['revealMessage']),
  babyPhotoUrl: str(d['babyPhotoUrl']),
  revealAt: toDate(d['revealAt']),
  revealedBy: str(d['revealedBy']) ?? '',
  onBallot: d['onBallot'] === true,
  voteCount: num(d['voteCount'], 0),
  rank: typeof d['rank'] === 'number' ? (d['rank'] as number) : null,
  totalVoters: num(d['totalVoters'], 0),
  matchedSyllable: str(d['matchedSyllable']) ?? null,
  nakshatraLabel: str(d['nakshatraLabel']),
  runnersUp: Array.isArray(d['runnersUp'])
    ? (d['runnersUp'] as unknown[])
        .map((r) => obj(r))
        .filter((r) => typeof r['name'] === 'string')
        .map((r) => ({ name: r['name'] as string, votes: num(r['votes'], 0) }))
        .slice(0, 3)
    : undefined,
  guesses: readGuessStats(d['guesses']),
  createdAt: toDate(d['createdAt']),
  updatedAt: toDate(d['updatedAt']),
}));

function readGuessStats(v: unknown): GuessStats | null {
  if (!v || typeof v !== 'object') return null;
  const g = obj(v);
  return { total: num(g['total'], 0), correct: num(g['correct'], 0), names: strList(g['names']).slice(0, 100) };
}

export const guessConverter = readConverter<Guess>((id, d) => ({
  uid: id,
  nameId: str(d['nameId']) ?? '',
  name: str(d['name']) ?? '',
  displayName: str(d['displayName']) ?? '',
  createdAt: toDate(d['createdAt']),
  updatedAt: toDate(d['updatedAt']),
}));

export const blessingConverter = readConverter<Blessing>((id, d) => ({
  uid: id,
  name: str(d['name']) ?? '',
  relation: isRelation(d['relation']) ? d['relation'] : undefined,
  text: str(d['text']) ?? '',
  status: oneOf<BlessingStatus>(d['status'], ['pending', 'approved', 'hidden'], 'pending'),
  featured: d['featured'] === true,
  createdAt: toDate(d['createdAt']),
  updatedAt: toDate(d['updatedAt']),
}));

export const reactionsConverter = readConverter<NameReactions>((id, d) => {
  const picks: Record<string, ReactionKey> = {};
  for (const [k, v] of Object.entries(obj(d['picks']))) {
    if ((REACTIONS as readonly unknown[]).includes(v)) picks[k] = v as ReactionKey;
  }
  return { uid: id, picks };
});

export const commentConverter = readConverter<NameComment>((id, d) => ({
  id,
  nameId: str(d['nameId']) ?? '',
  text: str(d['text']) ?? '',
  uid: str(d['uid']) ?? '',
  name: str(d['name']) ?? '',
  relation: isRelation(d['relation']) ? d['relation'] : undefined,
  status: oneOf<CommentStatus>(d['status'], ['visible', 'hidden'], 'visible'),
  createdAt: toDate(d['createdAt']),
}));

export const guestConverter = readConverter<Guest>((id, d) => ({
  email: id,
  name: str(d['name']) ?? '',
  relation: isRelation(d['relation']) ? d['relation'] : null,
  status: oneOf<GuestStatus>(d['status'], GUEST_STATUSES, 'requested'),
  uid: str(d['uid']) ?? null,
  pollId: str(d['pollId']) ?? null,
  createdAt: toDate(d['createdAt']),
  updatedAt: toDate(d['updatedAt']),
}));

export const feedbackConverter = readConverter<Feedback>((id, d) => ({
  id,
  type: oneOf<FeedbackType>(d['type'], FEEDBACK_TYPES, 'feedback'),
  message: str(d['message']) ?? '',
  page: str(d['page']) ?? '',
  context: d['context'] === 'family' ? 'family' : 'poller',
  coupleId: str(d['coupleId']),
  uid: str(d['uid']) ?? '',
  email: str(d['email']) ?? '',
  name: str(d['name']) ?? '',
  userAgent: str(d['userAgent']) ?? '',
  status: oneOf<FeedbackStatus>(d['status'], FEEDBACK_STATUSES, 'new'),
  createdAt: toDate(d['createdAt']),
}));
