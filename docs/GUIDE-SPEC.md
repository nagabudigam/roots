# Library guide spec

How to write an illustrated companion guide for one book in `../library.js`. Copy the finished example,
`simple-path-to-wealth-guide.html`, and follow these rules exactly.

## 1. File and kit

- File: `www/knowledge/guides/<book-id>-guide.html`, where `<book-id>` is the book's `id` in `library.js`.
  The app opens it as `app://family/knowledge/guides/<book-id>-guide.html#<topic-id>`.
- Use only the shared kit plus your own inline markup and one optional small inline `<script>`:
  `<link rel="stylesheet" href="guide-kit.css">` in `<head>`, `<script src="guide-kit.js"></script>` at the end of `<body>`.
- No inline `<style>` block (a few `style=""` attributes are fine). Do not edit the kit; if you need a new component, ask.
- **No network, no links.** No `http(s)://` anywhere (the only allowed one is the SVG namespace inside the kit), no
  web fonts, images, CDNs, iframes or `<a>` to websites. Internal `#anchor` links are fine.

## 2. Page skeleton (copy as is)

```html
<!DOCTYPE html>
<html lang="en-IN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>A companion to BOOK TITLE</title>
<link rel="stylesheet" href="guide-kit.css">
</head>
<body>
<div id="progress"></div>
<div id="tip"></div>
<div class="shell">
<nav class="toc" aria-label="Contents">
  <div class="brand">Companion guide</div>
  <ol id="toclist"></ol>
  <div class="tools">
    <button data-fs="-1" title="Smaller text">A−</button>
    <button data-fs="1" title="Larger text">A+</button>
    <button id="themebtn" title="Light or dark">Dark</button>
  </div>
  <div class="tocmeter" id="meter"></div>
</nav>
<main>
<header class="cover" id="top"> … </header>
<section class="ch" id="TOPIC-ID-1" data-title="Short title"> … </section>
… one section per topic …
<section class="ch" id="act" data-n="✓" data-title="Try this week"> … </section>
<footer><p>…</p></footer>
</main>
</div>
<script src="guide-kit.js"></script>
<script> /* optional: GK.onDraw / GK.calc */ </script>
</body>
</html>
```

## 3. Cover (`<header class="cover" id="top">`)

In order: `.kicker` ("A reading companion · Core shelf" — use the book's tier: Core, Mind, Investing, Other),
`<h1>Title, <em>short hook</em></h1>`, `.by` with author · year, `.lede` with the book's `blurb` from library.js
(word for word: it is Roots' own text), optionally one `<figure>` (an overview picture), then:

```html
<p class="disclaim">An unofficial companion written for Roots in our own words, not the book; read the book for the
author's full reasoning. General education, not personal financial advice; no fund, company or product is named or
recommended. For specific decisions talk to a SEBI-registered investment adviser.</p>
<a class="start" href="#FIRST-TOPIC-ID">Start with … →</a>
```

The disclaimer must keep these four ideas: unofficial companion written for Roots in our own words, not the book;
general education, not personal financial advice; no product named; talk to a SEBI-registered investment adviser.

## 4. Sections

- **One `<section class="ch">` per topic in the book's `topics`, in library.js order.**
- `id` is **exactly** the topic `id` (the app deep-links to `#<topic-id>`; a typo breaks the link). Check with
  `grep -o '"id": "<prefix>-[^"]*"' ../library.js`.
- `data-title` = 2–5 words for the sidebar. The sidebar number is automatic; use `data-n` only for `act` (`✓`).
- Content of each section, in this order:

```html
<section class="ch" id="TOPIC-ID" data-title="Short title">
<div class="col">
  <div class="chhead"><div class="chnum">1</div><div class="chkick">Small kicker</div><h2>Topic title from library.js</h2></div>
  <p class="bigidea">One or two sentences: the idea in plain words.</p>
  <p>2–4 short paragraphs explaining it in our own words, with an Indian example.</p>
</div>
<div class="wide"> <figure>…</figure> </div>       <!-- or <div class="wide"><div class="figs">fig fig</div></div> -->
<div class="col">
  <div class="calc" id="calc-…">…</div>              <!-- if this section has the calculator -->
  <h3>Rules of thumb</h3>
  <div class="rule"><div class="ico">1</div><div><b>Short bold rule.</b> One line of why.</div></div>
  <div class="rule"><div class="ico w">!</div><div><b>A warning rule.</b> …</div></div>
  <div class="callout india"><b class="k">In India</b>…</div>
  <div class="callout dated">…</div>                  <!-- CSS adds "Dated:" -->
  <div class="checks"><div class="k">You're on track if</div><h4>… checklist</h4><ul>
    <li>…</li><li>…</li><li>…</li>
  </ul></div>
</div>
</section>
```

- **Rules of thumb**: 3–5, agreeing with the note's `rules` (reword, don't contradict, don't add advice the note
  doesn't support). Numbered icons `1 2 3`; use `class="ico w"` with `!` for warnings.
- **In India** box: whenever the topic has `india` lines, or when an Indian family would do it differently
  (EPF/PPF/NPS, FD habits, gold, joint family, weddings, term cover, SEBI rules). Say "check current rules" for tax.
- **Dated** box: whenever the note has `dated` lines, or the book quotes old figures, rates, laws or products.
- **Checklist**: the note's `ok` items first (word for word is fine; Roots wrote them), topped up to 2–3 items with
  sensible ones. Items are short statements a reader can tick. Ticks are saved per page and section automatically.
- Other components: `.cards` > `.card` (`.big`, `.tag`; `.hl`, `.warn`), `table.tbl`, `ul.tight`,
  `<dfn data-tip="plain meaning">term</dfn>` for a finance word the first time it appears, `.callout` (grey),
  `.callout good` (green, with `<b class="k">`).

## 5. Closing section

```html
<section class="ch" id="act" data-n="✓" data-title="Try this week">
<div class="col">
  <div class="chhead"><div class="chnum">✓</div><div class="chkick">Put it to work</div><h2>Try this week</h2></div>
  <p class="bigidea">…</p>
  <ol class="steps"><li><b>Short verb phrase.</b> What exactly to do, in Roots where possible.</li> … </ol>
  <div class="checks"><div class="k">This week</div><h4>Done so far</h4><ul><li>…</li></ul></div>
</div>
</section>
```

3–5 concrete steps an Indian family can finish in a week (list, write down, check, move, talk to spouse). Then a
`<footer>` with one paragraph: unofficial companion to *Title* by Author (year), in our own words, no text from the
book; illustrations are not real data; no product named; not advice; SEBI-registered investment adviser.

## 6. Drawings

- **At least 2 per book; core and mind tier books 3–4.** Each must explain something (a split, a comparison, a
  path over time, a ladder, a cycle, a before/after). No decoration, clip art or icons for their own sake.
- Hand-made inline `<svg viewBox="0 0 860 H">` (full width) or `viewBox="0 0 420 H"` (inside `.figs`, two side by
  side). Always `role="img"` and an `aria-label` that states the point. Wrap in
  `<figure><figcaption>Title</figcaption><div class="sub">One line: what to notice; say "An illustration" if not real data.</div><svg>…</svg></figure>`.
- **Colours only through CSS variables** in attributes so light and dark both work:
  `fill="var(--accent)"`, `stroke="var(--rule)"`. Never hex colours or `white`/`black`.
  - text: `var(--ink)` (strong), `var(--ink2)` (normal), `var(--ink3)` (labels, axes)
  - surfaces: `var(--paper)`, `var(--soft)`, `var(--grid)` (gridlines), `var(--rule)` (borders)
  - meaning: `var(--accent)`/`--accent-soft` (neutral, info), `var(--good)`/`--good-soft` (good path),
    `var(--warm)`/`--warm-soft` (cost, risk, warning)
  - data series: `var(--series-1)` blue, `--series-2` orange, `--series-3` green, `--series-4` amber
  - Text on a solid series bar: `var(--paper)` on `--series-1` or `--good` only; otherwise put dark text
    (`--ink`) on a `*-soft` fill with a coloured stroke.
- Font sizes in SVG: 12–12.5 axis/notes, 13–14 labels, 15–16 titles inside the drawing. Keep text inside the
  viewBox and off other shapes; check both themes.
- Hover detail: add `class="hit" data-tip="<b>…</b><br>…"` to a `<g>` or shape. `data-tip` is trusted HTML you write.
- Charts drawn by script: put an empty `<svg id="…" viewBox=…>` in the page and draw it inside `GK.onDraw(() => { … })`
  using the helpers below. Use `'var(--x)'` strings for colours. Use `GK.rng(seed)` for any randomness.

## 7. Script API (`window.GK`)

| Helper | Use |
|---|---|
| `GK.inr(n)` | ₹ in Indian style: `₹12,500`, `₹4.5 L`, `₹1.25 Cr` |
| `GK.num(sel)` | number from an input (selector or element), never negative, 0 if empty |
| `GK.pct(v, d=1)` | `"12.5%"` |
| `GK.fvSip(p, r, yrs)` | future value of monthly SIP `p` at yearly return `r` (0.1 = 10%) |
| `GK.sipFor(goal, r, yrs)` | monthly SIP needed for `goal` |
| `GK.fv(pv, r, yrs)` | lump sum growth |
| `GK.rng(seed)`, `GK.gauss(r)` | repeatable random numbers |
| `GK.onDraw(fn)` | run `fn` on load and on every theme change |
| `GK.calc(sel, fn)` | run `fn` now and whenever an input/select inside `sel` changes |
| `GK.clear(sel)` | empty an SVG and return it |
| `GK.el(tag, attrs, parent, text)` | make an SVG element |
| `GK.T(svg, x, y, text, attrs)` | SVG text (default 13px, `--ink2`) |
| `GK.path(values, sx, sy)` | `d` string for a line |
| `GK.gridY(svg, X, W, values, sy, fmt)` | horizontal gridlines with labels |
| `GK.hbar / GK.vbar` | rounded bars |
| `GK.crosshair(svg, X, W, Y0, H, N, sx, tipFor)` | hover line with tooltip on a line chart |

Wrap the inline script in `(() => { … })();`. No `fetch`, no `eval`, no timers that run forever, no storage
of your own (the kit already keeps ticks, theme, text size and position).

## 8. Calculator

- **Core-tier books: one small calculator** where a number helps (savings rate, years to freedom, corpus needed,
  debt payoff, cost of a habit, SIP for a goal). Other tiers: optional.
- Pattern:

```html
<div class="calc" id="calc-x">
  <div class="t">Question the calculator answers</div>
  <div class="row">
    <label>Monthly amount (₹)<input type="number" id="x-amt" value="10000" step="1000" data-money><span class="hint"></span></label>
    <label>Years<input type="number" id="x-yrs" value="20" min="1" max="50"></label>
  </div>
  <div class="out" id="x-out"></div>
  <div class="note">A sketch: returns are not guaranteed; tax and inflation ignored.</div>
</div>
```
```js
GK.calc('#calc-x', () => {
  const a = GK.num('#x-amt'), y = GK.num('#x-yrs'), out = document.getElementById('x-out');
  if (!a || !y) { out.textContent = 'Enter an amount and years.'; return; }
  out.innerHTML = `Grows to <b>${GK.inr(GK.fvSip(a, .10, y))}</b>.`;
});
```

- Every ₹ input gets `data-money` + `<span class="hint"></span>` (shows "= ₹1.5 L"). Sensible Indian defaults
  (₹ take-home 1–2 L a month, 10% equity, 5% after inflation). Handle empty and impossible inputs with one plain line.
  Prefix all ids with a short calculator prefix so they are unique on the page.

## 9. Writing rules

- **Our own words only.** No quotes, no copied or lightly reworded sentences from the book or from the source
  summaries; they are data for understanding, nothing more. Retell stories briefly in fresh words. Don't reuse the
  book's catchphrases or chapter titles beyond the topic titles in library.js.
- **Never name a fund, AMC, company, stock, broker, app or index brand** (say "a broad Indian market index",
  "a large IT company"). Government schemes (EPF, VPF, PPF, NPS, SCSS, SSY) and SEBI/RBI are fine.
- **No website links or URLs**, not even to the source summary.
- Plain English for someone new to finance: "you" and "your family", short sentences, explain a finance word the
  first time (`<dfn data-tip>`). Indian context: ₹, lakh and crore via `GK.inr`, `en-IN` numbers, Indian examples.
- Agree with the library note; do not add advice it doesn't support, promise returns, or tell people to buy or sell
  something specific. Figures that change (rates, tax limits) get "check current rules" or a Dated box.
- Use curly apostrophes or straight ones consistently; escape `&` as `&amp;` in HTML.

## 10. Length and checks

- **Target 15–35 KB per page**; core-tier books with several drawings and a calculator may go up to ~45 KB
  (the example is ~43 KB). Explanation per section: 120–250 words plus rules.
- Before handing in:
  1. Every topic id from library.js appears once as a section id, in order, plus `top` and `act`.
  2. HTML tags balance; inline script parses (`node -e` with `new Function`); `grep -c 'http' file` is 0.
  3. Open it in light and dark: no text overlaps, nothing outside its box, calculators show a result on load.
