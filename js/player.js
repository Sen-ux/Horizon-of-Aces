/* Compact, in-flow music deck. One persistent audio element; closing the strip
   never reloads the track. Native playback keeps browser autoplay rules intact. */
'use strict';
const Deck=window.Deck=(()=>{
 const d=$('#deck'),au=$('#audio'),button=$('#b-music'),list=HOA.tracks.map(t=>({...t}));
 let i=0,open=false,low=false,dt=0,autoPending=list.length>0,ready=false,pendingSeek=0,lastSave=0,forgetResume=false;
 let vol=Math.max(0,Math.min(1,Number(store.get('vol',.55))||0)),shuffle=!!store.get('shuffle',false),rep=store.get('repeat','all'),follow=!!store.get('follow',false);
 if(!['all','one','off'].includes(rep))rep='all';
 const I={
  play:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>',
  pause:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5h4v14H7zM14 5h4v14h-4z"/></svg>',
  prev:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 5v14l-9-7zM5 5h3v14H5z"/></svg>',
  next:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 5v14l9-7zM16 5h3v14h-3z"/></svg>',
  vol:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9z"/></svg>'
 };
 const fmt=s=>Number.isFinite(s)?Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0'):'0:00';
 const playing=()=>!au.paused&&!au.ended;
 function put(){
  au.muted=Mix.off;
  const to=vol*(low?.25:1);
  clearInterval(dt);
  if(document.hidden||au.paused){au.volume=to;return}
  const from=au.volume;let k=0;
  dt=setInterval(()=>{k++;au.volume=Math.max(0,Math.min(1,from+(to-from)*k/8));if(k>=8)clearInterval(dt)},30)
 }
 d.innerHTML='<div class="dk-strip">'+
  '<button type="button" data-d="prev" aria-label="Previous track" title="Previous track">'+I.prev+'</button>'+
  '<button type="button" class="dk-play" data-d="play" aria-label="Play" title="Play">'+I.play+'</button>'+
  '<button type="button" data-d="next" aria-label="Next track" title="Next track">'+I.next+'</button>'+
  '<select class="dk-track" id="dk-track" aria-label="Soundtrack selection">'+
  (list.length?list.map((q,k)=>'<option value="'+k+'">'+esc(q.title)+'</option>').join(''):'<option>No music loaded</option>')+'</select>'+
  '<div class="dk-seek"><span class="dk-time" id="dk-a">0:00</span><input type="range" id="dk-s" min="0" max="1000" value="0" aria-label="Track position"><span class="dk-time" id="dk-b">0:00</span></div>'+
  '<label class="dk-volume">'+I.vol+'<input type="range" id="dk-v" min="0" max="100" aria-label="Music volume"></label></div>';
 const playButton=$('[data-d=play]',d),select=$('#dk-track',d),seek=$('#dk-s',d),volume=$('#dk-v',d),clockA=$('#dk-a',d),clockB=$('#dk-b',d);
 function progress(){
  const duration=Number.isFinite(au.duration)?au.duration:0;
  if(!seek.matches(':active'))seek.value=duration?Math.round(au.currentTime/duration*1000):0;
  seek.disabled=!duration;clockA.textContent=fmt(au.currentTime);clockB.textContent=fmt(duration);
 }
 function sync(){
  const on=playing(),t=list[i];
  playButton.innerHTML=on?I.pause:I.play;
  playButton.setAttribute('aria-label',on?'Pause':'Play');playButton.title=on?'Pause':'Play';
  button.dataset.playing=String(on&&!Mix.off);
  button.title=(t?t.title+' | ':'')+(open?'Collapse music':'Expand music')+' (M)';
  select.value=String(i);select.title=t?t.title:'';select.disabled=!list.length;
  d.querySelectorAll('button').forEach(x=>x.disabled=!list.length);
  volume.value=String(Math.round(vol*100));progress();
 }
 function save(force=false){
  if(forgetResume||!list[i])return;
  const now=Date.now();if(!force&&now-lastSave<4000)return;
  const time=ready?au.currentTime:pendingSeek;
  if(!Number.isFinite(time))return;
  store.set('music-resume',{src:list[i].src,time:Math.max(0,time)});lastSave=now
 }
 function load(k,play=false,at=0){
  if(!list.length)return;
  i=(k+list.length)%list.length;ready=false;pendingSeek=Math.max(0,Number(at)||0);
  au.src=list[i].src;au.load();save(true);sync();
  if('mediaSession'in navigator){try{
   navigator.mediaSession.metadata=new MediaMetadata({title:list[i].title,artist:list[i].artist||'Horizon of Aces',album:'Horizon of Aces'});
   navigator.mediaSession.setActionHandler('nexttrack',()=>step(1));
   navigator.mediaSession.setActionHandler('previoustrack',()=>step(-1));
   navigator.mediaSession.setActionHandler('play',()=>start());
   navigator.mediaSession.setActionHandler('pause',()=>{autoPending=false;au.pause();save(true)})
  }catch(e){}}
  if(play)start()
 }
 function start(automatic=false){
  if(!list[i])return Promise.resolve(false);
  if(!automatic)autoPending=false;
  if(!au.getAttribute('src'))au.src=list[i].src;
  return au.play().then(()=>{autoPending=false;sync();return true},err=>{
   if(automatic){if(err?.name!=='NotAllowedError'&&err?.name!=='AbortError')autoPending=false}
   else if(err?.name!=='AbortError')toast('That song could not be played');
   sync();return false
  })
 }
 function unlock(e){
  if(!autoPending||!au.paused||!e.isTrusted)return;
  if(e.type==='keydown'&&(e.repeat||e.ctrlKey||e.metaKey||e.altKey||['Shift','Control','Alt','Meta','Escape','Tab'].includes(e.key)||e.key.toLowerCase()==='s'))return;
  if(e.target?.closest?.('#deck,#b-sound,#s-mute'))return;
  if(e.type==='keydown'&&e.key===' '&&open)return;
  start(true)
 }
 document.addEventListener('click',unlock,true);
 document.addEventListener('keydown',unlock,true);
 function step(s){
  if(!list.length)return;
  if(shuffle&&list.length>2){let k;do{k=Math.floor(Math.random()*list.length)}while(k===i);load(k,true)}
  else load(i+s,true)
 }
 function toggle(){if(!list.length)return;autoPending=false;if(au.paused||au.ended){if(au.ended)au.currentTime=0;start()}else{au.pause();save(true)}}
 function show(v){
  open=!!v;
  if(!open&&d.contains(document.activeElement))button.focus({preventScroll:true});
  document.documentElement.dataset.musicOpen=String(open);
  d.setAttribute('aria-hidden',String(!open));d.inert=!open;
  button.setAttribute('aria-expanded',String(open));sync();
 }
 function level(x){
  const n=Number(x);if(!Number.isFinite(n))return;
  vol=Math.max(0,Math.min(1,n));store.set('vol',vol);clearInterval(dt);
  au.volume=vol*(low?.25:1);volume.value=String(Math.round(vol*100))
 }
 d.addEventListener('click',e=>{const b=e.target.closest('[data-d]');if(!b)return;const k=b.dataset.d;if(k==='play')toggle();if(k==='next')step(1);if(k==='prev'){if(au.currentTime>4){au.currentTime=0;save(true)}else step(-1)}});
 d.addEventListener('input',e=>{if(e.target===seek&&Number.isFinite(au.duration)){au.currentTime=Number(seek.value)/1000*au.duration;save(true)}if(e.target===volume)level(Number(volume.value)/100)});
 select.addEventListener('change',()=>{if(Number(select.value)!==i)load(Number(select.value),true)});
 au.addEventListener('loadedmetadata',()=>{
  if(pendingSeek>0&&Number.isFinite(au.duration)){
   try{au.currentTime=pendingSeek<au.duration-0.5?pendingSeek:0}catch(e){}
  }
  ready=true;pendingSeek=0;sync();save(true)
 });
 au.addEventListener('timeupdate',()=>{if(open)progress();save()});
 au.addEventListener('durationchange',()=>{if(open)progress()});
 au.addEventListener('play',()=>{Mix.active('music',true);sync()});
 au.addEventListener('pause',()=>{Mix.active('music',false);sync();save(true)});
 au.addEventListener('ended',()=>{if(rep==='one'){au.currentTime=0;start()}else if(i<list.length-1||rep==='all'||shuffle)step(1);else{Mix.active('music',false);sync();save(true)}});
 addEventListener('hashchange',()=>{if(!follow||au.paused)return;const r=parse(location.hash),c=r&&(r.over==='inspect'?'hangar':r.nav),k=list.findIndex(t=>t.cue===c);if(k>=0&&k!==i)load(k,true)});
 addEventListener('pagehide',()=>save(true));document.addEventListener('visibilitychange',()=>{if(document.hidden)save(true)});
 Mix.on(()=>{put();button.dataset.playing=String(playing()&&!Mix.off)});
 au.volume=vol;put();show(false);
 const saved=store.get('music-resume',null),k=list.findIndex(t=>t.src===saved?.src);
 if(list.length){load(k>=0?k:0,false,k>=0?saved.time:0);start(true)}
 return {show,toggle,level,duck(on){if(low!==on){low=on;put()}},
  get vol(){return vol},get open(){return open},get follow(){return follow},get shuffle(){return shuffle},get repeat(){return rep},
  setFollow(v){follow=!!v;store.set('follow',follow)},setShuffle(v){shuffle=!!v;store.set('shuffle',shuffle)},
  setRepeat(v){if(['all','one','off'].includes(v)){rep=v;store.set('repeat',v)}},
  clearResume(){forgetResume=true}
 }
})();
