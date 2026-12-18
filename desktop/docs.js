/* v5: policy files. Insurance documents (PDFs) the family attaches to a policy.
   - Kept in "Roots data/docs" as one file each. The page encrypts every file (AES-GCM) with a key kept inside the family
     record, so a file is exactly as locked as the record: with sign-in on, nothing readable reaches the disk.
   - "View" opens a separate, locked-down window that shows the PDF straight from memory (rootsdoc://), never from a file.
   - "Save a copy" writes the PDF where the person chooses, like the Family Report. */
const { app, ipcMain, BrowserWindow, dialog, protocol, shell } = require('electron');
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');

const ID = /^[a-z0-9]{6,40}$/; // file ids are made by the page; anything else is refused
const MAX = 80e6;             // an encrypted file, as text
function dir() { const d = path.join(app.getPath('userData'), 'Roots data', 'docs'); fs.mkdirSync(d, { recursive: true, mode: 0o700 }); try { fs.chmodSync(d, 0o700); } catch (e) {} return d; }
const file = id => path.join(dir(), id + '.json');
const views = new Map(); // token -> { pdf: Buffer, name }
let lastSaved = null;

function setup(getWin) {
  const mine = e => { const w = getWin(); return !!w && e.sender === w.webContents; };
  ipcMain.handle('docs:put', (e, id, text) => {
    if (!mine(e) || !ID.test(String(id)) || typeof text !== 'string' || !text || text.length > MAX) return { ok: false };
    const f = file(id), tmp = f + '.tmp';
    fs.writeFileSync(tmp, text, { encoding: 'utf8', mode: 0o600 }); fs.renameSync(tmp, f);
    return { ok: true };
  });
  ipcMain.handle('docs:get', (e, id) => { if (!mine(e) || !ID.test(String(id))) return null; try { return fs.readFileSync(file(id), 'utf8'); } catch (err) { return null; } });
  ipcMain.handle('docs:del', (e, id) => { if (!mine(e) || !ID.test(String(id))) return false; fs.rmSync(file(id), { force: true }); return true; });
  ipcMain.handle('docs:list', e => { if (!mine(e)) return []; try { return fs.readdirSync(dir()).filter(n => /^[a-z0-9]{6,40}\.json$/.test(n)).map(n => n.slice(0, -5)); } catch (err) { return []; } });
  ipcMain.handle('docs:view', (e, b64, name, page) => {
    const win = getWin(); if (!mine(e) || typeof b64 !== 'string' || b64.length > MAX) return false;
    const pdf = Buffer.from(b64, 'base64'); if (pdf.subarray(0, 5).toString('latin1') !== '%PDF-') return false;
    const token = crypto.randomBytes(16).toString('hex'), title = String(name || 'Policy').replace(/[\r\n]/g, ' ').slice(0, 120);
    const pg = Number.isInteger(page) && page > 0 && page < 10000 ? page : 0; // v6: open at a page (Ask Roots sources); a fragment only, never sent to the protocol
    views.set(token, { pdf, name: title });
    const w = new BrowserWindow({ parent: win, width: 980, height: 1000, title, backgroundColor: '#525659',
      webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, plugins: true, spellcheck: false } });
    w.setMenuBarVisibility(false); require('./privacy').protect(w);
    w.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    w.webContents.on('will-navigate', (ev, url) => { if (!url.startsWith('rootsdoc://view/' + token)) ev.preventDefault(); });
    w.on('page-title-updated', ev => { ev.preventDefault(); w.setTitle(title); });
    w.on('closed', () => views.delete(token)); // the PDF leaves memory with the window
    w.loadURL('rootsdoc://view/' + token + (pg ? '#page=' + pg : ''));
    return true;
  });
  ipcMain.handle('docs:save', async (e, b64, name) => {
    const win = getWin(); if (!mine(e) || typeof b64 !== 'string' || b64.length > MAX) return { ok: false };
    const pdf = Buffer.from(b64, 'base64'); if (pdf.subarray(0, 5).toString('latin1') !== '%PDF-') return { ok: false, error: 'Not a PDF' };
    const base = String(name || 'Policy').replace(/[\/\\:*?"<>|\r\n]+/g, ' ').trim().slice(0, 120) || 'Policy';
    const r = await dialog.showSaveDialog(win, { title: 'Save a copy of the policy', defaultPath: path.join(app.getPath('downloads'), /\.pdf$/i.test(base) ? base : base + '.pdf'), filters: [{ name: 'PDF', extensions: ['pdf'] }] });
    if (r.canceled || !r.filePath) return { cancelled: true };
    const out = /\.pdf$/i.test(r.filePath) ? r.filePath : r.filePath + '.pdf';
    fs.writeFileSync(out, pdf, { mode: 0o600 }); fs.chmodSync(out, 0o600); lastSaved = out;
    return { ok: true, path: out };
  });
  ipcMain.handle('docs:reveal', e => { if (!mine(e) || !lastSaved || !fs.existsSync(lastSaved)) return false; shell.showItemInFolder(lastSaved); return true; });
  /* the viewer's only source: the PDF held in memory for that window */
  protocol.handle('rootsdoc', req => {
    const u = new URL(req.url), v = u.host === 'view' && views.get(u.pathname.replace(/^\//, ''));
    if (!v) return new Response('Closed', { status: 404 });
    return new Response(v.pdf, { headers: { 'content-type': 'application/pdf', 'cache-control': 'no-store' } });
  });
}
module.exports = { setup };
