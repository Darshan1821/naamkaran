import { inject, Injectable } from '@angular/core';
import { addDoc, collection, deleteDoc, doc, limit, orderBy, query, serverTimestamp, updateDoc } from 'firebase/firestore';
import { Observable } from 'rxjs';
import { FIRESTORE } from '../firebase/firebase';
import { Feedback, FEEDBACK_MAX, FeedbackContext, FeedbackStatus, FeedbackType } from '../models/feedback.model';
import { feedbackConverter } from '../utils/firestore-converters';
import { collectionData$ } from '../utils/firestore-rx';
import { AuthService } from './auth.service';

export interface FeedbackInput {
  type: FeedbackType;
  message: string;
  context: FeedbackContext;
  coupleId?: string | null;
}

/** Feedback, ideas and bug reports from signed-in Google accounts; read in the admin inbox. */
@Injectable({ providedIn: 'root' })
export class FeedbackService {
  private readonly db = inject(FIRESTORE);
  private readonly auth = inject(AuthService);

  async submit(input: FeedbackInput): Promise<void> {
    const user = this.auth.user();
    if (!user) throw new Error('Please sign in with Google to send feedback.');
    await addDoc(collection(this.db, 'feedback'), {
      type: input.type,
      message: input.message.trim().slice(0, FEEDBACK_MAX),
      // The page they were on (no query string or hash), to help reproduce bugs.
      page: location.pathname.slice(0, 200),
      context: input.context,
      ...(input.coupleId ? { coupleId: input.coupleId } : {}),
      uid: user.uid,
      email: (user.email ?? '').toLowerCase(),
      name: (user.displayName ?? '').slice(0, 80),
      userAgent: navigator.userAgent.slice(0, 300),
      status: 'new',
      createdAt: serverTimestamp(),
    });
  }

  /** Admin inbox, newest first. */
  all$(): Observable<Feedback[]> {
    return collectionData$(
      query(collection(this.db, 'feedback').withConverter(feedbackConverter), orderBy('createdAt', 'desc'), limit(300)),
    );
  }

  setStatus(id: string, status: FeedbackStatus): Promise<void> {
    return updateDoc(doc(this.db, 'feedback', id), { status, updatedAt: serverTimestamp() });
  }

  remove(id: string): Promise<void> {
    return deleteDoc(doc(this.db, 'feedback', id));
  }
}
