import { inject, Injectable } from '@angular/core';
import { User } from 'firebase/auth';
import {
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromCache,
  getDocFromServer,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { Observable } from 'rxjs';
import { FIRESTORE } from '../firebase/firebase';
import { Couple, coupleDisplayName, CoupleInput, MAX_OWNERS } from '../models/couple.model';
import { Invite, OwnerRecord, OwnerRole, ROLE_LABELS } from '../models/family.model';
import { inviteConverter, ownerConverter } from '../utils/firestore-converters';
import { isPermissionDenied } from '../utils/error-messages';
import { ChunkedBatch, collectionData$, docData$ } from '../utils/firestore-rx';
import { AuditService } from './audit.service';
import { coupleProfilePayload } from './couples.service';
import { NotificationsService } from './notifications.service';

export const INVITE_DAYS = 7;

export class InviteError extends Error {
  readonly code = 'app/invite';
}

/** Couple self-service: registration, resubmission and co-owner invites. */
@Injectable({ providedIn: 'root' })
export class FamilyService {
  private readonly db = inject(FIRESTORE);
  private readonly audit = inject(AuditService);
  private readonly notifications = inject(NotificationsService);

  private ownerRef(uid: string) {
    return doc(this.db, 'owners', uid).withConverter(ownerConverter);
  }

  owner$(uid: string): Observable<OwnerRecord | null> {
    return docData$(this.ownerRef(uid));
  }

  /** Recent owner lookups per account, shared by the guards, resolver and pages of one navigation. */
  private readonly ownerLookups = new Map<string, { at: number; result: Promise<OwnerRecord | null> }>();

  /**
   * The couple this account manages. Opening the portal used to read this from the server three
   * times in a row (landing guard, portal guard, resolver), each waiting for App Check and a token
   * refresh, so the page stayed blank on slow networks. Now:
   * - a lookup is reused for 30 s;
   * - a family already on this device is answered from the local cache at once, and the server copy
   *   refreshes in the background for the next lookup;
   * - otherwise (first visit, or not registered) it asks the server, so a new registration is seen.
   */
  async getOwner(uid: string): Promise<OwnerRecord | null> {
    const hit = this.ownerLookups.get(uid);
    if (hit && Date.now() - hit.at < 30_000) return hit.result;
    const result = this.lookupOwner(uid);
    this.ownerLookups.set(uid, { at: Date.now(), result });
    result.catch(() => this.ownerLookups.delete(uid));
    return result;
  }

  private async lookupOwner(uid: string): Promise<OwnerRecord | null> {
    const cached = await getDocFromCache(this.ownerRef(uid)).catch(() => null);
    if (cached?.exists()) {
      void this.ownerFromServer(uid)
        .then((fresh) => this.ownerLookups.set(uid, { at: Date.now(), result: Promise.resolve(fresh) }))
        .catch(() => undefined);
      return cached.data();
    }
    return this.ownerFromServer(uid);
  }

  /** Server read; falls back to the cache only when the server can't be reached. */
  private async ownerFromServer(uid: string): Promise<OwnerRecord | null> {
    try {
      const snap = await getDocFromServer(this.ownerRef(uid));
      return snap.exists() ? snap.data() : null;
    } catch (err) {
      // A rules denial is final.
      if (isPermissionDenied(err)) throw err;
      const snap = await getDoc(this.ownerRef(uid));
      return snap.exists() ? snap.data() : null;
    }
  }

  /** After this account joins or leaves a family: look it up afresh. */
  forgetOwner(uid: string): void {
    this.ownerLookups.delete(uid);
  }

  /** Creates a pending couple owned by this account plus owners/{uid}, atomically. */
  async register(user: User, input: CoupleInput): Promise<string> {
    const email = (user.email ?? '').toLowerCase();
    const coupleRef = doc(collection(this.db, 'couples'));
    const batch = new ChunkedBatch(this.db);
    batch.set(coupleRef, {
      ...coupleProfilePayload(input),
      babyCount: 0,
      origin: 'self',
      ownerUids: [user.uid],
      ownerEmails: [email],
      approvalStatus: 'pending',
      createdBy: user.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      submittedAt: serverTimestamp(),
      termsAcceptedAt: serverTimestamp(),
    });
    batch.set(doc(this.db, 'owners', user.uid), {
      coupleId: coupleRef.id,
      email,
      displayName: (user.displayName ?? '').slice(0, 80),
      photoURL: user.photoURL ?? '',
      createdAt: serverTimestamp(),
    });
    await batch.commit();
    this.forgetOwner(user.uid);
    void this.audit.record({
      action: 'couple.registered',
      summary: `Registered ${coupleDisplayName(input)} and requested approval`,
      coupleId: coupleRef.id,
    });
    return coupleRef.id;
  }

  /** Rejected → pending, with any profile edits. */
  async resubmit(couple: Couple, input: CoupleInput): Promise<void> {
    const batch = new ChunkedBatch(this.db);
    batch.update(doc(this.db, 'couples', couple.id), {
      ...coupleProfilePayload(input),
      approvalStatus: 'pending',
      resubmittedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    void this.audit.record({ action: 'couple.resubmitted', summary: 'Resubmitted the profile for review', coupleId: couple.id });
  }

  // ---------- Invites ----------

  invitesFor$(coupleId: string): Observable<Invite[]> {
    return collectionData$(query(collection(this.db, 'invites').withConverter(inviteConverter), where('coupleId', '==', coupleId)));
  }

  async getInvite(id: string): Promise<Invite | null> {
    const snap = await getDocFromServer(doc(this.db, 'invites', id).withConverter(inviteConverter));
    return snap.exists() ? snap.data() : null;
  }

  /** Everyone who manages a couple (co-owners can see each other's roles). */
  ownersFor$(coupleId: string): Observable<OwnerRecord[]> {
    return collectionData$(query(collection(this.db, 'owners').withConverter(ownerConverter), where('coupleId', '==', coupleId)));
  }

  /** A co-parent changes what someone else in the family may do. */
  async setRole(owner: OwnerRecord, role: OwnerRole): Promise<void> {
    await updateDoc(doc(this.db, 'owners', owner.uid), { role });
    void this.audit.record({
      action: 'owner.role',
      summary: `${owner.displayName || owner.email} is now a ${ROLE_LABELS[role].toLowerCase()}`,
      coupleId: owner.coupleId,
    });
  }

  /** Creates a one-time invite link token (the random document ID). Co-parents or admins. */
  async createInvite(couple: Couple, by: User, role: OwnerRole = 'coparent'): Promise<string> {
    if (couple.ownerUids.length >= MAX_OWNERS) {
      throw new InviteError(`A family can have at most ${MAX_OWNERS} people managing it.`);
    }
    const ref = doc(collection(this.db, 'invites'));
    await setDoc(ref, {
      coupleId: couple.id,
      coupleDisplayName: coupleDisplayName(couple),
      createdBy: by.uid,
      createdByEmail: (by.email ?? '').toLowerCase(),
      createdAt: serverTimestamp(),
      expiresAt: Timestamp.fromMillis(Date.now() + INVITE_DAYS * 86_400_000),
      usedBy: null,
      usedAt: null,
      role,
    });
    void this.audit.record({ action: 'invite.created', summary: `Created an invite link (${ROLE_LABELS[role]})`, coupleId: couple.id });
    return ref.id;
  }

  async revokeInvite(invite: Invite): Promise<void> {
    await deleteDoc(doc(this.db, 'invites', invite.id));
    void this.audit.record({ action: 'invite.revoked', summary: 'Revoked a co-owner invite link', coupleId: invite.coupleId });
  }

  inviteUrl(id: string): string {
    return `${location.origin}/family/join/${id}`;
  }

  /**
   * Joins the couple: owners/{uid} + invite marked used + couple.ownerUids, in one batch
   * (the rules check all three together). Then tells the existing owners.
   */
  async acceptInvite(invite: Invite, user: User): Promise<void> {
    if (invite.usedBy) throw new InviteError('This invite link has already been used.');
    if (invite.expiresAt && invite.expiresAt.getTime() <= Date.now()) {
      throw new InviteError('This invite link has expired. Ask for a new one.');
    }
    const email = (user.email ?? '').toLowerCase();
    const batch = new ChunkedBatch(this.db);
    batch.set(doc(this.db, 'owners', user.uid), {
      coupleId: invite.coupleId,
      email,
      displayName: (user.displayName ?? '').slice(0, 80),
      photoURL: user.photoURL ?? '',
      inviteId: invite.id,
      role: invite.role,
      createdAt: serverTimestamp(),
    });
    batch.update(doc(this.db, 'invites', invite.id), {
      usedBy: user.uid,
      usedByEmail: email,
      usedAt: serverTimestamp(),
    });
    batch.update(doc(this.db, 'couples', invite.coupleId), {
      ownerUids: arrayUnion(user.uid),
      ownerEmails: arrayUnion(email),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    this.forgetOwner(user.uid);

    const name = user.displayName || email;
    void this.audit.record({ action: 'owner.joined', summary: `${name} joined as a co-owner`, coupleId: invite.coupleId });
    try {
      const couple = await getDoc(doc(this.db, 'couples', invite.coupleId));
      const owners = (couple.get('ownerUids') as string[] | undefined) ?? [];
      await this.notifications.send(owners, {
        type: 'partner-joined',
        title: `${name} joined your family profile`,
        body:
          invite.role === 'coparent'
            ? 'They can now manage your babies, polls and suggestions with you.'
            : `They joined as a ${ROLE_LABELS[invite.role].toLowerCase()}.`,
        link: '/family/profile',
        coupleId: invite.coupleId,
      });
    } catch (err) {
      console.warn('Could not notify co-owners', err);
    }
  }
}
