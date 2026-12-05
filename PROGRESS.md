# Naamkaran — build progress

Tracks what is done and what is pending against the PRD (`Baby-Names-Poller-PRD.md`).

## ✅ Done
- [x] Project scaffold: Angular 22.3 (zoneless, standalone, OnPush), SCSS, no SSR, no test setup, strict TS
- [x] Dependencies: Angular Material/CDK 22, Firebase JS SDK 13, ng2-charts, chart.js, canvas-confetti, qrcode
- [x] Firebase: `firebase.json`, `.firebaserc` (naam-karan-c4dc8), `firestore.rules`, `firestore.indexes.json`, real web config in environments
- [x] Jyotish data + `getSyllables()`; models; typed converters; services; guards
- [x] Theme (custom M3 palette, ivory light / plum dark), typography, motion, reduced-motion
- [x] Shared components (confirm, empty state, page header, KPI tile, syllable chips, skeleton, QR share, countdown, name card, leaderboard)
- [x] Landing page, 404
- [x] Poller: poll page (all states, ballot, filters, sticky bar), Google sign-in, suggestions, confirm vote, thank-you, results, reveal page + reveal experience
- [x] Admin: login, shell (sidenav, breadcrumbs, pending badge, theme toggle, logout)
- [x] Admin: dashboard (KPIs, poll selector, bar/line/doughnut charts, leaderboard, activity feed)
- [x] Admin: couples list (cards/table, search, sort, pagination), couple dialog, cascade delete
- [x] Admin: couple detail + babies, baby dialog (Rashi → Nakshatra → Pada, editable syllable chips, linked-poll sync)
- [x] Admin: baby detail + create-poll stepper (basics, rules, names with bulk paste + drag reorder, review)
- [x] Admin: polls list; poll detail tabs (Results, Names, Voters, Suggestions, Share, Reveal, Settings)
- [x] Admin: suggestions moderation (status/poll filters, approve with edit, reject with reason, bulk)
- [x] Admin: reveal (pick from ballot or free text, now/schedule, live preview, apply to sibling polls, edit, undo, share)
- [x] README (setup, admin creation, dev/build/deploy, emulators, decisions)
- [x] `ng build`: zero errors, zero warnings; initial bundle 353 kB (budget 500 kB)
- [x] Pushed to https://github.com/Darshan1821/naamkaran (branch `main`)
- [x] Headless smoke test: landing, admin login and 404 render without console errors

## ⏳ Phase 1 setup (needs you / the Firebase console)
- [ ] Create the Firestore database (Standard edition, `(default)`, production mode)
- [ ] Enable Email/Password and Google sign-in providers
- [ ] `firebase deploy --only firestore` (rules + indexes)
- [ ] Create the first admin (Auth user + `admins/{uid}` doc)
- [ ] End-to-end test against the live project: vote twice from two tabs, scheduled reveal, suggestion approval
- [ ] `firebase deploy --only hosting`

## 🧭 Phase 2 — couple self-service (spec: `docs/PRD-phase-2.md`)
- [x] PRD written: roles, approval state machine, routes, data model, rules, admin + couple portal, edge cases, backlog
- [x] Data model: `owners/{uid}`, couple approval fields, `invites`, `notifications`, `auditLog` (+ index)
- [x] Firestore rules: `canReadCouple` / `canManageCouple`, self-registration, status transitions, invites, notifications, audit
- [x] Rules verified in the Firestore emulator: 69 checks, including 18 Phase 1 compatibility checks (throwaway script outside the repo)
- [x] `Workspace` + workspace-scoped `AdminStore`; admin screens reused by the couple portal
- [x] `/family` landing, Google sign-in, registration, guards + couple resolver, `/family/join/:token`
- [x] Couple portal shell, status banner, overview + getting-started checklist, profile (edit / resubmit), locked states, preview-mode baby form
- [x] Scoped babies / polls / suggestions / reveal; `familyPollGuard` → `/p/:id` for other families' polls
- [x] Admin: approvals page (filters, bulk), live badge, KPI tile, approval card, owners + hand-over invite, activity log, status in couples list
- [x] Poller: "You're a host of this poll · Manage" chip; landing "Parents: start your own poll" link
- [x] B1 partner invite · B6 notification centre · B7 audit trail · B14 App Check · B3 name library (+ B8 pronunciation)
- [x] `ng build`: zero errors, zero warnings; initial bundle unchanged (354 kB)
- [x] Recorded (proxy) votes: admins and approved owners record votes for family members without Google (Voters tab → *Record a vote*); rules + 19 emulator checks (87 total, all Phase 1 checks still pass)

- [x] Voters can change their vote while the poll is open (thank-you → *Change my vote*, picks preselected, "New since you voted" badges); rules + 12 emulator checks (99 total)

## 🎨 UI/UX review fixes (ui-ux-pro-max audit)
- [x] Contrast: `--nk-gold-ink` (5.6:1) for eyebrows, gold icons and syllable pills (were 2.1–3.5:1)
- [x] No text below 12px; ballot chip remove buttons have a 44×44 tap area
- [x] No stray browser tooltips from `title` inputs (page header, empty state, not-found)
- [x] Warm stepper header states; admin/family form dialogs go full-screen on phones
- [x] Getting started: waiting steps shown as status, one "next step" button
- [x] Couple cards: whole card opens the couple; delete moved into a ⋮ menu
- [x] Poller: haptic tap on vote submit, "No Google account?" hint, filters folded behind a button on phones

## 📱 Mobile redesign & loading states
- [x] Phones: bottom navigation (5 sections, badges), back-arrow + page-title top bar, account menu holds "Public site"
- [x] Phones: polls / voters / couples tables become card lists; 2-column KPI tiles; stacked suggestion actions; compact page headers
- [x] Phones: leaderboard without the meaning column, 2-column baby facts, full-width filters, compact signed-in row and share buttons
- [x] Ghost loading: pre-boot skeleton page, route progress bar, skeletons for activity log, invite and checklist
- [x] Busy buttons: inline white spinner, brand colour kept while disabled ("Signing in…")
- [x] Verified at 390px and 1280px against the Firebase emulators (throwaway scripts outside the repo)

## ⏳ Phase 2 rollout (needs you)
- [ ] `firebase deploy --only firestore` (new rules + `auditLog` index; also needed for recorded votes), then `npm run build && firebase deploy --only hosting`
- [x] App Check on with **Fraud Defense** (formerly reCAPTCHA Enterprise; classic v3 is deprecated in the console), site key in `environment.ts`; the reCAPTCHA badge is hidden and the footer shows Google's notice
- [ ] App Check: after 2–3 days of mostly *verified* requests in App Check → Metrics, press **Enforce** for Cloud Firestore and Authentication
- [ ] End-to-end on the live project: register a family with a second Google account → approve → baby → poll → vote → reveal; invite a partner

## ✅ Phase 3 — poller profile & "My votes" (spec: `docs/PRD-phase-3.md`)
- [x] Public header on `/`, `/p/**`, `/me/**`: brand, theme toggle, Sign in / avatar. Account menu is a dropdown on larger screens and a bottom sheet on phones
- [x] Theme: Light / Dark / Auto (follows the device; Auto is the default for new visitors)
- [x] `/me/votes`: votes grouped by couple, with status chips, timing, picks with medals (when results are visible to the voter), revealed name + "Your pick won", "Your family's poll" tag, filters, search, recently viewed polls (this device)
- [x] `/me/suggestions` with Pending / Added / Not added (+ parents' reason); `/me` profile with stats, appearance, privacy notes, switch account, sign out
- [x] Phones: `/me/**` 3-item bottom nav, back arrow to the last poll; desktop: section tabs
- [x] Landing: "Your recent polls"; thank-you: "See all your votes". First-time visitors still don't download Firebase on `/`
- [x] Rules: own-only collection-group `list` for votes and suggestions. Emulator checks 110/110, all Phase 1/2 checks unchanged
- [x] `firestore.indexes.json` field overrides: `votes.uid`, `suggestions.suggestedByUid` (collection-group)
- [x] Verified at 390px and 1280px, light and dark, against the emulators (throwaway scripts outside the repo)

## ⏳ Phase 3 rollout (needs you)
- [ ] `firebase deploy --only firestore` **before** hosting (rules + the two index overrides + new accent colours; wait until the indexes show "Enabled" in the console before "My votes" loads)
- [ ] `npm run build && firebase deploy --only hosting`

## ✅ Small fixes after Phase 3
- [x] 15 accent colours for couples (was 6), each ≥ 6:1 contrast, with a live "family card" preview; one shared picker for the admin dialog and family profile. Rules accept the new colours
- [x] Theme control shown once: signed-in pollers use the account menu; the header's quick toggle shows only when signed out (or for admin sessions)

## 🧭 Phase 4 — preferences & customisation (spec: `docs/PRD-phase-4-preferences.md`)
- [x] 4A-1 Text size (Standard / Large / Extra large) on Profile & settings, plus a quick A− / A+ in the account menu
- [x] 4A-2 Reduce motion, High contrast, Vibrate when I vote (on top of the phone's own reduced-motion setting)
- [x] 4A-3 Preferences saved on the device (`nk-prefs`) and synced to `users/{uid}` for signed-in Google accounts (newer change wins)
- [x] 4A-4 "How the family sees you": display name + relation, asked in the vote confirm dialog and on Profile; shown in the Voters tab (tag + search) and the CSV "Relation" column
- [x] 4A-5 Poll page look from the family profile: use the family colour on poll pages + background pattern (mandala, florals, stars & moon, rangoli dots, plain); copied to the family's polls on save (`poll.appearance`)
- [x] 4A-6 "What voters see" in poll settings: welcome message, date of birth, rashi/nakshatra, voter count (all on by default)
- [ ] 4A deferred: sounds (the app has none yet); comfort settings for signed-out visitors beyond the device; the "Make it comfortable" first-visit prompt
- [x] 4B-1 Family **Settings** page (`/family/settings`; admin: `/admin/couples/:id/settings`) with new-poll defaults (incl. poll length); new polls are seeded from them; a poll's Settings tab says "Matches your family defaults" or lists what's custom, with "Use family defaults"
- [x] 4B-2 Name order (our order / A–Z / shuffled per voter, stable across reloads) and which details show on name cards (meaning, origin, gender)
- [x] 4B-3 Let voters change their vote on/off (enforced in the rules; the confirm dialog says so)
- [x] 4B-4 Suggestions: auto-add (off / matching syllables / everything), declined names (≤ 50, declined kindly), meaning required (rules-enforced). Runs on the family's device while the portal is open
- [x] 4B-5 Reveal look: envelope or simple, confetti / petals / diyas / none, show stats, runners-up (stored with the reveal only when on), thank-you note. Family default + per poll on the Reveal tab
- [x] 4B-6 Per-person notifications (`users/{uid}.notify`): suggestions to review, new votes since last looked, poll closing within a day, daily summary
- [ ] 4B deferred: reveal sound (no sounds yet); scratch-card reveal; "Apply to open polls" diff dialog for poll defaults (polls keep their own settings; use the poll's "Use family defaults")
- [x] 4C-1 Heading style for poll pages (classic serif / modern sans / elegant script), picked on the family profile with a live sample of the parents' names; script font loads only when used
- [x] 4C-2 Cover photo per poll (Settings tab): shrunk on the phone to WebP/JPEG ≤ 160 KB, stored in `polls/{id}/media/cover` (Spark plan, no Storage), shown on the poll, thank-you and results pages
- [x] 4C-3 "Who has voted" list (off by default, per poll / family default): voters opt in from the vote dialog (remembered on Profile); `polls/{id}/voters/{uid}` holds name + relation only, never picks
- [x] 4C-4 Team roles: co-parent (everything; owners from before roles), helper (names, suggestions, recorded votes), viewer (read only). Invite with a role, change roles on the profile page; enforced in the rules
- [ ] C1 next: Hindi/Gujarati poller pages (its own round)
- [ ] C6 deferred: push reminders (needs Blaze for Cloud Functions + FCM)

## ⏳ Phase 4A rollout (needs you)
- [ ] `firebase deploy --only firestore` **before** hosting (new `users/{uid}` rules, vote `relation`, couple `pollLook`, poll `appearance`/`display` validation). Old polls without these fields read as gold + mandala with everything shown
- [ ] `npm run build && firebase deploy --only hosting`

## ✅ Feedback, footer & About
- [x] "Send feedback / Suggest an idea / Report a bug" in the poller account menu (and phone sheet) and the family portal menu → `feedback/{id}`; admin inbox at `/admin/feedback` (status New/Seen/Done, reply by e-mail, delete) with nav + bell badges
- [x] Site-wide footer with © and the developer; About page (`/about`) with the developer card. Edit `src/app/core/config/app-info.ts` to change the name, bio or links
- [ ] Rollout: `firebase deploy --only firestore` (new `feedback` rules) before hosting

## ✅ Reveal numbers, Reopen lock & spreadsheet
- [x] The reveal's vote numbers come from the latest votes: on save/edit, after a vote is removed, and re-synced when the Reveal tab sees them out of date
- [x] "Reopen" is hidden on polls whose name is revealed or scheduled, with a note pointing to "Undo reveal" in the Reveal tab
- [x] "Download spreadsheet" on the Results and Voters tabs: one .xlsx with Summary, Results (ranked names) and Voters (who picked what) tabs, built in the browser with no library (`core/utils/xlsx-export.ts`); replaces the voters CSV
- [ ] Rollout: `npm run build && firebase deploy --only hosting` (no rules change)

## ✅ Guess the name, blessings & keepsakes
- [x] Guess the name: voters guess on the thank-you page while voting is open (private). The reveal shows "N of M guessed X" + who, and "You guessed right!"
- [x] Blessings wall under the reveal: one wish per guest, family approves (or shows straight away), hides, pins to the certificate. New poll tab "Blessings" with a waiting badge
- [x] Reveal card: tall status/story size + post size, with vote numbers. On phones it goes straight to the share sheet
- [x] Naming certificate page (`/p/:id/certificate`), A4, "Save as PDF / Print", optional all-blessings page
- [x] Fix: poll QR codes failed to draw in some builds (`qrcode` default export)
- [x] Fix (rules): families couldn't create a poll together with its names ("Missing or insufficient permissions"). The names rule looked up a poll that only exists after the batch. Admins were unaffected
- [ ] Rollout: `firebase deploy --only firestore` (rules: `guesses`, `blessings`, `revealStyle.guessing/blessings`) **before** `npm run build && firebase deploy --only hosting`

## ✅ Insights panel
- [x] Results tab → Insights: favourites by family side (Mum's, Dad's, siblings & cousins, friends), plain-language highlights, turnout tiles, suggestion and guess stats
- [x] No new data or rules: it works on running polls as is. It ships with hosting

## ✅ How-to videos
- [x] Six tutorial videos recorded from the emulators (`tools/tutorials/record.sh`): register as a couple, register a baby, create a poll, close a poll, reveal the name, poll settings
- [x] How-to videos page: public `/how-to` + family portal `/family/how-to`. Linked from the parents' sign-up page, the side menu, Getting started and Settings. Streams small web copies from Hosting, loaded only on play, with a step list under each video
- [x] Fix: Reveal tab said "0 of 0 guessed" when nobody guessed
- [ ] Ships with `npm run build && firebase deploy --only hosting`

## ⏳ Phase 4C rollout (needs you)
- [ ] `firebase deploy --only firestore` **before** hosting (roles: `owners.role`, `invites.role`, helper/viewer limits; `media/cover`, `voters`, `appearance.headingFont/hasCover`, `display.showWhoVoted`, `identity.listed`). Owners without a role stay co-parents, and polls without the new fields look and work as before
- [ ] `npm run build && firebase deploy --only hosting`

## ⏳ Phase 4B rollout (needs you)
- [ ] `firebase deploy --only firestore` **before** hosting (couple `prefs`, poll `display`/`allowVoteChange`/`requireMeaning`/`revealStyle` validation, vote-change switch, meaning rule, `users.notify`). Polls without these fields behave exactly as before
- [ ] `npm run build && firebase deploy --only hosting`
