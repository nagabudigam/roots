/* Roots knowledge base: Roots' own notes. Plain-English notes on the ideas a family meets on Roots' own pages (tax, gains,
   stress tests, buckets, bands, the fund score, the family pack ...). They are not from a book: they say what each idea means,
   how Roots works it out and when a family is on track. Learn shows them under "Roots’ notes"; each page's help line opens its
   note (data-lnwhy); Ask Roots reads them like the book notes.

   Each topic has the book notes' shape (id, ch 0, title, tags, summary, rules, ok, india) plus:
     chl   the part of Roots it belongs to (Learn groups the notes by it)
     at    [tab, sub] of the page where the family sees it ("See it in Roots"); go stays '' so the book strips leave them out
   Tax figures are never typed here: {{key}} is filled from Roots' India rules table (rule(key)) when shown, {{key%}} as a
   percentage, {{FY}} as the financial year. Never name a fund, a share, an insurer, a bank or a company. */
window.ROOTS_KB = window.ROOTS_KB || { books: [] };
window.ROOTS_KB.books.push({
  id: 'roots-notes',
  own: true,
  title: 'Roots’ notes',
  author: 'Roots',
  year: 2026,
  blurb: 'Short notes on the ideas behind Roots’ own pages: the tax regime, tax-free gains, stress tests, the three buckets, bands, the fund score and the family pack.',
  topics: [

{ id: 'rn-regime', ch: 0, chl: 'Income & spending', at: ['flow','tax'], go: '', title: 'Old or new tax regime',
  tags: ['old regime','new regime','old or new regime','tax regime','which regime','income tax','salary tax','form 16','standard deduction','section 123','80c','hra','rent allowance'],
  summary: 'Each salaried earner picks one of two ways to work out income tax each year. The new regime has lower rates and a bigger standard deduction but allows almost no deductions. The old regime has higher rates but lets you take off things like PF, PPF, life premiums, home-loan interest, health premiums and rent allowance. Roots works out the tax both ways for each of you, side by side, and says which is lower.',
  rules: [
    'Each earner chooses separately: one of you can be on the old regime and the other on the new.',
    'Start from salary before tax (Form 16, “gross salary”). Take-home pay alone is not enough; Roots works back to an estimate until you type the real figure.',
    'The old regime wins only when your deductions are large: Roots shows how much more you would need to take off before it is lower, or how far your deductions could fall before the new one wins.',
    'Your employer cuts tax through the year under the regime you told them; you can still choose the other one when you file the return.'
  ],
  ok: [
    'Each earner has typed salary before tax from Form 16, so the comparison is not an estimate.',
    'You have told your employer the regime that is lower for you, or know you will switch when you file.'
  ],
  india: ['Standard deduction {{tax.stdded.new}} in the new regime and {{tax.stdded.old}} in the old; section 123 (earlier 80C) up to {{ded.123}}. Values from Roots’ India rules, as of {{FY}} · to check with a CA.'] },

{ id: 'rn-gains', ch: 0, chl: 'Investments', at: ['data','gains'], go: '', title: 'Booking tax-free gains each year',
  tags: ['tax-free gains','book gains','booking gains','ltcg','long term capital gains','tax harvesting','gain harvesting','capital gains','tax free room','1.25 lakh','take out and put back'],
  summary: 'Long-term gains on equity funds and shares are tax-free up to a yearly limit for each person. Room you do not use in a year is lost. If you take out units whose gain fits inside the room and put the money straight back in, the gain is “booked” tax-free and the units start again at today’s price, so less gain is taxed when you finally take the money out.',
  rules: [
    'Each person has their own room, so a couple has twice the room on money held in each name.',
    'Roots picks the oldest units first, funds before shares, and skips money kept for a goal less than 3 years away.',
    'It uses no new money: the same amount goes back in, in the same kind of investment.',
    'A loss carried from an earlier year is set off first, so Roots shows no step for that person while one is left.',
    'Protection steps come first; this is the last step on the list each year.'
  ],
  ok: [
    'Each person’s room is used, or nearly used, by 31 March each year.',
    'The step is marked Done once the money is back in, and the next statement shows it.'
  ],
  india: ['Tax-free room {{ltcg.limit}} a person a year; gains above it taxed at {{ltcg.rate%}}. Units held over a year count as long term. As of {{FY}} · to check with a CA.'] },

{ id: 'rn-losses', ch: 0, chl: 'Investments', at: ['data','gains'], go: '', title: 'Losses carried from past years',
  tags: ['carried loss','carry forward loss','capital loss','set off loss','loss from last year','tax loss','losses'],
  summary: 'When a year’s gains on shares or funds end in a loss and it is shown in that year’s return, the loss can be carried forward and set off against gains in later years. Roots keeps the losses you type from past returns and uses them before the tax-free room, as the law asks.',
  rules: [
    'A loss can be carried for up to 8 years, and only if the return for its year was filed on time.',
    'A short-term loss can be set off against short-term gains first, then long-term gains; a long-term loss only against long-term gains.',
    'A loss you still hold on paper is not a loss for tax until you take the money out.',
    'Type each carried loss from the return’s schedule; Roots does not guess it.'
  ],
  ok: [
    'Every loss carried in your returns is typed in Roots with its year.',
    'You know which year each one runs out.'
  ],
  india: ['Short-term gains are taxed at {{stcg.rate%}}, long-term at {{ltcg.rate%}} above {{ltcg.limit}}. As of {{FY}} · to check with a CA.'] },

{ id: 'rn-stress', ch: 0, chl: 'Goals & retirement', at: ['needs','stress'], go: '', title: 'Stress tests: what if something goes wrong',
  tags: ['stress test','what if','market test','300 runs','monte carlo','bad years','job loss','salary stops','earner dies','accident','prices rise','past markets','worst case'],
  summary: 'A plan that works only when everything goes right is not a plan. Roots already plays your plan out 300 times with good and bad market years. The stress tests add the things markets do not cover: a salary that stops for six months, an earner who dies, an earner who cannot work after an accident, a bad first ten years after work stops, and prices rising faster.',
  rules: [
    'Each test gives one word: Holds, Short or Breaks, with what protects you and one step.',
    '“About 9 times in 10” means the money lasted in about 270 of the 300 runs. It is not a promise.',
    'Most breaks are fixed by protection, not by investing: an emergency fund, term cover, accident cover that pays if an earner cannot work.',
    'Past markets replays your plan through real Indian years from a file you drop in.'
  ],
  ok: [
    'No test says Breaks, or the one step for it is on your to-do list.',
    'The market test lasts in about 9 runs in 10 or more.'
  ] },

{ id: 'rn-prepay', ch: 0, chl: 'Loans', at: ['data','prepay'], go: '', title: 'Pay the home loan early, or invest?',
  tags: ['prepay','prepayment','pay early','close loan early','part payment','home loan or invest','pay off loan','extra emi'],
  summary: 'Paying extra on a home loan saves its interest for sure. Investing the same money may grow more, but not for sure. Roots compares the two with your own loan, rate and tax, after the money box: an emergency fund, health cover and term cover come before either.',
  rules: [
    'Paying early “earns” the loan’s rate, less any tax relief on the interest you would have had (old regime only).',
    'Investing earns what Roots assumes for equity funds, less tax on the gains, and can be lower in a bad decade.',
    'When the two are close, Roots says it is close to a tie: then a debt-free home sooner is a fine reason on its own.',
    'Never prepay with the emergency fund.'
  ],
  ok: [
    'The money box is in place before any extra goes to the loan or to investing.',
    'You know the loan’s rate today and the year it ends.'
  ],
  india: ['Home-loan interest relief up to {{ded.homeInt}} a year in the old regime only; gains taxed at {{ltcg.rate%}} above {{ltcg.limit}}. As of {{FY}} · to check with a CA.'] },

{ id: 'rn-credit', ch: 0, chl: 'Loans', at: ['data','loans'], go: '', title: 'Your credit score',
  tags: ['credit score','cibil','credit report','score 750','loan rate','credit history','late payment'],
  summary: 'A credit score is a three-digit number from 300 to 900 that lenders read before they give a loan or a card. A higher score usually gets a lower interest rate. Roots never fetches a score: you type it from a report, and Roots keeps it so a fall shows.',
  rules: [
    '750 or above is generally treated as good; 700 to 749 as fair; below 700 as low.',
    'Every EMI and card bill paid on time, every month, matters most.',
    'Check the report once a year: every loan on it should be one you know. A loan you do not know is worth questioning with the lender at once.',
    'A score from a report more than about six months old is old.'
  ],
  ok: [
    'Each adult with a loan or a card has a score typed from a report less than a year old.',
    'The loans on the report match the loans in Roots.'
  ] },

{ id: 'rn-buckets', ch: 0, chl: 'Goals & retirement', at: ['needs','draw'], go: '', title: 'Three buckets, and which account first',
  tags: ['buckets','bucket strategy','three buckets','taking money out','withdrawal','swp','retirement income','which account first','income floor','scss','annuity','nps pension','draw down'],
  summary: 'Once work stops, money is sorted by when it will be spent. Bucket 1 holds about three years of spending in the savings account, FDs and liquid funds. Bucket 2 holds the next seven years in steady things. Bucket 3 holds the rest in index funds, left alone to grow. Spending comes out of bucket 1 only, and an income floor (a pension or a senior citizens’ scheme) pays part of it whatever markets do.',
  rules: [
    'In a good year refill bucket 1 from bucket 3; in a bad year refill it from bucket 2, and pay bucket 2 back later. Shares are not cashed at a low.',
    'Which account first: savings and FDs, then PF, then the NPS lump sum; funds stay in bucket 3; PPF last, as it keeps growing tax-free.',
    'Shares after work stops follow the mix rule: about 30% of the money, the rest safe.',
    'Look once a year, at the 1 May review.'
  ],
  ok: [
    'Bucket 1 holds about three years of what the floor does not pay.',
    'You know which account pays first, and the tax on each.'
  ],
  india: ['Senior Citizens’ Savings Scheme rate {{scss.rate%}}; index-fund gains tax-free up to {{ltcg.limit}} a person a year. As of {{FY}} · to check with a CA.'] },

{ id: 'rn-band', ch: 0, chl: 'Goals & retirement', at: ['needs','draw'], go: '', title: 'Your spending band after work stops',
  tags: ['spending band','safe withdrawal rate','4% rule','how much can i spend','withdrawal rate','raise line','trim line','guardrails','retirement spending'],
  summary: 'Instead of one fixed amount, Roots gives a band: a raise line and a trim line, worked out from your money, the years it must last and what it earns. Spending is the share of your money taken out each year. Inside the band, keep spending the same, raised with prices.',
  rules: [
    'Above the trim line after a bad year: trim spending a little, from travel, gifts and eating out, never below must-pay spending.',
    'Below the raise line after a good year: a small raise is allowed, at most one every 3 years. A raise is allowed, never required.',
    'The lines move up as you get older, because fewer years are left.',
    'Medical costs after work stops are set aside first.'
  ],
  ok: [
    'Your planned spending sits between the raise line and the trim line.',
    'Must-pay spending is covered by the income floor, or nearly.'
  ] },

{ id: 'rn-bands', ch: 0, chl: 'Investments', at: ['data','mix'], go: '', title: 'Drift bands, and steering new money',
  tags: ['band','drift','rebalance','rebalancing','asset allocation','mix','right share','new money','steer','our mix','too much in shares'],
  summary: 'Each pot of money (emergency, each goal, retirement) has a right share in shares, set by when the money is needed. Markets move the real share away from it. A band of a few points either side says when that matters. Inside the band, leave it. Outside, send new money to the short side first; move money only if it is still outside at the next look.',
  rules: [
    'Steering new money costs no tax and no exit load; moving money can cost both.',
    'A goal’s right share falls year by year as its date comes near, and is all safe in the last years.',
    'Look twice a year, not every day.',
    'Work out the tax before moving anything.'
  ],
  ok: [
    'Every pot is inside its band, or new money is going to the short side.',
    'Nothing was moved just because of news.'
  ] },

{ id: 'rn-willing', ch: 0, chl: 'Family', at: ['guide','people'], go: '', title: 'Able and willing to take ups and downs',
  tags: ['risk','risk appetite','risk tolerance','risk profile','able','willing','market fall','how much risk','ups and downs'],
  summary: 'How much a family can keep in shares has two sides. Able comes from the figures: years before the money is needed, steady pay, EMIs, an emergency fund and cover in place. Willing comes from what each earner says they would do in a fall, and what they did in the last one. Roots holds the mix at the more careful of the answers.',
  rules: [
    'Being able is not enough: someone who would stop SIPs in a fall should hold less in shares.',
    'Being willing is not enough either: short goals stay safe whatever anyone says.',
    'Answers are per earner; the family mix follows the most careful one.',
    'Ask again after a big change, or after a real fall.'
  ],
  ok: [
    'Each earner has answered the questions.',
    'The share in shares is one you would keep through a fall of a third.'
  ] },

{ id: 'rn-fundscore', ch: 0, chl: 'Investments', at: ['data','funds'], go: '', title: 'Fund costs and the fund score',
  tags: ['expense ratio','fund cost','fees','regular plan','direct plan','fund score','fund health','how many funds','overlap','same shares'],
  summary: 'Every fund takes a yearly cost from your money, quietly, whether it does well or not. Over 20 years even one point a year takes a large share. Roots’ fund score, out of 100, shows where each point went: cost for its kind, Direct or Regular plan, how it did against its kind, the same shares as another fund, and whether it fits its goal.',
  rules: [
    'Each fund gets up to 20 points on each of the five checks, weighted by the money in it.',
    'Points come off when one company is too large a share of your share money, or when there are too many funds.',
    'A Direct plan has no distributor’s commission, so it costs less than the Regular plan of the same fund.',
    'A check with no file to run on is left out, and the card says so.'
  ],
  ok: [
    'Your funds score well, and you know what costs take by each goal’s year.',
    'A few funds, mostly Direct plans, each with a job.'
  ] },

{ id: 'rn-years', ch: 0, chl: 'Income & spending', at: ['flow','years'], go: '', title: 'Your money, year by year',
  tags: ['year by year','cash flow projection','future years','projection','each year','lumpy expenses','one-off','big expense'],
  summary: 'Monthly figures hide the years that are hard: a goal and a loan in the same year, a salary that stops, school fees that jump. Year by year lays out every year from now: pay, living costs, EMIs, goals, what is left and what savings reach, in Roots’ own path.',
  rules: [
    'A year that goes red is one where money in is less than money out.',
    'Add one-off money in or out (a bonus, a wedding, a car) as an event, so it lands in its year.',
    'After the last salary stops, a year’s living costs come from savings.'
  ],
  ok: [
    'No year goes red before the last salary stops, or you know how that year is paid.'
  ] },

{ id: 'rn-cannotwork', ch: 0, chl: 'Insurance', at: ['data','cover'], go: '', title: 'If an earner cannot work',
  tags: ['disability','cannot work','accident cover','personal accident','income protection','illness','critical illness','loss of income'],
  summary: 'A term plan pays only on death. If an earner is alive but cannot work after an accident or an illness, the pay stops and the costs often go up. Roots shows, for each earner, the pay that stops, what still comes in, what any cover pays, and how long savings would last.',
  rules: [
    'Personal accident cover that pays for permanent disablement is the usual protection; an accident rider on a term plan often pays on death only.',
    'Aim for cover of several years of the earner’s pay.',
    'The emergency fund carries the first months.'
  ],
  ok: [
    'Each earner has accident cover that pays if they cannot work, not only on death.',
    'Savings would last until the cover pays.'
  ] },

{ id: 'rn-rentown', ch: 0, chl: 'Property', at: ['data','prop'], go: '', title: 'Rent or own a bigger home',
  tags: ['rent or buy','rent or own','buy a house','bigger home','down payment','home loan emi','renting','upgrade home'],
  summary: 'Owning a home is about security, not only money. Roots checks the money side: the down payment and stamp duty, the new EMI against take-home pay, the money box first, and what renting and investing the difference would leave by the end of the loan, at a poor, a usual and a good return.',
  rules: [
    'The money box comes first: emergency fund full, term cover raised by the new loan, goals of the same year paid.',
    'All EMIs together should stay under about a third of take-home pay.',
    'Save the down payment as its own goal, in safe money if it is less than 3 years away.'
  ],
  ok: [
    'The down payment is saved in its own pot.',
    'EMIs after the move stay within about a third of take-home pay.'
  ] },

{ id: 'rn-safe', ch: 0, chl: 'Income & spending', at: ['flow','sum'], go: '', title: 'What is safe to spend',
  tags: ['safe to spend','how much can i spend','spending limit','budget','optional spending','this month','left over','limits'],
  summary: 'What is safe to spend this month is worked out in money-box order: what must be paid, then cover, the emergency fund and your plan’s goal amounts. What is left is yours to spend on optional things without slowing any goal.',
  rules: [
    'Your plan’s monthly amounts come off first, even if those SIPs have not started yet.',
    'Up to four optional limits (eating out, shopping, travel) keep it simple.',
    'When optional spending runs past the plan, Roots shows what gives way first.'
  ],
  ok: [
    'Optional spending stays under what is safe, most months.'
  ] },

{ id: 'rn-ledger', ch: 0, chl: 'Investments', at: ['data','stmts'], go: '', title: 'The file ledger: where each figure comes from',
  tags: ['ledger','statements','where figures come from','source','undo import','files dropped','fresh statement','stale'],
  summary: 'Every statement you drop into Roots gets a row: what it changed (was and now), which figures still come from it, and when a fresh one is worth getting. Each figure’s grey line names its file, and an Undo stays with the row.',
  rules: [
    'Roots keeps the kind of file, whose it is, its dates and what it took, never the file itself or its name.',
    'A figure older than a few months is worth a fresh statement before a big decision.',
    'Typed figures are marked as typed, so you know which ones to check.'
  ],
  ok: [
    'Each holding’s figure is from a statement under three months old, or typed recently.'
  ] },

{ id: 'rn-briefs', ch: 0, chl: 'Goals & retirement', at: ['needs','plan'], go: '', title: 'Briefs for a professional',
  tags: ['brief','adviser','planner','ca','chartered accountant','lawyer','professional help','share with ca','meeting'],
  summary: 'Some questions need a professional: a SEBI-registered investment adviser for named schemes, a CA for the return and the regime, a lawyer for Wills and a guardian. Roots makes a short brief for each with only the parts you tick, so the first meeting starts from your real figures.',
  rules: [
    'Account numbers and PAN are off unless you tick them, and then only the last four digits show.',
    'Passwords, PINs and OTPs are never in any brief.',
    'Before sharing more, check a SEBI-registered investment adviser’s registration number on SEBI’s website; look for one who charges you a fee and earns nothing from any fund.'
  ],
  ok: [
    'Each brief carries only what that person needs.'
  ] },

{ id: 'rn-pack', ch: 0, chl: 'Family', at: ['guide','pack'], go: '', title: 'If one of us is not there',
  tags: ['family pack','death','if i die','what my family needs','nominee','claim','first 30 days','emergency papers','spouse'],
  summary: 'A few printed pages for the person who may not be able to open Roots: where everything is, with its nominees; who to call; the first 30 days; money for the first months; and how to claim each kind of money. Built from the Family file, so nothing is typed twice.',
  rules: [
    'Gaps show in orange: go through them once, then refresh every six months.',
    'Write up to four nominees, with shares, for each item.',
    'Never write passwords, PINs or OTPs in the pack.',
    'Keep the printed pack with the Will and the property papers.'
  ],
  ok: [
    'The pack has no orange gaps and was refreshed in the last six months.',
    'The other adult knows where it is kept.'
  ] }

  ]
});
