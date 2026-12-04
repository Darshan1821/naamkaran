/** owners/{uid}: links a Google account to the one couple it manages. */
export interface OwnerRecord {
  uid: string;
  coupleId: string;
  email: string;
  displayName: string;
  photoURL?: string;
  inviteId?: string;
  createdAt: Date | null;
}

/** invites/{token}: a one-time link that adds a Google account as a co-owner of a couple. */
export interface Invite {
  id: string;
  coupleId: string;
  coupleDisplayName: string;
  createdBy: string;
  createdByEmail: string;
  createdAt: Date | null;
  expiresAt: Date | null;
  usedBy: string | null;
  usedByEmail?: string;
  usedAt: Date | null;
}

export type NotificationType =
  | 'couple-approved'
  | 'couple-rejected'
  | 'couple-suspended'
  | 'couple-reinstated'
  | 'partner-joined'
  | 'info';

/** notifications/{uid}/items/{id} */
export interface AppNotification {
  id: string;
  type: NotificationType;
  title: string;
  body: string;
  link: string;
  coupleId?: string;
  actorUid: string;
  actorName: string;
  read: boolean;
  createdAt: Date | null;
}

export type AuditRole = 'admin' | 'owner';

/** auditLog/{id}: append-only record of important changes to a couple's data. */
export interface AuditEntry {
  id: string;
  action: string;
  summary: string;
  coupleId: string;
  pollId?: string;
  babyId?: string;
  actorUid: string;
  actorEmail: string;
  actorRole: AuditRole;
  createdAt: Date | null;
}

/** One entry of the static name library (public/data/names.json). */
export interface LibraryName {
  name: string;
  gender: 'boy' | 'girl' | 'unisex';
  meaning: string;
  origin: string;
}
