# Naamkaran — family baby-name poller

A single Angular app with three areas:

- **Poller** (`/p/:pollId`): family members sign in with Google, see the baby's details and traditional starting syllables, vote for their favourite names (once), suggest names, watch live results, guess the final name, join the **name reveal**, leave a blessing for the baby, and download the reveal card or naming certificate.
- **Family portal** (`/family`, Phase 2): parents sign up with Google and request approval. Once approved, they run everything for **their own** babies: syllable calculator, polls, name moderation, reveal, co-owner invites, a name library and an activity log.
- **Admin** (`/admin`): approve families; manage all couples → babies (Rashi / Nakshatra / Pada → syllables) → polls, with live charts, voter list, a results + voters spreadsheet (.xlsx) download, suggestion moderation, share links/QR codes, and a scheduled name reveal.

Stack: Angular 22 (standalone, signals, zoneless, OnPush), Angular Material 3, Firebase JS SDK 13 (Auth + Firestore + Hosting), ng2-charts/Chart.js, canvas-confetti, qrcode. It runs on Firebase's free **Spark** plan and needs no Cloud Functions.

---

## 1. Firebase project setup

Project: `naam-karan-c4dc8` (already set in `.firebaserc` and `src/environments/*`).

1. **Firestore**: Console → Firestore Database → *Create database* → **Standard edition**, database ID `(default)`, a location near your users (e.g. `asia-south1`), **production mode**.
2. **Authentication** → *Sign-in method*: enable **Email/Password** (for admins) and **Google** (for pollers).
3. **Authentication → Settings → Authorized domains**: make sure `localhost`, `naam-karan-c4dc8.web.app` and `naam-karan-c4dc8.firebaseapp.com` (plus any custom domain) are listed.
4. *(Optional, recommended once families can sign up)* **App Check** (on since Dec 2026): Console → App Check → Apps → your web app → **Fraud Defense** (formerly reCAPTCHA Enterprise; the classic reCAPTCHA v3 option is deprecated) with a website, score-based key whose domains include `naam-karan-c4dc8.web.app` and `naam-karan-c4dc8.firebaseapp.com`. The app uses `ReCaptchaEnterpriseProvider`, so the key in `appCheck.siteKey` (both `src/environments/*.ts`) must be the same key registered there. Deploy, check App Check → Metrics shows mostly verified requests for a few days, then click **Enforce** for Cloud Firestore and Authentication. For `ng serve`, the dev build prints a debug token in the browser console: add it under App Check → Manage debug tokens. With an empty site key, App Check is off.
5. Install the CLI and deploy the security rules and indexes:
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

### Families (Phase 2)
Families register themselves at `/family` with Google. New registrations appear in **Admin → Approvals** (with a live badge and a bell notification). Approve, reject (with a reason) or later suspend/reinstate them there or on the couple's page. To hand a couple you created yourself to its family, open the couple → **Family accounts → Hand-over invite**, and send the link.

> Use a non-Gmail (or different) address for admin password accounts: Firebase links accounts by email, and a Google sign-in with the same Gmail address replaces the password login.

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

### Privacy policy & Terms
`/privacy` and `/terms` (`features/legal`, styles in `styles/_legal.scss`). They describe exactly what the app stores and who can read it, so update them when that changes: new data, new services (e.g. analytics) or payments. The contact email and the "last updated" date are in `core/config/app-info.ts`.

### Languages (poll pages)
Poll pages (`/p/…`) come in English, Hindi and Gujarati (`core/i18n`). Templates use `{{ 'English text' | t }}`; `hi.ts` and `gu.ts` map the same English text to the translation, so a missing entry simply shows English. Add a string: write it in English with the `t` pipe (placeholders like `{name}`), then add it to both dictionaries. The language is the guest's choice (header menu), else the poll's "Language of the poll page" setting, else the browser's. Names also show in Devanagari / Gujarati (`native-script.ts`); parents can correct a spelling in Edit name.

### Usage stats (Google Analytics)
`core/services/analytics.service.ts` loads Google's gtag.js in production only (not under the emulators, nor with Do Not Track / Global Privacy Control) and sends route *patterns* such as `/p/:pollId/results`, never real addresses, so poll IDs and invite tokens stay private. Events: `family_registered`, `poll_published`, `vote_cast`, `name_revealed`. People can switch it off per device on their profile, in family Settings, or on `/privacy`. The measurement ID is `firebase.measurementId` in the environments. If you add events or change what's sent, update the Privacy policy.

### How-to videos
Six short phone-sized videos (register as a couple, register a baby, create, close and reveal a poll, poll settings) are on the **How-to videos** page: public at `/how-to` (linked from the parents' sign-up page) and inside the family portal at `/family/how-to` (side menu, Getting started card, Settings). They stream from Hosting (`public/tutorials/<slug>.mp4` + `.jpg` poster, about 1.2–1.9 MB each, loaded only on play). The Spark plan allows about 360 MB of Hosting downloads a day, so keep them small; if that ever gets tight, host them on YouTube and point `features/how-to` at it.

To re-record after the screens change: `tools/tutorials/record.sh` (about 10 minutes). It records from the emulators with made-up data and updates `public/tutorials/`. See [tools/tutorials/README.md](tools/tutorials/README.md).

## 4. How it works

### Data model
See PRD §5. In addition, polls carry `babyLabel`, an admin-facing label for lists. `reveal/main` stores a snapshot of how the name did in the poll (`voteCount`, `rank`, `totalVoters`, `onBallot`, `matchedSyllable`, `nakshatraLabel`) so the public reveal page can show "18 votes (#1 on the family poll)" without reading ballots.

### One vote per person
- The vote document ID is the voter's uid, so each person has exactly one vote.
- **Changing a vote**: while the poll is open, a voter can reopen the ballot from the thank-you page (*Change my vote*, `/p/:id?change=1`) with their picks preselected; names added since they voted are marked *New since you voted*. Both `votes/{uid}` and `ballots/{uid}` are updated in one batch; the rules let only the voter change `nameIds`/`updatedAt` (plus `userAgent` on the vote), with the same min/max checks, and only while the poll is open. Recorded (proxy) votes can't be changed this way: remove and record them again.
- `votes/{uid}` (with identity, admin-only) and `ballots/{uid}` (anonymous) are written in **one batch**. The rules use `existsAfter`/`getAfter` so neither can exist without the other, and both must hold the same unique `nameIds` within min/max.
- Only verified Google accounts can vote (`sign_in_provider == 'google.com'`, `email_verified`).
- **Recorded votes** (for family members without Google): in the Voters tab, an admin or an owner of the poll's approved family can *Record a vote* with the person's name, an optional note and their picks. It's stored as `votes/proxy_<random>` (`source: 'proxy'`, `recordedByUid`, `recordedByName`, empty email) plus the usual anonymous ballot, so it counts in results like any other vote. The rules allow this only to the poll's managers, only while the poll is open, with the recorder's own uid and the same min/max checks. The voter list labels these votes "Recorded by …", and the activity log records who entered them. A recorded voter has no account, so duplicates can't be prevented; the dialog warns when the name has already voted.

### Invite-only polls (guest list)
Each poll has **Who can vote** (poll form, basics): `access` is `'open'` (anyone with the link; also what a missing field means) or `'guests'`. The family keeps one guest list for all its polls at `couples/{cid}/guests/{email}` (lower-cased Google email; `status` `approved` / `requested` / `declined`, plus `name`, `relation`, and for requests the asker's `uid` and `pollId`).
- Anyone can still open an invite-only poll, see the names and the reveal. Voting (new or changed), suggesting names and guessing need an `approved` entry for the voter's email; the rules check it with one lookup (`onGuestList`). Recorded (proxy) votes by the family are not affected, and votes cast before a poll became invite-only stay.
- A signed-in guest who isn't on the list sees *Ask to join* (name, relation). That creates their own entry as `requested` (the rules allow it only for their own email, once, from an invite-only poll of that family); the page listens to the entry and turns into the ballot as soon as the family approves.
- The family manages the list on **Guest list** (`/family/guests`; admins: couple → guests): approve or decline requests (also a bell alert), add emails in bulk or "everyone who voted before", remove people. Helpers and co-parents can moderate; viewers can only see it. Every change goes to the activity log.

### Reactions & comments on names
Per poll (poll form, basics: **Reactions & comments on names**; on for new polls, off for polls without the `reactions` field). After voting, the thank-you page (and the closed-poll page) shows *What the family thinks*: the voter's picks and every name with activity, five reactions per name (❤️ 😍 👏 🙏 🤔, one per person per name, tap again to clear) and a short comment thread (200 characters).
- `polls/{id}/reactions/{uid}`: `{ picks: { <nameId>: 'love' | 'wow' | 'clap' | 'pray' | 'hmm' } }`, one doc per person, so counting costs one read per reactor.
- `polls/{id}/comments/{autoId}`: `nameId`, `text`, `uid`, `name`, optional `relation`, `status` (`visible` / `hidden`). Comments show straight away; the family hides, shows or deletes them in the poll's Results tab (logged). Authors can delete their own.
- Rules: only people who voted (and the family) can read or write them, only while the poll is open or closed and the family has them on; the listeners wait until the vote is on the server. They never touch votes or results.

### Per-family limits
So one family can't use up the shared free quota: by default **5 babies, 10 polls and 100 names per poll** (`DEFAULT_LIMITS` in `limits.model.ts`, repeated in `firestore.rules` → `coupleLimit`). An admin can raise them for one family on the couple page (**Limits** card → `couples/{id}.limits`), and **Recount** the counters.
- `couples/{id}.babyCount` / `pollCount` move by one in the same batch as each baby or poll created; the rules refuse a new baby or poll without that, or past the limit (admins are exempt). Deleting lowers them. Older families have no `pollCount` (counted from 0) until an admin recounts.
- Names per poll are checked in the app (poll create, names editor, name ideas, approving suggestions), not in the rules: rules can't count a batch of names.
- The family sees a plain message ("You've reached the limit of 10 polls…") before any dialog opens.

### Final round (two-round polls)
After round 1 closes, the family can run **one** final round on the same link (Results tab → *Start a final round*): a shortlist of 2–5 names, picks per voter, and a closing time. Started by hand only.
- `polls/{id}.finalRound`: `{ shortlist, started, round1Voters, round1Min, round1Max, round1Tally }`. Polls without it are one-round polls (unchanged).
- Starting runs in three steps, safe to run again if interrupted: close the poll and save the shortlist (`started: false`); move every `votes` / `ballots` doc to `round1Votes` / `round1Ballots` (family only) and clear the "who voted" list; reopen on the shortlist (`started: true`, suggestions off). The final round then uses the normal `votes` / `ballots`, so results, the reveal, recorded votes and everything else work as before.
- Rules: in a final round every pick must be on the shortlist (`validNameIds`). Only co-parents and admins write the archive, and only once a final round exists.
- Voters see a *Final round* note and only the shortlist; everyone votes again. `round1Tally` (round 1 votes for the shortlisted names) is shown to them unless results are family-only.
- Family: a *Final round / Round 1* switch on the poll page for Results, Names and Voters (Round 1 is read only); the download says which round.

### Results privacy
Voter-facing results come from `ballots` (counts only). Readability is controlled by `resultsVisibility` in the rules: `after-vote`, `after-close` or `admin-only`.

### Family portal (Phase 2)
- `owners/{uid}` links one Google account to one couple. Registration writes the couple (`approvalStatus: 'pending'`) and `owners/{uid}` in one batch, and the rules check both together.
- The family portal **reuses the admin screens**. Each shell provides a `Workspace` (`features/admin/workspace.ts`): the admin one sees every couple, the family one sees one couple and is editable only when approved. The portal's couple always comes from `owners/{uid}` (route resolver), never from the URL.
- Rules: `canReadCouple` (admin or owner, any status) and `canManageCouple` (admin, or owner of an **approved** couple). A couple owner on someone else's poll matches neither, so they're an ordinary poller there. `/family/polls/:id` for another family's poll redirects to `/p/:id`.
- **Invites** (`invites/{token}`, random doc id, 7 days, one use): accepting writes `owners/{uid}`, marks the invite used and appends to `couples.ownerUids` in one batch. Max 4 people per family.
- **Notifications** (`notifications/{uid}/items`) are written by the acting client (admin → owners on approval decisions; co-owner → co-owners when someone joins). Pending suggestions and approvals show as live tasks in the bell. No Cloud Functions needed.
- **Audit log** (`auditLog`, append-only) records approvals, profile, baby, poll, name, suggestion, vote-removal, reveal and invite changes, with who did them. Entries are written right after each change (best effort); the rules stop anyone forging another role or couple.
- **Name library**: `public/data/names.json` (~380 Indian names with meaning, origin and gender) is fetched on demand, filtered by the baby's syllables and sex, and names are added to a poll in one tap. A speaker button pronounces names using the browser's speech synthesis.
- **Phase 1 compatibility**: pollers write exactly the same documents as in Phase 1. Couples without the new fields read as approved. No data migration is needed.

### Poller account (Phase 3)
- Public pages (`/`, `/p/**`, `/me/**`) share a header (`features/public/public-shell.ts`) with a theme toggle (Light / Dark / Auto) and an account menu: a dropdown on larger screens, a bottom sheet on phones.
- **My votes** (`/me/votes`) runs one collection-group query, `votes where uid == me`, and then joins each poll's public doc, its names, and (when the voter may see them) its ballots and reveal. **My suggestions** does the same with `suggestions where suggestedByUid == me`. The rules allow these `list`s only when the query filters on the caller's own uid. They need the `fieldOverrides` in `firestore.indexes.json` (collection-group scope). Votes from Phase 1 and 2 appear with no migration. Recorded (proxy) votes belong to no account and never appear.
- "Recently viewed" polls are kept in `localStorage` (`nk-recent-polls`), so the landing page can list them without loading Firebase. For first-time visitors the header shows a plain "Sign in" link, and the account menu (and Firebase) loads with `@defer` only when a saved session exists.

### Preferences & customisation (Phase 4A)
- **Comfort preferences** (theme, text size, reduce motion, high contrast, vibration) live in `PrefsService` and `localStorage` (`nk-prefs`), applied as classes on `<html>` (`nk-text-lg`, `nk-text-xl`, `nk-reduce-motion`, `nk-contrast`). They work without signing in and without Firebase: visitors who aren't signed in change them in the header's **Text & display** menu (`ComfortMenu`, deferred until idle); signed-in pollers use the account menu and Profile.
- **Sync**: for signed-in Google accounts, `PrefsSync` mirrors them to `users/{uid}` (`prefs`, `identity`, `updatedAt`). The newer side wins on first load, and later changes are uploaded after a short debounce. Rules: only the owner can read or write the doc, with checked keys and values.
- **Voter identity**: `users/{uid}.identity` holds an optional display name (e.g. "Nani (Asha)") and relation. It's copied onto `votes/{uid}` (`displayName`, `relation`) when someone votes or changes a vote, and earlier votes stay as they were.
- **Poll look**: `couples.pollLook` (`useAccent`, `pattern`) is snapshotted to each poll as `appearance` (`accent` or `null`, `pattern`), because pollers can't read couple docs. Saving the family profile updates all the couple's polls in one batch. `PollerFrame` applies it to the poller pages through CSS variables.
- **What voters see**: `poll.display` (`showDob`, `showRashi`, `showMessage`, `showVoterCount`). If it's missing, everything is shown, so Phase 1–3 polls look the same.

### Family settings (Phase 4B)
- `couples/{id}.prefs` (private): `defaults` (rules for new polls, incl. `durationDays`), `suggestions` (`autoAdd`, `blocked`), `reveal` (look). Read by `readCouplePrefs` with safe fallbacks. New polls copy the defaults and reveal look. After a save, Settings offers to update existing polls (`features/family/apply-to-polls.ts`): defaults go to drafts and open polls, but polls with votes keep their voting rules and get only display settings; the reveal look goes in full before the reveal and only shagun + blessings after it. A toast offers Undo.
- Poll fields (public, all optional): `display.nameOrder` / `showMeaning` / `showOrigin` / `showGender`, `allowVoteChange` (missing = true, checked by the vote and ballot update rules), `requireMeaning` (checked by the suggestion create rule), `revealStyle`. `reveal/main.runnersUp` is written only when the family turns runners-up on.
- **Shuffle** is keyed by poll + voter uid (FNV hash per name id), so it's stable across reloads and new names don't reorder the rest.
- **Auto-add / declined names** run in `FamilyAutomation` (family shell) while a parent has the portal open. Each suggestion is re-read from the server first, so two open devices don't act twice. No Cloud Functions.
- **Alerts** (`FamilyAlerts`) follow each parent's `users/{uid}.notify`. "New votes" and the daily summary use per-device timestamps in `localStorage`.

### Roles, cover photo, heading font, who voted (Phase 4C)
- **Roles** (`owners/{uid}.role`): `coparent` (default, so owners from before roles keep everything), `helper` (names, suggestions, recorded votes), `viewer` (read only). Invites carry the role the person joins with, and the rules check it matches. Co-parents change other people's roles on the profile page (`changed()` = `role` only, never their own). In the rules, `canManageCouple` needs a co-parent and `canModerateCouple`/`canModeratePoll` allow helpers too. Any value other than `helper`/`viewer` counts as co-parent.
- **Heading font**: `couples.pollLook.headingFont` is snapshotted to `poll.appearance.headingFont`. `PollerFrame` sets `data-font`, and Dancing Script is loaded from Google Fonts only when a page uses it.
- **Cover photo**: compressed in the browser (canvas, WebP or JPEG, ≤ 160 KB as a data URL) and stored in `polls/{id}/media/cover`, with `poll.appearance.hasCover` so pages only fetch it when it exists. Couple saves update `appearance.*` field by field so the per-poll `hasCover` survives.
- **Who voted**: `poll.display.showWhoVoted` (missing = off). Voters who opt in write `polls/{id}/voters/{uid}` (`name`, `relation`, `createdAt`) in the same batch as their vote. The rules require the vote to exist and the list to be on. Removing a vote removes the listing.

### Feedback, footer & About
- **Feedback**: signed-in Google users (pollers and families) send feedback, ideas or bug reports from the account menu. The dialog writes `feedback/{id}` (`type`, `message` 5–2000 chars, `page` path, `context`, `coupleId?`, `uid`, `email`, `name`, `userAgent`, `status: 'new'`). Rules: create only as yourself, and only admins can read, change `status` or delete. The admin inbox is `/admin/feedback`.
- **Footer**: `AppFooter` is rendered by the root app on every page, except inside the admin/family portal shells, which draw it in their content area. It doesn't load Firebase.
- **About** (`/about`): what Naamkaran is, a developer card and feedback buttons. Content lives in `core/config/app-info.ts`.

### Guess the name, blessings & keepsakes
Both are switched on per poll in the **Reveal** tab (card "Guess the name & blessings", saved straight away) and stored in `revealStyle.guessing` / `revealStyle.blessings` (`off` | `review` | `open`). Polls created before this have neither field and stay off. New polls take the family default from Settings → Name reveal, which is on for families who haven't saved one.
- **Guess the name**: while the poll is open, a voter picks one name on the thank-you page → `polls/{id}/guesses/{uid}` (`nameId`, `name`, `displayName`). Rules: only yourself, only while open and the game is on, and the name must be an active ballot name. Only the family can read guesses. When the reveal is saved (or edited), `RevealService.statsFor` adds `guesses: { total, correct, names[≤40] }` to `reveal/main`, so the public sees "3 of 4 guessed Kabir" and who, never anyone's wrong guess. Signed-in guests also see "You guessed right!".
- **Blessings wall**: after the reveal is live, a signed-in guest leaves one wish → `polls/{id}/blessings/{uid}` (`name`, `relation?`, `text` 2–280, `status`). In `review` mode it starts `pending`, in `open` mode `approved`. The public can read only `approved` ones, and an edit by the guest goes back for approval. The family (co-parents and helpers) shows, hides or pins wishes (`featured`, up to 6) in the poll's **Blessings** tab. The wall appears under the reveal once the animation finishes.
- **Reveal card**: "Download card" on the reveal page offers a tall 1080×1920 image (WhatsApp status, stories) or a 1080×1350 post, with the vote line when the family shows the numbers. On phones it opens the share sheet with the image.
- **Naming certificate** (`/p/:id/certificate`, public once revealed): an A4 page with the name, meaning, birth/rashi details (respecting the poll's display settings), naming date, voter count, the pinned blessings (or the first three), and signature lines, plus an optional page with every blessing. "Save as PDF / Print" uses the browser's print dialog, so any script prints correctly.

### Shagun (UPI QR)
Off unless the family turns it on in the reveal settings (poll's **Reveal** tab, or Settings → Name reveal as the default for new polls). With it on, `revealStyle` holds `shagun: true`, `upiId` and an optional `upiName`; with it off, those keys aren't written at all. After the reveal animation, `ShagunCard` shows a QR for `upi://pay?pa=<upiId>&pn=<upiName>&cu=INR&tn=Shagun for <name>` (no amount), a "Pay with a UPI app" link on phones, and a copy button. The payment happens in the guest's UPI app; Naamkaran never sees it.

### Insights
The poll's **Results** tab (family only) has an Insights section under the charts. It is computed in the browser by `computeInsights()` (`core/utils/insights.ts`) from data the family already loads, so it needs no new data or rules.
- **By family side**: each vote's relation maps to Mum's side (nani, nana, mama, mami, masi, masa), Dad's side (dadi, dada, kaka, kaki, fai, fua, chacha, chachi, bua), Siblings & cousins, Friends, or Didn't say. Each side shows its voter count and top 3 names.
- **Highlights** in plain words: "Mum's side loved Kiaan: 4 of 4 picked it" (a side needs at least 2 voters and 40%), both sides agreeing or leaning different ways, a tie or a close race, guesses vs votes, the best-placed suggested name, changed votes, unvoted names, and the last 24 hours.
- **Turnout**: voters, last 24 h, busiest day, average names picked, changed votes, recorded for others, and the share who said their relation.
- **Suggestions**: suggested, added, declined, waiting, and the share of picks that went to suggested names. **Guesses**: the top guesses, when the game is on.

### Reveal styles
`revealStyle.style`: `envelope` (sealed envelope, opens by itself after 3 s or on tap), `scratch` (a gold foil `ScratchCard` canvas the guest rubs off; at 45% it fades and the name plays; "Reveal without scratching" for keyboards and screen readers) or `simple` (the name straight away). With reduce motion, every style shows the name at once.

### Secret reveal
The reveal's vote numbers (`voteCount`, `rank`, `totalVoters`, `onBallot`, `runnersUp`) are a snapshot, because guests can't read ballots. They are computed from the server's latest votes when the reveal is saved or edited, refreshed after a co-parent or admin removes a vote, and re-synced whenever the poll's Reveal tab notices they no longer match the live votes (`RevealService.refreshStats`, which writes only on a real change).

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

## 6. Not built yet

The remaining backlog is in `docs/PRD-phase-2.md` §12 (ranked voting, email/push reminders, server-side tallies, per-poll OG previews, PWA, multi-language UI, …).

Phase 2 (couple self-registration with admin approval, plus a prioritised feature backlog) is specified in [`docs/PRD-phase-2.md`](docs/PRD-phase-2.md). The original spec is in [`docs/PRD.md`](docs/PRD.md).

See `PROGRESS.md` for the build checklist.
