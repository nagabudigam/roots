/* Statement import, end to end, with made-up files only (no real family data).
   Builds broker-style .xlsx and .csv files in memory, plus a pile of broken and odd files, and checks that the import:
   reads them, never throws, picks the right person, updates instead of duplicating, keeps older files from overwriting newer
   figures, flags sold rows, checks the file's own total, and can be undone. Run: npm run import-smoke (exit 1 on failure). */
const { app, BrowserWindow } = require('electron');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), zlib = require('node:zlib');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'fnw-imp-')); app.setPath('userData', tmp); /* remove the throwaway profile on exit, so test runs do not fill the disk */ process.on('exit',()=>{try{fs.rmSync(tmp,{recursive:true,force:true})}catch(e){}});
require('./main.js');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const OUT = process.env.SMOKE_OUT; // keep screenshots of the import screens (made-up data only)
let shot = async () => {};
let fails = 0; const ok = (cond, name, info) => { console.log((cond ? 'PASS ' : 'FAIL ') + name + (cond || info === undefined ? '' : ' :: ' + JSON.stringify(info))); if (!cond) fails++ };

/* ---------- a tiny .xlsx writer (zip, stored or deflated) ---------- */
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0 } return b => { let c = ~0; for (const x of b) c = t[(c ^ x) & 255] ^ (c >>> 8); return (~c) >>> 0 } })();
function zip(entries, deflate) {
  const parts = [], cen = []; let off = 0;
  for (const [name, text] of entries) {
    const nm = Buffer.from(name), raw = Buffer.from(text), data = deflate ? zlib.deflateRawSync(raw) : raw, crc = CRC(raw);
    const lh = Buffer.alloc(30); lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(20, 4); lh.writeUInt16LE(deflate ? 8 : 0, 8); lh.writeUInt32LE(crc, 14); lh.writeUInt32LE(data.length, 18); lh.writeUInt32LE(raw.length, 22); lh.writeUInt16LE(nm.length, 26);
    const ch = Buffer.alloc(46); ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(20, 4); ch.writeUInt16LE(20, 6); ch.writeUInt16LE(deflate ? 8 : 0, 10); ch.writeUInt32LE(crc, 16); ch.writeUInt32LE(data.length, 20); ch.writeUInt32LE(raw.length, 24); ch.writeUInt16LE(nm.length, 28); ch.writeUInt32LE(off, 42);
    parts.push(lh, nm, data); cen.push(ch, nm); off += 30 + nm.length + data.length;
  }
  const cd = Buffer.concat(cen), end = Buffer.alloc(22); end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(entries.length, 8); end.writeUInt16LE(entries.length, 10); end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(off, 16);
  return Buffer.concat([...parts, cd, end]);
}
const col = i => { let s = ''; i++; while (i) { s = String.fromCharCode(65 + (i - 1) % 26) + s; i = Math.floor((i - 1) / 26) } return s };
const xe = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
/* rows: arrays of cells; a number is a number cell, a string a shared string (or inline with opt.inline), {raw:'<c …>'} as is */
function xlsx(sheets, opt = {}) {
  const ss = [], si = s => { let i = ss.indexOf(s); if (i < 0) { ss.push(s); i = ss.length - 1 } return i };
  const sheetXml = rows => `<?xml version="1.0" encoding="UTF-8"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${rows.map((r, ri) => r === null ? '' : `<row r="${ri + 1}">${r.map((c, ci) => c === '' || c == null ? '' : c.raw ? c.raw.replace('@', col(ci) + (ri + 1)) : typeof c === 'number' ? `<c r="${col(ci)}${ri + 1}"><v>${c}</v></c>` : opt.inline ? `<c r="${col(ci)}${ri + 1}" t="inlineStr"><is><t>${xe(c)}</t></is></c>` : `<c r="${col(ci)}${ri + 1}" t="s"><v>${si(c)}</v></c>`).join('')}</row>`).join('')}</sheetData></worksheet>`;
  const order = opt.reverse ? [...sheets.keys()].reverse() : [...sheets.keys()];
  const P = opt.upper ? s => s.toUpperCase().replace('.XML', '.xml').replace('XL/', 'xl/') : s => s;
  const entries = sheets.map((s, k) => [P(`xl/worksheets/sheet${order[k] + 1}.xml`), sheetXml(s.rows)]);
  const wb = `<?xml version="1.0"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${sheets.map((s, k) => `<sheet name="${xe(s.name)}" sheetId="${k + 1}" r:id="rId${k + 1}"/>`).join('')}</sheets></workbook>`;
  const rels = `<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((s, k) => `<Relationship Id="rId${k + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${order[k] + 1}.xml"/>`).join('')}</Relationships>`;
  const sst = `<?xml version="1.0"?><sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">${ss.map(s => `<si><t>${xe(s)}</t>${opt.phonetic ? '<rPh sb="0" eb="1"><t>XX</t></rPh>' : ''}</si>`).join('')}</sst>`;
  const list = [['[Content_Types].xml', '<Types/>'], ...(opt.noWorkbook ? [] : [['xl/workbook.xml', wb], ['xl/_rels/workbook.xml.rels', rels]]), ...entries];
  if (ss.length) list.push(['xl/sharedStrings.xml', sst]);
  return zip(list, opt.deflate);
}

/* ---------- made-up statements in a Groww-like layout ---------- */
const stocksRows = (holder, date, list) => {
  const inv = list.reduce((a, x) => a + x[2] * x[3], 0), val = list.reduce((a, x) => a + x[2] * x[4], 0);
  return [['Name', holder], ['Unique Client Code', '1234567890'], null, ['Holdings statement for stocks as on ' + date], null, ['Summary'],
    ['Invested Value', inv], ['Closing Value', val], ['Unrealised P&L', val - inv], null,
    ['Stock Name', 'ISIN', 'Quantity', 'Average buy price', 'Buy value', 'Closing price', 'Closing value', 'Unrealised P&L'],
    ...list.map(([n, isin, q, avg, px]) => [n, isin, q, avg, q * avg, px, q * px, q * (px - avg)])];
};
const mfRows = (holder, isoDate, lots, totalOverride) => {
  const inv = lots.reduce((a, x) => a + x.inv, 0), val = lots.reduce((a, x) => a + x.val, 0);
  return [['Personal Details'], ['Name', holder], ['Mobile Number', '9000000000'], ['PAN', 'ABCDE1234F'], null, ['HOLDING SUMMARY'],
    ['Total Investments', 'Current Portfolio Value', 'Profit/Loss', 'Profit/Loss %', 'XIRR'], [inv, totalOverride || val, val - inv, '5.7%', '4.4%'], null,
    ['HOLDINGS AS ON ' + isoDate],
    ['Scheme Name', 'AMC', 'Category', 'Sub-category', 'Folio No.', 'Source', 'Units', 'Invested Value', 'Current Value', 'Returns', 'XIRR'],
    ...lots.map(l => [l.n, l.amc, l.cat, l.sub, l.folio, 'Groww', l.units, l.inv, l.val, l.val - l.inv, '3.1%'])];
};
const F = { a: ['Alpha Flexi Cap Fund Direct Growth', 'Alpha Mutual Fund', 'Equity', 'Flexi Cap'], b: ['Beta Midcap Fund Direct Growth', 'Beta Mutual Fund', 'Equity', 'Mid Cap'],
  c: ['Gamma Aggressive Hybrid Fund Direct Growth', 'Gamma Mutual Fund', 'Hybrid', 'Aggressive Hybrid'], d: ['Delta Arbitrage Fund Direct Growth', 'Delta Mutual Fund', 'Hybrid', 'Arbitrage'],
  e: ['Epsilon Nifty Next 50 Index Fund Direct Growth', 'Epsilon Mutual Fund', 'Equity', 'Large Cap'], f: ['Zeta Liquid Fund Direct Growth', 'Zeta Mutual Fund', 'Debt', 'Liquid'] };
const lot = (k, folio, units, inv, val) => ({ n: F[k][0], amc: F[k][1], cat: F[k][2], sub: F[k][3], folio, units, inv, val });
const ravMF1 = [lot('a', '9100001', 100, 100000, 120000), lot('a', '9100002', 50, 60000, 61000), lot('b', '9200001', 300, 300000, 330000), lot('b', '9200002', 10, 9000, 9100), lot('c', '9300001', 40, 50000, 52000), lot('d', '9400001', 500, 70000, 72000), lot('e', '9500001', 20, 20000, 21000)];
// a month later: one more SIP lot in Alpha, Delta sold, values up
const ravMF2 = [lot('a', '9100001', 100, 100000, 125000), lot('a', '9100002', 50, 60000, 63000), lot('a', '9100003', 5, 6000, 6100), lot('b', '9200001', 300, 300000, 340000), lot('b', '9200002', 10, 9000, 9300), lot('c', '9300001', 40, 50000, 53000), lot('e', '9500001', 20, 20000, 21500)];
const priMF = [lot('a', '8100001', 10, 10000, 11000), lot('f', '8600001', 1000, 40000, 40500)];
const stocks1 = [['ALPHA MOTORS LTD', 'INE000A01011', 100, 1000, 1500], ['BETA FOODS LIMITED', 'INE000B01012', 50, 400, 380], ['GAMMA IND LTD.', 'INE000C01013', 10, 2500, 2600]];

const files = {
  ravStocks: { name: 'Stocks_Holdings_Statement_1234567890_16-12-2026.xlsx', b: xlsx([{ name: 'Sheet1', rows: stocksRows('Ravi Kumar', '16-12-2026', stocks1) }]) },
  ravMF1: { name: 'Mutual_Funds_1234567890_17-11-2026_17-11-2026.xlsx', b: xlsx([{ name: 'Holdings', rows: mfRows('RAVI KUMAR', '2026-11-17', ravMF1) }], { deflate: true }) },
  ravMF2: { name: 'Mutual_Funds_1234567890_17-12-2026_17-12-2026.xlsx', b: xlsx([{ name: 'Holdings', rows: mfRows('Ravi Kumar', '2026-12-17', ravMF2) }]) },
  priMF: { name: 'Mutual_Funds_2222222222_17-12-2026_17-12-2026.xlsx', b: xlsx([{ name: 'Holdings', rows: mfRows('Mrs. Priya Kumar', '2026-12-17', priMF) }], { inline: true }) },
  badTotal: { name: 'Mutual_Funds_x.xlsx', b: xlsx([{ name: 'Holdings', rows: mfRows('Ravi Kumar', '2026-12-17', ravMF2, 9999999) }]) },
};

/* ---------- odd and broken files: none may throw; each must end in a clear result ---------- */
const csv = s => Buffer.from(s), u16 = s => Buffer.concat([Buffer.from([0xFF, 0xFE]), Buffer.from(s, 'utf16le')]);
const okRows = [['Stock Name', 'ISIN', 'Quantity', 'Closing value'], ['ALPHA MOTORS LTD', 'INE000A01011', 10, 15000]];
const odd = [
  // [label, filename, bytes, expectation: 'err' | number of items | 'any']
  ['empty file', 'a.xlsx', Buffer.alloc(0), 'err'],
  ['random bytes', 'a.xlsx', Buffer.from(Array.from({ length: 4000 }, (_, i) => (i * 7919) % 256)), 'any'],
  ['zip cut in half', 'a.xlsx', files.ravStocks.b.subarray(0, files.ravStocks.b.length >> 1), 'err'],
  ['zip with the end cut off', 'a.xlsx', files.ravStocks.b.subarray(0, files.ravStocks.b.length - 10), 'err'],
  ['PDF', 'a.pdf', Buffer.from('%PDF-1.7 fake'), 'err'],
  ['old .xls (OLE)', 'a.xls', Buffer.from([0xD0, 0xCF, 0x11, 0xE0, 0xA1, 0xB1, 0x1A, 0xE1, 0, 0]), 'err'],
  ['HTML saved as .xls', 'a.xls', Buffer.from('<html><table><tr><td>x</td></tr></table></html>'), 'err'],
  ['bank statement csv (read as a bank statement since I1-A; checked in the imports section)', 'bank.csv', csv('Date,Narration,Withdrawal,Deposit,Balance\n01/12/2026,UPI,100,,5000\n'), 'any'],
  ['csv with only headings', 'h.csv', csv('Stock Name,Quantity,Closing value\n'), 0],
  ['no workbook.xml (sheets found by name)', 'a.xlsx', xlsx([{ name: 'S', rows: okRows }], { noWorkbook: true }), 1],
  ['sheets listed in reverse order', 'a.xlsx', xlsx([{ name: 'Funds', rows: mfRows('Ravi Kumar', '2026-12-17', priMF) }, { name: 'Shares', rows: okRows }], { reverse: true }), 3],
  ['upper-case paths', 'a.xlsx', xlsx([{ name: 'S', rows: okRows }], { upper: true }), 1],
  ['phonetic text in shared strings', 'a.xlsx', xlsx([{ name: 'S', rows: okRows }], { phonetic: true }), 1],
  ['amounts as text with ₹, commas, NBSP, unicode minus', 'a.xlsx', xlsx([{ name: 'S', rows: [['Scheme Name', 'Units', 'Invested Value', 'Current Value'], ['Alpha Flexi Cap Fund', '1,234.5', '₹ 1,00,000.00', 'Rs. 1,25,000'], ['Beta Midcap Fund', '10', '(5,000)', '−'], ['Gamma Hybrid Fund', '5', '1000', '#N/A']] }]), 3],
  ['date cells, bool and error cells', 'a.xlsx', xlsx([{ name: 'S', rows: [['As on', { raw: '<c r="@" t="d"><v>2026-12-17T00:00:00</v></c>' }], ['Stock Name', 'Quantity', 'Closing value', 'Flag'], ['ALPHA', 1, 100, { raw: '<c r="@" t="b"><v>1</v></c>' }], ['BETA', 2, { raw: '<c r="@" t="e"><v>#DIV/0!</v></c>' }, '']] }]), 2],
  ['huge column and row numbers', 'a.xlsx', xlsx([{ name: 'S', rows: [...okRows, [{ raw: '<c r="XFD7"><v>1</v></c>' }], [{ raw: '<c r="A999999" t="inlineStr"><is><t>far</t></is></c>' }]] }]), 1],
  ['cells without r= positions', 'a.xlsx', zip([['xl/worksheets/sheet1.xml', '<worksheet><sheetData><row><c t="inlineStr"><is><t>Stock Name</t></is></c><c t="inlineStr"><is><t>Quantity</t></is></c><c t="inlineStr"><is><t>Closing value</t></is></c></row><row><c t="inlineStr"><is><t>ALPHA</t></is></c><c><v>3</v></c><c><v>300</v></c></row></sheetData></worksheet>']]), 1],
  ['broken XML in one sheet, good second sheet', 'a.xlsx', zip([['xl/worksheets/sheet1.xml', '<worksheet><sheetData><row><c>'], ['xl/worksheets/sheet2.xml', '<worksheet><sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>Stock Name</t></is></c><c r="B1" t="inlineStr"><is><t>Closing value</t></is></c></row><row r="2"><c r="A2" t="inlineStr"><is><t>ALPHA</t></is></c><c r="B2"><v>500</v></c></row></sheetData></worksheet>']]), 1],
  ['shared string index out of range', 'a.xlsx', zip([['xl/worksheets/sheet1.xml', '<worksheet><sheetData><row r="1"><c r="A1" t="s"><v>99</v></c><c r="B1" t="inlineStr"><is><t>Stock Name</t></is></c><c r="C1" t="inlineStr"><is><t>Closing value</t></is></c></row><row r="2"><c r="B2" t="inlineStr"><is><t>ALPHA</t></is></c><c r="C2"><v>5</v></c></row></sheetData></worksheet>']]), 1],
  ['csv: BOM, semicolons, quoted commas and a line break in a name', 'a.csv', csv('﻿Scheme Name;Units;Current Value\n"Alpha, Flexi\nCap Fund";10;"1.000"\nBeta Fund;5;500\n'), 2],
  ['csv in UTF-16', 'a.csv', u16('Stock Name\tQuantity\tClosing value\r\nALPHA\t1\t100\r\n'), 1],
  ['csv: totals row, zero units, repeated heading and notes', 'a.csv', csv('Stock Name,Quantity,Closing value\nALPHA,1,100\nStock Name,Quantity,Closing value\nBETA,0,0\nTotal,,100\n"Disclaimer: values are indicative",,\n'), 1],
  ['csv: columns in another order with extra columns', 'a.csv', csv('Sector,Closing value,P&L %,ISIN,Quantity,Stock Name,Day change\nAuto,1500,5%,INE000A01011,10,ALPHA,1%\n'), 1],
  ['a transactions file', 'orders.csv', csv('Order Date,Scheme Name,Transaction Type,Units,Amount\n01-12-2026,Alpha Fund,BUY,10,1000\n'), 'any'],
  ['one cell only', 'a.csv', csv('hello'), 'err'],
  ['plain text that is not a table', 'a.txt', csv('This is not a statement.\nJust some words here, and there.\n'), 'any'],
  ['stocks file with ETFs, silver, a gold bond and a bond named "null"', 'a.xlsx', xlsx([{ name: 'S', rows: stocksRows('Priya Kumar', '16-12-2026', [['ABC GOLD ETF', 'INF000K01AB1', 10, 60, 70], ['ABCPRAMC - ABCSILVE', 'INF000K01AC2', 20, 80, 90], ['NIP IND ETF NIFTY BEES', 'INF000K01AD3', 5, 250, 280], ['SGBJUN31 2.50% GOLDBONDS2031', 'IN0020230001', 1, 5000, 7000], ['null', 'INE00XO07025', 2, 1000, 1010], ['ALPHA MOTORS LTD', 'INE000A01011', 1, 1000, 1500]]) }]), 6, 'gold,bonds,silver,stocks,eqmf,gold'], // v7: kinds: silver and exchange bonds have their own kinds
  ['5,000 rows', 'big.csv', csv('Stock Name,Quantity,Closing value\n' + Array.from({ length: 5000 }, (_, i) => `S${i},1,${i + 1}`).join('\n')), 5000],
];

app.whenReady().then(() => main().catch(e => { console.log('FAIL crashed: ' + (e && e.stack || e)); app.exit(1) }));
setTimeout(() => { console.log('FAIL timed out'); app.exit(1) }, 240000);
async function main() {
  await sleep(300); const win = BrowserWindow.getAllWindows()[0], wc = win.webContents, errors = [];
  wc.on('console-message', e => { if (e.level === 'error' || e.level === 3) errors.push(e.message) });
  if (wc.isLoading()) await new Promise(r => wc.once('did-finish-load', r)); await sleep(800);
  const js = c => wc.executeJavaScript(`(async()=>{${c}})()`, true);
  if (OUT) shot = async name => { await js(`window.scrollTo(0,0); const e=document.querySelector('.up-card'); if(e) e.scrollIntoView({block:'start'}); return 1`); await sleep(250); fs.writeFileSync(path.join(OUT, name + '.png'), (await wc.capturePage()).toPNG()) };
  const put = (f, name) => `await impLoad(new File([Uint8Array.from(atob('${Buffer.from(f).toString('base64')}'),c=>c.charCodeAt(0))],${JSON.stringify(name)}));`;
  // a family of two, no sample
  await js(`window.confirm=()=>true; document.querySelector('[data-ob=look]').click(); await new Promise(r=>setTimeout(r,200));
    state=defaults(); state.members=[{id:'mR',name:'Ravi Kumar',rel:'self',birth:1985,retire:60,risk:'moderate',income:0},{id:'mP',name:'Priya',rel:'spouse',birth:1988,retire:60,risk:'moderate',income:0}];
    if(state.onboard) state.onboard=null; save(); tab='data'; sub.data='assets'; render(); return 1`);
  const look = `if(imp&&imp.err) return {err:imp.err, items:0, sum:''}; const c=impCalc(); return {err:imp.err||'', owner:imp.owner, auto:!!imp.auto, holder:imp.meta&&imp.meta.holder, date:imp.meta&&imp.meta.date?new Date(imp.meta.date).toLocaleDateString('en-CA'):'', items:c.items.length, good:c.good.length, bad:c.bad, upd:c.upd, add:c.add, gone:c.gone.length, older:c.older.size, off:c.off.length, cls:c.items.map(x=>impClass(x)).join(','), names:c.items.map(x=>x.name).join('|'), sum:document.querySelector('#upSum')?document.querySelector('#upSum').innerText:''}`;
  const load = async (f, name) => JSON.parse(await js(`${put(f, name)} render(); return JSON.stringify((()=>{${look}})());`));
  const hold = async () => JSON.parse(await js(`return JSON.stringify(state.holdings.map(h=>({o:h.owner,n:h.name,c:h.cls,v:h.value,a:h.asOf?new Date(h.asOf).toLocaleDateString('en-CA'):'',f:(h.imp&&h.imp.folios||[]).length,gone:!!(h.imp&&h.imp.gone),cat:h.imp&&h.imp.cat||''})))`));
  const apply = () => js(`applyImport(); await new Promise(r=>setTimeout(r,50)); return JSON.stringify(imp&&imp.done?{upd:imp.done.upd,add:imp.done.add,kept:imp.done.kept}:null)`).then(JSON.parse);

  // 1. Ravi's shares: whose, date, total, kept with
  let r = await load(files.ravStocks.b, files.ravStocks.name);
  ok(!r.err && r.items === 3 && r.bad === 0, 'stocks: 3 shares read', r);
  ok(r.owner === 'mR' && r.auto, 'stocks: Ravi picked from the name in the file', r);
  ok(r.date === '2026-12-16', 'stocks: date "as on 16-12-2026" read', r.date);
  ok(r.off === 0, 'stocks: rows add up to the file total', r);
  ok(await js(`return imp.held`) === 'Groww', 'stocks: kept with Groww');
  ok((await apply()).add === 3, 'stocks: 3 added');

  // 2. Ravi's funds (older month, deflated file): lots added together, classes, date from the sheet
  r = await load(files.ravMF1.b, files.ravMF1.name);
  ok(r.items === 5 && r.owner === 'mR', 'funds: 7 lots become 5 funds, Ravi picked', r);
  ok(r.cls === 'eqmf,eqmf,hybmf,debtmf,eqmf' || r.cls.split(',').sort().join() === 'debtmf,eqmf,eqmf,eqmf,hybmf', 'funds: arbitrage counted as fixed income, hybrid as hybrid', r.cls);
  ok(r.date === '2026-11-17' && r.off === 0, 'funds: date and total', r);
  await apply();
  let H = await hold();
  ok(H.filter(h => h.o === 'mR').length === 8, 'Ravi has 3 shares + 5 funds', H.length);
  ok(H.find(h => h.n.startsWith('Alpha Flexi')).f === 2 && H.find(h => h.n.startsWith('Alpha Flexi')).cat === 'Equity', 'every folio and the category kept', H.find(h => h.n.startsWith('Alpha Flexi')));
  ok(H.find(h => h.n.startsWith('Alpha Flexi')).a === '2026-11-17', 'value dated to the statement, not today', H.find(h => h.n.startsWith('Alpha Flexi')).a);
  // v6 (F12): direct or regular, growth or IDCW, read from the fund's name and kept with the import
  ok(await js(`const h=state.holdings.find(h=>h.owner==='mR'&&/^Alpha Flexi/.test(h.name)); return h.imp.plan==='direct'&&h.imp.opt==='growth'&&mfName(h)==='Alpha Flexi Cap Fund'`), 'F12: "Direct Growth" read from the fund name; name shown without it');

  // 3. Priya's funds: her name (with "Mrs.") picks her; same fund as Ravi stays separate
  r = await load(files.priMF.b, files.priMF.name);
  await shot('imp-1-priya-picked-by-name');
  ok(r.owner === 'mP' && r.auto && r.add === 2 && r.upd === 0, 'Priya: picked by name, 2 new, nothing of Ravi touched', r);
  await apply(); H = await hold();
  ok(H.filter(h => h.o === 'mP').length === 2 && H.filter(h => h.n.startsWith('Alpha Flexi')).length === 2, 'Alpha fund kept once for each person');

  // 4. choosing the wrong person warns
  r = await load(files.priMF.b, files.priMF.name); await js(`imp.owner='mR'; imp.auto=false; render(); return 1`);
  r = JSON.parse(await js(`return JSON.stringify((()=>{${look}})());`));
  ok(/looks like Priya/.test(r.sum), 'wrong person chosen: "looks like Priya" warning', r.sum);
  await js(`imp=null; render(); return 1`);

  // 5. Ravi's next month: updates, a new SIP lot folds in, sold fund flagged, no duplicates
  r = await load(files.ravMF2.b, files.ravMF2.name);
  ok(r.upd === 4 && r.add === 0 && r.gone === 1 && r.older === 0, 'next month: 4 updated, 0 new, 1 sold flagged', r);
  await apply(); H = await hold();
  const alpha = H.find(h => h.o === 'mR' && h.n.startsWith('Alpha Flexi'));
  ok(alpha.v === 194100 && alpha.f === 3 && alpha.a >= '2026-12-16', 'Alpha updated: 3 lots added up, new date', alpha);
  ok(H.find(h => h.n.startsWith('Delta')).gone, 'sold fund marked "not in your latest statement"');
  ok(H.filter(h => h.o === 'mR').length === 8, 'still no duplicates for Ravi');

  // 6. an older file again: newer figures are kept, nothing flagged as sold
  r = await load(files.ravMF1.b, files.ravMF1.name);
  ok(r.older === 5 && r.upd === 0 && r.gone === 0, 'older file: 4 newer + 1 sold kept as they are, none updated', r);
  ok(!/not ticked/.test(r.sum), 'older file: does not call kept rows "not ticked"', r.sum);
  ok(/older than what you have/.test(r.sum), 'older file: says so', r.sum);
  await shot('imp-2-older-file');
  await js(`imp.older=true; return 1`); ok(JSON.parse(await js(`return JSON.stringify(impCalc().upd)`)) === 5, 'older file: can still replace when asked');
  await js(`imp=null; render(); return 1`);

  // 7. the file's own total does not match the rows
  r = await load(files.badTotal.b, files.badTotal.name);
  ok(r.off === 1 && /totals do not match/.test(r.sum), 'total mismatch is shown', r);
  await shot('imp-3-total-mismatch');
  await js(`imp=null; render(); return 1`);

  // 8. undo takes back one upload
  const before = JSON.stringify(await hold());
  r = await load(files.ravStocks.b.length ? xlsx([{ name: 'S', rows: stocksRows('Ravi Kumar', '18-12-2026', [['ALPHA MOTORS LTD', 'INE000A01011', 100, 1000, 9999], ['NEW CO LTD', 'INE000N01019', 1, 10, 10]]) }]) : null, 'Stocks_18-12-2026.xlsx');
  const done = await apply(); ok(done.upd === 1 && done.add === 1, 'undo test: 1 updated, 1 added', done);
  await js(`impUndo(imp.done.job); return 1`);
  ok(JSON.stringify(await hold()) === before, 'undo puts every figure back');

  // 9. saved and loaded again: folios and dates survive
  wc.reload(); await new Promise(res => wc.once('did-finish-load', res)); await sleep(800);
  H = await hold(); ok(H.find(h => h.o === 'mR' && h.n.startsWith('Alpha Flexi')).f === 3, 'folios kept after reload');
  ok(H.find(h => h.n.startsWith('Delta')).gone, 'sold flag kept after reload');
  await js(`if(typeof setupV!=='undefined') setupV=null; tab='data'; sub.data='assets'; render(); return 1`);

  // 9b. v6 (R19): import history per person; the undone upload is not in it; never the file name
  let L = JSON.parse(await js(`return JSON.stringify(state.impLog||[])`));
  ok(L.filter(x => x.owner === 'mR').length === 3 && L.filter(x => x.owner === 'mP').length === 1, 'history: 3 imports for Ravi, 1 for Priya (undone one left out)', L.map(x => x.owner + ':' + x.kinds));
  ok(!JSON.stringify(L).includes('.xlsx'), 'history: no file names kept');
  ok(/figures are fresh|need(s)? a look/.test(await js(`return freshStrip()`)), 'Home strip: how fresh the family’s figures are (one family strip, p3-fresh)');

  // 9c. v6 (F14): a fund missing from two newer statements is offered for removal, with undo
  await js(`const h=state.holdings.find(h=>/^Delta/.test(h.name)); h.imp.goneAt-=10*864e5; save(); return 1`);
  r = await load(files.ravMF2.b, files.ravMF2.name); await apply();
  ok(await js(`return state.holdings.find(h=>/^Delta/.test(h.name)).imp.goneN`) === 2, 'F14: Delta missing from 2 statements');
  await js(`imp=null; tab='data'; sub.data='assets'; render(); return 1`);
  ok(await js(`const b=document.querySelector('[data-mfgone=sold]'); return !!b&&b.textContent==='Remove it'`), 'F14: "Remove it" offered first');
  await js(`document.querySelector('[data-mfgone=sold]').click(); await new Promise(r=>setTimeout(r,120)); return 1`);
  ok(!(await js(`return state.holdings.some(h=>/^Delta/.test(h.name))`)), 'F14: removed');
  await js(`const u=document.querySelector('#toasts .toast[data-kind=undo] .lnk'); if(u) u.click(); await new Promise(r=>setTimeout(r,120)); return 1`);
  ok(await js(`return state.holdings.some(h=>/^Delta/.test(h.name))`), 'F14: undo brings it back');
  ok(JSON.parse(await js(`return JSON.stringify(state.impLog)`)).filter(x => x.owner === 'mR').length === 4, 'history: re-import added');

  // 9d. v6 (F10): a CAMS / KFintech style export: NAV date on each row, "Unit Balance", plan and option in the name
  r = await load(csv('Investor Name,Priya\n\nScheme Name,Folio No,Unit Balance,NAV,NAV Date,Market Value,Cost Value\nTheta Corporate Bond Fund - Regular Plan - IDCW,7700001,1000,25.5,15-Dec-2026,25500,24000\nIota Large Cap Fund - Direct Plan - Growth,7700002,100,90,15-Dec-2026,9000,8000\n'), 'cams.csv');
  ok(!r.err && r.items === 2 && r.date === '2026-12-15', 'CAMS: 2 funds read, date from the NAV date column', r);
  await js(`imp.owner='mP'; return 1`); await apply();
  ok(await js(`const h=state.holdings.find(h=>/^Theta/.test(h.name)); return !!h&&mfPlan(h)[0]==='regular'&&mfOpt(h)[0]==='idcw'&&h.qty===1000&&h.invested===24000`), 'CAMS: regular plan, IDCW, units and cost read');
  await js(`imp=null; render(); return 1`);

  // 10. several files in one go: the queue
  await js(`await impLoad(new File([Uint8Array.from(atob('${files.priMF.b.toString('base64')}'),c=>c.charCodeAt(0))],'one.xlsx'),[new File([Uint8Array.from(atob('${files.ravStocks.b.toString('base64')}'),c=>c.charCodeAt(0))],'two.xlsx')]); render(); return 1`);
  const qv = await js(`const e=document.querySelector('.up-card'); return e?e.innerText:'NO CARD tab='+tab+' imp='+JSON.stringify(imp&&{e:imp.err,f:imp.fileName,q:(imp.queue||[]).length})+' main='+document.querySelector('#main').innerText.slice(0,200)`);
  ok(/1 more file/.test(qv), 'queue: "1 more file after this one"', qv.slice(0, 300));
  await apply(); await js(`render(); return 1`); await shot('imp-4-next-file'); ok(/Next file/.test(await js(`render(); const e=document.querySelector('.up-card'); return e?e.innerText:'NO CARD'`)), 'queue: Next file button after adding');
  await js(`document.querySelector('[data-act=impNext]').click(); await new Promise(r=>setTimeout(r,300)); return 1`);
  ok(await js(`return imp&&imp.fileName`) === 'two.xlsx', 'queue: next file opens');
  await js(`imp=null; render(); return 1`);

  /* ---------- p3-cas: statement PDFs (made-up, written by fixtures/make-cas-madeup.js) ---------- */
  {
    const P = require('./fixtures/make-cas-madeup.js').make(), PW = P.camsPriyaLocked.password;
    const fileJs = (f, name) => `new File([Uint8Array.from(atob('${Buffer.from(f).toString('base64')}'),c=>c.charCodeAt(0))],${JSON.stringify(name)},{type:'application/pdf'})`;
    const until = async (cond, ms = 15000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await js(`return !!(${cond})`)) return true; await sleep(100) } return false };
    const pick = async (f, name) => { await js(`cas=null; POL.step=null; POL.d=null; POL.err=''; polPick(${fileJs(f, name)}); return 1`); };
    const view = () => js(`return JSON.stringify(cas&&{files:cas.files.map(f=>({kind:f.kind,holder:f.holder,owner:f.owner,from:f.from?isoOf(f.from):'',to:f.to?isoOf(f.to):'',bad:f.bad.length,items:f.items.map(x=>({n:x.name,isin:x.isin,u:x.units,v:Math.round(x.value),c:Math.round(x.cost||0),tx:x.tx.length,sip:x.tx.filter(t=>t.kind==='sip').length,sell:x.tx.filter(t=>t.kind==='sell').length,nom:x.nom,ok:x.ok,open:x.open,cls:casClass(x)}))})),lock:!!cas.lock,err:cas.lock&&cas.lock.err,skip:cas.skip,reading:cas.reading})`).then(JSON.parse);
    // a PDF that is not a statement goes on, unchanged, to the policy reader
    await pick(P.letter.bytes, P.letter.name);
    ok(await until(`POL.step&&POL.step!=='read'`), 'cas: a made-up letter PDF goes to the policy reader');
    ok(await js(`return cas===null`), 'cas: the letter is not claimed as a statement');
    await js(`POL.step=null; POL.d=null; render(); return 1`);
    // a locked PDF whose name does not say statement: also left to the policy reader (which says it is locked)
    await pick(P.letterLocked.bytes, P.letterLocked.name);
    ok(await until(`POL.step==='err'`) && await js(`return POL.err==='locked'&&cas===null`), 'cas: a locked non-statement PDF goes to the policy reader');
    await js(`POL.step=null; POL.err=''; render(); return 1`);
    // the registrars' detailed statement, dropped
    await pick(P.camsRavi.bytes, P.camsRavi.name);
    ok(await until(`cas&&cas.files.length&&!cas.reading`), 'cas: CAMS/KFintech statement claimed and read');
    let v = await view(), f0 = v.files[0] || { items: [] };
    ok(f0.kind === 'mf' && f0.holder === 'Ravi Kumar' && f0.owner === 'mR' && f0.from === '2018-04-01' && f0.to === '2026-12-15', 'cas: layout, holder (Ravi picked), dates', f0);
    const A = f0.items.find(x => /^Alpha Nifty/.test(x.n)) || {}, B = f0.items.find(x => /^Beta Midcap/.test(x.n)) || {};
    ok(f0.items.length === 2 && A.isin === 'INF000A01AA1' && A.sip === 105 && A.tx === 105 && A.ok && A.open === 0, 'cas: fund A: ISIN, 105 SIPs since Apr 2018, units add up', A);
    ok(B.sip === 72 && B.sell === 1 && B.ok, 'cas: fund B: 72 SIPs and one withdrawal, units add up', B);
    ok(Math.abs(A.v + B.v - P.camsRavi.total) <= 2 && JSON.stringify(A.nom) === '["Priya Kumar"]' && f0.bad === 0, 'cas: worth matches the statement, nominee read, nothing unread', { got: A.v + B.v, want: P.camsRavi.total });
    ok(await js(`return /Here is what Roots found/.test(document.querySelector('#main').innerText)&&tab==='data'&&sub.data==='stmts'`), 'cas: review shown on Investments › Statements');
    await shot('cas-1-review');
    // the locked statement: asks for the password, a wrong one is refused, the right one opens it; the password is never kept
    await js(`polPick(${fileJs(P.camsPriyaLocked.bytes, P.camsPriyaLocked.name)}); return 1`);
    ok(await until(`cas&&cas.lock&&!cas.reading`), 'cas: a locked statement asks for its password');
    ok(await js(`return !!document.querySelector('#casPw')&&/This statement is locked/.test(document.querySelector('#main').innerText)`), 'cas: password box shown');
    await shot('cas-2-locked');
    await js(`document.querySelector('#casPw').value='WRONG1234X'; document.querySelector('[data-act=casUnlock]').click(); return 1`);
    ok(await until(`cas.lock&&cas.lock.err==='wrong'`), 'cas: a wrong password is refused');
    await js(`document.querySelector('#casPw').value=${JSON.stringify(PW)}; document.querySelector('#casPw').dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true})); return 1`);
    ok(await until(`!cas.lock&&cas.files.length===2`), 'cas: the right password opens it');
    v = await view(); const f1 = v.files[1] || { items: [] }, G = f1.items.find(x => /^Gamma/.test(x.n)) || {}, D = f1.items.find(x => /^Delta/.test(x.n)) || {};
    ok(f1.owner === 'mP' && G.sip === 56 && D.sip === 56 && JSON.stringify(D.nom) === '[]' && f1.bad === 1, 'cas: Priya’s 2 funds, 56 SIPs each, Delta has no nominee, 1 line not read', f1);
    const leak = await js(`const p=${JSON.stringify(PW)}; return [JSON.stringify(state),document.documentElement.outerHTML,JSON.stringify(localStorage),JSON.stringify(cas,(k,x)=>k==='bytes'?undefined:x)].some(s=>s.includes(p))`);
    ok(!leak, 'cas: the password is not in the record, the page, localStorage or the review');
    // the demat statement, through Import statement
    await js(`await impLoad(${fileJs(P.nsdl.bytes, P.nsdl.name)}); return 1`);
    v = await view(); const f2 = v.files[2] || { items: [] };
    ok(f2.kind === 'demat' && f2.owner === 'mR' && f2.to === '2026-11-30' && f2.items.length === 5 && Math.abs(f2.items.reduce((s, x) => s + x.v, 0) - P.nsdl.total) <= 2, 'cas: NSDL statement: 4 shares and 1 fund, worth adds up, Ravi', f2);
    ok((f2.items.find(x => x.isin === 'INF000E01AE5') || {}).cls === 'gold' && (f2.items.find(x => x.isin === 'INF000E01AE5') || {}).c === 50020, 'cas: the gold fund in the demat account is gold, with its cost');
    let c = JSON.parse(await js(`const c=casCalc(); return JSON.stringify({need:c.need,n:c.nBuy,s:c.rows.map(R=>R.s),upd:c.rows.filter(R=>R.s==='match').map(R=>R.x.isin)})`));
    ok(c.need === 0 && c.n === 105 + 72 + 56 + 56 && c.s.filter(x => x === 'newer').length === 3, 'cas: 289 purchases; 3 shares already in Roots from a newer file keep their newer figures', c);
    const alphaV = await js(`return state.holdings.find(h=>h.isin==='INE000A01011').value`);
    await shot('cas-3-three-statements');
    // Add all
    const canon = `const C=x=>Array.isArray(x)?x.map(C):x&&typeof x==='object'?Object.keys(x).sort().reduce((o,k)=>(o[k]=C(x[k]),o),{}):x; return JSON.stringify(C({h:state.holdings,t:state.txns||[],l:state.impLog||[],g:state.goals}))`;
    const before = await js(canon);
    await js(`document.querySelector('[data-act=casAdd]').click(); await new Promise(r=>setTimeout(r,100)); window.__casJob=cas&&cas.done; return 1`);
    ok(await js(`return !!(cas.done&&cas.done.hd&&state.hdFiles&&state.hdFiles.statement)`), 'p3-lead: a statement PDF tells the file alerts what came in');
    const after = JSON.parse(await js(`return JSON.stringify({done:cas&&cas.done&&{upd:cas.done.upd,add:cas.done.add,tx:cas.done.tx,nom:cas.done.nom},a:(()=>{const h=state.holdings.find(h=>h.isin==='INF000A01AA1'); return h&&{v:h.value,q:h.qty,src:h.src,o:h.owner,nom:h.nominee,ns:h.nomStatus,m:h.monthly,since:h.since,cls:h.cls,plan:h.imp.plan,ret:retOf(h.id)}})(),d:(()=>{const h=state.holdings.find(h=>h.isin==='INF000D01DD4'); return h&&{ns:h.nomStatus,o:h.owner,plan:mfPlan(h)[0]}})(),tx:(state.txns||[]).filter(t=>t.src==='statement').length})`));
    ok(after.done && after.done.tx === 290 && after.tx === 290, 'cas: 289 purchases and 1 withdrawal kept in state.txns', after.done);
    ok(after.a && after.a.o === 'mR' && after.a.src.how === 'statement' && after.a.src.at === '2026-12-15' && after.a.since === '2018-04-05' && after.a.m === 25000 && after.a.cls === 'eqmf' && after.a.plan === 'direct', 'cas: fund A added: statement date, started Apr 2018, SIP ₹25,000, Direct', after.a);
    ok(after.a && after.a.ret && after.a.ret.rate > 0.03 && after.a.ret.rate < 0.2 && !after.a.ret.approx, 'cas: yearly return worked out from the real purchases', after.a && after.a.ret);
    ok(after.a && after.a.nom === 'Priya Kumar' && after.a.ns === 'named' && after.d && after.d.ns === 'none' && after.d.plan === 'regular', 'cas: nominees noted; no nominee marked; Regular plan seen', { a: after.a && after.a.nom, d: after.d });
    ok(await js(`const h=state.holdings.find(h=>h.isin==='INE000A01011'); return !!h&&h.value===${alphaV}&&h.src.at!=='2026-11-30'&&h.nominee==='Priya Kumar'`), 'cas: a share with newer figures keeps them; its nominee is noted');
    ok(await js(`const h=state.holdings.find(h=>h.isin==='INE000D01014'); return !!h&&h.value===Math.round(800*96.4)&&h.src.at==='2026-11-30'&&h.qty===800&&h.cls==='stocks'&&h.ref==='Demat account ending 2345'`), 'cas: a new share added from the demat statement, dated 30 Nov');
    ok(await js(`return (state.impLog||[]).filter(x=>x.held==='Statement PDF').length`) === 2, 'cas: import history: one line for each person');
    await shot('cas-4-done');
    // re-reading the same statement: everything matches, no new holdings, no doubled purchases
    await pick(P.camsRavi.bytes, P.camsRavi.name); await until(`cas&&cas.files.length&&!cas.reading`);
    c = JSON.parse(await js(`const c=casCalc(); return JSON.stringify(c.rows.map(R=>R.s))`));
    ok(c.length === 2 && c.every(s => s === 'match'), 'cas: same statement again: both funds match', c);
    const nH = await js(`return state.holdings.length`);
    await js(`casApply(); await new Promise(r=>setTimeout(r,50)); return 1`);
    ok(await js(`return (state.txns||[]).filter(t=>t.src==='statement').length`) === 290 && await js(`return state.holdings.length`) === nH, 'cas: same statement again: no new holdings, purchases not doubled');
    // undo, twice: every holding, transaction, goal and history line is back as it was
    await js(`casUndo(cas.done); casUndo(window.__casJob); return 1`);
    ok(await js(canon) === before, 'cas: undo puts everything back');
    // a line the family typed in: Roots asks before putting the funds in its place, and the goal money follows
    await js(`const t={id:'tIdx',owner:'mR',cls:'eqmf',name:'Index fund SIPs',value:5000000,monthly:40000,stepup:null,ret:null}; state.holdings.push(t);
      state.goals.push({id:'gCas',owner:'',name:'Made-up goal',today:500000,year:YEAR+5,infl:null,pot:{from:[{h:'tIdx',amt:200000}],pri:'must'}}); save(); return 1`);
    await pick(P.camsRavi.bytes, P.camsRavi.name); await until(`cas&&cas.files.length&&!cas.reading`);
    c = JSON.parse(await js(`const c=casCalc(); return JSON.stringify({need:c.need,q:c.q.map(q=>q.h.name),dis:document.querySelector('[data-act=casAdd]').disabled,txt:document.querySelector('.cas-chk')?document.querySelector('.cas-chk').innerText:''})`));
    ok(c.need === 1 && c.q[0] === 'Index fund SIPs' && c.dis && /look like the line you typed in/.test(c.txt), 'cas: typed line: asks first, Add all waits', c);
    await shot('cas-5-typed-line');
    await js(`document.querySelector('[data-act=casAns][data-v=replace]').click(); await new Promise(r=>setTimeout(r,30)); document.querySelector('[data-act=casAdd]').click(); await new Promise(r=>setTimeout(r,80)); return 1`);
    c = JSON.parse(await js(`const g=state.goals.find(g=>g.id==='gCas'), h=state.holdings.find(h=>h.id===g.pot.from[0].h); return JSON.stringify({gone:!state.holdings.some(h=>h.id==='tIdx'),to:h&&h.isin,rep:cas.done&&cas.done.rep})`));
    ok(c.gone && c.to === 'INF000A01AA1' && c.rep === 1, 'cas: typed line replaced; the goal’s money now comes from the biggest fund', c);
    await js(`casUndo(cas.done); return 1`);
    ok(await js(`return state.holdings.some(h=>h.id==='tIdx')&&state.goals.find(g=>g.id==='gCas').pot.from[0].h==='tIdx'&&!state.holdings.some(h=>h.isin==='INF000A01AA1')`), 'cas: undo brings the typed line and the goal link back');
    await js(`state.holdings=state.holdings.filter(h=>h.id!=='tIdx'); state.goals=state.goals.filter(g=>g.id!=='gCas'); save(); return 1`);
    // shares from the demat statement onto the one line the family typed in, for a family of one
    const keep = await js(`window.__keep=JSON.stringify(state); state=defaults(); state.members=[{id:'mO',name:'Ravi Kumar',rel:'self',birth:1985,retire:60,risk:'moderate',income:0}];
      state.holdings=[{id:'hS',owner:'mO',cls:'stocks',name:'Shares bought directly',value:500000,monthly:0,stepup:null,ret:null}]; save(); cas=null; render(); return 1`);
    await js(`await impLoad(${fileJs(P.nsdl.bytes, P.nsdl.name)}); return 1`);
    c = JSON.parse(await js(`const c=casCalc(); return JSON.stringify(c.rows.map(R=>R.s))`));
    ok(c.filter(s => s === 'group').length === 4 && c.filter(s => s === 'new').length === 1, 'cas: 4 shares match the typed line, the gold fund is new', c);
    await shot('cas-6-shares-typed');
    await js(`casApply(); return 1`);
    ok(await js(`const h=state.holdings.find(h=>h.id==='hS'); return h.value===Math.round(120*1520.5+300*410.25+45*2610+800*96.4)&&h.name==='Shares bought directly'&&h.src.how==='statement'&&h.nominee==='Priya Kumar'&&state.holdings.length===2`), 'cas: the typed line takes the demat total and keeps its name; nominee noted');
    await js(`state=hydrate(JSON.parse(window.__keep)); save(); cas=null; tab='data'; sub.data='assets'; render(); return 1`);
    // a statement on the sample family is not read into it
    await js(`const k=state; state=sample(); polPick(${fileJs(P.camsRavi.bytes, P.camsRavi.name)}); await new Promise(r=>setTimeout(r,1500)); window.__s=cas===null&&!POL.step; state=k; render(); return 1`);
    ok(await js(`return window.__s`), 'cas: the sample family is left as it is');
  }

  // 11. odd and broken files
  for (const [label, name, bytes, want, cls] of odd) {
    let res; try { res = await load(bytes, name) } catch (e) { res = { threw: String(e) } }
    const pass = !res.threw && (want === 'err' ? !!res.err : want === 'any' ? true : !res.err && res.items === want) && (!cls || res.cls === cls);
    ok(pass, 'odd file: ' + label, res.threw || { err: res.err, items: res.items, bad: res.bad, cls: res.cls });
    await js(`render(); return 1`);
  }

  /* ---------- p3-imports (I1-A, I2-B): EPF passbook, NPS statement, bank statements, tradebook. Made-up files only:
     desktop/fixtures/make-madeup.js writes them (the PDFs are made in memory here, so nothing binary is kept in git). ---------- */
  {
    const F = require('./fixtures/make-madeup.js'), b64 = n => Buffer.from(F.files[n] || n).toString('base64');
    const file = (n, buf) => `new File([Uint8Array.from(atob('${buf ? Buffer.from(buf).toString('base64') : b64(n)}'),c=>c.charCodeAt(0))],${JSON.stringify(n)})`;
    const H = n => `state.holdings.find(h=>h.name===${JSON.stringify(n)})`;
    await js(`inx=null; inLot=null; imp=null; state=sample(); state.sample=false; state.onboard=null; save(); tab='data'; sub.data='assets'; render(); return 1`);
    // 1. three PDFs dropped at once, first a PDF: the drop keeps all three and polPick passes them to one review
    const files = ['epf-passbook-madeup.pdf', 'nps-statement-madeup.pdf', 'bank-statement-madeup.pdf'];
    await js(`const fs=[${files.map(n => file(n)).join(',')}]; inDrop={at:Date.now(),files:fs,keys:fs.map(inFileKey)}; polPick(fs[0]);
      for(let i=0;i<200&&!(inx&&inx.files&&inx.files.length===3);i++) await new Promise(r=>setTimeout(r,50)); return 1`);
    let R = JSON.parse(await js(`return JSON.stringify({tab,sub:sub.data,pol:POL.step||'',files:inx.files.map(f=>({k:f.d.kind,err:f.d.err||'',h:f.h&&state.holdings.find(h=>h.id===f.h).name,v:f.d.value,put:f.d.put,mo:f.d.mo,eps:f.d.eps,uan:f.d.uan,ints:(f.d.int||[]).length,eq:f.d.eq,con:(f.d.con||[]).length,full:f.d.full,close:f.d.close,open:f.d.open,lines:(f.d.lines||[]).length,ok:f.d.ok,acct:f.d.acct,asOf:isoOf(f.d.asOf)}))})`));
    const [E, N, B] = R.files;
    ok(R.tab === 'data' && R.sub === 'stmts' && !R.pol, 'imports: three PDFs dropped together open one review in Statements, not Insurance', R);
    ok(E.k === 'epf' && E.h === 'Employer PF' && E.v === 1200000 && E.put === 900000 && E.uan === '4321' && E.ints === 12 && E.mo === 15001 && E.eps === 2083 && E.asOf === '2026-11-30', 'EPF passbook: ₹12 L, put in ₹9 L, 12 years of interest, ₹15,001 a month, EPS ₹2,083, matched to Employer PF', E);
    ok(N.k === 'nps' && N.h === 'NPS pension account' && N.v === 300000 && Math.abs(N.eq - .54) < 1e-9 && N.con === 48 && N.full, 'NPS statement: ₹3 L, 54% in shares, 48 contributions, matched by the ₹5,000 a month', N);
    ok(B.k === 'bank' && B.h === 'Savings account' && B.close === 300000 && B.open === 341100 && B.lines === 53 && B.ok && B.acct === '2210', 'bank PDF: 53 lines, ₹3,41,100 → ₹3,00,000 adds up, account ending 2210', B);
    R = JSON.parse(await js(`const f=inx.files.find(f=>f.d.kind==='bank'), s=inBankSum(f).s; return JSON.stringify({s,needs:inNeeds().map(n=>n.k.split(':')[0])})`));
    ok(R.s.in === 201500 && R.s.spend === 120600 && R.s.inv === 45000 && R.s.emi === 45000 && R.s.prem === 14000 && R.s.out === 18000, 'bank: in ₹2,01,500, spending ₹1,20,600, invested ₹45,000, EMI, premium, ₹18,000 not placed', R.s);
    ok(R.needs.join() === 'b,sp', 'bank: two checks, the ₹18,000 UPI payment and spending seen against typed', R.needs);
    const txt = await js(`render(); return document.querySelector('#inReview').innerText`);
    ok(/Here is what Roots found/.test(txt) && /₹18,00,000/.test(txt) && /Matches “Employer PF”/.test(txt) && /Shares \(scheme E\)/.test(txt) && /Spouse's account is not in Roots yet/.test(txt), 'review: values brought up to date ₹18,00,000, matches, scheme split, Spouse not yet in', txt.slice(0, 300));
    ok(!/undefined|NaN|\[object/.test(txt), 'review: no broken words');
    await shot('in-1-review'); if (OUT) { await js(`document.querySelector('#inReview .in-sec:nth-of-type(3)')?.scrollIntoView(); return 1`); await sleep(200); fs.writeFileSync(path.join(OUT, 'in-1b-review-bank.png'), (await wc.capturePage()).toPNG()) }
    // 2. Add all, with the UPI payment answered "Money lent"
    const k18 = await js(`return inNeeds().find(n=>n.k.startsWith('b:')).k`);
    await js(`inx.ans[${JSON.stringify(k18)}]='lent'; document.querySelector('[data-act=inAdd]').click(); await new Promise(r=>setTimeout(r,80)); return 1`);
    ok(await js(`return !!(inx&&inx.done&&inx.done.job.hd&&state.hdFiles&&state.hdFiles.statement)`), 'p3-lead: an EPF/NPS/bank statement tells the file alerts what came in');
    R = JSON.parse(await js(`const pf=${H('Employer PF')}, n=${H('NPS pension account')}, c=${H('Savings account')}; return JSON.stringify({pf:[pf.value,pf.invested,pf.src,pf.pf&&pf.pf.you,pf.pf&&pf.pf.er,pf.pf&&pf.pf.int.length],n:[n.value,n.invested,n.src,n.since,mixOf(n).equity],tx:state.txns.filter(t=>t.h===n.id&&t.imp).length,c:[c.value,c.ref],seen:(state.bankSeen||[]).map(b=>[b.ym,b.spend,b.lent,b.out,!!b.lines]),done:!!(inx&&inx.done)})`));
    ok(R.pf[0] === 1200000 && R.pf[1] === 900000 && R.pf[2].how === 'statement' && R.pf[2].at === '2026-11-30' && R.pf[3] === 670000 && R.pf[4] === 530000 && R.pf[5] === 12, 'Add all: PF ₹12 L from statement 30 Nov, your share ₹6.7 L, employer’s ₹5.3 L, interest by year', R.pf);
    ok(R.n[0] === 300000 && R.n[1] === 240000 && R.n[2].how === 'statement' && R.n[3] === '2021-01-10' && Math.abs(R.n[4] - .54) < 1e-9 && R.tx === 48, 'Add all: NPS ₹3 L, 48 contributions in state.txns, Our mix uses 54% in shares', R);
    ok(R.c[0] === 300000 && R.c[1] === 'Account ending 2210' && R.seen.length === 1 && R.seen[0][0] === '2026-11' && R.seen[0][1] === 120600 && R.seen[0][2] === 18000 && R.seen[0][3] === 0 && !R.seen[0][4], 'Add all: savings ₹3 L, a November summary only (no lines), ₹18,000 kept as money lent', R);
    ok(R.done, 'Add all: the done card shows');
    await js(`render(); return 1`); await shot('in-2-done');
    const io = await js(`tab='flow'; sub.flow='out'; render(); const c=document.querySelector('.in-seen'); return c?c.innerText:'NONE'`);
    ok(/School fees/.test(io) && /seen ₹1\.21\sL/.test(io) && /Your figure kept/.test(io), 'Income & spending › Money out: seen amounts under the typed ones', io.slice(0, 200));
    if (OUT) { await js(`window.scrollTo(0,0); return 1`); await sleep(200); fs.writeFileSync(path.join(OUT, 'in-3-money-out.png'), (await wc.capturePage()).toPNG()) }
    const hl = await js(`tab='data'; sub.data='assets'; render(); return [...document.querySelectorAll('#main tr')].map(t=>t.textContent).filter(t=>/Employer PF|NPS pension/.test(t)).join(' | ')`);
    ok(/your share ₹6\.7\s?L, employer’s ₹5\.3\s?L/.test(hl) && /54% in shares/.test(hl) && /statement 30 Nov/.test(hl), 'Holdings: PF parts, NPS split and “statement 30 Nov”', hl.slice(0, 300));
    // 3. Undo takes the whole import back
    await js(`inUndo(inx.done.job); return 1`);
    R = JSON.parse(await js(`const pf=${H('Employer PF')}, n=${H('NPS pension account')}; return JSON.stringify({pf:[pf.value,pf.invested,!!pf.pf],n:[n.value,!!n.nps,mixOf(n).equity],tx:state.txns.length,seen:(state.bankSeen||[]).length})`));
    ok(R.pf[0] === 1200000 && R.pf[1] === 900000 && !R.pf[2] && !R.n[1] && R.n[2] === .5 && R.tx === 0 && R.seen === 0, 'Undo: parts, transactions and the bank summary all go; NPS back to 50/50', R);
    // 4. the bank statement as CSV, by Import statement
    await js(`inx=null; await impLoad(${file('bank-statement-madeup.csv')}); return 1`);
    R = JSON.parse(await js(`const f=inx&&inx.files[0]; return JSON.stringify(f?{k:f.d.kind,how:f.how,close:f.d.close,n:f.d.lines.length,ok:f.d.ok,spend:inBankSum(f).s.spend}:null)`));
    ok(R && R.k === 'bank' && R.how === 'CSV' && R.close === 300000 && R.n === 53 && R.ok && R.spend === 120600, 'bank CSV: the same 53 lines and the same November', R);
    // keep each line
    await js(`inx.keep[inx.files[0].id]='lines'; document.querySelector('[data-act=inAdd]').click(); await new Promise(r=>setTimeout(r,60)); return 1`);
    ok(await js(`return (state.bankSeen||[])[0]&&state.bankSeen[0].lines.length`) === 53, 'bank: "keep each line" keeps the 53 lines');
    await js(`inUndo(inx.done.job); inx=null; return 1`);
    // 5. a locked bank statement: password box, wrong password, right password; the password is never kept
    await js(`await impLoad(${file('bank-statement-locked-madeup.pdf')}); render(); return 1`);
    ok(await js(`return !!(inx&&inx.pw)&&!!document.querySelector('#inPw')`), 'locked PDF: the password box shows');
    await shot('in-4-locked');
    await js(`await inUnlock('wrong-one'); return 1`);
    ok(/did not open/.test(await js(`return inx.pw&&inx.pw.err||''`)), 'locked PDF: a wrong password says so');
    await js(`await inUnlock(${JSON.stringify(F.password)}); return 1`);
    R = JSON.parse(await js(`const f=inx.files[0]; return JSON.stringify({pw:!!inx.pw,k:f&&f.d.kind,close:f&&f.d.close,kept:JSON.stringify(state).includes(${JSON.stringify(F.password)})||JSON.stringify(inx).includes(${JSON.stringify(F.password)})||Object.keys(localStorage).some(k=>String(localStorage.getItem(k)).includes(${JSON.stringify(F.password)}))})`));
    ok(!R.pw && R.k === 'bank' && R.close === 300000 && !R.kept, 'locked PDF: opens with its password, read, and the password is kept nowhere', R);
    await js(`inx=null; return 1`);
    // 6. what is not ours passes on unchanged: a policy paper to Insurance, a contract note says plainly it is not read yet
    await js(`polPick(${file('policy-madeup.pdf', F.policy())}); for(let i=0;i<100&&!POL.step;i++) await new Promise(r=>setTimeout(r,50)); return 1`);
    ok(await js(`return !!POL.step&&!inx&&tab==='data'&&sub.data==='cover'`), 'policy paper: still goes to Insurance');
    await js(`POL.step=''; POL.run++; inx=null; await impLoad(${file('contract-note-madeup.pdf')}); render(); return 1`);
    ok(/cannot read contract notes yet/.test(await js(`return document.querySelector('#main .in-card')?.innerText||''`)), 'contract note: recognised, and said plainly that it is not read yet');
    await js(`inx=null; return 1`);
    // 7. I2-B: the tradebook fills Buying lots; the family types what is missing, a split, and today's prices
    await js(`await impLoad(${file('tradebook-madeup.csv')}); return 1`);
    R = JSON.parse(await js(`const f=inx.files[0]; return JSON.stringify({k:f.d.kind,n:f.d.trades.length,needs:inNeeds().map(n=>n.k.split(':')[0]),add:document.querySelector('[data-act=inAdd]')?.disabled})`));
    ok(R.k === 'trade' && R.n === 6 && R.needs.join() === 'own,t', 'tradebook: 6 trades, asks whose, and lists the sale with no purchase', R);
    await js(`const s=document.querySelector('[data-inown]'); s.value=state.members.find(m=>m.name==='You').id; s.dispatchEvent(new Event('change',{bubbles:true})); await new Promise(r=>setTimeout(r,30)); document.querySelector('[data-act=inAdd]').click(); await new Promise(r=>setTimeout(r,60)); return 1`);
    R = JSON.parse(await js(`const h=${H('Shares we bought ourselves')}; return JSON.stringify({lot:inLot&&inLot.h===h.id,tx:state.txns.filter(t=>t.h===h.id&&t.src==='tradebook').length})`));
    ok(R.lot && R.tx === 6, 'tradebook: 6 lots on “Shares we bought ourselves”, and its Buying lots page opens', R);
    await js(`render(); return 1`); await shot('in-5-lots-from-file');
    // type the sold share's purchase, the share from a closed account, the split, and what is held today
    const typeLot = (sh, d, n, p) => js(`document.querySelector('[data-act=inLotNew]').click(); await new Promise(r=>setTimeout(r,20)); const f=document.querySelector('form[data-inlot]'); f.elements.sh.value=${JSON.stringify(sh)}; f.elements.d.value=${JSON.stringify(d)}; f.elements.n.value=${JSON.stringify(n)}; f.elements.p.value=${JSON.stringify(p)}; f.elements.sh.dispatchEvent(new Event('input',{bubbles:true})); f.requestSubmit(); await new Promise(r=>setTimeout(r,30)); return 1`);
    await typeLot('SHAREE', '2020-06-18', '100', '400'); await typeLot('Share C', '2021-11-20', '60', '2000');
    await js(`const h=${H('Shares we bought ourselves')}; h.shareNow={'INE000A01011':{qty:150,px:1300},'INE000B01019':{qty:80,px:1900},[impNorm('Share C')]:{qty:60,px:2100},'INE000D01017':{qty:200,px:635}}; save(); render(); return 1`);
    ok(/your lots add up to 100; you hold 200/.test(await js(`return document.querySelector('#main').innerText`)), 'Buying lots: Share D, 100 in lots and 200 held, asks about a split');
    await shot('in-6-split-ask');
    await js(`document.querySelector('[data-act=inTell][data-how=split]').click(); await new Promise(r=>setTimeout(r,20)); const f=document.querySelector('form[data-intell]'); f.elements.d.value='2026-09-22'; f.requestSubmit(); await new Promise(r=>setTimeout(r,30)); return 1`);
    R = JSON.parse(await js(`const h=${H('Shares we bought ourselves')}, D=inLotData(h), r=retOf(h.id), S=D.G.flatMap(g=>g.sold); return JSON.stringify({cost:Math.round(D.cost),worth:Math.round(D.worth),lt:Math.round(D.lt),st:Math.round(D.st),rate:r&&r.rate,approx:r&&r.approx,sold:S.map(s=>[Math.round(s.amt-s.cost),inFy(dayMs(s.sell.d))]),d:D.by['INE000D01017'].held})`));
    ok(R.cost === 500000 && R.worth === 600000 && R.lt === 94000 && R.st === 6000 && R.d === 200, 'Buying lots: cost ₹5,00,000, worth ₹6,00,000, long-term ₹94,000, short-term ₹6,000, Share D 200 after the split', R);
    ok(R.sold.length === 1 && R.sold[0][0] === 30000 && R.sold[0][1] === 'FY 2025-26', 'Buying lots: Share E sold, gain ₹30,000 taken in FY 2025-26', R.sold);
    ok(R.rate !== null && !R.approx, 'Buying lots: the yearly return comes from the lots (retOf, no “≈”)', R);
    const lp = await js(`render(); return document.querySelector('#main').innerText`);
    ok(/same as “put in”/.test(lp) && /was ≈ 2\.8%/.test(lp) && /short-term till 11 Feb 2027/.test(lp) && /split 1 into 2 on 22 Sept? 2026/.test(lp) && !/undefined|NaN/.test(lp), 'Buying lots page: same as put in, was ≈ 2.8%, short-term till, the split shown', lp.slice(400, 1600));
    await shot('in-7-lots'); if (OUT) { await js(`document.querySelector('.in-works')?.scrollIntoView(); return 1`); await sleep(200); fs.writeFileSync(path.join(OUT, 'in-8-lots-works.png'), (await wc.capturePage()).toPNG()) }
    await js(`inLot=null; render(); return 1`);
    ok(/Buying lots \(7\)/.test(await js(`return document.querySelector('#main').textContent`)), 'Holdings: the share row links to its 7 buying lots');
  }
  ok(errors.length === 0, 'no errors in the console', errors.slice(0, 5));
  console.log(fails ? `${fails} FAILED` : 'ALL PASSED'); app.exit(fails ? 1 : 0);
}
