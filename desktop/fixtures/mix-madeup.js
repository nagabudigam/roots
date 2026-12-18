/* Made-up families for the mix area (Wave 3, p3-mix): page code that replaces `state`. No real person, fund or company.
   single: one earner with pay that varies, long names, a Regular plan, a mid-cap fund kept for a car 4 years away and an FD kept
           for education 13 years away (two misfits), three companies' shares, answers that point two ways.
   retired: a retired couple with big figures (about ₹4.6 Cr), one careful answer ("move it somewhere safe"), no EMIs.
   empty: a family of one with nothing added yet.
   Used by plan-smoke.js and the screenshot steps (each string runs in the page). */
const single = `(()=>{const s=sample(); s.sample=false;
  const [me,sp]=s.members; s.members=[me,sp,s.members[2]];
  Object.assign(me,{name:'Venkata Lakshmi Narasimhan',birth:YEAR-41,income:18*LAKH,job:'variable',retire:58,fall:'stay',lastFall:'stopped',trade:'50',willAt:'2026-12-18'});
  Object.assign(sp,{name:'Ananya Venkataraman-Iyer',income:0,job:undefined,fall:undefined});
  const H=s.holdings, id=n=>H.find(h=>h.name===n).id, mk=(o)=>{const h=Object.assign({id:uid(),stepup:null,ret:null,asOf:Date.now()-5*864e5},o); H.push(h); return h};
  const ix=H.find(h=>h.name==='Index fund SIPs'); Object.assign(ix,{name:'Nifty 50 index fund - Direct Plan - Growth',fundKind:'Index',fundPlan:'direct',inst:'Fund house A'});
  const mf=H.find(h=>h.name==='Mutual fund SIPs'); Object.assign(mf,{name:'Flexi cap fund - Regular Plan - Growth',value:4*LAKH,invested:3.1*LAKH,monthly:12000,fundKind:'Flexi cap',fundPlan:'regular',inst:'Fund house A',since:'2022-05-01'});
  const mid=mk({owner:sp.id,cls:'eqmf',name:'Mid cap fund - Direct Plan - Growth',value:3*LAKH,invested:2.4*LAKH,monthly:8000,fundKind:'Mid cap',fundPlan:'direct',inst:'Fund house B',since:'2022-05-01'});
  const st=H.find(h=>h.cls==='stocks'); H.splice(H.indexOf(st),1);
  mk({owner:me.id,cls:'stocks',name:'Company A (a bank) shares',value:2.5*LAKH,invested:1.8*LAKH,monthly:0});
  mk({owner:me.id,cls:'stocks',name:'Company B (software) shares',value:1.5*LAKH,invested:1.4*LAKH,monthly:0});
  mk({owner:me.id,cls:'stocks',name:'Company C (a carmaker) shares',value:2*LAKH,invested:1.6*LAKH,monthly:0});
  for(const h of H) if(h.owner===s.members.find(m=>m.name==='Mother')?.id) h.owner=me.id;
  const car=s.goals.find(g=>g.name==='Car upgrade'), edu=s.goals.find(g=>g.kind==='education');
  car.pot={from:[{h:mid.id,amt:3*LAKH}],pri:'want'}; edu.pot={from:[{h:id('Fixed deposits'),amt:5*LAKH}],pri:'must'};
  s.incomes=[]; state=hydrate(JSON.parse(JSON.stringify(s)));})()`;
const retired = `(()=>{const s=defaults(); s.sample=false; s.city='metro'; const a=uid(), b=uid();
  s.members=[{id:a,name:'Raghunath',rel:'self',birth:YEAR-66,retire:60,income:0,job:'salaried',fall:'safe',lastFall:'out',trade:'30',willAt:'2026-12-18'},{id:b,name:'Kamala',rel:'spouse',birth:YEAR-63,retire:60,income:0,fall:'pause',lastFall:'dunno',trade:'50',willAt:'2026-12-18'}];
  const h=(owner,cls,name,value,o={})=>Object.assign({id:uid(),owner,cls,name,value,monthly:0,stepup:null,ret:null,asOf:Date.now()-3*864e5},o);
  s.holdings=[h(a,'post','Senior Citizens Savings Scheme',30*LAKH),h(b,'post','Senior Citizens Savings Scheme',30*LAKH),h(a,'fd','Fixed deposits, three banks',90*LAKH,{invested:90*LAKH}),
    h(a,'debtmf','Banking and PSU debt fund - Direct Plan - Growth',80*LAKH,{invested:62*LAKH,fundKind:'Banking and PSU',fundPlan:'direct'}),h(b,'hybmf','Aggressive hybrid fund - Regular Plan - Growth',75*LAKH,{invested:48*LAKH,fundKind:'Aggressive hybrid',fundPlan:'regular',inst:'Fund house C'}),
    h(a,'eqmf','Sensex index fund - Direct Plan - Growth',1.2*CR,{invested:70*LAKH,fundKind:'Index',fundPlan:'direct',inst:'Fund house D'}),h(a,'cash','Savings accounts',12*LAKH),h('','realestate','Our flat',1.6*CR,{use:'home'})];
  s.incomes=[{id:uid(),owner:a,type:'pension',name:'Pension',amount:65000,freq:'m',account:'Savings'}];
  s.expenses=[{id:uid(),name:'Household',amount:70000,kind:'essential',owner:''},{id:uid(),name:'Medicines',amount:15000,kind:'essential',owner:''},{id:uid(),name:'Travel',amount:25000,kind:'lifestyle',owner:''}];
  s.policies=[{id:uid(),owner:'',type:'health',name:'Senior health policy',cover:15*LAKH,premium:95000}];
  s.goals=[{id:uid(),owner:'',kind:'education',name:'Grandchild’s school fund',today:10*LAKH,year:YEAR+8,infl:10}];
  state=hydrate(JSON.parse(JSON.stringify(s)));})()`;
const empty = `(()=>{const s=defaults(); s.sample=false; s.members=[{id:uid(),name:'You',rel:'self',birth:YEAR-30,retire:60,income:0}]; state=hydrate(JSON.parse(JSON.stringify(s)));})()`;
module.exports = { single, retired, empty };
