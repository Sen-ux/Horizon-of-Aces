/* Sound desk: master mute and short previews. Aircraft guns use the local recorded
   bank credited in docs/GUN_AUDIO_SOURCES.md. Several fictional mechanisms use
   explicitly documented sample edits. Ground and non-gun effects retain the
   archive's procedural sound design. Nothing plays until someone presses a button. */
'use strict';
const Mix=(()=>{let off=store.get('mute',false);const live=new Set,subs=new Set;
const paint=()=>{const b=document.getElementById('b-sound');if(b){b.hidden=!live.size&&!off;b.classList.toggle('live',!!live.size&&!off);b.setAttribute('aria-pressed',off);const t=off?'Turn sound back on (press S)':'Mute all sound (press S)';b.title=t;b.setAttribute('aria-label',t)}subs.forEach(f=>f(off,live))};
return{get off(){return off},get live(){return[...live]},toggle(v){off=typeof v==='boolean'?v:!off;store.set('mute',off);paint();toast(off?'All sound muted':'Sound on')},/* who is making a noise right now */active(k,on){if(on===live.has(k))return;on?live.add(k):live.delete(k);paint()},on(f){subs.add(f);return()=>subs.delete(f)},paint}})();
window.Mix=Mix;

const Fx=(()=>{let ctx,out,wet,vol=store.get('fx-vol',.55),cur=null,request=0;const bufs=new Map;
/* The canon's gun labels stay in equipment.js. These are source-family mappings,
   not assertions that a fictional calibre is an exact real-world weapon. */
const AIR_GUNS={
 'sf-25':'rotary-six-27','sf-25k':'rotary-six-27','ca-22':'rotary-six-27','ca-24':'rotary-six-27','ea-24':'rotary-six-27','gp-27':'rotary-six-27',
 'sa-15':'rotary-six-30','acg-30':'rotary-six-30',
 'ca-29':'rotary-four','ca-29n':'rotary-four','ca-29d':'rotary-four','ga-10':'rotary-seven',
 'sf-61':'revolver-30','sf-61m':'revolver-30','xsf-61':'revolver-30','ca-36':'revolver-30','ea-ca-36':'revolver-30','ca-47':'revolver-30',
 'ca-18':'revolver-27','ca-18m':'revolver-27','ca-17':'revolver-27',
 'ca-43':'single-30','ca-43m':'single-30','ca-43r':'single-30','ca-43m-voss':'single-30','xsf-92':'single-30',
 'if-31':'single-35','sa-34':'single-35','sf-52':'revolver-35','xsf-90':'revolver-35','tr-9':'twin-27','ah-64':'chain-30'
};
const RECORDINGS=Object.freeze(Object.fromEntries([
 ['rotary-six-27','593484',true],['rotary-six-30','593484',true],
 ['rotary-four','621072',true],['rotary-seven','593485',true],
 ['chain-30','823876',false],['single-30','823876',true],['single-35','823876',true],
 ['revolver-27','823876',true],['revolver-30','823876',true],['revolver-35','823876',true],['twin-27','823876',true]
].map(([family,sourceId,adapted])=>[family,Object.freeze({family,sourceId,adapted,path:'assets/audio/guns/'+family+'.wav?v=1'})])));
function recording(id,text=''){
 let family=AIR_GUNS[id];
 if(!family){const mm=+(/(\d+)\s*mm/i.exec(text)||[])[1];
  if(/seven-barrel rotary/i.test(text))family='rotary-seven';
  else if(/four-barrel rotary/i.test(text))family='rotary-four';
  else if(/six-barrel rotary/i.test(text))family=mm>=30?'rotary-six-30':'rotary-six-27';
  else if(/revolver/i.test(text))family=mm>=35?'revolver-35':mm>=30?'revolver-30':'revolver-27';
  else if(/twin-barrel/i.test(text))family='twin-27';
  else if(/chain gun|chin turret/i.test(text))family='chain-30';
  else if(/single-barrel/i.test(text))family=mm>=35?'single-35':'single-30';
 }
 return RECORDINGS[family]||null;
}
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
/* gun: "30 mm six-barrel rotary gun ..." -> a sound of its own */
function gunSpec(text,id){const r=rnd(id+'g'),mm=+(/(\d+) mm/.exec(text)||[0,30])[1],rot=/rotary/.test(text),n={four:4,six:6,seven:7,twin:2}[(/(\w+)-barrel/.exec(text)||[])[1]]||1,k=30/mm;
 return{mm,rate:(rot?n===7?58:n===4?54:66:n===2?34:/revolver/.test(text)?25*k**.35:17*k**.4)*(.94+.12*r()),f:96*k*(.90+.20*r()),b:(1500+900*r())*k**.6,m:1800+1600*r(),rot,tone:.8+.4*r(),z:(3000+2600*r())*k**.35,cry:(132+118*r())*k**.8,x:[1.4142,1.0595,1.1225][r()*3|0]}}
/* the cry: a throat of eight harmonics with a moving vowel. pitch and level are functions of time; x is the second note that rubs against the first */
const SN=new Float32Array(4097);for(let i=0;i<4097;i++)SN[i]=Math.sin(i/4096*2*Math.PI);
function cry(S,n,r,f0,pitch,level,x,o,k0=0){const f1=520+260*r(),f2=980+520*r(),va=4.6+1.6*r(),A=[0,0,0,0,0,0,0,0];for(const[m,g]of[[1,1],[x,.62],[.5,.5]]){let y=0;const d=1+(r()-.5)*.008;let a=level(k0/S),a1=0,f=0,q=0,P=r();const H=[];for(let i=k0;i<n;i++){if((i-k0)%64===0){const t=i/S;f=f0*m*d*pitch(t)*(1+.011*Math.sin(6.283*va*t+m))/S;a=level(t);a1=(level(t+64/S)-a)/64;const w=.5+.5*Math.sin(t*2.3+m);H.length=0;for(let h=1;h<9;h++){q=f*S*h;const v=q>7000?0:(1/(1+Math.pow((q-f1*(.7+.6*w))/150,2))+.55/(1+Math.pow((q-f2*(.8+.4*w))/220,2))+.10/h)*Math.pow(h,-.55);if(v>.012)H.push(h,v)}}P+=f;if(P>=1)P-=1;a+=a1;if(a<1e-4)continue;let v=0;for(let j=0;j<H.length;j+=2){const u=P*H[j];v+=H[j+1]*SN[(u-(u|0))*4096|0]}y+=((r()*2-1)-y)*.22;o[i]+=g*a*(v+y*.10)}}return o}
/* one round, four slightly different takes: a crack, a charge that drops through the whole scale, a body that falls in pitch, a push of low air, a ring in the barrel */
function round(S,q,r){const n=S*.24*(q.mm/30)**.4|0,o=new Float32Array(n),T=q.mm/30,d=.97+.06*r(),z0=q.z*d;let l=0,h=0,a=0,ph=0,zp=0;const kb=1-Math.exp(-6.283*q.b*2.2/S),kh=1-Math.exp(-6.283*q.b*.42/S),ka=1-Math.exp(-6.283*190*T**-.5/S);
 for(let i=0;i<n;i++){const t=i/S,w=r()*2-1;l+=(w-l)*kb;h+=(l-h)*kh;a+=(w-a)*ka;ph+=6.283*q.f*d*(1+1.5*Math.exp(-t/.007))/S;const at=Math.min(1,t/.0012);o[i]=at*((l-h)*1.25*Math.exp(-t/(.0062*T))+Math.sin(ph)*.95*Math.exp(-t/(.030*T))+a*3.4*Math.exp(-t/(.042*T))+Math.sin(zp+1.3*Math.sin(zp*.501))*.62*Math.exp(-t/(.026*T))+(Math.sin(6.283*q.m*t)+.6*Math.sin(6.283*q.m*1.507*t)+.4*Math.sin(6.283*q.m*2.76*t))*.075*Math.exp(-t/.05));zp+=6.283*(180+z0*Math.exp(-t/(.013*T)))/S}
 const f=S*.02|0;for(let i=0;i<f;i++)o[n-1-i]*=i/f;return o}
function burst(S,q,len,seed){const r=rnd(seed),n=(len+1.75)*S|0,o=new Float32Array(n),V=[0,1,2,3].map(()=>round(S,q,r)),N=Math.round(len*q.rate);
 for(let k=0;k<N;k++){const p=((k+(r()-.5)*(q.rot?.05:.10))/q.rate+.004)*S|0,v=V[r()*4|0],g=(.86+.14*r())*(q.rot?.62:1)*Math.min(1,.7+k*.1);for(let i=0,j=Math.max(0,p);i<v.length&&j<n;i++,j++)o[j]+=v[i]*g}
 /* the barrels of a rotary gun wind up and run down */
 if(q.rot){let ph=0;for(let i=0;i<n;i++){const t=i/S,u=t<len?Math.min(1,t/.12):Math.max(0,1-(t-len)/.34);ph+=6.283*(180+380*u)*q.tone/S;o[i]+=(Math.sin(ph)+.4*Math.sin(ph*2.01))*.05*u}}
 /* the air drops out under the first round */{let p=0;for(let i=0,m=S*.7|0;i<m&&i<n;i++){const t=i/S;p+=6.283*(34+74*Math.exp(-t*9))/S;o[i]+=Math.sin(p)*.34*Math.min(1,t/.004)*Math.exp(-t*4.2)}}
 /* the gun howls while it fires, and the howl slides away when it stops */cry(S,n,r,q.cry,t=>t<len?(q.rot?.55+1.05*Math.min(1,t/.30):1.15+.35*Math.sin(t*3.1)):(q.rot?1.6:1.3)*Math.exp(-(t-len)*.95),t=>t<len?.30*Math.min(1,t/.10):.36*Math.exp(-(t-len)*2.1)*Math.min(1,(len+1.72-t)/.2),q.x,o);
 for(let i=0;i<n;i++)o[i]=1.5*Math.tanh(o[i]/1.5);return o}
const noise=(S,len,r,f)=>{const n=len*S|0,o=new Float32Array(n);let y=0,z=0;for(let i=0;i<n;i++){const t=i/S,[g,lp]=f(t),k=1-Math.exp(-6.283*lp/S);y+=((r()*2-1)-y)*k;z+=(y-z)*k;o[i]=z*g}return o};
/* effect previews on the armament records, by kind */
const kind=e=>/Magic/.test(e.domain||'')?'aether':e.id==='ew-14'?'static':/^(gp-27|acg-30|mg-12|ac-35|ciws-20)$/.test(e.id)?'gun':/^(tc-120|art-155)$/.test(e.id)?'cannon':/^(gbu|ugb|nt)/.test(e.id)?'thud':'motor';
const GUN={'gp-27':'27 mm six-barrel rotary','acg-30':'30 mm six-barrel rotary','mg-12':'16 mm single-barrel','ac-35':'35 mm single-barrel','ciws-20':'20 mm six-barrel rotary'};
const MADE={gun:(S,e)=>burst(S,gunSpec(GUN[e.id],e.id),.62,e.id),
 cannon:(S,e,r)=>{const q={mm:120,f:44*(.9+.2*r()),b:900,m:620+240*r(),z:2100+900*r()};const a=round(S,q,r),n=S*2.6|0,o=new Float32Array(n),b=noise(S,1.6,r,t=>[2.6*Math.min(1,t/.004)*Math.exp(-t*4.0),180]);for(let i=0;i<n;i++)o[i]=(a[i]||0)+(b[i]||0);return cry(S,n,r,118+50*r(),t=>1.7*Math.exp(-t*.8),t=>.20*Math.min(1,t/.12)*Math.exp(-t*1.5)*Math.min(1,(2.55-t)/.2),1.4142,o)},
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
function gun(id,text){const rec=recording(id,text);if(!rec){stop(true);return Promise.resolve(false)}return run(()=>recordedBuffer(rec),true)}
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop(true)});
return{
 warm(id,text){const rec=recording(id,text);return rec?readRecording(rec).then(()=>true,()=>false):Promise.resolve(false)},
 /* Resume on the user's fire action, then decode while the gun door opens. */
 async ready(id,text){const rec=recording(id,text);if(!rec||blocked())return false;try{init();await Promise.all([ctx.state!=='running'?ctx.resume():Promise.resolve(),recordedBuffer(rec)]);return true}catch(e){return false}},
 gun,recording,
 effect:e=>/^(gp-27|acg-30)$/.test(e.id)?gun(e.id,GUN[e.id]):run(()=>buffer('e-'+e.id,S=>MADE[kind(e)](S,e,rnd(e.id)))),
 stop,kind,gunSpec,get vol(){return vol},
 volume(x){vol=Math.max(0,Math.min(1,Number(x)||0));store.set('fx-vol',vol);if(out)out.gain.setTargetAtTime(level(),ctx.currentTime,.03);if(!vol)stop()},
 get busy(){return!!cur},
 /* Procedural effect fixtures only: aircraft paths never call burst/cry. */
 _wave:(k,e)=>k==='gun'||/^(gp-27|acg-30)$/.test(e?.id)?null:MADE[kind(e)](44100,e,rnd(e.id))
}})();
window.Fx=Fx;
