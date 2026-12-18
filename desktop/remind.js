/* Roots: reminders on this Mac.
   The page sends a short list of dates coming up (policy renewals, FD maturity, loan end dates). They are kept in memory only.
   A macOS notification is shown 7, 3 and 1 days before, and on the day, once a day for each item. Nothing is sent anywhere.
   The notification never carries an amount: only the item's name and when. */
const { app, ipcMain, Notification, powerMonitor } = require('electron');
const fs = require('node:fs');
const path = require('node:path');

const DAY = 864e5, WHEN = [7, 3, 1, 0], HOUR = 36e5;
let items = [], getWin = () => null, timer = null, log = null;
const shown = new Set(); // keep the notifications alive so a click still reaches us

const pad = n => String(n).padStart(2, '0');
const dayKey = t => { const d = new Date(t); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const midnight = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
/* Whole calendar days from today to the due day (0 = today, negative = past). */
const daysUntil = (due, now = Date.now()) => Math.round((midnight(due) - midnight(now)) / DAY);
/* No amounts in a notification, even if one slipped into the text.
   Takes out "₹45,000", "Rs 5 L", "5 lakh", "dedh lakh", "2.5 crore", "50k", "45,000" and any number of 5 or more digits.
   A 4-digit number stays (it is most often a year); the page takes those out of the reminders the family wrote itself. */
const AMT_WORD = 'a|an|one|two|three|four|five|six|seven|eight|nine|ten|twenty|fifty|ek|do|teen|char|chaar|paanch|panch|chhe|saat|aath|nau|das|bees|pachas|dedh|derh|dhai|adhai|half\\s+a';
const AMT_UNIT = new RegExp(`(?:\\b(?:saade|sade|saadhe|sava|savaa|paune)\\s+)?(?:\\b\\d[\\d,.]*\\s*(?:lakhs?|lacs?|crores?|cr|karod|karor|thousands?|hazaa?r|hajar|k|l)|\\b(?:${AMT_WORD})\\s+(?:lakhs?|lacs?|crores?|karod|karor|thousand|hazaa?r|hajar))\\b(?:\\s+(?:and\\s+)?a\\s+half)?`, 'gi');
const clean = s => {
  const a = String(s == null ? '' : s), b = a.replace(/(₹|\bRs\.?|\bINR)\s*[\d.,]+\s*(L|Cr|lakh|lakhs|crore|crores|k)?\b/gi, '\u0000')
    .replace(AMT_UNIT, '\u0000').replace(/\b\d{1,3}(?:,\d{2,3})+(?:\.\d+)?\b|\b\d{5,}(?:\.\d+)?\b/g, '\u0000');
  /* "Renew the FD of 5 lakh" → "Renew the FD", not "Renew the FD of" */
  return b.replace(/\s+(?:of|for|worth|about)\s*\u0000/gi, '\u0000').replace(/\u0000/g, ' ')
    .replace(/\s+([,.;:)])/g, '$1').replace(/\(\s*\)/g, '').replace(/\s{2,}/g, ' ').trim().slice(0, 160);
};
const whenText = d => d === 0 ? 'today' : d === 1 ? 'tomorrow' : `in ${d} days`;

function logFile() { const d = path.join(app.getPath('userData'), 'Roots data'); fs.mkdirSync(d, { recursive: true, mode: 0o700 }); return path.join(d, 'reminded.json'); }
function readLog() {
  if (log) return log;
  try { log = JSON.parse(fs.readFileSync(logFile(), 'utf8')); if (!log || typeof log !== 'object' || Array.isArray(log)) log = {}; } catch (e) { log = {}; }
  return log;
}
function writeLog() {
  const cut = dayKey(Date.now() - 30 * DAY);
  for (const k of Object.keys(log)) if (!(log[k] >= cut)) delete log[k];
  try { const f = logFile(), tmp = f + '.tmp'; fs.writeFileSync(tmp, JSON.stringify(log), { mode: 0o600 }); fs.renameSync(tmp, f); } catch (e) {}
}

/* Only what is needed, with limits: an id, a short title and body, the due time, and the page to open. */
function setList(list) {
  if (!Array.isArray(list)) list = [];
  items = list.slice(0, 500).map(x => x && typeof x === 'object' ? {
    id: String(x.id || '').slice(0, 80), title: clean(x.title), body: clean(x.body), due: Number(x.due),
    go: /^[a-z]+(\.[a-z]+)?$/.test(String(x.go || '')) ? String(x.go) : '',
    days: whenOf(x.days)
  } : null).filter(x => x && x.id && x.title && isFinite(x.due));
  badge(); check();
}

/* Days before the due day to remind: 7, 3, 1 and on the day, unless the item asks for fewer (a monthly premium: 3 and on the day). */
function whenOf(v) { const d = Array.isArray(v) ? [...new Set(v.map(Number).filter(n => Number.isInteger(n) && n >= 0 && n <= 30))].slice(0, 5) : []; return d.length ? d : null; }
const dueSoon = (now = Date.now()) => items.filter(x => { const d = daysUntil(x.due, now); return d >= 0 && d <= Math.max(...(x.days || WHEN)); });
function badge() { const n = dueSoon().length; if (app.dock) app.dock.setBadge(n ? String(n) : ''); return n; }

function check(now = Date.now()) {
  badge();
  const today = dayKey(now), l = readLog(), out = [];
  for (const x of items) {
    const d = daysUntil(x.due, now);
    if (!(x.days || WHEN).includes(d) || l[x.id] === today) continue;
    l[x.id] = today; out.push(x);
    notify(x, d);
  }
  if (out.length) writeLog();
  return out;
}

function notify(x, d) {
  if (!Notification.isSupported()) return;
  const n = new Notification({ title: `${x.title} ${whenText(d)}`, body: x.body || 'Open Roots to see the details.', silent: false });
  shown.add(n);
  const done = () => shown.delete(n);
  n.on('click', () => {
    done();
    const w = getWin(); if (!w) return;
    if (w.isMinimized()) w.restore(); w.show(); w.focus();
    if (x.go) w.webContents.send('host:cmd', 'go:' + x.go);
  });
  n.on('close', done);
  n.show();
}

function setup(win) {
  getWin = win;
  ipcMain.on('remind:set', (e, list) => { const w = getWin(); if (w && e.sender === w.webContents) setList(list); });
  timer = setInterval(() => check(), HOUR);
  powerMonitor.on('resume', () => check());
  check(); // at launch: the list is empty until the page is open and unlocked, which then sends it
}

module.exports = { setup, setList, check, dueSoon, daysUntil, _items: () => items };
