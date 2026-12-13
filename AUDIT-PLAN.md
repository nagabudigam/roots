# UI audit and fix plan — every screen, every section

How this was reviewed: every screen and every collapsible section was opened through deep links and captured full-length. That came to 30 captures:
- phone (390 px), in light and dark
- desktop (1280 px)
- first run with no data
- one person filtered
- the edit sheets
- the import preview

Five reviewers each took one area (Home, Holdings, Plan, Health + Backup, Family guide) and checked every slice. Two research reports set the rules (shadcn / 21st.dev components, colour). Captures are in `design-preview/audit/`.

**Rules applied everywhere**

- **Traffic lights** (green / amber / red) are only for status and progress, and always come with an icon or words.
- **Gain and loss** show a sign and ▲/▼.
- **Orange** is only for the main action, the selected item and the "you are here" marker.
- **Asset colours** never use green, red or orange.
- **Tap targets** are at least 44 px.

## A. Bugs shared by many screens (fix first)

| # | Issue | Seen on | Fix |
|---|---|---|---|
| A1 | A second box with no padding inside every open section | Home, Plan, Backup, Guide | Turn off the border and padding on the inner card |
| A2 | Label/value pairs split into 4–6 columns, or 300 px apart | Guide, Plan › Dependents | Separate the KPI-tile layout from the details list |
| A3 | The selected tab highlight sits on the wrong tab or off the edge | Holdings, Health, Plan | Measure the tab only after the sliding style is applied |
| A4 | Progress bars turn red when nothing is wrong: FIRE levels while on track, and over-target asset mix showing green | Plan, Health | Colour bars by what they mean, not one rule. FIRE is coloured by when it is reached; asset mix by the size of the gap |
| A5 | Tables wider than the phone hide their key columns: milestones, year by year, import preview, history, money in | Plan, Holdings, Backup, Guide | Turn them into stacked rows on phones |
| A6 | Checkboxes are 44 px tall and sit off their labels | Guide | Use 20 px boxes; keep the 44 px tap area on the label |
| A7 | The chevron sits next to the title, not at the right edge | Guide, Backup | The title takes the free space |
| A8 | Selected tab in dark mode looks pressed in | All tabs | Make it lighter than its track |
| A9 | Tabs and chips are 36–40 px tall | All | 44 px |
| A10 | Orange sliders, orange bulb and orange avatars (accent used as decoration) | Plan, Home | Ink fill, neutral icons |

## B. Home

1. Tile labels don't line up, and desktop tiles stretch → top-align the tile content.
2. Ring tracks are invisible → use a visible grey track.
3. "Not backed up" pill looks like the brand colour, and shows on an empty app → amber; hide it when there is no data.
4. "By investment type" values wrap ("₹60 / L") → no wrapping on amounts; drop the monthly column on phones.
5. Partition bar labels are inconsistent → percentages only; the legend carries the names.
6. Net worth over time ends below today's figure, has a blue line and no ▲ → add today's point, ink line, ▲/▼.
7. One-person view says "for the family" → use the person's name.
8. First run leaves its buttons wrapped and half the screen empty → full-width buttons plus three "what happens next" steps.
9. Header repeats the net worth on Home → hide it there.

## C. Holdings

1. Done scrolls away in the edit sheet → sticky footer: Delete on the left, Done on the right.
2. Rows don't look tappable → a chevron on every row.
3. Amber dot only explained by a tooltip → the text "Add details".
4. Old values shown in red while the callout says amber → amber.
5. Second lines cut off (interest rate, premium) → allow two lines.
6. Add buttons mix "+" text and icons → icons everywhere.
7. Section headings in UPPERCASE inline → sentence-case heading style.
8. Import preview hides the Value column → stacked rows on phones.

## D. Plan

1. FIRE: four red bars while on track, and out of order → one staged meter (Coast → Lean → Traditional → Fat) with a "you are here" marker, coloured by when each level is reached.
2. The "Future / Today's money" toggle doesn't change the lines → dim the unselected line.
3. Chart text renders at 9 px on phones → draw the chart at its real width, 12 px text.
4. 23 orange sliders → neutral ink sliders, orange only while dragging.
5. Band is invisible in dark mode → stronger band.
6. What-if chips cut off with no hint → wrap them.
7. Emergency fund text is red but the bar is amber → match the colours.
8. Goals' monthly amount cut off → put it on a second line.

## E. Health

1. Legends say "blue bar" but the bars are coloured → rewrite the legends.
2. Rows squeezed on phones (title wraps, the minimum spans 3 lines) → two-line layout.
3. The same score shown four times → keep the meter plus "6 need attention"; drop the duplicate ring.
4. "Start with" has no action → add an icon and a button.
5. "Suggested" bars nearly invisible → stronger grey.

## F. Backup

1. No alert when not backed up → amber alert with one main action at the top.
2. Restore looks like Download, though it replaces everything → red outline plus a warning hint.
3. History table cuts off the delete button → fits the phone; labelled inputs.

## G. Family guide

1. Urgent sections buried → new order: First steps → People to call → Key papers → each person → How to claim → Often missed → the rest. ✔
2. First steps are a plain list → numbered vertical steps. ✔
3. About 20 red "⚠ Not recorded" labels → calm amber "Not recorded yet". ✔
4. People to call shows empty table headers → friendly empty state plus a main Add button. ✔
5. Goals listed twice → shown once. ✔
6. Placeholders cut off → shorter. Two columns on desktop. ✔
7. Same icon used for different sections → distinct icons. ✔
8. Lines 150 characters long on desktop → about 75 characters. ✔

## Status after the fix pass

**Done and re-checked on fresh captures** (phone and desktop, light and dark; `design-preview/audit-after/`):
- All of A1–A10.
- B1–B3 and B5–B9.
- C1–C8.
- D1–D8.
- E1–E5.
- F1–F3.
- G1–G8.

Also done:
- New asset colours and traffic-light colours from the colour research.
- Chart year labels spaced for phone width.
- Long section summaries truncate instead of overlapping the title.

**Leftovers, also done and re-checked:**
- B4: amounts no longer wrap, and the monthly column is hidden on phones.
- Risk appetite is now a labelled "Comfort with ups and downs: Low / Medium / High" toggle (44 px tall). Tested: choosing High saves the setting and updates the suggestion.
- Health rows on desktop sit in a capped-width card with a wider "minimum" column.
- "Columns used" in the import preview has the app's own chevron and a 44 px tap area.
- Asset mix bars in the desktop two-column view have room again.

## Not in this pass (need a data change or a decision)

- **Goal progress bars:** goals have no "saved so far" amount yet.
- **Two-column desktop lists:** the layout needs a design decision first.
- **Number ticker:** research flags animated amounts as eroding trust. It is kept because you asked for the 21st.dev widgets, and it is already off for anyone who turns on "reduce motion". Easy to remove.
