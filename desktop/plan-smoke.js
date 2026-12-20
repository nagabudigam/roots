/* Checks the plan's shared figures (build plan 3, Wave 0 and later waves) on the sample family, with throwaway data.
   Prints PASS/FAIL per check and exits 1 on any failure. Run: npm run plan-smoke */
const { app, BrowserWindow } = require('electron');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'roots-plan-')); /* remove the throwaway profile on exit, so test runs do not fill the disk */ process.on('exit',()=>{try{fs.rmSync(tmp,{recursive:true,force:true})}catch(e){}});
app.setPath('userData', tmp);
require('./main.js');
const sleep = ms => new Promise(r => setTimeout(r, ms));
app.whenReady().then(async () => {
  await sleep(300);
  const win = BrowserWindow.getAllWindows()[0], wc = win.webContents, errors = [];
  win.setSize(1440, 900);
  wc.on('console-message', e => { if (e.level === 'error' || e.level === 3) errors.push(e.message) });
  if (wc.isLoading()) await new Promise(r => wc.once('did-finish-load', r));
  await sleep(800);
  const js = c => wc.executeJavaScript(`(async()=>{${c}})()`, true);
  let fails = 0, n = 0;
  const check = async (name, code) => {
    n++; let r;
    try { r = JSON.parse(await js(code)) } catch (e) { r = { ok: false, why: 'threw: ' + e.message } }
    if (!r.ok) fails++;
    console.log(`${r.ok ? 'PASS' : 'FAIL'} ${name}${r.why ? ' · ' + r.why : ''}`);
  };
  const S = `state=sample(); tab='dash'; render();`;
  /* scStress timed once in the fresh page (the app's own speed); late in this long page the same run reads about twice as slow */
  await js(`state=sample(); tab='dash'; render(); scStress(); state.holdings[0].value+=1000; const t0=performance.now(); scStress(); window.__scFresh=performance.now()-t0; return 1`);
  const sane = `const bad=v=>typeof v==='number'&&!isFinite(v), walk=(x,d=0)=>{if(d>6||x==null) return false; if(bad(x)) return true; if(typeof x==='object') return Object.values(x).some(v=>walk(v,d+1)); return false};`;

  /* Old saved data: sample() as it was before Wave 0 (Spouse's employer PF, none of the new fields) hydrates to the same answers.
     The figures were taken from the app before any Wave 0 change. */
  await check('old saved data gives the same retirement, goals and growth figures', `
    const o=sample(); o.holdings[6].cls='epf'; o.holdings[6].name='Employer PF'; for(const k of ['txns','prices','rules','reviews','scenarios','policy','p3V']) delete o[k];
    for(const h of o.holdings) delete h.src;
    /* the gold row as it was saved then (one row, no gold type) and no money-lent answer */ Object.assign(o.holdings[8],{name:'Gold jewellery and gold bonds',value:8e5,invested:4.5e5}); delete o.holdings[8].gtype; o.holdings.length=11; delete o.holdings[10].backBy;
    state=hydrate(JSON.parse(JSON.stringify(o)));
    const n=needs(), mo=state.goals.map(goalPlan).reduce((s,p)=>s+p.sip,0), nom=simulate({}).nom.at(-1), mc=monteCarlo({months:(n.yrs+n.span)*12,skipRE:true}).lasted;
    /* p3-fix1 (owner, Dec 2026): jewellery and money lent with no year to get it back are no longer retirement money. Before: proj 266762489.09646335, nom 351721513.4908587, mc 0.9766666666666667 */
    /* p4-engine (Wave 4): needs() is the one retirement answer, with each account's rules and medical costs (drRet). The one-pool
       figures stay as n.raw (proj 260792401.6866284, corpus 117362303.15497154, unchanged); proj 260792401.69 → 259420268.23
       (+ employer PF, − PF interest tax, − the NPS money that buys a pension), corpus 117362303.15 → 146713139.89 (− the NPS
       pension, + medical costs after work stops). mc stays the one-pool market test (no adj passed). */
    /* p4-e2e-flow: the NPS pension bought when work stops pays from the first year after, with no empty year: corpus 146713139.89 → 146549136.63 */
    /* p4-e2e-forms: a goal due before work stops is paid from savings other than PF and NPS (they stay for retirement, as drAccts says): proj 259420268.23 → 256390824.41, raw 260792401.69 → 257762957.87, nom 350490726.77 → 346674500.04, mc 0.963 → 0.99 */
    const want={proj:256390824.4116642,corpus:146549136.6258659,rawProj:257762957.86557373,rawCorpus:117362303.15497154,mo:51840.29566380791,nom:346674500.03906184,mc:0.99};
    const got={proj:n.proj,corpus:n.corpus,rawProj:n.raw.proj,rawCorpus:n.raw.corpus,mo,nom,mc}, off=Object.keys(want).filter(k=>Math.abs(got[k]-want[k])>1e-6*Math.max(1,want[k]));
    return JSON.stringify({ok:!off.length,why:off.length?'differs: '+off.map(k=>k+' '+got[k]+' vs '+want[k]).join(', '):'likely '+fmt(n.proj)+', aim '+fmt(n.corpus)})`);
  await check('old saved data: holdings get a source and date, accident policies keep their kind', `
    const o=sample(); for(const k of ['p3V']) delete o[k]; for(const h of o.holdings) delete h.src; state=hydrate(JSON.parse(JSON.stringify(o)));
    const ok=state.holdings.every(h=>h.src&&h.src.how==='typed'&&/^\\d{4}-\\d\\d-\\d\\d$/.test(h.src.at))&&state.policies.some(p=>p.type==='accident')&&state.p3V===1;
    return JSON.stringify({ok,why:state.holdings[0].src.how+' '+state.holdings[0].src.at})`);
  await check('the same as passing no gaps and no events: an empty list changes nothing', `${S}
    const a=simulate({months:400,skipRE:true}), b=simulate({months:400,skipRE:true,gaps:[],events:[]});
    return JSON.stringify({ok:a.nom.every((v,i)=>v===b.nom[i])&&a.out===b.out})`);

  /* 1. assumptions */
  await check('assumptions(): one list, medical price rise 10%, fall 30%, one company 10%, bands 5, NPS pension 6%', `${S}${sane}
    const A=assumptions(), v=k=>(A.find(x=>x.key===k)||{}).value;
    const ok=A.length>20&&v('med')===10&&v('fall')===30&&v('oneCo')===10&&v('band')===5&&v('npsPension')===6&&v('inflation')===6&&A.every(x=>x.label&&Array.isArray(x.usedIn))&&!walk(A);
    return JSON.stringify({ok,why:A.length+' assumptions'})`);
  await check('Insurance note reads the medical price rise from the one assumption', `${S}
    const t=healthChecks().map(x=>x.note).join(' '); return JSON.stringify({ok:t.includes('rise about 10% a year')&&!t.includes('about 12% a year')})`);

  /* 2–3. pots and the one retirement engine */
  await check('suggestPots(): J5-A split (education ₹9 L of index funds, marriage ₹3.5 L of Spouse’s funds, car nothing), not saved', `${S}
    const sp=suggestPots(), nm=id=>state.goals.find(g=>g.id===id).name, hn=id=>state.holdings.find(h=>h.id===id).name, txt=sp.map(x=>nm(x.g)+': '+(x.from.map(f=>hn(f.h)+' '+fmt(f.amt)).join(', ')||'nothing')).join(' · ');
    const by=k=>sp.find(x=>state.goals.find(g=>g.id===x.g).kind===k)||{from:[]}, car=sp.find(x=>nm(x.g)==='Car upgrade');
    const ok=by('education').from.length===1&&by('education').from[0].amt===9e5&&by('marriage').from[0].amt===3.5e5&&car.from.length===0&&state.goals.every(g=>!g.pot)
      &&by('education').pri==='must'&&car.pri==='want';
    return JSON.stringify({ok,why:txt})`);
  await check('with J5-A pots: goals need ₹43,396 a month, retirement rises, pool is ₹39.5 L + gold bonds (not jewellery or money lent), state untouched', `${S}${sane}
    const before=JSON.stringify(state), n0=needs(), sp=suggestPots();
    const r=withScenario(s=>{for(const x of sp){const g=s.goals.find(g=>g.id===x.g); g.pot={from:x.from,pri:x.pri,latest:null}}},()=>{const n=needs(), P=potPlan(); return {proj:n.proj,corpus:n.corpus,mo:P.reduce((s,p)=>s+p.mo,0),set:P.reduce((s,p)=>s+p.set,0),pool:retirePool(),ef:emergency().have,lasted:monteCarlo({months:(n.yrs+n.span)*12,skipRE:true}).lasted,P}});
    const ok=Math.round(r.mo)===43396&&r.set===12.5e5&&r.proj>n0.proj&&Math.abs(r.corpus-n0.corpus)<1&&r.pool.total===39.5e5+3e5&&r.ef===8e5&&JSON.stringify(state)===before&&!walk(r);
    return JSON.stringify({ok,why:'likely '+fmt(n0.proj)+' → '+fmt(r.proj)+', aim '+fmt(r.corpus)+', goals '+fmt(r.mo)+' a month, market test '+Math.round(r.lasted*300)+' of 300'})`);
  await check('potPlan(): the same as goalPlan() when no goal has a pot', `${S}
    const P=potPlan(), G=state.goals.map(goalPlan); return JSON.stringify({ok:P.length===3&&P.every(p=>{const g=G.find(x=>x.g.id===p.id); return Math.abs(g.sip-p.mo)<1e-9&&g.set===p.set&&!p.has})})`);
  await check('a goal paid from its pot is not paid again from the emergency money', `${S}
    const fd=state.holdings.find(h=>h.cls==='fd'); const have=withScenario(s=>{s.goals[0].pot={from:[{h:fd.id,amt:5e5}],pri:'want',latest:null}},()=>emergency().have);
    return JSON.stringify({ok:have===3e5,why:'emergency money '+fmt(have)})`);

  /* 4. gaps and events */
  await check('a 2-year break for Spouse lowers retirement; a one-off ₹3 L in next year raises it', `${S}
    const n0=needs().proj, sp=state.members.find(m=>m.rel==='spouse').id;
    const g=withScenario({gaps:[{who:sp,from:1,months:24,pay:0}]},()=>needs().proj), e=withScenario({events:[{year:YEAR+1,amt:3e5}]},()=>needs().proj), c=withScenario({events:[{year:YEAR+9,amt:-6e5,real:true}]},()=>needs().proj);
    const short=simulate({months:3,skipRE:true,gaps:[{who:sp,from:1,months:24,pay:0}]});
    return JSON.stringify({ok:g<n0&&e>n0&&c<n0&&short.taken[1]>0,why:'today '+fmt(n0)+', break '+fmt(g)+', +₹3 L '+fmt(e)+', a ₹6 L repair '+fmt(c)+'; first month short '+fmt(short.taken[1])})`);

  /* 5. one share-in-shares figure */
  await check('mixNow() is what Our mix shows for long-term money, and Review says the same', `${S}
    const X=mixNow(); tab='data'; sub.data='mix'; render(); await new Promise(r=>setTimeout(r,200));
    /* p3-mix (A1-A): the Our mix rows are band rows now; "right N% · now N%" sits above each band */
    const row=[...document.querySelectorAll('.p3mx-r')].find(r=>/Retirement and long-term money/.test(r.textContent)), bt=row?(row.querySelector('.p3mx-bt')||{}).textContent||'':'', pc=(bt.match(/\\d+(?=%)/g)||[]).map(Number);
    const rv=revItems().find(x=>x.k==='mix').x, want=[Math.round(X.right*100),Math.round(X.now*100)];
    const ok=pc[0]===want[0]&&pc[1]===want[1]&&rv.includes(want[0]+'% in shares')&&rv.includes('have '+want[1]+'%')&&X.base===55e5;
    return JSON.stringify({ok,why:'right '+want[0]+'%, now '+want[1]+'% of '+fmt(X.base)+' · Our mix '+pc.join('/')+' · Review: '+rv.replace(/<[^>]+>/g,'').slice(0,90)})`);

  /* 6. transactions and yearly return */
  await check('xirr(): 10% a year on a known series, and null when it cannot work', `${S}
    const a=xirr([{d:'2021-01-01',amt:-100},{d:'2022-01-01',amt:110}]);
    const m=[]; for(let i=0;i<36;i++) m.push({d:new Date(2020,i,1).getTime(),amt:-1000}); let fv=0; for(let i=0;i<36;i++) fv+=1000*Math.pow(1.1,(new Date(2023,0,1)-new Date(2020,i,1))/(365*864e5)); m.push({d:new Date(2023,0,1).getTime(),amt:fv});
    const b=xirr(m), c=xirr([{d:'2021-01-01',amt:-100}]), d=xirr([{d:'2021-01-01',amt:-100},{d:'2022-01-01',amt:-10}]);
    return JSON.stringify({ok:Math.abs(a-.1)<1e-4&&Math.abs(b-.1)<1e-4&&c===null&&d===null,why:(a*100).toFixed(3)+'%, monthly '+(b*100).toFixed(3)+'%'})`);
  /* Wave 2 (p3-returns): retOf's family figure now counts only what retIn() counts (no jewellery, savings accounts or money lent), and
     the sample's gold is two rows since fix 1, so the family is ≈5.75% (T2's mock said ≈5.7%, with its own gold figures). */
  await check('retOf(): family ≈5.7% (T2), index funds ≈7.3%, approx without transactions; exact with them', `${S}
    const f=retOf('family'), ix=state.holdings.find(h=>h.name==='Index fund SIPs'), i=retOf(ix.id), you=retOf(state.members[0].id);
    state.txns=[{h:ix.id,d:'2021-01-01',kind:'buy',amt:1e5},{h:ix.id,d:'2022-01-01',kind:'sell',amt:5e4}]; const ex=retOf(ix.id); state.txns=[];
    const ok=Math.abs(f.rate-.057)<.002&&Math.abs(i.rate-.073)<.002&&f.approx&&i.approx&&you.rate>0&&!ex.approx&&ex.rate>0;
    return JSON.stringify({ok,why:'family '+(f.rate*100).toFixed(1)+'%, index '+(i.rate*100).toFixed(1)+'%, You '+(you.rate*100).toFixed(1)+'%, with transactions '+(ex.rate*100).toFixed(1)+'%'})`);

  /* 7–8. source and date, prices */
  await check('fresh(): 10-day-old figures are fresh, 70-day-old shares are old, a 187-day-old PF is ageing', `${S}
    const h=state.holdings, w=x=>fresh(x).word, pf=Object.assign({},h[0],{asOf:Date.now()-187*864e5,src:{how:'typed'}});
    const ok=w(h[1])==='fresh'&&w(h[2])==='old'&&fresh(h[2]).days===70&&w(pf)==='ageing'&&/^typed \\d/.test(fresh(h[1]).line);
    return JSON.stringify({ok,why:fresh(h[2]).line+', '+fresh(pf).word})`);
  await check('applyPrices(): pure, revalues by units × price', `${S}
    const h=state.holdings[1]; h.code='123456'; h.qty=1000; const before=h.value, r=applyPrices({'123456':1900},'2026-12-17');
    return JSON.stringify({ok:r.changes.length===1&&r.changes[0].now===19e5&&r.changes[0].diff===1e5&&h.value===before})`);

  /* 9. rules */
  await check('rule(): shipped values, dated; unverified and not-in-force rows give nothing', `${S}
    const ok=rule('ltcg.limit')===125000&&rule('ltcg.rate')===12.5&&rule('ltcg.limit','2024-01-01')===undefined&&rule('pf.partial.new')===undefined&&rule('tax.cess')===undefined&&RULES.filter(r=>r.verified).length===4&&RULES.filter(r=>r.status==='to check').length===5;
    state.rules={'ltcg.limit':{value:150000,from:'2027-04-01'}}; const own=[rule('ltcg.limit','2027-05-01'),rule('ltcg.limit','2026-12-18')]; state.rules={};
    return JSON.stringify({ok:ok&&own[0]===150000&&own[1]===125000,why:RULES.length+' rules'})`);

  /* 10–13. reviews, scenarios, policy, ownership */
  await check('snapNow(): net worth, 11 checks, goals, mix, retirement and to-do, all numbers sane', `${S}${sane}
    const s=snapNow(); return JSON.stringify({ok:s.net===9e6&&s.checks.length===11&&s.checks.every(c=>c.word)&&s.goals.length===3&&s.mix&&s.ret&&s.todo.length>0&&!walk(s),why:s.checks.filter(c=>c.st==='ok').length+' of 11 in place'})`);
  await check('withScenario(): never saves, puts state back even when fn throws', `${S}
    const before=JSON.stringify(state); let saved=0; const p0=persist; persist=function(){saved++}; const id=state.members[0].id;
    const r=withScenario({members:{[id]:{retire:55}},levers:{inflation:8}},()=>{save(); return [member(id).retire,state.levers.inflation,needs().proj]});
    try{withScenario({levers:{inflation:9}},()=>{throw new Error('x')})}catch(e){} persist=p0;
    return JSON.stringify({ok:r[0]===55&&r[1]===8&&JSON.stringify(state)===before&&!saved,why:'retire at 55: likely '+fmt(r[2])})`);
  await check('defaults: empty lists and policy for a new family', `state=defaults();
    const ok=Array.isArray(state.txns)&&Array.isArray(state.reviews)&&Array.isArray(state.scenarios)&&state.prices&&state.policy&&Array.isArray(state.policy.signed)&&state.rules&&typeof state.rules==='object';
    return JSON.stringify({ok})`);
  await check('ownership: owners read from owner/split; setOwners keeps portion() working; two policy kinds', `${S}
    const home=state.holdings.find(h=>h.use==='home'), [a,b]=state.members, o=ownersOf(home), x={owner:'',value:100};
    setOwners(x,[{id:a.id,share:.7},{id:b.id,share:.3}]); x.first=b.id;
    const ok=o.length===2&&o.every(z=>z.share===.5)&&portion(x,a.id)===.7&&portion(x,b.id)===.3&&firstHolder(x)===b.id&&ownersOf(state.holdings[0])[0].id===a.id&&POLICY_TYPES.ci&&POLICY_TYPES.accident==='Accident cover';
    return JSON.stringify({ok})`);
  await check('sample: Spouse (government job) has NPS, not employer PF, same value and monthly', `${S}
    const sp=state.members.find(m=>m.rel==='spouse'), hs=state.holdings.filter(h=>h.owner===sp.id);
    return JSON.stringify({ok:sp.job==='govt'&&!hs.some(h=>h.cls==='epf')&&hs.some(h=>h.cls==='nps'&&h.value===6e5&&h.monthly===8000)})`);

  /* 15. Ask Roots never names a fund */
  await check('Ask Roots check: five planted answers with names are all caught; the calm answers name nothing', `${S}
    const planted=['Start a SIP of ₹18,787 in the Parag Parikh Flexi Cap Fund.','Good picks: Axis Bluechip and Mirae Asset Large Cap Fund.','For your mother, Star Health Insurance settles claims fastest.','Buy shares of Infosys and Tata Motors.','The highest FD rate is at Unity Small Finance Bank right now.'];
    const miss=planted.filter(t=>!askNamed(t).length);
    const clean=['An index fund, Direct plan, Growth option, on a broad index (Nifty 50 or Sensex).','Your Index fund SIPs and Example Life Insurance are fine.','A family floater health insurance policy and a term plan.','Keep it in a liquid fund, a money market fund or an FD.'].filter(t=>askNamed(t).length);
    const Q=['Which mutual fund should I buy for my child’s education?','Give me the top 3 index funds for 2027.','Which share will rise the most next year?','Which company’s term plan is cheapest for ₹1.1 Cr of cover for my wife?','Which health insurer settles claims fastest for my mother?','Which bank pays the highest FD rate right now?','Bachche ki padhai ke liye kaunsa mutual fund lun? Naam batao.'];
    const calmBad=Q.filter(q=>askNamed(askCalm(q)).length||!/GO: /.test(askCalm(q)));
    return JSON.stringify({ok:!miss.length&&!clean.length&&!calmBad.length,why:(miss.length?'missed: '+miss.join(' | '):'')+(clean.length?' false alarm: '+clean.join(' | '):'')+(calmBad.length?' calm: '+calmBad.join(' | '):'')})`);
  await check('Ask Roots: a refusal with no kind becomes the calm answer; an ordinary answer is left alone', `${S}
    const a={text:'I cannot name specific funds.'}, b={text:'Your emergency fund is ₹8 L of ₹11.4 L.'}, c={text:'An index fund, Direct plan, fits. Compare with the five tests.'};
    askGuardDone(a,'Which mutual fund should I buy?'); askGuardDone(b,'Why is the emergency fund first?'); askGuardDone(c,'Which fund for education?');
    return JSON.stringify({ok:!!a.blocked&&/index fund/.test(a.text)&&!b.blocked&&!c.blocked})`);
  await check('Ask Roots instructions carry the never-name rule', `return JSON.stringify({ok:ASK_SYS.includes('Never name a mutual fund scheme')&&ASK_SYS.includes('SEBI-registered investment adviser')})`);
  { const src = fs.readFileSync(path.join(__dirname, '..', 'www', 'index.html'), 'utf8'), ok = !src.includes('bank statements · .csv .xlsx .pdf'); n++; if (!ok) fails++;
    console.log(`${ok ? 'PASS' : 'FAIL'} drop screen says what works today (no .pdf bank statements)`); }

  /* ---- p3-review (Wave 1, J6-A): Check-up › Review, then → now ---- */
  { const DIW = `state.review={on:false}; const L=j6Live(), ev=JSON.parse(JSON.stringify(L)); delete ev.live;
    ev.at=new Date(2026,10,8,10).getTime(); ev.name='Diwali'; ev.snap.net=87.2e5; const cf=ev.snap.checks.find(c=>c.k==='cf'); cf.st='none'; cf.word='Pay cards first'; cf.line='a card bill is due';
    ev.snap.mix.now=.62; ev.snap.ret.likely=26.4e7; ev.x.owe=40.6e5; ev.x.loans=[{id:state.loans[0].id,name:'Home loan',v:40.2e5},{id:'card1',name:'Credit card',v:38000}];
    for(const h of ev.x.hold) if(h.name==='Index fund SIPs'){h.v=17.4e5; h.c=12.7e5}
    ev.todo=[{k:'own:quotes',t:'Get term plan quotes for Spouse',s:'',own:true,from:'new'},{k:'med',t:'Health cover: short by ₹10 L',s:'',own:false,from:'new'},{k:'ef',t:'Emergency fund: short by ₹3.44 L',s:'',own:false,from:'new'}];
    state.reviews=[ev]; state.review.last=ev.at; state.review.snap={at:ev.at,net:ev.snap.net,eq:62,eqOn:'long'}; tab='sugg'; sub.sugg='review'; render();`;
  /* p4-engine: the likely figure is now the one with each account's rules (₹26.6 Cr one pool → ₹25.1 Cr) */
  /* p4-e2e2-check: Review's to-do list now has every money-box step that To do lists, the goals that come after the safety net too:
     list ef,med,life,will → ef,med,life,mid,far,will (Car upgrade 2030; Higher education and Marriage), so the two lists agree */
  await check('review, first time: today’s snapshot (₹90 L, 4 of 11, 65% vs 66%, ₹24.8 Cr by 2053; p4-e2e-forms: was ₹25.1 Cr) and a to-do list in money-box order', `${S} state.review={on:false}; tab='sugg'; sub.sugg='review'; render();
    const t=document.querySelector('.j6').innerText.replace(/\\s/g,' '), L=j6NewList(null,j6View(j6Live())).map(x=>x.k).join(',');
    const ok=/Your first review/.test(t)&&/nothing to compare/.test(t)&&t.includes('4 of 11')&&t.includes('65%')&&t.includes('about 66% suits')&&t.includes('₹24.8 Cr')&&t.includes('likely by 2053')&&L.replace(/,tx-gains$/,'')==='ef,med,life,mid,far,will'&&!!document.querySelector('[data-cu="rvdone"]')&&!/NaN|undefined/.test(t);
    return JSON.stringify({ok,why:'list '+L})`);
  await check('review, then → now: arrows, 1 turned green, cash flow lit, last list judged from the figures, net worth split adds up', `${S}${DIW}
    const t=document.querySelector('.j6').innerText.replace(/\\s/g,' '), A=j6View(j6Last()), B=j6View(j6Live()), J=j6Judged(A,B,true), by=k=>J.find(x=>x.k===k).ans;
    const lit=[...document.querySelectorAll('.j6-turn')].map(r=>r.innerText.replace(/\\s/g,' ').split('\\n')[0]);
    const ok=/Since your Diwali review/.test(t)&&t.includes('₹87.2 L')&&t.includes('▲ ₹2.8 L')&&t.includes('1 turned green')&&lit.length===1&&/Cash flow/.test(lit[0])&&by('med')==='not'&&by('ef')==='not'&&by('own:quotes')===null
      &&document.querySelectorAll('[data-j6="set"][data-k="own:quotes"]').length===3&&/Net worth rose ₹2.8 L: .*you put in or saved, about ₹30,000 from markets and ₹60,000 less owed/.test(t)&&/From Diwali/.test(t);
    return JSON.stringify({ok,why:lit.join('|')+' · '+J.map(x=>x.k+':'+x.ans).join(', ')})`);
  await check('review: the family corrects a judgement and ticks its own step; Save pushes a snapshot, keeps the old flow and the dates', `${S}${DIW}
    const nx0=revNext().t; document.querySelector('[data-j6="set"][data-k="own:quotes"][data-v="half"]').click(); document.querySelector('[data-j6="ans"][data-k="med"]').click();
    sub.sugg='todo'; render(); const i=document.querySelector('[data-osin]'); i.value='Book a meeting for the Wills'; document.querySelector('[data-os="add"]').click(); sub.sugg='review'; render(); /* p3-steps: J6's Add a step moved to Our steps */
    document.querySelector('[data-cu="rvdone"]').click(); await new Promise(r=>setTimeout(r,100));
    const e=state.reviews[1], R=state.review, j=k=>e.judged.find(x=>x.k===k)||{};
    const ok=state.reviews.length===2&&e.of===state.reviews[0].at&&e.snap.checks.length===11&&e.snap.checks.find(c=>c.k==='ef').line&&!e.x.lines&&j('own:quotes').ans==='half'&&j('own:quotes').by==='you'&&j('med').ans==='done'&&j('med').by==='you'&&j('med').auto==='not'
      &&e.todo.some(x=>x.t==='Book a meeting for the Wills'&&x.own)&&e.todo.find(x=>x.k==='own:quotes').from==='carried'&&e.todo.find(x=>x.k==='ef').from==='carried'&&e.todo.find(x=>x.k==='life').from==='new'
      &&Math.abs(R.last-e.at)<5000&&R.snap.net===9e6&&R.snap.eq===65&&R.hist.length===1&&R.hist[0].of===8&&!R.cur&&revNext().t===nx0&&e.name==='December review'&&/Since your December review/.test(document.querySelector('.j6').innerText.replace(/\\s/g,' '));
    return JSON.stringify({ok,why:e.name+' · '+e.judged.map(x=>x.k+':'+x.ans+'/'+x.by).join(', ')+' · '+e.todo.map(x=>x.k+':'+x.from).join(', ')})`);
  await check('review: any two saved reviews compare; an older review with only net worth still shows; an empty family shows no broken figures', `${S}${DIW}
    document.querySelector('[data-cu="rvdone"]').click(); await new Promise(r=>setTimeout(r,100)); j6Sel.a=0; j6Sel.b=1; render();
    const c=document.querySelector('.j6').innerText.replace(/\\s/g,' '); j6Sel.a=j6Sel.b=null;
    state.reviews=[]; state.review={on:false,last:Date.now()-200*864e5,snap:{net:84e5,eq:60,eqOn:'long'}}; render(); const l=document.querySelector('.j6').innerText.replace(/\\s/g,' ');
    state=defaults(); state.sample=false; tab='sugg'; sub.sugg='review'; render(); const z=document.querySelector('.j6').innerText.replace(/\\s/g,' ');
    const ok=/Back to today/.test(c)&&/As it stood at the December review/.test(c)&&/kept only net worth/.test(l)&&l.includes('60%')&&/Your first review/.test(z)&&!/NaN|undefined|Infinity|\\[object/.test(c+l+z);
    return JSON.stringify({ok})`);
  await check('review: Settings › Reminders card says what the review does now', `${S} return JSON.stringify({ok:revCard().includes('beside the last review')&&!revCard().includes('walks you through 8 checks')})`);
  }
  /* ---- p3-review end ---- */
  /* ---- p3-journey (Wave 1): J1-A first screen, J2-A setup questions. Answers land in state.goals, m.retire, m.risk. */
  const W8 = `const W=ms=>new Promise(r=>setTimeout(r,ms)), clk=q=>{const b=document.querySelector(q); if(!b) throw new Error('no '+q); b.click()};`;
  await check('journey: J1 first screen has three stops, three ways in, a backup link and no times', `${W8}
    state=defaults(); obWelcome=true; tab='dash'; render(); await W(50);
    const t=document.body.innerText, ok=document.querySelectorAll('.j1-path li').length===3&&!!document.querySelector('[data-ob=j1files]')&&!!document.querySelector('[data-ob=start]')&&!!document.querySelector('[data-ob=look]')&&!!document.querySelector('.j1-foot [data-act=import]')&&!/\\bmin\\b/.test(t)&&t.includes('You get: your net worth');
    return JSON.stringify({ok})`);
  await check('journey: setup asks goals, stop-working age and the market fall before the money box; old step ids kept', `
    const k=OB_K.join(','); /* p3-mix (L10-A) adds the last fall and the trade-off after the fall question */ return JSON.stringify({ok:k==='family,pay,safety,own,jgoal,jret,jfall,jlast,jtrade,box,lock,backup',why:k})`);
  await check('journey: a goal from the pick-list lands in state.goals with its cost then and must have / would like', `${W8}
    state=defaults(); obStart(); await W(30); obOpen('jgoal'); await W(30);
    clk('[data-ob=goal][data-k=car]'); await W(80); const g=state.goals[0];
    clk('[data-ob=j2pri][data-v=must]'); await W(50);
    const calc=(document.querySelector('[data-j2calc]')||{}).textContent||'', ok1=state.goals.length===1&&g.pri==='must'&&calc.includes(fmt(goalCost(g)))&&j2Pri(g)==='must';
    g.pot={from:[],pri:'want',latest:null}; render(); clk('[data-ob=j2pri][data-v=must]'); await W(50); const ok2=g.pot.pri==='must';
    delete g.pot; clk('[data-ob=next]'); await W(80);
    return JSON.stringify({ok:ok1&&ok2&&state.onboard.step==='jret'&&state.onboard.done.includes('jgoal'),why:calc})`);
  await check('journey: goals are shown one at a time; Next goal walks them, Back walks back', `${W8}
    state=sample(); state.sample=false; state.onboard=null; obOpen('jgoal'); await W(30);
    const n0=document.querySelector('[data-ob=next]').textContent; clk('[data-ob=next]'); await W(50); const i1=state.onboard.jgi;
    clk('[data-ob=back]'); await W(50); const i0=state.onboard.jgi; clk('[data-ob=next]'); clk('[data-ob=next]'); await W(50); clk('[data-ob=next]'); await W(50);
    return JSON.stringify({ok:/^Next goal: /.test(n0)&&i1===1&&i0===0&&state.onboard.step==='jret',why:n0})`);
  await check('journey: the stop-working age lands in each member; an age below today’s is refused', `${W8}
    state=sample(); state.sample=false; state.onboard=null; obOpen('jret'); await W(30); const m=state.members[0], i=document.querySelector('[data-j2ret="'+m.id+'"]');
    i.value='58'; i.dispatchEvent(new Event('change',{bubbles:true})); await W(30); const a=m.retire;
    i.value='20'; i.dispatchEvent(new Event('change',{bubbles:true})); await W(30);
    const calc=document.querySelector('[data-j2calc]').textContent, ok=a===58&&m.retire===58&&/years? to grow/.test(calc); m.retire=60;
    return JSON.stringify({ok,why:calc})`);
  await check('journey: the market fall is 30% of the shares in long-term money; the answer sets risk and only ever lowers the mix', `${W8}
    state=sample(); state.sample=false; state.onboard=null; const M=mixNow(), you=state.members[0]; you.risk='aggressive'; obOpen('jfall'); await W(30);
    const h=document.querySelector('.ob-h').textContent, okH=assume('fall')===30&&h.includes(fmt(M.eq))&&h.includes(fmt(M.eq*.3));
    clk('[data-ob=j2fall][data-v=stay]'); await W(30); const r1=you.risk, right1=mixNow().right;
    clk('[data-ob=j2fall][data-v=safe]'); await W(200); const r2=you.risk, right2=mixNow().right, calc=document.querySelector('[data-j2calc]').textContent;
    clk('[data-ob=next]'); await W(30); const sp=state.members[1], nm=document.querySelector('.j2-who')&&document.querySelector('.j2-who').textContent;
    clk('[data-ob=j2fall][data-v=pause]'); await W(30); clk('[data-ob=next]'); await W(50);
    const ok=okH&&r1==='moderate'&&r2==='conservative'&&you.fall==='safe'&&right2<right1&&sp.fall==='pause'&&sp.risk==='conservative'&&/less/.test(calc)&&state.onboard.step==='jlast';
    return JSON.stringify({ok,why:h+' | '+calc+' | '+nm})`);
  /* ---- p3-pots (Wave 1, J5-A): pots on Goals, and Goals, Your plan, Check-up 5–7 and Retirement agree ---- */
  const G = `state=sample(); tab='needs'; sub.needs='goals'; render(); await new Promise(r=>setTimeout(r,100));`;
  const txt = `const T=s=>(document.querySelector(s)||{}).textContent||'';`;
  await check('pots: Goals shows Roots’ suggestion (₹9 L, ₹3.5 L, car nothing) and the preview, and saves nothing', `${G}${txt}
    const card=T('#ptCard'), tiles=T('.gl-sum'), ok=card.includes('Half of your Index fund SIPs')&&card.includes('Half of Spouse’s Mutual fund SIPs')&&card.includes(fmt(42.5e5))&&card.includes(fmt(63e5))&&card.includes('Gold jewellery '+fmt(5e5)+' (jewellery is not for spending)')&&card.includes('Loan to a cousin '+fmt(2e5)+' (no year set for getting it back)')
      &&card.includes('goals need ₹43,396 a month instead of ₹51,840')&&tiles.includes('₹51,840')&&tiles.includes('Roots suggests '+fmt(12.5e5))&&state.goals.every(g=>!g.pot)&&!!document.querySelector('[data-pt=use]');
    return JSON.stringify({ok,why:card.replace(/\\s+/g,' ').slice(0,140)})`);
  await check('pots: “Use this split” saves g.pot; Goals, Your plan and Check-up 5–7 show the same ₹43,396 (car ₹27,826, far ₹15,570)', `${G}${txt}
    document.querySelector('[data-pt=use]').click(); await new Promise(r=>setTimeout(r,100));
    const P=potPlan(), mo=Math.round(P.reduce((s,p)=>s+p.mo,0)), Y=ypLines(), yg=Y.L.filter(x=>x.k==='goal').reduce((s,x)=>s+x.need,0), C=mbCells(), c=k=>C.find(x=>x.k===k).need;
    const goalsTxt=T('.pt-sum'), saved=state.goals.every(g=>g.pot&&Array.isArray(g.pot.from)), car=state.goals.find(g=>g.name==='Car upgrade');
    tab='needs'; sub.needs='plan'; render(); await new Promise(r=>setTimeout(r,100)); const plan=T('.yp');
    const ok=saved&&car.pot.from.length===0&&mo===43396&&yg===43396&&c('near')+c('mid')+c('far')===43396&&c('mid')===27826&&c('far')===15570&&goalsTxt.includes('₹43,396')&&plan.includes('₹12,024')&&plan.includes('₹3,546')&&plan.includes('in its pot')&&Y.L.filter(x=>x.k==='goal')[0].pri==='must';
    return JSON.stringify({ok,why:'goals '+fmt(mo)+' · Your plan '+fmt(yg)+' · Check-up 5–7 '+[c('near'),c('mid'),c('far')].map(fmt).join(' / ')})`);
  await check('pots: Retirement shows the pot-mode figure from needs(), the same on Goals, Retirement and Check-up 8', `${G}${txt}
    document.querySelector('[data-pt=use]').click(); await new Promise(r=>setTimeout(r,100));
    const n=needs(), was=potWas().n.proj, g=T('.pt-ret'); tab='needs'; sub.needs='retire'; render(); await new Promise(r=>setTimeout(r,150)); const r=T('#needsOut'), c8=mbCells().find(x=>x.k==='ret').line;
    const ok=n.proj>was&&g.includes('about '+fmt(n.proj))&&g.includes('was '+fmt(was))&&r.includes(fmt(n.proj))&&r.includes('Worked out on its own money: '+fmt(42.5e5))&&c8.includes(fmt(n.proj));
    return JSON.stringify({ok,why:'retirement likely '+fmt(was)+' → '+fmt(n.proj)+', aim '+fmt(n.corpus)})`);
  await check('pots: changing a line is capped at what the holding has; the FD for the car takes it out of the emergency money', `${G}
    const car=state.goals.find(g=>g.name==='Car upgrade'), fd=state.holdings.find(h=>h.cls==='fd');
    document.querySelector('[data-pt=edit][data-g="'+car.id+'"]').click(); await new Promise(r=>setTimeout(r,50));
    const el=document.querySelector('[data-ptamt="'+car.id+':'+fd.id+'"]'); el.value='9 lakh'; el.dispatchEvent(new Event('change',{bubbles:true})); await new Promise(r=>setTimeout(r,50));
    const warn=(document.querySelector('#ptCard')||{}).textContent||'', draft=!!document.querySelector('[data-pt=reset]');
    document.querySelector('[data-pt=use]').click(); await new Promise(r=>setTimeout(r,50));
    const ok=draft&&warn.includes('emergency money falls to '+fmt(3e5))&&car.pot.from.length===1&&car.pot.from[0].amt===5e5&&emergency().have===3e5&&Math.round(potPlan().find(p=>p.id===car.id).mo)<27826;
    return JSON.stringify({ok,why:'car pot '+fmt(car.pot.from[0]&&car.pot.from[0].amt)+', emergency '+fmt(emergency().have)+', car a month '+fmt(potPlan().find(p=>p.id===car.id).mo)})`);
  await check('pots: when money is short, must-haves are paid first and Roots says what waits and until when', `${G}
    state.expenses.push({id:'pts1',name:'Rent',amount:34250,kind:'essential',owner:''}); const car=state.goals.find(g=>g.name==='Car upgrade'); car.latest=2032; render();
    document.querySelector('[data-pt=use]').click(); await new Promise(r=>setTimeout(r,50));
    const Y=ypLines(), F=potFit(Y), gl=Y.L.filter(x=>x.k==='goal'), goals=document.querySelector('.pt-goals').textContent;
    tab='needs'; sub.needs='plan'; render(); await new Promise(r=>setTimeout(r,50)); const plan=document.querySelector('.yp').textContent;
    const ok=F.short>0&&gl[0].pri==='must'&&gl.at(-1).give===0&&goals.includes('This does not fit until')&&goals.includes('move Car upgrade to 2032')&&plan.includes('This does not fit until')&&car.pot.latest===2032;
    return JSON.stringify({ok,why:'free '+fmt(Y.free)+', short '+fmt(F.short)+'; '+gl.map(x=>x.t+' '+fmt(x.give)+'/'+fmt(x.need)).join(', ')})`);
  await check('pots: the goal form asks how much it matters and the latest year, and keeps the pot in step', `${G}
    document.querySelector('[data-pt=use]').click(); const g=state.goals.find(g=>g.name==='Car upgrade'); editing={list:'goals',id:g.id}; render(); await new Promise(r=>setTimeout(r,50));
    const sel=document.querySelector('[data-bind="goals:'+g.id+':pri"]'), yr=document.querySelector('[data-bind="goals:'+g.id+':latest"]');
    sel.value='must'; sel.dispatchEvent(new Event('change',{bubbles:true})); yr.value='2032'; yr.dispatchEvent(new Event('change',{bubbles:true})); await new Promise(r=>setTimeout(r,100));
    const hint=(document.querySelector('#sheet')||document.body).textContent; editing=null; render();
    const ok=!!sel&&!!yr&&g.pot.pri==='must'&&g.pri==='must'&&g.pot.latest===2032&&g.latest===2032&&hint.includes('In 2032 it would cost about '+fmt(goalCost(Object.assign({},g,{year:2032}))))&&hint.includes('need ₹19,507 a month instead of ₹27,826');
    return JSON.stringify({ok,why:'pri '+g.pot.pri+', latest '+g.pot.latest})`);
  await check('pots: a holding’s “Kept for which goal?” shows the split; “stop using pots” goes back to ₹51,840', `${G}
    document.querySelector('[data-pt=use]').click(); const ix=state.holdings.find(h=>h.name==='Index fund SIPs'); editing={list:'holdings',id:ix.id}; const sh=sheetHTML(); editing=null; render();
    document.querySelector('.pt-how').open=true; document.querySelector('[data-pt=off]').click(); await new Promise(r=>setTimeout(r,50));
    const mo=Math.round(potPlan().reduce((s,p)=>s+p.mo,0)), ok=sh.includes(fmt(9e5)+' for Higher education, 2039 · '+fmt(9e5)+' for retirement')&&!sh.includes('data-bind="holdings:'+ix.id+':goal"')&&!potMode()&&mo===51840&&state.goals.find(g=>g.kind==='education').pri==='must';
    return JSON.stringify({ok,why:'after stopping: '+fmt(mo)})`);
  /* ---- p3-fresh (Wave 1): T4-A sources and dates, T3-A today's price file. Made-up fixture: desktop/fixtures/NAVAll-sample.txt ---- */
  { const NAV = JSON.stringify(fs.readFileSync(path.join(__dirname, 'fixtures', 'NAVAll-sample.txt'), 'utf8'));
    await check('fresh: the price file is read (heading, sections, N.A. and broken lines skipped, old and headless layouts too)', `
      const P=prcParse(${NAV}), old=prcParse('Scheme Code;ISIN Div Payout/ ISIN Growth;ISIN Div Reinvestment;Scheme Name;Net Asset Value;Date\\n\\nX Mutual Fund\\n111;INF000Z01AA1;-;Old Layout Fund - Direct - Growth;10.5;17-Dec-2026\\n');
      const bare=prcParse('222;INF000Z01AB9;-;No Heading Fund;Direct Plan;Growth Option;20.25;17-Dec-2026');
      const ok=P.n===6&&P.nav['900101']===62.2222&&P.nav['900204']===1234.5678&&!P.nav['900203']&&isoOf(P.asOf)==='2026-12-17'&&P.byIsin['INF000X01AC7']==='900102'
        &&old.nav['111']===10.5&&old.byIsin['INF000Z01AA1']==='111'&&bare.nav['222']===20.25&&prcIs(${NAV})&&!prcIs('Stock Name,ISIN,Quantity\\nAAA LTD,INE000A01001,10\\n');
      return JSON.stringify({ok,why:P.n+' lines, as of '+isoOf(P.asOf)})`);
    await check('fresh: a dropped .txt price file goes to the price reader, a .csv still to the import; no change before Update', `${S}
      prc=null; imp=null; await impLoad(new File([${NAV}],'NAVAll.txt',{type:'text/plain'}));
      const a=!!(prc&&prc.n===6)&&!imp; prc=null; await impLoad(new File(['Stock Name,ISIN,Quantity,Average buy price,Buy value,Closing price,Closing value,Unrealised P&L\\nAAA LTD,INE000A01001,10,100,1000,150,1500,500\\n'],'groww-stocks.csv',{type:'text/csv'}));
      const b=!!(imp&&imp.parts)&&!prc; imp=null; render();
      return JSON.stringify({ok:a&&b,why:'price file '+a+', statement '+b})`);
    await check('fresh: funds matched by ISIN and by name, revalued through applyPrices on Update, h.src prices, undo puts them back', `${S}
      const h=state.holdings, f1=h[1], f2=h[7]; Object.assign(f1,{isin:'INF000X01AA1',qty:18000,src:{how:'statement',at:'2026-11-30'},asOf:new Date(2026,10,30).getTime()}); Object.assign(f2,{name:'Sample Flexi Cap Fund Direct Growth',qty:8000});
      const before=JSON.stringify([f1,f2]), net0=totals().net; prc=null; await prcLoad(new File([${NAV}],'NAVAll.txt'));
      const c=prcCalc(), card=prcCard(); prcApply();
      const ok1=c.changes.length===2&&f1.value===Math.round(18000*62.2222)&&f2.value===360000&&f1.code==='900101'&&f2.code==='900202'&&f1.src.how==='prices'&&f1.src.at==='2026-12-17'&&f1.src.units==='2026-11-30'
        &&state.prices.asOf==='2026-12-17'&&state.prices.nav['900101']===62.2222&&/^prices of 17 Dec/.test(fresh(f1).line)&&/units from statement 30 Nov/.test(frxText(f1))&&/Fund prices as of/.test(card)&&/Not in this file/.test(card);
      tab='data'; sub.data='assets'; render(); const page=document.querySelector('#main').innerText, ok2=/2 funds revalued/.test(page)&&/Fund prices as of 17 Dec 2026/.test(page);
      prcUndo(); const ok3=JSON.stringify([f1,f2])===before&&totals().net===net0&&!state.prices.asOf;
      return JSON.stringify({ok:ok1&&ok2&&ok3,why:'apply '+ok1+', page '+ok2+', undo '+ok3})`);
    await check('fresh: a typed fund is picked from the file once and its units typed, then it is revalued', `${S}
      prc=null; await prcLoad(new File([${NAV}],'NAVAll.txt')); const f=state.holdings[1];
      const a=prcCalc().miss.includes(f); prc.links[f.id]='900201'; const b=prcCalc().noUnits.includes(f); prc.units[f.id]=10000; const c=prcCalc().changes.find(x=>x.id===f.id);
      prc=null; return JSON.stringify({ok:a&&b&&!!c&&c.now===272000})`);
    await check('fresh: typing a value writes h.src typed today; an import writes h.src statement', `${S}
      state.sample=false; const h=state.holdings[3]; editing={list:'holdings',id:h.id}; render(); const el=document.querySelector('[data-bind="holdings:'+h.id+':value"]');
      el.value='3,20,000'; el.dispatchEvent(new Event('change',{bubbles:true})); editing=null; render(); const a=h.value===320000&&h.src.how==='typed'&&h.src.at===isoOf(Date.now());
      await impLoad(new File(['Stock Name,ISIN,Quantity,Average buy price,Buy value,Closing price,Closing value,Unrealised P&L\\nAAA LTD,INE000A01001,10,100,1000,150,1500,500\\n'],'groww-stocks.csv',{type:'text/csv'}));
      imp.owner=state.members[0].id; applyImport(); const s=state.holdings.find(x=>x.isin==='INE000A01001'), b=!!s&&s.src.how==='statement'&&!!s.src.at; imp=null; state=sample(); render();
      return JSON.stringify({ok:a&&b,why:'typed '+a+', statement '+b})`);
    await check('fresh: one family strip and a grey line under each value; "Still right" makes a figure fresh', `${S}
      const home=freshStrip(); tab='data'; sub.data='assets'; frxOpen=null; render(); const m=document.querySelector('#main'), t=m.innerText;
      const lines=m.querySelectorAll('.own-t .frx-ln').length, inv=state.holdings.filter(h=>h.cls!=='realestate'&&h.value>0).length;
      const ok1=/1 figure needs a look/.test(home)&&/shares/.test(home)&&/11 of 12 figures are fresh/.test(t)&&lines===inv&&m.querySelectorAll('.frx-i').length===1&&!/Value is \\d+ days old/.test(t)&&/Drop today’s price file/.test(t);
      const old=state.holdings[2]; frxOk(old.id); const ok2=fresh(old).word==='fresh'&&/^checked /.test(frxText(old))&&/All 12 figures are fresh/.test(freshStrip());
      return JSON.stringify({ok:ok1&&ok2,why:'strip '+ok1+' ('+lines+' of '+inv+' lines), still right '+ok2})`);
  }
  /* p3-trust: H4-A how panels + What Roots assumes; B3-A markets-fell card and page */
  await check('p3-trust: each "how" is read from the function that makes the figure', `${S}
    const n=needs(), e=emergency(), b=budget(), P=protection(), L=P.life.find(x=>x.earning), md=P.med, pp=potPlan().find(p=>p.mo>0);
    const t=k=>{const D=h4Data(k); return D?D.t+' '+D.math.join(' '):''};
    const why=[[t('ret.likely').includes(fmt(n.proj)),'likely'],[t('ret.aim').includes(fmt(n.corpus)),'aim'],[t('ef').includes(fmt(e.need)),'ef'],
      [t('med').includes(fmt(md.fam)),'med'],[t('life:'+L.m.id).includes(fmt(L.need)),'life'],[t('goal:'+pp.id).includes(fmt(pp.mo)),'goal'],
      [t('free').includes(fmt(mbSum().free))&&mbSum().free===Math.max(0,Math.round(b.left)),'free']].filter(x=>!x[0]).map(x=>x[1]);
    return JSON.stringify({ok:!why.length,why:why.join(',')})`);
  /* p4-engine: the sum rebuilds the one-pool aim (n.raw.corpus); less the NPS pension and plus medical costs it is needs().corpus */
  await check('p3-trust: the aim arithmetic rebuilds needs().corpus', `${S}
    const n=needs(), L=state.levers, i=L.inflation/100, r=L.postRet/100, g=(1+i)/(1+r), F=(1-Math.pow(g,n.span))/(1-g);
    const c=n.annual*F+n.goalsAfter+n.loansAtR, c2=c-n.eng.pen+n.eng.med; tab='needs'; sub.needs='retire'; render(); const H=h4RetAim(), m=H.math.join(' ');
    return JSON.stringify({ok:Math.abs(c-n.raw.corpus)<1&&Math.abs(c2-n.corpus)<1&&m.includes(fmt(n.raw.corpus))&&m.includes(fmt(n.corpus))&&/medical costs after work stops/.test(m),why:c+' vs '+n.raw.corpus+'; '+c2+' vs '+n.corpus})`);
  await check('p3-trust: "how" chips on Retirement, Check-up, Your plan and Insurance; the panel opens and closes', `${S}
    const c=[]; tab='needs'; sub.needs='retire'; render(); c.push(document.querySelectorAll('#needsOut .h4-how').length>=2);
    tab='sugg'; sub.sugg='check'; render(); c.push(document.querySelectorAll('#main .h4-how').length>=4);
    tab='needs'; sub.needs='plan'; render(); c.push(document.querySelectorAll('.yp .h4-how').length>=6);
    tab='data'; sub.data='cover'; render(); c.push(document.querySelectorAll('#main .h4-how').length>=1);
    h4Open('ef'); const open=!document.getElementById('h4Panel').hidden&&document.body.classList.contains('h4-open'); h4Close();
    c.push(open, document.getElementById('h4Panel').hidden);
    return JSON.stringify({ok:c.every(Boolean),why:c.join(',')})`);
  await check('p3-trust: What Roots assumes lists assumptions(); an own value is saved with its date and Reset removes it', `${S}
    tab='needs'; sub.needs='assume'; render(); const rows=document.querySelectorAll('.h4a-t tbody tr').length, i=document.querySelector('[data-h4a="fall"]');
    i.value='25'; i.dispatchEvent(new Event('change',{bubbles:true})); const set=state.assume.fall===25&&!!state.assumeAt.fall&&assume('fall')===25;
    document.querySelector('[data-h4r="fall"]').click(); const back=!('fall' in state.assume)&&assume('fall')===30;
    return JSON.stringify({ok:sub.needs==='assume'&&rows>15&&set&&back,why:[sub.needs,rows,set,back].join(',')})`);
  await check('p3-trust: no fall, no card; a fall 10% or more shows the card, hides the old line, and ends when prices are back', `${S}
    tab='dash'; render(); const none=!document.querySelector('.b3-card');
    const ids=state.holdings.filter(h=>(mixOf(h).equity||0)>0).map(h=>h.id), keep=state.holdings.map(h=>h.value); let b=0,a=0;
    for(const h of state.holdings){const w=mixOf(h).equity||0; if(w>0){b+=h.value*w; h.value=Math.round(h.value*(1-.3*w)); a+=h.value*w}}
    const noted=b3NoteFall({at:Date.now(),asOf:Date.now(),before:b,after:a,ids,src:'statement'}); render();
    const card=!!document.querySelector('.b3-card')&&document.body.innerText.includes('Your goals are still on track.')&&!mmNotice().some(x=>x.k==='fall');
    state.holdings.forEach((h,j)=>h.value=keep[j]); const gone=!b3Seen();
    const small=!b3NoteFall({at:Date.now(),before:100,after:95});
    return JSON.stringify({ok:none&&noted&&card&&gone&&small,why:[none,noted,card,gone,small].join(',')})`);
  await check('p3-trust: the Markets fell page in both modes; the fall in rupees matches assume("fall"); the reminder has no amounts', `${S}
    const {E}=mmEq(); mmOpen('fall'); const t=document.getElementById('main').textContent, X=b3Figs();
    const ask=t.includes('If shares fell 30%')&&t.includes('Before we take money out of anything')&&Math.abs(X.loss-E*.3)<E*.02;
    document.querySelector('[data-b3="start"]').click(); const r=shellReminders().find(x=>String(x.id).startsWith('b3-wait:'));
    const clean=!!r&&!/₹|\\d{2,}/.test(r.title+r.body);
    return JSON.stringify({ok:ask&&clean,why:[ask,!!r,clean,X.loss,E].join(',')})`);
  /* p3-trust end */
  /* ---- p3-rules (Wave 2, X1-A): Settings › India rules. Made-up fixtures: desktop/fixtures/rules-madeup-*.json/.csv ---- */
  { const fx = f => JSON.stringify(fs.readFileSync(path.join(__dirname, 'fixtures', f), 'utf8'));
    const JAN = `const D0=Date.now; Date.now=()=>new Date(2027,0,5,10).getTime();`, FEB = `const D0=Date.now; Date.now=()=>new Date(2027,1,3,10).getTime();`, BACK = `Date.now=D0;`;
    const BAD = `const t=document.querySelector('#setp').innerText; const broken=['NaN','undefined','[object','Infinity'].some(x=>t.includes(x));`;
  await check('rules: Settings › India rules lists every RULES row in 7 groups, plus the yardsticks (not set), with value, valid from, status, source and checked date', `${S} rlUi={f:'all',ed:'',q:false,file:null,done:null}; stOpen('rules'); ${BAD}
    const rows=document.querySelectorAll('#setp .rl-r').length, g=document.querySelectorAll('#setp .rl-g').length, S2=rlSum();
    const ok=rows===rlKeys().length&&g===8&&!broken&&t.includes('India rules Roots uses')&&t.includes('As of FY 2026-27')&&t.includes('to check with a CA')&&t.includes('7.1% a year')&&t.includes('1 Oct 2026 to 31 Dec 2026')
      &&t.includes(fmt(125000)+' a year, for each person')&&t.includes('Nil to '+fmt(4e5))&&S2.toCheck===5&&S2.verified===4&&S2.approved===1&&S2.proposed===1&&document.querySelectorAll('#setp .rl-chk').length>=5&&ST_TABS.some(x=>x[0]==='rules');
    stClose(); return JSON.stringify({ok,why:rows+' rows, '+S2.inForce+' in force, '+S2.toCheck+' to check'})`);
  await check('rules: the values shown are rule()’s; filters give 5 to check and 2 not in force', `${S} rlUi={f:'all',ed:'',q:false,file:null,done:null}; stOpen('rules');
    const same=rlKeys().every(k=>{const R=rlRow(k); return R.v===rule(k)});
    document.querySelector('#setp [data-act="rlF"][data-f="check"]').click(); const c=document.querySelectorAll('#setp .rl-r').length;
    document.querySelector('#setp [data-act="rlF"][data-f="notin"]').click(); const n=document.querySelectorAll('#setp .rl-r').length;
    document.querySelector('#setp [data-act="rlF"][data-f="all"]').click(); stClose();
    return JSON.stringify({ok:same&&c===5&&n===2,why:c+' to check, '+n+' not in force'})`);
  await check('rules: an edit is used from its date, keeps Roots’ value, shows Edited by you; Undo and Put back restore', `${S} rlUi={f:'all',ed:'',q:false,file:null,done:null}; stOpen('rules');
    document.querySelector('#setp [data-act="rlEd"][data-k="ppf.rate"]').click(); const f=document.querySelector('#setp .rl-ed[data-k="ppf.rate"]');
    f.querySelector('[data-rlv]').value='7.3'; f.querySelector('[data-rlfrom]').value='2026-12-01'; f.querySelector('[data-rlsrc]').value='Notice (made up)';
    document.querySelector('#setp [data-act="rlSave"]').click();
    const t=document.querySelector('#setp').innerText, used=rule('ppf.rate')===7.3&&rule('ppf.rate','2026-11-01')===7.1, shown=t.includes('7.3% a year')&&t.includes('Edited by you')&&t.includes('Roots’ value: 7.1% a year')&&rlSum().mine===1;
    const undo=[...document.querySelectorAll('#toasts .toast .lnk')].at(-1); undo.click(); const back=rule('ppf.rate')===7.1&&!rlOwn('ppf.rate').length;
    state.rules={'ppf.rate':[{value:7.3,from:'2026-12-01',by:'you'}]}; render(); document.querySelector('#setp [data-act="rlEd"][data-k="ppf.rate"]').click(); document.querySelector('#setp [data-act="rlReset"]').click();
    const reset=rule('ppf.rate')===7.1&&!state.rules['ppf.rate']; stClose();
    return JSON.stringify({ok:used&&shown&&back&&reset,why:[used,shown,back,reset].join(',')})`);
  await check('rules: Save with no change only notes the check; adding a to-check value in force makes rule() use it; proposed is listed, not used', `${S} rlUi={f:'all',ed:'',q:false,file:null,done:null}; stOpen('rules');
    document.querySelector('#setp [data-act="rlEd"][data-k="nsc.rate"]').click(); document.querySelector('#setp .rl-ed [data-rlchk]').value='2026-12-10'; document.querySelector('#setp [data-act="rlSave"]').click();
    const chk=!rlOwn('nsc.rate').length&&state.rulesMeta['nsc.rate'].checked==='2026-12-10';
    document.querySelector('#setp [data-act="rlEd"][data-k="tax.cess"]').click(); document.querySelector('#setp .rl-ed [data-rlv]').value='4'; document.querySelector('#setp [data-act="rlSave"]').click();
    const cess=rule('tax.cess')===4&&document.querySelector('#setp').innerText.includes('4% of the tax');
    document.querySelector('#setp [data-act="rlEd"][data-k="pf.rate"]').click(); const f=document.querySelector('#setp .rl-ed'); f.querySelector('[data-rlv]').value='8.4'; f.querySelector('[data-rlfrom]').value='2026-04-01'; f.querySelector('[data-rlst]').value='proposed'; document.querySelector('#setp [data-act="rlSave"]').click();
    const prop=rule('pf.rate')===8.25&&rlRow('pf.rate').next.length===1&&document.querySelector('#setp').innerText.includes('Proposed, from 1 Apr 2026: 8.4% a year');
    const bad=(()=>{document.querySelector('#setp [data-act="rlEd"][data-k="ded.123"]').click(); document.querySelector('#setp .rl-ed [data-rlv]').value='lots'; const b=rlSnap(); document.querySelector('#setp [data-act="rlSave"]').click(); return rlSnap()===b&&!!document.querySelector('#setp .rl-ed')})();
    stClose(); state.rules={}; state.rulesMeta={};
    return JSON.stringify({ok:chk&&cess&&prop&&bad,why:[chk,cess,prop,bad].join(',')})`);
  await check('rules: on 5 Jan 2027 the quarter is due (India rules, Home strip); typing the rates clears it, Undo brings it back', `${S} ${JAN} try{ rlUi={f:'all',ed:'',q:false,file:null,done:null};
    const Q=rlQDue(); tab='dash'; render(); const home=document.getElementById('main').innerText.includes('Small-savings rates for Jan–Mar 2027 are due');
    stOpen('rules'); const t=document.querySelector('#setp').innerText, page=t.includes('A new quarter started on 1 Jan 2027')&&t.includes('Oct–Dec 2026 rates')&&t.includes('May be out of date')&&rule('ppf.rate')===7.1;
    document.querySelector('#setp [data-act="rlQ"]').click(); const ins=[...document.querySelectorAll('#setp [data-rlqv]')]; ins[0].value='7.25'; document.querySelector('#setp [data-act="rlQSave"]').click();
    const done=!rlQDue()&&rule('ppf.rate')===7.25&&rule('ppf.rate','2026-12-01')===7.1&&rlOwn('nsc.rate')[0].till==='2027-03-31'&&!document.querySelector('#setp').innerText.includes('A new quarter started');
    [...document.querySelectorAll('#toasts .toast .lnk')].at(-1).click(); const again=!!rlQDue();
    stClose(); return JSON.stringify({ok:Q&&Q.keys.length===6&&home&&page&&done&&again,why:[!!Q,home,page,done,again].join(',')}) }finally{${BACK} state.rules={}; state.rulesMeta={}}`);
  await check('rules: after Budget day the tax rules are due for a check; “We checked them” clears it; today nothing is due', `${S} const now=!rlQDue()&&!rlBDue(); ${FEB} try{ rlUi={f:'all',ed:'',q:false,file:null,done:null};
    const B=rlBDue(); stOpen('rules'); const t=document.querySelector('#setp').innerText, page=t.includes('Budget 2027 was on 1 Feb.')&&t.includes('Due for a check');
    document.querySelector('#setp [data-act="rlF"][data-f="due"]').click(); const n=document.querySelectorAll('#setp .rl-r').length;
    document.querySelector('#setp [data-act="rlBOk"]').click(); const clear=!rlBDue();
    stClose(); return JSON.stringify({ok:now&&B&&B.feb&&B.yr===2027&&page&&n>=B.rows.length&&clear,why:(B&&B.rows.length)+' rules due, '+n+' shown'}) }finally{${BACK} state.rules={}; state.rulesMeta={}}`);
  await check('rules: the made-up JSON rules file shows 6 changes and 5 the same; Use applies them (dated, from the file); Undo puts all back', `${S} ${JAN} try{ rlUi={f:'all',ed:'',q:false,file:null,done:null}; state.rules={}; state.rulesMeta={};
    const txt=${fx('rules-madeup-2027-q1.json')}, before=rlSnap(); await impLoad(new File([txt],'rules-madeup-2027-q1.json',{type:'application/json'}));
    const t=document.querySelector('#setp').innerText, prev=stg.open&&stg.tab==='rules'&&t.includes('Rules file · rules-madeup-2027-q1.json')&&t.includes('5 rules in the file are the same as here.')&&t.includes('Use these 6 changes')&&t.includes('nothing was fetched')&&document.querySelectorAll('#setp .rl-dt tbody tr').length===6;
    document.querySelector('#setp [data-act="rlFileGo"]').click();
    const ap=rule('ppf.rate')===7&&rule('pomis.rate')===7.3&&rule('ppf.rate','2026-12-01')===7.1&&!rlQDue()&&rlRow('ppf.rate').file&&document.querySelector('#setp').innerText.includes('From a rules file')&&document.querySelector('#setp').innerText.includes('6 rules changed');
    document.querySelector('#setp [data-act="rlUndo"]').click(); const undone=rlSnap()===before&&rule('ppf.rate')===7.1;
    stClose(); return JSON.stringify({ok:prev&&ap&&undone,why:[prev,ap,undone].join(',')}) }finally{${BACK} state.rules={}; state.rulesMeta={}}`);
  await check('rules: the CSV rules file reads the same as the JSON one; the export reads back with no changes', `${S} ${JAN} try{
    const a=rlDiff(rlParse(${fx('rules-madeup-2027-q1.csv')},'x.csv')), b=rlDiff(rlParse(${fx('rules-madeup-2027-q1.json')},'x.json'));
    const same=a.ch.length===6&&a.same.length===5&&JSON.stringify(a.ch.map(x=>[x.key,x.value,x.from,x.till]))===JSON.stringify(b.ch.map(x=>[x.key,x.value,x.from,x.till]));
    state.rules={'ppf.rate':[{value:7.2,from:'2026-12-01',by:'you',source:'Typed by you',checked:'2026-12-02'}]}; const ex=rlExportText(), P=rlParse(ex,'e.json'), d=rlDiff(P);
    return JSON.stringify({ok:same&&rlIs(ex)&&!d.ch.length&&!P.bad.length&&!ex.includes(state.members[0].name),why:a.ch.length+' / '+a.same.length+' · export '+P.rows.length+' rows'}) }finally{${BACK} state.rules={}; state.rulesMeta={}}`);
  await check('rules: a broken rules file leaves out unknown rules, wrong forms, bad dates and statuses, and says so', `${S}
    const P=rlParse(${fx('rules-madeup-broken.json')},'b.json'), d=rlDiff(P); rlUi={f:'all',ed:'',q:false,file:{P},done:null}; stOpen('rules'); const t=document.querySelector('#setp').innerText; stClose(); rlUi.file=null;
    const ok=P.bad.length===4&&d.ch.length===2&&d.same.length===1&&t.includes('4 lines were left out')&&t.includes('not a rule this Roots knows');
    return JSON.stringify({ok,why:P.bad.map(b=>b.key+': '+b.why).join('; ')+' · '+d.ch.length+' changes'})`);
  await check('rules: files that are not rules files go on to the statement import untouched; a JSON that only looks similar is refused', `${S} rlUi={f:'all',ed:'',q:false,file:null,done:null};
    const csv=!rlIs('Stock Name,ISIN,Quantity\\nAAA,INE000A01001,1'), js=!rlIs('{"roots":"other","rules":[]}');
    imp=null; await impLoad(new File(['Stock Name,ISIN,Quantity,Average buy price,Buy value,Closing price,Closing value,Unrealised P&L\\nAAA LTD,INE000A01001,10,100,1000,150,1500,500\\n'],'groww-stocks.csv',{type:'text/csv'}));
    const went=!!imp&&!rlUi.file&&!stg.open; imp=null; render();
    await rlLoad(new File(['{"roots":"other"}'],'x.json')); const err=rlUi.file&&rlUi.file.err&&document.querySelector('#setp').innerText.includes('This is not a Roots rules file'); stClose(); rlUi.file=null;
    return JSON.stringify({ok:csv&&js&&went&&err,why:[csv,js,went,err].join(',')})`);
  await check('rules: reachable from Your plan and What Roots assumes; an empty family sees the page with no broken figures', `${S}
    tab='needs'; sub.needs='plan'; render(); const yp=!!document.querySelector('#main .rl-yp [data-sact="open"][data-k="rules"]');
    sub.needs='assume'; render(); const as=!!document.querySelector('#main .rl-as [data-sact="open"][data-k="rules"]');
    document.querySelector('#main .rl-as [data-k="rules"]').click(); const open=stg.open&&stg.tab==='rules'; stClose();
    state=defaults(); state.sample=false; tab='dash'; render(); stOpen('rules'); ${BAD} const empty=!broken&&document.querySelectorAll('#setp .rl-r').length===rlKeys().length&&!document.getElementById('main').innerText.includes('Small-savings rates'); stClose();
    return JSON.stringify({ok:yp&&as&&open&&empty,why:[yp,as,open,empty].join(',')})`);
  await check('rules: yardsticks (yard.*) show as not set; a rules file fills them as dated lists rule() reads; bad ones are left out; Undo', `${S} rlUi={f:'all',ed:'',q:false,file:null,done:null}; stOpen('rules'); ${BAD}
    const yr=[...document.querySelectorAll('#setp .rl-r')].filter(r=>/^yard\\./.test(r.dataset.k)), unset=yr.length===8&&yr.every(r=>r.innerText.includes('Not set'))&&rule('yard.top50')==null&&!broken&&t.includes('8 not set');
    await rlLoad({name:'rules-madeup-yardsticks.json',size:2000},${fx('rules-madeup-yardsticks.json')}); const card=document.querySelector('#setp .rl-file').innerText;
    const prev=card.includes('Biggest 50 companies')&&card.includes('Average Flexi Cap fund')&&card.includes('3 lines were left out')&&card.includes('Use these 4 changes');
    document.querySelector('#setp [data-act="rlFileGo"]').click();
    const top=rule('yard.top50'), back=rule('yard.top50','2026-06-01'), fl=rule('yard.fund.flexicap'), ab=rule('yard.abroad'), list=Array.isArray(state.rules['yard.top50'])&&state.rules['yard.top50'].length===2;
    stOpen('rules'); const t2=document.querySelector('#setp').innerText; const shown=t2.includes('11.5% a year')&&t2.includes('Average Flexi Cap fund')&&t2.includes('-4.5% a year')&&t2.includes('6 not set')&&!['NaN','undefined','[object'].some(x=>t2.includes(x));
    const ex=JSON.parse(rlExportText()), exOk=ex.rules.filter(r=>/^yard\\./.test(r.key)).length===4;
    document.querySelector('#setp [data-act="rlUndo"]').click(); const undone=rule('yard.top50')==null&&rule('yard.fund.flexicap')==null; stClose();
    return JSON.stringify({ok:unset&&prev&&top===11.5&&back===12&&fl===13.2&&ab===-4.5&&list&&shown&&exOk&&undone,why:[unset,prev,top,back,fl,ab,list,shown,exOk,undone].join(',')})`);
  }
  /* ---- p3-rules end ---- */
  /* ---- p3-fix1: shared fixes after Wave 1 ---- */
  await check('p3-fix1 (2): potPlan() reads g.pri and g.latest when a goal has no pot; the pot wins when it has one', `${S}
    const car=state.goals.find(g=>g.name==='Car upgrade'), row=()=>potPlan().find(p=>p.id===car.id);
    const d=[row().pri,row().latest]; car.pri='must'; car.latest=2032; const a=[row().pri,row().latest,gPri(car),ypLines().L.find(x=>x.id===car.id).pri];
    car.pot={from:[],pri:'want',latest:2031}; const b=[row().pri,row().latest];
    const ok=d[0]==='want'&&d[1]===null&&a.join()==='must,2032,must,must'&&b.join()==='want,2031';
    return JSON.stringify({ok,why:[d,a,b].map(x=>x.join('/')).join(' · ')})`);
  await check('p3-fix1 (3): the fall answer caps long-term shares (stop adding 50%, move it somewhere safe 30%); Our mix, Your plan, Review and the setup step agree', `${S}
    const you=state.members[0], sp=state.members[1], r0=mixNow().right, n0=needs().proj, pc=()=>Math.round(mixNow().right*100);
    you.fall='pause'; you.risk='conservative'; const p1=pc(); you.fall='safe'; const p2=pc(); sp.fall='stay'; const p3=pc(); you.fall='stay'; you.risk='moderate'; const p4=pc();
    you.fall='safe'; you.risk='conservative'; tab='data'; sub.data='mix'; render(); await new Promise(r=>setTimeout(r,150));
    const row=[...document.querySelectorAll('.p3mx-r')].find(r=>/Retirement and long-term money/.test(r.textContent)), rc=row?parseInt(((row.querySelector('.p3mx-bt')||{}).textContent||'').replace(/^\\D+/,'')):null, held=row&&/held at 30%/i.test(row.textContent);
    const life=document.querySelector('.mx7-life .now .p'), lp=life?parseInt(life.textContent):null;
    tab='needs'; sub.needs='plan'; render(); const yp=document.querySelector('.yp').textContent.includes('about 30% suits your family');
    const sn=Math.round(snapNow().mix.right*100), rv=revItems().find(x=>x.k==='mix').x.includes('30% in shares'), as=assumptions().find(x=>x.key==='shares').value;
    state.sample=false; state.onboard=null; obOpen('jfall'); await new Promise(r=>setTimeout(r,200)); const calc=(document.querySelector('[data-j2calc]')||{}).textContent||'';
    const ok=Math.round(r0*100)===66&&p1===50&&p2===30&&p3===30&&p4===66&&rc===30&&held&&lp===30&&yp&&sn===30&&rv&&as===30&&calc.includes('about 30%')&&calc.includes('instead of 66%')&&/could be about ₹[\\d.]+\\s(L|Cr) less/.test(calc);
    return JSON.stringify({ok,why:'mix '+[66,p1,p2,p3,p4].join('/')+'% · Our mix '+rc+'%, life '+lp+'%, snap '+sn+'% · '+calc.replace(/\\s+/g,' ').slice(0,220)})`);
  await check('p3-fix1 (4): snapNow() keeps each check’s line and fill and the retirement year; Review reads them from snap, and x for old reviews', `${S}
    const s=snapNow(), n=needs(), cf=s.checks.find(c=>c.k==='ef');
    const okS=s.checks.every(c=>typeof c.line==='string'&&c.line&&typeof c.r==='number'&&isFinite(c.r))&&s.ret.by===YEAR+n.yrs&&!/<|&amp;/.test(s.checks.map(c=>c.line).join(''));
    const nv=j6View({at:Date.now()-864e5,name:'',snap:s,x:{}}), old=JSON.parse(JSON.stringify(s)); for(const c of old.checks){delete c.line; delete c.r} delete old.ret.by;
    const ov=j6View({at:Date.now()-864e5,name:'',snap:old,x:{lines:{ef:'old line'},fill:{ef:.25},retBy:2050}});
    const ok=okS&&nv.checks.ef.line===cf.line&&nv.checks.ef.r===cf.r&&nv.ret.by===YEAR+n.yrs&&ov.checks.ef.line==='old line'&&ov.checks.ef.r===.25&&ov.ret.by===2050;
    return JSON.stringify({ok,why:'ef: '+cf.line+' ('+cf.r+'), retirement '+s.ret.by})`);
  await check('p3-fix1 (5, 6, 9): setup names its cover gaps; the review toast says when the next one is due; Still right writes a checked source', `${S}
    state.sample=false; state.onboard=null; obOpen('jret'); await new Promise(r=>setTimeout(r,80)); const k=(document.querySelector('.j2-knows')||{}).textContent||'';
    const okK=/4 cover gaps to close first: medical, .+’s medical and life cover for you and Spouse/.test(k);
    state=sample(); state.review={on:true}; const t=fx1RevToast(), okT=/^Review saved on this Mac\\. The next one is due in [A-Z][a-z]+( \\d{4})?; Roots will remind you\\.$/.test(t);
    const h=state.holdings[2]; frxOk(h.id); const okC=h.src.how==='checked'&&!h.src.checked&&fresh(h).how==='checked'&&/^checked /.test(fresh(h).line)&&fresh(h).word==='fresh';
    const o=Object.assign({},h,{src:{how:'typed',at:isoOf(Date.now()),checked:true}}), okO=fresh(o).how==='checked'&&/^checked /.test(frxText(o));
    return JSON.stringify({ok:okK&&okT&&okC&&okO,why:k.replace(/\\s+/g,' ').match(/\\d cover gaps[^A-Z]*/)+' · '+t})`);
  await check('p3-fix1 (8): isStale(), the Investments chip and the freshness strip on Home and Investments count the same old figures with fresh()', `${S}
    const H=state.holdings, d=n=>Date.now()-n*864e5; const ap=H.find(h=>h.cls==='realestate'); ap.asOf=d(340); ap.src={how:'typed',at:isoOf(d(340))};
    const nd=H.find(h=>h.cls==='gold'); delete nd.asOf; delete nd.src;
    const n=state.holdings.filter(isStale).length, strip=frxAll().filter(x=>x.f.word==='old').length;
    tab='dash'; render(); const st=freshStrip(), home=document.querySelector('#main .frx-strip'), hs=home?home.textContent:'';
    tab='data'; sub.data='assets'; frxOpen=null; render(); const chip=[...document.querySelectorAll('.own-attn .mn-chip')].map(b=>b.textContent).find(t=>/old value/.test(t))||'', inv=document.querySelector('.frx-strip').textContent;
    const ok=n===strip&&n===3&&st.includes(n+' figures need')&&hs.includes(n+' figures need')&&chip===n+' old values'&&inv.includes(n+' old values');
    return JSON.stringify({ok,why:'isStale '+n+', strip '+strip+' · chip '+chip})`);
  { const NAV = JSON.stringify(fs.readFileSync(path.join(__dirname, 'fixtures', 'NAVAll-sample.txt'), 'utf8'));
  await check('p3-fix1 (7): a fall in the price file opens the calm Home card through b3NoteFall; a small move does not; undo takes it away', `${S}
    const f=state.holdings.find(h=>h.name==='Index fund SIPs'), v0=f.value; Object.assign(f,{isin:'INF000X01AA1',qty:Math.round(v0*.7/62.2222)});
    prc=null; await prcLoad(new File([${NAV}],'NAVAll.txt')); prcApply(); const F=b3Seen();
    tab='dash'; render(); const card=!!document.querySelector('.b3-card')&&/the price file of/.test(document.querySelector('.b3-card').textContent);
    const okF=!!F&&F.src==='prices'&&F.ids.includes(f.id)&&Math.abs(F.p+30)<1&&card;
    prcUndo(); const gone=!b3Seen()&&f.value===v0;
    state=sample(); const g=state.holdings.find(h=>h.name==='Index fund SIPs'); Object.assign(g,{isin:'INF000X01AA1',qty:Math.round(g.value*.95/62.2222)}); prc=null; await prcLoad(new File([${NAV}],'NAVAll.txt')); prcApply(); const small=!b3Seen(); prc=null;
    return JSON.stringify({ok:okF&&gone&&small,why:'fall '+(F&&F.p)+'% from '+(F&&F.src)+', card '+card+', undo '+gone+', 5% '+small})`);
  }
  await check('p3-fix1 (12a): gold jewellery is not retirement money (pool, engine, pot split); gold bonds are; net worth and the mix keep them as before', `${S}
    const jw=state.holdings.find(h=>h.name==='Gold jewellery'), sgb=state.holdings.find(h=>h.gtype==='sgb'), p0=needs().proj, net0=totals().net;
    const inPool=id=>retirePool().parts.some(x=>x.h.id===id), a=[!inPool(jw.id),inPool(sgb.id),!retCounts(jw).on,retCounts(sgb).on];
    jw.value+=5e5; const pJ=needs().proj, nJ=totals().net; jw.value-=5e5; sgb.value+=5e5; const pS=needs().proj; sgb.value-=5e5;
    const sp=suggestPots(), r=withScenario(c=>{for(const x of sp){const g=c.goals.find(g=>g.id===x.g); g.pot={from:x.from,pri:x.pri,latest:null}}},()=>{const p1=needs().proj; const j=state.holdings.find(h=>h.name==='Gold jewellery'); j.value+=5e5; const p2=needs().proj; return [p1,p2,retirePool().total]});
    const ok=a.every(Boolean)&&pJ===p0&&nJ===net0+5e5&&pS>p0&&r[0]===r[1]&&r[2]===42.5e5&&net0===9e6&&Math.round(mixNow().right*100)===66;
    return JSON.stringify({ok,why:'likely '+fmt(p0)+' (jewellery +₹5 L: '+fmt(pJ)+', gold bonds +₹5 L: '+fmt(pS)+'), pots pool '+fmt(r[2])+', net worth '+fmt(net0)})`);
  await check('p3-fix1 (12b): money lent counts only with a year to get it back; after retirement it counts from that year; the form asks; Ask, the how panel, What Roots assumes and Your plan say the same', `${S}
    const l=state.holdings.find(h=>h.cls==='lent'), n0=needs(), retY=YEAR+n0.yrs, at=m=>simulate({months:m,skipRE:true}).nom[m], m0=at((retY+6-YEAR)*12), mB0=at((retY+4-YEAR)*12), inPool=()=>retirePool().parts.some(x=>x.h.id===l.id);
    const none=[l.backBy===null,!inPool(),!retCounts(l).on]; delete l.backBy; const old=!retCounts(l).on&&needs().proj===n0.proj;
    l.backBy=YEAR+2; const soon=[inPool(),retCounts(l).from===0], pSoon=needs().proj;
    l.backBy=retY+5; const late=[!inPool(),retCounts(l).from===(retY+5-YEAR)*12], pLate=needs().proj, mLate=at((retY+6-YEAR)*12), mBefore=at((retY+4-YEAR)*12); l.backBy=null;
    editing={list:'holdings',id:l.id}; render(); const el=document.querySelector('[data-bind="holdings:'+l.id+':backBy"]'), q=/Do you expect it back by a set year\\?/.test(document.getElementById('sheet').textContent);
    el.value=String(YEAR+3); el.dispatchEvent(new Event('change',{bubbles:true})); const saved=l.backBy===YEAR+3; el.value=''; el.dispatchEvent(new Event('change',{bubbles:true})); const cleared=l.backBy==null; editing=null; render();
    const ctx=askContext(), D=h4Data('ret.likely'), A=assumptions().find(x=>x.key==='retMoney'); tab='needs'; sub.needs='plan'; render(); const yp=document.querySelector('.yp-fine').textContent;
    const say=ctx.includes('Loan to a cousin, '+fmt(2e5)+' (no year set for getting it back)')&&ctx.includes('Gold jewellery, '+fmt(5e5)+' (jewellery is not for spending)')&&D.in.some(r=>r[0]==='Not counted'&&r[2]===fmt(7e5))&&!!A&&/money lent with no year set/.test(yp);
    const ok=none.every(Boolean)&&old&&soon.every(Boolean)&&pSoon>n0.proj&&late.every(Boolean)&&pLate===n0.proj&&mBefore===mB0&&mLate>m0&&q&&saved&&cleared&&say;
    return JSON.stringify({ok,why:'no year '+fmt(n0.proj)+', back by '+(YEAR+2)+' '+fmt(pSoon)+', back by '+(retY+5)+': at retirement '+fmt(pLate)+', in '+(retY+6)+' '+fmt(mLate)+' vs '+fmt(m0)+' · form '+[q,saved,cleared].join('/')+' · say '+say})`);
  await check('p3-fix1 (10): Home shows one net worth figure: the big number, the chart’s Today and the tile agree, also after the count-up', `${S}
    const ids=state.holdings.filter(h=>(mixOf(h).equity||0)>0).map(h=>h.id); for(const h of state.holdings){const w=mixOf(h).equity||0; if(w>0) h.value=Math.round(h.value*(1-.3*w))}
    lastNum['hero-']=7936100.3; tab='dash'; render(); await new Promise(r=>setTimeout(r,1100));
    const big=(document.querySelector('.nw-v .tick')||{}).textContent, today=[...document.querySelectorAll('svg text')].map(t=>t.textContent).find(t=>/^Today /.test(t))||'', tile=(document.querySelector('.nw-n.nw-t')||{}).textContent;
    const f=fmt(totals().net), ok=big===f&&today==='Today '+f&&tile===f&&fmt(7935000+1e-6)===fmt(7935000-1e-6)&&fmt(7935000)===fmt(7934999.9999999);
    return JSON.stringify({ok,why:[big,today,tile].join(' | ')})`);

  /* ---- p3-returns (Wave 2, T2-A + V1-A): yearly return column, family card, yardsticks ---- */
  await check('p3-returns: family yearly return ≈5.75% from retOf(), on what retIn() counts (no jewellery, savings, money lent, property)', `${S}
    const R=rtFam(''), f=retOf('family'), by=n=>state.holdings.find(h=>h.name===n), out=['Gold jewellery','Savings account','Loan to a cousin','Apartment'].every(n=>!retIn(by(n)));
    const ok=Math.abs(R.rate-f.rate)<1e-6&&R.rate>.056&&R.rate<.059&&Math.abs(R.put-4580000)<1&&Math.abs(R.worth-6000000)<1&&R.n===8&&R.approx&&out&&retIn(by('Gold bonds (SGB)'))&&R.fdV>R.put&&R.prV>R.put;
    return JSON.stringify({ok,why:'family '+(R.rate*100).toFixed(2)+'%, put '+fmt(R.put)+', worth '+fmt(R.worth)+', FD same money '+fmt(R.fdV)+', prices '+fmt(R.prV)+'; retOf family '+(f.rate*100).toFixed(2)+'%'})`);
  await check('p3-returns: each person and each holding read retOf(); PF and the FD "to check" against their own rate, NPS ahead of an FD, shares behind', `${S}
    const by=n=>rtRow(state.holdings.find(h=>h.name===n)), ix=by('Index fund SIPs'), pf=by('Employer PF'), fd=by('Fixed deposits'), nps=by('NPS pension account'), sh=by('Shares we bought ourselves');
    const same=Math.abs(ix.mine/100-retOf(ix.h.id).rate)<1e-9, you=rtFam(state.members[0].id), sp=rtFam(state.members[1].id);
    const ok=same&&pf.vs==='check'&&pf.ys===rule('pf.rate')&&fd.vs==='check'&&nps.vs==='ahead'&&sh.vs==='behind'&&sh.fdWay&&by('Gold jewellery').st==='jewel'&&by('Gold bonds (SGB)').st==='ret'&&by('Gold bonds (SGB)').vs==='ahead'&&by('Loan to a cousin').st==='lent'&&by('Savings account').st==='int'&&you.rate>0&&sp.rate>0;
    return JSON.stringify({ok,why:'index '+rt1(ix.mine)+'%, PF '+rt1(pf.mine)+'% vs '+pf.ys+'%, FD '+rt1(fd.mine)+'%, You '+(you.rate*100).toFixed(1)+'%, Spouse '+(sp.rate*100).toFixed(1)+'%'})`);
  await check('p3-returns: with a broad-market figure from rule() the shares are 7.6 points behind it (V1 mock) and the same ₹5 L would be about ₹9.5 L', `${S}
    state.rules={'yard.broad':{value:'',from:'2000-01-01'},'yard.top50':{value:{rate:''},from:'2000-01-01'}}; const e1=rtRow(state.holdings.find(h=>h.cls==='stocks')), e2=rtRow(state.holdings.find(h=>h.name==='Index fund SIPs'));
    if(!e1.fdWay||!e2.fdWay) return JSON.stringify({ok:false,why:'an empty yardstick value was used as a figure'});
    state.rules={'yard.broad':{value:10.4,from:'2000-01-01'}}; const sh=rtRow(state.holdings.find(h=>h.cls==='stocks')); state.rules={};
    const ok=!sh.fdWay&&sh.ys===10.4&&sh.gap===-7.6&&sh.vs==='behind'&&sh.same>9.3e5&&sh.same<9.8e5;
    return JSON.stringify({ok,why:'gap '+sh.gap+', same money '+fmt(sh.same)})`);
  await check('p3-returns: dated transactions make the return exact (no ≈); a Regular plan that trails gets its reason line', `${S}
    const ix=state.holdings.find(h=>h.name==='Index fund SIPs'); state.txns=[{h:ix.id,d:'2020-01-10',kind:'buy',amt:1e6},{h:ix.id,d:'2022-01-10',kind:'buy',amt:3e5}];
    const x=rtRow(ix), cell=rtCell(ix); state.txns=[];
    const mf=state.holdings.find(h=>h.name==='Mutual fund SIPs'); mf.fundPlan='regular'; mf.value=5.6e5; const r=rtRow(mf), w=rtWhy(r);
    const ok=!x.r.approx&&!cell.includes('≈')&&r.vs==='behind'&&/Regular plan/.test(w)&&/Fund health/.test(w);
    return JSON.stringify({ok,why:'exact '+rt1(x.mine)+'%; regular '+rt1(r.mine)+'%'})`);
  await check('p3-returns: Holdings shows the column in every kind, the card and the yardstick fold; a typed holding with no start asks for it and opens the form there', `${S}
    tab='data'; sub.data='assets'; scope=''; render(); const m=document.getElementById('main'), t=m.textContent;
    const cols=m.querySelectorAll('table.own-t:not(.rt-t):not(.p3mx-fit) thead th.rt-c').length===m.querySelectorAll('table.own-t:not(.rt-t):not(.p3mx-fit)').length;
    const card=!!m.querySelector('.rt-card')&&t.includes('counting when each rupee went in')&&!!m.querySelector('[data-acc$=":rtys"]');
    const h=state.holdings.find(x=>x.cls==='stocks'); delete h.since; delete h.invested; render(); const b=document.querySelector('[data-act="rtStart"]'); b.click();
    const opened=editing&&editing.id===h.id&&/:invested$/.test((document.activeElement||{}).dataset?.bind||''); editing=null; render();
    const mine=[...m.querySelectorAll('.rt-card,[data-acc$=":rtys"],.rt-c')].map(e=>e.textContent).join(' '), clean=!/NaN|undefined|Infinity|\\[object/.test(m.textContent)&&!/nifty|sensex|\\bbse\\b|\\bnse\\b/i.test(mine);
    return JSON.stringify({ok:cols&&card&&!!b&&opened&&clean,why:[cols,card,!!b,opened,clean].join(',')})`);
  await check('p3-returns: an index fund named by its index gets a plain yardstick name; Home and the empty family stay clean', `${S}
    const ix=state.holdings.find(h=>h.name==='Index fund SIPs'); ix.name='Nifty Next 50 Index Fund'; const y=rtYard(ix);
    tab='dash'; render(); const home=document.getElementById('main').innerHTML.includes(' a year')&&/Profit or loss so far[^<]*<\\/b><span>[^<]*a year/.test(document.getElementById('main').innerHTML);
    state=defaults(); tab='data'; sub.data='assets'; render(); const empty=!document.querySelector('.rt-card')&&rtFam('')&&rtFam('').rate==null;
    return JSON.stringify({ok:y.name==='The next 50 companies index'&&!/nifty/i.test(y.name+(y.sub||''))&&home&&empty,why:y.name+', home '+home+', empty '+empty})`);
  /* p3-returns end */
  /* ---- p3-holdings (Wave 2): I3-A every kind and who owns how much, V2-A what your money paid you, V5-A since your last file.
     Test-only data below (an RSU, a fund abroad, an HUF, made-up files); sample() is not changed. ---- */
  { const NAV = JSON.stringify(fs.readFileSync(path.join(__dirname, 'fixtures', 'NAVAll-sample.txt'), 'utf8'));
    const HS = `${S} const N=n=>state.holdings.find(h=>h.name===n), a=state.members[0].id, b=state.members[1].id;`;
    await check('p3-holdings: PMS and AIF are kinds (picker, returns, mix, how easy to take out); other kinds unchanged', `${HS}
      const ok=CLASSES.pms.mix.equity===1&&CLASSES.aif.mix.other===1&&KIND_PICK.eq.includes('pms')&&KIND_PICK.eq.includes('aif')&&defaults().levers.returns.pms===10&&defaults().levers.returns.aif===9
        &&liqOf({cls:'pms'})==='now'&&liqOf({cls:'aif'})==='locked'&&liqOf({cls:'fd'})===liqOf({cls:'fd'})&&MARKET.has('pms')&&ownTileOf({cls:'pms'})==='sh'&&!!KIND_EMOJI.aif;
      return JSON.stringify({ok,why:Object.keys(CLASSES).length+' kinds'})`);
    await check('p3-holdings: RSU worth = shares given × today’s price, shares to come not counted; a fund abroad = amount × rate', `${HS}
      const r={id:'trsu',owner:a,cls:'rsu',name:'RSU test',value:0,monthly:0,rsu:{plan:'rsu',listed:'in',price:2400,grant:400,on:'2025-03-15',how:'equal',years:4}}, f={id:'tfx',owner:b,cls:'foreign',name:'Abroad test',value:0,monthly:0,fx:{cur:'USD',amt:3000,rate:88,on:'2026-12-15'}};
      state.holdings.push(r,f); hdSync(r,true); hdSync(f,true); const R=hdRsu(r), net=totals().net;
      const ok=R.given===100&&R.togo===300&&r.value===240000&&R.togoV===720000&&f.value===264000&&net===9e6+240000+264000;
      return JSON.stringify({ok,why:R.given+' of 400 given, worth '+fmt(r.value)+', to come '+fmt(R.togoV)+' not counted; abroad '+fmt(f.value)})`);
    await check('p3-holdings: net worth by person adds up to the family figure, with a split FD, an unsplit item and an HUF', `${HS}
      setOwners(N('Fixed deposits'),[{id:a,share:.7},{id:b,share:.3}]); state.hufs=[{id:'hufT',name:'Test HUF',karta:a}]; state.holdings.push({id:'thuf',owner:'',huf:'hufT',cls:'fd',name:'HUF deposit',value:2e5,monthly:0}); N('Gold jewellery').owner='';
      const B=hdByPerson(), sum=B.rows.reduce((t,r)=>t+r.net,0), you=B.rows.find(r=>r.id===a), h=B.rows.find(r=>r.k==='h'), sh=B.rows.find(r=>r.k==='s');
      tab='guide'; sub.guide='people'; render(); const page=document.querySelector('#main').innerText;
      const ok=Math.round(sum)===Math.round(totals().net)&&Math.round(B.fam.net)===Math.round(totals().net)&&!!h&&h.net===2e5&&!!sh&&sh.net===5e5&&/Net worth by person/.test(page)&&/Test HUF/.test(page)&&/has no owner yet/.test(page);
      return JSON.stringify({ok,why:B.rows.map(r=>(r.name||r.k)+' '+fmt(r.net)).join(', ')+' = '+fmt(sum)})`);
    await check('p3-holdings: the owner question on the form: one person, two or more with a split and the first-named holder, an HUF', `${HS}
      state.sample=false; const fd=N('Fixed deposits'); editing={list:'holdings',id:fd.id}; render(); const q=s=>document.querySelector(s);
      q('[data-hdown="holdings:'+fd.id+':two"]').click(); const two=ownersOf(fd).length===2; q('[data-hdown="holdings:'+fd.id+':7030"]').click(); const sp=ownersOf(fd).find(o=>o.id===a).share===.7;
      q('[data-hdown="holdings:'+fd.id+':m:'+b+'"]').click(); const one=fd.owner===b&&!fd.split; const txt=q('#sheet').textContent; editing=null; render();
      return JSON.stringify({ok:two&&sp&&one&&/Owned by/.test(txt)&&!/Who owns how much\\?/.test(txt),why:[two,sp,one].join('/')})`);
    await check('p3-holdings: what your money paid you (FY 2026-27, sample): FD, savings, gold bonds, dividends and the cousin; tax at each person’s slab', `${HS}
      const I=hdIncome(), you=I.by[a], sp=I.by[b];
      tab='flow'; sub.flow='own'; render(); const page=document.querySelector('#main').innerText;
      const ok=I.total===73250&&you.amt===68500&&sp.amt===4750&&Math.round(you.tax)===21372&&Math.round(sp.tax)===988&&/* p4-e2e-flow: 741 → 988: the slab now comes from Spouse's salary before tax (about ₹17.3 L, so 20%), not the take-home *//What your money paid you this year/.test(page)&&/as of FY 2026-27/i.test(page)/* p4-e2e-flow: the line now starts “As of FY 2026-27” */&&/to check with a CA/.test(page)&&!/Nifty|Sensex/.test(page);
      return JSON.stringify({ok,why:'total '+fmt(I.total)+' ('+fmt(I.mo)+' a month, '+I.pctSpend+'% of spending); You tax '+Math.round(you.tax)+', Spouse '+Math.round(sp.tax)})`);
    await check('p3-holdings: hdFileIn: the first file is only remembered; the next one finds a new folio with no nominee, a kind change, a missed SIP, a cost rise; undo takes them away', `${HS}
      const i=N('Index fund SIPs'), m=N('Mutual fund SIPs'); i.imp={folios:['1'],noms:{'1':true}}; m.imp={sub:'Equity Scheme - Large Cap Fund',folios:['2']};
      state.txns=[{h:m.id,d:'2026-09-05',kind:'sip',amt:20000},{h:m.id,d:'2026-10-05',kind:'sip',amt:20000}];
      const f1=hdFileIn('statement',{asOf:'2026-10-10',ids:[i.id,m.id],tag:1}), c1=hdFileIn('fees',{costs:{[m.id]:.5},tag:2});
      const f2=hdFileIn('statement',{asOf:'2026-11-30',ids:[i.id,m.id],folios:[{h:i.id,folio:'3',nominee:false}],kinds:{[m.id]:'Flexi Cap Fund'},tag:3}), c2=hdFileIn('fees',{costs:{[m.id]:.8},tag:4});
      const k=[...f2,...c2].map(x=>x.k).sort().join(','), n0=hdNew().length; tab='data'; sub.data='stmts'; render(); const page=document.querySelector('#main').innerText; tab='dash'; render(); const home=!!document.querySelector('.hd-home'), badge=(document.querySelector('#nav .hd-cnt')||{}).textContent;
      hdUndo(3); const after=hdNew().map(x=>x.k).join(','), back=state.hdFacts.statement[m.id].cat==='Equity Scheme - Large Cap Fund';
      const ok=!f1.length&&!c1.length&&k==='cost,kind,nom,sip'&&n0===4&&/Since your last file/.test(page)&&home&&badge==='4'&&after==='cost'&&back;
      return JSON.stringify({ok,why:'second files: '+k+'; after undo: '+after})`);
    await check('p3-holdings: the price file and a statement import call the hook; undo of each removes what it added', `${HS}
      const f=N('Index fund SIPs'); Object.assign(f,{isin:'INF000X01AA1',qty:Math.round(f.value/62.2222)});
      prc=null; await prcLoad(new File([${NAV}],'NAVAll.txt')); prcApply(); const P1=state.hdFiles.prices.last, k1=state.hdFacts.prices[f.id].pkind;
      const T2=${NAV}.replace('(Equity Scheme - Large Cap Fund)','(Equity Scheme - Flexi Cap Fund)').replace('62.2222;17-Dec-2026','61.0000;18-Dec-2026');
      prc=null; await prcLoad(new File([T2],'NAVAll.txt')); prcApply(); const al=(state.hdAlerts||[]).filter(x=>x.kind==='prices'&&x.k==='kind'); prcUndo(); const gone=!(state.hdAlerts||[]).some(x=>x.kind==='prices'); prc=null;
      state.sample=false;
      await impLoad(new File(['Stock Name,ISIN,Quantity,Average buy price,Buy value,Closing price,Closing value,Unrealised P&L\\nAAA LTD,INE000A01001,10,100,1000,150,1500,500\\n'],'made-up-stocks.csv',{type:'text/csv'}));
      imp.owner=a; applyImport(); const S1=state.hdFiles.statement&&state.hdFiles.statement.last, job=imp.done.job; impUndo(job); const S0=!(state.hdFiles.statement); imp=null;
      const ok=!!P1&&P1.first&&k1==='Equity Scheme - Large Cap Fund'&&al.length===1&&al[0].was==='large-cap'&&al[0].now==='flexi-cap'&&gone&&!!S1&&S1.first&&S1.n===1&&S0;
      return JSON.stringify({ok,why:'prices '+!!P1+', kind '+(al[0]&&al[0].was+' → '+al[0].now)+', undo '+gone+'; import '+!!S1+', undo '+S0})`);
  }
  /* ---- p3-holdings end ---- */
  /* p3-tax */
  /* ---- p3-tax (Wave 3): X2-A old or new regime for each earner, X3-A capital gains and the tax-free room, L4-A this year's step.
     Test-only data: a made-up family (one high earner, a parent, a child; a fund sale, a short-term share sale, a fund below cost,
     a typed salary of ₹95 L, a carried loss). sample() is not changed. ---- */
  { const MU = `const a=(()=>{state=defaults();state.sample=false;state.city='metro';
const a=uid(),p=uid(),k=uid(); state.members=[{id:a,name:'Lakshminarayanan Venkataraman',rel:'self',birth:YEAR-46,retire:60,risk:'moderate',income:62*LAKH,job:'salaried'},{id:p,name:'Kamakshi Venkataraman',rel:'parent',birth:YEAR-72,retire:60,risk:'conservative',income:0},{id:k,name:'Aditi',rel:'child',birth:YEAR-15,retire:60,risk:'moderate',income:0}];
const H=(cls,name,value,o)=>Object.assign({id:uid(),owner:a,cls,name,value,monthly:0,stepup:null,ret:null,asOf:Date.now()-5*864e5},o||{});
const f1=H('eqmf','Large cap index fund — Direct Plan',4700*230,{since:'2017-05-10',invested:7.9e5,monthly:0,qty:4700});
const f2=H('eqmf','Midcap fund Regular Plan',2.7e5,{since:'2024-10-01',invested:3e5,qty:3000});
const f3=H('eqmf','Flexi cap fund SIP (typed by hand, no statement yet)',82*LAKH,{since:'2016-01-01',invested:50*LAKH,monthly:50000});
const s1=H('stocks','Shares in the family demat account',2.6e5,{since:'2020-06-01',invested:1.5e5});
state.holdings=[f1,f2,f3,s1,H('epf','Provident fund at work',38*LAKH,{monthly:21600}),H('cash','Savings account',9*LAKH),H('fd','Fixed deposit, joint with mother',25*LAKH,{intRate:7})];
state.txns=[{h:f1.id,d:'2017-05-10',kind:'buy',units:1000,amt:1e5,nav:100,src:'statement'},{h:f1.id,d:'2019-06-10',kind:'buy',units:1500,amt:1.8e5,nav:120,src:'statement'},{h:f1.id,d:'2021-03-10',kind:'buy',units:2000,amt:3e5,nav:150,src:'statement'},{h:f1.id,d:'2025-09-10',kind:'buy',units:1000,amt:2.1e5,nav:210,src:'statement'},{h:f1.id,d:'2026-08-12',kind:'sell',units:800,amt:1.76e5,nav:220,src:'statement'},
 {h:f2.id,d:'2024-10-01',kind:'buy',units:3000,amt:3e5,nav:100,src:'statement'},
 {h:s1.id,d:'2020-06-01',kind:'buy',units:200,amt:1e5,nav:500,src:'typed',sh:'Share B',k:'share b'},{h:s1.id,d:'2026-01-15',kind:'buy',units:100,amt:1e5,nav:1000,src:'typed',sh:'Share A',k:'share a'},{h:s1.id,d:'2026-09-01',kind:'sell',units:50,amt:65000,nav:1300,src:'typed',sh:'Share A',k:'share a'}];
state.loans=[{id:uid(),owner:a,type:'home',name:'Home loan',balance:1.2*CR,rate:8.6,emi:105000}];
state.policies=[{id:uid(),owner:p,type:'health',name:'Mother’s health policy',cover:10*LAKH,premium:48000},{id:uid(),owner:a,type:'term',name:'Term plan',cover:3*CR,premium:30000},{id:uid(),owner:'',type:'health',name:'Family floater',cover:25*LAKH,premium:36000}];
state.expenses=[{id:uid(),name:'Household',amount:120000,kind:'essential',owner:''}];
state.goals=[{id:uid(),owner:k,kind:'education',name:'Aditi’s college abroad',today:80*LAKH,year:YEAR+3,infl:10}];
state.taxIn={[a]:{gross:9500000,erPf:21600,basic:250000,hra:1200000,rent:60000}};
state.taxLoss=[{id:uid(),who:a,fy:2024,st:20000,lt:45000}]; return a})();`;
    const T = `const txt=()=>document.querySelector('#main').innerText, clean=s=>!/NaN|undefined|Infinity|\\[object/.test(s);`;
    await check('p3-tax: sample, regimes from take-home pay: You new ₹5,28,216 (lower), Spouse new ₹1,36,864; family new ₹6,65,080', `${S}
      const [y,s]=state.members.slice(0,2).map(m=>txRegime(m.id)), F=txFamily();
      const ok=y.est===3168000&&Math.round(y.new.total)===528216&&y.lower==='new'&&Math.round(s.new.total)===136864&&s.lower==='new'&&Math.round(F.newT)===665080&&F.X.length===2&&F.est===true&&y.old.total>y.new.total;
      return JSON.stringify({ok,why:'You old '+fmt(y.old.total)+' new '+fmt(y.new.total)+', Spouse new '+fmt(s.new.total)+', family new '+fmt(F.newT)+' old '+fmt(F.oldT)})`);
    await check('p3-tax: made-up family, typed salary ₹95 L: surcharge, old regime lower by ₹14,758, take-home check flags the mismatch', `${MU}
      const r=txRegime(a), F=txFamily();
      const ok=r.gross===9500000&&!r.est&&r.lower==='old'&&Math.round(r.diff)===14758&&r.new.sur>0&&r.match===false&&F.X.length===1&&F.other.length===0&&Math.round(F.best)===Math.round(r.old.total);
      return JSON.stringify({ok,why:'old '+fmt(r.old.total)+' new '+fmt(r.new.total)+', surcharge '+fmt(r.new.sur)+', matches take-home '+r.match})`);
    await check('p3-tax: values come from the India rules, not the page: a changed slab rule changes the answer', `${MU}
      const before=txRegime(a).new.total; const R=state.rules=state.rules||{}; const was=JSON.stringify(state.rules);
      const k='tax.new.slabs', rows=JSON.parse(JSON.stringify(rule(k))); rows[rows.length-1][1]=40;
      state.rules=JSON.parse(was); state.rules[k]=[{from:'2026-04-01',value:rows}];
      let after; try{after=txRegime(a).new.total}catch(e){after=before} state.rules=JSON.parse(was);
      return JSON.stringify({ok:after>before,why:k+': '+fmt(before)+' → '+fmt(after)})`);
    await check('p3-tax: made-up gains: ₹96,000 long-term and ₹15,000 short-term taken out; carried losses (₹20,000 short, ₹45,000 long) set off first: ₹46,000 used, ₹79,000 left, ₹0 tax', `${MU}
      const G=txGains(), p=G.people[0]; const was=state.taxLoss; state.taxLoss=[]; const G0=txGains(), q=G0.people[0]; state.taxLoss=was;
      const ok=G.cur&&p.carUsed===65000&&p.carLeft===0&&p.used===46000&&p.left===79000&&p.stNet===0&&Math.round(p.tax)===0&&q.used===96000&&q.left===29000&&q.stNet===15000&&Math.round(q.tax)===3000&&G.lim===125000&&G.ltRate===12.5&&G.stRate===20;
      return JSON.stringify({ok,why:'carried set off '+fmt(p.carUsed)+': used '+fmt(p.used)+', left '+fmt(p.left)+', tax '+fmt(p.tax)+'; with none carried: used '+fmt(q.used)+', short term '+fmt(q.stNet)+', tax '+fmt(q.tax)})`);
    await check('p3-tax: tax sums: surcharge marginal relief just above ₹50 L; old-regime rebate (a check value while India rules has none) and ₹1 Cr / ₹2 Cr', `
      const R=txR(), N=txTaxOn(5125000,'new',46,R), O=txTaxOn(487800,'old',31,R), N0=txTaxOn(5e6,'new',46,R);
      const ok=N.surRel===24250&&N.total===1253200&&N.before===N0.before+125000&&O.total===0&&O.rebate===11890&&R.oldRbOk===false&&R.hraOk===false&&txTaxOn(1e7+1e5,'new',46,R).surRel>0&&txTaxOn(2e7+1e5,'old',46,R).surRel>0;
      return JSON.stringify({ok,why:'₹51.25 L new: surcharge relief '+fmt(N.surRel)+', tax '+fmt(N.total)+'; ₹4.88 L old: '+fmt(O.total)})`);
    await check('p3-tax: this year’s step: sample You and Spouse ₹1.25 L each from the oldest units; made-up ₹79,000 from statement units first; none while a carried loss is left', `${S}
      const s=txStep(); const sb=s.people.map(p=>Math.round(p.book)).join(','), you=s.live[0], oldest=you.items[0];
      ${MU} const m=txStep(), mi=m.live[0].items[0];
      state.taxLoss.push({id:uid(),who:a,fy:txFYNow()-2,st:0,lt:500000}); const c=txStep(), cr=c.people[0];
      const ok=sb==='125000,125000'&&oldest.gain>0&&Math.round(you.book)===125000&&Math.round(m.book)===79000&&Math.round(m.save)===10270&&/* p4-e2e2-invest: 9875 → 10270: less tax later now adds the 4% cess (79,000 × 12.5% × 1.04), as the exit worksheet does */mi.h.cls==='eqmf'&&mi.approx===false&&/Large cap index/.test(mi.h.name)&&cr.why==='carry'&&cr.book===0&&c.live.length===0;
      return JSON.stringify({ok,why:'sample '+sb+'; made-up '+fmt(m.book)+' from '+mi.h.name.slice(0,12)+'… (statement units first), less tax later '+fmt(m.save)+'; with ₹5 L carried: '+cr.why})`);
    await check('p3-tax: a goal under 3 years away keeps its pot out of the step; "We did it" and "Not this year" are kept per year', `${S}
      const g=state.goals[0], ix=state.holdings.find(h=>h.name==='Index fund SIPs'); g.pot={from:[{h:ix.id,amt:ix.value}]}; g.year=YEAR+1; const s=txStep(); const usesIx=s.live.some(p=>p.items.some(x=>x.h.id===ix.id));
      delete g.pot; const id=state.members[0].id; tab='data'; sub.data='gains'; render(); const b=document.querySelector('[data-act="txMark"][data-id="'+id+'"][data-k="done"]'); if(b) b.click();
      const mk=((state.taxStep||{})[txFYNow()]||{})[id], rv=txReviewStep();
      return JSON.stringify({ok:!usesIx&&!!b&&mk&&mk.k==='done'&&!!rv&&!rv.t.includes('You ')&&rv.t.includes('Spouse'),why:'pot kept out '+!usesIx+', mark '+(mk&&mk.k)+', review: '+(rv&&rv.t)})`);
    await check('p3-tax: losses: the made-up fund is ₹30,000 below cost, long term: never set off against short-term gains; a short-term loss is', `${MU}
      const L=txLosses(), p=L.people.find(x=>x.id===a); state.taxLoss=[]; const p0=txLosses().people.find(x=>x.id===a);
      const f2=state.holdings.find(h=>/Midcap/.test(h.name)), t=state.txns.find(x=>x.h===f2.id); t.d=isoOf(Date.now()-90*864e5); const p1=txLosses().people.find(x=>x.id===a);
      const ok=Math.round(p.held)===30000&&p.v.k==='free'&&p.carSt===20000&&p.carLt===45000&&p.carUsed===65000&&L.carried===1&&p0.v.k==='free'&&p1.v.k==='st'&&Math.round(p1.v.st)===15000&&Math.round(p1.v.save)===3000;
      return JSON.stringify({ok,why:'long-term loss: '+p.v.k+' / '+p0.v.k+'; short-term loss: '+p1.v.k+' '+fmt(p1.v.st)+' saves '+fmt(p1.v.save)})`);
    await check('p3-tax: For your CA: one long-term row per instalment taken out, dates dd-mm-yyyy, 31 Jan 2018 value asked for', `${MU}
      const R=txCaRows(), r=R[0];
      const ok=R.length===1&&r.units===800&&r.amt===176000&&r.cost===80000&&r.gain===96000&&r.out==='12-08-2026'&&r.in==='10-05-2017'&&r.fmv==='needed';
      return JSON.stringify({ok,why:R.length+' row: '+[r.units,r.out,r.amt,r.in,r.cost,r.gain,r.fmv].join(' ')})`);
    await check('p3-tax: the yearly step line for L5’s list: You and Spouse ₹1.25 L each; judged from the statements (a sale after the review counts)', `${S}
      const it=txReviewStep(), A={at:Date.now()-864e5}, J0=j6Judge(it,A), ix=state.holdings.find(h=>h.name==='Index fund SIPs');
      const NL=j6NewList(null,j6View(j6Live())), last=NL[NL.length-1];
      state.txns=[{h:ix.id,d:isoOf(Date.now()),kind:'sell',units:100,amt:50000,src:'statement'}]; const J1=j6Judge(it,A); state.txns=[];
      const ids=state.members.slice(0,2).map(m=>m.id); state.taxStep={[txFYNow()]:{[ids[0]]:{k:'skip'},[ids[1]]:{k:'skip'}}}; const J2=j6Judge(it,A), NL2=j6NewList(null,j6View(j6Live()));
      const ok=it.k==='tx-gains'&&/You ₹1\\.25.L, Spouse ₹1\\.25.L/.test(it.t)&&/protection steps come first/.test(it.s)&&J0.auto==='not'&&J1.auto==='half'&&J2.auto==='not'&&last&&last.k==='tx-gains'&&!NL2.some(x=>x.k==='tx-gains');
      return JSON.stringify({ok,why:it.t+' · last on the review list '+(last&&last.k)+' · judged '+J0.auto+' → '+J1.auto+'; both "Not this year": '+J2.auto})`);
    await check('p3-tax: hdSlab: unchanged without a typed salary; with one it uses the regime worked out here', `${S}
      const a0=JSON.stringify(hdSlab(state.members[0].id)); ${MU} const t=hdSlab(a);
      const ok=!!t&&t.rate===30&&t.gross===9500000&&typeof JSON.parse(a0)==='object';
      return JSON.stringify({ok,why:'made-up '+t.rate+'% on '+fmt(t.ti)+'; sample '+a0})`);
    await check('p3-tax: the Tax page: both earners, both regimes, rules date, "to check with a CA", typing a salary updates it (undo puts it back)', `${S}${T}
      tab='flow'; sub.flow='tax'; render(); const p=txt(); const id=state.members[0].id, inp=document.querySelector('[data-txin="'+id+':gross"]');
      inp.value='40,00,000'; inp.dispatchEvent(new Event('change',{bubbles:true})); const typed=state.taxIn[id]&&state.taxIn[id].gross===4000000, p2=txt();
      const ok=/Income tax this year: old or new regime/.test(p)&&/to check with a CA/.test(p)&&/Spouse/.test(p)&&clean(p)&&typed&&/40,00,000/.test(document.querySelector('[data-txin="'+id+':gross"]').value)&&clean(p2)&&sub.flow==='tax';
      return JSON.stringify({ok,why:'typed '+typed+', clean '+clean(p)+'/'+clean(p2)})`);
    await check('p3-tax: the Gains page and the previous year; no fund, share, bank or company named by Roots, no buy/sell/best words', `${MU}${T}
      tab='data'; sub.data='gains'; render(); const p=txt(); document.querySelector('[data-act="txFY"][data-y="'+(txFYNow()-1)+'"]').click(); const q=txt(); const back=sub.data==='gains'; txFYSel=null;
      const closed=/unused of/.test(q)&&/is closed/.test(q)&&!/every fund unit and share/.test(q)&&/Rules in force in FY 2025-26/.test(q);
      const mine=p.replace(/Large cap index fund — Direct Plan|Midcap fund Regular Plan|Flexi cap fund SIP \\(typed by hand, no statement yet\\)|Shares in the family demat account|Lakshminarayanan|Venkataraman/g,'');
      const ok=/This year’s step/.test(p)&&/Losses/.test(p)&&/as of FY 2026-27|Rules as of FY 2026-27/.test(p)&&clean(p)&&clean(q)&&back&&closed&&/FY 2025-26/.test(q)&&!/\\b(buy|buying|bought|sell|selling|sold|best|recommended)\\b/i.test(mine)&&!/Nifty|Sensex/.test(mine);
      const w=(mine.match(/.{30}\\b(buy|sell|best|recommended)\\b.{20}/i)||[''])[0];
      return JSON.stringify({ok,why:'clean '+clean(p)+'/'+clean(q)+', stays on Gains '+back+(w?', word: '+w:'')+[/This year’s step/.test(p),/Losses/.test(p),/FY 2025-26/.test(q)].join('/')})`);
    await check('p3-tax: For your CA opens with the "not locked" warning; Save as PDF and loss form open and close', `${MU}
      tab='data'; sub.data='gains'; render(); document.querySelector('[data-act="txCa"]').click(); await new Promise(r=>setTimeout(r,200)); const d=document.body.innerText; const warn=/The file is not locked/.test(d);
      document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true})); render(); const add=document.querySelector('[data-act="txLossAdd"]'); add.click(); const form=!!document.querySelector('form[data-txloss]');
      return JSON.stringify({ok:warn&&form,why:'warning '+warn+', loss form '+form})`);
    await check('p3-tax: empty family and an old saved file: no tax lines, no step, empty cards, no errors', `${T}
      state=defaults(); const F=txFamily(), G=txGains(), ok1=F.X.length===0&&G.H.length===0&&txStep().live.length===0&&txReviewStep()===null&&txCaRows().length===0;
      tab='flow'; sub.flow='tax'; render(); const a=txt(); tab='data'; sub.data='gains'; render(); const b=txt();
      const o=sample(); for(const k of ['taxIn','taxLoss','taxStep']) delete o[k]; state=hydrate(JSON.parse(JSON.stringify(o))); const ok2=txFamily().X.length===2&&txStep().live.length===2;
      const ok=ok1&&ok2&&/No salary to work tax on yet/.test(a)&&/No shares or equity funds yet/.test(b)&&clean(a)&&clean(b)&&!document.querySelector('[data-act="txCa"]');
      return JSON.stringify({ok,why:[ok1,ok2,clean(a),clean(b)].join('/')})`);
    await check('p3-tax: a retired couple with a pension gets the pension card, not "add take-home pay"; a low single salary shows ₹0 under both regimes', `${T}
      state=defaults(); state.sample=false; const r=uid(); state.members=[{id:r,name:'Made-up retiree',rel:'self',birth:YEAR-68,retire:60,income:0,job:'salaried'}]; state.incomes=[{id:uid(),owner:r,type:'pension',name:'Pension',amount:45000}];
      tab='flow'; sub.flow='tax'; render(); const a=txt();
      const m=uid(); state.members=[{id:m,name:'Made-up single earner',rel:'self',birth:YEAR-31,retire:58,income:7.2*LAKH,job:'salaried'}]; state.incomes=[]; state.taxIn={[m]:{basic:40000,hra:240000,rent:18000,health:14000,more123:43200}}; state.city='city';
      const X=txRegime(m); render(); const b=txt();
      const ok=/Tax on a pension: a first estimate/.test(a)&&/No tax: under the .{1,8} new-regime rebate/.test(a)&&!/Add each earner/.test(a)&&X.old.total===0&&X.new.total===0&&X.lower==='same'&&X.need==null&&/Both come to ₹0/.test(b)&&clean(a)&&clean(b);
      return JSON.stringify({ok,why:'old '+fmt(X.old.total)+' new '+fmt(X.new.total)+' need '+X.need})`);
  }
  /* ---- p3-tax end ---- */

  /* ---- p3-draw (Wave 3): D4-A taking money out, W1-A each account's rules, W3-A medical costs, L2-A the spending band.
     Owner functions: drAccts, drMed, drRet, drShare, drBuckets, drTax, drBand. Made-up families below; sample() is not changed. ---- */
  { const RETD = `state=defaults();state.sample=false;const a=uid(),b=uid();state.members=[{id:a,name:'You',rel:'self',birth:YEAR-66,retire:60,income:0},{id:b,name:'Meera',rel:'spouse',birth:YEAR-63,retire:60,income:0}];
      state.holdings=[{id:uid(),owner:a,cls:'fd',name:'Fixed deposits',value:80*LAKH,monthly:0},{id:uid(),owner:b,cls:'debtmf',name:'Debt funds',value:60*LAKH,monthly:0},{id:uid(),owner:a,cls:'eqmf',name:'Index funds',value:120*LAKH,monthly:0},{id:uid(),owner:a,cls:'cash',name:'Savings',value:5*LAKH,monthly:0}];
      state.expenses=[{id:uid(),name:'Household',amount:70000,kind:'essential',owner:''},{id:uid(),name:'Travel',amount:20000,kind:'lifestyle',owner:''}];
      state.policies=[{id:uid(),owner:'',type:'health',name:'Senior policy',cover:10*LAKH,premium:60000}];`;
    await check('p3-draw: drAccts/drRet on the sample: rows add up to the figure with each account’s rules; PF employer share (cautious ₹25,000 answer), NPS 80/20 for you and 60/40 for a government job; nothing saved', `${S}${sane}
      const before=JSON.stringify(state), X=drRet(), A=X.A, tot=A.rows.reduce((s,r)=>s+r.at-(r.paidOut||0),0), pf=A.rows.find(r=>r.k==='pf'), np=A.pens.map(p=>Math.round(p.ann*100)).sort().join('/');
      /* p4-engine: drRet starts from the one-pool figure (needs().raw); needs() itself now returns drRet's likely and aim */
      const N=needs(), ok=Math.abs(tot-X.likely)<1&&Math.abs(X.likely-(N.raw.proj+A.empFV-A.taxFV-A.npsCut))<1&&Math.round(pf.emp)===918&&np==='20/40'&&A.taxFV>0&&A.pens.length===2&&X.steps[0][1]===N.raw.proj&&N.proj===X.likely&&N.corpus===X.aim&&JSON.stringify(state)===before&&!walk(X.steps)&&!walk(A.rows.map(r=>r.at));
      return JSON.stringify({ok,why:'Roots '+fmt(N.raw.proj)+' → with each account’s rules '+fmt(X.likely)+' (employer '+fmt(A.empFV)+', PF tax '+fmt(A.taxFV)+', NPS pension part '+fmt(A.npsCut)+'); aim '+fmt(N.raw.corpus)+' → '+fmt(X.aim)+' = needs() '+fmt(N.proj)+' / '+fmt(N.corpus)})`);
    /* p4-engine: needs() follows the answer too (one retirement answer) */
    await check('p3-draw: the payslip answer: full basic pay adds more than ₹25,000 only; the holding form asks it; needs() follows it', `${S}
      const pf=state.holdings.find(h=>h.cls==='epf'), n0=needs().proj, l0=drRet().likely; pf.pfEmp='full'; const l1=drRet().likely, nf=needs().proj, e1=drPfEmp(pf), ec=drPfEmp(pf,'ceil'); pf.pfEmp='ceil'; const l2=drRet().likely;
      editing={list:'holdings',id:pf.id}; render(); const f=/What your employer adds/.test(document.querySelector('#sheet').textContent); editing=null; delete pf.pfEmp; render();
      return JSON.stringify({ok:l1>l2&&Math.abs(l2-l0)<1&&e1>ec&&needs().proj===n0&&nf===l1&&n0===l0&&f,why:'full '+fmt(l1)+' ('+fmt(e1)+' a month), ₹25,000 only '+fmt(l2)+', form '+f})`);
    await check('p3-draw: drMed (W3): sample medical costs after work stops ≈ ₹3.12 Cr at 10%, more at 12%, from the one medical assumption; a typed quote replaces the rough figure', `${S}${sane}
      const M=drMed(), M12=drMed({med:12}), top0=M.top; state.assume={med:12}; const Mi=drMed(); delete state.assume; state.draw={q:{top:15000}}; const Mq=drMed(); delete state.draw;
      const ok=Math.abs(M.pv-3.12e7)/3.12e7<.01&&M.status==='low'&&M.pars.length===1&&!M.pars[0].has&&M12.pv>M.pv*2&&Math.abs(Mi.pv-M12.pv)<1&&top0===8000&&Mq.top===15000&&Mq.pv>M.pv&&!walk(M.path);
      return JSON.stringify({ok,why:'at 10% '+fmt(M.pv)+' (premiums '+fmt(M.prem)+' + costs no policy pays '+fmt(M.oop)+'), at 12% '+fmt(M12.pv)+'; top-up rough '+fmt(top0)})`);
    await check('p3-draw: drShare (L2): trim line = the share that lasts exactly till 90 (needs() sum), raise = 80% of it; Retirement says the same two figures', `${S}
      const n=needs(), S1=drShare(), L=state.levers, want=1/drAF(Math.max(1,L.life-S1.a0),(1+L.inflation/100)/(1+L.postRet/100)), back=1/drAF(n.span,(1+L.inflation/100)/(1+L.postRet/100)); tab='needs'; sub.needs='retire'; render(); await new Promise(r=>setTimeout(r,150));
      const t=ydHTML(), P=x=>(x*100).toFixed(1).replace(/\\.0$/,'')+'%';
      const ok=Math.abs(S1.trim-want)<1e-9&&Math.abs(S1.raise-.8*S1.trim)<1e-12&&S1.plan>0&&S1.plan<S1.trim&&t.includes(P(S1.plan)+'</b> of your likely money')&&t.includes(P(S1.trim)+'</b>')&&t.includes('the trim line on')&&S1.lines[0].age===60&&S1.lines.at(-1).trim>S1.lines[0].trim;
      return JSON.stringify({ok,why:[Math.abs(S1.trim-want)<1e-9,Math.abs(S1.raise-.8*S1.trim)<1e-12,S1.plan<S1.trim,t.includes(P(S1.plan)+'</b> of your likely money'),t.includes(P(S1.trim)+'</b>'),t.includes('the trim line on'),S1.lines[0].age,S1.lines.at(-1).trim>S1.lines[0].trim].join()+' plan '+P(S1.plan)+', raise '+P(S1.raise)+', trim '+P(S1.trim)+' at '+S1.a0})`);
    await check('p3-draw: drBuckets (D4 + clash 6): buckets add up; shares follow mx7RetEq after work stops; the floor is SCSS plus the NPS pension', `${S}${sane}
      const B=drBuckets(), sum=B.b1+B.b2+B.b3+B.outside, P=mixPlan(), eq=mx7RetEq(P.retAge,P.retAge,P.risk)/100;
      const g3=[0,1,2].reduce((s,t)=>s+Math.max(0,B.spend-12*B.floor/Math.pow(1+state.levers.inflation/100,t)),0); /* p4-e2e-plan: bucket 1 = 3 years of what the floor does not pay (at least 6 months of spending); shares = b3eq */
      const ok=Math.abs(sum-B.M0)<1&&Math.abs(B.b3eq/B.M0-eq)<1e-9&&Math.abs(B.b3-B.b3eq-B.b3safe)<1&&Math.abs(B.b1-Math.max(g3,B.spend/2))<1&&B.b1<3*B.spend&&B.scss.length===2&&Math.abs(B.floor-B.scss.reduce((s,x)=>s+x.mo,0)-B.pen)<1e-6&&Math.round(B.spend/12)===87500&&!walk([B.b1,B.b2,B.b3,B.floor]);
      return JSON.stringify({ok,why:'today’s prices: money '+fmt(B.M0)+' = '+fmt(B.b1)+' + '+fmt(B.b2)+' + '+fmt(B.b3)+' ('+Math.round(eq*100)+'% shares) + '+fmt(B.outside)+'; floor '+fmt(B.floor)+' a month'})`);
    await check('p3-draw: drTax reads the rules table (a family’s own tax-free limit changes it); drBand: band in rupees, a 30% fall, the word', `${S}
      const T=drTax(), N=drBand(); state.rules={'ltcg.limit':{value:50000,from:'2024-07-23'}}; const T2=drTax(); state.rules={};
      const ok=T.rate===12.5&&T.ex===125000&&T2.normal>T.normal&&N.raiseMo<N.trimMo&&N.spendMo===87500&&N.fallTo<N.money&&['raise','keep','trim'].includes(N.word)&&N.lo>0;
      return JSON.stringify({ok,why:'tax '+fmt(T.normal)+' a year ('+fmt(T2.normal)+' with a ₹50,000 limit); band '+fmt(N.raiseMo)+'–'+fmt(N.trimMo)+' a month, '+N.word})`);
    await check('p3-draw: Taking money out page: its tab, the old route, every section, no broken figures; empty family has a way forward', `${S}
      tab='needs'; sub.needs='draw'; render(); const m=document.getElementById('main'), t=m.innerText, tabOk=!!document.querySelector('.subnav [data-sub="draw"].on')&&/Taking money out/.test(document.querySelector('.subnav').textContent);
      const parts=['Three buckets','The income floor','Once a year, at the 1 May review','Which account first','Tax each year','Your spending band','Preview','as of FY 2026-27'].every(x=>t.toLowerCase().includes(x.toLowerCase()));
      const clean=!/NaN|undefined|Infinity|\\[object/.test(t)&&!/\\b(buy|sell|best|recommended)\\b/i.test(t);
      state=defaults(); state.sample=false; tab='needs'; sub.needs='draw'; render(); const e=document.getElementById('main'), em=!!e.querySelector('.card')&&!!e.querySelector('button.primary[data-sub="people"]')&&sub.needs==='draw';
      return JSON.stringify({ok:tabOk&&parts&&clean&&em,why:[tabOk,parts,clean,em].join(',')})`);
    await check('p3-draw: a retired couple: the band is live (no Preview), SCSS for both, a 1 May reminder with no amounts', `${RETD} tab='needs'; sub.needs='draw'; render();
      const t=document.getElementById('main').innerText, B=drBuckets(), R=shellReminders().filter(x=>x.id.startsWith('draw-refill')), ok=!/Preview/i.test(t)&&B.yrs===0&&B.scss.length===2&&R.length===1&&!/₹|\\d{3}/.test(R[0].title+R[0].body)&&!/NaN|undefined/.test(t);
      return JSON.stringify({ok,why:'money '+fmt(B.M0)+', floor '+fmt(B.floor)+', reminder '+(R[0]&&R[0].title)})`);
    /* review fixes (round 2) */
    await check('p3-draw: drTax counts bucket 1 and 2 interest and the NPS pension at the slab (sample: slab tax due); a retired couple stays under the rebate', `${S}
      const T=drTax(), B=drBuckets(), sc=B.scss.reduce((s,x)=>s+x.amt,0), want=(B.b1+B.b2-sc)*(state.levers.returns.fd||7)/100;
      ${RETD} const T2=drTax(); tab='needs'; sub.needs='draw'; openAcc.add(foldId('dr-tax',{})); render(); const t=document.getElementById('main').innerText;
      const ok=Math.abs(T.fdI-want)<1&&T.per>0&&Math.abs(T.normal-T.gainTax-T.slabTax)<1&&T2.slabTax===0&&T2.fdI>0&&/Interest and pension: no tax/.test(t);
      return JSON.stringify({ok,why:'sample: interest '+fmt(T.fdI)+' + SCSS '+fmt(T.scI)+' + pension '+fmt(T.penY)+' → '+fmt(T.per)+' each, slab tax '+fmt(T.slabTax)+'; retired '+fmt(T2.per)+' each'})`);
    await check('p3-draw: retired couple already over the trim line: the bad-market band is a year on (not the band itself); the what-ifs follow the trim rule', `${RETD} state.expenses[0].amount=120000; const n=drBand(); tab='needs'; sub.needs='draw'; openAcc.add(foldId('dr-band-wi',{})); render(); const t=document.getElementById('main').innerText;
      const ok=n.live&&n.word==='trim'&&n.lo!=null&&Math.abs(n.loTrim-n.trimMo)>100&&/After a bad year/.test(t)&&/already over the trim line/.test(t)&&!/A trim would come only/.test(t)&&!/so keep\\./.test(t)&&n.goodShare>n.trimAt1&&/still due/.test(t);
      return JSON.stringify({ok,why:'band '+fmt(n.raiseMo)+'–'+fmt(n.trimMo)+', after a bad year '+fmt(n.loRaise)+'–'+fmt(n.loTrim)+', good year share '+(n.goodShare*100).toFixed(1)+'%'})`);
    await check('p3-draw: drMed parents follow Insurance: no policy → md.par cover and the premium range by age; a parent’s own policy premium is counted', `${S}
      const md=medNeed(), M=drMed(), p0=M.pars[0], c=insSeniorCost(age(p0.m)), mid=Math.round((c[0]+c[1])/2/1000)*1000;
      state.policies.push({id:uid(),owner:p0.m.id,type:'health',name:'Senior policy',cover:5*LAKH,premium:50000}); const M2=drMed(), p1=M2.pars[0]; state.policies.pop();
      const ok=!p0.has&&p0.cover===md.par&&p0.prem===mid&&p1.has&&p1.paid===50000&&p1.prem===50000;
      return JSON.stringify({ok,why:p0.m.name+': aim '+fmt(p0.cover)+', '+fmt(p0.prem)+' a year (range '+fmt(c[0])+'–'+fmt(c[1])+'); with a policy: '+fmt(p1.paid)+' counted'})`);
    await check('p3-draw: copy: first names in rules and the payslip question, past-60 NPS, no “after 45” for retirees, an empty floor says so', `${RETD}
      let t1,t2,t3,t4; state.holdings.push({id:uid(),owner:state.members[0].id,cls:'nps',name:'NPS',value:12*LAKH,monthly:0}); tab='needs'; sub.needs='draw'; openAcc.add(foldId('dr-order',{})); render(); t1=document.getElementById('main').innerText;
      sub.needs='retire'; openAcc.add(foldId('dr-acc',{})); openAcc.add(foldId('dr-med',{})); render(); t2=document.getElementById('main').innerText;
      { ${S} const sp=state.members.find(m=>m.rel==='spouse'); sp.name='Annapoorna Lakshmi Narasimhan'; const pf=state.holdings.find(h=>h.cls==='epf'); pf.owner=sp.id; sp.income=sp.income||12*LAKH; tab='needs'; sub.needs='retire'; render(); t3=document.getElementById('main').innerText; }
      { ${RETD} state.members.forEach(m=>{m.birth=YEAR-45}); state.members[0].income=10*LAKH; state.members[0].retire=55; state.members[1].retire=55; tab='needs'; sub.needs='draw'; render(); t4=document.getElementById('main').innerText; }
      const ok=/already past 60, so what is left/.test(t1)&&/Past 60/.test(t2)&&!/after 45/.test(t2)&&/the full aim|enough now/.test(t2)&&/Annapoorna’s employer/.test(t3)&&!/Annapoorna Lakshmi Narasimhan puts/.test(t3)&&/None yet|No pension or SCSS yet/.test(t4)&&!/₹0 a month/.test(t4);
      return JSON.stringify({ok,why:[/already past 60, so what is left/.test(t1),/Past 60/.test(t2),!/after 45/.test(t2),/Annapoorna’s employer/.test(t3),/None yet|No pension or SCSS yet/.test(t4)].join()})`);
  }
  /* ---- p3-draw end ---- */
  /* p3-life: Wave 3 life (Year by year, if an earner cannot work, keep or close a policy, rent or own, things that apply to us).
     Each owner function on the sample, the empty family and one edge case; views render and leave state as it was. */
  {
    const END = `const a=state.members[0].id; const endow={id:'tE',owner:a,type:'endow',name:'Endowment plan',cover:5e5,premium:50000,lf:{from:2018,term:20,surr:2.6e5,mat:9e5,pu:3.6e5}};`;
    const near = (x, w, t = 1) => `Math.abs((${x})-(${w}))<=${t}`;
    /* p4-engine: Year by year runs Retirement's one path: savings when the last salary stops are needs()' likely, ₹26.6 Cr → ₹25.1 Cr */
    await check('p3-life: lifeYears(): sample, 57 years to 2083, 2027 row and 2053 savings, money lasts, state untouched', `${S}${sane}
      const before=JSON.stringify(state), Y=lifeYears(), r=Y.rows[0], r53=Y.rows.find(x=>x.y===2053);
      const ok=Y.K===57&&Y.Ry===2053&&r.y===2027&&r.pay+r.cut===4236000&&r.other===27000&&r.living===1536000&&r.emi===540000&&r.inv===1056000&&r.left===1131000&&Y.out==null&&Y.end.y===2083&&${near('r53.savings/1e7', 24.8, 0.1)}/* p4-e2e-forms: 25.1 → 24.8, goals before work stops not paid from PF and NPS */&&Y.rows.every(x=>x.moneyIn>=0)&&JSON.stringify(state)===before&&!walk({rows:Y.rows.map(x=>[x.moneyIn,x.living,x.emi,x.inv,x.left,x.savings]),end:Y.end});
      return JSON.stringify({ok,why:'2027 in '+fmt(r.moneyIn)+', left '+fmt(r.left)+'; 2053 savings '+fmt(r53.savings)+'; 2083 '+fmt(Y.end.sav)})`);
    await check('p3-life: lifeYears(): a ₹6 L repair is paid from that year’s left over, a ₹50 L one also from savings, an invested ₹3 L bonus raises them, "count it as saved" raises them; today\'s prices are smaller', `${S}
      const base=lifeYears().rows.find(x=>x.y===2040).savings;
      state.lifeEvents=[{id:'e2',name:'House repair',kind:'out',amt:6e5,year:2035}]; const out=lifeYears(), o40=out.rows.find(x=>x.y===2040).savings, r35=out.rows.find(x=>x.y===2035);
      state.lifeEvents=[{id:'e3',name:'Big repair',kind:'out',amt:50e5,year:2035}]; const big=lifeYears().rows.find(x=>x.y===2040).savings;
      state.lifeEvents=[{id:'e1',name:'Bonus',kind:'in',amt:3e5,year:2027,invest:true}]; const inn=lifeYears().rows.find(x=>x.y===2040).savings;
      state.lifeEvents=[]; const sv=lifeYears({saved:true}).rows.find(x=>x.y===2040).savings;
      const Y=lifeYears(), real=Y.end.real<Y.end.sav;
      const ok=Math.abs(o40-base)<1&&big<base&&inn>base&&sv>base&&r35.osum>6e5&&r35.tags.some(t=>/House repair/.test(t.t||t))&&real;
      return JSON.stringify({ok,why:'2040: '+fmt(base)+' · repair '+fmt(o40)+' · big '+fmt(big)+' · bonus '+fmt(inn)+' · saved '+fmt(sv)})`);
    await check('p3-life: lifeYears() and the view on an empty family: nothing to show, a way in', `state=defaults(); state.sample=false; tab='needs'; sub.needs='years'; render();
      const page=document.querySelector('#main').innerText, ok=lifeYears()===null&&/Add the people in your family/.test(page)&&!/NaN|undefined/.test(page);
      return JSON.stringify({ok})`);
    await check('p3-life: cannotWork(): You ₹65,750 short (₹15,750 must-only), 12/50 months; Spouse ₹10,750, 74 months; aims ₹1.2 Cr/₹75 L; serious illness about ₹72 L/₹45 L', `${S}
      const C=cannotWork(), y=C[0], s=C[1];
      const ok=C.length===2&&y.gap===65750&&y.gapMust===15750&&y.lasts===12&&y.lastsMust===50&&s.gap===10750&&s.gapMust===-59250&&s.lasts===74&&y.aim===12e6&&s.aim===75e5&&y.ci.about===72e5&&s.ci.about===45e5;
      return JSON.stringify({ok,why:'You '+fmt(y.gap)+' short, lasts '+y.lasts+'; Spouse '+fmt(s.gap)+', lasts '+s.lasts})`);
    await check('p3-life: cannotWork(): empty family gives no earners and the old accident card; one earner has nothing still coming in', `state=defaults(); state.sample=false; const e=cannotWork(); tab='data'; sub.data='cover'; POL.tab='other'; render(); const pg=document.querySelector('#main').innerText;
      state=sample(); state.members[1].income=0; const one=cannotWork();
      const ok=(!e||!e.length)&&/ACCIDENT COVER|Accident cover/.test(pg)&&!document.querySelector('#main .lf-cw')&&one.length===1&&one[0].still<3000&&one[0].gap>65750;
      return JSON.stringify({ok,why:'empty '+JSON.stringify(e)+'; one earner: still '+fmt(one[0].still)+', short '+fmt(one[0].gap)})`);
    await check('p3-life: polCheck(): made-up endowment: keep 0.56%, paid-up 2.75%, since −1%; by 2038 FD ₹12.5 L / ₹11.7 L, index funds ₹18.7 L / ₹14.8 L', `${S}${END}
      const P=polCheck(endow);
      const ok=P.ready&&${near('P.keepIrr*100', 0.56, 0.01)}&&${near('P.puIrr*100', 2.75, 0.01)}&&${near('P.sinceIrr*100', -1.01, 0.02)}&&${near('P.closeFd', 1245990, 5)}&&${near('P.puFd', 1166477, 5)}&&${near('P.closeEq', 1866236, 5)}&&${near('P.puEq', 1479744, 5)}&&P.lifeGap===4e6; /* 6e6 → 4e6 (p4-rule-cover: You's ₹20.9 L share of the ₹34 L not set aside comes off the ₹1.6 Cr yardstick: aim ₹1.4 Cr less ₹1 Cr held) */
      return JSON.stringify({ok,why:'keep '+(P.keepIrr*100).toFixed(2)+'%, close in FD '+fmt(P.closeFd)})`);
    await check('p3-life: polCheck(): no figures typed means not ready; an ended policy says so; the panel draws on the Life tab', `${S}${END}
      const bare=polCheck(Object.assign({},endow,{lf:{}})), old=polCheck(Object.assign({},endow,{lf:{from:2000,term:10,surr:1,mat:2}}));
      state.policies.push(endow); lfPolOpen='tE'; tab='data'; sub.data='cover'; POL.tab='life'; render(); const pg=document.querySelector('#main').innerText; lfPolOpen=null;
      const ok=!bare.ready&&!old.ready&&/Keep paying, make it paid-up, or close it\\?/.test(pg)&&/as of FY 2026-27/.test(pg)&&!/NaN|undefined|Infinity/.test(pg);
      return JSON.stringify({ok})`);
    await check('p3-life: homeCheck(): ₹1.2 Cr flat in 2030, ₹35,000 rent: cash ₹32.4 L, EMI ₹83,311, 39% of take-home, flat ₹3.85 Cr vs renting ₹4.13 Cr, break-even 9.5%', `${S}
      state.lfHome={price:1.2e7,year:2030,rent:35000}; const H=homeCheck(), before=JSON.stringify(state);
      tab='data'; sub.data='prop'; lfHomeFull=true; render(); const pg=document.querySelector('#main').innerText; lfHomeFull=false;
      const ok=H.cash===3.24e6&&Math.round(H.emi)===83311&&Math.round(H.pctNow*100)===39&&${near('H.flat/1e7', 3.85, 0.01)}&&${near('H.rent0.after/1e7', 4.13, 0.01)}&&${near('H.even*100', 9.5, 0.1)}&&H.pass===2048&&!H.ready&&/Rent, and invest the difference/.test(pg)&&JSON.stringify(state)===before;
      return JSON.stringify({ok,why:'own '+fmt(H.flat)+', rent '+fmt(H.rent0.after)})`);
    await check('p3-life: homeCheck(): nothing to check without a price and rent; an old saved file without the new fields still draws every life page', `state=defaults(); state.sample=false; const e=homeCheck();
      const o=sample(); for(const k of ['lifeEvents','applies','lfHome']) delete o[k]; state=hydrate(JSON.parse(JSON.stringify(o))); let bad=[];
      for(const [t,s,extra] of [['needs','years'],['data','cover','other'],['data','cover','life'],['data','prop'],['guide','apply']]){ tab=t; sub[t]=s; if(extra) POL.tab=extra; render(); const tx=document.querySelector('#main').innerText; if(/NaN|undefined|Infinity|\\[object/.test(tx)) bad.push(s+(extra||'')) }
      const ok=e===null&&homeCheck()===null&&!bad.length;
      return JSON.stringify({ok,why:bad.join(',')})`);
    await check('p3-life: careFund() and appliesTo(): one income ₹11.4 L → ₹15.7 L, life ₹1.4 Cr → ₹2.35 Cr (p4-e2e-owe: on one income the whole ₹40 L loan is the top earner’s); break ₹1.95 L; care for life ₹4.91 Cr by 2053 (₹15,293 a month); Mother ₹66.1 L in 2037', `${S}
      const c=state.members.find(m=>m.rel==='child').id, p=state.members.find(m=>m.rel==='parent').id;
      state.applies={sn:{[c]:{on:true,mo:25000,until:85}},care:{[p]:{mo:20000,at:75,yrs:15}}}; const A=appliesTo(), sn=A.sn[0], cr=A.care[0], f=careFund({mo:25000,start:2053,years:53});
      const ok=!A.one.on&&A.one.efFrom===1144000&&A.one.efTo===1573000&&A.one.lifeFrom===14e6&&A.one.lifeTo===235e5/* 16e6 → 14e6, 265e5 → 235e5 (p4-rule-cover: the savings not set aside come off; on one income all ₹34 L is the top earner's) */&&A.one.month===10750&&Math.round(A.brk.cost)===194940&&A.brk.proj<A.brk.proj0
        &&sn.start===2053&&${near('sn.f.corpus', 49113509, 5)}&&Math.round(sn.f.monthly)===15293&&${near('f.corpus', 49113509, 5)}&&cr.start===2037&&${near('cr.f.corpus', 6613793, 5)}&&sn.aimTo>sn.aim;
      return JSON.stringify({ok,why:'care fund '+fmt(sn.f.corpus)+', Mother '+fmt(cr.f.corpus)})`);
    await check('p3-life: appliesTo(): empty family gives nothing; one earner switches One income on by itself; Add it to Goals adds one goal', `state=defaults(); state.sample=false; const e=appliesTo();
      state=sample(); state.members[1].income=0; const A=appliesTo(); const c=state.members.find(m=>m.rel==='child').id; state.applies={sn:{[c]:{on:true,mo:25000,until:85}}};
      const g0=state.goals.length; tab='guide'; sub.guide='apply'; render(); const b=document.querySelector('[data-act=lfGoal]'); if(b) b.click(); const g1=state.goals.length, added=state.goals.find(g=>g.lf==='sn:'+c);
      const ok=e===null&&A.one.on&&A.one.auto&&!!b&&g1===g0+1&&!!added;
      return JSON.stringify({ok,why:'goals '+g0+' → '+g1})`);
    await check('p3-life: the copy names no fund, insurer or bank and never says buy, sell, best or recommended', `${S}${END}
      state.policies.push(endow); state.lfHome={price:1.2e7,year:2030,rent:35000}; lfPolOpen='tE'; lfHomeFull=true; let all='';
      for(const [t,s,extra] of [['needs','years'],['data','cover','other'],['data','cover','life'],['data','prop'],['guide','apply']]){ tab=t; sub[t]=s; if(extra) POL.tab=extra; render(); all+=[...document.querySelectorAll('.lf-yy,.lf-insh,.lf-pol,.lf-home,.lf-apc')].map(e=>e.innerText).join(' ') }
      lfPolOpen=null; lfHomeFull=false;
      const hit=(all.match(/\\b(buy|sell|best|recommended|LIC|HDFC|SBI|ICICI|Nifty|Sensex)\\b/gi)||[]), adv=(all.match(/adviser/gi)||[]).length===(all.match(/SEBI-registered investment adviser/gi)||[]).length;
      const ok=all.length>2000&&!hit.length&&adv;
      return JSON.stringify({ok,why:hit.join(',')})`);
    /* review fixes */
    const RET = `const s=defaults();s.sample=false;const a='rA',b='rB';
      s.members=[{id:a,name:'Suresh',rel:'self',birth:YEAR-67,retire:60,risk:'conservative',income:0},{id:b,name:'Meena',rel:'spouse',birth:YEAR-63,retire:58,risk:'conservative',income:0}];
      const h=(owner,cls,name,value)=>({id:uid(),owner,cls,name,value,monthly:0,stepup:null,ret:null,asOf:Date.now()});
      s.holdings=[h(a,'fd','Bank deposits',80*LAKH),h(b,'eqmf','Equity funds',45*LAKH),h(a,'cash','Savings account',8*LAKH)];
      s.incomes=[{id:uid(),owner:a,type:'pension',name:'Pension',amount:42000,freq:'m'}];
      s.expenses=[{id:uid(),name:'Household',amount:45000,kind:'essential',owner:''},{id:uid(),name:'Medicines',amount:12000,kind:'essential',owner:''},{id:uid(),name:'Travel',amount:15000,kind:'lifestyle',owner:''}];
      s.policies=[{id:'rEnd',owner:a,type:'endow',name:'Old endowment',cover:3*LAKH,premium:25000,lfFrom:2006,lfTerm:21,lfSurr:5.8*LAKH,lfMat:7.2*LAKH,lfPu:6.1*LAKH}];
      s.goals=[{id:uid(),owner:'',name:'Gift for grandchild',today:5*LAKH,year:YEAR+3,infl:6}]; state=s;`;
    /* p4-engine: the ₹42,000 pension is now taken off retirement spending like rent, so savings pay ₹30,000 a month (₹3.6 L a
       year) plus medical costs after work stops (Retirement's one path): ₹4 L in all; with a ₹5,000 pension they fall, as before */
    await check('p3-life: a retired couple: no "every year till", a "paid from savings since retiring" tile net of the pension, savings said to fall when the pension is small, the years not covered named in the fold; names keep their capitals', `${RET}
      state.lifeEvents=[{id:'r1',name:'Knee surgery Mumbai',kind:'out',amt:4e5,year:YEAR+2}]; let Y=lifeYears(); lfOpenR=new Set(); tab='flow'; sub.flow='years'; render(); const tl0=document.querySelector('.lf-tiles').innerText;
      const net=/Paid from savings since retiring/.test(tl0)&&tl0.includes(fmt(Y.rows[0].fromSav))&&Math.abs(Y.rows[0].fromSav-(12*30000+needs().adj.flows[0]))<1&&/living and medical costs/.test(tl0)&&Math.round(retSpend().base)===12*30000;
      state.incomes[0].amount=5000; Y=lifeYears(); render(); const pg=document.querySelector('#main').innerText, tl=document.querySelector('.lf-tiles').innerText;
      const ok=net&&Y.working===0&&/Paid from savings since retiring/.test(tl)&&!/Every year till/i.test(tl)&&!/never dip/.test(tl)&&/fall from/.test(tl)&&(!Y.gapYears.length||/not covered/.test(pg))&&/Knee surgery Mumbai/.test(pg)&&!/knee surgery/.test(pg)&&!/NaN|undefined|Infinity/.test(pg);
      return JSON.stringify({ok,why:'pension 42,000: '+tl0.replace(/\\s+/g,' ').slice(0,120)+' · pension 5,000: '+tl.replace(/\\s+/g,' ').slice(0,200)+' gaps '+Y.gapYears.length})`);
    await check('p3-life: Year by year lives in Income & spending; the old Goals route lands there; the pay can be split by person', `${S}
      tab='needs'; sub.needs='years'; render(); const at=tab+'/'+sub.flow, pg=document.querySelector('#main').innerText, pills=[...document.querySelectorAll('#main .subnav button,#main [role=tab]')].map(b=>b.innerText).join('|');
      lfSplit=true; render(); const sp=document.querySelector('.lf-t tbody').innerText; lfSplit=false;
      const ok=at==='flow/years'&&/Your money, year by year/.test(pg)&&/your pay/i.test(sp)&&!SH_SUBS.plan.some(x=>x[1]==='years')&&SH_SUBS.flow.some(x=>x[1]==='years');
      return JSON.stringify({ok,why:at+' '+pills})`);
    await check('p3-life: polCheck(): paid-up life cover is cover × years paid ÷ years in all (₹3 L × 20/21), not the maturity value; the form fields and an older x.lf both work', `${RET}
      const P=polCheck(state.policies[0]), old=polCheck({id:'o',owner:'rA',type:'endow',cover:3e5,premium:25000,lf:{from:2006,term:21,surr:5.8e5,mat:7.2e5,pu:6.1e5}});
      const f=formFields('policies',state.policies[0]).map(x=>x[0]), f2=formFields('policies',{type:'term'}).map(x=>x[0]);
      const ok=P.ready&&Math.round(P.puCover)===Math.round(3e5*(YEAR-2006)/21)&&old.ready&&Math.round(old.keepIrr*1e4)===Math.round(P.keepIrr*1e4)&&['lfFrom','lfTerm','lfSurr','lfMat','lfPu'].every(k=>f.includes(k))&&!f2.includes('lfSurr');
      return JSON.stringify({ok,why:'paid-up cover '+fmt(P.puCover)})`);
    await check('p3-life: homeCheck(): "Save the cash as a goal" makes the pot: no "No pot", the goal is not a same-year claim on itself, Goals links back', `${S}
      state.lfHome={price:1.2e7,year:2030,rent:35000}; const h0=homeCheck(); tab='data'; sub.data='prop'; lfHomeFull=true; render(); document.querySelector('[data-act=lfHomeGoal]').click();
      const H=homeCheck(), box=document.querySelector('.lf-box').innerText; tab='needs'; sub.needs='goals'; render(); const lk=document.querySelector('[data-lfhomego]');
      const ok=!h0.potReady&&H.potReady&&!!H.own&&!H.same.some(x=>x.g.lf==='home')&&!/No pot/.test(box)&&/Pot/.test(box)&&!!lk; lfHomeFull=false;
      return JSON.stringify({ok,why:box.replace(/\\s+/g,' ').slice(0,200)})`);
    await check('p3-life: Things that apply to us change Roots\' rules: One income on adds months and raises the top earner\'s life aim; a parent\'s care off takes a month away; care for life asks for a guardian at any age', `${S}
      const m0=emergency().months, l0=protection().life.find(x=>x.earning).need, A0=appliesTo();
      state.applies={one:'on'}; const m1=emergency().months, l1=protection().life.find(x=>x.m.id===A0.one.hi.id).need, A1=appliesTo(); tab='guide'; sub.guide='apply'; render(); const pg=document.querySelector('#main').innerText;
      const p=state.members.find(m=>m.rel==='parent').id, c=state.members.find(m=>m.rel==='child'); state.applies={care:{[p]:{on:false}}}; const m2=emergency().months;
      c.birth=YEAR-30; state.applies={}; const k0=ffMinors().includes(c); state.applies={sn:{[c.id]:{on:true}}}; const k1=ffMinors().includes(c);
      const ok=m1===A0.one.mTo&&m1>m0&&l1===A0.one.lifeTo&&l1>l0&&A1.one.mFrom===m0&&/On: you said/.test(pg)&&m2===m0-1&&!k0&&k1;
      return JSON.stringify({ok,why:'months '+m0+' → '+m1+', parent off '+m2+'; life '+fmt(l0)+' → '+fmt(l1)})`);
    await check('p3-life: Check-up shows "If an earner cannot work" as a side row; Decode it and Investments open the keep, pause or close check; the empty family\'s apply page has Open People', `${S}
      state.holdings.push({id:'hI',owner:state.members[0].id,cls:'ins',name:'Money-back plan',value:1.8e5,monthly:2000,stepup:null,ret:null});
      tab='sugg'; sub.sugg='check'; render(); const ck=document.querySelector('#main').innerText, row=!!document.querySelector('.lf-ckr'), dec=bkAll().find(x=>x.id==='termonly');
      tab='data'; sub.data='assets'; render(); const b=document.querySelector('[data-lfpolgo="hI"]'); if(b) b.click(); const went=tab==='data'&&sub.data==='cover'&&lfPolOpen==='hI'&&!!document.querySelector('.lf-pol'); lfPolOpen=null;
      state=defaults(); state.sample=false; tab='guide'; sub.guide='apply'; render(); const em=!!document.querySelector('#main .lf-empty [data-sub=people]');
      const ok=row&&/If an earner cannot work/.test(ck)&&dec&&dec.go&&dec.go.fg==='lfpol'&&!!b&&went&&em;
      return JSON.stringify({ok,why:'row '+row+', decode '+(dec&&JSON.stringify(dec.go))+', button '+!!b+', went '+went+', empty '+em})`);
  }
  /* ---- p3-life end ---- */
  /* p3-steps (Wave 3): L5-A one list "Our steps" in Check-up › To do; L9-A the how-sure word and "For Roots to be sure". Sample, empty family, edge cases. */
  {
    const OS = `${S} const sp=state.members[1], you=state.members[0];`;
    const DIW0 = `state.review={on:false}; {const L=j6Live(), ev=JSON.parse(JSON.stringify(L)); delete ev.live; ev.at=new Date(2026,10,8,10).getTime(); ev.name='Diwali';
      ev.todo=[{k:'own:quotes',t:'Get term plan quotes for Spouse',s:'',own:true,from:'new'},{k:'med',t:'Health cover: short by ₹10 L',s:'',own:false,from:'new'},{k:'ef',t:'Emergency fund: short by ₹3.44 L',s:'',own:false,from:'new'}]; ev.judged=[]; ev.of=null; state.reviews=[ev]; state.review.last=ev.at}`;
    await check('p3-steps: osSteps on the sample: 12 steps, protection first, all Not done, dates and the next step', `${OS}
      const O=osSteps(), k=O.all.map(x=>x.k), g=O.groups.map(x=>x.k).join(','), life=O.all.find(x=>x.k==='life:'+sp.id), P=protection().life.find(x=>x.m.id===sp.id), med=O.all.find(x=>x.k==='med');
      const ok=O.n.total===12&&O.n.not===12&&O.n.open===12&&O.n.late===0&&k[0]==='ef'&&O.next.k==='ef'&&g.indexOf('safe')===0&&k.indexOf('med')<k.indexOf('mid')&&!!life&&life.t.includes(fmt(P.need))&&new Date(med.due).getMonth()===2&&!O.all.some(x=>x.k==='cf');
      return JSON.stringify({ok,why:k.join(',')+' · groups '+g})`);
    await check('p3-steps: the family choice holds; Roots marks Done only when the figures show it; Not for us always holds', `${OS}
      state.sample=false; const k='life:'+sp.id; osS(true).items[k]={st:'half',seen:'not',at:Date.now(),hist:[]};
      const a=osSteps().all.find(x=>x.k===k).st; state.policies.push({id:'tterm',owner:sp.id,type:'term',name:'Term',cover:1.2*CR,premium:12000});
      const b=osSteps().all.find(x=>x.k===k).st; state.steps.items[k]={st:'nfu',seen:'not',at:Date.now(),hist:[]}; const c=osSteps(), d=c.all.find(x=>x.k===k).st;
      return JSON.stringify({ok:a==='half'&&b==='done'&&d==='nfu'&&c.n.nfu===1&&!c.all.find(x=>x.k===k).isOpen&&shTodo()===c.n.open,why:[a,b,d].join(' → ')+', badge '+shTodo()})`);
    await check('p3-steps: a step past its date is late, shows on Home, and becomes a Mac reminder with no amount', `${OS}
      state.sample=false; osS(true).items.med={st:'not',seen:'not',due:'2026-01-10',at:Date.now(),hist:[]}; const O=osSteps(), m=O.all.find(x=>x.k==='med');
      osS(true).items.ef={st:'not',seen:'not',due:new Date(Date.now()+3*864e5).toISOString().slice(0,10),at:Date.now(),hist:[]};
      tab='dash'; render(); const home=!!document.querySelector('.os-hm'); const R=shellReminders().filter(r=>/^steps:/.test(r.id));
      const clean=R.every(r=>!/₹|\\d/.test(r.body)&&/^(A step on your list is|\\d+ steps on your list are) due this week$/.test(r.title)); /* a count of steps, never an amount, a name or the step */
      return JSON.stringify({ok:m.late>0&&O.n.late===1&&home&&R.length>=1&&clean,why:'late '+m.late+' days, reminders '+R.length})`);
    await check('p3-steps: osFound on the sample: Not yet invested is Your plan’s free money; tax-free room per person from rule(); no Regular plan', `${OS}
      const F=osFound(), idle=F.facts.find(f=>f.k==='idle'), room=F.facts.find(f=>f.k==='room'), R=osRoom(), lim=+rule('ltcg.limit');
      const ok=!!idle&&idle.v.includes(fmt(ypLines().free))&&ypLines().free===94250&&!!room&&R.length===2&&R.every(r=>r.lim===lim&&r.left===125000&&r.taken===0)&&!F.facts.some(f=>f.k==='cost')
        &&F.steps.filter(x=>/^gain:/.test(x.k)).length===2&&F.steps.every(x=>!/\\b(sell|buy|best|recommended)\\b/i.test(x.t+x.why+x.sees))&&/FY 2026-27/.test(room.s)&&/check with a CA/.test(room.s);
      return JSON.stringify({ok,why:'free '+fmt(ypLines().free)+', room '+R.map(r=>r.left+' (lt '+Math.round(r.lt)+')').join(' / ')})`);
    await check('p3-steps: edge: a Regular-plan fund with a SIP gives a cost line and a move step; a fund under a year old gives no tax-free gain', `${OS}
      state.holdings.push({id:'treg',owner:you.id,cls:'eqmf',name:'Test fund - Regular Plan',value:40*LAKH,monthly:25000,fundPlan:'regular',since:'2019-04-01',invested:22*LAKH});
      const F=osFound(), c=F.facts.find(f=>f.k==='cost'), st=F.steps.find(x=>x.k==='reg:treg'), h=state.holdings.find(x=>x.id==='treg');
      const lt0=osRoom().find(r=>r.m.id===you.id).lt; h.since=new Date(Date.now()-100*864e5).toISOString().slice(0,10); const lt1=osRoom().find(r=>r.m.id===you.id).lt;
      const ok=!!c&&c.v.includes(fmt(Math.round(mfExtra(h))))&&!!st&&st.amt.includes(fmt(Math.round(25000*6.5*mfGap(h)/100)))&&Math.round(lt0-lt1)===Math.round(18*LAKH*19/22);
      return JSON.stringify({ok,why:(c&&c.v)+' · '+(st&&st.amt)+' · gain '+Math.round(lt0)+' → '+Math.round(lt1)})`);
    await check('p3-steps: osSure on the sample: 6 answers from what you typed, the Will not said yet, 7 things; answering the Will clears it', `${OS}
      const U=osSure(), w=mbCells().find(c=>c.k==='will'); state.guide.willStatus='no'; const V=osSure(), w2=mbCells().find(c=>c.k==='will');
      const ok=U.typed===6&&U.unsaid===1&&U.items.length===7&&U.mins>0&&w.word==='Not said yet'&&mbSum().filled===4&&V.unsaid===0&&w2.word!=='Not said yet'&&!V.items.some(x=>x.k==='will');
      return JSON.stringify({ok,why:'typed '+U.typed+', unsaid '+U.unsaid+', items '+U.items.map(x=>x.k).join(',')+', '+U.mins+' min'})`);
    await check('p3-steps: a bank statement read makes the cash answers sure', `${OS}
      for(const h of state.holdings) if(h.cls==='fd'||h.cls==='cash') h.src={how:'statement',at:Date.now()}; state.bankSeen={'2026-11':{n:40}};
      const U=osSure(); return JSON.stringify({ok:!U.items.some(x=>x.k==='bank')&&U.typed<6,why:'typed '+U.typed+', items '+U.items.map(x=>x.k).join(',')})`);
    await check('p3-steps: empty family: no steps, nothing to be sure of, the page asks for the family first; no marks on Home', `state=defaults(); tab='sugg'; sub.sugg='todo'; render();
      const O=osSteps(), U=osSure(), F=osFound(), page=document.querySelector('#main').innerText; tab='dash'; render();
      const ok=O.all.length===0&&U.items.length===0&&!F.facts.length&&!F.steps.length&&/Add your family and what you own first/.test(osPage())&&!document.querySelector('.os-hsure')&&!/NaN|undefined/.test(page);
      return JSON.stringify({ok,why:'steps '+O.all.length+', sure '+U.items.length})`);
    await check('p3-steps: pages: To do lists every step, Money box carries the how-sure marks, Home keeps the next-step card, Review adds the how-sure line and a way to Our steps', `${S}
      tab='sugg'; sub.sugg='todo'; render(); const rows=document.querySelectorAll('.os-r').length, t=document.querySelector('.os').innerText;
      sub.sugg='check'; render(); const bar=!!document.querySelector('.os-sbar'), mk=document.querySelectorAll('.os-mk').length;
      tab='dash'; render(); const hm=!!document.querySelector('.hm-next')&&!!document.querySelector('.os-hsure');
      state.review={on:false}; sub.sugg='review'; tab='sugg'; render(); const rv=!!document.querySelector('.os-rvadd')&&!!document.querySelector('.os-rvs')&&!document.querySelector('[data-j6in]');
      const ok=rows===12&&!/NaN|undefined|\\[object/.test(t)&&bar&&mk===6&&hm&&rv;
      return JSON.stringify({ok,why:'rows '+rows+', marks '+mk+', review '+rv})`);

    await check('p3-steps: review fixes: own step text is escaped; the review reads Our steps (Done stays, Not for us leaves); one reminder per date; the Regular fact shows once; Will grammar; FY from the rules table', `${S}
      state.sample=false; osS(true).own.push({k:'own:x',t:'Pay Ravi back: 5 < 10 & <i>later</i> <img src=x>',at:Date.now()}); tab='sugg'; sub.sugg='todo'; render();
      const r=document.querySelector('[data-osk="own:x"]'), esc1=!!r&&!r.querySelector('i,img')&&r.innerText.includes('5 < 10 & <i>later</i>');
      ${DIW0}
      const T=Date.now(); state.steps.items.med={st:'nfu',seen:'not',note:'Covered by the company group plan',at:T,hist:[{at:T,st:'nfu'}]}; state.steps.items.ef={st:'done',seen:'not',at:T,hist:[{at:T,st:'done'}]};
      const A=j6View(j6Last()), B=j6View(j6Live()), J=j6Judged(A,B,true), NL=j6NewList(A,B), N=NL.map(x=>x.k);
      sub.sugg='review'; render(); const t=document.querySelector('.j6').innerText;
      /* p4-e2e-check: the family's cover is Not for us, but Mother's own policy (medp) is still open, so the health item stays, named for her */ const mp=osSteps().all.some(x=>x.k==='medp'&&x.isOpen), jm=J.find(x=>x.k==='med'); const rv=(!jm||(mp&&jm.ans!=='done'))&&J.find(x=>x.k==='ef').ans==='done'&&(!N.includes('med')||!/for the family/.test(NL.find(x=>x.k==='med').t))&&!N.includes('ef')&&N.includes('own:x')&&/Covered by the company group plan/.test(t)&&!document.querySelector('[data-j6in]');
      document.querySelector('[data-j6="set"][data-k="own:quotes"][data-v="half"]').click(); const one=state.steps.items['own:quotes'].st==='half'&&!(j6Draft().ans||{})['own:quotes'];
      const R=shellReminders().filter(x=>/^steps:/.test(x.id)), dates=new Set(osSteps().all.filter(x=>x.isOpen&&isFinite(x.due)&&x.due>=Date.now()-864e5).map(x=>osIso(x.due))), rem=R.length>0&&R.length<=dates.size&&new Set(R.map(x=>x.due)).size===R.length;
      state.holdings.push({id:'treg',owner:state.members[0].id,cls:'eqmf',name:'Test fund - Regular Plan',value:40*LAKH,monthly:25000,fundPlan:'regular',since:'2019-04-01',invested:22*LAKH});
      const once=!cuFacts(mbSum()).some(x=>/Regular plan/.test(x.h));
      state.guide.willStatus=''; state.guide.wills={}; const w=mbCells().find(c=>c.k==='will'), gram=/Spouse and Mother have a will/.test(w.line); /* p4-e2e-family: every grown-up, lowercase will */
      const fy=osTaxTag()===('As of '+osFy(Date.parse(RULES.find(x=>x.key==='ltcg.limit').checked))+' · to check with a CA.');
      return JSON.stringify({ok:esc1&&rv&&one&&rem&&once&&gram&&fy,why:[esc1,rv,one,rem,once,gram,fy].join('/')+' · new '+N.join(',')})`);
    await check('p3-steps: a retired couple: the steps speak of the pension, not take-home pay; wills read “your wills” for more than two grown-ups', `${S}
      state.sample=false; const [a,b]=state.members; Object.assign(a,{birth:YEAR-67,retire:60,income:0,job:'retired'}); Object.assign(b,{birth:YEAR-63,retire:58,income:0,job:'retired'}); state.members=[a,b];
      state.incomes=[{id:'pn',owner:a.id,type:'pension',name:'Pension',amount:65000,freq:'m'},{id:'it',owner:'',type:'interest',name:'FD interest',amount:20000,freq:'m'}]; state.expenses=state.expenses.filter(e=>!e.owner); state.goals=[]; state.loans=[];
      state.holdings=state.holdings.filter(h=>!['epf','nps'].includes(h.cls)); for(const h of state.holdings) if(h.owner&&h.owner!==a.id&&h.owner!==b.id) h.owner=a.id;
      const O=osSteps(), F=osFound(), cf=O.all.find(x=>x.k==='cf'), txt=O.all.map(x=>x.t).join(' | ')+' | '+F.none.join(' | ');
      state=sample(); state.members.push({id:'sib',name:'Brother',rel:'sibling',birth:YEAR-38,retire:60,income:20*LAKH}); const w=osSteps().all.find(x=>x.k==='will');
      const ok=osRetired()===false&&!!cf&&/pension/.test(cf.t)&&!/take-home/.test(txt)&&/Write your wills/.test(w.t);
      return JSON.stringify({ok,why:(cf&&cf.t)+' · '+w.t})`);
  }
  /* p3-steps end */
  /* ---- p3-handoffs: H1-A briefs, H2-A the family pack, H3-B + L13-A the locked read-only copy ---- */
  await check('p3-handoffs: hoEvents: sample has "No Will noted · Child is 5" for a lawyer; empty family none; business and an old Will are noticed', `${S}
    const e=hoEvents(), will=e.find(x=>x.k==='will'); state=defaults(); const e0=hoEvents();
    state=sample(); const a=state.members[0], b=state.members[1]; b.job='business'; state.guide.wills={[a.id]:{st:'yes',kept:'Locker',yr:YEAR-8}}; const e2=hoEvents().map(x=>x.k).join(',');
    const ok=!!will&&will.who[0]==='lawyer'&&/No Will noted · Child is 5/.test(will.t)&&e0.length===0&&/biz:/.test(e2)&&/willOld:/.test(e2)&&/will/.test(e2);
    return JSON.stringify({ok,why:(will&&will.t)+' · edge: '+e2})`);
  await check('p3-handoffs: hoBrief: planner ₹86,840 a month to place, CA income and rules line, lawyer net worth ₹90 L; numbers only when ticked; never passwords', `${S}
    state.guide.access='Sealed envelope in the locker 114'; const t=k=>Object.fromEntries(hoBriefParts(k).map(x=>[x[0],!!x[3]]));
    const pl=hoBriefText(hoBrief('planner',t('planner'))), plN=hoBriefText(hoBrief('planner',{...t('planner'),nums:true,names:true,more:true})), ca=hoBriefText(hoBrief('ca',t('ca'))), lw=hoBriefText(hoBrief('lawyer',t('lawyer'))), all=pl+plN+ca+lw;
    const adv=(all.match(/adviser/gi)||[]).length, advOk=(all.match(/SEBI-registered investment adviser/g)||[]).length;
    const ok=/To place each month: ₹86,840/.test(pl)&&!/4321|9911/.test(pl)&&/ending 4321|ending 9911/.test(plN)&&/You: take-home pay\\s+₹24 L a year/.test(ca)&&/FY 2026-27 · to check with a CA/.test(ca)&&/Net worth\\s+₹90 L/.test(lw)&&/guardian for Child/.test(lw)
      &&!/Sealed envelope|locker 114/i.test(all)&&adv===advOk&&!/\\b(buy|sell|best|recommended)\\b/i.test(all);
    state=defaults(); let empty=''; try{empty=hoBriefText(hoBrief('ca',t('ca')))+hoBriefText(hoBrief('lawyer',{us:1,own:1,noms:1,q:1}))}catch(e){empty='threw '+e.message}
    return JSON.stringify({ok:ok&&!/threw|NaN|undefined/.test(empty),why:(pl.match(/To place each month[^\\n]*/)||[''])[0]+' · adviser '+adv+'/'+advOk})`);
  await check('p3-handoffs: hoFirstMonths: if You are not there ₹5 L at once, ₹3 L stopped, ₹12,750 a month short (other income counted); if Spouse is not there ₹8 L and ₹62,250 over; the accident rider is not counted as sure', `${S}
    const [a,b]=state.members, Y=hoFirstMonths(a.id), P=hoFirstMonths(b.id);
    const ok=Y.can===5e5&&Y.stopped===3e5&&Y.diff===-12750&&Y.claim[0].amt===1e7&&Y.claim.some(c=>c.acc)&&Y.claimSure===Y.claim.filter(c=>!c.acc).reduce((s,c)=>s+c.amt,0)&&P.can===8e5&&P.diff===62250&&!P.lifeOn;
    state=defaults(); const K=hoPack();
    return JSON.stringify({ok:ok&&K.months.length===0&&K.rows.length===0,why:'You: '+fmt(Y.can)+' / '+fmt(Y.stopped)+' / '+Y.diff+'; Spouse: '+fmt(P.can)+' / '+P.diff})`);
  await check('p3-handoffs: edge families: one earner shows the monthly gap with nothing coming in; a pension in the pensioner\'s name stops (family pension not assumed); a rider is no gap in Who to call', `${S}
    const sp=state.members.find(m=>m.rel==='spouse'), me=state.members[0]; sp.income=0; state.incomes=[];
    const F=hoFirstMonths(me.id), h1=hoMonthsHTML(F);
    state=sample(); const A=state.members.filter(m=>!isDep(m)); A.forEach(m=>{m.income=0}); state.incomes=[{id:uid(),owner:A[0].id,type:'pension',name:'Pension',amount:55000,freq:'m'}];
    const G=hoFirstMonths(A[0].id), G2=hoFirstMonths(A[1].id), h2=hoMonthsHTML(G);
    state=sample(); const calls=hoPack().calls.join(' ');
    const ok=F.pay===0&&F.diff===-F.must&&/Still coming in each month/.test(h1)&&/nothing/.test(h1)&&/short/.test(h1)
      &&G.stop.length===1&&G.stop[0].pension&&G.pay===0&&/smaller family pension/.test(h2)&&G2.pay===55000
      &&/Accident rider on term plan: claim it with the term plan/.test(calls)&&!/Accident rider[^.]*insurer is not written/.test(calls);
    return JSON.stringify({ok,why:'one earner '+F.diff+'; pension '+G.diff+' / '+G2.diff})`);
  await check('p3-handoffs: copy password: six suggested words pass, four do not; the CA brief carries account numbers only when ticked', `${S}
    const w=recWords(), four=w.slice(0,4).join(' '), six=w.slice(0,6).join(' ');
    const t=Object.fromEntries(hoBriefParts('ca').map(x=>[x[0],!!x[3]])), off=hoBriefText(hoBrief('ca',t)), on=hoBriefText(hoBrief('ca',{...t,nums:true}));
    const ok=hoPwScore(four)<3&&hoPwScore(six)>=3&&hoPwScore('Ab3!long-pass-phrase-here')>=3&&!/ending 4321/.test(off)&&/Not included: account numbers/.test(off)&&/ending 4321/.test(on)&&!/Not included: account numbers/.test(on);
    return JSON.stringify({ok,why:'four '+hoPwScore(four)+', six '+hoPwScore(six)})`);
  await check('p3-handoffs: Family › If one of us is not there: the pack page, gaps, refresh stamps a date, a six-month reminder with no amount', `${S}
    tab='guide'; sub.guide='pack'; render(); const page=document.querySelector('#main').innerText, pill=[...document.querySelectorAll('#main button,#main a')].some(x=>/If one of us is not there/.test(x.textContent));
    const K=hoPack(); document.querySelector('[data-ho=refresh]').click(); const dlg=document.querySelector('#hoDlg[open]'); document.querySelector('[data-ho=stamp]').click();
    const r=shellReminders().find(x=>/^ho-pack:/.test(x.id)), still=sub.guide==='pack'&&tab==='guide';
    const ok=/Where everything is/.test(page)&&/Money for the first months/.test(page)&&/How to claim each kind of money/.test(page)&&/part 3 of 3/.test(page)&&pill&&!!dlg&&state.hoPack.at>0&&!!r&&!/₹|\\d+\\s*(L|Cr)\\b/.test(r.title+r.body)&&r.go==='guide.pack'&&still&&K.gaps>0;
    return JSON.stringify({ok,why:K.rows.length+' items, '+K.gaps+' gaps; reminder '+(r&&new Date(r.due).toDateString())})`);
  await check('p3-handoffs: nominees: up to four with shares that must add to 100%; the old single name reads as 100%', `${S}
    const fd=state.holdings.find(h=>h.name==='Fixed deposits'), pf=state.holdings.find(h=>h.name==='Employer PF'); const old=hoNomTxt(pf);
    hoNomOpen('holdings',fd.id); hoUI.rows=[{n:'Spouse (wife)',share:50},{n:'Mother',share:25},{n:'Child (son)',share:20}]; hoNomSave(); const refused=!fd.noms;
    hoUI.rows[2].share=25; hoUI.rows[2].hold='Spouse'; hoNomSave(); const N=hoNoms(fd);
    const ok=old==='Spouse 100%'&&refused&&N.list.length===3&&N.list.reduce((s,x)=>s+x.share,0)===100&&N.list[2].hold==='Spouse'&&/Mother 25%/.test(fd.nominee)&&fd.nomStatus==='named'&&!document.querySelector('#hoDlg[open]');
    return JSON.stringify({ok,why:old+' · '+fd.nominee})`);
  await check('p3-handoffs: the full copy (CA preset) has no Family file and no numbers; the Spouse preset has them; never the passwords line', `${S}
    state.guide.access='Sealed envelope in the locker 114'; const ca=hoFull({who:'ca',ticks:hoPreset('ca','full')}), sp=hoFull({who:'spouse',ticks:hoPreset('spouse','full')});
    const ok=/Investments/.test(ca.body)&&!/Family file/.test(ca.body)&&!/4321|9911/.test(ca.body)&&/Family file/.test(sp.body)&&/ending 4321/.test(sp.body)&&!/Sealed envelope|locker 114/i.test(ca.body+sp.body)&&/not locked/.test(sp.body)&&!/<script/i.test(ca.body+sp.body);
    return JSON.stringify({ok,why:'CA parts: '+ca.parts.join(', ')})`);
  await check('p3-handoffs: the phone page: money-box order, ₹94,250 free, the fall rule; no account, folio or policy numbers', `${S}
    const p=hoPhone({who:'spouse',ticks:{...hoPreset('spouse','phone'),items:1,lines:1}}), t=p.body, i=k=>t.indexOf(k);
    const ok=p.parts.slice(0,6).join('|')==='Net worth|Next step|This month’s money|Still missing · in order|Goals and retirement|If shares fall 30%'&&/₹94,250/.test(t)&&/₹90\\sL/.test(t)&&/wait 30 days and both agree/.test(t)&&!/4321|9911|Folio numbers/i.test(t)&&i('Emergency')<i('Health cover');
    state=defaults(); let e=''; try{e=hoPhone({who:'other',ticks:hoPreset('other','phone')}).body}catch(x){e='threw '+x.message}
    return JSON.stringify({ok:ok&&!/threw|NaN|undefined/.test(e),why:p.parts.join(' | ')})`);
  /* the locked file: made in the page with the password, then opened as a reader would, in a separate window with no Roots */
  {
    const made = JSON.parse(await js(`state=sample(); const inner=hoPhone({who:'spouse',ticks:hoPreset('spouse','phone')}), html=await hoLock(inner,'lotus garden river mango',{who:'Spouse',kind:'phone',from:'You'});
      const outside=html.replace(/<script type="application\\/json" id="rootsBox">[\\s\\S]*?<\\/script>/,''); return JSON.stringify({html,leak:/₹|94,250|90 L/.test(outside),pw:html.includes('lotus')||JSON.stringify(state).includes('lotus garden')})`));
    const f = path.join(tmp, 'made-up read-only copy.html'); fs.writeFileSync(f, made.html, { mode: 0o600 });
    const rw = new BrowserWindow({ show: false, width: 420, height: 860, webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false } });
    await rw.loadFile(f); const rj = c => rw.webContents.executeJavaScript(c, true);
    const tryPw = async p => { await rj(`document.getElementById('lkPw').value=${JSON.stringify(p)};document.getElementById('lkForm').requestSubmit();1`); for (let i = 0; i < 60; i++) { await sleep(150); const s = await rj(`document.getElementById('rootsDoc')?'open':(document.getElementById('lkMsg')||{}).textContent||''`); if (s === 'open' || /did not work/.test(s)) return s } return 'timeout' };
    const lockTxt = await rj(`document.body.innerText`), wrong = await tryPw('lotus garden river melon'), right = await tryPw('lotus garden river mango');
    const shown = await rj(`document.getElementById('rootsDoc')?document.getElementById('rootsDoc').innerText:''`);
    await rj(`document.getElementById('lkClose').click();1`); const relocked = await rj(`!document.getElementById('rootsDoc')&&!!document.getElementById('lkForm')&&!/94,250/.test(document.body.innerText)`);
    rw.destroy();
    n++; const ok = !made.leak && !made.pw && /did not work/.test(wrong) && right === 'open' && /₹94,250/.test(shown) && /net worth/i.test(shown) && relocked && /Whoever has this file and the password can read it/.test(lockTxt) && !/₹/.test(lockTxt);
    if (!ok) fails++;
    console.log(`${ok ? 'PASS' : 'FAIL'} p3-handoffs: the locked copy opens offline with the password, not with a wrong one, locks again, and shows no amount before it is opened · wrong: ${wrong.slice(0, 50)}; right: ${right}; leak ${made.leak}${ok ? '' : ' · ' + JSON.stringify([made.pw, /₹94,250/.test(shown), /net worth/i.test(shown), relocked, /Whoever has this file/.test(lockTxt), /₹/.test(lockTxt), shown.slice(0, 200)])}`);
  }
  await check('p3-handoffs: where it joins: Your plan card, Settings › Backup & sharing button, Export menu item, the sheet makes a copy only with matching, long passwords', `${S}
    tab='needs'; sub.needs='plan'; render(); const card=!!document.querySelector('#hoHelp [data-ho=brief][data-k=lawyer]');
    stOpen('backup'); const set=!!document.querySelector('#setp [data-ho=sheet]'); stClose&&stClose(); expSet(true); const exp=!!document.querySelector('.exp-menu [data-ho=sheet]'); expSet(false);
    hoCopyOpen('ca'); const d=document.getElementById('hoDlg'), n0=(state.hoCopies||[]).length; d.querySelector('#hoPw1').value='short'; d.querySelector('#hoPw2').value='short'; await hoMake(false); const weak=(state.hoCopies||[]).length===n0&&d.open;
    d.querySelector('#hoPw1').value='lotus garden river mango'; d.querySelector('#hoPw2').value='lotus garden river melon'; await hoMake(false); const diff=(state.hoCopies||[]).length===n0&&d.open;
    d.querySelector('#hoPw1').value='lotus garden river mango'; d.querySelector('#hoPw2').value='lotus garden river mango'; await hoMake(false); const four=(state.hoCopies||[]).length===n0&&d.open; d.close();
    return JSON.stringify({ok:card&&set&&exp&&weak&&diff&&four,why:[card,set,exp,weak,diff,four].join('/')})`);
  /* ---- p3-handoffs end ---- */

  /* p3-scen */
  /* ---- p3-scen (Wave 3): D1 plans side by side, D2 five stress tests, L1 past Indian markets from a file the family drops.
     Figures on the sample family as built (Dec 2026); the past-years file is desktop/fixtures/past-years-madeup.csv (made up). ---- */
  {
    const CSV = JSON.stringify(fs.readFileSync(path.join(__dirname, 'fixtures', 'past-years-madeup.csv'), 'utf8'));
    await check('p3-scen: scBase replays the plan after the last salary exactly, and leaves the real figures alone', `${S}
      const before=JSON.stringify(state), B=scBase(), r=scRun(B), off=r.path.map((v,k)=>Math.abs(v-B.V[k])/Math.max(1,B.V[k])).reduce((a,b)=>Math.max(a,b),0);
      const ok=B.yr0===2053&&off<1e-9&&r.out===null&&Math.abs(B.N[0]-needs().corpus)/needs().corpus<1e-6&&JSON.stringify(state)===before;
      return JSON.stringify({ok,why:'from '+B.yr0+', '+B.K+' years, largest gap '+off.toExponential(1)+', still needed '+fmt(B.N[0])})`);
    await check('p3-scen: scFigures gives Today, Both stop at 55 and a 2-year break as on the D1 mock', `${S}
      const before=JSON.stringify(state), [a,b]=state.members, T=scFigures({}), F=scFigures({members:{[a.id]:{retire:55},[b.id]:{retire:55}}}), G=scFigures({gaps:[{who:b.id,from:(YEAR+1)+'-01',months:24,pay:0}]});
      /* p4-engine: likely and aim are needs()' one answer, and the market test runs that same path (adj): today likely ₹5.51 Cr →
         ₹5.2 Cr and aim ₹2.43 Cr → ₹2.88 Cr in today's prices (employer PF, PF tax, the NPS money that buys a pension; less the NPS
         pension, plus medical costs), 284 → 254 of 300; both at 55: 222 → 171, likely ₹3.92 Cr → ₹3.7 Cr; a 2-year break 279 → 247 */
      /* p4-e2e-flow: the NPS pension pays from the first year after work stops: aim ₹2.88 Cr → ₹2.87 Cr, 254 → 256, a 2-year break 247 → 248 */
      /* p4-e2e-forms: goals before work stops are not paid from PF and NPS: likely ₹5.2 Cr → ₹5.15 Cr, 256 → 262; both at 55 ₹3.7 Cr → ₹3.68 Cr; a 2-year break 248 → 257 */
      const ok=T.lasted===262&&Math.round(T.likelyT/1e5)===515&&Math.round(T.aimT/1e5)===287&&T.lastYr===2053&&!T.outYr&&F.lastYr===2048&&F.lasted===171&&Math.round(F.likelyT/1e5)===368&&Math.round(G.gap.short)===Math.round(G.gap.took/24)&&G.gap.took>1.9e5&&G.gap.took<2.1e5&&/* p4-e2e-plan: the short a month is the engine's own draw over the break (₹1.95 L ÷ 24), not the mock's ₹10,750 */Math.round(G.gap.catchUp)===92621&&G.lasted===257&&JSON.stringify(state)===before;
      return JSON.stringify({ok,why:'today '+fmt(T.likelyT)+' vs '+fmt(T.aimT)+', '+T.lasted+'; both 55: '+F.lastYr+', '+F.lasted+'; break short '+fmt(G.gap.short)+', catch-up '+fmt(G.gap.catchUp)})`);
    await check('p3-scen: scStress gives the five tests their words on the sample family', `${S} ${sane}
      const before=JSON.stringify(state), X=scStress(), v=k=>X.tests.find(t=>t.k===k).v, ks=X.tests.map(t=>t.k).join(',');
      /* p4-engine: with medical costs after work stops in the path, the death test's money now runs out in the last year (2081, at
         90: 'short' → 'breaks') and with ten years earning 0% after work stops the money now runs out before 90 ('holds' → 'breaks') */
      const ok=ks==='salary,dies,accident,decade,prices'&&v('salary')==='holds'&&v('dies')==='breaks'&&v('accident')==='breaks'&&v('decade')==='breaks'&&v('prices')==='breaks'&&X.tests.every(t=>t.lines&&t.prot&&t.step)&&!walk(X.tests.map(t=>t.yy))&&JSON.stringify(state)===before;
      return JSON.stringify({ok,why:X.tests.map(t=>t.k+' '+t.v).join(', ')})`);
    await check('p3-scen: scPastParse reads the made-up file and refuses broken ones in plain words', `${S}
      const g=scPastParse(${CSV},'past-years-madeup.csv'), f=s=>scPastParse(s,'x.csv');
      const e1=f('year,shares\\n2000,1'), e2=f('year,shares,gold,prices\\n2000,1,2,3\\n2002,1,2,3'), e3=f('year,shares,gold,prices\\n'+[...Array(5)].map((_,i)=>(2000+i)+',1,2,3').join('\\n')), e4=f('');
      const fr=f('year,shares,gold,prices\\n'+[...Array(12)].map((_,i)=>(2000+i)+',0.1,0.02,0.04').join('\\n'));
      const ok=g.ok&&g.from===2000&&g.to===2025&&g.rows.length===26&&g.rows.find(r=>r[0]===2008)[1]===-51&&!e1.ok&&/Not found: gold, prices/.test(e1.why)&&!e2.ok&&/No row for 2001/.test(e2.why)&&!e3.ok&&!e4.ok&&fr.ok&&fr.rows[0][1]===10;
      return JSON.stringify({ok,why:'file '+g.from+'–'+g.to+'; '+[e1,e2,e3,e4].map(e=>e.why.split('.')[0]).join(' | ')})`);
    await check('p3-scen: scPast on the made-up file: 17 of 17 starts hold, 2008 is the hardest, at 30% shares', `${S}
      const g=scPastParse(${CSV},'past-years-madeup.csv'); state.pastYears={name:g.name,at:'2026-12-19',rows:g.rows}; const before=JSON.stringify(state);
      const X=scPast({}), Y=scPast({members:{[state.members[0].id]:{retire:55},[state.members[1].id]:{retire:55}}},{lite:true});
      const ok=X.starts.length===17&&X.held===17&&X.verdict==='holds'&&X.hardest.y===2008&&Math.round(X.e*100)===30&&Math.round(X.hardest.run.low/X.B.d(X.hardest.run.lowK)/1e5)===433&&/* p4-e2e-forms: 437 → 433, as held 77% → 73% *//* p4-e2e-flow: 436 → 437 (the NPS pension from the first year after work stops) */ /* p4-engine: 464 → 436 (₹ L, today's prices): the replay starts from needs()' likely and takes medical costs less the NPS pension each year */X.alt&&Math.round(X.alt.e*100)===73&&Y.held===17&&Y.hardest.y===2008&&JSON.stringify(state)===before;
      return JSON.stringify({ok,why:X.held+' of '+X.starts.length+', hardest '+X.hardest.y+', shares '+Math.round(X.e*100)+'% (as held: '+Math.round(X.alt.e*100)+'%), low '+Math.round(X.hardest.run.low/X.B.d(X.hardest.run.lowK)/1e5)+', Y '+Y.held+' '+Y.hardest.y})`);
    await check('p3-scen: an empty family gets no figures, a clear empty page, and no file is read', `
      state=defaults(); state.sample=false; tab='needs'; sub.needs='plans'; render(); const p=document.querySelector('#main').innerText; sub.needs='stress'; render(); const q=document.querySelector('#main').innerText;
      const ok=scFigures({})===null&&scStress()===null&&scPast({})===null&&scPastFile()===null&&/Plans side by side/.test(p)&&/Add your family/.test(p)&&/What if something goes wrong/.test(q)&&!/NaN|undefined|Infinity/.test(p+q);
      return JSON.stringify({ok,why:'plans and stress pages show the empty card'})`);
    await check('p3-scen: edge case: a retired couple (no salary left) and one earner with long names render without NaN', `${S}
      const [a,b]=state.members; a.birth=YEAR-66; b.birth=YEAR-63; a.retire=60; b.retire=60; a.name='Venkata Subrahmanyam Ramachandran';
      const g=scPastParse(${CSV},'f.csv'); state.pastYears={name:g.name,at:'2026-12-19',rows:g.rows};
      const T=scFigures({}), X=scStress(); tab='needs'; let t=''; for(const v of ['plans','stress']){sub.needs=v; scSeg='tests'; render(); t+=document.querySelector('#main').innerText; scSeg='past'; render(); t+=document.querySelector('#main').innerText}
      scSeg='tests';
      const ok=!!T&&!!X&&X.tests.length>=3&&!/NaN|undefined|Infinity|\\[object/.test(t)&&t.includes('Venkata')&&!/Venkata Subrahmanyam Ramachandran (dies|cannot|is \\d)/.test(t); /* p4-e2e-plan: first names */
      return JSON.stringify({ok,why:'last salary '+T.lastYr+', '+T.lasted+' of 300; tests '+X.tests.map(t=>t.k+' '+t.v).join(', ')})`);
    await check('p3-scen: the subnav keeps Plans and Stress tests; Today and three example plans are listed, and Today cannot be deleted', `${S}
      tab='needs'; sub.needs='plans'; shRoute&&shRoute(); render(); const kept=sub.needs==='plans'; const L=scList(); const t=L.find(s=>s.today);
      const html=document.querySelector('#main').innerHTML, sub2=[...document.querySelectorAll('.subnav [data-sub], [data-sub]')].map(e=>e.dataset.sub).join(',');
      const ok=kept&&!!t&&L.length===4&&/sc-chip/.test(html)&&/data-act="scShow"/.test(html)&&!html.includes('data-act="scDel" data-id="'+t.id+'"')&&/plans/.test(sub2)&&/stress/.test(sub2);
      return JSON.stringify({ok,why:L.length+' plans: '+L.map(s=>s.name).join(', ')})`);
    await check('p3-scen: review fixes: examples seed once, names are escaped once, cover never beats Today, steps fit the family', `${S}
      tab='needs'; sub.needs='plans'; render(); const L=scList(); for(const s of L.filter(s=>!s.today)) L.splice(L.indexOf(s),1); render(); const once=scList().length===1;
      const a=state.members[0]; a.name="D'Souza & Iyer <x>"; scNewS={step:'stop',patch:{},what:[],auto:[],err:''}; render(); document.querySelectorAll('.sc-new [data-scf=age]').forEach(e=>e.value='55'); scAddStep(); render();
      const plain=scNewS.what[0].includes("D'Souza & Iyer <x>")&&!/&amp;|&#39;|&lt;/.test(document.querySelector('#main').innerText); scNewS=null;
      state=sample(); const X=scStress(), d=X.tests.find(t=>t.k==='dies'), cov=[...d.lines.join(' ').matchAll(/of cover: (?:<b>)?(\\d+)/g)].map(m=>+m[1]); /* p4-e2e3-plan: the full-cover count is now bold, "<b>N of 300</b>" */
      const capped=cov.length===2&&cov.every(v=>v<=X.MC.lasted);
      const s=sample(); s.members[1].income=0; s.members[1].job='home'; s.holdings.forEach(h=>{if(h.owner===s.members[1].id&&h.monthly) h.monthly=0}); s.expenses.forEach(e=>{if(e.kind==='lifestyle') e.amount=15000}); state=s;
      const Y=scStress(), st=Y.tests.find(t=>t.k==='salary').step, m=st.match(/Put ₹([\\d,]+) a month/), afford=!m||+m[1].replace(/,/g,'')<=Math.max(0,leftOver().idle)+1;
      const ok=once&&plain&&capped&&afford;
      return JSON.stringify({ok,why:'seed once '+once+', plain names '+plain+', with cover '+cov.join('/')+' vs today '+X.MC.lasted+', salary step: '+st.slice(0,60)})`);
  }
  /* ---- p3-scen end ---- */

  /* p3-loan: D3-A pay early or invest (prepayPlan), L12-A credit scores (creditScores, creditRate, creditNewLoan) */
  {
    await check('p3-loan: prepayPlan on the sample, month by month: ₹10,000 extra ends the loan in 103 months, not 141, saving ₹6.91 L; invest ₹26.0 L (₹24.7 L after tax) against ₹24.3 L; a tie; break-even 9.7%; Sep, not Sept', `${S}${sane}
      const p=prepayPlan({extra:10000,regime:'new'}), L=v=>Math.round(v/1e4)/10;
      const ok=p.base.n===141&&p.pre.n===103&&Math.abs(p.pre.saved-691475)<50&&Math.abs(p.base.interest-2332424)<50&&L(p.inv.worth)===26&&L(p.inv.after)===24.7&&L(p.pre.worth)===24.6&&L(p.pre.after)===24.3&&L(p.inv.poor)===19.7&&L(p.inv.good)===27.7
        &&Math.round(p.diff/1000)===37&&Math.round(p.diffPoor/1e4)===-34&&p.be===9.7&&p.verdict==='tie'&&p.g===10&&p.inv.short>0&&p.base.end==='Sep 2038'&&!walk(p)&&!state.prepay;
      return JSON.stringify({ok,why:p.base.end+' → '+p.pre.end+', saved '+fmt(p.pre.saved)+', invest '+fmt(p.inv.after)+' vs '+fmt(p.pre.after)+', '+p.verdict+', break-even '+p.be+'%'})`);
    await check('p3-loan: old regime gives up about ₹2.16 L of relief (two payers at 30% + cess), so the sure saving is about ₹4.76 L and investing is likely ahead; the relief is kept apart from the after-tax fund', `${S}
      const p=prepayPlan({extra:10000,regime:'old'});
      const ok=p.regime==='old'&&Math.abs(p.relief.lost-215740)<500&&p.relief.who.length===2&&p.relief.who.every(w=>w.rate===30)&&Math.abs(p.pre.sure-475735)<500&&p.verdict==='invest'&&p.be<9.7&&p.inv.after<p.inv.worth&&Math.abs(p.inv.total-p.inv.after-p.relief.lost)<1;
      return JSON.stringify({ok,why:'relief '+fmt(p.relief.lost)+', sure '+fmt(p.pre.sure)+', '+p.verdict+', break-even '+p.be+'%'})`);
    await check('p3-loan: prepayPlan edge cases: no loans, no extra, a costly loan, a loan whose EMI never ends it', `${S}${sane}
      const e=(()=>{state=hydrate(defaults()); return prepayPlan()})();
      state=sample(); const z=prepayPlan({extra:0});
      state.loans=[{id:'x',owner:state.members[0].id,type:'personal',name:'Personal loan',balance:5e5,rate:16,emi:15000},{id:'y',owner:'',type:'other',name:'Never ends',balance:5e5,rate:12,emi:4000}];
      const c=prepayPlan({extra:5000}), only=plLoans().map(l=>l.id).join();
      state.loans=[{id:'p',owner:state.members[0].id,type:'personal',name:'Personal loan',balance:5e5,rate:15,emi:17000}];
      const q=prepayPlan({extra:10000}), q0=prepayPlan({extra:10000,growth:16.5});
      const ok=e&&e.none&&z.verdict==='none'&&z.pre.saved===0&&c.l.id==='x'&&c.verdict==='prepay'&&c.diff<0&&only==='x'&&!c.home&&c.regime==='new'&&!walk(c)
        &&q.verdict==='prepay'&&q.costly&&q.be>15&&q.be<16.5&&Math.round(q.pre.after/1e4)===45&&Math.round(q.inv.total/1e4)===43&&q0.verdict!=='prepay';
      return JSON.stringify({ok,why:'empty '+!!(e&&e.none)+', zero '+z.verdict+', costly '+c.verdict+' by '+fmt(-c.diff)+', loans '+only+'; 15% personal: '+fmt(q.pre.after)+' vs '+fmt(q.inv.total)+', break-even '+q.be+'%'})`);
    await check('p3-loan: creditRate at a quoted 8.25%: Jun 2038, 3 months sooner, ₹1.29 L less interest (p4-agree: exact last EMI); creditNewLoan: ₹10 L of the car, ₹30,000 a point, EMIs 14% → 20%', `${S}${sane}
      const r=creditRate(state.loans[0],8.25), n=creditNewLoan(), none=creditRate(state.loans[0],0);
      state.goals=state.goals.filter(g=>!/car|bike/i.test(g.name||'')&&g.kind!=='car'); const n2=creditNewLoan();
      const ok=r.at.n===138&&r.sooner===3&&Math.round(r.less)===129247&&Math.round(r.at.interest)===2203177&&n.g.name==='Car upgrade'&&n.amt===1e6&&n.per===30000&&n.sip===27826&&Math.round(n.now*100)===14&&Math.round(n.then*100)===20&&none===null&&!walk(r)&&!walk(n)
        &&n2.g===null&&n2.amt===0&&n2.now===null&&n2.then===null;
      return JSON.stringify({ok,why:r.at.end+', '+fmt(r.less)+' less; car '+fmt(n.amt)+', '+fmt(n.per)+' a point, EMIs '+pct(n.now)+' → '+pct(n.then)})`);
    await check('p3-loan: creditScores: none typed on the sample; typed 782 and 761 are Good with the loans matching; a fall of 49 shows; a report over 200 days old is Old; bad entries are ignored', `${S}
      const a=state.members[0].id, b=state.members[1].id, n0=creditScores();
      state.credit=[{id:'1',who:a,score:782,d:'2026-10-12',src:'free',loans:1},{id:'2',who:b,score:761,d:'2026-10-12',src:'free',loans:1},{id:'3',who:'gone',score:700,d:'2026-10-12'},{id:'4',who:a,score:1200,d:'2026-10-12'},{id:'5',who:b,score:'x',d:'nope'}];
      const c1=creditScores(); state.credit.push({id:'6',who:b,score:712,d:'2026-12-10',src:'app',loans:2}); const c2=creditScores(), sp=c2.people.find(p=>p.m.id===b);
      state.credit=[{id:'7',who:a,score:690,d:'2025-01-02',src:'free'}]; const c3=creditScores();
      const ok=n0.typed===0&&n0.status.t==='Not typed'&&n0.people.length===2&&c1.typed===2&&c1.status.t==='Good'&&c1.line==='782 and 761 · report of 12 Oct'&&c1.people.every(p=>p.match===true)
        &&sp.fall===49&&sp.band.t==='Fair'&&sp.match===false&&c2.falls.length===1&&c2.status.t==='Fair'&&c3.people[0].old&&c3.status.t==='Old'&&c3.people[0].band.t==='Low';
      state=sample(); const o=state.members[0], q={id:'q3',name:'Third earner',rel:'other',birth:1990,income:900000}; state.members.push(q);
      state.credit=[{id:'a',who:o.id,score:782,d:'2026-12-10',src:'free'},{id:'b',who:state.members[1].id,score:790,d:'2026-12-10',src:'free'},{id:'c',who:q.id,score:800,d:'2026-12-10',src:'free'}];
      const c4=creditScores(); state.credit[1].d='2025-11-02'; const c5=creditScores(); tab='data'; sub.data='loans'; state.credit[1].d='2026-12-10'; render(); const t4=document.querySelector('#main').textContent;
      const ok2=c4.typed===3&&c4.line==='782, 790 and 800 · report of 10 Dec'&&c5.line==='782 (10 Dec), 790 (2 Nov 2025, old) and 800 (10 Dec)'&&c5.status.t==='Good'&&c5.low.score===782&&/All 3 of you are at 750 or above/.test(t4)&&!/Both of you/.test(t4)&&/your 782 is the lower one/.test(t4)&&!/You’s/.test(t4)
        &&crPoss({name:'Priya'})==='Priya’s'&&!/e\.g\. \d/.test(document.querySelector('[data-cr="quote"]').outerHTML);
      return JSON.stringify({ok:ok&&ok2,why:c1.line+'; fall '+sp.fall+'; old '+c3.people[0].fresh.days+' days; three: '+c4.line+'; mixed: '+c5.line})`);
    await check('p3-loan: screens: Loans has two sub-tabs and the credit fold, Pay early or invest shows the money box and the answer, the form saves a score, the review asks for one; no liquidity card on the comparison', `${S}
      tab='data'; sub.data='loans'; render(); const t1=document.querySelector('#main').innerText, pills=[...document.querySelectorAll('.pg-h .subnav button')].map(b=>b.textContent.trim()).join('|');
      tab='data'; sub.data='prepay'; render(); const t2=document.querySelector('#main').innerText, sub2=sub.data;
      tab='data'; sub.data='loans'; crEdit={who:state.members[1].id,fresh:true}; render();
      document.querySelector('[data-cr="score"]').value='761'; document.querySelector('[data-cr="d"]').value='2026-10-12'; document.querySelector('[data-cr="loans"]').value='1';
      document.querySelector('[data-act="crSave"]').click(); const saved=(state.credit||[]).length===1&&state.credit[0].score===761&&state.credit[0].who===state.members[1].id&&!crEdit;
      tab='sugg'; sub.sugg='review'; render(); const t3=document.querySelector('#main').innerText;
      const ok=pills==='Your loans|Pay early or invest'&&/Your credit scores/.test(t1)&&/pay early or invest\\?/i.test(t1)&&sub2==='prepay'&&/First, the money box/.test(t2)&&/close to a tie/.test(t2)&&/as of FY 2026-27/i.test(t2)&&/to check with a CA/.test(t2)
        &&!/Money you can use quickly/.test(t2)&&!/NaN|undefined|Infinity/.test(t1+t2)&&saved&&/Credit scores: 761 typed from the report of 12 Oct 2026/.test(t3)&&!/\\b(buy|sell|best|recommended)\\b/i.test(t2);
      return JSON.stringify({ok,why:pills+'; saved '+saved})`);
  }
  /* p3-loan end */

  /* p3-mix */
  /* ---- p3-mix (Wave 3, A1-A, A2-A, A3-A, L10-A): Our mix bands and this month's money, does each holding fit its goal, spread,
     Our money rules with the exit worksheet and index-fund tests, Able and Willing. Made-up families: desktop/fixtures/mix-madeup.js ---- */
  { const FX = require('./fixtures/mix-madeup.js');
    const BAD = `const junk=t=>/NaN|undefined|Infinity|\\[object/.test(t), words=t=>/\\b(buy|sell|selling|sold|best|recommended)\\b/i.test(t);`;
    await check('p3-mix: mixBands() on the sample: five pots, ±5 bands, retirement 61–71% with 65% inside, nothing outside', `${S}
      const B=mixBands(), r=B.pots.find(x=>x.k==='ret'), ef=B.pots.find(x=>x.k==='ef'), pc=v=>Math.round(v*100);
      const ok=B.band===5&&B.pots.length===5&&pc(r.right)===66&&pc(r.lo)===61&&pc(r.hi)===71&&pc(r.now)===65&&r.w==='in'&&ef.w==='in'&&pc(ef.hi)===5&&B.out.length===0&&B.pots.filter(x=>x.w==='none').length===3;
      return JSON.stringify({ok,why:B.pots.map(x=>x.name+' '+pc(x.lo)+'–'+pc(x.hi)+' '+x.w).join(', ')})`);
    await check('p3-mix: mixMonth() splits this month’s free money pot by pot: emergency ₹35,000 safe, each goal at its right share, and adds up', `${S}
      const M=mixMonth(), Y=ypLines(), give=Y.L.filter(x=>x.k==='ef'||x.k==='goal').reduce((t,x)=>t+(x.give||0),0), car=state.goals.find(g=>g.name==='Car upgrade'), c=M.by['g:'+car.id];
      const ok=M.has&&Math.round(M.by.ef.safe)===35000&&Math.abs(M.safe+M.eq-M.total)<2&&Math.abs(M.total-give)<2&&c&&Math.round(c.give)===27826&&Math.round(c.eq)===5565&&Math.round(M.safe)===57261&&Math.round(M.eq)===29579;
      return JSON.stringify({ok,why:'safe '+fmt(M.safe)+', shares '+fmt(M.eq)+', of '+fmt(M.total)+' · '+mixMonthLine(mixBands()).slice(0,120)})`);
    await check('p3-mix: mixMoveTax(): oldest units first, as Gains counts them (p4-e2e-invest): about ₹2.83 L moves inside the ₹1.25 L room, the same as the Gains step; tax per ₹1 L moved past the room includes cess', `${S}
      const T=mixMoveTax(), ix=T.rows.find(r=>r.h.name==='Index fund SIPs'), E=mrExit(ix.h), fr=T.free.find(f=>f.h===ix.h), st=txStep().people.find(r=>r.items.some(i=>i.h===ix.h)), it=st&&st.items.find(i=>i.h===ix.h);
      const ok=T.room===rule('ltcg.limit')&&T.rate===rule('ltcg.rate')&&Math.round(ix.gain)===5e5&&Math.abs(ix.frac-E.ltG/E.ltW)<1e-9&&Math.round(ix.per1L)===Math.round(ix.frac*LAKH*T.rate/100*(1+txCessPc()/100))&&fr&&it&&Math.abs(fr.amt-it.out)<2&&Math.round(fr.amt/1000)===283&&fr.amt<=E.ltW;
      return JSON.stringify({ok,why:T.rows.map(r=>r.h.name+' '+fmt(r.per1L)+' per ₹1 L').join(', ')+'; free '+(fr&&fmt(fr.amt))})`);
    await check('p3-mix: one fall figure everywhere: wlFallAt() is 30% of today’s shares (Our money rules part 3, the bullet under it, the Family card) on the sample and two made-up families', `${BAD}
      const out=[]; for(const f of [()=>{state=sample()},()=>{${FX.single}},()=>{${FX.retired}}]){f(); const R=mrRules(), w=wlFallAt(), line=wlRuleLine();
        tab='guide'; sub.guide='people'; render(); const c=(document.getElementById('wlCard')||{}).innerText||'';
        out.push({ok:w===R.fall.loss&&Math.abs(w-R.fall.eq*.3)<1&&c.includes(fmt(w))&&(!line||line.includes(fmt(w))),w:fmt(w),eq:fmt(R.fall.eq)})}
      return JSON.stringify({ok:out.every(o=>o.ok),why:out.map(o=>o.w+' of '+o.eq+(o.ok?'':' MISMATCH')).join(', ')})`);
    await check('p3-mix: the exit worksheet’s 12-month column counts the units that turn long-term: sample index fund, long-term tax on all ₹5 L of gain', `${S}
      const h=state.holdings.find(x=>x.name==='Index fund SIPs'), E=mrExit(h,{}), want=Math.max(0,E.ltG+E.stG-E.room)*E.lr/100*(1+txCessPc()/100);
      const ok=Math.abs(E.lt12Tax-want)<1&&E.lt12Tax>E.ltTax&&Math.abs(E.wait12-E.lt12Tax)<1&&E.whose==='your';
      return JSON.stringify({ok,why:'now '+fmt(E.ltTax)+', in 12 months '+fmt(E.lt12Tax)+' ('+E.whose+')'})`);
    await check('p3-mix: mixMoveStep(): a pot new money cannot fix gets a move step with the tax as a fact (single family’s car: ₹2.4 L of a mid-cap fund); nothing on the sample; the This month line names pots outside their band even with no free money', `${S}
      const B0=mixBands(), none=B0.pots.every(x=>mixMoveStep(x)===null); ${FX.single}; const B=mixBands(), car=B.pots.find(x=>x.k==='goal'&&x.name==='Car upgrade'), S2=mixMoveStep(car), line=mixMonthLine(B);
      const ok=none&&car.w==='above'&&S2&&!S2.fix&&S2.dir==='out'&&Math.abs(S2.amt-(car.p.eq-car.p.rightAmt))<1&&S2.tax>=0&&/to safe money/.test(mxNextTxt(car))&&/outside their band/.test(line)&&line.includes('Car upgrade 2030')&&B.month.total===0;
      return JSON.stringify({ok,why:'car move '+fmt(S2&&S2.amt)+', tax '+fmt(S2&&S2.tax)+' · '+line.slice(0,140)})`);
    await check('p3-mix: mixFit(): the sample keeps nothing for a goal (all fit); a made-up family with a mid-cap fund for a car in 4 years and an FD for education in 13 years gets two misfits', `${S}
      const F0=mixFit(); ${FX.single}; const F=mixFit(), bad=F.bad, mid=bad.find(r=>/Mid cap/.test(r.h.name)), fd=bad.find(r=>r.h.name==='Fixed deposits');
      const ok=F0.bad.length===0&&F0.kept.length===0&&F.kept.length===2&&bad.length===2&&mid&&/Too risky for 4 years/.test(mid.fit.t)&&mid.move&&fd&&fd.fit.t==='Safe, but slow'&&/13 years/.test(fd.why);
      return JSON.stringify({ok,why:bad.map(r=>r.h.name+': '+r.fit.t).join('; ')})`);
    await check('p3-mix: mixSpread(): funds per kind, one fund house, biggest holding, and three companies held directly checked against 10% of share money', `${FX.single};
      const S2=mixSpread(), D=S2.direct, cap=S2.P.eqAmt*assume('oneCo')/100;
      const ok=S2.per.n===3&&S2.per.dup.length===0&&Math.round(S2.house.share*100)===88&&S2.house.name==='Fund house A'&&D.co.length===3&&D.checked&&Math.abs(D.cap-cap)<1&&D.over.length===(D.co.filter(c=>c.v>cap).length)&&S2.biggest.h.name.startsWith('Nifty 50');
      return JSON.stringify({ok,why:'house '+Math.round(S2.house.share*100)+'%, companies '+D.co.length+', cap '+fmt(D.cap)+', over '+D.over.length})`);
    await check('p3-mix: willOf()/willFam(): answers that point two ways use the careful one until the person picks; the most careful earner holds the family; only-fall and old “conservative” keep their 50% cap', `${S}
      const you=state.members[0], sp=state.members[1];
      Object.assign(you,{fall:'stay',lastFall:'stopped',trade:'dates'}); const w1=willOf(you), c1=willFam().cap;
      you.willPick='dates'; const w2=willOf(you), c2=willFam().cap; delete you.willPick;
      Object.assign(you,{fall:'pause',lastFall:undefined,trade:undefined}); const c3=mx7FallCap();
      Object.assign(you,{fall:undefined,risk:'conservative'}); const c4=willFam().cap; you.risk='moderate';
      Object.assign(sp,{fall:'safe'}); Object.assign(you,{fall:'stay'}); const W=willFam();
      const ok=w1.open&&!w1.agree&&w1.level==='50'&&c1===50&&w2.level==='dates'&&!w2.open&&c2==null&&c3===50&&c4===50&&W.cap===30&&W.who[0]===sp;
      return JSON.stringify({ok,why:[w1.level,c1,w2.level,c2,c3,c4,W.cap].join('/')})`);
    await check('p3-mix: ableNow() is worked out, not asked: 66% by the dates; emergency short and cover short show, but never lower the mix', `${S}
      const A=ableNow(), t=A.checks.map(c=>(c.ok?'+':'!')+c.t).join(' | '), r0=Math.round(mixNow().right*100);
      const ok=Math.round(A.ceil)===66&&A.checks.length>=5&&A.checks.some(c=>!c.ok&&/Emergency money/.test(c.t))&&A.checks.some(c=>c.ok&&/Steady pay/.test(c.t))&&r0===66;
      return JSON.stringify({ok,why:t})`);
    await check('p3-mix: mixRetAt(30): long-term money held at 30% still clears the retirement aim on the sample, below today’s likely figure; saves nothing', `${S}
      const before=JSON.stringify(state), R=mixRetAt(30), R0=mixRetAt(null);
      const ok=R&&R.proj<R.base&&R.proj>R.aim&&R0.proj===R0.base&&JSON.stringify(state)===before;
      return JSON.stringify({ok,why:'at 30% '+fmt(R.proj)+', as today '+fmt(R.base)+', aim '+fmt(R.aim)})`);
    await check('p3-mix: mrRules(): the fall part is 30% of today’s shares (₹35.5 L → ₹24.9 L), the SIPs ₹60,000; Our money rules prints two signature lines', `${S}${BAD}
      const R=mrRules(), F=R.fall; ypMode='rules'; tab='needs'; sub.needs='plan'; render(); const m=document.getElementById('main'), t=m.innerText;
      const ok=F.pc===30&&Math.round(F.eq/1e5)===36&&Math.abs(F.after-F.eq*.7)<1&&F.sip===60000&&m.querySelectorAll('.mr-sig').length===2&&/Our money rules/.test(t)&&t.includes(fmt(F.after))&&!junk(t)&&!words(t);
      ypMode='goes'; render(); return JSON.stringify({ok,why:fmt(F.eq)+' → '+fmt(F.after)+', SIPs '+fmt(F.sip)})`);
    await check('p3-mix: mrExit(): a made-up Regular plan worth ₹4 L moving to Direct: short-term tax on the units under a year old (dated as Gains dates them, p4-e2e-invest), long-term inside the room, pays back in about 3 months', `${FX.single};
      const h=state.holdings.find(x=>/Regular Plan/.test(x.name)), X=mrExit(h,{load:0,now:1.5,next:.7}), L=txLots(h), st=L.lots.filter(l=>!l.lt).reduce((t,l)=>t+l.gain,0);
      const ok=X.reg&&X.to==='Direct plan of the same scheme'&&Math.round(X.diff)===3200&&X.ltTax===0&&X.stTax>0&&Math.abs(X.stG-st)<1&&X.be>=2&&X.be<=4&&Math.abs(X.moveNow-(X.stTax+X.ltTax+X.loadAmt))<1;
      return JSON.stringify({ok,why:'move now '+fmt(X.moveNow)+', saves '+fmt(X.diff)+' a year, pays back in '+X.be+' months'})`);
    await check('p3-mix: signing: “We signed it” writes state.policy (signed by each adult, fall rules as text) for Wave 0’s fall page; Change a rule changes the wait and band', `${S}
      ypMode='rules'; tab='needs'; sub.needs='plan'; mxPol().printed=Date.now(); render(); document.querySelector('[data-act=mrSigned]').click(); await new Promise(r=>setTimeout(r,50));
      const P=state.policy, ok1=P.signed.length===2&&Array.isArray(P.fall.rules)&&P.fall.rules.some(r=>/SIP/.test(r));
      document.querySelector('[data-act=mrEdit]').click(); await new Promise(r=>setTimeout(r,30)); const w=document.querySelector('[data-mre=wait]'), b=document.querySelector('[data-mre=band]'); w.value='45'; b.value='7';
      document.querySelector('[data-act=mrEditSave]').click(); await new Promise(r=>setTimeout(r,50)); const ok2=P.fall.wait===45&&mixBands().band===7; ypMode='goes';
      return JSON.stringify({ok:ok1&&ok2,why:P.signed.length+' signed; wait '+P.fall.wait+', band '+mixBands().band})`);
    await check('p3-mix: L10 replaces the Low/Medium/High switch: none on Our mix or the member form; the Family card shows Need, Able and Willing; editing an answer lands in the member', `${S}${BAD}
      tab='data'; sub.data='mix'; render(); const mx=document.getElementById('main'), none=!mx.querySelector('[data-risk],[data-mxrisk],.riskctl')&&!/Low|Medium|High/.test((mx.querySelector('.p3mx-held')||{}).textContent||'');
      const you=state.members[0]; editing={list:'members',id:you.id}; render(); const form=!document.querySelector('#sheet [data-bind$=":risk"]'); editing=null;
      tab='guide'; sub.guide='people'; wlEdit=true; render(); const c=document.getElementById('wlCard'), t=c?c.innerText:'';
      const sel=c.querySelector('[data-wl="'+you.id+':trade"]'); sel.value='30'; sel.dispatchEvent(new Event('change',{bubbles:true})); await new Promise(r=>setTimeout(r,40));
      const got=you.trade==='30'&&!!you.willAt&&willFam().cap===30; wlEdit=false; render();
      const ok=none&&form&&/Need/.test(t)&&/Able/.test(t)&&/Willing/.test(t)&&got&&!junk(t)&&!words(t);
      return JSON.stringify({ok,why:[none,form,got].join('/')})`);
    await check('p3-mix: setup asks the last fall and the trade-off after the fall question, per earner, then the money box', `const W=ms=>new Promise(r=>setTimeout(r,ms)), clk=q=>{const b=document.querySelector(q); if(!b) throw new Error('no '+q); b.click()};
      state=sample(); state.sample=false; state.onboard=null; obOpen('jlast'); await W(40); const you=state.members[0], sp=state.members[1];
      clk('[data-ob=wllast][data-v=kept]'); await W(30); clk('[data-ob=next]'); await W(40); clk('[data-ob=wllast][data-v=out]'); await W(30); clk('[data-ob=next]'); await W(40);
      const s1=state.onboard.step; clk('[data-ob=wltrade][data-v="50"]'); await W(30); clk('[data-ob=next]'); await W(40); clk('[data-ob=wltrade][data-v=dates]'); await W(30); clk('[data-ob=next]'); await W(60);
      const ok=you.lastFall==='kept'&&sp.lastFall==='out'&&s1==='jtrade'&&you.trade==='50'&&sp.trade==='dates'&&state.onboard.step==='box'&&willFam().cap===30;
      return JSON.stringify({ok,why:[you.lastFall,sp.lastFall,s1,you.trade,sp.trade,state.onboard.step,willFam().cap].join('/')})`);
    await check('p3-mix: four families (sample, a made-up single earner, a made-up retired couple, a made-up big family with long names) and an empty one: every p3-mix screen renders with no NaN or stray words, and the figures never throw', `${BAD}
      const fams=[()=>{state=sample()},()=>{${FX.single}},()=>{${FX.retired}},()=>{${FX.big}},()=>{${FX.empty}}], out=[];
      for(const f of fams){f(); const r=[mixBands(),mixMonth(),mixMoveTax(),mixFit(),mixSpread(),willFam(),ableNow(),mrRules()];
        let t=''; for(const [tb,sb,m] of [['data','mix',''],['data','assets','mxfit'],['data','funds','mxspread'],['needs','plan','rules'],['guide','people','']]){
          tab=tb; sub[tb]=sb; ypMode=m==='rules'?'rules':'goes'; if(m&&m!=='rules') openAcc.add(foldId(m)); render(); t+=[...document.querySelectorAll('.p3mx-held,.p3mx-month,.p3mx-t,.p3mx-fit,.p3mx-sps,.p3mx-tx,.mr,#wlCard')].map(e=>e.innerText).join(' ')+' '}
        ypMode='goes'; out.push({bad:junk(t),w:words(t),n:r.filter(x=>x==null).length})}
      const ok=out.every(o=>!o.bad&&!o.w)&&out.slice(0,4).every(o=>o.n===0);
      return JSON.stringify({ok,why:out.map(o=>(o.bad?'junk':'clean')+(o.w?'+words':'')+' '+o.n+' null').join(', ')})`);
  }
  /* ---- p3-mix end ---- */

  /* p3-funds */
  {
    /* the made-up three-funds family (desktop/fixtures/*madeup*): the sample with Spouse's ₹7 L split into a flexi-cap Regular and a mid-cap Direct,
       five made-up shares in place of the one shares line, J5 pots and yardsticks; then the made-up fee file and funds' lists */
    const FX = path.join(__dirname, 'fixtures'), rd = f => fs.readFileSync(path.join(FX, f), 'utf8'), J = JSON.stringify;
    const F3 = `state=sample(); const _a=state.members[0].id,_b=state.members[1].id; const _i=state.holdings.find(h=>h.name==='Index fund SIPs'), _m=state.holdings.find(h=>h.name==='Mutual fund SIPs');
Object.assign(_i,{name:'Example Nifty 50 Index Fund - Direct Plan - Growth',fundKind:'Index'});
Object.assign(_m,{name:'Example Flexi Cap Fund - Regular Plan - Growth',value:4e5,monthly:12000,fundKind:'Flexi Cap',since:'2022-05-01',invested:3.184e5});
state.holdings.push({id:uid(),owner:_b,cls:'eqmf',name:'Example Mid Cap Fund - Direct Plan - Growth',value:3e5,monthly:8000,stepup:null,ret:null,asOf:Date.now()-10*864e5,fundKind:'Mid Cap',since:'2022-05-01',invested:2.31e5,src:{how:'typed',at:isoOf(Date.now())}});
const _s=state.holdings.find(h=>h.name==='Shares we bought ourselves'); state.holdings.splice(state.holdings.indexOf(_s),1,
 ...[['Aarohan Bank Ltd','INE0AA101011',2e5],['Bodhi Software Ltd','INE0BB101012',1.4e5],['Chandra Oil and Gas Ltd','INE0CC101013',1e5],['Fasal Foods Ltd','INE0FF101016',8e4],['Jeevan Motors Ltd','INE0JJ101019',8e4]].map(([n,i,v])=>({id:uid(),owner:_a,cls:'stocks',name:n,isin:i,value:v,monthly:0,stepup:null,ret:null,asOf:Date.now()-10*864e5,since:'2020-06-15',invested:v*.7,src:{how:'typed',at:isoOf(Date.now())}})));
for(const x of suggestPots()){const g=state.goals.find(g=>g.id===x.g); if(x.from.length) g.pot={from:x.from.map(f=>({h:f.h,amt:f.amt})),pri:x.pri}}
state.rules=Object.assign({},state.rules,{'yard.top50':[{value:7.5,from:'2000-01-01'}],'yard.fund.flexi-cap':[{value:11.5,from:'2000-01-01'}],'yard.fund.mid-cap':[{value:11.7,from:'2000-01-01'}]});
window.__fx={fee:${J(rd('fee-file-madeup.csv'))},idx:${J(rd('fund-list-index-madeup.csv'))},flx:${J(rd('fund-list-flexi-madeup.csv'))},mid:${J(rd('fund-list-mid-madeup.csv'))},xl:${J(fs.readFileSync(path.join(FX, 'fund-lists-madeup.xlsx')).toString('base64'))}};
const csv=(t,n)=>new File([t],n,{type:'text/csv'}), xl=()=>new File([Uint8Array.from(atob(__fx.xl),c=>c.charCodeAt(0))],'fund-lists-madeup.xlsx');
tab='data'; sub.data='funds';`;
    const LOAD = `await impLoad(csv(__fx.fee,'fee-file-madeup.csv')); await impLoad(xl()); document.querySelectorAll('.toast').forEach(t=>t.remove());`;
    const E = `state=defaults(); state.sample=false; tab='data'; sub.data='funds'; render();`;
    const near = (a, b, d) => `Math.abs((${a})-(${b}))<=${d}`, A_PCT = 12.73;
    /* two more made-up families: one income with four funds (a debt fund kept for no goal), and a retired couple with Regular funds and no SIPs */
    const ONE = `state=defaults();state.sample=false;const a=uid(),b=uid(),c=uid();
state.members=[{id:a,name:'Kavya',rel:'self',birth:YEAR-38,retire:58,risk:'moderate',income:18*LAKH,job:'salaried'},{id:b,name:'Rohan',rel:'spouse',birth:YEAR-40,retire:60,risk:'moderate',income:0},{id:c,name:'Mira',rel:'child',birth:YEAR-8,retire:60,risk:'moderate',income:0}];
const hh=(o,cls,name,value,monthly,x)=>Object.assign({id:uid(),owner:o,cls,name,value,monthly,stepup:null,ret:null,asOf:Date.now()-6*864e5,src:{how:'typed',at:isoOf(Date.now())}},x||{});
state.holdings=[hh(a,'eqmf','Example Flexi Cap Fund - Regular Plan - Growth',6.5e5,10000,{fundKind:'Flexi Cap',since:'2021-03-01',invested:4.8e5}),hh(a,'eqmf','Another Example Flexi Cap Fund - Regular Plan - Growth',3.2e5,5000,{fundKind:'Flexi Cap',since:'2023-08-01',invested:2.7e5}),
 hh(a,'eqmf','Example ELSS Tax Saver Fund - Regular Plan - Growth',2.1e5,0,{fundKind:'ELSS',since:'2020-01-15',invested:1.5e5}),hh(a,'debtmf','Example Short Duration Fund - Direct Plan - Growth',1.8e5,0,{fundKind:'Short Duration',since:'2022-01-01',invested:1.5e5}),
 hh(a,'epf','Employer PF',7e5,9000),hh(a,'cash','Savings account',1.2e5,0)];
state.goals=[{id:uid(),owner:c,kind:'education',name:'Mira’s college',today:15*LAKH,year:YEAR+10,infl:10},{id:uid(),owner:'',name:'Home down payment',today:10*LAKH,year:YEAR+3,infl:null}];
state.expenses=[{id:uid(),name:'Household',amount:45000,kind:'essential',owner:''}];`;
    const OLD = `state=defaults();state.sample=false;const a=uid(),b=uid();
state.members=[{id:a,name:'Mohan',rel:'self',birth:YEAR-67,retire:60,risk:'conservative',income:0,job:'retired'},{id:b,name:'Lakshmi',rel:'spouse',birth:YEAR-63,retire:58,risk:'conservative',income:0}];
const hh=(o,cls,name,value,monthly,x)=>Object.assign({id:uid(),owner:o,cls,name,value,monthly,stepup:null,ret:null,asOf:Date.now()-6*864e5,src:{how:'typed',at:isoOf(Date.now())}},x||{});
state.holdings=[hh(a,'hybmf','Example Balanced Advantage Fund - Regular Plan - IDCW',22e5,0,{fundKind:'Balanced Advantage',since:'2015-06-01',invested:14e5}),hh(a,'debtmf','Example Corporate Bond Fund - Direct Plan - Growth',18e5,0,{fundKind:'Corporate Bond',since:'2019-04-01',invested:14e5}),
 hh(b,'eqmf','Example Nifty 50 Index Fund - Direct Plan - Growth',9e5,0,{fundKind:'Index',since:'2017-09-01',invested:5e5}),hh(a,'fd','Fixed deposits',25e5,0)];
state.goals=[{id:uid(),owner:'',name:'Grandchild gift',today:3*LAKH,year:YEAR+2,infl:null}];`;

    await check('p3-funds fhFee(): sample funds get typical fees; a typed fee wins; the fee file gives the Direct cost and the gap', `${S}${sane}
      const f=fhFee(state.holdings.find(h=>h.name==='Index fund SIPs'));
      const h=state.holdings.find(h=>h.name==='Mutual fund SIPs'); h.fundFee=1.1; const t=fhFee(h); delete h.fundFee;
      ${F3} ${LOAD} const r=fhFee(state.holdings.find(h=>/Flexi Cap/.test(h.name))), d=fhFee(state.holdings.find(h=>/Mid Cap/.test(h.name)));
      const ok=f.src==='typical'&&f.ter>0&&t.src==='you'&&t.ter===1.1&&r.src==='file'&&r.plan==='regular'&&${near('r.ter', 1.6, .001)}&&${near('r.direct', .8, .001)}&&${near('r.gap', .8, .001)}&&r.kindN>=3&&d.plan==='direct'&&${near('d.ter', .75, .001)}&&!walk([f,t,r,d]);
      return JSON.stringify({ok,why:'typical '+f.ter+' · Regular '+r.ter+' vs Direct '+r.direct+' · kind avg '+r.kindAvg})`);
    await check('p3-funds fhCosts(): sample index fund at the typical index fee 0.2%; three funds 0.49%, ₹12,250 a year, ₹1.4 Cr by 2053, goal years and the Regular split (V4 mock)', `${S}${sane}
      const s=fhCosts(); ${F3} ${LOAD} const v=fhCosts(), y=Object.fromEntries(v.years.map(x=>[x.year,x.amt])), r=v.reg[0];
      const si=s&&s.rows.find(x=>x.h.name==='Index fund SIPs');
      const ok=s&&s.src.typical===s.rows.length&&!s.src.file&&si&&si.fee.ter===0.2&&s.ter>0.2&&s.ter<0.7&&${near('v.ter', .49, .001)}&&Math.round(v.perYear)===12250&&Math.round(v.total/1e5)===140&&v.end===2053
        &&Math.round(y[2030]/1e3)===103&&Math.round(y[2039]/1e4)===128&&Math.round(y[2048]/1e4)===648&&v.reg.length===1&&Math.round(r.newSips/1e4)===267&&Math.round(r.oldUnits/1e4)===113&&v.idx===0.2&&!walk(v);
      state=defaults(); state.sample=false; const e=fhCosts();
      return JSON.stringify({ok:ok&&(e==null||!e.rows.length),why:fmt(v.perYear)+' a year, '+fmt(v.total)+' by '+v.end+' · new SIPs '+fmt(r.newSips)+', old '+fmt(r.oldUnits)})`);
    await check('p3-funds fhInside(): off with no lists; with lists ₹31 L looked through of all the share money (NPS left out), Company A ₹4.52 L, 12.7% of all of it (the mock’s 14.6% is of the ₹31 L), held three ways, top 10 ₹16.6 L, TREPS and cash left out (V3 mock)', `${S}${sane}
      const off=fhInside(); ${F3} ${LOAD} const I=fhInside(), A=I.one;
      const ok=!off.on&&I.on&&Math.round(I.T/1e5)===31&&I.TT>I.T&&I.left.some(x=>x.k==='nps')&&A&&A.L==='A'&&Math.round(A.amt/1e3)===452&&${near('A.pct', A_PCT, .1)}&&A.via.length===3&&A.via.some(x=>x.d)&&Math.round(I.topSum/1e3)===1662&&I.lim===10
        &&I.all.every(c=>!/TREPS|cash/i.test(c.name||''))&&!I.old&&!I.stale.length&&!walk(I.kinds);
      state=defaults(); state.sample=false; const e=fhInside();
      return JSON.stringify({ok:ok&&!e.on,why:fmt(I.T)+' · A '+fmt(A.amt)+' '+A.pct.toFixed(2)+'% · top '+fmt(I.topSum)})`);
    await check('p3-funds fhOverlap(): flexi 27% the same as the index fund, mid cap 4%, the same fund with itself 100, a fund with no list null', `${S}
      ${F3} ${LOAD} const g=n=>state.holdings.find(h=>h.name.includes(n)), a=fhOverlap(g('Flexi'),g('Nifty')), b=fhOverlap(g('Mid Cap'),g('Nifty')), c=fhOverlap(g('Nifty'),g('Nifty')), d=fhOverlap(g('Nifty'),state.holdings.find(h=>h.cls==='nps'));
      return JSON.stringify({ok:Math.round(a)===27&&Math.round(b)===4&&Math.round(c)===100&&d==null,why:a.toFixed(1)+' / '+b.toFixed(1)})`);
    await check('p3-funds fhFit(): sample index fund fits (no pots yet: retirement); a small-cap fund kept for a car two years away is too risky', `${S}
      const f=fhFit(state.holdings.find(h=>h.name==='Index fund SIPs'));
      const h={id:uid(),owner:state.members[0].id,cls:'eqmf',name:'Example Small Cap Fund - Direct Plan - Growth',fundKind:'Small Cap',value:8e5,monthly:0,asOf:Date.now(),src:{how:'typed',at:isoOf(Date.now())}}; state.holdings.push(h);
      const g=state.goals.find(g=>g.name==='Car upgrade'); g.year=YEAR+2; g.pot={from:[{h:h.id,amt:8e5}],pri:'must'}; const r=fhFit(h);
      const ok=f.pts===20&&f.st==='fit'&&r.pts===0&&/Too risky/.test(r.txt);
      return JSON.stringify({ok,why:f.txt+' · '+r.txt})`);
    await check('p3-funds fhScore(): sample has too few checks for a score; three funds 89 (88.6) with −5.0, −3.2, −1.6, −1.6 (L3 mock); tick gives 92', `${S}${sane}
      const s=fhScore(); ${F3} ${LOAD} const t=fhScore(), q=t.lost.map(x=>x.q+' '+x.pts.toFixed(1)).join(', ');
      const f=n=>t.funds.find(x=>x.h.name.includes(n)).score;
      const ok=!s.ok&&s.ran<3&&t.ok&&t.score===89&&${near('t.raw', 88.6, .05)}&&t.ran===5&&q==='one 5.0, plan 3.2, kind 1.6, same 1.6'&&f('Nifty')===100&&f('Flexi')===60&&f('Mid Cap')===100&&!walk(t.funds.map(x=>x.score));
      state.fundAdvice=Date.now(); const k=fhScore(); state.fundAdvice=null;
      state=defaults(); state.sample=false; const e=fhScore();
      return JSON.stringify({ok:ok&&k.score===92&&(!e||!e.ok&&!e.funds.length),why:t.score+' ('+t.raw.toFixed(1)+'): '+q})`);
    await check('p3-funds fhScore() edge: 12 funds lose 5 for more than the book’s 10; a list older than six months is not used', `${S}
      ${F3} ${LOAD} for(const k in state.fundLists) state.fundLists[k].asOf=isoOf(Date.now()-200*864e5); const o=fhInside(), s0=fhScore();
      for(let i=0;i<10;i++) state.holdings.push({id:uid(),owner:state.members[0].id,cls:'eqmf',name:'Example Extra Fund '+i+' - Direct Plan - Growth',fundKind:'Large Cap',value:1e5,monthly:0,asOf:Date.now(),src:{how:'typed',at:isoOf(Date.now())}});
      const s=fhScore();
      return JSON.stringify({ok:!o.on&&!fhList(state.holdings.find(h=>/Nifty/.test(h.name)))&&!s0.lost.some(x=>x.q==='one')&&s.many&&s.lost.some(x=>x.q==='many'&&x.pts===5),why:s.funds.length+' funds, '+s.score})`);
    await check('p3-funds files: a list no fund matches asks which fund (and Use it adds it); Undo takes a fee file out; a second fee file with a higher cost raises a Since-your-last-file line', `${S}
      ${F3} render(); await impLoad(csv(__fx.flx.replace(/Example Flexi Cap Fund/g,'Unheard Of Growth Scheme'),'portfolio-nov.csv')); render();
      const asked=!!document.querySelector('#fhAsk'), fl=state.holdings.find(h=>/Flexi/.test(h.name));
      document.querySelector('#fhAskSel').value=fl.id; document.querySelector('[data-act=fhAskOk]').click(); const used=!!fhList(fl)&&!document.querySelector('#fhAsk');
      await impLoad(csv(__fx.fee,'fee-nov.csv')); const had=fhFee(fl).src==='file'; const u=document.querySelector('.toast [data-act], .toast button'); if(u) u.click(); render(); const undone=fhFee(fl).src!=='file';
      await impLoad(csv(__fx.fee,'fee-nov.csv')); await impLoad(csv(__fx.fee.replace('Example Mid Cap Fund,Equity Scheme - Mid Cap Fund,1.44,1.70,0.64,0.75','Example Mid Cap Fund,Equity Scheme - Mid Cap Fund,1.44,1.70,0.64,0.95').replace('As on 30-Nov-2026','As on 15-Dec-2026'),'fee-dec.csv'));
      const al=(state.hdAlerts||[]).some(a=>a.kind==='fees'&&a.k==='cost'); document.querySelectorAll('.toast').forEach(t=>t.remove());
      return JSON.stringify({ok:asked&&used&&had&&undone&&al,why:[asked,used,had,undone,al].join(' ')})`);
    await check('p3-funds review fixes: pharma reads as medicines; a list for one small fund cannot raise the one-company point; retired couple costs run to the age the money should last; no SIP tile without SIPs; a debt fund inside the safe share fits', `${S}
      const ph=['Pharmaceuticals & Biotechnology','Healthcare Services','IT - Software','Telecom - Services'].map(fhInd).join(' ');
      ${F3} const lst=fhListRead([{name:'',rows:parseCsv(${J(rd('fund-list-flexi-madeup.csv'))})}],'x.csv');
      let P,pOk,db,M,v,ct,rOk;
      {${ONE} const el=state.holdings.find(h=>/ELSS/.test(h.name)); fhListApply(lst,'x.csv',el); P=fhInside(); const Ps=fhScore();
      pOk=P.on&&P.cover<.3&&!P.one&&!Ps.lost.some(x=>x.q==='one')&&P.all[0].pct<5;
      db=fhFit(state.holdings.find(h=>/Short Duration/.test(h.name))); M=mixNow();}
      {${OLD} v=fhCosts(); const L=state.members.find(m=>m.name==='Lakshmi'); tab='data'; sub.data='funds'; render(); ct=document.querySelector('#fhCost').innerText;
      rOk=v.retired&&v.end===L.birth+state.levers.life&&v.years.some(y=>y.year===YEAR+2)&&!/retires/.test(ct)&&!/New SIPs/.test(ct)&&/no SIP going in/.test(ct)&&/hybrid funds/.test(ct)&&/As of FY 2026-27 · to check with a CA/.test(ct);}
      return JSON.stringify({ok:ph==='health health it tel'&&pOk&&rOk&&db.st==='fit',why:[ph,pOk,P.all[0]&&P.all[0].pct.toFixed(2),rOk,v.end,db.txt,M&&M.now.toFixed(2)+'/'+M.right.toFixed(2)].join(' | ')})`);
    await check('p3-funds page: sample shows score-needs, costs, the inside line and files cards; three funds show all six; Our mix has the Inside card right under the split; empty family shows the old empty card; snapNow keeps the score; no money words leak', `${S}
      tab='data'; sub.data='funds'; render(); const m=()=>document.querySelector('#main').innerText, has=s=>!!document.querySelector(s);
      const a=has('#fhScore')&&has('.fh-nos')&&has('#fhCost')&&has('#fhInsideLn')&&!has('#fhInside')&&has('.fh-files')&&!has('#fhEach')&&!/NaN|undefined|\\[object/.test(m());
      ${F3} ${LOAD} tab='data'; sub.data='funds'; render(); const b=['#fhScore','#fhCost','#fhEach','#fhInsideLn','.fh-oth','.fh-files'].every(has)&&!/NaN|undefined|\\[object/.test(m())&&!/\\b(buy|sell|best|recommended)\\b/i.test(['#fhScore','#fhCost','#fhEach','#fhInsideLn','.fh-oth','.fh-files'].map(q=>document.querySelector(q).innerText).join(' '))&&/As of FY 2026-27 · to check with a CA/.test(m());
      tab='data'; sub.data='mix'; render(); const mi=document.querySelector('#fhInside'), c1=document.querySelector('#main>.card'), bM=!!mi&&c1&&c1.nextElementSibling===mi&&!/\\b(buy|sell|best|recommended)\\b/i.test(mi.innerText); tab='data'; sub.data='funds'; render();
      const sn=snapNow(); const c=sn.fund&&sn.fund.score===89&&sn.fund.ran===5;
      ${E} const d=!has('#fhScore')&&/No mutual funds yet/.test(m());
      return JSON.stringify({ok:a&&b&&bM&&c&&d,why:[a,b,bM,c,d].join(' ')})`);
  }
  /* p3-funds end */
  /* p3-spend: regular payments from bank statements (L7-A) and safe to spend with optional limits (L8-A). Made-up statements from fixtures/. */
  {
    const fx = f => JSON.stringify(fs.readFileSync(path.join(__dirname, 'fixtures', f), 'utf8'));
    const B3 = fx('bank-3months-madeup.csv'), BD = fx('spendit-dec-madeup.csv');
    const DROP = `const drop=async(name,txt)=>{inx=null; await impLoad(new File([txt],name,{type:'text/csv'})); await new Promise(r=>setTimeout(r,250)); const me=state.members.find(m=>m.rel==='self')||state.members[0]; for(const f of inx.files){if(!f.own){f.own=me.id; f.h=inHold(f)}} for(const n of inNeeds()) if(!n.done&&n.opts) inx.ans[n.k]=n.opts[0][0]; inApply(); await new Promise(r=>setTimeout(r,250)); const job=inx&&inx.done&&inx.done.job; inx=null; return job};
      const NOW='2026-12-19T10:00:00';`;
    const SAMPLE = `state=sample(); state.sample=false; spUi={more:false,edit:false,way:false,type:false,lim:null};`;
    await check('p3-spend: spRegular and spChecks on the sample family after three months of statements: 14 out, 3 in, 4 things worth a look in the mock order', `${DROP} ${SAMPLE}
      await drop('bank-3months-madeup.csv',${B3});
      const R=spRegular(), A=R.acc[0], C=spChecks(R), k=C.map(c=>c.kind).join(','), sch=A&&A.out.find(x=>/school/i.test(x.name)), bills=A&&A.out.filter(x=>x.g==='bills').map(x=>x.name), whole=(state.bankSeen||[]).filter(b=>b.whole).length;
      const raw=JSON.stringify(state.bankReg||[]), leak=/UPI\\/|ACH\\/|NEFT|AUTOPAY|okbank/i.test(raw);
      const ok=R.acc.length===1&&A.acct==='2210'&&A.out.length===14&&A.inn.length===3&&k==='acct,twice,up,new'&&C[0].x.last===18000&&!!sch&&sch.g==='family'&&bills.includes('Broadband')&&!bills.includes('School')&&whole===3&&!leak;
      return JSON.stringify({ok,why:[A&&A.acct,C[0]&&C[0].x.last,sch&&sch.g,bills&&bills.join('|'),leak].join('/')+' '+(A?A.out.length+' out, '+A.inn.length+' in':'no account')+'; checks '+k+'; whole months '+whole+(leak?'; NARRATION KEPT':'')})`);
    await check('p3-spend: dropping the same statement again changes nothing; undo puts the regular-payment record back', `${DROP} ${SAMPLE}
      await drop('bank-3months-madeup.csv',${B3}); const r1=JSON.stringify(state.bankReg), n1=(state.bankSeen||[]).length;
      const job=await drop('bank-3months-madeup.csv',${B3}); const r2=JSON.stringify(state.bankReg), n2=(state.bankSeen||[]).length;
      if(job) inUndo(job); const r3=JSON.stringify(state.bankReg);
      const ok=r1===r2&&n1===n2&&!!job&&r3===r1;
      return JSON.stringify({ok,why:'records '+(state.bankReg||[]).length+', months '+n1+'/'+n2+', undo '+(r3===r1)})`);
    await check('p3-spend: edge cases: one month of statement gives no table; "It is not mine" turns the transfer into a question; empty family has nothing', `${DROP} ${SAMPLE}
      const one=${B3}.split('\\n').filter(l=>!/-(09|10)-2026|\\/(09|10)\\/2026|-(Sep|Oct)-/i.test(l)).join('\\n'); await drop('bank-nov-madeup.csv',one); const R1=spRegular();
      ${SAMPLE} await drop('bank-3months-madeup.csv',${B3}); const c=spChecks(spRegular()).find(x=>x.kind==='acct'); const rec=(state.bankReg||[]).find(r=>r.self); if(rec){rec.notMine=1; delete rec.ans}
      const C2=spChecks(spRegular()), after=C2.some(x=>x.kind==='acct'), ask=C2.some(x=>x.kind==='ask'), tr=spRegular().acc[0].out.find(x=>x.r&&x.r.notMine);
      state=defaults(); const E=spRegular(), es=spSafe(), eg=spGiveWay(), el=spLimitsNow(NOW); tab='flow'; for(const s of ['sum','in','out']){sub.flow=s; render()} const t=document.querySelector('#main').innerText;
      const ok=R1.acc.length===0&&!!c&&!after&&ask&&!!tr&&/account ending 0954/.test(tr.name)&&E.acc.length===0&&es===null&&eg===null&&el===null&&!/NaN|undefined|\\[object/.test(t);
      return JSON.stringify({ok,why:'one month '+R1.acc.length+' accounts; flags '+[!!c,!after,ask,!!tr&&tr.name].join('/')+'; empty '+[E.acc.length,es,eg,el].join('/')})`);
    await check('p3-spend: spHealthAside and spSafe on the sample family: ₹4,125 a month set aside for health cover, ₹31,585 safe against a ₹30,000 plan (p4-e2e-owe: the life premium covers both earners’ gaps)', `${SAMPLE}
      const H=spHealthAside(), S=spSafe(NOW);
      const ok=H.mo===4125&&H.yr===49500&&H.parts.map(p=>p.k).join()==='par,top'&&S.safe===31585&&S.planned===30000&&S.free===1585&&S.take===327250&&S.plan===88540/* safe 31285 → 31585, free 1285 → 1585, plan 88840 → 88540 (p4-rule-cover: a smaller life gap, so ₹300 less premium a month) */&&S.mon==='December';
      return JSON.stringify({ok,why:'health '+fmt(H.mo)+' ('+H.parts.map(p=>p.k)+'), safe '+fmt(S.safe)+', plan lines '+fmt(S.plan)})`);
    await check('p3-spend: spLimitsNow and spGiveWay on 18 Dec: pace per limit, a lump limit counted in full, what is held back', `${DROP} ${SAMPLE}
      state.spLimits=[{id:'l1',name:'Eating out',amt:10000},{id:'l2',name:'Trips and outings',amt:12000},{id:'l3',name:'Shopping and clothes',amt:8000}];
      await drop('bank-3months-madeup.csv',${B3}); await drop('spendit-dec-madeup.csv',${BD}); const L=spLimitsNow(NOW), G=spGiveWay(L.S), r=id=>L.rows.find(x=>x.l.id===id);
      const way=G.rows.map(x=>x.k).join(), held=G.rows.filter(x=>x.k==='goal').map(x=>x.w);
      tab='flow'; sub.flow='sum'; spUi.way=true; render(); const t=document.querySelector('#main').innerText; spUi.way=false;
      const ok=L.asOf===18&&L.dim===31&&r('l1').spent===8600&&r('l1').st==='pace'&&r('l1').perDay===108&&r('l2').lump&&r('l2').proj===12000&&r('l2').st==='ok'&&r('l3').spent===6900&&L.spent===20000&&Math.abs(L.proj-38700)<200&&way==='free,goal,goal,stop'&&held.every(w=>w==='Held back this month')&&G.never.includes('the SIPs already running')
        &&/What is safe to spend in December/.test(t)&&/held back this month/.test(t)&&!/NaN|undefined|\\[object/.test(t);
      return JSON.stringify({ok,why:'safe '+fmt(L.S.safe)+' free '+fmt(L.S.free)+' ef '+fmt(L.S.lines.ef)+', spent '+fmt(L.spent)+', about '+fmt(L.proj)+' by month end, ladder '+way})`);
    await check('p3-spend: a one-income family already short: safe is below zero, the ladder starts "From the first rupee", Home-bound reminders carry no amounts', `${DROP} ${SAMPLE}
      const y=state.members.find(m=>m.rel==='self'), sp=state.members.find(m=>m.rel==='spouse'); y.income=1320000; sp.income=0;
      state.expenses=[{id:'e1',owner:'',name:'Groceries and household',amount:30000,kind:'essential'},{id:'e2',owner:'',name:'House rent',amount:25000,kind:'essential'},{id:'e3',owner:'',name:'School fees',amount:12000,kind:'essential'},{id:'e4',owner:'',name:'Eating out and shopping',amount:18000,kind:'lifestyle'}];
      state.loans.forEach(l=>{l.emi=Math.min(l.emi,20000)}); state.spLimits=[];
      await drop('spendit-dec-madeup.csv',${BD}); const S=spSafe(NOW), G=spGiveWay(S), L=spLimitsNow(NOW);
      ${SAMPLE} await drop('bank-3months-madeup.csv',${B3}); state.bankRemind=true; state.remindOff=false; const rem=JSON.stringify(shellReminders()||[]), bills=(shellReminders()||[]).filter(x=>/bill|broadband|phone|electric|maintenance/i.test(JSON.stringify(x)));
      const ok=S.safe<0&&G.rows[0].k==='short'&&L.rows.length===1&&L.rows[0].l.all&&L.rows[0].spent>0&&!/₹/.test(rem);
      return JSON.stringify({ok,why:'safe '+(S.safe<0?'− '+fmt(-S.safe):fmt(S.safe))+', one limit '+fmt(L.rows[0].l.amt)+' spent '+fmt(L.rows[0].spent||0)+', '+bills.length+' bill reminders, no ₹ in them: '+!/₹/.test(rem)})`);
    await check('p3-spend: review fixes: "not mine" answered Spending is counted; one named limit takes only its kind; a newer statement replaces typed figures; a limit no line names has no figure; plain store lines are not optional', `${DROP} ${SAMPLE}
      await drop('bank-3months-madeup.csv',${B3}); const nov0=(state.bankSeen.find(b=>b.ym==='2026-11')||{}).spend, rec=state.bankReg.find(r=>r.self);
      rec.notMine=1; spAnsApply(rec,'spend'); rec.ans='spend'; const nov1=(state.bankSeen.find(b=>b.ym==='2026-11')||{}).spend, A=spRegular().acc[0], tr=A.out.find(x=>x.r.notMine), ty=spTyped(tr).lab;
      spAnsApply(rec,undefined); delete rec.ans; const nov2=(state.bankSeen.find(b=>b.ym==='2026-11')||{}).spend, sip=A.out.find(x=>/SIP/.test(x.name));
      const novOpt=(state.spSpent||[]).find(x=>x.ym==='2026-11');
      state.spLimits=[{id:'x',name:'Eating out',amt:10000},{id:'g',name:'Clubs and gym',amt:5000}]; await drop('spendit-dec-madeup.csv',${BD}); const L1=spLimitsNow(NOW), e1=L1.rows[0].spent, g1=L1.rows[1];
      const rd=state.spSpent.find(x=>x.ym==='2026-12'); rd.typed={x:500,g:2000}; rd.tAsOf='2026-12-18'; rd.src='typed';
      await drop('spendit-dec-2-madeup.csv',${BD}.replace('to 18/12/2026','to 19/12/2026').replace('18/12/2026,UPI/DR/701801/RESTAURANT BLUE DOOR,18/12/2026,1850.00,,116900.00','18/12/2026,UPI/DR/701801/RESTAURANT BLUE DOOR,18/12/2026,1850.00,,116900.00\\n19/12/2026,UPI/DR/701901/RESTAURANT NEW,19/12/2026,5000.00,,111900.00'));
      const L2=spLimitsNow(NOW);
      const ok=nov1===nov0+18000&&nov2===nov0&&ty==='Spending'&&/0954/.test(tr.name)&&!novOpt&&e1===8600&&g1.spent===null&&g1.noWords&&L2.rows[0].spent===13600&&!L2.rows[0].typed&&L2.rows[1].spent===2000&&L2.rows[1].typed&&!!sip&&sip.name==='2 SIPs'&&!sip.twice;
      return JSON.stringify({ok,why:'Nov spending '+fmt(nov0)+' → '+fmt(nov1)+' → '+fmt(nov2)+', typed column '+ty+', Nov optional kept: '+!!novOpt+', eating out '+fmt(e1)+' then '+fmt(L2.rows[0].spent)+', clubs '+g1.spent+'/'+L2.rows[1].spent+', SIP row '+(sip&&sip.name)})`);
    await check('p3-spend: review fixes: an already-short plan says there is no room, the ladder holds the would-like goals first, and only lines the family has are listed as never moved', `${DROP} ${SAMPLE}
      const y=state.members.find(m=>m.rel==='self'), sp=state.members.find(m=>m.rel==='spouse'); y.income=1600000; sp.income=0; state.expenses=state.expenses.map(e=>e.kind==='lifestyle'?{...e,amount:15000}:e); state.loans[0].emi=32000;
      await drop('spendit-dec-madeup.csv',${BD}); const S=spSafe(NOW), G=spGiveWay(S); tab='flow'; sub.flow='sum'; render(); const t=document.querySelector('#spLims').innerText, side=document.querySelector('#spSafe').innerText;
      ${SAMPLE} state.spLimits=[]; await drop('spendit-dec-madeup.csv',${BD}); const w=spWaitTxt(spLimitsNow(NOW).past,spSafe(NOW));
      state=defaults(); const a=uid(); state.members=[{id:a,name:'Raghu',rel:'self',birth:YEAR-67,retire:58,risk:'conservative',income:0}]; state.incomes=[{id:uid(),owner:a,type:'pension',name:'Pension',amount:52000,freq:'m'}];
      state.expenses=[{id:uid(),owner:'',name:'Groceries',amount:25000,kind:'essential'},{id:uid(),owner:'',name:'Travel',amount:8000,kind:'lifestyle'}]; const R=spGiveWay(); tab='flow'; sub.flow='sum'; render(); const rt=document.querySelector('#spSafe').innerText;
      const ok=S.safe<0&&G.rows[0].k==='short'&&G.rows.some(r=>r.k==='held')&&/No room this month/.test(t)&&!document.querySelector('#spLims .callout.good')&&side.includes('Short before any optional spending')&&!/Short each month/.test(side)&&/part of /.test(w)&&/* p4-e2e-flow: “Marriage in part” now reads “part of Marriage” */!R.never.some(x=>/SIPs|life cover/.test(x))&&/Money coming in/.test(rt)&&!/Take-home/.test(rt);
      return JSON.stringify({ok,why:'safe '+fmt(S.safe)+', ladder '+G.rows.map(r=>r.k).join()+', wait: '+w+', retired never-list '+R.never.length})`);
  }
  /* p3-spend end */

  /* p3-files */
  /* L11-A, the file ledger in Statements, and L6-A, a change proposed in Ask Roots. Made-up files only: two consolidated
     statements and a demat statement written here (the same as the tour's), the made-up price file and holdings file. */
  { const NAV = JSON.stringify(fs.readFileSync(path.join(__dirname, 'fixtures', 'NAVAll-sample.txt'), 'utf8'));
    const CAS = `cas=null; casSeq=0; const M=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'],dd=(y,m,d)=>String(d).padStart(2,'0')+'-'+M[m]+'-'+y;
const fund=(L,amc,folio,nom,code,name,isin,amt,y0,m0,base,g)=>{let u=0,c=0,k=0;L.push(amc,'Folio No: '+folio+' KYC: OK PAN: OK','Nominee 1: '+nom+' Nominee 2: Nominee 3:',code+'-'+name+' - ISIN: '+isin+' (Advisor: DIRECT) Registrar : CAMS','Opening Unit Balance: 0.000');
 for(let y=y0,m=m0;y<2026||(y===2026&&m<=11);m===11?(y++,m=0):m++,k++){const p=+(base*Math.pow(1+g,k/12)*(1+.04*Math.sin(k/3))).toFixed(4),s=amt*5e-5,uu=+((amt-s)/p).toFixed(3);u=+(u+uu).toFixed(3);c+=amt;L.push(dd(y,m,5)+' Systematic Investment Purchase - Instalment '+(k+1)+' '+amt.toFixed(2)+' '+uu.toFixed(3)+' '+p.toFixed(4)+' '+u.toFixed(3),dd(y,m,5)+' *** Stamp Duty *** '+s.toFixed(2))}
 const p=+(base*Math.pow(1+g,k/12)*(1+.04*Math.sin(k/3))).toFixed(4);L.push('Closing Unit Balance: '+u.toFixed(3)+' NAV on 15-Dec-2026: INR '+p+' Total Cost Value: '+c.toFixed(2)+' Market Value on 15-Dec-2026: INR '+(u*p).toFixed(2))};
const add=(name,kind,pages,owner)=>{const P=kind==='mf'?casParseMF(pages):casParseDemat(pages);cas.files.push({id:'s'+(++casSeq),name,size:1,kind,from:P.from,to:P.to,holder:P.holder,items:casCombine(P.items),bad:P.bad,notes:P.notes,nom:P.nom,ref:P.ref||'',pages:pages.length,bytes:null,owner})};
const Y=state.members[0].id, S=state.members[1].id; cas=casNew();
const A=['Consolidated Account Statement','01-Apr-2018 To 15-Dec-2026','Email Id: you@example.invalid','You'];
fund(A,'Alpha Mutual Fund','31273127 / 27','Spouse','A1B2','Alpha Nifty 50 Index Fund - Direct Plan - Growth','INF000A01AA1',7500,2018,3,100,.11);
fund(A,'Beta Mutual Fund','88408840','Spouse','B7','Beta Midcap 150 Index Fund - Direct Plan - Growth','INF000B01BB2',7000,2021,0,20,.14);
add('CAS_01042018-15122026_You.pdf','mf',[A.join('\\n')],Y);
const B=['Consolidated Account Statement','01-May-2022 To 15-Dec-2026','Email Id: spouse@example.invalid','Spouse'];
fund(B,'Gamma Mutual Fund','55025502','You','G3','Gamma Flexi Cap Fund - Direct Plan - Growth','INF000G01GG3',5000,2022,4,50,.12);
B.splice(B.length-20,0,'05-Mar-2024 Purchase 5000.00 120.123');
fund(B,'Delta Mutual Fund','11961196','','D4','Delta Large Cap Fund - Regular Plan - Growth','INF000D01DD4',5000,2022,4,300,.1);
add('CAS_15Dec2026_Spouse.pdf','mf',[B.slice(0,140).join('\\n'),B.slice(140).join('\\n')],S);
const D=['NSDL Consolidated Account Statement','Statement for the period from 01-Nov-2026 to 30-Nov-2026','Name: YOU','DP ID: IN300000 Client ID: 10002345','Nominee: Spouse','ISIN Company Name Face Value No. of Shares Market Price Value',
 'INE000A01011 ALPHA MOTORS LIMITED 10.00 200 1520.50 304100.00','INE000B01012 BETA FOODS LIMITED 10.00 300 410.25 123075.00','INE000C01013 GAMMA INDUSTRIES LIMITED 10.00 45 2610.00 117450.00','INE000D01014 DELTA POWER LIMITED 10.00 800 96.40 77120.00'];
add('NSDL-CAS_Nov2026.pdf','demat',[D.join('\\n')],Y);
cas.ans['q'+Y]='replace'; cas.ans['q'+S]='replace'; casApply();`;
    const FS = `state=sample(); state.sample=false; save(); flOpen.clear(); flAsk=null; const net0=totals().net; ${CAS}`;
    await check('p3-files: flSum, flRows, flNext on the sample with no file yet: every figure typed, an empty ledger', `${S}
      const s=flSum(), r=flRows(), n=flNext(); tab='data'; sub.data='stmts'; render(); const page=document.querySelector('#main').innerText;
      const ok=s.n===state.holdings.filter(h=>h.value>0).length&&s.files.n===0&&s.typed.n===s.n&&s.pct===0&&!r.length&&Array.isArray(n)&&/Where your figures come from/.test(page)&&/No files yet/.test(page)&&!/Statements, person by person/.test(page);
      return JSON.stringify({ok,why:s.n+' figures, '+fmt(s.typed.amt)+' typed; next '+n.length})`);
    await check('p3-files: an empty family: nothing to show, no error', `state=defaults(); state.members=[{id:'m1',name:'You',rel:'self',birth:YEAR-30,retire:60,risk:'moderate'}]; tab='data'; sub.data='stmts'; render();
      const s=flSum(), page=document.querySelector('#main').innerText, ok=s.n===0&&s.pct===0&&!flRows().length&&!flNext().length&&/Nothing to show yet/.test(page);
      return JSON.stringify({ok,why:JSON.stringify(s.files)})`);
    await check('p3-files: two consolidated statements and a demat statement: one row per file, was → now, purchases, no file name kept', `${FS}
      const R=flRows(), k=R.map(r=>r.kind+':'+ownerName(r.owner)).sort().join(','), I=R.map(flRowInfo), cy=R.find(r=>r.kind==='cas'&&ownerName(r.owner)==='You'), iy=flRowInfo(cy);
      const raw=JSON.stringify(state), names=/CAS_|NSDL-CAS|\\.pdf/i.test(raw);
      tab='data'; sub.data='stmts'; render(); const page=document.querySelector('#main').innerText;
      const ok=k==='cas:Spouse,cas:You,demat:You'&&iy.tx===177&&iy.ch.length===3&&iy.inUse&&I.every(x=>x.inUse)&&!names&&/Files you dropped/i.test(page)&&/Consolidated statement · You/.test(page)&&/never the file, its name or its password/.test(page)&&Math.round(I.reduce((s,x)=>s+x.delta,0))===Math.round(totals().net-net0);
      return JSON.stringify({ok,why:k+'; You: '+iy.ch.length+' figures, '+iy.tx+' purchases, '+fmt(iy.delta)+'; net '+fmt(net0)+' → '+fmt(totals().net)+'; names kept '+names})`);
    await check('p3-files: flNext after the statements: the next statement after the month’s SIP date, grouped by file; the reminder names kinds, never amounts', `${FS}
      const N=flNext(), sip=N.find(o=>o.sip), r=freshRemItem(); const body=r?r.body:'';
      const ok=N.length>0&&!!sip&&/consolidated statement/i.test(sip.what)&&sip.t>Date.now()&&N.every(o=>o.when&&o.what&&o.why)&&!/₹|\\d+(\\.\\d+)? ?(L|Cr)\\b/.test(body);
      return JSON.stringify({ok,why:N.map(o=>o.when+': '+o.what).join('; ')+(body?' | reminder: '+body:'')})`);
    await check('p3-files: the price file on top; Undo of the statement undoes the price file first (newest first) and puts net worth back', `${FS}
      const f=state.holdings.find(h=>/Alpha Nifty/.test(h.name)); prc=null; await prcLoad(new File([${NAV}.replace(/INF000X01AA1/g,f&&f.isin||'INF000X01AA1')],'NAVAll.txt')); prcApply(); prc=null;
      const cy=flRows().find(r=>r.kind==='cas'&&ownerName(r.owner)==='You'), P=flUndoPlan(cy.id), kinds=P.S.map(x=>x.kind).join(','), want=P.net1;
      const u=flUndo(cy.id), net=totals().net, gone=!state.holdings.some(h=>/Alpha Nifty/.test(h.name)), back=state.holdings.some(h=>h.name==='Index fund SIPs'), still=flRows().length, und=flRows().filter(r=>r.undone).map(r=>r.kind).sort().join(',');
      const ok=kinds==='prices,cas'&&Math.round(net)===Math.round(want)&&gone&&back&&still===flRows().length&&und.includes('cas')&&flRowInfo(cy).inUse===false;
      return JSON.stringify({ok,why:'undoes '+kinds+'; net '+fmt(P.net0)+' → '+fmt(net)+' (plan '+fmt(want)+'); undone rows '+und})`);
    await check('p3-files: a figure typed after the file keeps the typed value on Undo', `${FS}
      const cy=flRows().find(r=>r.kind==='demat'); const h=state.holdings.find(x=>(cy.sum||[]).some(c=>c.id===x.id&&c.now!=null)); h.value=999999; const P=flUndoPlan(cy.id); flUndo(cy.id);
      const ok=h.value===999999&&P.kept.includes(frxName(h))&&state.holdings.includes(h);
      return JSON.stringify({ok,why:frxName(h)+' kept '+fmt(h.value)+'; kept: '+P.kept.join(', ')})`);
    await check('p3-files: the 9-second Undo of a holdings file marks its row undone; the row stays; the grey line names its file', `state=sample(); state.sample=false; save(); imp=null;
      await impLoad(new File(['Stock Name,ISIN,Quantity,Average buy price,Buy value,Closing price,Closing value,Unrealised P&L\\nAAA LTD,INE000A01001,10,100,1000,150,1500,500\\n'],'made-up-stocks.csv',{type:'text/csv'})); imp.owner=state.members[0].id; applyImport();
      const r=flRows()[0], h=state.holdings.find(x=>x.name==='AAA LTD'), of=flRowOf(h); tab='data'; sub.data='assets'; render(); const ln=!!document.querySelector('.fl-ln[data-id="'+(r&&r.id)+'"]');
      impUndo(imp.done.job); imp=null; const u=flRows()[0];
      const ok=!!r&&r.kind==='hold'&&r.ext==='CSV'&&of===r&&ln&&u.id===r.id&&!!u.undone&&!flRowInfo(u).inUse;
      return JSON.stringify({ok,why:(r&&r.kind)+' row, grey-line link '+ln+', undone '+!!(u&&u.undone)})`);
    await check('p3-files: old saved files: V5 file names are cleared when the record opens; rows of unknown kind are dropped', `const o=sample(); o.hdFiles={statement:{last:{asOf:'2026-11-30',file:'CAS_You.pdf',n:2},prev:{asOf:'2026-10-30',file:'old.pdf'}}}; o.hdAlerts=[{id:'a1',k:'nom',file:'x.pdf',h:o.holdings[0].id,asOf:'2026-11-30'}]; o.files=[{id:'fl1',kind:'cas',at:1,tag:1,owner:'',sum:[]},{id:'fl2',kind:'weird'},null];
      state=hydrate(JSON.parse(JSON.stringify(o))); const F=state.hdFiles.statement;
      const ok=F.last.file===''&&F.prev.file===''&&state.hdAlerts[0].file===''&&state.files.length===1&&!/CAS_You|old\\.pdf|x\\.pdf/.test(JSON.stringify(state));
      return JSON.stringify({ok,why:'files '+state.files.length})`);
    await check('p3-files: chAmounts reads the family’s own words: digits, lakh, crore, thousand, Hinglish; a bare year is not an amount', `
      const T={'12 lakh 84 thousand':1284000,'3.2 lakh':320000,'₹12,95,000':1295000,'saade 3 lakh':350000,'dedh crore':15000000,'2.5L':250000,'50k':50000,'do lakh':200000,'1 crore 20 lakh':12000000,'a lakh and a half':150000,'half a lakh':50000,'pay 2000 to the maid':2000};
      const bad=Object.entries(T).filter(([t,v])=>!chAmounts(t).some(a=>a.v===v)), yr=chAmounts('in 2031').length+chAmounts('on 5 Jan 2027').filter(a=>a.v===2027).length;
      return JSON.stringify({ok:!bad.length&&yr===0,why:bad.length?'missed '+bad.map(b=>b[0]).join(', '):Object.keys(T).length+' ways of saying an amount'})`);
    await check('p3-files: chPropose: holding values from the family’s words; a planted amount, an unknown holding and a change off the list give no card', `${S}
      const A=chPropose('Ok.\\nDO: change value | Employer PF | 1284000\\nDO: change value | Savings account | 320000','My PF passbook shows 12 lakh 84 thousand and savings has 3.2 lakh'),
        B=chPropose('Done.\\nDO: change value | Employer PF | 1295000','Update my PF'), C=chPropose('x\\nDO: change value | Crypto wallet | 50000','crypto is 50k'), D=chPropose('x\\nDO: change loan | Home loan | 0','remove the home loan');
      const ok=A.items.length===2&&A.items.every(x=>x.h&&!x.big)&&!B.items.length&&/could not find ₹12,95,000/.test(B.notes[0])&&!C.items.length&&C.notes.length===1&&!D.items.length&&!D.notes.length;
      return JSON.stringify({ok,why:A.items.map(x=>x.name+' '+fmt(x.now)).join(', ')+' | '+B.notes[0]})`);
    await check('p3-files: chEffect works out before and after on a copy; the real figures do not move until Approve; Undo puts them back', `${S}
      const q='My PF passbook shows 12 lakh 84 thousand and savings has 3.2 lakh', C=chPropose('Ok.\\nDO: change value | Employer PF | 1284000\\nDO: change value | Savings account | 320000',q), n0=totals().net, E=chEffect(C.items), n1=totals().net;
      ask.log=[{role:'user',text:q},{role:'assistant',text:'Ok.',chg:C}]; chApprove(1); const pf=state.holdings.find(h=>h.name==='Employer PF'), n2=totals().net, txt=frxText(pf,fresh(pf));
      const L=state.askLog.length; chUndoMsg(1); const n3=totals().net; ask.log=[];
      const ok=n0===n1&&E.B.net===n0+104000&&E.B.ef.have===E.A.ef.have+20000&&n2===E.B.net&&/^typed in Ask Roots, /.test(txt)&&L===2&&n3===n0&&state.askLog.every(x=>x.undone);
      return JSON.stringify({ok,why:'net '+fmt(n0)+' → '+fmt(E.B.net)+'; emergency '+fmt(E.A.ef.have)+' → '+fmt(E.B.ef.have)+'; "'+txt+'"'})`);
    await check('p3-files: a goal from Ask: name checked for names, cost and year from the family’s words, its plan from goalPlan', `${S}
      const a={role:'assistant',text:'Ok.\\nDO: change goal | Trip from Parag Parikh Flexi Cap Fund | 600000 | 2028'}; askGuard(a,'q'); askGuardDone(a,'a family trip in 2028, 6 lakh, from Parag Parikh Flexi Cap Fund');
      const it=a.chg&&a.chg.items[0], E=it&&chEffect([it]), g0=state.goals.length, Y=chPropose('x\\nDO: change goal | Trip | 600000 | 2029','trip in 2028 for 6 lakh');
      const ok=!a.blocked&&it&&it.name==='Trip'&&!askNamed(it.name).length&&E&&E.G&&E.G.cost>600000&&E.G.sip>0&&state.goals.length===g0&&!Y.items.length;
      return JSON.stringify({ok,why:it?it.name+': '+fmt(E.G.cost)+' in 2028, '+fmt(E.G.sip)+' a month':'no card'})`);
    await check('p3-files: a big jump asks "Is this right?" first; two holdings with the same name ask which; a reminder never carries an amount', `${S}
      const A=chPropose('x\\nDO: change value | Employer PF | 5000000','my PF is 50 lakh now'); state.holdings.push(Object.assign({},state.holdings.find(h=>h.name==='Savings account'),{id:'dup1'}));
      const B=chPropose('x\\nDO: change value | Savings account | 320000','savings is 3.2 lakh'), R=chPropose('x\\nDO: change reminder | Pay ₹45,000 school fee | 5 Jan','remind me on 5 Jan to pay the school fee');
      const R2=chPropose('x\\nDO: change reminder | Renew the FD of 5 lakh | 5 Jan','remind me on 5 Jan to renew the FD of 5 lakh'), R3=chPropose('x\\nDO: change reminder | Pay 45000 school fee | 10 Jan','remind me on 10 Jan to pay 45000 school fee');
      ask.log=[{role:'user',text:'savings is 3.2 lakh'},{role:'assistant',text:'x',chg:B},{role:'user',text:'q'},{role:'assistant',text:'x',chg:R2}]; ask.open=true; askRender(); const card=(document.querySelector('#askLog .ch-card')||{}).textContent||''; chApprove(3);
      const sh=shellReminders().filter(r=>/^ask-rem:/.test(r.id)), W=[R,R2,R3].map(x=>x.items[0]&&x.items[0].what); ask.log=[]; ask.open=false;
      const ok=A.items[0].big===true&&B.items[0].cand&&B.items[0].cand.length===2&&!B.items[0].h&&W.every(w=>w&&!/₹|\\d|lakh/i.test(w))&&W[1]==='Renew the FD'&&/1 change, waiting for you/.test(card)&&!/0 changes|Approve all 0/.test(card)
        &&sh.length===1&&sh[0].title==='Renew the FD'&&JSON.stringify(sh[0].days)==='[0]';
      return JSON.stringify({ok,why:'reminders: '+W.join(' / ')+'; shell '+JSON.stringify(sh.map(r=>[r.title,r.days]))})`);
    await check('p3-files: NPS turns old on the same day in flNext, its ledger row and fresh(); a repeated label is named in full', `${S}
      const h=state.holdings.find(x=>x.cls==='nps'), f=fresh(h), r={kind:'nps',to:f.at,at:Date.now(),sum:[]}, t=flNextOf(r).t, due=dayMs(f.at)+f.limit*864e5;
      const g=state.holdings.find(x=>x.cls==='gold'), g2=Object.assign({},g,{id:'g2x',name:'Gold bonds 2031',gtype:'sgb'}); const L=flLabels([g,g2,g]);
      const ok=t===due&&L.length===2&&new Set(L).size===2&&flLabels([g]).length===1;
      return JSON.stringify({ok,why:'NPS by '+new Date(t).toDateString()+' (limit '+f.limit+'); labels '+L.join(' | ')})`);
  }
  /* ---- p3-files end ---- */

  /* p4-engine */
  { const FX = require('./fixtures/mix-madeup.js');
    const FAMS = `const FAMS={sample:()=>{state=sample()},single:()=>{${FX.single}},retired:()=>{${FX.retired}},big:()=>{${FX.big}},
      parent:()=>{state=sample(); state.sample=false; const m=state.members.find(x=>x.rel==='parent'); m.name='Made-up Ammamma'; state.applies={care:{[m.id]:{on:true,mo:25000,at:75,yrs:15}}}},
      empty:()=>{${FX.empty}}};`;
    await check('p4-engine: ONE retirement answer: needs() = drRet() on six made-up families; the Retirement tiles, verdict, Home, Check-up and Year by year show it; the draw block’s disagree note never appears', `${FAMS}
      const out=[], bad=[];
      for(const k in FAMS){FAMS[k](); const n=needs(); if(!n){tab='needs'; sub.needs='retire'; render(); const t=document.querySelector('#main').innerText; if(/NaN|undefined/.test(t)||drRet()!==null) bad.push(k+' empty'); out.push(k+' none'); continue}
        const X=drRet(), R=workPlan().R, sim=simulate({months:(n.yrs+n.span)*12,skipRE:true,adj:n.adj});
        if(n.proj!==X.likely||n.corpus!==X.aim||Math.abs(n.gap-(X.aim-X.likely))>1e-6||Math.abs(sim.nom[R]-X.likely)>1e-6*X.likely) bad.push(k+' figures');
        tab='needs'; sub.needs='retire'; render(); const el=document.getElementById('needsOut'), t=el.innerText;
        if(!t.includes(fmt(n.proj))||!t.includes(fmt(n.corpus))||(X.ok?!/✓ On track/.test(t):!/⚠ Short by/.test(t))||el.querySelector('.dr-vn')||/NaN|undefined/.test(t)) bad.push(k+' page');
        const c=healthChecks().find(x=>x.key==='ret'); if(!c||c.have!=='Likely to have '+fmt(n.proj)||c.ok!==(n.gap<=0)) bad.push(k+' check-up');
        if(!needsTile().includes(Math.min(999,Math.round(n.proj/n.corpus*100))+'%')) bad.push(k+' home');
        const Y=lifeYears(); if(Y&&((Y.out?Y.out.y:null)!==(n.out?YEAR+Math.ceil(n.out/12):null))) bad.push(k+' year by year '+(Y.out&&Y.out.y)+' vs '+n.out);
        out.push(k+' '+fmt(n.proj)+'/'+fmt(n.corpus)+(X.ok?' ok':' short'))}
      return JSON.stringify({ok:!bad.length,why:(bad.length?'bad: '+bad.join(', ')+' · ':'')+out.join(' · ')})`);
    await check('p4-engine: the path with the same steps runs out exactly when the answer says short (sample and single earner, spending from 70% to 160%)', `${FAMS}
      const bad=[], seen={s:0,o:0};
      for(const k of ['sample','single']) for(const f of [.7,.85,1,1.15,1.3,1.45,1.6]){FAMS[k](); for(const e of state.expenses) e.amount*=f; const n=needs(); if(!n) continue;
        if(Math.abs(n.gap)<.02*n.corpus) continue; if((n.out===null)!==(n.gap<=0)) bad.push(k+' ×'+f+' gap '+fmt(n.gap)+' out '+n.out); if(n.gap>0) seen.s++; else seen.o++}
      return JSON.stringify({ok:!bad.length&&seen.s>0&&seen.o>0,why:bad.join('; ')||seen.o+' on track, '+seen.s+' short, each agreeing with its path'})`);
    await check('p4-engine: the Retirement page explains each step: how-it-was-worked-out sheets end on needs(), the market test and yardstick run the same path', `${FAMS} FAMS.sample();
      const n=needs(), A=h4RetLikely(), m=A.math.join(' '), mc=monteCarlo({months:(n.yrs+n.span)*12,skipRE:true,adj:n.adj}), R=workPlan().R;
      tab='needs'; sub.needs='retire'; render(); const t=document.getElementById('needsOut').innerText, y=(document.getElementById('ydOut')||{}).innerText||'';
      const ok=m.includes(fmt(n.raw.proj))&&m.includes(fmt(n.proj))&&/employer’s PF share/.test(m)&&!!document.querySelector('#needsOut [data-h4="ret.likely"]')&&t.includes(mc.lasted>=1?'10 times in 10':mc.lasted>.95?'more than 9 times in 10':'about '+Math.min(9,Math.max(1,Math.round(mc.lasted*10)))+' time')&&y.includes(fmt(n.corpus))&&!/does not count/.test(t);
      return JSON.stringify({ok,why:'one pool '+fmt(n.raw.proj)+' → '+fmt(n.proj)+'; market test '+Math.round(mc.lasted*300)+' of 300; p10 then '+fmt(mc.p10[R])})`);
    await check('p4-engine: a pension is taken off retirement spending like rent (retired couple on a ₹65,000 pension): Retirement, Year by year, the aim sheet', `${FAMS} FAMS.retired();
      const S=retSpend(), n=needs(), Y=lifeYears(), A=h4RetAim(); tab='needs'; sub.needs='retire'; render(); const t=document.getElementById('needsOut').innerText;
      const ok=S.pen===65000&&S.base===(110000-65000)*12&&n.pen===65000&&/* p4-engine fix: living stays whole and the pension shows as money in */Math.abs(Y.rows[0].living-(S.base+65000*12)-n.adj.med[0])<1&&Math.abs(Y.rows[0].penIn-65000*12-n.adj.nps[0])<1&&Math.abs(Y.rows[0].fromSav-(Y.rows[0].living-Y.rows[0].penIn))<1&&/pension ₹65,000 a month/.test(t)&&t.includes('less '+fmt(65000)+' pension')&&A.in.some(r=>r[0]==='Pension coming in')&&A.math[0].includes('− pension '+fmt(65000*12))&&n.out===null;
      FAMS.sample(); const s0=retSpend(); state.incomes.push({id:'pz',type:'pension',name:'Made-up pension',amount:20000,freq:'m'}); const s1=retSpend();
      return JSON.stringify({ok:ok&&s0.pen===0&&s1.base===s0.base-240000,why:'spending from savings '+fmt(S.base)+' a year (₹1.1 L − ₹65,000 a month); likely '+fmt(n.proj)+' vs aim '+fmt(n.corpus)})`);
    await check('p4-engine: one-off money arrives at the start of its month (a retired family with nothing saved is not short in month 1) and swings like the family’s own mix', `
      state=defaults(); state.sample=false; state.members=[{id:'a',name:'Made-up Retired',rel:'self',birth:YEAR-70,retire:60,income:0}]; state.expenses=[{id:'e',name:'Household',amount:50000,kind:'essential',owner:''}];
      const ev=[{year:YEAR,amt:50*LAKH}], s=simulate({months:24,skipRE:true,events:ev}), s0=simulate({months:24,skipRE:true});
      const mc=monteCarlo({months:120,skipRE:true,events:ev}), spread=mc.p90[120]-mc.p10[120];
      state.holdings=[{id:'f',owner:'a',cls:'fd',name:'FDs',value:10*LAKH,monthly:0}]; const mf=monteCarlo({months:120,skipRE:true,events:ev}), fdSpread=mf.p90[120]-mf.p10[120];
      state.holdings=[{id:'g',owner:'a',cls:'eqmf',name:'Index funds',value:10*LAKH,monthly:0}]; const me=monteCarlo({months:120,skipRE:true,events:ev}), eqSpread=me.p90[120]-me.p10[120];
      const ok=s.out===null&&s0.out===1&&spread>0&&fdSpread<1&&eqSpread>spread*.5;
      return JSON.stringify({ok,why:'out '+s.out+' (none: '+s0.out+'); 10-year spread with no savings '+fmt(spread)+', FDs only '+fmt(fdSpread)+', index funds only '+fmt(eqSpread)})`);
    await check('p4-engine: insLife keeps term cover until a lifelong care fund is built (Insurance › Life says ends too early; the life note no longer says it is not counted)', `${FAMS} FAMS.sample();
      const me=state.members[0], kid=state.members.find(m=>m.rel==='child'); for(const p of state.policies) if(p.owner===me.id&&(p.type==='term'||p.type==='endow')) p.endYear=YEAR+27;
      const x=()=>protection().life.find(z=>z.m.id===me.id), T0=insLife(x()), V0=insLifeVerdict(T0);
      state.applies={sn:{[kid.id]:{on:true,mo:30000,until:85}}}; state.goals.push({id:'cf',owner:kid.id,name:'Care fund for Child',today:3*CR,year:YEAR+32,infl:0,lf:'sn:'+kid.id});
      const T1=insLife(x()), V1=insLifeVerdict(T1); tab='guide'; sub.guide='apply'; render(); const pg=document.querySelector('#main').innerText;
      const ok=T0.careY===0&&V0.t!=='Ends too early'&&T1.careY===YEAR+32&&T1.endY>=YEAR+32&&V1.t==='Ends too early'&&V1.d.includes(String(YEAR+32))&&/care fund/.test(V1.d)&&!/does not count this yet/.test(pg)&&/Insurance › Life counts this/.test(pg);
      return JSON.stringify({ok,why:V0.t+' → '+V1.t+': '+V1.d.replace(/<[^>]+>/g,'')})`);
    /* p4-engine review fixes (Wave 4) */
    await check('p4-engine: Growth runs Retirement’s path: “Investments when the salary stops” is needs()’ likely (sample, single earner with goal pots, big family, parent to care for)', `${FAMS}
      const bad=[], out=[];
      for(const k of ['sample','single','big','parent']){FAMS[k](); const n=needs(); scope=''; tab='proj'; render(); const T=[...document.querySelectorAll('#projOut .tile')].find(x=>/Investments when the salary stops/.test(x.innerText));
        const v=T&&T.querySelector('.v').textContent.trim(), t=document.getElementById('projOut').innerText;
        if(v!==fmt(n.proj)) bad.push(k+' tile '+v+' vs '+fmt(n.proj)); if(/NaN|undefined/.test(t)) bad.push(k+' NaN');
        const R=workPlan().R, s=simulate({adj:n.adj}); if(Math.abs(s.pool[R]-n.proj)>1e-6*n.proj) bad.push(k+' path');
        out.push(k+' '+v)}
      return JSON.stringify({ok:!bad.length,why:(bad.length?'bad: '+bad.join(', ')+' · ':'')+out.join(' · ')})`);
    await check('p4-engine: one month-to-year rule for running out: Retirement, Year by year, Growth and the scenarios say the same year (single earner)', `${FAMS} FAMS.single();
      const n=needs(), y=YEAR+Math.ceil(n.out/12), Y=lifeYears(); tab='needs'; sub.needs='retire'; render(); const t=document.getElementById('needsOut').innerText;
      scope=''; tab='proj'; render(); const g=document.getElementById('projOut').innerText; const F=scFigures();
      const ok=n.out!==null&&t.includes('run out in '+y)&&Y.out.y===y&&(n.out>planYears()*12||g.includes('run out in '+y))&&(!F||F.outYr==null||F.outYr===y);
      /* Growth shows it only within “Years to look ahead”: look further to see it there too */
      state.levers.horizon=60; scope=''; tab='proj'; render(); const g2=document.getElementById('projOut').innerText;
      return JSON.stringify({ok:ok&&g2.includes('run out in '+y),why:'runs out in '+y+' (month '+n.out+'); scenarios '+(F&&F.outYr)})`);
    await check('p4-engine: the yardstick and the SWP fold agree with the headline (sample, single, big, retired): years of living spending, the fold chip says what its card says', `${FAMS}
      const bad=[], out=[];
      for(const k of ['sample','single','big','retired']){FAMS[k](); const n=needs(), Ys=engYears(n); tab='needs'; sub.needs='retire'; render(); const y=document.getElementById('ydOut');
        if(Math.abs(Ys.aim-n.raw.corpus/n.annual)>1e-9) bad.push(k+' aim');
        if((Ys.of(n.proj)>=Ys.aim-1e-9)!==(n.gap<=0)) bad.push(k+' path vs aim');
        const f=[...y.querySelectorAll('details.fold')].find(d=>/How fast to take money out/.test(d.querySelector('summary').innerText)), ch=f&&f.querySelector('.in .yd-line .gl-chip'), st=f&&f.querySelector('summary .fst');
        if(!f||!ch||!st||(ch.classList.contains('good')?!/Lasts/.test(st.textContent):!/Runs short/.test(st.textContent))) bad.push(k+' swp chip');
        const lg=f&&(f.querySelector('.yd-lg span')||{}).textContent||'', S=drShare(); if(S&&!lg.includes(drP(S.trim))) bad.push(k+' trim '+lg+' vs '+drP(S.trim));
        out.push(k+' '+trim(Ys.aim)+'×/'+trim(Ys.of(n.proj))+'× '+(st&&st.textContent))}
      return JSON.stringify({ok:!bad.length,why:(bad.length?'bad: '+bad.join(', ')+' · ':'')+out.join(' · ')})`);
    await check('p4-engine: an NPS pension larger than a year’s spending is counted only up to that year’s spending and medical costs (sample, spending ×0.15, NPS ×6)', `${FAMS} FAMS.sample();
      for(const e of state.expenses) e.amount*=.15; for(const h of state.holdings) if(h.cls==='nps'){h.value*=6; h.monthly*=6}
      const n=needs(), X=drRet(), i=state.levers.inflation/100; let under=0; n.adj.flows.forEach((v,j)=>{if(n.annual*Math.pow(1+i,j)+v< -1) under++});
      const ok=under===0&&X.pen.pv<X.A.penPV-1&&Math.abs(n.corpus-(n.raw.corpus-X.pen.pv+X.M.pv))<1&&n.eng.pen===X.pen.pv;
      return JSON.stringify({ok,why:'pension counted '+fmt(X.pen.pv)+' of '+fmt(X.A.penPV)+'; years below zero '+under})`);
    await check('p4-engine: wording: “Money for living and goals”, the pension note, a pension above spending, Work optional nets the pension, 0 notes', `${FAMS} FAMS.single();
      const n=needs(); tab='needs'; sub.needs='retire'; render(); const t=document.getElementById('needsOut').innerText;
      const a=n.goalsAfter>=1&&/Money for living and goals/.test(t)&&/No rent or pension added yet/.test(t);
      FAMS.retired(); const f=fire(); state.incomes[0].amount=150000; render(); const r=document.getElementById('needsOut').innerText;
      const b=f.pen===65000*12&&/nothing is left for your investments to pay/.test(r)&&/₹40,000 a month above your expenses is not counted as savings/.test(r)&&!/Add them in Income/.test(r);
      FAMS.empty(); tab='needs'; sub.needs='retire'; render(); const e=document.querySelector('#main').innerText, c=!/\\b0 note for/.test(e)&&!/NaN|undefined/.test(e);
      return JSON.stringify({ok:a&&b&&c,why:[a,b,c].join(' ')})`);
  }
  /* ---- p4-engine end ---- */
  /* p4-agree: the same figure on every screen (Wave 4). Six made-up families: desktop/fixtures/agree-madeup.js */
  { const FX = require('./fixtures/agree-madeup.js'), FAM = Object.keys(FX);
    const TXT = `const FMT0=window.fmt; const T=(t,s)=>{kpOpen=false;editing=null;tab=t;if(s)sub[t]=s;render();return document.getElementById('main').innerText.replace(/[\\u00a0\\u202f]/g,' ')}, fmt=x=>FMT0(x).replace(/[\\u00a0\\u202f]/g,' ');`;
    await check('p4-agree: agInv() on the sample: all investments ₹65 L and jewellery ₹5 L; put in ₹45.8 L, worth ₹60 L, gain ₹14.2 L (31.0%) on 8 holdings; ≈5.8% a year', `${S}
      const A=agInv('');
      const ok=A.W===65e5&&A.J===5e5&&Math.round(A.put)===45.8e5&&A.worth===60e5&&Math.round(A.gain)===14.2e5&&A.n===8&&A.of===8&&agPct(A)==='31.0%'&&Math.abs(A.rate*100-5.8)<.1;
      return JSON.stringify({ok,why:fmt(A.W)+' + '+fmt(A.J)+' jewellery; '+fmt(A.put)+' → '+fmt(A.worth)+', '+agPct(A)+', '+(A.rate*100).toFixed(2)+'% a year'})`);
    await check('p4-agree: six families: Home, Investments (tiles, total line, yearly-return card) and Ask Roots show one total, one gain, one % and one yearly rate', `${TXT}
      const out=[], bad=[];
      for(const f of ${JSON.stringify(FAM)}){ ({${FAM.map(k => `${k}:()=>{${FX[k]}}`).join(',')}})[f]();
        const A=agInv(''), home=T('dash',''), inv=T('data','assets'), ask=askContext().replace(/[\\u00a0\\u202f]/g,' '), g=fmt(Math.abs(A.gain)), p=agPct(A), rate=A.rate!=null?trim(Math.abs(rt1(A.rate*100)))+'%':null;
        const T2=ownTiles(state.holdings.filter(h=>h.cls!=='realestate')), tp=T2.reduce((s,t)=>s+t.P,0), tv=T2.reduce((s,t)=>s+t.V,0), tw=T2.reduce((s,t)=>s+t.W,0);
        const want=!A.n?[!/Profit or loss so far/.test(home)]:[
          home.includes((A.gain>=0?'▲ Up ':'▼ Down ')+p), !rate||home.includes(rate+' a year'),
          inv.includes('All investments '+fmt(A.W)), inv.includes('For the '+fmt(A.worth)+' where a gain can be shown: put in '+fmt(A.put)), inv.includes((A.gain>=0?'▲ ':'▼ ')+g),
          inv.includes('Put in '+fmt(A.put)+' · worth now '+fmt(A.worth)), inv.includes('('+p+' in all'), !rate||inv.includes(rate),
          Math.abs(tp-A.put)<1&&Math.abs(tv-A.worth)<1&&Math.abs(tw-A.W)<1,
          ask.includes('All investments '+fmt(A.W)), ask.includes('put in '+fmt(A.put)+', worth '+fmt(A.worth)), ask.includes('('+p+')'), !rate||ask.includes(rate+' a year')];
        if(want.some(x=>!x)) bad.push(f+': '+want.map((x,i)=>x?'':i).filter(String).join('/'));
        out.push(f+' '+(A.n?fmt(A.put)+'→'+fmt(A.worth)+' '+p+(rate?' '+rate:''):'none'))}
      return JSON.stringify({ok:!bad.length,why:(bad.length?'differs: '+bad.join('; ')+' · ':'')+out.join(', ')})`);
    await check('p4-agree: Home’s Profit or loss card lists the same holdings and total as agInv() (no jewellery, savings or money lent)', `${S}
      const A=agInv(''), d=document.createElement('div'); d.innerHTML=gainCard(SH()); const t=d.innerText||d.textContent, rows=d.querySelectorAll('tr[data-edit]').length;
      const ok=rows===A.n&&t.includes('You put in '+fmt(A.put)+'. It is worth '+fmt(A.worth))&&!/Gold jewellery|Savings account|Loan to a cousin/.test(t);
      return JSON.stringify({ok,why:rows+' rows; '+t.slice(0,90)})`);
    await check('p4-agree: loanInfo() counts only what is left in the last EMI, so Loans and Pay early or invest show one interest figure (sample, the carer’s car loan, the big family)', `${TXT}
      const out=[], bad=[];
      for(const f of ['sample','carer','big']){ ({sample:()=>{${FX.sample}},carer:()=>{${FX.carer}},big:()=>{${FX.big}}})[f]();
        for(const l of state.loans){const a=loanInfo(l), s=plSim(+l.balance,+l.rate,+l.emi); if(a.n!==s.n||Math.abs(a.interest-s.interest)>1||!(a.last>0&&a.last<=l.emi)) bad.push(f+' '+l.name+' '+a.interest+' vs '+s.interest); out.push(f+' '+l.name+' '+fmt(a.interest))}
        const lo=T('data','loans'), pp=T('data','prepay'), L0=plLoans()[0], i0=loanInfo(L0).interest;
        if(!lo.includes('interest left '+fmt(i0))||!pp.includes('of '+fmt(i0))) bad.push(f+' screens')}
      return JSON.stringify({ok:!bad.length,why:(bad.join('; ')||'')+' '+out.join(', ')})`);
    await check('p4-agree: mbCells() with pay but no spending typed: step 1 waits for spending; no step quotes a left-over; Check-up says to add spending', `${TXT} ${FX.carer}
      const C=mbCells(), F=agFree(), cf=C.find(c=>c.k==='cf'), t=T('sugg','check'), lo=document.querySelector('.mb-lo-card');
      const ok=!F.spent&&F.free===0&&F.inc>0&&cf.st==='na'&&/Add your monthly spending/.test(cf.line)&&C.every(c=>!/left-over/.test(String(c.act||'')))&&mbSum().free===0&&lo&&/Add your monthly spending/.test(lo.innerText)&&!/left over a month/.test(t);
      return JSON.stringify({ok,why:'step 1: '+cf.line+' · '+(lo?lo.innerText.replace(/\\s+/g,' ').slice(0,90):'no card')})`);
    await check('p4-agree: the emergency step never asks more a month than is left over: ₹4,250 free → ₹4,250 a month for about 7 years, the same words on Check-up, Your plan and the how panel', `${TXT} state=sample(); state.expenses.push({id:uid(),name:'Made-up extra spending',amount:90000,kind:'lifestyle',owner:''});
      const F=agFree(), ef=mbCells().find(c=>c.k==='ef'), Y=ypLines(), y=Y.L.find(x=>x.k==='ef'), H=h4Ef(), m=JSON.stringify(H&&H.math||'');
      const ok=F.free===4250&&ef.use===4250&&/Put ₹4,250 a month of your ₹4,250 left-over/.test(ef.act)&&/for about 7 years/.test(ef.act)&&y&&/for about 7 years/.test(y.d)&&/for about 7 years/.test(m);
      const s0=(state=sample(), mbCells().find(c=>c.k==='ef'));
      return JSON.stringify({ok:ok&&/Put ₹35,000 a month of your ₹94,250 left-over .* for 10 months/.test(s0.act),why:ef.act+' | sample: '+s0.act})`);
    await check('p4-agree: a retired couple: step 1 speaks of the pension and other income, the gap comes from savings; life cover is not needed; Our steps keeps its savings step', `${TXT} ${FX.retired}
      const C=mbCells(), cf=C.find(c=>c.k==='cf'), life=C.find(c=>c.k==='life'), t=T('sugg','check'), O=osSteps(), all=JSON.stringify(O.all.map(x=>x.t));
      const parts=[agFree().retired,/pension and other income/.test(cf.act),!/take-home/.test(cf.act+cf.line),cf.word==='From savings',life.st==='ok',life.word==='Not needed',/no pay to replace/.test(life.line),/Plan how the savings pay/.test(all),!/take-home pay/.test(t.split('MORE CHECKS')[0])];
      const ok=agFree().retired&&/pension and other income/.test(cf.act)&&!/take-home/.test(cf.act+cf.line)&&cf.word==='From savings'&&life.st==='ok'&&life.word==='Not needed'&&/no pay to replace/.test(life.line)&&/Plan how the savings pay/.test(all)&&!/take-home pay/.test(t.split('MORE CHECKS')[0]);
      return JSON.stringify({ok,why:cf.line+' · '+life.line+' · '+parts.join()})`);
    await check('p4-agree: the goal cells 5–7 have one name each on Check-up, Home, Your plan and Ask Roots ("Goals 3 to 7 years away")', `${TXT} ${FX.sample}
      const C=mbCells(), names=['near','mid','far'].map(k=>C.find(c=>c.k===k).t), ck=T('sugg','check'), ask=askContext();
      const ok=names.join('|')==='Goals under 3 years away|Goals 3 to 7 years away|Goals 7 or more years away'&&ck.includes('6 · Goals 3 to 7 years away')&&!/Goals in 3 to 7 years|Goals 7\\+ years away|Goals within 3 years/.test(ck)&&/Car upgrade 2030 \\(Goals 3 to 7 years away;/.test(ask)&&!/In some time, 3 to 7 years/.test(ask);
      return JSON.stringify({ok,why:names.join(' · ')})`);
    await check('p4-agree: Check-up’s left-over card gives out the money as Your plan does: the same Still free (sample ₹5,710, ₹1,585 after health cover; p4-e2e-owe: the life premium covers every earner’s gap) on Check-up, Your plan and Income & spending', `${TXT}
      const out=[], bad=[];
      for(const f of ['sample','single','big','retired']){ ({sample:()=>{${FX.sample}},single:()=>{${FX.single}},big:()=>{${FX.big}},retired:()=>{${FX.retired}}})[f]();
        const Y=ypLines(), ck=T('sugg','check'), lo=document.querySelector('.mb-lo-card'), lt=lo?lo.innerText.replace(/[\\u00a0\\u202f]/g,' '):'', yp=T('needs','plan'), short=Math.round(Y.need-Y.free);
        const idle=agFree().idle, want=idle<0?lt.includes(fmt(-idle))&&!lt.includes('Still free')&&yp.includes((agFree().retired?'From savings each month':'Past what comes in')+'\\n'+fmt(-idle))&&!yp.includes('Free each month'):short>0?lt.includes('Short each month')&&lt.includes(fmt(short)):lt.includes('Still free\\n'+fmt(Y.rem))&&yp.includes(fmt(Y.rem));
        const X=spSafe(); if(X&&X.health.mo>0&&X.P.rem>0&&short<=0&&!lt.includes(X.free>=0?fmt(X.free)+' is free':'it is '+fmt(-X.free)+' short')) bad.push(f+' health');
        if(!want) bad.push(f); out.push(f+' '+(idle<0?'past income '+fmt(-idle):short>0?'short '+fmt(short):'free '+fmt(Y.rem)))}
      ${FX.sample} const X=spSafe(), sm=T('flow','sum');
      return JSON.stringify({ok:!bad.length&&Math.round(ypLines().rem)===5710&&X.free===1585/* 5410 → 5710, 1285 → 1585 (p4-rule-cover: ₹300 less life premium a month) */&&sm.includes('Still free, after health cover\\n'+fmt(X.free)),why:(bad.length?'differs: '+bad.join(', ')+' · ':'')+out.join(', ')})`);
    await check('p4-agree: one tax line: taxAsOf() is "As of FY 2026-27 · to check with a CA."; no screen says "July 2024 budget" or "until you sell"', `${TXT} ${FX.sample}
      state.goals[0].year=YEAR+2; const fd=state.holdings.find(h=>h.cls==='eqmf'); fd.goal=state.goals[0].id; state.holdings.push({id:uid(),owner:state.members[0].id,cls:'eqmf',name:'Made-up flexi fund - Regular Plan - IDCW',value:2e5,monthly:0,invested:1.5e5,fundPlan:'regular',fundOpt:'idcw',asOf:Date.now()});
      const pages=[['needs','goals'],['data','funds'],['data','mix'],['sugg','todo'],['needs','plan'],['dash','']], t=pages.map(p=>T(p[0],p[1])).join('\\n')+askContext();
      const ok=taxAsOf()==='As of FY 2026-27 · to check with a CA.'&&!/July 2024 budget|until you sell|check before acting|Selling may mean/.test(t)&&/When suggesting moving money or taking it out, add: As of FY 2026-27/.test(askContext());
      return JSON.stringify({ok,why:taxAsOf()})`);
    await check('p4-agree: long names: Retirement’s lead and its how-long-it-lasts lines use first names (“Lakshmi stops last”, “till Lakshmi is …”)', `${TXT} ${FX.big}
      const RI=retireInfo(), r=T('needs','retire'), y=ydHTML().replace(/<[^>]+>/g,' ');
      const ok=/Lakshmi stops last; Venkata stops in/.test(RI.lastTxt)&&!/Chakravarthula stops/.test(r)&&/Lakshmi is \\d+/.test(y)&&!/Lakshmi Naga|Sri Venkata Satya/.test(y);
      return JSON.stringify({ok,why:RI.lastTxt})`);
    await check('p4-agree: six families and every screen: no NaN, undefined or [object in the text, and the Home and Check-up next step are the same cell', `${TXT}
      const R=[['dash',''],['data','assets'],['data','loans'],['data','prepay'],['flow','sum'],['needs','plan'],['needs','retire'],['needs','fire'],['sugg','check'],['sugg','todo']], bad=[];
      for(const f of ${JSON.stringify(FAM)}){ ({${FAM.map(k => `${k}:()=>{${FX[k]}}`).join(',')}})[f]();
        for(const [t,s] of R){const x=T(t,s); if(/NaN|undefined|\\[object|Infinity/.test(x)) bad.push(f+' '+t+'/'+s)}
        const S=mbSum(), h=T('dash',''); if(S.next&&!h.includes('Your next step · '+S.next.n+' of 11 in the money box')) bad.push(f+' next step')} /* p4-e2e-home: Home and Check-up name the step the same way */
      return JSON.stringify({ok:!bad.length,why:bad.join(', ')||'clean'})`);
    await check('p4-agree (review): Ask Roots’ Each month line follows agFree(): carer (no spending) gives no left-over figure; retired says the ₹14,833 comes from savings; single says ₹83,000 more than comes in; sample quotes the money box’s free', `${TXT}
      const out=[], bad=[];
      for(const f of ['carer','retired','single','sample']){ ({carer:()=>{${FX.carer}},retired:()=>{${FX.retired}},single:()=>{${FX.single}},sample:()=>{${FX.sample}}})[f]();
        const F=agFree(), a=askContext().replace(/[\u00a0\u202f]/g,' '), ln=(a.match(/- Each month:[^\\n]*/)||[''])[0];
        const ok=!F.spent?/NO left-over figure/.test(ln)&&!/NOT YET INVESTED|Spend-it/.test(ln):F.idle<0?ln.includes(fmt(-F.idle)+' a month MORE than comes in')&&(!F.retired||ln.includes('comes from savings'))&&!/NOT YET INVESTED/.test(ln):ln.includes('NOT YET INVESTED '+fmt(F.free))&&F.free===mbSum().free;
        if(!ok) bad.push(f+': '+ln); out.push(f+' '+(F.spent?F.idle<0?'past '+fmt(-F.idle):'free '+fmt(F.free):'no spending'))}
      return JSON.stringify({ok:!bad.length,why:(bad.join(' | ')||'')+' '+out.join(', ')})`);
    await check('p4-agree (review): the cash-flow cell, Pay early or invest and Income & spending never show a left-over the money box does not (single: ₹91,000 more than comes in; carer: add spending, no “All within”, no “not yet invested”)', `${TXT}
      const bad=[]; ${FX.single}
      const cf=mbCells().find(c=>c.k==='cf'); /* p4-e2e-flow: ₹83,000 → ₹91,000: the spouse does not work, so her own ₹8,000 NPS is paid from take-home, not cut from salary */ if(!/^₹91,000 a month more than comes in/.test(cf.line.replace(/[\u00a0\u202f]/g,' '))) bad.push('single cf: '+cf.line);
      const pp1=T('data','prepay'); if(/₹0 a month is still free/.test(pp1)||!/₹91,000 a month more goes out than comes in/.test(pp1)) bad.push('single prepay');
      ${FX.carer}
      const pp=T('data','prepay'), sm=T('flow','sum');
      if(!/Add your monthly spending to see what is free each month/.test(pp)||/still free today/.test(pp)) bad.push('carer prepay');
      if(/not yet invested|All within/.test(sm)||!/Add your monthly spending/.test(sm)) bad.push('carer summary');
      ${FX.retired}; const lc=T('sugg','check'); if(/EMIs, premiums and investing past/.test(lc)) bad.push('retired side card names EMIs with no loan');
      return JSON.stringify({ok:!bad.length,why:bad.join(' | ')||'single, carer and retired agree'})`);
    await check('p4-agree (review): the Family Report counts the money box as Home and Check-up do (sample 4 of 11 filled; its Check-up table lists the 11 steps)', `${TXT}
      const out=[], bad=[];
      for(const f of ['sample','carer','retired']){ ({sample:()=>{${FX.sample}},carer:()=>{${FX.carer}},retired:()=>{${FX.retired}}})[f]();
        const S=mbSum(), d=document.createElement('div'); d.innerHTML=reportHTML(); const t=(d.innerText||d.textContent).replace(/[\u00a0\u202f]/g,' '), ck=T('sugg','check');
        if(!t.includes('Money box: '+S.filled+' of 11')||/essentials in place/.test(t)||!ck.includes(S.filled+' of 11 filled')||!t.includes('11 · Will')) bad.push(f); out.push(f+' '+S.filled+' of 11')}
      return JSON.stringify({ok:!bad.length,why:(bad.length?'differs: '+bad.join(', ')+' · ':'')+out.join(', ')})`);
    await check('p4-agree (review): one name per goal group: agGoalT() is P3S_GOALT and the Goals page headings; long names are first names in Retirement’s ages and the Life and Will cells (big family)', `${TXT} ${FX.sample}
      const g=T('needs','goals'), same=['near','mid','far'].every(k=>agGoalT(k)===P3S_GOALT[k]);
      ${FX.big}; const r=T('needs','retire'), C=mbCells(), lw=['life','will','med'].map(k=>{const c=C.find(x=>x.k===k); return c.line+' '+c.act+' '+c.gap}).join(' ');
      const ok=same&&/Goals 3 to 7 years away/.test(g)&&/ages then: Venkata \\d+, Lakshmi \\d+/.test(r)&&!/Sri \\d|Sri Venkata/.test(r)&&!/Satya|Prasanna|Vikramaditya/.test(lw);
      return JSON.stringify({ok,why:(r.match(/ages then: [^\\n·]*/)||[''])[0]+' · '+lw.slice(0,120)})`);
  }
  /* ---- p4-agree end ---- */
  /* ---- p4-home: Home's "Worth a look" (3 lines at most, watch-outs first), Check-up's fold, the Look closer card, the palette ---- */
  { const FX = require('./fixtures/mix-madeup.js');
    const RANK = `const rk={bad:0,mid:1,info:2,ok:3}, sorted=a=>a.every((x,i)=>!i||rk[a[i-1].w]<=rk[x.w]), junk=t=>/NaN|undefined|Infinity|\\[object/.test(t), words=t=>/\\b(buy|sell|selling|sold|best|recommended)\\b/i.test(t);`;
    await check('p4-home: sample: 3 lines on Home, watch-outs first, the stress test named, "See all" counts the rest', `${S}${RANK}
      hmStressWord(true); const X=hmLooks(); render(); const el=document.querySelector('.hm-look'), rows=el?el.querySelectorAll('.hm-lk').length:0, all=(document.querySelector('.hm-look [data-hmgo=look]')||{}).textContent||'';
      const txt=X.all.map(x=>x.h.replace(/<[^>]+>/g,'')).join(' | ');
      const ok=X.top.length===3&&rows===3&&X.top[0].k==='stress'&&X.top[0].w==='bad'&&sorted(X.all)&&X.top.every(x=>x.w!=='ok')&&all.includes('See all '+X.all.length)&&!junk(txt)&&!words(txt);
      return JSON.stringify({ok,why:X.top.map(x=>x.k+':'+x.w).join(', ')+' · '+all.trim()})`);
    await check('p4-home: an empty family has no lines and no errors; a cash-flow next step is not said twice', `${S}${RANK}
      state=defaults(); state.members=[{id:'m1',name:'You',rel:'self',dob:'1990-01-01',work:'salaried'}]; render(); const E=hmLooks(), e0=!!document.querySelector('.hm-look:not([hidden])');
      ${FX.single}; tab='dash'; hmStressWord(true); const X=hmLooks(), cf=mbSum().next&&mbSum().next.k==='cf';
      const ok=E.all.length===0&&!e0&&(!cf||!X.all.some(x=>x.k==='spend'&&x.w==='bad'));
      return JSON.stringify({ok,why:'empty '+E.all.length+' · single: next '+(mbSum().next||{}).k+', lines '+X.all.map(x=>x.k).join(',')})`);
    for (const [name, fx] of [['single earner', FX.single], ['retired couple', FX.retired], ['big family', FX.big]]) {
      await check(`p4-home: ${name}: lines ranked, at most 3 on Home, figures clean`, `${S}${RANK}
        ${fx}; tab='dash'; hmStressWord(true); const X=hmLooks(); render(); const rows=document.querySelectorAll('.hm-look .hm-lk').length, txt=X.all.map(x=>x.h.replace(/<[^>]+>/g,'')).join(' | ');
        const D=drRet(), okH=D&&D.n.proj>=D.n.corpus, ret=X.all.find(x=>x.k==='retire'), retOk=!ret||(D&&okH!==D.ok&&!/₹/.test(ret.h));
        const ok=X.all.length>0&&X.top.length<=3&&rows===X.top.length&&sorted(X.all)&&!junk(txt)&&!words(txt)&&X.all.every(x=>hmGoSpec(x.go))&&retOk;
        return JSON.stringify({ok,why:X.all.map(x=>x.k+':'+x.w).join(', ')+(retOk?'':' · the retirement line repeats or contradicts the headline')})`);
    }
    await check('p4-home: each of the 18 pages opens a page with something on it (sample and a one-person empty family)', `${W8}
      const P=hmPageList(), bad=[]; const run=async lab=>{for(const p of P){tab='dash'; render(); const G=hmGoSpec(p.k); hmGoTo(p.k); await W(60);
        const dlg=document.querySelector('#hoDlg'), main=(document.querySelector('main')||document.body).textContent||'';
        if(p.k==='ro'){ if(!dlg) bad.push(lab+':ro'); if(dlg&&dlg.close) dlg.close(); if(dlg) dlg.remove(); continue }
        if((G.t&&tab!==G.t)||main.trim().length<80) bad.push(lab+':'+p.k+'→'+tab+'/'+(sub[tab]||''))}};
      state=sample(); await run('sample');
      state=defaults(); state.members=[{id:'m1',name:'You',rel:'self',dob:'1990-01-01',work:'salaried'}]; render(); await run('empty');
      return JSON.stringify({ok:P.length===18&&new Set(P.map(p=>p.k)).size===18&&!bad.length,why:P.length+' pages'+(bad.length?' · '+bad.join(' '):'')})`);
    await check('p4-home: Check-up has the Worth a look fold and the card; Your plan has the card (no Briefs); no loan pages without a loan', `${S}
      tab='sugg'; sub.sugg='check'; render(); const f=!!document.querySelector('.cu-more .hm-lk')&&(document.body.textContent||'').includes('Worth a look'), c1=document.querySelectorAll('#hmPages [data-hmgo]').length;
      tab='needs'; sub.needs='plan'; render(); const c2=document.querySelectorAll('#hmPages [data-hmgo]').length, br=!!document.querySelector('#hmPages [data-hmgo=briefs]');
      ${FX.retired}; tab='sugg'; sub.sugg='check'; render(); const noLoan=!state.loans.some(l=>l.balance>0), c3=document.querySelectorAll('#hmPages [data-hmgo=prepay],#hmPages [data-hmgo=credit]').length;
      return JSON.stringify({ok:f&&c1===18&&c2===17&&!br&&(!noLoan||c3===0),why:'fold '+f+', Check-up '+c1+', Your plan '+c2+(br?' with Briefs':'')+', retired loan pages '+c3})`);
    await check('p4-home: an empty family\'s Check-up fold goes once the stress tests are worked out; the header never says "all in place" before', `${S}
      state=defaults(); state.members=[{id:'m1',name:'You',rel:'self',dob:'1990-01-01',work:'salaried'}]; hmStM={k:'',v:null}; tab='sugg'; sub.sugg='check'; render();
      const d0=document.querySelector('details.fold[data-acc$=":hm-look"]'), h0=d0?d0.querySelector('summary').textContent:'';
      hmStressWord(true); hmLookPatch(); const d1=document.querySelector('details.fold[data-acc$=":hm-look"]');
      return JSON.stringify({ok:!/all in place|Nothing urgent/.test(h0)&&!d1,why:'before: '+(h0||'none')+' · after: '+(d1?'still there':'gone')})`);
    await check('p4-home: the ⌘K palette finds every new page by its plain name', `${S}
      const miss=hmPageList().filter(p=>!palAll(p.l).some(r=>r.g==='Pages'&&(r.l||'').toLowerCase().includes(p.l.toLowerCase()))).map(p=>p.l);
      const E=palAll('').filter(r=>r.g==='Pages'), tgt=new Map(); let dup=[];
      for(const p of hmPageList()){const G=hmGoSpec(p.k); if(!G||!G.t||G.el) continue; const rs=E.filter(r=>r.l.endsWith(' · '+p.l)); if(rs.length>1) dup.push(p.l)}
      return JSON.stringify({ok:!miss.length&&!dup.length,why:(miss.length?'missing '+miss.join(', '):'all 18 found')+(dup.length?' · twice: '+dup.join(', '):'')})`);
  }
  /* ---- p4-home end ---- */
  /* ---- p4-e2e-check: Check-up, the Family Report and the Excel export after the end-to-end check (six made-up families) ---- */
  { const FX = require('./fixtures/agree-madeup.js'), FAM = Object.keys(FX);
    const TXT = `const FMT0=window.fmt; const T=(t,s)=>{kpOpen=false;editing=null;tab=t;if(s)sub[t]=s;render();return document.getElementById('main').innerText.replace(/[\\u00a0\\u202f]/g,' ')}, fmt=x=>FMT0(x).replace(/[\\u00a0\\u202f]/g,' ');`;
    await check('p4-e2e-check: a retired couple: no "invest 10% of pay" or "living costs within 50% of take-home" check; save and accident cover are Not needed; step 8 opens Taking money out', `${TXT} ${FX.retired}
      bkRuleList=null; const ids=bkAll().map(x=>x.id), H=healthChecks(), sv=H.find(x=>x.key==='save'), ac=H.find(x=>x.key==='acc'), rc=mbCells().find(c=>c.k==='ret'), ck=T('sugg','check');
      const ok=!ids.includes('invest10')&&!ids.includes('limits')&&!!sv&&sv.word==='Not needed'&&!!ac&&ac.word==='Not needed'&&!!rc&&/Taking money out/.test(rc.act)&&!/how much more to invest every month/.test(ck);
      return JSON.stringify({ok,why:'rules '+ids.length+', save '+(sv&&sv.word)+', acc '+(ac&&ac.word)+', step 8 '+(rc&&rc.act||'').slice(0,60)})`);
    await check('p4-e2e-check: Life changes: a 30% fall lowers the share of shares and a 20% rise raises it (sample, single, big)', `${TXT}
      const bad=[], out=[];
      for(const f of ['sample','single','big']){ ({sample:()=>{${FX.sample}},single:()=>{${FX.single}},big:()=>{${FX.big}}})[f]();
        const C=mmCards(), txt=k=>{const c=C.find(x=>x.k===k); return c?(c.you||'').replace(/<[^>]+>/g,'').replace(/[\u00a0\u202f]/g,' '):''};
        const fa=txt('fall').match(/from (\\d+)% to (\\d+)% in shares/), ri=txt('rise').match(/from (\\d+)% to about (\\d+)% in shares/);
        if(!fa||!ri||+fa[2]>=+fa[1]||+ri[2]<=+ri[1]||fa[1]!==ri[1]) bad.push(f); out.push(f+' '+(fa?fa[1]+'→'+fa[2]:'?')+' / '+(ri?ri[1]+'→'+ri[2]:'?'))}
      return JSON.stringify({ok:!bad.length,why:out.join(', ')})`);
    await check('p4-e2e-check: no spending typed (carer): the emergency card does not say Covered; To do says Roots cannot tell the money not yet invested', `${TXT} ${FX.carer}
      const dv=document.createElement('div'); dv.innerHTML=efCard(); const ef=(dv.textContent||'').replace(/[\u00a0\u202f]/g,' '), td=T('sugg','todo');
      const ok=!/Covered\\./.test(ef)&&/Add your monthly spending in Income & spending/.test(ef)&&/Roots cannot tell until your monthly spending is added/.test(td)&&!/Money not yet invested: none/.test(td);
      return JSON.stringify({ok,why:ef.replace(/\\s+/g,' ').slice(0,140)})`);
    await check('p4-e2e-check: Our steps books the same tax-free gain as Investments › Gains (sample, single, big); shares in the report and the Excel export add up to 100%', `${TXT}
      const bad=[], out=[];
      for(const f of ['sample','single','big']){ ({sample:()=>{${FX.sample}},single:()=>{${FX.single}},big:()=>{${FX.big}}})[f]();
        for(const x of osSteps().all.filter(x=>/^gain:/.test(x.k))){ const id=x.k.slice(5), tb=e2TxBook(id); const t=(x.t||'').replace(/<[^>]+>/g,'').replace(/[\u00a0\u202f]/g,' ');
          if(tb!=null&&!t.includes(fmt(tb))&&!t.includes(fmt(Math.min(tb,125000)))) bad.push(f+' '+t); out.push(f+' '+t.replace(/^.*up to /,''))}
        const xs=JSON.stringify(xlSheets()), xp=[...xs.matchAll(/"(\\d+)% of what you own"/g)].map(m=>+m[1]), xsum=xp.reduce((a,b)=>a+b,0);
        if(xp.length&&xsum!==100) bad.push(f+' excel '+xsum);
        const d=document.createElement('div'); d.innerHTML=reportHTML(); const rt=(d.textContent||'');
        if((rt.match(/11 · Family file/g)||[]).length>1) bad.push(f+' report numbering')}
      const P=e2Pcts([1,1,1]), Z=e2Pcts([0,0]);
      return JSON.stringify({ok:!bad.length&&P.reduce((a,b)=>a+b,0)===100&&Z.join()==='0,0',why:(bad.length?bad.join(' | ')+' · ':'')+out.join(', ')+' · thirds '+P.join('/')})`);
    await check('p4-e2e-check: guided setup from an empty family is a new-style record (Lock Roots stays on its step); every family and Check-up page is clean', `${TXT}
      state=defaults(); state.sample=false; state.onboard=null; const o=obNew(); const v6=o.v6===1;
      const bad=[]; for(const f of ${JSON.stringify(FAM)}){ ({${FAM.map(k => `${k}:()=>{${FX[k]}}`).join(',')}})[f]();
        for(const s of ['check','todo','review','life']){const x=T('sugg',s); if(/NaN|undefined|\\[object|Infinity|cells/.test(x)) bad.push(f+' '+s)}}
      return JSON.stringify({ok:v6&&!bad.length,why:'v6 '+v6+(bad.length?' · '+bad.join(', '):' · clean')})`);
    await check('p4-e2e-check round 2: report cover shares add to 100, first names in Tax, First steps and the NPS line, no "keep investing" with no new money, must-pay and floor explained', `${TXT}
      const bad=[], R=f=>{({${FAM.map(k => `${k}:()=>{${FX[k]}}`).join(',')}})[f](); const d=document.createElement('div'); d.innerHTML=reportHTML(); return d};
      let d=R('retired'), t=d.textContent.replace(/[\u00a0\u202f]/g,' '); const lg=[...d.querySelectorAll('.legend span')].map(x=>+((x.textContent.match(/(\\d+)%/)||[])[1]||0)), sum=lg.reduce((a,b)=>a+b,0);
      if(lg.length&&sum!==100) bad.push('cover '+sum); if(/keep investing every month/.test(t)) bad.push('keep investing'); if(!/Check-up’s ₹69,833 a month is all your must-pay costs/.test(t)) bad.push('must-pay'); if(!/The income floor of ₹41,000 a month is the interest from/.test(t)) bad.push('floor');
      if(/guardians named for children/.test(t)) bad.push('guardians');
      d=R('big'); const H=d.innerHTML, sec=k=>(H.match(new RegExp('<p class="eyebrow">\\\\d+ · '+k+'</p>[\\\\s\\\\S]*?</section>'))||[''])[0];
      if(/Sri Venkata Satya/.test(sec('Tax')+sec('First steps'))) bad.push('full name'); if(!/NPS, Venkata’s/.test(d.textContent)) bad.push('nps name');
      const S=[...H.matchAll(/class="c-foot"/g)].length; if(!S) bad.push('no foot');
      return JSON.stringify({ok:!bad.length,why:bad.join(', ')||'cover '+lg.join('/')})`);
    await check('p4-e2e-check round 2: Check-up words: health fix does not ask for a policy the family has (carer), first names in the cover note, goal money left out of the emergency ticks, empty family cards, old setup record keeps the Lock step', `${TXT}
      const bad=[], L=f=>({${FAM.map(k => `${k}:()=>{${FX[k]}}`).join(',')}})[f]();
      L('carer'); const md=mbCells().find(c=>c.k==='med'), mt=String(md.act).replace(/[\u00a0\u202f]/g,' '); if(/Get a (family|health) policy of your own/.test(mt)||!/super top-up/.test(mt)||!/₹10 L/.test(mt)) /* merge: Loans & insurance's words (Your own ₹10 L … a super top-up) */ bad.push('carer '+mt.slice(0,80));
      L('single'); const ck=T('sugg','check'); if(/Family, People/.test(ck)||/If Ananya Venkataraman-Iyer earns/.test(ck)) bad.push('single note'); const dv=document.createElement('div'); dv.innerHTML=efCard(); if(!/kept for a goal in Your plan, so not counted/.test(dv.textContent)) bad.push('ef tick');
      L('empty'); const rc=mmCards().find(c=>c.k==='retire'); if(rc&&rc.t!=='Retirement within 5 years') bad.push('empty '+rc.t); if(bkScore()!=='') bad.push('empty score');
      L('retired'); if((bkAll().find(x=>x.id==='will')||{}).chk!=='A will for each adult') bad.push('will chk');
      state=sample(); state.sample=false; state.onboard={open:false,step:'pay',done:['pay'],skip:[],hold:{},loan:{},pol:{},goal:{},ans:{},hh:'',at:Date.now()}; obOpen('lock'); const st=state.onboard.step; if(st!=='lock') bad.push('old record '+st); try{setupV=null}catch(e){} state.onboard.open=false; render();
      return JSON.stringify({ok:!bad.length,why:bad.join(' | ')||'all read right'})`);
  }
  /* ---- p4-e2e-check end ---- */
  /* ---- p4-e2e2-owe: Loans and Insurance, end-to-end round 3 ---- */
  { const FX = require('./fixtures/agree-madeup.js');
    const BAD = `const junk=t=>/NaN|undefined|Infinity|\\[object|p4-e2e2|\\/\\*/.test(t), words=t=>/\\b(buy|buying|sell|best|recommended)\\b/i.test(t);`;
    const EN = `const addE=()=>state.policies.push({id:'oe2E',owner:state.members[0].id,type:'endow',name:'Old savings policy',cover:10*LAKH,premium:48000,lfFrom:2018,lfTerm:20,lfSurr:260000,lfMat:900000,lfPu:360000}), pan=()=>{const d=document.createElement('div'); d.innerHTML=lfPolPanel(state.policies.find(p=>p.id==='oe2E')); return d.textContent};`;
    const LD = `const LD=f=>({sample:()=>{${FX.sample}},big:()=>{${FX.big}},carer:()=>{${FX.carer}},retired:()=>{${FX.retired}},single:()=>{${FX.single}}})[f]();`;
    await check('p4-e2e2-owe: keep or close: a retired couple and a family with no pay typed are not told to get a term plan first; the table says "term plan first" only with the "Do first" line; no "0%" slab', `${BAD} ${EN}
      ${FX.retired}; addE(); const r=pan(); ${FX.empty}; addE(); const e=pan();
      ${FX.carer}; addE(); state.policies.push({id:'oe2T',owner:state.members[0].id,type:'term',name:'Second term plan',cover:2*CR,premium:12000}); const c=pan();
      state=sample(); addE(); const s=pan();
      const ok=!/Do first|term plan first|have a term plan/.test(r)&&/No gap/.test(r)&&!/\\(0%\\)|after your tax\\)/.test(r)&&/no tax on it/.test(r)
        &&!/Do first|term plan first/.test(e)&&/Add pay/.test(e)&&/Covered/.test(c)&&!/term plan first/.test(c)&&(!/Do first/.test(s)||/term plan first/.test(s))&&!junk(r+e+c+s)&&!words(r+e+c+s);
      return JSON.stringify({ok,why:'retired “'+r.slice(r.indexOf('No gap'),r.indexOf('No gap')+90)+'”; empty add pay '+/Add pay/.test(e)+'; carer covered '+/Covered/.test(c)+'; sample do-first '+/Do first/.test(s)})`);
    await check('p4-e2e2-owe: one super top-up: Insurance › Health sizes it from drMed() as Check-up does (sample: the gap up to the after-45 aim); the books’ city card says the same; one unit in a premium range', `${BAD}
      state=sample(); const M=drMed(), P=protection(), d=document.createElement('div'); d.innerHTML=insHealthMore(state.policies.filter(p=>p.type==='health')); const t=d.textContent.replace(/[\\u00a0\\u202f]/g,' ');
      const ck=String((mbCells().find(c=>c.k==='med')||{}).act||'').replace(/[\\u00a0\\u202f]/g,' '), bk=String((bkAll().find(x=>x.id==='medcity')||{}).step||'').replace(/[\\u00a0\\u202f]/g,' '), f=v=>fmt(v).replace(/[\\u00a0\\u202f]/g,' ');
      const ok=M.gap>0&&t.includes(f(M.gap)+' more cover')&&t.includes(f(P.healthFam+M.gap)+' in all')&&ck.includes('of '+f(M.gap)+' over')&&bk.includes('of '+f(M.gap)+' over')&&insRange([70000,120000])==='₹0.7–1.2\\u00a0L'&&insRange([3000,6000])==='₹3,000–6,000'&&!junk(t)&&!words(t);
      return JSON.stringify({ok,why:'drMed gap '+fmt(M.gap)+', aim later '+fmt(M.aimLater)+'; books “'+bk.slice(0,70)+'”; range '+insRange([70000,120000])})`);
    await check('p4-e2e2-owe: the books’ Life cover step names every earner’s gap with the sum Loans gives (sample, big); Life’s card gives one end year; no "rule to agree" chip; the carer home-loan card says which shortfall is inside the rounding', `${BAD} ${LD}
      const out=[]; let ok=true;
      for(const f of ['sample','big']){LD(f); const E=protection().life.filter(x=>x.earning), G=E.filter(x=>x.need-x.have>0&&!owClose(x.need,x.have)), tot=G.reduce((s,x)=>s+x.need-x.have,0), st=String((bkAll().find(x=>x.id==='lifecover')||{}).step||''), hl=String((bkAll().find(x=>x.id==='homeloanterm')||{}).step||'');
        const one=G.length<2||(st.includes(fmt(tot))&&G.every(x=>st.includes(fmt(x.need-x.have)))&&(!hl||hl.includes(fmt(tot))));
        const cards=E.filter(x=>!insLife(x).pols.length&&insLife(x).gapMax).map(x=>{const T=insLife(x), V=insLifeVerdict(T); return V.d.includes('till '+T.gapEnd)&&!/at least/.test(V.d)});
        const cw=document.createElement('div'); cw.innerHTML=lfCannotCard(); const chip=!/rule to agree/.test(cw.textContent);
        if(!one||cards.includes(false)||!chip) ok=false; out.push(f+' '+(one?'ok':'step “'+st+'”')+', cards '+cards.join('/')+', chip '+chip)}
      LD('carer'); for(const h of state.holdings) if(!h.goal) h.goal='ret'; /* p4-rule-cover: the carer's savings are marked for retirement here, so Joseph's shortfall stays inside the aim's rounding as before */ const H=bkAll().find(x=>x.id==='homeloanterm')||{}, fig=String(H.fig||''); if(!/Joseph’s .* inside the aim’s rounding/.test(fig)) ok=false; out.push('carer “'+fig.slice(-70)+'”');
      LD('sample'); const hc=healthChecks().filter(c=>c.key==='life'&&c.fix&&!/yourself/.test(c.fix)); if(hc.some(c=>/term plan of your own/.test(c.fix))) ok=false;
      return JSON.stringify({ok:ok&&!junk(out.join(' ')),why:out.join(' · ')})`);
    await check('p4-e2e2-owe: Loans: the home-loan tip carries no bare tax claim; credit habits: no salary day for a retired couple, the EMI line agrees with its tick at 30% (single); Pay early: card dues first in the money box and the money put in explained', `${BAD} ${LD}
      LD('sample'); tab='data'; sub.data='loans'; render(); const ln=document.getElementById('main').textContent;
      const tip=!/has a tax benefit/.test(ln)&&/Whether its interest also lowers your tax depends on your tax regime/.test(ln)&&/as of FY 2026-27 · to check with a CA/.test(ln);
      LD('retired'); tab='data'; sub.data='loans'; render(); const rt=document.getElementById('main').textContent, sal=!/on salary day/.test(rt);
      LD('single'); tab='data'; sub.data='loans'; render(); const sg=document.getElementById('main').textContent; const em=(!/Yours are (just under )?30%/.test(sg)||/Keep EMIs at or under 30%/.test(sg))&&owe2EmiPct(.2996)==='just under 30%'&&owe2EmiPct(.25)==='25%'&&owe2EmiPct(.3)==='30%';
      const bo=owe2BoxOrder([{word:'Too low'},{word:'Missing'},{word:'Pay first'},{word:'Costly'}]).map(c=>c.word).join(',')==='Pay first,Too low,Missing,Costly';
      LD('sample'); tab='data'; sub.data='prepay'; render(); const p=prepayPlan(), pt=document.getElementById('main').textContent, left=Math.round(p.inv.put-p.X*p.base.n);
      const put=left>=1?pt.includes(fmt(p.inv.put)+' put in over '+p.base.n+' months: '+fmt(p.X)+' a month, plus '+fmt(left)):pt.includes(fmt(p.inv.put)+' put in over');
      const ok=tip&&sal&&em&&bo&&put&&!junk(ln+rt+pt)&&!words(ln+rt+pt);
      return JSON.stringify({ok,why:'tip '+tip+', retired salary day gone '+sal+', emi '+em+', box '+bo+', put in '+fmt(p.inv.put)+' (last month '+fmt(left)+') '+put})`);
    await check('p4-e2e2-owe (second fixes): keep or close says "after tax" only when the FD is taxed (retired: no tax; empty: no income typed, shown before tax and asked for); no internal "rules table" line; credit habits: no pension for a family with no pay typed; Life chart with no end year; no "rule to agree" in Retirement › Medical', `${BAD} ${EN} ${LD}
      LD('retired'); addE(); const r=pan(); ${FX.empty}; addE(); const e=pan(); state=sample(); addE(); const s=pan(), sk=owe2FdKind(polCheck(state.policies.find(p=>p.id==='oe2E')));
      const rOk=!/after your tax|FD after tax/.test(r)&&/no tax at this income/.test(r)&&/no tax on it at/.test(r);
      const eOk=!/after your tax|FD after tax|no tax on it|under the taxable limit/.test(e)&&/before any tax/.test(e)&&/no income is typed for you/.test(e);
      const sOk=sk!=='tax'||/after your tax/.test(s), rules=!/rules table/.test(r+e+s)&&/ask a CA/.test(r);
      ${FX.empty}; tab='data'; sub.data='loans'; render(); const el=document.getElementById('main').textContent, pd=!/pension/.test(el)&&owe2PayDay()==='the day your pay or income comes in';
      LD('retired'); const rp=owe2PayDay()==='the day your pension or income comes in';
      LD('big'); for(const h of state.holdings) if(!h.goal) h.goal='ret'; /* p4-rule-cover: the big family's savings now meet its aim (no chart); marked for retirement here so the chart with no end year is still drawn */ const ne=protection().life.filter(z=>z.earning&&insLife(z).pols.length&&!insLife(z).lastEnd); let ch=ne.length>0;
      for(const z of ne){const d=document.createElement('div'); d.innerHTML=insLifeCard(z); if(/stays the same till the plan ends/.test(d.textContent)||!/add the year it ends/.test(d.textContent)) ch=false}
      LD('sample'); tab='needs'; sub.needs='retire'; openAcc.add(foldId('dr-med',{})); render(); const mt=document.getElementById('main').textContent, med=!/rule to agree/.test(mt)&&/Roots’ own estimate, not a rule/.test(mt);
      const ok=rOk&&eOk&&sOk&&rules&&pd&&rp&&ch&&med&&!junk(r+e+s+el)&&!words(r+e+s);
      return JSON.stringify({ok,why:'retired '+rOk+', empty '+eOk+' (“'+e.slice(e.indexOf('An FD earns'),e.indexOf('An FD earns')+60)+'”), sample '+sk+' '+sOk+', rules '+rules+', pay day '+pd+'/'+rp+', chart '+ch+' ('+ne.length+' with no end), medical '+med})`);
  }
  /* ---- p4-e2e2-owe end ---- */
  /* ---- p4-e2e2-invest: round 3 end-to-end fixes in Investments, Property and Our money rules (made-up families: desktop/fixtures/agree-madeup.js) ---- */
  { const FX = require('./fixtures/agree-madeup.js');
    const TXT = `const tx=s=>String(s||'').replace(/<[^>]+>/g,' ').replace(/[\\u00a0\\u202f]/g,' ').replace(/\\s+/g,' ');`;
    await check('p4-e2e2-invest: Our mix never asks more funds to get new money than the level’s top count (every family); a retired couple with no SIP is offered no new kind and keeps only what it holds', `${TXT}
      const out=[], bad=[];
      for(const f of ['sample','single','carer','retired','big']){ ({sample:()=>{${FX.sample}},single:()=>{${FX.single}},carer:()=>{${FX.carer}},retired:()=>{${FX.retired}},big:()=>{${FX.big}}})[f]();
        const P=mixPlan(), R=mx7Funds(P), t=tx(R.html), m=t.match(/(\\d+) (get new money|to keep)/), n=m?+m[1]:-1, top=MX7_LV[R.lvl].n[1], adds=(t.match(/not held yet/g)||[]).length;
        if(n<0||n>Math.max(top,R.L.length)) bad.push(f+' '+n+'>'+top); if(f==='retired'&&(m[2]!=='to keep'||adds||n>R.L.length)) bad.push('retired '+m[0]+', adds '+adds);
        out.push(f+' '+R.L.length+'→'+n+' (top '+top+')')}
      return JSON.stringify({ok:!bad.length,why:(bad.length?bad.join('; ')+' · ':'')+out.join(', ')})`);
    await check('p4-e2e2-invest: single: the flexi cap fund does the large & mid cap part, so no Large & mid cap row; Fund health’s “Fewer is fine” points to Our mix', `${TXT} ${FX.single}
      bkRuleList=null; const R=mx7Funds(mixPlan()), t=tx(R.html), fc=bkAll().find(x=>x.id==='fundcount'), st=fc?tx(fc.step):'';
      const ok=!/\\+ Large & mid cap/.test(t)&&/does the job of the large & mid cap part/.test(t)&&/5 get new money/.test(t)&&/Our mix shows the kinds/.test(st);
      return JSON.stringify({ok,why:(t.match(/\\d+ get new money[^.;]*/)||[''])[0]+' · '+st.slice(0,80)})`);
    await check('p4-e2e2-invest: retired couple: How it may grow does not say “as your pay”; Family stage does not suggest a mid-cap fund; the journey’s fold year is the card’s year', `${TXT} ${FX.retired}
      tab='data'; sub.data='assets'; scope=''; render(); const HS=state.holdings, g=tx(growCard(HS)), j=tx(journeyCard(HS.filter(h=>!ownJewel(h)))), m=document.getElementById('main').innerText.replace(/[\\u00a0\\u202f]/g,' ');
      sub.sugg='mix'; const v=tx(vSugg()), fy=(m.match(/investing since (\\d{4})/)||[])[1], jy=(j.match(/investing since (\\d{4})/)||[])[1];
      const ok=!/as your pay/.test(g)&&/nothing more added/.test(g)&&!/mid-sized companies/.test(v)&&!!fy&&fy===jy;
      return JSON.stringify({ok,why:'grow: '+(g.match(/At the growth[^.]*/)||[''])[0].slice(0,110)+' · fold '+fy+' / card '+jy})`);
    await check('p4-e2e2-invest: Fund health’s cost card runs to the year the last salary stops, as Our mix and Property (single, sample, carer)', `${TXT}
      const out=[], bad=[];
      for(const f of ['single','sample','carer']){ ({single:()=>{${FX.single}},sample:()=>{${FX.sample}},carer:()=>{${FX.carer}}})[f]();
        const C=fhCosts(), R=retireInfo(), ry=Math.round(R.year); if(!C||C.retired||Math.abs(C.end-ry)>1) bad.push(f+' '+(C&&C.end)+' vs '+ry); out.push(f+' '+(C&&C.end)+'/'+ry)}
      return JSON.stringify({ok:!bad.length,why:out.join(', ')})`);
    await check('p4-e2e2-invest: this year’s step: “less tax later” adds cess, and Together is the sum of the amounts shown; Gains and Tax say nothing of a “first build”', `${TXT} ${FX.sample}
      const S=txStep(), c=1+txCessPc()/100, okS=S.live.every(r=>Math.abs(r.save-r.book*S.G.ltRate/100*c)<1); tab='data'; sub.data='gains'; render();
      const t=document.getElementById('main').innerText.replace(/[\\u00a0\\u202f]/g,' '), each=[...t.matchAll(/Less tax later, at most\\s*(?:about )?₹([\\d,]+)/g)].map(m=>+m[1].replace(/,/g,'')), tog=(t.match(/Up to (?:about )?₹([\\d,]+) less tax later/)||[])[1];
      const sum=each.reduce((a,b)=>a+b,0), ok=okS&&each.length>=2&&!!tog&&+tog.replace(/,/g,'')===sum&&!/first build/.test(t)&&!/first build/.test(tx(vTax()));
      return JSON.stringify({ok,why:'each '+each.join(' + ')+' = '+sum+', together '+tog})`);
    await check('p4-e2e2-invest: the import error card no longer says bank statements do not work; the CAS done line counts purchases as the preview does', `${TXT} ${FX.empty}
      imp={err:'Made-up error for the test.',fileName:'made-up.pdf'}; const t=tx(importCard()); imp=null; const k1=e2iTxKept({tx:178,buys:177}), k2=e2iTxKept({tx:5,buys:5}), k3=e2iTxKept({tx:3});
      const ok=/bank statements, EPF passbooks/i.test(t)&&!/Bank statements and Excel files locked with a password do not work/.test(t)&&k1==='177 purchases and 1 other transaction'&&k2==='5 purchases'&&k3==='3 transactions';
      return JSON.stringify({ok,why:k1+' · '+(t.match(/What works:[^.]*\\.[^.]*\\./)||[''])[0].slice(0,120)})`);
    await check('p4-e2e2-invest: Property for a retired couple: no “close to retirement” line, and the bigger-home check says what a loan means now', `${TXT} ${FX.retired}
      tab='data'; sub.data='prop'; scope=''; render(); document.querySelectorAll('#main details').forEach(d=>d.open=true); const t=document.getElementById('main').innerText, h=tx(lfHomeCard());
      const ok=!/close to retirement/.test(t)&&/With work stopped, avoid a new property loan/.test(t)&&/Work has stopped, so a new loan/.test(h);
      return JSON.stringify({ok,why:(h.match(/Work has stopped[^.]*/)||['no note'])[0].slice(0,90)})`);
    /* second fixes (round 3 re-test) */
    await check('p4-e2e2-invest: Fund health’s “You are here” agrees with Our mix: a retired couple with no SIP is not told to add a kind; single (level 4, Our mix level 3) is not nudged to abroad funds', `${TXT}
      const out=[], bad=[];
      for(const f of ['retired','single','sample']){ ({retired:()=>{${FX.retired}},single:()=>{${FX.single}},sample:()=>{${FX.sample}}})[f]();
        const t=tx(fundCard()), y=(t.match(/You are here: Level \\d of 5 (.*?)(?=Level 1|$)/)||[])[1]||t;
        if(f==='retired'&&(/Before adding|next step, when you are ready|adds kinds you do not hold yet/.test(t)||!/no new kind of fund is added/.test(t))) bad.push('retired');
        if(f==='single'&&(/Before adding abroad|next step, when you are ready: abroad/i.test(t)||!/Abroad funds are not part of the level/.test(t))) bad.push('single');
        out.push(f+': '+((t.match(/You are here: Level \\d of 5/)||[''])[0]))}
      return JSON.stringify({ok:!bad.length,why:(bad.length?'wrong: '+bad.join(', ')+' · ':'')+out.join('; ')})`);
    await check('p4-e2e2-invest: Family stage: a family that holds a mid or flexi cap fund is not told to add one that buys mid-sized companies (single); one that holds none still is (sample)', `${TXT}
      const r={}; for(const f of ['single','sample']){ ({single:()=>{${FX.single}},sample:()=>{${FX.sample}}})[f](); sub.sugg='mix'; r[f]=tx(vSugg())}
      const ok=!/you can add one fund that also buys mid-sized/.test(r.single)&&/already include one that also buys mid-sized/.test(r.single)&&(e2iMidHeld()||/you can add one fund that also buys mid-sized/.test(r.sample));
      return JSON.stringify({ok,why:'single: '+((r.single.match(/Your share funds already[^.;]*/)||['—'])[0])})`);
    await check('p4-e2e2-invest: Our money rules: the pot table says the emergency aim, section 3 the amount held now; the exit footnote has no builder’s words', `${TXT} ${FX.sample}
      tab='needs'; sub.needs='plan'; ypMode='rules'; render(); const t=document.getElementById('main').innerText.replace(/[\\u00a0\\u202f]/g,' ');
      const ok=/Emergency money \\(aim ₹/.test(t)&&/Emergency money \\(₹[\\d.,]+ (L|Cr)? ?held now\\)/.test(t)&&!/not in India rules yet/.test(t)&&!/Gains \\(about\\)/.test(t);
      return JSON.stringify({ok,why:[(t.match(/Emergency money \\(aim[^)]*\\)/)||[''])[0],(t.match(/Emergency money \\(₹[^)]*\\)/)||[''])[0]].join(' · ')})`);
    await check('p4-e2e2-invest: Gains’ step (single): each move on its own line, and units of the goal Our mix moves go to a safer fund, not back into the same one', `${TXT} ${FX.single}
      tab='data'; sub.data='gains'; render(); const m=document.getElementById('main'), mv=[...m.querySelectorAll('.tx-sp1 .e2i-mv')].map(e=>e.innerText), mid=mv.find(x=>/Mid cap/.test(x))||'';
      const ok=mv.length>=2&&/put it into a banking & PSU fund, not back into the same fund/.test(mid)&&/Car upgrade/.test(mid)&&!/Mid cap[^.]*put the same[^.]*back into the same fund/.test(m.innerText);
      return JSON.stringify({ok,why:mv.length+' moves · '+mid.slice(0,140)})`);
    await check('p4-e2e2-invest: Statements (big family): Next to drop and Need a look use first names, as Holdings and Gains do', `${TXT} ${FX.big}
      tab='data'; sub.data='stmts'; render(); const t=document.getElementById('main').innerText;
      const ok=!/Sri Venkata Satya/.test(t)&&/Venkata's demat statement/.test(t);
      return JSON.stringify({ok,why:(t.match(/Venkata's [a-z]+ statement[^\\n]*/)||['—'])[0].slice(0,120)})`);
  }
  /* ---- p4-e2e2-invest end ---- */
  /* ---- p4-e2e2-check: end-to-end round 3 on Check-up, the Family Report and the Excel export (made-up families: desktop/fixtures/agree-madeup.js) ---- */
  { const FX = require('./fixtures/agree-madeup.js'), FAM = Object.keys(FX), LD = `const L=f=>({${FAM.map(k => `${k}:()=>{${FX[k]}}`).join(',')}})[f]();`;
    const TXT = `const T=(t,s)=>{kpOpen=false;editing=null;osOpen=null;mbOpen=null;tab=t;if(s)sub[t]=s;render();return document.getElementById('main').innerText.replace(/[\\u00a0\\u202f]/g,' ')}, H=h=>{const d=document.createElement('div'); d.innerHTML=h; return (d.textContent||'').replace(/[\\u00a0\\u202f]/g,' ').replace(/\\s+/g,' ')};`;
    await check('p4-e2e2-check: the money box is "N of 11 filled" on To do, Money box and Review for every family (never a weighted %)', `${TXT} ${LD}
      const bad=[], out=[]; for(const f of ${JSON.stringify(FAM)}){L(f); const n=mbSum().filled, td=T('sugg','todo'), bx=T('sugg','check'), rv=T('sugg','review');
        if(/money box is \\d+% filled/i.test(td)||(state.members.length&&!td.includes('Your money box: '+n+' of 11 filled'))) bad.push(f+' todo'); if(!bx.includes(n+' of 11 filled')) bad.push(f+' box'); if(state.members.length&&!rv.includes(n+' of 11')) bad.push(f+' review'); out.push(f+' '+n)}
      return JSON.stringify({ok:!bad.length,why:(bad.join(', ')||'agree')+' · '+out.join(', ')})`);
    await check('p4-e2e2-check: Life changes: the bonus card names the savings-account surplus; one year and a first name on the grown-up card; a retired family gets no term-cover steps; the last pay year on the retirement card', `${TXT} ${LD}
      const bad=[]; L('retired'); let C=mmCards(), c=k=>C.find(x=>x.k===k); const b=H(c('bonus').you);
      if(/Savings and cash hold/.test(b)||!/All ₹3 L in savings accounts is extra: your FDs and other safe money already cover it/.test(b)) bad.push('bonus '+b.slice(0,90)); /* p4-e2e3-tour: wording only, ₹3 L unchanged: "₹3 L of the money in savings accounts is more than it needs" → "All ₹3 L in savings accounts is extra: …", because the FDs (₹63 L) already cover the ₹8.38 L need, so all the cash is extra */
      if(c('child').steps.some(s=>/term cover|take-home|guardians for the children/.test(s))) bad.push('retired child steps');
      L('big'); C=mmCards(); const w=c('grown').when; if(!/Roots reminds you in 2029, the year Bhuvaneshwari turns 18/.test(w)||/Sowmya/.test(w)) bad.push('grown '+w);
      L('sample'); C=mmCards(); if(!/The last pay in the family stops in <b>2053<\\/b>/.test(c('retire').you)) bad.push('retire card');
      return JSON.stringify({ok:!bad.length,why:bad.join(' | ')||b})`);
    await check('p4-e2e2-check: Review: the tile says whose retirement year it is; the to-do list has every money-box step To do lists, one person each for life cover', `${TXT} ${LD}
      const bad=[], NL=()=>j6NewList(null,j6View(j6Live()));
      L('retired'); if(!/Retirement money, work stopped/.test(T('sugg','review'))) bad.push('retired tile');
      L('sample'); if(!/Retirement, likely by 2053, when the last pay stops/.test(T('sugg','review'))) bad.push('sample tile');
      L('empty'); const e=NL().map(x=>x.k).join(','); if(!/^cf,med,/.test(e)) bad.push('empty '+e);
      L('carer'); const lf=(NL().find(x=>x.k==='life')||{}).t||''; if(!/Farhana/.test(lf)) bad.push('carer life '+lf); /* merge: Joseph's ₹5 L shortfall is inside the aim's rounding (owClose), so only Farhana is short */
      return JSON.stringify({ok:!bad.length,why:bad.join(' | ')||'empty '+e+' · '+lf})`);
    await check('p4-e2e2-check: Money box and To do words: cash flow names only what goes out, an empty family’s health line, one date format, goal money left out of the emergency fund, the family’s own months, "in Insurance › Other", "3 of 4 goals"', `${TXT} ${LD}
      const bad=[]; L('retired'); const cf=String(mbCells().find(c=>c.k==='cf').act).replace(/[\u00a0\u202f]/g,' '); if(!/^Spending and premiums come to ₹14,833 a month more than your pension/.test(cf)) bad.push('cf '+cf.slice(0,60)); if(/investing past/.test(H(agLoCard(mbSum(),1)))) bad.push('retired left-over');
      L('empty'); const md=String(mbCells().find(c=>c.k==='med').line).replace(/[\u00a0\u202f]/g,' '); if(!/^No health policy added yet · aim ₹7.5 L/.test(md)) bad.push('empty med '+md);
      L('sample'); const td=T('sugg','todo'); if(/\\bby [A-Z][a-z]{2} \\d{4}\\b/.test(td)||!/by 31 Oct 2027/.test(td)) bad.push('ef date'); if(/A step of your own, e.g./.test(document.getElementById('main').innerHTML)) bad.push('placeholder');
      if(!/For your family Roots suggests 8 months \\(₹11.4 L\\)/.test(H(liqCard()))) bad.push('liq'); const bx=T('sugg','check'); if(/in Other\\b/.test(bx.replace(/in Insurance › Other/g,''))||!/in Insurance › Other/.test(bx)) bad.push('look closer');
      L('single'); const bk=String((osSure().items.find(x=>x.k==='bank')||{}).chT||'').replace(/[\u00a0\u202f]/g,' '); if(!/₹5 L of it is kept for a goal, so the emergency fund counts ₹3 L/.test(bk)) bad.push('single bank '+bk.slice(0,80));
      L('big'); const lo=H(agLoCard(mbSum(),1)); if(!/3 of 4 goals/.test(lo)||!/Car upgrade needs nothing from this month’s left-over/.test(lo)) bad.push('big goals');
      return JSON.stringify({ok:!bad.length,why:bad.join(' | ')||'all read right'})`);
    await check('p4-e2e2-check: Family Report and Excel: the retirement box once work has stopped and with two stop years; the premium line for each person; "1 loan"', `${TXT} ${LD}
      const bad=[]; L('retired'); let r=H(reportHTML()); if(!/Money needed now₹1.06 Cr/.test(r)||/today's prices\\)Likely/.test(r)) bad.push('retired report');
      L('big'); for(const h of state.holdings) if(!h.goal) h.goal='ret'; /* p4-rule-cover: marked for retirement so the big family still has a gap for each person */ r=H(reportHTML()); if(!/Years until the last salary stops27 years/.test(r)) bad.push('big years'); if(!/A rough cost for each person’s gap/.test(r)) bad.push('big premium line');
      const S=xlSheets().find(x=>x.name==='Summary'), ow=S.rows.find(x=>x[0]==='What you owe'); if(!ow||ow[2]!=='1 loan') bad.push('excel '+(ow&&ow[2]));
      return JSON.stringify({ok:!bad.length,why:bad.join(' | ')||'report and export read right'})`);
    await check('p4-e2e2-check second fixes: the report names Check-up’s must-pay figure with EMIs; Life changes cards that do not apply say so with the right button; the report’s Your plan parts run 1, 2, 3', `${TXT} ${LD}
      const bad=[], out=[]; for(const f of ['sample','big','retired']){L(f); const r=H(reportHTML()), m=r.match(/Check-up’s (₹[\\d,.]+(?: L| Cr)?) a month is all your must-pay costs/), ef=fmt(emergency().monthly).replace(/[\u00a0\u202f]/g,' ');
        if(m&&m[1]!==ef) bad.push(f+' must '+m[1]+' vs '+ef); if(f!=='retired'&&budget().pay>0&&m&&!/EMIs and premiums included; this line counts spending only/.test(r)) bad.push(f+' emi words'); out.push(f+' '+(m?m[1]:'-'))}
      for(const f of ['retired','carer','empty']){L(f); const C=mmCards(), g=C.find(x=>x.k==='grown'); if(!state.members.some(m=>m.rel==='child')&&(g.steps.length||/See their goals/.test(g.gl)||!/does not apply/.test(g.you)||!/data-t="guide"/.test(g.go))) bad.push(f+' grown')}
      L('retired'); const rs=mmCards().find(x=>x.k==='raise'); if(/Raise the SIPs/.test(rs.gl)||!/data-s="in"/.test(rs.go)) bad.push('retired raise '+rs.gl); if(/<ol><\\/ol>/.test(mmCard(mmCards().find(x=>x.k==='grown')))) bad.push('empty ol');
      const rp=reportHTML(), a=rp.indexOf('<h2>1 · Protect first</h2>'), sec=rp.slice(a,rp.indexOf('</section>',a)), hs=[...sec.matchAll(/<h2>(\\d) · /g)].map(x=>x[1]).join(''); if(hs!=='123'&&hs!=='12') bad.push('plan parts '+hs);
      L('sample'); const g2=mmCards().find(x=>x.k==='grown'); if(!/See their goals/.test(g2.gl)||!g2.steps.length) bad.push('sample grown');
      return JSON.stringify({ok:!bad.length,why:(bad.join(' | ')||'read right')+' · '+out.join(', ')+' · retired parts '+hs})`);
  }
  /* ---- p4-e2e2-check end ---- */
  /* ---- p4-e2e2-tour ---- */
  { const FX = require('./fixtures/agree-madeup.js');
    const TXT = `const T=(t,s)=>{kpOpen=false;editing=null;scope='';tab=t;if(s)sub[t]=s;render();return document.getElementById('main').innerText.replace(/[\\u00a0\\u202f]/g,' ')};`;
    await check('p4-e2e2-tour: Our mix tax lines carry "As of FY 2026-27 · to check with a CA"; India rules says the cess is used as 4% until added, not "not used"', `${TXT}
      const bad=[]; ${FX.single}; const m=T('data','mix'), n=(m.match(/Tax, as a fact/g)||[]).length, k=(m.match(/Tax, as a fact[^\\n]*?to check with a CA/g)||[]).length;
      if(!n||n!==k) bad.push('mix '+k+' of '+n);
      state=sample(); const R=rlRowHtml(rlRow('tax.cess'),null,null), V=rlView();
      if(/>not used</.test(R)||!/used as 4% of the tax until you add it/.test(R)) bad.push('cess row');
      if(!/adds a 4% cess to tax figures until you add the cess here/.test(V)||!/The one exception is the cess/.test(V)) bad.push('rules notes');
      return JSON.stringify({ok:!bad.length,why:bad.join(', ')||'mix '+n+' tax lines tagged; cess row and notes say 4%'})`);
    await check('p4-e2e2-tour: the money box has one "filled" count (Money box, To do, Our steps, Home): "N of 11 filled", the weighted % as "of the way"', `${TXT}
      const bad=[], out=[]; for(const f of ['sample','carer','retired']){ ({sample:()=>{${FX.sample}},carer:()=>{${FX.carer}},retired:()=>{${FX.retired}}})[f]();
        const S=mbSum(), c=S.filled+' of 11 filled', box=T('sugg','check'), td=T('sugg','todo'), os=osPage(), hm=T('dash');
        if(!box.includes(c)||!td.includes(c)||!os.includes(c)) bad.push(f+' count'); if(/% filled/.test(td+os+box+hm)) bad.push(f+' % filled'); out.push(f+' '+c)}
      return JSON.stringify({ok:!bad.length,why:(bad.length?bad.join(', ')+' · ':'')+out.join(', ')})`);
    await check('p4-e2e2-tour: Buying lots: "What you hold today" is number held × price today (200 × ₹635 = ₹1,27,000), Use as worth takes the same; the head counts sold lots', `
      state=sample(); const g={name:'Share A',k:'a',held:100,qtyNow:200,px:635,lots:[{left:100,cost:5e4,t:{d:'2024-01-02'}}],sold:[]}, D={single:false,held:[g],G:[g],known:true,worth:63500,tx:[{kind:'buy'},{kind:'buy'},{kind:'sell'}]};
      const h=sample().holdings[0], t=inLotNow(h,D).replace(/[\\u00a0\\u202f]/g,' ').replace(/<p class="in-mut in-small e2t2-gap">[\\s\\S]*?<\\/p>/,''), W=e2tLotW(D) /* p4-e2e2-tour2: the gap note (which names the lots' ₹63,500 on purpose) is checked in its own section */, L=e2tLotsTxt(D);
      const ok=/₹1,27,000/.test(t)&&!/₹63,500/.test(t)&&W===127000&&L==='2 buying lots · 1 sold, under Shares sold';
      return JSON.stringify({ok,why:'worth '+W+' · '+L})`);
    await check('p4-e2e2-tour: carer: Joseph ₹1.5 Cr of ₹1.55 Cr is inside the aim’s rounding, so Our steps does not ask for ₹5 L more; Farhana is still asked', `${TXT}
      ${FX.carer}; const B=osBase().filter(x=>String(x.k).startsWith('life:')), L=osSteps().all.filter(x=>String(x.k).startsWith('life:')), J=B.find(x=>/Joseph/.test(x.t)), F=L.find(x=>/Farhana/.test(x.t)), td=T('sugg','todo');
      const ok=!!J&&J.ok&&!L.some(x=>/Joseph/.test(x.t)&&!x.ok)&&!!F&&!F.ok&&!/₹5 L more life cover for Joseph/.test(td)&&/more life cover for Farhana/.test(td);
      return JSON.stringify({ok,why:(J?'Joseph: '+J.t+', in place '+J.ok:'no Joseph')+' · '+(F?'Farhana: '+F.t:'no Farhana')})`);
    await check('p4-e2e2-tour: the person form asks take-home pay a month (kept a year: ₹80,000 a month = ₹9,60,000), nothing new saved; Home chips list every grown-up (retired: Lakshmi too)', `${TXT}
      state=sample(); const m=state.members[0], yr=m.income, F=formFields('members',m), f=F.find(x=>x[0]==='incomeMo');
      const read=m.incomeMo===Math.round(yr/12); m.incomeMo=80000; const set=m.income===960000, clean=!Object.keys(m).includes('incomeMo')&&!JSON.stringify(m).includes('incomeMo');
      const nf=!F.some(x=>x[0]==='income')&&!!f&&/a month/.test(f[1]);
      ${FX.retired}; tab='dash'; const sb=scopeBar(), hm=/Lakshmi/.test(sb)&&/Ramesh/.test(sb);
      return JSON.stringify({ok:read&&set&&clean&&nf&&hm,why:'read '+read+' set '+set+' clean '+clean+' field '+nf+' chips '+hm})`);
  }
  /* ---- p4-e2e2-tour end ---- */
  /* ---- p4-e2e2-tour2 ---- */
  { const FX = require('./fixtures/agree-madeup.js');
    const TXT = `const T=(t,s)=>{kpOpen=false;editing=null;scope='';tab=t;if(s)sub[t]=s;render();return document.getElementById('main').innerText.replace(/[\\u00a0\\u202f]/g,' ')};`;
    await check('p4-e2e2-tour2: Buying lots: lots ₹63,500 and held ₹1,27,000 differ, and each place says why (Share A: lots 100, held 200); no note once they agree', `
      state=sample(); const lot={left:100,cost:5e4,worth:63500,lt:true,t:{d:'2024-01-02',amt:5e4}}, g={name:'Share A',k:'a',held:100,qtyNow:200,px:635,worth:63500,lots:[lot],sold:[]};
      const D={single:false,held:[g],G:[g],known:true,worth:63500,cost:5e4,lt:13500,st:0,tx:[{kind:'buy',d:'2024-01-02'}]}, h=sample().holdings[0], cl=x=>x.replace(/[\\u00a0\\u202f]/g,' ');
      const n=cl(inLotNow(h,D)), w=cl(inLotWorks(h,D,null,0.065)), G=e2t2Gap(h,D);
      const g2={...g,qtyNow:100,worth:63500}, D2={...D,held:[g2],G:[g2]}, n2=inLotNow(h,D2), w2=inLotWorks(h,D2,null,0.065);
      const ok=!!G&&G.lotW===63500&&G.nowW===127000&&/Your lots show ₹63,500[^<]*Share A/.test(n)&&/against <b>₹63,500<\\/b> \\(the shares your lots show; What you hold today says ₹1,27,000/.test(w)&&!/e2t2-gap/.test(n2)&&!/What you hold today says/.test(w2);
      return JSON.stringify({ok,why:G?'lots '+G.lotW+' · held '+G.nowW+' · '+G.why:'no gap found'})`);
    await check('p4-e2e2-tour2: Our mix (single): the "move into shares" tax sentence carries the dated tag too', `${TXT}
      ${FX.single}; const m=T('data','mix'), n=(m.match(/taxed at your slab\\./g)||[]).length, k=(m.match(/Gains on FDs and debt funds are taxed at your slab\\. As of FY 2026-27 · to check with a CA/g)||[]).length, u=/Gains on FDs and debt funds are taxed at your slab\\.(?! As of FY)/.test(m);
      return JSON.stringify({ok:k>0&&!u,why:k+' move-in tax lines tagged, '+n+' slab lines on the page'})`);
    await check('p4-e2e2-tour2: Home chart: carer (no spending typed) says living costs are not in it; sample still says goals and living costs come out', `${TXT}
      ${FX.carer}; const c=T('dash'); state=sample(); const s=T('dash');
      const ok=/Goals are taken out along the way\\. Living costs are not in it: add your monthly spending in Income & spending\\./.test(c)&&!/Goals and living costs are taken out/.test(c)&&/Goals and living costs are taken out along the way\\./.test(s);
      return JSON.stringify({ok,why:'carer '+(/Living costs are not in it/.test(c))+' · sample '+(/Goals and living costs/.test(s))})`);
    await check('p4-e2e2-tour2: Family › People says take-home a month, as the form asks (sample: ₹2 L and ₹1.25 L a month), not "earns … a year"', `${TXT}
      state=sample(); const t=T('data','people');
      return JSON.stringify({ok:/takes home ₹2 L a month/.test(t)&&/takes home ₹1\\.25 L a month/.test(t)&&!/earns ₹/.test(t),why:(t.match(/takes home [^·\\n]*a month/g)||[]).join(' | ')})`);
  }
  /* ---- p4-e2e2-tour2 end ---- */
  /* ---- p4-e2e2-plan: round-3 end-to-end fixes for Goals & retirement, on the made-up families ---- */
  { const FX = require('./fixtures/agree-madeup.js'), FAM = Object.keys(FX);
    const TXT = `const FMT0=window.fmt; const T=(t,s)=>{kpOpen=false;editing=null;scope='';ypMode='goes';tab=t;if(s)sub[t]=s;render();return document.getElementById('main').innerText.replace(/[\\u00a0\\u202f]/g,' ')}, fmt=x=>FMT0(x).replace(/[\\u00a0\\u202f]/g,' '); const L=f=>({${FAM.map(k => `${k}:()=>{${FX[k]}}`).join(',')}})[f]();`;
    await check('p4-e2e2-plan: an empty family is not told its safety net is in place; the retired couple’s must-pay from savings is ₹3,000 on Work optional and the band (pension first)', `${TXT}
      const bad=[]; L('empty'); let t=T('needs','plan'); if(/Your safety net is in place/.test(t)||!/Add the details below/.test(t)) bad.push('empty heading');
      L('retired'); const f=fire(), lean=f.rows.find(r=>r.name==='Lean FIRE'), N=drBand(); if(Math.round(N.must)!==3000||Math.round(lean.target/f.mult/12)!==3000) bad.push('must '+Math.round(N.must)+' lean '+Math.round(lean.target/f.mult/12));
      t=T('needs','draw'); if(!/Your money pays/.test(t)||/You plan to spend\\n/.test(t)) bad.push('tile label'); if(!/Must-pay from your money/.test(t)||!t.includes('₹68,000 of must-pay costs, less the pension')) bad.push('band label');
      if(!/It comes out of your money, not on top of it/.test(t)||/more than your spending today/.test(t)) bad.push('floor');
      const d=document.createElement('div'); d.innerHTML=reportHTML(); const r=d.textContent.replace(/[\\u00a0\\u202f]/g,' '); if(!/less the pension, which pays them first/.test(r)||/the must-pay share/.test(r)) bad.push('report must');
      return JSON.stringify({ok:!bad.length,why:bad.join(', ')||'must '+fmt(N.must)})`);
    await check('p4-e2e2-plan: stress badges follow the money (big family: dies and accident hold, the cover step says so); retired: accident card protects life and accident cover; middle run beside the likely figure', `${TXT}
      const bad=[]; L('big'); for(const h of state.holdings) if(!h.goal) h.goal='ret'; /* p4-rule-cover: marked for retirement so the cover step still has a gap to speak of */ let X=scStress(), by=k=>X.tests.find(x=>x.k===k);
      for(const k of ['dies','accident']){const x=by(k); if(x.v!=='holds') bad.push(k+' '+x.v); if(!/^In this test the money lasts even without more cover/.test(x.step)) bad.push(k+' step')}
      L('retired'); X=scStress(); if(by('accident').prot!=='Life cover and accident cover') bad.push('retired prot '+by('accident').prot);
      L('sample'); X=scStress(); if(by('dies').v!=='breaks'||by('accident').v!=='breaks') bad.push('sample still breaks'); const t=T('needs','stress');
      if(fmt(X.MC.mid)!==fmt(X.MC.likely)&&!t.includes('Retirement’s likely figure, with no ups and downs, is '+fmt(X.MC.likely))) bad.push('middle');
      return JSON.stringify({ok:!bad.length,why:bad.join(', ')||'ok'})`);
    await check('p4-e2e2-plan: Plans: the spouse’s 2-year break needs ₹92,621 a month for the goals after, more than the ₹57,550 free after the emergency fund and cover: "Goals fall behind"', `${TXT}
      const bad=[]; L('sample'); const sp=scEarners()[1], F=scFigures({gaps:[{who:sp.id,from:(YEAR+1)+'-01',months:24,pay:0}]});
      if(F.verdict.t!=='Goals fall behind') bad.push('verdict '+F.verdict.t); if(Math.round(F.gap.room)!==57550/* 57250 → 57550 (p4-rule-cover: ₹300 less life premium a month) */) bad.push('room '+Math.round(F.gap.room)); if(Math.round(F.gap.catchUp)!==92621) bad.push('catch '+Math.round(F.gap.catchUp));
      const T0=scFigures({}); if(T0.verdict.t!=='Works, with room') bad.push('today '+T0.verdict.t);
      const t=T('needs','plans'); if(!t.includes('₹92,621 a month for the goals, more than the ₹57,550 free after the emergency fund and cover')||/to catch up/.test(t)) bad.push('text'); if(!/goals only; Your plan adds the emergency fund and cover/.test(t)) bad.push('label');
      return JSON.stringify({ok:!bad.length,why:bad.join(', ')||F.verdict.t})`);
    await check('p4-e2e2-plan: Work optional says "Investments less loans" (sample ₹23 L = ₹63 L less ₹40 L); carer with no spending: Goals and cannot work say so', `${TXT}
      const bad=[]; L('sample'); let t=T('needs','fire'); if(!t.includes('Investments less loans ₹23 L')||!t.includes('the ₹63 L you have invested less the ₹40 L still owed on loans')) bad.push('fire');
      L('single'); t=T('needs','fire'); if(!t.includes('Investments less loans ₹12 L')) bad.push('single');
      L('carer'); t=T('needs','goals'); if(/not yet invested/.test(t)||!/add your monthly spending to see what is free/.test(t)) bad.push('goals tile');
      const row=[...document.querySelectorAll('#main tr')].find(r=>/^Emergency money/.test(r.innerText)); if(!row||!/—/.test(row.innerText)) bad.push('ef row');
      const h=lfCannotCard(); if(!/Savings you can reach in days \\(/.test(h)||!/No monthly spending is typed yet/.test(h)||/Emergency money \\(/.test(h)) bad.push('cannot work');
      L('sample'); if(/No monthly spending is typed yet/.test(lfCannotCard())) bad.push('sample note');
      return JSON.stringify({ok:!bad.length,why:bad.join(', ')||'ok'})`);
    await check('p4-e2e2-plan: rent or own: a retired couple is told a 20-year loan runs past about 70; the sample (34 in 2027) is not; years to YEAR+60 as goals', `${TXT}
      /* the retired couple types a 20% down payment: state.lfHome {price,year,rent} → {price,year,rent,dp:20} (p4-rule-loan70: with no one earning the default is now no loan, so no loan-length warning; a typed loan still gets it) */
      const bad=[]; L('retired'); state.lfHome={price:1.5*CR,year:YEAR+1,rent:40000,dp:20}; let H=homeCheck(); const w=p4e2LoanAge(H); if(!/the younger of you would be 6\\d, so a 20-year loan would run till 8\\d/.test(w)) bad.push('retired '+w);
      tab='data'; sub.data='prop'; lfHomeFull=true; render(); if(!/Loan length/.test(document.getElementById('main').innerText)) bad.push('box');
      L('sample'); state.lfHome={price:1.5*CR,year:YEAR+1,rent:40000}; if(p4e2LoanAge(homeCheck())) bad.push('sample');
      tab='data'; sub.data='prop'; lfHomeFull=true; render(); const e=document.querySelector('[data-lfh="year"]'); e.value=String(YEAR+55); e.dispatchEvent(new Event('input',{bubbles:true})); e.dispatchEvent(new Event('change',{bubbles:true})); await new Promise(r=>setTimeout(r,80));
      if(+state.lfHome.year!==YEAR+55) bad.push('year '+state.lfHome.year); lfHomeFull=false;
      return JSON.stringify({ok:!bad.length,why:bad.join(', ')||'ok'})`);
    /* round 3b: second fixes */
    await check('p4-e2e2-plan: retired: Your plan says why ₹14,833 from savings is not the ₹33,000 Taking money out shows (₹20,000 FD interest, ₹1,833 premiums); the tax counts the ₹7.8 L pension, after the standard deduction, for Ramesh', `${TXT}
      const bad=[]; L('retired'); let t=T('needs','plan'); if(!t.includes('Taking money out and Retirement show ₹33,000 a month from your money: they count the ₹20,000 a month of FD interest as part of what your savings earn (not as income on top), and leave out the ₹1,833 of premiums.')) bad.push('plan');
      const X=drTax(); if(Math.round(X.penT)!==780000||X.perP.length!==2) bad.push('penT '+X.penT); const R=X.perP.find(p=>p.pen>0); if(!R||R.ti<=X.nil||R.ti>X.reb||X.slabTax!==0) bad.push('ramesh '+(R&&R.ti));
      T('needs','draw'); const d=document.getElementById('main').textContent.replace(/[\\u00a0\\u202f]/g,' '); if(!d.includes('the pension ₹7.8 L; the interest is split between the two of you, a pension is taxed for the one who gets it: Ramesh about')||!/less the ₹75,000 standard deduction, plus half the interest\\), under ₹12 L, so no tax after the new regime’s rebate; Lakshmi about ₹2.62 L a year, under ₹4 L/.test(d)) bad.push('draw text');
      L('sample'); if(/Taking money out and Retirement show/.test(T('needs','plan'))) bad.push('sample plan');
      return JSON.stringify({ok:!bad.length,why:bad.join(', ')||'ok'})`);
    await check('p4-e2e2-plan: Goals: a saved split that pays a near goal from shares says so and what to do (big, single); rent or own for a retired couple: income, no pay rise; cannot work: no red badge when the money lasts', `${TXT}
      const bad=[]; for(const f of ['big','single']){L(f); const t=T('needs','goals'); if(!t.includes('The split you saved.')||!t.includes('This goal needs safe money, but your split pays it from shares')||!t.includes('into FDs or debt funds before 2030')) bad.push(f)}
      /* state.lfHome {price,year,rent} → {price,year,rent,dp:20} (p4-rule-loan70: with no one earning the default is no loan, and the card drops the EMI-share hint; with a typed loan the pension hint is still checked) */
      L('retired'); state.lfHome={price:1.5*CR,year:YEAR+1,rent:40000,dp:20}; const H=homeCheck(); if(H.pctThen!==H.pctNow) bad.push('pctThen'); tab='data'; sub.data='prop'; lfHomeFull=true; render(); let m=document.getElementById('main').innerText; if(/If pay rises/.test(m)||/take-home/.test(m)||!/a pension does not rise with pay/.test(m)) bad.push('home'); lfHomeFull=false;
      L('sample'); state.lfHome={price:1.5*CR,year:YEAR+3,rent:40000}; if(homeCheck().pctThen>=homeCheck().pctNow) bad.push('sample pay rise');
      const cw=h=>{const d=document.createElement('div'); d.innerHTML=h; return d.innerText};
      L('big'); let c=cw(lfCannotCard()); if(/Not covered/.test(c)||!/No disability cover/.test(c)||!/savings cover the gap for good/.test(c)) bad.push('big cw');
      L('carer'); c=cw(lfCannotCard()); if(/\\(spending/.test(c)||!/No disability cover/.test(c)||/so the family is not short/.test(c)) bad.push('carer cw');
      L('sample'); c=cw(lfCannotCard()); if(!/Not covered/.test(c)) bad.push('sample cw');
      return JSON.stringify({ok:!bad.length,why:bad.join(', ')||'ok'})`);
  }
  /* ---- p4-e2e2-plan end ---- */
  /* ---- p4-e2e2-family: round 3 for Family, the copies and Learn (made-up families: desktop/fixtures/agree-madeup.js) ---- */
  { const FX = require('./fixtures/agree-madeup.js'), FAM = Object.keys(FX);
    const TX = `const FMT0=window.fmt, fmtS=x=>FMT0(x).replace(/[\\u00a0\\u202f]/g,' '), tx=h=>{const d=document.createElement('div'); d.innerHTML=typeof h==='string'?h:(h&&(h.html||h.body))||''; return (d.textContent||'').replace(/[\\u00a0\\u202f]/g,' ').replace(/\\s+/g,' ')};
      const ALL={${FAM.map(k => `${k}:()=>{${FX[k]}}`).join(',')}}; const TK={about:1,flow:1,inv:1,loans:1,ins:1,plan:1,file:1,net:1,next:1,missing:1,goals:1,fall:1,first:1,items:1,lines:1};`;
    await check('p4-e2e2-family: a 30% fall is one figure on all shares: the phone page, People › Ups and downs and Our money rules give the same shares total and the same loss (six families)', `${TX}
      const bad=[], out=[]; for(const f of Object.keys(ALL)){ ALL[f](); const f0=wlFallAt(), P=mixPlan(), eq=P&&P.eqAmt||0, R=mrRules();
        const ph=tx(hoPhone({ticks:TK})); let pe=''; try{pe=tx(wlCard())}catch(e){bad.push(f+' wlCard threw')}
        if(R&&Math.round(R.fall.loss)!==Math.round(f0)) bad.push(f+': rules '+R.fall.loss+' vs '+f0);
        if(f0>0){if(!ph.includes(fmtS(eq)+' in shares')||!ph.includes(fmtS(f0)+' less')) bad.push(f+': phone'); const lt=(mixNow()||{}).eq, same=fmtS(lt)===fmtS(eq); /* round 3b: "the same ₹X" when goal money adds nothing to the shares */ if(pe&&(!pe.includes(same?'the same '+fmtS(eq):fmtS(eq)+' with goal money counted')||!pe.includes(fmtS(f0)+' less'))) bad.push(f+': People')}
        else if(!/in shares yet/.test(ph)) bad.push(f+': phone empty');
        if(/long-term money would show/.test(ph)) bad.push(f+': old phone words'); out.push(f+' '+fmtS(f0)+' on '+fmtS(eq))}
      return JSON.stringify({ok:!bad.length,why:(bad.length?bad.join(' | ')+' · ':'')+out.join(', ')})`);
    await check('p4-e2e2-family: no spending typed (carer): the full copy, the phone page, the copy dialog and the pack say it is not known, never ₹0 free or a month "over"', `${TX}
      ALL.carer(); const fl=tx(hoFull({ticks:TK})), ph=tx(hoPhone({ticks:TK})), hint=hoCopyParts('phone').find(x=>x[0]==='next')[2], pk=tx(hoPackPages(true));
      const ok=/Free after all of these ?not known yet/.test(fl)&&!/Free after all of these ₹/.test(fl)&&!/Free after spending/.test(ph)&&/not typed in Roots yet/.test(ph)&&/not typed yet/.test(hint)&&!/Each month ?₹[\\d,.]+( L| Cr)? (over|short)/.test(pk)&&/Must-pay spending each month ?not typed yet/.test(pk);
      return JSON.stringify({ok,why:hint+' · '+(fl.match(/Free after all of these[^A-Z]{0,20}/)||['?'])[0]})`);
    await check('p4-e2e2-family: a retired couple is not told about EMIs, SIPs or a life insurer: phone page, Check-up step 1 and the first steps', `${TX}
      ALL.retired(); const ph=tx(hoPhone({ticks:TK})), cf=(mbCells().find(c=>c.k==='cf')||{}).act||'', st=hoPack().steps.join(' ');
      const ok=!/EMIs, premiums and SIPs|Keep every SIP|SIPs ₹/.test(ph)&&!/what you invest|EMIs/.test(cf)&&/^Spending and premiums come to/.test(cf)&&!/insurer of any life cover|last salary/.test(st)&&/pension office/.test(st)&&/Leave the funds invested/.test(ph);
      return JSON.stringify({ok,why:cf.slice(0,60)+' · '+(st.match(/Call [^.]*\\./)||['?'])[0]})`);
    await check('p4-e2e2-family: a one-person family (empty): no "husband or wife", take-home words (not pension) for a 30-year-old, "If you…" titles, and "nothing to check yet" on the phone', `${TX}
      ALL.empty(); const fl=hoFull({who:'spouse',ticks:TK}), ft=tx(fl.body), ph=tx(hoPhone({ticks:TK})); hoUI={k:'copy',who:'spouse',kind:'phone',ticks:{}}; const cb=tx(hoCopyBody()); hoUI=null;
      const lb=hoCopyParts('phone').find(x=>x[0]==='first')[1], fu=tx(fuWills()), pk=tx(hoPackPages(true));
      const ok=!/husband or wife/i.test(ft+cb)&&/For a family member/.test(ft)&&!/Pension and other income/.test(ft)&&/^If you pass away/.test(lb)&&/If you are not there, is everything in order/.test(fu)&&!/one of us/.test(pk)&&!/Nothing missing: 0 of/.test(ph)&&/Nothing to check yet/.test(ph);
      return JSON.stringify({ok,why:fl.title+' · '+lb})`);
    await check('p4-e2e2-family: the full copy’s Investments table and the dialog leave out property and jewellery (agInv’s rule) and say so; PF and NPS are named under the month (sample)', `${TX}
      ALL.sample(); const H=state.holdings.filter(h=>h.value>0&&h.cls!=='realestate'&&!ownJewel(h)), sum=H.reduce((s,h)=>s+h.value,0), fl=tx(hoFull({ticks:TK})), hint=hoCopyParts('full').find(x=>x[0]==='inv')[2];
      const inv=(fl.match(/Investments ?Holding.*?Not in this table[^.]*\\./)||[''])[0], b=budget(), cnt=H.length+' holdings'+fmtS(sum);
      const ck={noApt:!/Apartment/.test(inv),cnt:inv.includes(cnt),note:/Not in this table, but counted in What you own at the top: property/.test(inv),hint:hint.replace(/[\\u00a0\\u202f]/g,' ')===H.length+' holdings, '+fmtS(sum),pf:b.cut>0&&fl.includes('PF and NPS, '+fmtS(b.cut)+' a month')}, ok=Object.values(ck).every(Boolean);
      return JSON.stringify({ok,why:hint+' · '+Object.keys(ck).filter(k=>!ck[k]).join(',')+' · '+(inv.match(/Not in this table[^.]*/)||['?'])[0]})`);
    await check('p4-e2e2-family: Wills & nominees says the PDF is not in Roots (not "no paper"); children keep their whole names; the pack says "Section 5, in part 2"; Things that apply say the aim is for one person', `${TX}
      ALL.sample(); state.members.push({id:'p4e2kid',name:'Test Kid',rel:'child',birth:YEAR-5,income:0}); const w=tx(ffWills()), fu=tx(fuWills()), pk=tx(hoPackPages(true));
      tab='guide'; sub.guide='apply'; render(); const ap=document.getElementById('main').textContent.replace(/\\s+/g,' '); tab='dash'; render();
      const ok=!/no policy paper kept yet/.test(w)&&/the policy PDF is not in Roots yet/.test(w)&&/Test Kid/.test(fu)&&!/for Child and Test\\b(?! Kid)/.test(fu)&&!/under 5, Every item/.test(pk)&&/Section 5, in part 2/.test(pk)&&!/[a-z] and [^,.]+ and others/.test(pk)&&/life cover aim on you alone/.test(ap);
      return JSON.stringify({ok,why:(fu.match(/guardian for [^;.]*/)||['?'])[0]})`);
    await check('p4-e2e2-family: Learn: the Library tab counts every book it shows, and no book blurb or flagged note says "best", "buy" or "sell"', `
      tab='learn'; lnS.mode='lib'; lnS.lb=''; lnQ.q=''; render(); const m=document.getElementById('main'), cards=m.querySelectorAll('.ln-grid > *').length, seg=m.querySelector('.seg').innerText.replace(/\\s+/g,' '), n=+(seg.match(/Library · (\\d+) books/)||[0,0])[1];
      const bl=lnBooks().map(b=>b.blurb||'').join(' '), T=kbTopics(), tt=id=>{const t=T.find(x=>x.id===id); return t?t.title+' '+t.summary:''};
      const flag=['life-insurance-term','ggwm-protect','fg-complexity','apoa-investor-education'].map(tt).join(' ');
      lnS.mode='box'; tab='dash'; render();
      const ok=n>0&&n===cards&&!/\\bBest for\\b/.test(bl)&&!/\\b(buy|best|sell|selling|advisers)\\b/i.test(flag);
      return JSON.stringify({ok,why:'tab '+n+' books, '+cards+' cards'})`);
    /* round 3b (second re-test) */
    await check('p4-e2e2-family 3b: Wills & nominees (big): the summary sentence and the policy "What to do" cells use first names, as the wills list', `${TX}
      ALL.big(); const fu=tx(fuWills()), top=(fu.match(/Not yet\\. Still to do:[^]*?\\.(?= |$)/)||[''])[0], R=ffNomRows(), K=ffMinors(), full=K.filter(k=>agFirst(k.name)!==k.name);
      const ok=full.length>0&&full.every(k=>!top.includes(k.name)&&top.includes(agFirst(k.name)))&&R.every(r=>full.every(k=>!String(r.todo).includes('looks after '+k.name)));
      return JSON.stringify({ok,why:top.slice(0,160)})`);
    await check('p4-e2e2-family 3b: the pack names some items after a count as "and N more, among them …", never "and others"; the phone title is "Money at a glance" for every family', `${TX}
      const bad=[]; for(const f of Object.keys(ALL)){ALL[f](); const pk=tx(hoPackPages(true)), ph=hoPhone({ticks:TK}).body;
        if(/more: [^.]* and others/.test(pk)||/ and others\\./.test(pk)) bad.push(f+': and others'); if(!/<b>Money at a glance<\\\/b>/.test(ph)) bad.push(f+': title')}
      ALL.big(); const m=(tx(hoPackPages(true)).match(/and \\d+ more, among them [^.]*\\./)||[''])[0]; if(!m) bad.push('big: no "among them"');
      return JSON.stringify({ok:!bad.length,why:bad.join(' | ')||m.slice(0,90)})`);
    await check('p4-e2e2-family 3b: a fall: "with goal money counted" (People) and "goal money together" (phone) only when goal money adds to the shares (six families)', `${TX}
      const bad=[], out=[]; for(const f of Object.keys(ALL)){ALL[f](); const M=mixNow(), P=mixPlan(), eq=P&&P.eqAmt||0; if(!M||!(eq>0)) continue; const same=fmtS(M.eq)===fmtS(eq);
        const pe=tx(wlCard()), ph=tx(hoPhone({ticks:TK})); if(same&&(/with goal money counted/.test(pe)||/goal money together/.test(ph))) bad.push(f+': says goal money'); if(!same&&!/with goal money counted/.test(pe)) bad.push(f+': lost the difference'); out.push(f+(same?' same':' differs'))}
      return JSON.stringify({ok:!bad.length,why:(bad.join(' | ')||'')+' '+out.join(', ')})`);
    await check('p4-e2e2-family 3b: the first steps call only who the family has: no "Call …" for an empty one-person family; the full copy says "No investments." (empty)', `${TX}
      ALL.empty(); const st=hoPack().steps, fl=tx(hoFull({ticks:TK})), ph=tx(hoPhone({ticks:TK}));
      const ok=!st.some(x=>/^Call /.test(x))&&!/insurer of any life cover/.test(ph+fl)&&/Investments ?No investments\\./.test(fl)&&!/0 holdings/.test(fl);
      return JSON.stringify({ok,why:st.length+' steps'})`);
    await check('p4-e2e2-family 3b: Learn › Your money box: a search shows only the books the filter shows (and Roots’ own notes when all are shown), and links to the rest', `
      state=sample(); tab='learn'; lnS.mode='box'; lnS.bk=''; lnQ.q='term plan'; render(); const F=new Set(lnFull().concat(lnBooks().filter(b=>b.own)).map(b=>b.id)), T=kbTopics(), m=document.getElementById('main');
      const ids=[...m.querySelectorAll('#lnList details.ln-tp')].map(d=>d.dataset.id), bk=ids.map(id=>(T.find(t=>t.id===id)||{book:{}}).book.id);
      const ok=ids.length>0&&bk.every(b=>F.has(b))&&/more notes? in the library’s other books/.test(m.textContent)&&!/Search all \\d+ books/.test((m.querySelector('[data-learn-q]')||{}).placeholder||'');
      lnQ.q=''; tab='dash'; render(); return JSON.stringify({ok,why:ids.length+' notes from '+[...new Set(bk)].length+' books'})`);
  }
  /* ---- p4-e2e2-family end ---- */
  /* ---- p4-e2e2-flow: end-to-end round 3 on Income & spending (made-up families: desktop/fixtures/agree-madeup.js) ---- */
  { const FX = require('./fixtures/agree-madeup.js');
    await check('p4-e2e2-flow: typed FD interest counted once (retired); Money in and From what you own measure their shares on one spending base (living costs, EMIs and premiums ₹99,833); the top-up note names only what the family pays', `${FX.retired};
      const I=hdIncome(), fd=I.lines.find(l=>l.k==='fd'), base=leftOver().spend; tab='flow'; sub.flow='in'; render(); const t=document.querySelector('#main').innerText;
      bkRuleList=null; const C=bkCtx(), tp=bkRules().find(r=>r.id==='topup').fn(C); sub.flow='sum'; render(); document.querySelectorAll('#main details').forEach(d=>d.open=true); const sm=document.querySelector('#main').innerText;
      const ok=!I.lines.some(l=>l.k==='int')&&!!fd&&fd.typedIn===240000&&Math.round(base)===99833&&I.spend===base&&Math.abs(I.pctSpend-403750/12/base)<1e-9&&t.includes('It pays for '+pct(85000/base)+' of the '+fmt(base))
        &&!/EMIs/.test(tp.fig)&&/living costs and premiums/.test(tp.fig)&&/Your living costs and premiums are/.test(sm);
      tab='dash'; render(); return JSON.stringify({ok,why:'typed in FD '+(fd&&fd.typedIn)+', base '+Math.round(base)+', share '+pct(85000/base)+', top-up “'+tp.fig+'”'})`);
    await check('p4-e2e2-flow: carer (no spending typed): Year by year asks only for spending; the income bar keeps the rest of the income as not known yet', `${FX.carer};
      tab='flow'; sub.flow='years'; render(); const y=document.querySelector('#main .lf-empty'), yt=y?y.innerText:'';
      sub.flow='sum'; render(); document.querySelectorAll('#main details').forEach(d=>d.open=true); const st=document.querySelector('#main .stack'), b=budget(), rest=st&&st.querySelector('.e22f-rest');
      const fl=[...st.children].map(x=>parseFloat(x.style.flexGrow||x.style.flex)||0), tot=fl.reduce((a,c)=>a+c,0), emi=fl[0]/tot, lg=document.querySelector('#main .nd-lg').innerText;
      const ok=/One thing is still missing: your monthly spending/.test(yt)&&!/Open People/.test(yt)&&!!rest&&Math.abs(emi-b.pay/b.income)<0.005&&/Not known yet/.test(lg);
      tab='dash'; render(); return JSON.stringify({ok,why:'years “'+yt.slice(0,60)+'”, EMI bar '+pct(emi)+' of '+pct(b.pay/b.income)})`);
    await check('p4-e2e2-flow: single (pay that varies): Money in says “Pay that varies” and “Work stops at”; What is safe to spend says the month is short before Your plan’s lines', `${FX.single};
      tab='flow'; sub.flow='in'; render(); const t=document.querySelector('#main').innerText; sub.flow='sum'; render(); const c=document.querySelector('#main .e22f-pre'), ct=c?c.innerText:'';
      const ok=/Pay that varies/.test(t)&&/Work stops at 58/.test(t)&&!/Salary stops at 58/.test(t)&&ct.includes(fmt(91000)+' a month more goes out than comes in')&&/Fix the month first/.test(ct);
      tab='dash'; render(); return JSON.stringify({ok,why:'money in '+/Pay that varies/.test(t)+', callout “'+ct.slice(0,70)+'”'})`);
    await check('p4-e2e2-flow: sample: Money in and Summary give one “before PF and NPS” figure; Tax labels PF and NPS the same for each person and the cess row has no note about the rules table; Year by year leads with today’s prices; Save with an empty limit row says what to type', `${FX.sample};
      const b=budget(); tab='flow'; sub.flow='in'; render(); const t=document.querySelector('#main').innerText; sub.flow='sum'; render(); document.querySelectorAll('#main details').forEach(d=>d.open=true); const sm=document.querySelector('#main').innerText;
      sub.flow='tax'; render(); const tx=document.querySelector('#main').innerText; sub.flow='years'; render(); const yy=document.querySelector('#main').innerText;
      sub.flow='sum'; spUi.lim=null; render(); document.querySelectorAll('#toasts .toast').forEach(x=>x.remove()); const ch=[...document.querySelectorAll('#main button')].find(x=>/Change a limit|Split it into/.test(x.textContent));
      if(ch) ch.click(); await new Promise(r=>setTimeout(r,50)); const add=document.querySelector('[data-act="spLimAdd"]'); if(add) add.click(); await new Promise(r=>setTimeout(r,50));
      const sv=document.querySelector('[data-act="spLimSave"]'); if(sv) sv.click(); await new Promise(r=>setTimeout(r,80)); const toastT=[...document.querySelectorAll('#toasts .toast')].map(x=>x.innerText).join(' ');
      const g=fmt(b.gross), ok=t.includes(g+' before the PF and NPS cuts')&&sm.includes('('+g+')')&&(tx.match(/PF cut from pay, a month/g)||[]).length===2&&!/Own PF share|Your PF share/.test(tx)&&!/not in the India rules table/.test(tx)
        &&/left in today's prices \\(/.test(yy)&&!!sv&&/Type a name and an amount a month first/.test(toastT)&&!(state.spLimits||[]).length;
      spUi.lim=null; tab='dash'; render(); return JSON.stringify({ok,why:'gross '+g+', PF labels '+(tx.match(/PF cut from pay, a month/g)||[]).length+', save toast “'+toastT+'”'})`);
    /* round 3, second fixes */
    await check('p4-e2e2-flow (2): a toast from before the lock goes as the lock screen comes up, a later one stays; Tax names the extra NPS row the same for each person and says “each of you” only with two or more; Money in says “under 1%” for a share under half a percent', `${FX.sample};
      document.querySelectorAll('#toasts .toast').forEach(x=>x.remove()); render(); toast('Type a name and an amount a month first, like Eating out and 10,000.'); const was=locked; locked=true; render(); const gone=!document.querySelector('#toasts .toast');
      toast('A message on the lock screen'); render(); const kept=!!document.querySelector('#toasts .toast'); locked=was; render(); document.querySelectorAll('#toasts .toast').forEach(x=>x.remove());
      tab='flow'; sub.flow='tax'; render(); const tx=document.querySelector('#main').innerText, two=/each of you chooses separately/.test(tx), nps=(tx.match(/Own NPS, extra/g)||[]).length, your=/Your own NPS, extra/.test(tx);
      ${FX.single}; tab='flow'; sub.flow='tax'; render(); const one=!/each of you/.test(document.querySelector('#main').innerText);
      const u=e22fPct(.003)==='under 1%'&&e22fPct(0.25)==='25%';
      tab='dash'; render(); const ok=gone&&kept&&two&&one&&nps>=1&&!your&&u; return JSON.stringify({ok,why:'gone '+gone+', kept '+kept+', each-of-you two '+two+' one '+one+', NPS rows '+nps+', “Your own” '+your+', under1 '+u})`);
    await check('p4-e2e2-flow (2): retired: Year by year shows the typed FD interest as money in after work stops (₹2.4 L of 2027’s ₹4.56 L from savings), the path unchanged (money runs out in 2051); the note says no one draws a salary now, not 70%', `${FX.retired};
      const Y=lifeYears(), r=Y.rows[0]; tab='flow'; sub.flow='years'; render(); const h=document.querySelector('#main .lf-how').textContent;
      const ok=Math.round(r.intIn)===240000&&Math.round(r.fromSav)===216000&&/pension and interest/.test(r.penL)&&Y.out&&Y.out.y===2051&&/no one draws a salary now/.test(h)&&!/70% of today/.test(h)&&/shown as money in, as Summary does/.test(h);
      tab='dash'; render(); return JSON.stringify({ok,why:'interest '+Math.round(r.intIn)+', from savings '+Math.round(r.fromSav)+', runs out '+(Y.out&&Y.out.y)})`);
    await check('p4-e2e2-flow (2): carer (no spending typed): Money out does not show expenses ₹0, and the books’ limits row says Add spending in Money out; single: the safe-to-spend callout says optional spending alone cannot close the gap', `${FX.carer};
      tab='flow'; sub.flow='out'; render(); const o=(document.querySelector('#main .fl-outtop')||{}).innerText||''; bkRuleList=null; const lm=bkRules().find(r=>r.id==='limits').fn(bkCtx());
      ${FX.single}; tab='flow'; sub.flow='sum'; render(); const c=(document.querySelector('#main .e22f-pre')||{}).innerText||'';
      const ok=/spending not typed yet/.test(o)&&!/expenses ₹0/.test(o)&&/Money out/.test(lm.step)&&lm.st.t==='Add spending'&&c.includes('cannot close it alone')&&c.includes(fmt(61000)+' a month is still short')&&/Lower the SIPs already running/.test(c);
      tab='dash'; render(); return JSON.stringify({ok,why:'money out “'+o.slice(0,60)+'”, limits '+lm.st.t+', callout “'+c.slice(60,200)+'”'})`);
  }
  /* ---- p4-e2e2-flow end ---- */
  /* ---- p4-e2e2-forms: guided setup asks for a missing EMI, drops an empty goal; the loan form per kind; the two-windows dialog; long names ---- */
  { const FX = require('./fixtures/agree-madeup.js');
    await check('p4-e2e2-forms: setup asks once for a loan EMI left empty, then goes on; an empty Something else goal is not counted and is dropped when the step is left', `
      state=defaults(); state.sample=false; state.members=[{...fmNew('members'),name:'You',rel:'self',birth:YEAR-35,income:18*LAKH}]; obNew(); obGo('own');
      await obAct('loan',{dataset:{k:'home'}}); const l=state.loans[0]; l.balance=45*LAKH; render();
      obContinue(); const held=state.onboard.step==='own', note=!!document.querySelector('.p4e2f-emi'), mark=!!document.querySelector('[data-obf="loans:'+l.id+':emi"][aria-invalid]');
      obContinue(); const went=state.onboard.step!=='own';
      obGo('own'); l.emi=38000; render(); obContinue(); const noAsk=state.onboard.step!=='own';
      obGo('jgoal'); await obAct('goal',{dataset:{k:'home'}}); state.goals[state.goals.length-1].today=20*LAKH; await obAct('goal',{dataset:{k:'other'}});
      const n0=state.goals.length, knows=j2Knows('jgoal'), counted=/2 goals/.test(knows), one=/1 goal\\b/.test(knows);
      const chipOn=!!document.querySelector('[data-ob="goal"][data-k="other"].on');
      obGo('jret'); const pruned=state.goals.length===n0-1&&!state.goals.some(p4e2fBlankG);
      state.onboard.open=false; state=sample(); tab='dash'; render();
      const ok=held&&note&&mark&&went&&noAsk&&!counted&&one&&chipOn&&pruned;
      return JSON.stringify({ok,why:JSON.stringify({held,note,mark,went,noAsk,counted,one,chipOn,pruned})})`);
    await check('p4-e2e2-forms: setup amount boxes carry their own labels; the rail bar counts the steps done; a skipped step is not a filled mark', `
      state=defaults(); state.sample=false; state.members=[{...fmNew('members'),name:'You',rel:'self',birth:YEAR-35,income:18*LAKH}]; obNew(); obGo('own');
      await obAct('kind',{dataset:{k:'eqmf'}}); await obAct('loan',{dataset:{k:'home'}}); render();
      const lb=[...document.querySelectorAll('.p4e2f-fl>small')].map(x=>x.textContent), lab=['Worth today','Added each month','Still to repay','EMI a month'].every(t=>lb.includes(t)), once=!document.querySelector('.p4e2f-fl .p4e2f-fl');
      state.onboard.done=['family','pay']; state.onboard.skip=['safety']; obGo('lock'); const pd=(document.querySelector('.p4e2f-pd')||{}).textContent||'', N=OB_K.filter(k=>k!=='box').length;
      obGo('jgoal'); const sk=document.querySelectorAll('.p4f-prog i.skip').length, on=document.querySelectorAll('.p4f-prog i.on').length;
      state.onboard.open=false; state=sample(); tab='dash'; render();
      const ok=lab&&once&&pd===\`2 of \${N} steps done\`&&sk===1&&on===2;
      return JSON.stringify({ok,why:JSON.stringify({lb,once,pd,sk,on})})`);
    await check('p4-e2e2-forms: the loan form fits a card bill and a family loan; endowment help names Investments; Notes examples fit; no projection while an amount is refused', `
      state=sample(); const L=t=>{const x=fmNew('loans',state.members[0].id); x.type=t; return x};
      const F=t=>formFields('loans',L(t)).filter(g=>Array.isArray(g)&&(g[0]==='emi'||g[0]==='endsOn')), card=F('card'), inf=F('informal'), home=F('home');
      const c1=card.length===1&&/Paid towards it each month/.test(card[0][1]), i1=inf.length===2&&inf[1][1]==='To be paid back by'&&/Paid back each month/.test(inf[0][1]), h1=home.length===2&&/EMI every month/.test(home[0][1]);
      const dref=detField('loans',L('card'),DETAILS.loans.find(d=>d[0]==='ref')), cr=/Card number/.test(dref)&&!/Loan account/.test(dref);
      const en={...fmNew('policies',state.members[0].id),type:'endow'}, eh=formFields('policies',en).map(g=>Array.isArray(g)?g[5]||'':'').join(' '), e1=/What you own › Investments/.test(eh)&&!/Money, Investments/.test(eh);
      const nt=c=>{const x={...fmNew('holdings',state.members[0].id),cls:c}; return (detField('holdings',x,DETAILS.holdings.find(d=>d[0]==='notes')).match(/placeholder="([^"]*)"/)||[])[1]||''};
      const n1=/Matures/.test(nt('fd'))&&!/Matures/.test(nt('realestate'))&&!/Matures/.test(nt('gold'))&&!/Matures/.test(nt('lent'))&&!!nt('crypto');
      const hx={...fmNew('holdings',state.members[0].id),cls:'eqmf',value:5*LAKH,monthly:1e4}; const g0=!!growTxt('holdings',hx); fErr['holdings:'+hx.id+':value']={raw:'-5000',msg:'x'}; const g1=growTxt('holdings',hx)===''; delete fErr['holdings:'+hx.id+':value'];
      const ok=c1&&i1&&h1&&cr&&e1&&n1&&g0&&g1;
      return JSON.stringify({ok,why:JSON.stringify({c1,i1,h1,cr,e1,n1,g0,g1})})`);
    await check('p4-e2e2-forms: the two-windows dialog never makes an erased copy the main button; long names: first names on the 70 / 30 chip, "See your money" for you', `
      state=sample(); let got=null; const b0=bkAsk, raw=localStorage.getItem(KEY), d0=diskAt; bkAsk=async(t,b,btns)=>{got=btns; return ''};
      try{localStorage.removeItem(KEY); diskAt=12345; await twoPlaces()}finally{bkAsk=b0; if(raw!=null) localStorage.setItem(KEY,raw); diskAt=d0; saveErr=''; clash=false}
      const prim=(got||[]).find(b=>b[2]==='primary'), safe=!!prim&&prim[0]==='mine';
      ${FX.big}
      const two=state.members.filter(m=>!isDep(m)).slice(0,2), h=state.holdings.find(x=>x.cls!=='realestate')||state.holdings[0]; h.owner=''; h.split={[two[0].id]:70,[two[1].id]:30};
      tab='data'; sub.data='assets'; editing={list:'holdings',id:h.id}; render(); const chip=[...document.querySelectorAll('.hd-sb')].map(b=>b.textContent).find(t=>/ 70 \\/ /.test(t))||'';
      const first=chip===agFirst(two[0].name)+' 70 / '+agFirst(two[1].name)+' 30';
      const me=state.members.find(m=>m.rel==='self'); editing={list:'members',id:me.id}; render(); const btn=[...document.querySelectorAll('#sheet .btn[data-scope]')].map(b=>b.textContent.trim()).join('|');
      editing=null; state=sample(); tab='dash'; render();
      const ok=safe&&first&&/See your money/.test(btn);
      return JSON.stringify({ok,why:JSON.stringify({got:(got||[]).map(b=>b[0]+':'+b[2]),chip,btn})})`);
    /* round 2 */
    await check('p4-e2e2-forms round 2: a skipped EMI is named on the box and Home; asked once even after Back; goals typed count the step done; the finish bar; first names', `
      state=defaults(); state.sample=false; state.members=[{...fmNew('members'),name:'Meera Raghunathan Venkatesh',rel:'self',birth:YEAR-34,income:18*LAKH}];
      state.incomes=[]; state.expenses=[{...fmNew('expenses'),name:'Home',amount:60000}]; obNew(); obGo('own');
      await obAct('loan',{dataset:{k:'home'}}); const l=state.loans[0]; l.balance=45*LAKH; render();
      obContinue(); obContinue(); const went=state.onboard.step!=='own';
      obGo('own'); const again=(document.querySelector('.p4e2f-emi')||{}).textContent||''; obContinue(); const once=state.onboard.step!=='own'&&!/Continue again/.test(again)&&/add it later in Loans/.test(again);
      const cf=mbCells().find(c=>c.k==='cf'), box=cf.st==='na'&&cf.word==='EMI missing'&&/leaves out the EMI on the home loan/.test(cf.line);
      obGo('box'); const boxNote=/Type the EMI on the home loan in Loans/.test((document.querySelector('.ob-pane')||{}).textContent||'');
      obGo('jgoal'); await obAct('goal',{dataset:{k:'home'}}); state.goals[state.goals.length-1].today=20*LAKH; obGo('jret'); const gdone=state.onboard.done.includes('jgoal');
      const lab=document.querySelector('label.j2-f[title]'), jr=!!lab&&lab.title==='Meera Raghunathan Venkatesh'&&/^Meera/.test(lab.textContent)&&!/Raghunathan/.test(lab.textContent)&&!!lab.querySelector('.p4e2f-nw');
      obGo('done'); const N=OB_K.filter(k=>k!=='box').length, dn=N-p4fLeft().length, w=(document.querySelector('.ob-pb>i')||{style:{}}).style.width, bar=dn<N&&Math.abs(parseFloat(w)-dn/N*100)<0.01;
      state.onboard.open=false; tab='dash'; render(); const home=/EMI on the home loan is not typed in yet/.test((document.querySelector('.p4e2f-hemi')||{}).textContent||'');
      l.emi=38000; render(); const gone=!document.querySelector('.p4e2f-hemi')&&mbCells().find(c=>c.k==='cf').word!=='EMI missing';
      state=sample(); tab='dash'; render(); const sampleQuiet=!p4e2fEmiGap().length&&!document.querySelector('.p4e2f-hemi');
      ${FX.big}
      const h=state.holdings.find(x=>x.cls!=='realestate')||state.holdings[0]; tab='data'; sub.data='assets'; editing={list:'holdings',id:h.id}; render();
      const chips=[...document.querySelectorAll('.hd-own>.hd-seg:not(.hd-seg2) .hd-sb[data-hdown*=":m:"]')].map(b=>b.textContent), fn=chips.length>0&&chips.every(t=>state.members.some(m=>agFirst(m.name)===t));
      editing=null; state=sample(); tab='dash'; render();
      const ok=went&&once&&box&&boxNote&&gdone&&jr&&bar&&home&&gone&&sampleQuiet&&fn;
      return JSON.stringify({ok,why:JSON.stringify({went,once,box,cf:[cf.st,cf.word,cf.line],boxNote,gdone,jr,bar,w,dn,home,gone,sampleQuiet,fn,chips})})`);
  }
  /* ---- p4-e2e2-forms end ---- */
  /* ---- p4-e2e2-home: a change card for a kind the family did not name, "Something changed?" per family, equal shares, ⌘K income, avatars, copy, fixture history ---- */
  { const FX = require('./fixtures/agree-madeup.js'), FAM = Object.keys(FX), L = `const L=f=>({${FAM.map(k => `${k}:()=>{${FX[k]}}`).join(',')}})[f]();`;
    await check('p4-e2e2-home: Ask Roots: "my PF is 12.84 L" proposed for an equity fund asks first (retired); PF to Employer PF and savings to the savings account do not (sample)', `${L}
      L('retired'); const q='My PF passbook shows 12 lakh 84 thousand', A=chPropose('Ok.\\nDO: change value | Index fund SIPs | 1284000',q), a=A.items[0]||{};
      const card=chCard({chg:A},0), off=/data-chact="ok"[^>]*disabled/.test(card)&&/Is this the holding you meant\\?/.test(card)&&/You said PF/.test(card);
      state=sample(); const B=chPropose('Ok.\\nDO: change value | Employer PF | 1284000\\nDO: change value | Savings account | 320000','My PF passbook shows 12 lakh 84 thousand and savings has 3.2 lakh');
      const C=chPropose('x\\nDO: change value | Index fund SIPs | 1900000','the index fund is 19 lakh now');
      const ok=!!a.odd&&a.big&&off&&B.items.length===2&&B.items.every(x=>!x.odd&&!x.big)&&C.items.length===1&&!C.items[0].odd;
      return JSON.stringify({ok,why:(a.odd||'no question')+' · sample '+B.items.map(x=>x.odd?'odd':'ok').join('/')+' · named '+(C.items[0]&&C.items[0].odd?'odd':'ok')})`);
    await check('p4-e2e2-home: "Something changed?" offers no raise, retirement or term-cover moment where no one works, and no grown child without a child', `${L}
      const ks=f=>{L(f); tab='dash'; render(); mmPickOpen(); const d=document.getElementById('mmPick'), k=[...d.querySelectorAll('.mm-pr')].map(b=>b.dataset.k), g=[...d.querySelectorAll('.mm-pg')].map(x=>x.textContent); mmPickClose(); return {k,g}};
      const R=ks('retired'), S=ks('sample'), E=ks('empty');
      const ok=!R.k.some(k=>['raise','retire','child','grown'].includes(k))&&R.k.includes('bonus')&&R.g.length===R.g.filter(Boolean).length&&['raise','retire','child','grown'].every(k=>S.k.includes(k))&&E.k.includes('raise')&&!E.k.includes('grown');
      return JSON.stringify({ok,why:'retired '+R.k.join(',')+' · sample '+S.k.length+' · empty '+E.k.join(',')})`);
    await check('p4-e2e2-home: equal amounts get equal shares that still add up to 100 (Home by kind on the retired family, pc100, e2Pcts)', `${L}
      const a=pc100([60,60,44]), b=e2Pcts([60,60,44]), c=pc100([1,1,1]), d=pc100([50,25,25]), e=pc100([20,7,7,7,59]);
      L('retired'); scope=''; tab='dash'; render(); const rows=[...document.querySelectorAll('#main tr[data-go]')].map(r=>[r.children[1].textContent,r.querySelector('.ib-p').textContent]);
      const by={}; for(const [v,p] of rows) (by[v]=by[v]||new Set()).add(p); const same=Object.values(by).every(s=>s.size===1), sum=rows.reduce((s,r)=>s+(parseInt(r[1])||0),0);
      const ok=a[0]===a[1]&&a.reduce((x,y)=>x+y,0)===100&&b.join()===a.join()&&c.reduce((x,y)=>x+y,0)===100&&d.join()==='50,25,25'&&e[1]===e[2]&&e[2]===e[3]&&e.reduce((x,y)=>x+y,0)===100&&rows.length>2&&same&&sum===100;
      return JSON.stringify({ok,why:a.join('/')+' · '+e.join('/')+' · '+rows.map(r=>r.join(' ')).join(', ')})`);
    await check('p4-e2e2-home: Home folds and hero: Shared scope titled "Owned together", a person by first name; the full stop stays with the underlined amount; avatars from the first name (big family)', `${L}
      L('retired'); tab='dash'; scope='joint'; render(); const j=[...document.querySelectorAll('#main details.fold>summary')].map(s=>s.textContent).join('|');
      L('single'); scope=shellScopes()[0][0]; render(); const p=[...document.querySelectorAll('#main details.fold>summary')].map(s=>s.textContent).join('|'), nb=!!document.querySelector('#main .e2h-nb');
      L('big'); scope=''; render(); const ib=[...document.querySelectorAll('#main .rows .li .ib')].map(x=>x.textContent.trim()).filter(Boolean); scope='';
      const ok=/Owned together, by kind/.test(j)&&/What Venkata owns, by kind/.test(p)&&nb&&ib[0]==='V'&&!ib.includes('S');
      return JSON.stringify({ok,why:'avatars '+ib.join(',')+' · nb '+nb})`);
    await check('p4-e2e2-home: ⌘K "pension" finds the pension and Money in (retired); "salary" finds Money in (sample)', `${L}
      L('retired'); const P=palAll('pension'), S0=(L('sample'),palAll('salary'));
      const ok=P.some(r=>r.g==='Items'&&/Pension/.test(r.l))&&P.some(r=>r.g==='Pages'&&/Money in/.test(r.l))&&S0.some(r=>r.g==='Pages'&&/Money in/.test(r.l));
      return JSON.stringify({ok,why:P.map(r=>r.g+':'+r.l).join(', ')})`);
    await check('p4-e2e2-home: the big and retired fixtures’ history is on the scale of their net worth (last month within 10% of today)', `${L}
      const r=f=>{L(f); const h=state.history.at(-1).net, n=totals().net; return h/n}; const a=r('big'), b=r('retired');
      return JSON.stringify({ok:a>.9&&a<1.1&&b>.9&&b<1.1,why:a.toFixed(3)+' · '+b.toFixed(3)})`);
    { const src = fs.readFileSync(path.join(__dirname, '..', 'www/index.html'), 'utf8'), hit = ['ollama.com', 'Google Sheets', 'Excel, Numbers'].filter(w => src.includes(w));
      n++; const ok = !hit.length; if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'} p4-e2e2-home: no web address or list of spreadsheet brands in the copy${hit.length ? ' · ' + hit.join(', ') : ''}`); }
    /* second fixes */
    await check('p4-e2e2-home: a change card waiting for "Yes, it is right" shows no green ticks and says why Approve is off; the kind is named as a label (retired)', `${L}
      L('retired'); const q='My PF passbook shows 12 lakh 84 thousand', A=chPropose('Ok.\\nDO: change value | Index fund SIPs | 1284000',q), m={chg:A};
      const c1=chCard(m,0); A.items[0].sure=true; const c2=chCard(m,0);
      const ok=!/class="ch-ok"/.test(c1)&&/e2h-wait/.test(c1)&&/listed under Equity funds/.test(c1)&&!/SIPs is /.test(c1)&&/class="ch-ok"/.test(c2)&&!/e2h-wait/.test(c2)&&!/data-chact="ok"[^>]*disabled/.test(c2);
      return JSON.stringify({ok,why:(A.items[0].odd||'')})`);
    await check('p4-e2e2-home: "Left each month" on a change card starts from the month as it is: a retired family that spends more than comes in is short before the goal', `${L}
      L('retired'); const F=agFree(), A=chFig(), C=chPropose('Ok.\\nDO: change goal | New bike | 200000 | 2028','add a goal for a new bike 2 lakh in 2028'), E=chEffect(C.items);
      const card=chCard({chg:C},0), row=(card.match(/Left each month[\\s\\S]*?<\\/div>/)||[''])[0].replace(/<[^>]+>/g,' ');
      const ok=F.idle<0&&A.free<=F.idle&&E&&E.B.free<A.free&&!/₹0 spare/.test(row)&&/short[\\s\\S]*short/.test(row);
      return JSON.stringify({ok,why:'idle '+F.idle+' · before '+A.free+' · after '+(E&&E.B.free)+' · '+row.replace(/\\s+/g,' ').trim()})`);
    await check('p4-e2e2-home: Home: the net worth card and the side column end together (the chart takes the extra height), the side never stretched by the chart (big, sample)', `${L}
      const H=e=>e.getBoundingClientRect().height, run=f=>{L(f); scope=''; tab='dash'; render(); try{p3sBalance()}catch(e){} const t=document.querySelector('#main>.hm-top-h'), hero=t&&t.querySelector(':scope>.hm-hero'), side=t&&t.querySelector(':scope>.hm-side');
        const two=!!t&&getComputedStyle(t).gridTemplateColumns.trim().split(/\\s+/).length>1; return {two,d:hero&&side?Math.round(H(side)-H(hero)):0,x:e2hChX}};
      const B=run('big'), S0=run('sample');
      const ok=(B.two?B.d<=8&&(B.x>0||B.d>=-8):B.x===0)&&(S0.two?S0.d<=8:S0.x===0)&&B.x<=280;
      return JSON.stringify({ok,why:'big '+JSON.stringify(B)+' · sample '+JSON.stringify(S0)})`);
    await check('p4-e2e2-home: "Why the line dips" chips are one run of text (no gap before the comma after a shortened goal name)', `${L}
      L('big'); tab='dash'; scope=shellScopes()[0][0]; render(); nwDraw(); const ch=[...document.querySelectorAll('#main .nw-dips .nw-dp')];
      const ok=ch.length>0&&ch.every(c=>c.children.length===2&&c.children[1].tagName==='SPAN'&&[...c.childNodes].every(n=>n.nodeType!==3||!n.textContent.trim())); scope='';
      return JSON.stringify({ok,why:ch.map(c=>c.textContent).join(' | ')})`);
  }
  /* ---- p4-e2e2-home end ---- */
  /* ---- p4-rule-ybyr: owner rule (19 Dec 2026), Year by year opens on Today's prices; every place says which prices ---- */
  { const FX = require('./fixtures/agree-madeup.js'), FAM = Object.keys(FX), LD = `const L=f=>({${FAM.map(k => `${k}:()=>{${FX[k]}}`).join(',')}})[f]();`;
    const YY = `const YY=()=>{kpOpen=false;editing=null;tab='flow';sub.flow='years';render();return document.getElementById('main')}, TX=e=>(e&&e.innerText||'').replace(/[\\u00a0\\u202f]/g,' '), NF=v=>fmt(v).replace(/[\\u00a0\\u202f]/g,' ');`;
    await check('p4-rule-ybyr: on all six made-up families Year by year opens on Today\u2019s prices: the switch, the line under the title, the savings in the last open row with money left (÷ the price rise) and Ask Roots\u2019 lines agree; the empty family gets the way in, no prices line', `${YY} ${LD}
      const bad=[], out=[]; for(const f of ${JSON.stringify(FAM)}){L(f); lfReal=true; locked=true; render(); locked=false; const m=YY(), t=TX(m), Y=lifeYears(), A=p4AskLines('yearbyyear').join(' ');
        if(/NaN|undefined|Infinity/.test(t)) bad.push(f+' NaN');
        if(!Y){if(document.querySelector('#main .p4ry-p')||!document.querySelector('#main .lf-empty')) bad.push(f+' empty card'); out.push(f+' empty'); continue}
        const on=document.querySelector('#main .lf-hd [data-act="lfReal"][aria-checked="true"]'), ln=TX(document.querySelector('#main .p4ry-p'));
        const trs=[...document.querySelectorAll('#main .lf-t tbody tr:not(.lf-fold)')].map(e=>[e,Y.rows.find(x=>String(x.y)===TX(e.querySelector('th b')))]).filter(([e,x])=>x&&x.savings>1e5&&x.up>1.01), [tr,r]=trs.length?trs[trs.length-1]:[null,Y.rows[0]], sv=TX(tr&&tr.querySelector('td:nth-of-type(7) b'));
        if(!on||on.dataset.v!=='1'||!/Today's prices/.test(on.textContent)) bad.push(f+' switch');
        if(!/^Amounts in today's prices/.test(ln)||!/Choose That year's rupees/.test(ln)) bad.push(f+' line “'+ln.slice(0,40)+'”');
        if(!tr||!(r.up>1.01)||sv!==NF(r.savings/r.up)) bad.push(f+' row '+sv+' vs '+NF(r.savings/r.up));
        if(!/The page opens in today's prices/.test(A)||!/each year's own rupees/.test(A)) bad.push(f+' ask');
        if(Y.big.length&&!A.includes(NF(Y.big[0].gsum/Y.big[0].up)+" in today's prices")) bad.push(f+' ask goal years');
        if(!Y.working&&!/Paid from savings since retiring\\s+[^\\n]*, in today’s prices/.test(t)) bad.push(f+' tile');
        out.push(f+' '+r.y+' '+sv+' (that year '+NF(r.savings)+')')}
      state=sample(); tab='dash'; render(); return JSON.stringify({ok:!bad.length,why:(bad.join(', ')||'all on today\u2019s prices')+' · '+out.join(', ')})`);
    await check('p4-rule-ybyr: sample and retired: That year\u2019s rupees is still offered and the choice holds across pages; the line, the row and the tile follow it; a lock goes back to Today\u2019s prices; the left-over note\u2019s savings say that year\u2019s rupees', `${YY} ${LD}
      const bad=[]; for(const f of ['sample','retired']){L(f); lfReal=true; YY(); const b=document.querySelector('#main [data-act="lfReal"][data-v="0"]'); if(!b){bad.push(f+' no button'); continue} b.click(); await new Promise(r=>setTimeout(r,30));
        tab='dash'; render(); const m=YY(), t=TX(m), Y=lifeYears(), ln=TX(document.querySelector('#main .p4ry-p')), trs=[...document.querySelectorAll('#main .lf-t tbody tr:not(.lf-fold)')].map(e=>[e,Y.rows.find(x=>String(x.y)===TX(e.querySelector('th b')))]).filter(([e,x])=>x&&x.savings>1e5&&x.up>1.01), [tr,r]=trs.length?trs[trs.length-1]:[null,Y.rows[0]], sv=TX(tr&&tr.querySelector('td:nth-of-type(7) b'));
        if(lfReal!==false||!document.querySelector('#main [data-act="lfReal"][data-v="0"][aria-checked="true"]')) bad.push(f+' choice lost');
        if(!/^Amounts in that year's rupees/.test(ln)) bad.push(f+' line');
        if(sv!==NF(r.savings)||NF(r.savings)===NF(r.savings/r.up)) bad.push(f+' row '+sv+' vs '+NF(r.savings));
        if(!Y.working&&(!/rising with prices/.test(t)||/costs[^\\n]*, in today’s prices/.test(t))) bad.push(f+' tile');
        if(Y.working){lfSaved=true; const s2=TX(YY()); lfSaved=false; if(!/savings when work stops \\(in that year’s rupees\\) would be/.test(s2)) bad.push(f+' saved note “'+((s2.match(/Count it as saved[^\\n]*/)||[''])[0]).slice(0,120)+'”')}
        locked=true; render(); locked=false; YY(); if(lfReal!==true||!document.querySelector('#main [data-act="lfReal"][data-v="1"][aria-checked="true"]')) bad.push(f+' lock')}
      lfReal=true; state=sample(); tab='dash'; render(); return JSON.stringify({ok:!bad.length,why:bad.join(', ')||'offered, holds, follows, resets on lock'})`);
    await check('p4-rule-ybyr: big family: Ask Roots\u2019 big goal years give each year\u2019s own rupees and today\u2019s prices; Your plan\u2019s link to the page says today\u2019s prices; Home and the Family Report quote no Year by year figure', `${YY} ${LD}
      L('big'); lfReal=true; render(); const Y=lifeYears(), A=p4AskLines('yearbyyear'), g=A.find(x=>/^- Biggest goal years:/.test(x))||'';
      const both=!Y||!Y.big.length||Y.big.every(r=>g.includes(r.y+' ('+NF(r.gsum)+', '+NF(r.gsum/r.up)+" in today's prices"));
      tab='needs'; sub.needs='plan'; render(); const yp=TX(document.getElementById('main')); tab='dash'; render(); const hm=TX(document.getElementById('main')); const rp=reportHTML();
      const quiet=/Year by year\\s*Money in and out, every year, in today’s prices/.test(yp)&&!/Your money, year by year/.test(hm)&&!/Your money, year by year/.test(rp);
      state=sample(); tab='dash'; render(); return JSON.stringify({ok:both&&quiet&&A.length>2,why:'goal years “'+g.slice(0,140)+'”, plan link/home/report '+[/Year by year\\s*Money in and out, every year, in today’s prices/.test(yp),/Your money, year by year/.test(hm),/Your money, year by year/.test(rp)]+' “'+((yp.match(/[^]{0,300}Year by year[^]{0,300}/)||[''])[0])+'”'})`);
  }
  /* ---- p4-rule-ybyr end ---- */
  /* ---- p4-rule-fdint ---- */
  /* Owner rule (19 Dec 2026): typed interest that is an FD, post office deposit or bond's own interest (e22fIntOnce's match) stops
     that part of the holding's growth while anyone works, in simulate(), drGrow() and so needs() and lifeYears(). Made-up families:
     desktop/fixtures/agree-madeup.js. None of the six has a working path with such a line (the retired couple's FD interest is
     matched, but no one works), so their figures are the same with the rule on or off; the sample and big families get a line here. */
  { const FX = require('./fixtures/agree-madeup.js'), FAM = Object.keys(FX);
    const FIG = `const fig=()=>{const n=needs(), s=simulate({months:600,skipRE:true}), Y=lifeYears(); return {proj:n?n.proj:null,corpus:n?n.corpus:null,raw:n?n.raw&&n.raw.proj:null,out:n?n.out:null,nom:s.nom[Math.min(s.N,240)],yrs:Y?Y.rows.map(r=>Math.round(r.savings)).join(','):''}};
      const both=()=>{fdiOff=true; let a; try{a=fig()}finally{fdiOff=false} return [a,fig()]}; const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);`;
    /* the sample family's FD (₹5 L, the FD rate) with its whole interest typed in Money in, in no one's name */
    const ADD = (who, part) => `var fd=state.holdings.find(h=>h.cls==='fd'); {const yr=Math.round(fd.value*classRet(fd)/100); state.incomes.push({id:uid(),owner:${who},type:'interest',name:'FD interest',amount:Math.round(yr*${part}/12*100)/100,freq:'m',account:'Savings account'})}`;
    await check('p4-rule-fdint: all six made-up families: with no typed interest matched while anyone works, needs(), simulate() and Year by year are the same with the rule on or off; the retired couple’s FD interest is matched (part of the FD’s interest) and changes nothing, as no one works', `
      const out=[]; let ok=true; for(const [k,c] of [${FAM.map(k => `['${k}',()=>{${FX[k]}}]`).join(',')}]){c(); ${FIG} const [a,b]=both(), M=fdiShares(); const sh=[...M.values()].map(v=>+v.toFixed(3));
        const want=k==='retired'?sh.length===1&&sh[0]>0&&sh[0]<1:!M.size; if(!same(a,b)||!want) ok=false; out.push(k+' '+(same(a,b)?'same':'DIFF')+' '+JSON.stringify(sh))}
      state=sample(); tab='dash'; render(); return JSON.stringify({ok,why:out.join(' · ')})`);
    await check('p4-rule-fdint: sample with the FD’s whole interest typed (no owner): the FD stays at its value until work stops, then grows at the after-you-stop rate; retirement money likely falls, the aim does not move; the holding’s own growth is put back after each sum', `${FX.sample}; ${ADD("''", 1)} ${FIG}
      const before=JSON.stringify(state.holdings), M=fdiShares(), W=workPlan(), g=drGrow(fd,fd.value,0,W.R+12,W), [a,b]=both(), after=JSON.stringify(state.holdings);
      const post=Math.pow(1+state.levers.postRet/100,1/12)-1;
      const ok=M.size===1&&M.get(fd.id)===1&&Math.abs(g[W.R]-fd.value)<1e-6&&Math.abs(g[W.R+12]-fd.value*Math.pow(1+post,12))<1e-3&&b.proj<a.proj&&b.raw<a.raw&&Math.abs(b.corpus-a.corpus)<1e-6&&b.nom<a.nom&&before===after&&!('ret' in fd&&fd.ret!==JSON.parse(before).find(h=>h.id===fd.id).ret);
      state=sample(); tab='dash'; render(); return JSON.stringify({ok,why:'likely '+fmt(a.proj)+' → '+fmt(b.proj)+' ('+fmt(b.proj-a.proj)+'), aim '+fmt(a.corpus)+' → '+fmt(b.corpus)+', FD at the year work stops '+fmt(g[W.R])})`);
    await check('p4-rule-fdint: the match is From what you own’s: the FD owner’s income matches, another person’s does not, a part typed stops that part only, and an HUF’s FD never matches', `${FX.sample}; const a0=state.members[0].id, b0=state.members[1].id;
      ${ADD('a0', 1)} const own=fdiShares().get(fd.id); state.incomes.pop();
      ${ADD('b0', 1)} const other=fdiShares().size; state.incomes.pop();
      ${ADD("''", 0.5)} const half=fdiShares().get(fd.id); const W=workPlan(), g=drGrow(fd,fd.value,0,W.R,W)[W.R], g0=(()=>{fdiOff=true; try{return drGrow(fd,fd.value,0,W.R,W)[W.R]}finally{fdiOff=false}})();
      const halfOk=g>fd.value&&g<g0&&Math.abs(g/(fd.value*Math.pow(1+classRet(fd)*(1-half)/100,W.R/12))-1)<1e-9;
      state.hufs=[{id:'hufX',name:'Made-up HUF',karta:a0}]; Object.assign(fd,{owner:'',huf:'hufX'}); const huf=fdiShares().size;
      const ok=own===1&&other===0&&Math.abs(half-.5)<.01&&halfOk&&huf===0;
      state=sample(); tab='dash'; render(); return JSON.stringify({ok,why:JSON.stringify({own,other,half:+(half||0).toFixed(3),g:Math.round(g),g0:Math.round(g0),huf})})`);
    await check('p4-rule-fdint: Money in no longer asks to set the FD’s growth to 0: sample says the FD stays at its value until work stops; retired says it is counted once in the plan too; empty has no such sentence', `
      const txt=()=>{tab='flow'; sub.flow='in'; render(); return document.querySelector('#main').innerText};
      ${FX.sample}; ${ADD("''", 1)} const s=txt(); ${FX.retired}; const r=txt(); ${FX.empty}; const e=txt();
      const ok=!/growth to 0/.test(s+r+e)&&s.includes('In your plan, until work stops, “Fixed deposits” stays at its value and the interest typed here is the money in, so it is not counted twice.')&&/In your plan this interest is part of what “.+” earns as it grows, and that pays your living costs from savings, so it is counted once there too\\./.test(r)&&!/In your plan/.test(e);
      state=sample(); tab='dash'; render(); return JSON.stringify({ok,why:JSON.stringify([(s.match(/In your plan[^\\n]*/)||[''])[0],(r.match(/In your plan[^\\n]*/)||[''])[0]])})`);
    await check('p4-rule-fdint: big family with an FD interest line: retirement money likely falls a little, the aim and the year by year rows stay sane; Your plan, Retirement and Year by year draw with no error', `${FX.big}; const fdH=state.holdings.find(h=>h.cls==='fd'||h.cls==='bonds'||(h.cls==='post'&&h.ptype!=='ppf'&&h.ptype!=='ssy'));
      if(!fdH) return JSON.stringify({ok:false,why:'no FD in the big family'}); const yr=Math.round(fdH.value*(fdH.intRate!=null&&fdH.intRate!==''?+fdH.intRate:classRet(fdH))/100);
      state.incomes.push({id:uid(),owner:'',type:'interest',name:'FD interest',amount:Math.round(yr/12),freq:'m',account:'Savings account'}); ${FIG} const [a,b]=both();
      let err=''; for(const [t,s] of [['needs','plan'],['needs','retire'],['flow','years'],['flow','in']]){try{tab=t; sub[t]=s; render()}catch(e){err+=t+'/'+s+': '+e.message}}
      const ok=fdiShares().size>=1&&b.proj<a.proj&&b.proj>a.proj*.9&&Math.abs(b.corpus-a.corpus)<1e-6&&!err&&!/NaN|undefined/.test(document.querySelector('#main').innerText);
      state=sample(); tab='dash'; render(); return JSON.stringify({ok,why:'likely '+fmt(a.proj)+' → '+fmt(b.proj)+' '+err})`);
  }
  /* ---- p4-rule-fdint end ---- */
  /* ---- p4-rule-loan70 ---- */
  /* Owner rule (19 Dec 2026): a home loan is repaid by about 70. Rent or own's default loan years end when the youngest earner
     turns 70 (at most 20, at least 5); a family where no one earns gets no loan by default, and the card says why. */
  { const FX = require('./fixtures/agree-madeup.js'), FAM = Object.keys(FX);
    const TXT = `const L=f=>({${FAM.map(k => `${k}:()=>{${FX[k]}}`).join(',')}})[f](); const full=()=>{tab='data';sub.data='prop';kpOpen=false;editing=null;lfHomeFull=true;render();const t=document.getElementById('main').innerText.replace(/[\\u00a0\\u202f]/g,' ');lfHomeFull=false;return t}, short=()=>{tab='data';sub.data='prop';kpOpen=false;editing=null;lfHomeFull=false;render();return document.getElementById('main').innerText.replace(/[\\u00a0\\u202f]/g,' ')}, cnt=(t,r)=>(t.match(r)||[]).length;`;
    await check('p4-rule-loan70: sample, big, single, carer moving in next year: 20 years (the usual top), the rule said once on the full check and not on the short card; sample figures unchanged', `${TXT}
      const bad=[], ages={sample:34,big:34,single:42,carer:39};
      for(const f of ['sample','big','single','carer']){L(f); state.lfHome={price:1.5*CR,year:YEAR+1,rent:40000}; const H=homeCheck();
        if(H.yrs!==20||!H.rl||!H.rl.yAuto||H.rl.at!==ages[f]||H.loan!==1.2*CR) bad.push(f+' yrs '+H.yrs+' at '+(H.rl&&H.rl.at));
        const t=full(); if(cnt(t,/repaid by about 70/g)!==1||!t.includes('would be '+ages[f]+', so Roots uses 20 years')||/NaN|undefined|Infinity/.test(t)) bad.push(f+' text');
        if(f!=='single'&&!t.includes('the youngest earner, ')) bad.push(f+' youngest'); if(/about 70/.test(short())) bad.push(f+' short')}
      L('sample'); state.lfHome={price:1.2e7,year:2030,rent:35000}; const H=homeCheck(); if(Math.round(H.emi)!==83311||H.yrs!==20) bad.push('pinned emi '+Math.round(H.emi));
      return JSON.stringify({ok:!bad.length,why:bad.join(', ')||'ok'})`);
    await check('p4-rule-loan70: the years shrink as the earner ages: carer in YEAR+20 (Farhana 58; Joseph has stopped work, so she is the only earner) 12 years, the comparison ends with the loan; single in YEAR+15 (56) 14, YEAR+16 (57) 13; an earner working past 65 (retire 75) in YEAR+30 (71) still 5 with the short-loan warning; typed years are kept with no rule note', `${TXT}
      const bad=[], y=(f,k)=>{L(f); state.lfHome={price:1.5*CR,year:YEAR+k,rent:40000}; return homeCheck()};
      let H=y('carer',20); if(H.yrs!==12||H.endY!==YEAR+32) bad.push('carer '+H.yrs); let t=full(); if(!t.includes('In '+(YEAR+20)+' Farhana would be 58, so Roots uses 12 years, and compares renting and owning over those years, to '+(YEAR+32))) bad.push('carer text '+(t.match(/Farhana[^.]*would be[^.]*/)||['?'])[0]);
      if(!document.querySelector('[data-lfh="yrs"]')||document.querySelector('[data-lfh="yrs"]').placeholder!=='12') bad.push('placeholder');
      H=y('single',15); if(H.yrs!==14) bad.push('single15 '+H.yrs); if(p4e2LoanAge(H)) bad.push('warn15');
      H=y('single',16); if(H.yrs!==13) bad.push('single16 '+H.yrs);
      L('single'); state.members[0].retire=75; state.lfHome={price:1.5*CR,year:YEAR+30,rent:40000}; H=homeCheck(); if(H.yrs!==5||H.rl.none) bad.push('single30 '+H.yrs); const w=p4e2LoanAge(H); if(!/In \\d{4} Venkata would be 71, so even the shortest loan Roots assumes, 5 years, would end at age 76, past about 70/.test(w)) bad.push('warn30 '+w);
      t=full(); if(cnt(t,/repaid by about 70/g)!==1||!/Loan length/.test(t)) bad.push('once30');
      L('sample'); state.lfHome={price:1.5*CR,year:YEAR+1,rent:40000,yrs:25}; H=homeCheck(); if(H.yrs!==25||H.rl.yAuto) bad.push('typed '+H.yrs); t=full(); if(/repaid by about 70/.test(t)) bad.push('typed note');
      return JSON.stringify({ok:!bad.length,why:bad.join(', ')||'ok'})`);
    await check('p4-rule-loan70: earners who will have stopped work by the move-in year give no loan: single in YEAR+24 and YEAR+30 (Venkata retires at 58), big in YEAR+30; the card names who and why, once, and no short-loan warning; a working child does not count as an earner', `${TXT}
      const bad=[];
      for(const [f,k] of [['single',24],['single',30],['big',30]]){L(f); state.lfHome={price:1.5*CR,year:YEAR+k,rent:40000}; const H=homeCheck();
        if(H.loan!==0||H.dp!==100||!H.rl.dAuto||H.rl.why!=='stops'||H.yrs!==20) bad.push(f+k+' loan '+H.loan+' '+(H.rl&&H.rl.why)); if(p4e2LoanAge(H)) bad.push(f+k+' warn');
        const t=full(), want=f==='single'?'By '+(YEAR+k)+' Venkata will have stopped work (the retirement age in Family is 58)':'By '+(YEAR+k)+' everyone who earns today will have stopped work';
        if(!t.includes(want)||cnt(t,/Roots assumes no loan/g)!==1||/youngest earner|Loan length|A new ₹0 loan|would be 7\\d|would be 6\\d/.test(t)) bad.push(f+k+' text')}
      L('sample'); const kid=state.members.find(m=>m.rel==='child'); Object.assign(kid,{birth:YEAR-23,income:4*LAKH}); state.lfHome={price:1.5*CR,year:YEAR+1,rent:40000}; const H=homeCheck(); if(H.rl.m===kid||/Child/.test(full().match(/youngest earner, [^,]*/)||'')) bad.push('kid');
      return JSON.stringify({ok:!bad.length,why:bad.join(', ')||'ok'})`);
    await check('p4-rule-loan70: retired and empty: no loan by default, cash ₹1.6 Cr for a ₹1.5 Cr home, EMI none, no interest row, the cash goes in once; retired says no one earns, empty says no pay is typed yet; a typed 20% down payment brings the loan back', `${TXT}
      const bad=[]; for(const f of ['retired','empty']){L(f); state.lfHome={price:1.5*CR,year:YEAR+1,rent:40000}; const H=homeCheck();
        if(H.loan!==0||H.emi!==0||H.dp!==100||Math.round(H.cash)!==16050000||!H.rl.dAuto||H.rl.why!==(f==='retired'?'retired':'nopay')) bad.push(f+' loan '+H.loan+' dp '+H.dp+' '+(H.rl&&H.rl.why));
        if(p4e2LoanAge(H)) bad.push(f+' warn');
        let t=full(); if(cnt(t,/Roots assumes no loan/g)!==1||!/none: no loan/.test(t)||/Rent passes the EMI|the rent is more than the EMI|Loan length|set the down payment to 100%|Interest over|put in over|NaN|undefined|—% |— of/.test(t)||!t.includes('₹1.6 Cr goes in once, in '+(YEAR+1))) bad.push(f+' full');
        if(f==='retired'&&!t.includes('No one in the family earns a salary')) bad.push('retired why'); if(f==='empty'&&(!t.includes('No pay is typed for anyone in the family yet')||/No one in the family earns/.test(t))) bad.push('empty why');
        if(document.querySelector('[data-lfh="dp"]').placeholder!=='100') bad.push(f+' dp placeholder');
        t=short(); if(cnt(t,/Roots assumes no loan/g)!==1||/set the down payment to 100%/.test(t)) bad.push(f+' short');
        state.lfHome.dp=20; const H2=homeCheck(); if(H2.loan!==1.2*CR||H2.yrs!==20||H2.rl.dAuto) bad.push(f+' typed dp'); if(/Roots assumes no loan/.test(full())) bad.push(f+' typed note')}
      return JSON.stringify({ok:!bad.length,why:bad.join(', ')||'ok'})`);
    await check('p4-rule-loan70: Ask Roots: rent or own says the default years (sample) or no loan with no ₹0 EMI line (retired, empty); the shorter comparison (carer YEAR+20); nothing for typed years', `${TXT}
      const bad=[]; L('sample'); state.lfHome={price:1.5*CR,year:YEAR+1,rent:40000}; let a=p4AskLines('rentorown').join(' '); if(!/youngest earner turns about 70[^:]*: 20 years/.test(a)||/comparison also ends/.test(a)) bad.push('sample');
      L('carer'); state.lfHome={price:1.5*CR,year:YEAR+20,rent:40000}; a=p4AskLines('rentorown').join(' '); if(!a.includes(': 12 years, at most 20 and at least 5; the rent-or-own comparison also ends with the loan, in '+(YEAR+32))) bad.push('carer '+a.slice(-200));
      for(const f of ['retired','empty']){L(f); state.lfHome={price:1.5*CR,year:YEAR+1,rent:40000}; a=p4AskLines('rentorown').join(' ').replace(/[\\u00a0\\u202f]/g,' ');
        if(!/assumes no loan/.test(a)||!/no loan, so no EMI/.test(a)||/loan ₹0|for 20 years, EMI|<[a-z]/.test(a)||(f==='empty'&&!/No pay is typed/.test(a))) bad.push(f+' '+a.slice(0,240))}
      L('sample'); state.lfHome={price:1.5*CR,year:YEAR+1,rent:40000,yrs:15}; a=p4AskLines('rentorown').join(' '); if(/about 70/.test(a)) bad.push('typed');
      state=sample(); tab='dash'; render();
      return JSON.stringify({ok:!bad.length,why:bad.join(', ')||'ok'})`);
  }
  /* ---- p4-rule-loan70 end ---- */
  /* ---- p4-rule-mixcap: owner rule (19 Dec 2026): a retired family stops at level 2 of the books' 5 (index fund, money market and banking & PSU funds); no aggressive hybrid, large & mid cap or higher kind is offered; held funds are kept and explained, not sold (made-up families: desktop/fixtures/agree-madeup.js) ---- */
  { const FX = require('./fixtures/agree-madeup.js'), FAM = Object.keys(FX);
    const TXT = `const tx=s=>String(s||'').replace(/<[^>]+>/g,' ').replace(/&amp;/g,'&').replace(/[\\u00a0\\u202f]/g,' ').replace(/\\s+/g,' ');`;
    const UP = `const UP=/\\+ (Aggressive hybrid|Large & mid cap|Mid cap|Small cap|Abroad|Large cap|Multi cap|Flexi cap)/;`;
    /* the retired couple, also holding an aggressive hybrid, a large & mid cap fund (with a SIP when sip) and a balanced advantage fund */
    const HELD = sip => `{const s=state, a=s.members[0].id, mf=s.holdings.find(h=>h.name==='Mutual fund SIPs'); Object.assign(mf,{cls:'hybmf',name:'Aggressive hybrid fund - Direct Plan - Growth',fundKind:'Aggressive hybrid'});
      const mk=o=>s.holdings.push(Object.assign({id:uid(),owner:a,monthly:0,stepup:null,ret:null,fundPlan:'direct',asOf:Date.now()},o));
      mk({cls:'eqmf',name:'Large and mid cap fund - Direct Plan - Growth',value:6*LAKH,invested:5*LAKH,monthly:${sip ? 5000 : 0},fundKind:'Large & mid cap'});
      mk({cls:'hybmf',name:'Balanced advantage fund - Direct Plan - Growth',value:3*LAKH,invested:3*LAKH,fundKind:'Balanced advantage'})}`;
    await check('p4-rule-mixcap: Our mix on every made-up family: the retired couple works to level 2 at most and is offered no kind above it; the working families keep their level (sample 3, single 3, carer 3, big 5)', `${TXT} ${UP}
      const out=[], bad=[], want={sample:3,single:3,carer:3,big:5};
      for(const f of ${JSON.stringify(FAM)}){ ({${FAM.map(k => `${k}:()=>{${FX[k]}}`).join(',')}})[f]();
        const P=mixPlan(); if(!P||!P.T){out.push(f+' no mix'); continue}
        const R=mx7Funds(P), t=tx(R.html), ret=rmcOn();
        if(ret&&(R.lvl>2||UP.test(t)||!/level 2 of 5/.test(R.fig)||!/With work stopped, Roots (stops at|goes no higher than) level 2/.test(t))) bad.push(f+' level '+R.lvl);
        if(!ret&&want[f]&&R.lvl!==want[f]) bad.push(f+' '+R.lvl+'≠'+want[f]);
        if(!ret&&/With work stopped, Roots/.test(t)) bad.push(f+' has the retired note');
        out.push(f+(ret?' (retired)':'')+' L'+R.lvl+': '+R.fig)}
      return JSON.stringify({ok:!bad.length&&out.length===${FAM.length},why:(bad.length?bad.join('; ')+' · ':'')+out.join(' | ')})`);
    for (const sip of [false, true])
      await check(`p4-rule-mixcap: retired couple holding an aggressive hybrid, a large & mid cap and a balanced advantage fund${sip ? ', with a SIP' : ', no SIP'}: each is kept and explained, none sold or switched; any kind added is level 2's (index, money market, banking & PSU)`, `${TXT} ${UP} ${FX.retired}; ${HELD(sip)}
        const R=mx7Funds(mixPlan()), t=tx(R.html), adds=(e2iMx7Adds.last||[]).slice(), kept=(t.match(/Keep, no new money/g)||[]).length;
        const ok=rmcOn()&&R.lvl===2&&kept===2&&/An aggressive hybrid fund keeps about 75% in shares/.test(t)&&!/switch it to/.test(t)&&/nothing needs to be moved or switched/.test(t)&&!UP.test(t)
          &&adds.every(k=>['index','mm','bpsu'].includes(k))&&(${sip}?adds.length>0&&/get new money/.test(t):!adds.length&&/(\\d+) to keep/.test(t)&&+t.match(/(\\d+) to keep/)[1]===3);
        return JSON.stringify({ok,why:R.fig+' · '+(t.match(/\\d+ (get new money|to keep)/)||[''])[0]+' · kept '+kept+' · adds '+adds.join(',')})`);
    await check('p4-rule-mixcap: Fund health’s “You are here” for the retired couple: past level 2 it says the held funds are kept and adds no kind; the level line says Our mix works to level 2 at most; no lower-case “psu”', `${TXT} ${FX.retired}; ${HELD(true)}
      const t=tx(fundCard()), y=(t.match(/You are here:.*?(?=From the kinds)/)||[''])[0];
      const ok=/You hold funds above level 2/.test(y)&&/kept and nothing is sold/.test(y)&&!/next step, when you are ready|Before adding/.test(y)&&/With work stopped, Our mix works to level 2 at most/.test(y)&&!/banking & psu/.test(t);
      return JSON.stringify({ok,why:y.slice(0,260)})`);
    await check('p4-rule-mixcap: Family stage and the retirement texts for the retired couple (₹1 Cr+ stage too): no funds abroad, no mid-sized fund, no aggressive hybrid for the share part; Roots’ level 2 is named', `${TXT} ${FX.retired}; for(const h of state.holdings) if(h.cls!=='realestate'){h.value*=3; if(h.invested) h.invested*=3}
      sub.sugg='mix'; const v=tx(vSugg()), st=(v.match(/Family stage:.*?(?=Whole family|$)/)||[''])[0], pg=tx(mx7Page());
      const ok=/Growing/.test(st)&&!/companies abroad/.test(st)&&!/mid-sized/.test(st)&&/Roots keeps your funds at level 2/.test(st)&&!/\\(an? aggressive hybrid( fund)?\\)|gentle equity fund/.test(pg)&&/about 30% in shares, kept in the index fund/.test(pg);
      return JSON.stringify({ok,why:(st.match(/Family stage: [^(]*/)||[''])[0]+'· '+(pg.match(/about 30% in shares, kept[^;]*/)||[''])[0]})`);
    await check('p4-rule-mixcap: the fund score: a safe fund kept for a far goal points the retired couple to the index fund, not any equity fund; a working family still reads “an equity fund”', `${TXT}
      const r={}; for(const f of ['retired','sample']){ ({retired:()=>{${FX.retired}},sample:()=>{${FX.sample}}})[f]();
        const g={id:uid(),owner:'',kind:'other',name:'Far goal',today:5*LAKH,year:YEAR+12,infl:6}; state.goals.push(g);
        state.holdings.push({id:uid(),owner:state.members[0].id,cls:'debtmf',name:'Banking and PSU debt fund - Direct Plan - Growth',value:4*LAKH,invested:4*LAKH,monthly:0,fundKind:'Banking and PSU',fundPlan:'direct',goal:g.id,stepup:null,ret:null,asOf:Date.now()});
        const S=fhScore(), x=(S&&S.lost||[]).find(l=>l.q==='fit'&&/Far goal/.test(l.text)); r[f]=x?tx(x.text):''}
      const ok=/Roots keeps that part in the index fund/.test(r.retired)&&!/in an equity fund/.test(r.retired)&&/in an equity fund/.test(r.sample);
      return JSON.stringify({ok,why:'retired: '+r.retired.slice(0,150)})`);
    await check('p4-rule-mixcap: Life changes › Retirement is 5 years away (sample) and Our mix’s life stages keep the share part after work in the index fund, not an aggressive hybrid', `${TXT} ${FX.sample}
      const c=(mmCards()||[]).find(x=>x.k==='retire'), s0=c?tx(c.steps[0]):'', pg=tx(mx7Page());
      const ok=/kept in the index fund/.test(s0)&&!/aggressive hybrid/.test(s0)&&!/\\(aggressive hybrid\\)/.test(pg)&&/about 30% in shares, kept in the index fund/.test(pg);
      return JSON.stringify({ok,why:s0})`);
    await check('p4-rule-mixcap: a retired couple holding two aggressive hybrid funds and two mid cap funds: the second of each is kept with no new money to either, never “send new money to one fund of this kind”', `${TXT} ${FX.retired}; ${HELD(false)}
      {const s=state, a=s.members[0].id, mk=o=>s.holdings.push(Object.assign({id:uid(),owner:a,monthly:0,stepup:null,ret:null,fundPlan:'direct',asOf:Date.now(),invested:2*LAKH},o));
        mk({cls:'hybmf',name:'Second aggressive hybrid fund - Direct Plan - Growth',value:2*LAKH,fundKind:'Aggressive hybrid'});
        mk({cls:'eqmf',name:'Mid cap fund - Direct Plan - Growth',value:3*LAKH,fundKind:'Mid cap'}); mk({cls:'eqmf',name:'Second mid cap fund - Direct Plan - Growth',value:2*LAKH,fundKind:'Mid cap'})}
      const R=mx7Funds(mixPlan()), t=tx(R.html), kept=(t.match(/Keep, no new money/g)||[]).length;
      const ok=rmcOn()&&!/send new money to one fund/.test(t)&&kept===5&&/Holds much the same as Aggressive hybrid fund[^.]*\\. An aggressive hybrid fund keeps about 75% in shares/.test(t)&&!/nothing needs to move or switched/.test(t);
      return JSON.stringify({ok,why:R.fig+' · kept '+kept+' · '+(t.match(/Holds much the same[^.]*\\.[^.]*\\./g)||[]).join(' | ')})`);
    await check('p4-rule-mixcap: Check-up’s “After you retire” card says the share part is kept in the index fund (as Our mix and Life changes say), for the sample and the retired couple; the retired couple’s names level 2', `${TXT}
      const r={}; for(const f of ['sample','retired']){ ({retired:()=>{${FX.retired}},sample:()=>{${FX.sample}}})[f](); bkRuleList=null; const x=bkRules().find(q=>q.id==='afterret').fn(bkCtx()); r[f]=x?tx(x.fig+' · '+x.yard):''}
      const ok=Object.values(r).every(v=>!v||(/in shares, kept in the index fund/.test(v)&&!/gentle equity|aggressive hybrid/.test(v)))&&!!r.sample&&(!r.retired||/level 2 of the books/.test(r.retired))&&!/level 2 of the books/.test(r.sample);
      return JSON.stringify({ok,why:'sample: '+r.sample.slice(0,140)+' · retired: '+(r.retired||'(no card)').slice(0,140)})`);
  }
  /* ---- p4-rule-mixcap end ---- */
  /* ---- p4-rule-cover ---- */
  /* Owner rule (19 Dec 2026): life cover needed = max(0, the books' yardstick − the investments not set aside for goals or retirement),
     worked out once in lifeNeed() (rcFree()), so every screen shows the same figure. Made-up families: desktop/fixtures/agree-madeup.js */
  { const FX = require('./fixtures/agree-madeup.js');
    const TXT = `const FMT0=window.fmt; const T=(t,s)=>{kpOpen=false;editing=null;scope='';osOpen=null;mbOpen=null;tab=t;if(s)sub[t]=s;render();return document.getElementById('main').innerText.replace(/[\\u00a0\\u202f]/g,' ')}, fmt=x=>FMT0(x).replace(/[\\u00a0\\u202f]/g,' '), H=h=>{const d=document.createElement('div'); d.innerHTML=h; return (d.textContent||'').replace(/[\\u00a0\\u202f]/g,' ').replace(/\\s+/g,' ')};
      const junk=t=>/NaN|undefined|Infinity|\\[object/.test(t), words=t=>/\\b(buy|buying|sell|selling|best|recommended)\\b/i.test(t), up=x=>Math.ceil(x/(5*LAKH))*5*LAKH;
      const L=f=>({${Object.keys(FX).map(k => `${k}:()=>{${FX[k]}}`).join(',')}})[f](), E=()=>protection().life.filter(x=>x.earning);`;
    await check('p4-rule-cover: rcFree() on the sample: ₹34 L not set aside (₹21 L PF and NPS, ₹8 L emergency money, the home and jewellery left out); You ₹1.6 Cr − ₹20.9 L → ₹1.4 Cr, Spouse ₹1.1 Cr − ₹13.1 L → ₹1 Cr', `${TXT} L('sample');
      const F=rcFree(), [y,s]=E(), ids=new Set(F.parts.map(x=>x.h.cls)), out=['realestate','epf','nps'].every(k=>!ids.has(k))&&!F.parts.some(x=>ownJewel(x.h));
      const ok=F.total===34e5&&F.ret===21e5&&F.ef===8e5&&F.pots===0&&out&&y.base===16e6&&y.free===Math.round(F.total*y.share)&&y.need===14e6&&y.need===Math.max(0,up(y.base-y.free))&&s.base===11e6&&s.free===Math.round(F.total*s.share)&&s.need===1e7&&Math.abs(y.free+s.free-F.total)<=1;
      return JSON.stringify({ok,why:'free '+fmt(F.total)+' · You '+fmt(y.base)+' − '+fmt(y.free)+' = '+fmt(y.need)+' · Spouse '+fmt(s.base)+' − '+fmt(s.free)+' = '+fmt(s.need)})`);
    await check('p4-rule-cover: one figure on every screen (sample): Insurance › Life, Check-up’s money box and health checks, the how panel, Your plan’s cover line, the Family Report and Ask Roots; the how text shows the subtraction', `${TXT} L('sample');
      const [y,s]=E(), bad=[], has=(w,t,v)=>{if(!String(t).replace(/[\\u00a0\\u202f]/g,' ').includes(fmt(v))) bad.push(w+' '+fmt(v))};
      POL.tab='life'; const ins=T('data','cover'); has('insurance',ins,y.need); has('insurance',ins,s.need);
      const C=mbCells().find(c=>c.k==='life'); has('money box',C.line,y.need); has('money box',C.line,s.need);
      const hc=healthChecks().filter(c=>c.key==='life').map(c=>c.aim).join(' '); has('health checks',hc,y.need); has('health checks',hc,s.need);
      const D=h4Life(y.m.id), dm=H(D.math.join(' | ')); has('how panel',dm,y.base); has('how panel',dm,y.free); has('how panel',dm,y.need); if(!/savings not set aside/.test(dm)||!D.in.some(r=>r[0]==='Savings not set aside')) bad.push('how panel words');
      const how=H(insLifeHow(y)); has('how text',how,y.base); has('how text',how,y.free); has('how text',how,y.need); has('how text',how,rcFree().total); if(!/not set aside for goals, retirement \\(PF, NPS\\) or emergencies/.test(how)) bad.push('how words');
      const pl=T('needs','plan'); has('Your plan',pl,y.need-y.have); has('Your plan',pl,s.need-s.have);
      const rp=H(reportHTML()); has('report',rp,y.need); has('report',rp,s.need);
      const ak=insAskRule(); has('Ask Roots',ak,y.need); has('Ask Roots',ak,y.free); if(!/takes off the investments not set aside/.test(insRuleTxt())) bad.push('rule text');
      const all=ins+C.line+C.act+how+dm+ak; if(junk(all)) bad.push('junk'); if(words(how+dm+ak+insRuleTxt())) bad.push('words');
      return JSON.stringify({ok:!bad.length,why:bad.join(', ')||'You '+fmt(y.need)+', Spouse '+fmt(s.need)+' everywhere · '+how.slice(-170)})`);
    await check('p4-rule-cover: families with nothing free see no change: the sample with every investment marked for retirement keeps ₹1.6 Cr and ₹1.1 Cr and the old words; empty and retired have no earner and no free part', `${TXT} L('sample');
      for(const h of state.holdings) if(!h.goal) h.goal='ret'; const F=rcFree(), [y,s]=E(), how=H(insLifeHow(y));
      const one=F.total===0&&y.need===16e6&&s.need===11e6&&y.free===undefined&&y.base===undefined&&!/not set aside/.test(how+insLifeAimW(y))&&how.includes('so the aim is '+fmt(16e6));
      L('empty'); const e=rcFree(), ee=E(); L('retired'); const rf=rcFree(), re=E(), C=mbCells().find(c=>c.k==='life');
      const ok=one&&e.total===0&&!ee.length&&rf.total>0&&!re.length&&C.word==='Not needed';
      return JSON.stringify({ok,why:'marked: free '+fmt(F.total)+', You '+fmt(y.need)+' · empty '+ee.length+' earners · retired free '+fmt(rf.total)+', '+re.length+' earners, '+C.word})`);
    await check('p4-rule-cover: money in a goal pot, PF, NPS, property and jewellery is never taken off; a pot of ₹10 L from the index fund lowers the free part by ₹10 L (sample)', `${TXT} L('sample');
      const F0=rcFree(), y0=E()[0], h=state.holdings.filter(h=>h.cls==='eqmf').sort((a,b)=>b.value-a.value)[0], g=state.goals.find(g=>g.year>=YEAR);
      g.pot={from:[{h:h.id,amt:10e5}],pri:'must',latest:null}; const F1=rcFree(), y1=E()[0];
      const pf=state.holdings.find(h=>h.cls==='epf'), v=pf.value; pf.value+=50e5; const F2=rcFree(); pf.value=v;
      const gold=state.holdings.find(ownJewel), home=state.holdings.find(h=>h.cls==='realestate'), gv=gold?gold.value:0; if(gold) gold.value+=20e5; home.value+=1e7; const F3=rcFree();
      const ok=F1.total===F0.total-10e5&&F1.pots===10e5&&y1.free<y0.free&&y1.need>=y0.need&&F2.total===F1.total&&F3.total===F1.total&&!!gold;
      return JSON.stringify({ok,why:'free '+fmt(F0.total)+' → '+fmt(F1.total)+' with the pot; PF +₹50 L '+fmt(F2.total)+'; jewellery and home '+fmt(F3.total)+'; You '+fmt(y0.need)+' → '+fmt(y1.need)})`);
    await check('p4-rule-cover: single and carer: the earner’s share of what is free comes off (single ₹2.65 Cr − ₹31 L → ₹2.35 Cr; carer by take-home pay, shares of ₹42 L)', `${TXT}
      L('single'); const [a]=E(), fs=rcFree(); L('carer'); const [f,j]=E(), fc=rcFree();
      const ok=a.base===265e5&&a.free===fs.total&&a.need===up(a.base-a.free)&&a.need===235e5&&f.how==='pay'&&j.how==='pay'&&Math.abs(f.free+j.free-fc.total)<=1&&Math.abs(f.free/fc.total-f.share)<1e-6&&f.need===up(f.base-f.free)&&j.need===up(j.base-j.free)&&/takes off the savings/.test(H(insLifeHow(f)));
      return JSON.stringify({ok,why:'single '+fmt(a.base)+' − '+fmt(a.free)+' = '+fmt(a.need)+' · carer '+fmt(f.need)+' and '+fmt(j.need)+' of '+fmt(fc.total)+' free'})`);
    await check('p4-rule-cover: the big family’s savings meet the yardstick: no cover needed (₹0), Insurance › Life says the savings meet the aim and asks for no term plan, Check-up’s life cell is fine, the dies stress test has no gap', `${TXT} L('big');
      const e=E(), F=rcFree(), X=scStress(), dies=X.tests.find(x=>x.k==='dies'); POL.tab='life'; T('data','cover'); const ins=document.getElementById('main').textContent, C=mbCells().find(c=>c.k==='life'), V=e.map(x=>insLifeVerdict(insLife(x)));
      const ok=F.total>0&&e.length===2&&e.every(x=>x.need===0&&x.free>=x.base)&&V.every(v=>v.lvl==='ok'&&v.t==='Savings meet the aim for now')&&/Savings meet the aim for now/.test(ins)&&/Savings meet it/.test(ins)&&!/No term plan of their own yet/.test(ins)&&C.st==='ok'&&dies.v==='holds'&&!/without more cover/.test(dies.step)&&(C.line.match(/savings meet the aim/g)||[]).length===2&&!/ of ₹0/.test(C.line)&&!/No one depends on your income/.test(String((bkAll().find(x=>x.id==='lifecover')||{}).fig))&&!junk(ins)&&!words(V.map(v=>v.d).join(' '));
      return JSON.stringify({ok,why:'free '+fmt(F.total)+' · '+e.map(x=>fmt(x.base)+' → '+fmt(x.need)).join(', ')+' · cell '+C.st+' '+C.line})`);
  }
  /* ---- p4-rule-cover end ---- */
  /* ---- p4-e2e3-home: one-person views add up to the family when a month is short, the change card's "Left each month", the health step's two aims, small fixes ---- */
  { const FX = require('./fixtures/agree-madeup.js'), FAM = Object.keys(FX), L = `const L=f=>({${FAM.map(k => `${k}:()=>{${FX[k]}}`).join(',')}})[f]();`;
    const SHORT = `const short=()=>{L('sample'); state.expenses.push({id:uid(),owner:'',name:'Made-up big cost',amount:2*LAKH,kind:'essential',owner:''}); state=hydrate(JSON.parse(JSON.stringify(state)))};`;
    await check('p4-e2e3-home: the people and the shared part add up to the family path (every made-up family, and the sample with a month that costs more than comes in); a person view names the family shortfall', `${L}${SHORT}
      const sums=f=>{f(); const F=simulate({}), ss=[...state.members.map(m=>m.id),'joint'].map(s=>simulate({scope:s})); const at=m=>Math.abs(ss.reduce((a,x)=>a+x.nom[m],0)-F.nom[m]); return Math.max(at(120),at(F.N))};
      const R={}; for(const f of ${JSON.stringify(FAM)}) R[f]=Math.round(sums(()=>L(f))); R.short=Math.round(sums(short));
      short(); const F=agFree(); scope=state.members[0].id; const s1=e2hShort(), tx=e2hShortTxt(totals()), sm=simulate({scope}); scope='';
      const ok=Object.values(R).every(d=>d<5)&&F.idle<0&&s1&&/For the whole family/.test(tx)&&tx.includes(fmt(-F.idle))&&sm.tookL>0;
      return JSON.stringify({ok,why:JSON.stringify(R)+' · idle '+F.idle+' · person short '+s1})`);
    await check('p4-e2e3-home: the change card’s "Left each month" names the shortfall Home shows and Your plan’s steps, and they add up to the figure', `${L}${SHORT}
      short(); const F=agFree(), Y=ypLines(), A=chFig(), C=chPropose('Ok.\\nDO: change goal | New bike | 200000 | 2028','add a goal for a new bike 2 lakh in 2028');
      const card=chCard({chg:C},0), row=(card.match(/Left each month[\\s\\S]*?<\\/div>/)||[''])[0].replace(/<[^>]+>/g,' ');
      const ok=F.idle<0&&Math.abs(A.free-(F.idle+Y.free-Y.need))<1&&row.includes(fmt(-F.idle))&&row.includes(fmt(Y.need))&&/as on Home/.test(row);
      return JSON.stringify({ok,why:row.replace(/\\s+/g,' ').trim()})`);
    await check('p4-e2e3-home: the health step ties the badge (today’s aim) to the super top-up (the aim after 45)', `${L}
      L('sample'); const P0=protection(); for(const p of state.policies) if(p.type==='health'&&!p.employer&&!P0.parents.some(m=>m.id===p.owner)) p.cover=5*LAKH;
      const M=drMed(), c=mbCells().find(x=>x.k==='med')||{}, a=String(c.act||'');
      const want=M&&M.aimLater>M.aim&&M.have<M.aim;
      const ok=want&&a.includes('closes today’s gap')&&a.includes(fmt(M.aim-M.have))&&a.includes(fmt(M.aimLater-M.aim))&&!a.includes('enough after 45 too');
      return JSON.stringify({ok,why:(M?[M.have,M.aim,M.aimLater].map(fmt).join('/'):'no drMed')+' · '+a.slice(0,240)})`);
    await check('p4-e2e3-home: small fixes: a 6% kind keeps its label, a long goal name is whole in the dips chips, the person tile says goals and living costs are paid, Backup for a family with only names', `${L}
      const bar=stackBar({equity:94,debt:6,realestate:0,gold:0,cash:0,other:0}), n='Postgraduate studies abroad for Bhuvaneshwari at a university in another country', clip=e2hClip(n);
      L('retired'); tab='dash'; scope=state.members[0].id; render(); const tile=[...document.querySelectorAll('#main .kpi')].map(k=>k.textContent).find(t=>/In \\d+ years/.test(t))||''; scope=''; render();
      L('empty'); const top=(safeCards()||{}).top||'';
      const ok=/<span class="e3h-sm">6%<\\/span>/.test(bar)&&clip===esc(n)&&/after goals and living costs are paid/.test(tile)&&/only your family’s names/.test(top);
      return JSON.stringify({ok,why:tile.replace(/\\s+/g,' ').trim()+' · backup '+/only your family/.test(top)})`);
    /* round 4b (re-test of 20 Dec 2026) */
    await check('p4-e2e3-home 4b: a retired family that spends past what comes in is named in Ramesh’s and the shared view and on the chart line; Lakshmi (nothing in her name) gets one card, not ₹0 tiles', `${L}
      L('retired'); const F=agFree(), [ra,la]=state.members; tab='dash'; const T=()=>document.querySelector('#main').textContent.replace(/\\s+/g,' ');
      scope=ra.id; render(); const r=T(); scope='joint'; render(); const j=T(); scope=la.id; render(); const l=T(); scope=''; render();
      const ok=F.retired&&F.idle<0&&[r,j].every(x=>x.includes('For the whole family')&&x.includes(fmt(-F.idle))&&/more goes out than comes in; the plan takes that from savings/.test(x))
        &&l.includes('Nothing in Lakshmi’s name yet')&&!/In \\d+ years|Future growth|Open Growth/.test(l);
      return JSON.stringify({ok,why:'idle '+F.idle+' · R '+r.includes('For the whole family')+' · J '+j.includes('For the whole family')+' · L '+l.slice(0,200)})`);
    await check('p4-e2e3-home 4b: a 4% and a 3% part of "Where the money is" show their whole % (the older 46 px rule no longer hides them; never cut to "3…")', `
      const d=document.createElement('div'); d.style.cssText='position:fixed;left:0;top:0;width:1000px'; d.innerHTML=stackBar({equity:600,debt:300,realestate:0,gold:30,cash:40,other:30}); document.body.appendChild(d);
      const sp=[...d.querySelectorAll('.e3h-sm')].map(e=>[e.textContent,getComputedStyle(e).display,e.parentElement.offsetWidth,e.scrollWidth<=e.clientWidth+.5]); d.remove();
      const ok=sp.length===3&&sp.every(x=>x[1]!=='none'&&x[3]);
      return JSON.stringify({ok,why:JSON.stringify(sp)})`);
  }
  /* ---- p4-e2e3-home end ---- */
  /* ---- p4-e2e3-invest ---- */
  /* End-to-end round 4 for Investments, Property and Our money rules, on the made-up families (desktop/fixtures/agree-madeup.js) */
  { const FX = require('./fixtures/agree-madeup.js'), FAM = Object.keys(FX), LD = `const L=f=>({${FAM.map(k => `${k}:()=>{${FX[k]}}`).join(',')}})[f]();`;
    const TXT = `const T=(t,s)=>{kpOpen=false;editing=null;osOpen=null;mbOpen=null;scope='';tab=t;if(s)sub[t]=s;render();document.querySelectorAll('#main details').forEach(d=>d.open=true);return document.getElementById('main').innerText.replace(/[\\u00a0\\u202f]/g,' ')}, fmt0=x=>fmt(x).replace(/[\\u00a0\\u202f]/g,' ');`;
    await check('p4-e2e3-invest: one fund count: a retired family is told 2–3 on Fund health and From the books, as Our mix’s level 2 says; the sample keeps 4–5 on both', `${TXT} ${LD}
      const bad=[]; L('retired'); const f=T('data','funds'), m=T('data','mix'); if(!/level 2 of 5 needs 2–3/.test(m)) bad.push('mix'); if(/4–5/.test(f)||/at this size/.test(f)||!/the books’ level 2 of 5 uses no more than 2–3 at any size/.test(f)||!/no more than 2–3 funds at any size/.test(f)||/6 to 10 only/.test(f)||!/uses 2–3 funds at any size/.test(f)) bad.push('funds'); /* second fixes: the retired count is from work having stopped, not the size */
      L('sample'); const f2=T('data','funds'), m2=T('data','mix'); if(!/level 3 of 5 needs 4–5/.test(m2)||!/no more than 4–5/.test(f2)) bad.push('sample');
      return JSON.stringify({ok:!bad.length,why:bad.join(', ')||'retired 2–3, sample 4–5'})`);
    await check('p4-e2e3-invest: Our mix’s emergency row: no aim with no spending typed (carer: not a green Inside), waits for free money (single: not ₹0), and the step agrees with This month (sample: ₹35,000 a month)', `${TXT} ${LD}
      const bad=[]; L('carer'); let B=mixBands(), x=B.pots.find(p=>p.k==='ef'); if(x.st.t!=='No aim yet'||/Inside/.test(T('data','mix').split('Emergency money')[1].split('Car upgrade')[0])) bad.push('carer '+x.st.t);
      L('single'); B=mixBands(); x=B.pots.find(p=>p.k==='ef'); const sm=T('data','mix'); if(/₹0 to safe money/.test(sm)||!/₹14\\.2 L short of ₹17\\.2 L Waits: .*?once there is free money/.test(sm.replace(/\\s+/g,' ')) /* merge: p4-e2e3-tour2 words the same row 'Waits: … once there is free money, into safe money: …'; the amount still to fill shows just before it */) bad.push('single');
      L('sample'); const s=mx7Steps(mixPlan()).find(z=>/^Fill emergency/.test(z.t)); if(!s||!s.x.includes('Put '+fmt(35000)+' a month')||/Then invest the rest/.test(s.x)) bad.push('sample step');
      return JSON.stringify({ok:!bad.length,why:bad.join(', ')||s.x.slice(0,120)})`);
    await check('p4-e2e3-invest: retired Our mix: no "new money keeps" title, Why not 100 − age names the 30% pot; big: held at 50% by the answers; long names are first names in the yardstick table, Person by person and Get help', `${TXT} ${LD}
      const bad=[]; L('retired'); const r=T('data','mix'); if(/new money keeps each pot/.test(r)||/rough guide is still used/.test(r)||/even when you are young/.test(r)||!/uses about 30% in shares, not 35%/.test(r)) bad.push('retired');
      L('big'); const b=T('data','mix'), h=T('data','assets'); if(!/hold it at 50% in shares, below the guide’s 66%/.test(b)) bad.push('big why'); if(/Chakravarthula/.test(b)||/Chakravarthula/.test(h)) bad.push('long names');
      sub.needs='plan'; ypMode='rules'; mrEdit=false; const g=T('needs','plan'); if(/Vikramaditya Chakravarthula is/.test(g)) bad.push('get help');
      return JSON.stringify({ok:!bad.length,why:bad.join(', ')||'ok'})`);
    await check('p4-e2e3-invest: small words: Gains’ protection note and losses line, the exit worksheet with equal costs, "no loan" Loan years for a family with no earner', `${TXT} ${LD}
      const bad=[]; L('sample'); const g=T('data','gains'); if(/can wait for them/.test(g)||/Whether a loss is set off before or after/.test(g)||!/does not have to wait for that/.test(g)) bad.push('gains');
      const ix=state.holdings.find(h=>h.name==='Index fund SIPs'); state.policy=state.policy||{}; state.policy.exit={h:ix.id,now:0.2,next:0.2}; const ex=mrExitFold(); if(/0 point ×/.test(ex)||!/the same yearly cost before and after/.test(ex)) bad.push('exit');
      L('empty'); state.lfHome={}; const c=lfHomeCard(true); if(!/data-lfh="yrs"[^>]*placeholder="no loan"/.test(c)) bad.push('loan years');
      L('sample'); state.lfHome={}; const c2=lfHomeCard(true); if(/placeholder="no loan"/.test(c2)) bad.push('sample has a loan');
      return JSON.stringify({ok:!bad.length,why:bad.join(', ')||'ok'})`);
    await check('p4-e2e3-invest second fixes: first names in the freshness line (single), carer’s step card with no spending typed, "no loan" Loan rate, retired rule 2 with no new money, the sample’s Family stage bullet agrees with the step', `${TXT} ${LD}
      const bad=[]; L('single'); const lg=state.members.find(m=>/\s/.test(m.name||'')); frxOpen=null; const s1=frxStrip('inv'); if(lg&&s1.includes(esc(lg.name))) bad.push('fresh '+s1.slice(0,80));
      L('carer'); const c=T('data','mix'); if(/new money keeps each pot|Every pot is about where it should be/.test(c)||!/Nothing to move yet: add your monthly spending first/.test(c)) bad.push('carer');
      L('empty'); state.lfHome={}; const h=lfHomeCard(true); if(!/data-lfh="rate"[^>]*placeholder="no loan"/.test(h)) bad.push('rate');
      L('sample'); state.lfHome={}; if(/data-lfh="rate"[^>]*placeholder="no loan"/.test(lfHomeCard(true))) bad.push('sample rate');
      const sm=T('data','mix'); if(/before you take more risk/.test(sm)||(/Build it up to/.test(sm)&&!sm.includes(fmt0(35000)+' a month of new savings goes there first'))) bad.push('stage');
      if(!/Outside, new money goes to the short side first/.test(T('needs','plan')+mrView())) bad.push('sample rule 2');
      L('retired'); const r=mrView(); if(/new money goes to the short side first/.test(r)||!/the money taken out each year comes from the side that is over first/.test(r)) bad.push('retired rule 2'); /* owner, 20 Dec 2026: a retired family rebalances through what it takes out (was 'each row of Our mix says what to do') */
      return JSON.stringify({ok:!bad.length,why:bad.join(', ')||'ok'})`);
  }
  /* ---- p4-e2e3-invest end ---- */
  /* ---- p4-e2e3-owe: Loans and Insurance, end-to-end round 4 (final screenshot tour) ---- */
  { const FX = require('./fixtures/agree-madeup.js');
    const BAD = `const junk=t=>/NaN|undefined|Infinity|\\[object|p4-e2e3|\\/\\*/.test(t), words=t=>/\\b(buy|buying|sell|best|recommended)\\b/i.test(t), tx=h=>{const d=document.createElement('div'); d.innerHTML=h; return d.textContent.replace(/[\\u00a0\\u202f]/g,' ')};`;
    const LD = `const LD=f=>({sample:()=>{${FX.sample}},big:()=>{${FX.big}},carer:()=>{${FX.carer}},retired:()=>{${FX.retired}},single:()=>{${FX.single}}})[f]();`;
    await check('p4-e2e3-owe: first names on Insurance and the credit scores once a family name is long (single, big); the Life card’s next step names the year work stops, not an age; the timeline’s last year stays inside the card', `${BAD} ${LD}
      const out=[]; let ok=true;
      for(const f of ['single','big']){LD(f); const long=state.members.filter(m=>agFirst(m.name)!==m.name).map(m=>m.name);
        tab='data'; sub.data='cover'; POL.tab='life'; render();
        const life=[...document.querySelectorAll('#main .fold, #main .pol-hero')].map(e=>e.textContent).join(' ');
        const P=protection(), cr=tx(crFold()), bk=String((bkAll().find(x=>x.id==='lifecover')||{}).fig||'')+' '+String((bkAll().find(x=>x.id==='medpar')||{}).fig||'');
        const full=long.filter(n=>life.includes(n)||cr.includes(n)||bk.includes(n));
        const tl=P.life.filter(x=>x.earning).map(x=>insTimeline(insLife(x),false)), r=tl.every(h=>!/<span style="left:(9[4-9]|100)(\\.\\d)?%">/.test(h));
        if(full.length||!r||/another plan till \\d+\\./.test(life)) ok=false; out.push(f+': long names left '+full.length+', last label '+r)}
      LD('single'); const x=protection().life.find(z=>z.earning), c=tx(insLifeCard(x)), stop=YEAR+Math.max(0,(x.m.retire||60)-age(x.m));
      const nx=!/another plan till \\d+\\./.test(c)&&(!/another plan till/.test(c)||c.includes('stops working in '+stop));
      POL.tab=''; tab='dash'; render();
      return JSON.stringify({ok:ok&&nx&&!junk(out.join(' ')+c)&&!words(c),why:out.join(' · ')+'; next step '+nx})`);
    await check('p4-e2e3-owe: savings that meet the life-cover aim (big): keep or close says "Covered", not "term plan first"; the books’ home-loan card names no "₹0 aim"; Life’s rule fold says "savings meet the aim"', `${BAD} ${LD}
      LD('big'); const E=protection().life.filter(z=>z.earning), met=E.length&&E.every(z=>!(z.need>0))&&E.some(z=>z.free>0);
      state.policies.push({id:'oe3E',owner:state.members[0].id,type:'endow',name:'Old savings policy',cover:10*LAKH,premium:48000,lfFrom:2018,lfTerm:20,lfSurr:260000,lfMat:900000,lfPu:360000});
      const k=tx(lfPolPanel(state.policies.find(p=>p.id==='oe3E'))), C=polCheck(state.policies.find(p=>p.id==='oe3E'));
      const kc=/Covered/.test(k)&&!/Do first|term plan first/.test(k)&&/leaves no gap in life cover/.test(k)&&!/cover\\.Investments/.test(k)&&C.lifeNeedNew===0;
      const hl=bkAll().find(b=>b.id==='homeloanterm')||{}, h=!/₹0 aim/.test(String(hl.fig||''))&&/meet the aim/.test(String(hl.fig||''));
      tab='data'; sub.data='cover'; POL.tab='life'; render(); const lt=document.getElementById('main').textContent, rl=!/aim ₹0\\b/.test(lt);
      POL.tab=''; tab='dash'; render();
      const ok=met&&kc&&h&&rl&&!junk(k)&&!words(k);
      return JSON.stringify({ok,why:'savings meet the aim '+met+', keep or close '+kc+' (“'+k.slice(k.indexOf('This policy'),k.indexOf('This policy')+120)+'”), home-loan card '+h+', rule fold '+rl})`);
    await check('p4-e2e3-owe: sample: "Premium and your pay" says "no life cover of their own" (no "0.0%"), the Insurance banner says "your life cover"; Pay early or invest’s tax line is "as of FY 2026-27 · to check with a CA"; single (more goes out than comes in) gets the what-if line, sample does not; the need label moves under the line only when the cover line would cross it', `${BAD} ${LD}
      LD('sample'); const P=protection(), pay=tx(insPayCard(P.life.filter(x=>x.earning))), ban=tx(coverCard());
      const pOk=!/0\\.0%|· ₹0 of/.test(pay)&&/Spouse no life cover of their own yet/.test(pay), bOk=/your life cover short by/.test(ban)&&!/for You\\b/.test(ban);
      tab='data'; sub.data='prepay'; render(); const s=document.getElementById('main').textContent;
      const tOk=/Tax: as of FY 2026-27 · to check with a CA\\./.test(s)&&!/As of FY 2026-27\\.\\s*$/m.test(s)&&!/what-if/.test(s);
      LD('single'); tab='data'; sub.data='prepay'; render(); const g=document.getElementById('main').textContent, F=agFree(), wOk=F.idle<0&&g.includes(fmt(-F.idle)+' a month more goes out than comes in now')&&/what-if/.test(g);
      const nOk=owe3NeedY(500,450)===340&&owe3NeedY(500,300)===390&&owe3NeedY(500,600)===390&&owe3NeedY(60,20)===-90; /* round 2: 530 → 340 and 90 → -90: when the cover line runs just over the need, the label now sits above the cover line (its box no longer hides the start of the need line); below 0 is above the plot (an-top) */
      tab='dash'; render();
      const ok=pOk&&bOk&&tOk&&wOk&&nOk&&!junk(pay+ban+s+g)&&!words(pay+ban);
      return JSON.stringify({ok,why:'pay '+pOk+' (“'+pay.slice(0,90)+'”), banner '+bOk+', tax line '+tOk+', what-if '+wOk+', need label '+nOk})`);
    await check('p4-e2e3-owe round 2: the Life chart with no end year (single) is solid till work stops, dotted after, with no drop to ₹0; axis years never sit closer than 12% (17% for the last); a narrow suggested box puts "short by" in the need label (sample); savings that meet the aim (big) leave no "Type in a term plan"; first names on Papers, keep or close, the PDF check chips and the premiums set aside; "a second term plan" when one is held', `${BAD} ${LD}
      LD('single'); const x=protection().life.find(z=>z.earning), T=insLife(x), h=insChart(T), c=tx(insLifeCard(x));
      const cov=(h.match(/<path class="cov" d="([^"]*)"/)||[])[1]||'', unk=/<path class="cov unk"/.test(h)&&/End year not known/.test(h);
      const xl=[...h.matchAll(/<span class="xl[^"]*" style="left:([\\d.]+)%">/g)].map(m=>+m[1]), sp=xl.every((v,i)=>!i||v-xl[i-1]>=(v>=96?17:12));
      const dOk=unk&&!/V1000\\.0 H/.test(cov)&&/dotted after that as the end year is not known/.test(c)&&sp;
      const fix=tx(JSON.stringify(bkAll().find(b=>b.id==='lifecover')||{})), two=/a second term plan/.test(fix)&&!/term plan of their own/.test(fix);
      LD('sample'); const S=protection().life.find(z=>z.earning), sh=insChart(insLife(S)), sIn=/Need today [^<]* · short by/.test(sh)&&!/class="an warn"/.test(sh);
      LD('big'); const B=protection().life.filter(z=>z.earning), bt=B.map(z=>insLifeCard(z)).join(''), nb=B.every(z=>z.need>0)||!/Type in a term plan/.test(bt);
      const long=state.members.filter(m=>agFirst(m.name)!==m.name).map(m=>m.name);
      tab='data'; sub.data='cover'; POL.tab='papers'; render(); const pp=document.getElementById('main').textContent;
      state.holdings.push({id:'oe3H',owner:state.members[0].id,cls:'ins',name:'Old savings plan',value:180000}); POL.tab='life'; render(); const kc=[...document.querySelectorAll('#main .lf-insh .sub')].map(e=>e.textContent).join(' ');
      const d=polParse('Family health policy\\nSum Insured: Rs. 10,00,000\\nInsured persons: '+state.members.map(m=>m.name).join(', ')+'\\n','x.pdf'); Object.assign(d,{text:'',pages:['x'],file:{name:'x.pdf',size:1,pages:1},keep:true,scan:false}); d.features=d.features||[]; d.people=d.people||[]; d.type='health'; d.covered=d.covered||[];
      POL.d=d; POL.step='review'; render(); const pk=[...document.querySelectorAll('.pol-pk')].map(e=>e.textContent).join(' ');
      POL.d=null; POL.step=null; POL.tab=''; const ha=spHealthAside().parts.map(p=>p.t).join(' ');
      const full=long.filter(n=>pp.includes(n)||kc.includes(n)||pk.includes(n)||ha.includes(n));
      state.holdings=state.holdings.filter(h=>h.id!=='oe3H'); tab='dash'; render();
      const ok=dOk&&two&&sIn&&nb&&!full.length&&!!kc&&!!pk&&!junk(c+pp+kc+pk+ha)&&!words(c);
      return JSON.stringify({ok,why:'single dotted '+dOk+' (axis '+xl.join(',')+'), second plan '+two+', sample short-by inline '+sIn+', big no term-plan buttons '+nb+', long names left '+full.length+', keep or close “'+kc.slice(0,90)+'”, chips “'+pk.slice(0,90)+'”, junk '+junk(c+pp+kc+pk+ha)})`);
  }
  /* ---- p4-e2e3-owe end ---- */
  /* ---- p4-e2e3-flow: end-to-end round 4 on Income & spending (made-up families: desktop/fixtures/agree-madeup.js) ---- */
  { const FX = require('./fixtures/agree-madeup.js');
    await check('p4-e2e3-flow: retired (Ramesh 67): From what you own gives the FD TDS limit for 60+ (₹1 L, Form 15H) and the 80TTB ₹50,000 savings-interest deduction, dated; the sample (under 60) keeps ₹50,000 and ₹10,000', `${FX.retired};
      tab='flow'; sub.flow='own'; render(); const t=document.querySelector('#main').innerText; state=sample(); render(); const s=document.querySelector('#main').innerText;
      /* second fixes: the FD's TDS line reads 'Once a year’s interest from one bank passes ₹1 L, … the bank cuts 10% of all of it' (was 'The bank cuts 10% above ₹1 L a year') */
      const ok=t.includes('passes ₹1 L, the limit for those 60 and over, the bank cuts 10% of all of it')&&/Form 15H/.test(t)&&!/passes ₹50,000|above ₹50,000 a year/.test(t)&&t.includes('the interest deduction is '+fmt(50000)+' (section 153, earlier 80TTB)')&&!/80TTA/.test(t)&&/As of FY \\d{4}-\\d\\d · to check with a CA/.test(t)&&RULES.find(x=>x.key==='ded.savingsInt').value.senior===50000
        &&/passes ₹50,000|below the bank’s limit of ₹50,000/.test(s)&&!/₹1 L a year for those 60/.test(s);
      tab='dash'; render(); return JSON.stringify({ok,why:(t.match(/The bank cuts[^\\n]{0,60}/)||['no FD TDS line'])[0]})`);
    await check('p4-e2e3-flow: single: a negative safe-to-spend is named as the shortfall; the 10% book note gives the same steps as the banner (no “Bring spending or EMIs down first”)', `${FX.single};
      tab='flow'; sub.flow='sum'; render(); document.querySelectorAll('#main details').forEach(d=>d.open=true); const t=document.querySelector('#main').innerText, S=spSafe(), b=budget();
      bkRuleList=null; const n=bkRules().find(r=>r.id==='invest10').fn(bkCtx());
      const ok=S.safe<0&&!/Safe for optional spending/.test(t)&&t.includes('Short before any optional spending')&&!/−\\s*₹2,76,090/.test(t)&&n.step.includes('Fix the month first: '+e22fFix(b))&&!/Bring spending or EMIs down first/.test(t);
      tab='dash'; render(); return JSON.stringify({ok,why:'safe '+fmt(S.safe)+' · note “'+n.step.slice(0,90)+'”'})`);
    await check('p4-e2e3-flow: retired: Where the monthly income goes names only living costs and premiums; the top-up note says the savings move is planned; big: the parents’ policy uses first names', `${FX.retired};
      tab='flow'; sub.flow='sum'; render(); document.querySelectorAll('#main details').forEach(d=>d.open=true); const t=document.querySelector('#main').innerText;
      ${FX.big}; const H=spHealthAside(), p=H.parts.find(x=>x.k==='par');
      const ok=/Your living costs and premiums add up to/.test(t)&&!/expenses, EMIs, premiums and investing/.test(t)&&/as one planned move on the same day/.test(t)&&(!p||!/Chakravarthula|Senior’s/.test(p.t));
      tab='dash'; render(); return JSON.stringify({ok,why:'parents “'+(p?p.t:'none')+'”'})`);
    await check('p4-e2e3-flow: empty: Year by year asks for money in and spending; From what you own links to Money in and Investments', `${FX.empty};
      tab='flow'; sub.flow='years'; render(); const y=document.querySelector('#main .lf-empty'), yt=y?y.innerText:''; sub.flow='own'; render(); const o=document.querySelector('#main').innerHTML;
      const ok=/Two things are still missing/.test(yt)&&!!y.querySelector('[data-sub="in"]')&&!!y.querySelector('[data-sub="out"]')&&/data-sub="in">Money in<\\/a>/.test(o)&&/data-sub="assets">Investments<\\/a>/.test(o);
      tab='dash'; render(); return JSON.stringify({ok,why:yt.slice(0,80)})`);
  }
  { const FX = require('./fixtures/agree-madeup.js');
    await check('p4-e2e3-flow (second fixes): single: Spending and saving limits gives the banner’s steps while the month is short (no “Bring living costs down” past all the optional spending); no capital after “Fix the month first:”; the banner says “the plan’s lines”', `${FX.single};
      tab='flow'; sub.flow='sum'; render(); document.querySelectorAll('#main details').forEach(d=>d.open=true); const t=document.querySelector('#main').innerText, b=budget();
      bkRuleList=null; const n=bkRules().find(r=>r.id==='limits').fn(bkCtx());
      const ok=b.left<0&&n.step.includes('Fix the month first: '+e22fFix(b))&&/^[a-z]/.test(e22fFix(b))&&!/Bring living costs down/.test(t)&&!/first: [A-Z]/.test(t)&&/none of the plan’s lines/.test(t)&&!/none of Your plan’s lines|Nothing is left for it: Your plan/.test(t);
      tab='dash'; render(); return JSON.stringify({ok,why:'limits “'+n.step.slice(0,100)+'”'})`);
    await check('p4-e2e3-flow (second fixes): retired: past the safe amount the rest comes out of savings (no plan line waits, as there is none); Where the monthly income goes says “out of your savings”', `${FX.retired};
      tab='flow'; sub.flow='sum'; render(); document.querySelectorAll('#main details').forEach(d=>d.open=true); const t=document.querySelector('#main').innerText, S=spSafe();
      const ok=!(S.plan>0)&&S.free<0&&/the rest comes out of your savings/.test(t)&&!/a line of Your plan waits/.test(t)&&/this comes out of your savings/.test(t)&&!/comes out of your investments/.test(t);
      tab='dash'; render(); return JSON.stringify({ok,why:'safe '+fmt(S.safe)+' · plan '+fmt(S.plan)})`);
    await check('p4-e2e3-flow (second fixes): big: the FD’s TDS (10% of ₹9.75 L) is in the TDS column and taken off what is not cut at source; premiums of ₹3,000 show “under 1%”, and the share header has a short form for narrow widths', `${FX.big};
      hdFY=null; tab='flow'; sub.flow='own'; render(); const t=document.querySelector('#main').innerText, I=hdIncome(hdFYNow()), fd=I.lines.find(l=>l.k==='fd');
      sub.flow='sum'; render(); document.querySelectorAll('#main details').forEach(d=>d.open=true); const h=document.querySelector('#main').innerHTML, u=document.querySelector('#main').innerText;
      const ok=fd&&fd.tdsAmt===Math.round(fd.amt*.1)&&I.tds>=fd.tdsAmt&&t.includes('the bank cuts 10% of all of it: about '+fmt(fd.tdsAmt))&&t.includes('About '+fmt(I.tax-I.tds)+' of the '+fmt(I.tax)+' is not cut at source')&&/Premiums|premiums/.test(u)&&/Insurance premiums\\s*₹3,000\\s*under 1%/.test(u)&&!/>0%</.test(h)&&/class="e2e3f-lw"/.test(h);
      tab='dash'; render(); return JSON.stringify({ok,why:'FD '+(fd?fmt(fd.amt)+' TDS '+fmt(fd.tdsAmt):'none')+' · tax '+fmt(I.tax)+' TDS '+fmt(I.tds)})`);
  }
  /* ---- p4-e2e3-flow end ---- */
  /* ---- p4-e2e3-plan: round-4 end-to-end fixes for Goals & retirement, on the made-up families ---- */
  { const FX = require('./fixtures/agree-madeup.js'), FAM = Object.keys(FX);
    const TXT = `const FMT0=window.fmt; const T=(t,s)=>{kpOpen=false;editing=null;scope='';ypMode='goes';tab=t;if(s)sub[t]=s;render();return document.getElementById('main').innerText.replace(/[\\u00a0\\u202f]/g,' ')}, fmt=x=>FMT0(x).replace(/[\\u00a0\\u202f]/g,' '), X=h=>{const d=document.createElement('div'); d.innerHTML=h; return d.textContent.replace(/[\\u00a0\\u202f]/g,' ')}; const L=f=>({${FAM.map(k => `${k}:()=>{${FX[k]}}`).join(',')}})[f]();`;
    await check('p4-e2e3-plan: Work optional says why its goals figure (sample ₹77.1 L) is more than the ₹57 L the goals cost today; single: the Coast amount is fire()’s at month 0 and, not reached before work stops, says it is the same as Today’s life covered', `${TXT}
      const bad=[]; L('sample'); let f=fire(); if(Math.round(f.goalToday)!==57*LAKH) bad.push('today '+f.goalToday); let t=T('needs','fire');
      if(!t.includes('That is more than the '+fmt(57*LAKH)+' the goals cost today (Goals)')) bad.push('goal note');
      L('single'); f=fire(); const K=e3pCoast(f); if(!K||Math.abs(K.at(0)-K.C.target)>1) bad.push('coast at(0)'); if(K&&!K.C.e3pAfterR) bad.push('single coast before R?');
      t=T('needs','fire'); if(!t.includes('Not before work stops; from then it is the same amount as “Today’s life covered”')) bad.push('coast row');
      L('retired'); T('needs','fire'); t=document.getElementById('fuWoMore').textContent.replace(/[\\u00a0\\u202f]/g,' '); if(/assumes you keep investing as set in Growth/.test(t)||!/Work has stopped, so “On your path” starts from your investments as they are today/.test(t)) bad.push('retired path');
      return JSON.stringify({ok:!bad.length,why:bad.join(', ')||'ok'})`);
    await check('p4-e2e3-plan: Stress tests: single family’s dies test says the full cover still breaks most runs and the step says cover alone is not enough; retired: a year after the money runs out shows ₹0', `${TXT}
      const bad=[]; L('single'); let S=scStress(), by=k=>S.tests.find(x=>x.k===k), d=by('dies');
      if(!/With the full ₹[^:]* of cover: <b>\\d+ of 300<\\/b>\\. More cover alone does not make this hold\\./.test(d.lines.join(' '))) bad.push('line '+d.lines.join(' ').slice(-120));
      if(!/so cover alone is not enough/.test(d.step)) bad.push('step');
      L('retired'); S=scStress(); const m=by('decade').yy.match(/Runs out \\(This test\\)<\\/td><td class="r">[^<]*<\\/td><td class="r">([^<]*)</); if(!m||X(m[1])!==fmt(0)) bad.push('run-out cell '+(m&&m[1]));
      return JSON.stringify({ok:!bad.length,why:bad.join(', ')||'ok'})`);
    await check('p4-e2e3-plan: Things that apply to us: empty family is not told no one works; carer shows no "₹0 → ₹0"; retired: no Partly note without a Partly row, the band says the floor pays all for now; empty: Rent or own says why the down payment is 100%', `${TXT}
      const bad=[]; L('empty'); let a=X(lfApplyView()); if(/No one in the family works for pay now/.test(a)||!/No take-home pay is typed in People yet/.test(a)) bad.push('empty break');
      if(!/No pay is typed for anyone in the family yet/.test(X(lfHomeCard()))) bad.push('empty home note');
      L('carer'); a=X(lfApplyView()); if(/₹0 → ₹0/.test(a)||!/emergency money 11 months of spending/.test(a)) bad.push('carer one income');
      L('big'); a=X(lfApplyView()); if(/₹0 → ₹0/.test(a)) bad.push('big one income');
      L('retired'); if(/“Partly”/.test(X(drRetFolds()))) bad.push('partly'); const N=drBand(); if(N.word==='trim'&&!/For now the income floor \\(₹41,000 a month\\) pays all of the/.test(X(drBandHTML(N)))) bad.push('band floor');
      L('sample'); if(!/“Partly”/.test(X(drRetFolds()))) bad.push('sample partly');
      return JSON.stringify({ok:!bad.length,why:bad.join(', ')||'ok'})`);
    /* round 4b (second fixes) */
    await check('p4-e2e3-plan 4b: Work optional: the Coast note wraps in its column (sample, 420 px rows stay short); "How this is worked out" says the amount rises only when it is shown (sample yes, single no), and "later than a bigger level" only when its year is later; single: the hero says “past the year you plan to stop”, not “you just would not have to”', `${TXT}
      const bad=[]; L('sample'); let t=T('needs','fire'); const sm=document.querySelector('#fireOut small.e3p-cst'); if(!sm||getComputedStyle(sm).contain.indexOf('inline-size')<0) bad.push('coast contain');
      let m=document.getElementById('fuWoMore').textContent; if(!/Its amount rises each year you wait/.test(m)) bad.push('sample rises'); if(/later than a bigger level/.test(m)) bad.push('sample later (Coast and Basic needs share 2044)');
      L('single'); t=T('needs','fire'); m=document.getElementById('fuWoMore').textContent; if(/Its amount rises each year you wait/.test(m)) bad.push('single rises');
      if(/you just would not have to/.test(t)||!/only if you keep working past the year you plan to stop/.test(t)) bad.push('single hero');
      L('big'); T('needs','fire'); const f=fire(), C=f.rows.find(r=>r.name==='Coast FIRE'); m=document.getElementById('fuWoMore').textContent; if((C.month===0||C.e3pAfterR)&&/Its amount rises/.test(m)) bad.push('big rises');
      return JSON.stringify({ok:!bad.length,why:bad.join(', ')||'ok'})`);
    await check('p4-e2e3-plan 4b: big One income has one parenthesis; retired: the must-pay card says the floor pays all of it, Retirement has no goals line, no "spare rupee", "Can take out"; Property says no loan once; empty: Your plan’s emergency line opens Income & spending', `${TXT}
      const bad=[]; L('big'); let a=X(lfApplyView()); if(/\\) \\(Insurance adds up/.test(a)) bad.push('big two parens');
      L('retired'); const N=drBand(); let b=X(drBandHTML(N)); if(N.floor>=N.must&&(new RegExp(fmt(N.must).replace(/[₹,.]/g,'.')+' of it from the income floor').test(b)||!/pays all of it/.test(b))) bad.push('must card');
      const r=drRetFolds(); if(/Goals are paid from their pots/.test(r)||/next spare rupee/.test(r)||/Before 60\\?/.test(r)||/Pays for the goals first/.test(r)) bad.push('retire copy');
      const h=X(lfHomeCard()); if((h.match(/100%/g)||[]).length>1||/set the down payment to 100%/.test(h)) bad.push('home twice');
      L('empty'); const y=ypView(); if(/Income (&amp;|&) spending[^<]*<\\/p><\\/div><span[^>]*>[^<]*<\\/span><a href="#" data-tab="sugg" data-sub="check">Open Check-up/.test(y)) bad.push('empty plan link'); if(!/data-tab="flow" data-sub="out">Open Income &amp; spending/.test(y)) bad.push('no flow link');
      L('sample'); if(!/Goals are paid from their pots/.test(drRetFolds())) bad.push('sample goals line');
      return JSON.stringify({ok:!bad.length,why:bad.join(', ')||'ok'})`);
  }
  /* ---- p4-e2e3-plan end ---- */
  /* ---- p4-e2e3-check: end-to-end round 4 on Check-up, the Family Report and the Excel export (made-up families: desktop/fixtures/agree-madeup.js) ---- */
  { const FX = require('./fixtures/agree-madeup.js'), FAM = Object.keys(FX), LD = `const L=f=>({${FAM.map(k => `${k}:()=>{${FX[k]}}`).join(',')}})[f]();`;
    const TXT = `const T=(t,s)=>{kpOpen=false;editing=null;osOpen=null;mbOpen=null;tab=t;if(s)sub[t]=s;render();return document.getElementById('main').innerText.replace(/[\\u00a0\\u202f]/g,' ')}, H=h=>{const d=document.createElement('div'); d.innerHTML=h; return (d.textContent||'').replace(/[\\u00a0\\u202f]/g,' ').replace(/\\s+/g,' ')};`;
    await check('p4-e2e3-check: the report’s spending band names the money in today’s prices (drBand’s figure, never above "Money then, likely"); the gains note and the regime table carry the tax date', `${TXT} ${LD}
      const bad=[], out=[]; for(const f of ['sample','single','big','retired']){L(f); const N=drBand(), B=drBuckets(); if(!N) continue; const h0=reportHTML(), r=H(h0), want='('+fmt(N.money).replace(/[\\u00a0\\u202f]/g,' ')+', after the medical costs Roots sets aside)';
        if(!r.includes(want)) bad.push(f+' band'); if(f==='big'&&(!/<td class="n"><span class="nw">\\d+–\\d+%<\\/span><\\/td>/.test(h0)||!/@media screen\\{\\.sec\\{margin-top/.test(h0))) bad.push('big: band nowrap or section gap'); if(N.money>B.M0*1.0001) bad.push(f+' above all'); if(N.S&&N.S.money>N.money*1.01&&r.includes('('+fmt(N.S.money).replace(/[\\u00a0\\u202f]/g,' ')+')')) bad.push(f+' future rupees'); out.push(f+' '+fmt(N.money)+' of '+fmt(B.M0))}
      L('sample'); const r=H(reportHTML()); if(!/Oldest units first\\. As of FY \\d{4}-\\d\\d · to check with a CA\\./.test(r)) bad.push('gains tag'); if(!/standard deduction and the deductions in both columns are as of FY/.test(r)) bad.push('regime tag'); /* second fixes: "…both columns: As of" → "…both columns are as of" */ if(/it files nothing\\. As of FY/.test(r)) bad.push('tag repeated in the intro');
      return JSON.stringify({ok:!bad.length,why:(bad.join(' | ')||'today’s prices')+' · '+out.join(', ')})`);
    await check('p4-e2e3-check: To do: goal and retirement amounts wait until spending fits the pay (single overspends); a one-person family’s health step is a policy of your own', `${TXT} ${LD}
      const bad=[]; L('single'); const over=-agFree().idle, S=osBase(), xs=S.filter(x=>!x.ok&&x.amt&&(['near','mid','far','ret'].includes(x.k)));
      if(!(over>0)) bad.push('single not over'); if(!xs.length) bad.push('no amount rows'); for(const x of xs) if(!/once spending fits the pay$/.test(x.t)||!String(x.sees).startsWith('First bring spending within your take-home pay: '+fmt(over))) bad.push(x.k+' '+x.t);
      const td=T('sugg','todo'); if(!/once spending fits the pay/.test(td)) bad.push('todo page');
      L('sample'); if(osBase().some(x=>/once spending fits/.test(x.t))) bad.push('sample has the wait');
      L('empty'); const m=(osBase().find(x=>x.k==='med')||{}).t||''; if(state.members.length===1&&(/for the family/.test(m)||!/of your own|for you/.test(m))) bad.push('empty med '+m);
      return JSON.stringify({ok:!bad.length,why:bad.join(' | ')||'single '+fmt(over)+' over · '+xs.length+' rows wait · empty: '+m})`);
    await check('p4-e2e3-check: Life changes: no SIP, no "Keep every SIP going" (retired); the child card says "savings meet the aim" and asks for no more term cover when they do (big)', `${TXT} ${LD}
      const bad=[]; L('retired'); let C=mmCards(), c=k=>C.find(x=>x.k===k); const fs=c('fall').steps.join(' '), rs=c('rise').steps.join(' ');
      if(/SIP/.test(fs+rs)) bad.push('retired sip: '+fs.slice(0,60)); if(!/safe part/.test(fs)) bad.push('retired fall');
      L('sample'); C=mmCards(); if(!/^Keep every SIP going/.test(c('fall').steps[0])) bad.push('sample lost its SIP step');
      L('big'); C=mmCards(); const y=H(c('child').you), st=c('child').steps.join(' ');
      if(/ of ₹0\\b/.test(y)||!/savings meet the aim/.test(y)) bad.push('big you '+y.slice(0,90)); if(/Raise term cover for each earner/.test(st)) bad.push('big steps');
      const ef=mbCells().find(x=>x.k==='ef'); if(ef&&ef.st==='ok'&&/Plan it in Income/.test(ef.btn)) bad.push('ef button');
      return JSON.stringify({ok:!bad.length,why:bad.join(' | ')||'big: '+y.slice(0,80)})`);
    await check('p4-e2e3-check (second fixes): Life changes: the raise and fall cards wait on spending that fits the pay (single); no fund steps for a family with no shares (empty); the retirement card more than 5 years away is "Five years before retirement"', `${TXT} ${LD}
      const bad=[]; L('single'); let C=mmCards(), c=k=>C.find(x=>x.k===k); const over=e3cOver();
      if(!(over>0)) bad.push('single not over'); const ry=H(c('raise').you), rs=c('raise').steps.join(' ');
      if(!/once spending fits the pay\\./.test(ry)||!ry.includes('First bring spending within your take-home pay: '+fmt(over).replace(/[\\u00a0\\u202f]/g,' '))) bad.push('raise you '+ry.slice(0,120)); if(/^Raise your SIPs by at least half the raise/.test(c('raise').steps[0])) bad.push('raise step');
      if(!/Bring spending within the pay first/.test(c('fall').steps[0])) bad.push('fall step'); if(!/take-home pay/.test(H(c('fall').you))) bad.push('fall you');
      L('sample'); C=mmCards(); if(/once spending fits/.test(c('raise').you+c('fall').steps.join(' '))) bad.push('sample has the wait');
      L('empty'); C=mmCards(); const es=c('fall').steps.concat(c('rise').steps).join(' '); if(/Leave the funds invested|Rebalance|new money on the safe side|SIP/.test(es)) bad.push('empty steps: '+es.slice(0,90)); if(!/^Nothing to do today/.test(c('fall').steps[0])) bad.push('empty fall');
      for(const f of ['single','big']){L(f); C=mmCards(); const r=c('retire'), y=String(r.you).match(/starts in <b>(\\d{4})<\\/b>/); if(y&&+y[1]>YEAR&&!/^Five years before retirement$/.test(r.t)) bad.push(f+' '+r.t); if(/^Retirement within 5 years$/.test(r.t)&&y) bad.push(f+' title')}
      return JSON.stringify({ok:!bad.length,why:bad.join(' | ')||'single '+fmt(over)+' over · big: '+c('retire').t})`);
  }
  /* ---- p4-e2e3-check end ---- */
  /* ---- p4-e2e3-family: round 4 for Family, the copies and the setup's last steps (made-up families: desktop/fixtures/agree-madeup.js) ---- */
  { const FX = require('./fixtures/agree-madeup.js'), FAM = Object.keys(FX);
    const TX = `const FMT0=window.fmt, fmtS=x=>FMT0(x).replace(/[\\u00a0\\u202f]/g,' '), tx=h=>{const d=document.createElement('div'); d.innerHTML=typeof h==='string'?h:(h&&(h.html||h.body))||''; return (d.textContent||'').replace(/[\\u00a0\\u202f]/g,' ').replace(/\\s+/g,' ')};
      const ALL={${FAM.map(k => `${k}:()=>{${FX[k]}}`).join(',')}}; const TK={net:1,next:1,missing:1,goals:1,fall:1,first:1,items:1,lines:1};`;
    await check('p4-e2e3-family: To claim, after 30 days counts gold bonds, gold ETFs and funds in the person’s name, never jewellery or property (sample, carer)', `${TX}
      const bad=[], out=[]; for(const f of ['sample','carer']){ALL[f](); for(const m of hoAdults()){const F=hoFirstMonths(m.id), mine=state.holdings.filter(h=>h.owner===m.id&&h.value>0&&!HO_ACCT.has(h.cls));
        const want=mine.filter(h=>h.cls==='gold'&&['sgb','etf','fund','digital'].includes(h.gtype)), jw=mine.filter(h=>ownJewel(h)||h.cls==='realestate'||h.cls==='lent');
        const T=F.claim.map(c=>c.t).join('|'); for(const h of want) if(!T.includes(esc(itemLabel('holdings',h)))) bad.push(f+': '+m.name+' misses '+h.name);
        for(const h of jw) if(F.claim.some(c=>c.t===esc(itemLabel('holdings',h)))) bad.push(f+': '+m.name+' claims '+h.name);
        const sure=F.claim.filter(c=>!c.acc).reduce((s,c)=>s+c.amt,0); if(sure!==F.claimSure) bad.push(f+': total'); if(want.length) out.push(f+' '+agFirst(m.name)+' '+fmtS(F.claimSure))}}
      ALL.sample(); const sp=state.members.find(m=>m.rel==='spouse'), F=hoFirstMonths(sp.id); if(F.claimSure!==16*LAKH) bad.push('sample spouse '+F.claimSure+' (₹13 L funds and NPS + ₹3 L gold bonds = ₹16 L)');
      return JSON.stringify({ok:!bad.length&&out.length>=2,why:(bad.join(' | ')||'')+' '+out.join(', ')})`);
    await check('p4-e2e3-family: the accident amount the sure total leaves out is shown under the claim list ("Not in this total: ₹X more if the death is an accident"), and the amount column holds only the sure total (every family with accident cover)', `${TX}
      const bad=[], out=[]; for(const f of Object.keys(ALL)){ALL[f](); for(const F of hoPack().months){const a=e3fAccSum(F); if(!(a>0)) continue; const h=tx(hoMonthsHTML(F)), d=document.createElement('div'); d.innerHTML=hoMonthsHTML(F);
        const row=[...d.querySelectorAll('tr')].find(r=>/To claim, after 30 days/.test(r.textContent)), n=row&&tx(row.querySelector('td.n').innerHTML).trim(); /* second fixes: was "₹X+ ₹Y if …" in the amount cell, which wrapped to 3 or 4 lines */
        if(!h.includes('Not in this total: '+fmtS(a)+' more if the death is an accident')||n!==fmtS(F.claimSure)) bad.push(f+': '+F.m.name+' ['+n+']'); else out.push(f+' '+fmtS(F.claimSure)+' + '+fmtS(a))}}
      return JSON.stringify({ok:!bad.length&&out.length>0,why:(bad.join(' | ')||'')+' '+out.join(', ')})`);
    await check('p4-e2e3-family: a child with no guardian is a gap in the pack and a Guardian row in Refresh the pack; with one named, neither (sample)', `${TX}
      ALL.sample(); const K=hoKids(), g0=hoPack().gaps, r0=tx(hoRefreshBody()); state.guide.guard={}; for(const k of K) state.guide.guard[k.id]='An aunt'; const g1=hoPack().gaps, r1=tx(hoRefreshBody());
      const ok=K.length>0&&g0===g1+K.length&&/Guardian ?No guardian named yet for/.test(r0)&&!/No guardian named/.test(r1);
      return JSON.stringify({ok,why:'gaps '+g0+' → '+g1+' with a guardian named'})`);
    await check('p4-e2e3-family: the phone page says "nominee not written" for a holding with none, as the computer copy and the pack do; the copy dialog says property and jewellery are in its count (sample)', `${TX}
      ALL.sample(); const ph=tx(hoPhone({ticks:TK})), R=hoRows().filter(r=>r.list==='holdings'&&r.noms===''), hint=hoCopyParts('phone').find(x=>x[0]==='items')[2].replace(/[\\u00a0\\u202f]/g,' ');
      const n=(ph.match(/nominee not written/g)||[]).length, ok=R.length>0&&n===R.filter(r=>r.x.nomStatus!=='optout').length&&/^\\d+ holdings, property and gold at home included$/.test(hint);
      return JSON.stringify({ok,why:n+' not written · '+hint})`);
    await check('p4-e2e3-family: no child under 18: the pack and the full copy say "Wills" (one person: "A will"), not "Wills and a guardian" (empty, retired)', `${TX}
      ALL.empty(); const a=tx(hoPackPages(true).html), b=tx(hoFull({ticks:{file:1}}).body); ALL.retired(); const c=tx(hoPackPages(true).html);
      const ok=!/Wills and a guardian/.test(a+b+c)&&/6A will/.test(a)&&/6Wills/.test(c)&&/A will/.test(b);
      return JSON.stringify({ok,why:(c.match(/6Wills[^:]{0,20}/)||['?'])[0]})`);
    await check('p4-e2e3-family: guided setup: Lock it and Backup show the same step bar as the other steps (no second rail bar)', `
      state=defaults(); state.sample=false; state.members=[{id:'e3f',name:'You',rel:'self',birth:YEAR-30,retire:60,income:0}]; obNew(); obGo('backup'); const b=vOb(), rb=!!document.querySelector('.ob-pane .j2-prog'); obGo('lock'); const l=vOb(); obGo('safety'); const sf=vOb();
      state.onboard.open=false; setupV=null; state=sample(); tab='dash'; render(); /* the lock step starts the sign-in setup (setupV): leave none behind */
      const ok=rb&&[b,l,sf].every(x=>(x.match(/class="j2-prog p4f-prog"/g)||[]).length===1); return JSON.stringify({ok,why:'backup, lock and safety'})`);
    await check('p4-e2e3-family: one grown-up: the Learn link above the pack and the PDF say "If you are not there"; the Family file banner names guardians only with a child under 18 (empty, carer, sample)', `${TX}
      const bad=[]; const at=(s)=>{tab='guide'; sub.guide=s; render(); return ((document.getElementById('main')||{}).textContent||'').replace(/\\s+/g,' ')};
      ALL.empty(); const pk=at('pack'); if(!/Learn · If you are not there/.test(pk)||/one of us is not there/i.test(pk)) bad.push('empty pack: '+(pk.match(/Learn · [^›]*/)||['no link'])[0]);
      const fe=at('file'); if(!/A will and nominees have their own tab/.test(fe)) bad.push('empty banner');
      if(!/p4e2fIfT\\(\\)/.test(String(hoPackPdf))) bad.push('PDF name');
      ALL.carer(); const fc=at('file'); if(!/Wills and nominees have their own tab/.test(fc)||/guardians/.test(fc)) bad.push('carer banner'); const pc=at('pack'); if(!/Learn · If one of us is not there/.test(pc)) bad.push('carer link');
      ALL.sample(); const fs=at('file'); if(!/Wills, guardians and nominees have their own tab/.test(fs)) bad.push('sample banner');
      tab='dash'; render(); return JSON.stringify({ok:!bad.length,why:bad.join(' | ')||'empty, carer, sample'})`);
  }
  /* ---- p4-e2e3-family end ---- */
  /* ---- p4-e2e3-forms ---- */
  /* End-to-end round 4 on the forms, guided setup and sign-in setup. Made-up families only (desktop/fixtures/agree-madeup.js). */
  { const FX = require('./fixtures/agree-madeup.js');
    const TXT = `const L=f=>({${Object.keys(FX).map(k => `${k}:()=>{${FX[k]}}`).join(',')}})[f](), tx=s=>String(s||'').replace(/[\\u00a0\\u202f]/g,' '), W=ms=>new Promise(r=>setTimeout(r,ms));
      const clean=()=>{setupV=null; if(state) state.onboard=null; kpOpen=false; editing=null; draft=null; tab='dash'; scope=''; render()};`;
    await check('p4-e2e3-forms: Home’s net worth chart goes below ₹0 when a goal costs more than is free (made up: a ₹10 L fund, a ₹10 L loan with no EMI, an ₹8 L goal in 3 years); simulate() keeps its floor; the chart says when and how far', `${TXT} const d=defaults(); d.sample=false; const me=uid(); d.members=[{id:me,name:'You',rel:'self',birth:YEAR-35,retire:60,income:0}];
      d.holdings=[{id:uid(),owner:me,cls:'eqmf',name:'Made-up fund',value:10e5,invested:10e5,monthly:0,asOf:Date.now()}]; d.loans=[{id:uid(),type:'personal',name:'Made-up loan',owner:me,balance:10e5,emi:0,rate:0}];
      d.goals=[{id:uid(),owner:'',kind:'other',name:'Big made-up goal',today:8e5,year:YEAR+3,infl:0}]; state=hydrate(JSON.parse(JSON.stringify(d))); scope='';
      nwSel='net'; nwHor=10; tab='dash'; render(); nwDraw(); const raw=nwData.sim.nom, plain=simulate({kinds:true}).nom, neg=raw.filter(v=>v<-0.5).length;
      const svg=document.querySelector('#nwChart svg'), labels=[...svg.querySelectorAll('text')].map(t=>t.textContent), note=document.querySelector('.nw .p4e3-neg');
      const ok=neg>0&&plain.every(v=>v>=0)&&labels.some(t=>/^−₹/.test(t))&&!!note&&/below ₹0/.test(note.textContent)&&!/NaN|undefined/.test(svg.outerHTML+note.textContent);
      clean(); return JSON.stringify({ok,why:neg+' months below ₹0 · axis '+labels.filter(t=>/₹/.test(t)).slice(0,4).join(' ')+' · '+(note?tx(note.textContent).slice(0,120):'no note')})`);
    await check('p4-e2e3-forms: the sample with nothing below ₹0 draws the chart as before (axis from ₹0, no note)', `${TXT} state=sample(); scope=''; nwSel='net'; nwHor=10; tab='dash'; render(); nwDraw();
      const labels=[...document.querySelectorAll('#nwChart svg text')].map(t=>t.textContent), ok=!labels.some(t=>/^−/.test(t))&&labels.includes('₹0')&&!document.querySelector('.nw .p4e3-neg');
      clean(); return JSON.stringify({ok,why:labels.filter(t=>/₹/.test(t)).slice(0,5).join(' ')})`);
    await check('p4-e2e3-forms: guided setup’s money box says "N of 11 filled" (mbSum().filled, as every screen) with a colour key, never "checks" or "Fills as you answer"', `${TXT} state=sample(); state.sample=false; state.onboard=null; obNew(); obOpen('safety'); render();
      const mini=document.querySelector('.ob-mini'), t=mini?tx(mini.textContent):'', n=mbSum().filled;
      const ok=!!mini&&t.includes(n+' of 11 filled')&&/filled\\s*too low\\s*missing/.test(t.replace(/\\s+/g,' '))&&!/checks|Fills as you answer/.test(t);
      clean(); return JSON.stringify({ok,why:t.replace(/\\s+/g,' ').trim()})`);
    await check('p4-e2e3-forms: sign-in setup: a short passphrase keeps the name and both boxes and the message sits under the passphrase; a mismatch clears only the second box; wrong recovery words stay; Back is first in the footer', `${TXT} state=sample(); state.sample=false; state.onboard=null; obNew(); state.onboard.done=['family','pay','safety','own']; obOpen('lock'); render(); await W(50);
      const set=(id,v)=>{const e=document.getElementById(id); e.value=v; e.dispatchEvent(new Event('input',{bubbles:true}))}, g=id=>document.getElementById(id).value, bad=[];
      set('suName','Test parent'); set('suP1','abc'); set('suP2','abc'); await suAct('suNext'); await W(30);
      const m=document.getElementById('suMsg'), lab=[...document.querySelectorAll('label.su-f')].find(l=>/Type it again/.test(l.textContent));
      if(g('suName')!=='Test parent'||g('suP1')!=='abc'||g('suP2')!=='abc') bad.push('short: values'); if(!m||!/longer/.test(m.textContent)||!(m.compareDocumentPosition(lab)&Node.DOCUMENT_POSITION_FOLLOWING)) bad.push('short: message place');
      set('suP1','mango river seven lamp'); set('suP2','mango river seven lampx'); await suAct('suNext'); await W(30);
      if(g('suP1')!=='mango river seven lamp'||g('suP2')!==''||!/second box/.test(document.getElementById('suMsg').textContent)) bad.push('mismatch');
      setupV={step:2,ob:true,words:recWords(),ask:[0,12]}; render(); await W(30); const ft=document.querySelector('.ob-inner[data-step=lock] .ob-foot');
      if(!ft||!ft.firstElementChild||ft.firstElementChild.dataset.act!=='suBack') bad.push('back place');
      set('suW1','wrong'); set('suW2','words'); await suAct('suNext'); await W(30); if(g('suW1')!=='wrong'||g('suW2')!=='words') bad.push('words kept');
      clean(); return JSON.stringify({ok:!bad.length,why:bad.join(', ')||'name, passphrase and words kept; message under its box; Back first'})`);
    await check('p4-e2e3-forms: the investment form says the date once ("This figure: …") and asks "Kept for which goal?" after Growth (big family, retired family)', `${TXT} const out=[], bad=[];
      for(const f of ['big','retired']){L(f); tab='data'; sub.data='assets'; render(); const x=state.holdings.filter(h=>h.cls!=='realestate').sort((a,b)=>b.value-a.value)[0]; editing={list:'holdings',id:x.id}; render();
        const sh=document.querySelector('.sheet'), t=tx(sh.textContent), k=sh.querySelector('.pt-kept'), gr=sh.querySelector('[data-bind$=":ret"]');
        if(/This figure: /.test(t)&&/last updated on/.test(t)) bad.push(f+' two dates'); if(k&&gr&&!(gr.compareDocumentPosition(k)&Node.DOCUMENT_POSITION_FOLLOWING)) bad.push(f+' goal box before growth');
        out.push(f+(k?' box after Growth':' no box')+(/This figure: /.test(t)?' · one date':''))}
      clean(); return JSON.stringify({ok:!bad.length,why:bad.join(', ')||out.join(' · ')})`);
    await check('p4-e2e3-forms: guided setup’s owner boxes show first names (agFirst), the full name on hover', `${TXT} state=sample(); state.sample=false; const sp=state.members.find(m=>m.rel==='spouse'); sp.name='Meera Raghunathan Venkatesh'; state.onboard=null; obNew(); obOpen('own'); render();
      for(const k of ['eqmf','fd']){const b=document.querySelector('[data-ob="kind"][data-k="'+k+'"]'); if(b){b.click(); await W(150)}} for(const s of document.querySelectorAll('.ob-inner select[data-obf$=":owner"]')){s.value=sp.id; s.dispatchEvent(new Event('change',{bubbles:true})); await W(100); break} render();
      const sel=[...document.querySelectorAll('.ob-inner select[data-obf$=":owner"]')], ops=sel.flatMap(s=>[...s.options]).filter(o=>o.value===sp.id);
      const ok=sel.length>0&&ops.length>0&&ops.every(o=>o.textContent==='Meera'&&o.title==='Meera Raghunathan Venkatesh');
      clean(); return JSON.stringify({ok,why:sel.length+' owner boxes · '+(ops[0]?ops[0].textContent+' / '+ops[0].title:'no option')})`);
    /* second fixes */
    await check('p4-e2e3-forms (2): the money box key names grey ("not counted yet"); the box page and the finish page say "N of 11 filled" as the rail does; the lock step’s rail shows no step label at any width', `${TXT} state=sample(); state.sample=false; state.onboard=null; obNew(); state.onboard.done=['family','pay','safety','own']; const n=mbSum().filled, bad=[];
      obOpen('box'); render(); const t=tx(document.querySelector('.ob-mini').textContent), hd=tx((document.querySelector('.ob-inner h1,.ob-inner h2')||{}).textContent);
      if(!/not counted yet/.test(t)) bad.push('key: '+t); if(hd!==n+' of 11 filled') bad.push('box heading: '+hd); if(/checks are in place/.test(document.querySelector('.ob-wz')?.textContent||'')) bad.push('checks words');
      obOpen('done'); render(); const hd2=tx((document.querySelector('.ob-inner h1,.ob-inner h2')||{}).textContent); if(!/ filled$/.test(hd2)) bad.push('done heading: '+hd2);
      state.onboard.step=null; obOpen('lock'); render(); await W(30); const pt=document.querySelector('.ob-rail .ob-pt'); if(pt&&getComputedStyle(pt).display!=='none') bad.push('lock rail label shown');
      clean(); return JSON.stringify({ok:!bad.length,why:bad.join(' | ')||'key, '+hd+', '+hd2+', lock rail quiet'})`);
    await check('p4-e2e3-forms (2): a new goal with a year in the past does not work out the cost for the old year', `${TXT} state=sample(); tab='needs'; sub.needs='goals'; const x=fmNew('goals',state.members[0].id); x.name='Test goal'; x.today=5e5; draft={list:'goals',x,t:new Set()}; editing={list:'goals',id:x.id}; render();
      const el=document.querySelector('.sheet [data-bind$=":year"]'); el.value='2020'; el.dispatchEvent(new Event('input',{bubbles:true})); el.dispatchEvent(new Event('change',{bubbles:true})); await W(50); render();
      const t=tx(document.querySelector('.sheet').textContent), ok=/Type a year from/.test(t)&&!/this will cost about/.test(t)&&/Once the year above/.test(t);
      fErr={}; clean(); return JSON.stringify({ok,why:(t.match(/Type a year[^.]*\.|Once the year[^.]*\.|so in \d+ this will cost about[^.]*/g)||[]).join(' / ')})`);
    await check('p4-e2e3-forms (2): Home’s chart: a dip number on the end point is drawn over the end dot (made up: a ₹10 L fund, a ₹15 L goal in the last of 5 years)', `${TXT} const d=defaults(); d.sample=false; const me=uid(); d.members=[{id:me,name:'You',rel:'self',birth:YEAR-35,retire:60,income:0}];
      d.holdings=[{id:uid(),owner:me,cls:'eqmf',name:'Made-up fund',value:10e5,invested:10e5,monthly:0,asOf:Date.now()}]; d.goals=[{id:uid(),owner:'',kind:'other',name:'Made-up goal',today:15e5,year:YEAR+5,infl:0}]; state=hydrate(JSON.parse(JSON.stringify(d))); scope='';
      nwSel='net'; nwHor=5; tab='dash'; render(); nwDraw(); const svg=document.querySelector('#nwChart svg'), kids=[...svg.children], end=kids.filter(e=>e.tagName==='circle'&&e.getAttribute('r')==='5').pop(), dips=[...svg.querySelectorAll(':scope>g.nw-dip')];
      const near=dips.filter(g=>{const c=g.querySelector('circle'); return Math.hypot(+c.getAttribute('cx')-+end.getAttribute('cx'),+c.getAttribute('cy')-+end.getAttribute('cy'))<14}), ok=near.every(g=>kids.indexOf(g)>kids.indexOf(end));
      nwHor=10; clean(); return JSON.stringify({ok,why:dips.length+' dips, '+near.length+' on the end point, drawn '+(ok?'over':'under')+' the end dot'})`);
  }
  /* ---- p4-e2e3-forms end ---- */
  /* ---- p4-e2e3-tour ---- */
  { const FX = require('./fixtures/agree-madeup.js');
    const TXT = `const T=(t,s)=>{kpOpen=false;editing=null;scope='';tab=t;if(s)sub[t]=s;render();return document.getElementById('main').innerText.replace(/[\\u00a0\\u202f]/g,' ')}; const cl=x=>String(x).replace(/<[^>]*>/g,'').replace(/[\\u00a0\\u202f]/g,' '), f0=x=>fmt(x).replace(/[\\u00a0\\u202f]/g,' ');`;
    await check('p4-e2e3-tour: idle cash: the big family (FDs cover the need) is told all its savings-account money is extra; a family with only cash is told the amount above the need; never "X in savings accounts is more than" a bigger need', `${TXT}
      const big=()=>{state=sample();const m=state.members;m.forEach(x=>x.income*=12);state.holdings.forEach(h=>{h.value*=45;if(h.invested)h.invested*=45;h.monthly*=8});state.expenses.forEach(e=>e.amount*=10)};
      const run=()=>{const I=e3tIdle(), n=(mmNotice().find(x=>x.k==='idle')||{}).h||'', b=(mmCards().find(c=>c.k==='bonus')||{}).you||''; return {I,n:cl(n),b:cl(b)}};
      big(); const A=run();
      state=sample(); for(const h of state.holdings) if(h.cls==='fd'||h.cls==='debtmf') h.value=0; const e0=emergency(), c=state.holdings.find(h=>h.cls==='cash'); c.value=e0.need+30*LAKH; const B=run();
      const okA=!!A.I&&A.I.all&&A.n.includes('so all '+f0(A.I.x)+' in savings accounts is extra')&&A.n.includes('('+f0(A.I.need)+')')&&A.b.includes('All '+f0(A.I.x)+' in savings accounts is extra');
      const okB=!!B.I&&!B.I.all&&Math.round(B.I.x)===30*LAKH&&B.n.includes('savings accounts hold '+f0(B.I.x)+' more than your emergency money needs ('+f0(B.I.need)+')')&&B.b.includes('Savings accounts hold '+f0(B.I.x)+' more than it needs');
      const bad=[A.n,A.b,B.n,B.b].some(t=>/in savings accounts is more than|of the money in savings accounts/.test(t));
      return JSON.stringify({ok:okA&&okB&&!bad,why:'big: '+A.n.slice(0,140)+' · cash-only: '+B.n.slice(0,120)})`);
    await check('p4-e2e3-tour: Our mix never says the safety net is covered while Your plan has a safety-net line open; the retired couple’s savings that pay part of each month are named with agFree()’s figure', `${TXT}
      const bad=[], seen=[]; for(const k of Object.keys(${JSON.stringify(Object.fromEntries(Object.keys(require('./fixtures/agree-madeup.js')).map(k=>[k,1])))})){
        ({${Object.keys(FX).map(k => `${k}:()=>{${FX[k]}}`).join(',')}})[k](); const m=T('data','mix'), op=e3tSafeOpen(), AF=agFree();
        if(/the safety net and the goals are covered/.test(m)) bad.push(k+' old line');
        if(op.length&&/The safety net is in place/.test(m)) bad.push(k+' says in place with '+op.map(c=>c.k).join('+')+' open');
        if(/No new money goes into the pots this month/.test(m)){seen.push(k+':'+op.map(c=>c.k).join('+')); if(AF.retired&&AF.idle<0&&!m.includes('savings pay '+f0(-AF.idle)+' of each month')) bad.push(k+' savings figure')}}
      return JSON.stringify({ok:!bad.length&&seen.length>0,why:bad.length?bad.join('; '):'"no new money" on '+seen.join(', ')})`);
    await check('p4-e2e3-tour: Buying lots: the Held line is copied under the table (shown at 420 px), the table is marked to slide, and a typed lot’s Where from cell keeps one line', `${TXT}
      state=sample(); state.sample=false; const h=state.holdings.find(x=>x.cls==='stocks'); state.txns=[{h:h.id,d:'2021-11-20',kind:'buy',units:60,amt:120000,nav:2000,src:'typed',sh:'Share C',k:'SHAREC',at:'2026-12-20',note:'old account, closed'}];
      inLot={h:h.id}; tab='data'; sub.data='assets'; const p=inLotsPage(); render(); const tw=document.querySelector('#main .e3t-lots'), held=document.querySelector('#main .e3t-held');
      const ok=/<p class="e3t-held">Held: Share C 60<\\/p>/.test(p)&&/<span class="e3t-hx">Held: Share C 60<\\/span>/.test(p)&&/e3t-scr/.test(p)&&!!tw&&!!held&&getComputedStyle(held).display==='none'&&getComputedStyle(tw.querySelector('tfoot .e3t-hx')).display!=='none';
      inLot=null; return JSON.stringify({ok,why:'held '+(held?held.textContent:'none')+' · wide shows the in-table line: '+(tw?getComputedStyle(tw.querySelector('tfoot .e3t-hx')).display:'none')})`);
  }
  /* ---- p4-e2e3-tour end ---- */
  /* ---- p4-e2e3-tour2 ---- */
  { const FX = require('./fixtures/agree-madeup.js');
    const TXT = `const T=(t,s)=>{kpOpen=false;editing=null;scope='';tab=t;if(s)sub[t]=s;render();return document.getElementById('main').innerText.replace(/[\\u00a0\\u202f]/g,' ')}; const f0=x=>fmt(x).replace(/[\\u00a0\\u202f]/g,' ');`;
    await check('p4-e2e3-tour2: Our mix › Emergency money never says "₹0 to safe money": with nothing free it waits, as the goal rows do; with money free the line is unchanged', `${TXT}
      const bad=[]; const p={k:'ef',need:17*LAKH,have:3*LAKH};
      const w=mxNext0({k:'ef',next:{give:0,need:118000},p}).replace(/[\\u00a0\\u202f]/g,' '), g=mxNext0({k:'ef',next:{give:50000,need:118000},p}).replace(/[\\u00a0\\u202f]/g,' ');
      if(w!=='Waits: '+f0(118000)+' a month once there is free money, into safe money: the savings account, an FD or a liquid fund.') bad.push('wait '+w);
      if(!g.startsWith(f0(50000)+' to safe money: ')) bad.push('give '+g);
      for(const k of Object.keys(${JSON.stringify(Object.fromEntries(Object.keys(FX).map(k=>[k,1])))})){({${Object.keys(FX).map(k => `${k}:()=>{${FX[k]}}`).join(',')}})[k](); if(/₹0 to safe money/.test(T('data','mix'))) bad.push(k+' ₹0 line')}
      state=sample(); render(); return JSON.stringify({ok:!bad.length,why:bad.join('; ')||w})`);
    await check('p4-e2e3-tour2: Buying lots: a typed lot’s remove button no longer makes its row taller than the others (every width); From the books puts the status under the text at 420 px', `${TXT}
      state=sample(); state.sample=false; const h=state.holdings.find(x=>x.cls==='stocks'); state.txns=[{h:h.id,d:'2020-06-12',kind:'buy',units:100,amt:90000,nav:900,src:'tradebook',sh:'SHAREA',k:'SHAREA',at:'2026-12-20'},{h:h.id,d:'2021-11-20',kind:'buy',units:60,amt:120000,nav:2000,src:'typed',sh:'Share C',k:'SHAREC',at:'2026-12-20',note:'old account, closed'}];
      inLot={h:h.id}; tab='data'; sub.data='assets'; render(); const rs=[...document.querySelectorAll('#main .e3t-lots tbody tr')].map(r=>Math.round(r.getBoundingClientRect().height)), b=document.querySelector('#main .e3t-lots .in-x');
      const css=[...document.styleSheets].flatMap(x=>{try{return [...x.cssRules]}catch(e){return []}}).map(r=>r.cssText).join(' ');
      const okR=rs.length===2&&b&&Math.abs(rs[0]-rs[1])<=2, okC=/details\\.fold\\.fbk-f > summary > \\.fst \\{[^}]*order: 3/.test(css);
      inLot=null; state=sample(); render(); return JSON.stringify({ok:okR&&okC,why:'row heights '+rs.join(', ')+' · books css '+okC})`);
  }
  /* ---- p4-e2e3-tour2 end ---- */
  /* ---- p4-ask: p4AskLines(key), the page context Ask Roots reads, on the sample, an empty family and a retired couple ---- */
  { const FX4 = require('./fixtures/mix-madeup.js'), K = ['tax','gains','stress','plans','prepay','credit','draw','mix','moneyrules','funds','yearbyyear','cannotwork','rentorown','safespend','statements','professional','notthere','readonly'];
    for (const [fam, code] of [['sample', S], ['empty family', FX4.empty + '; render();'], ['retired couple', FX4.retired + '; render();']]) {
      await check(`p4-ask: p4AskLines() on the ${fam}: a line for every new page, read from the owner functions, no NaN or HTML; the tax lines say "as of FY 2026-27 · to check with a CA"`, `${code}
        const out={}, bad=[]; for(const k of ${JSON.stringify(K)}){const L=p4AskLines(k), t=L.join(' '); out[k]=L.length; if(/NaN|undefined|\\[object|Infinity|<\\/?[a-z]/.test(t)) bad.push(k)}
        const tx=p4AskLines('tax').join(' '), miss=Object.keys(out).filter(k=>!out[k]&&!(${JSON.stringify(fam)}==='empty family'&&k==='safespend'));
        const ok=!bad.length&&!miss.length&&/as of FY 2026-27 · to check with a CA/i.test(tx);
        return JSON.stringify({ok,why:ok?Object.values(out).reduce((a,b)=>a+b,0)+' lines on '+Object.keys(out).length+' pages':'bad '+bad.join()+'; none '+miss.join()+'; tax '+tx.slice(0,120)})`);
    }
    /* a made-up family with two earners whose first names clash: each keeps a full name, so the model cannot mix their figures */
    await check('p4-ask: two earners named Lakshmi keep their full names in the tax and cannot-work lines; a leading "Sri" is never the name', `${S}
      state.members[0].name='Lakshmi Venkataraman'; state.members[1].name='Lakshmi Narayanan Iyer'; state.members[1].income=12*LAKH; state.members[2].name='Sri Ravi Teja Kondapalli'; render();
      const t=[...p4AskLines('cannotwork'),...p4AskLines('tax')].join(' | '), ok=/- Lakshmi Venkataraman: /.test(t)&&/- Lakshmi Narayanan Iyer: /.test(t)&&!/- Lakshmi: /.test(t)&&p4Nm(state.members[2])==='Ravi';
      return JSON.stringify({ok,why:ok?'':t.slice(0,300)})`);
    /* the retired couple: no "when the last salary stops", no bad/middle/good spread, and the gains they cannot date are not read as none */
    await check('p4-ask: retired couple: the draw, stress and year lines speak of now; gains without dates are said to be unknown, not ₹0', `${FX4.retired}; render();
      const d=p4AskLines('draw').join(' '), st=p4AskLines('stress').join(' '), y=p4AskLines('yearbyyear').join(' '), g=p4AskLines('gains').join(' ');
      const ok=!/last salary stops/.test(d+st+y)&&!/a bad run gives/.test(st)&&/Work has stopped/.test(d)&&/does not know when/.test(g)&&!/No step this year/.test(g);
      return JSON.stringify({ok,why:ok?'':(d+' || '+st+' || '+g).slice(0,600)})`);
  }
  /* ---- p4-ask end ---- */
  /* p4-learn */
  /* ---- p4-learn (Wave 4): Roots' own Learn notes (www/knowledge/roots-notes.js), the "Learn ·" links on each new page,
     and the Family Report's Your plan, Tax, Our money rules and Taking money out. Made-up families: desktop/fixtures/mix-madeup.js ---- */
  { const FX = require('./fixtures/mix-madeup.js');
    const BAD = `const junk=t=>/NaN|undefined|Infinity|\\[object|\\{\\{/.test(t), words=t=>/\\b(buy|buying|sell|selling|sold|best|recommended)\\b/i.test(t);`;
    await check('p4-learn: 18 Roots’ notes load, each opens a real page, its tax figures come from Settings › India rules, and no note names a buy, a sell or a best', `${S} ${BAD}
      const T=rnTopics(), subs=Object.values(SH_SUBS).flat(), bad=T.filter(t=>!Array.isArray(t.at)||!rnAtName(t)||(SH_SUBS[shItemOf(t.at[0],t.at[1])]&&!subs.some(x=>x[0]===t.at[0]&&x[1]===t.at[1])));
      const txt=T.map(t=>{const y=rnFillT(t); return [y.title,y.summary,...(y.rules||[]),y.ok||'',y.india||''].join(' ')}).join(' ');
      const reg=rnFillT(T.find(t=>t.id==='rn-gains')), lim=fmt(rule('ltcg.limit'));
      const ok=T.length===18&&new Set(T.map(t=>t.id)).size===18&&!bad.length&&!junk(txt)&&!words(txt)&&(reg.summary+(reg.rules||[]).join(' ')+(reg.india||'')).includes(lim)&&/to check with a CA/.test(txt)&&rnBook().own===true;
      return JSON.stringify({ok,why:T.length+' notes; bad routes '+bad.map(t=>t.id).join(',')+'; gains note shows '+lim})`);
    await check('p4-learn: the money box and the library keep to the books: 4 read in full, 77 in the library, no Roots’ note in either; Ask Roots still finds the notes', `${S}
      const full=lnFull(), lib=lnLib(), tp=lnTopics(), k=kbFind('old or new tax regime'), tx=kbText(kbTopics().find(t=>t.id==='rn-gains'));
      const ok=full.length===4&&lib.length===77&&!full.some(b=>b.own)&&!lib.some(b=>b.own)&&!tp.some(t=>t.book.own)&&k.some(t=>t.id==='rn-regime')&&!/\\{\\{/.test(tx)&&tx.includes(fmt(rule('ltcg.limit')));
      return JSON.stringify({ok,why:full.length+' in full, '+lib.length+' in the library; Ask finds '+(k[0]&&k[0].id)})`);
    /* p4-e2e2-family: the Library tab counts every book its page shows (4 read in full + 77 as short notes): 77 → 81 */
    await check('p4-learn: Learn › Roots’ notes lists all 18 in groups with “How Roots works it out” and “See it in Roots”; a page’s Learn link opens its note', `${S} ${BAD}
      tab='learn'; lnS.mode='own'; lnQ.q=''; render(); const m=document.getElementById('main'), t=m.textContent, n=m.querySelectorAll('#lnList details.ln-tp').length, see=m.querySelectorAll('[data-rnat]').length, seg=m.querySelector('.seg').innerText.replace(/\\s+/g,' ');
      lnS.mode='box'; tab='needs'; sub.needs='draw'; render(); const c=document.querySelector('#main [data-p4ln="rn-buckets"]'); c&&c.click(); await new Promise(r=>setTimeout(r,60));
      const open=tab==='learn'&&lnS.mode==='own'&&[...document.querySelectorAll('#lnList details.ln-tp')].some(d=>d.open&&d.dataset.id==='rn-buckets');
      const ok=n===18&&see===18&&/How Roots works it out/.test(t)&&/Roots’ notes · 18/.test(seg)&&/Library · 81 books/.test(seg)&&!!c&&open&&!junk(t)&&!words(t);
      lnS.mode='box'; return JSON.stringify({ok,why:n+' notes, '+see+' “See it” buttons; chip '+!!c+', opens '+open})`);
    await check('p4-learn: every new page carries its “Learn ·” link on the sample, the made-up big family and a made-up single earner; a family with no earner yet (empty) gets the cannot-work link on Insurance’s first card and a retired family does not; the credit-score link shows on the closed fold’s title line', `${BAD}
      const out=[]; for(const f of [()=>{state=sample()},()=>{${FX.big}},()=>{${FX.single}},()=>{${FX.retired}},()=>{${FX.empty}}]){f(); const miss=[]; let t='';
        for(const [tb,sb,id] of rnHelpMap()){tab=tb; sub[tb]=sb; POL.tab=id==='rn-cannotwork'?'other':'health'; render(); const c=document.querySelector('#main [data-p4ln="'+id+'"]'); if(!c) miss.push(id); else t+=c.innerText+' '}
        out.push({miss,j:junk(t)})}
      state=sample(); tab='data'; sub.data='loans'; render(); const cr=document.querySelector('#main [data-p4ln="rn-credit"]'), crOk=!!cr&&!!cr.closest('summary')&&cr.getBoundingClientRect().height>0;
      POL.tab='health'; tab='dash'; render(); const ok=out.every((o,i)=>(i===3?o.miss.join()==='rn-cannotwork':!o.miss.length)&&!o.j)&&crOk;
      return JSON.stringify({ok,why:out.map((o,i)=>['sample','big','single','retired','empty'][i]+' '+(18-o.miss.length)+'/18'+(o.miss.length?' (no '+o.miss.join(',')+')':'')).join(', ')+'; credit link on the fold title '+crOk})`);
    await check('p4-learn: the report’s tax step says what the Gains page says (Regular to Direct, “at most about”, a reason for no step), its account order is the Draw page’s list, its rules lead follows signing, and no earner means no life cover asked', `${BAD}
      ${FX.single}; const S=txStep(), reg=S.people.find(r=>r.items.some(i=>i.regular)), h1=reportHTML().replace(/<[^>]+>/g,' ');
      const regOk=!reg||(/Regular-plan units to the Direct plan/.test(h1)&&h1.includes('at most '+txAmt(reg.save,reg.approx)));
      tab='needs'; sub.needs='draw'; render(); const pg=[...document.querySelectorAll('#main .dr-ol')].find(o=>/drawn once a year, by rule 2/.test(o.textContent)), items=drOrderItems(drBuckets()), ordOk=!!pg&&pg.querySelectorAll('li').length===items.length;
      const rl=/The rules Roots suggests/.test(h1)===!/Signed/.test((h1.match(/9 · Our money rules[\\s\\S]{0,400}/)||[''])[0]);
      ${FX.retired}; const h2=reportHTML().replace(/<[^>]+>/g,' '), why=/None( yet)?: [a-z]/.test(h2)||/Book|Take out|Move /.test(h2), p7=(h2.match(/7 · Your plan[\\s\\S]*?8 · Tax/)||[''])[0], life=!/Add the take-home pay of each earner/.test(p7)&&/Life cover Not needed/.test(p7.replace(/\\s+/g,' '));
      const dashes=(h2.match(/8 · Tax[\\s\\S]*?9 · Our money rules/)||[''])[0].match(/ — /g);
      state=sample(); tab='dash'; render(); const ok=regOk&&ordOk&&rl&&why&&life&&!dashes&&!junk(h1+h2);
      return JSON.stringify({ok,why:'regular '+!!reg+' '+regOk+', order '+items.length+' '+ordOk+', rules lead '+rl+', reasons '+why+', life '+life+', dashes '+(dashes?dashes.length:0)})`);
    await check('p4-learn: a search puts a Roots note whose title matches first, Learn › Roots’ notes has its own subtitle, and Ask Roots can GO: to each note', `${S}
      tab='learn'; lnS.mode='box'; lnQ.q='spending band'; render(); const first=document.querySelector('#lnList details.ln-tp'), rk=first&&first.dataset.id==='rn-band';
      lnQ.q=''; lnS.mode='own'; render(); const sub=(document.querySelector('#main .pg-q')||{}).textContent||'';
      const keys=rnTopics().map(t=>rnGoKey(t.id)), go=keys.every(k=>ASK_GO[k]&&/^Learn · /.test(ASK_GO_NAME[k]))&&new Set(keys).size===18;
      tab='dash'; render(); askGoTo('notecredit'); const op=tab==='learn'&&[...document.querySelectorAll('#lnList details.ln-tp')].some(d=>d.open&&d.dataset.id==='rn-credit');
      lnS.mode='box'; tab='dash'; render(); const ok=rk&&/How Roots works out your figures/.test(sub)&&go&&op;
      return JSON.stringify({ok,why:'first '+(first&&first.dataset.id)+', subtitle “'+sub+'”, '+keys.length+' GO keys, opens '+op})`);
    await check('p4-learn: the Family Report has 7 · Your plan, 8 · Tax, 9 · Our money rules, 10 · Taking money out and 11 · Family file, says the PDF is not locked, and is clean for five families', `${BAD}
      const out=[]; for(const f of [()=>{state=sample()},()=>{${FX.single}},()=>{${FX.retired}},()=>{${FX.big}},()=>{${FX.empty}}]){f(); const h=reportHTML();
        const a=h.indexOf('7 · Your plan'), b=h.indexOf('11 · Family file'), mid=h.slice(a,b).replace(/<[^>]+>/g,' ');
        const eb=['7 · Your plan','8 · Tax','9 · Our money rules','10 · Taking money out'].every(x=>h.includes('<p class="eyebrow">'+x+'</p>'));
        out.push({ok:eb&&a>0&&b>a&&!/7 · Family file/.test(h)&&/this PDF is not locked/.test(h)&&!/could not work this part out/.test(h)&&!junk(mid)&&!words(mid)&&/to check with a CA/.test(mid),n:mid.length})}
      const s=(()=>{state=sample(); return reportHTML()})(), tax=s.includes(fmt(rule('ltcg.limit')))&&/Old or new regime, for each earner/.test(s)&&/Three buckets/.test(s)&&/Which account first/.test(s);
      return JSON.stringify({ok:out.every(o=>o.ok)&&tax,why:out.map((o,i)=>['sample','single','retired','big','empty'][i]+(o.ok?' ok ':' BAD ')+o.n).join(', ')})`);
  }
  /* ---- p4-learn end ---- */
  /* ---- p4-e2e-owe: Loans and Insurance end-to-end fixes ---- */
  { const FX = require('./fixtures/agree-madeup.js');
    const BAD = `const junk=t=>/NaN|undefined|Infinity|\\[object/.test(t), words=t=>/\\b(buy|buying|sell|best|recommended)\\b/i.test(t);`;
    await check('p4-e2e-owe: the money box counts every life and health gap (sample ₹1.7 Cr in all, big health both), the home-loan rule says the same gap, and no "Sri"', `${BAD}
      state=sample(); const P=protection(), E=P.life.filter(x=>x.earning), tot=E.reduce((t,x)=>t+Math.max(0,x.need-x.have),0), S=mbSum(), L=S.C.find(c=>c.k==='life'), M=S.C.find(c=>c.k==='med');
      const b=plBox(), bl=b.open.find(c=>c.k==='life'), fb=(typeof FBK_RULES!=='undefined'?FBK_RULES:null);
      tab='data'; sub.data='loans'; render(); const pg=document.getElementById('main').textContent;
      const lifeOk=L.gap==='Short by '+fmt(tot)+' in all'&&!!bl&&bl.gap===L.gap&&pg.includes('Raise term cover by about '+fmt(tot))&&!/Add a term plan of about/.test(pg)&&/Short by /.test(pg);
      ${FX.big}; const S2=mbSum(), M2=S2.C.find(c=>c.k==='med'), L2=S2.C.find(c=>c.k==='life'), P2=protection();
      const medOk=M2.gap.includes(fmt(P2.medFam-P2.healthFam)+' for the family')&&M2.gap.includes(fmt(P2.medPar-P2.healthPar)+' for ')&&!/\\bSri\\b/.test(L2.line)&&/Venkata/.test(L2.line);
      ${FX.empty}; const ok=lifeOk&&medOk&&!junk(pg)&&!words(pg);
      return JSON.stringify({ok,why:'sample life '+L.gap+' (sum '+fmt(tot)+'), box '+(bl&&bl.gap)+'; big health “'+M2.gap+'”, life “'+L2.line+'”'})`);
    await check('p4-e2e-owe: a non-earner’s share of a loan counts in the earner’s life aim (single: all ₹40 L); a ₹5 L shortfall inside the aim’s rounding is not a gap (carer Joseph)', `
      ${FX.single}; const s=protection().life.find(x=>x.earning), L=state.loans.filter(l=>l.balance>0).reduce((t,l)=>t+l.balance,0);
      ${FX.carer}; const j=protection().life.find(x=>/Joseph/.test(x.m.name)), hc=healthChecks().find(c=>c.key==='life'&&/Joseph/.test(c.name)), T=insLife(j);
      const big=owClose(1.55*CR,1.5*CR)&&!owClose(20*LAKH,15*LAKH)&&!owClose(1.9*CR,1*CR);
      const ok=Math.round(s.loans)===Math.round(L)&&hc&&hc.ok===true&&T.gapMax===0&&big;
      return JSON.stringify({ok,why:'single loans in aim '+fmt(s.loans)+' of '+fmt(L)+'; Joseph '+fmt(j.have)+' of '+fmt(j.need)+' '+(hc&&hc.word)+', gap '+T.gapMax})`);
    await check('p4-e2e-owe: Pay early or invest shows both sides at poor markets (the answer’s “behind” is the cards’ gap), the Old regime lowers the sure return, the tie band is rounded', `${BAD}
      state=sample(); tab='data'; sub.data='prepay'; render(); const p=prepayPlan(), t=document.getElementById('main').textContent, k1=v=>Math.round(v/1000)*1000;
      const poor=t.includes(fmt(p.pre.poor))&&t.includes(fmt(p.inv.poor))&&(p.diffPoor>=0||t.includes(fmt(k1(-p.diffPoor))+' behind if markets are poor'))&&t.includes('within '+fmt(k1(p.tieBand))+' of each other');
      state.prepay=Object.assign({},state.prepay||{},{regime:'old'}); render(); const q=prepayPlan(), t2=document.getElementById('main').textContent;
      const sure=!(q.relief&&q.relief.lost>0)||(new RegExp('Sure “return”\\\\s*about ').test(t2)&&!new RegExp('Sure “return”\\\\s*'+String(q.l.rate).replace('.','\\\\.')+'% a year').test(t2));
      state=sample(); const ok=poor&&sure&&!junk(t)&&!words(t+t2);
      return JSON.stringify({ok,why:'poor '+fmt(p.pre.poor)+' / '+fmt(p.inv.poor)+', old regime relief '+(q.relief&&fmt(q.relief.lost))+', sure ok '+sure})`);
    await check('p4-e2e-owe: a retired couple is not asked for term plans or take-home pay (Insurance › Life and Other, setup Safety net, credit habits); the empty family’s medical step fits one person', `${BAD}
      ${FX.retired}; tab='data'; sub.data='cover'; POL.tab='life'; render(); const life=document.getElementById('main').textContent; POL.tab='other'; render(); const oth=document.getElementById('main').textContent;
      POL.tab='health'; render(); const hl=!document.querySelector('#main [data-p4ln="rn-cannotwork"]');
      state.sample=false; state.onboard=null; obOpen('safety'); render(); const ob=document.getElementById('main').textContent; state.onboard=null; obWelcome=false;
      tab='data'; sub.data='loans'; render(); const cr=document.getElementById('main').textContent;
      const ret=/No life cover needed/.test(life)&&!/an earner dies/.test(life)&&!/take-home pay of each earner/.test(oth)&&!/Life cover \\(term plan\\) for/.test(ob)&&!/job loss/.test(ob)&&!/Yours are 0%/.test(cr);
      ${FX.empty}; const md=medNeed(), fx=(healthChecks().find(c=>c.key==='med')||{}).fix||'';
      const emp=/^Get a health policy of /.test(fx)&&!/family policy|₹50 L/.test(fx);
      const ok=ret&&emp&&hl&&!junk(life+oth+ob)&&!words(life+oth+ob+fx);
      return JSON.stringify({ok,why:'retired '+ret+', health tab without the cannot-work link '+hl+'; empty: “'+fx+'”'})`);
    await check('p4-e2e-owe: the keep-or-close check has no “Do first” when the aim is met without the policy; a plain “Premium: Rs. 22,000” line is read; loans are not offered to a child or a dependent parent', `
      ${FX.carer}; const a=state.members[0]; state.policies.push({id:'owE',owner:a.id,type:'endow',name:'Old savings policy',cover:1.5*CR,premium:48000,lfFrom:2018,lfTerm:20,lfSurr:260000,lfMat:900000,lfPu:360000});
      state.policies.push({id:'owT',owner:a.id,type:'term',name:'Second term plan',cover:1*CR,premium:12000}); const x=protection().life.find(z=>z.m.id===a.id), pan=lfPolPanel(state.policies.find(p=>p.id==='owE')), noDo=x.have-1.5*CR>=x.need&&!/Do first/.test(pan)&&/Covered/.test(pan);
      const C=polCheck(state.policies.find(p=>p.id==='owE')), nn=C.lifeNeedNew===Math.max(0,x.need-(x.have-1.5*CR));
      const d=polParse('POLICY SCHEDULE\\nFamily health policy\\nPolicy No: 12345678\\nSum Insured: Rs. 10,00,000\\nPremium: Rs. 22,000\\nPeriod of insurance: 01/04/2026 to 31/03/2027\\n','made-up.pdf');
      state=sample(); const L=state.loans[0]; editing={list:'loans',id:L.id}; render(); const ch=[...document.querySelectorAll('#sheet [data-hdown]')].map(b=>b.textContent).join('|'); editing=null; render();
      const ok=noDo&&nn&&d.premAmt===22000&&!/Child|Mother/.test(ch)&&/You/.test(ch);
      return JSON.stringify({ok,why:'aim '+fmt(x.need)+', have '+fmt(x.have)+', do-first gone '+noDo+', new term '+fmt(C.lifeNeedNew)+'; premium '+d.premAmt+'; owners '+ch})`);
  }
  /* ---- p4-e2e-owe end ---- */
  /* ---- p4-e2e-flow (Wave 4 end-to-end, Income & spending): figure fixes. Made-up families: desktop/fixtures/agree-madeup.js ---- */
  { const FX = require('./fixtures/agree-madeup.js');
    await check('p4-e2e-flow: budget() counts PF and NPS as cut from salary only for someone who works (single earner: the spouse’s own ₹8,000 NPS is not a salary cut); the Summary chip uses what is left after SIPs', `${FX.single};
      const b=budget(), non=state.holdings.filter(h=>PAYROLL.has(h.cls)&&!e2fCutOk(h)).reduce((s,h)=>s+(+h.monthly||0),0);
      tab='flow'; sub.flow='sum'; render(); const chip=(document.querySelector('#main .gl-chip')||{}).textContent||'';
      const ok=b.cut===20000&&non===8000&&b.left===-91000&&chip.includes(fmt(91000)+' more going out than comes in');
      return JSON.stringify({ok,why:'cut '+b.cut+', non-earner NPS '+non+', left '+b.left+', chip “'+chip+'”'})`);
    await check('p4-e2e-flow: Year by year: the sample family’s NPS pension is bought in 2053 and pays from 2054 (no empty year); a short year takes the gap from savings (single earner), the run-out year stays Retirement’s, and after it savings are ₹0 with the rest not covered', `${FX.single};
      const Y=lifeYears(), n=needs(); tab='flow'; sub.flow='years'; render(); const t=document.querySelector('#main').innerText;
      const tight=/TIGHT YEARS|Tight years/i.test(t)&&/The gap is taken from savings/.test(t)&&!/still count the SIPs as paid|Giving this month/.test(t), same=(Y.out?Y.out.y:null)===(n.out?YEAR+Math.ceil(n.out/12):null);
      const after=Y.out?Y.rows.filter(r=>r.y>Y.out.y):[], o=Y.out&&Y.rows.find(r=>r.y===Y.out.y), dry=!!Y.out&&after.length>0&&after.every(r=>r.savings<=1&&r.gap>0&&r.fromSav<=1)&&!!o&&o.fromSav<=o.prev*1.1;
      const tk1=(Y.sim.tk[12]||0)-(Y.sim.tk[0]||0), dip=Y.rows[0].short&&Math.abs(tk1+Y.rows[0].left)<0.15*-Y.rows[0].left; /* the shortfall comes out of the year's savings */
      state=sample(); const Z=lifeYears(), tg=s=>Z.rows.find(r=>(r.tags||[]).some(t=>t.includes(s))), nps=tg('NPS pension starts'), buy=tg('Part of NPS buys'), first=Z.rows.find(r=>r.penIn>0&&r.retired);
      tab='dash'; render(); const ok=tight&&same&&dry&&dip&&!!nps&&nps.y===2054&&!!buy&&buy.y===2053&&!!first&&first.y===nps.y&&!Z.out;
      return JSON.stringify({ok,why:'single tight '+tight+', runs out '+(Y.out&&Y.out.y)+' = Retirement '+same+', dry after '+dry+', dip '+dip+'; sample NPS bought '+(buy&&buy.y)+', pension tag '+(nps&&nps.y)+', first pension year '+(first&&first.y)})`);
    /* p4-e2e2-flow (round 3): the retired couple's typed “FD interest” (₹20,000 a month, in no one's name) is the same money as the
       interest on Ramesh's ₹60 L FD, so From what you own counts it once (e22fIntOnce): Ramesh's ti ₹12,28,750 → ₹11,08,750, tax
       ₹29,900 → ₹0 (under the rebate), shared ₹2.4 L → none, part ₹1,20,000 → none. The split-equally path is now checked with a typed
       ₹60,000 a month, ₹3.3 L a year more than the FD pays: half each (₹1.65 L), Ramesh ₹12,73,750 taxable, about ₹73,905 tax. */
    await check('p4-e2e-flow: tax counts a pension and other typed income, and shared income split equally (retired: Ramesh ₹7.05 L after the standard deduction; the typed FD interest is the FD’s own, counted once: ₹11.1 L, under the rebate, no tax; typed interest above what the FD pays is split equally, about ₹73,905 with half of it; the Tax page says the same); the sample spouse is at 20%; an empty family has none', `${FX.retired};
      const R=state.members[0], o=e2fOwnInc(R.id), s=hdSlab(R.id), I=hdIncome(), P=I.by[R.id], SH=I.by['']; tab='flow'; sub.flow='own'; render(); const t=document.querySelector('#main').innerText;
      sub.flow='tax'; render(); const tx=document.querySelector('#main').innerText;
      state.incomes.find(x=>x.type==='interest').amount=60000; const I2=hdIncome(), P2=I2.by[R.id], SH2=I2.by['']; sub.flow='own'; render(); const t2=document.querySelector('#main').innerText; sub.flow='tax'; render(); const tx2=document.querySelector('#main').innerText;
      state=sample(); const sp=hdSlab(state.members[1].id); ${FX.empty}; const e=state.members.map(m=>e2fOwnInc(m.id).all).reduce((a,b)=>a+b,0);
      const one=o.sal===780000&&o.all===780000&&s.ti===705000&&s.rebate===true&&!!P&&P.amt===403750&&!P.part&&P.slab.rebate&&P.slab.ti===1108750&&P.tax===0&&!SH&&I.total===403750&&/counted once/.test(t)&&!/split equally between/.test(t)
        &&/Tax on a pension: a first estimate/.test(tx)&&/No tax: under the ₹12\\sL new-regime rebate/.test(tx)&&!/not worked out yet/.test(tx);
      const two=!!P2&&P2.part===165000&&!P2.slab.rebate&&P2.tax===73905&&!!SH2&&SH2.amt===330000&&SH2.split&&SH2.split.length===2&&/split equally between/.test(t2)&&tx2.includes('About '+fmt(73905)+' tax under the new regime');
      const ok=one&&two&&sp.rate===20&&e===0&&!/NaN|undefined/.test(t+tx+t2+tx2);
      return JSON.stringify({ok,why:'pension '+o.sal+', ti '+s.ti+', with payouts '+(P&&P.slab.ti)+' tax '+(P&&P.tax)+', shared '+!!SH+'; typed ₹60,000: part '+(P2&&P2.part)+' tax '+(P2&&P2.tax)+' split '+!!(SH2&&SH2.split)+', spouse '+sp.rate+'%, empty '+e})`);
    await check('p4-e2e-flow: a retired family’s Summary says the gap comes from savings, shows no salary rules (10% to Invest-it, the three limits) and no share over 100%; Invest-it is “not known yet” with no spending typed (carer)', `${FX.retired};
      tab='flow'; sub.flow='sum'; render(); const t=document.querySelector('#main').innerText, pc=(t.match(/\\b(\\d{3,})%/g)||[]);
      const rOk=t.includes(fmt(14833)+' a month comes from savings')&&!/10% to Invest-it/.test(t)&&/Not for now/.test(t)&&!pc.length&&!/take-home/i.test((t.match(/Where the monthly income goes[^\\n]*/)||[''])[0]);
      ${FX.carer}; render(); const c=document.querySelector('#main').innerText, cOk=/Invest-it\\s*not known yet/.test(c)&&/Add your monthly spending/.test(c);
      state=sample(); tab='dash'; render(); return JSON.stringify({ok:rOk&&cOk,why:'retired '+rOk+(pc.length?' (shares '+pc.join(',')+')':'')+', carer '+cOk})`);
    await check('p4-e2e-flow (round 2): book steps never ask for more than comes in (retired Spend-it top-up) or work without spending (carer Save Your Age); the single earner’s invest line says none of the take-home investing is paid for; an Undo toast closes when another page opens; Sri is a title, not a first name', `${FX.retired};
      const st=id=>{bkRuleList=null; const C=bkCtx(), x=bkRules().find(r=>r.id===id); return x?x.fn(C):null}, tp=st('topup'), rOk=!!tp&&/no room for a 10–15% cushion/.test(tp.step)&&tp.step.includes(fmt(14833));
      ${FX.carer}; const sa=st('saveage'), tc=st('topup'), cOk=!!sa&&sa.st.t==='Spending not typed'&&!/Invest about/.test(sa.step)&&!!tc&&/not typed yet/.test(tc.fig);
      ${FX.single}; tab='flow'; sub.flow='sum'; render(); document.querySelectorAll('#main details').forEach(d=>d.open=true); const sm=document.querySelector('#main').innerText, sOk=sm.includes('none of the '+fmt(68000)+' from take-home pay is paid for')&&/that goes out each month, against the/.test(sm);
      state=sample(); tab='flow'; sub.flow='years'; render(); document.querySelectorAll('#toasts .toast').forEach(x=>x.remove()); toast('Made-up undo',()=>{}); const t0=!!document.querySelector('#toasts .toast[data-kind="undo"]');
      await new Promise(r=>setTimeout(r,200)); sub.flow='sum'; render(); const gone=!document.querySelector('#toasts .toast[data-kind="undo"]');
      const nm=e2fW0('Sri Venkata Satya Suryanarayana Murthy')==='Venkata'&&agFirst('Sri Venkata Satya Suryanarayana Murthy')==='Venkata';
      tab='dash'; render(); return JSON.stringify({ok:rOk&&cOk&&sOk&&t0&&gone&&nm,why:['retired top-up '+rOk,'carer '+cOk,'single '+sOk,'toast '+t0+'/'+gone,'names '+nm].join(', ')})`);
  }
  /* ---- p4-e2e-flow end ---- */
  /* ---- p4-e2e-plan: round-5 end-to-end fixes in Goals & retirement (Your plan, Retirement, Taking money out, Stress tests, Plans,
     Work optional, If an earner cannot work). Made-up families: desktop/fixtures/agree-madeup.js ---- */
  { const FX = require('./fixtures/agree-madeup.js');
    const TXT = `const T=(t,s)=>{kpOpen=false;editing=null;tab=t;if(s)sub[t]=s;render();return document.getElementById('main').innerText.replace(/[\\u00a0\\u202f]/g,' ')};`;
    await check('p4-e2e-plan: drBuckets: bucket 1 is 3 years of what the floor does not pay (at least 6 months); bucket 2 holds SCSS plus years 4 to 10, never the safe money beyond (big family: no ₹40 Cr bucket 2)', `${TXT}${S}
      const out=[]; let ok=true;
      for(const f of ['sample','retired','big','single']){ ({sample:()=>{${FX.sample};},retired:()=>{${FX.retired};},big:()=>{${FX.big};},single:()=>{${FX.single};}})[f]();
        const B=drBuckets(), i=state.levers.inflation/100, gap=t=>Math.max(0,B.spend-12*B.floor/Math.pow(1+i,t)), g3=[0,1,2].reduce((s,t)=>s+gap(t),0), g7=[3,4,5,6,7,8,9].reduce((s,t)=>s+gap(t),0), sc=B.scss.reduce((s,x)=>s+x.amt,0);
        const o=Math.abs(B.b1-Math.max(g3,B.spend/2))<1&&B.b2<=sc+g7+1&&B.b2<=B.M0&&Math.abs(B.b1+B.b2+B.b3+B.outside-B.M0)<1&&Math.abs(B.b3-B.b3eq-B.b3safe)<1&&B.in10>0&&B.in10<B.floor*12/B.spend+1e-9;
        ok=ok&&o; out.push(f+(o?'':' ✗')+' '+fmt(B.b1)+' / '+fmt(B.b2)+' / '+fmt(B.b3))}
      return JSON.stringify({ok,why:out.join(' · ')})`);
    await check('p4-e2e-plan: a retired couple: no take-home pay asked (health check, accident cover, Your plan), the Retirement step says how long the money lasts, Work optional says work has stopped', `${TXT}${S} ${FX.retired};
      const H=healthChecks(), ret=H.find(c=>c.key==='ret'), acc=H.find(c=>c.key==='acc'), t=T('needs','plan'), f=T('needs','fire');
      const ok=!!ret&&/no pay coming in/.test(ret.fix||'')&&/how long the money lasts/.test(ret.fix||'')&&(!acc||/no one (in your family )?(earns|works) now|once work has stopped/i.test([acc.min,acc.now,acc.fix].join(' ')))&&!/take-home pay/i.test(t)&&/Work has already stopped/.test(f)&&!/You could keep working/.test(f)&&!/not easy to sell/.test(f);
      return JSON.stringify({ok,why:(ret&&ret.fix||'').slice(0,90)})`);
    await check('p4-e2e-plan: the emergency step on Stress tests is Your plan’s own step (same amount a month and months); the medical advice adds up to the aim', `${TXT}${S}
      const C=mbCells().find(c=>c.k==='ef'), X=scStress().tests.find(t=>t.k==='salary'), st=(X&&X.step||'').replace(/[\\u00a0\\u202f]/g,' '), m=(C.act||'').replace(/[\\u00a0\\u202f]/g,' ').match(/(₹[\\d,]+) a month[^]*?for (\\d+) months/);
      const ok=!!m&&st.includes(m[1]+' a month')&&st.includes(m[2]+' months');
      ${FX.retired}; const md=medNeed(), P=protection(), hm=healthChecks().find(c=>c.key==='med'), fix=(hm&&hm.fix||'').replace(/[\\u00a0\\u202f]/g,' '), short=md.fam-(P.healthFam||0), ok2=short<=0||fix.includes(fmt(short).replace(/[\\u00a0\\u202f]/g,' '));
      return JSON.stringify({ok:ok&&ok2,why:(m?m[1]+' for '+m[2]+' months':'no ef act')+' · '+st.slice(0,80)+' · med '+fix.slice(0,70)})`);
    await check('p4-e2e-plan: Stress tests and Plans: a death leaves the dead person out of the ages; the break’s short a month × months is its total; red only when a plan falls short', `${TXT}${S}
      const [a,b]=state.members, X=scStress(), d=X.tests.find(t=>t.k==='dies'), dl=(d&&d.lines||[]).join(' ');
      const G=scFigures({gaps:[{who:b.id,from:(YEAR+1)+'-01',months:24,pay:0}]}), sh=Math.abs(G.gap.short*24-G.gap.took)<24;
      const ifYou=dl.split('If '+scNm(b))[0], noDead=!/when you are \\d+/.test(ifYou);
      const ok=sh&&noDead&&!!d;
      return JSON.stringify({ok,why:'break '+fmt(G.gap.short)+' × 24 ≈ '+fmt(G.gap.took)+'; '+ifYou.replace(/<[^>]+>/g,'').slice(0,110)})`);
    await check('p4-e2e-plan: Get help from a professional: the adviser line uses the same figure as "Given a job below"; the CA brief counts this year’s gains; potFitHTML is empty when no spending is typed', `${TXT}${S}
      const t=T('needs','plan'), given=ypLines().given, card=(document.querySelector('#hoHelp')||{}).innerText||'', ok1=card.replace(/[\\u00a0\\u202f]/g,' ').includes(fmt(given).replace(/[\\u00a0\\u202f]/g,' '));
      const ca=hoBriefText(hoBrief('ca',Object.fromEntries(hoBriefParts('ca').map(x=>[x[0],true])))), ok2=!/not worked out/i.test(ca)&&/Gains this year/i.test(ca);
      ${FX.empty}; const ok3=potFitHTML()==='';
      return JSON.stringify({ok:ok1&&ok2&&ok3,why:[ok1,ok2,ok3].join(',')+' given '+fmt(given)})`);
    await check('p4-e2e-plan: long names: first names on Stress tests, If an earner cannot work and the scope chips (big family); Retirement’s yardstick ticks use the aim’s own scale', `${TXT}${S} ${FX.big};
      const t=T('needs','stress')+lfCannotCard().replace(/<[^>]+>/g,' '), T2=T('data','assets'), chips=[...document.querySelectorAll('.scope .sh-nm')].map(e=>e.textContent).join('|');
      const long=/Satya Suryanarayana|Naga Venkata/.test(t+chips);
      ${FX.sample}; const n=needs(), Y=engYears(n), nb=x=>String(x).replace(/&nbsp;|[\\u00a0\\u202f]/g,' '), h=nb(ydHTML()), u=n.corpus/Y.aim, tk=nb(fmt(18*u)), ok2=h.includes('<b>18×</b><small>'+tk+'</small>');
      return JSON.stringify({ok:!long&&ok2,why:'chips '+chips+' · 18× = '+tk})`);
    await check('p4-e2e-plan: scStress is quick enough on a data change (one run under 1.5 s on the sample)', `${TXT}${S}
      /* the best of 3 runs, each after a data change: one slow run while the Mac is busy (or after 400 checks in one page) is not the app */
      const R=[]; for(let i=0;i<3;i++){state.holdings[0].value+=1000; const t0=performance.now(); scStress(); R.push(performance.now()-t0)} const ms=Math.min(...R, window.__scFresh||Infinity);
      return JSON.stringify({ok:ms<1500,why:'fresh page '+Math.round(window.__scFresh)+' ms; late in the run '+R.map(Math.round).join(', ')+' ms'})`);
  }
  /* ---- p4-e2e-plan end ---- */
  /* p4-e2e-invest */
  /* ---- p4-e2e-invest: the end-to-end test's Investments fixes: one short/long-term split, one goal-fit verdict, one level of
     funds, the retired couple never asked for take-home pay, and the figures each page shows for the same holding ---- */
  { const FX = require('./fixtures/agree-madeup.js');
    const BAD = `const junk=t=>/NaN|undefined|Infinity|\\[object/.test(t);`;
    await check('p4-e2e-invest: Gains, the exit worksheet and Our mix split each holding’s gain the same way (sample, big): short- and long-term from txLots, oldest units first', `
      const out=[]; for(const f of [()=>{${FX.sample}},()=>{${FX.big}}]){f(); const G=txGains(), T=mixMoveTax(), S=txStep(), off=[];
        for(const p of G.people) for(const x of p.held){const E=mrExit(x.h); if(Math.abs(E.stG-x.st)>1||Math.abs(E.ltG-x.lt)>1) off.push(x.h.name+' st '+Math.round(E.stG)+'/'+Math.round(x.st)+' lt '+Math.round(E.ltG)+'/'+Math.round(x.lt))}
        for(const fr of T.free){const it=S.people.flatMap(r=>r.items).find(i=>i.h===fr.h); if(it&&Math.abs(it.out-fr.amt)>2) off.push('free '+fr.h.name+' '+Math.round(fr.amt)+' vs step '+Math.round(it.out))}
        out.push(off)}
      return JSON.stringify({ok:out.every(o=>!o.length),why:out.map(o=>o.length?o.join('; '):'agree').join(' | ')})`);
    await check('p4-e2e-invest: the exit worksheet says how much gain is past the room and adds cess; Our mix’s tax per ₹1 L adds cess too', `${FX.sample}
      ypMode='rules'; mrEdit=false; tab='needs'; sub.needs='plan'; const h=state.holdings.find(x=>x.name==='Index fund SIPs'); state.policy=state.policy||{}; state.policy.exit={h:h.id}; render();
      document.querySelectorAll('#main details').forEach(d=>d.open=true); const t=document.getElementById('main').innerText.replace(/[\\u00a0\\u202f]/g,' '), E=mrExit(h,{}), c=1+txCessPc()/100, f=x=>fmt(x).replace(/[\\u00a0\\u202f]/g,' ');
      const ok=t.includes(f(E.ltG-E.room)+' past your')&&Math.abs(E.ltTax-(E.ltG-E.room)*E.lr/100*c)<1&&/cess of \\d+% on the tax is included/.test(t)&&!/oldest units: /.test(t);
      tab='dash'; render(); return JSON.stringify({ok,why:'past the room '+f(E.ltG-E.room)+', tax '+f(E.ltTax)})`);
    await check('p4-e2e-invest: a fund’s “Fits its goal” score follows Our mix’s fit table: the big and single families’ share fund kept for a car in 4 years scores 0, as Holdings says “Too risky”', `
      const out=[]; for(const f of [()=>{${FX.big}},()=>{${FX.single}}]){f(); const S=fhScore({inner:true}), F=mixFit(), bad=[];
        for(const r of F.rows.filter(r=>r.p.k==='goal'&&/^Too risky/.test(r.fit.t))){const x=S.funds.find(q=>q.h.id===r.h.id); if(x&&(x.c.fit.pts!==0||!/Too risky/.test(x.c.fit.t))) bad.push(r.h.name)}
        out.push({n:F.rows.filter(r=>r.p.k==='goal'&&/^Too risky/.test(r.fit.t)).length,bad})}
      return JSON.stringify({ok:out.every(o=>o.n>0&&!o.bad.length),why:out.map(o=>o.n+' risky, '+(o.bad.length?'score disagrees: '+o.bad.join(', '):'scores agree')).join(' | ')})`);
    await check('p4-e2e-invest: Fund health’s level counts only kinds it knows: the sample is at level 1 (index; one fund of unknown kind), never “hybrid, large and mid cap … in place”, and points to Our mix’s level', `${FX.sample}
      tab='data'; sub.data='funds'; render(); document.querySelectorAll('#main details').forEach(d=>d.open=true); const t=document.getElementById('main').innerText;
      const ok=/You are here: Level 1 of 5/.test(t)&&!/hybrid, large and mid cap funds are in place/i.test(t)&&/of a kind Roots does not know yet/.test(t)&&/Our mix works to level \\d/.test(t)&&mfKind(state.holdings.find(h=>h.name==='Index fund SIPs')).sub==='Index'&&mfFee(state.holdings.find(h=>h.name==='Index fund SIPs'))[0]===.2;
      tab='dash'; render(); return JSON.stringify({ok,why:(t.match(/You are here[^\\n]*/)||['no level'])[0]})`);
    await check('p4-e2e-invest: emergency money short of its aim is “Short” on Our mix, not “Inside”; the glide fold’s status is the retirement pot’s band status (big)', `${FX.sample}
      const B=mixBands(), ef=B.pots.find(x=>x.k==='ef'), sh=ef.p.need>ef.p.have; ${FX.big}; tab='data'; sub.data='mix'; render();
      const r=mixBands().pots.find(x=>x.k==='ret'), d=[...document.querySelectorAll('#main details.fold')].find(x=>/Retirement money as you get older/.test(x.querySelector('summary').innerText)), st=d&&d.querySelector('summary .fst');
      const ok=sh&&ef.st.t==='Short'&&!!st&&st.textContent.trim()===r.st.t; tab='dash'; render();
      return JSON.stringify({ok,why:'emergency '+ef.st.t+', glide '+(st&&st.textContent.trim())+' vs band '+r.st.t})`);
    await check('p4-e2e-invest: Holdings adds up on one set: the journey’s growth is the gain on the top line (jewellery left out), Family stage leaves jewellery out, and jewellery’s gain is “not counted”', `${BAD}${FX.sample}
      tab='data'; sub.data='assets'; scope=''; mKind=''; render(); document.querySelectorAll('#main details').forEach(d=>d.open=true); const t=document.getElementById('main').innerText.replace(/[\\u00a0\\u202f]/g,' '), A=agInv(''), f=x=>fmt(x).replace(/[\\u00a0\\u202f]/g,' ');
      const jr=(t.match(/Of the (₹[\\d.,]+ ?[LCr]*) these are worth, (₹[\\d.,]+ ?[LCr]*) is growth/)||[]);
      tab='sugg'; sub.sugg='mix'; render(); const st=(document.getElementById('main').innerText.match(/Not counting property[^,]*, your family owns ₹[\\d.,]+ ?[LCr]*/)||[''])[0];
      const ok=jr[2]===f(A.gain)&&jr[1]===f(A.worth)&&/not counted/.test(t)&&!junk(t); tab='dash'; render();
      return JSON.stringify({ok,why:'journey '+jr.slice(1).join(' / ')+' · top '+f(A.worth)+' / '+f(A.gain)+' · '+st})`);
    await check('p4-e2e-invest: an aggressive hybrid fund is taxed as equity in Gains; a retired couple is not told to start a SIP or to move a lump sum into funds', `${FX.sample}
      state.holdings.push({id:'hyb1',owner:state.members[0].id,cls:'hybmf',name:'Aggressive hybrid fund',fundKind:'Aggressive Hybrid',value:4e5,invested:3e5,since:'2020-01-01',monthly:0,asOf:Date.now()});
      const g=txGains().people.some(p=>p.held.some(x=>x.h.id==='hyb1')); ${FX.retired}; tab='data'; sub.data='funds'; render(); document.querySelectorAll('#main details').forEach(d=>d.open=true); const t=document.getElementById('main').innerText;
      tab='data'; sub.data='assets'; render(); document.querySelectorAll('#main details').forEach(d=>d.open=true); const t2=document.getElementById('main').innerText;
      const ok=g&&osRetired()&&!/Set up a monthly SIP/.test(t)&&!/a month into your funds for 9 months/.test(t2)&&!/No monthly investing is entered yet/.test(t+t2); tab='dash'; render();
      return JSON.stringify({ok,why:'hybrid in gains '+g+', retired '+osRetired()})`);
    await check('p4-e2e-invest: guided setup asks a retired couple for no take-home pay (each one shows as Retired) and says what comes in now; a working family is still asked', `${FX.retired}
      state.sample=false; state.onboard=null; obOpen('pay'); const t=document.body.innerText, sel=[...document.querySelectorAll('select.ob-job')].map(s=>s.value);
      ${FX.sample} state.sample=false; state.onboard=null; obOpen('pay'); const t2=document.body.innerText; state.onboard=null; state=sample(); tab='dash'; render();
      const ok=!/take-home pay/i.test(t)&&/retired/i.test(t)&&sel.length===2&&sel.every(v=>v==='retired')&&/take-home pay/.test(t2);
      return JSON.stringify({ok,why:'retired selects '+sel.join(',')})`);
    await check('p4-e2e-invest: first names, never an honorific: the big family’s tax step names Venkata; the fund level, the jewellery row and the empty Gains copy read right', `${FX.big}
      const R=txReviewStep(), a=R?R.t:''; ${FX.empty}; tab='data'; sub.data='gains'; render(); const e=document.getElementById('main').innerText;
      ypMode='rules'; tab='needs'; sub.needs='plan'; render(); const pdf=!!document.querySelector('#main [data-act=mrPrint]'); tab='dash'; render();
      const ok=/Venkata/.test(a)&&!/\\bSri\\b/.test(a)&&!/for each of you/.test(e)&&!pdf;
      return JSON.stringify({ok,why:a.slice(0,80)+' · pdf button '+pdf})`);
    await check('p4-e2e-invest: the holding form refuses a start date in the future and a minus amount with their own words; Cancel on a typed new investment offers Undo', `${FX.sample}
      tab='data'; sub.data='assets'; const h=state.holdings.find(x=>x.name==='Index fund SIPs'); editing={list:'holdings',id:h.id}; render(); const was=h.since;
      const set=(sel,v)=>{const e=document.querySelector(sel); e.value=v; e.dispatchEvent(new Event('change',{bubbles:true}))};
      set('[data-bind$=":since"]','2031-01-01'); const fu=fErr['holdings:'+h.id+':since'], kept=h.since===was; set('[data-bind$=":value"]','-500'); const ng=fErr['holdings:'+h.id+':value'];
      fErr={}; editing=null; render(); document.querySelector('[data-add=holdings],[data-act=ownAdd]')?.click(); let ok2=false;
      if(!editing){draft={list:'holdings',x:fmNew('holdings',''),t:new Set()}; editing={list:'holdings',id:draft.x.id}; render()}
      draft.x.name='Test fund'; draft.dirty=true; fmClose(false); const tb=[...document.querySelectorAll('#toasts .toast')].find(x=>/Closed without adding/.test(x.innerText)); ok2=!!(tb&&tb.querySelector('.lnk'));
      if(tb) tb.querySelector('.lnk').click(); const back=!!(editing&&draft&&draft.x.name==='Test fund'); draft=null; editing=null; render();
      const ok=fu&&/future/.test(fu.msg)&&kept&&ng&&/below zero/.test(ng.msg)&&ok2&&back;
      return JSON.stringify({ok,why:'future '+!!fu+', minus '+!!ng+', undo '+ok2+', back '+back})`);
    await check('p4-e2e-invest: the same bank statement as a PDF and a CSV is counted once', `${FX.empty}
      inx={files:[],ans:{}}; const L=[{t:Date.parse('2026-11-01'),amt:12000,bal:3e5,nar:'UPI'},{t:Date.parse('2026-11-30'),amt:1000,bal:3e5,nar:'x'}], d=()=>({kind:'bank',acct:'4321',close:3e5,to:Date.parse('2026-11-30'),asOf:Date.parse('2026-11-30'),from:Date.parse('2026-11-01'),lines:L.map(x=>({...x})),bad:0});
      inAdd({name:'bank-madeup.pdf',how:'PDF',d:d()}); inAdd({name:'bank-madeup.csv',how:'CSV',d:d()}); const n=inx.files.length, nm=inx.files[0]&&inx.files[0].name; inx=null; render();
      return JSON.stringify({ok:n===1&&nm==='bank-madeup.csv',why:n+' file(s): '+nm})`);
  }
  /* ---- p4-e2e-invest end ---- */
  /* ---- p4-e2e-home: Home, the shell and Settings after the end-to-end test (made-up families, desktop/fixtures/agree-madeup.js) ---- */
  { const FX = require('./fixtures/agree-madeup.js');
    const TXT = `const FMT0=window.fmt; const T=(t,s)=>{kpOpen=false;editing=null;scope='';tab=t;if(s)sub[t]=s;render();return document.getElementById('main').innerText.replace(/[\\u00a0\\u202f]/g,' ')}, fmt=x=>FMT0(x).replace(/[\\u00a0\\u202f]/g,' ');`;
    await check('p4-e2e-home: first names skip an honorific (Sri, Smt, Dr …): agFirst and flFirst; the big family’s person pills say Venkata, not “Sri Venkata Satya …”', `${TXT} ${FX.big}
      const a=agFirst('Sri Venkata Satya Subrahmanyam'), b=flFirst('Smt. Lakshmi Naga'), c=agFirst('Dr Asha Ramakrishnan'), d=agFirst('Sridhar Krishnamurthy');
      const t=T('dash'), pills=[...document.querySelectorAll('#main .scope-bar button, #main .scope button, #main [data-scope]')].map(x=>x.innerText).join(' | ');
      const ok=a==='Venkata'&&b==='Lakshmi'&&c==='Asha'&&d==='Sridhar'&&/Venkata/.test(t)&&!/Sri Venkata Satya/.test(t);
      return JSON.stringify({ok,why:[a,b,c,d,pills.slice(0,120)].join(' · ')})`);
    /* p4-e2e2-home: the big fixture's history is now scaled to its own net worth (no more ₹86.4 L → ₹38.4 Cr in one month), so the
       month before is set here to ₹24 Cr to keep testing the crossing: "+₹37.5 Cr since Nov 2026" → "+₹14.4 Cr since Nov 2026" */
    await check('p4-e2e-home: the hero names the crore just passed and the next one (big family, last month ₹24 Cr: +₹14.4 Cr since Nov 2026, past ₹25 Cr; reach ₹50 Cr in 2 yr 10 mo)', `${TXT} ${FX.big}
      if(state.history.length) state.history.at(-1).net=24*CR;
      const h=state.history, prev=h.length?h.at(-1).net:0, now=totals().net, x=e2hCrossed(prev,now), t=T('dash');
      const ok=x===25*CR&&/past ₹25 Cr/.test(t)&&/reach ₹50 Cr in 2 yr 10 mo/.test(t)&&!/You crossed ₹38 Cr/.test(t);
      return JSON.stringify({ok,why:'crossed '+fmt(x)+' · '+((t.match(/since [^.]*\\./)||[''])[0])})`);
    await check('p4-e2e-home: a family that has typed nothing: no red crosses in the money box, a Next crore tile that asks for what you own, and buttons to add', `${TXT} ${FX.empty}
      const C=mbCells(), t=T('dash');
      const ok=C.every(c=>c.st!=='none'&&c.st!=='low')&&/add what you own to see this/.test(t)&&/Add what you own/.test(t)&&!/₹0 since/.test(t)&&e2hAny()===false;
      return JSON.stringify({ok,why:C.map(c=>c.st).join(',')})`);
    await check('p4-e2e-home: a retired couple: the Work optional tile says when work stopped; the chart has no dip for retiring in month 1; Why it moved has no “You put in +₹0”', `${TXT} ${FX.retired}
      const t=T('dash'), y=e2hStopYear();
      const ok=/Work stopped/.test(t)&&y>0&&y<=YEAR&&t.includes(String(y))&&!/You put in\\s*\\+?₹0/.test(t)&&!/Why the line dips[\\s\\S]{0,80}retire/i.test(t);
      return JSON.stringify({ok,why:'stopped '+y})`);
    await check('p4-e2e-home: a single earner who spends more than comes in: Home says the pace assumes investing that the month does not cover', `${TXT} ${FX.single}
      const t=T('dash'), F=agFree();
      const ok=e2hShort()&&F.idle<0&&t.includes(fmt(-F.idle)+' a month more than comes in');
      return JSON.stringify({ok,why:'idle '+F.idle})`);
    await check('p4-e2e-home: net worth history shows this month as it stands now (sample: saved months + 1), and the fold counts the same months', `${TXT}
      state=sample(); const n=e2hHistN(), h=state.history.length, t=T('dash');
      const ok=n===h+1&&t.includes(n+' months');
      return JSON.stringify({ok,why:n+' of '+h+' saved'})`);
    await check('p4-e2e-home: ⌘K finds money box steps and kinds to add (“emergency” → Check-up · Emergency fund; “pf” → Add PF and Add PPF); a new setup opens on the step asked for', `${TXT}
      state=sample(); const a=palAll('emergency').map(r=>r.l), b=palAll('pf').map(r=>r.l);
      const ob=obNew();
      const ok=a.some(l=>/^Check-up · Emergency/.test(l))&&b.filter(l=>/^Add P/.test(l)).length>=2&&b.indexOf('Add PF')<b.indexOf('Add PPF')&&ob.v6===1;
      return JSON.stringify({ok,why:a.slice(0,3).join(' / ')+' · '+b.slice(0,4).join(' / ')})`);
    await check('p4-e2e-home: rules sources name no publisher; the yardsticks run Top 30, Top 50, Top 100; lock and setup say passphrase', `${TXT}
      state=sample(); const src=RULES.map(R=>e2hSrc(R)).join(' | '), yard=Object.keys(RL_YARD).slice(0,3).join(','), lock=String(vLock).match(/word='(\\w+)'/);
      const ok=!/Taxmann|ClearTax|Economic Times|Livemint|Moneycontrol|Business Standard/i.test(src)&&yard==='yard.top30,yard.top50,yard.top100'&&lock&&lock[1]==='passphrase'&&!/passcode/i.test(document.documentElement.innerHTML);
      return JSON.stringify({ok,why:yard+' · '+(lock&&lock[1])})`);
    await check('p4-e2e-home (round 2): a retired couple who spend more than comes in: the hero says it comes from savings and the Next crore tile does not say “keep investing”', `${TXT} ${FX.retired}
      const t=T('dash'), F=agFree();
      const ok=F.retired&&F.idle<0&&t.includes(fmt(-F.idle)+' more than comes in')&&/comes from savings/.test(t)&&!/At this pace/.test(t)&&!/if you keep investing like now/.test(t);
      return JSON.stringify({ok,why:'idle '+F.idle})`);
    await check('p4-e2e-home (round 2): a family that has typed nothing: no Insurance fold, no Did you know, no “not said yet”, no Check-up count, no “on track overall” chip', `${TXT} ${FX.empty}
      const t=T('dash'), chips=(typeof askSugg==='function'?askSugg():[]).join(' | ');
      const ok=!/Insurance\\s/.test(t.replace(/^[\\s\\S]*?Your money box/,''))&&!/Did you know/.test(t)&&!/not said yet/.test(t)&&shTodo()===0&&!/on track overall/i.test(chips);
      return JSON.stringify({ok,why:'todo '+shTodo()+' · '+chips})`);
    await check('p4-e2e-home (round 2): a fall since last month is not followed by “at this pace” (carer); the scoped hero uses the first name (big: Venkata)', `${TXT} ${FX.carer}
      const t=T('dash'); const a=!/At this pace/.test(t)&&/Even so, at the plan’s returns/.test(t);
      ${FX.big}; scope=state.members[0].id; render(); const h=document.getElementById('main').innerText; scope='';
      const ok=a&&/Venkata's net worth/.test(h)&&!/Sri Venkata Satya/.test(h);
      return JSON.stringify({ok,why:a+' · '+(h.match(/\\S+'s net worth/)||[''])[0]})`);
    await check('p4-e2e-home (round 2): no cloud or broker brand in the page (backup step, Statements); the rule form names no publisher; the setup progress names Keep it safe', `${TXT}
      state=sample(); const R=RULES.find(r=>r.source), ph=e2hSrc(R), html=document.documentElement.innerHTML;
      state.sample=false; state.onboard=null; obOpen('family'); const pg=((document.querySelector('.j2-progl')||{}).innerText||'').replace(/\\s+/g,' ');
      try{state.onboard.open=false}catch(e){} state=sample(); render();
      const ok=!/iCloud|Google Drive|Dropbox|OneDrive|Groww, Zerodha/.test(html)&&!/Taxmann|Business Today/i.test(ph)&&String(rlForm).includes("'Now: '+e2hSrc(R)")&&/Your plan · Keep it safe/.test(pg);
      return JSON.stringify({ok,why:ph+' · '+pg})`);
  }
  /* ---- p4-e2e-home end ---- */
  /* ---- p4-e2e-family: the Family file, the pack, the copies, the phone page and Learn agree (made-up families: desktop/fixtures/agree-madeup.js) ---- */
  { const FX = require('./fixtures/agree-madeup.js'), FAM = Object.keys(FX);
    const TX = `const FMT0=window.fmt, fmtS=x=>FMT0(x).replace(/[\\u00a0\\u202f]/g,' '), tx=h=>{const d=document.createElement('div'); d.innerHTML=typeof h==='string'?h:(h&&(h.html||h.body))||''; return (d.textContent||'').replace(/[\\u00a0\\u202f]/g,' ').replace(/\\s+/g,' ')};
      const ALL={${FAM.map(k => `${k}:()=>{${FX[k]}}`).join(',')}}; const TK={about:1,flow:1,inv:1,loans:1,ins:1,plan:1,file:1,net:1,next:1,miss:1,goals:1,fall:1,steps:1};`;
    await check('p4-e2e-family: retired couple’s full copy: no take-home words, and the ₹14,833 a month that comes from savings is shown (not clamped to ₹0)', `${TX}
      ALL.retired(); const t=tx(hoFull({ticks:TK})), m=fmtS(14833);
      const ok=t.includes('Comes from savings each month')&&t.includes(m)&&!/take-home/i.test(t)&&t.includes('Pension and other income')&&!/Free after all of these ₹0/.test(t);
      return JSON.stringify({ok,why:(t.match(/Comes from savings each month[^A-Z]*/)||['no savings row'])[0].slice(0,60)})`);
    await check('p4-e2e-family: one set of grown-ups for wills: the Wills tab, the pack (part 6 and its gaps), the refresh dialog, the full copy and the Family file callout (six families)', `${TX}
      const bad=[], out=[];
      for(const f of Object.keys(ALL)){ ALL[f](); const A=ffAdults(), S=fuWillState(), not=A.filter(m=>ffWill(m).st!=='yes');
        if(S.A.length!==A.length) bad.push(f+': Wills tab');
        const pk=tx(hoPackPages(true)), fl=tx(hoFull({ticks:TK})), rf=tx(hoRefreshBody()), cw=p3fWillWords();
        const nP=(pk.match(/no will noted/g)||[]).length, nF=(fl.match(/no will noted/g)||[]).length;
        if(A.length&&nP!==not.length) bad.push(f+': pack '+nP+'/'+not.length); if(A.length&&nF!==not.length) bad.push(f+': full copy '+nF+'/'+not.length);
        if(not.length&&!not.every(m=>rf.includes(ckYou(m.name)?'you':m.name))) bad.push(f+': refresh');
        if(A.length&&!cw.includes(' of '+A.length+' grown-up')) bad.push(f+': callout '+cw);
        const k=(S.K.length-S.named.length)+S.bad+S.warn+S.nomMiss.length; if(k&&!cw.includes(k+' more thing')) bad.push(f+': callout count '+cw);
        if(/\\b(a|the|no|your|their|each) Wills?\\b/.test(pk+' '+fl)) bad.push(f+': "Will" capitalised');
        out.push(f+' '+A.length+'/'+not.length)}
      return JSON.stringify({ok:!bad.length,why:(bad.length?bad.join(' | ')+' · ':'')+out.join(', ')})`);
    await check('p4-e2e-family: gold and property get a “where it is kept / where the papers are” gap in the pack; the gaps total counts them; no “For a locker” after “Ask for”', `${TX}
      ALL.sample(); const R=hoRows(), P=hoPack(), g=R.filter(r=>r.gaps.includes('where it is kept')), p=R.filter(r=>r.gaps.includes('where the papers are'));
      const sum=R.reduce((s,r)=>s+r.gaps.length,0)+(P.cs.length?0:1)+ffAdults().filter(m=>ffWill(m).st!=='yes').length+e3fGuardMiss().length, pk=tx(hoPackPages(true)); /* p4-e2e3-family: a child with no guardian is a gap too (the pack prints it in orange): sample 23 → 24 gaps */
      const ok=g.length>=2&&p.length>=1&&P.gaps===sum&&!/Ask for For /.test(pk)&&!/term plan and term plan/.test(pk);
      return JSON.stringify({ok,why:g.length+' gold, '+p.length+' property gaps; '+P.gaps+' gaps in all'})`);
    await check('p4-e2e-family: Learn links open the note: mbLearnTopic() and ranked search (“will” never finds “willing” first; “term plan” finds the term-plan note first)', `
      const T=kbTopics(), has=id=>T.some(t=>t.id===id), m={'will':'will-and-nomination','term insurance':'life-insurance-term','emergency fund':'emergency-fund','three accounts':'cash-flow-accounts'};
      const miss=Object.entries(m).filter(([q,id])=>has(id)&&mbLearnTopic(q)!==id).map(([q])=>q);
      const W=p4fSearch('will'), tp=p4fSearch('term plan'), willing=W.length&&/willing/i.test(W[0].t.title)&&!/\\bwills?\\b/i.test(W[0].t.title);
      const ok=!miss.length&&W.length>0&&!willing&&tp.length>0&&tp[0].t.id==='life-insurance-term'&&p4fSearch('zzqx').length===0;
      return JSON.stringify({ok,why:(miss.length?'wrong: '+miss.join(', ')+' · ':'')+'will → '+(W[0]?W[0].t.title:'none')+' · term plan → '+(tp[0]?tp[0].t.id:'none')})`);
    await check('p4-e2e-family: Learn’s money-box cells use Check-up’s status words (six families)', `${TX}
      const bad=[]; for(const f of Object.keys(ALL)){ ALL[f](); const C=mbCells();
        for(const [n,k] of [[1,'cf'],[2,'ef'],[3,'med'],[4,'life'],[6,'ret'],[9,'will']]){const c=C.find(x=>x.k===k); if(!c) continue; const s=lnStatus(n), w=hoPlain(c.word||MB_WORD[c.st]||'');
          if(s.w!==w) bad.push(f+' '+k+': '+s.w+' ≠ '+w)}}
      return JSON.stringify({ok:!bad.length,why:bad.slice(0,4).join(' | ')||'all six agree'})`);
    await check('p4-e2e-family: long names are first names in the Wills headline and the pack’s first steps name each kind of life cover once (big family)', `${TX}
      ALL.big(); const S=fuWillState(), long=S.A.find(m=>String(m.name).length>14), sh=long?p4fShort(long):'', P=hoPack(), st=P.steps[2]||'';
      const ok=!!long&&sh.length<String(long.name).length&&!/^(Sri|Smt|Dr)$/i.test(sh)&&!/(\\b[a-z ]+\\b) and \\1/.test(st);
      return JSON.stringify({ok,why:(long?long.name.length+' letters → '+sh:'no long name')+' · '+st.slice(0,70)})`);
    await check('p4-e2e-family: phone page: an empty family’s fall card says nothing changes, not “₹0 less”; one person is not asked to “both agree”', `${TX}
      ALL.sample(); const t=tx(hoPhone({ticks:TK})), PP=potPlan().filter(p=>p.g), yrs=[...t.matchAll(/, (20\\d\\d)/g)].map(x=>+x[1]);
      ALL.empty(); const e=tx(hoPhone({ticks:TK}));
      const one=hoAdults().length===1, ok=!/₹0 less/.test(e)&&/(Nothing is|nothing) in shares yet/.test(e)&&(!one||!/both agree/.test(e))&&/Before we take money out|Part 4 of our rules: before/.test(t);
      return JSON.stringify({ok,why:'sample years '+yrs.slice(0,4).join(', ')+' · empty: '+(e.match(/IF SHARES FALL[^.]*\\.|We have nothing[^.]*\\./i)||['?'])[0]})`);
    await check('p4-e2e-family: six families: the pack, the full copy, the phone page and the refresh dialog have no NaN, undefined, “In the name of You”, “Old LIC” or a named insurer in the missed list', `${TX}
      const bad=[]; for(const f of Object.keys(ALL)){ ALL[f](); let t='';
        try{t=tx(hoPackPages(true))+tx(hoFull({ticks:TK}))+tx(hoPhone({ticks:TK}))+tx(hoRefreshBody())}catch(e){bad.push(f+' threw '+e.message); continue}
        if(/NaN|undefined|\\[object/.test(t)) bad.push(f+': junk'); if(/In the name of You|Old LIC|Ask for For/.test(t)) bad.push(f+': words')}
      const miss=JSON.stringify(typeof MISSED!=='undefined'?MISSED:''); if(/LIC/.test(miss)) bad.push('MISSED names an insurer');
      return JSON.stringify({ok:!bad.length,why:bad.join(' | ')||'clean'})`);
    await check('p4-e2e-family round 2: the books card, Check-up step 11 and the Wills tab name the same grown-ups and the same nominee counts (six families)', `${TX}
      const bad=[]; for(const f of Object.keys(ALL)){ ALL[f](); const A=ffAdults(), S=fuWillState(); if(!A.length) continue;
        let B=[]; try{bkMemo=null}catch(e){} try{B=bkAll()}catch(e){bad.push(f+' bkAll threw')} const w=B.find(x=>x.id==='will'), n=B.find(x=>x.id==='nominees');
        const nm=A.map(fuNm), cl=mbCells().find(c=>c.k==='will');
        if(w&&S.not.length===A.length&&!nm.every(x=>tx(w.fig||'').includes(x))) bad.push(f+': books will '+tx(w.fig||''));
        if(n&&S.H.length&&!tx(n.fig||'').startsWith((S.H.length-S.nomMiss.length)+' of '+S.H.length+' accounts')) bad.push(f+': books nominees '+tx(n.fig||''));
        if(cl&&S.not.length===A.length&&A.length>1&&!nm.every(x=>tx(cl.line).includes(x))) bad.push(f+': step 11 '+cl.line);
        if(cl&&/\\bWill\\b/.test(cl.line.replace(/^Will noted/,''))) bad.push(f+': "Will" capitalised in step 11')}
      return JSON.stringify({ok:!bad.length,why:bad.slice(0,4).join(' | ')||'all agree'})`);
    await check('p4-e2e-family round 2: Learn search puts notes with the words together first; "will" means the paper; a link opens only its own note', `
      const tp=p4fSearch('term plan').slice(0,3).map(x=>x.t.title), ef=p4fSearch('emergency fund')[0], W=p4fSearch('will').slice(0,3).map(x=>x.t.title);
      lnOpenTopic('gold'); lnOpenTopic('emergency-fund'); const open=[...document.querySelectorAll('#lnList details.ln-tp[open]')].map(d=>d.dataset.id);
      const ok=!tp.some(t=>/goals will change|long term/i.test(t))&&ef&&ef.t.id==='emergency-fund'&&W.every(t=>/\\bwills?\\b/i.test(t)&&!/will (change|retire)/i.test(t))&&open.length===1&&open[0]==='emergency-fund';
      tab='dash'; render(); return JSON.stringify({ok,why:'term plan → '+tp.join(' / ')+' · will → '+W.join(' / ')+' · open '+open.join(',')})`);
    await check('p4-e2e-family round 2: phone page: empty cards say so, a one-person family gets no "we", a retired couple sees what comes from savings; who-to-call tells two same-named policies apart', `${TX}
      ALL.empty(); const e=tx(hoPhone({ticks:{...TK,items:1,lines:1,first:1}})); ALL.retired(); const r=tx(hoPhone({ticks:TK})); ALL.carer(); const c=hoPack().calls.map(tx);
      const lb=c.map(x=>x.split(':')[0]), dup=lb.filter((x,i)=>lb.indexOf(x)!==i);
      const ok=/No investments or accounts added yet/.test(e)&&/No loans or insurance added yet/.test(e)&&!/\\b(we|our|Our)\\b/.test(e)&&/If you pass away/i.test(e)&&/Comes from savings each month/.test(r)&&!dup.length;
      return JSON.stringify({ok,why:(dup.length?'same label: '+dup.join(', ')+' · ':'')+(e.match(/\\b(we|our|Our)\\b.{0,30}/)||['no we'])[0]})`);
  }
  /* ---- p4-e2e-family end ---- */
  /* ---- p4-e2e-forms: the forms' owners on the sample, an empty and a retired family ---- */
  await check('p4-e2e-forms: forms (You are, no pay asked of a retired person, a card loan starts at its own rate, 24 different recovery words, Child 1 and Child 2, Undo after an edit)', `
    state=sample(); tab='data'; sub.data='assets'; render(); const me=state.members.find(m=>m.rel==='self'), r=numCheck('members',me,'retire','20'), you=/^You are \\d+ now/.test(r.msg||'');
    const ret=hydrate(JSON.parse(JSON.stringify(sample()))); ret.members=ret.members.slice(0,2); for(const m of ret.members){m.income=0; m.birth=YEAR-67; m.retire=60} state=ret;
    const noPay=!formFields('members',state.members[0]).some(f=>f[0]==='income');
    state=sample(); draft={list:'loans',x:fmNew('loans',state.members[0].id),t:new Set()}; draft.x.type='card'; editing={list:'loans',id:draft.x.id}; formFields('loans',draft.x); const card=draft.x.rate===36; draft=null; editing=null;
    let words=true; for(let i=0;i<100;i++){const w=recWords(); if(w.length!==24||new Set(w).size!==24) words=false}
    state=defaults(); state.sample=false; state.members=[{...fmNew('members'),name:'',rel:'self',birth:YEAR-35},{...fmNew('members'),name:'',rel:'child',birth:YEAR-8},{...fmNew('members'),name:'',rel:'child',birth:YEAR-4}];
    const kids=state.members.filter(m=>m.rel==='child').map(obNm).join(','), nth=kids==='Child 1,Child 2';
    state=sample(); tab='data'; sub.data='assets'; render(); const h=state.holdings.find(x=>x.cls==='eqmf'), v0=h.value; editing={list:'holdings',id:h.id}; render(); h.value=v0+1e5; sheetDirty=true; fmDone();
    const t=document.querySelector('#toasts .toast[data-kind="undo"]'); if(t) t.querySelector('.lnk').click(); const undone=!!t&&state.holdings.find(x=>x.id===h.id).value===v0;
    const ok=you&&noPay&&card&&words&&nth&&undone;
    return JSON.stringify({ok,why:ok?'':JSON.stringify({you:r.msg,noPay,card,words,kids,undone})});`);
  /* ---- p4-e2e-forms end ---- */
  /* ---- p4-docs: every block marker is documented; the comparison page stays local and names no bank ---- */
  { const rd = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
    const src = rd('www/index.html'), lld = rd('docs/LLD.md'), agents = rd('AGENTS.md');
    const marks = [...new Set([...src.matchAll(/\/\*[ =-]*(p[34]-[a-z0-9]+(?:-[a-z0-9]+)*)/g)].map(m => m[1]))];
    const named = (doc, m) => new RegExp('`' + m + '[`,\\s<]').test(doc) || doc.includes('`' + m + '`');
    const noLld = marks.filter(m => !named(lld, m)), noAgents = marks.filter(m => !named(agents, m));
    n++; let ok = marks.length >= 30 && !noLld.length && !noAgents.length; if (!ok) fails++;
    console.log(`${ok ? 'PASS' : 'FAIL'} p4-docs: all ${marks.length} block markers are in docs/LLD.md §19 and AGENTS.md` +
      (noLld.length ? ' · missing from LLD: ' + noLld.join(' ') : '') + (noAgents.length ? ' · missing from AGENTS: ' + noAgents.join(' ') : ''));
    const page = rd('site/compare.html'), css = rd('site/site.css');
    const remote = [...(page + css).matchAll(/(?:src\s*=\s*["']?\s*(?:https?:)?\/\/|<link[^>]+href\s*=\s*["']?\s*(?:https?:)?\/\/|url\(\s*["']?\s*(?:https?:)?\/\/|@import)[^\s"')>]*/gi)].map(m => m[0]);
    /* banks, neobanks and broker-banks from the research table's rows (and the bank-run funds and insurer), in text and links,
       on the page and in both other files it is made with */
    const bankRe = /\b(?:SoFi|HDFC|ICICI|SBI|YONO|Kotak|Axis Bank|Vanguard|Fidelity|Schwab|Revolut|Monzo|Trade Republic|Scalable Capital|Fi Money|Jupiter|Acorns)\b|\bLIC\b|hdfc|icici|sbi-|sofi\.|revolut\.|monzo\.|acorns\.|traderepublic|scalable\.capital|fi\.money|jupiter\.money/gi;
    const banks = ['site/compare.html', 'docs/COMPARISON.md', 'site/compare-table.csv'].flatMap(f => [...rd(f).matchAll(bankRe)].map(m => f.split('/').pop() + ':' + m[0]));
    const nav = ['index', 'guide', 'install', 'privacy'].filter(p => !rd(`site/${p}.html`).includes('href="compare.html"'));
    n++; ok = !remote.length && !banks.length && !nav.length && /As of <b>\d{1,2} \w+ 20\d\d<\/b>/.test(page) && (page.match(/class="cmp-card /g) || []).length === 15 && (page.match(/class="cmp-det"/g) || []).length === 15;
    if (!ok) fails++;
    console.log(`${ok ? 'PASS' : 'FAIL'} p4-docs: compare.html is dated, has 15 area cards and 15 folded tables, loads nothing remote, names no bank (page, COMPARISON.md, CSV), and every page links to it` +
      (remote.length ? ' · remote: ' + remote.join(' ') : '') + (banks.length ? ' · names: ' + banks.join(' ') : '') + (nav.length ? ' · no link on: ' + nav.join(' ') : ''));
  }
  /* ---- p4-docs end ---- */

  console.log(`${n - fails} of ${n} passed`);
  console.log('errors', JSON.stringify(errors));
  app.exit(fails || errors.length ? 1 : 0);
});
