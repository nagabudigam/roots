/* Made-up files for Fund health (build plan 3, Wave 3, area funds): a fee file (yearly costs by scheme, Direct and Regular)
   and the funds' monthly lists of shares. Every fund house, scheme, company, ISIN and figure here is invented; nothing is a real
   fund or company. The three funds match the made-up "three funds" family used in plan-smoke and the tour (index fund Direct,
   flexi-cap Regular, mid-cap Direct). Run: node desktop/fixtures/make-funds-madeup.js — writes the files next to this script. */
const fs = require('node:fs'), path = require('node:path');
const OUT = __dirname;

/* ---- the fee file: one row per scheme, as the industry body's yearly-cost list lays it out ---- */
const fees = [
  ['Example Nifty 50 Index Fund', 'Other Scheme - Index Funds', 0.55, 0.20],
  ['Madeup Top 50 Index Fund', 'Other Scheme - Index Funds', 0.60, 0.25],
  ['Pretend Nifty 50 Index Fund', 'Other Scheme - Index Funds', 0.70, 0.30],
  ['Sample Largest 50 Index Fund', 'Other Scheme - Index Funds', 0.50, 0.25],
  ['Example Flexi Cap Fund', 'Equity Scheme - Flexi Cap Fund', 1.60, 0.80],
  ['Madeup Flexi Cap Fund', 'Equity Scheme - Flexi Cap Fund', 1.55, 0.70],
  ['Pretend Flexi Cap Fund', 'Equity Scheme - Flexi Cap Fund', 1.65, 0.75],
  ['Example Mid Cap Fund', 'Equity Scheme - Mid Cap Fund', 1.70, 0.75],
  ['Madeup Mid Cap Fund', 'Equity Scheme - Mid Cap Fund', 1.80, 0.65],
  ['Pretend Mid Cap Fund', 'Equity Scheme - Mid Cap Fund', 1.75, 0.70],
  ['Example Liquid Fund', 'Debt Scheme - Liquid Fund', 0.30, 0.15],
  ['Madeup Liquid Fund', 'Debt Scheme - Liquid Fund', 0.35, 0.20],
  ['Pretend Liquid Fund', 'Debt Scheme - Liquid Fund', 0.25, 0.10]];
const feeCsv = ['Total expense ratio of mutual fund schemes, made up for tests,,,,', 'As on 30-Nov-2026,,,,', ',,,,',
  'Scheme Name,Scheme Category,Regular Plan - Base TER (%),Regular Plan - Total TER (%),Direct Plan - Base TER (%),Direct Plan - Total TER (%)',
  ...fees.map(([n, c, r, d]) => `${n},${c},${(r * .85).toFixed(2)},${r.toFixed(2)},${(d * .85).toFixed(2)},${d.toFixed(2)}`)].join('\n') + '\n';
fs.writeFileSync(path.join(OUT, 'fee-file-madeup.csv'), feeCsv);

/* ---- the funds' lists: company, ISIN, industry, % to net assets ---- */
const CO = {
  A: ['Aarohan Bank Ltd', 'INE0AA101011', 'Banks'], B: ['Bodhi Software Ltd', 'INE0BB101012', 'IT - Software'], C: ['Chandra Oil and Gas Ltd', 'INE0CC101013', 'Petroleum Products'],
  D: ['Dhruv Bank Ltd', 'INE0DD101014', 'Banks'], E: ['Ekam Infotech Ltd', 'INE0EE101015', 'IT - Software'], F: ['Fasal Foods Ltd', 'INE0FF101016', 'Diversified FMCG'],
  G: ['Gagan Telecom Ltd', 'INE0GG101017', 'Telecom - Services'], H: ['Harit Finance Ltd', 'INE0HH101018', 'Finance'], J: ['Jeevan Motors Ltd', 'INE0JJ101019', 'Automobiles'],
  K: ['Kalpa Engineering Ltd', 'INE0KK101010', 'Construction'], P: ['Prana Pharma Ltd', 'INE0PP101011', 'Pharmaceuticals & Biotechnology'], Q: ['Quila Cement Ltd', 'INE0QQ101012', 'Cement & Cement Products']};
const filler = (pre, n, ind, w) => Array.from({ length: n }, (_, i) => [`${pre} ${i + 1} Ltd`, `INE${pre.slice(0, 1)}${String(i + 10).padStart(2, '0')}X01${String(i).padStart(3, '0')}`.slice(0, 12), ind[i % ind.length], w]);
const IND = ['Banks', 'IT - Software', 'Power', 'Diversified FMCG', 'Auto Components', 'Industrial Products', 'Pharmaceuticals & Biotechnology', 'Chemicals & Petrochemicals', 'Ferrous Metals', 'Insurance'];
const pick = (m) => Object.entries(m).map(([k, w]) => [...CO[k], w]);
const index = [...pick({ A: 12, C: 9, D: 7, B: 6, E: 4, F: 3.5, G: 3.5, K: 3, H: 2.5, J: 2.5, P: 2, Q: 2 }), ...filler('Index Co', 43, IND, 1)];
const flexi = [...pick({ A: 9, D: 6, B: 5, C: 4, H: 3 }), ...filler('Flexi Co', 73, IND, 1)];
const mid = [...pick({ P: 2, Q: 2 }), ...filler('Mid Co', 31, IND, 3), ['TREPS', '', '', 3]];
const sheet = (scheme, rows) => [[`Example Mutual Fund`], [`Monthly Portfolio Statement of ${scheme} as on 30 Nov 2026`], [],
  ['Name of the Instrument', 'ISIN', 'Industry / Rating', 'Quantity', 'Market value (Rs. in Lakhs)', '% to Net Assets'],
  ['Equity & Equity related'], ...rows.map(([n, i, ind, w]) => [n, i, ind, 1000, (w * 10).toFixed(2), w.toFixed(2)]), ['Total', '', '', '', '', '100.00']];
const csv = rows => rows.map(r => r.map(c => /[,"]/.test(String(c)) ? `"${String(c).replace(/"/g, '""')}"` : c).join(',')).join('\n') + '\n';
const S = { index: sheet('Example Nifty 50 Index Fund', index), flexi: sheet('Example Flexi Cap Fund', flexi), mid: sheet('Example Mid Cap Fund', mid),
  other: sheet('Example Small Cap Fund', filler('Small Co', 33, IND, 3)) };
fs.writeFileSync(path.join(OUT, 'fund-list-index-madeup.csv'), csv(S.index));
fs.writeFileSync(path.join(OUT, 'fund-list-flexi-madeup.csv'), csv(S.flexi));
fs.writeFileSync(path.join(OUT, 'fund-list-mid-madeup.csv'), csv(S.mid));

/* one workbook with a sheet per scheme, as fund houses publish them (one sheet is a fund the family does not hold) */
const crcT = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0 } return t })();
const crc = b => { let c = 0xFFFFFFFF; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0 };
function zip(files) {
  const parts = [], cen = []; let off = 0;
  for (const [name, text] of files) {
    const nm = Buffer.from(name), data = Buffer.from(text), c = crc(data), h = Buffer.alloc(30);
    h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt32LE(c, 14); h.writeUInt32LE(data.length, 18); h.writeUInt32LE(data.length, 22); h.writeUInt16LE(nm.length, 26);
    parts.push(h, nm, data);
    const e = Buffer.alloc(46); e.writeUInt32LE(0x02014b50, 0); e.writeUInt16LE(20, 4); e.writeUInt16LE(20, 6); e.writeUInt32LE(c, 16); e.writeUInt32LE(data.length, 20); e.writeUInt32LE(data.length, 24); e.writeUInt16LE(nm.length, 28); e.writeUInt32LE(off, 42);
    cen.push(e, nm); off += 30 + nm.length + data.length;
  }
  const cl = cen.reduce((s, b) => s + b.length, 0), end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10); end.writeUInt32LE(cl, 12); end.writeUInt32LE(off, 16);
  return Buffer.concat([...parts, ...cen, end]);
}
const x = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const col = i => String.fromCharCode(65 + i);
const ws = rows => `<?xml version="1.0" encoding="UTF-8"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${rows.map((r, ri) => `<row r="${ri + 1}">${r.map((c, ci) => c === '' ? '' : (typeof c === 'number' || (/^-?\d+(\.\d+)?$/.test(c) && ci >= 3)) ? `<c r="${col(ci)}${ri + 1}"><v>${c}</v></c>` : `<c r="${col(ci)}${ri + 1}" t="inlineStr"><is><t>${x(c)}</t></is></c>`).join('')}</row>`).join('')}</sheetData></worksheet>`;
const names = ['Nifty 50 Index', 'Flexi Cap', 'Small Cap', 'Mid Cap'], sheets = [S.index, S.flexi, S.other, S.mid];
const book = zip([
  ['[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`],
  ['_rels/.rels', `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
  ['xl/workbook.xml', `<?xml version="1.0" encoding="UTF-8"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${names.map((n, i) => `<sheet name="${n}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`],
  ['xl/_rels/workbook.xml.rels', `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}</Relationships>`],
  ...sheets.map((s, i) => [`xl/worksheets/sheet${i + 1}.xml`, ws(s)])]);
fs.writeFileSync(path.join(OUT, 'fund-lists-madeup.xlsx'), book);
console.log('made: fee-file-madeup.csv, fund-list-{index,flexi,mid}-madeup.csv, fund-lists-madeup.xlsx');
