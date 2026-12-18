/* Roots: the Mac app.
   It opens www/index.html (a copy of ../www) in its own window.
   Nothing is sent anywhere: every request that is not for a file inside the app is refused. */
const { app, BrowserWindow, Menu, protocol, net, session, shell, nativeTheme, ipcMain } = require('electron');
const { protect, AUTOLOCK } = require('./privacy');
const path = require('node:path');
const fs = require('node:fs');
const { pathToFileURL } = require('node:url');
const host = require('./host');
const lock = require('./lock');
const remind = require('./remind');

const WWW = path.join(__dirname, 'www');
const HOME = 'app://family/index.html';
let win = null;

/* The app used to be called "Family Net Worth" and its data lives in a folder of that name. Keep using it, so the rename
   loses no one's data. Skipped when something else (smoke.js) has already chosen a folder. */
if (app.getPath('userData') === path.join(app.getPath('appData'), app.getName()))
  app.setPath('userData', path.join(app.getPath('appData'), 'Family Net Worth'));

protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true } },
  /* v5: policy files. The PDF viewer window reads the file from memory through this scheme (desktop/docs.js). */
  { scheme: 'rootsdoc', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }]);

/* Two copies of the app writing the same data would overwrite each other, so only one may run. */
if (!app.requestSingleInstanceLock()) app.quit();
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });

function serve(request) {
  const u = new URL(request.url);
  if (u.host !== 'family') return new Response('Not found', { status: 404 });
  let p = decodeURIComponent(u.pathname); if (p === '/' || p === '') p = '/index.html';
  const file = path.normalize(path.join(WWW, p));
  if (!file.startsWith(WWW + path.sep)) return new Response('Not allowed', { status: 403 });
  return net.fetch(pathToFileURL(file).toString());
}

/* A link that leaves the main page: the app's own pages open in a small second window, web links in the browser. */
function openElsewhere(url) {
  let u; try { u = new URL(url); } catch (e) { return; }
  if (u.protocol === 'app:' && u.host === 'family') {
    const wide = /-guide\.html$/.test(u.pathname); /* the book guide has a contents sidebar */
    const w = new BrowserWindow({ parent: win, width: wide ? 1180 : 760, height: wide ? 860 : 820, title: 'Roots', webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true } });
    w.setMenuBarVisibility(false); protect(w); guard(w); w.loadURL(url);
  } else if (u.protocol === 'https:' || u.protocol === 'http:' || u.protocol === 'mailto:') shell.openExternal(url);
}
function guard(w) {
  w.webContents.setWindowOpenHandler(({ url }) => { openElsewhere(url); return { action: 'deny' }; });
  w.webContents.on('will-navigate', (e, url) => {
    if (url.split('#')[0] === w.webContents.getURL().split('#')[0]) return;
    e.preventDefault(); openElsewhere(url);
  });
}

function createWindow() {
  win = new BrowserWindow({
    width: 1240, height: 860, minWidth: 380, minHeight: 560, title: 'Roots', show: false,
    /* A Mac window: no title bar, the traffic lights inset into a see-through (vibrancy) sidebar.
       The window itself is clear so the sidebar shows the desktop blur; the page paints its own solid main area. */
    titleBarStyle: 'hiddenInset', trafficLightPosition: { x: 16, y: 18 },
    vibrancy: 'sidebar', visualEffectState: 'followWindow', backgroundColor: '#00000000',
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false, devTools: !app.isPackaged, preload: path.join(__dirname, 'preload.js'), additionalArguments: [AUTOLOCK ? '--roots-autolock' : '--roots-no-autolock'] }
  });
  guard(win);
  /* Private screen in release builds: blank in screenshots, recordings and screen sharing (see privacy.js). */
  protect(win);
  win.once('ready-to-show', () => win.show());
  win.on('closed', () => { win = null; });
  win.loadURL(HOME);
}

/* The menu bar. Each item tells the page what to do (host:cmd); the page ignores them all while it is locked. */
/* A menu click is a real user action, so the page is given user activation first (the file picker for Import needs it). */
const cmd = name => () => {
  if (!win) return;
  if (win.isMinimized()) win.restore(); win.show();
  const wc = win.webContents; wc.executeJavaScript('0', true).catch(() => {}).then(() => wc.isDestroyed() || wc.send('host:cmd', name));
};
let people = []; // names for View › person, sent by the page (no amounts)
let setTheme = () => 'system';
function menu() {
  /* v7: shell: the N1-A sidebar, in its order (⌘1 … ⌘9; Learn has no key: ⌘0 is Actual Size) */
  const go = [['Home', 'dash'], ['Check-up', 'sugg.check'], ['Income & Spending', 'flow'], ['Investments', 'data.assets'], ['Property', 'data.prop'],
    ['Loans', 'data.loans'], ['Insurance', 'data.cover'], ['Goals & Retirement', 'needs.goals'], ['Family', 'guide.people'], ['Learn', 'learn']]
    .map(([label, t], i) => ({ label, ...(i < 9 ? { accelerator: 'Cmd+' + (i + 1) } : {}), click: cmd('go:' + t) }));
  const who = [{ label: 'Whole family', accelerator: 'Alt+Cmd+1', click: cmd('scope:0') },
    ...(people.length ? people : ['Person 1', 'Person 2']).slice(0, 8).map((n, i) => ({ label: n, accelerator: 'Alt+Cmd+' + (i + 2), click: cmd('scope:' + (i + 1)) }))];
  return Menu.buildFromTemplate([
    { label: app.name, submenu: [{ role: 'about' }, { type: 'separator' }, { label: 'Settings…', accelerator: 'Cmd+,', click: cmd('settings') },
      { type: 'separator' }, { role: 'hide' }, { role: 'hideOthers' }, { role: 'unhide' }, { type: 'separator' }, { role: 'quit' }] },
    { label: 'File', submenu: [
      { label: 'Import Statement…', accelerator: 'Cmd+I', click: cmd('import') },
      { label: 'Add Investment', accelerator: 'Cmd+N', click: cmd('addInvestment') },
      { type: 'separator' },
      { label: 'Save Backup…', accelerator: 'Cmd+S', click: cmd('backup') },
      { label: 'Export Family Report (PDF)…', accelerator: 'Shift+Cmd+E', click: cmd('exportPdf') },
      { label: 'Export to Excel…', accelerator: 'Alt+Cmd+E', click: cmd('exportXls') },
      { label: 'Make a Read-only Copy…', click: cmd('roCopy') },
      { label: 'Print…', accelerator: 'Cmd+P', click: cmd('print') },
      { type: 'separator' }, { role: 'close' }] },
    { label: 'Edit', submenu: [{ role: 'undo' }, { role: 'redo' }, { type: 'separator' }, { role: 'cut' }, { role: 'copy' }, { role: 'paste' }, { role: 'pasteAndMatchStyle' }, { role: 'delete' }, { role: 'selectAll' }] },
    { label: 'View', submenu: [...who, { type: 'separator' },
      /* The page already answers ⌘J itself, so the menu only shows the key and does not register it (no double toggle). */
      { label: 'Ask Roots', accelerator: 'Cmd+J', registerAccelerator: false, click: cmd('ask') },
      /* The page answers ⌘\ itself (wide windows only), so the menu shows the key without registering it. */
      { label: 'Show or Hide Sidebar', accelerator: 'Cmd+\\', registerAccelerator: false, click: cmd('sidebar') },
      { label: 'Lock Roots', accelerator: 'Ctrl+Cmd+L', click: cmd('lock') },
      { type: 'separator' },
      { label: 'Appearance', submenu: [['system', 'Same as this Mac'], ['light', 'Light'], ['dark', 'Dark']].map(([k, l]) =>
        ({ label: l, type: 'radio', checked: nativeTheme.themeSource === k, click: () => setTheme(k) })) },
      { type: 'separator' }, ...(app.isPackaged ? [] : [{ role: 'reload' }]), { role: 'resetZoom' }, { role: 'zoomIn' }, { role: 'zoomOut' }, { type: 'separator' }, { role: 'togglefullscreen' }] },
    { label: 'Go', submenu: go },
    { role: 'window', submenu: [{ role: 'minimize' }, { role: 'zoom' }, { type: 'separator' }, { role: 'front' }] },
    { role: 'help', submenu: [{ label: 'Roots Help', click: cmd('help') }] }
  ]);
}
function dockMenu() {
  if (!app.dock) return;
  app.dock.setMenu(Menu.buildFromTemplate([
    { label: 'Ask Roots', click: cmd('ask') }, { label: 'Add Investment', click: cmd('addInvestment') }, { label: 'Save Backup…', click: cmd('backup') }]));
}

app.whenReady().then(() => {
  protocol.handle('app', serve);
  /* Your records on disk, and the language model on this Mac: both handled here, outside the page. */
  host.setup();
  /* Touch ID and auto-lock when the screen locks or the Mac sleeps. */
  lock.setup(() => win);
  /* Reading answers aloud: a voice model on this Mac (Ollama) or the Mac's own voices. */
  require('./voice').setup(require('electron').ipcMain);
  /* v5: report. File › Export Family Report (PDF): printed in a hidden window, saved where you choose. */
  require('./report').setup(() => win);
  /* v5: policy files. Encrypted policy PDFs, the viewer window and Save a copy. */
  require('./docs').setup(() => win);
  /* p3-handoffs: Make a read-only copy (a locked web page): saved where you choose, and the Mac's Share menu for it. */
  require('./handoff').setup(() => win);
  const ses = session.defaultSession;
  /* No internet for the page: only the app's own files (and what the page makes itself) may load. */
  /* v5: policy files. Also the viewer window's PDF (rootsdoc:) and Chromium's own built-in PDF viewer (a fixed extension id). */
  ses.webRequest.onBeforeRequest((d, cb) => cb({ cancel: !/^(app|file|blob|data|devtools|chrome|rootsdoc):/i.test(d.url) && !d.url.startsWith('chrome-extension://mhjfbmdgcfjbbpaeojofohoefgiehjai/') }));
  /* The page asks for nothing from the Mac (camera, location, notifications…), so refuse it all, except the folder you pick yourself
     and the microphone (sound only), which is used only while you speak a question to Ask Roots. */
  ses.setPermissionRequestHandler((wc, permission, cb, details) => cb(permission === 'fileSystem' ||
    (permission === 'media' && Array.isArray(details.mediaTypes) && details.mediaTypes.length > 0 && details.mediaTypes.every(t => t === 'audio'))));
  ses.setPermissionCheckHandler((wc, permission, origin, details) => permission === 'fileSystem' || (permission === 'media' && (!details || details.mediaType !== 'video')));
  /* A backup or a printed page is saved where you choose, starting in Downloads. */
  ses.on('will-download', (e, item) => item.setSaveDialogOptions({ defaultPath: path.join(app.getPath('downloads'), item.getFilename()) }));
  /* Appearance: System, Light or Dark. Kept outside the locked data so the sign-in screen matches too. */
  const themeFile = path.join(app.getPath('userData'), 'theme.json');
  try { const t = JSON.parse(fs.readFileSync(themeFile, 'utf8')).theme; if (['light', 'dark', 'system'].includes(t)) nativeTheme.themeSource = t; } catch {}
  setTheme = t => {
    if (!['light', 'dark', 'system'].includes(t)) return nativeTheme.themeSource;
    nativeTheme.themeSource = t;
    try { fs.writeFileSync(themeFile, JSON.stringify({ theme: t }), { mode: 0o600 }); } catch {}
    Menu.setApplicationMenu(menu());
    if (win && !win.isDestroyed()) win.webContents.send('host:cmd', 'themeChanged');
    return t;
  };
  ipcMain.handle('theme:get', () => nativeTheme.themeSource);
  ipcMain.handle('theme:set', (e, t) => (win && e.sender === win.webContents) ? setTheme(String(t)) : nativeTheme.themeSource);
  Menu.setApplicationMenu(menu()); dockMenu();
  /* Names of the family for View › person. Only short names, only from the main window. */
  ipcMain.on('menu:people', (e, names) => {
    if (!win || e.sender !== win.webContents) return;
    const n = (Array.isArray(names) ? names : []).slice(0, 8).map(x => String(x || '').trim().slice(0, 40)).filter(Boolean);
    if (JSON.stringify(n) === JSON.stringify(people)) return;
    people = n; Menu.setApplicationMenu(menu());
  });
  /* Reminders: renewals and maturity dates, shown as Mac notifications. */
  remind.setup(() => win);
  createWindow();
  app.on('activate', () => { if (!win) createWindow(); });
});
/* Closing the window closes the app, so the next person to open it must sign in. */
app.on('window-all-closed', () => app.quit());
