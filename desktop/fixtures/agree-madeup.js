/* Made-up families for the "figures agree" checks (Wave 4, p4-agree): page code that replaces `state`. No real person, fund or company.
   sample:  the app's own sample family (two earners, a child, Mother).
   empty:   a family of one with nothing added yet.
   single:  one earner with long names, a Regular plan and three companies' shares (from mix-madeup.js).
   carer:   two earners with their own pay and a father to care for: no child, a home loan and a car loan, no spending typed.
   retired: a retired couple living on a pension and FD interest, no one working, no loans.
   big:     big figures (crores) and long names, five people (from mix-madeup.js).
   Used by plan-smoke.js and the screenshot steps (each string runs in the page). */
const MIX = require('./mix-madeup.js');
const sample = `state=sample();`;
const carer = `(()=>{const s=sample(); s.sample=false; const [a,b,c,p]=s.members;
  Object.assign(a,{name:'Farhana Qureshi',birth:YEAR-38,income:21*LAKH,job:'salaried'}); Object.assign(b,{name:'Joseph Mathew',birth:YEAR-40,income:16*LAKH,job:'salaried'});
  Object.assign(p,{name:'Father',birth:YEAR-72});
  s.members=[a,b,p]; s.goals=s.goals.filter(g=>!g.owner||g.owner!==c.id); s.expenses=[];
  s.holdings.find(h=>h.cls==='nps'&&h.owner===b.id).name='NPS account';
  s.loans.push({id:uid(),owner:b.id,type:'car',name:'Car loan',balance:6.5*LAKH,rate:9.25,emi:21000});
  s.policies.push({id:uid(),owner:b.id,type:'term',name:'Term plan',cover:1.5*CR,premium:18000});
  state=hydrate(JSON.parse(JSON.stringify(s)));})()`;
const retired = `(()=>{const s=sample(); s.sample=false; const [a,b]=s.members;
  Object.assign(a,{name:'Ramesh',birth:YEAR-67,retire:60,income:0,job:'retired'}); Object.assign(b,{name:'Lakshmi',birth:YEAR-63,retire:58,income:0,job:'retired'}); s.members=[a,b];
  s.incomes=[{id:uid(),owner:a.id,type:'pension',name:'Pension',amount:65000,freq:'m',account:'Savings account'},{id:uid(),owner:'',type:'interest',name:'FD interest',amount:20000,freq:'m',account:'Savings account'}];
  s.expenses=s.expenses.filter(e=>!e.owner); s.goals=[]; s.loans=[]; s.policies=s.policies.filter(p=>p.type==='health'&&!p.employer);
  s.holdings=s.holdings.filter(h=>!['epf','nps'].includes(h.cls)); Object.assign(s.holdings.find(h=>h.cls==='fd'),{value:60*LAKH,invested:55*LAKH}); for(const h of s.holdings){h.owner=h.owner===''?'':a.id; h.monthly=0}
  delete s.holdings.find(h=>h.cls==='realestate').split;
  state=hydrate(JSON.parse(JSON.stringify(s)));})()`;
module.exports = { sample, empty: MIX.empty, single: MIX.single, carer, retired, big: MIX.big };
