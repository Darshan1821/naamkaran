import { inject, Injectable } from '@angular/core';
import { User } from 'firebase/auth';
import {
  addDoc,
  collection,
  collectionGroup,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  where,
} from 'firebase/firestore';
import { Observable } from 'rxjs';
import { startsWithSyllable } from '../data/jyotish.data';
import { FIRESTORE } from '../firebase/firebase';
import { Suggestion, SuggestionStatus } from '../models/poll.model';
import { suggestionConverter } from '../utils/firestore-converters';
import { ChunkedBatch, collectionData$ } from '../utils/firestore-rx';
import { nameKey, normalizeName } from '../utils/name-utils';
import { AuthService } from './auth.service';

export interface ApproveEdit {
  suggestion: Suggestion;
  name: string;
  meaning?: string;
  syllables: readonly string[];
}

@Injectable({ providedIn: 'root' })
export class SuggestionsService {
  private readonly db = inject(FIRESTORE);
  private readonly auth = inject(AuthService);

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
  async approve(edits: readonly ApproveEdit[]): Promise<void> {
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
  }

  async reject(suggestions: readonly Suggestion[], reason?: string): Promise<void> {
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
  }
}
