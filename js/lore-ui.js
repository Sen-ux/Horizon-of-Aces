/* Long-form world archive. Every chapter keeps a shareable hash address. */
'use strict';
const loreWords=t=>String(t||'').trim().split(/\s+/).filter(Boolean).length;
const loreReadTime=n=>Math.max(1,Math.ceil(loreWords(JSON.stringify(n))/210));
const loreCopy=t=>(Array.isArray(t)?t:[t]).filter(Boolean).map(p=>`<p>${esc(p)}</p>`).join('');
const loreTopics=[
  {id:'aviation',label:'Aeronautical development',title:'A century of flight',text:'Follow the path from fragile early aircraft to networked squadrons, aetheric assistance and experimental platforms.',img:'sf-25'},
  {id:'conflicts',label:'Conflict studies',title:'The wars that shaped them',text:'Read the causes, consequences and institutional memory of the conflicts that still shape the present.',img:'mbt-27'},
  {id:'timeline',label:'Historical record',title:'Before Day Zero',text:'Trace the political and industrial milestones behind the world of 2038.',img:'aew-12'}
];
function loreHome(){
  const h=HOA.history;
  return `<section class="lore-hero"><img src="assets/map/world-4k.webp" alt="The continents of Aurelia, Erdane and Vostara" fetchpriority="high"><div class="lore-hero-copy"><p class="eyebrow">World archive / Historical collection</p>${plate('Before the sirens','Nine nations. A century of flight. The road to Day Zero.')}<p class="lead">${esc(h.intro)}</p><div class="row"><a class="btn" href="#lore-aviation">Explore aviation history</a><a class="btn ghost" href="#lore-conflicts">Past wars & crises</a></div></div><div class="archive-index" aria-label="Collection"><span><b>09</b> national histories</span><span><b>03</b> historical collections</span><span><b>2038</b> archive year</span></div></section>
    <section class="band"><div class="head"><div><p class="eyebrow">01 / National histories</p><h2>Every border has a story</h2></div><p>Politics, everyday life, industry, aviation and the conflicts each nation remembers. Select a national volume.</p></div><div class="history-grid">${HOA.nations.map((n,i)=>{const a=h.nations[n.id];return `<a class="history-card" href="#lore-${n.id}"><div class="history-art"><img ${bset(n.img,'(max-width:700px) 100vw, 33vw')} alt="" loading="lazy">${flag(n.id,'history-flag')}</div><div class="history-copy"><p class="eyebrow">Volume ${String(i+1).padStart(2,'0')} · ${esc(n.region)}</p><h3>${esc(n.name)}</h3><p>${esc(a.summary||a.overview)}</p><span class="history-link">Read national history <span aria-hidden="true">↗</span></span></div></a>`}).join('')}</div></section>
    <section class="band hull"><div class="head"><div><p class="eyebrow">02 / Shared histories</p><h2>Beyond the borders</h2></div><p>How invention, conflict and cooperation changed the same sky.</p></div><div class="history-topics">${loreTopics.map(t=>`<a class="history-topic" href="#lore-${t.id}"><img ${eset(t.img,'(max-width:700px) 100vw, 33vw')} alt="" loading="lazy"><div><p class="eyebrow">${t.label}</p><h3>${t.title}</h3><p>${t.text}</p><span class="history-link">Open collection <span aria-hidden="true">↗</span></span></div></a>`).join('')}</div></section>
    <section class="band lore-context"><p class="eyebrow">The present</p><h2>The first afternoon of war</h2><p class="lead">History stops at 17 September 2038. Darsen has attacked Veyra. The other seven nations have not entered the war. The future is still unwritten.</p><div class="row"><a class="btn ghost" href="#atlas">View the current theatre</a><a class="btn ghost" href="#lattice">Understand the Lattice</a><a class="btn ghost" href="#archive">Glossary & play guide</a></div></section>`;
}
function loreReader(r){
  const h=HOA.history,n=N[r.id],a=n?h.nations[r.id]:null,t=loreTopics.find(t=>t.id===r.id);
  const entries=a?a.sections:(r.id==='aviation'?h.aviation:r.id==='conflicts'?h.conflicts:h.eras).map((x,i)=>({id:x.id||'entry-'+i,title:x.title,when:x.when,paragraphs:x.paragraphs||x.text||x.summary,aftermath:x.consequences,aircraft:x.aircraft,nations:x.nations,kind:x.kind}));
  const title=n?n.name:t.title,sub=a?a.subtitle:t.text;
  const hero=n?`<img ${bset(n.img,'100vw')} alt="${esc(n.base)}">`:`<img ${eset(t.img,'100vw')} alt="${esc(label(E[t.img]))}">`;
  return `<div class="reader-header">${hero}<div><a class="reader-back" href="#lore">← World lore</a><p class="eyebrow">${n?'National history / '+n.region:t.label}</p>${plate(title,sub)}<p class="reader-meta">${a?`${loreReadTime(a)} minute read · `:''}Historical collection · ${esc(h.asOf||'17 September 2038')}</p></div>${n?flag(n.id,'reader-flag',n.short+' flag'):''}</div>
    <div class="reader-layout"><nav class="reader-contents" aria-label="Chapter contents"><p class="eyebrow">In this volume</p>${entries.map((s,i)=>`<a href="#lore-${r.id}~${s.id}" data-lore-target="${s.id}"><span>${String(i+1).padStart(2,'0')}</span>${esc(s.title)}</a>`).join('')}<div class="reader-actions"><button type="button" class="link" data-pin="lore-${r.id}" data-words="1">Pin</button><button type="button" class="link" data-copy="lore-${r.id}">Copy link</button></div></nav>
    <article class="reader-article">${a?`<div class="reader-intro"><p class="lead">${esc(a.overview)}</p><dl class="reader-facts"><div><dt>Government</dt><dd>${esc(n.gov)}</dd></div><div><dt>Capital</dt><dd>${esc(n.capital)}</dd></div><div><dt>Day Zero</dt><dd>${esc(n.status)}</dd></div></dl></div>`:''}${entries.map((s,i)=>`<section class="reader-section" id="lore-section-${s.id}" data-chapter="${s.id}" tabindex="-1"><p class="eyebrow">${s.when?esc(s.when):'Chapter '+String(i+1).padStart(2,'0')}</p><h2>${esc(s.title)}</h2>${s.kind?`<p class="conflict-type">${esc(s.kind)}</p>`:''}${loreCopy(s.paragraphs)}${s.aircraft?.length?`<div class="related-aircraft" aria-label="Aircraft in the archive">${s.aircraft.filter(id=>E[id]).map(id=>`<a href="#equip-${id}"><img src="${eqImg(id,1)}" alt="" loading="lazy"><span><b>${esc(label(E[id]))}</b><small>${esc(E[id].role)}</small></span></a>`).join('')}</div>`:''}${s.nations?.length?`<div class="conflict-nations" aria-label="Related national histories">${s.nations.filter(id=>N[id]).map(id=>`<a href="#lore-${id}">${flag(id)}${esc(N[id].short)}</a>`).join('')}</div>`:''}${s.aftermath?`<div class="historical-note"><h3>Lasting consequences</h3>${loreCopy(s.aftermath)}</div>`:''}</section>`).join('')}${a?.milestones?.length?`<section class="national-milestones"><h2>Key milestones</h2><ol>${a.milestones.map(m=>`<li><b>${esc(m.when)}</b><div><h3>${esc(m.title)}</h3>${loreCopy(m.text)}</div></li>`).join('')}</ol></section>`:''}<div class="reader-next"><p class="eyebrow">Continue exploring</p><div class="row">${n?`<a class="btn" href="#nation-${n.id}">${esc(n.short)}: people & equipment</a><a class="btn ghost" href="#atlas-${n.id}">Find on the atlas</a>`:`<a class="btn" href="#lore">National histories</a>`}<a class="btn ghost" href="#archive">Glossary & play guide</a></div></div></article></div>`;
}
function loreJump(r){
  if(!r.section)return;
  const target=document.getElementById('lore-section-'+r.section);if(!target)return;
  target.scrollIntoView({block:'start',behavior:calm()?'auto':'smooth'});target.focus({preventScroll:true});
}
routes.lore={html:r=>r.id?loreReader(r):loreHome(),init(r){
  if(!r.id)return;
  visited('lore-'+r.id);
  const nav=$$('.reader-contents a[data-lore-target]'),sections=$$('[data-chapter]');
  const mark=id=>nav.forEach(a=>{const on=a.dataset.loreTarget===id;a.classList.toggle('current',on);on?a.setAttribute('aria-current','location'):a.removeAttribute('aria-current')});
  mark(r.section||sections[0]?.dataset.chapter);
  let pending=false;
  const update=()=>{pending=false;const y=parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--head'))+parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--deck-h'))+160;let active=sections[0];sections.forEach(s=>{if(s.getBoundingClientRect().top<y)active=s});if(active)mark(active.dataset.chapter)};
  const onScroll=()=>{if(!pending){pending=true;requestAnimationFrame(update)}};addEventListener('scroll',onScroll,{passive:true});
  return()=>removeEventListener('scroll',onScroll);
},again:loreJump};
