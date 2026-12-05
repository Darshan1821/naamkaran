import { Relation } from './relation.model';

/**
 * The family's guest list (`couples/{id}/guests/{email}`), used by invite-only polls.
 * `requested`: the person asked to join from a poll page; `approved`: may vote, suggest and guess
 * on the family's invite-only polls; `declined`: asked and was turned down.
 */
export const GUEST_STATUSES = ['approved', 'requested', 'declined'] as const;
export type GuestStatus = (typeof GUEST_STATUSES)[number];

export interface Guest {
  /** Lower-case Google email (also the document id). */
  email: string;
  name: string;
  relation: Relation | null;
  status: GuestStatus;
  /** Set when the person asked to join themselves. */
  uid: string | null;
  /** The poll they asked from. */
  pollId: string | null;
  createdAt: Date | null;
  updatedAt: Date | null;
}

/** Document id for an email: trimmed and lower-cased (Google emails are case-insensitive). */
export function guestKey(email: string): string {
  return email.trim().toLowerCase();
}

/** Loose email check for the "add people" box. */
export const EMAIL_PATTERN = /^[^\s@/]+@[^\s@/]+\.[^\s@/]+$/;
