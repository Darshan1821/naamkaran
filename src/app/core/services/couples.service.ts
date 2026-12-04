import { inject, Injectable } from '@angular/core';
import { addDoc, collection, doc, getDocs, orderBy, query, serverTimestamp, updateDoc, where } from 'firebase/firestore';
import { Observable } from 'rxjs';
import { FIRESTORE } from '../firebase/firebase';
import { CouplePrefs, MAX_BLOCKED } from '../models/family-prefs.model';
import { appearanceFor, ApprovalStatus, Couple, coupleDisplayName, CoupleInput } from '../models/couple.model';
import { coupleConverter } from '../utils/firestore-converters';
import { ChunkedBatch, collectionData$, docData$ } from '../utils/firestore-rx';
import { AuditService } from './audit.service';
import { AuthService } from './auth.service';
import { NotificationsService } from './notifications.service';
import { PollsService } from './polls.service';

/** Editable profile fields, normalised for storage. */
export function coupleProfilePayload(input: CoupleInput): Record<string, unknown> {
  return {
    partner1Name: input.partner1Name.trim(),
    partner2Name: input.partner2Name.trim(),
    familyName: input.familyName?.trim() || null,
    email: input.email?.trim().toLowerCase() || null,
    phone: input.phone?.trim() || null,
    city: input.city?.trim() || null,
    notes: input.notes?.trim() || null,
    coverColor: input.coverColor,
    teamNote: input.teamNote?.trim() || null,
    // The family's poll-page look (colour on/off, pattern, heading style). Leave it alone when not given.
    ...(input.pollLook
      ? { pollLook: { useAccent: input.pollLook.useAccent, pattern: input.pollLook.pattern, headingFont: input.pollLook.headingFont } }
      : {}),
  };
}

export type ReviewAction = 'approve' | 'reject' | 'suspend' | 'reinstate';

const REVIEW_STATUS: Readonly<Record<ReviewAction, ApprovalStatus>> = {
  approve: 'approved',
  reject: 'rejected',
  suspend: 'suspended',
  reinstate: 'approved',
};

@Injectable({ providedIn: 'root' })
export class CouplesService {
  private readonly db = inject(FIRESTORE);
  private readonly auth = inject(AuthService);
  private readonly polls = inject(PollsService);
  private readonly audit = inject(AuditService);
  private readonly notifications = inject(NotificationsService);

  private get col() {
    return collection(this.db, 'couples').withConverter(coupleConverter);
  }

  couples$(): Observable<Couple[]> {
    return collectionData$(query(this.col, orderBy('createdAt', 'desc')));
  }

  couple$(id: string): Observable<Couple | null> {
    return docData$(doc(this.db, 'couples', id).withConverter(coupleConverter));
  }

  /** Admin: creates an approved couple without owners (it can be handed over later with an invite). */
  async create(input: CoupleInput): Promise<string> {
    const ref = await addDoc(collection(this.db, 'couples'), {
      ...coupleProfilePayload(input),
      babyCount: 0,
      origin: 'admin',
      ownerUids: [],
      ownerEmails: [],
      approvalStatus: 'approved',
      createdBy: this.auth.user()?.uid ?? '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    void this.audit.record({ action: 'couple.created', summary: `Created ${coupleDisplayName(input)}`, coupleId: ref.id });
    return ref.id;
  }

  /**
   * Updates the profile and, when the couple may manage polls, keeps the public display name on
   * its polls in sync. A pending/rejected couple can edit the profile but not polls.
   */
  async update(couple: Couple, input: CoupleInput): Promise<void> {
    const batch = new ChunkedBatch(this.db);
    batch.update(doc(this.db, 'couples', couple.id), { ...coupleProfilePayload(input), updatedAt: serverTimestamp() });
    // Keep the public copies on the family's polls in step (name and poll-page look).
    const pollChanges: Record<string, unknown> = {};
    const display = coupleDisplayName(input);
    if (display !== coupleDisplayName(couple)) pollChanges['coupleDisplayName'] = display;
    const look = appearanceFor({ coverColor: input.coverColor, pollLook: input.pollLook ?? couple.pollLook });
    if (JSON.stringify(look) !== JSON.stringify(appearanceFor(couple))) {
      // Field by field, so each poll keeps its own cover-photo flag.
      pollChanges['appearance.accent'] = look.accent;
      pollChanges['appearance.pattern'] = look.pattern;
      pollChanges['appearance.headingFont'] = look.headingFont;
    }
    if (Object.keys(pollChanges).length && couple.approvalStatus === 'approved') {
      const polls = await getDocs(query(collection(this.db, 'polls'), where('coupleId', '==', couple.id)));
      polls.docs.forEach((p) => batch.update(p.ref, { ...pollChanges, updatedAt: serverTimestamp() }));
    }
    await batch.commit();
    void this.audit.record({ action: 'couple.updated', summary: 'Updated the family profile', coupleId: couple.id });
  }

  /** Family settings (poll defaults, suggestions, reveal). Existing polls keep their own settings. */
  async savePrefs(couple: Couple, prefs: CouplePrefs, summary: string): Promise<void> {
    const p = prefs;
    await updateDoc(doc(this.db, 'couples', couple.id), {
      prefs: {
        defaults: { ...p.defaults, display: { ...p.defaults.display } },
        suggestions: { autoAdd: p.suggestions.autoAdd, blocked: [...new Set(p.suggestions.blocked)].slice(0, MAX_BLOCKED) },
        reveal: this.polls.revealStylePayload(p.reveal),
      },
      updatedAt: serverTimestamp(),
    });
    void this.audit.record({ action: 'couple.settings', summary, coupleId: couple.id });
  }

  async pollCount(id: string): Promise<number> {
    const snap = await getDocs(query(collection(this.db, 'polls'), where('coupleId', '==', id)));
    return snap.size;
  }

  /** Admin: approve / reject / suspend / reinstate a couple, and notify its owners in the same batch. */
  async review(couple: Couple, action: ReviewAction, note?: string): Promise<void> {
    const status = REVIEW_STATUS[action];
    const text = note?.trim() || null;
    const batch = new ChunkedBatch(this.db);
    batch.update(doc(this.db, 'couples', couple.id), {
      approvalStatus: status,
      reviewedBy: this.auth.user()?.email ?? this.auth.user()?.uid ?? 'admin',
      reviewedAt: serverTimestamp(),
      ...(action === 'reject' ? { rejectReason: text } : {}),
      ...(action === 'approve' ? { welcomeNote: text, rejectReason: null } : {}),
      updatedAt: serverTimestamp(),
    });
    const messages: Record<ReviewAction, { title: string; body: string }> = {
      approve: {
        title: 'Your family profile is approved 🎉',
        body: text ?? 'You can now add your baby and create your naming poll.',
      },
      reject: {
        title: 'Your family profile needs changes',
        body: text ?? 'Please review your details and resubmit.',
      },
      suspend: {
        title: 'Your family profile was suspended',
        body: text ?? 'Your portal is read-only for now. Contact the Naamkaran team for help.',
      },
      reinstate: { title: 'Your family profile is active again', body: text ?? 'You can manage your polls again.' },
    };
    this.notifications.queue(batch, couple.ownerUids, {
      type:
        action === 'approve'
          ? 'couple-approved'
          : action === 'reject'
            ? 'couple-rejected'
            : action === 'suspend'
              ? 'couple-suspended'
              : 'couple-reinstated',
      ...messages[action],
      link: '/family/overview',
      coupleId: couple.id,
    });
    await batch.commit();
    void this.audit.record({
      action: `couple.${action}`,
      summary: `${messages[action].title}${text ? ` — “${text}”` : ''}`,
      coupleId: couple.id,
    });
  }

  /** Cascading delete: babies → polls → names/votes/ballots/suggestions/reveal → owners/invites → couple. */
  async delete(couple: Couple): Promise<void> {
    const id = couple.id;
    const batch = new ChunkedBatch(this.db);
    const polls = await getDocs(query(collection(this.db, 'polls'), where('coupleId', '==', id)));
    for (const p of polls.docs) await this.polls.queueDeletePoll(batch, p.id);
    const babies = await getDocs(collection(this.db, 'couples', id, 'babies'));
    babies.docs.forEach((b) => batch.delete(b.ref));
    const invites = await getDocs(query(collection(this.db, 'invites'), where('coupleId', '==', id)));
    invites.docs.forEach((i) => batch.delete(i.ref));
    couple.ownerUids.forEach((uid) => batch.delete(doc(this.db, 'owners', uid)));
    batch.delete(doc(this.db, 'couples', id));
    await batch.commit();
  }
}
