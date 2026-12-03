import { AppEnvironment } from './environment.model';

/**
 * Development Firebase config (used by `ng serve`).
 * Set `useEmulators: true` to talk to the local Firebase Emulator Suite (`npm run emulators`).
 */
export const environment: AppEnvironment = {
  production: false,
  useEmulators: false,
  firebase: {
    apiKey: 'YOUR_API_KEY',
    authDomain: 'your-firebase-project-id.firebaseapp.com',
    projectId: 'your-firebase-project-id',
    storageBucket: 'your-firebase-project-id.firebasestorage.app',
    messagingSenderId: '000000000000',
    appId: '1:000000000000:web:0000000000000000000000',
  },
};
