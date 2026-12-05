import { AppEnvironment } from './environment.model';

/**
 * Development Firebase config (used by `ng serve`).
 * Set `useEmulators: true` to talk to the local Firebase Emulator Suite (`npm run emulators`).
 */
export const environment: AppEnvironment = {
  production: false,
  useEmulators: false,
  firebase: {
    apiKey: 'AIzaSyDRs2Mm9NpslpPKmiBwtQOxyPkqK6JsleQ',
    authDomain: 'naam-karan-c4dc8.firebaseapp.com',
    projectId: 'naam-karan-c4dc8',
    storageBucket: 'naam-karan-c4dc8.firebasestorage.app',
    messagingSenderId: '921071316493',
    appId: '1:921071316493:web:c28657e13b14b62312ef44',
    measurementId: 'G-GVZFRYPY5J',
  },
  // reCAPTCHA v3 site key from Console → App Check → Apps → Register (see README §1).
  appCheck: { siteKey: '6LeB8D8uAAAAALnC7sBruuKtdvpXTixDEAmQUTfC', debug: true },
};
