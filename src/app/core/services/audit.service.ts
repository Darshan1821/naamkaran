import { inject, Injectable } from '@angular/core';
import { addDoc, collection, doc, getDoc, limit, orderBy, query, serverTimestamp, where } from 'firebase/firestore';
import { Observable } from 'rxjs';
import { FIRESTORE } from '../firebase/firebase';
import { AuditEntry } from '../models/family.model';
import { auditConverter } from '../utils/firestore-converters';
import { collectionData$ } from '../utils/firestore-rx';
import { AuthService } from './auth.service';

export interface AuditInput {
  action: string;
  summary: string;
  coupleId: string;
  pollId?: string;
  babyId?: string;
}

/**
 * Append-only audit trail (auditLog collection). Writes are best-effort and never throw:
 * the change itself has already succeeded, and the rules reject forged entries.
 */
@Injectable({ providedIn: 'root' })
export class AuditService {
  private readonly db = inject(FIRESTORE);
  private readonly auth = inject(AuthService);

  async record(entry: AuditInput): Promise<void> {
    const user = this.auth.user();
    if (!user || !entry.coupleId) return;
    try {
      await addDoc(collection(this.db, 'auditLog'), {
        action: entry.action,
        summary: entry.summary.slice(0, 300),
        coupleId: entry.coupleId,
        pollId: entry.pollId,
        babyId: entry.babyId,
        actorUid: user.uid,
        actorEmail: (user.email ?? '').toLowerCase(),
        actorRole: this.auth.isPasswordUser() ? 'admin' : 'owner',
        createdAt: serverTimestamp(),
      });
    } catch (err) {
      console.warn('Audit log write failed', err);
    }
  }

  /** Records an entry for a poll, looking up its couple. */
  async recordPoll(pollId: string, action: string, summary: string): Promise<void> {
    try {
      const snap = await getDoc(doc(this.db, 'polls', pollId));
      const coupleId = snap.get('coupleId');
      if (typeof coupleId === 'string') await this.record({ action, summary, coupleId, pollId });
    } catch (err) {
      console.warn('Audit log write failed', err);
    }
  }

  forCouple$(coupleId: string, max = 50): Observable<AuditEntry[]> {
    return collectionData$(
      query(
        collection(this.db, 'auditLog').withConverter(auditConverter),
        where('coupleId', '==', coupleId),
        orderBy('createdAt', 'desc'),
        limit(max),
      ),
    );
  }
}
