/* Made-up statement PDFs for the statement reader tests (p3-cas). Every name, folio, ISIN, PAN-like code and figure here
   is invented; nothing comes from a real statement. The layouts follow the published shape of the consolidated account
   statement (CAS) from the fund registrars and of the depository (NSDL/CDSL) statement, as plain text lines.
   Run `node fixtures/make-cas-madeup.js` to write the PDFs into desktop/fixtures/ (*.pdf files are not committed), or
   require() it and call make() to get the bytes. One file is locked with the made-up password in LOCKED_PW. */
'use strict';
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');

const LOCKED_PW = 'ABCDE1234F'; // made up, shaped like a PAN

/* ---------- a tiny PDF writer: Helvetica text, optional RC4 128-bit lock (standard security handler, revision 3) ---------- */
const PAD = Buffer.from('28BF4E5E4E758A4164004E56FFFA01082E2E00B6D0683E802F0CA9FE6453697A', 'hex');
const md5 = (...b) => crypto.createHash('md5').update(Buffer.concat(b)).digest();
function rc4(key, data) {
  const s = [...Array(256).keys()]; let j = 0;
  for (let i = 0; i < 256; i++) { j = (j + s[i] + key[i % key.length]) & 255; [s[i], s[j]] = [s[j], s[i]] }
  const out = Buffer.alloc(data.length); let i = 0; j = 0;
  for (let k = 0; k < data.length; k++) { i = (i + 1) & 255; j = (j + s[i]) & 255; [s[i], s[j]] = [s[j], s[i]]; out[k] = data[k] ^ s[(s[i] + s[j]) & 255] }
  return out;
}
const padPw = p => Buffer.concat([Buffer.from(p, 'latin1'), PAD]).subarray(0, 32);
function lockKeys(user, owner, id) {
  const P = -3904, n = 16;
  let h = md5(padPw(owner || user)); for (let i = 0; i < 50; i++) h = md5(h.subarray(0, n));
  const ok = h.subarray(0, n); let O = rc4(ok, padPw(user));
  for (let i = 1; i <= 19; i++) O = rc4(Buffer.from(ok.map(b => b ^ i)), O);
  const pb = Buffer.alloc(4); pb.writeInt32LE(P);
  let k = md5(padPw(user), O, pb, id); for (let i = 0; i < 50; i++) k = md5(k.subarray(0, n)); k = k.subarray(0, n);
  let U = rc4(k, md5(PAD, id)); for (let i = 1; i <= 19; i++) U = rc4(Buffer.from(k.map(b => b ^ i)), U);
  return { key: k, O, U: Buffer.concat([U, Buffer.alloc(16)]), P };
}
const objKey = (key, num) => md5(key, Buffer.from([num & 255, (num >> 8) & 255, (num >> 16) & 255, 0, 0])).subarray(0, 16);
const pdfStr = s => '(' + String(s).replace(/[\\()]/g, c => '\\' + c).replace(/[^\x20-\x7e]/g, '?') + ')';

/* pages: [[ [x, y, text, size?], ... ], ...] on A4 (595 x 842) */
function writePdf(pages, opt = {}) {
  const id = crypto.createHash('md5').update(JSON.stringify(pages).slice(0, 2000)).digest();
  const lock = opt.password ? lockKeys(opt.password, 'owner-' + opt.password, id) : null;
  const objs = []; const add = body => { objs.push(body); return objs.length };
  const cat = add(null), pagesObj = add(null), font = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  const bold = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
  const kids = [];
  for (const pg of pages) {
    const text = pg.map(([x, y, t, sz, b]) => `BT /${b ? 'F2' : 'F1'} ${sz || 8} Tf ${x} ${y} Td ${pdfStr(t)} Tj ET`).join('\n');
    const content = add({ stream: Buffer.from(text, 'latin1') });
    kids.push(add(`<< /Type /Page /Parent ${pagesObj} 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 ${font} 0 R /F2 ${bold} 0 R >> >> /Contents ${content} 0 R >>`));
  }
  objs[cat - 1] = `<< /Type /Catalog /Pages ${pagesObj} 0 R >>`;
  objs[pagesObj - 1] = `<< /Type /Pages /Kids [${kids.map(k => k + ' 0 R').join(' ')}] /Count ${kids.length} >>`;
  let enc = 0;
  if (lock) enc = add(`<< /Filter /Standard /V 2 /R 3 /Length 128 /P ${lock.P} /O <${lock.O.toString('hex')}> /U <${lock.U.toString('hex')}> >>`);
  const parts = [Buffer.from('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n', 'latin1')], offs = []; let len = parts[0].length;
  objs.forEach((o, i) => {
    const num = i + 1; let b;
    if (o && o.stream) { const data = lock && num !== enc ? rc4(objKey(lock.key, num), o.stream) : o.stream; b = Buffer.concat([Buffer.from(`${num} 0 obj\n<< /Length ${data.length} >>\nstream\n`, 'latin1'), data, Buffer.from('\nendstream\nendobj\n', 'latin1')]) }
    else b = Buffer.from(`${num} 0 obj\n${o}\nendobj\n`, 'latin1');
    offs.push(len); parts.push(b); len += b.length;
  });
  const xref = `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + offs.map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('');
  const trailer = `trailer\n<< /Size ${objs.length + 1} /Root ${cat} 0 R /ID [<${id.toString('hex')}> <${id.toString('hex')}>]${enc ? ` /Encrypt ${enc} 0 R` : ''} >>\nstartxref\n${len}\n%%EOF\n`;
  return Buffer.concat([...parts, Buffer.from(xref + trailer, 'latin1')]);
}

/* lines -> pages, top to bottom; a line is a string or [[x, text], ...] columns, or {b:'bold heading'} */
function layout(lines) {
  const pages = []; let pg = [], y = 800;
  for (const L of lines) {
    if (y < 50 || L === '\f') { pages.push(pg); pg = []; y = 800; if (L === '\f') continue }
    if (typeof L === 'string') pg.push([40, y, L, 8]);
    else if (L.b) pg.push([40, y, L.b, 10, 1]);
    else for (const [x, t] of L) pg.push([x, y, t, 8]);
    y -= L && L.b ? 16 : 12;
  }
  if (pg.length) pages.push(pg);
  return pages;
}

/* ---------- made-up figures ---------- */
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const dd = (y, m, d) => `${String(d).padStart(2, '0')}-${MON[m]}-${y}`;
const n2 = x => x.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const n3 = x => x.toLocaleString('en-IN', { minimumFractionDigits: 3, maximumFractionDigits: 3 });
const n4 = x => x.toLocaleString('en-IN', { minimumFractionDigits: 4, maximumFractionDigits: 4 });
/* a price that grows about g a year with a gentle made-up wobble */
const navAt = (base, g, k) => Math.round(base * Math.pow(1 + g, k / 12) * (1 + 0.04 * Math.sin(k / 3)) * 10000) / 10000;

/* one fund: monthly SIPs from (y0, m0) to Dec 2026, on the 5th; returns the statement lines and the totals */
function sipFund({ code, name, isin, amc, folio, holder, nominees, amt, y0, m0, base, g, extra = [], until = [2026, 11], nav = null }) {
  const L = [], tx = [];
  let units = 0, cost = 0, k = 0;
  for (let y = y0, m = m0; y < until[0] || (y === until[0] && m <= until[1]); m === 11 ? (y++, m = 0) : m++, k++) {
    const p = navAt(base, g, k), stamp = Math.round(amt * 0.00005 * 100) / 100, u = Math.round((amt - stamp) / p * 1000) / 1000;
    units = Math.round((units + u) * 1000) / 1000; cost += amt;
    tx.push([dd(y, m, 5), `Systematic Investment Purchase - Instalment ${k + 1}`, n2(amt), n3(u), n4(p), n3(units)]);
    tx.push([dd(y, m, 5), '*** Stamp Duty ***', n2(stamp)]);
    for (const e of extra) if (e.at === k) {
      if (e.sell) { const su = Math.round(e.sell / p * 1000) / 1000; units = Math.round((units - su) * 1000) / 1000; cost -= Math.round(e.sell * cost / (cost + e.sell)); tx.push([dd(y, m, 20), 'Redemption', `(${n2(e.sell)})`, `(${n3(su)})`, n4(p), n3(units)]) }
      if (e.note) tx.push([dd(y, m, 21), e.note]);
      if (e.bad) tx.push([dd(y, m, 22), e.bad[0], ...e.bad.slice(1)]);
    }
  }
  const lastNav = nav || navAt(base, g, k), value = Math.round(units * lastNav * 100) / 100;
  L.push({ b: amc });
  L.push([[40, `Folio No: ${folio}`], [300, 'KYC: OK  PAN: OK']]);
  L.push(holder);
  L.push(`Nominee 1: ${nominees[0] || ''}   Nominee 2: ${nominees[1] || ''}   Nominee 3: ${nominees[2] || ''}`);
  L.push(`${code}-${name} - ISIN: ${isin} (Advisor: DIRECT)   Registrar : CAMS`);
  L.push('Opening Unit Balance: 0.000');
  L.push([[40, 'Date'], [110, 'Transaction'], [330, 'Amount (INR)'], [400, 'Units'], [460, 'NAV (INR)'], [520, 'Unit Balance']]);
  for (const t of tx) L.push(t.length === 2 ? [[40, t[0]], [110, t[1]]] : t.length === 3 ? [[40, t[0]], [110, t[1]], [330, t[2]]] : t.length === 4 ? [[40, t[0]], [110, t[1]], [330, t[2]], [400, t[3]]] : [[40, t[0]], [110, t[1]], [330, t[2]], [400, t[3]], [460, t[4]], [520, t[5]]]);
  L.push(`Closing Unit Balance: ${n3(units)}   NAV on 15-Dec-2026: INR ${n4(lastNav)}   Total Cost Value: ${n2(cost)}   Market Value on 15-Dec-2026: INR ${n2(value)}`);
  return { L, units, value, cost, n: tx.filter(t => t.length === 6).length };
}

function camsStatement(person, funds, from) {
  const head = [{ b: 'Consolidated Account Statement' }, `${from} To 15-Dec-2026`, 'This statement is made up for testing. It is not a real statement.',
    'Email Id: someone@example.invalid', person.name, 'Flat 1, Made-up Street, Test Town 000000', 'Mobile: +910000000000', ''];
  const L = [...head]; let total = 0, cost = 0, n = 0;
  for (const f of funds) { const r = sipFund({ ...f, holder: person.name }); L.push(...r.L, ''); total += r.value; cost += r.cost; n += r.n }
  L.push(`Total market value of the folios above: INR ${n2(total)}`);
  return { pages: layout(L), total, cost, n };
}

function dematStatement() {
  const shares = [['INE000A01011', 'ALPHA MOTORS LIMITED', 120, 1520.5], ['INE000B01012', 'BETA FOODS LIMITED', 300, 410.25], ['INE000C01013', 'GAMMA INDUSTRIES LIMITED', 45, 2610], ['INE000D01014', 'DELTA POWER LIMITED', 800, 96.4]];
  const L = [{ b: 'NSDL Consolidated Account Statement' }, 'Statement for the period from 01-Nov-2026 to 30-Nov-2026', 'This statement is made up for testing. It is not a real statement.',
    'CAS ID: XX000000', 'Name: RAVI KUMAR', 'Flat 1, Made-up Street, Test Town 000000', '',
    { b: 'NSDL Demat Account' }, 'DP Name: MADE-UP BROKING LIMITED', 'DP ID: IN300000   Client ID: 10002345', 'Nominee: Priya Kumar', '',
    { b: 'Equities (E)' }, [[40, 'ISIN'], [110, 'Company Name'], [300, 'Face Value'], [360, 'No. of Shares'], [430, 'Market Price (INR)'], [510, 'Value (INR)']]];
  let tot = 0;
  for (const [isin, nm, q, px] of shares) { const v = Math.round(q * px * 100) / 100; tot += v; L.push([[40, isin], [110, nm], [300, '10.00'], [360, String(q)], [430, n2(px)], [510, n2(v)]]) }
  L.push(`Total: ${n2(tot)}`, '', { b: 'Mutual Fund Folios (F)' }, [[40, 'ISIN'], [110, 'ISIN Description'], [250, 'Folio No.'], [300, 'No. of Units'], [350, 'Average Cost'], [400, 'Total Cost'], [450, 'Current NAV'], [500, 'Current Value']]);
  const u = 1250.5, avg = 40, nav = 52.3125, v = Math.round(u * nav * 100) / 100; tot += v;
  L.push([[40, 'INF000E01AE5'], [110, 'Epsilon Gold ETF Fund of Fund - Direct Growth'], [250, '55667788'], [300, n3(u)], [350, n4(avg)], [400, n2(u * avg)], [450, n4(nav)], [500, n2(v)]]);
  L.push('', `Portfolio value as on 30-Nov-2026: INR ${n2(tot)}`);
  return { pages: layout(L), total: tot, shares: shares.length };
}

function make() {
  const ravi = camsStatement({ name: 'Ravi Kumar' }, [
    { code: 'A1B2', name: 'Alpha Nifty 50 Index Fund - Direct Plan - Growth', isin: 'INF000A01AA1', amc: 'Alpha Mutual Fund', folio: '31273127 / 27', nominees: ['Priya Kumar'], amt: 25000, y0: 2018, m0: 3, base: 100, g: 0.11,
      extra: [{ at: 40, note: '*** Registration of Nominee ***' }] },
    { code: 'B7', name: 'Beta Midcap 150 Index Fund - Direct Plan - Growth', isin: 'INF000B01BB2', amc: 'Beta Mutual Fund', folio: '88408840', nominees: ['Priya Kumar'], amt: 15000, y0: 2021, m0: 0, base: 20, g: 0.14,
      extra: [{ at: 30, sell: 50000 }] },
  ], '01-Apr-2018');
  const priya = camsStatement({ name: 'Priya Kumar' }, [
    { code: 'G3', name: 'Gamma Flexi Cap Fund - Direct Plan - Growth', isin: 'INF000G01GG3', amc: 'Gamma Mutual Fund', folio: '55025502', nominees: ['Ravi Kumar'], amt: 10000, y0: 2022, m0: 4, base: 50, g: 0.12,
      extra: [{ at: 22, bad: ['Purchase', '10,000.00', '150.123'] }] },
    { code: 'D4', name: 'Delta Large Cap Fund - Regular Plan - Growth', isin: 'INF000D01DD4', amc: 'Delta Mutual Fund', folio: '11961196', nominees: [], amt: 10000, y0: 2022, m0: 4, base: 300, g: 0.1 },
  ], '01-May-2022');
  const demat = dematStatement();
  const letter = layout([{ b: 'A made-up letter' }, 'This is a made-up letter for testing. It is not a statement and not a policy.', 'Dear reader, nothing here is about money.']);
  return {
    camsRavi: { name: 'CAS_01042018-15122026_cams-madeup.pdf', bytes: writePdf(ravi.pages), total: ravi.total, cost: ravi.cost, n: ravi.n },
    camsPriyaLocked: { name: 'CAS_15Dec2026_priya-locked-madeup.pdf', bytes: writePdf(priya.pages, { password: LOCKED_PW }), total: priya.total, cost: priya.cost, n: priya.n, password: LOCKED_PW },
    nsdl: { name: 'NSDL-CAS_nov2026-madeup.pdf', bytes: writePdf(demat.pages), total: demat.total },
    letter: { name: 'letter-madeup.pdf', bytes: writePdf(letter) },
    letterLocked: { name: 'scan-madeup.pdf', bytes: writePdf(letter, { password: 'made-up' }) },
  };
}

module.exports = { make, LOCKED_PW, writePdf, layout };
if (require.main === module) {
  const out = make();
  for (const k of Object.keys(out)) { fs.writeFileSync(path.join(__dirname, out[k].name), out[k].bytes); console.log(out[k].name, out[k].bytes.length, 'bytes', out[k].total ? 'total ' + Math.round(out[k].total) : '') }
}
