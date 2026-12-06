# Naamkaran — build progress

Tracks what is done and what is pending against the PRD (`Baby-Names-Poller-PRD.md`).

## 🚀 Live status
Live at https://naam-karan-c4dc8.web.app (Spark plan). Checked 5 Dec 2026.
- [x] Firebase project set up: Firestore database, Google + Email/Password sign-in, first admin
- [x] Hosting is up to date with every feature below, including the How-to videos and App Check (bundle `main-YLVNI4G4.js`)
- [x] App Check on with **Fraud Defense** (formerly reCAPTCHA Enterprise; the classic v3 option is deprecated in the console). Site key in `environment.ts`; the reCAPTCHA badge is hidden and the footer shows Google's notice. A live token exchange returns a token
- [x] Firestore rules and indexes deployed (`firestore.rules` as of `769de94`: poll create from the family portal, guesses, blessings, roles, prefs, feedback)
- [ ] App Check: after 1–2 days of mostly *verified* requests in App Check → Metrics, press **Enforce** for Cloud Firestore, then Authentication. Add the `ng serve` debug token under *Manage debug tokens* first
- [ ] End-to-end on the live project with a spare Google account: register → approve → baby → poll → vote → guess → close → reveal → blessing → certificate; then delete the test family

Deploy order whenever `firestore.rules` or `firestore.indexes.json` change: `firebase deploy --only firestore` **before** `npm run build && firebase deploy --only hosting`.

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
- [x] 4B-1 Family **Settings** page (`/family/settings`; admin: `/admin/couples/:id/settings`) with new-poll defaults (incl. poll length); new polls are seeded from them; a poll's Settings tab says "Matches your family defaults" or lists what's custom, with "Use family defaults"
- [x] 4B-2 Name order (our order / A–Z / shuffled per voter, stable across reloads) and which details show on name cards (meaning, origin, gender)
- [x] 4B-3 Let voters change their vote on/off (enforced in the rules; the confirm dialog says so)
- [x] 4B-4 Suggestions: auto-add (off / matching syllables / everything), declined names (≤ 50, declined kindly), meaning required (rules-enforced). Runs on the family's device while the portal is open
- [x] 4B-5 Reveal look: envelope or simple, confetti / petals / diyas / none, show stats, runners-up (stored with the reveal only when on), thank-you note. Family default + per poll on the Reveal tab
- [x] 4B-6 Per-person notifications (`users/{uid}.notify`): suggestions to review, new votes since last looked, poll closing within a day, daily summary
- [x] 4C-1 Heading style for poll pages (classic serif / modern sans / elegant script), picked on the family profile with a live sample of the parents' names; script font loads only when used
- [x] 4C-2 Cover photo per poll (Settings tab): shrunk on the phone to WebP/JPEG ≤ 160 KB, stored in `polls/{id}/media/cover` (Spark plan, no Storage), shown on the poll, thank-you and results pages
- [x] 4C-3 "Who has voted" list (off by default, per poll / family default): voters opt in from the vote dialog (remembered on Profile); `polls/{id}/voters/{uid}` holds name + relation only, never picks
- [x] 4C-4 Team roles: co-parent (everything; owners from before roles), helper (names, suggestions, recorded votes), viewer (read only). Invite with a role, change roles on the profile page; enforced in the rules

## ✅ Feedback, footer & About
- [x] "Send feedback / Suggest an idea / Report a bug" in the poller account menu (and phone sheet) and the family portal menu → `feedback/{id}`; admin inbox at `/admin/feedback` (status New/Seen/Done, reply by e-mail, delete) with nav + bell badges
- [x] Site-wide footer with © and the developer; About page (`/about`) with the developer card. Edit `src/app/core/config/app-info.ts` to change the name, bio or links

## ✅ Reveal numbers, Reopen lock & spreadsheet
- [x] The reveal's vote numbers come from the latest votes: on save/edit, after a vote is removed, and re-synced when the Reveal tab sees them out of date
- [x] "Reopen" is hidden on polls whose name is revealed or scheduled, with a note pointing to "Undo reveal" in the Reveal tab
- [x] "Download spreadsheet" on the Results and Voters tabs: one .xlsx with Summary, Results (ranked names) and Voters (who picked what) tabs, built in the browser with no library (`core/utils/xlsx-export.ts`); replaces the voters CSV

## ✅ Guess the name, blessings & keepsakes
- [x] Guess the name: voters guess on the thank-you page while voting is open (private). The reveal shows "N of M guessed X" + who, and "You guessed right!"
- [x] Blessings wall under the reveal: one wish per guest, family approves (or shows straight away), hides, pins to the certificate. New poll tab "Blessings" with a waiting badge
- [x] Reveal card: tall status/story size + post size, with vote numbers. On phones it goes straight to the share sheet
- [x] Naming certificate page (`/p/:id/certificate`), A4, "Save as PDF / Print", optional all-blessings page
- [x] Fix: poll QR codes failed to draw in some builds (`qrcode` default export)
- [x] Fix (rules): families couldn't create a poll together with its names ("Missing or insufficient permissions"). The names rule looked up a poll that only exists after the batch. Admins were unaffected

## ✅ Insights panel
- [x] Results tab → Insights: favourites by family side (Mum's, Dad's, siblings & cousins, friends), plain-language highlights, turnout tiles, suggestion and guess stats
- [x] No new data or rules: it works on running polls as is

## ✅ How-to videos
- [x] Fix: Reveal tab said "0 of 0 guessed" when nobody guessed
- [x] Six tutorial videos recorded from the emulators (`tools/tutorials/record.sh`): register as a couple, register a baby, create a poll, close a poll, reveal the name, poll settings
- [x] How-to videos page: public `/how-to` + family portal `/family/how-to`. Linked from the parents' sign-up page, the side menu, Getting started and Settings. Streams small web copies from Hosting, loaded only on play, with a step list under each video

## ✅ Privacy policy & Terms
- [x] `/privacy` and `/terms` (public), written for families and India's DPDP Act 2023: what's collected, who sees what (the family sees each voter's picks), services used, retention, children, rights, contact
- [x] Linked from the footer, the Google sign-in card ("By continuing, you agree…") and the family sign-up form
- [x] Contact and "last updated" date live in `core/config/app-info.ts` (`contactEmail`, `legalUpdated`). With no email set, the pages point to Send feedback and the About page
- [ ] Set `contactEmail` to a public address for privacy requests
- [x] Updated for Google Analytics (5 Dec 2026)
- [ ] Update both pages (and `legalUpdated`) before adding payments
- [ ] Optional: have a lawyer review them before charging money

## ✅ Hindi & Gujarati poll pages (C1 / B25)
- [x] `core/i18n`: `I18n` service + impure `t` pipe. Language = the guest's choice (menu, saved on the device as `nk-lang`), else the poll's language, else the browser's, else English. Applies on `/p/…` only; landing, portals and admin stay English
- [x] Dictionaries `hi.ts` / `gu.ts` keyed by the English text (316 strings), lazy-loaded per language. A missing entry shows English. Toasts and confirm dialogs translate fixed messages; dates use `hi-IN` / `gu-IN`
- [x] Language menu (English · हिंदी · ગુજરાતી) in the header on poll pages, deferred so the landing page doesn't load it
- [x] Poll setting "Language of the poll page" (Basics): each guest's phone language (default) · English · हिंदी · ગુજરાતી. Stored as `polls/{id}.language` (missing/null = phone language); rules validate it
- [x] Names in the guest's script under the English spelling (ballot cards, leaderboard, reveal, certificate): `native-script.ts` transliterates (gender decides final a / i: रुद्र vs अनन्या; कृ, ष्ण, क्ष, nasal ं; a list of popular names with long vowels like काव्या, आदित्य), Gujarati derived from Devanagari. Parents can correct each name (Edit name → "In Hindi" / "In Gujarati"; `deva` / `gujr` on the name)
- [x] Checked in the emulators at 390 px: Hindi ballot + vote dialog, Gujarati results / reveal / certificate, poll default (gu) without a choice, menu switch, English hides the script line, saved spelling used; 310 rules tests pass
- [ ] **Deploy rules** (`firebase deploy --only firestore`) for the `language` check. The app works before it: the field isn't blocked, just not validated
- [ ] Have a native Hindi and a native Gujarati speaker read through `hi.ts` / `gu.ts` (machine-quality wording is likely in places)
- [ ] Later: "My votes" / profile pages, the account menu and the reveal card image are still English; a "show names in script" option for English readers

## ✅ Usage stats (Google Analytics)
- [x] `core/services/analytics.service.ts`: gtag.js loaded at idle (not the Firebase SDK). Production only; off under the emulators and when the browser sends Do Not Track / Global Privacy Control
- [x] Page views report the route pattern and its fixed title (`/p/:pollId/results`, "Live results · Naamkaran"), never the real address, `document.title` or the referrer. No user ID; Google signals and ad personalisation off
- [x] Events: `family_registered`, `poll_published`, `vote_cast`, `name_revealed`, with no parameters
- [x] Opt-out per device (`localStorage['nk-analytics'] = 'off'` + Google's `ga-disable-<id>` flag): Profile → Your privacy, family Settings → Privacy, and a checkbox on `/privacy`
- [x] Checked in Chrome against the production build with every Google request blocked and logged: one hit per page, no poll IDs, tokens or query strings; nothing at all after opting out. Note: `send_page_view: false` inside `config` did **not** stop gtag's automatic page view (it sent the real URL); a global `gtag('set', 'send_page_view', false)` before `config` does
- [x] Fix: legal pages' links and checkbox used a gradient token as a colour; now `--nk-gold-ink`
- [ ] In Google Analytics → Admin → Data retention, confirm event data retention is **2 months** (the Privacy policy says so)
- [ ] Optional: mark `poll_published`, `vote_cast` as key events in GA; in Admin → Data collection, keep Google signals off

## ✅ Shagun UPI QR on the reveal page
- [x] Reveal settings toggle "Shagun: show your UPI QR on the reveal page" with UPI ID (required, `name@bank`) and an optional payee name. Shown in the poll's Reveal tab (both forms) and as a family default in Settings → Name reveal. Off by default, also for older polls
- [x] Stored in `revealStyle.shagun` / `upiId` / `upiName`, written **only while shagun is on**, so the UPI ID leaves the public poll doc when it's turned off. Rules check the keys, the UPI ID pattern and a 60-character name
- [x] Guest card after the reveal animation (`ShagunCard`): QR (`upi://pay?pa=…&pn=…&cu=INR&tn=Shagun for <name>`, no amount), "Pay with a UPI app" on phones, copy UPI ID, and a note that the money goes straight to the parents. Hindi and Gujarati included (323 strings)
- [x] Rules fix found while testing: a couple update re-checked all of `prefs` and `pollLook` and could hit Firestore's 1000-expression limit; updates now check only the settings they change (creates still check everything)
- [x] Privacy policy (what's public, payments happen in UPI apps) and Terms (payments are between guests and parents)
- [x] Checked in the emulators at 390 px: bad UPI ID blocks Save, defaults save, guest card in hi / gu / en; 320 rules tests pass
- [ ] **Deploy rules** before families use it: until then the old rules reject a reveal save with shagun on (saves with it off work as before)

## ✅ Apply family settings to existing polls
- [x] After saving **New poll defaults** or **Name reveal** in Settings, a dialog lists the family's polls that would change (all ticked; untick any). Polls that already match are left out
- [x] Defaults go to drafts and open polls without a reveal. Closing dates, titles, texts and language are never touched. Polls with votes keep their voting rules ("Has 6 votes: voting rules kept") and get only the display settings; vote counts come from a server count query
- [x] Reveal look: polls before the reveal get the whole look; revealed or scheduled polls only shagun and the blessings wall
- [x] Each poll is saved the same way as on its own tab (same rules, activity log). "Updated 2 polls · Undo" restores what each poll had
- [x] Checked in the emulators: rules kept on a voted poll, draft fully updated, revealed poll untouched by defaults and kept its animation, Undo restores all three. No rules change

## ✅ Scratch-card reveal & comfort settings for signed-out visitors
- [x] Third reveal style "Scratch card: guests scratch to see it" (`revealStyle.style = 'scratch'`): a gold foil canvas over the name; past 45% scratched it fades and the usual letter-by-letter name and celebration play. No auto-play. "Reveal without scratching" for keyboards / screen readers; reduce motion skips straight to the name as before; light vibration if the guest allows it
- [x] "Text & display" menu (theme, text size, reduce motion, high contrast; saved on this device) in the header for anyone not signed in, on the landing page (loaded when idle, still no Firebase) and on poll pages (in the guest's language). Replaces the light/dark toggle; signed-in pollers keep the account menu and Profile
- [x] Rules: the scratch style is allowed. **Budget fix:** a family's first Settings save (all sections, shagun on) went over Firestore's 1000-expression limit; true/false fields are now checked in one step (`bools()`), and couple updates work out `changed()` once. New rules test "1000-expression budget…" guards it (322 tests pass)
- [x] Small fix: the header "Sign in" button on poll pages is now translated
- [x] Checked in the emulators at 390 px: scratch (partial, full, skip) in Hindi/English; comfort menu signed out on the landing page (applies at once, survives reload, no Firebase) and on a poll page in Gujarati
- [ ] **Deploy rules** before families pick the scratch card (the old rules reject `scratch`; other saves work)

## ✅ Rules audit: 1000-expression limit per request
- [x] Measured every write path and the reads that look other documents up (38 worst-case requests: every optional field filled, 50 picks, 50 names, full settings) in the emulator: a padding function of known size was added to every `allow` and raised until the request failed. 1 pad term ≈ 6 expressions (a trivial read fails past 160 terms)
- [x] Found over the limit: a rejected family resubmitting a full profile together with settings; at the limit: registration or a profile save carrying settings, and a settings save (first save, or all three sections)
- [x] Fix: settings (`prefs`) are only ever saved on their own (as the app already does), so registration, resubmit and profile saves can't carry them and never pay for checking them; `changed()` worked out once per update. Two new rules tests (324 pass)
- [x] Headroom now (expressions to spare, approx.): settings save, resubmit ~360 · poll create with 50 names, poll settings, reveal save ~420 · registration, profile save, admin poll edit ~480 · votes, suggestions, guesses, blessings, invites, notifications, feedback ~650–780 · reads ~840–900. Recorded vote (proxy) and the family's blessing moderation measure ~240/360 but are understated: their `allow` comes second, so the padding counted twice
- [ ] When adding fields to `prefs`, `revealStyle`, `display` or the poll doc, re-run the budget check (budget script: padded rules per request; the settings save is the tightest path)

## ✅ B4: invite-only polls & guest list
- [x] Per-poll **Who can vote**: anyone with the link (default; also old polls) or only people on the family's guest list. Switching an open poll to invite-only keeps the votes already cast
- [x] One guest list per family (`couples/{cid}/guests/{email}`): add emails in bulk or everyone who voted before, remove, decline; Settings links to it, and it's in the family menu (not the phone bottom bar)
- [x] Guests not on the list see *Ask to join* (name, relation); the family gets a bell alert and approves or declines; the guest's page turns into the ballot by itself once approved. Declined guests see a polite note
- [x] Rules: voting, vote changes, suggestions and guesses on an invite-only poll need an approved entry; guests can only create their own request (never approve themselves); the family can't put a uid/pollId on entries it adds. ~30 new rules tests (355 pass); budget re-run: invite-only vote, vote change, suggestion and guess still ~600–660 expressions to spare (the guest-list lookup costs about one pad term); ask to join ~360 (understated: second `allow create`), family adds/approves a guest ~780–840
- [x] Translated (Hindi/Gujarati) join card and sign-in note; Privacy policy lists the guest list and join requests
- [x] Checked in the emulators at 390 px: ask to join → request → family approves → ballot appears live; guest list page; poll form; Settings link; bell count
- [ ] **Deploy rules** before turning a poll invite-only (old rules reject the `access` field and the guest list)

## ✅ B17: per-family limits
- [x] Defaults: 5 babies, 10 polls, 100 names per poll; admin overrides per family and **Recount** (couple page → Limits)
- [x] Rules: a new baby or poll must raise its counter by exactly one in the same batch, up to the limit (admins exempt); counters only ever go down otherwise; families can't change their own limits. 18 new rules tests (414 pass); budget: add baby ~540 expressions to spare, poll create unchanged (~360)
- [x] App: friendly message before the baby / poll dialog opens; names checked before adding (poll create, names editor, name ideas, approving suggestions; automatic adding stops quietly at the limit)
- [x] Checked in the emulators: family at 10 polls gets the message; admin recount (10 → 1) and raising the poll limit
- [ ] Names per poll are app-only (rules can't count a batch). Older families start counting polls from 0 until an admin recounts
- [ ] **Deploy hosting first, then rules** (new app + old rules works; the old app with the new rules can't create polls or babies, because it doesn't send the counter. A tab left open on the old app needs a reload)

## ✅ B5: reactions & comments on names
- [x] Per-poll switch (poll form, basics), on for new polls; existing polls stay as they are (off)
- [x] Voters, after voting: five reactions per name (one per person per name) and short comments, on the thank-you page and the closed-poll page. Their picks and names with activity first; "Show all names" for the rest. Comments by others show straight away; authors can delete their own
- [x] Family: *Reactions & comments* in the poll's Results tab, busiest names first; hide, show again or delete any comment (activity log). Viewers can only read
- [x] Rules: only people who voted and the family read or write; open or closed polls only; reactions limited to the five keys; comments 1–200 characters on a name that's on the ballot, never posted hidden or for someone else; only the family moderates. 41 new rules tests (396 pass). Budget: new paths 720–840 expressions to spare; poll create/settings still ~360
- [x] Deleting a poll deletes its reactions and comments. Translated (Hindi/Gujarati); Privacy policy updated
- [x] Checked in the emulators at 390 px (Gujarati): react, comment, delete own, hidden comments not shown to voters; family view, hide/show
- [ ] **Deploy rules and hosting** (until the rules are deployed, the switch saves but reactions and comments are refused)

## ✅ B2: final round (two-round polls)
- [x] Decided 6 Dec 2026: two rounds only, started by hand
- [x] Family: *Start a final round* on the Results tab once round 1 has closed (not after a reveal): shortlist 2–5 names (top 3 picked), picks per voter, closes in 3 / 7 / 14 days or by hand. Works on existing polls
- [x] Round 1 votes move to a family-only archive; the final round reuses votes and ballots, so results, reveal, recorded votes and alerts need no changes. An interrupted start shows *Finish starting* and is safe to rerun
- [x] *Final round / Round 1* switch for Results, Names and Voters (Round 1 read only); download named by round
- [x] Checked in the emulators at 390 px (Gujarati): start on an existing closed poll (7 votes moved), Final / Round 1 switch, guest sees the note, round 1 counts and the 3 shortlisted names only, final vote saves
- [x] Voters: *Final round* note, only the shortlist on the ballot, everyone votes again; round 1 votes for the shortlist shown unless results are family-only; suggestions off. Translated (Hindi/Gujarati); Privacy policy updated
- [x] Rules: final-round picks must be on the shortlist; archive written only by co-parents/admins once a final round exists. 22 new rules tests (436 pass). Budget: final-round votes (invite-only, 5 picks) ~600 expressions to spare, same as before; saving the shortlist / settings on a final-round poll ~300
- [ ] Voters who only voted in round 1 lose access to reactions, comments and live results until they vote again in the final round
- [ ] **Deploy rules first, then hosting** (the old app never starts a final round, so new rules are safe with it; the new app on old rules would stop halfway when moving round 1 votes)

## 🐞 Fix: family portal slow to open (user report, 6 Dec 2026)
- [x] Opening /family checked "which family is this?" on the server three times in a row (landing guard, portal guard, resolver), each waiting for App Check and the hourly sign-in token refresh. Now one lookup is shared for 30 s, and a family already on this device is answered from the local cache (the server copy refreshes in the background); new registrations and joins still ask the server
- [x] The portal's code (shell + overview) starts downloading alongside those checks instead of after them
- [x] Emulators with 400 ms of added network delay: 7.5 s → 5.4 s until the overview shows (the local test server queues downloads; Firebase Hosting doesn't, so the real gain should be larger)
- [ ] Optional (Firebase console → App Check → apps → token time to live): raise from 1 hour to 1 day, so the reCAPTCHA check runs at most once a day per device

## 🐞 Fix: "Results aren't available" right after voting (user report, 5 Dec 2026)
- [x] On slow connections the live results listener started on the phone's local copy of the new vote, before the server had it; the rules refused it and the thank-you page showed "Results aren't available right now" until a reload. Listeners that need "has voted" now wait until the vote is on the server (Firestore pending-write flag; no extra reads). Reproduced and checked in the emulators with 1 s of network latency

## 🧭 Next
**Trust & housekeeping**
- [ ] B16: export everything / "delete our family's data" (the spreadsheet download covers votes only). *Deferred 5 Dec 2026; until then the Privacy policy routes deletion requests to us*

**Features (Spark-friendly)**
- [x] C1 / B25: Hindi and Gujarati poller pages; names in Devanagari / Gujarati script (see below)
- [ ] B12: naming-ceremony invitation with RSVP (`.ics` already exists). *Deferred 5 Dec 2026; open questions: who can RSVP, invite before the reveal, Google sign-in to reply, meal choices*
- [x] B2 multi-round polls: one final round, started by hand (see below)
- [x] B4 invite-only polls (see below)
- [x] B5 reactions & comments on names (see below)
- [ ] B9 ranked voting · B10 name tournament · B11 live watch party. *Deferred 5 Dec 2026*
- [ ] B15 suggestion spam filter. *Deferred 5 Dec 2026*
- [x] B17 per-family limits (see below)
- [ ] B18 admin roles. *Deferred 5 Dec 2026*
- [ ] B26: installable app (PWA: manifest, service worker for app code only, update toast, install hint). *Deferred 5 Dec 2026*
- [ ] Deferred from Phase 4: sounds

**Needs Blaze**
- [ ] B19 e-mail notifications · C6 / B20 push reminders · B21 per-poll link previews + server tallies · B22 AI name ideas · B23 photo uploads · B24 WhatsApp reminders

**Monetisation (after the first family's feedback)**
- [ ] "Order a framed certificate / blessings book" via print-on-demand
- [ ] Celebration pack (one-time per baby) with Razorpay (needs Blaze + the policy pages)
- [ ] Paid invitation designs; pandit / photographer referrals
