/* Made-up statements for the imports area (I1-A, I2-B). Every name, number and account here is invented; nothing is a real
   person, company, bank or fund. Run: node desktop/fixtures/make-madeup.js — writes the files next to this script.
   PDFs are written by a tiny text-only PDF writer (Helvetica, one text line per row) so no library is needed. The locked bank
   statement uses the standard 128-bit RC4 password lock; its made-up password is "asha1985" (used by import-smoke). */
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const OUT = __dirname;

/* ---- a tiny PDF writer ---- */
const PAD = Buffer.from('28BF4E5E4E758A4164004E56FFFA01082E2E00B6D0683E802F0CA9FE6453697A', 'hex');
function rc4(key, data) {
  const s = [...Array(256).keys()]; let j = 0;
  for (let i = 0; i < 256; i++) { j = (j + s[i] + key[i % key.length]) & 255; [s[i], s[j]] = [s[j], s[i]] }
  const out = Buffer.alloc(data.length); let i = 0; j = 0;
  for (let k = 0; k < data.length; k++) { i = (i + 1) & 255; j = (j + s[i]) & 255; [s[i], s[j]] = [s[j], s[i]]; out[k] = data[k] ^ s[(s[i] + s[j]) & 255] }
  return out;
}
const md5 = b => crypto.createHash('md5').update(b).digest();
const padPw = pw => Buffer.concat([Buffer.from(pw, 'latin1'), PAD]).subarray(0, 32);
function lockKeys(user, owner, id) {
  let h = md5(padPw(owner || user)); for (let i = 0; i < 50; i++) h = md5(h);
  let O = rc4(h, padPw(user)); for (let i = 1; i <= 19; i++) O = rc4(h.map(b => b ^ i), O);
  const P = Buffer.alloc(4); P.writeInt32LE(-4);
  let k = md5(Buffer.concat([padPw(user), O, P, id])); for (let i = 0; i < 50; i++) k = md5(k.subarray(0, 16)); k = k.subarray(0, 16);
  let U = rc4(k, md5(Buffer.concat([PAD, id]))); for (let i = 1; i <= 19; i++) U = rc4(k.map(b => b ^ i), U);
  return { O, U: Buffer.concat([U, Buffer.alloc(16)]), key: k };
}
const pdfStr = s => '(' + String(s).replace(/[\\()]/g, c => '\\' + c) + ')';
/* pages: [[{x, y, t, b}]] — x/y in points from the top-left of an A4 page; b = bold */
function makePdf(pages, pw) {
  const objs = []; const add = s => { objs.push(s); return objs.length };
  const id = crypto.createHash('md5').update(JSON.stringify(pages)).digest();
  const lk = pw ? lockKeys(pw, pw + '-owner', id) : null;
  const enc = (n, buf) => lk ? rc4(md5(Buffer.concat([lk.key, Buffer.from([n & 255, (n >> 8) & 255, (n >> 16) & 255, 0, 0])])).subarray(0, 16), buf) : buf;
  const cat = add(null), pagesN = add(null), f1 = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>'), f2 = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
  const kids = [];
  for (const items of pages) {
    const body = items.map(i => `BT /${i.b ? 'F2' : 'F1'} ${i.s || 9} Tf ${i.x} ${842 - i.y} Td ${pdfStr(i.t)} Tj ET`).join('\n');
    const cn = objs.length + 1, data = enc(cn, Buffer.from(body, 'latin1'));
    add({ stream: data }); const pn = add(`<< /Type /Page /Parent ${pagesN} 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 ${f1} 0 R /F2 ${f2} 0 R >> >> /Contents ${cn} 0 R >>`); kids.push(pn);
  }
  objs[cat - 1] = `<< /Type /Catalog /Pages ${pagesN} 0 R >>`;
  objs[pagesN - 1] = `<< /Type /Pages /Kids [${kids.map(k => k + ' 0 R').join(' ')}] /Count ${kids.length} >>`;
  let encN = 0; if (lk) encN = add(`<< /Filter /Standard /V 2 /R 3 /Length 128 /O <${lk.O.toString('hex')}> /U <${lk.U.toString('hex')}> /P -4 >>`);
  const parts = [Buffer.from('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n', 'latin1')], offs = []; let len = parts[0].length;
  objs.forEach((o, i) => {
    offs.push(len); let b;
    if (o && o.stream) b = Buffer.concat([Buffer.from(`${i + 1} 0 obj\n<< /Length ${o.stream.length} >>\nstream\n`, 'latin1'), o.stream, Buffer.from('\nendstream\nendobj\n', 'latin1')]);
    else b = Buffer.from(`${i + 1} 0 obj\n${o}\nendobj\n`, 'latin1');
    parts.push(b); len += b.length;
  });
  const xref = `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + offs.map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('');
  parts.push(Buffer.from(xref + `trailer\n<< /Size ${objs.length + 1} /Root ${cat} 0 R${encN ? ` /Encrypt ${encN} 0 R` : ''} /ID [<${id.toString('hex')}><${id.toString('hex')}>] >>\nstartxref\n${len}\n%%EOF\n`, 'latin1'));
  return Buffer.concat(parts);
}
/* rows of cells at column x positions, flowing onto new pages */
function layout(blocks) {
  const pages = [[]]; let y = 50;
  const line = (cells, o = {}) => { if (y > 800) { pages.push([]); y = 50 } for (const [x, t] of cells) if (t !== '' && t != null) pages.at(-1).push({ x, y, t: String(t), b: o.b, s: o.s }); y += o.gap || 13 };
  for (const b of blocks) b(line);
  return pages;
}
const inr = n => { const neg = n < 0, s = Math.abs(n).toFixed(2), [a, d] = s.split('.'); const l3 = a.slice(-3), rest = a.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ','); return (neg ? '-' : '') + (rest ? rest + ',' : '') + l3 + '.' + d };
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const dmy = (y, m, d) => `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}/${y}`;
const dMy = (y, m, d) => `${String(d).padStart(2, '0')}-${MON[m - 1]}-${y}`;

/* ---- 1. EPF passbook: UAN ending 4321, two member IDs (the first job's balance moved to the current one in Jun 2019) ---- */
function epf() {
  const W = [40, 100, 168, 330, 390, 440, 495, 545];
  const ints = [['2015', 4300], ['2016', 6900], ['2017', 8600], ['2018', 10200], ['2019', 11100], ['2020', 12800], ['2021', 15300], ['2022', 19400], ['2023', 25100], ['2024', 49900], ['2025', 61800], ['2026', 74600]];
  // the interest is split between your share and the employer's in the made-up ratio 17:13 (₹1.7 L and ₹1.3 L of ₹3 L)
  const split = a => { const y = Math.round(a * 17 / 30); return [y, a - y] };
  const months = []; for (let m = 4; m <= 11; m++) months.push(m);
  return layout([
    L => L([[40, "Employees' Provident Fund Organisation"]], { b: 1, s: 13, gap: 18 }),
    L => L([[40, 'Member Passbook (made-up example for testing)']], { b: 1, s: 11, gap: 16 }),
    L => L([[40, 'UAN: 100100004321'], [300, 'Member Name: ASHA RAO']]),
    L => L([[40, 'Passbook generated on 05/12/2026'], [300, 'All amounts in Rs.']], { gap: 20 }),
    // the first job
    L => L([[40, 'Member ID: MHBAN00000000000042'], [300, 'Establishment: EXAMPLE SERVICES (made up)']], { b: 1 }),
    L => L([[40, 'Date of Joining: 01/07/2014'], [300, 'Date of Exit: 31/03/2019']]),
    L => L([[40, 'Particulars'], [W[5], 'Employee Share'], [W[6], 'Employer Share'], [W[7], 'Pension']], { b: 1 }),
    L => L([[40, 'Closing Balance as on 31/03/2019'], [W[5], inr(214000)], [W[6], inr(171000)], [W[7], inr(0)]]),
    L => L([[40, 'Transfer Out to Member ID MHBAN00000000000187 on 15/06/2019'], [W[5], inr(214000)], [W[6], inr(171000)], [W[7], inr(0)]]),
    L => L([[40, 'Closing Balance as on 30/11/2026'], [W[5], inr(0)], [W[6], inr(0)], [W[7], inr(0)]], { gap: 22 }),
    // the current job
    L => L([[40, 'Member ID: MHBAN00000000000187'], [300, 'Establishment: EXAMPLE TECHNOLOGIES (made up)']], { b: 1 }),
    L => L([[40, 'Date of Joining: 01/04/2019']]),
    L => L([[W[0], 'Wage Month'], [W[1], 'Date'], [W[2], 'Particulars'], [W[3], 'EPF Wages'], [W[4], 'EPS Wages'], [W[5], 'Employee Share'], [W[6], 'Employer Share'], [W[7], 'Pension']], { b: 1 }),
    L => L([[W[0], ''], [W[1], '01/04/2026'], [W[2], 'Opening Balance'], [W[5], inr(601664)], [W[6], inr(478328)], [W[7], inr(0)]]),
    ...months.map(m => L => L([[W[0], `${MON[m - 2]}-2026`], [W[1], dmy(2026, m, 15)], [W[2], `Cont. For Due-Month ${String(m).padStart(2, '0')}2026`], [W[3], inr(71183)], [W[4], inr(25000)], [W[5], inr(8542)], [W[6], inr(6459)], [W[7], inr(2083)]])),
    L => L([[W[0], ''], [W[1], '30/11/2026'], [W[2], 'Closing Balance as on 30/11/2026'], [W[5], inr(670000)], [W[6], inr(530000)], [W[7], inr(0)]], { b: 1, gap: 22 }),
    L => L([[40, 'Interest credited (both member IDs)']], { b: 1 }),
    L => L([[40, 'Particulars'], [W[5], 'Employee Share'], [W[6], 'Employer Share']], { b: 1 }),
    ...ints.map(([y, a]) => L => { const [e, r] = split(a); L([[40, `Int. Updated upto 31/03/${y}`], [W[5], inr(e)], [W[6], inr(r)]]) }),
    L => L([[40, 'Interest for FY 2026-27 is credited after the rate is declared.']], { gap: 20 }),
    L => L([[40, 'This passbook is a made-up example. It is not issued by any office.']])
  ]);
}

/* ---- 2. NPS statement: PRAN ending 7781, tier I, 71 monthly contributions of Rs.5,000 would be too many: 48 of them, Jan 2021 to Nov 2026 ---- */
function nps() {
  const C = []; // 48 contributions: every 3 months from Jan 2021 to Dec 2023 (12), then every month from Jan 2024 to Nov 2026 (35) and one extra in Mar 2023
  for (let y = 2021; y <= 2023; y++) for (const m of [1, 4, 7, 10]) C.push([y, m]);
  C.push([2023, 3]); for (let y = 2024; y <= 2026; y++) for (let m = 1; m <= 12; m++) if (!(y === 2026 && m === 12)) C.push([y, m]);
  C.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  return layout([
    L => L([[40, 'National Pension System (NPS)']], { b: 1, s: 13, gap: 18 }),
    L => L([[40, 'Transaction Statement for Tier I Account (made-up example for testing)']], { b: 1, s: 11, gap: 16 }),
    L => L([[40, 'PRAN: 110000007781'], [300, 'Subscriber Name: ASHA RAO']]),
    L => L([[40, 'Statement Period: 01-Jan-2021 to 30-Nov-2026']], { gap: 20 }),
    L => L([[40, 'Investment Summary']], { b: 1 }),
    L => L([[40, 'Value of your Holdings as on 30-Nov-2026 (Rs.)'], [400, inr(300000)]]),
    L => L([[40, 'Total Contribution (Rs.)'], [400, inr(240000)]]),
    L => L([[40, 'Opening Balance as on 01-Jan-2021 (Rs.)'], [400, inr(0)]], { gap: 20 }),
    L => L([[40, 'Scheme wise holding']], { b: 1 }),
    L => L([[40, 'Scheme'], [330, 'Units'], [410, 'NAV (Rs.)'], [490, 'Value (Rs.)']], { b: 1 }),
    L => L([[40, 'EXAMPLE PENSION FUND SCHEME E - TIER I'], [330, '3,240.0000'], [410, '50.0000'], [490, inr(162000)]]),
    L => L([[40, 'EXAMPLE PENSION FUND SCHEME C - TIER I'], [330, '2,250.0000'], [410, '36.0000'], [490, inr(81000)]]),
    L => L([[40, 'EXAMPLE PENSION FUND SCHEME G - TIER I'], [330, '2,000.0000'], [410, '28.5000'], [490, inr(57000)]]),
    L => L([[40, 'Total'], [490, inr(300000)]], { b: 1, gap: 20 }),
    L => L([[40, 'Contribution Details']], { b: 1 }),
    L => L([[40, 'Date'], [120, 'Particulars'], [330, 'Employee Contribution'], [430, 'Employer Contribution'], [520, 'Total']], { b: 1 }),
    ...C.map(([y, m]) => L => L([[40, dMy(y, m, 10)], [120, `By Voluntary Contribution for ${MON[m - 1]} ${y}`], [330, inr(5000)], [430, inr(0)], [520, inr(5000)]])),
    L => L([[40, 'This statement is a made-up example. It is not issued by any office.']], { gap: 14 })
  ]);
}

/* ---- 3. Bank statement, 1-30 Nov 2026: savings account ending 2210 ---- */
const BANK = (() => {
  const L = [], add = (d, nar, out, inn) => L.push({ d, nar, out, inn });
  add(1, 'UPI/DR/630112/MOTHER SUPPORT/okaxis', 12000, 0);
  add(3, 'UPI/CR/630345/RAVI COUSIN/interest', 0, 1500);
  add(5, 'ACH/D/HOME LOAN EMI/LN000045', 45000, 0);
  add(5, 'ACH/D/BSE STAR MF SIP 1', 25000, 0);
  add(5, 'ACH/D/BSE STAR MF SIP 2', 15000, 0);
  add(7, 'NEFT/DR/SCHOOL FEES/GREENFIELD SCHOOL', 15000, 0);
  add(10, 'ACH/D/NPS TRUST CONTRIBUTION PRAN 7781', 5000, 0);
  add(12, 'ACH/D/TERM LIFE PREMIUM ANNUAL', 14000, 0);
  add(18, 'CREDIT CARD AUTOPAY XX1234', 62400, 0);
  add(21, 'UPI/DR/631190/KARTHIK M/payment', 18000, 0);
  add(30, 'NEFT/CR/SALARY NOV 2026/EXAMPLE TECHNOLOGIES', 0, 200000);
  // 42 small payments adding up to Rs.31,200 (UPI and debit card), spread over 1-29 Nov
  const small = []; let left = 31200; for (let i = 0; i < 42; i++) { const a = i === 41 ? left : [450, 620, 980, 300, 1250, 760, 540, 890][i % 8]; small.push(a); left -= a }
  small.forEach((a, i) => add(1 + (i % 29), i % 3 ? `UPI/DR/63${2000 + i}/SHOP ${i + 1}/upi` : `POS/DEBIT CARD/STORE ${i + 1}`, a, 0));
  L.sort((a, b) => a.d - b.d || (a.inn ? 1 : 0) - (b.inn ? 1 : 0));
  let bal = 341100; for (const x of L) { bal += x.inn - x.out; x.bal = bal }
  return L;
})();
function bankPdf(lockNote) {
  const W = [40, 100, 330, 400, 470, 530];
  return layout([
    L => L([[40, 'Statement of Account (made-up example for testing)']], { b: 1, s: 13, gap: 18 }),
    L => L([[40, 'Account Holder: ASHA RAO'], [320, 'Account Number: XXXXXXXX2210']]),
    L => L([[40, 'Account Type: Savings'], [320, 'Branch: EXAMPLE BRANCH']]),
    L => L([[40, 'Statement Period: 01/11/2026 to 30/11/2026'], [320, lockNote || 'Currency: INR']], { gap: 20 }),
    L => L([[W[0], 'Date'], [W[1], 'Narration'], [W[2], 'Value Dt'], [W[3], 'Withdrawal'], [W[4], 'Deposit'], [W[5], 'Balance']], { b: 1 }),
    L => L([[W[1], 'Opening Balance'], [W[5], inr(341100)]]),
    ...BANK.map(x => L => L([[W[0], dmy(2026, 11, x.d)], [W[1], x.nar], [W[2], dmy(2026, 11, x.d)], [W[3], x.out ? inr(x.out) : ''], [W[4], x.inn ? inr(x.inn) : ''], [W[5], inr(x.bal)]])),
    L => L([[W[1], 'Closing Balance'], [W[5], inr(BANK.at(-1).bal)]], { b: 1, gap: 20 }),
    L => L([[40, 'This statement is a made-up example. It is not issued by any bank.']])
  ]);
}
function bankCsv() {
  const q = s => /[",]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  return ['Statement of Account (made-up example for testing)', 'Account Number,XXXXXXXX2210', 'Statement Period,01/11/2026 to 30/11/2026', '',
    'Date,Narration,Value Dt,Withdrawal Amt,Deposit Amt,Closing Balance',
    ...BANK.map(x => [dmy(2026, 11, x.d), q(x.nar), dmy(2026, 11, x.d), x.out ? x.out.toFixed(2) : '', x.inn ? x.inn.toFixed(2) : '', x.bal.toFixed(2)].join(','))].join('\n') + '\n';
}

/* ---- 4. Tradebook (every buy and sell), Jun 2020 to Feb 2026; Share C has no trade in it (bought in an old account, closed) ---- */
function tradebook() {
  const T = [
    ['SHAREA', 'INE000A01011', '2020-06-12', 'buy', 100, 900], ['SHAREE', 'INE000E01015', '2025-08-14', 'sell', 100, 700], ['SHAREB', 'INE000B01019', '2020-06-15', 'buy', 40, 1500],
    ['SHAREA', 'INE000A01011', '2022-03-08', 'buy', 50, 1200], ['SHARED', 'INE000D01017', '2025-06-05', 'buy', 100, 1000], ['SHAREB', 'INE000B01019', '2026-02-10', 'buy', 40, 1750]];
  return ['symbol,isin,trade_date,exchange,segment,series,trade_type,quantity,price,trade_id,order_id',
    ...T.map(([s, i, d, t, q, p], k) => [s, i, d, 'NSE', 'EQ', 'EQ', t, q, p.toFixed(2), 'T' + (1000 + k), 'O' + (5000 + k)].join(','))].join('\n') + '\n';
}

/* ---- 5. A contract note (recognised, not read yet) ---- */
function contract() {
  return layout([L => L([[40, 'CONTRACT NOTE CUM TAX INVOICE (made-up example for testing)']], { b: 1, s: 12, gap: 18 }), L => L([[40, 'Trade Date: 10/02/2026'], [300, 'Client Code: AB1234']]),
    L => L([[40, 'Security'], [250, 'Buy/Sell'], [320, 'Quantity'], [400, 'Net Rate'], [480, 'Net Total']], { b: 1 }), L => L([[40, 'SHAREB'], [250, 'B'], [320, '40'], [400, '1,750.00'], [480, '70,000.00']])]);
}

const files = {
  'epf-passbook-madeup.pdf': makePdf(epf()), 'nps-statement-madeup.pdf': makePdf(nps()), 'bank-statement-madeup.pdf': makePdf(bankPdf()),
  'bank-statement-locked-madeup.pdf': makePdf(bankPdf('Password: made up for testing'), 'asha1985'), 'bank-statement-madeup.csv': bankCsv(), 'tradebook-madeup.csv': tradebook(), 'contract-note-madeup.pdf': makePdf(contract())
};
const policy = () => makePdf(layout([L => L([[40, 'Policy Schedule (made-up example for testing)']], { b: 1, s: 12, gap: 18 }), L => L([[40, 'Plan Name: Example Term Shield'], [300, 'Policy Number: C000000001']]), L => L([[40, 'Sum Assured: Rs. 1,00,00,000'], [300, 'Annual Premium: Rs. 14,000']])]));
module.exports = { files, policy, password: 'asha1985' };
if (require.main === module) { for (const [n, b] of Object.entries(files)) fs.writeFileSync(path.join(OUT, n), b); console.log('wrote', Object.keys(files).join(', ')) }
