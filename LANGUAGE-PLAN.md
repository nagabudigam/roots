# Plain-language and widget review

Goal: every label, name and widget in the app should be understood by a person who has never used a finance app.
The standard is Monika Halan's style: talk to "you" and "your family", one idea per sentence, everyday words, and
explain a finance word the first time it appears.

Status: **done and merged** (327 changes across 7 screen areas, plus the rebuilt chart). Checked on 30 screen captures
(phone, desktop, dark): no errors, no sideways scrolling. A first-time-user test with dummy families follows this pass.

## How it was done

1. Captured every screen and cut it into 86 readable slices (`design-preview/lang-before/`).
2. Agreed one word list first, so the same thing has the same name everywhere.
3. Seven reviewers, one per screen area, each wrote a patch against the same snapshot. A research pass on Monika
   Halan's books produced the style sheet they all aligned to.
4. Patches were merged in one go; 13 places where two reviewers changed the same line were resolved by hand.
5. Recaptured all screens (`design-preview/lang-after/`).

## The word list

| Was | Now | Why |
|---|---|---|
| Holdings (tab) | My money | "Holdings" is broker language |
| Health (tab) | Check-up | It checks the money, not the body |
| Guide / Family guide | Family file | It is a file the family opens when needed |
| Data (tab) | Backup | Says what you do there |
| Assets / Family (sub-tabs) | Investments / People | |
| Check-up / Asset mix (sub-tabs) | Essentials / Investment mix | |
| Future rupees | Amount in that year | "Future rupees" was vague |
| Today's money | In today's prices | Says what the adjustment is |
| Equity / Debt / Real estate | Shares / Fixed income / Property | With examples: "Fixed income: PF, FD, bonds" |
| Joint / family | Shared | |
| Assets / Liabilities | You own / You owe | |
| Current value / Amount invested | Worth today / Total you put in | |
| Monthly contribution / Step-up | Added every month / Raise the monthly amount each year by | |
| Expected return | Growth you expect (% a year) | |
| Amount outstanding / Monthly payment | Still to repay / EMI every month | |
| Risk appetite: Conservative, Moderate, Aggressive | Comfort with ups and downs: Low, Medium, High | |
| Health insurance / Term life | Medical cover / Life cover | Her words; insurance is cover, not an investment |
| Minimum: / suggested | Aim for: / rule of thumb | |
| Essentials / Lifestyle / Unallocated | Must-pay expenses / Optional expenses / Left over | |
| Inflation / Salary growth | Prices rise every year by / Your pay rises every year by | |
| Passphrase / Restore / encrypted | Password / Open a backup file / locked with your password | |
| Import a statement / Add by hand | Upload a statement / Type it in | |
| FIRE numbers | FIRE: when work becomes optional | Each kind keeps its name with a plain meaning |
| 6 mo, 3 h ago | 6 months, 3 hours ago | Long periods stay short: "3 yr 4 mo" |

## Widgets made clearer

- **Growth chart (rebuilt).** One line, not two. A large figure above the chart says the year and the amount, what it
  could be in bad and good markets, and what it would buy at today's prices. Tap or drag to see any year. Full ₹ amounts
  on the axis; crore milestones and the end figures are named on the chart.
- **Home.** "What you own minus what you owe" under the net worth. Progress bar has labelled ends and says how much is
  left. Each tile reads as a sentence. The split bar shows rupees beside each share.
- **My money.** A one-line hint under form fields, with an example amount instead of "0". Rows say what the figures
  are: "adding ₹40,000/month", "8.5% interest · EMI ₹45,000/month", "still to repay".
- **Plan.** Each main slider has a line saying what it does. Types you do not own are tucked away. Tables keep their
  column labels on a phone. Retirement shows "enough 9 times in 10" with ten dots instead of a percentage.
- **Check-up.** Every row has a status word next to the colour, says what the figure is ("You have ₹8 L"), and the
  "Start with" box gives one action with the amount.
- **Family file.** Claims are laid out as Go to / Carry / Ask for. First steps lead with the action in bold. "3 of 14
  items are ready for your family."
- **Backup.** The status pill explains itself on tap. Phone users are told plainly that folders need a computer.

## Fixed along the way

- Tapping an empty part of the screen, or a field in an edit form, closed the form and jumped to the top. Found by the
  test driver; fixed.

## Kept on purpose

- The app's own figures and limits (for example the 40% EMI limit). Monika Halan's rule of thumb is 30%: an open choice.
- "%" and "₹", not "per cent" and "Rs".
- The names FIRE, EPF, PPF, NPS, SIP, EMI: these are the words on the family's own statements.
- Text already saved in a family's data (goal names, imported fund names) is not rewritten.

## Not verified in her own words

Only the "If-I-Die-before-You" file idea is confirmed from *Let's Talk Legacy*. Nothing else in the Family file is
attributed to her. Her newspaper columns could not be loaded.
