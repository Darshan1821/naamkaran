import { inject, Injectable } from '@angular/core';
import { collection, deleteDoc, doc, limit, orderBy, query, serverTimestamp, updateDoc } from 'firebase/firestore';
import { Observable } from 'rxjs';
import { FIRESTORE } from '../firebase/firebase';
import { AppNotification, NotificationType } from '../models/family.model';
import { notificationConverter } from '../utils/firestore-converters';
import { ChunkedBatch, collectionData$ } from '../utils/firestore-rx';
import { AuthService } from './auth.service';

export interface NotificationInput {
  type: NotificationType;
  title: string;
  body: string;
  /** In-app path, e.g. /family/overview */
  link: string;
  coupleId?: string;
}

/** In-app notification centre (notifications/{uid}/items). Works on the Spark plan: the sender's client writes them. */
@Injectable({ providedIn: 'root' })
export class NotificationsService {
  private readonly db = inject(FIRESTORE);
  private readonly auth = inject(AuthService);

  items$(uid: string, max = 30): Observable<AppNotification[]> {
    return collectionData$(
      query(
        collection(this.db, 'notifications', uid, 'items').withConverter(notificationConverter),
        orderBy('createdAt', 'desc'),
        limit(max),
      ),
    );
  }

  /** Payload for a notification; add it to a batch with `queue` or send it with `send`. */
  private payload(n: NotificationInput): Record<string, unknown> {
    const u = this.auth.user();
    return {
      type: n.type,
      title: n.title.slice(0, 120),
      body: n.body.slice(0, 500),
      link: n.link,
      coupleId: n.coupleId,
      actorUid: u?.uid ?? '',
      actorName: (u?.displayName || u?.email || 'Naamkaran team').slice(0, 80),
      read: false,
      createdAt: serverTimestamp(),
    };
  }

  queue(batch: ChunkedBatch, toUids: readonly string[], n: NotificationInput): void {
    const me = this.auth.user()?.uid;
    for (const uid of new Set(toUids)) {
      if (uid && uid !== me) batch.set(doc(collection(this.db, 'notifications', uid, 'items')), this.payload(n));
    }
  }

  /** Best-effort send (never throws). */
  async send(toUids: readonly string[], n: NotificationInput): Promise<void> {
    if (!toUids.some((uid) => uid && uid !== this.auth.user()?.uid)) return;
    try {
      const batch = new ChunkedBatch(this.db);
      this.queue(batch, toUids, n);
      await batch.commit();
    } catch (err) {
      console.warn('Notification send failed', err);
    }
  }

  markRead(uid: string, id: string): Promise<void> {
    return updateDoc(doc(this.db, 'notifications', uid, 'items', id), { read: true });
  }

  async markAllRead(uid: string, ids: readonly string[]): Promise<void> {
    const batch = new ChunkedBatch(this.db);
    ids.forEach((id) => batch.update(doc(this.db, 'notifications', uid, 'items', id), { read: true }));
    await batch.commit();
  }

  remove(uid: string, id: string): Promise<void> {
    return deleteDoc(doc(this.db, 'notifications', uid, 'items', id));
  }
}
