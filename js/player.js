/* Soundtrack desk. One persistent audio element; the same controls work in the
   header and in the hangar's native dialog. Navigation never reloads a song. */
'use strict';
const Deck=window.Deck=(()=>{
 const host=$('#deck'),au=$('#audio'),button=$('#b-music'),tracks=HOA.tracks.map(t=>({...t}));
 let index=0,inline=false,dialog=null,opener=null,ducked=false,fade=0,ready=false,pendingSeek=0,lastSave=0,forgetResume=false;
 let autoPending=tracks.length>0,loading=false,failed=false,playRequest=0;
 let volume=clamp(store.get('vol',.55)),lastVolume=volume||.55,musicMuted=!!store.get('music-muted',false);
 let shuffle=!!store.get('shuffle',false),repeat=store.get('repeat','all'),follow=!!store.get('follow',false);
 if(!['all','one','off'].includes(repeat))repeat='all';
 const icon={
  play:'<path d="M8 5v14l11-7z"/>',pause:'<path d="M7 5h4v14H7zM14 5h4v14h-4z"/>',
  prev:'<path d="M18 5v14l-9-7zM5 5h3v14H5z"/>',next:'<path d="M6 5v14l9-7zM16 5h3v14h-3z"/>',
  sound:'<path d="M4 9v6h4l5 4V5L8 9z"/><path class="line" d="M16 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>',
  mute:'<path d="M4 9v6h4l5 4V5L8 9z"/><path class="line" d="m17 9 5 6m0-6-5 6"/>',
  down:'<path class="line" d="m6 9 6 6 6-6"/>',close:'<path class="line" d="m6 6 12 12m0-12L6 18"/>'
 };
 const svg=k=>'<svg viewBox="0 0 24 24" aria-hidden="true">'+icon[k]+'</svg>';
 const fmt=s=>Number.isFinite(s)?Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0'):'0:00';
 function clamp(v){const n=Number(v);return Number.isFinite(n)?Math.max(0,Math.min(1,n)):.55}
 const playing=()=>!au.paused&&!au.ended;
 const isOpen=()=>inline||!!dialog?.open;
 const panel=document.createElement('div');panel.className='dk-panel';
 panel.innerHTML='<div class="dk-strip">'+
  '<div class="dk-transport" role="group" aria-label="Music playback"><button type="button" data-d="prev" aria-label="Previous track" title="Previous track">'+svg('prev')+'</button><button type="button" class="dk-play" data-d="play" aria-label="Play music" title="Play music">'+svg('play')+'</button><button type="button" data-d="next" aria-label="Next track" title="Next track">'+svg('next')+'</button></div>'+
  '<label class="dk-now" for="dk-track"><span class="dk-kicker">Soundtrack <span id="dk-number"></span></span><select class="dk-track" id="dk-track" aria-label="Soundtrack selection">'+(tracks.length?tracks.map((t,i)=>'<option value="'+i+'">'+esc(t.title)+'</option>').join(''):'<option>No music loaded</option>')+'</select></label>'+
  '<div class="dk-seek"><span class="dk-time" id="dk-a">0:00</span><input type="range" id="dk-s" min="0" max="0" step="1" value="0" aria-label="Track position" disabled><span class="dk-time" id="dk-b">0:00</span></div>'+
  '<div class="dk-volume"><button type="button" data-d="mute" aria-label="Mute music" title="Mute music">'+svg('sound')+'</button><input type="range" id="dk-v" min="0" max="100" step="1" aria-label="Music volume"></div>'+
  '<button type="button" class="dk-collapse" data-d="close" aria-label="Collapse music player" title="Collapse music player">'+svg('down')+'</button></div>'+
  '<div class="dk-footer"><span class="dk-status" id="dk-status" role="status" aria-live="polite"></span><details class="dk-options"><summary>Playback options</summary><div class="dk-options-body"><button type="button" data-d="shuffle" aria-pressed="false">Shuffle</button><button type="button" data-d="repeat">Loop playlist</button><label><input type="checkbox" id="dk-follow"> Match music to page</label><span>Music keeps its place when you close the player.</span></div></details></div>';
 host.append(panel);
 const playButton=$('[data-d=play]',panel),muteButton=$('[data-d=mute]',panel),collapse=$('[data-d=close]',panel),select=$('#dk-track',panel),seek=$('#dk-s',panel),volumeInput=$('#dk-v',panel),clockA=$('#dk-a',panel),clockB=$('#dk-b',panel),status=$('#dk-status',panel),number=$('#dk-number',panel),followInput=$('#dk-follow',panel),shuffleButton=$('[data-d=shuffle]',panel),repeatButton=$('[data-d=repeat]',panel);
 function height(){document.documentElement.style.setProperty('--deck-h',inline?Math.ceil(panel.getBoundingClientRect().height)+'px':'0px')}
 if(window.ResizeObserver)new ResizeObserver(height).observe(panel);
 addEventListener('resize',height,{passive:true});
 $('.dk-options',panel).addEventListener('toggle',height);
 function progress(){
  const duration=Number.isFinite(au.duration)?Math.max(0,au.duration):0,time=ready?au.currentTime:pendingSeek;
  seek.max=String(Math.floor(duration));seek.disabled=!duration;
  if(!seek.matches(':active'))seek.value=String(Math.floor(Math.min(duration,time||0)));
  seek.setAttribute('aria-valuetext',fmt(time)+' of '+fmt(duration));clockA.textContent=fmt(time);clockB.textContent=fmt(duration);
 }
 function stateText(){if(!tracks.length)return 'No soundtrack loaded';if(failed)return 'Track unavailable — choose another song';if(Mix.off)return 'All sound muted';if(musicMuted||volume===0)return 'Music muted';if(loading)return 'Loading soundtrack…';if(playing())return ducked?'Playing · lowered while engines run':'Playing · continues across pages';return autoPending?'Press play to start the soundtrack':'Paused · your place is saved'}
 function sync(){
  const on=playing(),track=tracks[index],muted=Mix.off||musicMuted||volume===0;
  playButton.innerHTML=svg(on?'pause':'play');playButton.setAttribute('aria-label',on?'Pause music':'Play music');playButton.title=on?'Pause music':'Play music';
  const muteLabel=Mix.off?'Unmute all sound':muted?'Unmute music':'Mute music';muteButton.innerHTML=svg(muted?'mute':'sound');muteButton.setAttribute('aria-label',muteLabel);muteButton.title=muteLabel;muteButton.setAttribute('aria-pressed',String(muted));
  button.dataset.playing=String(on&&!muted);button.dataset.state=failed?'error':muted?'muted':on?'playing':autoPending?'ready':'paused';
  button.setAttribute('aria-expanded',String(isOpen()));button.setAttribute('aria-label','Music player'+(track?': '+track.title:'')+', '+(muted?'muted':on?'playing':'paused'));
  button.title=(isOpen()?'Close music player':'Open music player')+' (M)'+(track?' · '+track.title:'');
  const short=$('.music-state',button);if(short)short.textContent=failed?'Unavailable':muted?'Muted':on?'Playing':autoPending?'Ready':'Paused';
  select.value=String(index);select.title=track?.title||'';select.disabled=!tracks.length;number.textContent=tracks.length?String(index+1).padStart(2,'0')+' / '+String(tracks.length).padStart(2,'0'):'';
  for(const el of [playButton,muteButton,select,shuffleButton,repeatButton,...panel.querySelectorAll('[data-d=prev],[data-d=next]')])el.disabled=!tracks.length;
  volumeInput.value=String(Math.round(volume*100));volumeInput.setAttribute('aria-valuetext',Math.round(volume*100)+' percent');
  shuffleButton.setAttribute('aria-pressed',String(shuffle));repeatButton.textContent=repeat==='one'?'Loop track':repeat==='off'?'Loop off':'Loop playlist';repeatButton.setAttribute('aria-label','Repeat: '+(repeat==='one'?'current track':repeat==='all'?'playlist':'off')+'. Change repeat mode');followInput.checked=follow;
  collapse.title=dialog?.open?'Close music player':'Collapse music player';collapse.setAttribute('aria-label',collapse.title);collapse.innerHTML=svg(dialog?.open?'close':'down');
  const text=stateText();if(status.textContent!==text)status.textContent=text;
  panel.dataset.playing=String(on&&!muted);progress();
 }
 function put(){
  au.muted=Mix.off||musicMuted;const target=volume*(ducked?.25:1);clearInterval(fade);
  if(document.hidden||au.paused){au.volume=target;return}
  const start=au.volume;let step=0;fade=setInterval(()=>{au.volume=clamp(start+(target-start)*++step/8);if(step>=8)clearInterval(fade)},30);
 }
 function save(force=false){
  if(forgetResume||!tracks[index])return;const now=Date.now();if(!force&&now-lastSave<4000)return;
  const time=ready?au.currentTime:pendingSeek;if(!Number.isFinite(time))return;
  store.set('music-resume',{src:tracks[index].src,time:Math.max(0,time)});lastSave=now;
 }
 function load(i,play=false,at=0){
  if(!tracks.length)return;playRequest++;index=(i+tracks.length)%tracks.length;ready=false;pendingSeek=Math.max(0,Number(at)||0);failed=false;loading=play;
  au.src=tracks[index].src;au.load();save(true);sync();
  if('mediaSession'in navigator){try{navigator.mediaSession.metadata=new MediaMetadata({title:tracks[index].title,artist:tracks[index].artist||'Horizon of Aces',album:'Horizon of Aces'});navigator.mediaSession.setActionHandler('nexttrack',()=>step(1));navigator.mediaSession.setActionHandler('previoustrack',()=>step(-1));navigator.mediaSession.setActionHandler('play',()=>start());navigator.mediaSession.setActionHandler('pause',()=>{autoPending=false;au.pause();save(true)})}catch(e){}}
  if(play)start();
 }
 function start(automatic=false){
  if(!tracks[index])return Promise.resolve(false);const request=++playRequest;
  if(!automatic)autoPending=false;failed=false;loading=true;sync();
  if(!au.getAttribute('src'))au.src=tracks[index].src;
  return au.play().then(()=>{if(request!==playRequest)return false;autoPending=false;loading=false;sync();return true},err=>{
   if(request!==playRequest)return false;loading=false;
   if(automatic){if(err?.name!=='NotAllowedError'&&err?.name!=='AbortError'){autoPending=false;failed=true}}
   else if(err?.name!=='AbortError'){failed=err?.name!=='NotAllowedError';toast(err?.name==='NotAllowedError'?'Press Play to allow music in this browser':'That song could not be played');}
   sync();return false;
  });
 }
 function unlock(e){
  if(!autoPending||!au.paused||!e.isTrusted)return;
  if(e.type==='keydown'&&(e.repeat||e.ctrlKey||e.metaKey||e.altKey||['Shift','Control','Alt','Meta','Escape','Tab'].includes(e.key)||e.key.toLowerCase()==='s'))return;
  if(e.target?.closest?.('#deck,#music-dialog,#b-sound,#s-mute'))return;
  if(e.type==='keydown'&&e.key===' '&&isOpen())return;start(true);
 }
 document.addEventListener('click',unlock,true);document.addEventListener('keydown',unlock,true);
 function step(direction){if(!tracks.length)return;if(shuffle&&tracks.length>2){let next;do{next=Math.floor(Math.random()*tracks.length)}while(next===index);load(next,true)}else load(index+direction,true)}
 function toggle(){if(!tracks.length)return;autoPending=false;if(au.paused||au.ended){if(au.ended)au.currentTime=0;start()}else{playRequest++;loading=false;au.pause();save(true)}}
 function closeDialog(){if(dialog?.open)dialog.close()}
 function show(value,focus=false){
  if(dialog?.open){if(!value)closeDialog();else playButton.focus({preventScroll:true});return}
  inline=!!value;if(!inline&&panel.contains(document.activeElement))button.focus({preventScroll:true});
  document.documentElement.dataset.musicOpen=String(inline);host.setAttribute('aria-hidden',String(!inline));host.inert=!inline;height();sync();
  if(inline&&focus)playButton.focus({preventScroll:true});
 }
 function openDialog(){
  if(dialog?.open){playButton.focus();return}
  opener=document.activeElement;show(false);
  if(!dialog){dialog=document.createElement('dialog');dialog.id='music-dialog';dialog.setAttribute('aria-label','Music player');document.body.append(dialog);
   dialog.addEventListener('close',()=>{host.append(panel);height();sync();const target=opener;opener=null;if(target?.isConnected&&!target.closest('[inert],[hidden]'))target.focus({preventScroll:true});else if(!button.closest('[inert],[hidden]'))button.focus({preventScroll:true});});
   dialog.addEventListener('click',e=>{if(e.target===dialog)closeDialog()});
  }
  dialog.append(panel);dialog.showModal();height();sync();playButton.focus({preventScroll:true});
 }
 function level(value){const n=Number(value);if(!Number.isFinite(n))return;volume=clamp(n);if(volume>0){lastVolume=volume;musicMuted=false;store.set('music-muted',false)}store.set('vol',volume);put();sync()}
 function mute(){if(Mix.off){Mix.toggle(false);musicMuted=false;if(!volume)volume=lastVolume}else if(musicMuted||volume===0){musicMuted=false;if(!volume)volume=lastVolume}else musicMuted=true;store.set('music-muted',musicMuted);store.set('vol',volume);put();sync()}
 function setFollow(value){follow=!!value;store.set('follow',follow);sync()}
 function setShuffle(value){shuffle=!!value;store.set('shuffle',shuffle);sync()}
 function setRepeat(value){if(['all','one','off'].includes(value)){repeat=value;store.set('repeat',repeat);sync()}}
 panel.addEventListener('click',e=>{const action=e.target.closest('[data-d]')?.dataset.d;if(!action)return;
  if(action==='play')toggle();if(action==='next')step(1);if(action==='prev'){if(au.currentTime>4){au.currentTime=0;save(true);progress()}else step(-1)}
  if(action==='mute')mute();if(action==='close')dialog?.open?closeDialog():show(false);if(action==='shuffle')setShuffle(!shuffle);if(action==='repeat')setRepeat(repeat==='all'?'one':repeat==='one'?'off':'all');
 });
 panel.addEventListener('input',e=>{if(e.target===seek&&Number.isFinite(au.duration)){au.currentTime=Math.max(0,Math.min(au.duration,Number(seek.value)));save(true);progress()}if(e.target===volumeInput)level(Number(volumeInput.value)/100)});
 panel.addEventListener('keydown',e=>{if(e.key==='Escape'&&!dialog?.open&&e.target.tagName!=='SELECT'){e.preventDefault();e.stopPropagation();show(false)}});
 followInput.addEventListener('change',()=>setFollow(followInput.checked));select.addEventListener('change',()=>{if(Number(select.value)!==index)load(Number(select.value),true)});
 au.addEventListener('loadedmetadata',()=>{if(pendingSeek>0&&Number.isFinite(au.duration))try{au.currentTime=pendingSeek<au.duration-.5?pendingSeek:0}catch(e){}ready=true;pendingSeek=0;sync();save(true)});
 au.addEventListener('timeupdate',()=>{if(isOpen())progress();save()});au.addEventListener('durationchange',progress);
 au.addEventListener('play',()=>{loading=false;Mix.active('music',true);sync()});au.addEventListener('playing',()=>{loading=false;sync()});au.addEventListener('waiting',()=>{if(!au.paused){loading=true;sync()}});
 au.addEventListener('pause',()=>{loading=false;Mix.active('music',false);sync();save(true)});
 au.addEventListener('error',()=>{loading=false;failed=true;autoPending=false;Mix.active('music',false);sync()});
 au.addEventListener('ended',()=>{if(repeat==='one'){au.currentTime=0;start()}else if(index<tracks.length-1||repeat==='all'||shuffle)step(1);else{Mix.active('music',false);sync();save(true)}});
 addEventListener('hashchange',()=>{if(!follow||au.paused)return;const r=parse(location.hash),cue=r&&(r.over==='inspect'?'hangar':r.nav),next=tracks.findIndex(t=>t.cue===cue);if(next>=0&&next!==index)load(next,true)});
 addEventListener('pagehide',()=>save(true));document.addEventListener('visibilitychange',()=>{if(document.hidden)save(true)});
 Mix.on(()=>{put();sync()});au.volume=volume;put();show(false);
 const saved=store.get('music-resume',null),found=tracks.findIndex(t=>t.src===saved?.src);if(tracks.length){load(found>=0?found:0,false,found>=0?saved.time:0);start(true)}
 return {show,openDialog,closeDialog,toggle,level,mute,duck(value){if(ducked!==!!value){ducked=!!value;put();sync()}},get vol(){return volume},get open(){return isOpen()},get follow(){return follow},get shuffle(){return shuffle},get repeat(){return repeat},setFollow,setShuffle,setRepeat,clearResume(){forgetResume=true}};
})();
