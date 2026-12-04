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
- [x] Admin: polls list; poll detail tabs (Results, Names, Voters + CSV, Suggestions, Share, Reveal, Settings)
- [x] Admin: suggestions moderation (status/poll filters, approve with edit, reject with reason, bulk)
- [x] Admin: reveal (pick from ballot or free text, now/schedule, live preview, apply to sibling polls, edit, undo, share)
- [x] README (setup, admin creation, dev/build/deploy, emulators, decisions)
- [x] `ng build`: zero errors, zero warnings; initial bundle 353 kB (budget 500 kB)
- [x] Pushed to https://github.com/Darshan1821/naamkaran (branch `main`)
- [x] Headless smoke test: landing, admin login and 404 render without console errors

## ⏳ Pending (needs you / the Firebase console)
- [ ] Create the Firestore database (Standard edition, `(default)`, production mode)
- [ ] Enable Email/Password and Google sign-in providers
- [ ] `firebase deploy --only firestore` (rules + indexes)
- [ ] Create the first admin (Auth user + `admins/{uid}` doc)
- [ ] End-to-end test against the live project: vote twice from two tabs, scheduled reveal, suggestion approval
- [ ] `firebase deploy --only hosting`

## 🧭 Phase 2 — couple self-service (spec: `docs/PRD-phase-2.md`)
- [x] PRD written: roles, approval state machine, routes, data model, rules, admin + couple portal, edge cases, backlog
- [ ] Data model + indexes (`owners/{uid}`, couple approval fields, `coupleId` on suggestions/votes)
- [ ] Firestore rules deltas (`canManageCouple` / `canManagePoll`, self-registration, status transitions)
- [ ] Migration action (mark existing couples approved, backfill `coupleId`)
- [ ] `WORKSPACE` token + `WorkspaceStore` (refactor admin components to be scope-aware)
- [ ] `/family` landing, Google sign-in, register form, guards
- [ ] Couple portal shell, overview, profile, locked states, preview-mode baby form
- [ ] Scoped babies / polls / suggestions / reveal in the portal; `familyPollGuard` → `/p/:id`
- [ ] Admin approvals page, pending badge, KPI tile, couple status column/actions
- [ ] Poller "You're a host · Manage" chip
- [ ] README + rules deploy; acceptance checklist (§11)
