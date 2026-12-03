import { AppEnvironment } from './environment.model';

/**
 * Production Firebase config. Replace the placeholder values with your project's web app config
 * (Firebase Console → Project settings → Your apps → SDK setup and configuration).
 *
 * Tip: set `authDomain` to your Hosting domain (e.g. `your-project.web.app` or your custom domain)
 * so redirect sign-in works in browsers that partition third-party storage.
 */
export const environment: AppEnvironment = {
  production: true,
  useEmulators: false,
  firebase: {
    apiKey: 'YOUR_API_KEY',
    authDomain: 'your-firebase-project-id.web.app',
    projectId: 'your-firebase-project-id',
    storageBucket: 'your-firebase-project-id.firebasestorage.app',
    messagingSenderId: '000000000000',
    appId: '1:000000000000:web:0000000000000000000000',
  },
};
