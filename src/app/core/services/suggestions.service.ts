import { inject, Injectable } from '@angular/core';
import { User } from 'firebase/auth';
import {
  addDoc,
  collection,
  collectionGroup,
  doc,
  getDocFromServer,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  where,
} from 'firebase/firestore';
import { map, Observable } from 'rxjs';
import { startsWithSyllable } from '../data/jyotish.data';
import { FIRESTORE } from '../firebase/firebase';
import { Suggestion, SuggestionStatus } from '../models/poll.model';
import { suggestionConverter } from '../utils/firestore-converters';
import { ChunkedBatch, collectionData$, mergePerPoll } from '../utils/firestore-rx';
import { nameKey, normalizeName } from '../utils/name-utils';
import { AuditService } from './audit.service';
import { AuthService } from './auth.service';
import { LimitsService } from './limits.service';

export interface ApproveEdit {
  suggestion: Suggestion;
  name: string;
  meaning?: string;
  syllables: readonly string[];
}

@Injectable({ providedIn: 'root' })
export class SuggestionsService {
  private readonly limits = inject(LimitsService);
  private readonly db = inject(FIRESTORE);
  private readonly auth = inject(AuthService);
  private readonly audit = inject(AuditService);

  /** Admin: suggestions across all polls with a given status (collection-group). */
  byStatus$(status: SuggestionStatus): Observable<Suggestion[]> {
    return collectionData$(
      query(
        collectionGroup(this.db, 'suggestions').withConverter(suggestionConverter),
        where('status', '==', status),
        orderBy('createdAt', 'desc'),
      ),
    );
  }

  /** Admin: lower-cased existing names per poll (collection-group), for duplicate warnings. */
  nameKeysByPoll$(): Observable<Map<string, Set<string>>> {
    return new Observable((sub) =>
      onSnapshot(
        collectionGroup(this.db, 'names'),
        (snap) => {
          const map = new Map<string, Set<string>>();
          for (const d of snap.docs) {
            const pollId = d.ref.parent.parent?.id ?? '';
            const key = d.get('nameLower');
            if (typeof key !== 'string') continue;
            if (!map.has(pollId)) map.set(pollId, new Set());
            map.get(pollId)?.add(key);
          }
          sub.next(map);
        },
        (err) => sub.error(err),
      ),
    );
  }

  /** Couple portal: suggestions with a status across the given polls. */
  forPolls$(pollIds: readonly string[], status: SuggestionStatus): Observable<Suggestion[]> {
    return mergePerPoll(pollIds, (id) => this.forPoll$(id)).pipe(
      map((list) =>
        list
          .filter((s) => s.status === status)
          .sort((a, b) => (b.createdAt?.getTime() ?? Date.now()) - (a.createdAt?.getTime() ?? Date.now())),
      ),
    );
  }

  /** Couple portal: lower-cased existing names per poll, for duplicate warnings. */
  nameKeysForPolls$(pollIds: readonly string[]): Observable<Map<string, Set<string>>> {
    return mergePerPoll(pollIds, (pollId) =>
      collectionData$(collection(this.db, 'polls', pollId, 'names')).pipe(
        map((docs) => docs.map((d) => ({ pollId, key: (d as { nameLower?: unknown }).nameLower }))),
      ),
    ).pipe(
      map((rows) => {
        const out = new Map<string, Set<string>>();
        for (const r of rows) {
          if (typeof r.key !== 'string') continue;
          if (!out.has(r.pollId)) out.set(r.pollId, new Set());
          out.get(r.pollId)?.add(r.key);
        }
        return out;
      }),
    );
  }

  /** Still pending on the server (another parent's device may have just handled it). */
  async stillPending(s: Suggestion): Promise<boolean> {
    try {
      const snap = await getDocFromServer(doc(this.db, 'polls', s.pollId, 'suggestions', s.id));
      return snap.exists() && snap.get('status') === 'pending';
    } catch {
      return false;
    }
  }

  /** Admin: all suggestions of one poll. */
  forPoll$(pollId: string): Observable<Suggestion[]> {
    return collectionData$(
      query(collection(this.db, 'polls', pollId, 'suggestions').withConverter(suggestionConverter), orderBy('createdAt', 'desc')),
    );
  }

  /** Poller: their own suggestions for a poll. */
  mine$(pollId: string, uid: string): Observable<Suggestion[]> {
    return collectionData$(
      query(
        collection(this.db, 'polls', pollId, 'suggestions').withConverter(suggestionConverter),
        where('suggestedByUid', '==', uid),
      ),
    );
  }

  async create(pollId: string, user: User, input: { name: string; meaning?: string; note?: string }): Promise<void> {
    const name = normalizeName(input.name);
    const data: Record<string, unknown> = {
      name,
      nameLower: name.toLowerCase(),
      suggestedByUid: user.uid,
      suggestedByEmail: (user.email ?? '').toLowerCase(),
      suggestedByName: user.displayName ?? '',
      status: 'pending',
      createdAt: serverTimestamp(),
    };
    if (input.meaning?.trim()) data['meaning'] = input.meaning.trim();
    if (input.note?.trim()) data['note'] = input.note.trim();
    await addDoc(collection(this.db, 'polls', pollId, 'suggestions'), data);
  }

  /** Approves suggestions: creates a `names` doc for each and marks the suggestion approved, in one batch. */
  async approve(edits: readonly ApproveEdit[], auto = false): Promise<void> {
    const perPoll = new Map<string, number>();
    for (const e of edits) perPoll.set(e.suggestion.pollId, (perPoll.get(e.suggestion.pollId) ?? 0) + 1);
    for (const [pollId, n] of perPoll) await this.limits.assertRoomForNames(pollId, n);
    const batch = new ChunkedBatch(this.db);
    const reviewer = this.auth.user()?.email ?? this.auth.user()?.uid ?? 'admin';
    let order = Date.now();
    for (const e of edits) {
      const name = normalizeName(e.name);
      const pollId = e.suggestion.pollId;
      batch.set(doc(collection(this.db, 'polls', pollId, 'names')), {
        name,
        nameLower: nameKey(name),
        meaning: e.meaning?.trim() || null,
        origin: null,
        gender: 'unisex',
        startsWithSyllable: startsWithSyllable(name, e.syllables),
        source: 'suggestion',
        suggestedByEmail: e.suggestion.suggestedByEmail,
        order: order++,
        isActive: true,
        createdAt: serverTimestamp(),
      });
      batch.update(doc(this.db, 'polls', pollId, 'suggestions', e.suggestion.id), {
        status: 'approved',
        name,
        nameLower: nameKey(name),
        meaning: e.meaning?.trim() || null,
        reviewedBy: reviewer,
        reviewedAt: serverTimestamp(),
      });
    }
    await batch.commit();
    this.auditByPoll(
      edits.map((e) => ({ pollId: e.suggestion.pollId, name: normalizeName(e.name) })),
      'suggestion.approved',
      auto ? 'Automatically added' : 'Approved',
    );
  }

  private auditByPoll(items: readonly { pollId: string; name: string }[], action: string, verb: string): void {
    const byPoll = new Map<string, string[]>();
    for (const i of items) byPoll.set(i.pollId, [...(byPoll.get(i.pollId) ?? []), i.name]);
    for (const [pollId, names] of byPoll) {
      void this.audit.recordPoll(pollId, action, `${verb} suggestion${names.length === 1 ? '' : 's'}: ${names.join(', ')}`);
    }
  }

  async reject(suggestions: readonly Suggestion[], reason?: string, auto = false): Promise<void> {
    const batch = new ChunkedBatch(this.db);
    const reviewer = this.auth.user()?.email ?? this.auth.user()?.uid ?? 'admin';
    for (const s of suggestions) {
      batch.update(doc(this.db, 'polls', s.pollId, 'suggestions', s.id), {
        status: 'rejected',
        rejectReason: reason?.trim() || null,
        reviewedBy: reviewer,
        reviewedAt: serverTimestamp(),
      });
    }
    await batch.commit();
    this.auditByPoll(
      suggestions.map((s) => ({ pollId: s.pollId, name: s.name })),
      'suggestion.rejected',
      auto ? 'Automatically declined' : 'Rejected',
    );
  }
}
