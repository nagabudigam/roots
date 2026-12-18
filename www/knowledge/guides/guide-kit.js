/* Roots library guides: shared behaviour (guide-kit.js). See GUIDE-SPEC.md.
   Offline only: no fetch, no network, no external code. Load at the end of <body>, before the page's own script:
     <script src="guide-kit.js"></script>
     <script> GK.onDraw(() => { … }); GK.calc('#calc-x', () => { … }); </script>
   Theme and text size are shared by every library guide (localStorage 'roots.guide.theme' / 'roots.guide.fs');
   checklist ticks and reading position are kept per page ('roots.guide.<page>.*'). */
(() => {
'use strict';
const doc = document, root = doc.documentElement;
const $ = (s, r = doc) => typeof s === 'string' ? r.querySelector(s) : s;
const $$ = (s, r = doc) => [...r.querySelectorAll(s)];
const NS = 'http://www.w3.org/2000/svg';
const page = (location.pathname.split('/').pop() || 'guide').replace(/\.html?$/, '').replace(/-guide$/, '') || 'guide';
const store = {
  get(k, d){ try { const v = localStorage.getItem('roots.guide.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v){ try { localStorage.setItem('roots.guide.' + k, JSON.stringify(v)); } catch (e) {} }
};
const pstore = { get: (k, d) => store.get(page + '.' + k, d), set: (k, v) => store.set(page + '.' + k, v) };

/* ---------- money and maths ---------- */
/* Indian style: ₹12,500 · ₹4.5 L · ₹1.25 Cr */
const inr = n => {
  if (!isFinite(n)) return '—';
  const a = Math.abs(n), s = n < 0 ? '−' : '';
  if (a >= 1e7) return s + '₹' + (a / 1e7).toLocaleString('en-IN', { maximumFractionDigits: a >= 1e9 ? 0 : 2 }) + ' Cr';
  if (a >= 1e5) return s + '₹' + (a / 1e5).toLocaleString('en-IN', { maximumFractionDigits: 1 }) + ' L';
  return s + '₹' + Math.round(a).toLocaleString('en-IN');
};
/* number from an input (selector or element); never negative, 0 when empty */
const num = e => { const x = $(e); return x ? Math.max(0, parseFloat(x.value) || 0) : 0; };
const pct = (v, d = 1) => { const t = (+v).toFixed(d); return (d > 0 ? t.replace(/\.?0+$/, '') : t) + '%'; }; /* only trim zeros after a decimal point: 40 stays 40% */
/* future value of a monthly SIP p at yearly return r (0.10 = 10%) for yrs, paid at the start of each month */
const fvSip = (p, r, yrs) => { const n = Math.round(yrs * 12), i = Math.pow(1 + r, 1 / 12) - 1; return i ? p * (Math.pow(1 + i, n) - 1) / i * (1 + i) : p * n; };
/* monthly SIP needed to reach goal */
const sipFor = (goal, r, yrs) => goal / fvSip(1, r, yrs);
/* lump sum growth */
const fv = (pv, r, yrs) => pv * Math.pow(1 + r, yrs);
/* seeded random numbers, so an illustration looks the same every time */
const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const gauss = r => () => Math.sqrt(-2 * Math.log(r() || 1e-9)) * Math.cos(2 * Math.PI * r());
const css = v => getComputedStyle(root).getPropertyValue(v).trim();

/* ---------- SVG helpers (for charts drawn by script) ---------- */
const el = (tag, at, parent, text) => { const n = doc.createElementNS(NS, tag); for (const k in at) n.setAttribute(k, at[k]); if (text != null) n.textContent = text; if (parent) parent.appendChild(n); return n; };
const clear = s => { s = $(s); while (s.firstChild) s.removeChild(s.firstChild); return s; };
const T = (s, x, y, txt, o = {}) => el('text', Object.assign({ x, y, 'font-size': 13, fill: 'var(--ink2)' }, o), s, txt);
const path = (pts, sx, sy) => pts.map((v, t) => `${t ? 'L' : 'M'}${sx(t)} ${sy(v)}`).join('');
const hbar = (g, x, y, w, h, fill, r = 4) => { w = Math.max(w, 0.1); r = Math.min(r, w, h / 2); el('path', { d: `M${x} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${y + h - r}Q${x + w} ${y + h} ${x + w - r} ${y + h}H${x}Z`, fill }, g); };
const vbar = (g, x, y0, w, h, fill, r = 4) => { h = Math.max(h, 0.1); r = Math.min(r, h, w / 2); const y = y0 - h; el('path', { d: `M${x} ${y0}V${y + r}Q${x} ${y} ${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${y0}Z`, fill }, g); };
const gridY = (s, X, W, vals, sy, f) => vals.forEach(v => { el('line', { x1: X, x2: X + W, y1: sy(v), y2: sy(v), stroke: 'var(--grid)' }, s); T(s, X - 10, sy(v) + 4, f(v), { 'text-anchor': 'end', 'font-size': 12, fill: 'var(--ink3)' }); });
/* dashed line that follows the mouse over a line chart; tipFor(t) returns the tooltip HTML for step t (0..N) */
function crosshair(s, X, W, Y0, H, N, sx, tipFor){
  const vw = (s.viewBox && s.viewBox.baseVal && s.viewBox.baseVal.width) || 860;
  const cross = el('line', { y1: Y0, y2: Y0 + H, stroke: 'var(--ink3)', 'stroke-dasharray': '3 3', opacity: 0 }, s);
  const hit = el('rect', { x: X, y: Y0, width: W, height: H, fill: 'transparent', class: 'hit' }, s);
  hit.addEventListener('mousemove', e => {
    const r = s.getBoundingClientRect(), px = (e.clientX - r.left) * vw / r.width, t = Math.max(0, Math.min(N, Math.round((px - X) / W * N)));
    cross.setAttribute('x1', sx(t)); cross.setAttribute('x2', sx(t)); cross.setAttribute('opacity', 1);
    hit.setAttribute('data-tip', tipFor(t));
  });
  hit.addEventListener('mouseleave', () => cross.setAttribute('opacity', 0));
}

/* ---------- redraw hooks ---------- */
const draws = []; let ready = false;
const runDraw = f => { try { f(); } catch (e) { console.error('guide draw', e); } };
const drawAll = () => draws.forEach(runDraw);
const onDraw = f => { draws.push(f); if (ready) runDraw(f); };
/* calculator: run fn now and whenever any input/select inside rootSel changes */
const calcs = [];
const calc = (rootSel, fn) => {
  const box = $(rootSel); if (!box) return;
  const go = () => { try { fn(box); } catch (e) { console.error('guide calc', e); } };
  $$('input,select', box).forEach(i => { i.addEventListener('input', go); i.addEventListener('change', go); });
  calcs.push(go); if (ready) go();
};

/* ---------- page chrome ---------- */
const ensure = (id, before) => { let n = doc.getElementById(id); if (!n) { n = doc.createElement('div'); n.id = id; doc.body.insertBefore(n, before || doc.body.firstChild); } return n; };
const isDark = () => root.getAttribute('data-theme') === 'dark' || (!root.getAttribute('data-theme') && matchMedia('(prefers-color-scheme: dark)').matches);
function applyTheme(t){
  if (t) root.setAttribute('data-theme', t); else root.removeAttribute('data-theme');
  const b = doc.getElementById('themebtn'); if (b) b.textContent = isDark() ? 'Light' : 'Dark';
  if (ready) drawAll();
}
let fs = store.get('fs', 19);
const applyFs = () => root.style.setProperty('--fs', fs + 'px');
applyFs();
applyTheme(store.get('theme', null));

function init(){
  const prog = ensure('progress'), tip = ensure('tip');
  const tb = doc.getElementById('themebtn');
  if (tb) tb.onclick = () => { const t = isDark() ? 'light' : 'dark'; store.set('theme', t); applyTheme(t); };
  $$('[data-fs]').forEach(b => b.onclick = () => { fs = Math.min(24, Math.max(15, fs + +b.dataset.fs)); store.set('fs', fs); applyFs(); });
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => applyTheme(store.get('theme', null)));

  /* contents: one line per section.ch, number from data-n, else counted */
  const secs = $$('section.ch'); let k = 0;
  const list = doc.getElementById('toclist');
  if (list) {
    list.innerHTML = '';
    secs.forEach(s => {
      const n = s.dataset.n != null ? s.dataset.n : String(++k);
      const li = doc.createElement('li'), a = doc.createElement('a');
      a.href = '#' + s.id; a.dataset.id = s.id;
      const sn = doc.createElement('span'); sn.className = 'n'; sn.textContent = n;
      const st = doc.createElement('span'); st.textContent = s.dataset.title || s.id;
      a.append(sn, st); li.appendChild(a); list.appendChild(li);
    });
  }
  const links = $$('#toclist a');
  const spy = () => {
    const y = scrollY + innerHeight * 0.3; let cur = secs.length ? secs[0].id : '';
    for (const s of secs) if (s.offsetTop <= y) cur = s.id;
    links.forEach(a => a.classList.toggle('on', a.dataset.id === cur));
    const h = root.scrollHeight - innerHeight;
    prog.style.width = (h > 0 ? scrollY / h * 100 : 0) + '%';
  };
  let tmo;
  addEventListener('scroll', () => { spy(); clearTimeout(tmo); tmo = setTimeout(() => pstore.set('pos', scrollY), 200); }, { passive: true });

  /* checklists: <div class="checks"> inside a section; ticks kept per page + section id + item */
  const meterEl = doc.getElementById('meter');
  const meter = () => { if (!meterEl) return; const all = $$('.checks input'), on = all.filter(i => i.checked).length; meterEl.innerHTML = all.length ? `Checklist: <b>${on}</b> of ${all.length} ticked` : ''; };
  $$('.checks').forEach((box, bi) => {
    const sec = box.closest('section'), ch = box.dataset.ch || (sec && sec.id) || 'b' + bi;
    const sc = doc.createElement('div'); sc.className = 'score';
    const score = () => { const a = $$('input', box), n = a.filter(i => i.checked).length; sc.textContent = n === a.length ? 'All done for this part.' : `${n} of ${a.length} done`; };
    $$('li', box).forEach((li, i) => {
      const key = `c.${ch}.${i}`, txt = li.textContent.trim();
      li.textContent = '';
      const lab = doc.createElement('label'), cb = doc.createElement('input'), sp = doc.createElement('span');
      cb.type = 'checkbox'; sp.textContent = txt; lab.append(cb, sp); li.appendChild(lab);
      cb.checked = !!pstore.get(key, false);
      cb.onchange = () => { pstore.set(key, cb.checked); score(); meter(); };
    });
    box.appendChild(sc); score();
  });
  meter();

  /* tooltips: any element with data-tip (HTML allowed; authors write it, never data) */
  doc.addEventListener('mousemove', e => {
    const t = e.target.closest && e.target.closest('[data-tip]');
    if (!t) { tip.style.opacity = 0; return; }
    tip.innerHTML = t.getAttribute('data-tip'); tip.style.opacity = 1;
    const r = tip.getBoundingClientRect();
    tip.style.left = Math.max(8, Math.min(innerWidth - r.width - 12, e.clientX + 14)) + 'px';
    tip.style.top = Math.max(8, e.clientY - r.height - 12) + 'px';
  });

  /* ₹ inputs: <input data-money><span class="hint"></span> shows "= ₹4.5 L" under the box */
  $$('[data-money]').forEach(i => { const h = i.nextElementSibling; if (!h || !h.classList.contains('hint')) return; const f = () => { h.textContent = '= ' + inr(+i.value || 0); }; i.addEventListener('input', f); f(); });

  ready = true;
  drawAll(); calcs.forEach(go => go()); spy();

  /* deep link (#topic-id from the app) wins over the remembered reading position */
  if (location.hash) { const t = doc.getElementById(decodeURIComponent(location.hash.slice(1))); if (t) setTimeout(() => { t.scrollIntoView({ behavior: 'instant' }); spy(); }, 30); }
  else { const pos = pstore.get('pos', 0); if (pos > 200) setTimeout(() => { scrollTo({ top: pos, behavior: 'instant' }); spy(); }, 60); }
}

window.GK = Object.freeze({ inr, num, pct, fvSip, sipFor, fv, rng, gauss, css, el, clear, T, path, hbar, vbar, gridY, crosshair, onDraw, calc, isDark, page });
if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', init); else setTimeout(init, 0);
})();
