# Naamkaran — Phase 4 PRD: Preferences & customisation (deep dive)

> Extends [`PRD.md`](PRD.md), [`PRD-phase-2.md`](PRD-phase-2.md) and [`PRD-phase-3.md`](PRD-phase-3.md), all built. The same constraints apply: Angular + Firebase only, **free Spark plan**, latest stable packages, no test files, strict TypeScript, zero-warning build. **Live polls must behave exactly as today until their family changes a setting.**

---

## 0. Summary

Today almost nothing can be personalised:

| Who | Can customise today |
|---|---|
| Couple | Accent colour (15 colours, used on admin/family cards only), poll title and welcome message, min/max picks, suggestions on/off and per-person limit, results visibility (after vote / after close / private), results mode (full / top 3), open/close times, reveal time and message |
| Poller | Theme (Light / Dark / Auto) |
| Admin | Theme |

Phase 4 adds **two settings areas**:

1. **Family settings** (`/family/settings`): how the family's poll pages look, defaults for new polls, what pollers see, how suggestions are handled, the reveal experience, and what helpers may do.
2. **Poller settings** (`/me`, which becomes "Profile & settings"): comfort (text size, motion, sounds), language and script, how the family sees them, reminders, and their data.

Every new setting is **optional and defaults to today's behaviour**, so existing polls and Phase 1–3 data keep working with no migration.

### Goals
- Families feel the poll page is *theirs*: their colour, their pattern, their words, their privacy choices.
- Elders and relatives on small phones can make the poll comfortable to use: larger text, less motion, their own language.
- Parents see who voted in family terms ("Nani", "Mama") rather than just Google names.
- Settings are fast to change on a phone, apply instantly, and never break a live poll.

### Non-goals
- Paid features (email, SMS, push), anything that needs Cloud Functions or Cloud Storage (both need the Blaze plan for new projects).
- Fully custom themes (any colour or any font). We offer curated choices that keep contrast and the brand intact.
- Per-poller dashboards for parents (Phase 2 B-items cover analytics).

---

## 1. Design principles

1. **Default = today.** Missing field ⇒ current behaviour. No migration, no surprises for live polls.
2. **Public things live on the poll document.** Pollers can read only `polls/{id}` (and names, ballots, reveal). Anything a poller sees (accent, pattern, privacy toggles) is **copied onto the poll** when saved, like `snapshotFromBaby()` does today. Private defaults stay on the couple.
3. **Family defaults → poll overrides.** Family settings seed new polls; each poll can still differ. The poll's Settings tab shows "Using family default" or "Custom for this poll".
4. **Curated, accessible choices.** Accent pairs are pre-checked for ≥ 6:1 contrast; patterns and fonts come from a short list. No free colour picker.
5. **Instant save with undo** for preferences (toggles, segmented controls), plus a toast: "Saved · Undo". Explicit **Save** only for text fields and for changes that affect live polls.
6. **Rules validate every key and enum.** New fields are allow-listed, typed and size-limited in `firestore.rules`.

---

## 2. Family settings (`/family/settings`; admin sees the same page per couple)

### 2.1 Look & feel of the poll page (public, copied to each poll)

| Setting | Options | Default | Notes |
|---|---|---|---|
| **Poll page accent** | The family's accent colour (15 curated) or "Naamkaran gold" | Naamkaran gold | Tints the hero gradient, chips, selected name cards and primary buttons via CSS variables (`--nk-accent`, `--nk-accent-ink`). Dark mode uses a darker tone of the same hue. |
| **Background pattern** | Mandala (today) · Florals · Stars & moon · Rangoli dots · Plain | Mandala | SVG patterns kept under 2 kB each, tinted with the accent. |
| **Heading style** | Classic serif (today) · Modern sans · Elegant script | Classic serif | Script uses a single extra web font, loaded only when chosen. |
| **How your names appear** | "Priya & Arjun" · "The Shah family" · "Baby Shah's parents" · Custom (≤ 40 chars) | "Priya & Arjun" | Becomes `coupleDisplayName` on new polls (offered for existing polls too). |
| **Cover image** (optional) | One family/ultrasound image, auto-resized to ≤ 120 kB WebP and stored inline on `polls/{id}/media/cover` | None | Spark-safe: no Cloud Storage. Shown in the hero. Separate doc so the poll doc stays small. |
| **Emoji / sticker** | 🍼 👶 🌸 🌙 ⭐ 🪔 or none | 🍼 | Used in share messages and the hero eyebrow. |

**Live preview:** a phone-sized preview of the poll hero updates as options change. On phones it's a sticky mini preview at the top of the section.

### 2.2 Poll defaults (private; seed new polls)

| Setting | Options | Default |
|---|---|---|
| Picks per voter | min 1–5, max 1–10 | 1 / 5 |
| Results visible to voters | After they vote · After the poll closes · Only to us | After they vote |
| Results detail | Full list · Top 3 only · Counts hidden, only "top pick" | Full |
| Poll length | 3 · 7 · 14 days · No end date | No end date |
| **Name order for voters** | Shuffled for each voter · A–Z · Our order | Our order |
| Show on name cards | Meaning ✓ · Origin ✓ · Syllable match ✓ · Gender ✓ | all on |
| **Let voters change their vote** | On · Off | On |
| Welcome message template | Text, ≤ 300 chars | Today's default |

*Why shuffle:* the first few names on a long list get more votes simply because they are first. A per-voter shuffle (seeded by uid, so stable across reloads) removes that bias.

### 2.3 Suggestions

| Setting | Options | Default |
|---|---|---|
| Accept suggestions | On · Off | On |
| Per-person limit | 1–10 | 3 |
| **Auto-add** | Off · Auto-add names that match our syllables · Auto-add everything | Off |
| Blocked names | List (≤ 50) — silently rejected with a kind message | Empty |
| Ask suggesters for | Meaning (optional / required) · Note | Optional |

Auto-add runs on the parents' device when they open the portal (no server). It approves pending suggestions that pass the rule and records them in the audit log. A Cloud Function would be instant, but it needs the Blaze plan.

### 2.4 What pollers see (privacy, copied to each poll)

| Setting | Default |
|---|---|
| Show baby's date of birth | On |
| Show rashi / nakshatra | On |
| Show the welcome message | On |
| Show how many people voted | On |
| Show **who voted** (names/relations of voters who agree, never their picks) | Off |
| Search engines | Never indexed (today, fixed) |

### 2.5 Reveal experience (copied to the reveal doc / poll)

| Setting | Options | Default |
|---|---|---|
| Reveal style | Letter by letter (today) · Envelope · Scratch card · Simple | Letter by letter |
| Celebration | Confetti · Flower petals · Diyas · None | Confetti |
| Sound | On · Off | Off |
| Show poll stats ("18 votes, #1") | On · Off | On |
| Show runner-up names | Off · Top 3 | Off |
| Thank-you note to voters | Text, ≤ 300 chars | Empty |

### 2.6 Notifications (in-app bell only; Spark)

| Event | Default |
|---|---|
| New suggestion | On |
| Every new vote | Off |
| Daily summary ("7 new votes, 2 suggestions") — computed when the portal opens | On |
| Poll closes in 24 h | On |

### 2.7 Team & roles

The owner can set each person (max 4) to **Co-parent** (everything, as today), **Helper** (manage names and suggestions, record votes, no delete, no reveal) or **Viewer** (read-only). Stored as `owners/{uid}.role`. Rules: `canManagePoll` splits into `canEditPoll` / `canModerate` / `canDeletePoll`. Existing owners read as Co-parent.

---

## 3. Poller settings (`/me` → "Profile & settings")

### 3.1 Comfort

| Setting | Options | Default | Notes |
|---|---|---|---|
| Theme | Light · Dark · Auto | Auto | Built (Phase 3). |
| **Text size** | Standard · Large · Extra large | Standard | Scales the root font size (100 / 115 / 130 %); layouts are rem-based. Big win for elders. |
| Motion | Full · Reduced | Follows device | Overrides `prefers-reduced-motion` (confetti, page transitions, countdown flips). |
| Sounds | On · Off | On (only where the family turned sound on) | |
| Vibration on submit | On · Off | On | |
| High contrast | On · Off | Off | Stronger borders, no translucent surfaces, AAA text. |

### 3.2 Language & names

| Setting | Options | Default |
|---|---|---|
| App language | English · हिंदी · ગુજરાતી | Browser language if available, else English |
| Show names also in | None · Devanagari · Gujarati | None |
| Pronunciation voice | Device voices filtered to en-IN / hi-IN / gu-IN; speed 0.75× / 1× | en-IN, 1× |

Language uses Angular i18n with runtime-loaded JSON for the **poller pages only** (≈ 150 strings). Admin and family portals stay English in this phase. Native-script names need `nameNative` on names (Phase 2 B25): show them when present, otherwise transliterate on the client.

### 3.3 How the family sees you

| Setting | Notes |
|---|---|
| **Display name** | Defaults to the Google name. Pollers can set "Asha Shah" → "Nani (Asha)". Used on **new** votes and when they change a vote. The rules already accept any `displayName` string; Phase 4 caps it at 60 characters. |
| **Relation** (optional) | Nani · Nana · Dadi · Dada · Mama · Mami · Masi · Kaka · Kaki · Fai · Bua · Chacha · Cousin · Friend · Other. A new optional `relation` field on `votes/{uid}`. The rules' key allow-list gains it, so Phase 1–3 votes without it stay valid. |
| Appear in "who voted" lists | On · Off (default Off). Only used where the family enabled 2.4. |

The parents' Voters tab then reads "Nani (Asha) · Nani" with picks, so they know at a glance who has voted.

### 3.4 Reminders (device only)

| Setting | How |
|---|---|
| Remind me before a poll closes | `.ics` "Add to calendar" for `closesAt − 12 h` (helper exists). |
| Remind me of the name reveal | `.ics` for `revealAt` (built). |
| Show "closing soon" banner in My votes | On by default (built). |

Real push reminders need Cloud Functions + FCM, so they're Blaze-only (Phase 2 B20).

### 3.5 Privacy & data

- **Download my data**: JSON of my votes (poll, picks, dates) and suggestions, built on the client from `/me/votes` data.
- **Withdraw a vote** while a poll is open (Phase 3 backlog P5). Needs a new delete rule for the voter's own vote and ballot.
- **Clear this device**: recently viewed polls, cached preferences.
- Sign out (built).

---

## 4. Data model

### 4.1 Poller: `users/{uid}` (new, private)

```
users/{uid}
  prefs: {
    theme: 'light' | 'dark' | 'system',
    textSize: 'md' | 'lg' | 'xl',
    motion: 'system' | 'reduced' | 'full',
    sounds: bool, haptics: bool, contrast: bool,
    language: 'en' | 'hi' | 'gu',
    script: 'none' | 'deva' | 'gujr',
    voice: string (≤ 60), rate: 0.75 | 1
  }
  identity: { displayName: string (≤ 60), relation: string (enum), listed: bool }
  updatedAt: timestamp
```

- **Device first:** preferences are applied from `localStorage` (`nk-prefs`) before first paint, then synced with `users/{uid}` once signed in. The newer `updatedAt` wins. Signed-out people still get every comfort setting (stored on the device only).
- **Cost:** 1 read per session (served from the persistent cache afterwards), 1 write per change, debounced by 800 ms.

### 4.2 Family: `couples/{id}.prefs` (private) + poll snapshot (public)

```
couples/{id}
  prefs: {
    look:   { accent: AccentToken | 'brand', pattern, headingFont, nameStyle, customName?, emoji },
    defaults: { minSel, maxSel, resultsVisibility, resultsMode, durationDays, nameOrder, cardFields[], allowChange, messageTemplate },
    suggestions: { autoAdd: 'off' | 'syllables' | 'all', blocked: string[], requireMeaning: bool },
    privacy: { showDob, showRashi, showMessage, showVoterCount, showWhoVoted },
    reveal:  { style, celebration, sound, showStats, runnersUp, thanksNote },
    notify:  { newSuggestion, everyVote, dailySummary, closingSoon }
  }

polls/{id}
  appearance: { accent, pattern, headingFont, emoji, hasCover }       // public snapshot of prefs.look
  display:    { showDob, showRashi, showMessage, showVoterCount, showWhoVoted, nameOrder, cardFields[] }
  allowVoteChange: bool                                                   // missing = true (today)
  revealStyle: { style, celebration, sound, showStats, runnersUp }       // missing = today's reveal

polls/{id}/media/cover   { dataUrl: string (≤ 160 kB), updatedAt }       // optional
owners/{uid}.role        'coparent' | 'helper' | 'viewer'                  // missing = coparent
votes/{uid}.relation     optional enum                                     // new optional key
```

**Saving family settings:** one batch writes `couples/{id}.prefs`. If the person chooses **Apply to open polls**, the same batch also writes `appearance` / `display` / `revealStyle` to each of the family's polls. A diff dialog lists what changes on live polls first.

### 4.3 Rules deltas (sketch)

```
match /users/{uid} {
  allow read: if signedIn() && request.auth.uid == uid;
  allow create, update: if signedIn() && request.auth.uid == uid
    && request.resource.data.keys().hasOnly(['prefs', 'identity', 'updatedAt'])
    && validPrefs(request.resource.data.get('prefs', {}))
    && validIdentity(request.resource.data.get('identity', {}))
    && request.resource.data.updatedAt == request.time;
  allow delete: if signedIn() && request.auth.uid == uid;
}
```

- Couple profile updates: `prefs` joins `profileKeys()`, checked by `validCouplePrefs()` (enums, list sizes ≤ 50, strings ≤ 300).
- Poll updates: `appearance`, `display`, `allowVoteChange`, `revealStyle` are validated by enum. Vote-change rule gains `&& poll(pollId).get('allowVoteChange', true) == true`.
- Votes: the create/update key allow-lists gain optional `relation` (enum), and `displayName.size() <= 60`.
- `media/cover`: write by `canManagePoll`, read by anyone who can read the poll, `dataUrl.size() <= 163840` and must start with `data:image/webp;base64,` or `data:image/jpeg;base64,`.
- Roles: `canManagePoll` stays as is for Co-parents; Helpers get `canModerate(pollId)` (names, suggestions, recorded votes); Viewers get read-only.
- **Emulator checks** extend `rulestest/test.mjs`: every Phase 1–3 check unchanged plus ~30 new ones (own prefs only, enum rejects, size caps, a Phase 1 vote without `relation` still updates, `allowVoteChange: false` blocks changes, Helper can't delete a poll).

---

## 5. UI & information architecture

### 5.1 Family portal
- New nav item **Settings** (`/family/settings`). On phones it replaces "Profile" in the bottom nav (Profile becomes a section inside Settings), so the bar keeps 5 items.
- Sections (cards on desktop, a grouped list of rows on phones, each opening a sub-page): **Look & feel · Poll defaults · Suggestions · What voters see · Reveal · Notifications · Team & roles · Family profile**.
- Poll → Settings tab: every field that has a family default shows a small "Family default" chip, or "Custom" with "Reset to family default".
- Admin: the same page at `/admin/couples/:id/settings`.

### 5.2 Poller
- `/me` → **Profile & settings**, with sections **Appearance · Text & motion · Language · How the family sees you · Reminders · Privacy & data · Account**.
- Account menu (sheet/dropdown): keep only Theme. Add a **Text size** quick control (A− / A+), because elders need it most and it's hard to find otherwise.
- First-time **"Make it comfortable"** prompt on the poll page for phones: one dismissible card with Text size and Language, shown once per device.

### 5.3 Mobile patterns
- Settings rows are 56 px with icon, label, current value and chevron. Toggles sit on the right with the whole row as the tap target.
- Segmented controls (2–3 options) inline; 4+ options open a bottom sheet with radio rows.
- Accent/pattern pickers: horizontally scrolling swatch strip plus a live preview card.
- Save: instant with "Saved · Undo" for preferences. Sticky bottom "Save" bar for text fields and for the "Apply to open polls" step.
- All sub-pages deep-linkable (`/family/settings/look`, `/me/settings/language`) and browser-back friendly.

---

## 6. Edge cases

| Case | Behaviour |
|---|---|
| Poll created before Phase 4 | No `appearance` / `display` ⇒ renders exactly as today. |
| Family changes settings with open polls | Asked "Apply to 2 open polls?" with a diff list. Default **No** for privacy-reducing changes (e.g. showing who voted). |
| Turning **Let voters change their vote** off mid-poll | Existing votes stay. "Change my vote" disappears; the rules block updates. |
| Name order "shuffled" | Stable per voter (seeded by uid + poll id), so a reload doesn't reshuffle. Signed-out viewers see a shuffle seeded by the session. |
| Poller signed out | All comfort settings work (device storage). Identity settings need sign-in. |
| Two devices, conflicting prefs | Newer `updatedAt` wins; theme/text size apply instantly on sync. |
| Accent in dark mode | Each accent has a dark-mode pair; buttons keep ≥ 4.5:1 text contrast. |
| Large cover image | Resized on the client before upload; rejected by the rules above 160 kB. |
| Relation chosen but family hasn't enabled "who voted" | Relation is shown only to parents (voters list), never publicly. |
| Helper tries to delete a poll | Button hidden; rules reject. |

---

## 7. Phasing, cost & effort

**Cost:** 🟢 Spark · 🟡 Blaze. **Effort:** S / M / L.

### 4A — Comfort & identity (recommended first)

| # | Feature | Cost | Effort |
|---|---|---|---|
| A1 | Poller **text size** (+ quick A−/A+ in the account menu) | 🟢 | S |
| A2 | Poller motion / sounds / vibration / high contrast | 🟢 | S |
| A3 | `users/{uid}` prefs sync (device-first) | 🟢 | M |
| A4 | **How the family sees you**: display name + relation (votes, Voters tab, CSV) | 🟢 | M |
| A5 | **Poll page accent + pattern** from family look (public snapshot) | 🟢 | M |
| A6 | What voters see: hide DOB / rashi / message / voter count | 🟢 | S |

### 4B — Family control

| # | Feature | Cost | Effort |
|---|---|---|---|
| B1 | Family Settings page + poll defaults + "Family default" chips | 🟢 | M |
| B2 | Name order (shuffle / A–Z / ours) and card fields | 🟢 | S |
| B3 | Let voters change their vote on/off | 🟢 | S |
| B4 | Suggestions: auto-add by syllable, blocked names, require meaning | 🟢 | M |
| B5 | Reveal style, celebration, sound, runners-up, thank-you note | 🟢 | M |
| B6 | Notification preferences (in-app) + daily summary | 🟢 | S |

### 4C — Bigger items

| # | Feature | Cost | Effort |
|---|---|---|---|
| C1 | Poller pages in Hindi and Gujarati + native-script names | 🟢 | L |
| C2 | Team roles (Co-parent / Helper / Viewer) | 🟢 | M |
| C3 | Cover image (inline, ≤ 160 kB) | 🟢 | M |
| C4 | Heading font choice (incl. script font) | 🟢 | S |
| C5 | "Who voted" public list (opt-in both sides) | 🟢 | M |
| C6 | Push reminders | 🟡 | M |

### Suggested order
**A1 → A2 → A5 → A6 → A4 → A3**, then **B1–B3**, **B5**, **B4**, **B6**, then 4C as needed. A1, A2 and A6 alone noticeably help elders and privacy-minded families, with no rule changes beyond small additions.

---

## 8. Acceptance checklist (Phase 4A)

- [ ] Text size Standard / Large / Extra large applies on every poller page with no clipped or overlapping text at 360 px
- [ ] Motion / sounds / vibration / contrast settings respected everywhere they apply
- [ ] Preferences work signed out (device) and sync across devices when signed in
- [ ] Display name + relation stored on new and changed votes; shown in the Voters tab and CSV; Phase 1–3 votes still render and update
- [ ] Poll page accent + pattern follow the family's look; polls without `appearance` look exactly as before
- [ ] Hiding DOB / rashi / message / voter count works on poll, thank-you, results and reveal pages
- [ ] Rules: new keys allow-listed and validated; emulator suite passes with all earlier checks unchanged
- [ ] Mobile: settings rows ≥ 44 px, sheets for 4+ options, light + dark, 360 / 390 / 430 / 768 / 1280 px
- [ ] `ng build`: zero errors, zero warnings, initial bundle within budget
