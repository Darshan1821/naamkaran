import { inject, Injectable } from '@angular/core';
import {
  addDoc,
  collection,
  doc,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
  where,
} from 'firebase/firestore';
import { Observable } from 'rxjs';
import { FIRESTORE } from '../firebase/firebase';
import { Couple, coupleDisplayName, CoupleInput } from '../models/couple.model';
import { coupleConverter } from '../utils/firestore-converters';
import { ChunkedBatch, collectionData$, docData$ } from '../utils/firestore-rx';
import { AuthService } from './auth.service';
import { PollsService } from './polls.service';

function clean(input: CoupleInput): Record<string, unknown> {
  return {
    partner1Name: input.partner1Name.trim(),
    partner2Name: input.partner2Name.trim(),
    familyName: input.familyName?.trim() || null,
    email: input.email?.trim().toLowerCase() || null,
    phone: input.phone?.trim() || null,
    city: input.city?.trim() || null,
    notes: input.notes?.trim() || null,
    coverColor: input.coverColor,
  };
}

@Injectable({ providedIn: 'root' })
export class CouplesService {
  private readonly db = inject(FIRESTORE);
  private readonly auth = inject(AuthService);
  private readonly polls = inject(PollsService);

  private get col() {
    return collection(this.db, 'couples').withConverter(coupleConverter);
  }

  couples$(): Observable<Couple[]> {
    return collectionData$(query(this.col, orderBy('createdAt', 'desc')));
  }

  couple$(id: string): Observable<Couple | null> {
    return docData$(doc(this.db, 'couples', id).withConverter(coupleConverter));
  }

  async create(input: CoupleInput): Promise<string> {
    const ref = await addDoc(collection(this.db, 'couples'), {
      ...clean(input),
      babyCount: 0,
      createdBy: this.auth.user()?.uid ?? '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  }

  /** Updates the couple and keeps the public display name on its polls in sync. */
  async update(id: string, input: CoupleInput): Promise<void> {
    const batch = new ChunkedBatch(this.db);
    batch.update(doc(this.db, 'couples', id), { ...clean(input), updatedAt: serverTimestamp() });
    const polls = await getDocs(query(collection(this.db, 'polls'), where('coupleId', '==', id)));
    const display = coupleDisplayName(input);
    polls.docs.forEach((p) => batch.update(p.ref, { coupleDisplayName: display, updatedAt: serverTimestamp() }));
    await batch.commit();
  }

  async pollCount(id: string): Promise<number> {
    const snap = await getDocs(query(collection(this.db, 'polls'), where('coupleId', '==', id)));
    return snap.size;
  }

  /** Cascading delete: babies → polls → names/votes/ballots/suggestions/reveal → couple. */
  async delete(id: string): Promise<void> {
    const batch = new ChunkedBatch(this.db);
    const polls = await getDocs(query(collection(this.db, 'polls'), where('coupleId', '==', id)));
    for (const p of polls.docs) await this.polls.queueDeletePoll(batch, p.id);
    const babies = await getDocs(collection(this.db, 'couples', id, 'babies'));
    babies.docs.forEach((b) => batch.delete(b.ref));
    batch.delete(doc(this.db, 'couples', id));
    await batch.commit();
  }
}
