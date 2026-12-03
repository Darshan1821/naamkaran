import { inject, InjectionToken } from '@angular/core';
import { FirebaseApp, getApp, getApps, initializeApp } from 'firebase/app';
import {
  Auth,
  browserLocalPersistence,
  browserPopupRedirectResolver,
  connectAuthEmulator,
  initializeAuth,
} from 'firebase/auth';
import {
  connectFirestoreEmulator,
  Firestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
} from 'firebase/firestore';
import { APP_ENV } from './firebase-options';

/**
 * Thin DI wrappers around the modular Firebase JS SDK.
 * (@angular/fire does not yet support the installed Angular major, so we use the SDK directly.)
 * Tokens are tree-shakable and created on first injection.
 */
export const FIREBASE_APP = new InjectionToken<FirebaseApp>('FIREBASE_APP', {
  providedIn: 'root',
  factory: () => {
    const env = inject(APP_ENV);
    return getApps().length ? getApp() : initializeApp(env.firebase);
  },
});

export const FIREBASE_AUTH = new InjectionToken<Auth>('FIREBASE_AUTH', {
  providedIn: 'root',
  factory: () => {
    const env = inject(APP_ENV);
    const auth = initializeAuth(inject(FIREBASE_APP), {
      persistence: browserLocalPersistence,
      popupRedirectResolver: browserPopupRedirectResolver,
    });
    if (env.useEmulators) connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
    return auth;
  },
});

export const FIRESTORE = new InjectionToken<Firestore>('FIRESTORE', {
  providedIn: 'root',
  factory: () => {
    const env = inject(APP_ENV);
    const db = initializeFirestore(inject(FIREBASE_APP), {
      ignoreUndefinedProperties: true,
      localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
    });
    if (env.useEmulators) connectFirestoreEmulator(db, '127.0.0.1', 8080);
    return db;
  },
});
