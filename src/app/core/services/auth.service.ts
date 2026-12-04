import { computed, inject, Injectable, signal } from '@angular/core';
import {
  getRedirectResult,
  GoogleAuthProvider,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  User,
} from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { FIREBASE_AUTH, FIRESTORE } from '../firebase/firebase';
import { errorCode } from '../utils/error-messages';

export class NotAdminError extends Error {
  readonly code = 'app/not-admin';
  constructor() {
    super('This account is not authorized for admin access.');
  }
}

export class AdminCheckError extends Error {
  readonly code = 'app/admin-check-failed';
  constructor() {
    super(
      'Signed in, but we couldn’t check admin access. Make sure the Firestore rules are deployed (firebase deploy --only firestore) and try again.',
    );
  }
}

export class UnverifiedEmailError extends Error {
  readonly code = 'app/unverified-email';
  constructor() {
    super('Please use a Google account with a verified email address.');
  }
}

const POPUP_FALLBACK_CODES = new Set([
  'auth/popup-blocked',
  'auth/operation-not-supported-in-this-environment',
  'auth/web-storage-unsupported',
]);

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly auth = inject(FIREBASE_AUTH);
  private readonly db = inject(FIRESTORE);
  private readonly adminCache = new Map<string, boolean>();

  /** undefined while Firebase restores the session. */
  readonly user = signal<User | null | undefined>(undefined);
  readonly ready = computed(() => this.user() !== undefined);
  readonly isGoogleUser = computed(() => {
    const u = this.user();
    return !!u && u.providerData.some((p) => p.providerId === 'google.com');
  });
  /** Signed in with email/password (i.e. an admin session). */
  readonly isPasswordUser = computed(() => {
    const u = this.user();
    return !!u && u.providerData.some((p) => p.providerId === 'password');
  });
  /** Error from a redirect sign-in that came back to the app. */
  readonly redirectError = signal<unknown>(null);

  constructor() {
    onAuthStateChanged(this.auth, (u) => this.user.set(u));
    getRedirectResult(this.auth).then(
      async (res) => {
        if (res?.user && !res.user.emailVerified) {
          await signOut(this.auth);
          this.redirectError.set(new UnverifiedEmailError());
        }
      },
      (err: unknown) => this.redirectError.set(err),
    );
  }

  async waitForUser(): Promise<User | null> {
    await this.auth.authStateReady();
    return this.auth.currentUser;
  }

  /** Whether admins/{uid} exists. Throws AdminCheckError when the read itself fails (e.g. rules not deployed). */
  async checkAdmin(uid: string): Promise<boolean> {
    const cached = this.adminCache.get(uid);
    if (cached !== undefined) return cached;
    try {
      const snap = await getDoc(doc(this.db, 'admins', uid));
      this.adminCache.set(uid, snap.exists());
      return snap.exists();
    } catch (err) {
      console.error('Admin check failed', err);
      throw new AdminCheckError();
    }
  }

  /** Lenient variant for guards: any failure counts as "not an admin". */
  async isAdmin(uid: string): Promise<boolean> {
    try {
      return await this.checkAdmin(uid);
    } catch {
      return false;
    }
  }

  /** The couple this account manages (owners/{uid}), or null. Never throws. */
  async ownedCoupleId(uid: string): Promise<string | null> {
    try {
      const snap = await getDoc(doc(this.db, 'owners', uid));
      const id = snap.get('coupleId');
      return snap.exists() && typeof id === 'string' ? id : null;
    } catch {
      return null;
    }
  }

  async signInAdmin(email: string, password: string): Promise<User> {
    const cred = await signInWithEmailAndPassword(this.auth, email.trim().toLowerCase(), password);
    this.adminCache.delete(cred.user.uid);
    let ok = false;
    try {
      ok = await this.checkAdmin(cred.user.uid);
    } catch (err) {
      await signOut(this.auth);
      throw err;
    }
    if (!ok) {
      await signOut(this.auth);
      throw new NotAdminError();
    }
    return cred.user;
  }

  sendPasswordReset(email: string): Promise<void> {
    return sendPasswordResetEmail(this.auth, email.trim().toLowerCase());
  }

  /**
   * Google sign-in for pollers. Uses a popup and falls back to a full-page redirect when popups
   * are blocked/unsupported (common in in-app browsers such as WhatsApp's).
   * Resolves to null when a redirect was started.
   */
  async signInWithGoogle(selectAccount = false): Promise<User | null> {
    const provider = new GoogleAuthProvider();
    provider.addScope('email');
    if (selectAccount) provider.setCustomParameters({ prompt: 'select_account' });
    try {
      const cred = await signInWithPopup(this.auth, provider);
      if (!cred.user.emailVerified) {
        await signOut(this.auth);
        throw new UnverifiedEmailError();
      }
      return cred.user;
    } catch (err) {
      if (POPUP_FALLBACK_CODES.has(errorCode(err))) {
        await signInWithRedirect(this.auth, provider);
        return null;
      }
      throw err;
    }
  }

  async switchGoogleAccount(): Promise<User | null> {
    await signOut(this.auth);
    return this.signInWithGoogle(true);
  }

  signOut(): Promise<void> {
    return signOut(this.auth);
  }
}
