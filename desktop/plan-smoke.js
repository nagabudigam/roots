/* Checks the plan's shared figures (build plan 3, Wave 0 and later waves) on the sample family, with throwaway data.
   Prints PASS/FAIL per check and exits 1 on any failure. Run: npm run plan-smoke */
const { app, BrowserWindow } = require('electron');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'roots-plan-'));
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
    const want={proj:260792401.6866284,corpus:117362303.15497154,mo:51840.29566380791,nom:350490726.7737703,mc:0.9633333333333334};
    const got={proj:n.proj,corpus:n.corpus,mo,nom,mc}, off=Object.keys(want).filter(k=>Math.abs(got[k]-want[k])>1e-6*Math.max(1,want[k]));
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
    const row=[...document.querySelectorAll('.mx7-r')].find(r=>/Retirement and long-term money/.test(r.textContent)), pc=row?[...row.querySelectorAll('.mx7-pc')].map(c=>parseInt(c.textContent)):[];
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
  await check('review, first time: today’s snapshot (₹90 L, 4 of 11, 65% vs 66%, ₹26.6 Cr by 2053) and a to-do list in money-box order', `${S} state.review={on:false}; tab='sugg'; sub.sugg='review'; render();
    const t=document.querySelector('.j6').innerText.replace(/\\s/g,' '), L=j6NewList(null,j6View(j6Live())).map(x=>x.k).join(',');
    const ok=/Your first review/.test(t)&&/nothing to compare/.test(t)&&t.includes('4 of 11')&&t.includes('65%')&&t.includes('about 66% suits')&&t.includes('₹26.6 Cr')&&t.includes('likely by 2053')&&L==='ef,med,life,will'&&!!document.querySelector('[data-cu="rvdone"]')&&!/NaN|undefined/.test(t);
    return JSON.stringify({ok,why:'list '+L})`);
  await check('review, then → now: arrows, 1 turned green, cash flow lit, last list judged from the figures, net worth split adds up', `${S}${DIW}
    const t=document.querySelector('.j6').innerText.replace(/\\s/g,' '), A=j6View(j6Last()), B=j6View(j6Live()), J=j6Judged(A,B,true), by=k=>J.find(x=>x.k===k).ans;
    const lit=[...document.querySelectorAll('.j6-turn')].map(r=>r.innerText.replace(/\\s/g,' ').split('\\n')[0]);
    const ok=/Since your Diwali review/.test(t)&&t.includes('₹87.2 L')&&t.includes('▲ ₹2.8 L')&&t.includes('1 turned green')&&lit.length===1&&/Cash flow/.test(lit[0])&&by('med')==='not'&&by('ef')==='not'&&by('own:quotes')===null
      &&document.querySelectorAll('[data-j6="set"][data-k="own:quotes"]').length===3&&/Net worth rose ₹2.8 L: .*you put in or saved, about ₹30,000 from markets and ₹60,000 less owed/.test(t)&&/From Diwali/.test(t);
    return JSON.stringify({ok,why:lit.join('|')+' · '+J.map(x=>x.k+':'+x.ans).join(', ')})`);
  await check('review: the family corrects a judgement and ticks its own step; Save pushes a snapshot, keeps the old flow and the dates', `${S}${DIW}
    const nx0=revNext().t; document.querySelector('[data-j6="set"][data-k="own:quotes"][data-v="half"]').click(); document.querySelector('[data-j6="ans"][data-k="med"]').click();
    const i=document.querySelector('[data-j6in]'); i.value='Book a meeting for the Wills'; document.querySelector('[data-j6="add"]').click();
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
    const k=OB_K.join(','); return JSON.stringify({ok:k==='family,pay,safety,own,jgoal,jret,jfall,box,lock,backup',why:k})`);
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
    const ok=okH&&r1==='moderate'&&r2==='conservative'&&you.fall==='safe'&&right2<right1&&sp.fall==='pause'&&sp.risk==='conservative'&&/less/.test(calc)&&state.onboard.step==='box'&&!!document.querySelector('[data-ob=j2plan]');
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
  await check('p3-trust: the aim arithmetic rebuilds needs().corpus', `${S}
    const n=needs(), L=state.levers, i=L.inflation/100, r=L.postRet/100, g=(1+i)/(1+r), F=(1-Math.pow(g,n.span))/(1-g);
    const c=n.annual*F+n.goalsAfter+n.loansAtR; return JSON.stringify({ok:Math.abs(c-n.corpus)<1,why:c+' vs '+n.corpus})`);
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
    const row=[...document.querySelectorAll('.mx7-r')].find(r=>/Retirement and long-term money/.test(r.textContent)), rc=row?parseInt(row.querySelector('.mx7-pc').textContent):null, held=row&&/Held at 30%/.test(row.textContent);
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
    const cols=m.querySelectorAll('table.own-t:not(.rt-t) thead th.rt-c').length===m.querySelectorAll('table.own-t:not(.rt-t)').length;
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
      const ok=I.total===73250&&you.amt===68500&&sp.amt===4750&&Math.round(you.tax)===21372&&Math.round(sp.tax)===741&&/What your money paid you this year/.test(page)&&/as of FY 2026-27|Rules as of FY 2026-27/.test(page)&&/to check with a CA/.test(page)&&!/Nifty|Sensex/.test(page);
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

  /* p3-life: Wave 3 life (Year by year, if an earner cannot work, keep or close a policy, rent or own, things that apply to us).
     Each owner function on the sample, the empty family and one edge case; views render and leave state as it was. */
  {
    const END = `const a=state.members[0].id; const endow={id:'tE',owner:a,type:'endow',name:'Endowment plan',cover:5e5,premium:50000,lf:{from:2018,term:20,surr:2.6e5,mat:9e5,pu:3.6e5}};`;
    const near = (x, w, t = 1) => `Math.abs((${x})-(${w}))<=${t}`;
    await check('p3-life: lifeYears(): sample, 57 years to 2083, 2027 row and 2053 savings, money lasts, state untouched', `${S}${sane}
      const before=JSON.stringify(state), Y=lifeYears(), r=Y.rows[0], r53=Y.rows.find(x=>x.y===2053);
      const ok=Y.K===57&&Y.Ry===2053&&r.y===2027&&r.pay+r.cut===4236000&&r.other===27000&&r.living===1536000&&r.emi===540000&&r.inv===1056000&&r.left===1131000&&Y.out==null&&Y.end.y===2083&&${near('r53.savings/1e7', 26.6, 0.1)}&&Y.rows.every(x=>x.moneyIn>=0)&&JSON.stringify(state)===before&&!walk({rows:Y.rows.map(x=>[x.moneyIn,x.living,x.emi,x.inv,x.left,x.savings]),end:Y.end});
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
      const ok=(!e||!e.length)&&/ACCIDENT COVER|Accident cover/.test(pg)&&!/If an earner cannot work/.test(pg)&&one.length===1&&one[0].still<3000&&one[0].gap>65750;
      return JSON.stringify({ok,why:'empty '+JSON.stringify(e)+'; one earner: still '+fmt(one[0].still)+', short '+fmt(one[0].gap)})`);
    await check('p3-life: polCheck(): made-up endowment: keep 0.56%, paid-up 2.75%, since −1%; by 2038 FD ₹12.5 L / ₹11.7 L, index funds ₹18.7 L / ₹14.8 L', `${S}${END}
      const P=polCheck(endow);
      const ok=P.ready&&${near('P.keepIrr*100', 0.56, 0.01)}&&${near('P.puIrr*100', 2.75, 0.01)}&&${near('P.sinceIrr*100', -1.01, 0.02)}&&${near('P.closeFd', 1245990, 5)}&&${near('P.puFd', 1166477, 5)}&&${near('P.closeEq', 1866236, 5)}&&${near('P.puEq', 1479744, 5)}&&P.lifeGap===6e6;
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
    await check('p3-life: careFund() and appliesTo(): one income ₹11.4 L → ₹15.7 L, life ₹1.6 Cr → ₹2.45 Cr; break ₹1.95 L; care for life ₹4.91 Cr by 2053 (₹15,293 a month); Mother ₹66.1 L in 2037', `${S}
      const c=state.members.find(m=>m.rel==='child').id, p=state.members.find(m=>m.rel==='parent').id;
      state.applies={sn:{[c]:{on:true,mo:25000,until:85}},care:{[p]:{mo:20000,at:75,yrs:15}}}; const A=appliesTo(), sn=A.sn[0], cr=A.care[0], f=careFund({mo:25000,start:2053,years:53});
      const ok=!A.one.on&&A.one.efFrom===1144000&&A.one.efTo===1573000&&A.one.lifeFrom===16e6&&A.one.lifeTo===245e5&&A.one.month===10750&&Math.round(A.brk.cost)===194940&&A.brk.proj<A.brk.proj0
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
    await check('p3-life: a retired couple: no "every year till", a "paid from savings since retiring" tile, savings said to fall, the years not covered named in the fold; names keep their capitals', `${RET}
      state.lifeEvents=[{id:'r1',name:'Knee surgery Mumbai',kind:'out',amt:4e5,year:YEAR+2}]; const Y=lifeYears(); lfOpenR=new Set(); tab='flow'; sub.flow='years'; render(); const pg=document.querySelector('#main').innerText, tl=document.querySelector('.lf-tiles').innerText;
      const ok=Y.working===0&&/Paid from savings since retiring/.test(tl)&&!/Every year till/i.test(tl)&&!/never dip/.test(tl)&&/fall from/.test(tl)&&(!Y.gapYears.length||/not covered/.test(pg))&&/Knee surgery Mumbai/.test(pg)&&!/knee surgery/.test(pg)&&!/NaN|undefined|Infinity/.test(pg);
      return JSON.stringify({ok,why:tl.replace(/\\s+/g,' ').slice(0,300)+' gaps '+Y.gapYears.length})`);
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

  console.log(`${n - fails} of ${n} passed`);
  console.log('errors', JSON.stringify(errors));
  app.exit(fails || errors.length ? 1 : 0);
});
