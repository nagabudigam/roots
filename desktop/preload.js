/* Roots: the bridge between the page and the Mac app.
   The page gets a small, fixed set of calls (window.rootsHost). It cannot reach Node, the disk or the network by itself. */
const { contextBridge, ipcRenderer } = require('electron');

const listeners = new Map();
ipcRenderer.on('ai:chunk', (_e, m) => { const f = listeners.get(m.id); if (f) { f(m); if (m.done) listeners.delete(m.id); } });

/* v5: shell. Lets the page style itself for the hidden title bar (traffic lights over the sidebar). */
const macClass = () => document.documentElement.classList.add('mac-app');
if (document.documentElement) macClass();
document.addEventListener('DOMContentLoaded', macClass, { once: true });

contextBridge.exposeInMainWorld('rootsHost', {
  mac: true,
  /* Automatic locking is on in release builds only (privacy.js); builds for this Mac stay open once unlocked. */
  autoLock: !process.argv.includes('--roots-no-autolock'),
  theme: { get: () => ipcRenderer.invoke('theme:get'), set: t => ipcRenderer.invoke('theme:set', String(t)) },
  /* v5: report. The Family Report as a PDF (made on this Mac, saved where you choose), and Show in Finder. */
  /* p3-handoffs: other printed papers (a brief, the family pack) may give their own footer line and file name. */
  report: { pdf: (html, o) => ipcRenderer.invoke('report:pdf', String(html), o && typeof o === 'object' ? { foot: String(o.foot || '').slice(0, 160), name: String(o.name || '').slice(0, 120) } : null), reveal: () => ipcRenderer.invoke('report:reveal') },
  /* p3-handoffs: a read-only copy, already locked in the page with the family's password: save it, share it, show it in Finder. */
  copy: { save: (html, name, share) => ipcRenderer.invoke('copy:save', String(html), String(name || ''), !!share), share: () => ipcRenderer.invoke('copy:share'), reveal: () => ipcRenderer.invoke('copy:reveal') },
  /* v5: shell. Menu bar and Dock commands, the family names for View › person, and reminders (dates only, no amounts). */
  onCommand: f => ipcRenderer.on('host:cmd', (_e, c) => f(String(c))),
  setMenuPeople: names => ipcRenderer.send('menu:people', Array.isArray(names) ? names.map(String) : []),
  setReminders: list => ipcRenderer.send('remind:set', JSON.parse(JSON.stringify(Array.isArray(list) ? list : []))),
  /* Your records, kept as one file in the app's folder (Application Support), with a copy for each day. */
  load: () => ipcRenderer.sendSync('data:load'),
  save: text => ipcRenderer.invoke('data:save', String(text)),
  erase: () => ipcRenderer.invoke('data:erase'),
  info: () => ipcRenderer.invoke('data:info'),
  reveal: () => ipcRenderer.invoke('data:reveal'),
  plainCopies: () => ipcRenderer.invoke('data:plain'),
  dropPlainCopies: () => ipcRenderer.invoke('data:dropPlain'),
  /* Touch ID. The data key is kept in the Mac's keychain and given back only after a fingerprint. */
  bio: {
    status: () => ipcRenderer.invoke('bio:status'),
    enroll: (who, keyB64) => ipcRenderer.invoke('bio:enroll', String(who), String(keyB64)),
    unlock: who => ipcRenderer.invoke('bio:unlock', String(who)),
    passOk: who => ipcRenderer.invoke('bio:passOk', String(who)),
    remove: who => ipcRenderer.invoke('bio:remove', String(who))
  },
  /* Called when the screen locks or the Mac sleeps, so the page can lock itself. */
  onLock: f => ipcRenderer.on('host:lock', (_e, why) => f(String(why))),
  onTick: f => ipcRenderer.on('host:tick', (_e, idle) => f(Number(idle) || 0)),
  /* A language model running on this Mac (Ollama or LM Studio). Only this Mac is ever contacted. */
  ai: {
    status: () => ipcRenderer.invoke('ai:status'),
    openApp: () => ipcRenderer.invoke('ai:open'),
    chat: (opts, onChunk) => {
      const id = Math.random().toString(36).slice(2);
      listeners.set(id, onChunk);
      ipcRenderer.send('ai:chat', { id, model: String(opts.model || ''), provider: String(opts.provider || ''), messages: JSON.parse(JSON.stringify(opts.messages || [])),
        ...(opts.format && typeof opts.format === 'object' ? { format: JSON.parse(JSON.stringify(opts.format)) } : {}), ...(opts.ctx ? { ctx: Number(opts.ctx) || 0 } : {}), ...(opts.temp != null ? { temp: Number(opts.temp) } : {}) });
      return id;
    },
    stop: id => ipcRenderer.send('ai:stop', String(id)),
    transcribe: (wavBase64, model) => ipcRenderer.invoke('ai:transcribe', String(wavBase64), String(model))
  },
  /* v5: policy files. Encrypted policy PDFs on this Mac; view in a locked window; save a copy where you choose. */
  docs: {
    put: (id, text) => ipcRenderer.invoke('docs:put', String(id), String(text)),
    get: id => ipcRenderer.invoke('docs:get', String(id)),
    del: id => ipcRenderer.invoke('docs:del', String(id)),
    list: () => ipcRenderer.invoke('docs:list'),
    view: (b64, name, page) => ipcRenderer.invoke('docs:view', String(b64), String(name || ''), Math.max(0, Math.min(9999, parseInt(page, 10) || 0))),
    save: (b64, name) => ipcRenderer.invoke('docs:save', String(b64), String(name || '')),
    reveal: () => ipcRenderer.invoke('docs:reveal')
  },
  /* The microphone, only while you are speaking a question. */
  mic: { ask: () => ipcRenderer.invoke('mic:ask') },
  /* Read text aloud on this Mac. */
  voice: { list: () => ipcRenderer.invoke('voice:list'), speak: (text, opts) => ipcRenderer.invoke('voice:speak', String(text), JSON.parse(JSON.stringify(opts || {}))), better: () => ipcRenderer.invoke('voice:better') }
});
