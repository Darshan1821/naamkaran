import { LimitError } from '../models/limits.model';
/** Maps Firebase error codes to plain, friendly language. */
const MESSAGES: Readonly<Record<string, string>> = {
  // Auth
  'auth/invalid-credential': 'That email and password don’t match. Please try again.',
  'auth/wrong-password': 'That email and password don’t match. Please try again.',
  'auth/user-not-found': 'That email and password don’t match. Please try again.',
  'auth/invalid-email': 'That doesn’t look like a valid email address.',
  'auth/user-disabled': 'This account has been disabled.',
  'auth/too-many-requests': 'Too many attempts. Please wait a minute and try again.',
  'auth/network-request-failed': 'You seem to be offline. Check your connection and try again.',
  'auth/popup-closed-by-user': 'The sign-in window was closed before finishing.',
  'auth/cancelled-popup-request': 'The sign-in window was closed before finishing.',
  'auth/account-exists-with-different-credential':
    'An account already exists with this email using a different sign-in method.',
  'auth/unauthorized-domain': 'This website isn’t authorised for sign-in yet. Please tell the parents!',
  'auth/operation-not-allowed': 'This sign-in method isn’t enabled yet.',
  'auth/missing-email': 'Please enter your email address first.',
  // Firestore
  'permission-denied': 'Sorry, you don’t have permission to do that.',
  unavailable: 'You seem to be offline. Your changes will sync once you’re back online.',
  'not-found': 'We couldn’t find that. It may have been deleted.',
  'already-exists': 'That already exists.',
  'failed-precondition': 'The database needs an index for this view. Deploy firestore.indexes.json and try again.',
  'resource-exhausted': 'We’re a little busy right now. Please try again shortly.',
  'deadline-exceeded': 'That took too long. Please try again.',
};

export function errorCode(err: unknown): string {
  if (err && typeof err === 'object' && 'code' in err && typeof (err as { code: unknown }).code === 'string') {
    return (err as { code: string }).code;
  }
  return '';
}

export function friendlyError(err: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (err instanceof LimitError) return err.message;
  const code = errorCode(err);
  return MESSAGES[code] ?? fallback;
}

export function isPermissionDenied(err: unknown): boolean {
  return errorCode(err) === 'permission-denied';
}
