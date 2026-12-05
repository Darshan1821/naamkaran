// node videos.mjs <n>  → records tutorial n into out/<n>.mp4. Run through record.sh, which sets everything up.
import { mkdirSync, readFileSync } from 'node:fs';
import { BASE, connect, Rec, sleep } from './rec.mjs';

const OUT = new URL('./out', import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });
const seed = JSON.parse(readFileSync(`${OUT}/user.json`, 'utf8'));
const ISHA = { ...seed, gid: 'g-isha', email: 'isha.desai@gmail.com', name: 'Isha Desai' };

const DB = 'http://127.0.0.1:8080/v1/projects/naam-karan-c4dc8/databases/(default)/documents';
const H = { Authorization: 'Bearer owner', 'content-type': 'application/json' };
export const rest = {
  get: async (path) => (await fetch(`${DB}/${path}`, { headers: H })).json(),
  patch: async (path, fields, mask) =>
    (await fetch(`${DB}/${path}${mask ? '?' + mask.map((m) => 'updateMask.fieldPaths=' + m).join('&') : ''}`, { method: 'PATCH', headers: H, body: JSON.stringify({ fields }) })).json(),
};

async function deleteAllPolls() {
  const list = await rest.get('polls');
  for (const d of list.documents ?? []) {
    const path = d.name.split('/documents/')[1];
    for (const sub of ['names', 'votes', 'ballots', 'voters', 'suggestions', 'reveal']) {
      const c = await rest.get(`${path}/${sub}`);
      for (const x of c.documents ?? []) await fetch(`${DB}/${x.name.split('/documents/')[1]}`, { method: 'DELETE', headers: H });
    }
    await fetch(`${DB}/${path}`, { method: 'DELETE', headers: H });
  }
}


async function pollId() {
  const list = await rest.get('polls');
  return list.documents[0].name.split('/').pop();
}

async function seedVotes() {
  const pid = await pollId();
  const names = await rest.get(`polls/${pid}/names`);
  const id = Object.fromEntries(names.documents.map((d) => [d.fields.name.stringValue, d.name.split('/').pop()]));
  const voters = [
    ['v1', 'Asha Desai', 'nani', ['Vaani', 'Vidhi'], 70], ['v2', 'Mahesh Desai', 'nana', ['Vaani'], 66], ['v3', 'Rakesh Mama', 'mama', ['Vrinda', 'Vaani'], 50],
    ['v4', 'Kokila Shah', 'dadi', ['Vidhi', 'Vaani'], 44], ['v5', 'Jayesh Shah', 'dada', ['Vidhi'], 30], ['v6', 'Hetal Fai', 'fai', ['Ojasvi', 'Vaani'], 22],
    ['v7', 'Riya', 'cousin', ['Viha'], 12], ['v8', 'Neha', 'friend', ['Vaani', 'Viha'], 6], ['v9', 'Aman', 'friend', ['Vanya'], 2],
  ];
  for (const [uid, name, relation, picks, h] of voters) {
    const at = new Date(Date.now() - h * 3600e3).toISOString();
    const nameIds = { arrayValue: { values: picks.map((p) => ({ stringValue: id[p] })) } };
    await rest.patch(`polls/${pid}/votes/${uid}`, { uid: { stringValue: uid }, email: { stringValue: `${uid}@example.com` }, displayName: { stringValue: name }, photoURL: { stringValue: '' }, relation: { stringValue: relation }, nameIds, createdAt: { timestampValue: at } });
    await rest.patch(`polls/${pid}/ballots/${uid}`, { nameIds, createdAt: { timestampValue: at } });
  }
  return pid;
}

/** Taps the tab bar's arrow until the tab is in view, then taps the tab. */
async function openTab(r, label) {
  for (let i = 0; i < 6; i++) {
    const inView = await r.ev(`(() => { const t = __tut.find('.mdc-tab', ${JSON.stringify(label)}); const h = t?.closest('.mat-mdc-tab-header')?.getBoundingClientRect(); const b = t?.getBoundingClientRect(); return !!t && b.left >= h.left + 30 && b.right <= h.right - 30; })()`);
    if (inView) break;
    await r.tap('.mat-mdc-tab-header-pagination-after', null, { after: 350 });
  }
  await r.tap('.mdc-tab', label, { after: 1500 });
}

/** Signs in, opens the page, and dismisses the one-time "You're approved" banner off camera. */
async function start(r, path = '/family/overview') {
  await r.go('/', 1500);
  await r.login(ISHA);
  await r.go(path, 5000);
  await r.ev(`(() => { const b = [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === 'Got it'); b?.click(); return !!b; })()`);
  await sleep(800);
  r.resume();
}

async function resetPoll() {
  const pid = await pollId();
  await rest.patch(`polls/${pid}`, {
    status: { stringValue: 'open' }, maxSelections: { integerValue: '5' }, allowVoteChange: { booleanValue: false },
    resultsVisibility: { stringValue: 'after-vote' }, closesAt: { timestampValue: '2026-12-14T14:30:00Z' },
    display: { mapValue: { fields: { showMessage: { booleanValue: true }, showDob: { booleanValue: true }, showRashi: { booleanValue: true }, showVoterCount: { booleanValue: true }, showWhoVoted: { booleanValue: false } } } },
  }, ['status', 'maxSelections', 'allowVoteChange', 'resultsVisibility', 'closesAt', 'display.showVoterCount', 'display.showWhoVoted']);
}

async function openPoll(r) {
  await r.say('Open Polls, then tap your poll.', 1400);
  await r.tap('.bottom-nav a', 'Polls', { after: 1600 });
  await r.tap('a', 'Help us name our little Pihu!', { after: 2200 });
}

const videos = {
  // 1 ── Register as a couple
  async 1(r) {
    await r.cdp.send('Storage.clearDataForOrigin', { origin: 'https://naam-karan-c4dc8.web.app', storageTypes: 'all' });
    await r.go('/', 3000);
    r.resume();
    await r.titleCard(1, 'Register as a couple', 'Sign up once, and you can create naming polls for your babies.');
    await r.uncard();
    await r.say('Open Naamkaran. Parents start here.', 1600);
    await r.tap('a.parents-cta');
    await sleep(1200);
    await r.say('Sign in with your Google account.', 1400);
    await r.tap('.gsi-btn', null, { click: false });
    await r.note('Pick your account in the Google window…', 1600);
    r.pause();
    await r.login(ISHA);
    await r.go('/family', 4000);
    await r.waitFor('input[formcontrolname="partner1Name"]');
    await sleep(600);
    r.resume();
    await r.say('Now tell us about your family.', 2000, 'top');
    await r.type('input[formcontrolname="partner1Name"]', 'Isha');
    await r.type('input[formcontrolname="partner2Name"]', 'Kunal');
    await r.type('input[formcontrolname="familyName"]', 'Desai');
    await r.type('input[formcontrolname="city"]', 'Surat');
    await r.say('Your email is filled in from Google. A phone number is optional.', 1800);
    await r.type('input[formcontrolname="phone"]', '98250 12345');
    await r.say('Choose a colour for your family’s pages.', 1400);
    await r.tap('label.swatch:nth-of-type(4)', null, { inner: 'input', after: 900 });
    await r.say('Confirm you’re the parent, then submit.', 1600);
    await r.tap('mat-checkbox', null, { inner: 'input' });
    await r.tap('button[type="submit"]', 'Submit for approval', { after: 3500 });
    await r.say('Done! Your request goes to the Naamkaran team.', 2600, 'bottom');
    await r.point('app-family-status-banner');
    await r.note('You’ll be approved, usually within a day. Then you can add your baby and create polls.', 3500);
    await r.endCard('You’re registered!', ['Sign in with Google', 'Fill in your family details', 'Wait for approval, usually within a day']);
  },
  // 2 ── Register a baby
  async 2(r) {
    const owner = await rest.get(`owners/${ISHA.uid}`);
    const cid = owner.fields.coupleId.stringValue;
    await rest.patch(`couples/${cid}`, { approvalStatus: { stringValue: 'approved' }, approvedAt: { timestampValue: new Date().toISOString() } }, ['approvalStatus', 'approvedAt']);
    await r.go('/', 1500);
    await r.login(ISHA);
    await r.go('/family/overview', 5000);
    r.resume();
    await r.titleCard(2, 'Register your baby', 'Add your baby’s birth details to get the traditional starting syllables for names.');
    await r.uncard();
    await r.say('Once your family is approved, open Babies.', 1800);
    await r.tap('.bottom-nav a', 'Babies', { after: 1500 });
    await r.say('Tap “Add baby”.', 1200);
    await r.tap('button', 'Add baby', { after: 1500 });
    await r.say('Add a nickname, if you use one.', 1400, 'top');
    await r.type('input[formcontrolname="nickname"]', 'Pihu');
    await r.type('input[formcontrolname="placeOfBirth"]', 'Surat');
    await r.tap('mat-button-toggle', 'Female', { inner: 'button' });
    await r.say('Enter the date and time of birth.', 1400);
    await r.type('input[formcontrolname="dob"]', '28 Nov 2026', { blur: true });
    await r.type('input[formcontrolname="tob"]', '6:40 AM', { blur: true });
    await r.say('Choose the rashi and nakshatra from the birth chart.', 1800);
    await r.tap('mat-select[formcontrolname="rashi"]', null, { after: 900 });
    await r.tap('mat-option', 'Vrishabha', { after: 900 });
    await r.tap('mat-select[formcontrolname="nakshatra"]', null, { after: 900 });
    await r.tap('mat-option', 'Rohini', { after: 900 });
    await r.say('Naamkaran shows the traditional starting syllables. Add or remove any to suit your family.', 1000);
    await r.point('.syl-card');
    await sleep(3200);
    await r.say('Save with “Add baby”.', 1200);
    await r.tap('mat-dialog-actions button[type="submit"]', null, { after: 3000 });
    await r.say('Your baby’s page is ready. Next: create a naming poll.', 3200);
    await r.endCard('Baby added!', ['Babies → Add baby', 'Birth date, time, rashi and nakshatra', 'Check the starting syllables and save']);
  },

  // 3 ── Create a poll
  async 3(r) {
    await deleteAllPolls();
    await r.go('/', 1500);
    await r.login(ISHA);
    await r.go('/family/babies', 5000);
    r.resume();
    await r.titleCard(3, 'Create a naming poll', 'Shortlist names, then let the whole family vote.');
    await r.uncard();
    await r.say('Open your baby’s page from Babies.', 1600);
    await r.tap('a', 'Open', { after: 2000 });
    await r.say('Tap “Create poll”.', 1300);
    await r.tap('button', 'Create poll', { after: 1800 });
    await r.say('Step 1: give the poll a title and a welcome note for the family.', 2000, 'bottom');
    await r.type('input[formcontrolname="title"]', 'Help us name our little Pihu!', { speed: 35 });
    await r.type('textarea[formcontrolname="message"]', 'We’ve shortlisted a few names starting with Va and Vi. Pick your favourites!', { speed: 25 });
    await r.say('Set when voting closes (optional).', 1500);
    await r.type('input[formcontrolname="closesDate"]', '14 Dec 2026', { blur: true });
    await r.type('input[formcontrolname="closesTime"]', '8:00 PM', { blur: true });
    await r.tap('button', 'Next', { after: 1500 });
    await r.say('Step 2: the voting rules. They’re filled in from your family settings, so you can usually just tap Next.', 2600);
    await r.point('input[formcontrolname="maxSelections"]');
    await sleep(1500);
    await r.scroll(420);
    await sleep(800);
    await r.tap('button', 'Next', { last: true, after: 1500 });
    await r.say('Step 3: add your shortlist. Paste many names at once, one per line.', 2200);
    await r.tap('.mdc-tab', 'Bulk paste', { after: 900 });
    await r.type('.bulk textarea', 'Vaani - Goddess Saraswati\nVidhi - Destiny\nVrinda - Holy basil\nOjasvi - Bright and radiant\nVanya - Gift of God\nViha - Heaven', { speed: 22 });
    await r.tap('.bulk button', 'Add', { after: 1500 });
    await r.say('Each name shows its meaning and whether it matches your syllables.', 2400);
    await r.tap('button', 'Review', { last: true, after: 1500 });
    await r.say('Step 4: check everything, then tap Publish.', 2000);
    await r.tap('button', 'Publish', { last: true, after: 4000 });
    await r.say('Your poll is live! Open Share to send the link.', 2000);
    await r.tap('.mdc-tab', 'Share', { after: 1800 });
    await r.say('Copy the link, or send it straight to your family on WhatsApp.', 1000);
    await r.point('a.wa');
    await sleep(2800);
    await r.endCard('Poll published!', ['Baby page → Create poll', 'Title, note and closing date', 'Rules, then add your names', 'Publish and share the link']);
  },

  // 6 ── Manage poll settings (recorded while the poll is open)
  async 6(r) {
    await seedVotes();
    await resetPoll();
    await start(r);
    await r.titleCard(6, 'Manage poll settings', 'Change the closing date, voting rules and what guests see, even after you publish.');
    await r.uncard();
    await openPoll(r);
    await r.say('Open the Settings tab.', 1200);
    await openTab(r, 'Settings');
    await r.say('Status: close the poll, or move it back to draft.', 1800);
    await r.point('app-poll-settings-tab section.nk-card');
    await sleep(1200);
    await r.say('Add a cover photo for the top of the poll page.', 1600);
    await r.point('app-poll-cover-card');
    await sleep(1200);
    await r.say('Change the title, welcome note or closing date.', 1600);
    await r.type('input[formcontrolname="closesDate"]', '20 Dec 2026', { blur: true });
    await sleep(600);
    await r.say('Set how many names each person can pick.', 1500);
    await r.type('input[formcontrolname="maxSelections"]', '3');
    await r.say('Choose whether guests can change their vote.', 1500);
    await r.tap('mat-slide-toggle[formcontrolname="allowVoteChange"]', null, { inner: 'button', after: 900 });
    await r.say('Choose who sees the results, and when.', 1500);
    await r.tap('mat-radio-button', 'Only after the poll closes', { inner: 'input', after: 900 });
    await r.say('Choose what guests see on the poll page.', 1500);
    await r.tap('mat-slide-toggle[formcontrolname="showVoterCount"]', null, { inner: 'button', after: 900 });
    await r.say('Tap “Save settings”. Changes apply straight away.', 1600);
    await r.tap('button', 'Save settings', { after: 2600 });
    await r.say('Tip: you can also set defaults for new polls in Settings → New poll defaults.', 3000);
    await r.endCard('Settings saved!', ['Poll → Settings tab', 'Change dates, rules and what guests see', 'Tap “Save settings”']);
  },

  // 4 ── Close a poll
  async 4(r) {
    await start(r);
    await r.titleCard(4, 'Close a poll', 'Stop the voting when you’re ready to choose. You can reopen it any time before the reveal.');
    await r.uncard();
    await openPoll(r);
    await r.say('The Results tab shows how the family voted so far.', 1000);
    await r.point('app-poll-stats');
    await sleep(1800);
    await r.say('Insights show favourites by family side, like “Mum’s side loved Vaani”.', 1000);
    await r.point('app-poll-insights .ins-sides');
    await sleep(2600);
    await r.say('To stop voting, open the Settings tab.', 1400);
    await openTab(r, 'Settings');
    await r.say('Tap “Close poll”.', 1300);
    await r.tap('button', 'Close poll', { after: 1500 });
    await r.say('Confirm. Guests can no longer vote or suggest names.', 1800);
    await r.tap('mat-dialog-actions button', 'Close poll', { last: true, after: 2500 });
    await r.say('The poll is closed. The final results stay on the Results tab.', 2600);
    await r.note('Tip: set a closing date in Settings, and the poll closes on its own at that time.', 3000);
    await r.endCard('Poll closed!', ['Poll → Settings tab', 'Tap “Close poll” and confirm', 'Reopen it any time before the reveal']);
  },

  // 5 ── Reveal the name
  async 5(r) {
    const pid = await pollId();
    await fetch(`${DB}/polls/${pid}/reveal/main`, { method: 'DELETE', headers: H });
    await rest.patch(`polls/${pid}`, { revealStatus: { stringValue: 'none' }, revealAt: { nullValue: null }, status: { stringValue: 'closed' } }, ['revealStatus', 'revealAt', 'status']);
    await start(r);
    await r.titleCard(5, 'Reveal the baby’s name', 'Share the chosen name with everyone who voted, with a little celebration.');
    await r.uncard();
    await openPoll(r);
    await r.say('Open the Reveal tab.', 1200);
    await openTab(r, 'Reveal');
    await r.say('Type the final name, or pick it from the poll. The meaning is filled in for you.', 2200);
    await r.type('input[formcontrolname="finalName"]', 'Vaa');
    await sleep(700);
    await r.tap('mat-option', 'Vaani', { after: 1200 });
    await r.say('Add a message from the two of you.', 1400);
    await r.type('textarea[formcontrolname="revealMessage"]', 'Thank you for helping us choose. Meet our Vaani! 💛', { speed: 30 });
    await r.say('Choose how the reveal looks: an envelope that opens, and a celebration.', 2000);
    await r.tap('mat-radio-button', 'Envelope, letter by letter', { inner: 'input', after: 700 });
    await r.tap('mat-radio-button', 'Flower petals', { inner: 'input', after: 900 });
    await r.say('Reveal now, or schedule it for the naming ceremony.', 1800);
    await r.tap('mat-radio-button', 'Reveal now', { inner: 'input', after: 700 });
    await r.tap('button', 'Reveal now', { last: true, after: 3500 });
    await r.say('It’s revealed! Share the reveal link with the family.', 2200);
    await r.point('a.wa');
    await sleep(1600);
    await r.say('This is what your family sees when they open the link.', 1800);
    r.pause();
    await r.go(`/p/${pid}/reveal`, 1200);
    r.resume();
    await r.say('Guests tap the envelope to open it.', 1200);
    await r.tap('button.rx-envelope', null, { after: 600 });
    await r.t('caption(null)');
    await r.t('hideCursor()');
    await sleep(11000);
    await r.endCard('Name revealed!', ['Poll → Reveal tab', 'Pick the name and add a message', 'Choose the look, then Reveal now', 'Share the reveal link']);
  },
};

const n = process.argv[2];
const cdp = await connect();
const r = new Rec(cdp, `v${n}`, OUT);
await r.setup();
let failed = false;
try {
  await videos[n](r);
} catch (e) {
  failed = true;
  console.error('FAILED', e.message, cdp.errs.join(' | '));
  const s = await cdp.send('Page.captureScreenshot', { format: 'png' });
  (await import('node:fs')).writeFileSync(`${OUT}/fail-v${n}.png`, Buffer.from(s.result.data, 'base64'));
}
const res = await r.encode(`${OUT}/${n}.mp4`);
console.log('encoded', res, cdp.errs.slice(0, 5).join(' | '));
process.exit(failed ? 1 : 0);
