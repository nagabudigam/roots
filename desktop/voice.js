'use strict';
// Offline text-to-speech for the Roots desktop app (Electron main process).
// Nothing here talks to the internet: the only network calls go to
// 127.0.0.1 (Ollama, LM Studio); everything else is macOS `say`.
//
// Engines, in order of preference (override with opts.engine):
//   'ollama'   - a local speech model (capability "speech", e.g. phonon) via
//                POST http://127.0.0.1:11434/v1/audio/speech (Ollama >= 0.40.9)
//   'lmstudio' - POST http://127.0.0.1:1234/v1/audio/speech, if a server is up
//   'say'      - macOS built-in voices, always available offline

const { execFile } = require('child_process');
const fs = require('fs/promises');
const os = require('os');
const path = require('path');

const OLLAMA = 'http://127.0.0.1:11434';
const LMSTUDIO = 'http://127.0.0.1:1234';
const OLLAMA_MAX_CHARS = 4096; // per-request input cap for Ollama speech
const PROBE_MS = 800;
const CACHE_MS = 60_000;

// ---------- text normalisation ----------

const UNIT = {
  cr: 'crore', crore: 'crore', crores: 'crore',
  l: 'lakh', lac: 'lakh', lakh: 'lakh', lakhs: 'lakh', lacs: 'lakh',
  k: 'thousand',
};

function normalise(text) {
  let t = String(text == null ? '' : text).replace(/\r\n?/g, '\n');
  // drop a trailing "GO: xyz" line (app navigation hint, not for speech)
  t = t.replace(/\n?[ \t]*GO:[^\n]*\s*$/i, '');
  // markdown: code fences, links, emphasis, headings, bullets, backticks
  t = t.replace(/```[^\n]*\n?/g, '')
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/^[ \t]*#{1,6}[ \t]*/gm, '')
    .replace(/^[ \t]*[-*+][ \t]+/gm, '')
    .replace(/^[ \t]*>[ \t]?/gm, '')
    .replace(/^[ \t]*\d+[.)][ \t]+/gm, '')
    .replace(/^[ \t]*\|?[ \t:-]*-{3,}[ \t|:-]*$\n?/gm, '')
    .replace(/^[ \t]*\|(.*?)\|?[ \t]*$/gm, (_, row) => row.split('|').map((c) => c.trim()).filter(Boolean).join(', ') + '.')
    .replace(/[ \t]*\|[ \t]*/g, ', ')
    .replace(/[*_`#~]+/g, (m) => (m === '_' ? ' ' : ''))
    .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}]/gu, '');
  // symbols voices read badly
  t = t.replace(/(\d)\s*[×x](?=[\s.,;:!?)]|$)/g, '$1 times')
    .replace(/\b(\d+(?:\.\d+)?)\s*[–—-]\s*(\d+(?:\.\d+)?)\b/g, '$1 to $2')
    .replace(/\s*(?:→|->|⇒)\s*/g, ' to ')
    .replace(/(^|\s)~\s?(?=\d|₹)/g, '$1about ')
    .replace(/≈\s?/g, 'about ')
    .replace(/\s+&\s+/g, ' and ')
    .replace(/\bvs\.?(?=\s)/gi, 'versus')
    .replace(/\be\.g\.,?/gi, 'for example').replace(/\bi\.e\.,?/gi, 'that is')
    .replace(/\bapprox\.?(?=\s)/gi, 'about')
    .replace(/\byrs?\b/g, 'years').replace(/\bmos\b/g, 'months')
    .replace(/[“”]/g, '"').replace(/[‘’]/g, "'");
  // money: ₹1.7 Cr / Rs. 8 L / INR 40,000 / ₹ 2.5 lakh / ₹50k / ₹1,70,00,000
  t = t.replace(
    /(?:₹|\bRs\.?|\bINR)\s*(-?\d[\d,]*(?:\.\d+)?)(?:\s*(crores?|cr|lakhs?|lacs?|lac|l|k)\b(\.?))?/gi,
    (_, num, unit, dot, off, str) => {
      const w = unit ? `${num} ${UNIT[unit.toLowerCase()]}` : indianWords(num);
      // "Cr." mid-sentence is an abbreviation; before a capital/end it ends the sentence
      const keep = dot && !/^\s+[a-z]/.test(str.slice(off + _.length));
      return `${w} rupees${keep ? '.' : ''}`;
    }
  );
  // bare big numbers with Indian grouping (12,50,000) and "8 L"/"1.7 Cr" without ₹
  t = t.replace(/\b\d{1,2}(?:,\d\d)+,\d{3}\b/g, (n) => indianWords(n));
  t = t.replace(/\b(\d{1,3}),000\b(?!\.\d)/g, '$1 thousand');
  t = t.replace(/\b(\d+(?:\.\d+)?)\s*(Cr|L)\b(?:\.(?=\s+[a-z]))?/g, (_, n, u) => `${n} ${UNIT[u.toLowerCase()]}`);
  // Indian finance acronyms: spell out so voices don't say "emmy" / "sip"
  t = t.replace(/\bEMIs\b/g, "E M I's").replace(/\bEMI\b/g, 'E M I')
    .replace(/\bSIPs\b/g, "S I P's").replace(/\bSIP\b/g, 'S I P')
    .replace(/\b(PPF|EPF|NPS|ELSS|HUF|PAN|KYC|NRI|FD|RD|ULIP)\b/g, (a) => a.split('').join(' '))
    .replace(/\bp\.a\.(?=\s|$)/gi, 'per year')
    .replace(/\/\s?(?:mo|month)\b/gi, ' a month').replace(/\/\s?(?:yr|year)\b/gi, ' a year');
  if (isMostlyDevanagari(t)) {
    t = t.replace(/\b(crore|lakh|thousand) rupees\b/g, (_, u) => ({ crore: 'करोड़', lakh: 'लाख', thousand: 'हज़ार' }[u] + ' रुपये'))
      .replace(/\brupees\b/g, 'रुपये').replace(/\bcrore\b/g, 'करोड़').replace(/\blakh\b/g, 'लाख');
  }
  // whitespace tidy: keep paragraph breaks as sentence pauses
  t = t.replace(/[ \t]+/g, ' ').replace(/\n{2,}/g, '.\n').replace(/\.{2,}\n/g, '.\n');
  // a line with no closing punctuation (heading, bullet) still gets a pause
  t = t.replace(/\s+\n/g, '\n').replace(/([^.!?:;,\n])\n/g, '$1.\n');
  return t.trim();
}

// "1,70,00,000" -> "1.7 crore", "12,50,000" -> "12.5 lakh", "40,000" stays.
function indianWords(num) {
  const n = Number(String(num).replace(/,/g, ''));
  if (!Number.isFinite(n)) return num;
  if (Math.abs(n) < 1e5) {
    // "42,000" -> "42 thousand"; "42,500" -> "42500" (voices read plain digits well)
    if (Math.abs(n) >= 1000 && n % 1000 === 0) return `${n / 1000} thousand`;
    return String(num).replace(/,/g, '');
  }
  const fmt = (x) => String(Math.round(x * 100) / 100);
  return Math.abs(n) >= 1e7 ? `${fmt(n / 1e7)} crore` : `${fmt(n / 1e5)} lakh`;
}

function isMostlyDevanagari(text) {
  const letters = String(text).match(/\p{L}/gu) || [];
  if (!letters.length) return false;
  const dev = letters.filter((c) => /[ऀ-ॿ]/.test(c)).length;
  return dev / letters.length > 0.5;
}

// ---------- helpers ----------

function run(cmd, args, timeout = 60_000) {
  return new Promise((resolve, reject) => {
    execFile(cmd, args, { timeout, maxBuffer: 8 * 1024 * 1024 }, (err, stdout, stderr) => {
      if (err) { err.stderr = String(stderr || ''); return reject(err); }
      resolve(String(stdout));
    });
  });
}

async function localFetch(url, init = {}, ms = PROBE_MS) {
  const u = new URL(url);
  if (u.hostname !== '127.0.0.1' && u.hostname !== 'localhost') throw new Error('refusing non-local URL');
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), ms);
  try { return await fetch(url, { ...init, signal: ctl.signal }); }
  finally { clearTimeout(timer); }
}

function verGte(a, b) {
  const pa = String(a).split(/[.-]/).map((x) => parseInt(x, 10) || 0);
  const pb = String(b).split(/[.-]/).map((x) => parseInt(x, 10) || 0);
  for (let i = 0; i < 3; i++) { if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) > (pb[i] || 0); }
  return true;
}

// Ollama streams WAV with max-value size fields; patch them so every player
// (and afinfo) reads the real length.
function fixWav(buf) {
  if (buf.length < 44 || buf.toString('ascii', 0, 4) !== 'RIFF') return buf;
  buf.writeUInt32LE(buf.length - 8, 4);
  let off = 12;
  while (off + 8 <= buf.length) {
    const id = buf.toString('ascii', off, off + 4);
    if (id === 'data') { buf.writeUInt32LE(buf.length - off - 8, off + 4); break; }
    off += 8 + buf.readUInt32LE(off + 4);
  }
  return buf;
}

function wavFromPcm(pcm, rate = 24000) {
  const h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVE', 8);
  h.write('fmt ', 12); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22);
  h.writeUInt32LE(rate, 24); h.writeUInt32LE(rate * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34);
  h.write('data', 36); h.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([h, pcm]);
}

function chunkText(text, max) {
  if (text.length <= max) return [text];
  const out = []; let cur = '';
  for (const s of text.split(/(?<=[.!?।\n])\s+/)) {
    if ((cur + ' ' + s).length > max && cur) { out.push(cur); cur = ''; }
    cur = cur ? cur + ' ' + s : s;
    while (cur.length > max) { out.push(cur.slice(0, max)); cur = cur.slice(max); }
  }
  if (cur) out.push(cur);
  return out;
}

// ---------- engine: Ollama ----------

let ollamaCache = { at: 0, val: null };

async function ollamaModels() {
  if (ollamaCache.val && Date.now() - ollamaCache.at < CACHE_MS) return ollamaCache.val;
  let val = [];
  try {
    const v = await (await localFetch(`${OLLAMA}/api/version`)).json();
    if (verGte(v.version, '0.40.9')) {
      const tags = await (await localFetch(`${OLLAMA}/api/tags`)).json();
      for (const m of tags.models || []) {
        let caps = m.capabilities;
        let voices = [];
        const looksTts = /phonon|tts|speech/i.test(m.name);
        if (!caps || caps.includes('speech') || looksTts) {
          try {
            const r = await localFetch(`${OLLAMA}/api/show`, {
              method: 'POST', headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ model: m.name }),
            }, 3000);
            const show = await r.json();
            caps = show.capabilities || caps || [];
            voices = Array.isArray(show.voices) ? show.voices.map((x) => (typeof x === 'string' ? x : x.name)).filter(Boolean) : [];
          } catch { /* ignore */ }
        }
        if ((caps || []).includes('speech')) val.push({ model: m.name, voices });
      }
    }
  } catch { val = []; }
  ollamaCache = { at: Date.now(), val };
  return val;
}

async function speakOllama(text, opts) {
  const models = await ollamaModels();
  if (!models.length) throw new Error('no Ollama speech model installed (needs Ollama >= 0.40.9 and e.g. `ollama pull phonon`)');
  const m = (opts.model && models.find((x) => x.model === opts.model)) || models[0];
  let voice = opts.voice;
  if (voice && m.voices.length && !m.voices.some((v) => v.toLowerCase() === String(voice).toLowerCase())) voice = undefined;
  const parts = [];
  for (const chunk of chunkText(text, OLLAMA_MAX_CHARS)) {
    const body = { model: m.model, input: chunk, response_format: 'pcm' };
    if (voice) body.voice = voice;
    const r = await localFetch(`${OLLAMA}/v1/audio/speech`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    }, 120_000);
    if (!r.ok) throw new Error(`Ollama speech ${r.status}: ${(await r.text()).slice(0, 200)}`);
    parts.push(Buffer.from(await r.arrayBuffer()));
  }
  return { audio: wavFromPcm(Buffer.concat(parts), 24000), mime: 'audio/wav', engine: 'ollama', voice: voice || 'default', model: m.model };
}

// ---------- engine: LM Studio (only if a server answers) ----------

async function lmstudioUp() {
  try { return (await localFetch(`${LMSTUDIO}/v1/models`, {}, 400)).ok; } catch { return false; }
}

async function speakLmStudio(text, opts) {
  if (!(await lmstudioUp())) throw new Error('LM Studio server not running');
  const r = await localFetch(`${LMSTUDIO}/v1/audio/speech`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: opts.model || 'tts', input: text, voice: opts.voice || 'default', response_format: 'wav' }),
  }, 120_000);
  const ct = r.headers.get('content-type') || '';
  if (!r.ok || !/audio|octet-stream/.test(ct)) throw new Error(`LM Studio speech unavailable (${r.status})`);
  return { audio: fixWav(Buffer.from(await r.arrayBuffer())), mime: 'audio/wav', engine: 'lmstudio', voice: opts.voice || 'default' };
}

// ---------- engine: macOS say ----------

let sayCache = { at: 0, val: null };
const SAY_RATE = 185; // words a minute; macOS default is ~175, a touch quicker sounds less laboured

// Voice quality: `say -v '?'` lists names only (a Premium voice shows up as a
// second line with the same name), so ask AVFoundation, which reports each
// voice's identifier and quality (1 compact, 2 enhanced, 3 premium). The
// identifier also says ".premium" / ".enhanced". `say -v <identifier>` works
// for those; compact voices must be passed by name.
const AV_JXA = 'ObjC.import("AVFAudio"); var vs=$.AVSpeechSynthesisVoice.speechVoices, o=[];'
  + 'for(var i=0;i<vs.count;i++){var v=vs.objectAtIndex(i); o.push([ObjC.unwrap(v.identifier),ObjC.unwrap(v.name),ObjC.unwrap(v.language),v.quality].join("\\t"))} o.join("\\n")';
const QUAL = { premium: 3, enhanced: 2, compact: 1 };
// Old MacinTalk novelty voices and Eloquence voices sound robotic: hidden from the picker.
const ROBOTIC = /^com\.apple\.(speech\.synthesis\.voice|eloquence)\./;

async function sayNames() {
  const out = await run('say', ['-v', '?'], 10_000);
  const list = [];
  for (const line of out.split('\n')) {
    const m = line.match(/^(.+?)\s+([a-z]{2,3}[_-][A-Za-z0-9]+)\s+#\s?(.*)$/);
    if (m) list.push({ name: m[1].trim(), lang: m[2].replace('-', '_'), sample: m[3] });
  }
  return list;
}

async function sayVoices() {
  if (sayCache.val && Date.now() - sayCache.at < CACHE_MS) return sayCache.val;
  if (process.platform !== 'darwin') return [];
  const names = await sayNames();
  const byShort = new Map(); // "Tara" -> "Tara (English (India))" as `say` knows it
  for (const n of names) { const k = n.name.replace(/\s*\(.*$/, '') + '|' + n.lang; if (!byShort.has(k)) byShort.set(k, n.name); }
  const best = new Map();
  try {
    const out = await run('osascript', ['-l', 'JavaScript', '-e', AV_JXA], 10_000);
    for (const line of out.split('\n')) {
      const [id, name, lang0, q] = line.split('\t');
      if (!id || !name || !lang0) continue;
      const lang = lang0.replace('-', '_');
      if (/\.siri\./.test(id) || ROBOTIC.test(id)) continue; // Siri voices can't be used by apps
      const quality = /\.premium\b/.test(id) || +q === 3 ? 'premium' : /\.enhanced\b/.test(id) || +q === 2 ? 'enhanced' : 'compact';
      const say = quality === 'compact' ? byShort.get(name + '|' + lang) : id;
      if (!say) continue;
      const v = { id: say, name, lang, quality, label: `${name}${quality === 'compact' ? '' : ` (${quality[0].toUpperCase()}${quality.slice(1)})`}` };
      const k = name + '|' + lang, prev = best.get(k);
      if (!prev || QUAL[quality] > QUAL[prev.quality]) best.set(k, v);
    }
  } catch { /* fall back to the plain `say` list */ }
  if (!best.size) {
    for (const n of names) {
      const short = n.name.replace(/\s*\(.*$/, ''), k = short + '|' + n.lang;
      if (!best.has(k)) best.set(k, { id: n.name, name: short, lang: n.lang, quality: 'compact', label: short });
    }
  }
  const list = [...best.values()].sort((a, b) => rankSay(b) - rankSay(a) || a.name.localeCompare(b.name));
  sayCache = { at: Date.now(), val: list };
  return list;
}

const LANG_RANK = { en_IN: 3, hi_IN: 2, en_GB: 1, en_US: 1 };
function rankSay(v) {
  // Indian English first, then quality, then Tara > Rishi > Aman (the en-IN voices on macOS)
  const nameRank = { Tara: 3, Rishi: 2, Aman: 1 }[v.name] || 0;
  return (LANG_RANK[v.lang] || 0) * 100 + (QUAL[v.quality] || 0) * 10 + nameRank;
}

async function pickSayVoice(text, wanted) {
  const list = await sayVoices();
  if (wanted) {
    const w = String(wanted).toLowerCase();
    const hit = list.find((v) => v.id.toLowerCase() === w) || list.find((v) => v.label.toLowerCase() === w)
      || list.find((v) => v.name.toLowerCase() === w || v.name.toLowerCase().startsWith(w + ' ('));
    if (hit) return hit.id; // `say` silently falls back on unknown names, so only pass real ones
  }
  const prefs = isMostlyDevanagari(text) ? ['hi_IN', 'en_IN'] : ['en_IN', 'en_GB', 'en_US'];
  for (const lang of prefs) {
    const c = list.filter((v) => v.lang === lang); // already best first
    if (c.length) return c[0].id;
  }
  return null; // system default voice
}

async function speakSay(text, opts) {
  if (process.platform !== 'darwin') throw new Error('`say` is macOS only');
  const voice = await pickSayVoice(text, opts.voice);
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'roots-voice-'));
  const file = path.join(dir, 'out.wav');
  try {
    const args = [];
    if (voice) args.push('-v', voice);
    // opts.rate: words a minute; opts.speed: 0.8-1.4 times the natural rate
    const rate = opts.rate || SAY_RATE * Math.min(1.6, Math.max(0.6, Number(opts.speed) || 1));
    args.push('-r', String(Math.round(rate)));
    args.push('-o', file, '--file-format=WAVE', '--data-format=LEI16@22050', '--', text);
    await run('say', args, 120_000);
    const audio = await fs.readFile(file);
    if (audio.length <= 44) throw new Error('say produced no audio');
    return { audio, mime: 'audio/wav', engine: 'say', voice: voice || 'system default' };
  } finally {
    fs.rm(dir, { recursive: true, force: true }).catch(() => {});
  }
}

// ---------- public API ----------

const ENGINES = { ollama: speakOllama, lmstudio: speakLmStudio, say: speakSay };

// Returns { audio: Buffer, mime, engine, voice, ms } or throws.
async function speak(text, opts = {}) {
  const t0 = Date.now();
  const clean = opts.raw ? String(text || '') : normalise(text);
  if (!clean) throw new Error('nothing to say');
  const order = opts.engine ? [opts.engine] : ['ollama', 'lmstudio', 'say'];
  const errors = [];
  for (const name of order) {
    const fn = ENGINES[name];
    if (!fn) { errors.push(`${name}: unknown engine`); continue; }
    // In auto mode, only hand the voice to the engine it belongs to.
    const o = { ...opts };
    if (!opts.engine && opts.voiceEngine && opts.voiceEngine !== name) delete o.voice;
    try {
      const r = await fn(clean, o);
      return { ...r, text: clean, ms: Date.now() - t0 };
    } catch (e) { errors.push(`${name}: ${e.message}`); }
  }
  throw new Error(`no TTS engine worked - ${errors.join('; ')}`);
}

// Usable voices across engines: [{ engine, id, name, lang, model?, recommended? }]
async function voices() {
  const out = [];
  for (const m of await ollamaModels()) {
    const vs = m.voices.length ? m.voices : ['default'];
    for (const v of vs) out.push({ engine: 'ollama', id: v, name: `${v} (${m.model})`, model: m.model, lang: '' });
  }
  if (await lmstudioUp()) out.push({ engine: 'lmstudio', id: 'default', name: 'LM Studio default', lang: '' });
  try {
    const list = await sayVoices();
    const en = await pickSayVoice('a', null);
    const hi = await pickSayVoice('क', null);
    for (const v of list) {
      if (!/^(en|hi)_/.test(v.lang)) continue; // app speaks English / Hindi
      out.push({ engine: 'say', id: v.id, name: v.label, short: v.name, lang: v.lang, quality: v.quality, recommended: v.id === en || v.id === hi || undefined });
    }
  } catch { /* not macOS */ }
  return out;
}

function setup(ipcMain) {
  ipcMain.handle('voice:list', async () => {
    try { return { voices: await voices() }; } catch (e) { return { error: e.message }; }
  });
  // "Get a better voice…": System Settings › Accessibility › Spoken Content (a local OS URL)
  ipcMain.handle('voice:better', async () => {
    try { await require('electron').shell.openExternal('x-apple.systempreferences:com.apple.preference.universalaccess?SpokenContent'); return { ok: true }; }
    catch (e) { return { error: e.message }; }
  });
  ipcMain.handle('voice:speak', async (_e, text, opts) => {
    try {
      const r = await speak(text, opts || {});
      return { audio: r.audio.toString('base64'), mime: r.mime, engine: r.engine, voice: r.voice, ms: r.ms };
    } catch (e) { return { error: e.message }; }
  });
}

module.exports = { speak, voices, setup, normalise, sayVoices, pickSayVoice, SAY_RATE };
