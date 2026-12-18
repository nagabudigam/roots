/* v5: report. File › Export Family Report (PDF).
   The page sends one whole HTML document (inline styles, no scripts, nothing from the web). It is opened in a hidden window
   with JavaScript off, printed to an A4 PDF, and saved where you choose (starting in Downloads), readable only by you.
   The PDF itself is not locked: Electron cannot encrypt a PDF, and the page warns about this before the first export. */
const { ipcMain, BrowserWindow, dialog, app, shell } = require('electron');
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const longDate = d => `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
const shortDate = d => `${d.getDate()} ${MONTHS[d.getMonth()].slice(0, 3)} ${d.getFullYear()}`;
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const MAX_URL = 1.5e6; // Chromium refuses URLs over 2 MB; a bigger report goes through a temp file

let last = null; // the last PDF saved, for "Show in Finder"

async function makePdf(html, date, foot) {
  const pw = new BrowserWindow({
    show: false, width: 820, height: 1160,
    webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false, javascript: false, spellcheck: false, webgl: false }
  });
  let tmp = null;
  try {
    const wc = pw.webContents;
    wc.setWindowOpenHandler(() => ({ action: 'deny' }));
    wc.on('will-navigate', e => e.preventDefault());
    const b64 = Buffer.from(html, 'utf8').toString('base64');
    if (b64.length < MAX_URL) await pw.loadURL('data:text/html;charset=utf-8;base64,' + b64);
    else {
      tmp = path.join(app.getPath('temp'), 'roots-report-' + crypto.randomBytes(8).toString('hex') + '.html');
      fs.writeFileSync(tmp, html, { mode: 0o600 });
      await pw.loadFile(tmp);
    }
    return await wc.printToPDF({
      pageSize: 'A4', printBackground: true, landscape: false,
      margins: { top: 0.55, bottom: 0.7, left: 0.6, right: 0.6 },
      displayHeaderFooter: true, headerTemplate: '<span></span>',
      footerTemplate: `<div style="width:100%;font-size:7.5px;font-family:-apple-system,'Helvetica Neue',Helvetica,sans-serif;color:#8e8e93;text-align:center;padding:0 0.6in">${esc(foot || 'Roots Family Report · ' + longDate(date))} · page <span class="pageNumber"></span> of <span class="totalPages"></span></div>`
    });
  } finally {
    if (!pw.isDestroyed()) pw.destroy();
    if (tmp) fs.rmSync(tmp, { force: true });
  }
}

function setup(getWin) {
  ipcMain.handle('report:pdf', async (e, html, o) => {
    const win = getWin();
    if (!win || e.sender !== win.webContents) return { ok: false, error: 'Not allowed' };
    html = String(html || '');
    if (!html || html.length > 50e6) return { ok: false, error: 'The report is empty' };
    try {
      /* p3-handoffs: a brief or the family pack gives its own footer and file name (plain words, bounded, no path) */
      const foot = o && typeof o === 'object' ? String(o.foot || '').replace(/[\u0000-\u001f]/g, ' ').slice(0, 160) : '';
      const nm = o && typeof o === 'object' ? String(o.name || '').replace(/[\/\\:*?"<>|\u0000-\u001f]/g, ' ').trim().slice(0, 120) : '';
      const date = new Date(), pdf = await makePdf(html, date, foot);
      const r = await dialog.showSaveDialog(win, {
        title: nm ? 'Save the PDF' : 'Save the Family Report',
        defaultPath: path.join(app.getPath('downloads'), nm ? `${nm} – ${shortDate(date)}.pdf` : `Roots Family Report – ${shortDate(date)}.pdf`),
        filters: [{ name: 'PDF', extensions: ['pdf'] }]
      });
      if (r.canceled || !r.filePath) return { cancelled: true };
      const file = /\.pdf$/i.test(r.filePath) ? r.filePath : r.filePath + '.pdf';
      fs.writeFileSync(file, pdf, { mode: 0o600 });
      fs.chmodSync(file, 0o600); // also when an older file was replaced
      last = file;
      return { ok: true, path: file };
    } catch (err) {
      return { ok: false, error: String((err && err.message) || err) };
    }
  });
  ipcMain.handle('report:reveal', e => {
    const win = getWin();
    if (!win || e.sender !== win.webContents || !last || !fs.existsSync(last)) return false;
    shell.showItemInFolder(last); return true;
  });
}

module.exports = { setup };
