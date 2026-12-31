import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');
const sandbox={routes:{},store:{get:(_,d)=>d,set(){}},document:{},console};sandbox.window=sandbox;
vm.createContext(sandbox);
for(const p of ['data/world.js','data/people.js']){vm.runInContext(read(p),sandbox);sandbox.HOA=sandbox.window.HOA;}
vm.runInContext(`const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));const fold=s=>String(s??'').normalize('NFKD').replace(/[\\u0300-\\u036f]/g,'').toLowerCase();const fac=id=>[...HOA.nations,...HOA.companies].find(f=>f.id===id);const flag=()=>'<img alt="">';const pCard=p=>'<a href="#file-'+p.id+'">'+esc(p.name)+'</a>'; `,sandbox);
const page=read('js/pages.js');new vm.Script(page);
const start=page.indexOf('/* ---------- Personnel */'),end=page.indexOf('/* dossier */',start);vm.runInContext(page.slice(start,end),sandbox);
const run=code=>vm.runInContext(code,sandbox);
const summary=JSON.parse(run('JSON.stringify(personnelGroups(pFilter()).map(s=>({kind:s.kind,groups:s.groups.map(g=>({id:g.faction.id,people:g.people.map(p=>p.id)}))})))'));
assert.equal(summary.length,2);assert.equal(summary[0].groups.length,9);assert.equal(summary[1].groups.length,6);
const ids=summary.flatMap(s=>s.groups.flatMap(g=>g.people));assert.equal(ids.length,sandbox.HOA.people.length);assert.equal(new Set(ids).size,ids.length);
for(const s of summary)for(const g of s.groups)for(const id of g.people)assert.equal(sandbox.HOA.people.find(p=>p.id===id).aff,g.id);
for(const view of ['grid','list']){const html=run('rosterMarkup(personnelGroups(pFilter()),'+JSON.stringify(view)+')');assert.equal((html.match(/href="#file-/g)||[]).length,ids.length);assert.equal((html.match(/data-roster-aff=/g)||[]).length,15);assert(html.includes('Private military companies'));if(view==='list')assert.equal((html.match(/<table /g)||[]).length,15);}
for(const sort of ['name','call','age']){
  run('pf.sort='+JSON.stringify(sort));
  const compare={name:(a,b)=>a.name.localeCompare(b.name),call:(a,b)=>(!a.call-!b.call)||(a.call||'').localeCompare(b.call||''),age:(a,b)=>b.age-a.age}[sort];
  const groups=run('personnelGroups(pFilter())');
  for(const section of groups)for(const group of section.groups)for(let i=1;i<group.people.length;i++)assert(compare(group.people[i-1],group.people[i])<=0,sort+' order: '+group.faction.id);
}
run('pf.aff="karska"');assert.equal(run('personnelGroups(pFilter()).length'),1);assert.equal(run('personnelGroups(pFilter())[0].groups[0].faction.id'),'karska');
run('pf.aff="";pf.ace=true');assert.equal(run('pFilter().length'),sandbox.HOA.people.filter(p=>p.ace).length);
run('pf.ace=false;pf.group="Command"');assert.equal(run('pFilter().length'),sandbox.HOA.people.filter(p=>p.group==='Command').length);
run('pf.group="";pf.q="Eleanor Mercer"');assert.equal(run('pFilter()[0].id'),'eleanor-mercer');
run('pf.q="impossible-no-match-123"');assert.equal(run('personnelGroups(pFilter()).length'),0);
console.log('PASS: all '+ids.length+' personnel in 9 national and 6 company groups; unique dossier links; photo/list modes; within-group sorting and filters.');
