/**
 * What a person may do for their family. Co-parent: everything (owners from before roles).
 * Helper: names, suggestions and recorded votes. Viewer: look only.
 */
export const OWNER_ROLES = ['coparent', 'helper', 'viewer'] as const;
export type OwnerRole = (typeof OWNER_ROLES)[number];
export const ROLE_LABELS: Readonly<Record<OwnerRole, string>> = { coparent: 'Co-parent', helper: 'Helper', viewer: 'Viewer' };
export const ROLE_HINTS: Readonly<Record<OwnerRole, string>> = {
  coparent: 'Everything: babies, polls, settings, reveal and people',
  helper: 'Names, suggestions and recording votes for family',
  viewer: 'Can look at polls and results, but not change anything',
};

/** owners/{uid}: links a Google account to the one couple it manages. */
export interface OwnerRecord {
  uid: string;
  coupleId: string;
  email: string;
  displayName: string;
  photoURL?: string;
  inviteId?: string;
  /** Missing = co-parent. */
  role: OwnerRole;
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
  /** The role the person joins with (missing = co-parent). */
  role: OwnerRole;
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
