export interface FirebaseWebConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
  measurementId?: string;
}

export interface AppEnvironment {
  production: boolean;
  /** Connect to the local Firebase Emulator Suite (auth :9099, firestore :8080). */
  useEmulators: boolean;
  firebase: FirebaseWebConfig;
  /**
   * Firebase App Check with reCAPTCHA v3. Leave `siteKey` empty to switch App Check off.
   * `debug` makes the SDK print a debug token (register it in Console → App Check → Manage debug tokens),
   * so localhost keeps working once enforcement is on.
   */
  appCheck: { siteKey: string; debug: boolean };
}
