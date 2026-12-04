# Naamkaran — Phase 3 PRD: Poller profile & "My votes"

> Extends [`PRD.md`](PRD.md) (Phase 1) and [`PRD-phase-2.md`](PRD-phase-2.md) (Phase 2), both built. Everything there still applies: one Angular app, Firebase only, **free Spark plan**, latest stable packages, no test files, strict TypeScript, zero-warning build within the default budgets. This document only describes what changes.

---

## 0. Summary

Today a poller only exists inside one poll: they open a link, sign in with Google, vote, and the app forgets about them until they open another link. In Phase 3 the poller gets **an identity across polls**:

1. A **poller header** on every public page with the signed-in person's avatar, or a "Sign in" button.
2. An **account menu**: My votes, My suggestions, theme (light / dark / system), switch account, sign out. Shortcuts to the Family portal or Admin appear when the account has those roles.
3. A **profile page** (`/me`) with the Google identity, preferences, and a summary of their activity.
4. A **"My votes" page** (`/me/votes`) listing every vote this account has cast, grouped by **couple → baby → poll**, with the picks, the poll's status, and actions (change vote, results, reveal).
5. One Google account can vote in **any number of polls** (one vote per poll, as today).

### Goals
- Pollers can find their way back to every poll they took part in, without the original link.
- Logout and theme are available everywhere, not just inside the admin and family portals.
- Read everything from data that already exists. Phase 1 and Phase 2 votes appear in "My votes" with **no migration**.
- Keep every permission in **Firestore rules**. A poller can list only their own votes and suggestions.

### Non-goals (this phase)
- Email or push notifications (need Blaze; see Phase 2 backlog B19/B20).
- Pollers editing their name or photo (it comes from Google).
- Recorded (proxy) votes appearing in anyone's "My votes": those voters have no account.

---

## 1. Roles

| Role | Who | New in Phase 3 |
|---|---|---|
| Visitor | Not signed in | Header shows **Sign in**. `/me/**` asks them to sign in. |
| **Poller** | Any verified Google account | Account menu, `/me`, `/me/votes`, `/me/suggestions`. |
| Couple owner | Poller who owns a couple (`owners/{uid}`) | Same as poller, plus a **Family portal** shortcut in the menu. Their votes on their own polls are listed too. |
| Admin | Email/password account in `admins/{uid}` | Header shows **Admin** and theme only. Admin accounts don't vote, so `/me` explains: "Sign in with Google to see your votes." |

A single Google account can be a poller on many polls and an owner of one couple at the same time. Nothing about voting changes: one vote per account per poll, changeable while the poll is open.

---

## 2. User stories & acceptance criteria

### 2.1 Poller header and account menu
*As a poller, I want my account and settings on every page, so I can sign out or switch theme without hunting for them.*

- Public pages (`/`, `/p/:id/**`, `/me/**`) show a slim header: Naamkaran logo (→ `/`), theme toggle, and either **Sign in** or the avatar.
- The avatar opens a menu:
  - Name and email (read-only)
  - **My votes** (`/me/votes`) · **My suggestions** (`/me/suggestions`) · **Profile** (`/me`)
  - **Family portal** (only if `owners/{uid}` exists) · **Admin** (only for admin sessions)
  - **Theme**: Light / Dark / System
  - **Switch account** · **Sign out**
- Sign out returns to the same page, signed out. On a poll page that means the sign-in card is shown again.
- On phones the header stays compact (logo, theme, avatar). The menu opens as a bottom sheet.
- The poll page's existing "Signed in as … · Switch" row stays on the ballot, because it confirms who is voting.

### 2.2 Profile (`/me`)
*As a poller, I want to see which account I'm using and what I've taken part in.*

- Shows Google photo, name, email, and "Signed in with Google".
- Activity summary: polls voted in, suggestions made (approved / pending), and reveals you've seen ("Your pick won" count).
- Preferences: theme (Light / Dark / System, stored on the device as today).
- Account: Switch account, Sign out.
- Privacy note: "Parents of a poll see your name, email and picks for that poll only. Other voters never see who you are."

### 2.3 My votes (`/me/votes`)
*As a poller who voted in several family polls, I want one place to see what I voted for and what happened next.*

- Lists every vote of this account, newest first, **grouped by couple → baby → poll**:
  - **Couple:** "Priya & Arjun".
  - **Baby:** nickname if set, else "Baby boy · born 26 Nov 2026".
  - **Poll:** title, status chip (Open · closes in 2 days / Closed / Revealed / Paused), "Voted 3 Dec · changed 4 Dec".
  - **Your picks:** name chips, each with its medal or rank when results are visible to you.
- Each poll card has actions, depending on state:
  - Open → **Change my vote** (`/p/:id?change=1`) and **View poll**.
  - Results visible → **Results** (`/p/:id/results`).
  - Revealed → the final name, with a **"Your pick won! 🎉"** badge if it was one of your picks, and **See the reveal**.
- Filters: All / Open / Closed / Revealed. Search by couple, baby or name.
- Empty state: "You haven't voted yet. Open a poll link the family shared with you."
- **Recently viewed polls** (stored on the device): polls you opened but didn't vote in, with "Vote now".
- Works for votes cast in Phase 1 and Phase 2 (no migration).

### 2.4 My suggestions (`/me/suggestions`)
- Every name this account suggested, grouped by poll, with status: Pending / Added to the poll / Not added (with the reason if the parents gave one).

### 2.5 Multiple polls
- Already supported by the data model (`polls/{pollId}/votes/{uid}`). Phase 3 only adds the cross-poll view.
- A couple owner's votes on their own polls are listed too, labelled "Your family's poll".

---

## 3. Routes

| Route | Component | Access |
|---|---|---|
| `/me` | Profile | Google account; otherwise a sign-in card |
| `/me/votes` | My votes | Google account; otherwise a sign-in card |
| `/me/suggestions` | My suggestions | Google account; otherwise a sign-in card |

- No guard redirects: the page itself shows the sign-in card, so a shared `/me/votes` link still works after signing in.
- An admin password session sees "Sign in with Google to see your votes" with a **Switch to Google** button.
- `PublicShell`: a new lightweight layout route wrapping `/`, `/p/:pollId/**` and `/me/**` that renders the poller header. It must stay out of the initial bundle's heavy parts (no Firebase on `/` until needed, as today).

---

## 4. Data model

**No new collections are required.** Everything is read from existing documents:

| Need | Source |
|---|---|
| My votes | Collection-group query `votes` where `uid == myUid` (every vote has `uid`, since Phase 1) |
| Poll title, status, couple and baby labels | `polls/{pollId}`: already public (`coupleDisplayName`, `babyNickname` / `babyLabel`, `babySex`, `babyDob`) |
| Pick names | `polls/{pollId}/names`: readable when the poll is open or closed |
| Results for medals | `polls/{pollId}/ballots`: readable under the existing `resultsVisible()` rule |
| Reveal | `polls/{pollId}/reveal/main`: readable after `revealAt` |
| My suggestions | Collection-group query `suggestions` where `suggestedByUid == myUid` |
| Recently viewed | `localStorage` (`nk-recent-polls`: up to 20 `{pollId, title, couple, viewedAt}`) |

Optional, only if preferences must follow the user across devices:

```
users/{uid}
  theme: 'light' | 'dark' | 'system'
  updatedAt: timestamp
```

Rules: read and write only by `request.auth.uid == uid`, keys limited to `theme` and `updatedAt`. Not needed for v1: the theme stays per device, as today.

### Reads per page
"My votes" with N polls: 1 collection-group query plus, per poll, 1 poll doc, 1 names query, and (if visible) 1 ballots query and 1 reveal get. That's a few dozen reads at family scale. Poll docs are loaded with a live listener, so status changes show without a refresh.

---

## 5. Security rules (deltas)

```
// Collection-group reads: admin (existing) + a poller's own documents.
match /{path=**}/votes/{voteId} {
  allow read: if isAdmin();
  allow list: if signedIn() && resource.data.uid == request.auth.uid;
}
match /{path=**}/suggestions/{sid} {
  allow read: if isAdmin();
  allow list: if signedIn() && resource.data.suggestedByUid == request.auth.uid;
}
```

- The query must filter on the same field (`where('uid', '==', uid)` / `where('suggestedByUid', '==', uid)`). Otherwise the rules reject it, so no one can list other people's votes.
- Recorded (proxy) votes have `uid = proxy_…`, which never equals an auth uid, so they never appear.
- No change to vote creation, update or delete, or to results visibility.

### Indexes (`firestore.indexes.json`)
Collection-group equality queries on a single field need a **field override** that enables the collection-group scope:

```json
"fieldOverrides": [
  { "collectionGroup": "votes", "fieldPath": "uid",
    "indexes": [{ "order": "ASCENDING", "queryScope": "COLLECTION" }, { "order": "ASCENDING", "queryScope": "COLLECTION_GROUP" }] },
  { "collectionGroup": "suggestions", "fieldPath": "suggestedByUid",
    "indexes": [{ "order": "ASCENDING", "queryScope": "COLLECTION" }, { "order": "ASCENDING", "queryScope": "COLLECTION_GROUP" }] }
]
```

Sorting newest first is done on the client (family-scale lists), so no composite index is needed.

---

## 6. Poller area changes

- **Header** on `/`, `/p/:id/**` and `/me/**` (see §2.1). The poll hero moves down by the header's height. On phones the header is 56 px.
- **Thank-you page:** add "See all your votes →" (`/me/votes`) under the share card.
- **Reveal page:** if the final name was one of the viewer's picks, show "Your pick won! 🎉" (computed on the client from their vote).
- **Landing page:** "Your recent polls" (the 3 most recently opened on this device, from `localStorage`) and "See all your votes". It needs no Firebase, so the landing page stays light.
- **Landing performance:** a first-time visitor's header shows a plain "Sign in" link to `/me/votes`. The account menu (and Firebase) loads only when a saved session exists or after leaving the landing page.
- Theme toggle: the existing `ThemeService` gains a **System** mode that follows `prefers-color-scheme`.

---

## 6a. Mobile design (< 600 px; tablets 600–959 px use the same layouts, with 2 columns where noted)

Most pollers open the link from WhatsApp on a phone, so every Phase 3 screen is designed **phone-first**. Desktop is the same content in a centred column, max 720 px. The rules match the existing mobile redesign: touch targets ≥ 44 px, 16 px side padding, safe-area insets, skeletons while loading, no horizontal page scroll, and `prefers-reduced-motion` respected.

### Navigation model
- **Poll pages (`/p/**`)** keep their **sticky "Submit vote" bar** at the bottom, so **they have no bottom nav** (two fixed bars would crowd the ballot and the thumb zone). The account menu is reached from the header avatar.
- **`/me/**` pages** get a **3-item bottom nav**: **My votes** · **Suggestions** · **Profile**. Same component and styles as the family/admin bottom nav, with icon + short label and the active state as a pill.
- Back arrow in the header on `/me/**` sub-pages returns to the previous poll if you came from one (`history.state.from`), otherwise to `/me/votes`.

### Header (56 px, sticky, blurs content behind it)

```
┌──────────────────────────────────────┐
│ 🪔 Naamkaran              ◐    (AV) │   signed in: avatar 32px in a 44px hit area
└──────────────────────────────────────┘
┌──────────────────────────────────────┐
│ ←  My votes               ◐    (AV) │   /me/** sub-pages: back + page title
└──────────────────────────────────────┘
┌──────────────────────────────────────┐
│ 🪔 Naamkaran          ◐  [ Sign in ] │   signed out (tonal button)
└──────────────────────────────────────┘
```
- Logo collapses to the diya mark alone under 360 px.
- The header stays put (56 px). Sticky elements below it, such as the offline banner and couple headings, are offset by `--nk-pub-header-h`.

### Account menu → bottom sheet on phones

```
┌──────────────────────────────────────┐
│                ────                  │  drag handle
│ (AV)  Darshana C.                    │
│       d•••@gmail.com                 │  email partly masked on screen
├──────────────────────────────────────┤
│ 🗳  My votes                     3  › │  count badge
│ 💡  My suggestions               1  › │
│ 👤  Profile                         › │
│ 🏠  Family portal                   › │  only for couple owners
├──────────────────────────────────────┤
│ Theme   [ ☀ Light | ☾ Dark | ⚙ Auto ]│  segmented control, 44px tall
├──────────────────────────────────────┤
│ ⇄  Switch account                    │
│ ⎋  Sign out                          │
└──────────────────────────────────────┘
```
- `MatBottomSheet` on < 600 px; `mat-menu` anchored to the avatar on larger screens. One component renders both.
- Rows are 56 px. Theme changes apply instantly, and the sheet stays open so the change can be seen.
- Sign out asks no confirmation (it can be undone by signing in) and shows a toast: "Signed out".

### My votes (`/me/votes`)

```
┌──────────────────────────────────────┐
│ ←  My votes               ◐    (AV) │
├──────────────────────────────────────┤
│ 🔍 Search couple, baby or name       │
│ (All 4) (Open 1) (Closed 2) (Revealed 1) ← chips scroll sideways
├──────────────────────────────────────┤
│ PRIYA & ARJUN                        │  couple: small caps, sticky while scrolling
│ ┌──────────────────────────────────┐ │
│ │ “Chhotu” · Baby boy · 26 Nov     │ │  baby line
│ │ Help us name our son        ●Open│ │  poll title + status chip
│ │ closes in 2 days                 │ │
│ │ [Kabir 🥇] [Kiaan] [Vihaan 🥉]   │ │  your picks; wrap onto lines
│ │ Voted 3 Dec · changed 4 Dec      │ │
│ │ [ Change my vote ]   [ View ]    │ │  full-width split, 44px
│ └──────────────────────────────────┘ │
│ MEERA & ROHAN                        │
│ ┌──────────────────────────────────┐ │
│ │ Baby girl · born 2 Oct           │ │
│ │ Name our princess    ✨Revealed  │ │
│ │ ┌──────────────────────────────┐ │ │
│ │ │  It's  A A D Y A             │ │ │  reveal strip, gold
│ │ │  🎉 Your pick won!           │ │ │
│ │ └──────────────────────────────┘ │ │
│ │ [Aadya 🥇] [Myra]                │ │
│ │ [ See the reveal ]               │ │
│ └──────────────────────────────────┘ │
│ RECENTLY VIEWED                      │
│ ┌──────────────────────────────────┐ │
│ │ Sharma family · Name our baby    │ │
│ │ You haven't voted   [ Vote now ] │ │
│ └──────────────────────────────────┘ │
├──────────────────────────────────────┤
│  🗳 My votes   💡 Suggestions  👤 Profile │  bottom nav
└──────────────────────────────────────┘
```
- One column on phones and two columns from 600 px, grouped by couple.
- The whole card is a link to the poll (stretched link, as on couple cards); buttons sit above it on a higher z-index.
- Open polls come first, then revealed, then closed. Inside each group, newest vote first.
- Status chips use colour **plus** an icon and text (never colour alone): ● Open (sage), ⏸ Paused (grey), 🔒 Closed (ink-soft), ✨ Revealed (gold-ink).
- "Closes in 2 days" turns marigold under 24 h ("Closes today, 6 pm").
- Loading: 3 card skeletons matching this layout. Empty state: illustration plus "Open a poll link the family shared with you."
- Pull-to-refresh isn't needed, because the list updates live.

### My suggestions (`/me/suggestions`)

```
│ ┌──────────────────────────────────┐ │
│ │ Ishaan                 ✓ Added   │ │
│ │ Priya & Arjun · Name our son     │ │
│ │ Suggested 2 Dec                  │ │
│ └──────────────────────────────────┘ │
│ ┌──────────────────────────────────┐ │
│ │ Rudra             ✕ Not added    │ │
│ │ “Doesn't start with Ka/Ki”       │ │  parents' reason, quoted
│ └──────────────────────────────────┘ │
```
Compact cards (72–96 px). Filter chips: All / Pending / Added / Not added.

### Profile (`/me`)

```
┌──────────────────────────────────────┐
│ ←  Profile                ◐    (AV) │
├──────────────────────────────────────┤
│              (  AV  )                │  72px avatar
│           Darshana C.                │
│        d•••@gmail.com  [Show]        │
│      G  Signed in with Google        │
├──────────────────────────────────────┤
│ ┌────────┐ ┌────────┐ ┌────────┐     │
│ │   4    │ │   2    │ │   1    │     │  3 stat tiles in a row (kpi-tile compact)
│ │ votes  │ │ ideas  │ │ wins 🎉│     │
│ └────────┘ └────────┘ └────────┘     │
├──────────────────────────────────────┤
│ Appearance                           │
│ [ ☀ Light | ☾ Dark | ⚙ Auto ]        │
├──────────────────────────────────────┤
│ 🔒 Your privacy                    ⌄ │  expandable: who sees what
├──────────────────────────────────────┤
│ [ ⇄ Switch account ]                 │  outlined, full width
│ [ ⎋ Sign out ]                       │  text button, danger tint
└──────────────────────────────────────┘
```
- Stat tiles are links to the matching lists.
- Signed-out `/me/**` shows the existing sign-in card centred, with the title "See all your votes in one place".
- An admin password session shows an info banner plus **Switch to Google**.

### Poll page touches (mobile)
- The existing "Signed in as … · Switch" row on the ballot stays. The header avatar is the second way in.
- Thank-you page: "See all your votes →" is a full-width tonal button under the share card.
- Reveal page: "Your pick won! 🎉" is a pill under the name, with extra confetti (none under reduced motion).

### Tablet / desktop
- Same pages in a 720 px column. My votes uses 2 columns from 600 px.
- The bottom nav on `/me/**` becomes left-aligned tabs under the header from 960 px.
- The account menu is a `mat-menu` (320 px wide) instead of a bottom sheet.

### Mobile acceptance
- [ ] Verified at 360, 390 and 430 px (light + dark), and at 768 and 1280 px
- [ ] No horizontal scroll. Long couple/baby/poll titles wrap or ellipsize (title max 2 lines)
- [ ] All tap targets ≥ 44 px. Bottom nav and sheet respect `env(safe-area-inset-bottom)`
- [ ] Toasts sit above the bottom nav (`has-bottom-nav`) and above the sticky submit bar
- [ ] Sheet is keyboard/screen-reader accessible (focus trap, Esc closes, `aria-label`s on icon buttons)
- [ ] Skeletons on every new page. No layout shift when data arrives

---

## 7. Edge cases

| Case | Behaviour |
|---|---|
| Poll deleted (cascade removes the vote) | Disappears from My votes. |
| Poll set back to draft after you voted | Card shows "Paused by the family". Picks show as "Hidden while paused", because draft names aren't readable. |
| A name you picked was later hidden or deleted | Chip shows "(removed)". Your vote still counts for your other picks. |
| Results are admin-only or after-close | No medals or ranks; the card says "Results are private" or "Results after the poll closes". |
| Couple suspended | Poll page still opens (Phase 2 behaviour). My votes shows it normally. |
| Signed in with an admin password account | `/me` explains that admin accounts don't vote; offers Switch to Google. |
| Vote recorded by the parents for you (proxy) | Not linked to your account, so not listed. The poll page will let you vote yourself; the parents can remove the recorded vote. |
| Offline | Cached results from the Firestore persistent cache, plus the offline banner. |
| Two devices | Same account → same list (server data). Theme is per device unless `users/{uid}` is added. |

---

## 8. Phase 3 acceptance checklist

- [ ] Header with Sign in / avatar, theme toggle and account menu on `/`, `/p/**`, `/me/**`, desktop and phone
- [ ] Mobile designs in §6a implemented: bottom sheet menu, `/me/**` bottom nav, card layouts, mobile acceptance list
- [ ] Sign out and Switch account from the menu, on any public page
- [ ] `/me` profile with identity, activity counts, theme preference (Light / Dark / System)
- [ ] `/me/votes` grouped couple → baby → poll, with status, picks, medals when visible, reveal + "Your pick won"
- [ ] Filters (All / Open / Closed / Revealed), search, recently-viewed polls
- [ ] `/me/suggestions` with statuses and rejection reasons
- [ ] Rules: own-only collection-group `list` for votes and suggestions; emulator checks that a poller can't list others' votes, and that every Phase 1 and Phase 2 check still passes
- [ ] Field overrides deployed for `votes.uid` and `suggestions.suggestedByUid`
- [ ] Phase 1 votes appear without migration
- [ ] `ng build`: zero errors, zero warnings, initial bundle within budget

---

## 9. Poller experience: further enhancements (backlog)

**Cost:** 🟢 Spark · 🟡 Blaze. **Effort:** S / M / L.

### Recommended with Phase 3

| # | Feature | Cost | Effort | Notes |
|---|---|---|---|---|
| P1 | **Shortlist / favourites before voting** | 🟢 | S | Heart names while browsing (stored on the device). A "Favourites" filter, and "Vote for my favourites" pre-selects them. Long ballots become easier on phones. |
| P2 | **Name detail sheet** | 🟢 | S | Tap a name → bottom sheet with meaning, origin, syllable match, pronunciation (speech, already built), "Suggested by family" note, and Pick / Unpick. |
| P3 | **Sort options** | 🟢 | S | Alphabetical, by syllable, newest first (after voting: most popular). |
| P4 | **"Your pick won!" reveal moment** | 🟢 | S | Personalised confetti and a shareable card when the final name was one of your picks. |
| P5 | **Withdraw my vote** | 🟢 | S | While the poll is open, the voter can delete their own vote and ballot (new rule: `allow delete` for `request.auth.uid == uid && pollOpen`). |
| P6 | **Add reveal to calendar** | 🟢 | S | `.ics` download for the scheduled reveal (helper exists), from the poll page and My votes. |

### Engagement

| # | Feature | Cost | Effort | Notes |
|---|---|---|---|---|
| P7 | Reactions on names (❤️ 😍 👶) after voting | 🟢 | M | Phase 2 B5. Counts only, no identities, moderated by owners. |
| P8 | Wishes / guestbook on the reveal page | 🟢 | M | Short messages for the baby, shown after the reveal and moderated by the family. |
| P9 | "Poll closes soon" / "Reveal today" banners in My votes | 🟢 | S | Client-side, from `closesAt` / `revealAt`. |
| P10 | Web push reminders | 🟡 | M | Phase 2 B20. Needs a scheduled Cloud Function. |

### Comfort & reach

| # | Feature | Cost | Effort | Notes |
|---|---|---|---|---|
| P11 | **Larger text mode** for elders | 🟢 | S | Account-menu toggle that scales the poller pages to about 115 %. |
| P12 | Names in native script (Devanagari / Gujarati) | 🟢 | M | Phase 2 B25 (`nameNative`). Shown under the Latin name. |
| P13 | PWA install ("Add to home screen") | 🟢 | S | Phase 2 B26. Recent polls are one tap away. |
| P14 | Share my picks card | 🟢 | S | Image with "I voted for Kabir, Kiaan" + poll link for WhatsApp, only if the poll allows it. |

### Suggested order
1. Phase 3 core: header + menu → `/me/votes` (rules + indexes) → `/me` → `/me/suggestions`.
2. P2 name detail sheet, P1 favourites, P5 withdraw vote.
3. P4 "Your pick won", P6 calendar, P9 banners.
4. P11 larger text, P12 native script, P13 PWA.
