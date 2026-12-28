/* Sound desk: native recorded gun previews, explicit unavailable profiles, and
   non-gun effects. Source identity and licensing are in docs/GUN_AUDIO_SOURCES.md.
   Nothing plays until someone presses a button. */
'use strict';
const Mix=(()=>{let off=store.get('mute',false);const live=new Set,subs=new Set;
const paint=()=>{const b=document.getElementById('b-sound');if(b){b.hidden=!live.size&&!off;b.classList.toggle('live',!!live.size&&!off);b.setAttribute('aria-pressed',off);const t=off?'Turn sound back on (press S)':'Mute all sound (press S)';b.title=t;b.setAttribute('aria-label',t)}subs.forEach(f=>f(off,live))};
return{get off(){return off},get live(){return[...live]},toggle(v){off=typeof v==='boolean'?v:!off;store.set('mute',off);paint();toast(off?'All sound muted':'Sound on')},/* who is making a noise right now */active(k,on){if(on===live.has(k))return;on?live.add(k):live.delete(k);paint()},on(f){subs.add(f);return()=>subs.delete(f)},paint}})();
window.Mix=Mix;

const Fx=(()=>{let ctx,out,wet,vol=store.get('fx-vol',.55),cur=null,request=0;const bufs=new Map;
/* Generated from tools/gun-audio-catalog.json by tools/build-gun-audio.py. */
/* BEGIN GENERATED GUN CATALOG */
const GUN_PROFILES=Object.freeze(Object.fromEntries(Object.entries({"m61-20":{"weapon":"M61 Vulcan","calibreMm":20,"mechanism":"rotary","barrels":6,"family":"m61-20","available":true,"adapted":false,"path":"assets/audio/guns/m61-20.wav?v=2","sourceId":"593484","sourceUrl":"https://www.dvidshub.net/video/593484/20-mm-10-test-fire","sourceMatch":"calibre-and-mechanism","limitation":"The test stand recording confirms 20 mm and six barrels; the source does not identify an exact M61 variant.","nativePlayback":true},"gau22-25":{"weapon":"GAU-22/A","calibreMm":25,"mechanism":"rotary","barrels":4,"family":"gau22-25","available":true,"adapted":false,"path":"assets/audio/guns/gau22-25.wav?v=2","sourceId":"621072","sourceUrl":"https://www.dvidshub.net/video/621072/f-35a-perform-strafe-run-b-roll","sourceMatch":"weapon-family","limitation":"Field recording includes the aircraft flyby and outdoor ambience.","nativePlayback":true},"gau8-30":{"weapon":"GAU-8/A Avenger","calibreMm":30,"mechanism":"rotary","barrels":7,"family":"gau8-30","available":true,"adapted":false,"path":"assets/audio/guns/gau8-30.wav?v=2","sourceId":"593485","sourceUrl":"https://www.dvidshub.net/video/593485/10-30-mm-test-fire","sourceMatch":"weapon-family","limitation":"Test stand acoustics differ from an installed aircraft gun.","nativePlayback":true},"m230-30":{"weapon":"M230","calibreMm":30,"mechanism":"chain","barrels":1,"family":"m230-30","available":true,"adapted":false,"path":"assets/audio/guns/m230-30.wav?v=2","sourceId":"823876","sourceUrl":"https://www.dvidshub.net/video/823876/rising-thunder-21-japanese-gunnery-table-b-roll","sourceMatch":"weapon-family","limitation":"Outdoor AH-64 range recording; the microphone captures delayed reports and environmental sound.","nativePlayback":true},"bk27-27":{"weapon":"Mauser BK 27","calibreMm":27,"mechanism":"revolver","barrels":1,"family":"bk27-27","available":false,"adapted":false,"reason":"A reusable, verified Mauser BK 27 firing recording is not yet available."},"gsh301-30":{"weapon":"GSh-30-1","calibreMm":30,"mechanism":"single-barrel","barrels":1,"family":"gsh301-30","available":false,"adapted":false,"reason":"A reusable, verified GSh-30-1 firing recording is not yet available."},"m791-30":{"weapon":"30M791","calibreMm":30,"mechanism":"revolver","barrels":1,"family":"m791-30","available":false,"adapted":false,"reason":"A reusable, verified 30 mm aircraft revolver-cannon recording is not yet available."},"gsh623-23":{"weapon":"GSh-6-23M","calibreMm":23,"mechanism":"rotary","barrels":6,"family":"gsh623-23","available":false,"adapted":false,"reason":"A reusable, verified GSh-6-23 firing recording is not yet available."},"gsh23l-23":{"weapon":"GSh-23L","calibreMm":23,"mechanism":"twin-barrel","barrels":2,"family":"gsh23l-23","available":false,"adapted":false,"reason":"A reusable, verified GSh-23L firing recording is not yet available."},"m256-120":{"weapon":"M256","calibreMm":120,"mechanism":"smoothbore","barrels":1,"family":"m256-120","available":true,"adapted":false,"path":"assets/audio/guns/m256-120.wav?v=2","sourceId":"658203","sourceUrl":"https://www.dvidshub.net/video/658203/2nd-tank-battalion-conducts-marksmanship-qualification-training","sourceMatch":"weapon-family","limitation":"Distant outdoor M1A1 recording includes engine and range ambience.","nativePlayback":true},"m2-127":{"weapon":"M2 Browning","calibreMm":12.7,"mechanism":"recoil-operated","barrels":1,"family":"m2-127","available":true,"adapted":false,"path":"assets/audio/guns/m2-127.wav?v=2","sourceId":"914247","sourceUrl":"https://www.dvidshub.net/video/914247/4-2cr-m2-50-caliber-machine-gun-live-fire-range","sourceMatch":"weapon-family","limitation":"Outdoor range recording includes ambient sound and may contain other range reports.","nativePlayback":true},"m777-155":{"weapon":"M777A2","calibreMm":155,"mechanism":"howitzer","barrels":1,"family":"m777-155","available":true,"adapted":false,"path":"assets/audio/guns/m777-155.wav?v=2","sourceId":"960878","sourceUrl":"https://www.dvidshub.net/video/960878/2cr-soldiers-conduct-table-vi-qualification-m777a2-medium-towed-howitzer","sourceMatch":"weapon-family","limitation":"Crew and range ambience remain around the native artillery report.","nativePlayback":true},"kda35-single":{"weapon":"Oerlikon KDA","calibreMm":35,"mechanism":"gas-operated","barrels":1,"family":"kda35-single","available":false,"adapted":false,"reason":"An isolated single KDA 35 mm cannon recording is not yet available; paired Gepard fire is not substituted."},"kda35-paired":{"weapon":"Paired Oerlikon KDA","calibreMm":35,"mechanism":"gas-operated","barrels":2,"family":"kda35-paired","available":false,"adapted":false,"reason":"A verified paired KDA 35 mm cannon preview is not yet available."}}).map(([k,v])=>[k,Object.freeze(v)])));
const EQUIPMENT_GUNS=Object.freeze({"sf-25":"m61-20","sf-25k":"m61-20","ca-22":"m61-20","ca-24":"m61-20","ea-24":"m61-20","sa-15":"m61-20","gp-27":"m61-20","acg-30":"m61-20","ca-29":"gau22-25","ca-29n":"gau22-25","ca-29d":"gau22-25","ga-10":"gau8-30","ca-18":"bk27-27","ca-18m":"bk27-27","ca-17":"bk27-27","ca-36":"m791-30","ea-ca-36":"m791-30","sf-61":"m791-30","sf-61m":"m791-30","xsf-61":"m791-30","sf-52":"m791-30","xsf-90":"m791-30","ca-43":"gsh301-30","ca-43m":"gsh301-30","ca-43r":"gsh301-30","ca-43m-voss":"gsh301-30","ca-47":"gsh301-30","sa-34":"gsh301-30","xsf-92":"gsh301-30","if-31":"gsh623-23","ah-64":"m230-30","tr-9":"gsh23l-23","tc-120":"m256-120","mg-12":"m2-127","art-155":"m777-155","ciws-20":"m61-20","ac-35":"kda35-single","spa-35":"kda35-paired"});
/* END GENERATED GUN CATALOG */
/* A named real weapon can resolve a new record. Calibre alone never selects a
   different mechanism, and an unknown gun never receives a synthetic fallback. */
const GUN_NAMES=[
 [/\bM61(?:A[12])?\b/i,'m61-20'],[/\bGAU[- ]?22(?:\/A)?\b/i,'gau22-25'],
 [/\bGAU[- ]?8(?:\/A)?\b/i,'gau8-30'],[/\bM230(?:LF)?\b/i,'m230-30'],
 [/\bBK[- ]?27\b/i,'bk27-27'],[/\bGSh[- ]?(?:30[- ]?1|301)\b/i,'gsh301-30'],
 [/\b(?:30M791|M791)\b/i,'m791-30'],[/\bGSh[- ]?6[- ]?23M?\b/i,'gsh623-23'],
 [/\bGSh[- ]?23L?\b/i,'gsh23l-23'],
 [/\bM256\b/i,'m256-120'],[/\bM777(?:A2)?\b/i,'m777-155'],
 [/\bM2(?:A1)?\b/i,'m2-127']
];
function profile(id,text=''){
 const family=EQUIPMENT_GUNS[id]||GUN_NAMES.find(([pattern])=>pattern.test(String(text).replace(/[–—]/g,'-')))?.[1];
 return GUN_PROFILES[family]||null;
}
function recording(id,text=''){const p=profile(id,text);return p?.available?p:null}
/* Fetching is harmless prewarming: it creates no AudioContext. Concurrent warm,
   ready and fire calls share bytes/decodes; a failed request can be retried. */
const files=new Map,decoded=new Map,decoding=new Map;
function readRecording(rec){
 if(!files.has(rec.path)){
  const job=(async()=>{const response=await fetch(rec.path);if(!response.ok)throw new Error('Gun preview HTTP '+response.status);const data=await response.arrayBuffer();if(data.byteLength<44)throw new Error('Empty gun preview');return data})();
  files.set(rec.path,job);job.catch(()=>{if(files.get(rec.path)===job)files.delete(rec.path)});
 }
 return files.get(rec.path);
}
function recordedBuffer(rec){
 if(decoded.has(rec.path))return Promise.resolve(decoded.get(rec.path));
 if(!decoding.has(rec.path)){
  const job=(async()=>{const bytes=await readRecording(rec),b=await ctx.decodeAudioData(bytes.slice(0));if(!b.length||!Number.isFinite(b.duration))throw new Error('Invalid gun preview');decoded.set(rec.path,b);return b})();
  decoding.set(rec.path,job);job.then(()=>decoding.delete(rec.path),()=>{decoding.delete(rec.path);files.delete(rec.path)});
 }
 return decoding.get(rec.path);
}
const rnd=s=>{let h=2166136261;for(const c of String(s))h=Math.imul(h^c.charCodeAt(0),16777619);h=h||1;return()=>{h^=h<<13;h^=h>>>17;h^=h<<5;return(h>>>0)/4294967296}};
const level=()=>Mix.off?0:vol*.9;
function init(){if(ctx)return;ctx=new(window.AudioContext||window.webkitAudioContext)();out=ctx.createGain();out.gain.value=level();const c=ctx.createDynamicsCompressor();c.threshold.value=-14;c.knee.value=18;c.ratio.value=4;c.attack.value=.002;c.release.value=.18;out.connect(c);c.connect(ctx.destination);
 /* the answer from open ground, with two hangar fronts further off */
 const S=ctx.sampleRate,n=S*1.5|0,b=ctx.createBuffer(2,n,S),r=rnd('field');for(let k=0;k<2;k++){const d=b.getChannelData(k);let y=0;for(let i=0;i<n;i++){const t=i/S;y+=((r()*2-1)-y)*(.30*Math.exp(-t*1.8)+.035);let g=Math.exp(-t*4.2)*.5;for(const[a,l]of[[.17+k*.012,.55],[.37-k*.016,.34]])g+=t>a?l*Math.exp(-(t-a)*13):0;d[i]=t<.012?0:y*g}}wet=ctx.createConvolver();wet.buffer=b;const w=ctx.createGain();w.gain.value=.55;wet.connect(w);w.connect(out);Mix.on(off=>{out.gain.setTargetAtTime(level(),ctx.currentTime,.02);if(off)stop(true)})}
/* the cry: a throat of eight harmonics with a moving vowel. pitch and level are functions of time; x is the second note that rubs against the first */
const SN=new Float32Array(4097);for(let i=0;i<4097;i++)SN[i]=Math.sin(i/4096*2*Math.PI);
function cry(S,n,r,f0,pitch,level,x,o,k0=0){const f1=520+260*r(),f2=980+520*r(),va=4.6+1.6*r(),A=[0,0,0,0,0,0,0,0];for(const[m,g]of[[1,1],[x,.62],[.5,.5]]){let y=0;const d=1+(r()-.5)*.008;let a=level(k0/S),a1=0,f=0,q=0,P=r();const H=[];for(let i=k0;i<n;i++){if((i-k0)%64===0){const t=i/S;f=f0*m*d*pitch(t)*(1+.011*Math.sin(6.283*va*t+m))/S;a=level(t);a1=(level(t+64/S)-a)/64;const w=.5+.5*Math.sin(t*2.3+m);H.length=0;for(let h=1;h<9;h++){q=f*S*h;const v=q>7000?0:(1/(1+Math.pow((q-f1*(.7+.6*w))/150,2))+.55/(1+Math.pow((q-f2*(.8+.4*w))/220,2))+.10/h)*Math.pow(h,-.55);if(v>.012)H.push(h,v)}}P+=f;if(P>=1)P-=1;a+=a1;if(a<1e-4)continue;let v=0;for(let j=0;j<H.length;j+=2){const u=P*H[j];v+=H[j+1]*SN[(u-(u|0))*4096|0]}y+=((r()*2-1)-y)*.22;o[i]+=g*a*(v+y*.10)}}return o}
const noise=(S,len,r,f)=>{const n=len*S|0,o=new Float32Array(n);let y=0,z=0;for(let i=0;i<n;i++){const t=i/S,[g,lp]=f(t),k=1-Math.exp(-6.283*lp/S);y+=((r()*2-1)-y)*k;z+=(y-z)*k;o[i]=z*g}return o};
/* effect previews on the armament records, by kind */
const kind=e=>profile(e.id,e.gun)?(profile(e.id,e.gun).calibreMm>=50?'cannon':'gun'):e.gun?'gun':/Magic/.test(e.domain||'')?'aether':e.id==='ew-14'?'static':/^(gp-27|acg-30|mg-12|ac-35|ciws-20)$/.test(e.id)?'gun':/^(tc-120|art-155)$/.test(e.id)?'cannon':/^(gbu|ugb|nt)/.test(e.id)?'thud':'motor';
const MADE={
 thud:(S,e,r)=>{const f=34+14*r(),o=noise(S,1.3,r,t=>[3.4*Math.min(1,t/.006)*Math.exp(-t*(3.4+r()*.01)),240*Math.exp(-t*1.6)+60]);let p=0;for(let i=0;i<o.length;i++){const t=i/S;p+=6.283*f*(1+1.1*Math.exp(-t*18))/S;o[i]+=Math.sin(p)*.7*Math.exp(-t*4.6)}return o},
 motor:(S,e,r)=>{const c=700+700*r(),n=S*2.1|0,o=new Float32Array(n),b=noise(S,1.7,r,t=>[2.3*Math.min(1,t/.03)*Math.exp(-Math.max(0,t-.22)*2.6),c*(1.5-Math.min(1,t))+140]);o.set(b);/* it leaves with a shriek that bends downwards */return cry(S,n,r,300+260*r(),t=>(.6+1.1*Math.min(1,t/.16))*Math.exp(-Math.max(0,t-.2)*.75),t=>.16*Math.min(1,t/.05)*Math.exp(-Math.max(0,t-.2)*2.2)*Math.min(1,(2.05-t)/.2),[1.4142,1.0595][r()*2|0],o)},
 static:(S,e,r)=>{const n=S*1.1|0,o=new Float32Array(n);let g=0,h=0,y=0;for(let i=0;i<n;i++){const t=i/S;if(i%(S/28|0)===0)h=r()>.38?.35+.65*r():.05;g+=(h-g)*.004;y+=((r()*2-1)-y)*.15;o[i]=(y*.80*g+Math.sin(6.283*(900+260*Math.sin(t*9))*t)*.035*g)*Math.min(1,t/.02)*Math.min(1,(1.1-t)/.35)}return o},
 aether:(S,e,r)=>{const n=S*1.7|0,o=new Float32Array(n),f=196*(1+.25*r());for(const[k,a,d]of[[1,.30,1.7],[1.5,.22,2.1],[2,.16,2.5],[2.997,.10,3.2],[4.02,.05,4.]])for(let i=0;i<n;i++){const t=i/S;o[i]+=Math.sin(6.283*f*k*t+1.2*Math.sin(t*3+k))*a*Math.min(1,t/.05)*Math.exp(-t*d)}return o}};
const RATE=44100,raws=new Map;/* the wave is worked out ahead of time, before any sound is allowed or needed */
function wave(key,make){if(!raws.has(key)){if(raws.size>7)raws.delete(raws.keys().next().value);const d=make(RATE);/* every effect sits at the same loudness, with room above it */let m=0,q=0,u=0;for(const v of d)u+=v/d.length;for(const v of d){m=Math.max(m,Math.abs(v-u));q+=(v-u)*(v-u)/d.length}const g=Math.min(.86/Math.max(m,.05),.17/Math.sqrt(Math.max(q,1e-6)));for(let i=0;i<d.length;i++)d[i]=(d[i]-u)*g;raws.set(key,d)}return raws.get(key)}
function buffer(key,make){if(!bufs.has(key)){if(bufs.size>24)bufs.delete(bufs.keys().next().value);const d=wave(key,make),b=ctx.createBuffer(1,d.length,RATE);b.getChannelData(0).set(d);bufs.set(key,b)}return bufs.get(key)}
const blocked=()=>Mix.off||vol<=0||document.hidden;
function stop(fast){
 ++request;const v=cur;cur=null;if(!v)return;
 const t=ctx.currentTime;v.g.gain.cancelScheduledValues(t);v.g.gain.setTargetAtTime(0,t,fast?.012:.05);
 try{v.s.stop(t+(fast?.08:.3))}catch(e){}
 /* Also disconnect if a hidden/suspended context does not dispatch onended. */
 v.timer=setTimeout(v.clean,fast?130:350);Mix.active('fx',false);
}
async function run(getBuffer,isRecording=false){
 stop(true);const ticket=request;if(blocked())return false;
 let me;
 try{
  init();const resume=ctx.state!=='running'?ctx.resume():Promise.resolve();
  const[,b]=await Promise.all([resume,getBuffer()]);
  if(ticket!==request||blocked())return false;
  const s=ctx.createBufferSource(),g=ctx.createGain();me={s,g,done:false,timer:0};
  me.clean=()=>{if(me.done)return;me.done=true;clearTimeout(me.timer);if(cur===me){cur=null;Mix.active('fx',false)}s.onended=null;s.disconnect();g.disconnect()};
  s.buffer=b;s.connect(g);g.connect(out);
  /* A recording already contains its real acoustic tail. Only the procedural
     effects use the archive's artificial field/hangar reverb. */
  if(!isRecording)g.connect(wet);
  s.onended=me.clean;cur=me;s.start(ctx.currentTime);Mix.active('fx',true);return true;
 }catch(e){
  if(me)me.clean();
  if(ticket===request&&!blocked()){console.warn('effect',e);if(isRecording)toast('Gun preview could not load. Please try again.')}
  return false;
 }
}
function gun(id,text){const rec=recording(id,text);if(!rec){stop(true);const p=profile(id,text);if(p&&!blocked())toast(p.reason);return Promise.resolve(false)}return run(()=>recordedBuffer(rec),true)}
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop(true)});
return{
 warm(id,text){const rec=recording(id,text);return rec?readRecording(rec).then(()=>true,()=>false):Promise.resolve(false)},
 /* Resume on the user's fire action, then decode while the gun door opens. */
 async ready(id,text){const rec=recording(id,text);if(!rec||blocked())return false;try{init();await Promise.all([ctx.state!=='running'?ctx.resume():Promise.resolve(),recordedBuffer(rec)]);return true}catch(e){return false}},
 gun,recording,profile,
 effect:e=>{const p=profile(e.id,e.gun),k=kind(e);if(p)return gun(e.id,e.gun);if(k==='gun'||k==='cannon'){stop(true);return Promise.resolve(false)}return run(()=>buffer('e-'+e.id,S=>MADE[k](S,e,rnd(e.id))))},
 stop,kind,get vol(){return vol},
 volume(x){vol=Math.max(0,Math.min(1,Number(x)||0));store.set('fx-vol',vol);if(out)out.gain.setTargetAtTime(level(),ctx.currentTime,.03);if(!vol)stop()},
 get busy(){return!!cur},
 /* Only non-gun effects expose procedural fixtures. */
 _wave:(k,e)=>k==='gun'||profile(e?.id,e?.gun)||!MADE[kind(e)]?null:MADE[kind(e)](44100,e,rnd(e.id))
}})();
window.Fx=Fx;
