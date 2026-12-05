import { AppEnvironment } from './environment.model';

/**
 * Production Firebase config (Firebase Console → Project settings → Your apps).
 *
 * `authDomain` uses the default firebaseapp.com domain, whose OAuth redirect URI
 * (https://<authDomain>/__/auth/handler) Google pre-authorises. To use your Hosting domain
 * instead, first add https://naam-karan-c4dc8.web.app/__/auth/handler to the OAuth client's
 * "Authorized redirect URIs" in Google Cloud Console (see README), or Google sign-in fails
 * with `redirect_uri_mismatch`.
 */
export const environment: AppEnvironment = {
  production: true,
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
  appCheck: { siteKey: '6LeB8D8uAAAAALnC7sBruuKtdvpXTixDEAmQUTfC', debug: false },
};
