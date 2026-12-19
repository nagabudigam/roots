# Roots: high-level design

This document describes what Roots is made of and how the parts work together. For field-by-field and
function-by-function detail, see [LLD.md](LLD.md).

## 1. Goals

1. **One family record.** Everything a family owns, owes and is covered for, in one place, with Indian products
   (PF, PPF, NPS, SSY, chit funds, gold, FDs) and Indian number formats (lakh, crore).
2. **Useful numbers, not just a list.** Net worth, a growth path, retirement and goal needs, FIRE numbers, a check-up
   of the essentials, and an investment-mix rule of thumb.
3. **A handover document.** The Family file tells the family where everything is and what to do if one of you dies.
4. **Private by construction.** The data never leaves the Mac. Nothing in the design depends on a server.
5. **A real Mac app.** Menus, shortcuts, Touch ID, notifications, Dark Mode, Dock menu, PDF export.
6. **Plain English.** Every label and message is written for a family member who has never used a finance app.

## 2. Non-goals

| Non-goal | Why |
|---|---|
| A server, sync service or cloud account | The privacy promise. Sharing is done by passing an (encrypted) backup file. |
| Reaching the internet from the app window | Blocked in the main process; see §6. |
| Linking to banks, brokers or account aggregators | Would need credentials and a server. Statements are imported from files instead. |
| Windows, Linux, iOS, Android | Mac only for now. The web code still has browser and Capacitor paths (see §8), but they are not supported targets. |
| Cloud AI | Ask Roots talks only to a model on `127.0.0.1`. |
| Personalised financial advice | The app gives rules of thumb and says so. |

## 3. Context

```mermaid
flowchart LR
  user([Family member]) -- keyboard, mouse,<br/>Touch ID, voice --> roots[Roots.app]
  roots -- read/write --> disk[(~/Library/Application Support/<br/>Family Net Worth/)]
  roots -- data key, after Touch ID --> keychain[(macOS Keychain<br/>via safeStorage)]
  roots -- http://127.0.0.1:11434 / :1234 --> llm[Ollama or LM Studio<br/>on this Mac]
  roots -. optional .-> whisper[whisper.cpp server<br/>127.0.0.1:8178]
  roots -- say --> tts[macOS speech]
  roots -- Notification --> nc[Notification Center]
  roots -- save dialog --> files[(Files you choose:<br/>backup .json, .xlsx, .pdf)]
  roots -. links the user clicks .-> browser[Default web browser]
  internet((Internet)) -. blocked for the app window .-x roots
```

The only things outside the Mac are links the user clicks (opened in the default browser by `shell.openExternal`)
and files the user chooses to save or share.

## 4. Components

```mermaid
flowchart TB
  subgraph Renderer["Renderer: www/index.html (sandboxed, contextIsolation)"]
    ui[Views: Home, My money, Plan,<br/>Check-up, Family file, Backup]
    calc[Calculation engine<br/>totals, simulate, monteCarlo,<br/>needs, fire, healthChecks]
    crypto[Sign-in and encryption<br/>WebCrypto AES-GCM, PBKDF2]
    imp[Statement import<br/>CSV + xlsx reader]
    xls[Excel writer]
    rpt[Report HTML builder]
    ask[Ask Roots panel<br/>prompt, streaming, voice]
    pal[⌘K palette, menu commands]
  end
  pre[preload.js<br/>window.rootsHost]
  subgraph Main["Main process: desktop/*.js"]
    mainjs[main.js<br/>window, app://, network block,<br/>menus, Dock, theme]
    host[host.js<br/>data files, LLM client]
    lock[lock.js<br/>Touch ID, auto-lock tick]
    voice[voice.js<br/>read-aloud]
    remind[remind.js<br/>notifications]
    report[report.js<br/>printToPDF]
  end
  subgraph Mac["macOS services"]
    kc[Keychain / safeStorage]
    tid[Touch ID]
    say[say]
    notif[Notifications]
    pm[powerMonitor:<br/>lock-screen, suspend, idle]
  end
  llm[Ollama / LM Studio<br/>127.0.0.1]
  Renderer <--> pre <--> Main
  host --> llm
  voice --> llm
  voice --> say
  lock --> kc
  lock --> tid
  lock --> pm
  remind --> notif
```

### 4.1 Renderer (`www/index.html`)

A single HTML file of about 5,350 lines: about 1,500 lines of CSS, then one `<script>` with the whole app. No
framework, no build step, no runtime dependencies. It is the same file that runs in a browser during development.

- **State** is one plain object, `state`, held in memory and saved as JSON.
- **Rendering** is string templates: `render()` rebuilds the page from `state` on each change.
- **Events** are delegated: one `click` listener and one `change` listener on `document` read `data-*` attributes.
- **Calculations** are pure functions over `state` (`totals`, `simulate`, `needs`, `healthChecks` and others).
- **Encryption** uses the browser's WebCrypto (`crypto.subtle`).

### 4.2 Preload bridge (`desktop/preload.js`)

Exposes one object, `window.rootsHost`, through `contextBridge`. The page cannot reach Node, the disk or the network
any other way. Every argument is coerced to a string, number or plain JSON before it crosses.

### 4.3 Main process (`desktop/`)

| Module | Responsibility |
|---|---|
| `main.js` | One window; `app://family/` file protocol; blocks all page requests except the app's own files; permission handler (microphone audio and the folder picker only); menus, Dock menu; theme; single-instance lock; quits when the window closes. |
| `host.js` | Saves and loads the record (`roots.json`) with 30 daily copies; erase; finds and talks to Ollama or LM Studio; speech to text. |
| `lock.js` | Touch ID enrolment and unlock using `safeStorage` + `systemPreferences.promptTouchID`; tells the page to lock on screen lock or sleep; sends an idle tick every 15 s. |
| `voice.js` | Text to speech: a local speech model (Ollama or LM Studio) if one answers, else macOS `say`. Text clean-up for Indian amounts and acronyms. |
| `remind.js` | Shows macOS notifications 7, 3 and 1 days before, and on, each due date the page sends; Dock badge. |
| `report.js` | Prints the report HTML to an A4 PDF in a hidden, script-free window; save dialog. |

### 4.4 Local language model

Ollama (`127.0.0.1:11434`) or LM Studio (`127.0.0.1:1234`, OpenAI-compatible API), installed and run by the user.
Roots never downloads models itself. An optional whisper.cpp server on port 8178 is used for speech when it is running.

### 4.5 macOS services

| Service | Used for | Electron API |
|---|---|---|
| Keychain | Holding the data key for Touch ID | `safeStorage` |
| Touch ID | Gate before the key is released | `systemPreferences.promptTouchID` |
| Screen lock, sleep, idle | Auto-lock | `powerMonitor` |
| Speech | Read-aloud | `say` command via `child_process.execFile` |
| Notification Center | Reminders | `Notification` |
| Appearance | Light, Dark, System | `nativeTheme.themeSource` |
| Microphone | Spoken questions | `systemPreferences.askForMediaAccess`, `getUserMedia` |
| Screen capture | Keep the window out of screenshots and sharing | `BrowserWindow.setContentProtection(true)` |

### 4.6 Feature blocks (build plan 3)

Work after 1.2.3 is added as marked blocks inside `www/index.html` (`/* p3-<name> … */`, and `/* p4-<name> … */`
for Wave 4). Most blocks have a CSS part and a JS part; a few have only one (`p3-w0` and `p3-lead`
have no CSS, `p3-lead-ui` has no JS). Each adds to the app by wrapping existing functions, and keeps its new fields
optional so any older record still opens. The blocks, their owner functions and their state fields are
listed in [LLD.md](LLD.md) §19; `AGENTS.md` lists the markers.

```mermaid
flowchart LR
  w0["p3-w0: shared owners<br/>potPlan · retirePool · mixNow<br/>retOf · rule · simulate"] --> pages[Pages: Goals, Your plan,<br/>Our mix, Tax, Plans, Loans …]
  w0 --> out[Briefs, pack, Family Report,<br/>Ask Roots]
  files[Statement and price files<br/>read on the Mac] --> w0
  pages --> st[(state: one record)]
  st --> save["save() → persist()<br/>roots.json, sealed when sign-in is on"]
```

- **One owner per figure.** A number shown on a page, in a brief, in the Family Report and in Ask Roots comes from
  the same function, so they cannot disagree.
- **One record.** Every new field lives in `state` and is saved by `save()`; no block keeps its own file or uses
  `localStorage`. Lists that grow (file ledger, alerts, copies) are capped.
- **Files, not links.** Consolidated statements, EPF, NPS, bank statements, tradebooks, price files, fund lists and
  rules files are read in the page from a file the family drops in. A locked PDF's password is used once in memory.
  The ledger in Statements keeps what each file changed, without its name, and an Undo.
- **Proposals, not changes.** Ask Roots may propose a change from a short list; nothing is saved until the family
  approves it (§5.3).

## 5. Data flows

### 5.1 Save and load

```mermaid
sequenceDiagram
  participant P as Page (index.html)
  participant LS as localStorage
  participant B as rootsHost (preload)
  participant H as host.js
  participant D as Roots data/
  Note over P: boot()
  P->>LS: read "family-networth-v1"
  P->>B: load() (synchronous)
  B->>H: data:load
  H->>D: read roots.json
  H-->>P: text or null
  Note over P: the newer of the two wins (savedAt)
  Note over P: user edits a field
  P->>P: save(): snapshot(), savedAt = now
  P->>P: persist(): seal() encrypts if sign-in is on
  P->>LS: setItem(record)
  P->>B: save(record)
  B->>H: data:save
  H->>D: write roots.json.tmp → rename
  H->>D: write daily/roots-YYYY-MM-DD.json, keep last 30
```

- The record is written in two places: Chromium's `localStorage` (inside the app's own folder) and `roots.json`.
  On start, the newer one wins.
- If another window changed the stored copy since this one read it, `persist()` stops and asks the user which to
  keep (`twoPlaces()`). In the Mac app only one instance can run (`requestSingleInstanceLock`).
- Optionally the user can also pick a folder ("Save to your own folder"); the encrypted record and dated copies are
  written there through the File System Access API.

### 5.2 Sign-in

```mermaid
sequenceDiagram
  participant U as User
  participant P as Page
  participant L as lock.js
  participant K as Keychain (safeStorage)
  Note over P: record has enc:2 → lock screen
  alt Passphrase or passcode
    U->>P: types it
    P->>P: PBKDF2-SHA256, 600,000 rounds → KEK
    P->>P: AES-GCM unwrap the slot → 32-byte data key
  else Touch ID
    P->>L: bio:unlock(slot id)
    L->>L: passphrase typed in the last 7 days and since boot?
    L->>U: Touch ID prompt
    L->>K: decryptString(stored blob)
    L-->>P: data key (base64)
  else Recovery key
    U->>P: 24 words
    P->>P: unwrap the "rec" slot
  end
  P->>P: AES-GCM decrypt the record → state
  Note over P: idle, screen lock or sleep → lockNow():<br/>key bytes zeroed, state = null
```

A v1 record (one password, PBKDF2 310,000 rounds, no slots) is opened with its password and immediately re-locked as
v2 with a new random data key and one passphrase slot.

### 5.3 Ask Roots

```mermaid
sequenceDiagram
  participant U as User
  participant P as Page
  participant H as host.js
  participant O as Ollama / LM Studio (127.0.0.1)
  U->>P: question (typed, chip, or spoken)
  P->>P: system prompt + family numbers (askContext)<br/>+ screen text (askPage) + picked card + last 8 turns
  P->>H: ai:chat {id, provider, model, messages}
  H->>O: POST /api/chat (stream) or /v1/chat/completions (SSE)
  loop each line
    O-->>H: token(s)
    H-->>P: ai:chunk {id, text}
    P->>P: append, repaint, (Talk mode: speak finished sentences)
  end
  H-->>P: ai:chunk {id, done}
  P->>P: split GO / DO / NEXT lines → buttons and follow-up chips
```

Speech input records 16 kHz mono WAV in the page and sends it to `ai:transcribe`; `host.js` passes it to an Ollama
model that reports the `audio` capability (or to a local Whisper server). Read-aloud splits the answer into sentences
and synthesises them one ahead of playback (`voice:speak`).

### 5.4 Import

```mermaid
flowchart LR
  f[Dropped or chosen file] --> sniff{First bytes}
  sniff -- "%PDF" --> e1[Refuse: PDF not supported]
  sniff -- "D0 CF (old .xls)" --> e2[Refuse: save as .xlsx]
  sniff -- "PK (zip)" --> x[readXlsx: zip directory +<br/>DecompressionStream + DOMParser]
  sniff -- other --> c[parseCsv: , ; or tab]
  x --> det[impDetect: find heading row,<br/>map columns]
  c --> det
  det --> prev[Preview: owner, kind per row,<br/>rows to skip, combine duplicates]
  prev -- user confirms --> apply[applyImport → state.holdings]
  apply --> undo[Undo available]
```

Nothing is sent anywhere; the file is read with `File.arrayBuffer()` in the page.

On `main` (not yet released) PDFs are read too: consolidated fund and share statements (`p3-cas`), EPF and NPS
statements and bank statements (`p3-imports`), with pdf.js in the page. Each file that changes figures is written to
the file ledger (`p3-files`) with an Undo. See [LLD.md](LLD.md) §19.

### 5.5 Export

| Export | Made by | Locked? |
|---|---|---|
| Backup (`.json`) | `seal()` in the page; download | Yes, when sign-in is on (same slots as the record) |
| Excel (`.xlsx`) | `xlBook()`: XML parts + a stored zip written in the page | **No**; warning before first export |
| Family Report (`.pdf`) | `reportHTML()` in the page → `report.js` prints it | **No**; warning before first export |
| Print | `window.print()` | n/a |

## 6. Trust and security model

| Boundary | Rule | Where |
|---|---|---|
| Page ↔ internet | Every page request is cancelled unless its URL starts with `app:`, `file:`, `blob:`, `data:`, `devtools:` or `chrome:`. | `main.js`, `session.webRequest.onBeforeRequest` |
| Page ↔ Node | `contextIsolation: true`, `sandbox: true`, `nodeIntegration: false`; only `window.rootsHost`. | `main.js`, `preload.js` |
| Page ↔ new windows | `window.open` and navigation away are denied; `app://family/` pages open in a small sandboxed child window, `http(s)`/`mailto` links in the default browser. | `main.js` `guard()` |
| Page ↔ Mac permissions | Refused, except microphone (audio only) and the folder picker. | `main.js` permission handlers |
| Main ↔ network | `host.js` and `voice.js` call only `127.0.0.1` on ports 11434, 1234 and 8178. | `host.js`, `voice.js` |
| Data at rest | AES-256-GCM with a random 32-byte key; key wrapped per slot with PBKDF2-SHA256 (600,000) + AES-GCM. Files mode `600`, folders `700`. | `index.html` Sign-in v2 block, `host.js` |
| Data on screen | `setContentProtection(true)` on every window; auto-lock drops the key and `state` from memory. | `main.js`, `index.html` `lockNow()` |
| Developer tools | Only when not packaged (`devTools: !app.isPackaged`); View › Reload too. | `main.js` |

Sensitive IPC handlers (`theme:set`, `menu:people`, `remind:set`, `report:pdf`, `report:reveal`) check that the
sender is the main window. Full detail and known gaps are in [SECURITY.md](SECURITY.md).

## 7. Deployment

```mermaid
flowchart LR
  www[www/] -- "build.mjs: copy (minus sw.js)" --> dw[desktop/www/]
  icon[build/icon-1024.png] -- sips + iconutil --> icns[build/icon.icns]
  dw --> pk["@electron/packager<br/>darwin, arm64, asar"]
  icns --> pk
  pk --> app[Roots.app]
  app -- "codesign --deep --sign -" --> signed[ad-hoc signed]
  signed -- "ditto + hdiutil UDZO" --> dmg["dist/Roots arm64.dmg"]
```

- Bundle ID `app.familynetworth.tracker`, version `1.0.0`, category Finance, microphone usage text in `Info.plist`.
- Test files, `build/`, `dist/` and `README.md` are left out of the package.
- Signing is ad hoc by default. A Developer ID can be passed with `--sign=`; notarisation is not automated.
- There is no auto-update. A new version is a new `.dmg`.

## 8. Other runtimes in the code (not supported targets)

`www/index.html` still contains paths for:

- **A plain browser** (`npm run serve` at the repo root serves `www/` on `127.0.0.1:8765`). Storage is
  `localStorage` plus an optional folder; there is no Ask Roots, Touch ID, menus or reminders. `sw.js` provides
  offline caching there. Useful for quick UI checks only.
- **Capacitor** (`isNative()`), from an earlier Android/iOS plan. No native project is in this repository.

These paths are kept because removing them is risky in a single file, but new work targets the Mac app.

## 9. Key design decisions

| Decision | Reason | Cost |
|---|---|---|
| One HTML file, no framework | No build step, no dependencies to audit, the app opens in any browser for checks. | A 3 MB file; edits must be careful (see [DEVELOPMENT.md](DEVELOPMENT.md)). |
| Re-render from strings | Simple mental model; state is the only source of truth. | Focus and scroll must be restored by hand (`focusKey`, `focusBack`). |
| Envelope encryption with slots | Several people and a recovery key can open the same data without re-encrypting it. | Slot names are visible in the file header (needed for the "Who's opening?" screen). |
| LLM in the main process | The page stays fully offline; only `host.js` can reach `127.0.0.1`. | Streaming has to be relayed over IPC. |
| Hand-written xlsx reader and writer | No third-party parser for untrusted files; small. | Covers the common cases only (no `.xls`, no PDF). |
| Ad-hoc signing | No paid developer account needed to build. | Gatekeeper warning on other Macs; Keychain access is tied to an ad-hoc identity. |
| Feature blocks that wrap, with one owner per figure (build plan 3) | Waves can be built side by side and merged without touching each other's code; a figure cannot disagree between pages. | Many small wrappers around `render` and `hydrate`; order of blocks matters, so new blocks go last, before `pageHead()`. |
| A comparison page on the website, re-made from data (`site/compare.html`, `docs/COMPARISON.md`) | Honest standing against other apps and a planner, dated, with sources; competitor names stay off the app. | Must be re-made at each release; "built on main" is shown apart from what is released. |
