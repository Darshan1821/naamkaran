# Build Prompt: "Naamkaran" — Baby Names Poller Web App

> Paste this whole document into your AI coding assistant. It is a complete product + technical spec. Build exactly what is described here. Where something is ambiguous, choose the simplest option that keeps the UX polished, and list your decisions in the README.

---

## 0. Role & Ground Rules for the Builder

You are a senior Angular + Firebase engineer and product designer. Build a **single Angular web app** (one project, one deployable) that has two areas: an **Admin** area and a **Poller** (public voting) area.

**Hard constraints**
- Use the **latest stable versions** of every package at build time. Check them with `npm view <pkg> version`. Do not use `next`, `rc`, or `beta` versions.
- **No test files.** Generate everything with `--skip-tests`, and set `"skipTests": true` for all schematics in `angular.json`. Do not add Karma, Jest, Vitest or Cypress setup.
- One Angular app. No Nx monorepo, no separate admin app, no micro-frontends.
- No custom backend server. Use Firebase only (Auth + Firestore + Hosting). The app must work on the **free Spark plan**. Cloud Functions are optional extras only (see §11).
- Write production-quality TypeScript in strict mode. Do not use `any` unless there's no alternative.
- Don't leave TODOs or placeholder screens. Every route in this spec must work.

---

## 1. Tech Stack

| Concern | Choice | Notes |
|---|---|---|
| Framework | **Angular** (latest stable) | Standalone components only (no NgModules), **signals** for state, **zoneless change detection**, new control flow (`@if`, `@for`, `@defer`), `inject()` over constructor DI, functional guards/resolvers, lazy-loaded routes |
| UI kit | **Angular Material** (latest, Material 3) | Custom M3 theme via `mat.theme()` and system tokens. Light and dark mode |
| Layout helpers | CSS Grid / Flexbox + Angular CDK (`BreakpointObserver`, `LayoutModule`) | Don't use `@angular/flex-layout` (deprecated) |
| Database | **Cloud Firestore** | Modular Firebase JS SDK |
| Auth | **Firebase Authentication** | Email/Password for admins, Google provider for pollers |
| Firebase bindings | **@angular/fire** (version matching the Angular major) | If AngularFire's peer deps don't support the current Angular major yet, use the **Firebase JS SDK directly** through thin injectable services (`provideAppInitializer` + `InjectionToken`s). Don't downgrade Angular |
| Charts | **ng2-charts + Chart.js** | Tree-shake by registering only the controllers you need |
| Animations | Angular's native **`animate.enter` / `animate.leave`** + CSS keyframes, plus **canvas-confetti** for the vote-success celebration | Don't use the legacy `@angular/animations` package (deprecated). Respect `prefers-reduced-motion` |
| Forms | Reactive Forms (typed) | Signal Forms are fine if they're stable in the installed version |
| Dates | Angular Material Datepicker + Timepicker with the native date adapter | |
| QR codes | `qrcode` (npm) | For share links |
| Hosting | Firebase Hosting | SPA rewrite to `index.html` |
| Fonts | Google Fonts: a soft display serif for headings (e.g. *Fraunces*) and a clean sans-serif for body text (e.g. *Plus Jakarta Sans*) | Self-host or preconnect |

---

## 2. Roles & Authentication

### 2.1 Admin
- Admins are **created manually in the Firebase Console** (Authentication → Users → Add user, email + password). The app has no admin sign-up screen.
- Authorization: a user counts as an admin only if a document exists at `admins/{uid}`. That document is also created manually in the console, e.g. `{ email, displayName, createdAt }`.
- Login page: `/admin/login`, using email + password, a "Forgot password" link (Firebase password reset email), and a show/hide password toggle.
- If someone signs in successfully but has no `admins/{uid}` document, sign them out right away and show "This account is not authorized for admin access."
- A functional `adminGuard` protects every `/admin/**` route except `/admin/login`.
- The admin session persists across reloads (`browserLocalPersistence`). Show a logout button in the top bar.

### 2.2 Poller
- A poller **must sign in with Google** (`signInWithPopup`, falling back to `signInWithRedirect` on mobile or when popups are blocked) before voting or suggesting a name.
- Only Google accounts with a **verified email** are accepted.
- **One vote per email per poll.** This is enforced in three layers:
  1. The vote document ID is the poller's `uid` (`polls/{pollId}/votes/{uid}`). Keep Firebase Auth's default "one account per email address" setting, which maps one uid to one email.
  2. Firestore rules allow **create only**. Updates are blocked, so a vote can't be changed after submission.
  3. The UI checks for an existing vote after sign-in and shows the "already voted" state instead of the ballot.
- The poller sees their signed-in Google avatar and email, with a "Not you? Switch account" option.

---

## 3. Information Architecture & Routes

```
/                                  → Friendly landing page ("Have a poll link? Open it to vote") + small "Admin" link in the footer
/p/:pollId                         → Poller page (public link; asks for Google sign-in before voting)
/p/:pollId/thank-you               → Post-vote confirmation + live results (also shown if already voted)
/p/:pollId/results                 → Live results for voters who have voted (and for everyone once the poll is closed, if enabled)
/p/:pollId/reveal                  → Final name reveal page (public, no sign-in needed; countdown before reveal time)
/admin/login                       → Admin login
/admin                             → Admin shell (side nav + top bar), redirects to /admin/dashboard
  /admin/dashboard                 → Poll stats dashboard (overview across all polls)
  /admin/couples                   → Couples list
  /admin/couples/:coupleId         → Couple detail: info + babies list
  /admin/couples/:coupleId/babies/:babyId → Baby detail: astro details, name list, polls
  /admin/polls                     → All polls list (filter by couple, status)
  /admin/polls/:pollId             → Single poll: live results, voters, name list, share panel
  /admin/suggestions               → Moderation queue for suggested names (all polls)
**                                 → Styled 404
```

Lazy-load the admin and poller feature routes separately, so pollers never download admin code (charts, tables, etc.).

---

## 4. Domain Rules: Rashi, Nakshatra, Pada → Name Letters

### 4.1 Behaviour
- On the baby form, **Rashi** (moon sign) is a dropdown with the 12 rashis.
- **Nakshatra** is a dropdown **filtered by the selected Rashi**, so it only shows nakshatras that fall in that rashi.
- **Pada** (quarter 1–4) is an optional dropdown, filtered to the padas valid for that Rashi + Nakshatra pair.
- **Recommended starting syllables** are computed automatically:
  - If a pada is chosen → that pada's single syllable.
  - If no pada is chosen → all syllables of the nakshatra's padas that fall inside the selected rashi.
- The admin can **override or extend** the computed syllables with editable chips (add/remove), because families often follow their own traditions. Store both `computedSyllables` and `finalSyllables`.
- On the **poller page**, show the final syllables prominently (e.g. "Names starting with: **Chu · Che · Cho · La**").
- In the admin name list, show a "✓ Matches syllables" badge or a subtle "Doesn't match" hint on each name. This is informational only and never blocks anything.
- Display labels in this format: `Mesha (Aries)`, `Ashwini`, etc. Store canonical English keys such as `mesha` and `ashwini`.

### 4.2 Static reference data (put this in `src/app/core/data/jyotish.data.ts`)

**Nakshatra → pada syllables (padas 1–4)**

| # | Nakshatra | P1 | P2 | P3 | P4 |
|---|---|---|---|---|---|
| 1 | Ashwini | Chu | Che | Cho | La |
| 2 | Bharani | Li | Lu | Le | Lo |
| 3 | Krittika | A | I | U | E |
| 4 | Rohini | O | Va | Vi | Vu |
| 5 | Mrigashira | Ve | Vo | Ka | Ki |
| 6 | Ardra | Ku | Gha | Ng | Chha |
| 7 | Punarvasu | Ke | Ko | Ha | Hi |
| 8 | Pushya | Hu | He | Ho | Da |
| 9 | Ashlesha | Di | Du | De | Do |
| 10 | Magha | Ma | Mi | Mu | Me |
| 11 | Purva Phalguni | Mo | Ta | Ti | Tu |
| 12 | Uttara Phalguni | Te | To | Pa | Pi |
| 13 | Hasta | Pu | Sha | Na | Tha |
| 14 | Chitra | Pe | Po | Ra | Ri |
| 15 | Swati | Ru | Re | Ro | Ta |
| 16 | Vishakha | Ti | Tu | Te | To |
| 17 | Anuradha | Na | Ni | Nu | Ne |
| 18 | Jyeshtha | No | Ya | Yi | Yu |
| 19 | Mula | Ye | Yo | Bha | Bhi |
| 20 | Purva Ashadha | Bhu | Dha | Pha | Dha |
| 21 | Uttara Ashadha | Bhe | Bho | Ja | Ji |
| 22 | Shravana | Ju / Khi | Je / Khu | Jo / Khe | Gha / Kho |
| 23 | Dhanishta | Ga | Gi | Gu | Ge |
| 24 | Shatabhisha | Go | Sa | Si | Su |
| 25 | Purva Bhadrapada | Se | So | Da | Di |
| 26 | Uttara Bhadrapada | Du | Tha | Jha | Gya |
| 27 | Revati | De | Do | Cha | Chi |

**Rashi → nakshatra padas covered**

| Rashi | Nakshatras (padas) |
|---|---|
| Mesha (Aries) | Ashwini 1–4, Bharani 1–4, Krittika 1 |
| Vrishabha (Taurus) | Krittika 2–4, Rohini 1–4, Mrigashira 1–2 |
| Mithuna (Gemini) | Mrigashira 3–4, Ardra 1–4, Punarvasu 1–3 |
| Karka (Cancer) | Punarvasu 4, Pushya 1–4, Ashlesha 1–4 |
| Simha (Leo) | Magha 1–4, Purva Phalguni 1–4, Uttara Phalguni 1 |
| Kanya (Virgo) | Uttara Phalguni 2–4, Hasta 1–4, Chitra 1–2 |
| Tula (Libra) | Chitra 3–4, Swati 1–4, Vishakha 1–3 |
| Vrishchika (Scorpio) | Vishakha 4, Anuradha 1–4, Jyeshtha 1–4 |
| Dhanu (Sagittarius) | Mula 1–4, Purva Ashadha 1–4, Uttara Ashadha 1 |
| Makara (Capricorn) | Uttara Ashadha 2–4, Shravana 1–4, Dhanishta 1–2 |
| Kumbha (Aquarius) | Dhanishta 3–4, Shatabhisha 1–4, Purva Bhadrapada 1–3 |
| Meena (Pisces) | Purva Bhadrapada 4, Uttara Bhadrapada 1–4, Revati 1–4 |

Model this as typed constants (`RASHIS`, `NAKSHATRAS`, `RASHI_PADA_MAP`) and a pure function `getSyllables(rashi, nakshatra, pada?) => string[]`. When a syllable has alternatives (Shravana), split them into separate chips. Remove duplicates across padas.

---

## 5. Data Model (Firestore)

Use `serverTimestamp()` for every timestamp. Store all emails in lowercase.

```
admins/{uid}
  email, displayName, createdAt                         // created manually

couples/{coupleId}
  partner1Name, partner2Name, familyName?, email?, phone?, city?, notes?,
  coverColor (string token for avatar/card accent),
  babyCount (number, kept in sync on add/delete),
  createdAt, updatedAt, createdBy

couples/{coupleId}/babies/{babyId}
  nickname? (e.g. "Baby Sharma #2"), sex ('male' | 'female' | 'unspecified'),
  dob (Timestamp, date), tob (string 'HH:mm', 24h), placeOfBirth?,
  rashi, nakshatra, pada? (1-4),
  computedSyllables: string[], finalSyllables: string[],
  finalName? (set when the family decides), status ('naming' | 'named'),
  photoUrl? (optional, external URL only — no Storage needed),
  createdAt, updatedAt

polls/{pollId}                                          // top-level so the share link is just /p/{pollId}
  coupleId, babyId,
  // denormalized snapshot for the public page (pollers can't read couples/babies):
  title (e.g. "Help us name our little one!"), message? (welcome note from parents),
  coupleDisplayName, babySex, babyDob, rashiLabel, nakshatraLabel, syllables: string[],
  status ('draft' | 'open' | 'closed'),
  opensAt?, closesAt?,
  minSelections (default 1), maxSelections (default 5),
  allowSuggestions (bool, default true), maxSuggestionsPerUser (default 3),
  resultsVisibility ('after-vote' | 'after-close' | 'admin-only', default 'after-vote'),
  resultsMode ('full' | 'top3', default 'full'),           // full leaderboard or only the top 3
  revealStatus ('none' | 'scheduled' | 'revealed', default 'none'),
  revealAt? (Timestamp — public, drives the countdown; it contains no name),
  createdAt, updatedAt

polls/{pollId}/ballots/{uid}                            // anonymous copy of each vote, used for voter-facing results
  nameIds: string[], createdAt                          // NO email, NO name, NO photo

polls/{pollId}/reveal/main                              // the secret: only readable once revealed (see rules)
  finalName, meaning?, origin?, revealMessage? (note from the parents),
  babyPhotoUrl? (external URL), revealAt (Timestamp), revealedBy, createdAt, updatedAt

polls/{pollId}/names/{nameId}
  name, nameLower, meaning?, origin? (Sanskrit, Tamil, …), gender ('boy'|'girl'|'unisex'),
  startsWithSyllable (bool, computed on save), source ('admin' | 'suggestion'),
  suggestedByEmail?, order (number for manual sort), isActive (bool), createdAt

polls/{pollId}/votes/{uid}                              // doc id = voter uid → one vote per account
  uid, email, displayName, photoURL,
  nameIds: string[] (unique, min..max), createdAt, userAgent?

polls/{pollId}/suggestions/{suggestionId}
  name, nameLower, meaning?, note?,
  suggestedByUid, suggestedByEmail, suggestedByName,
  status ('pending' | 'approved' | 'rejected'), reviewedBy?, reviewedAt?, rejectReason?,
  createdAt
```

**Why `votes` and `ballots` are separate:** `votes` holds the voter's identity (email, name, photo) and only admins can read it. `ballots` holds just the chosen name IDs, so other voters can be allowed to read it for live results without exposing who voted for what. The poller writes both documents in **one batched write**, and the rules use `existsAfter()` so neither can exist without the other. Results are counted on the client from `ballots`. This works on the free Spark plan with no Cloud Functions, and is fine at family scale (up to about 2,000 votes per poll).

**Why the reveal lives in its own sub-document:** the poll doc is public, so the final name must not be stored there before the reveal. `reveal/main` has a rule that only allows reading once `request.time >= revealAt`. This lets an admin **schedule** a reveal (e.g. the naming-ceremony time) with no backend, and nobody can read the name early, even through the Firestore API.

**Why polls are top-level:** a couple can have several babies, and each baby can have more than one poll over time (e.g. a first shortlist and then a final round). The poll document holds a **read-only snapshot** of the baby details the public needs, so pollers never get read access to private couple data. If the admin edits the baby's astro details, ask "Update the 3 linked polls too?" and update the snapshots in a batch.

**Indexes:** add `firestore.indexes.json` with composite indexes for `polls` (`coupleId` + `createdAt desc`), (`status` + `createdAt desc`), and a collection-group index on `suggestions` (`status` + `createdAt desc`).

---

## 6. Firestore Security Rules

Write complete `firestore.rules`. They must enforce at least the following:

```
rules_version = '2';
service cloud.firestore {
  match /databases/{db}/documents {
    function signedIn() { return request.auth != null; }
    function isAdmin() { return signedIn() && exists(/databases/$(db)/documents/admins/$(request.auth.uid)); }
    function isGoogleVoter() {
      return signedIn()
        && request.auth.token.firebase.sign_in_provider == 'google.com'
        && request.auth.token.email_verified == true;
    }
    function poll(pollId) { return get(/databases/$(db)/documents/polls/$(pollId)).data; }
    function pollOpen(pollId) {
      let p = poll(pollId);
      return p.status == 'open' && (!('closesAt' in p) || p.closesAt == null || request.time < p.closesAt);
    }

    match /admins/{uid} {
      allow read: if signedIn() && request.auth.uid == uid;
      allow write: if false;                       // console only
    }

    match /couples/{coupleId} {
      allow read, write: if isAdmin();
      match /babies/{babyId} { allow read, write: if isAdmin(); }
    }

    match /polls/{pollId} {
      allow get: if isAdmin() || resource.data.status in ['open', 'closed'];   // public page can render pre-login
      allow list, create, update, delete: if isAdmin();

      match /names/{nameId} {
        allow read: if isAdmin() || poll(pollId).status in ['open', 'closed'];
        allow write: if isAdmin();
      }

      match /votes/{uid} {
        allow get: if isAdmin() || (signedIn() && request.auth.uid == uid);
        allow list: if isAdmin();
        allow create: if isGoogleVoter()
          && request.auth.uid == uid
          && pollOpen(pollId)
          && request.resource.data.keys().hasOnly(['uid','email','displayName','photoURL','nameIds','createdAt','userAgent'])
          && request.resource.data.uid == uid
          && request.resource.data.email == request.auth.token.email.lower()
          && request.resource.data.nameIds is list
          && request.resource.data.nameIds.size() >= poll(pollId).minSelections
          && request.resource.data.nameIds.size() <= poll(pollId).maxSelections
          && request.resource.data.createdAt == request.time
          && existsAfter(/databases/$(db)/documents/polls/$(pollId)/ballots/$(uid))
          && getAfter(/databases/$(db)/documents/polls/$(pollId)/ballots/$(uid)).data.nameIds == request.resource.data.nameIds;
        allow update: if false;                    // votes are final
        allow delete: if isAdmin();                // admin can remove a spam/test vote (delete its ballot in the same batch)
      }

      // Anonymous ballots for voter-facing results
      function hasVoted() { return signedIn() && exists(/databases/$(db)/documents/polls/$(pollId)/votes/$(request.auth.uid)); }
      function resultsVisible() {
        let p = poll(pollId);
        return (p.resultsVisibility == 'after-vote' && hasVoted())
            || (p.resultsVisibility in ['after-vote', 'after-close'] && p.status == 'closed');
      }
      match /ballots/{uid} {
        allow read: if isAdmin() || resultsVisible() || (signedIn() && request.auth.uid == uid);
        allow create: if isGoogleVoter()
          && request.auth.uid == uid
          && pollOpen(pollId)
          && request.resource.data.keys().hasOnly(['nameIds', 'createdAt'])
          && request.resource.data.createdAt == request.time
          && existsAfter(/databases/$(db)/documents/polls/$(pollId)/votes/$(uid));
        allow update: if false;
        allow delete: if isAdmin();
      }

      // Final name reveal: unreadable until the reveal time
      match /reveal/{docId} {
        allow read: if isAdmin() || (resource != null && request.time >= resource.data.revealAt);
        allow write: if isAdmin();
      }

      match /suggestions/{sid} {
        allow get: if isAdmin() || (signedIn() && resource.data.suggestedByUid == request.auth.uid);
        allow list: if isAdmin() || (signedIn() && resource.data.suggestedByUid == request.auth.uid);
        allow create: if isGoogleVoter()
          && pollOpen(pollId)
          && poll(pollId).allowSuggestions == true
          && request.resource.data.suggestedByUid == request.auth.uid
          && request.resource.data.status == 'pending'
          && request.resource.data.name is string
          && request.resource.data.name.size() >= 2 && request.resource.data.name.size() <= 40
          && request.resource.data.createdAt == request.time;
        allow update, delete: if isAdmin();
      }
    }
  }
}
```

Also enforce `maxSuggestionsPerUser` and duplicate-name checks on the client. Show friendly error messages for every rule rejection (map `permission-denied` to plain language).

---

## 7. Admin Area — Detailed Requirements

### 7.1 Shell
- Material sidenav: permanent on desktop, a drawer on mobile. Items: Dashboard, Couples, Polls, Suggestions (with a **badge showing the pending count**, updated in real time).
- Top bar: app logo/wordmark, breadcrumb, light/dark toggle, admin avatar menu (email, Logout).
- Use a global snackbar service for success/error toasts, and a reusable confirm dialog for destructive actions.

### 7.2 Dashboard (`/admin/dashboard`) — poll stats
- **KPI tiles** (animated count-up): Total couples · Total babies · Open polls · Total votes · Unique voters · Pending suggestions.
- **Poll selector** (autocomplete: "Couple — Baby — Poll title"). Defaults to the most recent open poll.
- For the selected poll:
  - **Horizontal bar chart**: votes per name, sorted descending, with the top 3 highlighted (🥇🥈🥉).
  - **Line chart**: cumulative votes over time (grouped by day or hour).
  - **Doughnut chart**: share of votes held by the top 5 names vs. "Others".
  - **Leaderboard table**: rank, name, meaning, votes, % of voters, and whether it matches the syllables.
  - **Recent activity feed**: "Priya (pri…@gmail.com) voted for 3 names · 2m ago".
- All data updates **in real time** (Firestore `onSnapshot` → signals).
- Stats are computed client-side from the `votes` subcollection. That's fine at family scale; design it for up to about 2,000 votes per poll. Count each name's tally from `nameIds`.
- Empty states use a friendly illustration and a call to action (e.g. "No votes yet — share your poll link").

### 7.3 Couples (`/admin/couples`)
- Card grid or table toggle, with search (by partner names or city), sort, and pagination.
- Each card shows partner names, city, an initials avatar with the accent colour, a babies count, and quick actions (View, Edit, Delete).
- **Create/Edit Couple** dialog: partner 1 name*, partner 2 name*, family name, email, phone, city, notes, accent colour picker (6 preset tokens).
- Deleting a couple that has babies or polls requires typing the couple name to confirm. The delete cascades: babies → polls → names/votes/suggestions, using batched deletes in chunks of 500 or fewer.

### 7.4 Couple detail & Babies (`/admin/couples/:coupleId`)
- Header card with the couple's info and an edit button.
- **Babies list**: a couple can have **multiple babies**. Each baby card shows a sex icon/colour, DOB, time of birth, Rashi/Nakshatra/Pada, syllable chips, status (Naming / Named), and its number of polls.
- **Add/Edit Baby** dialog or page:
  - Nickname (optional), **Sex*** (Male / Female / Prefer not to say, as a button toggle).
  - **Date of birth*** (datepicker, no future dates) and **Time of birth*** (timepicker, 12h display, stored as 24h).
  - Place of birth (optional text).
  - **Rashi*** dropdown → **Nakshatra*** dropdown (filtered) → **Pada** dropdown (optional, filtered).
  - A live **"Suggested starting letters"** preview card that updates as the selections change, with editable chips (add a custom syllable, remove one, "Reset to computed").
  - Final name (optional) and status.
- Changing the Rashi resets the Nakshatra and Pada when they're no longer valid.

### 7.5 Baby detail (`/admin/couples/:coupleId/babies/:babyId`)
- Summary of the astro details and syllables.
- **Polls for this baby**: list them, plus a "Create poll" button.
- **Create Poll** stepper (`mat-stepper`):
  1. **Basics**: title, welcome message from the parents, open/close date-times (optional).
  2. **Rules**: min and max selections per voter (default 1–5), allow suggestions (toggle), max suggestions per user, **results visibility** (radio: "Right after they vote" (default) / "Only after the poll closes" / "Only me (admin)"), and **results detail** ("Full leaderboard" / "Top 3 only").
  3. **Names**: add names one at a time (name*, meaning, origin, gender) **or bulk-paste** (one per line, with `Name - meaning` supported). Show a syllable-match badge for each name, drag to reorder (CDK drag-drop), and warn about duplicates (case-insensitive).
  4. **Review & publish**: save as Draft or Publish (Open).

### 7.6 Poll detail (`/admin/polls/:pollId`)
Use tabs:
- **Results** — the same charts as the dashboard, scoped to this poll.
- **Names** — CRUD, reorder, activate/deactivate (inactive names are hidden from pollers but keep their past votes).
- **Voters** — a table of display name, email, avatar, chosen names, and timestamp. It has search, sorting and **Export CSV**. A "Remove vote" action (confirm dialog) handles spam or test entries.
- **Suggestions** — the pending/approved/rejected queue for this poll (same component as §7.7).
- **Share** — see §7.8.
- **Reveal** — see §7.9.
- **Settings** — edit the poll rules, results visibility and status (Draft → Open → Closed, and Reopen), or delete the poll.

### 7.7 Suggestions moderation (`/admin/suggestions`)
- Uses a collection-group query across all polls, with filter chips: Pending (default) / Approved / Rejected, plus a poll filter.
- Each row shows the suggested name, meaning, the suggester's note, who suggested it and when, which poll and baby it's for, a syllable-match badge, and a duplicate warning if the name already exists.
- Actions:
  - **Approve**: optionally edit the name/meaning first, then create a `names` doc in a batch (`source: 'suggestion'`, `suggestedByEmail`) and mark the suggestion approved. The name shows up for pollers immediately.
  - **Reject**: optional reason.
  - **Bulk approve/reject** with checkboxes.

### 7.8 Shareable poll link
- Link format: `https://<host>/p/{pollId}`. The `pollId` is Firestore's auto-generated ID, so it can't be guessed.
- The share panel includes:
  - The link in a read-only field with **Copy** (clipboard + snackbar).
  - A **QR code** (downloadable as PNG).
  - A **WhatsApp share** button (`https://wa.me/?text=…` with a warm pre-filled message), plus the **Web Share API** on supported devices.
  - Status chip and a warning if the poll is still in Draft ("Pollers can't open this link until you publish").
- Optional: set Open Graph meta tags (title, description) so link previews look nice.

### 7.9 Final name reveal (admin)
Reached from the poll's **Reveal** tab, and from a "Reveal name" action on the baby detail page.
- **Pick the final name**: an autocomplete over the poll's names (showing each name's vote count and rank) **or** free text (the family may choose a name that wasn't on the ballot). Fields: final name*, meaning, origin, a message from the parents (e.g. "Thank you for helping us choose…"), and an optional baby photo URL.
- **When to reveal**: "Reveal now" or "Schedule" (date-time picker, e.g. the naming-ceremony time).
- **Live preview**: renders the actual reveal page component in a dialog or iframe so the admin can see exactly what guests will see, including the animation.
- **On save**, in one batch:
  - Write `polls/{pollId}/reveal/main` with `revealAt`.
  - Set `revealStatus` on the poll (`'scheduled'` or `'revealed'`) and the public `revealAt`. Also **close the poll** if it's still open (ask to confirm).
  - Update the baby: `finalName`, `status: 'named'`.
  - If the baby has other polls, ask "Apply this reveal to the other 2 polls for this baby too?" and copy it to them.
- After a reveal, the admin can edit the message or photo, or **undo the reveal** (deletes `reveal/main` and resets `revealStatus`), with a confirm dialog.
- Share panel for the reveal: copy `/p/{pollId}/reveal`, QR code, and a WhatsApp message ("🎉 Our little one has a name! Find out here…").

---

## 8. Poller Area — Detailed Requirements

### 8.1 Flow
1. **Open the link** `/p/:pollId`. Fetch the poll with a single `get`; no sign-in is needed to view the hero section.
   - Not found → a friendly 404 ("This poll link doesn't look right").
   - Draft → "This poll isn't open yet."
   - Closed → "Voting has closed. Thank you!" plus the results, if `resultsVisibility` allows it.
   - `revealStatus` is `'scheduled'` → show a "The name will be revealed in 2d 4h 13m" countdown card linking to the reveal page.
   - `revealStatus` is `'revealed'` → redirect to `/p/:pollId/reveal`.
2. **Hero section**: soft gradient background, the couple's display name ("Ananya & Rohan are expecting your help!"), the parents' welcome message, and a baby info card (sex icon, DOB, Rashi · Nakshatra). Show the **starting syllables as large pill chips**: "Names starting with **Chu · Che · Cho · La**". Include a countdown if `closesAt` is set.
3. **Sign-in gate**: a prominent "Continue with Google" button (official Google button styling guidelines) with one line explaining why: "So each person votes only once. We only see your name and email."
4. After sign-in, check `votes/{uid}`:
   - **Already voted** → redirect to the thank-you page, which shows their picks: "You voted for: Aarav, Advik, Atharv".
   - **Not voted** → show the ballot.
5. **Ballot**:
   - A responsive grid of **name cards** showing the name in large type, its meaning, origin and gender tag. Names that came from suggestions get a "Suggested by family" tag.
   - **Multi-select**: tapping a card toggles it, with a checkmark and a scale/glow animation.
   - Search box, plus filter chips by starting syllable (from the poll's syllables) and by gender.
   - A **sticky bottom bar** shows "3 of max 5 selected", the selected names as removable chips, and a **"Submit vote"** button that's disabled until the minimum is met. Selections are capped at the maximum, with a gentle shake and a snackbar when the cap is hit.
   - The confirm dialog lists the chosen names and says "Votes can't be changed after submitting."
   - On submit, write `votes/{uid}` **and** `ballots/{uid}` in a single batched write. Then fire **confetti** and route to the thank-you page.
6. **Suggest a name** (if allowed): a secondary button or FAB opens a dialog with name*, meaning, and a note to the parents. Validate with a regex for letters, spaces, hyphens and apostrophes (2–40 characters), check against existing names (case-insensitive), and enforce the per-user limit. On success, show "Thanks! The parents will review your suggestion." The poller can see their own suggestions and their status in a small "Your suggestions" list. A poller can suggest names **before or after voting**.
7. **Thank-you page**: a warm illustration, the voter's picks, "Share this poll with family" (WhatsApp/copy), and a suggestion button if it's still allowed. Below that, the **live results** section (§8.3) is shown if visibility allows it. Otherwise show "Results will be shared when the poll closes" or "The parents are keeping results private 🤫".

### 8.3 Results after voting (poller)
Shown on the thank-you page and at `/p/:pollId/results`. Visible according to `resultsVisibility`:
- `after-vote`: to anyone who has voted, while the poll is open; to everyone with the link once it's closed (no sign-in needed).
- `after-close`: to everyone once the poll is closed.
- `admin-only`: never shown to pollers.

Content:
- **Animated leaderboard**: horizontal bars that grow on enter, ordered by votes, with 🥇🥈🥉 on the top 3. Each row shows the name, its meaning, the vote count and the % of voters. With `resultsMode: 'top3'`, show only the top 3 plus "and N more names".
- **"Your picks" highlight**: the voter's chosen names are marked with a heart and a "Your pick" tag, and there's a line like "2 of your picks are in the top 5!".
- **Totals**: "42 family members have voted". The counts update **in real time** (`onSnapshot` on `ballots`), and rows smoothly re-order when ranks change (FLIP animation via `animate.enter`/CSS transitions).
- Inactive names are excluded. Ties share a rank.
- The page never shows voter identities. Only counts are displayed.
- If a reveal is scheduled, show the countdown card with a link to the reveal page.

### 8.4 Final name reveal page (`/p/:pollId/reveal`)
This is a **public page: no sign-in needed** to view it, so the link can be forwarded to anyone. It's the emotional peak of the app, so give it the most polish.

States:
1. **Not yet scheduled** (`revealStatus: 'none'`): "The name hasn't been revealed yet. Stay tuned!" plus a link back to the poll.
2. **Scheduled, before `revealAt`**: a full-screen **countdown** (days : hours : minutes : seconds) over the hero gradient and mandala pattern, with the couple's name, the baby info card and "Add to calendar" (a downloadable `.ics` file). When the countdown hits zero, fetch `reveal/main` automatically (retry a couple of times for clock skew) and play the reveal without a page reload.
3. **Revealed**: the reveal experience:
   - **Pre-reveal moment**: a closed envelope or a decorated curtain/diya card with "Tap to reveal" (auto-plays after 3s if nobody taps; skipped entirely with `prefers-reduced-motion`).
   - **Reveal animation**: the envelope opens or the curtain parts, the name appears **letter by letter** in a large display serif with a shimmer/gold gradient, then a **burst of confetti** (marigold, rose and sage colours) and petals falling softly.
   - **Below the fold**: the name's meaning and origin, the starting syllable it matches (e.g. "Begins with *A* — from Krittika nakshatra"), the parents' message, and the baby photo if provided.
   - **Poll tie-in**: "This name received 18 votes (#1 on the family poll)". If the name wasn't on the ballot, say "A special choice by the parents 💛". If the visitor is signed in and voted for it: "You picked this name! 🎉".
   - **Share**: WhatsApp, Web Share, copy link, and **"Download card"**, which renders a pretty announcement card (name, meaning, date) to a PNG via `<canvas>` for sending on WhatsApp.
   - "Replay reveal" button.
- Set Open Graph meta tags so the link preview reads "🎉 Meet our little one!" and **does not leak the name** in the preview.

### 8.2 Edge cases
- The poll closes while the poller is on the ballot → submission fails gracefully: "Sorry, this poll just closed."
- Popup blocked → fall back to redirect sign-in.
- Rule rejection on vote create (e.g. already voted from another tab) → show the "already voted" state.
- An admin views a poll link while signed in as admin → show a banner "You're signed in as admin. Sign in with Google to vote as a guest."
- Offline → enable Firestore persistent cache. Show an offline banner and block submission until the connection returns.

---

## 9. Design & UX Direction

**Mood:** warm, joyful, family-celebration, and slightly traditional Indian without being kitschy. It should feel like a premium invitation card, not an enterprise dashboard.

- **Palette (M3 custom theme):** primary soft saffron/marigold (`#E8A33D`), secondary blush rose (`#E9A6A6`), tertiary sage (`#8FB9A8`), neutral warm ivory backgrounds (`#FFF9F2`), deep plum text (`#3B2A3F`). The dark mode is a deep plum/indigo with the same accents. Boy/girl/unisex tags use subtle sky/rose/sage tints rather than loud blue/pink.
- **Typography:** a display serif for names and headings (names are the hero, so render them big, e.g. 28–40px on cards), and a sans-serif for UI.
- **Details:** generous whitespace, 16–24px rounded corners, soft elevation, and a subtle mandala or rangoli SVG pattern at low opacity in the hero and on empty states. Use Material Symbols (Rounded) icons.
- **Motion:** page fades and slides on route change, staggered card entrance, a card select "pop", a count-up on KPI tiles, chart animations on load, and confetti on vote success. Every animation must honor `prefers-reduced-motion`.
- **Responsive:** mobile-first. Most pollers will open the link from WhatsApp on a phone, so the poller page must be excellent at 360–414px. The admin area must be fully usable on a tablet and comfortable on desktop.
- **Accessibility:** WCAG 2.2 AA contrast, full keyboard navigation (name cards are toggle buttons with `aria-pressed`), visible focus rings, labelled form fields, and `aria-live` announcements for the selection count.
- **Loading & empty states:** skeleton loaders (not spinners) for lists and cards, plus illustrated empty states with a clear call to action.
- **Microcopy:** friendly and human ("Pick your favourites — you can choose up to 5"). Use Indian English spelling (favourite, colour) consistently.

---

## 10. Project Structure

```
src/
  app/
    app.config.ts            // provideZonelessChangeDetection, provideRouter(withComponentInputBinding, withViewTransitions), Firebase providers, Material defaults
    app.routes.ts
    core/
      data/jyotish.data.ts   // RASHIS, NAKSHATRAS, RASHI_PADA_MAP, getSyllables()
      models/                // Couple, Baby, Poll, PollName, Vote, Suggestion interfaces
      services/              // auth.service, couples.service, babies.service, polls.service, votes.service, suggestions.service, theme.service, toast.service
      guards/                // adminGuard, adminLoginRedirectGuard
      utils/                 // csv-export, firestore-converters, error-messages, date-utils
    shared/
      components/            // confirm-dialog, empty-state, page-header, kpi-tile, syllable-chips, name-card, skeleton, qr-share
      pipes/                 // relative-time, initials
    features/
      landing/
      admin/
        shell/  login/  dashboard/  couples/  babies/  polls/  suggestions/
      poller/
        poll-page/  thank-you/  results/  reveal/  suggest-dialog/  confirm-vote-dialog/
      // shared reveal component is reused by the admin preview dialog (§7.9)
    styles/
      _theme.scss  _tokens.scss  _typography.scss
  environments/
    environment.ts / environment.development.ts   // firebase config
firebase.json  .firebaserc  firestore.rules  firestore.indexes.json
README.md
```

- Services expose **signals** (`toSignal` from Firestore observables, or `onSnapshot` wrapped in a signal), and components stay thin.
- Use typed Firestore converters for every collection.
- Every component uses `ChangeDetectionStrategy.OnPush`.

---

## 11. Optional / Phase-2 (build only if cheap; otherwise list in the README)

> **Superseded:** Phase 2 is now fully specified in [`PRD-phase-2.md`](PRD-phase-2.md) (couple self-registration, approval and scoped couple portal, plus the prioritised backlog). The items below are kept for history and appear in that backlog.

- **Server-side vote tallies** via a Cloud Function (Blaze plan) that keeps a `stats/summary` doc up to date. This is only needed if a poll grows well beyond about 2,000 votes; Phase 1 counts `ballots` on the client.
- **App Check** (reCAPTCHA Enterprise) to reduce abuse.
- **Server-rendered Open Graph previews** per poll (would need SSR or a function).
- **PWA** (installable admin).
- **Multi-language UI** (English / Hindi / Tamil, etc.).

---

## 12. Setup, Config & Deliverables

1. `ng new` with SCSS, routing, SSR **off** (static SPA on Firebase Hosting), `--skip-tests`, and zoneless.
2. `ng add @angular/material` (custom theme), then install `@angular/fire` (or `firebase`), `ng2-charts`, `chart.js`, `canvas-confetti` (+ `@types/canvas-confetti`), and `qrcode` (+ `@types/qrcode`).
3. Firebase config lives in `environment*.ts` and is read in `app.config.ts`.
4. `firebase.json`: Hosting `dist/<app>/browser`, SPA rewrite `** → /index.html`, long-cache headers for hashed assets, Firestore rules/indexes paths.
5. **README.md** must include:
   - Firebase project setup: enable the Email/Password and Google providers, add the authorized domains, create the Firestore database (production mode), deploy the rules and indexes.
   - **How to create an admin**: add the user in Authentication → copy their UID → create `admins/{UID}` in Firestore with `{ email, displayName, createdAt }`.
   - Local dev (`ng serve`), build, and deploy (`firebase deploy --only hosting,firestore`) commands.
   - Optionally, how to use the Firebase Emulator Suite locally.
   - The decisions or assumptions you made.
6. The build must pass `ng build` with **zero errors and zero warnings** (keep the initial bundle within the default budgets; lazy-load the charts).

---

## 13. Acceptance Checklist

- [ ] An admin created in the Firebase console (with an `admins/{uid}` doc) can log in; any other account is rejected.
- [ ] An admin can create, edit and delete couples, and add **multiple babies** per couple.
- [ ] The baby form has a Rashi dropdown → filtered Nakshatra dropdown → optional Pada, with live, editable syllable chips.
- [ ] An admin can create a poll for a specific couple + baby, add names (single and bulk), publish it, and **copy/QR/WhatsApp-share** its link.
- [ ] A poller opening the link sees the couple, baby details and **starting syllables** before signing in.
- [ ] A poller must sign in with **Google** to vote or suggest.
- [ ] A poller can select **multiple names** (within min/max) and submit **exactly once**. A second attempt (another tab or device, same email) is blocked by the rules and shown as "already voted".
- [ ] A poller can suggest new names. They appear as **pending** in the admin moderation queue, and once approved they appear on the ballot in real time.
- [ ] The admin dashboard shows live KPIs, bar/line/doughnut charts, a leaderboard, the voter list and CSV export.
- [ ] Polls can be Draft / Open / Closed, and each state shows the correct poller screen.
- [ ] After voting, a poller sees **live results** (animated leaderboard with their own picks highlighted), following the poll's visibility setting. No voter identities are ever exposed to pollers.
- [ ] Each vote writes both `votes/{uid}` and `ballots/{uid}` atomically; the rules reject either one written alone.
- [ ] An admin can choose the final name (from the ballot or free text), reveal it now or schedule it, preview it, and undo it.
- [ ] The **reveal page** shows a countdown before the reveal time and plays the reveal animation automatically when it hits zero. The name can't be read early through the Firestore API, and the link preview doesn't leak it.
- [ ] The reveal page works signed out, shows vote stats for the name, and offers WhatsApp share and a downloadable PNG announcement card.
- [ ] Polished on mobile (360px) and desktop, light and dark mode, reduced-motion respected, no console errors.
- [ ] No test files anywhere in the repo.
