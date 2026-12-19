# AGENTS.md

Guidance for AI coding agents and human contributors working on Roots. Read this before changing anything.

## What the app is

Roots is a private family net-worth tracker for Indian families: investments, loans, insurance, goals, a plan, a
check-up and a Family file (what to do if someone dies). It is a **Mac-only Electron app**. The whole UI is one file,
`www/index.html` (HTML + CSS + vanilla JS, about 3.2 MB and 25,800 lines in Dec 2026, no framework). The Mac side is `desktop/*.js`. Ask Roots is an
assistant that runs on a local model (Ollama or LM Studio on `127.0.0.1`).

Design docs: `docs/HLD.md`, `docs/LLD.md`, `docs/SECURITY.md`, `docs/DEVELOPMENT.md`.

## Hard rules

1. **No server, no network.** The page may load only `app://family/…`. Do not add fetches, CDNs, web fonts, remote
   images, analytics, telemetry, crash reporting or auto-update. The main process may call only `127.0.0.1`
   (11434 Ollama, 1234 LM Studio, 8178 Whisper).
2. **No new libraries or external code** (npm packages in the app, copied minified code, CDN scripts) without the
   owner agreeing first.
3. **Data privacy.** Never log, print, send or screenshot real family data. Tests use temporary `userData` folders and
   the sample family. Files are written mode `0600` via temp file + rename. Notifications never contain amounts.
4. **Mac only.** Target macOS on Apple silicon. Browser and Capacitor code paths exist but are not supported targets;
   keep them working only where it is free to do so (`if (window.rootsHost && …)` guards).
5. **Indian formats.** Money through `fmt()` (₹, L, Cr, `en-IN` grouping); typed amounts through `parseAmt()`;
   dates with `en-IN`.
6. **Plain-English UI copy.** Write for someone who has never used a finance app: "you" and "your family", short
   sentences, explain a finance word the first time, "this Mac" not "the device". No jargon in buttons.

## Where things live

```
www/index.html        the entire UI (edit this, never desktop/www/)
desktop/main.js       window, app:// protocol, network block, permissions, menus, Dock, theme
desktop/preload.js    window.rootsHost bridge (the only API the page has)
desktop/host.js       data files (roots.json + 30 daily copies), local LLM client, speech-to-text
desktop/lock.js       Touch ID (safeStorage + promptTouchID), screen-lock/sleep lock, idle tick
desktop/voice.js      read-aloud: local speech model or macOS say
desktop/remind.js     reminders as notifications, Dock badge
desktop/report.js     Family Report PDF (printToPDF in a hidden, script-free window)
desktop/docs.js       policy PDFs: encrypted files in Roots data/docs, locked viewer window (rootsdoc://), Save a copy
desktop/handoff.js    hand-offs (p3-handoffs): save the locked read-only copy (0600), Share it, Show in Finder
www/vendor/pdfjs/     pdf.js 6.5.438 (Apache-2.0, owner-approved), reads policy PDF text; see THIRD_PARTY_NOTICES.md
desktop/build.mjs     copy www, icon, package, ad-hoc sign, dmg
desktop/*smoke.js     end-to-end tests
```

Block markers inside `www/index.html` (search for them):

| Marker | What |
|---|---|
| `/* ================= Roots theme: Clean ================= */` | All colours (CSS variables) |
| `/* ===== Audit fixes: … */`, `/* ================= v4: … */` | Older CSS layers |
| `/* v5: <feature> */` | Current work, in CSS and JS: shell, forms, sign-in, overlays, mac layout, ask chat, voice, ask footer, menu commands, palette, excel, report, reminders, appearance |
| `/* ---------- constants / state / storage / calculations / render / events ---------- */` | Core sections |
| `/* ================= Sign-in v2 … */` | Encryption, slots, lock screen, setup |
| `/* p3-<name> css */ … css end`, `/* p3-<name> js start */ … js end` | Build plan 3 blocks (Waves 0 to 4); owner functions and state fields of each in `docs/LLD.md` §19 |
| `p3-w0` | Wave 0 shared owners: `assumptions`, `potPlan`, `retirePool`, `simulate`, `mixNow`, `xirr`/`retOf`, `fresh`, `rule`, `snapNow`, `withScenario`, `ownersOf`, `askGuard` |
| `p3-review`, `p3-journey`, `p3-pots`, `p3-fresh`, `p3-trust`, `p3-returns` | Review then→now; first screen and setup; goal pots and Your plan; source and date, price file; "how" panels, assumptions, markets-fell card; returns and yardsticks |
| `p3-cas`, `p3-holdings`, `p3-lead`, `p3-lead-ui`, `p3-imports`, `p3-rules`, `p3-fix1` | Statement PDFs; owners, HUF, RSU, money abroad, alerts; statement readers tell the alerts; EPF/NPS/bank/tradebook files; India rules table; retirement-money fixes |
| `p3-ui-shell`, `p3-ui-flow`, `p3-ui-checkup`, `p3-ui-invest`, `p3-ui-owe`, `p3-ui-plan`, `p3-ui-family`, `p3-ui-forms` | Layout only, one per page group |
| `p3-ui-fix-shellforms`, `p3-ui-fix-checkplan`, `p3-ui-fix-investowe`, `p3-ui-fix-flowfamily` | Layout fixes after the UI branches were merged |
| `p3-draw`, `p3-life`, `p3-steps`, `p3-handoffs` | Taking money out; year by year, cannot work, keep or close, rent or own, what applies; Our steps; briefs, pack, locked copy, phone page (Wave 4) |
| `p3-tax`, `p3-scen`, `p3-loan`, `p3-mix`, `p3-funds`, `p3-spend`, `p3-files` | Tax and gains; plans and stress tests; pay early or invest, credit scores; bands, fit, money rules; fund score and costs; regular payments and limits; file ledger and Ask change cards |
| `p4-engine`, `p4-agree` | Wave 4: `needs()` is the one retirement answer (each account's rules, medical costs); one owner for the investments total and gain (`agInv`) and the money left over (`agFree`) |
| `p4-home`, `p4-ask`, `p4-learn` | Wave 4: Home's "Worth a look" and the "Look closer" card; Ask Roots knows every new page; Roots' own Learn notes and four new Family Report parts |
| `p4-e2e-flow` | Wave 4 end-to-end fixes for Income & spending: salary cuts only for those who work (`e2fCutOk`), a pension and other typed income in tax (`e2fOwnInc`, `e2fPenTax`), a month that costs more than comes in is taken from savings in `simulate()` (so Year by year and Retirement agree), shared income split equally for the tax, titles skipped in short names (`e2fW0`), Undo after saving an expense or income, the narrow bar and the lock screen |
| `p4-e2e-plan` | Round-5 end-to-end fixes for Goals & retirement (Your plan, Retirement, Taking money out, Stress tests, Plans, Work optional, cannot work, things that apply); small edits in place are marked `p4-e2e-plan` |
| `p4-e2e-check` | Wave 4 end-to-end fixes for Check-up, the Family Report and the Excel export: a retired family has no pay to invest or protect, the market cards use Our mix's money, the report's numbering, shares that add up to 100% |
| `p4-e2e-invest` | End-to-end fixes for Investments and Property: one short/long-term split (`txLots`) on Gains, Our mix and the exit worksheet, cess included; fund score's goal check follows Our mix; Fund health's level; retired families not asked for pay |
| `p4-e2e-home` | End-to-end fixes for Home, the shell, Ask Roots and Settings: milestones passed and next, the spending-shortfall note, this month in the history, ⌘K money box steps and kinds to add, first names without an honorific; round 2: the pace sentence for families who spend past income or invest nothing, a quiet Home for a family with nothing typed, no brand names, Keep it safe in the setup progress |
| `p4-e2e-forms` | Wave 4 end-to-end fixes: Undo after an edit, per-kind loan and policy forms, a retired person's form, guided setup (names, gold kind, steps not done, money box and step bar, Quick add); goals before work stops never paid from PF or NPS |
| `p4-docs` | The last check in `desktop/plan-smoke.js` (no block in `index.html`). A new `p4-<name>` adds a row here and in `docs/LLD.md` §19.4 in the same commit, or plan-smoke fails |
| `p4-e2e-owe` | End-to-end fixes on Loans and Insurance: one life-cover gap everywhere, a shortfall inside the aim's rounding is not a gap, a retired family is not asked for term plans or take-home pay, long names wrap or shorten (`owClose`, `owNoEarner`, `owMedWay`) |
| `p4-e2e-family` | End-to-end fixes: Family's wills list agrees everywhere, the pack's gaps, the copies' retired wording and shortfall, Learn opens the note itself and searches whole words; round 2: the books card and Check-up step 11 count every grown-up, Learn cells name their Check-up step, phrase-first search, one-person and retired phone page |
| `p4-e2e2-owe` | End-to-end round 3 on Loans and Insurance: one super top-up size with Check-up (`owe2Top`), no "term plan first" for a policy whose owner has no pay to replace (`owe2NoEarnBox`), one end year on Life's card, the books' Life cover step names every earner, no tax claim in the home-loan tip, card dues first in Pay early's money box; second fixes: keep or close says "after tax" only when the FD is taxed and asks for an income not typed (`owe2FdKind`), the credit habit's pay day (`owe2PayDay`), Life's chart with no end year |
| `p4-e2e2-invest` | End-to-end round 3 for Investments, Property and Our money rules: Our mix's funds never pass the level's top count and a kept flexi or multi cap fund does the large & mid cap part, a retired family with no SIP is offered no new fund kind, the journey's year and the cost card's retirement year agree with the other screens, "less tax later" with cess, the import error card, the narrow pot table, short messages that do not follow you to the next page; second fixes: Fund health's next step agrees with Our mix's level, Family stage does not suggest a mid-cap fund to a family that holds one, the Gains step puts a goal's units Our mix moves into the safer fund (one move per line), the emergency aim and the amount held are told apart in Our money rules, first names in Statements |
| `p4-e2e2-check` | End-to-end round 3 for Check-up, the Family Report and the Excel export: the money box is "N of 11 filled" everywhere (`e2cFilled`), cash flow names only what goes out (`e2cOut`), Review's to-do list has every money-box step To do lists, the retirement tile says whose year it is, Life changes cards fit a retired family and use one year, one date format in To do, the report's retirement box once work has stopped, "1 loan" in the export; second fixes: the report's must-pay line names Check-up's figure with EMIs, Life changes cards that do not apply (no children, no salary) say so with the right button, the report's Your plan parts run 1, 2, 3 |
| `p4-e2e2-tour` | Round-3 fixes from the standing tour (every page, dark/light, 420 px): Our mix's tax lines dated, India rules says the cess is used as 4% until added, one money-box "filled" count (`e2tBox`), What you hold today multiplies the number held (`e2tNowW`, `e2tLotW`), Our steps honours `owClose`, the person form asks pay a month (`e2tMo`), Home chips list every grown-up, steady notice strip at 420 px |
| `p4-e2e2-tour2` | Round-3 second fixes from the standing tour: Buying lots, What you hold today and What Roots works out say which worth they show and tie the gap to the open split/bonus question (`e2t2Gap`), What you hold today fits 420 px, From the library chips wrap on every page, Our mix's move-in tax line dated, Home's chart says living costs are not in it when no spending is typed, Family › People shows take-home a month |
| `p4-e2e2-plan` | Round-3 end-to-end fixes for Goals & retirement: "safety net in place" only when it is, the Plans verdict checks the goals after a break, stress badges follow the money, must-pay from your money nets the pension first (Work optional and the spending band agree), Work optional says "investments less loans", nothing free until spending is typed, a home loan past about 70; round 3b: Your plan says why savings pay less than Taking money out shows, a pension is taxed for its owner, a near goal paid from shares says what to do, the cannot-work badge is not red when the money lasts, rent or own for a pension, the Plans table and the hint gap at 420 px; small edits in place are marked `p4-e2e2-plan` |
| `p4-e2e2-family` | Round 3 end-to-end fixes for Family and the copies: one shares figure in the fall lines (`wlFallAt`), no spending typed is not ₹0 free, only the outgoings, insurers and offices a family has, a one-person family is "you", the Investments table leaves out property and jewellery (agInv's rule), Learn's library count and book-note wording; round 3b: first names in the Wills & nominees summary and policy cells, "and N more, among them …" in the pack, "the same ₹X" when goal money adds no shares, no "Call …" step with nothing to call, "No investments.", one phone title, Learn's money-box search keeps to the chosen books |
| `p4-e2e2-flow` | End-to-end round 3 on Income & spending: typed FD interest counted once with the FD's own (`e22fIntOnce`), one spending base for the shares of income (`e22fSpend`), Money in follows the kind of work, one "before PF and NPS" figure, the bar scaled to income with spending not typed, Year by year asks only for what is missing and shows it scrolls, the month short before Your plan's lines, Save with empty limit rows, narrow tax boxes and names. Second fixes: every toast from before a lock goes, one label for the extra-NPS row, “under 1%”, typed interest shown as money in after work stops on Year by year (`e22fRetInc`), Money out with spending not typed, the limits row's button, what can close a short month (`e22fFix`), “each of you” only with two people |
| `p4-e2e2-forms` | Round-3 end-to-end fixes for the forms and guided setup: a setup loan with no EMI is asked about once, an empty Something else goal is dropped and not counted, labels under the setup's amount boxes at narrow widths, an erased other-window copy is never the main button, first names in the 70 / 30 chip, card and family-loan words in the loan form, the setup bars count steps done; round 2: a loan with no EMI is named on the money box and Home (`p4e2fEmiGap`), goals typed count the goals step done, the finish screen's bar, first names on owner chips and When you stop working |
| `p4-e2e2-home` | Round-3 end-to-end fixes for Home, the shell, ⌘K, Ask Roots and Settings: a change card asks when the kind named (PF, FD, shares) does not match the holding (`e2hKinds`), "Something changed?" fits the family, equal amounts get equal shares (`e2hPct`, used by `pc100` and `e2Pcts`), no white block under the net worth card, ⌘K finds income, avatars from the first name; second fixes: the net worth chart grows so the card and the side column end together (`e2hChX`), a change card waiting for an answer shows no ticks and says why Approve is off, "Left each month" counts a month already short, one run of text in the dips chips, the axis year before the last; small edits in place are marked `p4-e2e2-home` |
| `p4-e2e3-owe` | End-to-end round 4 on Loans and Insurance (final screenshot tour): first names on Insurance and the credit scores once a family name is long (`owe3Txt`), the Life card's next step names the year work stops, the timeline's last year inside the card, savings that meet the aim mean no "term plan first" in keep or close and no "₹0 aim" on the books' home-loan card, "no life cover of their own" in Premium and your pay, "your life cover" in the banner, the need label off the cover line (`owe3NeedY`), Pay early or invest's dated tax line and a what-if line when more goes out than comes in; second fixes: Life's chart with no end year is solid till work stops and dotted after (`owe3Unk`), axis years spaced (`owe3Xs`), the need label above the cover line, "short by" inside the need label when the suggested box is narrow, no term-plan buttons when savings meet the aim, "a second term plan" when one is held, first names on Papers, keep or close, the PDF check chips and the premiums set aside |
| `p4-rule-ybyr` | Owner rule (19 Dec 2026): Income & spending › Year by year opens on Today's prices (the switch still offers That year's rupees; the choice holds until Roots locks), a line under the title says which prices the amounts are in, and Ask Roots' lines for the page say both (`p4ryLine`) |
| `p4-rule-fdint` | Owner rule (19 Dec 2026): interest typed in Money in that is an FD, post office deposit or bond's own interest (the `e22fIntOnce` match) is counted once in the plan too: while anyone works, that part of the holding does not also grow (`fdiShares`, `fdiWith`; wraps `simulate` and `drGrow`, so `needs()` and `lifeYears()` follow); Money in's hint says so (`fdiHint`) instead of asking the family to set the FD's growth to 0 |
| `p4-rule-loan70` | Owner rule (19 Dec 2026): a home loan is repaid by about 70. Rent or own's default Loan years end when the youngest earner turns 70 (at most 20, at least 5); earners are grown-ups with pay still working in the move-in year; with none (retired, all stopped work by then, or no pay typed yet) there is no loan by default and the card says which; a shorter loan also shortens the comparison and the note says so; typed years or down payment win (`rlLoan`, `rlNote`) |
| `p4-rule-mixcap` | Owner rule (19 Dec 2026): a retired family (`osRetired()`) stops at level 2 of the books' 5 model portfolios, an index fund with money market and banking & PSU funds; Our mix, Fund health, the fund score, Family stage and the add-a-kind rows never offer an aggressive hybrid, large & mid cap or higher kind, and funds already held are kept and explained, not sold (`rmcOn`, `rmcLvl`, `rmcRow`) |
| `p4-rule-cover` | Owner rule (19 Dec 2026): life cover needed = max(0, the books' yardstick − investments not set aside for goals or retirement), worked out once in `lifeNeed()` (`rcFree()`), so Insurance › Life, Check-up, Your plan, Stress tests, the Family Report and Ask Roots agree; the "how" text shows the subtraction; families with nothing free see no change |
| `p4-e2e3-home` | End-to-end round 4 for Home, the shell, Ask Roots and Settings: a month that costs more than comes in is paid from savings in a one-person or shared view too, so the people add up to the family, and a person view names the family's shortfall (`e3hFamShort`); the change card's "Left each month" names Home's shortfall and Your plan's steps; the health step ties the badge's gap (today's aim) to the super top-up (the aim after 45); Backup for a family with only names; whole goal names in the dips chips; a small kind keeps its % in Where the money is; the person tile's "In N years" says goals and living costs are paid; notice strip and net worth subtitle at narrow widths; small edit in place in `simulate` marked `p4-e2e3-home`; round 4b: a small kind's % shows whole down to about 19 px, a retired family's shortfall in the person and shared views and on the chart line (`e3hFamShortR`), one card for a grown-up with nothing in their name |
| `p4-e2e3-invest` | End-to-end round 4 for Investments, Property and Our money rules: Fund health's fund count follows Our mix's level-2 cap for a retired family (`mfRange`), an emergency pot with no aim is not "Inside", it waits for free money instead of "₹0 to safe money", the emergency step agrees with This month (`e3iEfStep`), "Why not just 100 − age?" says what the retirement pot uses (`e3iWhyTail`), first names in the yardstick table, Person by person and Get help, the exit worksheet, Gains' protection and losses lines, "no loan" Loan years in Rent or own, the index-fund tests at 420 px; second fixes: first names in Holdings' freshness line, Our mix's step card with no spending typed (`e3iNoAim`), a retired family's fund count told as work having stopped, "no loan" Loan rate, rule 2 with no new money (`e3iRule2`), Family stage's emergency bullet agrees with the step |
| `p4-e2e3-flow` | End-to-end round 4 on Income & spending: an FD's TDS limit (₹1 L, Form 15H) and the 80TTB ₹50,000 deduction for someone 60 or over on From what you own (`e2e3fSenior`), a negative safe-to-spend named as the shortfall, the 10% book note gives the banner's steps (`e22fFix`), only the outgoings a family has (`e2e3fOut`), a planned move from savings is not a top-up from Invest-it, first names on the parents' health line, empty Year by year asks for money in too, links on the empty From what you own card, the narrow folds' status under the title; second fixes: Spending and saving limits gives the banner's steps (`e2e3fLimStep`), no plan line waits when there is none (the rest comes from savings), the FD's and a fund's TDS in the TDS column and off "not cut at source" (`l.tdsAmt`, `P.tds`, `I.tds`), "under 1%" and a short share header at 420 px; small edits in place are marked `p4-e2e3-flow` |
| `p4-e2e3-plan` | Round-4 end-to-end fixes for Goals & retirement: Work optional's goals figure says why it differs from the Goals "today" costs (`e3pGoalWhy`), the "Stop adding" amount rises each year you wait and says so, or says it is the same as "Today's life covered" after work stops (`e3pCoast`), a retired family's "On your path"; Stress tests say how often the full life cover still breaks (`e3pUpTxt`, `e3pUpStep`) and a year after the money runs out is ₹0; Things that apply to us without "₹0 → ₹0" (`e3pFT`) and an empty family's break line; the PF/NPS "Partly" note only with a Partly row; the spending band's trim while the income floor pays all; Rent or own's no-pay note before anything is typed; Look closer in one column at 420 px; small edits in place are marked `p4-e2e3-plan`; round 4b: the Coast note wraps inside its column at 420 px, the hero says “past the year you plan to stop” when the level comes only after work stops (`e3pLead`), the Coast “rises” sentence only when the rising amount shows (`e3pCoastHow`), one parenthesis in One income, “the income floor pays all of it” on the must-pay card, Retirement words for a family past 60 with no goals or spare money, one no-loan note on Property for a retired family, Your plan's spending line opens Income & spending |
| `p4-e2e3-check` | End-to-end round 4 for Check-up, the Family Report and the Excel export: the report's spending band names the money in today's prices, To do's goal and retirement amounts wait until spending fits the pay (`e3cOver`), a one-person family's health step, Life changes with no SIP and when savings meet the life cover aim, step 2's button once in place, the report's tax date on the gains note and regime table, the report's tables in a narrow window; second fixes: Life changes' raise and fall cards wait on spending that fits the pay, no fund steps for a family with no shares, "Five years before retirement" when it is further off, the report's tax date once per table, band ranges that do not break, a gap between parts, column lines and a scroll shadow at 420 px |
| `p4-e2e3-family` | End-to-end round 4 for Family and the copies: gold bonds, ETFs and funds are claimed after 30 days (`e3fClaim`), the accident amount shown under the sure total (`e3fAccSum`), a guardian not named is a gap and a Refresh row (`e3fGuardMiss`), "nominee not written" on the phone page (`e3fNoNom`), the phone count says property and jewellery are in it, "Wills" with no child, the copy dialog's buttons at 420 px, the setup's Lock it and Backup show the step bar; second fixes: the accident amount under the claim list, a one-person family's Learn link and pack PDF say "If you are not there", the Family file banner names guardians only with a child under 18 (`e3fWillsWord`) |
| `p4-e2e3-forms` | End-to-end round 4 on the forms, guided setup and sign-in setup: the setup's money box is "N of 11 filled" with a colour key, Home's net worth chart goes below ₹0 instead of stopping at it (`p4e3Raw`, the chart's copy only; `nwDraw` changed in place for the axis), the sign-in message sits under its box and the typed name and passphrase stay, Back keeps its place, one step label at narrow widths, one date line and "Kept for which goal?" after Growth in the holding form, first names in the setup's owner boxes; second fixes: the key names grey ("not counted yet"), the box and finish pages say "N of 11 filled", the lock step's rail has no step label at any width, wrong recovery words bring the message into view, a dip number on the chart's end point is drawn over the end dot, the goal form's cost line waits for a usable year |
| `p4-e2e3-tour` | Round-4 fixes from the standing tour: the idle-cash notice and the bonus card say the amount above the emergency money's need, or that all the cash is extra when FDs already cover it (`e3tIdle`); Our mix says the safety net is covered only when Your plan does, and names what a retired family's savings pay each month (`e3tSafeOpen`); Buying lots at 420 px (Held line under the table, no tall rows, says it slides sideways); toasts sit just above the narrow bottom bar |
| `p4-e2e3-tour2` | Round-4 second fixes from the standing tour: Buying lots' typed-lot remove button no longer makes its row taller at any width; From the books rows put the status chip under the text at 420 px; Our mix's emergency money row waits ("Waits: ₹X a month once there is free money") instead of "₹0 to safe money" |

## Editing the single file

- **Targeted edits only.** Find the function by name, change the minimum, do not reformat, re-indent or reorder.
- **CSS:** insert new rules **before the FIRST `</style>`** (line 6617 on 19 Dec 2026; it moves as blocks are added, so search for it). There is a second `</style>` inside a
  JavaScript template string (the Family file print copy, `guideDoc()`) and another in `reportHTML()`; inserting
  there breaks the app.
- **JS:** insert new blocks **just before `function pageHead(){`**, with a marker (`/* p4-<name> js start */` … `js end` for Wave 4).
  `npm run plan-smoke` fails if a new marker is not listed in the table above and in `docs/LLD.md` §19.
- **No temporal-dead-zone crashes.** Code that runs at load time must never reference a top-level `const`/`let`
  declared later in the file. A `ReferenceError` at load stops `boot()` and the window stays blank. Function
  declarations are hoisted; `const f = () => …` is not.
- **Extend by wrapping**, as existing blocks do (`const r0 = render; render = function(){ … }`), and keep the original
  behaviour.
- **Escape data** with `esc()` before it goes into HTML. Use `data-act` + the delegated click handler for new buttons.
- **Run the parse check after every edit:**

  ```bash
  node -e "const s=require('fs').readFileSync('www/index.html','utf8');const m=[...s.matchAll(/<script>([\s\S]*?)<\/script>/g)];for(const x of m)new Function(x[1]);console.log('parse ok:',m.length,'script block(s)')"
  ```

## Run and test

```bash
cd desktop
npm install && npx install-electron   # first time
npm start                             # run the app (copies ../www first)
npm run smoke                         # boot, legacy lock, network blocked, sign-in
npm run signin-smoke                  # sign-in v2 end to end: PASS/FAIL lines, exit 1 on failure
npm run import-smoke                  # statement import: made-up broker files + ~30 broken ones, two people, re-imports, undo
npm run insurance-smoke               # policy PDFs: made-up papers, fields, encrypted store, viewer, Ask passages (AI=1 adds the model step)
npm run ask-smoke                     # Ask Roots on every page (needs Ollama/LM Studio running); also the never-names test
npm run plan-smoke                    # the shared plan figures (pots, retirement, mix, returns, rules) on the sample family
npm run build                         # Roots.app + dist/Roots arm64.dmg (ad-hoc signed)
npm run install-app                   # build, then replace /Applications/Roots.app in place (install.sh)
```

**Installing on this Mac: always `npm run install-app`** (or `npm run install-app -- --no-build` after a build).
It asks a running Roots to quit (never kills it), replaces `/Applications/Roots.app`, checks the signature and that
the installed UI matches `www/index.html`, then deletes the unpacked build and any stray copy so Spotlight shows one
Roots. Never copy, rename or move `.app` bundles by hand and never keep backup `.app` copies: the source is in git and
`dist/Roots arm64.dmg` reinstalls the last build.

`SMOKE_OUT=/some/folder` keeps the screenshots. Runtime errors at boot show in the smoke test's `errors` line.

## Verify UI in Electron with capturePage

Do not claim a UI change works without looking at it. Write a throwaway script in `desktop/` that sets a temporary
`userData`, requires `./main.js`, waits for `did-finish-load`, sets `tab`/`sub` and calls `render()` through
`webContents.executeJavaScript`, then saves `await wc.capturePage()` as PNG (full example in
`docs/DEVELOPMENT.md` §3). Check light and dark, a narrow window (`win.setSize(400, 860)`) and the locked screen.
Delete the script afterwards.

## Security invariants (never regress)

- `contextIsolation: true`, `sandbox: true`, `nodeIntegration: false`; `devTools` only when not packaged.
- Release builds (`npm run build:release`): `setContentProtection(true)` on every window, through `desktop/privacy.js`.
  Builds for this Mac (`npm start`, `npm run build`, `npm run install-app`) leave it off so the owner can take
  screenshots while developing (owner's decision, Dec 2026). Never ship a build made without `--release`.
- `session.webRequest.onBeforeRequest` blocks everything but the app's own schemes; `smoke.js` must still report the
  internet request as `blocked`.
- Permissions: only the folder picker and audio-only microphone.
- The page reaches the Mac only through `window.rootsHost`; new bridge functions coerce their arguments; handlers
  that change state check `e.sender === win.webContents` and bound sizes.
- Encryption: random 32-byte data key, AES-256-GCM, slots wrapped with PBKDF2-SHA256 at 600,000 iterations
  (WebCrypto only). With sign-in on, nothing with amounts reaches disk unencrypted (`signin-smoke.js`).
- Locking zeroes the key and sets `state = null`; it triggers on screen lock, sleep, idle and window close.
- Automatic locking (idle, window hidden, screen lock, sleep) runs in release builds only (`AUTOLOCK` in
  `desktop/privacy.js`). Builds for this Mac open once and stay open (owner's decision, Dec 2026); "Lock now" still
  locks and the data on disk stays encrypted. `signin-smoke.js` sets `ROOTS_AUTOLOCK=1` to test the locking.
- Model output is escaped and can only produce `GO:` (open a page), `DO: whatif` and `DO: change` proposals. A change is only a
  proposal from a short list (a holding's value or date, add a goal, set a reminder date): Roots checks every amount, year and
  date against the family's own last message and runs the never-names check on every word it would save; nothing changes until
  the family clicks Approve (a spoken "yes" never approves), and each approved change has Undo and is listed in Settings ›
  Ask Roots. `ask-smoke.js` tests the parsing with fake model text, no model needed (`p3-files`).
- Excel and PDF exports keep their "this file is not locked" warning.
- Policy PDFs: encrypted (AES-GCM) with `state.docKey`, which lives inside the record, so they are as locked as the record;
  the viewer is a sandboxed window fed from memory over `rootsdoc://` (the page itself cannot fetch it); "Save a copy" says
  the copy is not locked; texts are cleared on lock. `onBeforeRequest` allows only `rootsdoc:` and Chromium's built-in PDF
  viewer extension id beyond the app's own schemes.

## Release steps

1. Bump `appVersion` in `desktop/build.mjs` and `version` in `desktop/package.json`.
2. Parse check, `npm run smoke`, `npm run signin-smoke`, `npm run ask-smoke`.
3. Manual pass of sign-in, Touch ID, import, exports, reminders, Talk mode, appearance, menus.
4. `npm run build:release` (screenshots blocked); install from the `.dmg` on a clean account and check a screenshot shows the window blank.
5. For public builds: Developer ID signing, hardened runtime, notarisation (not automated yet).
6. Release notes (mention any record-format change), tag, attach the `.dmg`. Never commit `desktop/dist/`.
