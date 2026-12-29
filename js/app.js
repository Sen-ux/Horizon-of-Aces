/* Global behaviour: search, side panels, lightbox, comparison, shortcuts, start. */
'use strict';
/* search: the input retains focus while its active result is announced. */
const find=$('#find'),q=$('#q'),hits=$('#hits');let hi=0;
function openFind(){
  closeMenu(false);
  if(!find.open)find.showModal();
  q.value='';q.setAttribute('aria-expanded','true');hitsDraw();q.focus();
}
function hitsDraw(){
  const v=q.value.trim();let serial=0;
  const row=(h,o)=>`<a href="#${esc(h)}" id="search-result-${serial++}" role="option" tabindex="-1">${o.img?`<img src="${o.img}" alt="" loading="lazy" width="54" height="34" style="${/emblems/.test(o.img)?'object-fit:contain':''}">`:'<span class="g"></span>'}<div><b>${esc(o.t)}</b><span>${esc(o.s||'')}</span></div><span>${esc(o.g)}</span></a>`;
  let h='';
  if(v){
    const a=lookup(v);
    h=a.map(i=>row(i.h,i.x?{t:i.x[0],s:i.x[1],g:'Glossary'}:ref(i.h)||{t:i.t,g:''})).join('')||'<p style="padding:22px;margin:0">Nothing on file under that. Try part of a name, a callsign or a designation.</p>';
  }else{
    const r=recent.map(h=>[h,ref(h)]).filter(x=>x[1]);
    h=(r.length?'<h4 role="presentation">Recently opened</h4>'+r.slice(0,6).map(x=>row(...x)).join(''):'')+'<h4 role="presentation">Good places to start</h4>'+['file-emil-konstantin-von-radevic','equip-ca-43','nation-darsen','company-vulture-aviation','atlas-meridian-relay'].map(x=>[x,ref(x)]).filter(x=>x[1]).map(x=>row(...x)).join('');
  }
  hits.innerHTML=h;hi=0;mark(false);
  const status=$('#search-status');
  if(status)status.textContent=v?(serial?`${serial}${serial===40?' or more':''} result${serial===1?'':'s'} for “${v}”.`:`No results for “${v}”.`):'Recently opened records and suggested starting points.';
}
function mark(scroll=true){
  const a=$$('a[role="option"]',hits);
  a.forEach((el,i)=>{el.classList.toggle('on',i===hi);el.setAttribute('aria-selected',String(i===hi));});
  const active=a[hi];
  if(active){q.setAttribute('aria-activedescendant',active.id);if(scroll)active.scrollIntoView({block:'nearest'});}
  else q.removeAttribute('aria-activedescendant');
}
q.oninput=hitsDraw;
q.onkeydown=e=>{
  if(e.isComposing)return;
  const a=$$('a[role="option"]',hits);
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){
    e.preventDefault();hi=(hi+(e.key==='ArrowDown'?1:-1)+a.length)%(a.length||1);mark();
  }else if(e.key==='Enter'){e.preventDefault();a[hi]?.click();}
};
hits.addEventListener('pointermove',e=>{const a=e.target.closest('a[role="option"]');if(a){hi=$$('a[role="option"]',hits).indexOf(a);mark(false);}});
hits.onclick=e=>{if(e.target.closest('a'))find.close();};
find.addEventListener('close',()=>{q.setAttribute('aria-expanded','false');q.removeAttribute('aria-activedescendant');});
/* side panels */
const side=$('#side');const panel=(t,h)=>{side.oninput=null;side.innerHTML=`<header><h2 style="font-size:1.500rem">${t}</h2><button type="button" class="x" data-x>Close</button></header><div class="in">${h}</div>`;if(!side.open)side.showModal()};
side.onclick=e=>{if(e.target===side||e.target.closest('[data-x]')||e.target.closest('a[href]'))side.close()};find.addEventListener('click',e=>{if(e.target===find)find.close()});
function openPins(){const l=(a,rm)=>a.map(h=>[h,ref(h)]).filter(x=>x[1]).map(([h,o])=>`<div class="pin"><a href="#${h}"><b>${esc(o.t)}</b><span class="dim">${esc(o.s)}</span></a>${rm?`<button type="button" class="x" data-unpin="${h}" aria-label="Remove ${esc(o.t)}">Remove</button>`:''}</div>`).join('');panel('Pinned files',`<div>${pins.length?l(pins,1):'<p class="dim">Nothing pinned yet. Use the bookmark on any person, vehicle or faction to keep it here. Pins stay in this browser.</p>'}</div><h3>Recently opened</h3><div>${l(recent)||'<p class="dim">Files you open will be listed here.</p>'}</div>`)}
side.addEventListener('click',e=>{const u=e.target.closest('[data-unpin]');if(u){togglePin(u.dataset.unpin);openPins()}});
function openPrefs(){const c=(k,t,s)=>`<div class="opt"><label for="o-${k}">${t}</label><input type="checkbox" id="o-${k}" ${prefs[k]?'checked':''}><p>${s}</p></div>`;panel('Preferences',`<div><div class="opt"><label for="o-motion">Motion</label><select id="o-motion"><option value="auto">Match this device</option><option value="full">Full</option><option value="calm">Calm</option></select><p>Calm removes transitions, sweeps and flashing lamps.</p></div>${c('doors','Archive transitions','A short instrument scan between pages. Turn off for instant navigation.')}<div class="opt"><label for="o-text">Text size</label><select id="o-text"><option value="s">Small</option><option value="m">Standard</option><option value="l">Large</option></select></div>${c('contrast','Higher contrast','Darker panels, brighter text and lines.')}${c('skipIntro','Skip the start-up screen','Go straight to the archive every time.')}<div class="opt"><label for="o-q3d">3D detail</label><select id="o-q3d"><option value="auto">Automatic</option><option value="sharp">High</option><option value="balanced">Balanced</option><option value="fast">Performance</option></select><p>Automatic balances detail with performance. High favours sharper shadows and reflections; Performance reduces the load.</p></div></div><h3>Sound</h3><div><div class="opt"><label for="s-mute">Mute everything</label><input type="checkbox" id="s-mute" ${Mix.off?'checked':''}><p>Also S on the keyboard.</p></div>${[['eng','Engines',Eng.vol],['fx','Guns and effects',Fx.vol],['env','Environmental ambience',window.Ambient?.vol??.28],['mus','Music',Deck.vol]].map(([k,t,v])=>`<div class="opt lv"><label for="s-${k}">${t}</label><input type="range" id="s-${k}" min="0" max="100" value="${Math.round(v*100)}">${k==='env'?'<p>Wind, hangar and water ambience in the 3D viewer.</p>':''}</div>`).join('')}<div class="opt"><label for="s-follow">Follow page soundtracks</label><input type="checkbox" id="s-follow" ${Deck.follow?'checked':''}><p>Off by default: keep the current track playing across pages.</p></div><div class="opt"><label for="s-shuffle">Shuffle music</label><input type="checkbox" id="s-shuffle" ${Deck.shuffle?'checked':''}></div><div class="opt"><label for="s-repeat">Repeat music</label><select id="s-repeat"><option value="all" ${Deck.repeat==='all'?'selected':''}>Playlist</option><option value="one" ${Deck.repeat==='one'?'selected':''}>Track</option><option value="off" ${Deck.repeat==='off'?'selected':''}>Off</option></select></div>${c('sounds','Interface sounds','Quiet clicks and door noise.')}</div><div class="row"><button type="button" class="btn ghost" id="o-keys">Keyboard shortcuts</button><button type="button" class="link" id="o-reset">Reset display preferences</button><button type="button" class="link" id="o-clear">Clear saved activity…</button></div><p class="dim" style="margin-top:16px">Display preferences can be reset while keeping your pinned files, sound settings and place in the music.</p>`);$('#o-motion').value=prefs.motion;$('#o-text').value=prefs.text;$('#o-q3d').value=prefs.q3d==='high'?'sharp':prefs.q3d;
  side.oninput=e=>{const k=e.target.id.slice(2),v=e.target.value/100;if(e.target.id==='s-mute'){Mix.toggle(e.target.checked);return}if(e.target.id==='s-eng')return Eng.volume(v);if(e.target.id==='s-fx')return Fx.volume(v);if(e.target.id==='s-mus')return Deck.level(v);if(e.target.id==='s-env')return window.Ambient?.volume(v);if(e.target.id==='s-follow')return Deck.setFollow(e.target.checked);if(e.target.id==='s-shuffle')return Deck.setShuffle(e.target.checked);if(e.target.id==='s-repeat')return Deck.setRepeat(e.target.value);if(e.target.id[0]==='o'&&k in prefs){prefs[k]=e.target.type==='checkbox'?e.target.checked:e.target.value;applyPrefs();if(k==='q3d')dispatchEvent(new Event('q3d'));snd('on')}};$('#o-keys').onclick=openKeys;
  $('#o-reset').onclick=()=>{
    Object.assign(prefs,{motion:'auto',text:'m',contrast:false,skipIntro:false,doors:true,q3d:'auto'});
    applyPrefs();dispatchEvent(new Event('q3d'));openPrefs();$('#o-reset').focus({preventScroll:true});toast('Display preferences reset');
  };
  $('#o-clear').onclick=confirmClearActivity;
}
function confirmClearActivity(){
  panel('Clear saved activity?',`<p>This clears this browser’s pinned files, recently opened records, comparison selections, list filters, saved 3D view choices and saved music position. Sound and display preferences are kept.</p><p>The page will reload when you confirm.</p><div class="row"><button type="button" class="btn" id="clear-cancel">Keep saved activity</button><button type="button" class="btn ghost" id="clear-confirm">Clear and reload</button></div>`);
  $('#clear-cancel').onclick=()=>{openPrefs();$('#o-clear').focus({preventScroll:true});};
  $('#clear-confirm').onclick=()=>{
    try{
      for(const key of ['pins','recent','cmp','cmp-collapsed','pf','ef','hangar','music-resume'])localStorage.removeItem('hoa-'+key);
      Deck.clearResume();side.close();location.reload();
    }catch(e){toast('This browser could not clear all saved activity');}
  };
  $('#clear-cancel').focus();
}
function openKeys(){panel('Keyboard shortcuts',`<dl class="facts">${[['/','Search'],['1 to 7','Overview through Archive'],['8','World lore'],['P','Pinned files'],['M','Music player'],['Space','Play or pause music, when the player is open'],['R','Random file'],['S','Mute or unmute all sound'],['← →','Previous or next file or armament, when one is open'],['B','Back to the armaments list'],['Esc','Close'],['?','This list']].map(k=>`<div><dt><kbd>${k[0]}</kbd></dt><dd>${k[1]}</dd></div>`).join('')}</dl><h3>On the atlas</h3><p class="dim">Arrow keys pan, plus and minus zoom, 0 shows the whole map.</p><h3>In the hangar</h3><p class="dim">Arrow keys look round, plus and minus zoom, C sits in the cockpit, R resets, H hides the interface, S mutes. Tab moves through the parts, and Enter works one. Double-click any point to look closer.</p>`)}
/* lightbox with zoom */
const light=$('#light');function openLight(src,alt){light.innerHTML=`<div class="row"><button type="button" data-l="+" aria-label="Zoom in">+</button><button type="button" data-l="-" aria-label="Zoom out">−</button><button type="button" data-l="0">Fit</button><button type="button" data-l="x">Close</button></div><img src="${src}" alt="${esc(alt)}" draggable="false">`;light.showModal();const im=$('img',light);let k=1,f=1,x=0,y=0;const pt=new Map;let pd=0;const put=()=>{im.style.transform=`translate(calc(-50% + ${x}px),calc(-50% + ${y}px)) scale(${k})`};const fit=()=>{f=k=Math.min(innerWidth/im.naturalWidth,innerHeight/im.naturalHeight);x=y=0;put()};im.complete&&im.naturalWidth?fit():im.onload=fit;const z=(m,cx=innerWidth/2,cy=innerHeight/2)=>{const n=Math.min(Math.max(k*m,f*.8),4),r=n/k;x=(cx-innerWidth/2)*(1-r)+x*r;y=(cy-innerHeight/2)*(1-r)+y*r;k=n;put()};
 light.onwheel=e=>{e.preventDefault();z(Math.exp(-e.deltaY*.0015),e.clientX,e.clientY)};im.ondblclick=e=>k>f*1.5?fit():z(2.500,e.clientX,e.clientY);im.onpointerdown=e=>{im.setPointerCapture(e.pointerId);pt.set(e.pointerId,[e.clientX,e.clientY]);if(pt.size===2){const[a,b]=[...pt.values()];pd=Math.hypot(a[0]-b[0],a[1]-b[1])}};im.onpointermove=e=>{const o=pt.get(e.pointerId);if(!o)return;const n=[e.clientX,e.clientY];pt.set(e.pointerId,n);if(pt.size===2){const[a,b]=[...pt.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]);z(d/pd,(a[0]+b[0])/2,(a[1]+b[1])/2);pd=d}else{x+=n[0]-o[0];y+=n[1]-o[1];put()}};im.onpointerup=im.onpointercancel=e=>pt.delete(e.pointerId);light.onclick=e=>{const l=e.target.dataset.l;if(l==='x'||e.target===light)light.close();if(l==='+')z(1.4);if(l==='-')z(1/1.4);if(l==='0')fit()}}
/* Comparison stays available as a compact strip, with room reserved below the page. */
let cmpCollapsed=!!store.get('cmp-collapsed',false);
function comparisonSpace(){
  const t=$('#tray');
  const bottom=parseFloat(getComputedStyle(t).bottom)||16;
  document.documentElement.style.setProperty('--comparison-space',!t.hidden?Math.ceil(t.getBoundingClientRect().height+bottom+16)+'px':'0px');
}
function toggleCmp(id){
  if(cmp.includes(id))cmp=cmp.filter(x=>x!==id);
  else{if(cmp.length>=3)cmp.shift();cmp.push(id);snd('on');}
  store.set('cmp',cmp);tray();
}
function tray(){
  const t=$('#tray'),focused=t.contains(document.activeElement)?document.activeElement:null,focusId=focused?.id,focusItem=focused?.dataset.cmp;
  t.hidden=!cmp.length;t.dataset.collapsed=String(cmpCollapsed);t.setAttribute('role','region');t.setAttribute('aria-label','Vehicle comparison');
  t.innerHTML=`<div class="cmp-items" id="cmp-items" ${cmpCollapsed?'hidden':''}>`+cmp.map(i=>`<button type="button" class="rm" data-cmp="${i}" title="Remove ${esc(label(E[i]))}" aria-label="Remove ${esc(label(E[i]))} from comparison"><img src="${eqImg(i,1)}" alt=""><span aria-hidden="true">×</span></button>`).join('')+`</div><div class="cmp-actions"><button type="button" class="btn" id="cmp-go" ${cmpCollapsed?'hidden':''} ${cmp.length<2?'disabled':''}>${cmp.length<2?'Pick another':`Compare ${cmp.length}`}</button><button type="button" class="link" id="cmp-toggle" aria-controls="cmp-items" aria-expanded="${!cmpCollapsed}">${cmpCollapsed?`Comparison (${cmp.length})`:'Collapse'}</button><button type="button" class="link" id="cmp-clear">Clear all</button></div>`;
  $$('[data-cmp]').forEach(b=>{const on=cmp.includes(b.dataset.cmp);if(b.dataset.words)b.textContent=on?'Remove from comparison':'Compare';if(!b.classList.contains('rm')){b.classList.toggle('on',on);b.setAttribute('aria-pressed',String(on));}});
  $('#cmp-toggle').onclick=()=>{cmpCollapsed=!cmpCollapsed;store.set('cmp-collapsed',cmpCollapsed);tray();};
  $('#cmp-clear').onclick=()=>{cmp=[];store.set('cmp',cmp);tray();$('#main').focus({preventScroll:true});toast('Comparison cleared');};
  $('#cmp-go').onclick=()=>{
    const a=cmp.map(i=>E[i]);if(a.length<2)return;
    side.style.width='min(1080px,100vw)';
    panel('Comparison',`<div class="scroll"><table class="cmp"><thead><tr><th></th>${a.map(e=>`<th><img src="${eqImg(e.id,1)}" alt=""><a href="#equip-${e.id}"><b style="color:var(--white)">${esc(label(e))}</b></a></th>`).join('')}</tr></thead><tbody>${[['Role',e=>e.role],['Class',e=>e.cls],['Manufacturer',e=>e.maker||'Not established'],['Operators',e=>e.ops.map(o=>fac(o).short).join(', ')||'Not established'],['Size class',e=>MW[e.mass]||'Not established'],['Record',e=>e.status==='proposed'?'Proposed':'Established'],['3D model',e=>e.model?'Available':'Not yet'],['Notes',e=>e.text]].map(r=>`<tr><th scope="row">${r[0]}</th>${a.map(e=>`<td>${esc(r[1](e))}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`);
  };
  requestAnimationFrame(comparisonSpace);
  if(focused){
    const next=(focusId&&document.getElementById(focusId))||(focusItem&&$(`[data-cmp="${focusItem}"]`,t))||$('#cmp-toggle');
    if(!t.hidden)next?.focus({preventScroll:true});else $('#main').focus({preventScroll:true});
  }
}
if(typeof ResizeObserver==='function')new ResizeObserver(comparisonSpace).observe($('#tray'));
addEventListener('resize',comparisonSpace,{passive:true});
side.addEventListener('close',()=>{side.style.width='';side.oninput=null});
/* random */
function random(k){const a=k==='file'?HOA.people.map(p=>'file-'+p.id):[...HOA.people.map(p=>'file-'+p.id),...HOA.equipment.map(e=>'equip-'+e.id),...HOA.nations.map(n=>'nation-'+n.id),...HOA.companies.map(n=>'company-'+n.id)];location.hash=a[Math.floor(Math.random()*a.length)]}
/* Hangar: modal focus stays inside the view, while native part dialogs retain their own focus. */
let hangar=null,hgTry=0,hgLoad=null,hgEpoch=0,hgSession=null,nextHangarOpener=null;
function noHangar(id,why,kind='inspect'){
  const h=$('#hangar');
  const tour=kind==='tour',name=tour?BT[id].name:label(E[id]);
  h.innerHTML=`<div class="hg-l fail"><img src="${tour?baseImg(BT[id].siteId):eqImg(id)}" alt="${esc(name)}, artwork"><div><h2>The 3D view did not open</h2><p>${why}</p><p class="row"><button type="button" class="btn" data-again>Try again</button><a class="btn ghost" href="#${tour?'base':'equip'}-${id}">Back to the record</a></p></div></div>`;
  $('[data-again]',h).onclick=()=>{if(!hangar)hgTry++;openHangar(id,kind);};$('[data-again]',h).focus();
}
async function openHangar(id,kind='inspect'){
  const tour=kind==='tour',name=tour?BT[id].name:label(E[id]);
  const h=$('#hangar'),epoch=++hgEpoch,mine=()=>epoch===hgEpoch&&!h.hidden&&location.hash==='#'+kind+'-'+id;
  Eng.stop();Fx.stop();
  if(h.hidden){
    const active=nextHangarOpener||document.activeElement;nextHangarOpener=null;
    hgSession={opener:active,page:here,id,overflow:document.body.style.overflow,background:$$('#masthead,#main,#foot,#tray').map(el=>({el,inert:el.inert}))};
    closeMenu(false);h.hidden=false;
    h.setAttribute('role','dialog');h.setAttribute('aria-modal','true');h.tabIndex=-1;
    h.focus({preventScroll:true});
    hgSession.background.forEach(({el})=>{el.inert=true;});
    document.body.style.overflow='hidden';
  }
  h.setAttribute('aria-label',tour?'Walk through '+name:'Inspect '+name+' in 3D');
  document.title=(tour?'Exploring ':'Inspecting ')+name+' | Horizon of Aces';
  if(!hangar){
    h.innerHTML=Doors.html(tour?'base':E[id].model?.env);$('.hg-l i',h)?.style.setProperty('--p','8%');
    try{
      hgLoad=hgLoad||import(new URL('js/viewer.js?v=20261229-hangar-interior'+(hgTry?'&try='+hgTry:''),document.baseURI).href);
      hangar=await hgLoad;
    }catch(e){hgLoad=null;console.error(e);if(mine())noHangar(id,'The viewer could not be loaded. Check the connection and try again.',kind);return;}
  }
  if(mine())try{if(tour)await hangar.openBase(h,id);else await hangar.open(h,E[id]);}catch(e){console.error('hangar',e);if(mine())noHangar(id,'This browser could not start its 3D graphics. The record and artwork still work.',kind);}
}
window.toList=toList;
window.leaveHangar=()=>{if(location.hash.startsWith('#tour-')){location.hash='base-'+location.hash.slice(6);return;}let l=lastPage.slice(1);if(l.startsWith('equip-')&&location.hash.startsWith('#inspect-'))l='equip-'+location.hash.slice(9);location.hash=l&&!l.startsWith('inspect')&&!l.startsWith('tour')&&!l.startsWith('file')?l:'armaments';};
function closeHangar(){
  document.title=window.pageTitle||document.title;
  const h=$('#hangar');if(h.hidden)return;
  const epoch=++hgEpoch,saved=hgSession,destination=location.hash;hgSession=null;
  const active=document.activeElement,needsFocus=h.contains(active)||active===document.body;
  Fx.stop();Deck.closeDialog?.();if($('#part').open)$('#part').close();
  try{hangar?.close?.();}catch(e){console.warn('hangar',e);}
  h.hidden=true;h.removeAttribute('aria-modal');
  saved?.background.forEach(({el,inert})=>{el.inert=inert;});
  document.body.style.overflow=saved?.overflow||'';
  requestAnimationFrame(()=>{
    if(epoch!==hgEpoch||!h.hidden||location.hash!==destination||document.querySelector('dialog[open]'))return;
    const a=document.activeElement;
    if(!needsFocus&&a!==document.body&&a!==h)return;
    if(a!==document.body&&a!==h&&!h.contains(a)&&a!==active)return;
    const samePage=parse(location.hash)?.key===saved?.page,opener=samePage&&saved?.opener;
    if(opener?.isConnected&&!opener.closest('[hidden],[inert]')&&opener.getClientRects().length)opener.focus({preventScroll:true});
    else $('#main').focus({preventScroll:true});
  });
}
document.addEventListener('keydown',e=>{
  const h=$('#hangar');
  if(e.key!=='Tab'||e.ctrlKey||e.metaKey||e.altKey||h.hidden||document.querySelector('dialog[open]'))return;
  const options=$$('a[href],button,input,select,textarea,[tabindex]',h).filter(el=>!el.disabled&&el.tabIndex>=0&&!el.closest('[hidden],[inert]')&&el.getClientRects().length&&getComputedStyle(el).visibility!=='hidden');
  if(!options.length){e.preventDefault();h.focus({preventScroll:true});return;}
  const first=options[0],last=options[options.length-1],a=document.activeElement;
  if(e.shiftKey&&(a===first||a===h||!h.contains(a))){e.preventDefault();last.focus();}
  else if(!e.shiftKey&&(a===last||a===h||!h.contains(a))){e.preventDefault();first.focus();}
},true);
/* delegated clicks */
document.addEventListener('click',e=>{const c=s=>e.target.closest(s);const inspect=c('[data-inspect],a[href^="#inspect-"],a[href^="#tour-"]');if(inspect&&$('#hangar').hidden&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.altKey)nextHangarOpener=inspect;let b;if(b=c('[data-pin]')){e.preventDefault();togglePin(b.dataset.pin)}else if(b=c('[data-cmp]')){e.preventDefault();toggleCmp(b.dataset.cmp)}else if(b=c('[data-cancel-hangar]')){e.preventDefault();window.leaveHangar();}else if(b=c('[data-inspect]'))location.hash='inspect-'+b.dataset.inspect;else if(b=c('[data-zoom]'))openLight(b.dataset.zoom,b.dataset.alt);else if(b=c('[data-copy]'))copyLink(b.dataset.copy);else if(b=c('[data-random]'))random(b.dataset.random)});
/* Mobile navigation and keyboard shortcuts. */
const nav=$('#nav'),menuButton=$('#b-menu');
function closeMenu(restore=false){
  const was=nav.classList.contains('open');nav.classList.remove('open');menuButton.setAttribute('aria-expanded','false');
  if(was&&restore){const target=menuButton.getClientRects().length?menuButton:$('a[aria-current="page"]',nav);target?.focus({preventScroll:true});}
  return was;
}
$('#b-search').onclick=openFind;$('#b-pins').onclick=openPins;$('#b-prefs').onclick=openPrefs;$('#b-sound').onclick=()=>Mix.toggle();Mix.paint();$('#b-music').onclick=()=>Deck.show(!Deck.open);$('#f-random').onclick=()=>random();$('#f-keys').onclick=openKeys;
menuButton.onclick=e=>{const open=nav.classList.toggle('open');e.currentTarget.setAttribute('aria-expanded',String(open));if(open&&e.detail===0)($('a[aria-current="page"]',nav)||$('a',nav))?.focus({preventScroll:true});};
document.addEventListener('pointerdown',e=>{if(nav.classList.contains('open')&&!nav.contains(e.target)&&!menuButton.contains(e.target))closeMenu(nav.contains(document.activeElement));},true);
nav.addEventListener('click',e=>{const a=e.target.closest('a[href]');if(a)closeMenu(parse(a.getAttribute('href'))?.key===here);});
let menuWidth=innerWidth;
addEventListener('resize',()=>{if(innerWidth!==menuWidth){menuWidth=innerWidth;closeMenu(nav.contains(document.activeElement));}},{passive:true});
function editing(el){return !!(el?.isContentEditable||el?.closest?.('input,select,textarea,form,[role="textbox"],[role="combobox"],[role="slider"]'));}
document.addEventListener('keydown',e=>{
  if(e.defaultPrevented||e.isComposing)return;
  const hg=!$('#hangar').hidden,dl=!!document.querySelector('dialog[open]');
  if(e.key==='Escape'&&!dl){
    if(closeMenu(true)){e.preventDefault();return;}
    if(hg){e.preventDefault();leaveHangar();return;}
  }
  if(e.repeat||editing(document.activeElement))return;
  if(e.ctrlKey||e.metaKey){if(e.key.toLowerCase()==='k'&&!dl){e.preventDefault();openFind();}return;}
  if(e.altKey||document.documentElement.dataset.boot!=='done')return;
  if((e.key==='s'||e.key==='S')&&!dl){Mix.toggle();return;}
  if(hg||dl)return;
  const k=e.key;
  if(k==='/'){e.preventDefault();openFind();}
  else if(k==='?')openKeys();
  else if(k==='p'||k==='P')openPins();
  else if(k==='m'||k==='M')Deck.show(!Deck.open,true);
  else if(k==='r'||k==='R')random();
  else if((k==='b'||k==='B')&&here.startsWith('equip-'))toList(here.slice(6));
  else if((k==='ArrowLeft'||k==='ArrowRight')&&here.startsWith('equip-')){e.preventDefault();location.hash='equip-'+equipNear(here.slice(6))[k==='ArrowLeft'?0:1].id;}
  else if(k===' '&&Deck.open&&(document.activeElement===document.body||document.activeElement===$('#main'))){e.preventDefault();Deck.toggle();}
  else if(/^[1-9]$/.test(k)){const page=Object.keys(TITLES)[Number(k)-1];if(page)location.hash=page;}
});
/* a picture that does not arrive is replaced by a marked plate of the same shape, and its description stays */
const NOPIC='data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 180"><rect width="320" height="180" fill="#28323a"/><path d="M0 0L320 180M320 0L0 180" stroke="#3a4650" stroke-width="2"/><rect x="74" y="72" width="172" height="36" fill="#28323a"/><text x="160" y="96" fill="#a9b7bf" font-family="sans-serif" font-size="15" text-anchor="middle">Picture not available</text></svg>');
addEventListener('error',e=>{const i=e.target;if(i?.tagName==='IMG'&&!i.dataset.err){i.dataset.err=1;i.removeAttribute('srcset');i.src=NOPIC}},true);
addEventListener('hashchange',go);tray();paintPins();go();
