import { inject, Injectable } from '@angular/core';
import { addDoc, collection, deleteDoc, deleteField, doc, query, serverTimestamp, setDoc, updateDoc, where } from 'firebase/firestore';
import { map, Observable } from 'rxjs';
import { FIRESTORE } from '../firebase/firebase';
import { Relation } from '../models/relation.model';
import { COMMENT_MAX, COMMENTER_NAME_MAX, CommentStatus, NameComment, NameReactions, ReactionKey } from '../models/talk.model';
import { commentConverter, reactionsConverter } from '../utils/firestore-converters';
import { collectionData$ } from '../utils/firestore-rx';
import { AuditService } from './audit.service';

/** B5: reactions and short comments on a poll's names (people who voted, and the family). */
@Injectable({ providedIn: 'root' })
export class TalkService {
  private readonly db = inject(FIRESTORE);
  private readonly audit = inject(AuditService);

  reactions$(pollId: string): Observable<NameReactions[]> {
    return collectionData$(collection(this.db, 'polls', pollId, 'reactions').withConverter(reactionsConverter));
  }

  /** Sets (or, with null, clears) the person's reaction to one name. */
  async react(pollId: string, uid: string, nameId: string, key: ReactionKey | null): Promise<void> {
    await setDoc(
      doc(this.db, 'polls', pollId, 'reactions', uid),
      { picks: { [nameId]: key ?? deleteField() }, updatedAt: serverTimestamp() },
      { merge: true },
    );
  }

  /** Guests see visible comments; the family (all = true) sees hidden ones too. Oldest first. */
  comments$(pollId: string, all: boolean): Observable<NameComment[]> {
    const col = collection(this.db, 'polls', pollId, 'comments').withConverter(commentConverter);
    return collectionData$(all ? col : query(col, where('status', '==', 'visible'))).pipe(
      map((list) => [...list].sort((a, b) => (a.createdAt?.getTime() ?? Date.now()) - (b.createdAt?.getTime() ?? Date.now()))),
    );
  }

  async addComment(pollId: string, uid: string, nameId: string, text: string, name: string, relation: Relation | null): Promise<void> {
    await addDoc(collection(this.db, 'polls', pollId, 'comments'), {
      nameId,
      text: text.trim().slice(0, COMMENT_MAX),
      uid,
      name: name.trim().slice(0, COMMENTER_NAME_MAX) || 'A guest',
      ...(relation ? { relation } : {}),
      status: 'visible',
      createdAt: serverTimestamp(),
    });
  }

  /** The author deletes their own comment, or the family deletes any. */
  async removeComment(pollId: string, c: NameComment, byFamily: boolean): Promise<void> {
    await deleteDoc(doc(this.db, 'polls', pollId, 'comments', c.id));
    if (byFamily) void this.audit.recordPoll(pollId, 'comment.deleted', `Deleted ${c.name}'s comment`);
  }

  /** Family: hide or show a comment. */
  async setCommentStatus(pollId: string, c: NameComment, status: CommentStatus): Promise<void> {
    await updateDoc(doc(this.db, 'polls', pollId, 'comments', c.id), { status, reviewedAt: serverTimestamp() });
    void this.audit.recordPoll(pollId, status === 'hidden' ? 'comment.hidden' : 'comment.shown', `${status === 'hidden' ? 'Hid' : 'Showed'} ${c.name}'s comment`);
  }
}
