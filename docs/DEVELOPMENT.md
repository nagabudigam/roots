# Development guide

## 1. Setup

Requirements: macOS on Apple silicon, Node.js ≥ 22.12, Xcode command-line tools (`codesign`, `hdiutil`, `sips`,
`iconutil` come with macOS / the tools). Optional: Ollama or LM Studio for Ask Roots.

```bash
git clone <repo-url> roots
cd roots/desktop
npm install
npx install-electron      # downloads the Electron runtime (first time only)
npm start                 # copies ../www → desktop/www, then runs Electron
```

`desktop/www/` is a generated copy. **Always edit `www/`, never `desktop/www/`.** Every `npm` script in `desktop/`
re-copies it first.

For Ask Roots:

```bash
ollama pull gemma4        # can hear, so the mic and Talk mode work
ollama serve              # or open the Ollama app
```

## 2. Scripts

| Where | Script | What it does |
|---|---|---|
| `desktop/` | `npm start` | Copy `www`, run the app unpackaged (DevTools and View › Reload available) |
| `desktop/` | `npm run build` | Copy, make `icon.icns`, package `Roots.app`, ad-hoc sign, make `dist/Roots arm64.dmg` |
| `desktop/` | `node build.mjs --arch=x64` / `--arch=universal` | Other architectures (not tested) |
| `desktop/` | `node build.mjs --sign="Developer ID Application: …"` | Sign with a real identity |
| `desktop/` | `npm run smoke` | Basic end-to-end check |
| `desktop/` | `npm run signin-smoke` | Sign-in end to end (PASS/FAIL lines, exit code 1 on failure) |
| `desktop/` | `npm run ask-smoke` | Ask Roots on every page (needs a model server) |
| root | `npm run mac` / `npm run mac:start` | Same as `build` / `start` in `desktop/` |
| root | `npm run serve` | Serve `www/` on `http://127.0.0.1:8765` for a quick look in a browser (no Ask Roots, Touch ID, menus or reminders) |

## 3. How the tests work

Each test is an Electron entry script that:

1. Creates a temporary `userData` folder (`fs.mkdtempSync`) and calls `app.setPath('userData', tmp)` **before**
   requiring `main.js` (so `main.js` does not move it to the real "Family Net Worth" folder).
2. Requires `./main.js`, waits for the window and `did-finish-load`.
3. Drives the page with `wc.executeJavaScript('(async()=>{…})()', true)`. The page's globals (`state`, `tab`,
   `render`, `totals`, `sec`, `locked`, `ask`, `setupV` …) are reachable because the script is not a module.
4. Simulates Mac events with `wc.send('host:lock', 'screen')`.
5. Saves screenshots with `wc.capturePage()` into `SMOKE_OUT` (or the temp folder).
6. Collects console errors and prints them; quits with `app.exit(0)` / `app.quit()`.

```bash
SMOKE_OUT=/tmp/roots-shots npm run signin-smoke
SPEECH=/path/to/question.wav npm run ask-smoke
```

### Verifying UI changes visually

Use the same pattern for any UI change: open the page you changed, capture it, look at it.

```js
// a throwaway script in desktop/, run with: node build.mjs --copy-only && npx electron my-check.js
const { app, BrowserWindow } = require('electron');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
app.setPath('userData', fs.mkdtempSync(path.join(os.tmpdir(), 'roots-check-')));
require('./main.js');
app.whenReady().then(async () => {
  await new Promise(r => setTimeout(r, 300));
  const win = BrowserWindow.getAllWindows()[0], wc = win.webContents;
  if (wc.isLoading()) await new Promise(r => wc.once('did-finish-load', r));
  await wc.executeJavaScript(`tab='sugg'; sub.sugg='check'; render(); 1`, true);
  await new Promise(r => setTimeout(r, 400));
  fs.writeFileSync('/tmp/check.png', (await wc.capturePage()).toPNG());
  app.exit(0);
});
```

Check light and dark (`nativeTheme.themeSource = 'dark'` in the script, or `#theme=dark` in the URL hash), a narrow
window (`win.setSize(400, 860)`), and the locked state.

### Parse check

The whole UI is one `<script>`. A syntax error stops the app from booting with a blank window. After every edit:

```bash
node -e "const s=require('fs').readFileSync('www/index.html','utf8');const m=[...s.matchAll(/<script>([\s\S]*?)<\/script>/g)];for(const x of m)new Function(x[1]);console.log('parse ok:',m.length,'script block(s)')"
```

This catches syntax errors only. Run `npm run smoke` to catch runtime errors at boot (they appear in its `errors`
line).

### What is not tested yet

No unit tests for the calculation engine (`simulate`, `needs`, `fire`, `healthChecks`, `parseAmt`, `fmt`), the
import parser or the xlsx writer. A good first contribution is a small Node test harness that extracts these pure
functions, or a test entry that calls them through `executeJavaScript` with fixed `state`.

## 4. Code conventions

### The single file

`www/index.html` is about 3.2 MB and 25,800 lines (Dec 2026). Treat it with care:

- **Make targeted edits.** Find the function by name; change only what you need. Do not reformat or re-indent.
- **Blocks are marked with comments.** CSS: `/* ================= Roots theme: Clean ================= */`,
  `/* ===== Audit fixes: … ===== */`, `/* ================= v4: … ================= */`, `/* v5: … */`. JS:
  `/* ---------- section ---------- */`, `/* ================= Sign-in v2 … ================= */`, `/* v5: … */`.
  New work uses a `v5: <feature>` marker at the start of each CSS and JS block, and on single-line additions inside
  older code (e.g. `// v5: reminders`), so a feature can be found with one search.
- **Colours live in one place**: the "Roots theme: Clean" block (CSS custom properties). Use variables
  (`var(--accent)`, `var(--surface)` …), not hex values, so Dark Mode works.
- **Add CSS before the first `</style>`** (line ~1504). Later rules win, so new blocks go at the end of the style
  sheet. Do not search for "the last `</style>`": there are two more inside JavaScript template strings (the Family
  file copy in `guideDoc()` and the report in `reportHTML()`).
- **Add a new JS block just before `function pageHead(){`.** That is after all the feature blocks (menu, palette,
  voice, excel, report, appearance) and before the render code.
- **Never use a top-level `const`/`let` before its declaration runs.** Code that runs at load time (a top-level call,
  an IIFE, `addEventListener` callbacks that fire immediately, wrappers like `const r0 = render`) must only touch names
  declared above it. A temporal-dead-zone `ReferenceError` at load stops `boot()` and the app shows a blank window.
  Function declarations are hoisted and safe to call; `const` arrow functions are not.
- **Wrapping is the extension pattern.** Later blocks wrap earlier functions instead of editing them, e.g.
  `render = function(){ const v = r0.apply(this, arguments); shellSync(); return v }`. Keep the wrapped behaviour.
- **Escape everything** that comes from data with `esc()` before putting it in HTML.
- **Events go through delegation.** Add a `data-act="myAction"` attribute and a branch in the global click handler
  (or a block-local delegated listener, like `data-vact` in the voice block). Do not attach listeners to rendered
  elements; they are replaced on every render.
- **Plain-English copy.** Write for a family member who has never used a finance app: "you" and "your family", one
  idea per sentence, explain finance words the first time (see `LANGUAGE-PLAN.md`). Say "this Mac", not "the device".
- **Indian formats.** Show money with `fmt()` (₹ L / Cr); parse typed amounts with `parseAmt()`; dates with `en-IN`.
- **No new dependencies, CDNs or network calls** without discussion. Nothing may be fetched at runtime.

### The Mac side (`desktop/`)

- CommonJS modules (`require`), one `setup()` per module, called from `main.js` `app.whenReady()`.
- Every `ipcMain` handler that changes something checks `e.sender === win.webContents` and coerces and bounds its
  arguments. Every bridge function in `preload.js` coerces to `String`/`Number` or JSON-clones.
- Files are written with `{ mode: 0o600 }` through a temp file and `rename`.
- Network calls only to `127.0.0.1` with a timeout (`AbortSignal.timeout`).

## 5. How to add a field

Example: add "Bank branch" to holdings.

1. **Form:** add `['branch','Bank branch','text','e.g. MG Road',0,'Help text']` to the `holdings` array in
   `formFields()`. Tuple: `[key, label, kind, placeholder|options, wide (1 = full width), hint]` (see `fieldHTML()`); kinds are `text`, `amt`
   (rupees, parsed by `parseAmt`), `num`, `opt` (number or blank), `sel` (object of options), `owner`, `date`,
   `yr`, `chk`. For conditional fields, return them from `fmField()`.
2. **Family file detail instead?** If it is a "where is it / whom to call" detail, add it to `DETAILS.holdings` and,
   if it is required, to `itemNeeds()` / `NEED`.
3. **Validation:** add a range to `FM_RANGE` (`'holdings:branch'`) if numeric.
4. **Default:** if new items need a default, add it in `fmNew()`. Old records get `undefined`; code must treat
   that as "not filled in". Top-level `state` fields and `levers` need a default in `defaults()` so `hydrate()` fills
   them for old records.
5. **Everywhere it should appear:** list row (`fmRow`), Excel (`xlFields`/`xlList`), report (`reportHTML`),
   Ask context (`askContext`) if it helps answers, import (`FIELD_KEYS`) if statements carry it.
6. **Check:** parse check, `npm start`, add the field, quit, reopen, confirm it is still there (and still encrypted
   with sign-in on: `npm run signin-smoke`).

## 6. How to add a page or sub-page

1. Write `function vMyPage(){ return `<div class="card">…</div>` }` (in a new `v5:` block before `pageHead`).
2. Add it to the `render()` view map: `({dash:vDash, …, mine:vMyPage})[tab]()`.
3. Add a nav entry to `NAV` (`[key, label, iconName]`) and an icon to `ICONS` (Lucide path data), or a sub-page pill
   with `pills([...])` and `SUB_IC`.
4. Menus: add it to the `go` list in `main.js` `menu()` (⌘ number), to `menuCmd()` if it needs a command, to the
   palette (`palAll`), and to `ASK_GO`/`ASK_GO_NAME`/`ASK_SUGG` so Ask Roots can open it.
5. Deep link: `#v=mine` works through `applyHash()` automatically.
6. Screenshot it in light, dark and narrow widths (see §3).

## 7. How to add an IPC call

1. Main side: `ipcMain.handle('area:verb', (e, arg) => …)` in the right module; check the sender; validate `arg`.
2. Bridge: add a function to `rootsHost` in `preload.js` that coerces arguments.
3. Page: guard with `if (window.rootsHost && rootsHost.area)` so the page still runs in a browser.
4. Document it in the IPC table in [LLD.md](LLD.md#6-ipc-every-channel-and-every-bridge-call).

## 8. Release steps

1. Update `appVersion` in `desktop/build.mjs` and `version` in `desktop/package.json` (both are `1.0.0` today).
2. Parse check; `npm run smoke`; `npm run signin-smoke`; `npm run ask-smoke` with a model running.
3. Manual pass: first run with the sample, keep it, set up sign-in, Touch ID, lock on screen lock, import a CSV and
   an XLSX, Excel export opens in Excel/Numbers, PDF report, reminders (set a renewal for tomorrow), Talk mode,
   Appearance, every menu shortcut.
4. `npm run build`. Check `codesign --verify --deep --strict "dist/Roots-darwin-arm64/Roots.app"` passed (the build
   does this) and the `.dmg` mounts and installs.
5. For public distribution: sign with a Developer ID (`--sign=`), add hardened runtime, notarise with
   `xcrun notarytool`, and staple. None of this is automated yet.
6. Write release notes, including any change to the record format (`v`) or storage location.
7. Tag the commit and attach the `.dmg` to the release. Do not commit `desktop/dist/`.

### Data format changes

- Additive changes (new optional fields) need no migration; `hydrate()` fills defaults.
- If the record must change shape, bump `v` in `seal()` and handle the old `v` in `readRec()`. Older app versions
  refuse records with a higher `v` (`newer`), so tell users that backups made by the new version cannot be opened by
  the old one.
