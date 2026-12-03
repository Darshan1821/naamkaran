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
    apiKey: 'AIzaSyDRs2Mm9NpslpPKmiBwtQOxyPkqK6JsleQ',
    authDomain: 'naam-karan-c4dc8.web.app',
    projectId: 'naam-karan-c4dc8',
    storageBucket: 'naam-karan-c4dc8.firebasestorage.app',
    messagingSenderId: '921071316493',
    appId: '1:921071316493:web:c28657e13b14b62312ef44',
    measurementId: 'G-GVZFRYPY5J',
  },
};
