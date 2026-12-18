/* Made-up bank statements for the spend area (build plan 3, Wave 3: L7-A regular payments, L8-A optional limits).
   Every name, account number and amount is made up; no real person, bank or company. Run: node desktop/fixtures/make-spend-madeup.js
   Writes, next to this script:
   - bank-3months-madeup.csv: a savings account ending 2210, 1 Sep to 30 Nov 2026, with regular payments (EMI, SIPs, NPS, bills,
     support to Mother, school), a phone plan that goes up in November, broadband taken twice in November, a second streaming
     subscription new since October, a cooking gas cylinder every 46 days, and ₹18,000 a month to an account in the holder's own name.
   - spendit-dec-madeup.csv: a Spend-it account ending 4471, 1 to 18 Dec 2026, with eating out, trips and shopping lines. */
const fs = require('node:fs'), path = require('node:path');
const dd = (y, m, d) => `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}/${y}`;
function csv(head, open, lines) {
  let bal = open; const out = [...head, '', 'Date,Narration,Value Dt,Withdrawal Amt,Deposit Amt,Closing Balance'];
  lines.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  for (const [, , date, nar, amt] of lines) { bal = Math.round((bal + amt) * 100) / 100; out.push(`${date},${nar},${date},${amt < 0 ? (-amt).toFixed(2) : ''},${amt > 0 ? amt.toFixed(2) : ''},${bal.toFixed(2)}`) }
  return out.join('\n') + '\n';
}
/* ---- three months of a savings account ---- */
function three() {
  const L = [], add = (m, d, nar, amt) => L.push([m * 100 + d, L.length, dd(2026, m, d), nar, amt]);
  const small = [[450, 'POS/DEBIT CARD/STORE'], [760, 'UPI/DR/SHOP'], [620, 'UPI/DR/SHOP'], [980, 'POS/DEBIT CARD/STORE'], [300, 'UPI/DR/SHOP'], [1250, 'UPI/DR/SHOP'], [540, 'POS/DEBIT CARD/STORE'], [890, 'UPI/DR/SHOP']];
  for (const [m, n] of [[9, 0], [10, 1], [11, 2]]) {
    add(m, 1, `UPI/DR/63${m}112/MOTHER SUPPORT/okbank`, -12000);
    add(m, 3, `UPI/CR/63${m}345/RAVI COUSIN/interest`, 1500);
    add(m, 5, 'ACH/D/HOME LOAN EMI/LN000045', -45000);
    add(m, 5, 'ACH/D/BSE STAR MF SIP 1', -25000);
    add(m, 5, 'ACH/D/BSE STAR MF SIP 2', -15000);
    add(m, 7, 'NEFT/DR/SCHOOL FEES/EXAMPLE SCHOOL', -15000);
    add(m, 9, 'POS/DEBIT CARD/STREAMING SUBSCRIPTION ONE', -649);
    add(m, 10, 'ACH/D/NPS TRUST CONTRIBUTION PRAN 7781', -5000);
    add(m, 10, `UPI/DR/63${m}210/SOCIETY MAINTENANCE/okbank`, -3500);
    add(m, 12, 'BILLPAY/BROADBAND FIBRE/ACC 88120', -1179);
    add(m, 14, 'BILLPAY/ELECTRICITY BOARD/CONS 55102', -[3960, 3600, 3240][n]);
    add(m, 16, 'BILLPAY/MOBILE POSTPAID/98XXXXXX10', -[1499, 1499, 1799][n]);
    add(m, 18, 'CREDIT CARD AUTOPAY XX1234', -[58900, 66100, 62400][n]);
    add(m, 21, `UPI/DR/63${m}190/ASHA RAO/XXXXXX0954/transfer`, -18000);
    add(m, m === 9 || m === 11 ? 30 : 31, `NEFT/CR/SALARY ${['SEP', 'OCT', 'NOV'][n]} 2026/EXAMPLE TECHNOLOGIES`, 200000);
    if (m >= 10) add(m, 24, 'POS/DEBIT CARD/STREAMING SUBSCRIPTION TWO', -299);
    for (let i = 0; i < 26; i++) { const [a, w] = small[(i + n) % small.length]; add(m, 1 + Math.floor(i * 29 / 26), `${w} ${n * 40 + i + 1}`, -a) }
  }
  add(9, 12, 'UPI/DR/639411/LPG CYLINDER BOOKING', -900);
  add(10, 28, 'UPI/DR/631028/LPG CYLINDER BOOKING', -900);
  add(9, 30, 'SAVINGS INTEREST CREDIT', 2060);
  add(11, 13, 'BILLPAY/BROADBAND FIBRE/ACC 88120', -1179);
  add(11, 12, 'ACH/D/TERM LIFE PREMIUM ANNUAL', -14000);
  return csv(['Statement of Account (made-up example for testing; not issued by any bank)', 'Account Holder,ASHA RAO', 'Account Number,XXXXXXXX2210', 'Statement Period,01/09/2026 to 30/11/2026'], 380000, L);
}
/* ---- a Spend-it account, first 18 days of December ---- */
function spendit() {
  const L = [], add = (d, nar, amt) => L.push([d, L.length, dd(2026, 12, d), nar, amt]);
  add(1, 'NEFT/CR/FROM OWN ACCOUNT/ASHA RAO', 125000);
  add(2, 'UPI/DR/700201/GROCERY MART/okbank', -6200); add(9, 'UPI/DR/700901/GROCERY MART/okbank', -5800); add(16, 'UPI/DR/701601/GROCERY MART/okbank', -6400);
  add(4, 'POS/DEBIT CARD/FUEL STATION', -2500); add(12, 'POS/DEBIT CARD/FUEL STATION', -2200);
  add(3, 'UPI/DR/700301/RESTAURANT GOLDEN SPOON', -2400); add(8, 'UPI/DR/700801/FOOD DELIVERY APP', -1450); add(11, 'UPI/DR/701101/CAFE CORNER', -900);
  add(14, 'UPI/DR/701401/FOOD DELIVERY APP', -2000); add(18, 'UPI/DR/701801/RESTAURANT BLUE DOOR', -1850);
  add(6, 'UPI/DR/700601/RAILWAY TICKET BOOKING', -3200); add(13, 'UPI/DR/701301/MOVIE TICKETS', -1300);
  add(7, 'UPI/DR/700701/ONLINE SHOP ORDER', -2499); add(10, 'POS/DEBIT CARD/CLOTHING STORE', -2600); add(15, 'UPI/DR/701501/ONLINE SHOP ORDER', -1801);
  return csv(['Statement of Account (made-up example for testing; not issued by any bank)', 'Account Holder,ASHA RAO', 'Account Number,XXXXXXXX4471', 'Statement Period,01/12/2026 to 18/12/2026'], 35000, L);
}
const files = { 'bank-3months-madeup.csv': three(), 'spendit-dec-madeup.csv': spendit() };
for (const [n, s] of Object.entries(files)) fs.writeFileSync(path.join(__dirname, n), s);
console.log('wrote', Object.keys(files).join(', '));
