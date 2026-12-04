# Naamkaran — family baby-name poller

A single Angular app with two areas:

- **Poller** (`/p/:pollId`): family members sign in with Google, see the baby's details and traditional starting syllables, vote for their favourite names (once), suggest names, watch live results, and join the final **name reveal**.
- **Admin** (`/admin`): manage couples → babies (Rashi / Nakshatra / Pada → syllables) → polls, with live charts, voter list + CSV, suggestion moderation, share links/QR codes, and a scheduled name reveal.

Stack: Angular 22 (standalone, signals, zoneless, OnPush), Angular Material 3, Firebase JS SDK 13 (Auth + Firestore + Hosting), ng2-charts/Chart.js, canvas-confetti, qrcode. It runs on Firebase's free **Spark** plan and needs no Cloud Functions.

---

## 1. Firebase project setup

Project: `naam-karan-c4dc8` (already set in `.firebaserc` and `src/environments/*`).

1. **Firestore**: Console → Firestore Database → *Create database* → **Standard edition**, database ID `(default)`, a location near your users (e.g. `asia-south1`), **production mode**.
2. **Authentication** → *Sign-in method*: enable **Email/Password** (for admins) and **Google** (for pollers).
3. **Authentication → Settings → Authorized domains**: make sure `localhost`, `naam-karan-c4dc8.web.app` and `naam-karan-c4dc8.firebaseapp.com` (plus any custom domain) are listed.
4. Install the CLI and deploy the security rules and indexes:
   ```bash
   npm i -g firebase-tools
   firebase login
   firebase deploy --only firestore
   ```
   Composite indexes take a few minutes to build. The suggestions queue shows an error until they're ready.

## 2. Create an admin

Admins can't sign up in the app.

1. Console → **Authentication → Users → Add user** (email + password).
2. Copy the new user's **UID**.
3. Console → **Firestore → Start collection** `admins` → document ID = **that UID**, fields:
   - `email` (string), `displayName` (string), `createdAt` (timestamp)
4. Sign in at `/admin/login`. A user without an `admins/{uid}` document is signed out with "This account is not authorized for admin access."

## 3. Develop, build, deploy

Requires **Node ^22.22.3 or ≥ 24.15** (see `.nvmrc`).

```bash
npm install
npm start                 # ng serve → http://localhost:4200 (uses environment.development.ts)
npm run build             # production build → dist/naamkaran/browser
firebase deploy --only hosting,firestore
# or: npm run deploy
```

### Firebase Emulator Suite (optional)

```bash
npm run emulators         # auth :9099, firestore :8080, UI :4000
```
Set `useEmulators: true` in `src/environments/environment.development.ts`, then run `npm start`. In the Emulator UI, create an Auth user, then an `admins/{uid}` doc.

## 4. How it works

### Data model
See PRD §5. In addition, polls carry `babyLabel`, an admin-facing label for lists. `reveal/main` stores a snapshot of how the name did in the poll (`voteCount`, `rank`, `totalVoters`, `onBallot`, `matchedSyllable`, `nakshatraLabel`) so the public reveal page can show "18 votes (#1 on the family poll)" without reading ballots.

### One vote per person
- The vote document ID is the voter's uid. Votes and ballots are **create-only** in the rules.
- `votes/{uid}` (with identity, admin-only) and `ballots/{uid}` (anonymous) are written in **one batch**. The rules use `existsAfter`/`getAfter` so neither can exist without the other, and both must hold the same unique `nameIds` within min/max.
- Only verified Google accounts can vote (`sign_in_provider == 'google.com'`, `email_verified`).

### Results privacy
Voter-facing results come from `ballots` (counts only). Readability is controlled by `resultsVisibility` in the rules: `after-vote`, `after-close` or `admin-only`.

### Secret reveal
`polls/{id}/reveal/main` is readable only when `request.time >= revealAt`, so a scheduled name can't be read early, even through the API. The reveal page counts down, then fetches the document, retrying a few times to absorb clock skew. The static Open Graph tags in `index.html` never contain the name.

## 5. Decisions & assumptions

- **Firebase JS SDK directly, not `@angular/fire`**: AngularFire 21 only supports Angular 21. Thin DI tokens live in `core/firebase/firebase.ts`, and the config is provided in `app.config.ts`.
- **Small initial bundle**: the Firebase SDK, charts and Material components are only loaded by the lazy poller/admin chunks (initial ≈ 350 kB raw / 93 kB gzipped). Material default-option DI tokens are deliberately **not** provided in the root config, because doing so pulls about 150 kB of Material into `main`. Instead, form fields set `appearance="outline"` in their templates, and the Material Symbols Rounded font is mapped to `.material-icons` in CSS.
- **Admin dialogs** are opened with the caller's injector (`openAdminDialog`) so they can see admin-route providers such as the date adapter.
- **Draft polls are readable** (doc only, not names) so the public page can say "This poll isn't open yet". Missing polls resolve as "not found" (`resource == null` is allowed for `get`).
- **`opensAt`** is enforced in the rules as well as `closesAt`. A poll whose `closesAt` has passed is shown as closed. Reopening it from Settings clears `closesAt`.
- **Suggestion limits** (`maxSuggestionsPerUser`) and duplicate checks are enforced on the client, as the PRD allows. The rules enforce the field shapes and lengths.
- **Approved suggestions** are added with gender `unisex`. The admin can edit this in the Names tab.
- **Popup → redirect fallback**: Google sign-in uses a popup and falls back to a redirect when popups are blocked or unsupported (e.g. in-app browsers). `authDomain` is the default `naam-karan-c4dc8.firebaseapp.com`, because Google pre-authorises its redirect URI.
  - *Optional upgrade:* redirect sign-in is more reliable in Safari/Chrome storage partitioning when `authDomain` is your Hosting domain. To switch: deploy Hosting, then Google Cloud Console → APIs & Services → Credentials → OAuth 2.0 Client "Web client (auto created by Google Service)" → **Authorized redirect URIs** → add `https://naam-karan-c4dc8.web.app/__/auth/handler`, then set `authDomain: 'naam-karan-c4dc8.web.app'` in `environment.ts`. Skipping the redirect-URI step causes `Error 400: redirect_uri_mismatch`.
- **Offline**: Firestore uses a persistent multi-tab cache. Pollers see an offline banner and can't submit until they're back online.
- **Analytics** from the console snippet is not included (not required by the PRD, and it adds bundle weight).
- **TypeScript** is 6.0 (the newest version Angular 22 supports). TypeScript 7 is out, but Angular doesn't support it yet.

## 6. Phase 2 (not built)

Couple self-service portal (see `docs/PRD-phase-2.md`). Earlier ideas: server-side tallies via Cloud Functions (only needed well beyond ~2,000 votes per poll), App Check, server-rendered per-poll OG previews, PWA, multi-language UI.

Phase 2 (couple self-registration with admin approval, plus a prioritised feature backlog) is specified in [`docs/PRD-phase-2.md`](docs/PRD-phase-2.md). The original spec is in [`docs/PRD.md`](docs/PRD.md).

See `PROGRESS.md` for the build checklist.
