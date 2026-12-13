# Roots

**Your family's money, in one place, for the day you are not there to explain it.**

A free, private Mac app that helps Indian families see everything they own, owe and are covered for, plan ahead,
and leave behind a clear record, so that no one you love is left searching.

> Roots is not financial advice. See the [disclaimer](#disclaimer).

---

## Why Roots exists

Ask yourself one question:

> *If something happened to me tomorrow, would my family know where everything is?*

For most of us, the honest answer is no.

In a typical Indian family, the money is spread across a dozen places. There is a PF account with one employer and an
old one with the last. A PPF account at the post office. Mutual funds across two or three fund houses. Some shares in a
demat account. FDs in two banks. Gold in a locker. A flat with a loan against it. A term plan, a family health
policy, perhaps an old endowment policy from a relative who sells insurance. An NPS account. Money lent to a cousin,
written down nowhere.

And almost all of it lives in **one person's head**.

When that person is suddenly not there, the family has to grieve and, at the same time, play detective. Which bank?
Which policy number? Is there a nominee? Where are the papers? Who do we call? Families spend months, sometimes years,
chasing money that is rightfully theirs. Some of it is never found. So much money in Indian bank accounts, insurance
policies and investments goes unclaimed that the Reserve Bank of India built a portal, UDGAM, just to help people
search for it.

It does not have to be this way. The fix is not a better investment. It is a **clear record, kept up to date, that
your family can open**.

That is what Roots is.

## What Roots does for your family

**1. One honest picture.** Add what you own and owe once, for each person in the family: PF, PPF, NPS, Sukanya
Samriddhi, mutual funds, shares, FDs, gold, property, chit funds, money lent, loans and insurance. Or import your
broker and mutual-fund statements. Roots shows your family's net worth in lakh and crore, the way you think about
it, and how it has changed month by month.

**2. A check-up, like a health check for your money.** Is there enough life cover for each earner? Medical cover for
everyone? An emergency fund? Are your EMIs too heavy? Is there a Will? Roots checks the
essentials and tells you, in plain English, what to fix first.

**3. A plan you can see.** When can you stop working? Will there be enough for your children's education and your own
retirement? What changes if you invest ₹10,000 more a month? Roots draws the path, with the ups and downs
markets bring.

**4. The Family file.** This is the heart of Roots. For every account: where it is kept, the account number, the
nominee, where the papers are, and whom to call. Roots shows which accounts still have no nominee. The people to contact. The bills to stop. Where the Will is. And for
each kind of asset in India, step-by-step guidance on how your family claims it. Print it as a **Family Report PDF**
and keep it with your important papers.

**5. A helper you can talk to.** *Ask Roots* answers questions about your own numbers, by typing or by voice:
"Why is life cover for my spouse the first thing to fix?" It runs on a language model on your own Mac. Nothing you
say leaves it.

## Private by design, not by promise

Most money apps ask you to link your bank accounts, upload statements to their servers, or create an account. Then
they show you products to buy.

Roots works the other way round:

- **Everything stays on your Mac.** No server, no account, no cloud, no ads, no analytics. The app cannot reach the
  internet.
- **Locked with a passphrase you choose**, with Touch ID, a recovery key, and a separate passcode for your spouse.
- **Nothing to sell you.** Roots does not recommend funds, policies or brokers.
- **Open source.** You do not have to trust us. Every line of code is here for you, or someone you trust, to read.

## Who it is for

- **Anyone who manages the family's money** and worries about what happens if they cannot.
- **Couples** who want both partners to know where everything is, not just one.
- **Children of ageing parents** who want to help them put their affairs in order, gently and early.
- **Anyone starting out**, who wants to build the habit of knowing their numbers.

You do not need to be good with money to use Roots. It is written in plain English, it explains every term, and it
starts you off with a sample family so you can see how it works before adding your own.

## Give your family the gift of knowing

Set aside one evening. Add what you have, fill in the Family file, and show it to the person who would need it. It
may be the most caring thing you do for your family this year.

**[Download Roots for Mac](https://github.com/nagabudigam/roots/releases/latest)** · free and open source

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
