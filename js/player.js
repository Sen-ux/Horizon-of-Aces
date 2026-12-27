/* Music deck. Reads HOA.tracks; also plays songs from the listener's own device for this visit only. Attempts playback on arrival, with a trusted-interaction fallback for autoplay restrictions. */
'use strict';
const Deck=window.Deck=(()=>{const d=$('#deck'),au=$('#audio');let list=HOA.tracks.map(t=>({...t})),i=0,ctx,an,buf,raf,shuffle=store.get('shuffle',false),rep=store.get('repeat','all'),follow=store.get('follow',true),open=false,vol=store.get('vol',.55),low=false,dt=0,autoPending=list.length>0,connecting=false;
/* the slider holds the listener's volume; ducking under an engine is kept apart from it */
const put=()=>{au.muted=Mix.off;const to=vol*(low?.25:1);clearInterval(dt);if(document.hidden||au.paused){au.volume=to;return}const a=au.volume;let k=0;dt=setInterval(()=>{k++;au.volume=Math.max(0,Math.min(1,a+(to-a)*k/8));if(k>=8)clearInterval(dt)},30)};
const I={play:'<svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>',pause:'<svg viewBox="0 0 24 24"><path d="M7 5h4v14H7zM14 5h4v14h-4z"/></svg>',next:'<svg viewBox="0 0 24 24"><path d="M6 5v14l9-7zM16 5h3v14h-3z"/></svg>',prev:'<svg viewBox="0 0 24 24"><path d="M18 5v14l-9-7zM5 5h3v14H5z"/></svg>',shuf:'<svg viewBox="0 0 24 24" style="fill:none;stroke:currentColor;stroke-width:2"><path d="M3 7h4l10 10h4M3 17h4l3-3M14 10l3-3h4M18 4l3 3-3 3M18 14l3 3-3 3"/></svg>',rep:'<svg viewBox="0 0 24 24" style="fill:none;stroke:currentColor;stroke-width:2"><path d="M4 11V8h14M15 5l3 3-3 3M20 13v3H6M9 19l-3-3 3-3"/></svg>',vol:'<svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9z"/></svg>',min:'<svg viewBox="0 0 24 24" style="fill:none;stroke:currentColor;stroke-width:2"><path d="M6 10l6 6 6-6"/></svg>',x:'<svg viewBox="0 0 24 24" style="fill:none;stroke:currentColor;stroke-width:2"><path d="M6 6l12 12M18 6L6 18"/></svg>'};
const fmt=s=>isFinite(s)?`${Math.floor(s/60)}:${String(Math.floor(s%60)).padStart(2,'0')}`:'0:00';au.volume=vol;Mix.on(put);
function ui(){const t=list[i],on=!au.paused&&t;d.innerHTML=`<div class="dk-top"><button type="button" class="dk-play" data-d="play" ${t?'':'disabled'} aria-label="${on?'Pause':'Play'}">${on?I.pause:I.play}</button><div><b>${t?esc(t.title):'No score loaded'}</b><span>${t?esc(t.artist||'Unknown composer'):'The deck is ready for music'}</span></div><div style="display:flex"><button type="button" data-d="min" aria-label="${d.classList.contains('min')?'Expand':'Shrink'} player">${I.min}</button><button type="button" data-d="close" aria-label="Close player">${I.x}</button></div></div>
 <div class="dk-body">${t?`<canvas aria-hidden="true"></canvas><div class="dk-seek"><span id="dk-a">0:00</span><input type="range" id="dk-s" min="0" max="1000" value="0" aria-label="Position"><span id="dk-b">${fmt(au.duration)}</span></div><div class="dk-ctl"><button type="button" data-d="shuf" aria-pressed="${shuffle}" aria-label="Shuffle">${I.shuf}</button><button type="button" data-d="prev" aria-label="Previous song">${I.prev}</button><button type="button" data-d="next" aria-label="Next song">${I.next}</button><button type="button" data-d="rep" aria-pressed="${rep!=='off'}" aria-label="Repeat: ${rep}" title="Repeat: ${rep}">${I.rep}${rep==='one'?'<small style="position:absolute;font-size:9px;margin:22px 0 0 14px">1</small>':''}</button><input type="range" id="dk-v" min="0" max="100" value="${Math.round(vol*100)}" aria-label="Volume"></div><ul class="dk-list">${list.map((q,k)=>`<li><button type="button" data-t="${k}" class="${k===i?'on':''}"><span>${esc(q.title)}</span><span class="dim">${esc(q.cue?(TITLES[q.cue]||q.cue):q.local?'This device':'')}</span></button></li>`).join('')}</ul><div style="padding:9px 14px;display:flex;justify-content:space-between;gap:10px;align-items:center;font-size:.85rem"><label class="link" style="cursor:pointer">Add songs from this device<input type="file" accept="audio/*" multiple hidden></label>${list.some(q=>q.cue)?`<label><input type="checkbox" data-d="follow" ${follow?'checked':''}> Follow pages</label>`:''}</div>`:`<div class="dk-empty"><p>No songs have been recorded for Horizon of Aces yet. When they are, they appear here and can follow you from page to page.</p><p class="dim">To add one: place the file in assets/audio and list it in data/tracks.js.</p><label class="btn ghost" style="cursor:pointer">Try it with a song from this device<input type="file" accept="audio/*" multiple hidden></label></div>`}</div>`;
 const f=$('input[type=file]',d);f.onchange=()=>{const a=[...f.files].map(x=>({title:x.name.replace(/\.[^.]+$/,''),artist:'From this device',src:URL.createObjectURL(x),local:1}));if(a.length){const n=list.length;list.push(...a);load(n,1)}};viz()}
function load(k,play){if(!list.length)return;i=(k+list.length)%list.length;au.src=list[i].src;au.load();if(play)start();else ui();if('mediaSession'in navigator){try{navigator.mediaSession.metadata=new MediaMetadata({title:list[i].title,artist:list[i].artist||'Horizon of Aces',album:'Horizon of Aces'});navigator.mediaSession.setActionHandler('nexttrack',()=>step(1));navigator.mediaSession.setActionHandler('previoustrack',()=>step(-1))}catch(e){}}}
/* Leave native playback intact until a trusted gesture unlocks Web Audio.
   Connecting a suspended AudioContext would otherwise silence an allowed autoplay. */
function enableAnalyser(){
 if(!location.protocol.startsWith("http")||connecting)return;
 try{
  if(an){if(ctx.state==="suspended")ctx.resume().catch(()=>{});return}
  const AudioCtx=window.AudioContext||window.webkitAudioContext;
  if(!AudioCtx)return;
  if(!ctx)ctx=new AudioCtx();
  connecting=true;
  const connect=()=>{if(ctx.state!=="running"||an)return;const a=ctx.createAnalyser();a.fftSize=256;ctx.createMediaElementSource(au).connect(a);a.connect(ctx.destination);an=a;buf=new Uint8Array(an.frequencyBinCount);if(open)viz()};
  if(ctx.state==="running"){try{connect()}finally{connecting=false}}
  else ctx.resume().then(connect).catch(()=>{}).finally(()=>{connecting=false});
 }catch(e){connecting=false}
}
function start(automatic=false){
 if(!list[i])return Promise.resolve(false);
 if(!automatic){autoPending=false;enableAnalyser()}
 if(!au.getAttribute("src"))au.src=list[i].src;
 return au.play().then(()=>{autoPending=false;ui();return true},err=>{
  if(automatic){if(err?.name!=="NotAllowedError"&&err?.name!=="AbortError")autoPending=false}
  else {if(err?.name!=="AbortError")toast("That song could not be played");ui()}
  return false
 });
}
/* Capturing a genuine click or keypress supplies the permission some browsers
   require. Explicit deck playback controls retain their own click handling. */
function unlockMusic(e){
 if(!e.isTrusted)return;
 if(e.type==="keydown"&&(e.repeat||e.ctrlKey||e.metaKey||e.altKey||["Shift","Control","Alt","Meta","Escape","Tab"].includes(e.key)))return;
 enableAnalyser();
 if(!autoPending||!au.paused)return;
 const target=e.target;
 if(target?.closest?.("#deck [data-d],#deck [data-t],#deck input,#b-sound"))return;
 if(e.type==="keydown"&&((e.key===" "&&open)||e.key.toLowerCase()==="s"))return;
 start(true)
}
document.addEventListener("click",unlockMusic,true);
document.addEventListener("keydown",unlockMusic,true);
const step=s=>{if(shuffle&&list.length>2){let k;do k=Math.floor(Math.random()*list.length);while(k===i);load(k,1)}else load(i+s,1)};
function viz(){cancelAnimationFrame(raf);if(!open)return;const c=$('canvas',d);if(!c)return;const x=c.getContext('2d');const f=()=>{raf=requestAnimationFrame(f);if(!open||document.hidden)return;const W=c.clientWidth*2,H=c.clientHeight*2,n=48;if(c.width!==W||c.height!==H){c.width=W;c.height=H}else x.clearRect(0,0,W,H);if(an)an.getByteFrequencyData(buf);x.fillStyle='#d8a441';for(let k=0;k<n;k++){const v=an&&!au.paused&&!calm()?buf[Math.floor(Math.pow(k/n,1.6)*90)+1]/255:0,h=Math.max(3,v*H*.86);x.fillRect(k*W/n+2,(H-h)/2,W/n-5,h)}if(au.paused||calm())cancelAnimationFrame(raf)};f()}
au.ontimeupdate=()=>{const s=$('#dk-s',d);if(s&&!s.matches(':active')){s.value=au.duration?au.currentTime/au.duration*1000:0;$('#dk-a',d).textContent=fmt(au.currentTime);$('#dk-b',d).textContent=fmt(au.duration)}};au.onended=()=>{if(rep==='one'){au.currentTime=0;start()}else if(i<list.length-1||rep==='all'||shuffle)step(1);else ui()};au.onplay=au.onpause=()=>{Mix.active('music',!au.paused);ui()};
d.addEventListener('click',e=>{const b=e.target.closest('[data-d],[data-t]');if(!b)return;if(b.dataset.t!==undefined){load(+b.dataset.t,1);return}const k=b.dataset.d;if(k==='play')toggle();if(k==='next')step(1);if(k==='prev')au.currentTime>4?au.currentTime=0:step(-1);if(k==='shuf'){shuffle=!shuffle;store.set('shuffle',shuffle);ui()}if(k==='rep'){rep={all:'one',one:'off',off:'all'}[rep];store.set('repeat',rep);ui()}if(k==='min'){d.classList.toggle('min');ui()}if(k==='close')show(false);if(k==='follow'){follow=b.checked;store.set('follow',follow)}});
d.addEventListener('input',e=>{if(e.target.id==='dk-s'&&au.duration)au.currentTime=e.target.value/1000*au.duration;if(e.target.id==='dk-v')level(e.target.value/100)});
const toggle=()=>{if(!list.length)return show(true);au.paused?start():au.pause()};
function show(v){open=v;d.hidden=!v;$('#b-music').setAttribute('aria-expanded',v);if(v)ui();else cancelAnimationFrame(raf)}
addEventListener('hashchange',()=>{if(!follow||au.paused)return;const r=parse(location.hash),c=r&&(r.over==='inspect'?'hangar':r.nav),k=list.findIndex(t=>t.cue===c);if(k>=0&&k!==i)load(k,1)});
const level=x=>{vol=x;store.set('vol',vol);clearInterval(dt);au.volume=vol*(low?.25:1)};put();
/* Begin the soundtrack as soon as the deck initializes, including during the intro. */
if(list.length){load(0,0);start(true)}
return{show,toggle,level,duck(on){if(low!==on){low=on;put()}},get vol(){return vol},get open(){return open}}})();
