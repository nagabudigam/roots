/* Roots: Touch ID, auto-lock and the private screen, on the Mac side.
   Touch ID: the data key is kept in the Mac's keychain (safeStorage) and handed to the page only after a fingerprint.
   The passphrase is asked again once a week and after the Mac restarts, as on an iPhone.
   Nothing here touches the network. */
const { app, ipcMain, safeStorage, systemPreferences, powerMonitor } = require('electron');
const { AUTOLOCK } = require('./privacy');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const WEEK = 7 * 24 * 3600 * 1000;
const FILE = () => path.join(app.getPath('userData'), 'Roots data', 'touchid.json');
const read = () => { try { return JSON.parse(fs.readFileSync(FILE(), 'utf8')); } catch (e) { return { people: {} }; } };
const write = o => { fs.mkdirSync(path.dirname(FILE()), { recursive: true }); fs.writeFileSync(FILE(), JSON.stringify(o), { mode: 0o600 }); };
const bootAt = () => Date.now() - os.uptime() * 1000;
const can = () => process.platform === 'darwin' && systemPreferences.canPromptTouchID() && safeStorage.isEncryptionAvailable();
const id = x => String(x || '').slice(0, 40);

/* Why Touch ID cannot be used right now for this person, or '' when it can. */
function why(p) {
  if (!p) return 'off';
  if (!p.passAt || Date.now() - p.passAt > WEEK) return 'week';
  if (p.passAt < bootAt()) return 'restart';
  return '';
}

async function touch(reason) {
  try { await systemPreferences.promptTouchID(reason); return true; } catch (e) { return false; }
}

function setup(getWin) {
  ipcMain.handle('bio:status', () => {
    const o = read(), people = {};
    for (const [k, p] of Object.entries(o.people)) people[k] = why(p) || 'ready';
    return { can: can(), people };
  });
  /* Turn Touch ID on for one person: a fingerprint first, then the key goes into the keychain. */
  ipcMain.handle('bio:enroll', async (_e, who, keyB64) => {
    if (!can()) return { ok: false, why: 'none' };
    if (!(await touch('turn on Touch ID for Roots'))) return { ok: false, why: 'cancelled' };
    const o = read();
    o.people[id(who)] = { enc: safeStorage.encryptString(String(keyB64)).toString('base64'), passAt: Date.now(), at: Date.now() };
    write(o); return { ok: true };
  });
  ipcMain.handle('bio:unlock', async (_e, who) => {
    const o = read(), p = o.people[id(who)], w = why(p);
    if (w) return { ok: false, why: w };
    if (!can()) return { ok: false, why: 'none' };
    if (!(await touch('open Roots'))) return { ok: false, why: 'cancelled' };
    try { return { ok: true, key: safeStorage.decryptString(Buffer.from(p.enc, 'base64')) }; }
    catch (e) { return { ok: false, why: 'changed' }; }
  });
  /* The passphrase (or passcode) was just typed: Touch ID may be used again for a week. */
  ipcMain.handle('bio:passOk', (_e, who) => { const o = read(), p = o.people[id(who)]; if (p) { p.passAt = Date.now(); write(o); } return true; });
  ipcMain.handle('bio:remove', (_e, who) => { const o = read(); if (who === '*') o.people = {}; else delete o.people[id(who)]; write(o); return true; });

  /* Auto-lock: the page is told to lock when the screen locks or the Mac goes to sleep (release builds only, privacy.js). */
  const lock = why => { if (!AUTOLOCK) return; const w = getWin(); if (w && !w.isDestroyed()) w.webContents.send('host:lock', why); };
  powerMonitor.on('lock-screen', () => lock('screen'));
  powerMonitor.on('suspend', () => lock('sleep'));
  /* A steady tick from here, because the page's own timers are slowed down while its window is in the background. */
  setInterval(() => { const w = getWin(); if (w && !w.isDestroyed()) w.webContents.send('host:tick', powerMonitor.getSystemIdleTime()); }, 15000);
}

module.exports = { setup };
