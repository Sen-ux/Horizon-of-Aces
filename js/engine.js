/* Recorded aircraft engines, plus the existing ground-vehicle sound bank.
   Audio stays unloaded until requested. Provenance: docs/AUDIO_CREDITS.md. */
'use strict';
const Eng=(()=>{
 const GUARD=.12,IDLE=8,POWER=11,HOWL=12;
 const AT={i:[GUARD,IDLE],p:[IDLE+3*GUARD,POWER],h:[IDLE+POWER+5*GUARD,HOWL]};
 const spans=sp=>sp.segments?{s:sp.segments.startup,i:sp.segments.idle,p:sp.segments.power}:AT;
 const unit=(x,fallback=0)=>Number.isFinite(Number(x))?Math.min(1,Math.max(0,Number(x))):fallback;
 const ss=(a,b,x)=>{x=unit((x-a)/(b-a));return x*x*(3-2*x)};
 const buffers=new Map,bufferBytes=new Map,subs=new Set;
 const forget=key=>{buffers.delete(key);bufferBytes.delete(key)};
 function trim(keep){
  let bytes=[...bufferBytes.values()].reduce((sum,n)=>sum+n,0);
  for(const key of buffers.keys()){
   if(buffers.size<=6&&bytes<=64*1024*1024)break;
   if(key===keep)continue;bytes-=bufferBytes.get(key)||0;forget(key);
  }
 }
 let ctx,out,cab,an,cur=null,loading=null,token=0,raf=0,last=0,resuming=null,closedCabin=false;
 let vol=unit(store.get('eng-vol',.6),.6),mute=store.get('eng-mute',false)===true;
 const level=()=>mute||Mix.off?0:vol;
 const spec=id=>HOA.engines[id]||null;
 const quiet=on=>window.Deck?.duck(on);
 const emit=()=>{Mix.active('engine',!!cur);dispatchEvent(new CustomEvent('engine',{detail:cur?.id||null}))};
 function init(){
  if(ctx)return;
  const C=window.AudioContext||window.webkitAudioContext;
  try{ctx=new C({latencyHint:'playback'})}catch(e){ctx=new C()}
  out=ctx.createGain();out.gain.value=level();
  cab=ctx.createBiquadFilter();cab.type='lowpass';cab.frequency.value=closedCabin?950:18000;
  const compressor=ctx.createDynamicsCompressor();
  compressor.threshold.value=-16;compressor.knee.value=26;compressor.ratio.value=3;
  compressor.attack.value=.03;compressor.release.value=.45;
  an=ctx.createAnalyser();an.fftSize=1024;an.smoothingTimeConstant=.72;
  out.connect(cab);cab.connect(compressor);compressor.connect(an);an.connect(ctx.destination);
  Mix.on(()=>out.gain.setTargetAtTime(level(),ctx.currentTime,.03));
 }
 function resume(){
  if(ctx.state==='running')return Promise.resolve();
  if(!resuming)resuming=Promise.resolve().then(()=>ctx.resume()).finally(()=>{resuming=null});
  return resuming;
 }
 async function load(id,sp){
  const file=sp.f||id;
  // Recorded-bank revisions must bypass old, long-lived copies of the designed
  // howl files. Ground URLs retain their existing cache keys.
  const url=new URL('assets/audio/engines/'+file+'.mp3',document.baseURI);
  if(sp.recorded)url.searchParams.set('v',sp.version||'20261228-recorded-1');
  const key=url.href;
  if(!buffers.has(key)){
   while(buffers.size>=6)forget(buffers.keys().next().value);
   const pending=fetch(key).then(r=>{if(!r.ok)throw Error('Engine HTTP '+r.status);return r.arrayBuffer()})
    .then(a=>new Promise((resolve,reject)=>{
     // Some browsers expose both the callback and Promise forms. Consume the
     // latter too so decode failures cannot leave an unhandled rejection.
     const decoded=ctx.decodeAudioData(a,resolve,reject);decoded?.catch(reject);
    })).then(buffer=>{
     const regions=spans(sp);
     for(const key of sp.segments?['s','i','p']:['i','p']){
      const part=regions[key];
      if(!Array.isArray(part)||part.length!==2||!part.every(Number.isFinite)||part[0]<0||part[1]<=0||buffer.duration<part[0]+part[1]-.001)throw Error('Engine recording is incomplete');
     }
     if(buffers.get(key)===pending){bufferBytes.set(key,(buffer.length||buffer.duration*44100)*(buffer.numberOfChannels||2)*4);trim(key);}
     return buffer;
    });
   buffers.set(key,pending);
  }
  const pending=buffers.get(key);
  try{return await pending}catch(e){if(buffers.get(key)===pending)forget(key);throw e}
 }
 function voice(buffer,region,when,loop=true){
  const [start,duration]=region,s=ctx.createBufferSource(),g=ctx.createGain();
  s.buffer=buffer;s.loop=loop;s.loopStart=start;s.loopEnd=start+duration;g.gain.value=0;
  s.connect(g);
  if(loop)s.start(when,start);else s.start(when,start,duration);
  return{s,g};
 }
 function release(v){
  if(v.released)return;v.released=true;
  for(const key of ['s','i','p','h'])if(v[key]){
   try{v[key].s.stop()}catch(e){}
   v[key].s.disconnect();v[key].g.disconnect();
  }
  for(const o of v.modulators||[]){try{o.s.stop()}catch(e){}o.s.disconnect();o.g.disconnect()}
  v.lp.disconnect();v.g.disconnect();
 }
 function stop(fast=false){
  token++;const v=cur;cur=null;loading=null;cancelAnimationFrame(raf);raf=0;last=0;
  if(v){
   const now=ctx.currentTime,p=v.g.gain;
   if(p.cancelAndHoldAtTime)p.cancelAndHoldAtTime(now);
   else{const value=p.value;p.cancelScheduledValues(now);p.setValueAtTime(value,now)}
   p.setTargetAtTime(0,now,fast===true?.07:.30);
   setTimeout(()=>release(v),fast===true?450:1700);
  }
  if(fast!==true)quiet(false);
  emit();
 }
 async function start(id,options={}){
  const sp=spec(id);if(!sp)return false;
  try{init()}catch(e){toast('This browser cannot play engine sound');return false}
  stop(true);const mine=token;loading={id,own:options.own||'page'};
  let buffer;
  try{
   [buffer]=await Promise.all([load(id,sp),resume()]);
   if(document.hidden&&ctx.state==='running')await ctx.suspend();
  }catch(e){
   if(mine===token){loading=null;quiet(false);emit();toast(location.protocol==='file:'?'Engine sound plays once the site is online, not from a local file':'The engine sound could not be loaded')}
   return false;
  }
  if(mine!==token)return false;
  const lp=ctx.createBiquadFilter(),g=ctx.createGain();
  lp.type='lowpass';lp.Q.value=.4;lp.frequency.value=sp.recorded?3500:300;lp.connect(g);g.connect(out);g.gain.value=0;
  const when=ctx.currentTime+.005,regions=spans(sp),startup=regions.s?.[1]||0;
  const readyAt=when+startup,loopAt=startup?readyAt-Math.min(.8,startup/4):when;
  const v={id,sp,lp,g,s:startup?voice(buffer,regions.s,when,false):null,
   i:voice(buffer,regions.i,loopAt),p:voice(buffer,regions.p,loopAt),h:null,
   startedAt:when,readyAt,loopAt,stage:startup?'starting':'running',
   rpm:0,want:unit(options.rpm),share:1,own:options.own||'page',ext:!!options.ext,at:-1,L:{},modulators:[]};
  // Only the legacy ground bank contains a third designed layer. Aircraft never
  // construct an oscillator or a synthetic tonal layer, even with stale audio.
  if(!sp.recorded&&buffer.duration>=AT.h[0]+AT.h[1]-.001){
   v.h=voice(buffer,AT.h,when);
   v.modulators=[[.071,.013],[.113,.009]].map(([frequency,depth])=>{
    const s=ctx.createOscillator(),g=ctx.createGain();s.frequency.value=frequency;g.gain.value=depth;
    s.connect(g);g.connect(v.h.s.playbackRate);s.start(when);return{s,g};
   });
  }
  for(const key of ['s','i','p','h'])v[key]?.g.connect(key==='h'?g:lp);
  loading=null;cur=v;quiet(true);last=0;tick();emit();return true;
 }
 function apply(v){
  const t=ctx.currentTime;if(t-v.at<.08)return;v.at=t;
  const starting=!!v.s&&t<v.readyAt;
  if(v.stage==='starting'&&!starting){v.stage='running';emit();}
  const r=starting?.24:unit(v.rpm),sp=v.sp,w=sp.rate||1,rotor=sp.kind==='rotor',L=v.L;
  const set=(p,key,value,tau=.16)=>{
   const previous=L[key];
   if(previous!==undefined&&Math.abs(value-previous)<=Math.max(1e-4,Math.abs(previous)*.0025))return;
   L[key]=value;p.setTargetAtTime(value,t+.01,tau);
  };
  const blend=ss(.24,.92,r),ab=sp.ab?ss(.92,1,r):0;
  const transition=v.s?ss(v.loopAt,v.readyAt,t):1,runGain=Math.sin(transition*Math.PI/2);
  if(v.s)set(v.s.g.gain,'sg',Math.cos(transition*Math.PI/2),.025);
  set(v.i.g.gain,'ig',runGain*ss(0,.18,r)*Math.cos(blend*Math.PI/2),starting?.025:.16);
  if(sp.recorded){
   // Startup banks preserve the recording's pitch and firing/rotor cadence.
   // Power is a blend between stationary recordings, never a Doppler edit.
   const idleRate=sp.segments?1:rotor?.96+.04*ss(.04,.5,r):sp.family==='piston'?.86+.14*r:.92+.09*ss(.05,.7,r);
   const powerRate=sp.segments?1:rotor?.985+.015*r:sp.family==='piston'?.94+.06*r:.96+.04*r;
   set(v.i.s.playbackRate,'ir',w*idleRate,.24);
   set(v.p.s.playbackRate,'pr',w*powerRate,.24);
   set(v.p.g.gain,'pg',runGain*Math.sin(blend*Math.PI/2)*(.78+.16*r+.06*ab));
   set(v.lp.frequency,'lf',sp.segments?16000:Math.min(12000,3500+r*7000+ab*1000),.24);
  }else{
   set(v.i.s.playbackRate,'ir',w*(rotor?.72+.28*Math.min(1,r*3.2):Math.min(1.42,.70+1.15*r)),.24);
   set(v.p.s.playbackRate,'pr',w*(rotor?.92+.08*r:.80+.20*r),.24);
   set(v.p.g.gain,'pg',Math.sin(blend*Math.PI/2)*(.54+.22*r+.12*ab));
   set(v.lp.frequency,'lf',Math.min(9500,500+r*7600+ab*1400),.24);
  }
  if(v.h){
   const k=.13*ss(.05,.22,r)+.87*ss(.28,.80,r),intake=sp.howl==='intake';
   set(v.h.g.gain,'hg',(sp.lv||1.2)*(intake?Math.max(.50*k,1.05*(r<.955?ss(.80,.955,r):1-ss(.962,.998,r))):k*(1-.14*ss(.94,1,r))),.30);
   set(v.h.s.playbackRate,'hr',rotor?.86+.14*r:.58+.44*r,.45);
  }
  set(v.g.gain,'g',unit(v.share)*.95,.2);
 }
 function tick(now=performance.now()){
  cancelAnimationFrame(raf);if(!cur){raf=0;return}
  raf=requestAnimationFrame(tick);
  const dt=last?Math.max(0,Math.min(.1,(now-last)/1000)):.016;last=now;
  const v=cur;
  if(!v.ext){
   if(v.stage==='starting'&&v.s)v.rpm=.24*ss(v.startedAt,v.readyAt,ctx.currentTime);
   else{const d=v.want-v.rpm,s=(d>0?(v.rpm<.2?.16:.27):.24)*dt;v.rpm+=Math.sign(d)*Math.min(Math.abs(d),s)}
  }
  if(ctx.state==='running')apply(v);
  else if(ctx.state==='suspended'&&!document.hidden)resume().catch(()=>{});
  subs.forEach(f=>f(v));
  if(cur===v&&!v.ext&&v.end&&v.rpm<.004)stop();
 }
 const phase=(profile,r)=>{
  const sp=profile||{};r=unit(r);
  if(cur?.sp===profile&&cur.stage==='starting')return 'Starting';
  return r<.03?'Stopped':r<.30?'Idle':!sp.recorded&&sp.howl==='intake'&&r>.90&&r<.985?'Intakes howling':!sp.recorded&&sp.howl==='port'&&r>.60&&r<.96?'Ports moaning':sp.ab&&r>.955?'Afterburner':r>.90?'Full power':r>.55?'High power':'Low power';
 };
 document.addEventListener('visibilitychange',()=>{
  if(!ctx||(!cur&&!loading))return;
  (document.hidden?ctx.suspend():resume()).catch(()=>{});
 });
 return{
  start,stop,spec,phase,
  shut(){if(cur){if(cur.stage==='starting'){stop();return}cur.want=0;cur.end=1}},
  set(r,share){if(!cur)return;if(cur.ext){cur.rpm=unit(r);if(share!==undefined)cur.share=unit(share,cur.share)}else{cur.want=unit(r);cur.end=0}},
  on:f=>{subs.add(f);return()=>subs.delete(f)},
  get cur(){return cur},get pending(){return loading},get vol(){return mute?0:vol},
  volume(x){vol=unit(x,vol);mute=vol===0;store.set('eng-vol',vol);store.set('eng-mute',mute);if(out)out.gain.setTargetAtTime(level(),ctx.currentTime,.03)},
  bins(a){if(!an||!cur)return false;an.getByteFrequencyData(a);return true},
  get size(){return an?.frequencyBinCount||512},
  cabin(on){closedCabin=!!on;if(cab)cab.frequency.setTargetAtTime(closedCabin?950:18000,ctx.currentTime,.12)},
  get _ctx(){return ctx}
 };
})();
window.Eng=Eng;

/* the engine panel on a vehicle's record */
const engPanel=e=>{const s=Eng.spec(e.id);if(!s)return'';return`<section class="eng" aria-labelledby="eng-h"><div class="eng-a"><h2 id="eng-h">Engine sound</h2><p>${esc(s.t)}.${s.note?' '+esc(s.note):''}</p><button type="button" class="btn" id="eng-go">Start engine</button><button type="button" class="btn ghost" id="eng-run" hidden>${s.howl==='intake'?'Run up to the howl':s.howl==='port'?'Run up to the moan':'Run to full power'}</button></div>
 <div class="eng-b"><canvas id="eng-c" aria-hidden="true"></canvas><div class="eng-r"><label for="eng-t">Power</label><input type="range" id="eng-t" min="20" max="100" value="24" disabled><output id="eng-o">Stopped</output></div><div class="eng-r"><label for="eng-v">Volume</label><input type="range" id="eng-v" min="0" max="100" value="${Math.round(Eng.vol*100)}"><span></span></div></div><p class="eng-c dim">${esc(s.cr)}${s.recorded?' <a href="docs/AUDIO_CREDITS.md">Recording sources</a>':''}</p></section>`};
function engInit(e,h){const go=$('#eng-go',h);if(!go)return()=>{};const s=Eng.spec(e.id),t=$('#eng-t',h),o=$('#eng-o',h),run=$('#eng-run',h),c=$('#eng-c',h),x=c.getContext('2d');let A,busy=0,off=null,disposed=false;
 const line=v=>{const r=v?v.rpm:0;o.textContent=v?.stage==='starting'?'Starting engine…':r<.03?'Stopped':`${Eng.phase(s,r)}, ${Math.round(r*100)}%`};
 const draw=v=>{const D=Math.min(2,devicePixelRatio||1),W=Math.max(1,Math.round(c.clientWidth*D)),H=Math.max(1,Math.round(c.clientHeight*D));if(c.width!==W||c.height!==H){c.width=W;c.height=H}else x.clearRect(0,0,W,H);const n=Math.max(24,Math.floor(W/11));A=A||new Uint8Array(Eng.size);const live=v&&!calm()&&Eng.bins(A),hz=22050/Eng.size;for(let k=0;k<n;k++){const f=45*Math.pow(11000/45,k/n),q=live?A[Math.min(A.length-1,Math.max(1,Math.round(f/hz)))]/255:v&&calm()?v.rpm*.9*Math.exp(-Math.pow((k/n-.28)/.36,2)):0,b=Math.max(2,q*q*H*.96);x.fillStyle=q>.80?'#f0c063':'#c79439';x.fillRect(k*W/n,H-b,W/n-3,b)}};
 const ui=()=>{if(disposed)return;const on=Eng.cur?.id===e.id,starting=on&&Eng.cur.stage==='starting';go.textContent=busy&&!on?'Loading sound…':starting?'Cancel startup':on?'Shut down':'Start engine';t.disabled=!on||starting;run.hidden=!on||starting;if(!on){t.value=24;line(null);draw(null)}};
 go.onclick=async()=>{if(busy)return;if(Eng.cur?.id===e.id){if(Eng.cur.stage==='starting'){Eng.shut();return}Eng.cur.end?Eng.stop():(Eng.shut(),go.textContent='Silence now');return}busy=1;go.textContent='Loading sound…';const ok=await Eng.start(e.id,{rpm:.24});busy=0;if(disposed)return;ui();if(ok)t.value=24};
 t.oninput=()=>{Eng.set(t.value/100);go.textContent='Shut down'};run.onclick=()=>{t.value=s.howl==='intake'?95:s.howl==='port'?86:100;Eng.set(t.value/100);go.textContent='Shut down'};$('#eng-v',h).oninput=ev=>Eng.volume(ev.target.value/100);
 off=Eng.on(v=>{if(v.id!==e.id||!c.isConnected)return;line(v);draw(v)});addEventListener('engine',ui);requestAnimationFrame(ui);return()=>{disposed=true;off();removeEventListener('engine',ui);if(Eng.cur?.own==='page'||Eng.pending?.own==='page'&&Eng.pending.id===e.id)Eng.stop()}}
