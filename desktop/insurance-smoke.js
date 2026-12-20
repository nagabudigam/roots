/* Insurance policies from their PDF, end to end, with made-up policy papers only (no real family data).
   Prints a made-up health floater schedule and a term plan schedule to PDF here, then checks that Roots reads them,
   finds the fields, matches the family, saves the policy with its PDF encrypted on disk (0600), opens it in the locked
   viewer, saves a copy, updates instead of duplicating, survives broken files, clears texts on lock, removes orphan files,
   and gives Ask Roots the policy and the matching passages. Run: npm run insurance-smoke (exit 1 on failure).
   AI=1 also runs the local model step (needs Ollama or LM Studio). SMOKE_OUT=/folder keeps screenshots. */
const { app, BrowserWindow, dialog, nativeTheme } = require('electron');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'fnw-ins-')); app.setPath('userData', tmp); /* remove the throwaway profile on exit, so test runs do not fill the disk */ process.on('exit',()=>{try{fs.rmSync(tmp,{recursive:true,force:true})}catch(e){}});
require('./main.js');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const OUT = process.env.SMOKE_OUT, AI = process.env.AI === '1';
let fails = 0; const ok = (cond, name, info) => { console.log((cond ? 'PASS ' : 'FAIL ') + name + (cond || info === undefined ? '' : ' :: ' + JSON.stringify(info))); if (!cond) fails++ };

const page = (title, body) => `<!DOCTYPE html><html><head><meta charset="utf-8"><style>body{font:12px Helvetica,Arial,sans-serif;margin:36px;color:#111}h1{font-size:18px}h2{font-size:14px;margin-top:18px}
  table{border-collapse:collapse;width:100%}td,th{border:1px solid #999;padding:5px 8px;text-align:left}.pb{page-break-before:always}</style></head><body><h1>${title}</h1>${body}</body></html>`;
const HEALTH = page('Star Health and Allied Insurance Co. Ltd.', `<p>Policy Schedule</p><table>
  <tr><td>Product Name</td><td>Family Shield Plus</td></tr><tr><td>Policy Number</td><td>P/111200/01/2026/004567</td></tr>
  <tr><td>Period of Insurance</td><td>From 01/04/2026 00:00 hrs To 31/03/2029 Midnight</td></tr><tr><td>Plan Type</td><td>Family Floater</td></tr>
  <tr><td>Base Sum Insured (₹)</td><td>15,00,000</td></tr><tr><td>Cumulative Bonus</td><td>7,50,000</td></tr><tr><td>Total Premium (incl. GST)</td><td>₹ 68,400</td></tr></table>
  <h2>Insured Persons</h2><table><tr><th>Name</th><th>Relationship</th><th>Age</th></tr><tr><td>Ravi Kumar</td><td>Self</td><td>41</td></tr>
  <tr><td>Priya Kumar</td><td>Spouse</td><td>38</td></tr><tr><td>Aarav Kumar</td><td>Son</td><td>9</td></tr><tr><td>Kamala Devi</td><td>Mother</td><td>66</td></tr></table>
  <p>Nominee Name: Priya Kumar &nbsp; Relationship: Spouse</p>
  <h2>Key terms</h2><p>Co-payment of 10% applies on every claim for insured persons aged above 60.</p><p>Pre-existing diseases are covered after a waiting period of 36 months.</p>
  <p>Unlimited restore benefit of sum insured once in a policy year.</p>
  <h2 class="pb">Section 4: Specific waiting periods</h2><p>Cataract surgery is covered up to ₹40,000 per eye after a waiting period of 24 months from the first policy.</p>
  <p>Maternity expenses and newborn baby cover are not covered under this plan.</p><p>Room rent: single private room, no capping.</p>`);
const TERM = page('Tata AIA Life Insurance Company Limited', `<p>Policy Schedule: Term plan</p><table>
  <tr><td>Plan Name</td><td>Raksha Term Shield</td></tr><tr><td>Policy Number</td><td>C112233445</td></tr><tr><td>Life Assured Name</td><td>Mr. Ravi Kumar</td></tr>
  <tr><td>Date of Commencement of Policy</td><td>15/06/2024</td></tr><tr><td>Policy Term</td><td>35 Years</td></tr><tr><td>Frequency of Premium Payment</td><td>Monthly</td></tr>
  <tr><td>Installment Premium</td><td>₹ 2,150.00</td></tr><tr><td>Sum Assured</td><td>₹ 2,00,00,000</td></tr><tr><td>Maturity Date</td><td>15/06/2059</td></tr>
  <tr><td>Nominee's Name</td><td>Mrs. Priya Kumar</td></tr><tr><td>Relationship with Life Assured</td><td>Wife</td></tr></table>
  <h2 class="pb">Death benefit</h2><p>On death of the life assured during the policy term, the sum assured is paid to the nominee as a lump sum.</p>
  <p>Suicide exclusion: in case of suicide within 12 months from the date of commencement, the nominee gets 80% of the premiums paid.</p>`);
const SCAN = `<!DOCTYPE html><html><body style="margin:0"><svg width="600" height="800"><rect x="40" y="40" width="520" height="60" fill="#333"/><rect x="40" y="140" width="400" height="14" fill="#777"/></svg></body></html>`;
async function pdfOf(html) {
  const w = new BrowserWindow({ show: false, webPreferences: { sandbox: true, contextIsolation: true } });
  await w.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html)); const b = await w.webContents.printToPDF({ pageSize: 'A4' }); w.destroy(); return b;
}

app.whenReady().then(() => main().catch(e => { console.log('FAIL crashed: ' + (e && e.stack || e)); app.exit(1) }));
setTimeout(() => { console.log('FAIL timed out'); app.exit(1) }, AI ? 420000 : 180000);
async function main() {
  await sleep(300); const win = BrowserWindow.getAllWindows()[0], wc = win.webContents, errors = [];
  wc.on('console-message', e => { if (e.level === 'error' || e.level === 3) errors.push(e.message) });
  if (wc.isLoading()) await new Promise(r => wc.once('did-finish-load', r)); await sleep(800);
  const js = c => wc.executeJavaScript(`(async()=>{${c}})()`, true);
  const shot = async (name, sel) => { if (!OUT) return; await js(`window.scrollTo(0,0); const e=${JSON.stringify(sel || '')}&&document.querySelector(${JSON.stringify(sel || 'body')}); if(e) e.scrollIntoView({block:'start'}); return 1`); await sleep(300); fs.writeFileSync(path.join(OUT, name + '.png'), (await wc.capturePage()).toPNG()) };
  const P = { health: await pdfOf(HEALTH), term: await pdfOf(TERM), scan: await pdfOf(SCAN) };
  ok(P.health.length > 1000 && P.term.length > 1000, 'made-up policy PDFs printed');

  await js(`window.confirm=()=>true; const b=document.querySelector('[data-ob=look]'); if(b) b.click(); await new Promise(r=>setTimeout(r,200));
    state=defaults(); state.members=[{id:'mR',name:'Ravi Kumar',rel:'self',birth:1985,retire:60,risk:'moderate',income:1800000},{id:'mP',name:'Priya Kumar',rel:'spouse',birth:1988,retire:60,risk:'moderate',income:0},{id:'mA',name:'Aarav',rel:'child',birth:2017,retire:60,risk:'moderate',income:0}];
    if(state.onboard) state.onboard=null; save(); tab='data'; sub.data='cover'; render(); ${AI ? 'await aiCheck();' : 'ask.st={running:false};'} return 1`);
  const view = `const d=POL.d; return JSON.stringify({step:POL.step,err:POL.err,d:d&&{type:d.type,inst:d.inst,product:d.product,ref:d.ref,start:d.start,end:d.end,cover:d.cover,extra:d.extra,premAmt:d.premAmt,freq:d.freq,years:d.years,yearly:polYearly(d),covered:d.covered.slice().sort().join(),owner:d.owner,nominee:d.nominee,nomRel:d.nomRel,feats:d.features.map(f=>f.t).join('|'),people:(d.people||[]).map(x=>x.n).join('|'),target:d.target,scan:d.scan,pages:d.file.pages,model:d.modelUsed}})`;
  const pick = async (buf, name) => JSON.parse(await js(`${AI ? '' : 'ask.st={running:false};'} polPick(new File([Uint8Array.from(atob('${Buffer.from(buf).toString('base64')}'),c=>c.charCodeAt(0))],${JSON.stringify(name)},{type:'application/pdf'}));
    for(let i=0;i<${AI ? 3000 : 400}&&POL.step!=='review'&&POL.step!=='err';i++) await new Promise(r=>setTimeout(r,50)); render(); ${view}`));
  const docsDir = path.join(tmp, 'Roots data', 'docs'), docFiles = () => fs.existsSync(docsDir) ? fs.readdirSync(docsDir).filter(n => n.endsWith('.json')) : [];

  // 1. health floater
  let t0 = Date.now(), r = await pick(P.health, 'family-shield-schedule.pdf'); const d = r.d || {};
  console.log(`     read in ${Date.now() - t0} ms${AI ? ' (with the model)' : ''}`);
  ok(r.step === 'review', 'health: read and ready to check', r);
  ok(d.type === 'health' && d.inst === 'Star Health' && d.product === 'Family Shield Plus', 'health: kind, insurer, plan', d);
  ok(d.ref === 'P/111200/01/2026/004567', 'health: policy number', d.ref);
  ok(d.start === '2026-04-01' && d.end === '2029-03-31', 'health: period of insurance', [d.start, d.end]);
  ok(d.cover === 1500000 && d.extra === 750000, 'health: base cover ₹15 L and bonus ₹7.5 L', [d.cover, d.extra]);
  ok(d.premAmt === 68400 && d.freq === 'multi' && d.years === 3 && d.yearly === 22800, 'health: ₹68,400 for 3 years = ₹22,800 a year', d);
  ok(d.covered === 'mA,mP,mR', 'health: Ravi, Priya and Aarav found as covered', d.covered);
  ok(/^Priya Kumar$/.test(d.nominee || ''), 'health: nominee', d.nominee);
  ok(/Co-pay 10%/.test(d.feats) && /36 months/.test(d.feats) && /restore/i.test(d.feats), 'health: co-pay, waiting period, restore', d.feats);
  if (AI) ok(/Kamala/.test(d.people), 'health (model): a covered person not in the family list is listed', d.people);
  await shot('ins-1-check', '.pol-rv');
  const add = async () => js(`await polSave(); return JSON.stringify(state.policies.map(p=>({id:p.id,type:p.type,cover:p.cover,premium:p.premium,owner:p.owner,cov:(p.covered||[]).join(),files:(p.files||[]).length,renewOn:p.renewOn||'',endYear:p.endYear||0,nominee:p.nominee||'',nomStatus:p.nomStatus||''})))`).then(JSON.parse);
  let pols = await add();
  ok(pols.length === 1 && pols[0].type === 'health' && pols[0].premium === 22800 && pols[0].files === 1 && pols[0].owner === '', 'health: saved with its PDF, yearly premium, whole family', pols);
  ok(pols[0].renewOn === '2029-04-01', 'health: renewal reminder set for the day after it ends', pols[0].renewOn);
  ok(pols[0].nomStatus === 'named', 'health: nominee marked as added');
  let files = docFiles();
  ok(files.length === 1, 'one file kept in Roots data/docs', files);
  const raw = fs.readFileSync(path.join(docsDir, files[0]), 'utf8'), mode = fs.statSync(path.join(docsDir, files[0])).mode & 0o777;
  ok(mode === 0o600 && (fs.statSync(docsDir).mode & 0o777) === 0o700, 'file 0600, folder 0700', mode.toString(8));
  const plain = ['Family Shield', 'Ravi Kumar', '%PDF', 'JVBERi0', Buffer.from('Family Shield').toString('base64').slice(0, 12)].filter(w => raw.includes(w));
  ok(!plain.length && /"app":"roots-doc"/.test(raw), 'the kept file is encrypted (no PDF or words inside)', plain);

  // 2. term plan
  r = await pick(P.term, 'raksha.pdf'); const e = r.d || {};
  ok(r.step === 'review' && e.type === 'term' && e.inst === 'Tata AIA Life' && e.product === 'Raksha Term Shield', 'term: kind, insurer, plan', e);
  ok(e.ref === 'C112233445' && e.cover === 20000000, 'term: policy number and ₹2 Cr cover', [e.ref, e.cover]);
  ok(e.premAmt === 2150 && e.freq === 'month' && e.yearly === 25800, 'term: ₹2,150 a month = ₹25,800 a year', e);
  ok(e.start === '2024-06-15' && e.end === '2059-06-15', 'term: start and maturity', [e.start, e.end]);
  ok(e.owner === 'mR' && e.nominee === 'Priya Kumar' && e.nomRel === 'wife', 'term: Ravi is the life insured, Priya (wife) the nominee', e);
  pols = await add(); const tp = pols.find(p => p.type === 'term');
  ok(tp && tp.owner === 'mR' && tp.endYear === 2059 && !tp.renewOn && tp.premium === 25800, 'term: saved for Ravi, cover till 2059, no yearly renewal for a monthly premium', tp);
  ok(docFiles().length === 2, 'two files kept');

  // 3. the pages
  await js(`POL.tab='health'; render(); return 1`);
  let txt = await js(`return document.querySelector('#main').innerText`);
  ok(/Medical cover/.test(txt) && /Family Shield Plus/.test(txt) && /Star Health/.test(txt) && /View/.test(txt) && /Save a copy/.test(txt), 'Health page: hero, policy card, file buttons', txt.slice(0, 300));
  ok(/Aarav/.test(txt) && /Renews/.test(txt), 'Health page: people covered and renewal', txt.slice(0, 400));
  await shot('ins-2-health');
  await js(`POL.tab='life'; render(); return 1`); txt = await js(`return document.querySelector('#main').innerText`);
  ok(/Life cover/.test(txt) && /Raksha Term Shield/.test(txt) && /Cover till 2059/.test(txt) && /2,150/.test(txt), 'Life page: hero and term plan card', txt.slice(0, 400));
  await shot('ins-3-life');

  // 4. view in the locked window, save a copy
  const before = BrowserWindow.getAllWindows().length;
  await js(`const p=state.policies.find(x=>x.type==='health'); await polOpen(p.id,p.files[0].id,'view'); return 1`); await sleep(1500);
  const vw = BrowserWindow.getAllWindows().find(w => w !== win && /^rootsdoc:\/\/view\//.test(w.webContents.getURL()));
  ok(BrowserWindow.getAllWindows().length === before + 1 && vw, 'View opens one locked viewer window on rootsdoc://');
  if (vw) { ok(vw.webContents.getLastWebPreferences().sandbox === true && vw.webContents.getLastWebPreferences().contextIsolation === true, 'viewer is sandboxed'); if (OUT) { await sleep(1200); fs.writeFileSync(path.join(OUT, 'ins-4-viewer.png'), (await vw.webContents.capturePage()).toPNG()) } vw.close(); await sleep(300) }
  const gone = await require('electron').session.defaultSession.fetch('rootsdoc://view/0000').then(r => r.status).catch(() => -1);
  ok(await js(`return await fetch('rootsdoc://view/0000').then(()=>'read',()=>'refused')`) === 'refused', 'the page itself cannot read the viewer scheme'); for (let i = errors.length - 1; i >= 0; i--) if (/rootsdoc:/.test(errors[i])) errors.splice(i, 1);
  ok(gone === 404 || gone === -1, 'no PDF served without an open viewer', gone);
  const copy = path.join(tmp, 'copy.pdf'); dialog.showSaveDialog = async () => ({ canceled: false, filePath: copy });
  await js(`const p=state.policies.find(x=>x.type==='term'); await polOpen(p.id,p.files[0].id,'save'); return 1`); await sleep(300);
  ok(fs.existsSync(copy) && fs.readFileSync(copy).subarray(0, 5).toString() === '%PDF-' && (fs.statSync(copy).mode & 0o777) === 0o600, 'Save a copy writes the PDF, 0600');
  ok(/not locked/.test(await js(`return document.querySelector('#toast,.toast')?.innerText||''`)), 'Save a copy says the copy is not locked');

  // 5. Ask Roots: the policies in full, passages from the papers
  const ctx = await js(`return askContext()`);
  ok(/Insurance policies in detail/.test(ctx) && /Family Shield Plus/.test(ctx) && /Cover by person/.test(ctx) && /Aarav: medical/.test(ctx), 'Ask Roots: every policy and cover by person');
  ok(/₹22,800 a year|22,800/.test(ctx) && /Nominee: Priya Kumar/.test(ctx), 'Ask Roots: yearly premium and nominee');
  let pas = await js(`return polCtx('Is cataract surgery covered for my mother?')`);
  ok(/Cataract/i.test(pas) && /page 2/.test(pas) && /Family Shield Plus/.test(pas), 'Ask Roots: cataract question gets the health passage and page', pas.slice(0, 200));
  pas = await js(`return polCtx('What if Ravi dies by suicide in the first year?')`);
  ok(/Suicide exclusion/i.test(pas) && /Raksha/.test(pas) && !/Cataract/.test(pas), 'Ask Roots: suicide question gets the term passage only', pas.slice(0, 200));
  ok((await js(`return polCtx('How is the weather in Pune?')`)) === '', 'Ask Roots: no passages for an unrelated question');
  ok(/policy papers/.test(await js(`return kbContext('Is maternity covered?')`)), 'Ask Roots: passages reach the prompt (kbContext)');
  await js(`const p=state.policies.find(x=>x.type==='term'); ask.focus={label:p.name,text:polBrief(p),pol:p.id}; return 1`);
  pas = await js(`return polCtx('what does it pay?')`); ok(/Raksha/.test(pas) && !/Family Shield/.test(pas), 'Ask Roots: "Ask about this policy" keeps to that policy', pas.slice(0, 120));
  await js(`ask.focus=null; return 1`);

  // 6. a newer paper for the same policy updates it, not a second policy
  r = await pick(P.health, 'renewal.pdf');
  ok(r.d && r.d.target === pols.find(p => p.type === 'health').id, 'same policy number: offered as an update', r.d && r.d.target);
  pols = await add(); ok(pols.length === 2 && pols.find(p => p.type === 'health').files === 2, 'update: still 2 policies, the health one now has 2 papers', pols);

  // 7. broken files never throw
  const odd = [['empty', Buffer.alloc(0), 'empty'], ['not a PDF', Buffer.from('hello, this is a text file'), 'notpdf'], ['only a PDF header', Buffer.from('%PDF-1.7\n%garbage\n'), 'any'],
    ['cut in half', P.health.subarray(0, Math.floor(P.health.length / 2)), 'any'], ['a scan with no words', P.scan, 'scan'], ['random bytes after a header', Buffer.concat([Buffer.from('%PDF-1.4\n'), Buffer.from(Array.from({ length: 5000 }, (_, i) => (i * 7919) % 256))]), 'any']];
  for (const [label, buf, want] of odd) {
    let x; try { x = await pick(buf, 'odd.pdf') } catch (err) { x = { threw: String(err) } }
    const pass = !x.threw && (want === 'any' ? x.step === 'review' || x.step === 'err' : want === 'scan' ? x.step === 'review' && x.d.scan : x.step === 'err' && x.err === want);
    ok(pass, 'odd file: ' + label, x.threw || { step: x.step, err: x.err, scan: x.d && x.d.scan });
    if (want === 'scan') await shot('ins-5-scan', '.pol-rv');
    await js(`POL.step=null; POL.d=null; render(); return 1`);
  }

  // 8. a PDF dropped anywhere goes to Insurance
  await js(`tab='dash'; render(); const dt=new DataTransfer(); dt.items.add(new File([Uint8Array.from(atob('${P.term.toString('base64')}'),c=>c.charCodeAt(0))],'dropped.pdf',{type:'application/pdf'}));
    dispatchEvent(new DragEvent('drop',{dataTransfer:dt,bubbles:true,cancelable:true})); for(let i=0;i<400&&POL.step!=='review';i++) await new Promise(r=>setTimeout(r,50)); return 1`);
  ok(await js(`return tab==='data'&&sub.data==='cover'&&POL.step==='review'`), 'dropped PDF opens on Insurance, ready to check');
  await js(`POL.step=null; POL.d=null; render(); return 1`);

  // 9. lock clears the texts; orphan files are removed on the next start
  ok(await js(`await polLoadTexts(); const n=polTexts.size; polForget(); return n>0&&polTexts.size===0`), 'texts in memory are cleared on lock');
  await js(`await rootsHost.docs.put('dorphan00000000','{"x":1}'); return 1`);
  ok(docFiles().includes('dorphan00000000.json'), 'orphan file written');
  wc.reload(); await new Promise(res => wc.once('did-finish-load', res)); await sleep(1500); await js(`window.confirm=()=>true; return 1`); // the reload drops the stub; a real confirm() would wait for a click
  await js(`if(typeof setupV!=='undefined') setupV=null; tab='data'; sub.data='cover'; render(); await new Promise(r=>setTimeout(r,500)); return 1`);
  ok(!docFiles().includes('dorphan00000000.json') && docFiles().length === 3, 'orphan removed on the next start, the 3 kept papers stay', docFiles());

  // 10. folder backup: the locked papers go with it, and come back from it
  const fb = await js(`store.dir=await navigator.storage.getDirectory(); store.perm=true; await writeFolder();
    const d=await store.dir.getDirectoryHandle(POL_DIR), names=[]; for await(const n of d.keys()) names.push(n);
    const ids=[...polIds()], same=await Promise.all(ids.map(async id=>(await readFile(d,id+'.json'))===(await rootsHost.docs.get(id))));
    stOpen('backup'); render(); await new Promise(r=>setTimeout(r,200)); const mt=document.body.innerText, at=mt.indexOf('Saving to'); stg.open=false; render();
    return JSON.stringify({names:names.sort(),ids:ids.length,same:same.every(Boolean),note:at<0?'NONE '+mt.slice(0,300):mt.slice(at,at+400)})`).then(JSON.parse);
  ok(fb.names.filter(n => n.endsWith('.json')).length === 3 && fb.names.includes('About these files.txt'), 'folder backup: 3 papers + a note in "Policy papers"', fb.names);
  ok(fb.same, 'folder backup: copied exactly as kept (still encrypted)');
  ok(/policy papers are copied/.test(fb.note), 'Backup page says the policy papers are copied, still locked');
  const rm = await js(`const p=state.policies.find(x=>x.type==='health'); await polRemoveFile(p.id,p.files[1].id); await writeFolder(); const d=await store.dir.getDirectoryHandle(POL_DIR); let n=0; for await(const k of d.keys()) if(k.endsWith('.json')) n++; return n`);
  ok(rm === 2, 'a paper removed in Roots goes from the folder too', rm);
  const back = await js(`const ids=[...polIds()]; for(const id of ids) await rootsHost.docs.del(id); polTexts.clear();
    const d=await store.dir.getDirectoryHandle(POL_DIR); await writeFile(d,'dbad0000000000.json','not json');
    state.savedAt=1; await connectFolder(store.dir,false); const here=new Set(await rootsHost.docs.list());
    const o=await polGet(ids[0]); return JSON.stringify({all:ids.every(id=>here.has(id)),bad:here.has('dbad0000000000'),pdf:!!(o&&o.pdf&&o.pdf.startsWith('JVBERi')),n:state.policies.length})`).then(JSON.parse);
  ok(back.all && back.pdf && back.n === 2, 'restore from the folder: every paper comes back and opens', back);
  ok(!back.bad, 'a damaged file in the folder is not taken in');
  const miss = await js(`tab='data'; sub.data='cover'; POL.tab='life'; const p=state.policies.find(x=>x.type==='term'); polHave=new Set([...polIds()].filter(id=>id!==p.files[0].id)); render(); const t=document.querySelector('#main').innerText; polHave=null; store.dir=null; store.perm=false; render(); return /Not on this Mac/.test(t)`);
  ok(miss, 'a paper missing on this Mac says where to get it back');
  if (OUT) await shot('ins-9-backup');

  // 11. dark and narrow
  if (OUT) {
    nativeTheme.themeSource = 'dark'; await js(`POL.tab='health'; render(); return 1`); await sleep(400); await shot('ins-6-health-dark');
    win.setSize(400, 860); await sleep(400); await js(`POL.tab='life'; render(); return 1`); await shot('ins-7-life-narrow-dark');
    nativeTheme.themeSource = 'light'; await sleep(300); await js(`POL.tab='health'; render(); return 1`); await shot('ins-8-health-narrow');
  }
  ok(errors.length === 0, 'no errors in the console', errors.slice(0, 5));
  console.log(fails ? `${fails} FAILED` : 'ALL PASSED'); app.exit(fails ? 1 : 0);
}
