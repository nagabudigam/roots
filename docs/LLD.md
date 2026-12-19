# Roots: low-level design

This document goes one level below [HLD.md](HLD.md). Line numbers refer to `www/index.html` and `desktop/*.js` as of
December 2026; they move as the file changes, so search for the function name rather than trusting the number.

Contents

1. [Code map of `index.html`](#1-code-map-of-indexhtml)
2. [State model](#2-state-model)
3. [Render loop and views](#3-render-loop-and-views)
4. [Event delegation](#4-event-delegation)
5. [Storage, record format and encryption](#5-storage-record-format-and-encryption)
6. [IPC: every channel and every bridge call](#6-ipc-every-channel-and-every-bridge-call)
7. [Main-process modules](#7-main-process-modules)
8. [Calculation engine](#8-calculation-engine)
9. [Statement import](#9-statement-import)
10. [Excel writer](#10-excel-writer)
11. [Family Report PDF](#11-family-report-pdf)
12. [Ask Roots](#12-ask-roots)
13. [Menus, shortcuts and the command palette](#13-menus-shortcuts-and-the-command-palette)
14. [Reminders](#14-reminders)
15. [Appearance](#15-appearance)
16. [Number formatting](#16-number-formatting)
17. [Error handling](#17-error-handling)
18. [Tests](#18-tests)
19. [Plan blocks (build plan 3, Waves 0 to 4)](#19-plan-blocks-build-plan-3-waves-0-to-4)

---

## 1. Code map of `index.html`

| Lines (approx.) | Block | Contents |
|---|---|---|
| 1–16 | `<head>` | Meta, manifest, icons. No external scripts, fonts or styles. |
| 17–1504 | `<style>` | All CSS. Colours live in the **"Roots theme: Clean"** block (line ~370). Later blocks override earlier ones: `Design system v2`, `Audit fixes`, `v4: …`, `Ask Roots panel`, `Roots v3 layout`, then `v5: …` blocks (forms, sign-in, overlays, mac layout, ask chat, voice, ask footer, excel, appearance). |
| 1505–1523 | `<body>` shell | `<header>` with `#hdrNW` and `#status`, `<main id="main">`, `<nav id="nav">`, `<div id="sheet">`, the password `<dialog id="passDlg">`. |
| 1524–1600 | constants | `BUCKETS`, `CLASSES`, `CR`, `LAKH`, `DETAILS`, `CLAIM`, `INCOME_TYPES`, `FREQ`, `RELS`, `QGOALS`, `KEY`, `LOAN_TYPES`, `POLICY_TYPES`. |
| 1595–1630 | state | `uid()`, `defaults()`, `sample()`, `let state, tab`. |
| 1630–2070 | storage | `seal`, `readRec`, `openRecord`, backup and erase, `persist`, folder sync, `boot`, `applyHash`, `save`. |
| 2070–2100 | helpers | `esc`, `fmt`, `parseAmt`, `age`, `member`, `dur`. |
| 2100–2316 | calculations | `totals`, `byBucket`, `budget`, `emergency`, `needs`, `fire`, `monteCarlo`, `simulate`, `protection`, `debtStats`, `healthChecks`, `milestones`. |
| 2316–2395 | render helpers | `$`, history (`syncHist`), focus restore, `shellAfter`. |
| 2395–2723 | Ask Roots | `askContext`, `ASK_SYS`, `askSplit`, `askSend`, `askMic`, `askWav`, `askAct`; `/* v5: ask chat */` at ~2494. |
| 2724–2950 | **Sign-in v2** | `ITER`, `RWORDS`, slots, lock screen `vLock`, `signIn`, `bioOpen`, `lockNow`, setup wizard `vSetup`/`suAct`, Sign-in card `signCard`/`sgAct`. |
| 2951–3007 | `/* v5: menu commands */` | `shellScopes`, `shellReminders`, `shellSync`, `menuCmd`. |
| 3008–3090 | `/* v5: palette */` | ⌘K palette, drag-and-drop import. |
| 3091–3405 | `/* v5: voice */` | Voice list, sentence splitter, `vSpeaker`, `askSay`, `vRecord`, Talk mode (`vm*`), push-to-talk. |
| 3406–3515 | `/* v5: excel */` | CRC-32, stored zip, sheet XML, `exportExcel`. |
| 3516–3683 | `/* v5: report */` | `RPT_CSS`, `reportHTML`, `exportReport`. |
| 3684–3696 | `/* v5: appearance */` | `themeLoad`, `themeSet`, `themeCard`. |
| 3697–3835 | render | `pageHead`, **`render`**, toasts, `afterRender`. |
| 3835–3916 | icons | `NAV`, `ICONS` (Lucide paths), `ic()`, `decorate()`. |
| 3917–4100 | forms | `sub`, `formFields`, `fmNew`, `fmField`, `numCheck`, `sheetHTML`. |
| 4098–4300 | views | scope bar, `nextSteps`, `insights`, `vDash`, `histCard`, `vSafe`. |
| 4300–4627 | import | `FIELD_KEYS`, `parseCsv`, `readXlsx`, `impDetect`, `impLoad`, `applyImport`, `importCard`. |
| 4628–5200 | views | `vNeeds`, `renderFire`, `vGuide`, `vData`, `vProj`, `drawChart`, `target`, `allocCard`, `vSugg`. |
| 5200–5345 | events | `rerender`, the global `change`, `input` and `click` handlers. |
| 5346–5347 | start | `boot()`; service worker (browser only); `navigator.storage.persist()`. |

---

## 2. State model

`state` is one object. `defaults()` (line ~1597) creates it; `hydrate(p)` merges a loaded object over fresh defaults
(levers, `levers.returns` and `guide` are merged one level deep, so new fields get their defaults).

### 2.1 Top-level fields

| Field | Type | Default | Meaning |
|---|---|---|---|
| `members` | `Member[]` | `[]` | People in the family |
| `holdings` | `Holding[]` | `[]` | Investments, property, cash, money lent |
| `loans` | `Loan[]` | `[]` | Loans and dues |
| `policies` | `Policy[]` | `[]` | Insurance |
| `contacts` | `{id, role, name, phone}[]` | `[]` | Family file: people to call |
| `subs` | `{id, name, ref, paid, todo}[]` | `[]` | Family file: bills and auto-payments |
| `expenses` | `Expense[]` | `[]` | Monthly spending |
| `goals` | `Goal[]` | `[]` | Future costs |
| `incomes` | `Income[]` | `[]` | Income other than salary |
| `history` | `{ym, net, assets?, debt?, manual?}[]` | `[]` | One net-worth point per month (`ym` = `"YYYY-MM"`) |
| `guide` | object | `{will:'',docs:'',access:'',tax:'',note:''}` | Family file text, plus `willStatus`, `checks{}`, `reviewed` (ms) |
| `levers` | object | see below | Plan assumptions |
| `real` | boolean | `false` | Plan shows today's prices instead of future rupees |
| `sample` | boolean | `false` | `true` for the built-in sample family |

Fields added at runtime (not in `defaults()`):

| Field | Type | Set by |
|---|---|---|
| `savedAt` | ms | `save()` |
| `syncAt`, `lastExport` | ms | backup made or opened |
| `user` | string ≤ 40 | name on the sign-in screen |
| `pw` | `{at, how}` | `how` ∈ `set`, `changed`, `removed`, `v2`, … |
| `recAt` | ms | recovery key made |
| `lockAfter` | minutes: 0, 1, 5, 15, 60 | Sign-in card (default 5; 0 = only on screen lock or sleep) |
| `voice` | `{name, rate}` | voice picker (`rate` 0.8–1.4) |
| `xlsOk`, `pdfOk` | ms / boolean | the "not locked" warning was accepted |
| `mine` | state | the user's own data, kept while they look at the sample |
| `opened` | — | first-run bookkeeping |

### 2.2 `levers`

| Key | Default | Meaning |
|---|---|---|
| `inflation` | 6 | Price rise, % a year |
| `hike` | 8 | Salary and SIP rise, % a year |
| `horizon` | 30 | Years shown on Growth |
| `retPct` | 80 | Spending after retirement, % of today's |
| `life` | 90 | Plan to this age |
| `postRet` | 8 | Growth after retirement, % a year |
| `swr` | 4 | Safe withdrawal rate, % (FIRE multiple = 100/swr) |
| `fatPct` | 150 | Fat FIRE spending, % of today's |
| `swing` | 100 | Scales the Monte Carlo volatility, % |
| `returns` | `{cls: %}` | Expected growth per asset class, from `CLASSES[cls].ret` |

### 2.3 Item shapes

From `fmNew()` (new items), `formFields()`/`fmField()` (form fields), `DETAILS` (Family file boxes) and the import.

**Member**: `{id, name, rel, birth, retire, risk, income, hike?}`

| Field | Type | Notes |
|---|---|---|
| `rel` | `self` \| `spouse` \| `child` \| `parent` \| `other` | `isDep()` = child, parent or other |
| `birth` | year | `age(m) = YEAR − birth` |
| `retire` | age, default 60 | |
| `risk` | `conservative` \| `moderate` \| `aggressive` | shifts the equity target by −15, 0, +10 points |
| `income` | ₹ a year, take-home | |
| `hike` | % or `null` | `null` → `levers.hike` |

**Holding**: `{id, owner, cls, name, value, monthly, stepup, ret, …}`

| Field | Type | Notes |
|---|---|---|
| `owner` | member id or `''` | `''` = Shared |
| `cls` | key of `CLASSES` (19 kinds) | decides bucket mix and default return |
| `value` | ₹ | worth today; editing it sets `asOf` |
| `invested` | ₹ | optional |
| `monthly` | ₹ | SIP, RD or PF contribution |
| `stepup` | % or `null` | yearly rise of `monthly`; `null` → member's `hike` → `levers.hike` |
| `ret` | % or `null` | `null` → `levers.returns[cls]` |
| `intRate`, `endsOn` | %, `YYYY-MM-DD` | FDs only |
| `split` | `{memberId: %}` | share of a Shared item per person |
| `asOf` | ms | for "stale value" hints (45 days for market assets, 200 otherwise) |
| `qty`, `isin`, `imp` | | set by import (`imp` = import job tag) |
| `inst`, `ref`, `mode`, `nomStatus`, `nominee`, `nomChecked`, `docs`, `contact`, `notes` | strings | Family file details (`DETAILS.holdings`) |

**Loan**: `{id, owner, type, name, balance, rate, emi, endsOn?, split?, inst, ref, nominee, docs, contact, notes}`;
`type` ∈ `LOAN_TYPES` (`home`, `car`, `education`, `personal`, `card`, `secured`, `informal`, `other`).

**Policy**: `{id, owner, type, name, cover, premium, endYear?, employer?, renewOn?, inst, ref, nomStatus, nominee, nomChecked, docs, contact, notes}`;
`type` ∈ `POLICY_TYPES` (`term`, `endow`, `health`, `accident`, `other`).

**Expense**: `{id, owner, name, amount, kind}`, `kind` ∈ `essential` \| `lifestyle`, `amount` per month.

**Goal**: `{id, owner, name, today, year, infl, kind?}`; `kind` ∈ `education` \| `marriage` \| `medical` for quick goals (`QGOALS`).

**Income**: `{id, owner, type, name, amount, freq, account}`; `freq` ∈ `m`, `q`, `h`, `y` (`FREQ`).

IDs come from `uid()`: `'i' + (counter seeded with Date.now()).toString(36)`.

### 2.4 Module-level UI state

| Variable | Meaning |
|---|---|
| `tab` | Current page: `dash`, `data`, `needs`, `proj`, `sugg`, `guide`, `safe` |
| `sub` | Sub-page per tab, e.g. `{data:'assets', needs:'retire', sugg:'check'}` |
| `scope` | `''` (whole family), a member id, or `'joint'` |
| `editing` | `{list, id}` of the item in the edit sheet, or `null` |
| `draft` | A new item not yet added: `{list, x, t:Set, dirty}` |
| `locked` | The encrypted record while locked, else `null` |
| `setupV` | Sign-in setup wizard state, or `null` |
| `sec` | Crypto session: `{key, salt, raw, v, slots, kid, who}` |
| `store` | Folder sync: `{dir, perm, last, err, backups}` |
| `imp` | Import in progress |
| `ask`, `vx`, `vm`, `pal` | Ask Roots, voice, Talk mode, palette |

---

## 3. Render loop and views

```mermaid
flowchart TD
  ev[User event / IPC command / timer] --> mut[Mutate state or UI vars]
  mut --> save["save(): snapshot, savedAt, persist()"]
  save --> render
  render{locked?} -- yes --> lockv["#main = vLock()"]
  render -- setupV --> setupv["#main = vSetup()"]
  render -- no --> nav["#nav from NAV"] --> view["#main = banner + view()"]
  view --> head["pageHead(): title row"]
  head --> out["renderNeedsOut / renderProjOut (charts)"]
  out --> deco["decorate(), accordionize(), askDecorate()"]
  deco --> sheet["#sheet = sheetHTML() if editing"]
  sheet --> after["labelTables(), afterRender(): focus, scroll, history"]
  after --> shell["shellSync(): menu people + reminders (debounced 400 ms)"]
```

`render()` (line ~3704) always rebuilds `#main` with `innerHTML`. It is wrapped twice later in the file: the menu
block wraps `render` and `save` to call `shellSync()`, and the voice block wraps `askRender`, `askPaint` and `askAct`.

| `tab` | View function | Sub-pages (`sub[tab]`) |
|---|---|---|
| `dash` | `vDash()` | — (Home) |
| `data` | `vData()` | `assets`, `loans`, `cover`, `people` (My money) |
| `proj` | `vProj()` + `renderProjOut()` | Growth |
| `needs` | `vNeeds()` + `renderNeedsOut()` | `retire`, `goals`, `budget` (shown under Plan) |
| `sugg` | `vSugg()` | `check`, `mix` (Check-up) |
| `guide` | `vGuide()` | — (Family file) |
| `safe` | `vSafe()` | — (Backup and sharing, Sign-in, Appearance, Net-worth history) |

`renderProjOut()` and `renderNeedsOut()` redraw only the result area when a slider moves, so the slider keeps focus.
Charts are hand-built SVG strings (`drawChart`, `histCard`).

Deep links via the URL hash are handled by `applyHash()`: `#v=data.loans`, `#v=guide&open=1`,
`#v=data.assets&edit=holdings:0`, `#v=dash&scope=1`, `#theme=dark`, `#empty=1`, `#imp=1` (loads a sample CSV). They
are used by tests and screenshots.

---

## 4. Event delegation

There are no per-element listeners on rendered content. Handlers on `document` (or `window`) dispatch on attributes:

| Attribute | Handler | Meaning |
|---|---|---|
| `data-tab`, `data-sub` | click | Go to a page |
| `data-act` | click | A named action (list below) |
| `data-add="list"` | click | New draft item in the edit sheet |
| `data-edit="list:id"` | click | Open the edit sheet |
| `data-del="list:id"` | click | Delete with confirm and 10 s undo |
| `data-bind="list:id:field"` | change | Write a field; `data-amt` parses rupees, `data-opt` allows blank |
| `data-lever="key"` / `"returns.cls"` | input | Plan sliders |
| `data-guide`, `data-check` | change | Family file text and checkboxes |
| `data-scope` | click | Person filter |
| `data-whatif`, `data-wirange`, `data-real` | click/change | Plan what-if |
| `data-risk`, `data-qg`, `data-det`, `data-delh`, `data-go` | click | Risk level, quick goal, details row, delete history month, jump to a class |
| `data-imp*` | change/click | Import preview controls |
| `data-vact` | click (voice block) | Voice menu and Talk mode |
| `data-theme-set` | click (capture) | Appearance |
| `data-bkshow` | change | Show/hide password fields |

`data-act` values, grouped:

| Group | Values |
|---|---|
| Lock screen | `unlock`, `lkWho`, `lkForm`, `lkFp`, `lkBio`, `lkRec` |
| Setup wizard (`su*`) | `suStart`, `suNext`, `suBack`, `suLater`, `suSkip`, `suBio`, `suPrint`, `suClean`, `suDone` |
| Sign-in card (`sg*`) | `sgEdit`, `sgCancel`, `sgPass`, `sgMem`, `sgDel`, `sgBio`, `sgBioOff`, `sgRecSave`, `lockNow` |
| Data safety | `export`, `exportXls`, `import`, `rawCopy`, `eraseAll`, `undoOpen`, `twoPlaces`, `pickFolder`, `reconnect`, `disconnect`, `share`, `install`, `print` |
| Edit sheet | `closeSheet`, `doneSheet`, `addSheet` |
| Import | `impStart`, `impPick`, `impGo`, `impOwner`, `impAll`, `impUndo`, `impGoneDel`, `impGoneKeep`, `impCancel` |
| Sample | `keep`, `clear`, `sample` |
| Plan, Check-up, Home | `resetLevers`, `ckFix`, `ckHist`, `ckMonthly`, `ckf`, `mkind`, `nextInsight`, `addHist`, `reviewed`, `ffGo` |
| Ask Roots | `askOpen`, `askClose`, `askSend`, `askQ`, `askStop`, `askClear`, `askMic`, `askSay`, `askFocus`, `askUnfocus`, `askDo`, `askCite`, `askThink`, `askCopy`, `askVote`, `askRetry`, `aiOpen`, `aiCheck` |
| Legacy v1 lock | `setLock`, `removeLock` (still used by `smoke.js`) |

While `locked`, the click handler returns after the lock-screen, backup and erase actions; everything else is ignored.
`menuCmd()` also ignores every menu command while locked, during setup, or when a `<dialog>` is open.

---

## 5. Storage, record format and encryption

### 5.1 Where things are written

| Place | Content | Code |
|---|---|---|
| `localStorage["family-networth-v1"]` | The record (same text as `roots.json`) | `persist()` |
| `localStorage["family-networth-v1-before"]` | Safety copy taken before a backup is opened (`stash()`), for "Undo: bring back what was here" | `SAFE` |
| `localStorage["roots-ai-model"]` | The chosen model name | `ask` |
| `sessionStorage["suLater"]` | "Not now" on the setup wizard | `suAct` |
| IndexedDB `family-networth` / `kv` / `dir` | Folder handle for "Save to your own folder" | `idb*` |
| `<userData>/Roots data/roots.json` | The record | `host.js` |
| `<userData>/Roots data/daily/roots-YYYY-MM-DD.json` | One copy per day, last 30 kept | `host.js` |
| `<userData>/Roots data/touchid.json` | Touch ID blobs per slot | `lock.js` |
| `<userData>/Roots data/reminded.json` | Which reminders were shown today (30 days kept) | `remind.js` |
| `<userData>/theme.json` | `{theme}` | `main.js` |
| Chosen folder: `family-networth.json` + `backups/family-networth-YYYY-MM-DD.json` | Optional mirror | `writeFolder()` |

`<userData>` is `~/Library/Application Support/Family Net Worth/` (set in `main.js` so the rename to Roots kept old
data). Files are written with mode `0600` via a `.tmp` file and `rename`; `Roots data/` and `daily/` are `0700`.

### 5.2 Record format

Plain (sign-in off):

```json
{ "app": "family-networth", "v": 1, "savedAt": 1765500000000, "state": { … } }
```

Sealed by `seal()`. Header fields are always in clear text:

```json
{
  "about": "Backup of the Roots app. To open it: …",
  "app": "family-networth",
  "v": 2,
  "savedAt": 1765500000000,
  "who": "Asha",
  "enc": 2,
  "kid": "i…",
  "slots": [
    { "id": "i…", "k": "pass", "n": "Asha",   "s": "<salt b64>", "i": 600000, "v": "<iv b64>", "w": "<wrapped key b64>", "at": 1765… },
    { "id": "i…", "k": "rec",                  "s": "…", "i": 600000, "v": "…", "w": "…", "at": … },
    { "id": "i…", "k": "mem",  "n": "Spouse", "s": "…", "i": 600000, "v": "…", "w": "…", "at": … }
  ],
  "iv": "<12-byte IV b64>",
  "data": "<AES-GCM ciphertext of JSON.stringify(state), b64>"
}
```

Legacy v1 lock: `{…head, "v":1, "enc":1, "salt":"…", "iv":"…", "data":"…"}`, key = PBKDF2-SHA256(password, salt,
310,000) → AES-GCM-256.

### 5.3 Keys

```mermaid
flowchart LR
  rnd["crypto.getRandomValues(32)"] --> dk["Data key (raw, 32 bytes)<br/>sec.raw"]
  dk --> aes["AES-GCM-256, random 12-byte IV per save"] --> data[record.data]
  subgraph slot["each slot"]
    sec["secret: passphrase, member passcode,<br/>or 24 recovery words (normalised)"] --> kek["PBKDF2-SHA256<br/>16-byte salt, 600,000 iterations"]
    kek --> wrap["AES-GCM encrypt(dk), 12-byte IV"] --> w[slot.w]
  end
  dk --> slot
  dk -- "base64, Touch ID on" --> ss["safeStorage.encryptString<br/>→ touchid.json"]
```

| Function | Purpose |
|---|---|
| `kekOf(secret, salt, iter)` | PBKDF2 → non-extractable AES-GCM key |
| `slotMake(k, secret, raw, extra)` | New slot wrapping `raw` |
| `slotOpen(slot, secret)` | Unwrap → `Uint8Array(32)`; throws on wrong secret (GCM tag) |
| `keyUse(raw, slots, kid)` | Import `raw` as the session key, `sec.v = 2` |
| `keyDrop()` | Zero `sec.raw`, clear the session |
| `recOpen(rec, raw)` | Decrypt `rec.data` |
| `normRec(s)` | Recovery words: lower case, letters only, single spaces |
| `recWords()` | 24 words from `RWORDS` using random bytes |

Slot kinds: `pass` (one; the owner's passphrase, strength checked by `passScore() ≥ 3`), `rec` (one, optional),
`mem` (one per family member, passcode ≥ 8 characters). Changing the passphrase or recovery key replaces that slot
only; the data key does not change, so older backup files still open with the old secrets.

### 5.4 Opening and migration

`readRec(rec)` (used for backups and folder files):

1. Not an object → `invalid`. No `app` field but has `holdings` and `members` → a raw old export, accepted.
2. `app` ≠ `family-networth` → `otherapp`; `v > 2` → `newer`.
3. `enc` missing → plain.
4. `enc === 2` → if `kid` matches the open session, reuse the key; else ask for a secret and try every slot.
5. `enc === 1` → PBKDF2 with the stored salt.

`signIn()` on the lock screen: v2 tries the chosen person's slot; v1 decrypts with the password, then creates a new
random data key and a `pass` slot with the same password and calls `opened(st, 'migrated')`, which saves (now v2) and
shows a toast suggesting a recovery key and Touch ID.

### 5.5 Touch ID (`lock.js`)

| Step | Detail |
|---|---|
| Enrol | `bio:enroll(slotId, b64(raw))` → Touch ID prompt → `safeStorage.encryptString` → `touchid.json` `{people: {slotId: {enc, passAt, at}}}` |
| Unlock | Refused with `week` if the passphrase was not typed in 7 days, `restart` if it was typed before the last boot (`Date.now() − os.uptime()`), `off` if not enrolled; else Touch ID prompt → `decryptString` → key |
| `changed` | `decryptString` failed (Keychain item changed): the page removes the enrolment and asks for the passphrase |
| `bio:passOk` | Called after every successful passphrase or passcode sign-in: resets `passAt` |

### 5.6 Auto-lock

`lockNow(why)` waits for pending saves, re-reads the stored record, closes Ask Roots and clears its log, drops the
draft and edit sheet, calls `keyDrop()`, sets `state = null`, `locked = rec`, and renders the lock screen. Triggers:

| Trigger | Source |
|---|---|
| Screen locks / Mac sleeps | `powerMonitor` `lock-screen` / `suspend` → `host:lock` |
| Idle for `lockAfter` minutes | `idleCheck()` on a 15 s page timer, on window focus and visibility change, and on the main-process `host:tick` (every 15 s, because background page timers are throttled) |
| Hidden longer than `lockAfter` | `visibilitychange` |
| Menu View › Lock Roots (⌃⌘L), palette, Lock now button | `menuCmd('lock')`, `lockNow('button')` |

Activity = `pointerdown`, `keydown`, `wheel`, `mousemove` (capture). Closing the window quits the app, so the next open
always starts locked.

---

## 6. IPC: every channel and every bridge call

### 6.1 `window.rootsHost` (preload.js) → channel

| Bridge call | Channel | Kind | Handler | Returns |
|---|---|---|---|---|
| `mac` | — | constant `true` | — | — |
| `theme.get()` | `theme:get` | invoke | main.js | `'system'\|'light'\|'dark'` |
| `theme.set(t)` | `theme:set` | invoke | main.js (main window only) | new theme |
| `report.pdf(html)` | `report:pdf` | invoke | report.js (main window only) | `{ok, path}` / `{cancelled}` / `{ok:false, error}` |
| `report.reveal()` | `report:reveal` | invoke | report.js | boolean |
| `onCommand(f)` | `host:cmd` | main → page | — | command string |
| `setMenuPeople(names)` | `menu:people` | send | main.js (main window only) | — |
| `setReminders(list)` | `remind:set` | send | remind.js (main window only) | — |
| `load()` | `data:load` | **sendSync** | host.js | record text or `null` |
| `save(text)` | `data:save` | invoke | host.js | `{ok, at, copies}`; refuses empty or > 50 MB |
| `erase()` | `data:erase` | invoke | host.js | deletes `Roots data/` |
| `info()` | `data:info` | invoke | host.js | `{path, at, copies}` |
| `reveal()` | `data:reveal` | invoke | host.js | shows the file in Finder |
| `plainCopies()` | `data:plain` | invoke | host.js | number of daily copies without `"enc":` |
| `dropPlainCopies()` | `data:dropPlain` | invoke | host.js | number removed |
| `bio.status()` | `bio:status` | invoke | lock.js | `{can, people:{id: 'ready'\|'week'\|'restart'}}` |
| `bio.enroll(who, keyB64)` | `bio:enroll` | invoke | lock.js | `{ok}` / `{ok:false, why}` |
| `bio.unlock(who)` | `bio:unlock` | invoke | lock.js | `{ok, key}` / `{ok:false, why}` |
| `bio.passOk(who)` | `bio:passOk` | invoke | lock.js | `true` |
| `bio.remove(who)` | `bio:remove` | invoke | lock.js | `'*'` removes all |
| `onLock(f)` | `host:lock` | main → page | — | `'screen'\|'sleep'` |
| `onTick(f)` | `host:tick` | main → page | — | system idle seconds |
| `ai.status()` | `ai:status` | invoke | host.js | `{running, provider, name, whisper, models:[{id,size,audio}]}` or `{running:false, installed}` |
| `ai.openApp()` | `ai:open` | invoke | host.js | opens Ollama.app or LM Studio.app |
| `ai.chat(opts, onChunk)` | `ai:chat` | send | host.js | stream id; chunks on `ai:chunk` |
| — | `ai:chunk` | main → page | — | `{id, text}` … `{id, done, error?}` |
| `ai.stop(id)` | `ai:stop` | send | host.js | aborts the fetch |
| `ai.transcribe(wavB64, model)` | `ai:transcribe` | invoke | host.js | `{text}` / `{error}`; refuses > 8 MB base64 |
| `mic.ask()` | `mic:ask` | invoke | host.js | microphone allowed? |
| `voice.list()` | `voice:list` | invoke | voice.js | `{voices:[{engine,id,name,lang,quality,recommended}]}` |
| `voice.speak(text, opts)` | `voice:speak` | invoke | voice.js | `{audio (b64 WAV), mime, engine, voice, ms}` / `{error}` |
| `voice.better()` | `voice:better` | invoke | voice.js | opens System Settings › Spoken Content |

### 6.2 `host:cmd` command strings (main → page)

`go:dash`, `go:data`, `go:proj`, `go:sugg`, `go:guide`, `go:safe` (and `go:tab.sub` from reminders), `scope:N`,
`settings`, `import`, `addInvestment`, `backup`, `exportPdf`, `exportXls`, `print`, `ask`, `lock`, `help`,
`themeChanged`. Handled by `menuCmd()`.

---

## 7. Main-process modules

### 7.1 `main.js`

- Moves `userData` to `~/Library/Application Support/Family Net Worth` unless a test already set it.
- Registers `app://` as standard, secure, fetch-capable; `serve()` maps `app://family/<path>` to `desktop/www/<path>`
  and refuses anything that normalises outside `www` (403) or another host (404).
- Single instance; second launch focuses the window.
- Window: 1240×860 (min 380×560), `titleBarStyle: 'hiddenInset'`, sidebar vibrancy, transparent background,
  `contextIsolation`, `sandbox`, `nodeIntegration: false`, `spellcheck: false`, `devTools: !app.isPackaged`,
  `setContentProtection(true)`.
- `guard(w)`: deny `window.open`; block navigation away from the current page; `openElsewhere()` opens
  `app://family/…` in a sandboxed child window (also content-protected) and `http`, `https`, `mailto` with the
  default app.
- Network: `ses.webRequest.onBeforeRequest` cancels any URL not matching `^(app|file|blob|data|devtools|chrome):`.
- Permissions: request handler allows `fileSystem` and `media` when every requested type is `audio`; check handler
  allows `fileSystem` and non-video `media`.
- `will-download`: save dialog starting in Downloads (used by backup and Excel downloads).
- Theme: reads `theme.json`, `theme:get`, `theme:set`, rebuilds the menu, sends `themeChanged`.
- Menus and Dock (see §13). `menu:people` names are trimmed to 8 × 40 characters.
- `window-all-closed` → quit.

### 7.2 `host.js`

- `data:*` handlers (above). `writeAtomic()` = write `.tmp` (0600) then `rename`.
- `SERVERS`: Ollama `127.0.0.1:11434` (`/api/tags`, `/api/show`, `/api/chat`), LM Studio `127.0.0.1:1234`
  (`/v1/models`, `/v1/chat/completions`). `status()` tries each with a 1.5 s timeout, reads model capabilities from
  `/api/show` (cached), marks `audio` models, hides embedding models, and checks for Whisper on `127.0.0.1:8178`.
- `chat()`: Ollama with `stream:true, think:false, temperature 0.3, num_ctx 16384` (retries without `think` on HTTP
  400); LM Studio with `stream:true, temperature 0.3`. Parses NDJSON (Ollama) or SSE `data:` lines (OpenAI style).
- `transcribe()`: Whisper server if chosen, else Ollama `/api/chat` with the WAV as `images:[b64]` and a prompt that
  lists Indian finance words; 90 s timeout; strips `<think>` and quotes.

### 7.3 `lock.js`

See §5.5 and §5.6. `can()` = macOS and `canPromptTouchID()` and `safeStorage.isEncryptionAvailable()`.

### 7.4 `voice.js`

- `normalise(text)`: removes a trailing `GO:` line and Markdown; expands `₹8 L` → "8 lakh rupees", Indian-grouped
  numbers, and acronyms (SIP, EMI, PPF…) so voices read them properly; `indianWords()` for numbers.
- Engines in order unless `opts.engine` is set: `ollama` (a model with the `speech` capability via
  `POST /v1/audio/speech`, Ollama ≥ 0.40.9 per the code comment), `lmstudio` (`/v1/audio/speech` if a server
  answers), `say` (always available). Ollama input is chunked to 4,096 characters; PCM is wrapped as WAV.
- `say`: `sayVoices()` lists voices with quality (Premium, Enhanced, Basic); `rankSay()` prefers `en_IN`, then
  `hi_IN`, `en_GB`, `en_US`, then quality; Devanagari text prefers `hi_IN`. Output is rendered to a temp WAV file and
  returned as base64.
- The page passes `{engine:'say', voice}` once the user picks a voice in the panel; before that the automatic order
  applies.

### 7.5 `remind.js`

See §14.

### 7.6 `report.js`

See §11.

### 7.7 `build.mjs`

1. Delete and re-copy `../www` → `desktop/www` (skips `sw.js` and `.DS_Store`). `--copy-only` stops here.
2. `sips` + `iconutil`: `build/icon-1024.png` → `build/icon.icns`.
3. `@electron/packager`: `darwin`, arch from `--arch` or the host, `asar`, `prune`, bundle ID
   `app.familynetworth.tracker`, `NSMicrophoneUsageDescription`, ignores tests, `build/`, `dist/`, `README.md`.
4. `codesign --force --deep --sign <identity>` (default `-`, ad hoc) and `codesign --verify --deep --strict`.
5. `ditto` into a staging folder with an `/Applications` link, `hdiutil create -format UDZO` → `dist/Roots <arch>.dmg`.

---

## 8. Calculation engine

All functions read `state` directly; most accept no arguments.

### 8.1 Totals and buckets

| Function | Result |
|---|---|
| `totals(holdings, loans)` | `{assets, debt, net, monthly}` |
| `byBucket(holdings)` | ₹ per bucket (`equity`, `debt`, `realestate`, `gold`, `cash`, `other`) using `CLASSES[cls].mix` (e.g. hybrid funds 65/35, NPS 50/50) |
| `portion(x, scope)`, `scoped(list, scope)` | Person view: whole items owned by that person plus their `split` share of Shared items; `'joint'` = unassigned share |
| `snapshot()` | On each save, writes this month's `{ym, net, assets, debt}` into `history` (not for the sample) |

### 8.2 Budget, emergency fund, protection

| Function | Rule |
|---|---|
| `budget()` | Must-pay and optional spending, EMIs, monthly investing (PF/NPS counted as cut from salary), premiums (savings-plan premiums counted once), take-home income, `saveRate = invested / (take-home + payroll cut)`, money left |
| `emergency()` | Cash, FDs and debt funds of adults; need = 6 × (must-pay + EMIs); deposits in a child's or parent's name are listed but not counted |
| `protection()` | Life need per earner = 10 × yearly income + own loans + share of joint loans; medical need = max(₹10 L, ₹5 L × people) |
| `debtStats()` | EMI / income, debt / assets |

### 8.3 Projection: `simulate(o)`

One monthly path shared by Growth, Retirement, FIRE and Ask Roots.

```mermaid
flowchart TD
  start["month m = 1..N"] --> post{"m == R+1?<br/>(last earner stops)"}
  post -- yes --> rate["non-property growth = postRet"]
  post --> mc{"o.norm and new year?"}
  mc -- yes --> draw["draw one shock per market:<br/>eq, gold, re, debt, other"]
  mc --> ret{"m > R?"}
  ret -- "yes, first month of a year" --> spend["take a year's living costs<br/>(retSpend, inflated)"]
  ret -- "no, some earners stopped" --> gap["take (costs + EMIs + SIPs − income)"]
  spend --> grow
  gap --> grow["each holding: v *= 1+r; add monthly while owner works;<br/>monthly *= 1+stepup each 12 months"]
  grow --> loans["each loan: b = b·(1+r) − EMI<br/>(held flat if EMI ≤ interest)"]
  loans --> goals["goals due this month: take cost from investments"]
  goals --> snap["record nom, real, fin, contrib"]
```

- `R` = month the last earner stops (`workPlan()`); each holding's contributions stop when its owner stops
  (`payStop`). Property is never sold; `take()` draws from non-property holdings pro rata; nothing goes below ₹0.
- Options: `months`, `skipRE` (investments only), `keep` (everyone keeps working), `extra` (what-if SIP), `scope`,
  `norm` + `pre` (Monte Carlo).
- Returns `{nom, real, fin, contrib, N, short, R, out, tookG, tookL, flat}`; `out` = the month money ran out.

`monteCarlo(o)` runs `simulate` 300 times with a seeded PRNG (seed `20261211`, so the band is stable between
renders) and yearly log-normal shocks per market (`VOL`: e.g. equity funds 18 %, stocks 20 %, crypto 60 %, scaled by
`levers.swing`). Returns p10, p50, p90 per month and `lasted` = share of runs that never ran out.

`milestones(series)` finds the month each crore step (1–10, 15, 20 … 1,000 Cr) is first reached.

### 8.4 Retirement, goals, FIRE

| Function | Rule |
|---|---|
| `goalCost(g)` | `today × (1 + infl)^(year − now)` |
| `sipFactor(months, ret, hike)` | Future value of ₹1 a month rising by `hike` yearly |
| `goalSip(g)` | Goals under 5 years: FD rate, flat; later: equity-fund rate with step-up |
| `retSpend()` | Yearly need after retirement = expenses × 12 × `retPct` − rent (100 % if already retired) |
| `needs()` | Corpus = present value of inflating spending over `life − retirement age` at `postRet`, plus goals after retirement discounted to that date; `proj` from `simulate`; `gap`; `extra` = monthly SIP that closes the gap |
| `fire()` | Multiple = 100 / `swr`; Traditional, Lean (must-pay only), Fat (`fatPct`), Coast; the month each is reached on the current path, or later if everyone kept working |

### 8.5 Check-up: `healthChecks()`

Each check: `{key, name, why, have, min, ok (true/false/null), st ('ok'|'low'|'none'|'na'), fix, gap, pri, because, now, aim, r}`.
`ok === null` means "add details first". `pri` orders the "fix first" list.

| key | Check | Pass when | pri |
|---|---|---|---|
| `ef` | Emergency fund | quick money ≥ 6 × (must-pay + EMIs) | 3 |
| `med` | Medical cover | health cover ≥ max(₹10 L, ₹5 L × people) | 2 |
| `life` (one per earner) | Life cover | term + endowment cover ≥ 10 × income + loans | 1 if others depend on them, else 8 |
| `acc` | Accident cover | ≥ 5 × yearly take-home of all earners | 9 |
| `emi` | Loan EMIs | EMIs ≤ 40 % of income | 4 |
| `save` | Monthly investing | ≥ 20 % of pay (including PF/NPS cut) | 5 |
| `ret` | Money for retirement | projected ≥ corpus | 7 |
| `will` | Will and family details | every item has its Family file details and a Will is noted | 6 |

So a one-earner family sees 8 checks; each extra earner adds one life-cover check. Separately, Home shows a
**9-step getting-started list** (`nextSteps()`): family, investments, take-home pay, monthly SIPs, expenses,
insurance, nominees and details, sign-in, backup.

Investment mix (`target(age, risk)`): equity = clamp(105 − age + risk shift, 20 %, 75 %), debt = 85 % − equity, gold
10 %, cash 5 %. `vSugg()` also picks a stage by money outside property (under ₹25 L, ₹25 L–1 Cr, ₹1–5 Cr, above).

### 8.6 Family file completeness

`itemNeeds(list, x)` says which detail boxes a family needs for each kind (e.g. property: where the sale deed is;
crypto: where the recovery phrase is, never the phrase); `needsNom()` and `nomOK()` handle nominees; `missing()` lists
what is left; `complete()` feeds the `will` check. `CLAIM[cls]` holds the four-part "whom to contact, what to bring,
what to ask for, note" text for each kind.

---

## 9. Statement import

| Step | Function | Detail |
|---|---|---|
| Sniff | `impLoad(file)` | Empty → `empty`; `%PDF` or `.pdf` → `pdf`; `D0 CF` (OLE, old `.xls` or password-protected) → `xls`; `PK` → xlsx; else text (UTF-8, or UTF-16LE with BOM); HTML/XML text → refused |
| CSV | `parseCsv(text)` | Chooses `,` `;` or tab by which gives the most consistent column counts in the first 60 lines; handles quotes and `""` |
| XLSX | `readXlsx(buf)` | Finds the End of Central Directory (`0x06054b50`), walks central-directory entries, inflates with `DecompressionStream('deflate-raw')` (or reads stored entries), parses `sharedStrings.xml`, `workbook.xml` and each `xl/worksheets/sheetN.xml` with `DOMParser`; cell refs (`A1`) give column positions; types `s`, `inlineStr`, `str`, `b`, `e`, numbers |
| Header | `impDetect(rows)` | Scans the first 80 rows; maps fields (`isin`, `folio`, `sub`, `cat`, `amc`, `src`, `invested`, `avg`, `value`, `ltp`, `qty`, `name`) by exact then partial header match (`FIELD_KEYS`), skipping P&L/return/% columns for numbers; needs `name` and `value` or `qty`; best score wins; every sheet that matches is used |
| Bank statement | | Date + narration + balance columns → `bank` error |
| Manual map | | No match → the user maps columns by hand |
| Rows | `impRows`, `impItems`, `impClass`, `impKind` | Amount parsing via `numRaw` (handles `Rs.`, `INR`, `/-`, `(1,234)` negatives); value from value, or qty × price; kind (share or fund) from headers or row text; class guess (`stocks`, `eqmf`, `hybmf`, `debtmf`, `gold`) |
| Plan | `impPlan`, `impCalc` | Owner ("In whose name?" must be chosen when there are 2+ people), combine duplicates, rows not in this file from the same layout (`sig` hash of headers) can be removed |
| Apply | `applyImport()` | Adds or updates holdings, tags them with `imp`, keeps `IMP_KEEP` fields; `impUndo()` restores |

Groww's holdings layout is recognised by name (sets "where it is kept"). Others are handled by the generic matching.

---

## 10. Excel writer (`/* v5: excel */`)

| Function | Detail |
|---|---|
| `XL_CRC`, `xlCrc(bytes)` | CRC-32 table (polynomial `0xEDB88320`) |
| `xlZip(files)` | Writes local headers, stored (method 0, no compression) data, central directory and end record; UTF-8 name flag `0x0800`; returns a `Blob` with the xlsx MIME type |
| `xlSheet(cols, rows)` | Frozen header row, column widths, cell kinds: `t` text (inline string), `r` rupees, `n` number, `p` percent, `d` date (Excel serial), `y` year |
| `xlBook(sheets)` | `[Content_Types].xml`, `_rels/.rels`, `docProps/core.xml`, `xl/workbook.xml`, rels, `xl/styles.xml` (number format with Indian grouping `##,##,##0` by magnitude, `d mmm yyyy`), one sheet per list |
| `xlSheets()` | Summary, Investments, Loans, Insurance, People, Income, Expenses, Goals, People to call, Bills and auto-pay, Net worth history, Family file notes |
| `exportExcel()` | First time: warning that the file is not locked (`state.xlsOk`); downloads `Roots data <d MMM yyyy>.xlsx` through `will-download` |

---

## 11. Family Report PDF

```mermaid
sequenceDiagram
  participant P as Page
  participant R as report.js
  participant W as Hidden BrowserWindow
  P->>P: first time: "This PDF is not locked" (state.pdfOk)
  P->>P: reportHTML(): one document, inline CSS,<br/>CSP default-src 'none'; style-src 'unsafe-inline'; img-src data:
  P->>R: report:pdf(html)
  R->>R: sender is main window? size ≤ 50 MB?
  R->>W: new window, javascript:false, sandbox, no navigation
  alt base64 < 1.5 MB
    R->>W: loadURL(data:text/html;base64,…)
  else
    R->>W: loadFile(temp .html, 0600), deleted afterwards
  end
  R->>W: printToPDF(A4, margins, footer "Roots Family Report · date · page x of y")
  R->>P: save dialog (Downloads, "Roots Family Report – d MMM yyyy.pdf")
  R->>R: write PDF 0600, remember path for "Show in Finder"
```

Sections: cover (net worth, mix bar), summary, what you own, loans, insurance, Check-up, Plan, Family file, and "first
steps if one of us passes away". Without the Mac app, `exportReport()` falls back to `window.print()`.

---

## 12. Ask Roots

### 12.1 Model discovery

`aiCheck()` → `ai:status`. If the saved model is missing, it picks the largest model up to 12 GB that is not a
coder, embedding or vision model, else the smallest. The empty state suggests `ollama pull gemma3`; the speech
messages suggest `ollama pull gemma4` (a model that can hear). `askEars()` picks the speech model: Whisper if it is
running, else the chosen model if it has `audio`, else the smallest `audio` model (models of 10B+ parameters are
skipped as too slow).

### 12.2 Prompt

`messages = [system, …last 8 turns, user]`. The system message is:

1. `ASK_SYS`: role, "use only these numbers", plain Indian English with ₹ L/Cr, short answers, the not-an-adviser
   line, and the output protocol:
   - `GO: key | label` — one of `home, investments, loans, insurance, people, growth, retirement, goals, budget, checkup, mix, familyfile, backup`
   - `DO: whatif AMOUNT` — ₹5,000–50,000 a month, rounded to ₹5,000
   - `NEXT: q1 | q2 | q3` — always last
2. `# The family's numbers` from `askContext()`: date and units, sample warning, family, net worth, each holding,
   loan, policy, expense, goal, assumptions, last 6 months of history, then computed results (all check-up lines,
   retirement gap, growth path and next crore milestone).
3. `# The screen` from `askPage()`: page name, scope, chart pick, and the visible text of `#main` (≤ 2,500 chars).
4. The picked card's label and text (≤ 1,200 chars) when the user clicked a card's sparkle.

### 12.3 Streaming and rendering

```mermaid
sequenceDiagram
  participant U as User
  participant P as Page
  participant B as preload
  participant H as host.js
  participant O as Model server
  U->>P: askSend(q)
  P->>P: push user + empty assistant entry {t0, stage:0}<br/>start "thinking" phrases (askPhrases, every 1.9 s)
  P->>B: ai.chat(opts, onChunk) → id
  B->>H: ai:chat {id, provider, model, messages}
  H->>O: POST (stream)
  O-->>H: NDJSON / SSE lines
  H-->>B: ai:chunk {id, text}
  B-->>P: onChunk → a.text += text, stage 2, askPaint()
  U-->>P: Esc / Stop → ai:stop(id) → AbortController.abort()
  H-->>P: ai:chunk {id, done, error?}
  P->>P: stage 3; askSplit(): strip <think>, pull GO/DO/NEXT;<br/>askMd(); askCite() links ₹ amounts to items
```

- The "thinking" box shows three steps (reading the page, looking at numbers, writing) and the time taken; any
  `<think>…</think>` text from the model is shown inside it.
- Action buttons (`askActOf`) only open a page or set the Plan what-if amount; nothing else can be triggered by
  model output.
- Answer tools: copy, read aloud, thumbs up/down (kept in memory only), retry; ↑ in an empty box edits the last
  question.
- Locking clears the conversation.

### 12.4 Voice pipeline

```mermaid
sequenceDiagram
  participant U as User
  participant P as Page
  participant H as host.js
  participant V as voice.js
  participant O as Ollama (audio model)
  U->>P: mic button, ⌥Space (hold), or Talk mode
  P->>H: mic:ask (macOS permission)
  P->>P: getUserMedia(audio) → ScriptProcessor 4096<br/>RMS level, stop after ~1.3–1.6 s quiet or 45 s
  P->>P: askWav(): downsample to 16 kHz mono 16-bit WAV, base64
  P->>H: ai:transcribe(wav, model)
  H->>O: /api/chat {images:[wav], prompt: "Transcribe…"}
  O-->>H: text
  H-->>P: {text}
  P->>P: askSend(text)
  loop while the answer streams (vFollow, every 150 ms)
    P->>P: vSplit(): finished sentences only<br/>(skips "Rs.", "e.g.", "1.", "5.5 lakh. and")
    P->>V: voice:speak(sentence, {engine:'say', voice, speed})
    V-->>P: WAV (base64)
    P->>P: vSpeaker plays in order, synthesising one ahead
  end
  P->>P: Talk mode: when speech ends, listen again
```

Talk mode (`vmOpen` … `vmEnd`) is a dock inside the Ask panel with a level orb, the live transcript and the sentence
being spoken; Stop cuts speech and the stream and listens again; Mute stops the microphone. Without the Mac bridge,
`vFallbackSay` uses the browser's `speechSynthesis`.

---

## 13. Menus, shortcuts and the command palette

| Menu | Item | Shortcut | Command |
|---|---|---|---|
| Roots | Settings… | ⌘, | `settings` (Backup page, Sign-in card) |
| File | Import Statement… | ⌘I | `import` |
| File | Add Investment | ⌘N | `addInvestment` |
| File | Save Backup… | ⌘S | `backup` |
| File | Export Family Report (PDF)… | ⇧⌘E | `exportPdf` |
| File | Export to Excel… | ⌥⌘E | `exportXls` |
| File | Print… | ⌘P | `print` |
| View | Whole family / each person (up to 8) | ⌥⌘1 … ⌥⌘9 | `scope:N` |
| View | Ask Roots | ⌘J (handled by the page; shown only) | `ask` |
| View | Lock Roots | ⌃⌘L | `lock` |
| View | Appearance › Same as this Mac / Light / Dark | — | `theme:set` |
| View | Reload (unpackaged only), zoom, full screen | standard | roles |
| Go | Home, My money, Plan, Check-up, Family file, Backup | ⌘1 … ⌘6 | `go:*` |
| Window, Edit | standard roles | standard | — |
| Help | Roots Help | — | `help` (Family file) |
| Dock | Ask Roots, Add Investment, Save Backup… | — | |

In-page keys: ⌘K palette (↑↓, ↵, Esc), ⌘J Ask Roots, Esc closes the sheet/panel/stops an answer, ⌥Space push-to-talk
in the Ask panel, ↵ moves to the next field in the edit sheet, Tab is trapped inside the edit sheet.

Before sending a command, `main.js` runs `executeJavaScript('0', true)` so the page has user activation (the file
picker for Import needs it).

The palette (`palAll`) lists pages, the family's items (with amounts), and actions; with a query it filters by all
words and always ends with "Ask Roots: “query”". Dropping a file anywhere on the window opens the import.

---

## 14. Reminders

```mermaid
flowchart LR
  s[save / render] --> ss["shellSync() (400 ms debounce)"]
  ss --> sr["shellReminders(): policies renewOn (rolled yearly),<br/>endsOn/endDate/maturesOn; holdings endsOn/maturesOn/dueOn;<br/>loans endsOn/endDate; next 400 days; ≤ 200"]
  sr -- "remind:set {id, title, body, due, go}" --> rm[remind.js setList]
  rm --> chk["check(): hourly and on resume"]
  chk --> n["Notification at 7, 3, 1, 0 days,<br/>once per item per day (reminded.json)"]
  n -- click --> go["focus window, host:cmd go:tab.sub"]
  rm --> badge["Dock badge = items due in 0–7 days"]
```

No amounts: both the page (`nm()`) and `remind.js` (`clean()`) strip `₹`/`Rs`/`INR` amounts from titles. The list is
kept in memory in the main process and is empty until the page is unlocked; `body` is always "Open Roots to see the
details."

---

## 15. Appearance

`nativeTheme.themeSource` ∈ `system`, `light`, `dark`, saved in `<userData>/theme.json` outside the encrypted data so
the lock screen matches. Set from View › Appearance, the palette, or the Appearance card (`themeCard`). CSS follows
`prefers-color-scheme`, which Electron drives from `themeSource`.

---

## 16. Number formatting

| Function | Behaviour |
|---|---|
| `fmt(n)` | ≥ ₹99.95 L → `₹x.xx Cr`; ≥ ₹99,999.5 → `₹x.xx L`; else `₹12,345` with `en-IN` grouping; negative uses `−` (U+2212) |
| `trim(x)` | 2 decimals under 10, 1 decimal under 99.95, then whole numbers with grouping; trailing zeros removed |
| `parseAmt(t)` | Accepts `₹`, `Rs`, `INR`, `/-`, `rupees`; suffixes `cr`/`crore`, `l`/`lac`/`lakh`, `k`/`thousand`; commas only in Indian (`1,00,000`) or Western (`100,000`) grouping; returns `null` if unreadable |
| `amtTxt(v)` | Value shown in an amount field: `en-IN` grouping |
| Excel | Number format switches grouping at 1 L and 1 Cr |
| Speech | `voice.js` and `vFallbackSay` read `₹8 L` as "8 lakh rupees" |

Dates use `toLocaleDateString('en-IN', …)`.

---

## 17. Error handling

| Situation | Behaviour |
|---|---|
| Save to `localStorage` fails (full) | `saveFailed()` sets `saveErr='full'`, shows the status, retries |
| Stored copy changed by another window | `twoPlaces()` asks which to keep before writing |
| `data:save` invalid | Main returns `{ok:false}`; page catches |
| Wrong passphrase / slot | AES-GCM tag fails → "That is not right" message |
| Backup from another app, newer version, damaged | `readRec` throws `otherapp`, `newer`, `damaged:…`; shown in plain words |
| Touch ID cancelled, a week passed, restart, Keychain changed | `why` codes `cancelled`, `week`, `restart`, `changed`, `none`, `off` → passphrase form with a note |
| Model app not running / no models / stopped mid-answer | Empty states with "Open Ollama" and "Check again"; `ECONNREFUSED` → "Ollama stopped running." |
| No model can hear | Note suggesting `ollama pull gemma4` or macOS dictation |
| Microphone refused | Note pointing to System Settings › Privacy and Security › Microphone |
| Import errors | `IMP_ERR` messages (`empty`, `pdf`, `xls`, `bank`, `none`) |
| Field errors | `numCheck()` and `FM_RANGE` per field; message under the field, value not saved |
| Unreadable amount | "Could not read “…”. Type it like 25,00,000 or 25 lakh." |
| Delete | Confirm when it has an amount or details; toast with Undo (10 s) |
| PDF / Excel failure | Toast with the error message |
| Calculations inside Ask context and report | Wrapped in `try`; a failing section is left out |

There is no crash reporter and no logging to disk.

---

## 18. Tests

All of them run the real `main.js` in Electron with `userData` set to a new temporary folder, drive the page with
`webContents.executeJavaScript`, and save screenshots with `capturePage()` (to `SMOKE_OUT` if set, else the temp
folder).

| Script | Command | Checks |
|---|---|---|
| `smoke.js` | `npm run smoke` | Page loads on `app://`, secure context, WebCrypto, `localStorage`; keep the sample; legacy password lock; stored record is encrypted; a `fetch('https://example.com')` from the page is **blocked**; reload shows sign-in; sign in; console errors and failed requests listed |
| `signin-smoke.js` | `npm run signin-smoke` | Setup refuses a weak passphrase; 24 words shown; wrong check words refused; data locked (v2) on disk with no amounts or holding names; every daily copy locked; file mode 600; family passcode; screen-lock event locks and clears key and state; Ask hidden while locked; "Who's opening" lists both; wrong passcode refused; idle lock after 1 minute; recovery key opens and forces a new passphrase; restart opens locked; old passphrase fails, new one works; a backup made now opens with the new passphrase. Prints `PASS`/`FAIL`; sets exit code 1 on failure |
| `import-smoke.js` | `npm run import-smoke` | Statement import with made-up broker files and about 30 broken ones, two people, re-imports and Undo |
| `insurance-smoke.js` | `npm run insurance-smoke` | Policy PDFs: made-up papers, fields read, encrypted store, locked viewer, Ask passages (`AI=1` adds the model step) |
| `plan-smoke.js` | `npm run plan-smoke` | The plan blocks of §19 on the sample family and made-up families: pots, retirement, mix, returns, rules, statements, tax, plans, loans, funds, spending, the file ledger and Ask changes. Its last check (`p4-docs`) fails when a block marker in `www/index.html` is missing from this file or from `AGENTS.md`, or when `site/compare.html` loads anything remote or names a bank. Prints `n of n passed`; exit 1 on failure |
| `ask-smoke.js` | `npm run ask-smoke` | Needs Ollama or LM Studio running. Model status; panel on every page; chips; focus a Check-up card and ask; GO button navigates; optional `SPEECH=/path/file.wav` transcription; read-aloud returns audio; panel closes; phone-width sheet screenshot |

There are no unit tests for the calculation engine yet; `plan-smoke.js` checks the shared figures end to end. See [DEVELOPMENT.md](DEVELOPMENT.md).

## 19. Plan blocks (build plan 3, Waves 0 to 4)

The work after 1.2.3 lives in marked blocks in `www/index.html`. Most blocks have a CSS part (before the first
`</style>`) and a JS part (before `function pageHead(){`), marked `/* p3-<name> css */ … /* p3-<name> css end */` and
`/* p3-<name> js start */ … /* p3-<name> js end */`; a few have only one (`p3-w0` and `p3-lead` have no CSS part,
`p3-lead-ui` has no JS part). Short `/* p3-<name>: … */` comments mark one-line changes inside older functions (most
of `p3-w0` and part of `p3-fix1` are such comments). Wave 4 blocks use `p4-<name>`; §19.4 lists the five Wave 4 areas
that change `www/index.html` (written from their branches on 19 Dec 2026, before they merge). A new `p4-<name>` adds its
row there and in `AGENTS.md`; `plan-smoke.js` checks that every marker is named in both files.

### 19.1 Rules every block keeps

- **One owner per figure.** Each new number has one function that works it out (`potPlan`, `retirePool`, `mixNow`,
  `retOf`, `rule` …); pages, briefs, Ask Roots and the Family Report all call it, never a copy.
- **Extend by wrapping.** `{const o=fn; fn=function(){ … o.apply(this,arguments) … }}` keeps the old behaviour; a
  block never edits another block's function body.
- **Optional state.** New fields are optional and read as `state.x||…`. `hydrate(p)` is `Object.assign(defaults(),p)`,
  so an older record opens unchanged and a newer one keeps fields it does not know. One migration exists:
  `p3V:1` gives every holding a `src` from any date already stored. `hydrate` is also wrapped by `kindsMigrate`,
  the p3-holdings sync (`hdSync`) and p3-files (`flNoNames`, which clears file names from an older ledger).
- **How it is saved.** Everything new lives in the one record (`state`) and goes to disk only through `save()` →
  `persist()`: `roots.json` plus the daily copies, sealed with AES-256-GCM when sign-in is on (§5). No block uses
  `localStorage` or a file of its own. Passwords for a locked statement PDF or a locked copy are used once in memory
  and never kept. Lists are capped (noted below) so the record stays small.
- **Copy.** Never names a fund, share, insurer, bank or company; never "buy / sell / best / recommended"; "adviser"
  only as "SEBI-registered investment adviser"; tax lines say "as of FY 2026-27 · to check with a CA".

### 19.2 Wave 0: the shared base (`p3-w0`)

Owner functions that every later block reads:

| Function | Gives | Reads |
|---|---|---|
| `assumptions()`, `assume(k)` | Return, price-rise and tax assumptions, the family's own over the defaults | `state.assume`, `state.levers` |
| `potPlan()`, `suggestPots()`, `potFrom(g)`, `potMode()` | Money set aside for each goal, and what is left for the emergency box | `g.pot {from:[{h,amt}],pri,latest}` |
| `retirePool()` | Money that counts towards retirement (with `retCounts`/`retNot`, p3-fix1) | holdings, `h.backBy` |
| `simulate({gaps,events})` | The year-by-year projection with gaps and life events | §8.3 |
| `mixNow()` | Today's mix by kind, the one source for Our mix, briefs and the Family Report | holdings |
| `xirr()`, `holdFlows(h)`, `retOf(h)`, `retIn(list)` | Yearly return from dated money in and out | `state.txns` |
| `fresh(h)`, `applyPrices()` | How old a figure is; values from a dropped price file | `h.src {how,at,file}`, `state.prices {asOf,nav}` |
| `RULES`, `rule(key,date)` | India rules by date (limits, rates, yardsticks) | `state.rules` |
| `snapNow()` | A dated copy of the key figures for reviews | — |
| `withScenario(patch,fn)` | Runs any owner function on a copy with a plan's changes | — |
| `ownersOf(h)`, `setOwners(h,list)`, `firstHolder(h)` | Two or more owners with shares | `h.owners` |
| `askNamed()`, `askGuard()`, `askCalm()` | Ask Roots never-names check and calm wording in a fall | — |

State added in `defaults()`: `assume`, `prices`, `rules`, `reviews [{at,snap}]`, `scenarios`, `txns
{h,d,kind,units,amt,nav,src}`, `policy {mix,band,fall,signed}`, `p3V`. New policy kind `ci` (serious illness).

### 19.3 Waves 1 to 3 and the Wave 4 hand-offs

| Marker | Pages | Owner functions (wrapped) | State it adds (all in the record) |
|---|---|---|---|
| `p3-review` | Check-up › Review | `j6NewList`, `j6Judged`, `j6Save` (wraps `cuReview`, `revCard`) | pushes `{at,name,snap,x,todo,judged,of}` to `state.reviews` |
| `p3-journey` | First screen, setup questions | `j2*` (wraps `obBody`, `vOb`) | writes `g.pri`, `m.retire`, `m.risk`, `m.fall`, `state.onboard` |
| `p3-pots` | Goals, Your plan | `potGoals`, `gPri`, `gLatest`, `potApply`, `potFit` (wraps `ypLines`, `mbCells`, `goalsView`, `fmField`, `sheetHTML`, `render`, `renderNeedsOut`, `ypView`) | `g.pot` |
| `p3-fresh` | Investments › Holdings | `frx*`, `prcApply`, `prcUndo` | `h.src` (`typed`/`statement`/`prices`/`checked`), `state.prices` |
| `p3-trust` | "How" panels; What Roots assumes (`needs.assume`); markets-fell card | `h4*`, `b3Policy`, `b3NoteFall`, `b3Seen` | `state.assume`, `state.assumeAt`, `state.policy.fall {rules,wait}`, `policy.signed`, `state.moments.fall` |
| `p3-returns` | Holdings, person and family returns | `rtYard`, `rtCard`, `rtCell` | none (reads `txns`; yardsticks from `rule('yard.*')`) |
| `p3-cas` | Investments › Statements | `casLoad`, `casApply`, `casUndo` | `txns`, `impLog`, nominees read from the statement; the PDF password stays in memory |
| `p3-holdings` | Holdings, From what you own (`flow.own`) | `hdByPerson`, `hdIncome(fy)`, `hdSlab`, `hdFileIn(kind,o)`, `hdUndo` (wraps `hydrate`) | `state.hufs [{id,name,karta}]`, `h.huf`, `h.rsu`, `h.fx`, `state.hdAlerts` (≤80), `hdFacts`, `hdFiles`; kinds `pms`, `aif` |
| `p3-lead`, `p3-lead-ui` | Statements | wraps `casApply`, `casUndo`, `inSave`, `inUndo` to call `hdFileIn` | none |
| `p3-rules` | Settings › India rules | `rlFileGo`, `rlExport`, `rlHome`, `ruleMine` | `state.rules[key]=[{value,from,till,source,checked,by,at,file}]`, `state.rulesMeta` |
| `p3-fix1` | Retirement, mix | `mx7FallCap`, `retJewel`, `retCounts`, `retNot` | `h.backBy` |
| `p3-imports` | Statements: EPF, NPS, bank, tradebook | `inParse`, `inApply`, `inSave`, `inUndo`, `inFifo`, `inTradeCalc` | `txns` (src `tradebook`, tagged `imp`), `state.bankSeen`; bank lines kept only if the family ticks "keep each line" |
| `p3-ui-shell`, `p3-ui-flow`, `p3-ui-checkup`, `p3-ui-invest`, `p3-ui-owe`, `p3-ui-plan`, `p3-ui-family`, `p3-ui-forms` | Layout of each page | display only | none |
| `p3-ui-fix-shellforms`, `p3-ui-fix-checkplan`, `p3-ui-fix-investowe`, `p3-ui-fix-flowfamily` | Layout fixes found after the eight UI branches were merged (page heads, focus rings, dark sub-tab pill, narrow bars, wrapping) | display only | none |
| `p3-draw` | Taking money out (`needs.draw`) | `drAccts`, `drMed`, `drRet`, `drShare`, `drBuckets`, `drTax`, `drBand` | `holding.pfEmp`, `state.draw {q:{top,par}}` |
| `p3-life` | Year by year (`flow.years`), cannot work, keep or close a policy, rent or own (`data.prop`), things that apply to us (`guide.apply`) | `lifeYears(o)`, `cannotWork()`, `polCheck(x)`, `homeCheck(x)`, `careFund(o)`, `appliesTo()` | `state.lifeEvents`, `state.lfHome`, `lfFrom`/`lfTerm`/`lfSurr`/`lfMat`/`lfPu` on a policy or holding, `state.applies` |
| `p3-steps` | Our steps (`sugg.todo`), how sure | `osSteps`, `osFound`, `osRoom`, `osSure` | `state.steps {items:{k:{st,seen,who,due,note,at,hist,gone}}, own:[{k,t,at}]}` |
| `p3-handoffs` (Wave 4) | Briefs at the foot of Your plan, the pack (`guide.pack`), a locked copy, the phone page | `hoBrief`, `hoPack`, `hoEvents`, `hoMake`, `hoLock`, `hoFirstMonths`, `hoNoms` | `x.noms` (≤4, with shares), `state.hoPack {at}`, `state.hoCopies [{at,kind,for}]` (≤20), `state.hoQ`. Files go out through `rootsHost.copy.save/share/reveal` (`desktop/handoff.js`); briefs and the pack print through `desktop/report.js` |
| `p3-tax` | Tax (`flow.tax`), Gains (`data.gains`) | `txIn`, `txRegime`, `txFamily`, `txLots`, `txGains`, `txStep`, `txLosses`, `txCaRows`, `txReviewStep` | `state.taxIn {id:{gross,erPf,erNps,basic,hra,rent,health,parents,more123,regime}}`, `state.taxLoss [{id,who,fy,st,lt}]`, `state.taxStep {fy:{id:{k,at}}}` |
| `p3-scen` | Plans (`needs.plans`), Stress tests (`needs.stress`) | `scFigures(patch)`, `scStress()`, `scBase`, `scRun`, `scPast` | `state.scenarios [{id,name,patch,what,at,show}]`, `state.pastYears {name,at,rows}` |
| `p3-loan` | Pay early or invest (`data.prepay`), credit scores | `prepayPlan(o)`, `creditScores()`, `creditRate`, `creditNewLoan` | `state.prepay {loan,extra,regime}`, `state.credit [{id,who,score,d,src,loans,at}]`, `creditChk`, `creditQuote {loan,rate}` |
| `p3-mix` | Our mix: bands, fit and spread, Our money rules, able and willing | `mxBandPts`, `mixBands`, `mixMonth`, `mixMoveTax`, `mixFit`, `mixSpread`, `willOf`, `willFam`, `ableNow`, `mixRetAt`, `mrRules`, `mrExit` | `m.lastFall`, `m.trade`, `m.willPick`, `m.willAt`; `state.policy` gains `made`, `changed`, `printed`, `exit`, `idx` |
| `p3-funds` | Fund score, costs, Inside card on Our mix | `fhScore`, `fhCosts`, `fhOverlap`, `fhInside`, `fhFit` | `state.fundCost {asOf,at,file,per}`, `state.fundLists {hid:{asOf,at,file,eq,rows}}` |
| `p3-spend` | Regular payments, safe to spend, limits | `spRegular`, `spChecks`, `spHealthAside`, `spSafe`, `spLimitsNow`, `spGiveWay` | `state.bankReg` (one-way payee keys, 6 months), `bankSeen` by month, `spLimits` (≤4), `spSpent`, `bankChk`, `bankRemind` |
| `p3-files` | File ledger in Statements; Ask Roots change cards | `flRows`, `flRowInfo`, `flSum`, `flNext`, `flUndoPlan`, `flUndo`, `flRowOf`, `chAmounts`, `chDates`, `chYears`, `chPropose`, `chEffect`, `chApprove`, `chUndo` (wraps `hydrate` with `flNoNames`) | `state.files` (≤400 rows, 2 years, no file names), `state.askLog`, `state.askRem` |

### 19.4 Wave 4 (join-up)

No Wave 4 block adds a state field: each reads the owners above and saves nothing new, so older records open unchanged.

| Marker | Pages | Owner functions (wrapped or changed in place) | State it adds |
|---|---|---|---|
| `p4-engine` | Retirement, Taking money out, Home, Check-up, Our steps and every other reader of `needs()` | `needs()` is now the one retirement answer: the one-pool figure (`needsRaw`) carried through each account's rules and medical costs (`drRet`); it returns `proj`, `corpus`, `gap`, `extra`, `out`, `adj` (pass to `simulate`/`monteCarlo` for the same path), `raw`, `eng`. Also `engRaw()`, `engAdj(X,n)`, `careTermY()`, `penIncome()` (a pension in Money in is netted like rent) | none |
| `p4-agree` | Home, Investments, Check-up › Money box, Your plan, Goals, Loans, Ask Roots | One figure, one owner: `agInv(sc)` (investments total and gain), `agFree()` (money left over each month), `agLoCard()`, `agMonths()`, `agGoalT()`, `agFirst()`. Changed in place: `taxAsOf`, `fundCard`, `loanInfo`, `retireInfo`, `ydHTML`, `mbCells`, `mbSum`, `mbLadder`, `cuLadder`, `ypLines`, `gainCard`, `vDash`, `ownTiles`, `ownTileHTML`, `ownTileFold`, `ownHoldings`, `rtCard`, `planAskLines` | none |
| `p4-home` | Home ("Worth a look"), Check-up › Money box (its fold and the "Look closer" card), Your plan, ⌘K | `hmLooks()` (the lines, ranked), `hmPageList()` (every Wave 3 page by sidebar section), `hmGoTo(k)`, `hmStressWord()` (the stress tests' worst word, worked out once after Home draws) | none (an in-memory cache keyed on a hash of the record) |
| `p4-ask` | Ask Roots on every page | `P4_GO` and `P4_GO_AT` (a GO target for each new page, with what to set before it draws and where to scroll), `p4AskKey()`, `P4_PAGE[key]()` (a few plain-text lines from the page's owner functions), `p4AskLines()`, `askSugg()` (the page's starter questions, which `askChips` and `askNextChips` use); wraps `askGoTo` and `askPage` | none; the model still sees text only, and only the approval-gated `DO:` change can save |
| `p4-learn` | Learn ("Roots' notes"), a "Learn ›" link on each newer page, the Family Report PDF | `rnBook()`, `rnTopics()`, `rnFill(s)` (tax figures from `rule()`, never typed), `rnHelp()`, `rpt4Sections()` (Your plan, Tax, Our money rules, Taking money out); notes in `www/knowledge/roots-notes.js`; wraps `lnTopic`, `lnList`, `vLearn`, `lnOpenTopic`, `lnFull`, `lnTopics`, `lnShelfOf`, `bkNote`, `kbText`, `reportHTML`, `render` | none |
| `p4-e2e-flow` | Income & spending (Summary, Money in, Money out, Tax, Year by year, From what you own), the lock screen, the narrow bar | `e2fCutOk(h)` (PF/NPS is cut from salary only for someone who works), `e2fOwnInc(id)` (pension and bonus get the standard deduction; business and other income added), `e2fPenTax()` (the Tax page's pension estimate, new regime), `e2fW0(name)` (first word that is not a title, via `p4First`); exact edits in `budget`, `simulate` (a working month that costs more than comes in is paid from savings, `SHORT`; after the pool runs dry, money kept apart pays living costs; `tk`, the cumulative amount taken), `drRet` (an NPS pension bought when work stops pays from the first year after: `y0` from 0), `lifeYears` (NPS pension tags; PF/NPS of someone who does not work is not pay; from the run-out year, from savings is what was really taken and the rest is not covered), `hdIncome` (shared income split equally between the adults for the tax; each line's tax is the person's tax with it less without it, with the relief above the rebate), `lfShort`, `agFirst`, `drFirst`, `flFirst`, `lfYearsView`, `hdSlab` and its p3-tax wrapper, `hdIncView`, `hdIncome` row text, `vTax`, `ioSummary`, `ioIn`, `flowAccounts`, `faLimits`, `vNeeds`, `bkRules`, `spWaitTxt`; wraps `idleJob`, `p3nvFix`, `fmDone`, `toast`, `render` | none |
| `p4-e2e-plan` | Your plan, Retirement, Goals, Taking money out, Stress tests, Plans, Work optional, If an earner cannot work, Things that apply to us | Round-5 end-to-end fixes. Wraps `mbCells` (the health line says when the aim rises at 45) and `ypView` (sections numbered 1, 2, 3). Changed in place, marked `p4-e2e-plan`: `drBuckets` (bucket 1 = 3 years of what the income floor does not pay, the floor fixed in rupees, at least 6 months of spending; bucket 2 = SCSS plus years 4 to 10; safe money past that stays in bucket 3 as debt funds, `b3eq`/`b3safe`/`in10`/`b1min`), `drBand`, `drView`, `healthChecks` (retired gap text, health advice adds up to the aim, accident aim when no one earns), `ypLines` (the emergency line waits when nothing is free), `mbCells` (retirement step while spending is over the pay), `scStress`/`scEfStep`/`scAges`/`scNm` (first names, the market chip says Breaks when the likely path runs out, the emergency step uses Your plan's rule, no box numbers), `scFigures`/`scPlansView` (break shortfall from the engine's own draw; red only when a plan falls short), `ydHTML` (one scale for ticks, aim and path), `renderFire` (retired), `lfCannotCard`, `lfApplyView`, `lfWho`/`lfPoss`, `hoQDefault`/`hoBrief`/`hoHelpCard`, `potFitHTML`, `agFirst` (an honorific keeps the next word), `drFirst`, `scopeBar`, `rlLine` | none |
| `p4-e2e-check` | Check-up (Money box, To do, Review, Life changes), the Family Report PDF, the Excel export, the narrow bottom bar, the lock screen | `e2Pcts(values)` (whole-number shares that add up to 100), `e2TxBook(id)` (the Gains page's tax-free gain to book, read by Our steps), `e2DrawLab()`/`e2DrawNote(B)` (the report's Taking money out words); wraps `healthChecks` (no pay to invest or protect once work stops; accident and small medical aims), `mbCells` (step 8 once work stops), `mmCards` (market cards on Our mix's money; retirement and raise cards), `j6NewList` (Half done; open health steps), `reportHTML` (numbering, contents, one-person and empty families), `p3nvFix`; small changes in place in `bkRules` (invest10, limits), `efCard`, `osFound`, `osBase`, `osRow`, `osWho`, `osSureBar`, `osRvItems`, `mbCells` (every health and life gap, health Too low, gold line), `agFirst`/`agNames`, `lfShort`, `lfCkRow`, `obNew`, `mmCards` (bonus card), `cuReview` and `j6Page` labels, `liqCard` copy, `reportHTML`/`xlSheets` shares, `rpt4Draw`, `hmLooks` tax tag, first names in `osBase`/`osRvItems` steps and the `lifecover` book check, the setup money box's top line (`—` until something is added); `p3nvFix` wrapped so the narrow bottom bar keeps one layout. Round 2: `e2MustNote(N)` (the report's must-pay line beside Check-up's), `e2NoNewMoney()`, `efPotCut(h)` (goal-pot money left out of the emergency ticks); wraps `bkAll` (the will check names guardians only with a child under 18) and `bkScore` (hidden until something is added); in place: the review's 11-check grid columns, `healthChecks` medical fix (top up a policy the family has), `flFirst`/`drFirst` (skip a title such as Sri, as `agFirst`), the report cover's legend and footer, `obOpen` (an older setup record keeps the chosen step), the cover note's page name, the money rules' fall line, the `#nav` observer (width changes only) | none |
| `p4-e2e-invest` | Investments (Holdings, Gains, Our mix, Fund health, Statements), Our money rules, Property, guided setup's pay step | End-to-end fixes: `txEqT(h)` (taxed as equity: equity funds, shares, hybrid funds 65% or more in shares), `txCessPc()`, `txOldest(h,room)` (oldest units first, as Gains); `mrExit` splits gains with `txLots` and adds cess; `mixMoveTax` frees the room oldest first; wraps `fhFit` (follows `mixFit`), `mixBands` (emergency money short is "Short"), `fmClose` (Cancel has Undo), `formFields` (property examples); in place: `mfKind` (an index name reads as Index), `mfFee`, `flFirst`/`agFirst` (no honorific), Fund health's level (`stepOf`), the import batch counts one statement once (`inAdd`) | none |
| `p4-e2e-home` | Home (hero, chart, tiles, money box, history), the shell (bottom bar, Export menu, notices), ⌘K, Ask Roots suggestions, Settings (rules sources, lock words) | `e2hMs()`, `e2hNext(ser)`, `e2hCrossed(a,b)`, `e2hShort()`, `e2hShortTxt(t)`, `e2hAny()`, `e2hHistN()`, `e2hSrc(R)`, `e2hStopYear()`, `e2hPace(t,ms,me,d)`, `e2hPaceSub()`, `e2hNew()`, `e2hClip(n)`; wraps `mbCells`, `hmFireTile`, `gainCard`, `nwDraw`, `askSugg`, `palAll`, `p3sNavEdge`, `expSet`, `hmBox`, `cuDyk`, `shTodo`, `ticker`, `vOb` | none |
| `p4-e2e-forms` | Every add and edit form, guided setup, sign-in setup | `p4fSaved(list,id)` (an edit saved from Done or the close button gets Undo), `p4fIs(x)`, `p4fNth(m)`, `p4fGoldSel(h)`, `p4fLeft()` (setup steps not done), `P4F_CK` (the setup steps each money-box check needs; a Missing check is grey until they are reached), `p4fBar(ob)` (the setup bar: one mark per numbered step, grouped as the rail), `p4fQa(id,i)` (Quick add: is that person added), `P4F_LOAN` (rate, examples and hint per loan kind), `P4F_COV`. Changed in place: `fmField`, `numCheck`, `fmDone`, `fmClose`, the form and setup change handlers (a refused amount puts back what is saved), `obNm`, `obContinue`, `obAddP`, `obBody` (own: kind of gold; family: Quick add), the `addm` handler, `vOb` (data-k on the mini box), `simulate` (a goal before work stops is never paid from PF or NPS), `fundBlock` (Risk-o-Meter note for equity funds), `suAct`, `sgAct`, `recWords` (24 different words), `hdOwnCtl`, `ufDom`; wraps `sheetHTML`, `fmField`, `obGo`, `vOb`, `suAct` | `member.qa` (which Quick add chip added the person, e.g. `inlaws:1`) |
| `p4-docs` | `desktop/plan-smoke.js`, `docs/`, `site/` | This section, `docs/COMPARISON.md` and `site/compare.html`; the last plan-smoke check. No change to `www/index.html` | none |
| `p4-e2e-owe` | Loans, Pay early or invest, Credit scores, Insurance (Life, Health, Other, the policy PDF card, keep or close), guided setup › Safety net, the lock screen | End-to-end fixes. New: `owClose(need,have)` (a life-cover shortfall inside the ₹5 L rounding of the aim is not a gap), `owNoEarner()` (a retired family: no pay to replace), `owMedWay(md)` (one person's or a family policy, a base plus top-up example scaled to the aim). Changed in place: `lifeNeed` (a non-earner's loan share goes to the earners), `healthChecks` (life tolerance, medical words, retired texts), `mbCells` (every life and health gap, not the biggest), `ypLines` (one word), `agFirst`/`drFirst` (no honorific), `scopeBar` (first names), `insLife`, `insChart`, `insLifeCard`, `polCheck`, `lfPolPanel`, `lfCannotCard`, `plView`, the books' `homeloanterm`, `healthown`, `lifecover` and `claims` rules, `polPage`, `polDrop`, `polParse`, `insHealthBand`, `insHealthMore`, `insOtherHead`, `hdOwnCtl`, the setup Safety net step, `rnHelp` | none |
| `p4-e2e-family` | Family (Wills & nominees, Family file, People's form, If one of us is not there, Refresh now), the read-only copies (computer and phone), Learn (search, money-box cells, book chips, "Why this matters") | `p4fShort(m)` (a name's first word, honorifics skipped, full name if two would clash), `p4fLifeWho()`, `mbLearnTopic(q)` (the note a Check-up link opens), `p4fSearch(q)` (whole-word search; small words dropped; the words together rank first; "will" only as the paper), `p4fCellSt(n)` (Learn's cell status = Check-up's word; each cell names its Check-up step), `p4fFirstT()` (the first-steps title, one grown-up or more), `p4fPolTell(p)` (tells two same-named policies apart). Wraps `lnList`, `lnStatus`, `lnCellsHTML`, `vLearn`, `lnOpenTopic` (closes the notes opened before), `lnTopic` (Roots' notes speak of pension to a retired family); one-line edits in the ownNote click, the data-mb learn click, `hoRows`, `hoPack`, `hoPackPages`, `hoRefreshBody`, `hoFull`, `hoPhone`, `fuWills`, `fuFileSpec`, `p3fWillWords`, `fmField`, `mbCells` (step 11: every grown-up), `osWillUnsaid` and the Check-up "not said yet" wrapper, the books card's Wills and Nominees rows, `CLAIM.gold`, `lfApplyView` (no break switch when no one works), the nav ResizeObserver | none |
| `p4-e2e2-owe` | Loans (What to pay off first, the books' home-loan card), Pay early or invest, Credit scores, Insurance (Life, Health, Other, keep or close, the books' Life and Medical cards) | End-to-end round 3. New: `owe2Top(P,gap)` (Insurance › Health's super top-up is `drMed()`'s gap, as Check-up and Retirement › Medical), `owe2NoEarnBox(C,who,Y)`, `owe2HomeTip()`, `owe2EmiPct(t)`, `owe2BoxOrder(list)`, `owe2PutIn(p)`. Wraps `insLifeVerdict` (the warning's year is the suggested plan's `gapEnd`) and `bkRules` (`lifecover` step lists every earner's gap; `homeloanterm` names a shortfall inside the aim's rounding; `medcity` gives Check-up's top-up step). Changed in place, marked `p4-e2e2-owe`: `insRange`, `insHealthMore`, `healthChecks` (life fix: "of their own"), `lfCannotCard` (no "rule to agree" chip), `lfPolPanel`, `loanHealthCard`, `ownLoans`, `crFold`, `plView`. Second fixes: `owe2FdKind(C)` ('tax', 'none' or 'unk' when no income is typed for the owner) with `owe2FdBars`, `owe2FdWord`, `owe2FdRow`, `owe2FdNote` for keep or close; `owe2PayDay()`; in place, marked: `insLifeCard` (no end year), `drMedHTML` ("Roots’ own estimate", not "a rule to agree") | none |
| `p4-e2e2-invest` | Investments (Holdings, Gains, Our mix, Fund health, Statements), Property, Our money rules, Income & spending › Tax (wording only), every toast | Round 3 end-to-end fixes. New: `e2iNoNew()` (retired and no SIP), `e2iMx7Keep(rows)`, `e2iMx7Adds(miss,rows,M,lvl)` (a kept flexi or multi cap fund does the large & mid cap part; no adds when no new money; at most the level's top count), `e2iSinceYrs(HS)`, `e2iCess()`, `e2iSaveSum(show)`, `e2iTxKept(d)`. Wraps `mx7Funds`, `growCard` (no "as your pay" without monthly amounts or pay), `importCard` (bank statements and locked PDFs work), `vGains`, `vTax` (no "first build"), `mrIdxFold`, `toast` and `render` (a short message older than a moment is cleared when the page changes), `ownProp`, `lfHomeCard` (a retired family's loan wording). One-line edits: `mx7Funds` (adds and keep count), `vSugg` (Building up: no new fund kind when retired), the `fundcount` rule (Fewer is fine points to Our mix), `ownHoldings` (journey year), `fhCosts` (the last earner's retirement), `txStep` (save with cess), `txStepCard` (Together), the CAS import (`job.buys`) and `casCard`, `fieldHTML` (a typed date stays with its error). CSS: the pot table stacks under 560 px; the Settings link in Fund health's list. Second fixes: `e2iFhNext`, `e2iFhMx` (Fund health's "You are here" next step and Our mix level, using `e2iMx7Adds.last`), `e2iMidHeld()` (vSugg's Building up bullet), `e2iMixMove()`/`e2iMoveOf(h)`/`e2iSafeWhere`/`e2iPutBack` (the Gains step and `rpt4Step`: a goal's units Our mix moves go to the safer fund), wraps `txStepCard` (catch and Together lines) and `flCard` (`agNames`); one-line edits in `fundCard`, `vSugg`, `txStepCard` (one `.e2i-mv` line per move), `rpt4Step`, `mrView` and the rules kept when they are printed (aim vs held now), the exit worksheet footnote | none |
| `p4-e2e2-check` | Check-up (Money box, To do, Review, Life changes), Your plan's life-cover line, the Family Report PDF, the Excel export | End-to-end round 3. New: `e2cFilled()` (the money box's "N of 11 filled", the one count every screen says; the weighted figure only draws the setup bar), `e2cOut(ret)` (the words for what goes out each month, naming only the parts the family has), `e2cBox(h)`. Wraps `osPage`, `cuTodo`, `vStart`, `obHomeCard` (N of 11), `mbCells` (cash-flow words; an empty family's health line), `agLoCard` (same words; "3 of 4 goals" and which goal needs nothing), `mmCards` (the bonus card's surplus is the money in savings accounts; a retired family's new-dependant steps; the grown-up card's one year and first name; the last pay's year on the retirement card), `mmNotice`, `j6NewList` (every money-box step To do lists, life cover per person), `j6Page` (the retirement tile says whose year it is or that work has stopped; papers left to To do), `osDueTxt` (one date format), `osSure` (goal money left out of the emergency fund), `liqCard` (the family's own months), `hmPagesCard` ("in Insurance › Other"), `ypLines` (the premium for each person's gap), `reportHTML` (retirement box when work has stopped or two people stop in different years), `xlSheets` ("1 loan"). Second fixes: `e2MustNote` replaced (Check-up's figure is `emergency().monthly`, EMIs and premiums named), `mmCards` again (grown-up card with no children, retired raise card's button), `mmCard` (no empty step list), `reportHTML` again (Your plan part 2 keeps its heading) | none |
| `p4-e2e2-tour` | Investments › Our mix and Buying lots, Settings › India rules, Check-up (To do, Our steps), Home (notices, person chips, setup card), the person form, Holdings' yardstick rows | Round-3 fixes from the standing tour. New: `e2tCessGuess()`, `e2tBox(html)` ("N of 11 filled, P% of the way": the count is the one "filled" figure), `e2tNowW(g)`/`e2tLotW(D)` (number held × price today), `e2tLotsTxt(D)` (lots, and how many were sold), `e2tMo(x)` (a non-enumerable `incomeMo` on a person: month in, year kept). Wraps `mxMoveTxt` (adds `taxAsOf()`), `rlRowHtml`/`rlView` (cess used as `TX_CESS_GUESS`), `cuTodo`, `osPage`, `obHomeCard`, `vStart`, `inLotNow`, `osBase` (a life step inside `owClose` is done), `fmField` (members' income asked a month), `scopeBar` (every grown-up on every page). Changed in place, marked `p4-e2e2-tour`: the `inLotWorth` action and the Buying lots head in `inLotsPage`. CSS: the narrow notice strip keeps one height | none (`incomeMo` is a non-enumerable accessor, never saved) |
| `p4-e2e2-tour2` | Investments › Buying lots, Our mix, Home's net-worth chart, Family › People, From the books › From the library (every page) | Round-3 second fixes from the standing tour. New: `e2t2Gap(h,D)` (lots' worth vs number held × price today, the shares that differ, whether the question is still open), `e2t2GapTxt(G)`. Wraps `inLotsPage` (note under the Buying lots table), `inLotNow` (note under All held), `inLotWorks` (the FD line says which worth), `mxMoveTxt` (the move-in line's slab sentence gets `taxAsOf()`), `nwDraw` (no "living costs" when `sim.tookL` is 0; asks for spending when none is typed). Changed in place, marked `p4-e2e2-tour2`: Family › People's line in `vData` ("takes home ₹X a month", was "earns ₹Y a year"). CSS: What you hold today's inputs and heads at 420 px; `#main .fbk-lib .fbk-chip` wraps | none |
| `p4-e2e2-plan` | Your plan, Goals, Retirement, Taking money out, Work optional, Stress tests, Plans, If an earner cannot work, Rent or own | Round-3 end-to-end fixes. Helpers `p4e2SafeAdd`, `p4e2Room(free)` (free money after Your plan's emergency fund and cover lines), `p4e2Must()` (must-pay from your money: the pension and rent pay must-pay costs first, as Work optional's Lean row), `p4e2MustLab`/`p4e2MustSub`, `p4e2Step` (a cover rule of thumb on a test whose money lasts), `p4e2FireOwe`, `p4e2LoanAge` (a new home loan past about 70). Wraps `lfCannotCard` (no spending typed) and `e2MustNote` (the report's must-pay line). Changed in place, marked `p4-e2e2-plan`: `ypView`, `scFigures`/`scPlansView` (verdict "Goals fall behind" when the goals after a break need more than that room; `gap.room`), `scStress` (death and accident badges follow the money), `scTestsView` (middle run beside Retirement's likely figure), `drBand` (`must`), `drBandHTML`, `drView` (tile label `e2DrawLab()`, the floor is part of your money), `renderFire` ("Investments less loans"), `potTiles`, `potCardHTML`, `lfHomeCard`, the rent-or-own year range (to `YEAR+60`, as goals). Round 3b: `p4e2SavGap()` (Your plan, retired: other income such as FD interest counts as what savings earn, premiums left out), `p4e2EqWarn(g,saved)`, `p4e2NoPay()`; wraps `ypView`, `potCardHTML` ("The split you saved"), `drTax` (a typed pension is slab income for its owner after the standard deduction; `penT`, `perP`), `lfCannotCard` (no spending is not "spending"; badge "No disability cover" when the money lasts), `homeCheck` (`pctThen` = `pctNow` when no one works), `lfHomeCard` (income, not take-home; no pay rise); in place: `potCardHTML`'s shares warning, `drView`'s interest-and-pension line | none |
| `p4-e2e2-family` | Family (People › Ups and downs, Things that apply to us, Wills & nominees, If one of us is not there), the read-only copies (computer and phone, and the copy dialog), Learn (library count, book notes' wording) | Round 3. New: `p4e2fIsInv(h)` (agInv's rule: no property, no gold or silver kept at home, in the Investments table and the dialog), `p4e2fOut(b)`/`p4e2fOutV(b)` (only the outgoings the family has), `p4e2fFall(one)` (the phone's fall uses `wlFallAt()` on all shares, as People and Our money rules), `p4e2fKeep()`, `p4e2fCallStep()`, `p4e2fIfT()`, `p4e2fFlow(tbl,pay)` (spending not typed is not ₹0; PF and NPS named), `p4e2fNoSpTxt()`, `p4e2fNoneMissing()`. Wraps `mbCells`, `hoPack`, `hoMonthsHTML`, `hoPackPages`, `hoForName`, `hoCopyBody`, `hoCopyParts`, `wlCard`, `ffWills`, `rnSeg`, `vLearn`, `render`; in place (marked): `hoFull`, `hoPhone`, `fuWills`, `lfApplyView`; book-note wording in `www/knowledge/*.js`. Round 3b: wraps `fuWills`, `ffNomRows`, `hoPhone`, `kbTopics` (only while `p4e2fLnBox` is set, inside Learn's money-box search), `lnList`, `vLearn` again; new `p4e2fLnN(box)`; `hoFull` in place ("No investments.") | none |
| `p4-e2e2-flow` | Income & spending (Summary, Money in, Money out, Tax, Year by year, From what you own) | End-to-end round 3. New: `e22fIntOnce(L,x,amt)` (interest typed in Money in that is the same money as an FD, post office or bond's worked-out interest is counted once, the holding's figure first; only the part above it is added), `e22fSpend()` (living costs, EMIs and premiums: the base for Money in's and From what you own's share of spending), `e22fOn(b)` (names only the parts the family pays), `e22fRole(m)`/`e22fPayW(m)` (Money in's card follows the kind of work), `e22fBar(b,sumC)`, `e22fCue()` (Year by year's table says it scrolls). Wraps `lfYearsView` (only spending missing), `ioSummary` (bar scaled to income), `spSafeCard` (the month is short before Your plan's lines), `render` (the scroll cue; an Undo toast from before a lock goes on the lock screen); a window click listener for the limits' Save with empty rows. One-line edits in `hdIncome` (typed interest, spending base), `hdIncView` (note), `ioIn` (share base, kind of work, before-PF figure = `budget().gross`), `txSalCard` (PF/NPS labels), `txRegCard` (cess row), the `topup` book rule and `ioSummary`'s retired limits line, `lfYearsView`'s Money lasts tile (today's prices first). Second fixes: `e22fFix(b)` (what closes a short month: optional spending, then the SIPs already running, then must-pay, EMIs or income), `e22fPct(x)` (“under 1%”), `e22fRetW()`/`e22fRetInc()`/`e22fMed()`; wraps `lifeYears` (after work stops, typed interest, dividends and interest on money lent move from “from savings” to money in, `r.intIn`; path unchanged) and `lfYearsView` (the note for a family where no one works); the lock-screen render wrapper now drops every toast from before the lock. One-line edits in `txRegime` (Own NPS, extra), `ioIn` (under 1%), the Money out header, the `limits` book rule, `vTax`'s subtitle | none |
| `p4-e2e2-forms` | Guided setup (What you own & owe, Goals, Safety net, the money box, the rail and the top bar, When you stop working), the loan, investment and policy forms, the person form, the two-windows dialog | Round-3 end-to-end fixes. New: `p4e2fEmiMiss()` (setup loans with a balance and no EMI; Continue asks once, a second Continue goes on), `p4e2fBlankG(g)` and `p4e2fPruneG(o)` (a setup goal with no name and no cost is dropped once the step is left any way), `P4E2F_LOAN` (card bill and family loan words), `P4E2F_NOTE` (Notes example per kind). Wraps `obContinue`, `obGo`, `obClose`, `obAct` (Something else chip), `obBody` (labels under amounts, EMI question, loans in life cover), `j2Knows` (blank goals not counted), `vOb` (rail bar = steps done), `fmField`, `detField`, `growTxt` (no projection while an amount is refused). Changed in place: `twoPlaces`, `hdOwnCtl`, `ufDom`, `p4fBar`. Round 2: `p4e2fEmiGap()` (any loan with a balance and no EMI, not an education loan, card bill or family loan), `p4e2fEmiNote(cls)` (Home says the figures leave the EMI out; the box through Cash flow), `p4e2fGoalsDone(o)` (goals typed count the goals step as done); wraps `mbCells` (Cash flow reads "EMI missing"), `vDash`, `obBody` (When you stop working: first names); the same loans are asked about once even after Back; the finish screen's rail bar counts steps done; `hdOwnCtl` person chips in first names | none |
| `p4-e2e2-home` | Home (hero, tiles, folds), "Something changed?", ⌘K, Ask Roots change cards, Settings › Backup | `e2hKinds(q)` (the kinds of holding the family's words name), `e2hPct(vals)` (shares that add up to 100, equal amounts equal shares). Wraps `chPropose` (a holding of another kind than the one named needs "Yes, it is right"), `mmPickOpen` (no raise, retirement or term cover where no one works; no grown child without a child), `e2Pcts`, `p3sBalance` (`.e2h-tall`: the net worth card is not stretched; second fixes: the wide chart grows by `e2hChX`, up to 280 px, so the card ends with the side column), `chCard` (second fixes: no green ticks while a figure waits for "Yes, it is right", a line beside Approve says why it is off), `chFig` (second fixes: "Left each month" adds a month already short, `agFree().idle`), `nwCard` (the full stop stays with its amount), `palAll` (income items, Money in words). In place: `nwDraw` (chart height + `e2hChX`; the year label before the last kept when it fits), the dips chip text in one span, `pc100` (calls `e2hPct`), `chCard` (the kind message; "Left each month … spare / short"), the Home "by kind" fold title per scope, avatar initials (`e2fW0`) in Who owns what, Update your figures, Money in and the wills list, three spreadsheet and model-app lines | none |
| `p4-e2e3-owe` | Loans (the books' home-loan card), Pay early or invest, Credit scores, Insurance (Life, Health, Other, keep or close, the policy cards' people) | End-to-end round 4 from the final screenshot tour. New: `owe3Txt(html)` (agNames on the text of a piece of HTML only, so attributes keep full names), `owe3NeedY(n,c)` (the Life chart's need label under the line when the cover line would cross it). Wraps `insLifeCard` (next step: "till X stops working in YYYY", not an age), `insTimeline` (a year label at 94% or more ends at its mark, class `owe3-r`), `insPayCard` ("no life cover of their own yet"), `insLifeFolds`, `polHero`, `insHealthMore`, `crFold` (first names; "savings meet the aim" for an aim of ₹0), `polCard` (people chips), `coverCard` ("your life cover"), `bkRules` (first names on every Loans and Insurance card; `homeloanterm` when investments not set aside meet the aim), `polCheck` and `lfPolPanel` (no gap from stopping a policy when savings meet the aim, `C.owe3Sav`), `plView` (a what-if line when `agFree().idle<0`). Changed in place, marked: `insChart` (need label's y), `plView` (tax line "as of FY 2026-27 · to check with a CA") | none; second fixes: Life's chart with no end year is solid till work stops and dotted after (`owe3Unk`), axis years spaced (`owe3Xs`), the need label above the cover line, "short by" inside the need label when the suggested box is narrow, no term-plan buttons when savings meet the aim, "a second term plan" when one is held, first names on Papers, keep or close, the PDF check chips and the premiums set aside |
| `p4-rule-ybyr` | Income & spending › Year by year, the Ask Roots lines for it | Owner rule (19 Dec 2026): the page opens on Today's prices, not That year's rupees; the switch still offers both and the family's choice holds until Roots locks (no choice is saved). New: `p4ryLine(real)` (the line under the title that says which prices the amounts are in). Wraps `lfYearsView` (that line; the paid-from-savings tile in today's prices; the left-over note's savings figures say "in that year's rupees"), `render` (back to today's prices on lock), `P4_PAGE.yearbyyear` (Ask's lines say the page opens in today's prices and give the big goal years in both). Sets `lfReal=true` at load | none |
| `p4-rule-fdint` | Retirement, Your plan, Taking money out, Year by year, Growth, Work optional, Stress tests, Plans, Income & spending › Money in | Owner rule (19 Dec 2026). New: `fdiShares()` (Map holding id → the share of its yearly interest typed in Money in, matched by p4-e2e2-flow's `e22fIntOnce` on the same FD, post office and bond lines as `hdIncome()`: the income's owner's holdings, or any when it is in no one's name, never an HUF's), `fdiWith(fn)` (runs fn with those holdings' growth lowered by that share, `h.ret` put back after), `fdiHint()` (Money in's sentence). Wraps `simulate` and `drGrow`, so `needsRaw`, `needs()`, `drAccts`, `lifeYears()` and every path follow: while anyone works the typed part of the interest is money in and does not also grow (a holding whose whole interest is typed stays at its value); after the last salary stops nothing changes (the holdings grow at the after-you-stop rate, as the typed interest is not taken off spending). Changed in place (marked): `ioIn` (the hint that asked to set an FD's growth to 0). `fdiOff` turns the rule off for plan-smoke | none |
| `p4-rule-loan70` | Property › Rent or own a bigger home (short card and full check), Ask Roots (rent or own) | Owner rule, 19 Dec 2026: a home loan is assumed repaid by about 70. New: `rlLoan(year)` (default loan years: 70 less the youngest earner's age in the move-in year, at most 20 and at least 5; earners are grown-ups, not children, parents or others, with pay and still before their retirement age in the move-in year; no such earner → no loan, down payment 100%, with `why` = `retired`, `stops` (everyone has stopped work by then) or `nopay` (no pay typed yet); a shorter loan also ends the comparison sooner, endY = year + years, and the note says so), `rlWho(R)`, `rlNm(m)`, `rlWhy(R)`, `rlNote(H)` (the rule once, in plain words, on the full check; the no-loan reason on both cards), `RL70_AGE`/`RL70_MAX`/`RL70_MIN`. Wraps `homeCheck` (typed Loan years and down payment win; adds `H.rl`), `p4e2LoanAge` (no loan, no warning; the 5-year floor past 70 without repeating the rule), `lfHomeCard` (placeholders, no-loan wording: no interest row, the cash goes in once, no ₹0 loan in the life cover line; the e2i-ret note replaced), `p4AskLines('rentorown')` (no ₹0 loan or EMI line with no loan) | none (reads `state.lfHome`) |
| `p4-rule-mixcap` | Investments › Our mix (In funds, the retirement pot, life stages, Family stage), Fund health (You are here, the fund score), Check-up › Life changes | Owner rule (19 Dec 2026): a retired family (`osRetired()`) is capped at level 2 of the books' 5 model portfolios (index fund, money market and banking & PSU funds); no aggressive hybrid, large & mid cap or higher kind is offered, and funds already held are kept and explained, not sold. New: `rmcOn()`, `rmcLvl(l)`, `rmcUp(k)`, `rmcWhy()`, `rmcRow(x)` (a held kind above level 2: "Keep, no new money"), `rmcSkipT(k)` (skip-list share and hybrid kinds kept, not switched), `rmcHint(lv0,lvl)`, `rmcRetTxt(r)`. Wraps `e2iMx7Keep`, `mx7Page`, `mmCards`, `e2iFhNext`, `fundCard`, `fhScore`, `vSugg`. Changed in place (marked): `mx7Funds` (the level, the row, the skip text, the level line) | none |
| `p4-rule-cover` | Insurance › Life, Check-up's money box and health checks, Your plan, Stress tests, the Family Report, Ask Roots | Owner rule (19 Dec 2026): life cover needed = max(0, the books' yardstick − the investments not set aside for goals or retirement). New: `rcFree()` (what is not set aside: agInv's rule without property and jewellery, `retCounts()` on today, no PF/NPS (`CLASSES` g:'ret') or `h.goal==='ret'`, less goal money from `potPlan()` and holding links and emergency money from `efReserve()`; no dependant's money, money lent or insurance savings plans), `rcHowTxt(x)`. Wraps `lifeNeed` (the ONE owner: adds `base`, `baseHi`, `free`, `freeAll`; `need`/`hi` = max(0, rounded up to ₹5 L after the earner's take-home share of the free part), `protection` (one `rcFree()` per call; `rcBusy` stops the loop through `efPlan`), `insLifeHow`, `insLifeAimW`, `insRuleTxt`, `insLife`, `insLifeVerdict` ("Savings meet the aim for now"). Changed in place: `h4Life` (the subtraction in the math), `insLife` (later years keep the free part off), `insAskRule`, `p4e2Step` | none |
| `p4-e2e3-home` | Home (hero, chart sentence, dips chips, tiles, Where the money is, notice strip), Ask Roots change cards, the money box's Health cover step, Settings › Backup | End-to-end round 4. New: `e3hFamShort()` (the family's shortfall from `agFree()` with no scope, or null). Wraps `e2hShort` (true in a person or shared view when the family is short), `e2hShortTxt` ("For the whole family …" in a scoped view), `chCard` ("Left each month" label: Home's shortfall plus Your plan's steps, `ypLines().need`), `mbCells` (the med step: the gap to today's aim `drMed().aim` and the rest to `aimLater`), `safeCards` (`.top` for a family with only names, `e2hAny()` false), `e2hClip` (whole names up to 90 letters), `stackBar` (`.e3h-sm` % label from 3%, hidden by a container query under 19 px; round 4b: 1 px padding, 10.5 px type, never cut with an ellipsis, and it overrides the older 46 px rule that hid every span), `vDash` (scoped "In N years" tile: the year, goals and living costs paid; round 4b: a grown-up with nothing in their name gets one "Nothing in X’s name yet" card in place of the Things owned, In N years and Future growth tiles). Round 4b new: `e3hFamShortR()` (the retired family's shortfall, which `e3hFamShort` leaves out); wraps `e2hPace` (a person or shared view of a retired family names it) and `nwDraw` (the chart line says it is taken from savings). Changed in place: `simulate` (`SHORT` no longer off for `o.scope`, so scoped paths are the family path times each item's share) | none |
| `p4-e2e3-invest` | Investments › Holdings (yardstick table), Our mix (pot table, steps, Why not 100 − age, Person by person), Fund health (How many funds), Gains (step card, losses), Property › Rent or own, Our money rules (exit worksheet, index-fund tests, Get help) | End-to-end round 4. New: `e3iEf(B)` (the emergency pot of mixBands), `e3iEfStep()` (the emergency step in This month's amounts), `e3iWhyTail(P)` (what the retirement pot uses when it is not 100 − age). Wraps `mfRange` (a retired family: level 2's 2–3), `mixBands` (no aim: "No aim yet"), `mxNext0` (no aim; waits for free money), `mx7Steps`, `mxRows` (gold label), `mx7Page`, `rtYardFold`, `hoHelpCard` (first names, `agNames`), `mrExitFold`, `txStepCard`, `txLossCard`, `lfHomeCard` ("no loan" placeholder). Second fixes: `e3iNoAim()`, `e3iRule2(t)` (rule 2 with no new money, in Our mix's words); wraps `frxWho` (first names), `mx7Page` (no-aim step card), `fundCard` and `bkRules`' fundcount (retired count from level 2, not size), `lfHomeCard` (Loan rate "no loan"), `mrView`, `rpt4Rules`, `p4AskLines`, `vSugg` (the emergency bullet in This month's amounts). No state. |
| `p4-e2e3-flow` | Income & spending (Summary, From what you own, Year by year), From the books (10% to Invest-it, Spend-it top-ups) | End-to-end round 4. New: `e2e3fSenior(id,fy)` (60 or over in the financial year), `e2e3fLineSenior(l)` (a line in no one's name counts only when every grown-up is 60+), `e2e3fOut(b)` (the outgoings the family has, by name). Wraps `hdTdsTxt` (FD TDS limit ₹1 L for 60+, Form 15H), `hdTaxTxt` (80TTB from `rule('ded.savingsInt').senior`, now ₹50,000), `hdIncView` (empty card links), `lfYearsView` (nothing coming in and no spending: asks for both), `spSafeCard` (a negative safe amount is "Short before any optional spending"). In place: the rules row `ded.savingsInt` senior 50000, `bkRules` invest10 step uses `e22fFix(b)`, topup step, `spHealthAside` parents' first names, the retired "Where the monthly income goes" hint. CSS: flow folds and the Emergency fund row wrap the status under the title at ≤560 px. Second fixes: `e2e3fLimStep(b)` (the limits rule's step; in place in `bkRules`), `e22fFix` wrapped to start lower-case, `spSafeCard` (no plan lines: the rest comes from savings; "the plan's lines" mid-sentence), `vNeeds` ("under 1%", `.e2e3f-lw` short header ≤560 px), `hdIncome` adds `l.tdsAmt` (FD past ₹50,000 or ₹1 L for 60+, a fund's dividend past ₹10,000: 10% of all of it), `P.tds`, `I.tds`; `hdTdsTxt` says so; in place in `hdIncView`: the TDS sum cell and the not-cut callout take `I.tds` off |
| `p4-e2e3-plan` | Work optional, Stress tests, Retirement, Taking money out, Things that apply to us, Rent or own, Your plan's Look closer | Round-4 end-to-end fixes. New: `e3pG(f,m)` (goals still to pay after month m, today's rupees, as fire()'s G), `e3pCoast(f)` (the Coast amount by month), `e3pGoalWhy(f)`, `e3pUpTxt(need,lasted)`, `e3pUpStep(per)`, `e3pFT(a,b,mo)`. Wraps `fire` (adds `goalToday`; Coast row `e3pAt`, `e3pThen`, `e3pAfterR`), `renderFire`, `lfApplyView`, `drBandHTML`, `lfHomeCard`. Changed in place (marked): `scStress` (the dies line and step, `up` kept per earner; year-by-year cells ₹0 from the run-out year), `drRetFolds` (the Partly note), the Work optional fuller `renderFire` (goal note), `lfApplyView` (One income preview) | none. Round 4b adds `e3pLead(T,stopped)` and `e3pCoastHow(f,C)` and wraps renderFire, lfApplyView, drBandHTML, drRetFolds, lfHomeCard and ypView (wording only, no figures change) |
| `p4-e2e3-check` | Check-up (Money box, To do, Review, Life changes), the Family Report PDF, the Excel export | End-to-end round 4. New: `e3cOver()` (the month's overspend for a family that works, else 0), `e3cSip()`, `e3cOne()`, `E3C_RPT_CSS` (the report's tables at a narrow screen width; print unchanged). Wraps `osBase` (goal and retirement amounts say they wait until spending fits the pay; a one-person family's health step), `mmCards` (no SIP steps without a SIP; the child card's term cover when savings meet the aim), `mbCells` (step 2's button once in place), `reportHTML` (the narrow CSS). In place, marked `p4-e2e3-check`: `rpt4Draw` (the band's money in today's prices, `drBand().money`), `rpt4Tax` (the tax date on the gains note and the regime table; the intro carries it only when no table does). Second fixes: a second `mmCards` wrapper (the raise and fall cards say spending must fit the pay first when `e3cOver()`; nothing-to-do steps when `mmEq().E` is 0; "Five years before retirement" when the year is more than 5 years off), `E3C_RPT_CSS` adds a gap between parts on screen, `.nw` band ranges, column lines and a scroll shadow at narrow widths | none |
| `p4-e2e3-family` | Family › If one of us is not there (Money for the first months, Wills and a guardian, Refresh the pack), the read-only copies (phone page, full copy, the copy dialog), guided setup › Lock it and Backup | End-to-end round 4. New: `e3fClaim(h)` (a holding claimed through its nominee: not property or money lent; gold or silver only as bonds, an ETF, a fund or digital gold), `e3fAccSum(F)` (accident cover kept out of `claimSure`, shown under the total), `e3fGuardMiss()` (children under 18 with no guardian: counted in `hoPack().gaps` and a Guardian row in `hoRefreshBody`), `e3fNoNom(r)` (the phone page's "nominee not written"), `e3fWillsH(h)` ("Wills" / "A will" with no child). Edited in place: `hoFirstMonths` (claim filter), `hoPhone` (items card), `hoPackPdf` (title, footer and file name follow `p4e2fIfT()`). Wrapped: `hoPack`, `hoRefreshBody`, `hoMonthsHTML`, `hoPackPages`, `hoFull`, `hoCopyParts`, `vOb`. Second fixes: the accident amount is a line under the claim list, not in the amount column; `rnChip` (the Learn link above a one-person family's pack says "If you are not there"); `fuFile` via `e3fWillsWord()` (the Family file banner names guardians only with a child under 18) |
| `p4-e2e3-forms` | Guided setup (the rail's money box, the owner boxes, the sign-in step), Home's net worth chart, the investment form | New: `p4e3Raw(sim)` (the chart's net worth path without the ₹0 floor: kinds − loans where `simulate()` floors at 0), `p4e3Yr(m)`. Wrapped: `nwCard` (only `nwData.sim.nom` for the chart), `nwDraw` (a line when the path is below ₹0), `vOb` ("N of 11 filled" and the colour key), `vSetup` and `suAct` (the message under its box, typed values kept), `sheetHTML` (one date line, "Kept for which goal?" after Growth), `render` (Back on the left, first names in owner boxes). Changed in place: `nwDraw` (the axis reaches below ₹0; fill to the ₹0 line; negative end, tip and chip figures). Second fixes: `vOb` also adds the grey key item and says "N of 11 filled" on the box and finish pages; `nwDraw` wrapped again (a dip on the end point goes over the end dot); `sheetHTML` wrapped again (a goal's cost line with a year or amount error waits); `suAct` wrapped again (wrong recovery words scroll the message into view); the CSS hides the lock step's rail label at every width | — |
| `p4-e2e3-tour` | Home's "Roots noticed" idle-cash notice and Life changes' bonus card, Investments › Our mix, Investments › Buying lots (420 px), toasts on a narrow window | Round-4 fixes from the standing tour. New: `e3tIdle()` (the cash above the emergency money's need from `mmIdle()`, the cash held, and whether all of it is extra because FDs and other safe money already cover the need), `e3tSafeOpen()` (emergency money, health cover and life cover not in place, from `mbSum()`, as Your plan's Protect first). Wraps `mmNotice` (idle line: "savings accounts hold ₹X more than your emergency money needs (₹Y)", or "your FDs and other safe money already cover your emergency money (₹Y), so all ₹X in savings accounts is extra"), `mmCards` (the bonus card, the same two forms), `mixMonthLine` (no "the safety net is covered" while a safety-net line is open; a retired family's savings that pay part of each month are named with `agFree()`'s figure), `inLotsPage` (at 420 px a slide-sideways line, the Held line under the table, the Where from cell on one line). CSS: Buying lots at 420 px; toasts sit just above the bottom bar on a narrow window | none |
| `p4-e2e3-tour2` | Investments › Buying lots (every width), From the books rows (420 px, every page), Investments › Our mix (Emergency money row) | Round-4 second fixes from the standing tour. Wraps `mxNext0` (emergency money with no money free this month: "Waits: ₹X a month once there is free money, into safe money: …", as the goal rows, never "₹0 to safe money"). CSS: the typed lot's remove button in `.e3t-lots` keeps a 28 px box with negative vertical margins, so the row is as tall as the others; at 560 px and under a `.fbk-f` fold's status (`.fst`) goes on its own line under the title and figure | none |

A later `p4-<name>` adds its row here and in `AGENTS.md` in the same commit as its block; `plan-smoke.js` fails until it does.
