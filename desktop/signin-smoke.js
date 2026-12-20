/* Tries sign-in end to end with throwaway data: setup, family passcode, auto-lock, Who's opening, recovery key, restart.
   Run: npm run signin-smoke   (SMOKE_OUT=/folder keeps the screenshots) */
process.env.ROOTS_AUTOLOCK = '1'; /* builds for this Mac do not lock by themselves; this test checks the locking */
const { app, BrowserWindow } = require('electron');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'roots-signin-')); /* remove the throwaway profile on exit, so test runs do not fill the disk */ process.on('exit',()=>{try{fs.rmSync(tmp,{recursive:true,force:true})}catch(e){}});
app.setPath('userData', tmp);
require('./main.js');
const out = process.env.SMOKE_OUT || tmp, sleep = ms => new Promise(r => setTimeout(r, ms));
const ok = (name, v) => { console.log((v ? 'PASS ' : 'FAIL ') + name); if (!v) process.exitCode = 1; };
app.whenReady().then(async () => {
  await sleep(300);
  const win = BrowserWindow.getAllWindows()[0], wc = win.webContents, errors = [];
  win.setSize(1280, 860);
  wc.on('console-message', e => { if (e.level === 'error' || e.level === 3) errors.push(e.message); });
  const loaded = async () => { if (wc.isLoading()) await new Promise(r => wc.once('did-finish-load', r)); await sleep(900); };
  await loaded();
  const js = c => wc.executeJavaScript(`(async()=>{const W=ms=>new Promise(r=>setTimeout(r,ms));${c}})()`, true);
  const shot = n => wc.capturePage().then(i => fs.writeFileSync(path.join(out, n), i.toPNG()));
  const dataDir = path.join(tmp, 'Roots data');

  await js(`window.confirm=()=>true; document.querySelector('[data-ob=look]').click(); await W(200); document.querySelector('[data-act=keep]').click(); await W(400); state.user='Asha'; save(); await W(300); return 1`);
  ok('plain daily copy exists before setup', fs.readdirSync(path.join(dataDir, 'daily')).length > 0);
  wc.reload(); await loaded();
  ok('setup offered when the app opens with your own data', await js(`return !!document.querySelector('.su-card')`));
  await shot('s1-setup-pass.png');
  ok('weak passphrase refused', await js(`$('#suP1').value=$('#suP2').value='short1'; await suAct('suNext'); return /longer/.test($('#suMsg').textContent)`));
  const words = JSON.parse(await js(`$('#suP1').value=$('#suP2').value='mango river seven lamp'; $('#suP1').dispatchEvent(new Event('input',{bubbles:true})); await suAct('suNext'); return JSON.stringify(setupV.words)`));
  ok('24 recovery words shown', words.length === 24);
  ok('word list has 256 unique words, so every random byte maps to a word', await js(`return RWORDS.length===256 && new Set(RWORDS).size===256 && Array.from({length:2000},()=>recWords()).flat().every(Boolean)`));
  await shot('s2-recovery.png');
  ok('wrong check words refused', await js(`$('#suW1').value='nope'; $('#suW2').value='nope'; await suAct('suNext'); return setupV.step===2`));
  const t0 = Date.now();
  const step = await js(`$('#suW1').value=setupV.words[setupV.ask[0]]; $('#suW2').value=setupV.words[setupV.ask[1]]; await suAct('suNext'); return setupV.step`);
  console.log('  lock took', Date.now() - t0, 'ms; now at step', step, '; Touch ID on this Mac:', await js(`return JSON.stringify(bioSt)`));
  await shot('s3-touchid.png');
  if (step === 3) await js(`await suAct('suSkip'); return 1`);
  const plain = await js(`return setupV.plain`);
  console.log('  unlocked old copies left:', plain, '(today\'s copy is already locked by the first save)');
  await shot('s4-old-copies.png');
  await js(`await suAct('suClean'); await W(300); return 1`);
  const daily = fs.readdirSync(path.join(dataDir, 'daily')).map(n => fs.readFileSync(path.join(dataDir, 'daily', n), 'utf8'));
  ok('every daily copy is locked', daily.length > 0 && daily.every(t => /"enc":2/.test(t)));
  const disk = fs.readFileSync(path.join(dataDir, 'roots.json'), 'utf8');
  ok('file on disk is locked (v2) and has no amounts or holdings', /"enc":2/.test(disk) && !/Index fund|holdings/.test(disk));
  ok('file readable only by you (600)', (fs.statSync(path.join(dataDir, 'roots.json')).mode & 0o777) === 0o600);
  ok('the old Backup page opens Settings › Security with the sign-in card', await js(`tab='safe'; sub.safe='security'; render(); await W(200); const l=document.querySelector('#setp .sg-list'); if(l) l.scrollIntoView({block:'center'}); return stg.open && stg.tab==='security' && !!l && tab!=='safe'`));
  await shot('s5-signin-card.png');

  ok('family passcode added', await js(`sgEdit='mem'; render(); await W(50); $('#sgWho').value='Spouse'; $('#sgC1').value=$('#sgC2').value='spouse-pass-1'; await sgAct('sgMem'); return sec.slots.some(s=>s.k==='mem'&&s.n==='Spouse')`));

  wc.send('host:lock', 'screen'); await sleep(800);
  ok('locks when the screen locks, and drops the key and numbers', await js(`return !!locked && state===null && sec.raw===null && sec.key===null`));
  ok('Settings panel removed while locked', await js(`return !document.getElementById('setp') && !stg.open`));
  ok('ask panel hidden while locked', await js(`const f=document.getElementById('askFab'); return !f || getComputedStyle(f).display==='none'`));
  ok("Who's opening shows both people", await js(`return [...document.querySelectorAll('.lk-p')].map(b=>b.textContent).join('|')`).then(s => /Asha/.test(s) && /Spouse/.test(s)));
  await shot('s6-whos-opening.png');
  await js(`document.querySelectorAll('.lk-p')[1].click(); await W(100); return 1`);
  await shot('s7-spouse-passcode.png');
  ok('wrong passcode refused', await js(`$('#loginIn').value='nope-nope'; await signIn(); return !!locked`));
  ok('Spouse opens with their passcode', await js(`$('#loginIn').value='spouse-pass-1'; await signIn(); return !locked && sec.slots.find(s=>s.id===sec.who).n==='Spouse'`));

  ok('idle lock after the chosen minutes', await js(`state.lockAfter=1; lastAct=Date.now()-61000; for(let i=0;i<70&&!locked;i++) await W(500); return !!locked`));
  ok('recovery key opens it', await js(`document.querySelectorAll('.lk-p')[0].click(); await W(80); $('#recIn').value=${JSON.stringify(words.join(', ').toUpperCase())}; await recOpenLock(); return !locked && !!(setupV&&setupV.reset)`));
  await shot('s8-new-passphrase.png');
  ok('new passphrase saved, Spouse kept', await js(`$('#suP1').value=$('#suP2').value='new phrase for my family'; await suAct('suNext'); return !setupV && sec.slots.filter(s=>s.k==='pass').length===1 && sec.slots.some(s=>s.k==='mem')`));
  await js(`await W(500); return 1`);

  wc.reload(); await loaded();
  ok('after restart the app opens locked', await js(`return !!locked && !state && !!document.querySelector('.lk-card')`));
  ok('old passphrase no longer works', await js(`document.querySelectorAll('.lk-p')[0].click(); await W(80); $('#loginIn').value='mango river seven lamp'; await signIn(); return !!locked`));
  ok('new passphrase opens it', await js(`$('#loginIn').value='new phrase for my family'; await signIn(); return !locked && state.user==='Asha'`));
  ok('backup file made now opens with the passphrase', await js(`const r=JSON.parse(await seal(JSON.stringify(state),Date.now())); keyDrop(); window.askPass=async()=>'new phrase for my family'; const g=await readRec(r,'x'); return !!g.state && !!g.raw`));
  console.log('errors', JSON.stringify(errors));
  console.log('screenshots in', out);
  app.quit();
});
