import { inject, Injectable } from '@angular/core';
import {
  collection,
  CollectionReference,
  deleteDoc,
  deleteField,
  doc,
  DocumentReference,
  getDoc,
  increment,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { Observable, map } from 'rxjs';
import { nakshatraLabel, rashiLabel, startsWithSyllable } from '../data/jyotish.data';
import { FIRESTORE } from '../firebase/firebase';
import { Baby, babyLabel } from '../models/baby.model';
import { appearanceFor, Couple, coupleDisplayName } from '../models/couple.model';
import { DEFAULT_REVEAL_STYLE, Poll, PollName, PollNameInput, PollSettings, PollStatus, RevealStyle, UPI_ID_PATTERN } from '../models/poll.model';
import { pollConverter, pollNameConverter } from '../utils/firestore-converters';
import { ChunkedBatch, collectionData$, docData$, queueDeleteAll } from '../utils/firestore-rx';
import { nameKey, normalizeName } from '../utils/name-utils';
import { AuditService } from './audit.service';
import { AuthService } from './auth.service';
import { LimitsService } from './limits.service';
import { LimitError, limitsOf, nameLimitMessage, pollLimitMessage } from '../models/limits.model';

export const POLL_SUBCOLLECTIONS = ['names', 'votes', 'ballots', 'suggestions', 'reveal', 'voters', 'media', 'guesses', 'blessings', 'reactions', 'comments', 'round1Votes', 'round1Ballots'] as const;

function ts(d: Date | null | undefined): Timestamp | null {
  return d ? Timestamp.fromDate(d) : null;
}

@Injectable({ providedIn: 'root' })
export class PollsService {
  private readonly db = inject(FIRESTORE);
  private readonly auth = inject(AuthService);
  private readonly audit = inject(AuditService);
  private readonly limits = inject(LimitsService);

  private get pollsCol(): CollectionReference<Poll> {
    return collection(this.db, 'polls').withConverter(pollConverter);
  }

  pollRef(id: string): DocumentReference<Poll> {
    return doc(this.db, 'polls', id).withConverter(pollConverter);
  }

  namesCol(pollId: string): CollectionReference<PollName> {
    return collection(this.db, 'polls', pollId, 'names').withConverter(pollNameConverter);
  }

  // ---------- Reads ----------

  polls$(): Observable<Poll[]> {
    return collectionData$(query(this.pollsCol, orderBy('createdAt', 'desc')));
  }

  pollsForCouple$(coupleId: string): Observable<Poll[]> {
    return collectionData$(query(this.pollsCol, where('coupleId', '==', coupleId), orderBy('createdAt', 'desc')));
  }

  /** Polls of one baby. The coupleId filter lets the rules authorise the query for couple owners. */
  pollsForBaby$(coupleId: string, babyId: string): Observable<Poll[]> {
    return collectionData$(query(this.pollsCol, where('coupleId', '==', coupleId), where('babyId', '==', babyId))).pipe(
      map((list) => [...list].sort((a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0))),
    );
  }

  async pollsForBaby(coupleId: string, babyId: string): Promise<Poll[]> {
    const snap = await getDocs(query(this.pollsCol, where('coupleId', '==', coupleId), where('babyId', '==', babyId)));
    return snap.docs.map((d) => d.data());
  }

  poll$(id: string): Observable<Poll | null> {
    return docData$(this.pollRef(id));
  }

  async getPoll(id: string): Promise<Poll | null> {
    const snap = await getDoc(this.pollRef(id));
    return snap.exists() ? snap.data() : null;
  }

  names$(pollId: string): Observable<PollName[]> {
    return collectionData$(query(this.namesCol(pollId), orderBy('order', 'asc')));
  }

  async getNames(pollId: string): Promise<PollName[]> {
    const snap = await getDocs(query(this.namesCol(pollId), orderBy('order', 'asc')));
    return snap.docs.map((d) => d.data());
  }

  // ---------- Poll writes ----------

  /** Public, read-only snapshot of the baby for the poll document. */
  snapshotFromBaby(baby: Baby, couple: Couple): Record<string, unknown> {
    return {
      coupleDisplayName: coupleDisplayName(couple),
      babyLabel: babyLabel(baby),
      babyNickname: baby.nickname?.trim() || null,
      babySex: baby.sex,
      babyDob: Timestamp.fromDate(baby.dob),
      rashiLabel: rashiLabel(baby.rashi),
      nakshatraLabel: nakshatraLabel(baby.nakshatra),
      syllables: baby.finalSyllables,
    };
  }

  private settingsPayload(s: PollSettings): Record<string, unknown> {
    const min = Math.max(1, Math.floor(s.minSelections));
    return {
      title: s.title.trim(),
      message: s.message.trim(),
      opensAt: ts(s.opensAt),
      closesAt: ts(s.closesAt),
      minSelections: min,
      maxSelections: Math.max(min, Math.floor(s.maxSelections)),
      allowSuggestions: s.allowSuggestions,
      maxSuggestionsPerUser: Math.max(1, Math.floor(s.maxSuggestionsPerUser)),
      resultsVisibility: s.resultsVisibility,
      resultsMode: s.resultsMode,
      display: { ...s.display },
      allowVoteChange: s.allowVoteChange,
      requireMeaning: s.requireMeaning,
      language: s.language,
      reactions: s.reactions,
      // Only written when restricted, so open polls look exactly as before.
      ...(s.access === 'guests' ? { access: 'guests' } : {}),
    };
  }

  /** Public copy of the reveal look (family default for new polls, or edited on the Reveal tab). */
  revealStylePayload(r: RevealStyle): Record<string, unknown> {
    return {
      style: r.style,
      celebration: r.celebration,
      showStats: r.showStats,
      runnersUp: r.runnersUp,
      thanksNote: r.thanksNote.trim().slice(0, 300),
      guessing: r.guessing,
      blessings: r.blessings,
      // Shagun keys only while it's on: the UPI ID isn't public otherwise, and older rules don't know them.
      ...(r.shagun && UPI_ID_PATTERN.test(r.upiId.trim())
        ? { shagun: true, upiId: r.upiId.trim(), upiName: r.upiName.trim().slice(0, 60) }
        : {}),
    };
  }

  private namePayload(n: PollNameInput, syllables: readonly string[], order: number): Record<string, unknown> {
    const name = normalizeName(n.name);
    return {
      name,
      nameLower: nameKey(name),
      meaning: n.meaning?.trim() || null,
      origin: n.origin?.trim() || null,
      gender: n.gender,
      startsWithSyllable: startsWithSyllable(name, syllables),
      source: 'admin',
      order,
      isActive: true,
      createdAt: serverTimestamp(),
    };
  }

  async createPoll(
    couple: Couple,
    baby: Baby,
    settings: PollSettings,
    names: readonly PollNameInput[],
    status: PollStatus,
  ): Promise<string> {
    const limits = limitsOf(couple);
    if (couple.pollCount >= limits.maxPolls) throw new LimitError(pollLimitMessage(limits.maxPolls));
    if (names.length > limits.maxNames) throw new LimitError(nameLimitMessage(limits.maxNames, names.length));
    const ref = doc(collection(this.db, 'polls'));
    const batch = writeBatch(this.db);
    // B17: the rules only accept a new poll together with this counter moving up by one.
    batch.update(doc(this.db, 'couples', couple.id), { pollCount: increment(1), updatedAt: serverTimestamp() });
    batch.set(ref, {
      coupleId: couple.id,
      babyId: baby.id,
      ...this.snapshotFromBaby(baby, couple),
      appearance: { ...appearanceFor(couple), hasCover: false },
      ...this.settingsPayload(settings),
      revealStyle: this.revealStylePayload(couple.prefs?.reveal ?? DEFAULT_REVEAL_STYLE),
      status,
      revealStatus: 'none',
      revealAt: null,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    names.slice(0, 400).forEach((n, i) => {
      batch.set(doc(collection(this.db, 'polls', ref.id, 'names')), this.namePayload(n, baby.finalSyllables, i));
    });
    await batch.commit();
    void this.audit.record({
      action: 'poll.created',
      summary: `Created poll “${settings.title.trim()}” (${status}) with ${names.length} names`,
      coupleId: couple.id,
      babyId: baby.id,
      pollId: ref.id,
    });
    return ref.id;
  }

  async updateSettings(pollId: string, settings: PollSettings): Promise<void> {
    await updateDoc(doc(this.db, 'polls', pollId), {
      access: deleteField(), // back to open unless the payload says otherwise
      ...this.settingsPayload(settings),
      updatedAt: serverTimestamp(),
    });
    void this.audit.recordPoll(pollId, 'poll.settings', `Updated settings of “${settings.title.trim()}”`);
  }

  async setStatus(pollId: string, status: PollStatus, clearClosesAt = false): Promise<void> {
    await updateDoc(doc(this.db, 'polls', pollId), {
      status,
      ...(clearClosesAt ? { closesAt: null } : {}),
      updatedAt: serverTimestamp(),
    });
    void this.audit.recordPoll(pollId, 'poll.status', `Poll status changed to ${status}`);
  }

  /**
   * B17: lowers the family's poll counter after deleting polls (never below 0; older families may
   * have no counter yet). Read fresh, so the stored value is what the rules compare against.
   */
  async queuePollCountDown(batch: ChunkedBatch, coupleId: string, deleted: number, extra: Record<string, unknown> = {}): Promise<void> {
    const snap = await getDoc(doc(this.db, 'couples', coupleId));
    const now = snap.exists() ? Number(snap.data()['pollCount'] ?? 0) : 0;
    const next = Math.max(0, now - deleted);
    if (next !== now || Object.keys(extra).length) {
      batch.update(doc(this.db, 'couples', coupleId), { ...(next !== now ? { pollCount: next } : {}), ...extra, updatedAt: serverTimestamp() });
    }
  }

  /** Queues deletes for a poll and all of its subcollections. */
  async queueDeletePoll(batch: ChunkedBatch, pollId: string): Promise<void> {
    for (const sub of POLL_SUBCOLLECTIONS) {
      await queueDeleteAll(batch, collection(this.db, 'polls', pollId, sub));
    }
    batch.delete(doc(this.db, 'polls', pollId));
  }

  async deletePoll(poll: Poll): Promise<void> {
    const batch = new ChunkedBatch(this.db);
    await this.queueDeletePoll(batch, poll.id);
    await this.queuePollCountDown(batch, poll.coupleId, 1);
    await batch.commit();
    void this.audit.record({ action: 'poll.deleted', summary: `Deleted poll “${poll.title}”`, coupleId: poll.coupleId, babyId: poll.babyId });
  }

  // ---------- Names ----------

  async addNames(pollId: string, names: readonly PollNameInput[], syllables: readonly string[]): Promise<void> {
    const existing = await this.getNames(pollId);
    await this.limits.assertRoomForNames(pollId, names.length, existing.length);
    let order = existing.reduce((m, n) => Math.max(m, n.order), -1) + 1;
    const batch = new ChunkedBatch(this.db);
    for (const n of names) {
      batch.set(doc(collection(this.db, 'polls', pollId, 'names')), this.namePayload(n, syllables, order++));
    }
    await batch.commit();
    const list = names.slice(0, 5).map((n) => normalizeName(n.name)).join(', ');
    void this.audit.recordPoll(pollId, 'names.added', `Added ${names.length} ${names.length === 1 ? 'name' : 'names'}: ${list}${names.length > 5 ? '…' : ''}`);
  }

  updateName(pollId: string, nameId: string, n: PollNameInput, syllables: readonly string[]): Promise<void> {
    const name = normalizeName(n.name);
    return updateDoc(doc(this.db, 'polls', pollId, 'names', nameId), {
      name,
      nameLower: nameKey(name),
      meaning: n.meaning?.trim() || null,
      origin: n.origin?.trim() || null,
      gender: n.gender,
      startsWithSyllable: startsWithSyllable(name, syllables),
      // Only the edit dialog sends these; an empty field goes back to the automatic spelling.
      ...('deva' in n ? { deva: n.deva?.trim() || null } : {}),
      ...('gujr' in n ? { gujr: n.gujr?.trim() || null } : {}),
    });
  }

  setNameActive(pollId: string, nameId: string, isActive: boolean): Promise<void> {
    return updateDoc(doc(this.db, 'polls', pollId, 'names', nameId), { isActive });
  }

  async deleteName(pollId: string, name: PollName): Promise<void> {
    await deleteDoc(doc(this.db, 'polls', pollId, 'names', name.id));
    void this.audit.recordPoll(pollId, 'names.deleted', `Deleted the name “${name.name}”`);
  }

  async reorderNames(pollId: string, orderedIds: readonly string[]): Promise<void> {
    const batch = new ChunkedBatch(this.db);
    orderedIds.forEach((id, i) => batch.update(doc(this.db, 'polls', pollId, 'names', id), { order: i }));
    await batch.commit();
  }

  /** Recomputes the syllable-match flag of every name (after the poll's syllables change). */
  async refreshNameMatches(pollId: string, syllables: readonly string[], batch: ChunkedBatch): Promise<void> {
    const names = await this.getNames(pollId);
    for (const n of names) {
      const match = startsWithSyllable(n.name, syllables);
      if (match !== n.startsWithSyllable) {
        batch.update(doc(this.db, 'polls', pollId, 'names', n.id), { startsWithSyllable: match });
      }
    }
  }

  // ---------- Cover photo (inline, Spark-safe) ----------

  cover$(pollId: string): Observable<string | null> {
    return docData$(doc(this.db, 'polls', pollId, 'media', 'cover')).pipe(
      map((d) => {
        const url = (d as { dataUrl?: unknown } | null)?.dataUrl;
        return typeof url === 'string' ? url : null;
      }),
    );
  }

  /** Saves the cover (a small data: URL) and flags it on the poll, in one batch. */
  async setCover(pollId: string, dataUrl: string | null): Promise<void> {
    const batch = writeBatch(this.db);
    const ref = doc(this.db, 'polls', pollId, 'media', 'cover');
    if (dataUrl) batch.set(ref, { dataUrl, updatedAt: serverTimestamp() });
    else batch.delete(ref);
    batch.update(doc(this.db, 'polls', pollId), { 'appearance.hasCover': !!dataUrl, updatedAt: serverTimestamp() });
    await batch.commit();
    void this.audit.recordPoll(pollId, 'poll.cover', dataUrl ? 'Updated the cover photo' : 'Removed the cover photo');
  }

  get currentUid(): string {
    return this.auth.user()?.uid ?? '';
  }
}
