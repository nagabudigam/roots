/* Roots: what the Mac app does for the page.
   1. Keeps your records in a file on this Mac.
   2. Talks to a language model running on this Mac (Ollama or LM Studio), and to nothing else. */
const { app, ipcMain, shell, systemPreferences } = require('electron');
const fs = require('node:fs');
const path = require('node:path');

const KEEP = 30; // daily copies kept

function dir() { const d = path.join(app.getPath('userData'), 'Roots data'); fs.mkdirSync(path.join(d, 'daily'), { recursive: true, mode: 0o700 }); try { fs.chmodSync(d, 0o700); fs.chmodSync(path.join(d, 'daily'), 0o700); } catch (e) {} return d; }
const FILE = () => path.join(dir(), 'roots.json');

function writeAtomic(file, text) {
  const tmp = file + '.tmp';
  fs.writeFileSync(tmp, text, { encoding: 'utf8', mode: 0o600 });
  fs.renameSync(tmp, file);
}

function setupData() {
  ipcMain.on('data:load', e => { try { e.returnValue = fs.readFileSync(FILE(), 'utf8'); } catch (err) { e.returnValue = null; } });
  ipcMain.handle('data:save', (_e, text) => {
    if (typeof text !== 'string' || !text || text.length > 50e6) return { ok: false };
    writeAtomic(FILE(), text);
    const d = new Date(), p = n => String(n).padStart(2, '0');
    const daily = path.join(dir(), 'daily');
    writeAtomic(path.join(daily, `roots-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}.json`), text);
    const names = fs.readdirSync(daily).filter(n => /^roots-\d{4}-\d\d-\d\d\.json$/.test(n)).sort();
    while (names.length > KEEP) fs.rmSync(path.join(daily, names.shift()), { force: true });
    return { ok: true, at: Date.now(), copies: names.length };
  });
  ipcMain.handle('data:erase', () => { fs.rmSync(dir(), { recursive: true, force: true }); return { ok: true }; });
  ipcMain.handle('data:info', () => {
    let at = 0, copies = 0;
    try { at = fs.statSync(FILE()).mtimeMs; } catch (e) {}
    try { copies = fs.readdirSync(path.join(dir(), 'daily')).filter(n => n.endsWith('.json')).length; } catch (e) {}
    return { path: FILE(), at, copies };
  });
  /* Copies saved before sign-in was turned on are not locked. The page offers to remove them. */
  const plain = () => { const d = path.join(dir(), 'daily'); return fs.readdirSync(d).filter(n => n.endsWith('.json')).filter(n => { try { return !/"enc"\s*:/.test(fs.readFileSync(path.join(d, n), 'utf8').slice(0, 4000)); } catch (e) { return false; } }).map(n => path.join(d, n)); };
  ipcMain.handle('data:plain', () => plain().length);
  ipcMain.handle('data:dropPlain', () => { const f = plain(); for (const x of f) fs.rmSync(x, { force: true }); return f.length; });
  ipcMain.handle('data:reveal', () => { try { fs.accessSync(FILE()); shell.showItemInFolder(FILE()); } catch (e) { shell.openPath(dir()); } });
}

/* ---------- local language model ---------- */
const SERVERS = [
  { provider: 'ollama', base: 'http://127.0.0.1:11434', name: 'Ollama' },
  { provider: 'openai', base: 'http://127.0.0.1:1234', name: 'LM Studio' }
];
const serverOf = p => SERVERS.find(s => s.provider === p);
async function getJSON(url, ms = 1500) {
  const r = await fetch(url, { signal: AbortSignal.timeout(ms) });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return r.json();
}
async function status() {
  for (const s of SERVERS) {
    try {
      const j = await getJSON(s.base + (s.provider === 'ollama' ? '/api/tags' : '/v1/models'));
      const models = s.provider === 'ollama' ? (j.models || []).map(m => ({ id: m.name, size: m.size || 0 })) : (j.data || []).map(m => ({ id: m.id, size: 0 }));
      if (s.provider === 'ollama') await Promise.all(models.map(async m => { // which models can hear (speech to text)
        if (!caps.has(m.id)) try {
          const r = await fetch(s.base + '/api/show', { method: 'POST', body: JSON.stringify({ model: m.id }), signal: AbortSignal.timeout(3000) });
          caps.set(m.id, ((await r.json()).capabilities || []));
        } catch (e) { caps.set(m.id, []); }
        m.audio = caps.get(m.id).includes('audio');
      }));
      return { running: true, provider: s.provider, name: s.name, mem: require('node:os').totalmem(), whisper: await whisperUp(), models: models.filter(m => !/embed/i.test(m.id)) };
    } catch (e) { /* try the next one */ }
  }
  return { running: false, installed: fs.existsSync('/Applications/Ollama.app') ? 'Ollama' : fs.existsSync('/Applications/LM Studio.app') ? 'LM Studio' : '' };
}

const caps = new Map();
/* Optional: a whisper.cpp server on this Mac (whisper-server --port 8178) is used for speech when it is running. */
const WHISPER = 'http://127.0.0.1:8178';
async function whisperUp() { try { const r = await fetch(WHISPER + '/', { signal: AbortSignal.timeout(500) }); return r.status < 500; } catch (e) { return false; } }
async function whisper(b64) {
  try {
    const fd = new FormData();
    fd.append('file', new Blob([Buffer.from(b64, 'base64')], { type: 'audio/wav' }), 'q.wav');
    fd.append('response_format', 'json'); fd.append('language', 'en'); fd.append('temperature', '0');
    fd.append('prompt', 'Family money in Indian English: SIP, EMI, PPF, EPF, NPS, FD, lakh, crore, rupees, net worth.');
    const r = await fetch(WHISPER + '/inference', { method: 'POST', body: fd, signal: AbortSignal.timeout(60000) });
    const j = await r.json(); return { text: String(j.text || '').trim() };
  } catch (e) { return { error: 'The Whisper server on this Mac did not answer.' }; }
}
const running = new Map();

/* Speech to text: the recording goes to a model on this Mac that can hear, and only there. */
async function transcribe(b64, model) {
  if (typeof b64 !== 'string' || b64.length > 8e6) return { error: 'That recording is too long. Keep it under 45 seconds.' };
  if (model === 'whisper') return whisper(b64);
  const s = serverOf('ollama');
  const body = { model: String(model), stream: false, think: false, options: { temperature: 0 }, messages: [{ role: 'user',
    content: 'Transcribe this audio exactly. The speaker is from India, asking about their family money in Indian English, sometimes with Hindi words. Words they often use: SIP, EMI, PPF, EPF, NPS, FD, mutual fund, index fund, term plan, health cover, net worth, corpus, lakh, crore, rupees. Write numbers as digits and keep lakh and crore as words (for example 2.5 lakh, 3 crore). Reply with only the words spoken, nothing else. If nobody speaks, reply with nothing.',
    images: [b64] }] };
  try {
    const r = await fetch(s.base + '/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(90000) });
    if (!r.ok) return { error: `Ollama said: ${(await r.text()).slice(0, 200)}` };
    const text = (((await r.json()).message || {}).content || '').replace(/<think>[\s\S]*?<\/think>/g, '').trim().replace(/^["“]|["”]$/g, '');
    return { text };
  } catch (e) { return { error: e.cause && e.cause.code === 'ECONNREFUSED' ? 'Ollama stopped running.' : e.message }; }
}
async function chat(send, { id, provider, model, messages, format, ctx, temp }) {
  const s = serverOf(provider); if (!s) return send({ id, error: 'No model app found on this Mac.', done: true });
  const ctl = new AbortController(); running.set(id, ctl);
  const post = body => fetch(s.base + (provider === 'ollama' ? '/api/chat' : '/v1/chat/completions'), {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: ctl.signal
  });
  try {
    let r;
    if (provider === 'ollama') {
      /* v5: policy files. Reading a policy asks for strict JSON (format = a JSON schema), a longer context and no randomness. */
      const options = { temperature: temp >= 0 && temp <= 1 ? temp : 0.3, num_ctx: ctx >= 4096 && ctx <= 65536 ? ctx : 16384 }, fmt = format && typeof format === 'object' ? { format } : {};
      r = await post({ model, messages, stream: true, think: false, options, ...fmt });
      if (!r.ok && r.status === 400) r = await post({ model, messages, stream: true, options, ...fmt }); // models that cannot switch thinking off
    } else r = await post({ model, messages, stream: true, temperature: temp >= 0 && temp <= 1 ? temp : 0.3, ...(format && typeof format === 'object' ? { response_format: { type: 'json_schema', json_schema: { name: 'policy', schema: format } } } : {}) });
    if (!r.ok) throw new Error(`${s.name} said: ${(await r.text()).slice(0, 300) || r.status}`);
    const dec = new TextDecoder(); let buf = '';
    for await (const part of r.body) {
      buf += dec.decode(part, { stream: true });
      let nl;
      while ((nl = buf.indexOf('\n')) >= 0) {
        let line = buf.slice(0, nl).trim(); buf = buf.slice(nl + 1);
        if (!line) continue;
        if (provider === 'openai') { if (!line.startsWith('data:')) continue; line = line.slice(5).trim(); if (line === '[DONE]') continue; }
        let j; try { j = JSON.parse(line); } catch (e) { continue; }
        const text = provider === 'ollama' ? (j.message && j.message.content) || '' : ((j.choices || [])[0] || {}).delta?.content || '';
        if (text) send({ id, text });
        if (j.error) throw new Error(String(j.error.message || j.error));
      }
    }
    send({ id, done: true });
  } catch (e) {
    send({ id, done: true, error: e.name === 'AbortError' ? '' : (e.cause && e.cause.code === 'ECONNREFUSED' ? `${s.name} stopped running.` : e.message) });
  } finally { running.delete(id); }
}

function setupAI() {
  ipcMain.handle('ai:status', () => status());
  ipcMain.handle('ai:open', async () => {
    for (const a of ['/Applications/Ollama.app', '/Applications/LM Studio.app']) if (fs.existsSync(a)) { await shell.openPath(a); return true; }
    return false;
  });
  ipcMain.on('ai:chat', (e, m) => { const wc = e.sender; chat(x => { if (!wc.isDestroyed()) wc.send('ai:chunk', x); }, m); });
  ipcMain.on('ai:stop', (_e, id) => { const c = running.get(id); if (c) c.abort(); });
  ipcMain.handle('ai:transcribe', (_e, b64, model) => transcribe(b64, model));
  ipcMain.handle('mic:ask', async () => process.platform !== 'darwin' || systemPreferences.getMediaAccessStatus('microphone') === 'granted' || systemPreferences.askForMediaAccess('microphone'));
}

module.exports = { setup() { setupData(); setupAI(); } };
