import { inject, Injectable } from '@angular/core';
import { collection, doc, getDocs, serverTimestamp, Timestamp, updateDoc } from 'firebase/firestore';
import { Observable } from 'rxjs';
import { FIRESTORE } from '../firebase/firebase';
import { Poll, SHORTLIST_MAX, SHORTLIST_MIN, Vote } from '../models/poll.model';
import { voteConverter } from '../utils/firestore-converters';
import { ChunkedBatch, collectionData$ } from '../utils/firestore-rx';
import { AuditService } from './audit.service';

export interface FinalRoundInput {
  /** 2–5 name ids. */
  shortlist: string[];
  /** Picks per voter in the final round. */
  maxSelections: number;
  closesAt: Date | null;
}

/** B2: two-round polls. Round 1 votes move to an archive; the final round reuses votes/ and ballots/. */
@Injectable({ providedIn: 'root' })
export class RoundsService {
  private readonly db = inject(FIRESTORE);
  private readonly audit = inject(AuditService);

  /** Family: round 1 votes (with who voted) once the final round has started. */
  round1Votes$(pollId: string): Observable<Vote[]> {
    return collectionData$(collection(this.db, 'polls', pollId, 'round1Votes').withConverter(voteConverter));
  }

  /**
   * Starts the final round, in three steps so an interrupted start can simply be run again:
   * 1. close the poll and save the shortlist and a round 1 summary (`started: false`);
   * 2. move every vote and ballot to round1Votes / round1Ballots and clear the "who voted" list;
   * 3. open the poll on the shortlist (`started: true`).
   * `round1` is round 1's votes as the family sees them (only used the first time, for the summary).
   */
  async startFinalRound(poll: Poll, input: FinalRoundInput, round1: readonly Vote[]): Promise<void> {
    const shortlist = [...new Set(input.shortlist)];
    if (shortlist.length < SHORTLIST_MIN || shortlist.length > SHORTLIST_MAX) {
      throw new Error(`Pick ${SHORTLIST_MIN} to ${SHORTLIST_MAX} names for the final round.`);
    }
    if (poll.finalRound?.started) throw new Error('The final round has already started.');
    const maxSelections = Math.min(Math.max(1, Math.round(input.maxSelections)), shortlist.length);
    const pollRef = doc(this.db, 'polls', poll.id);

    if (!poll.finalRound) {
      const tally: Record<string, number> = {};
      if (poll.resultsVisibility !== 'admin-only') {
        for (const id of shortlist) tally[id] = round1.filter((v) => v.nameIds.includes(id)).length;
      }
      await updateDoc(pollRef, {
        status: 'closed',
        finalRound: {
          shortlist,
          started: false,
          round1Voters: round1.length,
          round1Min: poll.minSelections,
          round1Max: poll.maxSelections,
          round1Tally: tally,
        },
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(pollRef, { status: 'closed', 'finalRound.shortlist': shortlist, updatedAt: serverTimestamp() });
    }

    const batch = new ChunkedBatch(this.db);
    for (const [from, to] of [
      ['votes', 'round1Votes'],
      ['ballots', 'round1Ballots'],
    ] as const) {
      const snap = await getDocs(collection(this.db, 'polls', poll.id, from));
      for (const d of snap.docs) {
        batch.set(doc(this.db, 'polls', poll.id, to, d.id), d.data());
        batch.delete(d.ref);
      }
    }
    const listed = await getDocs(collection(this.db, 'polls', poll.id, 'voters'));
    for (const d of listed.docs) batch.delete(d.ref);
    await batch.commit();

    await updateDoc(pollRef, {
      'finalRound.started': true,
      status: 'open',
      opensAt: null,
      closesAt: input.closesAt ? Timestamp.fromDate(input.closesAt) : null,
      minSelections: 1,
      maxSelections,
      allowSuggestions: false,
      updatedAt: serverTimestamp(),
    });
    void this.audit.recordPoll(poll.id, 'poll.finalRound', `Started a final round on ${shortlist.length} names`);
  }
}
