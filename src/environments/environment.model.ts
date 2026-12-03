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
}
