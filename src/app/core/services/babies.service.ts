import { inject, Injectable } from '@angular/core';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  increment,
  orderBy,
  query,
  serverTimestamp,
  Timestamp,
  where,
} from 'firebase/firestore';
import { Observable } from 'rxjs';
import { FIRESTORE } from '../firebase/firebase';
import { Baby, BabyInput, babyLabel } from '../models/baby.model';
import { Couple } from '../models/couple.model';
import { babyLimitMessage, LimitError, limitsOf } from '../models/limits.model';
import { babyConverter } from '../utils/firestore-converters';
import { ChunkedBatch, collectionData$, docData$ } from '../utils/firestore-rx';
import { AuditService } from './audit.service';
import { PollsService } from './polls.service';

function payload(input: BabyInput): Record<string, unknown> {
  return {
    nickname: input.nickname?.trim() || null,
    sex: input.sex,
    dob: Timestamp.fromDate(input.dob),
    tob: input.tob,
    placeOfBirth: input.placeOfBirth?.trim() || null,
    rashi: input.rashi,
    nakshatra: input.nakshatra,
    pada: input.pada ?? null,
    computedSyllables: input.computedSyllables,
    finalSyllables: input.finalSyllables,
    finalName: input.finalName?.trim() || null,
    status: input.status,
    photoUrl: input.photoUrl?.trim() || null,
  };
}

@Injectable({ providedIn: 'root' })
export class BabiesService {
  private readonly db = inject(FIRESTORE);
  private readonly polls = inject(PollsService);
  private readonly audit = inject(AuditService);

  babies$(coupleId: string): Observable<Baby[]> {
    return collectionData$(
      query(collection(this.db, 'couples', coupleId, 'babies').withConverter(babyConverter), orderBy('createdAt', 'asc')),
    );
  }

  baby$(coupleId: string, babyId: string): Observable<Baby | null> {
    return docData$(doc(this.db, 'couples', coupleId, 'babies', babyId).withConverter(babyConverter));
  }

  async create(coupleId: string, input: BabyInput): Promise<string> {
    // B17: friendly message before the rules refuse it.
    const couple = await getDoc(doc(this.db, 'couples', coupleId));
    if (couple.exists()) {
      const max = limitsOf(couple.data() as Pick<Couple, 'limits'>).maxBabies;
      if (Number(couple.data()['babyCount'] ?? 0) >= max) throw new LimitError(babyLimitMessage(max));
    }
    const ref = doc(collection(this.db, 'couples', coupleId, 'babies'));
    const batch = new ChunkedBatch(this.db);
    batch.set(ref, { ...payload(input), createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
    batch.update(doc(this.db, 'couples', coupleId), { babyCount: increment(1), updatedAt: serverTimestamp() });
    await batch.commit();
    void this.audit.record({ action: 'baby.created', summary: `Added ${babyLabel({ ...input })}`, coupleId, babyId: ref.id });
    return ref.id;
  }

  /**
   * Updates a baby. When `syncPolls` is true, the public snapshot on every linked poll is refreshed
   * (rashi/nakshatra labels, syllables, sex, DOB) and the names' syllable badges are recomputed.
   */
  async update(couple: Couple, babyId: string, input: BabyInput, syncPolls: boolean): Promise<void> {
    const batch = new ChunkedBatch(this.db);
    batch.update(doc(this.db, 'couples', couple.id, 'babies', babyId), { ...payload(input), updatedAt: serverTimestamp() });
    if (syncPolls) {
      const baby: Baby = { ...input, id: babyId, coupleId: couple.id, createdAt: null, updatedAt: null };
      const snapshot = this.polls.snapshotFromBaby(baby, couple);
      for (const p of await this.polls.pollsForBaby(couple.id, babyId)) {
        batch.update(doc(this.db, 'polls', p.id), { ...snapshot, updatedAt: serverTimestamp() });
        await this.polls.refreshNameMatches(p.id, input.finalSyllables, batch);
      }
    }
    await batch.commit();
    void this.audit.record({
      action: 'baby.updated',
      summary: `Updated ${babyLabel({ ...input })}${syncPolls ? ' and its linked polls' : ''}`,
      coupleId: couple.id,
      babyId,
    });
  }

  async linkedPollCount(coupleId: string, babyId: string): Promise<number> {
    const snap = await getDocs(
      query(collection(this.db, 'polls'), where('coupleId', '==', coupleId), where('babyId', '==', babyId)),
    );
    return snap.size;
  }

  async delete(coupleId: string, baby: Baby): Promise<void> {
    const batch = new ChunkedBatch(this.db);
    const polls = await this.polls.pollsForBaby(coupleId, baby.id);
    for (const p of polls) await this.polls.queueDeletePoll(batch, p.id);
    batch.delete(doc(this.db, 'couples', coupleId, 'babies', baby.id));
    await this.polls.queuePollCountDown(batch, coupleId, polls.length, { babyCount: increment(-1) });
    await batch.commit();
    void this.audit.record({ action: 'baby.deleted', summary: `Deleted ${babyLabel(baby)} and its polls`, coupleId });
  }
}
