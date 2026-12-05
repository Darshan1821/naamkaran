# Tutorial videos

Records six short phone-sized how-to videos (1080×1920 MP4, step captions, no sound) by driving the app in headless Chrome against the Firebase emulators with made-up data. Nothing touches the live site.

| # | File | Shows |
|---|------|-------|
| 1 | `1-register-as-a-couple.mp4` | Parents page → Google sign-in → family form → awaiting approval |
| 2 | `2-register-a-baby.mp4` | Babies → Add baby: birth details, rashi, nakshatra, starting syllables |
| 3 | `3-create-a-poll.mp4` | Baby → Create poll: basics, rules, names, publish, Share tab |
| 4 | `4-close-a-poll.mp4` | Results and Insights, Settings → Close poll |
| 5 | `5-reveal-the-name.mp4` | Reveal tab: name, message, look, Reveal now, then the guest's reveal page |
| 6 | `6-manage-poll-settings.mp4` | Settings tab: dates, picks, vote changes, results visibility, what guests see |

## Run

```bash
tools/tutorials/record.sh
```

It takes about 10 minutes. The full-size videos land in `tools/tutorials/out/videos/`, which git ignores; set `DEST=/some/folder` to put them elsewhere. At the end, `web.sh` writes the small copies and posters the How-to page streams to `public/tutorials/`. Commit those, then deploy hosting.

You need:
- Node 22 or newer
- Java 21 or newer, for the Firestore emulator
- Google Chrome (set `CHROME=/path/to/chrome` if it isn't in `/Applications`)
- ffmpeg (`brew install ffmpeg`, or set `FFMPEG=/path/to/ffmpeg`)

The script:
1. Builds the app with `useEmulators: true`, then puts `environment.development.ts` back the way it was.
2. Starts the Auth and Firestore emulators and loads `firestore.rules`.
3. Serves the build on port 4321.
4. Records the videos in the order their data builds up: 1, 2, 3, 6, 4, 5. Settings is filmed while the poll is still open.

Each video starts with a fresh Chrome profile.

## How it works

- `videos.mjs` holds the script for each video: which captions to show, what to tap and what to type. Edit the captions here, or update a selector when a screen changes.
- `rec.mjs` drives Chrome over the DevTools protocol. It records the screen frame by frame and joins the frames into the MP4 with ffmpeg. It also serves the local build under `https://naam-karan-c4dc8.web.app`, so links on screen show the real address.
- `overlay.js` is injected into the page. It draws the captions, the tap circle and the title and end cards. It sits in the browser's top layer, so captions stay above dialogs.
- `seed.mjs` empties the emulators and creates the test parent's Google account (Isha Desai). Later videos approve the family, add votes and reset the poll through the emulator's REST API.

The Google account picker isn't filmed. Video 1 shows the tap on "Continue with Google", then signs the test user in off camera.

If a step fails, the run stops and saves a screenshot to `out/fail-v<n>.png`. The usual cause is a button or field whose text or `formcontrolname` changed.
