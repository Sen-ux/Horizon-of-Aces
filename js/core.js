/* Core: helpers, stored preferences, pins, indexes, router, transitions. Classic script, no build step. */
'use strict';
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fold=s=>String(s??'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const store={get(k,d){try{return JSON.parse(localStorage.getItem('hoa-'+k))??d}catch(e){return d}},set(k,v){try{localStorage.setItem('hoa-'+k,JSON.stringify(v))}catch(e){}}};
const calm=()=>document.documentElement.dataset.motion==='calm';
const by=a=>Object.fromEntries(a.map(x=>[x.id,x]));
const P=by(HOA.people),E=by(HOA.equipment),N=by(HOA.nations),C=by(HOA.companies),PT=by(HOA.points);
const BT=Object.fromEntries((HOA.baseTours||[]).flatMap(s=>s.variants.map(v=>[v.id,{...s,...v,siteId:s.id}])));
const fac=id=>N[id]||C[id];
const flag=(id,cls='',alt='')=>N[id]?`<img class="${cls}" src="assets/flags/${id}.webp" width="120" height="80" loading="lazy" alt="${esc(alt)}">`:C[id]?`<img class="${cls}" src="assets/emblems/${id}.webp" width="120" height="120" loading="lazy" alt="${esc(alt)}" style="aspect-ratio:1;box-shadow:none;object-fit:contain">`:'';
const eqImg=(id,t)=>`assets/equipment/${t?'thumb/':''}${id}.webp`;
const baseImg=(id,t)=>`assets/bases/${t?'thumb/':''}${id}.webp`;
const bset=(id,sz='100vw')=>`src="${baseImg(id)}" srcset="${baseImg(id,1)} 800w, ${baseImg(id)} 2560w" sizes="${sz}"`;
const eset=(id,sz='100vw')=>`src="${eqImg(id)}" srcset="${eqImg(id,1)} 800w, ${eqImg(id)} ${E[id]?.weapon?1920:2560}w" sizes="${sz}"`;
const label=e=>e.cls==='Naval'?e.name:`${e.code} ${e.name}`;
const ICON={back:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.500 5l-7 7 7 7M8 12h12"/></svg>',pin:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h12v18l-6-4.500L6 21z"/></svg>',cube:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.500l8.500 4.800v9.400L12 21.500l-8.500-4.800V7.300zM3.500 7.300L12 12l8.500-4.700M12 12v9.500"/></svg>',cmp:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 4v16M16 4v16M3 8h5M16 16h5M3 16h5M16 8h5"/></svg>'};
function toast(t){const e=$('#toast');e.textContent=t;e.classList.add('on');clearTimeout(toast.t);toast.t=setTimeout(()=>e.classList.remove('on'),2200)}

/* preferences */
const prefs=Object.assign({motion:'auto',text:'m',contrast:false,sounds:false,skipIntro:false,doors:true,q3d:'auto'},store.get('prefs',{}));
matchMedia('(prefers-reduced-motion: reduce)').addEventListener?.('change',()=>applyPrefs());
function applyPrefs(){const d=document.documentElement.dataset;d.motion=prefs.motion==='auto'?(matchMedia('(prefers-reduced-motion: reduce)').matches?'calm':'full'):prefs.motion;d.text=prefs.text;if(prefs.contrast)d.contrast='high';else delete d.contrast;store.set('prefs',prefs)}
applyPrefs();

/* interface sounds: synthesised, off until switched on */
const snd=(()=>{let c;return k=>{if(!prefs.sounds||window.Mix?.off)return;try{c=c||new (window.AudioContext||webkitAudioContext)();const t=c.currentTime,g=c.createGain(),f=c.createBiquadFilter();g.connect(c.destination);f.connect(g);
  if(k==='bay'){const n=c.sampleRate*3|0,b=c.createBuffer(1,n,c.sampleRate),d=b.getChannelData(0);let y=0;for(let i=0;i<n;i++){const q=i/c.sampleRate;y+=((Math.random()*2-1)-y)*.05;const e=Math.min(1,q*2.2)*Math.min(1,(3-q)*1.1);d[i]=y*2.6*e*(.75+.25*Math.sin(q*31))+(q<.12?(Math.random()*2-1)*.5*(1-q/.12):0)}const s=c.createBufferSource();s.buffer=b;s.connect(f);f.type='lowpass';f.frequency.value=420;g.gain.value=.16;s.start(t);return}
  if(k==='door'){const b=c.createBuffer(1,c.sampleRate*.5,c.sampleRate),d=b.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*(1-i/d.length);const s=c.createBufferSource();s.buffer=b;f.type='lowpass';f.frequency.value=260;g.gain.setValueAtTime(.16,t);g.gain.exponentialRampToValueAtTime(.001,t+.45);s.connect(f);s.start()}
  else{const o=c.createOscillator();o.type='triangle';o.frequency.setValueAtTime(k==='stamp'?120:k==='on'?620:460,t);f.type='lowpass';f.frequency.value=1800;g.gain.setValueAtTime(k==='stamp'?.2:.05,t);g.gain.exponentialRampToValueAtTime(.0008,t+(k==='stamp'?.16:.07));o.connect(f);o.start();o.stop(t+.2)}}catch(e){}}})();

/* pinned files, recent files */
window.toast=toast;window.snd=snd;
let pins=store.get('pins',[]),recent=store.get('recent',[]);
const isPin=h=>pins.includes(h);
function togglePin(h){pins=isPin(h)?pins.filter(x=>x!==h):[h,...pins];store.set('pins',pins);snd('on');toast(isPin(h)?'Pinned':'Pin removed');paintPins()}
function paintPins(){const n=$('#pin-n');n.hidden=!pins.length;n.textContent=pins.length;$$('[data-pin]').forEach(b=>{const on=isPin(b.dataset.pin);b.classList.toggle('on',on);b.setAttribute('aria-pressed',on);if(b.dataset.words)b.textContent=on?'Unpin':'Pin'})}
const pinBtn=(h,n)=>`<button type="button" data-pin="${h}" class="${isPin(h)?'on':''}" aria-pressed="${isPin(h)}" aria-label="Pin ${esc(n)}" title="Pin">${ICON.pin}</button>`;
function visited(h){recent=[h,...recent.filter(x=>x!==h)].slice(0,12);store.set('recent',recent)}

/* anything with a hash address -> how to show it in lists */
function ref(h){const [k,...r]=h.split('-'),id=r.join('-');
  if(k==='lore'){const [topic,section]=id.split('~'),n=N[topic],o=HOA.history?.nations?.[topic],s=o?.sections?.find(s=>s.id===section);return n?{t:s?`${n.short}: ${s.title}`:`${n.name}: national history`,s:o?.subtitle||'History, society and aviation',img:`assets/flags/${topic}.webp`,g:'Lore'}:{t:({aviation:'A century of flight',conflicts:'Wars and crises',timeline:'World chronology'})[topic]||'World lore',s:'History and development of the modern world',g:'Lore'}}
  if(k==='file'&&P[id]){const p=P[id];return{t:p.name,s:[p.rank,p.call&&`“${p.call}”`,fac(p.aff).short].filter(Boolean).join(', '),img:N[p.aff]?`assets/flags/${p.aff}.webp`:`assets/emblems/${p.aff}.webp`,g:'Personnel'}}
  if(k==='equip'&&E[id])return{t:label(E[id]),s:E[id].role,img:eqImg(id,1),g:'Armaments'};
  if(k==='base'&&BT[id])return{t:BT[id].name,s:BT[id].kind+' · '+(fac(BT[id].aff)?.short||''),img:baseImg(BT[id].siteId,1),g:'Bases'};
  if(k==='nation'&&N[id])return{t:N[id].name,s:N[id].status+', '+N[id].region,img:`assets/flags/${id}.webp`,g:'Factions'};
  if(k==='company'&&C[id])return{t:C[id].name,s:'Registered in '+C[id].reg,img:`assets/emblems/${id}.webp`,g:'Factions'};
  if(k==='atlas'&&PT[id])return{t:PT[id].name,s:PT[id].text,img:PT[id].img?baseImg(PT[id].img,1):'',g:'Places'};return null}

/* search index */
const INDEX=[...HOA.nations.map(n=>['nation-'+n.id,n.name,[n.capital,n.demonym,n.region,n.base,...n.sq.map(s=>s[0]+' Squadron')]]),...HOA.companies.map(c=>['company-'+c.id,c.name,[c.acr,c.facility,...c.sq.map(s=>s[0]+' Squadron')]]),
  ...HOA.people.map(p=>['file-'+p.id,p.name,[p.call,p.title,p.rank,p.role,fac(p.aff).short,p.air]]),...HOA.equipment.map(e=>['equip-'+e.id,label(e),[e.code,e.name,e.role,e.cls,e.maker]]),...HOA.points.map(p=>['atlas-'+p.id,p.name,[p.text,p.kind]])]
  .map(([h,t,k])=>({h,t,a:fold(t),b:fold(k.filter(Boolean).join(' | '))}));
(HOA.glossary||[]).forEach((g,i)=>INDEX.push({h:'archive~term-'+i,t:g[0],a:fold(g[0]),b:fold(g[1]),x:g}));
(HOA.baseTours||[]).forEach(s=>INDEX.push({h:'base-'+s.id,t:s.name,a:fold(s.name),b:fold([s.kind,s.description,fac(s.aff)?.name].join(' '))}));
Object.entries(HOA.history?.nations||{}).forEach(([id,n])=>{INDEX.push({h:'lore-'+id,t:N[id].name+' history',a:fold(N[id].name+' '+N[id].short+' history'),b:fold([n.overview,n.summary,n.subtitle].join(' '))});n.sections.forEach(s=>INDEX.push({h:`lore-${id}~${s.id}`,t:N[id].short+': '+s.title,a:fold(N[id].short+' '+s.title),b:fold(s.paragraphs.join(' '))}))});
[['aviation','Aeronautical development',HOA.history?.aviation],['conflicts','Past wars and crises',HOA.history?.conflicts],['timeline','World history',HOA.history?.eras]].forEach(([id,t,a])=>{if(a)INDEX.push({h:'lore-'+id,t,a:fold(t),b:fold(JSON.stringify(a))})});
function lookup(q,max=40){const w=fold(q).split(/\s+/).filter(Boolean);if(!w.length)return[];return INDEX.map(i=>{let s=0;for(const x of w){const a=i.a.indexOf(x),b=i.b.indexOf(x);if(a<0&&b<0)return null;s+=a===0?9:a>0?(/[\s\-“]/.test(i.a[a-1])?7:3):(b===0||/[\s|]/.test(i.b[b-1]))?4:1}return[s-i.a.length/200,i]}).filter(Boolean).sort((a,b)=>b[0]-a[0]).slice(0,max).map(x=>x[1])}

/* router. #name addresses only: page names, or kind-id for a record */
const routes={};let here='',scrolls={},lastPage='#home',busy=0;
const TITLES={home:'Overview',atlas:'Theatre',bases:'Bases',factions:'Factions',personnel:'Personnel',armaments:'Armaments',lattice:'The Lattice',archive:'Archive',lore:'World lore'};
const recordHas=(records,id)=>Object.prototype.hasOwnProperty.call(records||{},id);
function parse(h){h=(h||'').replace(/^#/,'');try{h=decodeURIComponent(h)}catch(e){/* a broken address goes to the page for unknown records */}h=h||'home';if(h==='equipment')h='armaments';if(h==='main')return null;
  if(recordHas(TITLES,h))return{page:h,key:h,nav:h};
  if(h.startsWith('archive~'))return{page:'archive',key:'archive',nav:'archive',section:h.slice(8)};
  if(h.startsWith('lore-')){const[id,section]=h.slice(5).split('~');if(recordHas(HOA.history?.nations,id)||['aviation','conflicts','timeline'].includes(id))return{page:'lore',key:'lore-'+id,nav:'lore',id,section,name:N[id]?N[id].short+' — national history':({aviation:'A century of flight',conflicts:'Wars and crises',timeline:'World chronology'})[id]}}
  const i=h.indexOf('-'),k=h.slice(0,i),id=h.slice(i+1);
  if(k==='atlas')return{page:'atlas',key:'atlas',nav:'atlas',id};if(k==='nation'&&recordHas(N,id))return{page:'nation',key:h,nav:'factions',id,name:N[id].short};if(k==='company'&&recordHas(C,id))return{page:'company',key:h,nav:'factions',id,name:C[id].short};
  if(k==='equip'&&recordHas(E,id))return{page:'equip',key:h,nav:'armaments',id,name:label(E[id])};
  if(k==='base'&&recordHas(BT,id))return{page:'base',key:h,nav:'bases',id,name:BT[id].name};
  if(k==='tour'&&recordHas(BT,id))return{over:'tour',id,key:'tour',nav:'bases'};
  if(k==='file'){const p=recordHas(P,id)?P[id]:HOA.people.find(q=>q.old===id);if(p)return{over:'file',id:p.id,key:'file',nav:'personnel'}}
  if(k==='inspect'&&recordHas(E,id))return{over:'inspect',id,key:'inspect',nav:'armaments'};return{page:'missing',key:h,nav:''}}
let leaving=null,first=1;
async function go(){const r=parse(location.hash);if(!r)return;const f=$('#file');
  if(r.over){if(!here){await swap(r.over==='file'?{page:'personnel',key:'personnel',nav:'personnel'}:r.over==='tour'?{page:'base',key:'base-'+r.id,nav:'bases',id:r.id,name:BT[r.id].name}:{page:'equip',key:'equip-'+r.id,nav:'armaments',id:r.id,name:label(E[r.id])},0);lastPage=r.over==='file'?'#personnel':r.over==='tour'?'#base-'+r.id:'#equip-'+r.id}
    if(r.over==='file'){closeHangar();openFile(r.id)}else{if(f.open)f.close();openHangar(r.id,r.over)}return}
  if(f.open){f.dataset.quiet=1;f.close()}closeHangar();lastPage=location.hash||'#home';
  if(r.key===here){if(routes[r.page].again)routes[r.page].again(r);return}
  await swap(r,here&&prefs.doors&&!calm())}
async function swap(r,doors){const tk=++busy,m=$('#main'),d=$('#doors');if(here)scrolls[here]=scrollY;const paint=()=>{if(leaving){leaving();leaving=null}here=r.key;m.className='';m.innerHTML=routes[r.page].html(r);window.pageTitle=document.title=(r.name||TITLES[r.page]?(r.name||TITLES[r.page])+' | ':'')+'Horizon of Aces';$$('#nav a').forEach(a=>{const on=a.dataset.r===r.nav;a.classList.toggle('on',on);on?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current')});$('#nav').classList.remove('open');$('#b-menu').setAttribute('aria-expanded','false');
    const y=back?scrolls[r.key]||0:0;leaving=routes[r.page].init?.(r)||null;back=false;scrollTo(0,y);if(r.section)requestAnimationFrame(()=>{if(tk===busy&&here===r.key)routes[r.page].again?.(r)});if(r.key==='armaments')revealCard();if(first)first=0;else if(!r.section&&!document.querySelector('dialog[open]')&&(!document.activeElement||document.activeElement===document.body||$('#nav').contains(document.activeElement)))m.focus({preventScroll:true});void m.offsetWidth;m.classList.add('in');paintPins();prog()};
  if(!doors){Doors.cancelTransition?.();paint();return}
  await Doors.transition(d,{label:r.name||TITLES[r.page]||'Not on file',paint,current:()=>tk===busy})}
let back=false;addEventListener('popstate',()=>{back=true});addEventListener('click',e=>{const a=e.target.closest?.('a[href^="#"]');if(a){back=false;if('ret' in a.dataset){e.preventDefault();toList(a.dataset.ret)}}},true);
/* back to the armaments list, at the place it was left, with the record just seen in view */
let retId='';function toList(id){retId=id||'';if(here==='armaments'&&location.hash==='#armaments'){revealCard();return}back=true;location.hash='armaments'}
function revealCard(){const c=retId&&$(`#er a[href="#equip-${retId}"]`)?.closest('.card');retId='';if(!c)return;const b=c.getBoundingClientRect();if(b.top<130||b.bottom>innerHeight-20)c.scrollIntoView({block:'center'});c.classList.add('seen');c.querySelector('a:not([tabindex="-1"])')?.focus({preventScroll:true});setTimeout(()=>c.classList.remove('seen'),2600)}
function prog(){const h=document.documentElement,m=h.scrollHeight-innerHeight;$('#progress').style.transform=`scaleX(${m>200?Math.min(1,scrollY/m):0})`}
addEventListener('scroll',prog,{passive:true});
/* the clipboard is refused on some sites and in some frames: try the older way, then show the address so that it can be copied by hand */
async function copyLink(h){const u=location.href.split('#')[0]+'#'+h;try{if(!navigator.clipboard)throw 0;await navigator.clipboard.writeText(u);toast('Link copied');return}catch(e){}
  const host=$$('dialog').filter(d=>d.open).pop()||document.body,t=document.createElement('textarea'),was=document.activeElement;t.value=u;t.setAttribute('readonly','');t.style.cssText='position:fixed;top:0;left:0;width:1px;height:1px;opacity:0';host.append(t);t.select();let ok=false;try{ok=document.execCommand('copy')}catch(e){}t.remove();was?.focus?.({preventScroll:true});if(ok){toast('Link copied');return}
  linkCard(u)}
function linkCard(u){const d=$('#part');d.innerHTML=`<header><h2 id="part-h">Copy this link</h2><button type="button" class="x" data-shut>Close</button></header><p>This browser does not let the page copy for you. The link below is selected and ready to copy.</p><input class="lk" readonly aria-label="Link" value="${esc(u)}">`;d.onclick=e=>{if(e.target===d||e.target.closest('[data-shut]'))d.close()};if(!d.open)d.showModal();const i=$('.lk',d);i.focus();i.select()}
const plate=(t,s,tag='h1')=>`<${tag} class="plate"><span>${esc(t)}${s?`<small>${esc(s)}</small>`:''}</span></${tag}>`;
