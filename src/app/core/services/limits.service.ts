import { inject, Injectable } from '@angular/core';
import { collection, doc, getCountFromServer, getDoc, query, where, writeBatch } from 'firebase/firestore';
import { FIRESTORE } from '../firebase/firebase';
import { FamilyLimits, LimitError, limitsOf, nameLimitMessage } from '../models/limits.model';
import { AuditService } from './audit.service';

/** B17: checks the names-per-poll limit before adding names, and lets admins set limits and recount. */
@Injectable({ providedIn: 'root' })
export class LimitsService {
  private readonly db = inject(FIRESTORE);
  private readonly audit = inject(AuditService);

  /** The family's limits, read once (cheap; the couple doc is usually in the local cache). */
  async limitsFor(coupleId: string): Promise<FamilyLimits> {
    const snap = await getDoc(doc(this.db, 'couples', coupleId));
    return limitsOf(snap.exists() ? (snap.data() as { limits?: Partial<FamilyLimits> }) : null);
  }

  /**
   * Throws a LimitError when adding `adding` names would take the poll over its family's limit.
   * `current` is the poll's name count when the caller already has it.
   */
  async assertRoomForNames(pollId: string, adding: number, current?: number): Promise<void> {
    const pollSnap = await getDoc(doc(this.db, 'polls', pollId));
    const coupleId = pollSnap.exists() ? (pollSnap.data()['coupleId'] as string | undefined) : undefined;
    if (!coupleId) return;
    const { maxNames } = await this.limitsFor(coupleId);
    const count = current ?? (await getCountFromServer(collection(this.db, 'polls', pollId, 'names'))).data().count;
    if (count + adding > maxNames) throw new LimitError(nameLimitMessage(maxNames, count));
  }

  /** Admin: counts the family's babies and polls again and stores the counters. */
  async recount(coupleId: string): Promise<{ babies: number; polls: number }> {
    const [babies, polls] = await Promise.all([
      getCountFromServer(collection(this.db, 'couples', coupleId, 'babies')),
      getCountFromServer(query(collection(this.db, 'polls'), where('coupleId', '==', coupleId))),
    ]);
    const counts = { babies: babies.data().count, polls: polls.data().count };
    const batch = writeBatch(this.db);
    batch.update(doc(this.db, 'couples', coupleId), { babyCount: counts.babies, pollCount: counts.polls });
    await batch.commit();
    return counts;
  }

  /** Admin: overrides (null = back to the default). */
  async setLimits(coupleId: string, limits: Partial<Record<keyof FamilyLimits, number | null>>): Promise<void> {
    const clean: Partial<FamilyLimits> = {};
    for (const [k, v] of Object.entries(limits) as [keyof FamilyLimits, number | null][]) if (v != null) clean[k] = v;
    const batch = writeBatch(this.db);
    batch.update(doc(this.db, 'couples', coupleId), { limits: clean });
    await batch.commit();
    const summary = Object.entries(clean).map(([k, v]) => `${k} ${v}`).join(', ') || 'defaults';
    void this.audit.record({ action: 'couple.limits', summary: `Limits set: ${summary}`, coupleId });
  }
}
