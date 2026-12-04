# Naamkaran — Phase 2 PRD: Couple self-service

> Extends [`PRD.md`](PRD.md) (Phase 1, built). Everything in Phase 1 still applies: one Angular app, Firebase only, **free Spark plan**, latest stable packages, no test files, strict TypeScript, zero-warning build within the default budgets. This document only describes what changes.

---

## 0. Summary

In Phase 1 only a platform admin can create couples, babies and polls. In Phase 2 **couples manage their own naming journey**:

1. A couple **self-registers with Google sign-in** and fills in their profile.
2. Registration creates a **profile approval request** for the platform admin.
3. While the request is **pending**, the couple can explore the portal and edit their profile. Babies and polls are visible but **read-only**.
4. Once the admin **approves**, the couple can add babies, create and run polls, moderate suggestions and schedule the reveal.
5. A couple **only manages polls for their own babies**. On any other poll they are a normal **poller**: they can vote and suggest names there, but can't manage anything.

### Goals
- Remove the admin as the bottleneck for every new family.
- Keep the admin in control of who gets onto the platform.
- Enforce every permission in **Firestore rules**, not just the UI.
- Reuse the Phase 1 admin screens instead of building a second copy.

### Non-goals (this phase)
- Paid plans, billing or quotas enforced on a server.
- Email or push notifications (they need Cloud Functions → Blaze plan; see §12).
- More than one couple profile per Google account.

---

## 1. Roles

| Role | Who | Signs in with | Where they work |
|---|---|---|---|
| **Platform admin** | Phase 1 admin (`admins/{uid}`) | Email + password | `/admin/**` |
| **Couple owner** | A parent who registered a couple profile (`owners/{uid}`) | Google | `/family/**` |
| **Poller** | Anyone with a poll link | Google | `/p/:pollId/**` |

- The roles are **additive**. The same Google account can own one couple and be a poller on any number of other polls.
- A couple owner's management rights depend on the couple's **approval status** (§3) and apply **only to that couple's babies and polls**.
- "Handler" in the requirements means *couple owner acting on their own couple's data*.

---

## 2. User stories & acceptance criteria

### 2.1 Register (couple)
*As a parent, I want to sign up with Google and describe our family, so that we can run our own naming poll.*
- `/family` shows a "Start your family's naming poll" page with **Continue with Google** (same popup → redirect fallback and verified-email check as pollers).
- After sign-in:
  - Account already owns a couple → go to `/family/overview`.
  - Otherwise → `/family/register`.
- **Register form**: partner 1 name\*, partner 2 name\*, family name, city, phone, contact email (prefilled with the Google email, editable), accent colour, "A note for the Naamkaran team" (optional, max 500), and an agreement checkbox for the terms ("I'm a parent or guardian of this baby…").
- Submit writes the couple and the ownership record in **one batch** (§5), with `approvalStatus: 'pending'`, then shows the overview with a "Request sent" banner.
- Rules make it impossible to create a second couple from the same account, or to create a couple that is already approved.

### 2.2 Pending couple
*As a pending couple, I want to look around and get my profile right while I wait.*
- A banner on every portal page says **"Your profile is awaiting approval. You can edit your details now; babies and polls unlock once approved."** It also shows when the request was submitted.
- **Profile**: fully editable.
- **Babies / Polls / Suggestions** nav items are visible. Their pages show a locked empty state that explains what each section does.
  - Create buttons are **disabled**, with the tooltip "Available after approval".
  - "Preview the baby form" opens the baby dialog in **preview mode**. The Rashi → Nakshatra → Pada → syllables calculator works so the couple can explore it, but **Save** is replaced by "Available after approval".
  - Anything that already exists (e.g. babies an admin added for them) is shown read-only.
- Rules reject every write to babies, polls, names, suggestions moderation and reveal while the couple is not approved.

### 2.3 Admin approval
*As the platform admin, I want to review new couples before they can create public polls.*
- New admin page **`/admin/approvals`** lists couples by approval status (tabs: Pending · Approved · Rejected · Suspended). Pending is the default tab.
  - The side-nav item shows a live badge with the number of pending couples (like the suggestions badge).
- Each row shows: names, family name, city, contact email, Google account email, the "note for the team", when it was submitted, and whether it is a re-submission.
- Actions:
  - **Approve**: one click, with an optional welcome note.
  - **Reject**: requires a reason, which the couple sees.
  - **Suspend** and **Reinstate**: for approved couples.
- Bulk approve and bulk reject work for selected rows.
- The dashboard gets a "Pending approvals" KPI tile that links to the queue.
- Admin-created couples (Phase 1 flow) keep working. They are created as `approved` with no owners (`origin: 'admin'`).

### 2.4 Approved couple
*As an approved couple, I want to run the whole naming journey myself.*
- The banner changes to a one-time "You're approved 🎉" card, plus the admin's welcome note if there is one.
- The couple can do everything an admin can do **within their own couple**:
  - Add, edit and delete babies, including the syllable calculator.
  - Create polls (stepper), edit, open, close, reopen and delete them.
  - Manage names, including bulk paste and reorder.
  - See live results, charts and the voter list, and export CSV.
  - Approve, edit or reject suggestions on their polls.
  - Share the poll link and QR code.
  - Schedule, preview, edit and undo the reveal.
- The couple **cannot**:
  - see other couples;
  - see `/admin/**`;
  - delete their own couple profile (they ask the admin; see §12 "Data export & delete");
  - change their approval status;
  - add more owners. Partner invites are a backlog item (§12).
- Profile edits after approval **do not** need re-approval. The admin sees `updatedAt` and the change in the audit trail if one is built (§12).

### 2.5 Rejected / suspended couple
- **Rejected**:
  - The banner shows the admin's reason and a **Resubmit for review** button.
  - The profile stays editable. Resubmitting sets the status back to `pending` and records `resubmittedAt`.
  - Babies and polls stay read-only.
- **Suspended**:
  - The whole portal is read-only, and the banner says to contact the admin.
  - Existing polls keep their current status, so the public links don't break. The admin can close them from `/admin`.
  - Rules block every couple-side write, including profile edits.

### 2.6 Another couple's poll → poller, never handler
*As a couple owner, if I open a poll that isn't ours, I'm just a voter.*
- `/p/:pollId` is always the **poller** experience for everyone, including owners of that poll. Parents may vote on their own poll like any family member.
- `/family/polls/:pollId` is protected by `familyPollGuard`. If `poll.coupleId !== myCoupleId`, the guard **redirects to `/p/:pollId`** and shows the toast "You're viewing this poll as a guest."
- Editing the URL to another couple's baby (`/family/babies/:babyId`) is impossible, because family routes never take a `coupleId` from the URL: the couple always comes from `owners/{uid}`. An unknown `babyId` shows "Not found".
- **Rules** enforce the same thing. Any manage operation (poll update, names write, suggestion review, votes read, reveal write) on a poll whose `coupleId` is not the caller's approved couple is denied, exactly as it is for any poller.

---

## 3. Approval state machine

```
              register (owner)
                    │
                    ▼
   ┌──────────► PENDING ───────── approve (admin) ─────────► APPROVED
   │                │                                    │   ▲
   │       reject (admin, reason)               suspend  │   │ reinstate
   │                ▼                            (admin) ▼   │ (admin)
   └── resubmit ─ REJECTED                              SUSPENDED
       (owner)
```

| From → To | Who | Rule check |
|---|---|---|
| (none) → `pending` | Owner | Create only; `ownerUids == [uid]`; `owners/{uid}` written in the same batch |
| `pending` → `approved` / `rejected` | Admin | `isAdmin()` |
| `rejected` → `pending` | Owner | Only `approvalStatus`, `resubmittedAt` and profile fields change |
| `approved` → `suspended`, `suspended` → `approved` | Admin | `isAdmin()` |
| Anything else | — | Denied |

---

## 4. Routes

```
/family                         → Couple landing + "Continue with Google" (signed out), or redirect (signed in)
/family/register                → First-time profile form (requires Google sign-in, no existing couple)
/family/(shell)                 → Couple portal shell (familyGuard). Same look as the admin shell, with the couple's accent colour
  /family/overview              → Status banner, KPIs and charts for this couple's polls, activity
  /family/profile               → Edit couple details; read-only when suspended
  /family/babies                → Babies list (locked state when not approved)
  /family/babies/:babyId        → Baby detail + polls (scoped)
  /family/polls                 → This couple's polls
  /family/polls/:pollId         → Poll detail tabs (familyPollGuard → /p/:pollId if not ours)
  /family/suggestions           → Moderation queue for this couple's polls
/admin/approvals                → NEW: couple approval queue (adminGuard)
```

- The landing page gets a second call to action: **"Parents: start your own poll →"** `/family`.
- `/family/**` is its own lazy chunk. It **imports the admin feature components** rather than copying them, so admin-only code (couples list, approvals) is not pulled in.

### Guards
- `familyGuard`: signed in with Google and `owners/{uid}` exists. Otherwise:
  - signed out → `/family`;
  - signed in but not registered → `/family/register`.
- `familyRegisterGuard`: signed in with Google and **no** `owners/{uid}`. Otherwise → `/family/overview`.
- `familyPollGuard`: loads the poll. If it isn't this couple's → `/p/:pollId`. If it doesn't exist → 404.

---

## 5. Data model changes

```
owners/{uid}                                        // NEW: one couple per Google account (doc id = uid)
  coupleId, email (lowercase), displayName, photoURL?, createdAt

couples/{coupleId}                                  // CHANGED: new fields
  + origin ('admin' | 'self')
  + ownerUids: string[]                             // [] for admin-created couples
  + ownerEmails: string[]                           // lowercase, for the admin queue and search
  + approvalStatus ('pending' | 'approved' | 'rejected' | 'suspended')
  + teamNote?                                       // note from the couple to the admin (≤ 500)
  + submittedAt, resubmittedAt?
  + reviewedBy?, reviewedAt?, rejectReason?, welcomeNote?
  + termsAcceptedAt

```

- `couples.createdBy` stays as the uid of whoever created the couple (admin or owner).
- **Index additions** (`firestore.indexes.json`): `auditLog`: `coupleId` + `createdAt desc`. Polls already have `coupleId` + `createdAt desc`.
- **No `coupleId` on suggestions/votes, no migration** *(implementation decision)*: the couple portal runs one live listener per poll of that couple (a family has a handful of polls) instead of collection-group queries. Pollers therefore write exactly the same documents as in Phase 1, and existing votes/suggestions need no backfill.
- **Legacy couples**: couples created before Phase 2 have no `approvalStatus`/`origin`/`ownerUids`. The app and the rules read them as `approved` / `admin` / `[]`, so nothing needs migrating.
- New collections: `invites/{token}` (co-owner links), `notifications/{uid}/items/{id}` (in-app notifications), `auditLog/{id}` (append-only activity) — see §12 B1, B6, B7.

---

## 6. Security rules (deltas)

New helpers. Everything a Phase 1 rule allows for `isAdmin()` becomes `isAdmin() || <couple check>`, except couple delete, the couples list and approvals.

```
function myOwner()            { return get(/databases/$(db)/documents/owners/$(request.auth.uid)).data; }
function isOwnerRecord()      { return signedIn() && exists(/databases/$(db)/documents/owners/$(request.auth.uid)); }
function ownsCouple(cid)      { return isGoogleVoter() && isOwnerRecord() && myOwner().coupleId == cid; }
function coupleDoc(cid)       { return get(/databases/$(db)/documents/couples/$(cid)).data; }
function approved(cid)        { return coupleDoc(cid).get('approvalStatus', 'approved') == 'approved'; }
function canManageCouple(cid) { return isAdmin() || (ownsCouple(cid) && approved(cid)); }
function canReadCouple(cid)   { return isAdmin() || ownsCouple(cid); }        // any status
function pollData(pid)        { return get(/databases/$(db)/documents/polls/$(pid)).data; }
function canManagePoll(pid)   { return canManageCouple(pollData(pid).coupleId); }
```

### `owners/{uid}`
- read: `isAdmin() || request.auth.uid == uid`
- create: `uid == request.auth.uid && isGoogleVoter()`, and:
  - `getAfter(couples/{coupleId})` has `ownerUids == [uid]`, `approvalStatus == 'pending'` and `origin == 'self'`.
  - Doc-id uniqueness gives **one couple per account**.
- update / delete: `isAdmin()` only.

### `couples/{coupleId}`
- get: `canReadCouple(coupleId)`.
- list: `isAdmin()` only.
- create:
  - either `isAdmin()` (Phase 1),
  - or a self-registration: `isGoogleVoter()`, `existsAfter(owners/{uid})` with a matching `coupleId`, `approvalStatus == 'pending'`, `babyCount == 0`, field shapes and lengths valid.
- update:
  - `isAdmin()`, or
  - owner, not suspended, and only profile fields + `updatedAt` change. Profile fields: `partner1Name`, `partner2Name`, `familyName`, `email`, `phone`, `city`, `notes`, `coverColor`, `teamNote`.
  - Owner resubmitting when `rejected`: may also set `approvalStatus: 'pending'` and `resubmittedAt`.
  - `babyCount` may change by ±1 only when `canManageCouple`, in the same batch as a baby create or delete (`existsAfter` / `!existsAfter`).
- delete: `isAdmin()` only.

### `couples/{coupleId}/babies/{babyId}`
- read: `canReadCouple(coupleId)`.
- write: `canManageCouple(coupleId)`.

### `polls/{pollId}`
- Public get: unchanged.
- list: `isAdmin()`, or a query constrained to `coupleId == myOwner().coupleId`.
- create: `canManageCouple(request.resource.data.coupleId)`, and the baby exists under that couple.
- update / delete: `canManageCouple(resource.data.coupleId)`, and `coupleId` / `babyId` are immutable.

### Poll subcollections
- `names`: write `canManagePoll(pollId)`.
- `votes`:
  - read `canReadPoll(pollId)` (admins and the couple's owners, any status);
  - create **unchanged from Phase 1**.
- `ballots`: unchanged, plus the manager can read them.
- `suggestions`:
  - create **unchanged from Phase 1**;
  - read: own, or `canReadPoll(pollId)`;
  - review update: `canManagePoll(pollId)`.
- `reveal/main`:
  - write `canManagePoll(pollId)`;
  - manager can read before `revealAt` (preview);
  - public read unchanged.

### Collection-group rules
- Unchanged (admin only). The family portal reads per poll, where `canReadPoll(pollId)` applies.
- Owner queries on `polls` always filter on `coupleId` (including "polls of this baby": `coupleId` + `babyId`).

> Rules get budget: the deepest path (owner reviewing a suggestion) uses `owners`, `polls` and `couples`, which is 3 lookups. That is well inside the 10-per-request and 20-per-batch limits. Each `get()` is billed as a read, which is negligible at family scale.

### Admin vs Google edge case
Firebase links accounts by email. If an admin's password account uses a Gmail address and the same person later signs in with Google, Google replaces the unverified password provider. Document this in the README: **use a non-Gmail address, or a different address, for the admin password account.**

---

## 7. Admin area changes

- **Approvals page** (§2.3). It reuses the `suggestions-table` interaction patterns: tabs, a checkbox column, a bulk bar, and confirm/prompt dialogs.
- **Couples list**:
  - new "Status" chip column and filter;
  - "Origin" icon (admin-created vs self-registered);
  - owner email shown on card and table.
- **Couple detail**:
  - approval status card with approve / reject / suspend actions;
  - owner list (email, avatar, joined);
  - "View as couple" opens `/family`-equivalent read-only screens for support (it uses admin rights, not impersonation).
- **Dashboard**: "Pending approvals" KPI tile, plus couple filter on charts.
- **Shell**: "Approvals" nav item with a live pending badge.

## 8. Couple portal (`/family`)

- **Shell**:
  - same layout as the admin shell, accent from `couple.coverColor`, title "{partner1} & {partner2}";
  - avatar menu: "Signed in as … (Google)", "Open a poll as a guest", Sign out.
- **Overview**:
  - status banner (§2.2 / §2.5);
  - KPI tiles (polls, total votes, pending suggestions, next reveal);
  - the Phase 1 charts and leaderboard, scoped to this couple's polls;
  - "Getting started" checklist: profile ✓ → approved → add baby → create poll → share link → schedule reveal.
- **Reuse strategy** (implementation requirement): introduce a `Workspace` service, provided by each shell.

  ```ts
  type Workspace =
    | { kind: 'admin'; basePath: '/admin' }
    | { kind: 'family'; basePath: '/family'; coupleId: string; canEdit: Signal<boolean>; status: Signal<ApprovalStatus> };
  ```

  - `AdminStore` becomes `WorkspaceStore`. For `family` it queries only `couples/{coupleId}`, its babies, and `polls where coupleId == …`.
  - Baby, poll, names, voters, settings, suggestions-table and reveal components read `canEdit()` to disable actions, and build links from `basePath`.
  - Admin-only components (couples list, approvals, couple delete) are never referenced from family routes, so they stay out of the family chunk.
- **Locked states**: one shared `<app-locked-state>` component (icon, title, "why", CTA to Profile).

## 9. Poller area changes

- On a poll page, if the signed-in user owns the poll's couple, show a small chip **"You're a host of this poll · Manage"** that links to `/family/polls/:pollId`. Voting stays available.
- Owners of other couples see nothing extra.

## 10. Edge cases

| Case | Behaviour |
|---|---|
| Google email not verified | Same as pollers: sign out with the verified-email message |
| Registration popup blocked / in-app browser | Redirect fallback; after the redirect, `/family` sends the user to register or the overview |
| Same account opens `/family/register` twice in two tabs | The second batch fails (`owners/{uid}` already exists) → "You've already registered" → overview |
| Admin approves while the couple is on the page | Live snapshot flips the banner and enables the buttons without a reload |
| Admin suspends mid-edit | The next save fails with permission-denied → toast "Your profile was suspended. Contact the Naamkaran team." and the portal becomes read-only |
| Couple opens `/admin` | `adminGuard` sends them to `/admin/login`. A Google session is never an admin session |
| Couple manipulates `coupleId` in a poll create call | Rules: `canManageCouple(request.resource.data.coupleId)` fails |
| Admin-created couple (no owners) | Works exactly as in Phase 1. It can be claimed later through the "Invite owner" backlog item (§12) |
| Rejected couple keeps resubmitting | Client throttle: one resubmission per hour (`resubmittedAt`). The admin can suspend instead |
| Owner deletes a baby with polls | Same cascade-delete confirm as admin (polls, names, votes, ballots, suggestions, reveal) |

## 11. Phase 2 acceptance checklist

- [ ] A new Google user can register a couple and lands on the overview with the "awaiting approval" banner.
- [ ] While pending, the profile is editable. Babies, polls and suggestions are visible but every create/edit action is disabled, and the rules reject direct API writes (verify with the Emulator UI or the REST API).
- [ ] The admin sees a live pending badge and can approve, reject (with reason), suspend and reinstate. Bulk actions work.
- [ ] After approval the couple can add a baby, create, open and close a poll, moderate suggestions, export voters and schedule a reveal. All of these are scoped to their couple.
- [ ] A rejected couple sees the reason and can resubmit. A suspended couple is fully read-only.
- [ ] Opening another couple's `/family/polls/:id` redirects to `/p/:id` as a guest. Direct Firestore writes to that poll are denied.
- [ ] One Google account can own only one couple.
- [ ] Existing (Phase 1) couples read as approved with no migration, and Phase 1 polls keep working unchanged: voting, results, suggestions, the secret reveal and admin moderation.
- [ ] Still Spark-only, no test files, and `ng build` passes with zero warnings. The poller chunk does not grow, and `/family` is its own lazy chunk.

---

## 12. Backlog: more advanced Phase 2 features

**Cost**: 🟢 works on Spark · 🟡 needs the Blaze plan (pay-as-you-go, free quota usually covers family scale) · 🔴 paid third-party.
**Effort**: S / M / L.

### Recommended next (high value, Spark-friendly)

| # | Feature | Cost | Effort | Notes |
|---|---|---|---|---|
| B1 | **Partner co-owner invite** | 🟢 | S | Owner creates `invites/{token}`; the partner signs in with Google and accepts → added to `ownerUids` + gets their own `owners/{uid}`. The same flow lets the admin hand an admin-created couple to its family ("claim"). |
| B2 | **Multi-round polls** | 🟢 | M | "Start final round" copies the top N names into a new poll linked by `parentPollId`. Voters of round 1 get a "Round 2 is open" banner. |
| B3 | **Name library + syllable-aware suggestions** | 🟢 | M | A static, lazily loaded JSON of a few thousand names with meaning, origin and gender. The baby page suggests names that start with the final syllables. One-tap "Add to poll". |
| B4 | **Invite-only polls** | 🟢 | S | Poll setting `access: 'link' \| 'allowlist'` with an email allowlist. Rules check `request.auth.token.email in poll.allowedEmails` (or a subdoc for large lists). |
| B5 | **Reactions & comments on names** | 🟢 | M | Emoji reactions and short comments per name, visible after voting, moderated by owners. Adds warmth without affecting votes. |
| B6 | **In-app notification centre** | 🟢 | S | `notifications/{uid}/items` written by the client on approval, rejection, new suggestion or reveal time. Bell icon with unread count. No email needed. |
| B7 | **Audit trail** | 🟢 | S | `auditLog` (create-only) entries for approvals, poll status changes, reveal edits and deletes. Shown on couple detail for admins. |
| B8 | **Pronunciation playback** | 🟢 | S | Web Speech API (`speechSynthesis`, `hi-IN` / `en-IN` voices) on name cards. No cost and no backend. |

### Voting & engagement

| # | Feature | Cost | Effort | Notes |
|---|---|---|---|---|
| B9 | Ranked-choice / points voting | 🟢 | M | Ballot stores an ordered list. Tally uses Borda points. Poll setting `votingMode`. |
| B10 | Head-to-head "name tournament" | 🟢 | L | Bracket of pairwise matchups. Fun on mobile and good for long lists. |
| B11 | Live reveal "watch party" | 🟢 | M | Viewers in the countdown room, a live emoji reaction stream at reveal time, and a guestbook of wishes saved under the reveal. |
| B12 | Naming-ceremony invite & RSVP | 🟢 | M | Event details, `.ics` (already built), RSVP per guest, headcount on the couple overview. |
| B13 | Printable keepsake | 🟢 | S | A4 PDF/PNG of the final name, meaning, nakshatra, and the top 5 with vote counts, generated in the browser. |

### Platform & trust

| # | Feature | Cost | Effort | Notes |
|---|---|---|---|---|
| B14 | **App Check** (reCAPTCHA v3/Enterprise) | 🟢/🟡 | S | Blocks scripted votes and spam registrations. The reCAPTCHA free tier covers family scale. |
| B15 | Suggestion profanity / spam filter | 🟢 | S | Client blocklist + length and pattern checks in rules. Auto-reject obvious junk. |
| B16 | Data export & delete (privacy) | 🟢 | M | Couple downloads all their data as JSON/CSV. "Delete my family" request → admin confirms → cascade delete. Helps with privacy-law compliance (e.g. India's DPDP Act). |
| B17 | Per-couple limits | 🟢 | S | `settings/limits` (max babies, max open polls, max names) checked in the UI, with counters checked in rules. |
| B18 | Admin roles (owner / moderator) | 🟢 | S | `admins/{uid}.role`. Moderators can approve couples and suggestions but not delete. |

### Needs Blaze or paid services

| # | Feature | Cost | Effort | Notes |
|---|---|---|---|---|
| B19 | Email notifications (approval, new suggestion, reveal reminder) | 🟡 | S | "Trigger Email" extension + any SMTP provider. |
| B20 | Web push reminders ("poll closes in 2 h", "reveal in 10 min") | 🟡 | M | FCM is free, but sending on a schedule needs a Cloud Function. |
| B21 | Server-side tallies & per-poll Open Graph previews | 🟡 | M | Function keeps `stats/summary`. A Hosting rewrite renders OG tags without leaking the name. |
| B22 | AI name ideas | 🟡/🔴 | M | Cloud Function calls an LLM with syllables, origin preferences and siblings' names, and returns shortlisted names with meanings. The API key stays on the server. Rate-limit it per couple. |
| B23 | Baby photo upload | 🟡 | S | Cloud Storage for Firebase needs the Blaze plan for new buckets. Phase 1 uses external URLs instead. |
| B24 | WhatsApp reminders / broadcast | 🔴 | M | WhatsApp Business API. Manual WhatsApp share links (already built) cover most of the need for free. |

### Product polish

| # | Feature | Cost | Effort | Notes |
|---|---|---|---|---|
| B25 | Multi-language UI (English + Indian languages) and names in Devanagari or other scripts | 🟢 | M–L | Angular i18n or a runtime translation map. A `nameNative` field on names. |
| B26 | PWA (installable, offline shell) | 🟢 | S | `@angular/pwa`. The admin and family portals feel native on phones. |
| B27 | Themes per poll | 🟢 | S | The couple picks a palette or motif (e.g. floral, celestial) for the public poll and reveal pages. |

### Build status
Built: core Phase 2 (§1–§11), **B1** partner invite (and admin hand-over invite), **B6** in-app notification centre, **B7** audit trail, **B14** App Check (reCAPTCHA v3, off until a site key is configured), **B3** name library (static JSON, syllable/gender filter, one-tap add), and **B8** pronunciation as part of the name library.

### Suggested order
1. **Core Phase 2** (this document, §1–§11).
2. B1 Partner invite → B6 Notifications → B7 Audit trail → B14 App Check.
3. B3 Name library → B2 Multi-round → B8 Pronunciation.
4. Engagement items (B5, B11, B12, B13) as the next "delight" release.
5. Blaze items only if usage or demand justifies it.
