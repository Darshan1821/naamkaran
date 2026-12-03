# Naamkaran — build progress

Tracks what is done and what is pending against the PRD (`Baby-Names-Poller-PRD.md`).

## ✅ Done
- [x] Project scaffold: Angular 22.3 (zoneless, standalone, OnPush), SCSS, no SSR, no test setup, strict TS
- [x] Dependencies: Angular Material/CDK 22, Firebase JS SDK 13 (AngularFire 21 doesn't support Angular 22), ng2-charts, chart.js, canvas-confetti, qrcode
- [x] Firebase config: `firebase.json` (SPA rewrite, cache headers, emulators), `.firebaserc`, `firestore.rules`, `firestore.indexes.json`
- [x] Environments (`environment.ts` / `environment.development.ts`) + lazy Firebase DI tokens (SDK stays out of the initial bundle)
- [x] Jyotish reference data + `getSyllables()` (`core/data/jyotish.data.ts`)
- [x] Models, typed Firestore converters, Firestore → Observable helpers, chunked batches
- [x] Utilities: friendly error messages, CSV export, dates, tally/ranking with ties, `.ics`, confetti, PNG announcement card
- [x] Services: auth, couples, babies, polls, votes, suggestions, reveal, theme, toast, network, meta, breadcrumb
- [x] Guards: `adminGuard`, `adminLoginRedirectGuard`
- [x] Theme: custom M3 palette from brand colours, warm ivory light mode, plum dark mode, typography, tokens, mandala pattern
- [x] Shared components: confirm dialog, empty state, page header, KPI tile (count-up), syllable chips, skeleton, QR share, countdown, name card, animated leaderboard; pipes
- [x] Landing page and styled 404
- [x] Poller area: poll page (all states + ballot + sticky bar + filters), Google sign-in gate, suggest dialog, confirm-vote dialog, thank-you, results, reveal page + reveal experience
- [x] Initial bundle kept under budget (Material DI tokens removed from root config)

## ⏳ Pending
- [ ] Admin routes + shell (sidenav, top bar, breadcrumb, pending-suggestions badge, theme toggle)
- [ ] Admin login (email/password, forgot password, show/hide)
- [ ] Dashboard (KPIs, poll selector, bar/line/doughnut charts, leaderboard, activity feed)
- [ ] Couples list + create/edit dialog + cascade delete
- [ ] Couple detail + babies (add/edit dialog with Rashi → Nakshatra → Pada + syllable editor)
- [ ] Baby detail + create-poll stepper (basics, rules, names incl. bulk paste & drag reorder, review)
- [ ] Polls list
- [ ] Poll detail tabs: Results, Names, Voters (CSV, remove vote), Suggestions, Share, Reveal (with preview / schedule / undo), Settings
- [ ] Suggestions moderation page (filters, approve with edit, reject with reason, bulk)
- [ ] Apply `appearance="outline"` to all form fields
- [ ] README (setup, creating an admin, dev/build/deploy, emulators, decisions)
- [ ] Final `ng build` with zero errors and zero warnings
