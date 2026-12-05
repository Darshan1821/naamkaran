// Injected into every page while recording: captions, a touch cursor and title cards.
(() => {
  if (window.__tut) return;
  const css = `
  #tut-root{position:fixed;inset:0;width:100%;height:100%;max-width:none;max-height:none;margin:0;padding:0;border:0;background:transparent;overflow:visible;color:inherit;pointer-events:none;z-index:2147483647;font-family:'Plus Jakarta Sans',system-ui,sans-serif}
  #tut-cap{position:absolute;left:12px;right:12px;bottom:88px;display:flex;gap:10px;align-items:flex-start;padding:12px 14px;border-radius:16px;
    background:rgba(43,29,48,.93);color:#fff;font-size:16px;line-height:1.38;font-weight:600;box-shadow:0 10px 30px rgba(0,0,0,.28);
    opacity:0;transform:translateY(8px);transition:opacity .35s ease,transform .35s ease,top .35s ease,bottom .35s ease}
  #tut-cap.on{opacity:1;transform:none}
  #tut-cap.top{bottom:auto;top:12px}
  #tut-cap b{flex:none;display:grid;place-items:center;width:26px;height:26px;border-radius:50%;background:#e8a33d;color:#2b1d30;font-size:14px;font-weight:800;margin-top:-1px}
  #tut-cur{position:absolute;left:-60px;top:-60px;width:38px;height:38px;margin:-19px 0 0 -19px;border-radius:50%;
    background:rgba(255,255,255,.38);border:2.5px solid rgba(43,29,48,.75);box-shadow:0 3px 12px rgba(0,0,0,.25);
    transition:left .6s cubic-bezier(.45,.05,.25,1),top .6s cubic-bezier(.45,.05,.25,1),opacity .3s,transform .15s;opacity:0}
  #tut-cur.on{opacity:1}
  #tut-cur.down{transform:scale(.78);background:rgba(232,163,61,.55)}
  .tut-ripple{position:absolute;width:38px;height:38px;margin:-19px 0 0 -19px;border-radius:50%;border:3px solid #e8a33d;animation:tutr .6s ease-out forwards}
  @keyframes tutr{from{transform:scale(.6);opacity:1}to{transform:scale(2.4);opacity:0}}
  #tut-card{position:absolute;inset:0;display:flex;flex-direction:column;justify-content:center;align-items:center;text-align:center;padding:36px;gap:14px;
    background:radial-gradient(circle at 30% 20%,#fff4dc 0,#fdf1e3 40%,#f6e0cf 100%);color:#2b1d30;opacity:0;transition:opacity .5s ease}
  #tut-card.on{opacity:1}
  #tut-card .brand{display:flex;align-items:center;gap:8px;font-weight:700;font-size:16px;letter-spacing:.02em}
  #tut-card .brand img{width:30px;height:30px}
  #tut-card .eyebrow{font-size:13px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:#a0601a}
  #tut-card h1{margin:0;font-family:'Fraunces','Playfair Display',Georgia,serif;font-size:36px;line-height:1.15;font-weight:600}
  #tut-card p{margin:0;font-size:17px;line-height:1.5;color:#5b4a5e;max-width:320px}
  #tut-card ul{margin:6px 0 0;padding:0;list-style:none;text-align:left;font-size:16px;line-height:1.5;color:#3b2a3f;display:grid;gap:8px}
  #tut-card li{display:flex;gap:10px}
  #tut-card li b{flex:none;display:grid;place-items:center;width:24px;height:24px;border-radius:50%;background:#e8a33d;font-size:13px}
  `;
  const root = document.createElement('div');
  root.id = 'tut-root';
  root.setAttribute('popover', 'manual');
  root.innerHTML = `<style>${css}</style><div id="tut-cap"><b></b><span></span></div><div id="tut-cur"></div>`;
  const mount = () => { document.documentElement.appendChild(root); front(); };
  /** Dialogs and menus open in the browser's top layer: re-show ours so it stays above them. */
  const front = () => { try { if (root.matches(':popover-open')) root.hidePopover(); root.showPopover(); } catch {} };
  if (document.body) mount(); else document.addEventListener('DOMContentLoaded', mount);
  const $ = (id) => root.querySelector(id);
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const visible = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden'; };
  let curX = 195, curY = 520;

  const tut = {
    find(sel, text, last) {
      const all = [...document.querySelectorAll(sel)].filter((e) => !root.contains(e) && visible(e) && (!text || e.textContent.replace(/\s+/g, ' ').includes(text)));
      return last ? all[all.length - 1] : all[0];
    },
    async caption(text, n, pos) {
      front();
      const cap = $('#tut-cap');
      if (!text) { cap.classList.remove('on'); return; }
      const same = cap.querySelector('span').textContent === text;
      if (!same && cap.classList.contains('on')) { cap.classList.remove('on'); await sleep(250); }
      cap.querySelector('b').textContent = n ?? '';
      cap.querySelector('b').style.display = n ? '' : 'none';
      cap.querySelector('span').textContent = text;
      if (pos) cap.classList.toggle('top', pos === 'top');
      cap.classList.add('on');
    },
    /** Keep the caption away from the element the viewer should look at. */
    avoid(el) {
      const r = el.getBoundingClientRect(), cap = $('#tut-cap');
      const mid = r.top + r.height / 2;
      const capH = cap.offsetHeight || 70;
      const bottomTop = innerHeight - 88 - capH;
      if (r.bottom > bottomTop - 8 && r.top > 12 + capH + 8) cap.classList.add('top');
      else if (mid < innerHeight * 0.4) cap.classList.remove('top');
      else if (r.bottom > bottomTop - 8) cap.classList.add('top');
    },
    async move(x, y) {
      front();
      const c = $('#tut-cur');
      c.classList.add('on');
      c.style.left = x + 'px'; c.style.top = y + 'px';
      const d = Math.hypot(x - curX, y - curY);
      curX = x; curY = y;
      await sleep(d < 4 ? 50 : 650);
    },
    async point(el) {
      if (typeof el === 'string') el = tut.find(el);
      if (!el) throw new Error('point: element not found');
      el.scrollIntoView({ block: 'center', behavior: 'smooth' });
      await sleep(700);
      tut.avoid(el);
      const r = el.getBoundingClientRect();
      await tut.move(r.left + r.width / 2, r.top + r.height / 2);
      return el;
    },
    async tap(el, opts = {}) {
      el = await tut.point(el);
      const c = $('#tut-cur');
      c.classList.add('down');
      const rp = document.createElement('div');
      rp.className = 'tut-ripple'; rp.style.left = curX + 'px'; rp.style.top = curY + 'px';
      root.appendChild(rp); setTimeout(() => rp.remove(), 700);
      await sleep(160);
      c.classList.remove('down');
      if (opts.click !== false) {
        const target = opts.inner ? el.querySelector(opts.inner) ?? el : el;
        target.click();
      }
      await sleep(opts.after ?? 450);
      return el;
    },
    async type(el, text, opts = {}) {
      el = await tut.tap(el, { after: 200, click: false });
      const input = /INPUT|TEXTAREA/.test(el.tagName) ? el : el.querySelector('input, textarea');
      if (!input) throw new Error('type: no input');
      input.focus();
      if (opts.clear !== false && input.value) { input.select(); input.value = ''; input.dispatchEvent(new Event('input', { bubbles: true })); await sleep(150); }
      for (const ch of text) {
        input.value += ch;
        input.dispatchEvent(new Event('input', { bubbles: true }));
        await sleep(ch === '\n' ? 180 : opts.speed ?? 55);
      }
      if (opts.blur) { input.dispatchEvent(new Event('change', { bubbles: true })); input.blur(); input.dispatchEvent(new Event('blur')); }
      await sleep(250);
      return true;
    },
    hideCursor() { $('#tut-cur').classList.remove('on'); },
    async card(html, ms) {
      let card = $('#tut-card');
      if (!card) { card = document.createElement('div'); card.id = 'tut-card'; root.appendChild(card); }
      card.innerHTML = html;
      front();
      $('#tut-cap').classList.remove('on');
      tut.hideCursor();
      await sleep(30);
      card.classList.add('on');
      await sleep(ms);
    },
    async uncard() {
      const card = $('#tut-card');
      if (!card) return;
      card.classList.remove('on');
      await sleep(550);
      card.remove();
    },
    async scrollBy(dy) {
      const sc = [...document.querySelectorAll('.mat-mdc-dialog-content, .main, mat-sidenav-content')].find((e) => visible(e) && e.scrollHeight > e.clientHeight + 4);
      (sc ?? window).scrollBy({ top: dy, behavior: 'smooth' });
      await sleep(800);
    },
  };
  window.__tut = tut;
})();
