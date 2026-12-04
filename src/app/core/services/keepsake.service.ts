import { inject, Injectable } from '@angular/core';
import { collection, deleteDoc, deleteField, doc, getDoc, getDocsFromServer, query, serverTimestamp, setDoc, updateDoc, where } from 'firebase/firestore';
import { map, Observable } from 'rxjs';
import { FIRESTORE } from '../firebase/firebase';
import { Blessing, BlessingInput, BlessingStatus, BLESSER_NAME_MAX, BLESSING_MAX, Guess } from '../models/keepsake.model';
import { BlessingsMode, PollName } from '../models/poll.model';
import { isPermissionDenied } from '../utils/error-messages';
import { blessingConverter, guessConverter } from '../utils/firestore-converters';
import { collectionData$, docData$ } from '../utils/firestore-rx';

/** "Guess the name" predictions and the blessings wall of a poll. */
@Injectable({ providedIn: 'root' })
export class KeepsakeService {
  private readonly db = inject(FIRESTORE);

  // ---------- Guess the name ----------

  /** The signed-in voter's own guess (null when they haven't guessed). */
  myGuess$(pollId: string, uid: string): Observable<Guess | null> {
    return docData$(doc(this.db, 'polls', pollId, 'guesses', uid).withConverter(guessConverter));
  }

  /** One-off read of the voter's own guess (reveal page). Null when missing or not readable. */
  async myGuess(pollId: string, uid: string): Promise<Guess | null> {
    try {
      const snap = await getDoc(doc(this.db, 'polls', pollId, 'guesses', uid).withConverter(guessConverter));
      return snap.exists() ? snap.data() : null;
    } catch (err) {
      if (isPermissionDenied(err)) return null;
      throw err;
    }
  }

  /** Family: every guess of a poll. */
  guesses$(pollId: string): Observable<Guess[]> {
    return collectionData$(collection(this.db, 'polls', pollId, 'guesses').withConverter(guessConverter));
  }

  /** Creates or changes the voter's guess. */
  async saveGuess(pollId: string, uid: string, name: PollName, displayName: string, existing: boolean): Promise<void> {
    const ref = doc(this.db, 'polls', pollId, 'guesses', uid);
    const shownAs = displayName.trim().slice(0, BLESSER_NAME_MAX) || 'A guest';
    if (existing) {
      await updateDoc(ref, { nameId: name.id, name: name.name, displayName: shownAs, updatedAt: serverTimestamp() });
    } else {
      await setDoc(ref, { nameId: name.id, name: name.name, displayName: shownAs, createdAt: serverTimestamp() });
    }
  }

  async removeGuess(pollId: string, uid: string): Promise<void> {
    await deleteDoc(doc(this.db, 'polls', pollId, 'guesses', uid));
  }

  // ---------- Blessings ----------

  /** Public: the wishes the family shows, newest first. */
  approvedBlessings$(pollId: string): Observable<Blessing[]> {
    // Sorted here: equality + order on another field would need a composite index.
    return collectionData$(
      query(collection(this.db, 'polls', pollId, 'blessings').withConverter(blessingConverter), where('status', '==', 'approved')),
    ).pipe(map(newestFirst));
  }

  /** Family: every wish, any status. */
  allBlessings$(pollId: string): Observable<Blessing[]> {
    return collectionData$(collection(this.db, 'polls', pollId, 'blessings').withConverter(blessingConverter)).pipe(map(newestFirst));
  }

  myBlessing$(pollId: string, uid: string): Observable<Blessing | null> {
    return docData$(doc(this.db, 'polls', pollId, 'blessings', uid).withConverter(blessingConverter));
  }

  /** Writes (or rewrites) the guest's wish. In 'review' mode it waits for the family's approval. */
  async saveBlessing(pollId: string, uid: string, input: BlessingInput, mode: BlessingsMode, existing: boolean): Promise<void> {
    const ref = doc(this.db, 'polls', pollId, 'blessings', uid);
    const body = {
      name: input.name.trim().slice(0, BLESSER_NAME_MAX),
      text: input.text.trim().slice(0, BLESSING_MAX),
      status: mode === 'open' ? 'approved' : 'pending',
    };
    if (existing) {
      await updateDoc(ref, { ...body, relation: input.relation ?? deleteField(), updatedAt: serverTimestamp() });
    } else {
      await setDoc(ref, { ...body, ...(input.relation ? { relation: input.relation } : {}), createdAt: serverTimestamp() });
    }
  }

  async removeBlessing(pollId: string, uid: string): Promise<void> {
    await deleteDoc(doc(this.db, 'polls', pollId, 'blessings', uid));
  }

  /** Family: show, hide or send back to waiting. A hidden wish is unpinned. */
  async setBlessingStatus(pollId: string, uid: string, status: BlessingStatus): Promise<void> {
    await updateDoc(doc(this.db, 'polls', pollId, 'blessings', uid), {
      status,
      ...(status === 'approved' ? {} : { featured: false }),
      reviewedAt: serverTimestamp(),
    });
  }

  /** Family: pin a wish to the naming certificate (pinning also shows it). */
  async setFeatured(pollId: string, uid: string, featured: boolean): Promise<void> {
    await updateDoc(doc(this.db, 'polls', pollId, 'blessings', uid), {
      featured,
      ...(featured ? { status: 'approved' } : {}),
      reviewedAt: serverTimestamp(),
    });
  }

  /** Server read of all guesses, used for the reveal's tally. */
  async guessesFromServer(pollId: string): Promise<Guess[]> {
    const snap = await getDocsFromServer(collection(this.db, 'polls', pollId, 'guesses').withConverter(guessConverter));
    return snap.docs.map((d) => d.data());
  }
}

function newestFirst(list: Blessing[]): Blessing[] {
  return [...list].sort((a, b) => (b.createdAt?.getTime() ?? Date.now()) - (a.createdAt?.getTime() ?? Date.now()));
}
