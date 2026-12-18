/* Roots knowledge base: "Let's Talk Mutual Funds" by Monika Halan (HarperCollins India, 2023),
   the sequel to "Let's Talk Money". Same shape as lets-talk-money.js (see the notes at the top of that file).
   These are Roots' own short notes on the book's ideas and rules of thumb, in plain English, not the book's text.
   The book was written in April 2023: costs, tax rates and some product rules have changed since, and the
   entries that lean on them carry a "dated" note. */
window.ROOTS_KB = window.ROOTS_KB || { books: [] };
window.ROOTS_KB.books.push({
  id: 'lets-talk-mutual-funds',
  title: "Let's Talk Mutual Funds",
  author: 'Monika Halan',
  year: 2023,
  blurb: 'The sequel, all about mutual funds in India: how they work, costs, direct plans, index funds, picking a few good funds for each goal, and taking money out.',
  topics: [

{ id: 'mf-mindset', ch: 1, title: 'Five shifts in how a family thinks about money', go: '',
  tags: ['mindset','money is good','attitude to money','where do i start','five shifts','one time decision','real estate best investment','endowment','money back policy','fd only','why mutual funds'],
  summary: 'Wanting to be well off is fine; what matters is how money is earned and spent. Most families still keep too much in FDs, gold, property and insurance plans and treat each investment as a one-off decision. The book asks for a few shifts before you pick a single fund.',
  rules: [
    'Money decisions recur all your life. Have one plan and judge every product against it, not one at a time.',
    'Long-term investing is not step one. First a cash-flow system, an emergency fund, health cover and term cover (as in Let\'s Talk Money).',
    'Stop putting money into insurance-plus-investment plans: poor cover, poor returns, and you lose money if you leave early.',
    'Do not assume property is the best long-term investment: it is slow and costly to sell, and rental yields of 1.5-2% suggest prices are high.',
    'Long-term money needs some equity. Mutual funds, especially low-cost index funds, are the sensible way for most families to get it.'
  ],
  ok: [] },

{ id: 'what-is-a-mutual-fund', ch: 2, title: 'What a mutual fund is, and why it suits families', go: 'investments',
  tags: ['what is a mutual fund','mutual fund','how do mutual funds work','fund manager','pooling','why invest in mutual funds','liquidity','diversification','mutual funds vs fd','mutual funds vs property','are sips better interest'],
  summary: 'A mutual fund is a pipe from your savings to a basket of shares, bonds or gold. Many investors pool their money and share the cost of a professional manager, and each fund holds 25 to 70 securities, so one bad pick hurts less. Funds are market-linked: they give no fixed interest, and an SIP is just a way of paying in, not a product.',
  rules: [
    'Judge an investment on more than return: liquidity, cost to buy, hold and sell, ease of use, how easy it is to compare, and whether the money is there when you need it.',
    'Money comes back from most funds in 1 to 4 working days, and you can take out just part of it. A plot or flat takes months to sell and must be sold whole.',
    'Costs are disclosed and capped by the regulator, and funds can be compared on cost, risk and return with free tools.',
    'Compare like with like: an FD with a debt fund, not with an equity fund.',
    'Use funds to build a mixed "thali": some equity, some debt, some gold, in proportions that suit your age and needs.'
  ],
  ok: [
    'You see investing as liquidity, cost, diversification and ease, not only return.',
    'You know you need the money to be there when you need it.'
  ] },

{ id: 'mf-safety-rules', ch: 3, title: 'Is my money safe in a mutual fund? The safety belt of rules', go: 'investments',
  tags: ['is my money safe','safe','fraud','scam','can a mutual fund run away','trust','trustee','sponsor','amc','sebi','regulation','regulator','sebi rules','risk of fraud','direct plans history','franklin templeton'],
  summary: 'Indian mutual funds have three layers: a sponsor that sets up the business, an asset management company (AMC) that runs the money, and a trust that holds the investors\' money. Trustees face personal liability if money is misused. In the regulated era no Indian fund has vanished with investors\' money. Funds can still lose value, and managers can still make poor calls.',
  rules: [
    'Funds protect you from fraud, not from markets falling or from a fund manager\'s wrong calls.',
    'SEBI has steadily removed hidden costs: the 6% new-fund-offer charge (2006-08), the 2.25% entry load (2009), and paying agents years of commission upfront (2018).',
    'Direct plans (no agent commission) have existed since January 2013.',
    'Funds must be "true to label" since 2017-18: 36, later 37, defined categories and one scheme per category per fund house.',
    'The Risk-o-Meter has been reviewed every month since 2021.',
    'When you read that a new SEBI rule will "kill the industry", remember the past rules were made for investors and the industry kept growing.',
    'Prefer fund houses known for putting investors first: you want a partner for decades, not the top fund of one year.'
  ],
  ok: [
    'You know funds are free from the risk of someone running off with the money.',
    'You know they are not free from market falls or a fund manager\'s mistakes.',
    'You know costs are defined, capped and easy to compare, and there is no entry commission.'
  ] },

{ id: 'fund-categories', ch: 4, title: 'The 37 fund categories: pick a category before a scheme', go: 'investments',
  tags: ['category','categories','types of mutual funds','kinds of funds','which fund','too many funds','37 categories','choice','how to choose a fund','which mutual fund should i buy','best fund'],
  summary: 'There are over 1,200 schemes and well over 10,000 option combinations, and too much choice makes people freeze or choose badly. Since 2017-18 SEBI has grouped open-ended funds into 37 categories: 11 equity, 16 debt, 6 hybrid, 2 solution-oriented and 2 others (index funds and ETFs, fund of funds). Each fund house may run only one scheme per category.',
  rules: [
    'Choose the category first, matched to when you need the money, then the scheme, as you would choose hatchback or SUV before the brand.',
    'You need only a handful of the 37 categories.',
    'Active funds carry fund-manager risk; index funds are the cheapest way to get the market\'s return.'
  ],
  ok: [
    'You know you need a mix of equity and debt categories.',
    'You choose categories to fit short, medium and long-term needs.'
  ] },

{ id: 'equity-fund-categories', ch: 4, title: 'Equity fund categories: which ones a family needs', go: 'mix',
  tags: ['equity fund','equity funds','large cap','largecap','mid cap','midcap','small cap','smallcap','multi cap','multicap','flexi cap','flexicap','large and mid cap','focused fund','value fund','contra','dividend yield','sectoral','thematic','elss','market cap'],
  summary: 'Large-caps are the top 100 listed companies, mid-caps the 101st to 250th, and small-caps the rest. Small-caps swing the most, and you need to hold them for a decade. Of the 11 equity categories the book finds six useful: large-cap (best taken as a Sensex or Nifty 50 index fund), mid-cap, small-cap, large-and-mid-cap, multi-cap and ELSS.',
  rules: [
    'Most active large-cap funds no longer beat their benchmark: use a low-cost Sensex or Nifty 50 index fund instead.',
    'Prefer multi-cap (at least 25% each in large, mid and small) to flexi-cap, which tends to sit mostly in large-caps.',
    'Large-and-mid-cap funds hold at least 35% each in large and mid-caps.',
    'Skip dividend-yield (behaves like an index fund at a higher cost), focused (concentrated, not reliably rewarded) and value/contra.',
    'Sector and thematic funds are only for experienced investors who know that sector; most themes are large-cap funds in disguise.',
    'ELSS gives the 80C deduction with a 3-year lock-in. A term plan plus ELSS beats an endowment policy for saving tax.'
  ],
  ok: [],
  dated: ['ELSS and the 80C deduction only help under the old tax regime; the new regime (the default since 2023) has no 80C.'] },

{ id: 'debt-fund-categories', ch: 4, title: 'Debt fund categories matched to when you need the money', go: 'goals',
  tags: ['debt fund','debt funds','liquid fund','liquid funds','overnight fund','ultra short','low duration','money market','short duration','medium duration','long duration','gilt','banking and psu','corporate bond','credit risk fund','floater','dynamic bond','where to park money','park money'],
  summary: 'Debt funds hold government and company bonds. They are meant for stability and for money you will need soon, not for high returns, and they are not risk-free. SEBI defines most debt categories by how long their bonds have left to run, so you can match the fund to when you need the money.',
  rules: [
    'Liquid funds: money needed within about 3 months. Ultra-short: 3-6 months. Low-duration: 6-12 months. Money market: within a year or so.',
    'Short duration: 1-3 years. Medium: 3-4 years. Medium-to-long: 4-7 years. Long: 7+ years.',
    'Banking and PSU funds lend to banks and public-sector firms: low credit risk, useful for money needed in about 2 to 5 years.',
    'Avoid credit-risk funds (bonds rated AA and below) in the safe part of your money: some years their risk is higher than equity\'s.',
    'Skip dynamic bond and floater funds unless an adviser uses them for a reason.',
    'For long-term debt the book prefers PF and PPF to gilt or long-duration funds: certain return, tax-free at exit.',
    'Overnight funds are for companies and the very rich, not families.',
    'Never move money into a liquid fund just because it is "giving 7%": liquid funds are for parking, not for chasing returns.'
  ],
  ok: [
    'You never buy a long-bond fund for money you need in months, or the other way round.'
  ] },

{ id: 'hybrid-fund-categories', ch: 4, title: 'Hybrid funds: equity and debt in one fund', go: 'mix',
  tags: ['hybrid','hybrid fund','balanced fund','conservative hybrid','aggressive hybrid','balanced advantage','dynamic asset allocation','multi asset','arbitrage','arbitrage fund','equity savings','balanced hybrid'],
  summary: 'Hybrid funds mix equity and debt in set proportions. The old "balanced" label was dropped because many held 75% equity. They suit people who want one fund to do some of the mixing for them.',
  rules: [
    'Conservative hybrid (10-25% equity): stability with a little growth. Good for drawing a regular income from a large corpus, and for money 5 to 7 years away.',
    'Aggressive hybrid (65-80% equity): close to large-cap returns with a debt cushion. A gentle first equity fund for a nervous investor, and it rebalances inside the fund without tax.',
    'Balanced hybrid (40-60% each): neither here nor there; it misses equity tax treatment.',
    'Balanced advantage / dynamic allocation: the manager moves freely between equity and debt. High manager risk, usually below large-cap returns, often costlier than an index fund.',
    'Multi-asset (at least 10% in each of three assets): depends on the manager\'s calls and has lagged a broad index fund.',
    'Arbitrage funds earn roughly liquid-fund returns, not equity returns, though they are taxed as equity. Use them only as a short-term debt substitute.',
    'Equity savings funds give conservative-hybrid-like returns with equity tax treatment, but are marked moderately high risk.'
  ],
  ok: [] },

{ id: 'index-etf-fof', ch: 4, title: 'Index funds, ETFs, fund of funds and overseas funds', go: 'mix',
  tags: ['index fund','index funds','passive','passive fund','etf','etfs','exchange traded fund','nifty 50','sensex','fund of funds','fof','overseas fund','international fund','foreign fund','us stocks','global','retirement fund','children fund','childrens fund','solution oriented'],
  summary: 'An index fund simply copies an index such as the Sensex (30 shares) or Nifty 50, so there is no fund-manager risk and costs can be under 0.2% a year. Over about 30 years these indices returned around 14% a year. An ETF is an index fund that trades on the stock exchange during the day.',
  rules: [
    'For most families prefer an index fund to an ETF: an ETF needs a demat account, has brokerage, needs a buyer when you sell and often has no SIP.',
    'Stay with broad, old indices. Narrow "smart" or theme indices hide a fund-manager style inside a passive wrapper.',
    'Retirement and children\'s funds (5-year lock-in) have returned about the same as a broad index fund, at higher cost. The lock-in helps only if you would otherwise panic-sell.',
    'A fund of funds charges its own fee on top of the underlying funds: check the total cost.',
    'Overseas funds sit at risk level 7, off the top of the Risk-o-Meter. Keep them for later and for larger portfolios.'
  ],
  ok: [
    'You know index funds give the market\'s average return at the lowest cost, nothing more.'
  ],
  dated: ['The book (2023) notes that even equity fund of funds were taxed like debt. Fund-of-funds tax rules were changed again in 2024: check the current rules.'] },

{ id: 'open-closed-fmp-tmf', ch: 5, title: 'Open-ended, close-ended, FMPs and target maturity funds', go: 'investments',
  tags: ['open ended','open-ended','close ended','close-ended','closed ended','nfo','new fund offer','fmp','fixed maturity plan','interval fund','target maturity','target maturity fund','tmf','bharat bond','lock in','lock-in'],
  summary: 'Open-ended funds are open for buying and selling every working day and never end. Close-ended funds take money once and pay out on a fixed date; in between you can only sell on the stock exchange, often below value. The book compares a policy you cannot leave without a penalty with a fund you can leave any time.',
  rules: [
    'Use open-ended funds for almost everything; accept a locked exit only for a clear reason (PF, PPF, ELSS).',
    'FMPs (close-ended debt funds) lost favour after some chased returns with weaker bonds and missed their payout dates.',
    'Target maturity funds are open-ended index funds of government, PSU and state bonds that mature on a stated date. They have low interest-rate and manager risk and suit a goal on a known date.',
    'A drawback of target maturity funds: the expected yield is not published to ordinary investors, so ask your adviser or fund house.',
    'Be wary of new fund offers: a fund at ₹10 is not cheaper than one at ₹500.'
  ],
  ok: [
    'You use open-ended funds by default.'
  ],
  dated: ['Debt funds and target maturity funds lost their lower long-term tax and indexation for investments made from 1 April 2023.'] },

{ id: 'direct-vs-regular', ch: 5, title: 'Direct plan or regular plan?', go: 'investments',
  tags: ['direct','direct plan','regular','regular plan','commission','trail commission','distributor','agent','switch to direct','direct vs regular','ria','registered investment adviser','advisor fee'],
  summary: 'Every scheme has two versions with the same portfolio: a regular plan sold through an agent, bank or platform, and a direct plan bought straight from the fund house. The direct plan costs less by the agent\'s ongoing commission, roughly 0.25 to 1 percentage point a year.',
  rules: [
    'A 1-point yearly cost gap is large over time: ₹5 lakh at 7% vs 8% for 30 years ends near ₹38 lakh vs ₹50 lakh.',
    'Always go direct if you only hold a broad index fund, or if your bank or agent gives no real service.',
    'A good distributor who builds and maintains your portfolio, handles paperwork, nominations and tax statements can be worth the regular plan\'s extra cost.',
    'Another route is a SEBI-registered investment adviser (RIA): pay a flat yearly fee and hold direct plans.',
    'Buying direct fund by fund from each fund house is clumsy; use one platform that offers all fund houses (MF Utility is the industry\'s own).'
  ],
  ok: [
    'You know the direct plan saves the trail commission inside the expense ratio.'
  ] },

{ id: 'growth-vs-idcw', ch: 5, title: 'Growth or IDCW (the old dividend option)?', go: 'investments',
  tags: ['growth option','growth plan','idcw','dividend option','dividend plan','dividend reinvestment','payout','monthly dividend','regular income from mutual fund'],
  summary: 'In the growth option gains stay in the fund and the NAV rises. In IDCW (income distribution cum capital withdrawal, called "dividend" until 2021), the fund pays out part of the gains from time to time. The NAV drops by what is paid, and the payout can come from your own capital. The name changed after some sellers promised "1% a month" dividends.',
  rules: [
    'Pick the growth option.',
    'IDCW payouts are added to your income and taxed at your slab rate, which is usually worse than tax on gains.',
    'Need a regular income? Use growth plus an SWP (systematic withdrawal plan) instead of IDCW.',
    'IDCW makes sense only if you pay income tax at the lowest rate.'
  ],
  ok: [
    'You hold growth options, and use an SWP rather than IDCW for income.'
  ] },

{ id: 'sip-route', ch: 5, title: 'SIP: a route into a fund, not a product', go: 'moneyout',
  tags: ['sip','sips','systematic investment plan','monthly investment','rupee cost averaging','start sip','stop sip','pause sip','step up sip','top up sip','sip date','should i stop my sip'],
  summary: 'An SIP moves a fixed amount from your bank into a chosen fund every month, like a recurring deposit into any fund. Saying "I invest in SIPs" is like saying "I eat atta": the SIP is the route, the fund is the destination. A fixed amount buys more units when prices are low and fewer when they are high, and it takes the "is this a good time?" decision away.',
  rules: [
    'Do not put a large lump sum into equity on one day; use an SIP, or an STP for money you already have.',
    'Set the SIP date early in the month, from your Invest-it account, so the money is invested before it can be spent.',
    'A simple monthly SIP is enough; daily or weekly SIPs make no real difference over decades.',
    'Flexible SIPs suit irregular incomes, and some funds let you skip a month in an emergency.',
    'Step-up (top-up) SIPs raise the amount each year with your salary, but are often rigid. Starting a new, larger SIP does the same job.',
    'Keep SIPs going when markets fall: that is when they buy the most units.'
  ],
  ok: [
    'You use SIPs to match your investing to your saving rhythm.'
  ] },

{ id: 'stp-lump-sum', ch: 5, title: 'Have a lump sum? Use an STP', go: 'investments',
  tags: ['stp','systematic transfer plan','lump sum','lumpsum','bonus','inheritance','windfall','sale proceeds','invest 10 lakh','invest a large amount','market at all time high','lifetime high','market is high','how do i invest it','invest my bonus'],
  summary: 'People often throw a big sum at the market when it hits a record high, then sell in panic when it drops. A systematic transfer plan (STP) parks the lump sum in a liquid fund and moves a fixed amount into the chosen equity fund every month. In the book\'s example, ₹7 lakh put in at once just before the March 2020 crash would have dropped to about ₹5 lakh in two months. The same money spread over 12 months ended the year near ₹8.3 lakh.',
  rules: [
    'Park the lump sum in a liquid fund (growth, direct, no exit load) of the same fund house as the equity fund, then set a monthly transfer. Switches work only within one fund house.',
    'Spread it over 6 to 12 months.',
    'A liquid fund beats a savings account for this: the money is out of reach of impulse spending and lending.',
    'An STP can run the other way too: as a goal nears, move money from equity to a liquid or money-market fund.',
    'Each switch is a sale for tax purposes.',
    'Keep it simple: skip trigger-based STPs until you are experienced.'
  ],
  ok: [
    'You use an STP to turn a lump sum into an SIP.'
  ] },

{ id: 'exit-swp', ch: 5, title: 'Taking money out: redemption and SWP', go: 'retirement',
  tags: ['swp','systematic withdrawal plan','withdraw','withdrawal','redeem','redemption','monthly income in retirement','pension from mutual funds','income after retirement','exit load','how long to get money','demat or statement','cas','consolidated account statement'],
  summary: 'Money from a liquid fund usually reaches your bank in a day, and from other funds in 3 to 4 working days. You can redeem a rupee amount or a number of units. An SWP pays you a set amount every month by selling units, which many retired people use as a pay cheque.',
  rules: [
    'In an SWP keep the withdrawal rate below the fund\'s growth, or the units will run out.',
    'Do not rely on an SWP as your only income in retirement unless you understand market falls and withdrawal rates. Get advice.',
    'Most equity funds charge about 1% to exit within a year: start an SWP or redemption only after that.',
    'Hold units as an account statement with the fund house (not demat) unless you need ETFs. It is cheaper and supports SIP, STP and SWP.',
    'Get your consolidated account statement (CAS) from CAMS or KFintech to see all funds in one place.'
  ],
  ok: [
    'You know a sensible SWP usually beats an income-distribution option.'
  ] },

{ id: 'mf-costs', ch: 6, title: 'What a mutual fund costs: entry, exit and the expense ratio', go: 'investments',
  tags: ['cost','costs','expense ratio','ter','fees','charges','exit load','entry load','stamp duty','how much does a mutual fund charge','expensive fund','cheap fund','fund fees'],
  summary: 'Since 2009 Indian funds have had no entry load: your whole investment goes to work, apart from a 0.005% stamp duty. Leaving early may cost an exit load, usually 1% within a year for equity funds; liquid, overnight and ultra-short funds usually have none. The main cost is the yearly expense ratio, taken out of the NAV every day, which covers management, running costs, the agent\'s trail commission and the fund house\'s profit.',
  rules: [
    'Compare: an endowment policy can take 35-42% of the first year\'s premium; a fund takes 0.005% to enter.',
    'SEBI caps expense ratios on a sliding scale: the bigger the fund, the lower the cap. Equity starts at 2.25% on the first ₹500 crore and falls to 1.05% above ₹50,000 crore; debt caps are 0.25 points lower.',
    'If a very large fund still charges near the cap, look for a cheaper one with similar risk and return.',
    'Index funds and ETFs may charge at most 1%, but good ones charge far less, some under 0.1%.',
    'An active fund must earn its extra cost: it should beat its benchmark clearly, or use an index fund.',
    'Bank and platform transaction fees are separate from the NAV: watch for them.'
  ],
  ok: [
    'You know there is no entry cost beyond stamp duty.',
    'You know equity funds cost more than debt funds, and index funds cost very little.'
  ],
  dated: ['Expense ratio caps are from the 2019 SEBI rules as described in 2023; SEBI has kept reviewing costs and commissions, so check the current limits.'] },

{ id: 'nav-explained', ch: 6, title: 'NAV: the price of a unit, and why ₹10 is not cheaper', go: 'investments',
  tags: ['nav','net asset value','unit price','cheap nav','low nav','nav 10','new fund cheaper','cut off time','cut-off','which day nav'],
  summary: 'NAV is the fund\'s total assets, after costs, divided by the number of units. It is the price you buy and sell at. It is published every day, so losses cannot be hidden. A fund with a ₹10 NAV is not cheaper than one at ₹450: if both hold the same shares, both gain the same 10% in a 10% rally.',
  rules: [
    'Returns calculated from NAV are already after costs.',
    'Buy orders with money reaching the fund before 3 pm get that day\'s NAV (liquid and overnight funds have earlier cut-offs).',
    'For long-term investors a day\'s difference in NAV does not matter; SIPs remove the worry.',
    'Distrust anyone who says a new fund\'s ₹10 NAV is a bargain.'
  ],
  ok: [
    'You know a NAV of 10 is not cheaper than a NAV of 250.'
  ] },

{ id: 'returns-benchmarks', ch: 6, title: 'Reading returns: CAGR, trailing, rolling and the benchmark', go: 'growth',
  tags: ['return','returns','cagr','annual return','trailing returns','rolling returns','point to point','benchmark','tri','total return index','is my fund doing well','fund performance','underperforming','beat the index','category average'],
  summary: 'A "₹1 lakh becomes ₹5 lakh" story hides how many years it took; always use the yearly compounded rate (CAGR). Over 20 years, 5× is only about 8.4% a year. A return means little alone: compare it with the fund\'s benchmark and its category average.',
  rules: [
    'Trailing returns (1, 3, 5, 10 years to today) show consistency but hide the swings in between.',
    'Rolling returns show the best and worst results for someone who invested on any day and held for a set period.',
    'Since 2018 benchmarks must be total return indices (TRI), which include dividends, and since 2022 SEBI sets the benchmark for each category.',
    'A simple check: compare the fund with the Sensex or Nifty 50, its category benchmark, and its category average.',
    'Example from the book: a large-cap fund returned 19% a year over 3 years while its benchmark gave 26%, at a 2.5% cost. An index fund would have done better.'
  ],
  ok: [
    'You use benchmarks to judge returns.'
  ] },

{ id: 'kinds-of-risk', ch: 7, title: 'The many faces of risk', go: 'mix',
  tags: ['risk','risks','inflation','market risk','interest rate risk','credit risk','liquidity risk','reinvestment risk','volatility','is it risky','safe investment','guaranteed return','market crash','should i sell','market fall','markets are high','sell equity'],
  summary: 'There is no high return without higher risk, and anyone promising both is lying. Risk is more than prices swinging: inflation eating returns, the market falling, interest-rate moves, borrowers defaulting, being unable to sell, and fraud.',
  rules: [
    'Inflation: a return below inflation after tax loses buying power. FDs often do this; PF and PPF are the exceptions that have stayed ahead.',
    'Market risk cannot be diversified away. Meet it with an emergency fund and a mix of equity and debt, and do not sell equity in a crash.',
    'Interest-rate risk: when rates rise, bond prices fall, and longer bonds fall more. Match the fund\'s maturity to when you need the money.',
    'Credit risk: lower-rated bonds pay more because they may not pay back. Keep it out of short-term money.',
    'Liquidity risk is small in open-ended funds (the fund must buy back), larger in ETFs.',
    'Reinvestment: before selling a winning asset ask "where will I put the money?" Sell only for a need or to rebalance.',
    'Fraud risk is the one funds remove, thanks to the trust structure.'
  ],
  ok: [
    'You know debt funds are not risk-free, and longer-term debt funds carry more risk.',
    'You know a small-cap fund is much riskier than a large-cap fund.',
    'You know a Sensex or Nifty 50 index fund is one of the least risky ways to build long-term wealth.'
  ] },

{ id: 'risk-ratios', ch: 7, title: 'Risk numbers on a fund page: standard deviation, beta, Sharpe, Sortino, alpha', go: 'mix',
  tags: ['standard deviation','beta','sharpe','sharpe ratio','sortino','sortino ratio','alpha','risk adjusted','risk-adjusted return','volatility number','risk ratios'],
  summary: 'Two funds can reach the same return by very different roads. These ratios, published by fund houses and data sites, show how much risk was taken for the return. You never need to calculate them, only compare them between funds in the same category.',
  rules: [
    'Standard deviation: how widely returns swing. Lower is calmer.',
    'Beta: how much the fund moves when its benchmark moves 1%. Below 1 is calmer than the market; exactly 1 means you are paying for an index.',
    'Sharpe ratio: extra return over a risk-free rate per unit of swing. Higher is better.',
    'Sortino ratio: like Sharpe but counts only falls. Higher is better.',
    'Alpha: return above the benchmark for the risk taken, a sign of manager skill. Higher is better.',
    'Shortcut: low standard deviation, low beta, high alpha, high Sharpe, high Sortino.',
    'Never compare these across categories: a small-cap fund will always look riskier than a large-cap fund.'
  ],
  ok: [] },

{ id: 'risk-o-meter', ch: 7, title: 'The Risk-o-Meter, and matching risk to when you need the money', go: 'goals',
  tags: ['riskometer','risk-o-meter','risk o meter','risk level','risk grade','very high risk','low risk','moderate risk','amtek','franklin templeton','debt fund crisis','how risky is my fund'],
  summary: 'Every fund shows a SEBI Risk-o-Meter. Since January 2021 it has six levels from low to very high, plus level 7 for overseas funds. It is based on the actual portfolio, checked every month, and fund houses must report how often it changed in the year. Debt-fund troubles in 2015 (Amtek Auto) and 2020 (Franklin Templeton) showed why it is needed.',
  rules: [
    'All equity funds read high or very high; the meter matters most for debt funds.',
    'For debt money pick low or low-to-moderate (levels 1-2), and check the reading about four times a year.',
    'Prefer debt funds whose reading did not change over the year.',
    'Money needed within 3 years: low or low-to-moderate.',
    'Money needed in 3 to 7 years: low-to-moderate or moderate.',
    'Money needed after 7 years: moderately high to very high is acceptable.',
    'If a fund returns far more than others in its category, look hard at its risk.'
  ],
  ok: [
    'You use the Risk-o-Meter to judge debt funds over time.'
  ] },

{ id: 'mf-tax', ch: 8, title: 'How mutual funds are taxed (as of 2023)', go: 'investments',
  tags: ['tax','taxes','taxed','how are mutual funds taxed','capital gains','ltcg','stcg','short term capital gain','long term capital gain','tax on mutual funds','tax on debt funds','tax on equity funds','indexation','80c','elss tax','tax on dividend','tax on gold','reit','section 54','54ec','tax harvesting'],
  summary: 'Income from an asset (interest, rent, dividend) is different from profit (capital gain), and they are taxed differently. Income is usually added to your salary and taxed at your slab rate. Profits are taxed by asset type and holding period. The book stresses one lasting point: pay your taxes, using legal routes to lower them, and never take property deals in cash.',
  rules: [
    'Choose the growth option and use an SWP for income: gains are usually taxed less than IDCW payouts at the slab rate.',
    'Equity funds become long-term after one year.',
    'From April 2023, gains on new debt-fund investments are taxed like FD interest, at your slab rate.',
    'PF and PPF are tax-free going in, while growing and coming out: a strong core for long-term debt.',
    'Section 54EC bonds (5-year lock-in) can make long-term property gains tax-free.',
    'Moving money between funds, even to rebalance, is a sale and can trigger tax. Steer new money instead when you can.',
    'Tax rules change most budgets: check the Income Tax Department site or a CA before acting.'
  ],
  ok: [
    'You know income from an asset is not the same as profit.',
    'You know an SWP is more tax-efficient than an income-distribution option.'
  ],
  dated: ['The book\'s rates are from 2023 (equity: 15% short-term, 10% long-term above ₹1 lakh). The July 2024 budget changed them to 20% short-term and 12.5% long-term above ₹1.25 lakh, removed indexation for most assets, and changed the rules for gold and some other funds. Do not quote the book\'s rates as current; they may have changed again since.'] },

{ id: 'reduce-choice-by-box', ch: 9, title: 'Fund categories for each box: Almost There, In Some Time, Far Away', go: 'goals',
  tags: ['which fund for my goal','goal','goals','short term goal','medium term goal','long term goal','down payment','child education','house in 5 years','money in 2 years','money in 3 years','almost there','in some time','far away','shortlist'],
  summary: 'Pick funds by how far away the money need is, not by return. The book cuts 37 categories to about 12, using the three investing boxes from Let\'s Talk Money.',
  rules: [
    'Almost There (within 3 years): bank FD with a large commercial bank, or liquid funds (up to about 3 months), money-market funds (up to about 2 years) and banking and PSU funds (2-3 years). Never equity or gold.',
    'Keep it simple: redeem a liquid fund about a week before you need the money, and a money-market fund about a month before.',
    'In Some Time (3-7 years): banking and PSU funds, adding a conservative hybrid fund as the goal moves beyond 5 years. Target maturity funds can fit a goal with a fixed date.',
    'Far Away (7+ years): a Sensex or Nifty 50 index fund, large-and-mid-cap, multi-cap, mid-cap, small-cap, ELSS (if you need 80C) and, for large portfolios, overseas funds. PF and PPF form the long-term debt core.',
    'Overestimate what a goal will cost and underestimate how far away it is.',
    'Perfect is the enemy of good: a sensible shortlist beats waiting for the perfect one.'
  ],
  ok: [
    'You use liquid, money-market and banking and PSU funds for short-term needs.',
    'You use banking and PSU and conservative hybrid funds for medium-term needs.',
    'You use mostly equity funds, led by an index fund, for long-term needs.'
  ] },

{ id: 'choose-active-equity-fund', ch: 10, title: 'How to choose an active equity fund', go: 'investments',
  tags: ['choose a fund','choosing a fund','select a fund','fund selection','best fund','top fund','star rating','value research','morningstar','crisil ranking','quartile','consistency','which scheme','compare funds','fund compare'],
  summary: 'The book gives a process, not a list of names. Start from the ratings of Value Research, Morningstar or CRISIL. Then keep funds that stay in the top half of their category over many time periods, and pick between them on risk and cost.',
  rules: [
    'Step 1: choose the category you need.',
    'Step 2: list the 4 and 5-star (or rank 1-2) funds across the rating firms; that gives about 10-12.',
    'Step 3: check returns over 20, 15, 10, 5 and 3 years. Keep funds in the top two quartiles in at least 3 of the 5 periods.',
    'Step 4: compare risk numbers within the shortlist: low standard deviation and beta, high alpha, Sharpe and Sortino, plus the rating firm\'s risk grade.',
    'Step 5: compare expense ratios; a fund house charging much less shows good intent.',
    'Step 6: check the shortlist appears in other rankings, and check the last year for a manager change or a bad patch.',
    'Do not choose on 1 or 3-year returns: last year\'s winner is often next year\'s loser.',
    'One bad year is not a reason to drop a fund with a 10-year record.',
    'A newer fund house that is doing well can be a second fund in a category, only for investors who have lived through one market fall.'
  ],
  ok: [
    'You value consistency: a fund that stays in the top quartile most of the time.',
    'Your chosen fund also does well on risk and cost compared with the others.'
  ] },

{ id: 'choose-debt-fund', ch: 10, title: 'How to choose a debt fund', go: 'investments',
  tags: ['choose debt fund','which debt fund','which liquid fund','which money market fund','select debt fund','debt fund selection','safe debt fund'],
  summary: 'Among good debt funds returns differ by only a few hundredths of a percent, so do not choose on return. Look for steady top-half performance over every period, a low Risk-o-Meter reading that did not change during the year, honest disclosure, and a sensible cost.',
  rules: [
    'Check returns over long and short periods (up to 6 months) and keep funds in the top two quartiles throughout.',
    'Check the Risk-o-Meter today and the record of how often it changed in the past year (on AMFI or the fund house site).',
    'Reject a fund house that does not publish its Risk-o-Meter changes.',
    'Cost matters more in debt, where returns are thin, but the cheapest is not automatically best.',
    'Debt portfolios change faster than equity ones: review them at least yearly.'
  ],
  ok: [
    'You check the Risk-o-Meter for every debt scheme.'
  ] },

{ id: 'choose-index-fund', ch: 11, title: 'How to choose an index fund', go: 'investments',
  tags: ['which index fund','choose index fund','best index fund','nifty 50 index fund','sensex index fund','tracking error','index fund selection','passive investing','fill it shut it forget it'],
  summary: 'Index funds suit you if you do not want to pick and watch active funds or carry fund-manager risk. You get the market\'s return, no more. Choosing one is still a process.',
  rules: [
    'Step 1: choose an index fund, not an ETF.',
    'Step 2: stick to the Sensex or Nifty 50 (the benchmark should be their total return index).',
    'Step 3: drop small funds; prefer at least ₹500 crore in assets, and raise the bar as the market grows.',
    'Step 4: compare expense ratios.',
    'Step 5: compare tracking error (how far the fund strays from its index; AMFI publishes it). Prefer 0.1% or less.',
    'Choose carefully once: switching later is a sale that can trigger capital gains tax.'
  ],
  ok: [
    'You know Sensex or Nifty 50 index funds are a great long-term equity choice.',
    'Your index fund is low on both cost and tracking error.'
  ] },

{ id: 'mf-asset-allocation', ch: 12, title: 'Asset allocation: the one thing you control', go: 'mix',
  tags: ['asset allocation','equity debt split','how much equity','how much in equity','100 minus age','equity percentage','rebalance','rebalancing','book profit','when to book profit','good time to invest','time the market','bonus how to invest','portfolio return'],
  summary: 'The split between equity and debt decides most of your outcome. Debt is the life jacket you never take off. The book offers "100 minus your age" as a rough guide, and a second way based on how far away each goal is.',
  rules: [
    'Within 3 years: all debt. 3-7 years: from about 10% equity near 3 years up to about 50% near 7 years.',
    'Beyond 7 years: 50% equity rising to 100%. More than 10 years away: all equity is fine.',
    'Know your whole portfolio\'s CAGR. It is the answer to anyone boasting about a hot fund.',
    'Rebalance when your life changes (moving towards living off your investments means more debt), or when markets push you off your chosen mix.',
    'If the mix is only a little off, steer new money to the side that is short instead of selling, to avoid tax.',
    'There is no "good time" for a category: every year has a different winner, so hold all your chosen categories all the time.',
    'Put new money (a bonus) into your existing funds in your chosen proportions; do not buy new schemes.'
  ],
  ok: [
    'You have made an overall asset allocation and you stay with your portfolio.',
    'You rebalance when your allocation or your life changes.'
  ] },

{ id: 'model-portfolios', ch: 12, title: 'Five model portfolios, from first-timer to experienced', go: 'mix',
  tags: ['model portfolio','sample portfolio','portfolio','how many funds','how many schemes','too many funds','five funds','beginner portfolio','first mutual fund','starter portfolio','aggressive portfolio','level 1','level 5'],
  summary: 'The book builds five levels, from the shallow end of the pool to the deep end. Each keeps PF and PPF as the long-term debt life jacket. They are starting points to adapt, not prescriptions.',
  rules: [
    'Level 1 (new to funds): one Sensex or Nifty 50 index fund + PF + PPF + FDs for anything within 5 years.',
    'Level 2: as level 1, but money-market funds (up to 2 years) and banking and PSU funds (2-7 years) replace some FDs; the emergency fund stays in an FD.',
    'Level 3: equity = 50% index fund + 25% aggressive hybrid + 25% large-and-mid-cap; liquid funds for money needed within 6 months.',
    'Level 4: equity = 50% index + 25% mid-cap + 25% small-cap, or 40% index + 60% in two multi-cap funds, or 25% each in index, large-and-mid, mid and small.',
    'Level 5 (large portfolios, about ₹1 crore or more in funds): add overseas funds, starting at 10% of equity.',
    'People without PF should set aside about 12% of their average monthly income for retirement themselves.',
    'Keep it to 1 scheme at level 1 and no more than 6-10 at level 5. Twenty-five schemes is just an expensive index.'
  ],
  ok: [] },

{ id: 'how-to-buy-funds', ch: 13, title: 'How to buy: KYC, platforms, distributors and advisers', go: 'investments',
  tags: ['how to buy mutual funds','kyc','pan','aadhaar','platform','app','mf utility','mfu','distributor','mfd','advisor','adviser','ria','diy','do it yourself','bank mutual fund','where to buy mutual funds','start investing'],
  summary: 'You need a bank account, PAN, Aadhaar and a completed KYC (know your customer) check, done once for all fund houses. Then choose a route: do it yourself in direct plans, use a distributor (regular plans), or pay a SEBI-registered adviser a fee and hold direct plans.',
  rules: [
    'Link your Invest-it account to one platform that offers all fund houses and SIP, STP and SWP.',
    'Be careful with ready-made app baskets: check every fund in them.',
    'Avoid buying through a bank branch: you get regular plans, little service and usually too many schemes.',
    'Do it yourself only if you will also do the upkeep: yearly reviews, rebalancing, nominations and tax statements.',
    'Choose a distributor or adviser as you would a dentist: by recommendation, and someone who respects your lifestyle choices.',
    'Prefer a flat fee to a percentage of assets when paying an adviser.',
    'Do not take an adviser\'s portfolio and run off to buy it direct: active portfolios need ongoing review.',
    'Start small, build confidence, and beware of both inaction and overconfidence.'
  ],
  ok: [
    'Your KYC is done, your Invest-it account is linked to a platform, and you have chosen your route.'
  ] },

{ id: 'funds-in-money-box', ch: 14, title: 'Which kind of fund goes in each money-box cell', go: 'checkup',
  tags: ['money box','cell','cells','emergency fund in mutual fund','emergency fund where','liquid fund for emergency','medical corpus','no health insurance','cannot get health cover','retirement corpus','how much for retirement','gold allocation','reit','real estate','will','nomination','fund per goal'],
  summary: 'Mutual funds can fill almost every cell of the money box except health cover, life cover and your home. Pick categories per cell, use growth options and direct plans, and keep no more than two schemes per purpose.',
  rules: [
    'Cash flow: once you are used to it, your Invest-it "account" can be a low-risk liquid fund whose Risk-o-Meter does not change.',
    'Emergency fund: 6 months of costs (no dependants) up to 2 years (more dependants, in your 50s). Keep 3-6 months in a big-bank FD and the rest in money-market and banking and PSU funds.',
    'No health cover possible (age or illness)? Build a ₹15-25 lakh medical corpus in a conservative hybrid fund.',
    'No life cover possible? Build your "work-optional" corpus as fast as you can.',
    'Retirement: 18× (spend it all by 100) to 35× (leave it all) your yearly spending at 60, 26× in the middle. Or 3× income by 40, 6× by 50, 8× by 60. EPF and PPF are the core; the equity mix gets safer as retirement nears.',
    'Gold: no more than 10%, through gold funds or gold bonds.',
    'Real estate: the home you live in; REITs only later.',
    'Estate: nominations on every account and fund, a will, and heirs who know where the papers are.',
    'Review once a year; a lot of churn means something is wrong.'
  ],
  ok: [
    'Each cell holds no more than two schemes for each purpose, and each product competes for its place.'
  ],
  dated: ['New sovereign gold bond issues were stopped in 2024; existing bonds still trade.'] },

{ id: 'mf-stories', ch: 15, chl: 'Appendix', title: 'Four families: how the advice changes with life', go: '',
  tags: ['freelancer','gig worker','irregular income','self employed','business owner','first job','first salary','single','divorced','no kids','retired with pension','old age','leave money to niece','inheritance','story','example'],
  summary: 'The book ends with four short cases showing that one size never fits all.',
  rules: [
    'Irregular income (a 28-year-old freelancer): add a fourth, business account to the three-account system. Keep 3 months of personal and business costs in a liquid fund and a 2-year emergency fund, then invest. Hire a good tax planner.',
    'Well-pensioned 75-year-old leaving money to a young niece: his age does not mean he must avoid equity. Keep a generous medical buffer (about ₹1 crore) in a conservative hybrid fund and the rest in index, mid and small-cap funds. Name her as nominee, write a will and tell her.',
    'Busy 35-year-old business owner with no time: choose to get help, find a distributor or adviser by recommendation, and pay a flat fee with direct plans if using an adviser.',
    'First job at 25: set up the three accounts, watch spending for 6 months, build 6 months in a money-market fund, then split savings across short, medium and long-term buckets.'
  ],
  ok: [] },

{ id: 'mf-jargon', ch: 15, chl: 'Appendix', title: 'Mutual fund words in plain English', go: '',
  tags: ['jargon','glossary','mutual fund words','aum','amc','duration','average maturity','macaulay','yield','load','lock-in','r&t agent','cams','kfintech','g-sec','gsec','money market','spot market','futures','options','trust','sponsor','quartile','real return'],
  summary: 'Short meanings of words you will meet on fund pages.',
  rules: [
    'AMC: the asset management company that runs the fund. AUM: how much money it manages.',
    'NAV: price of one unit, after costs. Expense ratio: yearly cost as a % of your money.',
    'Load: a commission taken out of your money on entry or exit; India has had no entry load since 2009.',
    'Duration: how much a bond fund\'s price moves for a 1% change in interest rates. A duration of 2 means about a 2% move the other way.',
    'Average maturity: the weighted average time until a fund\'s bonds pay back.',
    'Credit risk: the chance a borrower does not pay; zero for the Indian government.',
    'G-secs: Government of India bonds; no credit risk but they do carry interest-rate risk.',
    'Tracking error: how far an index fund strays from its index.',
    'Quartile: one quarter of a ranked list; a top-quartile fund is in the best 25% of its category.',
    'Real return: return after inflation.',
    'Registrar (CAMS, KFintech): keeps the records of your units, bank details and nominees.',
    'Trust: the body that holds investors\' money so that no one can run off with it.'
  ],
  ok: [] }

  ]
});
