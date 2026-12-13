# Roots

**A private family net-worth tracker for Indian families, as a Mac app.**

Roots keeps one record of everything a family owns, owes and is covered for: investments, PF, PPF, NPS, FDs, gold,
property, loans, insurance, goals and the monthly budget. It shows the family's net worth in lakh and crore, projects
it forward, checks the essentials (emergency fund, life cover, medical cover and more), and keeps a **Family file**:
what the family needs to know and do if one of you dies.

Everything stays on your Mac. There is no server, no account, no cloud sync and no analytics. The optional assistant,
**Ask Roots**, runs on a language model on your own Mac (Ollama or LM Studio).

> Roots is not financial advice. See the [disclaimer](#disclaimer).

---

## Screenshots

_Placeholder: add screenshots of the sample family here before publishing (Home, My money, Plan, Check-up, Family
file, Ask Roots, sign-in). Use the built-in sample family only, never real data._

---

## Features

| Area | What it does |
|---|---|
| **Home** | Family net worth, what you own and owe, a per-person view (View › person, ⌥⌘1–9), insights, and a "next steps" list. |
| **My money** | Investments (19 kinds, from shares and mutual funds to PPF, Sukanya Samriddhi, chit funds and money lent), loans, insurance, people, other income. Joint items can be split between people by percentage. |
| **Import** | Broker and mutual-fund holdings statements as `.csv` or `.xlsx` (read by a small zip/XML reader written for this app). Drop a file on the window, or File › Import Statement (⌘I). Columns are matched automatically; you confirm before anything is added, and you can undo. |
| **Plan** | Growth path month by month, retirement money needed vs likely, goals (education, marriage and your own), budget, FIRE numbers (Lean, Traditional, Fat, Coast), and a "what if we invested more" slider. A 300-run Monte Carlo band shows the range. |
| **Check-up** | Essentials: emergency fund, medical cover, life cover for each earner, accident cover, EMI load, monthly investing, retirement money, and Will plus family details. An investment-mix rule of thumb by age and comfort with risk. |
| **Family file** | Where each account and paper is kept, nominees, whom to call, bills to stop, the Will, and step-by-step claim guidance for each kind of asset in India. |
| **Net-worth history** | One point per month, saved automatically; earlier months can be typed in. |
| **Ask Roots** (⌘J) | Ask about the screen you are on, or about one card. Streaming answers, a "thinking" status, buttons that open the right page, follow-up questions, speech input and read-aloud, and a hands-free Talk mode. All on this Mac. |
| **Exports** | Backup file (`.json`, locked when sign-in is on), Excel workbook (`.xlsx`, written by the app itself), Family Report PDF (A4). |
| **Sign-in** | A passphrase, a 24-word recovery key, a passcode for each family member, and Touch ID. AES-256-GCM encryption. Locks on screen lock, sleep or idle. |
| **Mac app** | Native menus and shortcuts, ⌘K command palette, Dock menu, reminders as macOS notifications (renewals, maturity, last EMI), Light/Dark/System appearance, window hidden from screenshots and screen sharing. |
| **Indian formats** | ₹ with lakh and crore everywhere (₹58.9 L, ₹1.2 Cr), Indian digit grouping (12,34,567), amounts typed as `25L`, `1.2cr`, `5,00,000` or `Rs 18 lakh`. |

---

## Privacy promise

- **Your data stays on your Mac.** It is saved in `~/Library/Application Support/Family Net Worth/Roots data/`
  (the folder keeps the app's old name so no one loses data), files readable only by you (mode `600`).
- **The page cannot reach the internet.** Every request from the app window that is not for the app's own files is
  refused (`desktop/main.js`). The only network calls are made by the Mac side of the app to `127.0.0.1`: the
  local model app (Ollama on port 11434, LM Studio on port 1234) and, if you run one, a local Whisper server (8178).
- **No server, no account, no telemetry, no analytics, no ads, no CDN.**
- **Encryption when you turn on sign-in.** The record, its daily copies and backup files are encrypted with
  AES-256-GCM using keys derived on your Mac.
- **What is not encrypted:** Excel exports and the Family Report PDF. The app warns you before the first one. See
  [docs/SECURITY.md](docs/SECURITY.md) for the full picture.

---

## Quick start

### Requirements

- macOS on Apple silicon (arm64). An Intel build is possible (`node build.mjs --arch=x64`) but not tested.
- Node.js **22.12 or newer** (required by `@electron/packager` 20).
- Optional, for Ask Roots: [Ollama](https://ollama.com) or LM Studio, with a model downloaded. For example:

  ```bash
  ollama pull gemma4      # a model that can also hear, so spoken questions work
  ```

  Roots picks the largest installed model up to 12 GB unless you choose one in the Ask Roots panel.

### Run from source

```bash
cd desktop
npm install              # first time only
npx install-electron     # first time only: downloads the Electron runtime
npm start                # copies ../www into desktop/www and opens the app
```

From the repo root, `npm run mac:start` does the same as `npm start` in `desktop/`.

### Build the app and disk image

```bash
cd desktop
npm run build            # → desktop/dist/Roots-darwin-arm64/Roots.app and desktop/dist/Roots arm64.dmg
```

The build is **ad-hoc signed** (it runs on the Mac that built it). On another Mac, macOS will warn that it cannot check
the app: right-click it, choose **Open**, then **Open** again. Distributing without that warning needs an Apple
Developer ID and notarisation: pass `--sign="Developer ID Application: …"` to `build.mjs` and notarise separately.

### Test

```bash
cd desktop
npm run smoke            # sign-in, storage, internet blocked, screenshots
npm run signin-smoke     # full sign-in flow: setup, recovery key, passcodes, auto-lock, restart
npm run ask-smoke        # Ask Roots on every page (needs Ollama or LM Studio running)
```

Each test runs the real app with a throwaway data folder and prints `PASS`/`FAIL` lines or results. See
[docs/DEVELOPMENT.md](docs/DEVELOPMENT.md).

---

## Project layout

```
roots/
├── www/                     The whole app UI
│   ├── index.html           One file: HTML, CSS and JavaScript, no framework (~5,350 lines)
│   ├── privacy.html         Draft privacy policy (has placeholders)
│   ├── manifest.webmanifest, sw.js, icons/   Web/PWA leftovers; sw.js is not copied into the Mac app
│   └── fonts/               Geist (OFL) – shipped but not currently used by index.html
├── desktop/                 The Mac app (Electron)
│   ├── main.js              Window, app:// protocol, network block, menus, Dock, theme
│   ├── preload.js           The window.rootsHost bridge
│   ├── host.js              Data file storage and the local language model
│   ├── lock.js              Touch ID and auto-lock
│   ├── voice.js             Read-aloud (macOS say, or a local speech model)
│   ├── remind.js            Reminders as macOS notifications
│   ├── report.js            Family Report PDF
│   ├── build.mjs            Copy, icon, package, sign, dmg
│   ├── smoke.js, signin-smoke.js, ask-smoke.js   End-to-end tests
│   └── build/icon.html, icon-1024.png            Icon source
├── branding/                SVG logo and icons
├── docs/                    Design and project documents
└── package.json             Root helper scripts
```

---

## Documentation

| Document | What is in it |
|---|---|
| [docs/HLD.md](docs/HLD.md) | High-level design: goals, components, data flows, trust model |
| [docs/LLD.md](docs/LLD.md) | Low-level design: state model, render loop, storage format, IPC, calculations, Ask Roots |
| [docs/TECH-STACK.md](docs/TECH-STACK.md) | Every technology used, with versions and reasons, and what was left out on purpose |
| [docs/SECURITY.md](docs/SECURITY.md) | Threat model, what is and is not protected, reporting vulnerabilities |
| [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) | Setup, tests, conventions for the single-file UI, release steps |
| [CONTRIBUTING.md](CONTRIBUTING.md) | How to contribute |
| [AGENTS.md](AGENTS.md) | Rules for AI coding agents and contributors |
| [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) | Licences of the icons, font and tools Roots uses |

---

## License

Roots is released under the [MIT License](LICENSE). Third-party parts keep their own licences: see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

---

## Disclaimer

Roots is a tool for organising your own records and learning about money. **It is not financial, investment,
insurance, tax or legal advice**, and the people who made it are not SEBI-registered advisers. Projections use simple
assumptions (fixed growth rates you can change, a simplified random model for the range) and will be wrong in ways
that matter. Answers from Ask Roots come from a small language model running on your Mac and can be wrong. Check
important decisions with a SEBI-registered investment adviser, a chartered accountant or a lawyer.
