# Roots: technical stack

Everything Roots is built from, with versions from `package.json` and `package-lock.json`, why each was chosen, and
what was left out on purpose.

## 1. At a glance

| Layer | Technology | Version |
|---|---|---|
| Desktop shell | Electron | 45.7.0 (`desktop/package.json`: `^45.7.0`) |
| UI | HTML, CSS, vanilla JavaScript (ES2022+), one file | — |
| Crypto | WebCrypto (`crypto.subtle`): PBKDF2-SHA256, AES-GCM-256 | built into Chromium |
| Key storage | Electron `safeStorage` (macOS Keychain) | Electron 45 |
| Biometrics | `systemPreferences.promptTouchID` | Electron 45 |
| Local AI | Ollama or LM Studio (user-installed) | any recent; speech via Ollama models with the `audio` capability |
| Speech out | macOS `say`, AVFoundation voice list (JXA via `osascript`), or a local speech model | macOS |
| Packaging | `@electron/packager` | 20.3.1 |
| Signing | `codesign` (ad hoc by default) | Xcode command-line tools |
| Disk image | `hdiutil`, `ditto` | macOS |
| Icons | `sips`, `iconutil` | macOS |
| Runtime for build | Node.js | ≥ 22.12 (required by `@electron/packager` 20) |
| Tests | Electron scripts driving the real app | — |

## 2. Runtime

### Electron 45.7.0 (MIT)

Chosen because it gives a sandboxed Chromium renderer (so the same `index.html` runs in a browser for checks) plus the
macOS APIs the app needs: Touch ID, Keychain-backed `safeStorage`, `powerMonitor`, notifications, native menus,
`nativeTheme`, `printToPDF`, `setContentProtection`, and custom protocols.

Electron features used:

| Feature | Where |
|---|---|
| `protocol.registerSchemesAsPrivileged`, `protocol.handle('app', …)`, `net.fetch` | `main.js` |
| `session.webRequest.onBeforeRequest`, permission handlers, `will-download` | `main.js` |
| `BrowserWindow` options: `contextIsolation`, `sandbox`, `vibrancy`, `titleBarStyle: 'hiddenInset'`, `setContentProtection` | `main.js` |
| `contextBridge`, `ipcRenderer`, `ipcMain.handle/on`, `sendSync` | `preload.js`, all modules |
| `Menu`, Dock menu, `app.dock.setBadge` | `main.js`, `remind.js` |
| `safeStorage`, `systemPreferences.canPromptTouchID/promptTouchID`, `powerMonitor` | `lock.js` |
| `systemPreferences.askForMediaAccess('microphone')` | `host.js` |
| `Notification` | `remind.js` |
| `webContents.printToPDF`, `dialog.showSaveDialog`, `shell.showItemInFolder` | `report.js` |
| `nativeTheme.themeSource` | `main.js` |
| Global `fetch`, `AbortSignal.timeout`, `FormData`, `Blob` (Node 22 in Electron) | `host.js`, `voice.js` |

### Browser APIs used in the page

`crypto.subtle`, `crypto.getRandomValues`, `localStorage`, `sessionStorage`, IndexedDB, File System Access API
(`showDirectoryPicker`, optional folder sync), `DecompressionStream('deflate-raw')`, `DOMParser`, `TextEncoder/Decoder`,
`Blob`/`URL.createObjectURL`, `getUserMedia` + Web Audio (`AudioContext`, `ScriptProcessorNode`), `Audio`,
`speechSynthesis` (fallback only), `<dialog>`, `Intl` (`en-IN` number and date formatting), inline SVG.

## 3. UI: no framework

`www/index.html` is about 3.2 MB and 25,800 lines (Dec 2026): about 6,600 lines of CSS and one main `<script>` block. No React, Vue,
Svelte, jQuery, Tailwind, bundler, transpiler or type checker.

Why: no build step, no dependency tree to audit for an app that holds a family's finances, nothing to download at
runtime, and the file can be opened directly in a browser. The cost is a large single file that needs careful
editing (see [DEVELOPMENT.md](DEVELOPMENT.md)).

Hand-written parts that would usually be a library:

| Part | Instead of | Code |
|---|---|---|
| String-template rendering and event delegation | a UI framework | `render()`, global `click`/`change` handlers |
| SVG charts (growth band, history, mix bars, rings) | Chart.js, D3 | `drawChart`, `histCard`, `stackBar`, `ring` |
| CSV parser with separator detection | Papa Parse | `parseCsv` |
| XLSX reader (zip directory + `DecompressionStream` + `DOMParser`) | SheetJS | `readXlsx` |
| XLSX writer (stored zip + CRC-32 + SpreadsheetML) | SheetJS, ExcelJS | `/* v5: excel */` block |
| Markdown-lite for answers | marked | `askMd` |
| Monte Carlo with a seeded PRNG | a stats library | `monteCarlo` |
| Indian number formatting and parsing | numeral.js | `fmt`, `parseAmt` |
| WAV encoder (16 kHz mono) | a recorder library | `askWav` |

## 4. Assets

### Fonts

| Font | Licence | Status |
|---|---|---|
| System fonts: `-apple-system`, SF Pro Text/Display, Helvetica Neue | Apple system fonts, not shipped | **Used** (CSS `font-family` on `body`) |
| `ui-monospace`, Menlo | system | Used for the recovery-key box |
| Geist (`www/fonts/geist.woff2`) | SIL Open Font License 1.1 (`www/fonts/GEIST-LICENSE.txt`, © 2024 The Geist Project Authors) | **Shipped but not referenced** by any `@font-face` in `index.html` |

The root `package.json` lists `@fontsource-variable/geist` 5.3.1 (OFL-1.1) and `@fontsource-variable/roboto-flex`
5.3.2 (OFL-1.1) as dev dependencies. They are not loaded at runtime; they were sources during design exploration.

### Icons

| Source | Licence | Evidence |
|---|---|---|
| **Lucide** (lucide.dev) SVG path data, inlined in `ICONS` and in later blocks | ISC | Comments in `index.html`: `Icons: Lucide (ISC)` (line ~193) and `Icons: Lucide (lucide.dev), ISC licence.` (line ~3836); `lucide-static` 1.90.0 (ISC) is a root dev dependency |
| A few custom icons (fingerprint `FP_SVG`, some voice icons) | written for this app | `index.html` |
| App icon and logo (`branding/*.svg`, `desktop/build/icon.html`, `icon-1024.png`, `www/icons/*.png`) | project's own | `branding/` |

The root dev dependencies `@material-symbols/svg-400` 0.51.0 (Apache-2.0) and `@material/material-color-utilities`
0.4.0 (Apache-2.0) are not referenced by the shipped app (left from a Material 3 design trial).

The ISC licence asks that its copyright notice be kept with copies of the icons. Lucide's licence text is in
[`THIRD_PARTY_NOTICES.md`](../THIRD_PARTY_NOTICES.md).

## 5. Local AI

| Component | Role | How Roots talks to it |
|---|---|---|
| **Ollama** | Chat and speech to text | `http://127.0.0.1:11434`: `/api/tags`, `/api/show` (capabilities), `/api/chat` (stream, `think:false`, `num_ctx 16384`), `/v1/audio/speech` (optional TTS) |
| **LM Studio** | Chat (OpenAI-compatible) | `http://127.0.0.1:1234`: `/v1/models`, `/v1/chat/completions` (SSE), `/v1/audio/speech` (optional TTS) |
| **whisper.cpp server** (optional) | Speech to text | `http://127.0.0.1:8178/inference` |
| **Gemma models** (suggested) | The UI suggests `ollama pull gemma3` for chat and `ollama pull gemma4` for a model that can hear | Any model works; Roots auto-picks the largest ≤ 12 GB |

Why local: the family's numbers go into the prompt. Sending them to a cloud API would break the privacy promise.
Model licences (for example Gemma's terms of use) apply to the user's own download; Roots does not ship a model.

## 6. macOS services

Keychain (via `safeStorage`), Touch ID, `powerMonitor` (screen lock, sleep, idle time), Notification Center, `say`,
AVFoundation voice list (`osascript` JXA, to read Premium/Enhanced quality), System Settings deep link
(`x-apple.systempreferences:…SpokenContent`), microphone permission (TCC), `sips`, `iconutil`, `codesign`, `ditto`,
`hdiutil`.

## 7. Build and test tools

| Tool | Version | Licence | Use |
|---|---|---|---|
| `@electron/packager` | 20.3.1 | BSD-2-Clause | Builds `Roots.app` (`build.mjs`) |
| `@electron/osx-sign` | 2.7.2 (transitive) | BSD-2-Clause | Pulled in by packager; Roots signs with `codesign` directly |
| `@electron/asar` | 4.3.4 (transitive) | MIT | `app.asar` archive |
| Node.js | ≥ 22.12 (tested with 24.13.0) | MIT | Runs `build.mjs` and npm |
| Python 3 `http.server` | system | PSF | `npm run serve` (root) for browser checks on `127.0.0.1:8765` |
| Electron test scripts | — | — | `smoke.js`, `signin-smoke.js`, `ask-smoke.js` |

## 8. Root dev dependencies (not shipped)

From the root `package.json` / `package-lock.json`:

| Package | Version | Licence | Used by the app? |
|---|---|---|---|
| `@fontsource-variable/geist` | 5.3.1 | OFL-1.1 | No (source of `geist.woff2`) |
| `@fontsource-variable/roboto-flex` | 5.3.2 | OFL-1.1 | No |
| `@material-symbols/svg-400` | 0.51.0 | Apache-2.0 | No |
| `@material/material-color-utilities` | 0.4.0 | Apache-2.0 | No |
| `lucide-static` | 1.90.0 | ISC | No at runtime (source of the inlined icon paths) |

Consider removing the unused ones before publishing.

## 9. Deliberately not used

| Not used | Why |
|---|---|
| React / Vue / any UI framework | No build step and no dependency tree; the app is small enough to render from strings. |
| A backend, database server or sync service | The data stays on the Mac. Sharing is by encrypted backup file. |
| Cloud AI APIs | The prompt holds the family's numbers. |
| Analytics, crash reporting, telemetry | Nothing leaves the Mac. |
| CDNs, web fonts, remote images | The page is blocked from the network anyway; everything is in the bundle. |
| Third-party parsers (SheetJS, Papa Parse) | Untrusted files are parsed by small code that can be read in full. |
| Electron auto-updater | Needs a server and signing infrastructure. |
| Notarisation | Needs a paid Apple Developer account; the app is ad-hoc signed. |
| A Content-Security-Policy meta tag in `index.html` | Not present today; the network block in `main.js` does the job. Adding one is a good hardening step (see [SECURITY.md](SECURITY.md)). |

## 10. AI tooling used to build Roots

Roots was designed and written with the help of **Claude Code** (Anthropic's coding agent). The owner directed the
product, reviewed the changes and tested the app; Claude Code wrote much of the code and this documentation. The
working notes in the repo root (`REVIEW.md`, `AUDIT-PLAN.md`, `LANGUAGE-PLAN.md`, `E2E-ISSUES.md`) come from the
review and test passes done during development. The owner should confirm and adjust this paragraph before publishing. Contributors may use AI tools too; see
[AGENTS.md](../AGENTS.md) for the rules every change must follow, whoever writes it.
