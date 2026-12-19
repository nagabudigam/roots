/* Roots knowledge base: "Let's Talk Money" by Monika Halan (HarperCollins India, 2018).
   These are Roots' own short notes on the book's ideas and rules of thumb, written in plain English.
   They are not the book's text. Read the book for the full reasoning and stories.

   Ask Roots picks the few topics that fit a question (kbFind in index.html) and gives them to the
   model on this Mac as general guidance. The family's own numbers always come from the app.

   Each topic:
     id      unique, kebab-case
     ch      chapter number in the book (0 = whole book)
     title   short name
     tags    words and phrases a question might use (lower case)
     go      the Ask Roots screen key (ASK_GO) where the family acts on it, or ''
     summary 2-4 sentences
     rules   rules of thumb, one per line
     ok      the book's "you are doing OK if" checks, rephrased
     dated   figures from 2018 that have since changed or may have; say so when using them

   To add another book: add another object to ROOTS_KB.books with the same shape. */
window.ROOTS_KB = window.ROOTS_KB || { books: [] };
window.ROOTS_KB.books.push({
  id: 'lets-talk-money',
  title: "Let's Talk Money",
  author: 'Monika Halan',
  year: 2018,
  blurb: 'A plain-language guide for Indian families: build a money box in order, from cash flow and an emergency fund to insurance, investing by when you need the money, and a will.',
  topics: [

{ id: 'money-box', ch: 1, title: 'Think of your money as a box with cells', go: 'checkup',
  tags: ['money box','where do i start','where to start','first step','financial plan','plan my money','order','system','priority','priorities','what should i do first','organise','organize','overall'],
  summary: 'Most people start by asking what to invest in. The book says that is the wrong first question. Build a system in order: a cash flow system, an emergency fund, health cover, life cover, and only then investments sorted by when you need the money, plus a will. Once built, the box runs on its own and needs opening only once or twice a year.',
  rules: [
    'Order of the cells: 1 cash flow, 2 emergency fund, 3 health insurance, 4 life insurance (term), 5 Almost There (under 3 years), 6 In Some Time (3-7 years), 7 Far Away (over 7 years), 8 retirement, 9 a small gold cell, 10 one home to live in, 11 a will.',
    'Every product must have a job in the box. Do not buy something just because it is being sold hard.',
    'Expect about six months to set the whole box up; after that, a check twice a year is enough.',
    'Insurance is for protection, not for growing wealth.'
  ],
  ok: [] },

{ id: 'cash-flow-accounts', ch: 2, title: 'Three bank accounts: Income, Spend-it, Invest-it', go: 'cashflow',
  tags: ['cash flow','cashflow','budget','budgeting','where does my money go','no money left','cannot save','can\'t save','save more','saving','salary account','bank account','three accounts','spend-it','invest-it','income account','track expenses','tracking spending','mental accounting'],
  summary: 'Instead of writing down every rupee, separate money by its job. All money comes into an Income account. Soon after salary day, move the month\'s spending to a Spend-it account and the rest to an Invest-it account. Naming the accounts makes you reluctant to raid the Invest-it money (this is "mental accounting" working for you).',
  rules: [
    'Income account: every inflow lands here (salary, bonus, rent, refunds, gifts, dividends).',
    'Within a day of salary arriving, move the monthly spend to Spend-it; move what is left to Invest-it.',
    'For the first three months move 10-15% more than you think you spend, and watch what really happens.',
    'If Spend-it runs dry, top it up from Income, never from Invest-it.',
    'Plan for big premiums: in a month with an insurance premium due, move that amount extra.',
    'Couples: each keeps an own Income account; Spend-it is joint and both put in equal amounts; each has an own Invest-it account.',
    'Aim to move at least 10% of take-home pay to Invest-it every month, whatever the EMIs and rent.',
    'Use online banking so the monthly moves take seconds.'
  ],
  ok: [
    'You have three accounts that keep income, spending and saving apart.'
  ] },

{ id: 'spending-limits', ch: 2, title: 'Healthy limits for spending, EMIs and saving', go: 'budget',
  tags: ['emi','emis','spending','spend too much','overspending','how much should i spend','emi too high','how much emi','emi limit','savings rate','saving rate','how much should i save','percentage of income','living costs','lifestyle','budget breakers'],
  summary: 'Budgets that track every small expense get dropped. Keep a few rules of thumb in mind instead, and if you are consistently over them, look at where the money goes. Eating out, movies, travel and gadgets are the usual budget breakers. A balanced spending diet works better than a harsh one.',
  rules: [
    'Living costs: no more than 45-50% of take-home income.',
    'All EMIs together: no more than 25-30% of take-home income.',
    'Savings: at least 15-20% of take-home income.',
    'Using unconscious mental accounting wrongly costs money: for example carrying credit card debt at about 36% a year while paying into a recurring deposit at about 7%. Pay off the costly loan first.'
  ],
  ok: [
    'Living costs are within 45-50% of take-home pay.',
    'EMIs are within 25-30% of take-home pay.',
    'Savings are at least 15-20% of take-home pay.'
  ] },

{ id: 'emergency-fund', ch: 3, title: 'Emergency fund', go: 'checkup',
  tags: ['emergency','emergency fund','job loss','lose my job','lost my job','rainy day','safety net','liquid','cash in bank','how much cash','contingency','backup money','unplanned'],
  summary: 'Keep a separate pot only for real, unplanned emergencies such as a job loss, illness or disability. Knowing it is there stops you hoarding cash in savings accounts and lets the rest of your money be invested for the long term. Do not touch it for planned things, not even a house down payment.',
  rules: [
    'Usual size: 6 months of all living costs (rent, EMIs, fees, bills, premiums, card bills). Your monthly Spend-it transfer times 6.',
    'Lower risk home (two earners, no dependants): 3 months can be enough.',
    'One salary going fully to an EMI: keep more than 6 months.',
    'Single earner supporting spouse, children and parents, with an EMI: up to 12 months.',
    'Where to keep it: not in a savings account. A fixed deposit (a flexi or sweep FD, or several small FDs so you break only what you need) is the simple choice.',
    'If you understand mutual funds: an ultra-short-term debt fund or a conservative hybrid fund holding high-quality (AAA) bonds. Do not pick it for the highest past return.',
    'Build it month by month as the first investment; stop adding once it reaches the target.'
  ],
  ok: [
    'You have 6 months of living costs set aside (3 if two earners and no dependants; 12 if a single earner with dependent parents).',
    'It sits in FDs, an ultra-short-term debt fund or a conservative hybrid fund.'
  ] },

{ id: 'health-insurance', ch: 4, title: 'Health insurance (medical cover)', go: 'insurance',
  tags: ['health insurance','medical insurance','mediclaim','health cover','medical cover','hospital','hospitalisation','hospitalization','family floater','floater','office cover','company cover','group cover','employer insurance','co-pay','copay','sub-limit','sublimit','room rent','waiting period','pre-existing','no claim bonus','ncb','claim settlement','day care'],
  summary: 'A family is more likely to face a big hospital bill than a death, so health cover matters even more than life cover. Buy your own policy even if your office covers you: work cover can shrink, stops if you change or lose your job, and ends at retirement, when a new policy is hard to get.',
  rules: [
    'Cover size: about Rs 3 lakh per person in a small town with simpler hospitals, up to Rs 15 lakh in a metro with top hospitals.',
    'For a nuclear family a family floater (one cover any member can use) works well.',
    'Judge a policy on three things: price, benefits and claims. The cheapest is not automatically the best.',
    'Price: ask what the same policy costs at ages 50, 60 and 70, not just today; health premiums rise with age.',
    'Check 1: no co-pay (where you pay a share of every bill).',
    'Check 2: the pre-existing disease waiting period (often up to 4 years); shorter is better. Disclose your full health history so a claim cannot be refused on that ground.',
    'Check 3: the initial and disease-specific waiting periods (e.g. cataract, hernia); fewer is better.',
    'Check 4: no sub-limits, especially on room rent; other charges are often scaled to the room you take.',
    'Check 5: the list of exclusions.',
    'Check 6: how much of the costs before and after a hospital stay are paid, and for how long.',
    'Check 7: the list of day-care procedures that need no 24-hour stay.',
    'Check 8: the no-claim bonus (often +10% cover for a claim-free year).',
    'Claims: prefer insurers that settle at least 95 of 100 claims and get fewer than 30 complaints per 10,000 claims.',
    'Buying a health policy is hard; a good fee-based planner or adviser can help. If they never mention pre-existing diseases, sub-limits, waiting periods and claims, keep looking.'
  ],
  ok: [
    'You have your own family floater on top of any work cover.',
    'Small town: a floater of about Rs 3-7 lakh. Big metro with top hospitals: at least Rs 15 lakh.',
    'Over 60: a top-up plan raises your basic cover.'
  ] },

{ id: 'health-older-preexisting', ch: 4, title: 'Health cover for parents, seniors and pre-existing illness', go: 'insurance',
  tags: ['parents','senior citizen','senior','old age insurance','elderly','retired insurance','top-up','top up','super top-up','deductible','pre-existing','diabetes','heart','cannot get insurance','rejected','loading','medical fund','dependent parents'],
  summary: 'Insurers avoid older people and people with an existing illness. A restricted policy is still better than none. Many people over 65 hold old covers of Rs 1-3 lakh that are far too small for today\'s hospital costs.',
  rules: [
    'If a normal policy is refused, accept one with co-pay, sub-limits or an exclusion period for the existing illness, and possibly a higher ("loaded") premium.',
    'Raise a small old cover with a top-up plan: it pays only after a threshold (the deductible) is crossed.',
    'Prefer a top-up that counts the deductible across several hospital stays in a year (often called super top-up), not just per stay.',
    'If no cover at all is possible, start a regular investment in a balanced mutual fund labelled "medical fund", aiming for about twice the cover you wanted (e.g. Rs 10 lakh instead of a Rs 5 lakh policy).',
    'Grown-up children can often add parents to their own work health plan.'
  ],
  ok: [
    'Over 60, you have a top-up plan on your basic cover.'
  ] },

{ id: 'critical-illness-accident', ch: 4, title: 'Critical illness and personal accident cover', go: 'insurance',
  tags: ['critical illness','cancer','heart attack','stroke','kidney failure','accident','accident insurance','personal accident','disability','disabled','rider'],
  summary: 'A critical illness policy pays a lump sum if you are diagnosed with a listed serious illness, which helps with large costs outside hospital and time off work. A personal accident policy pays if an accident kills or disables you. Both add a layer on top of health cover.',
  rules: [
    'Critical illness: pays a lump sum on diagnosis of listed illnesses (often up to about 20, such as cancer, kidney failure, heart attack, stroke, organ transplant).',
    'Personal accident has four parts: death, permanent total disability, permanent partial disability (part of the cover) and temporary total disability (a weekly payment, often up to 104 weeks).',
    'Prefer a stand-alone accident policy from a general insurer over a rider on another policy: it is usually wider and does not lapse if the other policy stops.',
    'How much to buy depends on how safe you need to feel and what you can afford.'
  ],
  ok: [] },

{ id: 'life-insurance-term', ch: 5, title: 'Life insurance: a term plan, and nothing else', go: 'insurance',
  tags: ['life insurance','term insurance','term plan','term cover','life cover','how much life cover','sum assured','if i die','die','death','dependants','dependents','protect family','insurance cover amount','online term','claim settlement ratio','do i need life insurance'],
  summary: 'The only reason to take life insurance is to protect people who depend on your income if you die early. A pure term plan does exactly that, cheaply: if you die during the term your family gets the cover; if you live, nothing comes back, and that is fine. It is the price of protection, not a waste.',
  rules: [
    'Cover needed: 8-10 times your yearly take-home income, or 15-20 times your yearly spending.',
    'Add cover equal to your loans (home, car, personal, education, card). For a big home loan, buy a separate term cover for the full loan rather than the bank\'s reducing cover tied to the EMI.',
    'Buy when someone starts depending on your income (often at marriage or the first child); around 30 is a good age. The younger you buy, the lower the locked-in price.',
    'Do not buy for someone with no income (for example a student child): cover is tied to income.',
    'Term premiums are fixed for the whole term, unlike health insurance.',
    'Rule one: buy cheap, which usually means online, because agent commission is removed.',
    'Rule two: pick an insurer that pays at least 95% of claims. Private insurers are regulated and safe.',
    'Cover until you are financially independent (usually until retirement).',
    'You do not need life cover if nobody depends on your income, or once you are debt-free and your investments can support the family.',
    'Leave a plan so the family knows how to use the payout (see the will topic).'
  ],
  ok: [
    'You have a pure term plan, bought online.',
    'You have no ULIP or traditional (endowment, money-back) plan.',
    'Your cover is 8-10 times yearly take-home income or 15-20 times yearly spending.'
  ] },

{ id: 'bundled-insurance-traps', ch: 5, title: 'Endowment, money-back, ULIP and "investment" insurance', go: 'insurance',
  tags: ['endowment','money back','money-back','ulip','unit linked','traditional plan','lic','lic policy','insurance as investment','guaranteed return plan','bonus','participating','child plan','whole life','pension plan from insurer','surrender','should i surrender','stop paying premium','policy maturity','tax free maturity','agent','relationship manager','mis-selling','misselling'],
  summary: 'Plans that mix insurance with investment give a tiny cover and poor returns. The price of life cover is the same in any plan, so in a bundled plan almost all your premium is investment, earning little. Keep insurance and investing separate: a big term plan for cover and mutual funds for growth.',
  rules: [
    'Typical bundled cover is only about 10 times the premium: a Rs 50,000 premium buys about Rs 5 lakh of cover, far too little for a family.',
    'Guaranteed-return plans have returned about 3% a year; "bonus" (participating) plans about 0.5-4% a year, according to the author\'s analysis. "Bonus" is just the return with a nicer name.',
    'Decode any "Rs X becomes Rs Y" pitch into a yearly percentage (use the Rule of 72) and compare it with an FD.',
    'First-year agent commission on traditional plans can be up to about 42% of the premium, which is why they are pushed so hard and why you get "churned" into new ones.',
    'Stopping a traditional plan in the first three years can lose most or all of what you paid; later exits return only part of it.',
    'Do not confuse the premium-paying term with the policy term; the policy often runs far longer.',
    'ULIPs became much cheaper after 2010 but still lock you to one company\'s fund management and are hard to move out of.',
    'Saying yes to a relative or friend selling a policy harms you twice: the money and later the relationship. If you want to help them, help them directly.',
    'If you are already in such plans, look at the cost of leaving at this point; a SEBI-registered adviser can help you decide.'
  ],
  ok: [
    'You hold no ULIP or traditional insurance plan for investing.'
  ] },

{ id: 'rule-of-72', ch: 5, title: 'Rule of 72: decode returns and inflation', go: '',
  tags: ['rule of 72','double','doubling','double my money','how long to double','real return','what return','what is the return','return per year','inflation doubles'],
  summary: 'A quick way to turn "your money will double" into a yearly return, or to see how fast inflation doubles your costs.',
  rules: [
    'Yearly return is about 72 divided by the years it takes to double. Rs 1 lakh becoming Rs 2 lakh in 15 years is about 72/15 = 4.8% a year.',
    'Years to double is about 72 divided by the yearly rate. At 6% inflation, costs double in about 12 years.',
    'Always compare such returns with a bank FD, which is the basic benchmark.'
  ],
  ok: [] },

{ id: 'start-investing', ch: 6, title: 'Start investing now, even small', go: 'goals',
  tags: ['start investing','begin investing','how to start','beginner','no money to invest','small amount','too young','too late','afraid','scared','fear','don\'t understand','dont understand','investing is gambling','trader','trading','share market gamble','when to start'],
  summary: 'People delay investing for four reasons: no money, wanting to keep cash for emergencies, fear of mistakes, and not knowing enough. The emergency fund and insurance take care of the second. Start with whatever your cash flow system shows you can save; regular small amounts build a large sum. You are an investor, not a trader.',
  rules: [
    'Do not wait for a big lump sum. Even Rs 1,000 a month is a start; most families can save Rs 5,000-10,000.',
    'Never borrow to fund daily spending: either earn more or spend less.',
    'Learning the basics is a one-time effort, and the finance industry benefits when you think you cannot.',
    'Every product you buy must solve a real need. Be wary of anyone whose first question is "how much do you want to invest?"',
    'Old familiar products (FDs, gold, land, insurance plans) feel safe but are often low-return; something invested is better than nothing, but aim to move to better products.'
  ],
  ok: [
    'You are committed to a written investment plan.',
    'You have listed near, medium and long-term goals with what each would cost today.',
    'You know roughly what you need to invest today for them.'
  ] },

{ id: 'goal-buckets', ch: 6, title: 'Sort goals by when you need the money', go: 'goals',
  tags: ['goal','goals','time horizon','horizon','holding period','short term','medium term','long term','almost there','in some time','far away','child education','education fund','marriage','wedding','car','house down payment','down payment','holiday','vacation','buy a house','plan for kids'],
  summary: 'Each product works best over a certain holding period: something safe in the long run can be risky in the short run, and something good for the short run drags returns if held too long. So sort every planned expense by when it is due and choose products to match.',
  rules: [
    'Almost There: needed within about 3 years (a cautious person can stretch this to 4-5).',
    'In Some Time: needed in 3-7 years.',
    'Far Away: needed in more than 7 years (retirement gets its own cell).',
    'Write each goal with today\'s cost, then raise it for inflation to see the future cost and the monthly saving needed.',
    'Ask of every product: over what holding period does this work best?'
  ],
  ok: [] },

{ id: 'debt-assets', ch: 7, title: 'Debt: FDs, PPF, PF, bonds', go: 'mix',
  tags: ['fd','fixed deposit','bank deposit','ppf','epf','pf','provident fund','bonds','company deposit','corporate deposit','small savings','post office','debt','safe investment','guaranteed','interest rate','chit fund','high interest'],
  summary: '"Debt" means products where you lend money and know how much you get back and when: FDs, PPF, PF, bonds, small savings. They give stability and money on short notice, but not growth, and after tax and inflation an FD can lose purchasing power.',
  rules: [
    'Use the bank FD rate as the benchmark for any guaranteed return.',
    'A much higher interest rate than an FD means much higher risk of not being paid back (company deposits, "schemes").',
    'Government bonds pay least because they are safest.',
    'EPF and PPF are the safe, tax-free core of a retirement corpus.',
    'Do not keep all long-term money in debt: it does not grow fast enough.'
  ],
  ok: [
    'For debt, you mainly use PF and PPF, and avoid corporate deposits and chit funds.',
    'Debt share roughly equals your age (30% at 30, 70% at 70); the rest is equity.'
  ] },

{ id: 'gold', ch: 7, title: 'Gold', go: 'mix',
  tags: ['gold','jewellery','jewelry','gold coin','gold bar','gold etf','sovereign gold bond','sgb','gold bond','gold fund','buy gold','digital gold'],
  summary: 'Gold earns no interest, dividend or rent; you gain only if its price rises, and over many periods it has done poorly. It can hedge inflation and be useful for weddings, so a little is fine, but never as jewellery bought for investment.',
  rules: [
    'No more than 5-10% of the portfolio in gold.',
    'Jewellery is not an investment: making charges can take about 30% on purchase and you lose another 10-30% on sale.',
    'Hold gold as paper gold: gold ETFs or gold mutual funds, or government gold bonds when available.',
    'The author held no gold herself, relying on equity funds for growth.'
  ],
  ok: [
    'Gold is within 5-10% of your portfolio, held as paper gold.'
  ],
  dated: [
    'In 2018 the book called Sovereign Gold Bonds the best choice (2.5% yearly interest plus the gold price, no costs). Check whether new issues are still being sold before suggesting them.'
  ] },

{ id: 'real-estate', ch: 7, title: 'Real estate as an investment', go: 'investments',
  tags: ['real estate','property','flat','second home','second house','plot','land','buy property','rent out','rental','apartment','investment property','house as investment'],
  summary: 'Property feels like a sure thing because people compare old and new prices without counting the years, loan interest, maintenance, taxes, brokerage, stamp duty and the risks of disputed titles or difficult tenants. It is lumpy and hard to sell quickly. Own the home you live in; be careful about more.',
  rules: [
    'A flat bought for Rs 10 lakh and sold for Rs 1 crore 27 years later is about 9% a year before costs - not the windfall it sounds like. (The book puts it at about 12%; either way, costs cut it further.)',
    'Count all costs: loan interest, maintenance charges, renovation, tax, brokerage, stamp duty; subtract rent.',
    'You cannot sell one room to raise cash; you must sell the whole property.',
    'Investment property should not be the biggest part of your net worth.',
    'Avoid a big new property loan close to retirement.'
  ],
  ok: [
    'You own one house as the roof over your head, and no more.'
  ] },

{ id: 'equity', ch: 8, title: 'Equity (shares): slow cooking, not a lottery', go: 'mix',
  tags: ['equity','stocks','shares','stock market','share market','sensex','nifty','index','market crash','crash','fall','volatility','is the market safe','direct stocks','stock picking','tips','returns from equity','large cap','mid cap','small cap','market cap'],
  summary: 'Equity is part-ownership of businesses; as businesses grow profits, share prices rise over the long run, and it is the main way to beat inflation. It is volatile year to year, but the longer you hold a broad index, the smaller the swings. Time in the market matters more than timing the market.',
  rules: [
    'In the author\'s study of the Sensex, holding periods of 7-10 years or more stopped producing losses, with average returns around 14-15% a year. Expect roughly 12-15% a year over the long term, not overnight doubling.',
    'Do not put money you need within about a year (ideally within 3 years) into equity.',
    'Give equity the patience you give property: about 5 years to show up, 10 years for steady returns, 15-20 years to fully cook.',
    'Get equity exposure through mutual funds rather than picking stocks yourself.',
    'If you cannot choose fund managers, use an index fund or ETF on a broad index (Sensex or Nifty 50) for market returns at low cost.',
    'The long-term risk is poor fund management, so avoid products that lock you to one manager (like ULIPs) and keep the ability to move cheaply.',
    'Large-cap = top 100 companies by market value; mid-cap = 101-250; small-cap = 251 onward. Smaller is more volatile.',
    'If you want to gamble on hot tips, that is not investing.'
  ],
  ok: [
    'You expect equity to need 7-10 years and to return around 12-15% a year, not to double overnight.',
    'You use mutual funds, and index funds or ETFs if you cannot pick funds.'
  ] },

{ id: 'mutual-funds-basics', ch: 9, title: 'Mutual funds: what they are and how safe', go: 'investments',
  tags: ['mutual fund','mutual funds','mf','amc','fund house','are mutual funds safe','is mutual fund safe','trust','sebi','scam','fraud','nav','net asset value','units'],
  summary: 'A mutual fund pools many people\'s money and has professionals invest it in shares, bonds or gold. The money is held by a trust whose trustees are personally liable, so it is protected from being stolen, but not from market ups and downs. Funds exist for short, medium and long-term needs, so a whole portfolio can be built from them.',
  rules: [
    'Structure: a sponsor sets up a trust (which owns investors\' money) and an asset management company (which manages it for a fee).',
    'Funds are valued at market prices every day, so their value moves with markets.',
    'NAV is the price of one unit after costs. Your holding = NAV x units.',
    'Match the fund\'s purpose and time frame to your goal; "good returns" is not a purpose.',
    'Prefer open-ended funds with at least 5 years of track record.'
  ],
  ok: [
    'You know funds can hold debt, equity and gold.',
    'You know managed funds cost more and carry manager risk but may return more.',
    'You know switching funds often benefits the seller, so you choose carefully and stay invested for years.'
  ] },

{ id: 'debt-funds', ch: 9, title: 'Debt funds: liquid and ultra-short-term', go: 'mix',
  tags: ['debt fund','liquid fund','ultra short','ultra-short','short term fund','credit risk','aaa','bond fund','gilt','g-sec','average maturity','park money','where to park','short term money','money market'],
  summary: 'Debt funds hold many bonds, so one default hurts less than holding a single company deposit. Pick a fund whose average bond maturity matches when you need the money, and prefer high-quality bonds over a higher return. A beginner needs only two kinds: liquid and ultra-short-term.',
  rules: [
    'Liquid fund: bonds maturing in about 3 months on average. For money needed in the next 3-6 months, or part of monthly spending money. Some allow instant withdrawal of up to Rs 50,000 a day per fund.',
    'Ultra-short-term fund: average maturity about 9 months. For money needed within about a year.',
    'For about 1.5-2 years, a conservative hybrid fund is an option once you are comfortable with funds.',
    'Do not use a long-term bond fund for short-term money: it can lose value.',
    'Watch credit risk: a fund showing much higher returns than its category may hold lower-rated bonds. Check that top holdings are AAA-rated; large funds from large fund houses are usually safer.',
    'Debt funds are low risk, not risk-free.'
  ],
  ok: [] },

{ id: 'equity-fund-types', ch: 9, title: 'Kinds of equity and hybrid funds', go: 'mix',
  tags: ['index fund','etf','exchange traded','active fund','passive fund','large cap fund','mid cap fund','small cap fund','multi cap','flexi cap','sector fund','thematic','diversified','hybrid','balanced fund','balanced advantage','aggressive hybrid','conservative hybrid','monthly income plan','mip','elss','tax saving fund','growth option','dividend option','idcw','closed end','open ended'],
  summary: 'Active funds are like a taxi: the driver (fund manager) can get you there faster or take risks. Passive funds (index funds and ETFs) are like the metro: predictable and cheaper, giving the index return minus small costs. Within equity, funds differ by company size, sector and style; hybrid funds mix equity and bonds.',
  rules: [
    'Index fund: copies an index, bought through the fund house. ETF: copies an index, traded on the exchange; needs a demat account and can have thin trading.',
    'A mid-cap or sector index fund carries the risk of that index, which is higher than a Sensex or Nifty fund.',
    'Sector funds (one industry) are riskier than thematic funds (several related sectors), which are riskier than diversified funds.',
    'Hybrid funds: conservative about 10-25% equity; balanced about 40-60%; aggressive about 65-80%.',
    'A balanced or hybrid fund is a good first taste of equity.',
    'Monthly income plans are not guaranteed income; they are debt funds with a little equity.',
    'Choose the growth option when building wealth; the dividend (payout) option suits those who need regular income.',
    'ELSS: an equity fund with a tax deduction under section 80C and a 3-year lock-in. Choose the growth option.'
  ],
  ok: [
    'You know the cheapest, simplest equity exposure is an index fund or ETF on the Sensex or Nifty 50.'
  ] },

{ id: 'costs-direct-plans', ch: 9, title: 'Costs, expense ratio and direct plans', go: 'investments',
  tags: ['expense ratio','cost','costs','fees','commission','direct plan','regular plan','distributor','advisor','adviser','exit load','entry load','load','charges','hidden charges','ter'],
  summary: 'In market-linked products, costs come straight out of your return every year, and they compound. Mutual funds have no entry load; they charge a yearly expense ratio and sometimes an exit load if you leave early. Direct plans leave out the sales commission, so they cost less than regular plans.',
  rules: [
    'Ask three questions of any market-linked product: what does it cost to enter, to hold each year, and to exit?',
    'A 1 percentage point difference in yearly cost can shrink the final amount by more than 25% over 40 years.',
    'Example from the book: Rs 1 lakh at 14.5% for 20 years becomes about Rs 15 lakh; at 13.5% about Rs 12.6 lakh.',
    'Equity funds often charge 1% if you exit within a year; liquid funds usually have no exit load.',
    'Distributors sell products (like a chemist); advisers give advice for a fee (like a doctor) and should recommend direct plans.',
    'The fund manager earns the fee even when you lose money.'
  ],
  ok: [] },

{ id: 'sip-stp-swp', ch: 9, title: 'SIP, STP and SWP', go: 'goals',
  tags: ['sip','systematic investment','monthly investment','stp','systematic transfer','swp','systematic withdrawal','lump sum','lumpsum','bonus money','inheritance','windfall','arrears','stop sip','pause sip','regular income from funds'],
  summary: 'A SIP is like a recurring deposit into a mutual fund: it matches a monthly salary, builds the habit and averages your buying price over time. An STP spreads a lump sum into equity gradually. An SWP takes out a fixed amount regularly. They are ways of investing, not investments themselves; you still need to pick the right fund.',
  rules: [
    'Make the SIP a target that comes out first, not whatever is left over.',
    'SIPs buy more units when markets are low and fewer when high.',
    'For a bonus or inheritance: park it in a liquid fund and move it monthly into an equity fund of the same fund house (STP).',
    'SWP gives you control over the amount you draw, but drawing too much eats into the capital.',
    'Keep SIPs going when markets fall.'
  ],
  ok: [
    'You continue your SIPs even when markets tank.'
  ] },

{ id: 'judge-a-product', ch: 10, title: 'Six questions before you put money in anything', go: '',
  tags: ['should i buy','should i invest','is this good','is it a good investment','new scheme','scheme','offer','product','compare','evaluate','pitch','sales pitch','agent says','bank says','recommended to me','guaranteed','lock-in','lock in'],
  summary: 'Financial products are invisible and described by the seller, so judge every investment on six things before buying. Each product has to earn its place in the money box.',
  rules: [
    '1 Cost: entry cost, yearly cost and exit cost. Traditional insurance plans can take up to about 42% upfront; mutual funds have no entry load.',
    '2 Return: as a yearly percentage of what you put in, comparable with an FD. Be wary of "Rs 1 lakh becomes Rs 5 lakh" (over 30 years that is only about 5.5% a year) or returns quoted as a percentage of the sum assured.',
    'For market-linked products, ask for 3, 5 and 10-year average returns and compare with the benchmark and the category average; do not let the seller pick the best year.',
    '3 Lock-in: e.g. PPF 15 years, tax-saving FD 5 years, ELSS 3 years, ULIP 5 years, NPS until 60.',
    '4 Cost of leaving early: FDs about 0.5% less interest; equity funds often 1% within a year; traditional insurance plans can lose all money in the first 3 years. Ask the seller to put it in writing.',
    '5 Holding period: how long must you hold it for it to work? Pure equity is not for goals under 3 years.',
    '6 Tax: on putting money in, on the returns, and on taking money out. Judge returns after costs, inflation and tax.',
    'If the seller cannot answer, walk away.'
  ],
  ok: [] },

{ id: 'tax-basics', ch: 10, title: 'Tax-saving investments (section 80C) and tax on returns', go: '',
  tags: ['tax','tax saving','save tax','80c','section 80c','elss','tax free','capital gains','ltcg','stcg','tax on fd','tax on mutual fund','march','end of year tax','tax planning','nps tax'],
  summary: 'You do not need an insurance policy to save tax. Section 80C has many options. Plan tax-saving investments from the start of the financial year, not in a rush in March. Always judge a product by its return after tax.',
  rules: [
    'Use the 80C limit through PF (or NPS if you have no PF), PPF, your term plan premium and ELSS funds. A tax-saving 5-year bank FD also qualifies.',
    'ELSS is the author\'s favourite: long-term equity growth with the tax break and the shortest lock-in (3 years).',
    'If your PF contribution already fills the 80C limit, you need nothing more for it.',
    'FD interest is added to your income and taxed at your slab rate.',
    'For your exact situation and current rules, ask a CA.'
  ],
  ok: [],
  dated: [
    'The book\'s tax figures are from 2018 (80C limit Rs 1.5 lakh; 10% tax on equity long-term gains above Rs 1 lakh; 20% with indexation on long-term debt fund gains). Capital gains rules have changed several times since, including in 2023 and 2024, and the new tax regime does not allow 80C. Do not quote these rates as current.'
  ] },

{ id: 'asset-allocation', ch: 10, title: 'Asset allocation: how much in equity vs debt', go: 'mix',
  tags: ['asset allocation','allocation','mix','portfolio mix','equity debt ratio','how much equity','how much in stocks','diversify','diversification','100 minus age','risk','risk appetite','balance portfolio','too much fd','all in fd'],
  summary: 'Spreading money across asset types reduces risk. Debt gives a stable core; equity is the only asset that beats inflation at low cost. Keeping everything in FDs is risky too, because inflation quietly eats it. The right split depends on age, goal timing and how much risk you can live with.',
  rules: [
    'Equity share: about 100 minus your age (70% at 30, 40% at 60). You still need equity after retiring.',
    'Each goal gets its own mix: a goal 30 years away can be nearly all equity; a goal 5 years away might be 70% debt and 30% equity.',
    'The closer a goal, the less equity it should hold.',
    'Gold: at most 5-10% of net worth, if any.',
    'Most Indian families have too much in property and debt and too little in equity.',
    'A product that makes one partner anxious is not worth it; agree the mix together.'
  ],
  ok: [] },

{ id: 'product-per-cell', ch: 10, title: 'Which kind of product for each goal', go: 'goals',
  tags: ['which fund','what to invest in','where to invest','where should i invest','best investment','product for goal','fund for goal','invest for 2 years','invest for 5 years','invest for 10 years','short term investment','long term investment'],
  summary: 'The book suggests product types, not names, for each cell of the money box, because product names change over time.',
  rules: [
    'Cash flow: three bank accounts (part of spending money can sit in a liquid fund).',
    'Emergency: FD or ultra-short-term debt fund (conservative hybrid once comfortable).',
    'Health: a good family floater, plus top-up for seniors. Life: term plan only.',
    'Almost There (under 3 years): FD, ultra-short-term debt fund or conservative hybrid fund (max 25% equity). No pure equity.',
    'In Some Time (3-7 years): near 3 years, mostly ultra-short-term debt with some conservative hybrid; near 7 years, aggressive hybrid plus diversified equity funds.',
    'Far Away (over 7 years): up to 100% equity funds. 7-10 years: mostly aggressive hybrid, diversified and multi-cap, a little mid/small-cap. Over 10 years: more mid and small-cap, but the core in diversified or multi-cap funds.',
    'Retirement: PF and PPF as the core, the rest in equity funds; more adventurous in your 30s, large-cap and diversified by your late 40s and 50s.',
    'Gold: small, paper gold only. Real estate: the home you live in.'
  ],
  ok: [
    'Goals within 3 years are in ultra-short-term or conservative hybrid funds.',
    'Goals 3-7 years away are in aggressive hybrid and diversified equity funds.',
    'Goals 7+ years away are in diversified, multi-cap, mid-cap and small-cap funds.'
  ] },

{ id: 'retirement-how-much', ch: 11, title: 'How much you need to retire', go: 'retirement',
  tags: ['retirement','retire','retire early','corpus','retirement corpus','how much to retire','how much do i need','enough money','financial freedom','financially free','financial independence','fire','go to hell money','pension','old age','after 60','save your age','retirement savings','am i on track'],
  summary: 'Financial freedom means not needing to work to pay the bills, for the rest of your life. Plan as if you will need it by 60 even if you love working, since health and work can both fade. In India many retirees want to keep their capital for their children, which needs a bigger corpus.',
  rules: [
    'Save Your Age (if you have nothing saved yet for retirement): save 25% of take-home pay at 25, 30% at 30, 40% at 40, and about 80% by 50.',
    'Count what you already save: EPF puts away 24% of basic pay (12% you plus 12% employer), plus PPF, FDs, funds, gold and property other than your home.',
    'Multiply Your Spend: at 60 you need 18-35 times your yearly spending then. About 18x if you will use up the money, about 26x to leave half, about 35x to leave it all to heirs.',
    'Expect spending in the first year after work to be about 70% of the last working year, then rising with inflation.',
    'At 6% inflation, spending doubles every 12 years (Rule of 72).',
    'Milestones: retirement savings of about 3 times yearly income by 40, 6 times by 50, 8 times by 60.',
    'Your 50s are usually peak income with lower costs; aim to save half or more then.',
    'Put on your own oxygen mask first: do not ignore retirement while funding children\'s education and weddings.',
    'Self-employed people without EPF should save at least as much as EPF would.'
  ],
  ok: [
    'You save about 10-15% of take-home pay towards retirement.',
    'You target 18-35 times your yearly spending at 60.',
    'You have about 3x yearly income saved by 40, 6x by 50 and 8x by 60.'
  ] },

{ id: 'retirement-assumptions', ch: 11, title: 'The book\'s retirement maths and assumptions', go: 'retirement',
  tags: ['assumption','assumptions','inflation rate','expected return','what return to assume','salary growth','increment','after retirement return','withdrawal','drawdown','how to invest after retirement','retirement income','post retirement'],
  summary: 'The book\'s rules of thumb rest on a few conservative assumptions. If yours differ, nudge the rules up or down.',
  rules: [
    'Income grows about 10% a year; spending and inflation about 6% a year; savings earn about 10% a year while working (about 8% safe products, about 12% equity).',
    'Example: someone of 30 with Rs 6 lakh take-home who saves 30% and keeps spending growth at inflation reaches about Rs 10.7 crore by 60.',
    'After retiring: put about 70% of the corpus in safe products (about 7%) for income and about 30% in a lower-risk equity fund such as an aggressive hybrid fund. Reinvest unspent income into the equity part; move everything to safe products around 80.',
    'Working beyond 60, rent or a pension all reduce the corpus needed.',
    'Use a proper calculator or a planner for your own numbers.'
  ],
  ok: [] },

{ id: 'review-rebalance', ch: 12, title: 'Review and rebalance once or twice a year', go: 'mix',
  tags: ['market falling','markets fall','market crash','rebalance','rebalancing','review','annual review','check portfolio','market high','market low','markets falling','markets rising','sell equity','book profit','should i sell','should i switch','switch fund','change fund','life change','new job','marriage','baby','divorce','inheritance','windfall'],
  summary: 'Fill the box, close it, and check it once or twice a year, or when life changes. Rebalance against the market: after a big rise, move some equity to debt; after a fall, add equity to get back to your chosen mix. Do not react to daily market news.',
  rules: [
    'Set two review dates a year, about six months apart (tie them to a festival or birthday).',
    'Index fund or ETF investors need only a yearly check; those in managed funds should check twice a year that the funds still make the cut.',
    'If a 50:50 mix drifts to 60:40 in a rising market, sell some equity and buy debt; in a falling market, do the opposite.',
    'Rising markets tempt people to take more risk than they should.',
    'Change the box when life changes: new job or raise (save more, not only spend more), children independent (shift their goal money to retirement), inheritance, move, loss of spouse.',
    'Replace a product only if the new one is clearly better (cheaper, better benefits, or both) and the switch costs little.',
    'As you near retirement and are debt-free with children independent, life cover is no longer needed; reduce equity with age.'
  ],
  ok: [
    'You do not change your plan because of stock market news.',
    'You have two review dates a year.',
    'You rebalance back to your mix, sometimes selling equity in a boom.',
    'You reshape the box when your life changes.'
  ] },

{ id: 'will-and-nomination', ch: 13, title: 'Make a will (a nomination is not enough)', go: 'familyfile',
  tags: ['will','make a will','write a will','nominee','nomination','legal heir','heirs','inheritance','estate','executor','witness','succession','after i die','if i die what happens','passwords','documents','locker','guardian','minor children','parents will','talk to parents'],
  summary: 'Without a will, assets pass under the personal law of your religion, which may not match your wishes, and joint family property can become a mess. A nominee is only a caretaker who receives the money until the legal heirs claim it; the nominee and the heir can be different people.',
  rules: [
    'List every asset (bank accounts, deposits, funds, shares, property, gold, jewellery, vehicles, overseas assets, art, digital accounts) and where its papers are.',
    'Keep a protected record of online account details and where property papers and locker keys are.',
    'Say clearly who gets what (which flat, which jewellery).',
    'Each spouse writes their own will; avoid a joint will.',
    'Appoint an executor who is ideally not a beneficiary (a friend, lawyer or planner).',
    'Sign and date it with place, number and sign every page, and have two witnesses who are not beneficiaries; witnesses and executor should ideally be younger than you.',
    'If you expect a challenge to unequal shares, a lawyer can add a clause that a challenger loses their share.',
    'With minor children, name guardians in the will.',
    'Tell the family the will exists and where it is kept, and leave a plan for using insurance money.',
    'With ageing parents, start the conversation gently, through someone else\'s story or a trusted friend or planner, and include end-of-life wishes.'
  ],
  ok: [
    'You have a valid will, whatever your age.',
    'It lists your assets and who gets what.',
    'Your family knows it exists and where it is.',
    'You have left a plan for how the family should use insurance payouts and assets.'
  ] },

{ id: 'money-killers', ch: 14, title: 'What breaks a money box: overspending, debt and greed', go: 'loans',
  tags: ['credit card','credit card debt','minimum due','personal loan','loan for holiday','debt trap','borrow','borrowing','overspending','shopping','impulse','peer pressure','crypto','bitcoin','cryptocurrency','ico','ipo','ponzi','mlm','multi level','double money','get rich quick','hot tip','penny stock','too good to be true','scheme returns'],
  summary: 'Besides accidents, illness and job loss, the biggest danger to your money is your own behaviour: spending more than you earn, borrowing to spend, and greed for quick riches. Cash left lying around gets spent, so lock savings away first.',
  rules: [
    'Pay the full credit card bill every month; unpaid balances cost about 24-36% a year, far more than any investment earns.',
    'Good loans (like a home loan) are fine; personal loans for lifestyle spending are not.',
    'Start saving something now, even Rs 1,000; nobody ever feels they have enough to start.',
    'Before buying, ask whether you need it or just do not have it.',
    'Schemes that promise to double money fast often pay early investors with later investors\' money until they collapse.',
    'Hyped IPOs are not a shortcut to doubling money.',
    'Do not invest in what you do not understand. If you must try crypto, keep it to 1-2% of a year\'s investing.',
    'If a deal sounds too good to be true, it is.',
    'Watch for two sales buttons: greed (big gain for little effort) and exclusivity ("only you are getting this deal").'
  ],
  ok: [
    'Your spending is under control and card bills are paid in full each month.',
    'Your loans are "good" ones like a home loan, not personal loans for lifestyle.',
    'You stay away from manias such as crypto coins and get-rich schemes.',
    'You keep your SIPs going when markets fall.'
  ] },

{ id: 'couples-family', ch: 10, title: 'Money as a couple and a family', go: 'people',
  tags: ['couple','spouse','husband','wife','partner','joint account','joint','both earn','double income','single income','homemaker','divorce','family money','who pays','in-laws','children money talk'],
  summary: 'A plan has to work for everyone in the house, including their fears. Share routine household costs and build assets in both names.',
  rules: [
    'Both partners contribute to household spending; do not let one salary only run the house while the other builds assets in one name, since assets usually follow whoever paid for them.',
    'Each partner keeps an own Income and Invest-it account; the Spend-it account is joint.',
    'Invest-it accounts can be joint, but the first holder should be the person the investment is for.',
    'If one partner is uneasy with a riskier product, either convince them or stay with the safer one.',
    'If your partner is not ready, set up your own system first.',
    'Talk to children about the will and guardians in a way that fits their age.'
  ],
  ok: [] }

  ]
});
