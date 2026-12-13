# Family Net Worth: UX and language review

December 2026. Ten parallel expert reviews: onboarding and navigation, visual design, data entry and import, numbers and charts, accessibility and family handover, plus plain-language reviews of Home, Holdings, Plan, Health, and Guide and Backup.

Status key: **Fixed** = already changed in the app. Everything else is a recommendation.

---

## 1. Bugs and data-loss risks

| # | Problem | Status |
|---|---|---|
| 1 | Any amount of ₹100 Cr or more showed ten times too small ("₹150 Cr" read "15 Cr"); the projection chart axis was wrong because of it | **Fixed** |
| 2 | An amount the app could not read ("Rs 18 lakh", "5,000/-") silently became ₹0 | **Fixed**: understood now, or kept unchanged with a message |
| 3 | Clearing birth year or retirement age saved 0 | **Fixed**: old value kept |
| 4 | Tapping into a field after an edit selected the whole value, so the next key wiped it | **Fixed** |
| 5 | Importing a second Groww file (e.g. your wife's) without changing "Belongs to" deleted the first person's holdings | **Fixed**: removal now off by default; owner defaults to the person being viewed |
| 6 | Delete had no confirmation and no undo | **Fixed**: "Deleted · Undo" message for 6 seconds |
| 7 | Import had no undo | **Fixed**: "Import done · Undo" |
| 8 | "Backed up" was recorded even if the share sheet was cancelled | **Fixed** |
| 9 | The same Groww layout is treated as one source, so re-importing for another person can still duplicate or move holdings | Open: match on ISIN regardless of owner; read the client name from the file |
| 10 | "Add" creates a blank record that stays if the sheet is closed (₹0 holdings, "Member 2") | Open |
| 11 | Pressing Escape, or a first desktop click on Done, can lose the last edit | Open |
| 12 | Restoring a backup asks first only if there are holdings; it doesn't show the backup's date | Open |
| 13 | Restoring a locked backup silently turns the lock on with that password | Open |
| 14 | Android Back and browser Back leave the app from anywhere, including an open edit sheet | Open, high priority for Android |
| 15 | Printed Family guide prints grey example text ("Bank locker 114…") in empty fields | Open, high priority: a grieving reader could act on it |

## 2. Top UX improvements, ranked

1. **First launch shows a stranger's ₹90 L.** Make the welcome screen the first thing; make the sample opt-in and read-only; remove "Keep as mine", which turns invented data into yours.
2. **Setup has no map or time estimate.** A "Set up in about 5 minutes" card with 3 numbered steps: your family (1 min), import Groww (2 min), monthly expenses (2 min).
3. **Future rupees vs today's money is confusing.** Default every future figure to today's value and label it ("in 2053 rupees" / "at today's prices"). A spouse reads ₹61 Cr as real wealth.
4. **The projection chart is squashed by the "good markets" band.** Scale to the selected line, label the end value, drop the legend, label only ₹1/5/10 Cr dots, and make the tooltip work on touch.
5. **Health check points to the wrong first gap.** It picks the first failure (emergency fund, 95% done) instead of the biggest (life cover ₹1.6 Cr short). Rank by shortfall; amber when 80% there.
6. **Home tiles repeat or mislead.** "Next: ₹1 Cr" repeats the hero. Replace it with "Fix first: Life cover · ₹1.6 Cr short".
7. **Backup is hidden on phones.** Add a Backup tab, or "Back up now" on Home. Hide "Not backed up" while viewing sample data.
8. **Family guide is ordered for the earner, not the reader.** Open with "If one of us passes away: first steps", then people to call, money usable this week, then each person's items. Move the progress bar and checklist to a "Prepare" section.
9. **Edit sheet is 19 fields at once.** Show Type, Name, Owner, Worth today and Monthly amount; put the rest under "More" and "For your family · 2 of 6 done".
10. **Amount entry.** Numeric keyboard, quick [K] [L] [Cr] chips, and a live "= ₹25 lakh" echo while typing.
11. **Two different "Equity %" figures** (25% including your home on Home, 46% without it on Health). Label both.
12. **Advice reads like regulated investment advice.** It names fund categories, PMS, AIFs, REITs and says "suggested". Change to "rule of thumb", remove product names, and put a disclaimer at the top of the card.
13. **The person filter appears only on some tabs and changes position.** Use one "Viewing: Whole family" chip in the header on every tab.
14. **The sheet is not a real dialog** for keyboard and screen-reader users, focus is lost on every screen change, and small grey text fails contrast (#8a8e95 is 3.3:1). Use a native dialog, move focus to the heading, darken the grey to #6b7078.
15. **Not ready for Hindi or regional languages.** Move the text to one dictionary, and check Devanagari font fallback.

## 3. Visual design, still open

- Chart colours still come from the old bright palette (Google blue, orange, pink). Swap to the calm palette: equity #1f2a37, fixed income #5a6b80, property #9aa8b8, gold #c08a1e, cash #cfd5dc, other #7d6b5d.
- Too many font sizes (17) and weights (6). Use 7 sizes: 44 display, 24, 20, 17, 15 body, 13, 12, and weights 400, 500, 600.
- Stacked accordions look like a list of buttons; group them into one card with hairline dividers.
- Replace the remaining text glyphs (⚠ ✓ ! + −, the "*" avatar) with icons.
- Health rows are cramped; stack title, value, then "Aim for".
- Desktop wastes width below the hero; use a two-column grid and cap text at about 70 characters per line.

## 4. Plain language

### 4.1 One set of names, used everywhere

| Now | Use instead | Why |
|---|---|---|
| Holdings (tab) | **My money** | Broker jargon; the tab also has loans, insurance, family |
| Health (tab) | **Check-up** | "Health" reads as health insurance |
| Guide (tab) | **Family file** | "Guide" sounds like app help |
| Data / Data & safety | **Backup** | Vague; two names for one screen |
| Assets (sub-tab) | Investments | What people think they are adding |
| Family (sub-tab) | People | Clashes with "Whole family", "Family file" |
| Growth (sub-tab) | Future | Says what it shows |
| Asset mix | Investment mix | Jargon |
| Joint / family | Shared | Instant |
| Equity (bucket) | Shares and equity funds | |
| **Debt (bucket)** | **Fixed income (FD, PF, bonds)** | Critical: "Debt" is read as loans |
| Liabilities | Loans / What you owe | |
| Net worth (first screen) | All your family's money | Keep "net worth" elsewhere with a "What's this?" |
| Passphrase | Password | Familiar word |
| Future rupees / Today's money / inflation-adjusted | **Amount then / Today's value** | Three names for one idea |
| FIRE, Lean / Traditional / Fat / Coast FIRE | When can work become a choice? Basic / Full / Comfortable freedom, Free to slow down | Most users don't know FIRE |
| Step-up | Raise the monthly amount by (% a year) | |
| Risk appetite: conservative / moderate / aggressive | Comfort with ups and downs: Careful / Balanced / Bold | |
| Essential / Lifestyle | Must-pay / Optional | |
| Unallocated | Left over | |
| Restore | Open a backup file | |
| Held as / Nominee status | Whose name(s) is it in? / Is a nominee added? | Bank language |
| 6 mo, 1 yr 3 mo, /mo | 6 months, 1 year 3 months, a month | Short forms are hard to read |

### 4.2 Home and navigation

| Now | Suggested |
|---|---|
| Sample data · Start fresh · Keep as mine | You're viewing a sample family · Start with my family · (remove "Keep as mine") |
| Not backed up / Backed up 3 h ago | No backup yet / Backup saved 3 hours ago |
| Your family's whole net worth, in one place | All your family's money, in one place |
| Everything you enter stays on this device. | Everything stays on this phone. No sign-up needed. |
| Import a statement | Upload a statement (Excel or CSV from Groww, Zerodha…) |
| Add by hand (opens Family) | Add family first |
| Assets / Loans / Investing ₹88,000/mo | You own / You owe / Invest monthly ₹88,000 |
| Next: ₹1 Cr · 6 mo · at the current pace | ₹1 crore in · 6 months · if you keep investing like now |
| Retirement 257% of the money needed | Retirement · On track (or "57% ready") |
| Family guide · 3 of 14 items documented | Family file · 3 of 14 have nominee details |
| 1 holding value is getting old | 1 investment hasn't been updated in over 6 weeks |
| Ages and incomes drive every projection and check | Ages and salaries are used in every estimate and check |
| Unlocks the budget, and the insurance and loan checks | Needed for your budget and to check insurance and EMIs |
| Back up your data · It lives only on this device… | Save a backup copy · Right now it's only on this phone. If the phone is lost, so is your data. |
| At the returns you expect, your investments add about ₹2,948 a day | If your investments grow as expected, they earn about ₹2,948 a day |
| That is a lot riding on one holding | If it falls, a big part of your savings falls with it |
| Your best performer so far | Your best investment so far |
| Invested and what it is worth | Profit or loss so far |
| By family member / 2 owners | Who owns what / 2 people |
| Liabilities by type / liabilities are 31% of assets | Your loans, by type / Loans equal 31% of what you own |
| Protection, not wealth: cover is not counted in net worth | Insurance protects your family. The cover amount isn't counted as your wealth. |

Small fixes: "1 days ago" → "1 day ago"; "1 holdings" → "1 investment"; the ✱ avatar → a family icon.

### 4.3 My money (Holdings), edit sheet and import

| Field | Suggested label | Helper text, with an example |
|---|---|---|
| Name | What is it called? | e.g. SBI FD, HDFC Flexi Cap Fund, Amma's gold |
| Owner | In whose name? | |
| Current value | Worth today (₹) | What you'd get if you closed it today. For PF/PPF, the passbook balance. |
| Amount invested | Total you put in (₹) | Only the money you paid in. Leave blank if unsure. |
| Monthly contribution | Added every month (₹) | Your SIP, PF cut from salary (yours + employer's), or RD. |
| Step-up % | Raise the monthly amount by (% a year) | Blank = same as your salary raise |
| Expected return | Growth you expect (% a year) | Blank = usual rate, e.g. 7.1 for PPF |
| Account / folio / demat no. | Account or folio number | e.g. Folio 1234567/89 |
| Nominee status | Is a nominee added? | Yes / No – chose not to / No nominee yet / I'm not sure |
| Nominee name | Nominee's name (and relation) | e.g. Sunita (wife) |
| Amount outstanding (loan) | Still to repay (₹) | |
| Monthly payment (loan) | EMI per month (₹) | |
| Cover amount (policy) | Sum assured / cover (₹) | |
| Take-home income (₹ a year) | Take-home pay per year (₹) | Salary in your bank × 12. e.g. ₹80,000 a month = 9.6L |
| Income amount | Amount each time (₹) | e.g. 45,000 every 3 months |
| Expense amount | Amount per month (₹) | Yearly school fees of 60,000 = 5,000 |

Type names: Shares (stocks) · Mutual funds – equity / hybrid (mixed) / debt (bonds) · PF (Provident Fund) · NPS (pension) · FD, RD, post office & bonds · Gold (jewellery, coins, bonds) · Property (house, flat, land) · LIC / ULIP savings plan · Bank savings & cash · Employer shares (ESOP/RSU) · Crypto (Bitcoin etc.). Loans: Car / bike loan · Unpaid credit card bill · Gold loan or loan on FD/shares. Policies: Life cover (term plan) · Health / mediclaim · Accident or serious illness. Relations: Me · Husband / wife · Someone else I support.

Import: "found 2 holdings" → "found 2 investments"; "Import 2 holdings" → "Add 2 investments"; "Columns used" → "Which column is which (change only if the numbers look wrong)"; "Saved as" → "Type"; error → "We couldn't read this file. Download your holdings report as Excel or CSV from your broker or fund app, then try again."; privacy line → "Your file stays on this device. Nothing is uploaded."

### 4.4 Plan

| Now | Suggested |
|---|---|
| Time to first ₹1 Cr | When you reach ₹1 crore |
| Net worth in 30 years · poor ₹36.3 Cr, good ₹138 Cr | Wealth in 30 years (amount then) · Could be ₹36 Cr to ₹138 Cr |
| Projected family net worth | How your family's wealth may grow |
| Dots mark each crore milestone on the future-rupee line | Each dot is another ₹1 crore |
| Range from poor to good markets | Likely range: bad years to good years |
| Assumptions · Returns, inflation, salary hike | Your guesses · Growth, price rise, yearly increase |
| Expected return for each asset class | How fast each investment grows in a year |
| Projection horizon / Market swings (100% = typical) | Years to show / How much markets go up and down (100% = normal) |
| Salary growth, family default (it actually raises monthly investing) | Increase your monthly investing each year by |
| Income stops in | Salaries stop in |
| ✓ On track. The projection covers the need with ₹21 Cr to spare. | ✓ On track. You may have ₹21 Cr more than you need (2053 rupees). |
| …cover the need in 100% of them | Write "9 in 10" or "almost all"; never "100%" |
| Unallocated | Left over |
| Set aside / 6 months (emergency fund) | Goal: 6 months of costs. You have 5.7. |
| Leave out loan payments and investments | Don't add EMIs or SIPs here. They come from My money. |
| Dependents and what they will need | People who depend on you |

Retirement odds, in two sentences: "Markets go up and down, so we tried 300 possible futures, and you had enough in 270 of them (9 in 10). In a bad case you may have ₹21.8 Cr, in a good case ₹68 Cr (2053 rupees)."

### 4.5 Check-up (Health)

| Check | Why it matters | Aim for |
|---|---|---|
| Emergency money | Money you can get quickly for a job loss or sudden bill, so you don't borrow or sell | ₹8.4 L (6 months of costs and EMIs) |
| Health insurance | Pays hospital bills, so your savings stay safe | ₹20 L (₹5 L per person, at least ₹10 L) |
| Life cover for {name} | If something happens to {name}, this helps the family live and pay off loans | 10 times yearly income, plus loans |
| Accident cover | Pays if an earner is hurt and can't work; life cover doesn't | Some cover for each earner |
| Loan EMIs | If EMIs take too much of your pay, little is left to save | Not more than 40% of take-home pay |
| Monthly saving | The part of take-home pay you save each month | At least 20% |
| Money for retirement | Enough to live on after work stops | ₹X needed |
| Will and nominees | So your money reaches your family quickly, the way you want | A will, and a nominee on every account |

Other changes: "Minimum:" → "Aim for:" (the loan check read "Minimum: At most 40%"); "suggested" → "rule of thumb"; "Under by 25 pts (₹22 L)" → "₹22 L below the guide"; "Foundation / Preserving" → "Getting started / Protecting what you have"; remove product names (flexi-cap, gold ETFs, PMS, AIF, REITs) from the stage bullets.

Disclaimer for the top of advice cards: "For learning only, not advice to buy, sell or change any investment or policy. Talk to a SEBI-registered adviser before you act."

### 4.6 Family file (Guide) and Backup

First steps, rewritten for a grieving reader:
1. Get the death certificate from the municipality or panchayat, and ask for 10–15 copies.
2. Do not use their ATM card, UPI or net banking, but keep their phone SIM recharged for OTPs.
3. Call a trusted relative or your CA from "People who can help"; you do not have to do this alone.
4. Find the will and the important papers listed in this guide.
5. Call the life insurance agent or company first; this money usually comes fastest.
6. Tell their office: ask about last salary, PF, pension, gratuity and group insurance.
7. Visit each bank with the death certificate; "either or survivor" accounts keep working.
8. Keep paying loan EMIs and your own premiums, and ask each lender if the loan had insurance.
9. Claim each item using "How to claim"; with no nominee or will, get a legal heir certificate from the tahsildar.
10. In the coming months: stop unneeded bills, search for forgotten money, and file their last tax return.

Claim steps become **Go to / Carry / Ask for** for each type (e.g. PF: Go to the last employer's HR · Carry death certificate, UAN, nominee's Aadhaar, PAN, cancelled cheque · Claim PF balance (Form 20), family pension (Form 10D), EDLI insurance (Form 5IF)).

Section order: Our family's money guide · If one of us passes away: first steps · People who can help · Money you can use in the first weeks · Where the important papers are · each person · How to claim each kind of money · Income and which account it goes to · Who depends on us · Monthly household costs · Bills and auto-payments to stop or move · Money families often forget · Find forgotten money (official websites).

Backup screen: "Save to a folder you control" → "Save automatically"; "Passphrase lock" → "Password lock"; "Backup file / Never saved" → "Backup copy / No backup yet"; "Restore from a backup file" → "Open a backup file"; lock screen "Erase this browser's copy" → a quiet link "Forgot password? Delete and start again", with "Can't remember it? Look with the will, in a sealed envelope, or ask family. It cannot be reset."

Facts to check before release: the insurance regulator's site is mainly for complaints, so point to each insurer's unclaimed-amount search; the PPF death claim form name may have changed (say "the death claim form"); the privacy page is still marked Draft.
