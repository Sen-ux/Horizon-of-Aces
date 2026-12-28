/* Personnel record presentation. The source facts remain in people.js. */
'use strict';
const dossierParagraphs=value=>(Array.isArray(value)?value:[value]).filter(Boolean).map(t=>`<p>${esc(t)}</p>`).join('');
function dossierHeader(p){
  const d=HOA.dossiers?.[p.id];
  if(!d)return '';
  return `<div class="record-strip"><span>Personnel record <b>${esc(d.reference)}</b></span><span>Reviewed <b>${esc(d.asOf||'17 September 2038')}</b></span></div>
    <nav class="file-contents" aria-label="Dossier sections">${[['overview','Overview'],['service','Service record'],['qualifications','Qualifications'],['assessment','Assessment'],['assignment','Assignment'],['notes','Personal notes']].map(([id,t])=>`<button type="button" data-file-jump="file-${id}">${t}</button>`).join('')}</nav>`;
}
function dossierContent(p,air,mates){
  const d=HOA.dossiers?.[p.id],related=[...new Set([...(d?.related||[]),...mates.map(p=>p.id)])].map(id=>P[id]).filter(q=>q&&q.id!==p.id);
  const section=(id,title,body)=>`<section class="dossier-section" id="file-${id}" tabindex="-1"><h3>${title}</h3>${body}</section>`;
  let h='';
  if(d){
    h+=section('service','Service record',`${dossierParagraphs(d.background)}<ol class="service-line">${(d.service||[]).map(s=>`<li><div class="service-date">${esc(s.when)}</div><div><h4>${esc(s.title)}</h4>${dossierParagraphs(s.text)}</div></li>`).join('')}</ol>`);
    h+=section('qualifications','Training & qualifications',`<ul class="qualification-list">${(d.qualifications||[]).map(t=>`<li>${esc(t)}</li>`).join('')}</ul>`);
    h+=section('assessment','Command assessment',`${dossierParagraphs(d.assessment?.summary)}<div class="assessment-columns"><div><h4>Recorded strengths</h4><ul>${(d.assessment?.strengths||[]).map(t=>`<li>${esc(t)}</li>`).join('')}</ul></div><div><h4>Supervision & support</h4><ul>${(d.assessment?.watchpoints||[]).map(t=>`<li>${esc(t)}</li>`).join('')}</ul></div></div>`);
    h+=section('assignment','Current appointment & tasking',`<dl class="assignment-facts"><div><dt>Service / branch</dt><dd>${esc(d.branch)}</dd></div><div><dt>Appointment</dt><dd>${esc(d.appointment)}</dd></div><div><dt>Duty status</dt><dd>${esc(d.status)}</dd></div></dl>${dossierParagraphs(d.tasking)}${d.equipment?`<h4 class="record-subtitle">Assigned systems & responsibilities</h4>${dossierParagraphs(d.equipment)}`:''}${p.air?`<p><strong>Recorded aircraft / unit:</strong> ${esc(p.air)}</p>`:''}${air.length?`<div class="mates">${air.map(e=>`<a href="#equip-${e.id}"><b>${esc(label(e))}</b>${esc(e.role)}</a>`).join('')}</div>`:''}`);
  }
  h+=section('notes','Personal & identification notes',`${p.origin?`<h4>Callsign origin</h4><p>${esc(p.origin)}</p>`:''}${dossierParagraphs(d?.notes)}<details class="identification"><summary>Physical identification & recorded colours</summary><p>${esc(p.look)}.</p><div class="row"><div class="sw" aria-hidden="true">${p.pal.map(c=>`<i style="background:${ink(c)||'#999'}"></i>`).join('')}</div><span>${esc(p.pal.join(', '))}</span></div></details>${related.length?`<h4 class="record-subtitle">Associated personnel</h4><div class="mates">${related.map(q=>`<a href="#file-${q.id}"><b>${esc(q.name)}</b>${esc(q.role)}${q.call?` · “${esc(q.call)}”`:''}</a>`).join('')}</div>`:''}`);
  return h+`<footer class="record-foot"><span>Horizon of Aces · ${esc(d?.reference||'Personnel archive')}</span><span>Duty record as at 17 September 2038. Fictional personnel and service history.</span></footer>`;
}
