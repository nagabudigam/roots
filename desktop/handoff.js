/* p3-handoffs: Make a read-only copy (H3-B, L13-A). The page sends one finished web page that is already locked (AES-GCM, a key
   from the family's password with PBKDF2; the password never leaves the page and is never stored). This file only saves it where the
   family chooses (starting in Downloads), readable only by them (mode 0600, temp file + rename), and can open the Mac's own Share
   menu on the file just saved ("Send to a phone…"). Roots itself sends nothing. */
const { ipcMain, dialog, app, shell, ShareMenu } = require('electron');
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');

const MAX = 20e6; // a locked copy is a few hundred KB; refuse anything absurd
let last = null;   // the last copy saved, for Share and Show in Finder

const safeName = s => String(s || '').replace(/[\/\\:*?"<>|\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120) || 'Roots read-only copy';

function writeLocked(file, text) {
  const tmp = path.join(path.dirname(file), '.' + path.basename(file) + '.' + crypto.randomBytes(6).toString('hex') + '.tmp');
  fs.writeFileSync(tmp, text, { mode: 0o600 });
  fs.renameSync(tmp, file);
  fs.chmodSync(file, 0o600); // also when an older file was replaced
}

function share(win, file) {
  if (!ShareMenu || !file || !fs.existsSync(file)) return false;
  try { new ShareMenu({ filePaths: [file] }).popup({ window: win }); return true } catch (e) { return false }
}

function setup(getWin) {
  ipcMain.handle('copy:save', async (e, html, name, wantShare) => {
    const win = getWin();
    if (!win || e.sender !== win.webContents) return { ok: false, error: 'Not allowed' };
    html = String(html || '');
    /* only a locked copy made by Roots. The figures inside are encrypted, so check the shape: one web page that starts as Roots
       makes it, carries exactly one locked box (AES-GCM, PBKDF2) and has nothing outside it that looks like an amount */
    const box = /<script type="application\/json" id="rootsBox">(\{[^<]*\})<\/script>/.exec(html);
    let ok = !!html && html.length <= MAX && /^<!DOCTYPE html>/.test(html) && !!box && (html.match(/id="rootsBox"/g) || []).length === 1;
    if (ok) { try { const b = JSON.parse(box[1]); ok = b.app === 'roots-copy' && b.kdf === 'PBKDF2-SHA256' && b.i >= 100000 && typeof b.ct === 'string' && typeof b.iv === 'string' } catch (err) { ok = false } }
    if (ok) ok = !/₹/.test(html.replace(box[0], ''));
    if (!ok) return { ok: false, error: 'This is not a locked copy' };
    try {
      const r = await dialog.showSaveDialog(win, {
        title: 'Save the read-only copy',
        defaultPath: path.join(app.getPath('downloads'), safeName(name).replace(/\.html?$/i, '') + '.html'),
        filters: [{ name: 'Web page', extensions: ['html'] }]
      });
      if (r.canceled || !r.filePath) return { cancelled: true };
      const file = /\.html?$/i.test(r.filePath) ? r.filePath : r.filePath + '.html';
      writeLocked(file, html);
      last = file;
      const shared = wantShare ? share(win, file) : false;
      return { ok: true, path: file, shared };
    } catch (err) {
      return { ok: false, error: String((err && err.message) || err) };
    }
  });
  ipcMain.handle('copy:share', e => { const win = getWin(); if (!win || e.sender !== win.webContents) return false; return share(win, last) });
  ipcMain.handle('copy:reveal', e => {
    const win = getWin();
    if (!win || e.sender !== win.webContents || !last || !fs.existsSync(last)) return false;
    shell.showItemInFolder(last); return true;
  });
}

module.exports = { setup, writeLocked, safeName };
