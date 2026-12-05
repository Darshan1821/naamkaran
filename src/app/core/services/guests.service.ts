import { inject, Injectable } from '@angular/core';
import { collection, deleteDoc, doc, getDocs, query, serverTimestamp, setDoc, updateDoc, where, writeBatch } from 'firebase/firestore';
import { Observable } from 'rxjs';
import { FIRESTORE } from '../firebase/firebase';
import { Guest, guestKey, GuestStatus } from '../models/guest.model';
import { Relation } from '../models/relation.model';
import { guestConverter } from '../utils/firestore-converters';
import { collectionData$, docData$ } from '../utils/firestore-rx';
import { AuditService } from './audit.service';

/** Firestore batches hold 500 writes; the guest list is added in chunks below that. */
const CHUNK = 400;

/** The family's guest list for invite-only polls. */
@Injectable({ providedIn: 'root' })
export class GuestsService {
  private readonly db = inject(FIRESTORE);
  private readonly audit = inject(AuditService);

  private col(coupleId: string) {
    return collection(this.db, 'couples', coupleId, 'guests').withConverter(guestConverter);
  }

  /** Everyone on the list (family only). */
  all$(coupleId: string): Observable<Guest[]> {
    return collectionData$(this.col(coupleId));
  }

  /** Requests waiting for the family. */
  requests$(coupleId: string): Observable<Guest[]> {
    return collectionData$(query(this.col(coupleId), where('status', '==', 'requested')));
  }

  /** The signed-in person's own entry (null if they're not on the list). */
  mine$(coupleId: string, email: string): Observable<Guest | null> {
    return docData$(doc(this.col(coupleId), guestKey(email)));
  }

  /** Family: approve a list of emails (new ones are added, existing ones approved). Returns how many were new. */
  async addApproved(coupleId: string, entries: readonly { email: string; name?: string; relation?: Relation | null }[]): Promise<number> {
    const existing = new Set((await getDocs(this.col(coupleId))).docs.map((d) => d.id));
    const seen = new Set<string>();
    let added = 0;
    const list = entries.filter((e) => {
      const k = guestKey(e.email);
      if (!k || seen.has(k)) return false;
      seen.add(k);
      return true;
    });
    for (let i = 0; i < list.length; i += CHUNK) {
      const b = writeBatch(this.db);
      for (const e of list.slice(i, i + CHUNK)) {
        const k = guestKey(e.email);
        const ref = doc(this.db, 'couples', coupleId, 'guests', k);
        if (existing.has(k)) {
          b.update(ref, { status: 'approved', updatedAt: serverTimestamp() });
        } else {
          added++;
          b.set(ref, {
            email: k,
            name: (e.name ?? '').trim().slice(0, 60),
            ...(e.relation ? { relation: e.relation } : {}),
            status: 'approved',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      }
      await b.commit();
    }
    void this.audit.record({ action: 'guests.added', summary: `Added ${list.length} ${list.length === 1 ? 'person' : 'people'} to the guest list`, coupleId });
    return added;
  }

  /** Family: approve or decline a request (or change someone's status). */
  async setStatus(coupleId: string, g: Guest, status: GuestStatus): Promise<void> {
    await updateDoc(doc(this.db, 'couples', coupleId, 'guests', g.email), { status, updatedAt: serverTimestamp() });
    const who = g.name || g.email;
    void this.audit.record({
      action: `guests.${status}`,
      summary: status === 'approved' ? `Let ${who} vote` : status === 'declined' ? `Declined ${who}` : `Moved ${who} back to requests`,
      coupleId,
    });
  }

  async remove(coupleId: string, g: Guest): Promise<void> {
    await deleteDoc(doc(this.db, 'couples', coupleId, 'guests', g.email));
    void this.audit.record({ action: 'guests.removed', summary: `Removed ${g.name || g.email} from the guest list`, coupleId });
  }

  /** A guest asks to join from an invite-only poll. */
  async request(coupleId: string, pollId: string, uid: string, email: string, name: string, relation: Relation | null): Promise<void> {
    const k = guestKey(email);
    await setDoc(doc(this.db, 'couples', coupleId, 'guests', k), {
      email: k,
      name: name.trim().slice(0, 60),
      ...(relation ? { relation } : {}),
      status: 'requested',
      uid,
      pollId,
      createdAt: serverTimestamp(),
    });
  }
}
