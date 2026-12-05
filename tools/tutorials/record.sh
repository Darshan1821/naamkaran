#!/usr/bin/env bash
# Records the six tutorial videos (see README.md). Usage: tools/tutorials/record.sh
# The emulators start empty and each video builds on the last one's data, so it always records all six,
# in this order: 1 2 3 6 4 5 (settings are shown while the poll is still open).
set -euo pipefail

HERE="$(cd "$(dirname "$0")" && pwd)"
APP="$(cd "$HERE/../.." && pwd)"
OUT="$HERE/out"
DEST="${DEST:-$OUT/videos}"
CHROME="${CHROME:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
export CDP_PORT="${CDP_PORT:-9333}"
FIREBASE="${FIREBASE:-npx -y firebase-tools@latest}"
ENV_FILE="$APP/src/environments/environment.development.ts"
NAMES=("" register-as-a-couple register-a-baby create-a-poll close-a-poll reveal-the-name manage-poll-settings)
PIDS=()

mkdir -p "$OUT" "$DEST"
command -v "${FFMPEG:-ffmpeg}" >/dev/null || { echo "ffmpeg not found: brew install ffmpeg (or set FFMPEG=/path/to/ffmpeg)"; exit 1; }
java -version >/dev/null 2>&1 || { echo "Java 21+ is needed for the Firestore emulator (set JAVA_HOME / PATH)"; exit 1; }
node -e 'if (+process.versions.node.split(".")[0] < 22) process.exit(1)' || { echo "Node 22 or newer is needed"; exit 1; }

cleanup() {
  [ -f "$OUT/env.bak" ] && cp "$OUT/env.bak" "$ENV_FILE" && rm "$OUT/env.bak"
  # Ctrl-C the emulators so the CLI also stops its Java process.
  pkill -INT -f "emulators:start --only auth,firestore --project demo-naamkaran" 2>/dev/null || true
  for p in "${PIDS[@]}"; do kill "$p" 2>/dev/null || true; done
  rm -f "$APP/firebase-debug.log" "$APP/firestore-debug.log"
  pkill -f "remote-debugging-port=$CDP_PORT" 2>/dev/null || true
}
trap cleanup EXIT

echo "› Building the app against the emulators"
cp "$ENV_FILE" "$OUT/env.bak"
sed -i.tmp 's/useEmulators: false/useEmulators: true/' "$ENV_FILE" && rm -f "$ENV_FILE.tmp"
(cd "$APP" && npx ng build --configuration development --output-path "$OUT/dist" > "$OUT/build.log" 2>&1) || { echo "Build failed, see $OUT/build.log"; exit 1; }
cp "$OUT/env.bak" "$ENV_FILE" && rm "$OUT/env.bak"

echo "› Starting the Auth and Firestore emulators"
(cd "$APP" && $FIREBASE emulators:start --only auth,firestore --project demo-naamkaran > "$OUT/emulators.log" 2>&1) &
PIDS+=($!)
for _ in $(seq 1 60); do curl -s -o /dev/null http://127.0.0.1:8080/ && curl -s -o /dev/null http://127.0.0.1:9099/ && break; sleep 2; done
# The app uses the real project id, so load the rules for that id too.
node -e "const fs=require('fs');process.stdout.write(JSON.stringify({rules:{files:[{name:'firestore.rules',content:fs.readFileSync('$APP/firestore.rules','utf8')}]}}))" > "$OUT/rules.json"
curl -s -X PUT -H 'content-type: application/json' --data @"$OUT/rules.json" \
  http://127.0.0.1:8080/emulator/v1/projects/naam-karan-c4dc8:securityRules > /dev/null

node "$HERE/serve.mjs" "$OUT/dist/browser" &
PIDS+=($!)

for n in 1 2 3 6 4 5; do
  [ "$n" = "1" ] && node "$HERE/seed.mjs" > "$OUT/user.json"
  echo "› Recording $n-${NAMES[$n]}"
  pkill -f "remote-debugging-port=$CDP_PORT" 2>/dev/null || true
  sleep 1
  rm -rf "$OUT/chrome-profile"
  "$CHROME" --headless=new --remote-debugging-port="$CDP_PORT" --user-data-dir="$OUT/chrome-profile" --no-first-run --hide-scrollbars \
    --disable-features=PrivateNetworkAccessSendPreflights,PrivateNetworkAccessRespectPreflightResults,BlockInsecurePrivateNetworkRequests,LocalNetworkAccessChecks \
    about:blank > "$OUT/chrome.log" 2>&1 &
  sleep 3
  node "$HERE/videos.mjs" "$n"
  cp "$OUT/$n.mp4" "$DEST/$n-${NAMES[$n]}.mp4"
done
echo "✓ Videos in $DEST"
"$HERE/web.sh" "$DEST"
echo "✓ Web copies in public/tutorials (commit them, then deploy hosting)"
