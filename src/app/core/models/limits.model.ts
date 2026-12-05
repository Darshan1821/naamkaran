/**
 * B17: per-family limits, so one family can't use up the shared free quota. The defaults are
 * repeated in firestore.rules (coupleLimit); keep both in step. An admin can raise them for one
 * family (`couples/{id}.limits`).
 */
export interface FamilyLimits {
  maxBabies: number;
  maxPolls: number;
  /** Per poll. Checked in the app only (the rules can't count a batch of names). */
  maxNames: number;
}

export const DEFAULT_LIMITS: FamilyLimits = { maxBabies: 5, maxPolls: 10, maxNames: 100 };

export const LIMIT_BOUNDS: Readonly<Record<keyof FamilyLimits, readonly [number, number]>> = {
  maxBabies: [1, 50],
  maxPolls: [1, 200],
  maxNames: [10, 400],
};

/** A limit was reached; the message is shown to the user as is. */
export class LimitError extends Error {
  override readonly name = 'LimitError';
}

export function limitsOf(c: { limits?: Partial<FamilyLimits> } | null | undefined): FamilyLimits {
  return { ...DEFAULT_LIMITS, ...(c?.limits ?? {}) };
}

export function babyLimitMessage(max: number): string {
  return `You've reached the limit of ${max} ${max === 1 ? 'baby' : 'babies'} for one family. Contact us if you need more.`;
}

export function pollLimitMessage(max: number): string {
  return `You've reached the limit of ${max} polls for one family. Delete an old poll, or contact us if you need more.`;
}

export function nameLimitMessage(max: number, current: number): string {
  return `A poll can have up to ${max} names and this one has ${current}. Remove some first, or contact us if you need more.`;
}
