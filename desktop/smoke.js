/* Opens the app with throwaway data, checks the basics, saves a screenshot, quits. Run: npm run smoke */
const { app, BrowserWindow, session } = require('electron');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'fnw-smoke-')); /* remove the throwaway profile on exit, so test runs do not fill the disk */ process.on('exit',()=>{try{fs.rmSync(tmp,{recursive:true,force:true})}catch(e){}});
app.setPath('userData', tmp);
require('./main.js');
const out = process.env.SMOKE_OUT || tmp, log = (...a) => console.log(...a);
const sleep = ms => new Promise(r => setTimeout(r, ms));
app.whenReady().then(async () => {
  const blocked = []; let errors = [];
  await sleep(300);
  const win = BrowserWindow.getAllWindows()[0], wc = win.webContents;
  wc.on('console-message', (e) => { if (e.level === 'error' || e.level === 3) errors.push(e.message) });
  session.defaultSession.webRequest.onErrorOccurred(d => blocked.push(d.url.slice(0, 80) + ' ' + d.error));
  if (wc.isLoading()) await new Promise(r => wc.once('did-finish-load', r));
  await sleep(800);
  const js = c => wc.executeJavaScript(`(async()=>{${c}})()`, true);
  log('url', wc.getURL(), '| title', win.getTitle());
  log('basics', await js(`return JSON.stringify({desktop:DESKTOP, dev:DEV(), phone:PHONE(), secure:isSecureContext, subtle:!!(crypto&&crypto.subtle), ls:(()=>{try{localStorage.setItem('t','1');localStorage.removeItem('t');return true}catch(e){return String(e)}})(), font:[...document.fonts].filter(f=>f.status==='loaded').map(f=>f.family).join(','), h1:document.querySelector('h1').innerText, first:document.querySelector('#main').innerText.slice(0,90).replace(/\\n+/g,' | ')})`));
  await wc.capturePage().then(i => fs.writeFileSync(path.join(out, 'mac-1-first.png'), i.toPNG()));
  // keep the sample, set a password, check what is stored, reload -> sign-in screen
  // keep the sample, lock it with a passphrase (sign-in v2 setup), check what is stored, reload -> sign-in screen
  log('keep+lock', await js(`window.confirm=()=>true; document.querySelector('[data-ob=look]').click(); await new Promise(r=>setTimeout(r,200)); document.querySelector('[data-act=keep]').click(); await new Promise(r=>setTimeout(r,300));
    setupV={step:1}; render(); await new Promise(r=>setTimeout(r,200));
    $('#suP1').value=$('#suP2').value='smoke test pass nine'; await suAct('suNext');
    $('#suW1').value=setupV.words[setupV.ask[0]]; $('#suW2').value=setupV.words[setupV.ask[1]]; await suAct('suNext');
    if(setupV&&setupV.step===3) await suAct('suSkip'); if(setupV) await suAct('suClean'); await new Promise(r=>setTimeout(r,500));
    const r=JSON.parse(localStorage.getItem('family-networth-v1')); return JSON.stringify({enc:r.enc, v:r.v, slots:(r.slots||[]).length, plain:!!r.state, net:totals().net})`));
  await js(`try{ await fetch('https://example.com/',{mode:'no-cors'}); return 'NETWORK OPEN' }catch(e){ return 'blocked' }`).then(r => log('internet request:', r));
  wc.reload(); await new Promise(r => wc.once('did-finish-load', r)); await sleep(700);
  log('after reload', await js(`return document.querySelector('#main').innerText.slice(0,120).replace(/\\n+/g,' | ')`));
  await wc.capturePage().then(i => fs.writeFileSync(path.join(out, 'mac-2-signin.png'), i.toPNG()));
  log('sign in', await js(`document.querySelector('#loginIn').value='smoke test pass nine'; await signIn(); await new Promise(r=>setTimeout(r,300)); return JSON.stringify({locked:!!locked, net:totals().net, people:state.members.length})`));
  await js(`tab='dash'; render(); window.scrollTo(0,0); return 1`); await sleep(500);
  await wc.capturePage().then(i => fs.writeFileSync(path.join(out, 'mac-3-home.png'), i.toPNG()));
  log('errors', JSON.stringify(errors), '| failed requests', JSON.stringify(blocked));
  log('data kept in', tmp, fs.readdirSync(tmp).slice(0, 8).join(', '));
  app.exit(0);
});
