// Records a scripted walkthrough (see README.md) from headless Chrome (CDP screencast) into a 1080×1920 MP4.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';

const FFMPEG = process.env.FFMPEG || 'ffmpeg';
const CDP_PORT = process.env.CDP_PORT || '9333';
export const BASE = 'https://naam-karan-c4dc8.web.app';
const LOCAL = 'http://localhost:4321';
const API = 'AIzaSyDRs2Mm9NpslpPKmiBwtQOxyPkqK6JsleQ';
const OVERLAY = readFileSync(new URL('./overlay.js', import.meta.url), 'utf8');
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function connect() {
  const page = (await (await fetch(`http://127.0.0.1:${CDP_PORT}/json/list`)).json()).find((t) => t.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((r) => (ws.onopen = r));
  let id = 0;
  const pend = new Map();
  const listeners = [];
  const errs = [];
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id && pend.has(d.id)) { pend.get(d.id)(d); pend.delete(d.id); }
    if (d.method === 'Runtime.exceptionThrown') errs.push(d.params.exceptionDetails.exception?.description?.split('\n')[0]);
    if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') errs.push(d.params.args.map((a) => a.value ?? a.description).join(' ').split('\n')[0]);
    for (const l of listeners) l(d);
  };
  const send = (method, params = {}) => new Promise((r) => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
  return { send, listeners, errs, ws };
}

export class Rec {
  constructor(cdp, name, outDir) {
    Object.assign(this, { cdp, name, outDir, frames: [], paused: true, offset: 0, pausedAt: Date.now(), step: 0 });
    this.dir = `${outDir}/frames-${name}`;
    rmSync(this.dir, { recursive: true, force: true });
    mkdirSync(this.dir, { recursive: true });
    cdp.listeners.push((d) => {
      if (d.method !== 'Page.screencastFrame') return;
      void cdp.send('Page.screencastFrameAck', { sessionId: d.params.sessionId });
      if (this.paused) return;
      const f = `${this.dir}/f${String(this.frames.length).padStart(6, '0')}.jpg`;
      writeFileSync(f, Buffer.from(d.params.data, 'base64'));
      this.frames.push({ f, t: (Date.now() - this.offset) / 1000 });
    });
  }

  async setup() {
    const { send } = this.cdp;
    await send('Page.enable');
    await send('Runtime.enable');
    await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 693, deviceScaleFactor: 1080 / 390, mobile: true });
    await send('Emulation.setTouchEmulationEnabled', { enabled: false });
    await send('Page.addScriptToEvaluateOnNewDocument', { source: OVERLAY });
    // Serve the local emulator build under the real site address, so links on screen read correctly.
    this.cdp.listeners.push(async (d) => {
      if (d.method !== 'Fetch.requestPaused') return;
      const u = new URL(d.params.request.url);
      try {
        const res = await fetch(LOCAL + u.pathname + u.search);
        const body = Buffer.from(await res.arrayBuffer()).toString('base64');
        const headers = [...res.headers].filter(([k]) => !['content-encoding', 'content-length', 'transfer-encoding'].includes(k)).map(([name, value]) => ({ name, value }));
        await send('Fetch.fulfillRequest', { requestId: d.params.requestId, responseCode: res.status, responseHeaders: headers, body });
      } catch {
        await send('Fetch.failRequest', { requestId: d.params.requestId, errorReason: 'Failed' });
      }
    });
    await send('Fetch.enable', { patterns: [{ urlPattern: BASE + '/*', requestStage: 'Request' }] });
    await send('Page.startScreencast', { format: 'jpeg', quality: 88, maxWidth: 1080, maxHeight: 1920 });
  }

  async ev(expr) {
    const r = await this.cdp.send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
    if (r.result?.exceptionDetails) throw new Error(`${expr.slice(0, 120)} → ${r.result.exceptionDetails.exception?.description?.split('\n')[0]}`);
    return r.result?.result?.value;
  }
  /** Runs `__tut.<call>` in the page, injecting the overlay first if the page predates it. */
  async t(call) {
    await this.ev(OVERLAY);
    return this.ev(`window.__tut.${call}`);
  }

  pause() { if (!this.paused) { this.paused = true; this.pausedAt = Date.now(); } }
  resume() { if (this.paused) { this.offset += Date.now() - this.pausedAt; this.paused = false; } }

  async go(path, wait = 3500) {
    await this.cdp.send('Page.navigate', { url: BASE + path });
    await sleep(wait);
  }
  async login(user) {
    const u = { uid: user.uid, email: user.email, emailVerified: true, displayName: user.name, isAnonymous: false,
      providerData: [{ providerId: 'google.com', uid: user.gid, displayName: user.name, email: user.email, phoneNumber: null, photoURL: null }],
      stsTokenManager: { refreshToken: user.refreshToken, accessToken: user.idToken, expirationTime: 0 }, createdAt: '1', lastLoginAt: '1', apiKey: API, appName: '[DEFAULT]' };
    await this.ev(`(() => { for (const k of Object.keys(localStorage)) if (k.startsWith('firebase:authUser')) localStorage.removeItem(k);
      const u = ${JSON.stringify(u)}; u.stsTokenManager.expirationTime = Date.now() + 3000000;
      localStorage.setItem('firebase:authUser:${API}:[DEFAULT]', JSON.stringify(u)); return 'ok'; })()`);
  }

  // ---- Steps ----
  q(sel, text, last) { return `__tut.find(${JSON.stringify(sel)}, ${JSON.stringify(text ?? null)}, ${!!last})`; }
  async say(text, ms = 2200, pos) { this.step++; await this.t(`caption(${JSON.stringify(text)}, ${this.step}, ${JSON.stringify(pos ?? null)})`); await sleep(ms); }
  async note(text, ms = 2200, pos) { await this.t(`caption(${JSON.stringify(text)}, null, ${JSON.stringify(pos ?? null)})`); await sleep(ms); }
  async tap(sel, text, opts = {}) { await this.t(`tap(${this.q(sel, text, opts.last)}, ${JSON.stringify(opts)})`); }
  async point(sel, text, opts = {}) { await this.t(`point(${this.q(sel, text, opts.last)})`); }
  async type(sel, value, opts = {}) { await this.t(`type(${this.q(sel, opts.text, opts.last)}, ${JSON.stringify(value)}, ${JSON.stringify(opts)})`); }
  async scroll(dy) { await this.t(`scrollBy(${dy})`); }
  async card(html, ms = 3000) { await this.t(`card(${JSON.stringify(html)}, ${ms})`); }
  async uncard() { await this.t('uncard()'); }
  async waitFor(sel, text, ms = 10000) {
    const end = Date.now() + ms;
    while (Date.now() < end) { if (await this.ev(`!!(${this.q(sel, text)})`)) return; await sleep(150); }
    throw new Error(`waitFor timed out: ${sel} ${text ?? ''}`);
  }

  titleCard(n, title, sub) {
    return this.card(`<div class="brand"><img src="favicon.svg" alt="">Naamkaran</div><div class="eyebrow">Tutorial ${n} of 6</div><h1>${title}</h1><p>${sub}</p>`, 3200);
  }
  endCard(title, points) {
    return this.card(`<div class="brand"><img src="favicon.svg" alt="">Naamkaran</div><h1>${title}</h1><ul>${points.map((p, i) => `<li><b>${i + 1}</b><span>${p}</span></li>`).join('')}</ul>`, 4200);
  }

  async encode(file) {
    this.pause();
    await this.cdp.send('Page.stopScreencast');
    const fr = this.frames;
    if (!fr.length) throw new Error('no frames');
    const end = (this.pausedAt - this.offset) / 1000;
    let list = '';
    for (let i = 0; i < fr.length; i++) {
      const next = i + 1 < fr.length ? fr[i + 1].t : end;
      list += `file '${fr[i].f}'\nduration ${Math.max(0.001, next - fr[i].t).toFixed(4)}\n`;
    }
    list += `file '${fr[fr.length - 1].f}'\n`;
    writeFileSync(`${this.dir}/list.txt`, list);
    execFileSync(FFMPEG, ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', `${this.dir}/list.txt`,
      '-vf', 'scale=1080:1920:force_original_aspect_ratio=decrease:out_range=tv:out_color_matrix=bt709,pad=1080:1920:(ow-iw)/2:(oh-ih)/2:color=0xfdf1e3,fps=30,format=yuv420p',
      '-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-movflags', '+faststart', file]);
    return { seconds: end - fr[0].t, frames: fr.length };
  }
}
