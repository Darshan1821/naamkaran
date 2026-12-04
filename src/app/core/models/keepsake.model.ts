import { Relation } from './relation.model';

/** polls/{id}/guesses/{uid}: a voter's private prediction of the final name. */
export interface Guess {
  uid: string;
  nameId: string;
  name: string;
  /** How they'd like to be shown on the reveal page if they guess right. */
  displayName: string;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export type BlessingStatus = 'pending' | 'approved' | 'hidden';

/** polls/{id}/blessings/{uid}: one wish per guest, written after the reveal. */
export interface Blessing {
  uid: string;
  name: string;
  relation?: Relation;
  text: string;
  status: BlessingStatus;
  /** Pinned by the family to the naming certificate. */
  featured: boolean;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export interface BlessingInput {
  name: string;
  relation?: Relation | null;
  text: string;
}

export const BLESSING_MIN = 2;
export const BLESSING_MAX = 280;
export const BLESSER_NAME_MAX = 60;
/** How many guessers who got it right are named on the reveal page. */
export const GUESS_NAMES_SHOWN = 40;
/** Wishes the family can pin to the certificate. */
export const MAX_FEATURED = 6;
