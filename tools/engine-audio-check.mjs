// Focused regression checks for the recorded engine bank and its async player.
// Run with node tools/engine-audio-check.mjs; no browser or network is required.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const data={HOA:{}};
vm.runInNewContext(fs.readFileSync(path.join(root,'data/engines.js'),'utf8'),data);
const manifest=JSON.parse(fs.readFileSync(path.join(root,'assets/audio/engines/manifest.json'),'utf8'));
assert.equal(manifest.outputs.length,47);
assert.equal(Object.keys(manifest.ground_unchanged_sha256).length,17);
assert.equal(new Set(manifest.outputs.map(o=>o.sha256)).size,47);
assert.equal(new Set(manifest.outputs.map(o=>o.decoded_pcm_sha256)).size,47);
const hash=file=>createHash('sha256').update(fs.readFileSync(file)).digest('hex');
for(const output of manifest.outputs){
 assert.equal(hash(path.join(root,'assets/audio/engines',output.file)),output.sha256);
 assert.ok(output.segments.startup[1]>=1,'Contains a real startup interval');
 assert.deepEqual(JSON.parse(JSON.stringify(data.HOA.engines[output.id].segments)),output.segments);
 assert.equal(output.startup_edit.playback_ratio,1);
 assert.equal(output.startup_edit.one_shot,true);
 assert.equal(data.HOA.engines[output.id].recorded,true);
 assert.equal(data.HOA.engines[output.id].howl,undefined);
 for(const metric of Object.values(output.metrics)){
  assert.ok(metric.peak_dbfs<-1,'Encoded peak retains headroom');
  assert.ok(metric.rms_dbfs>-30,'No silent presentation layer');
  if(metric.boundary_step_over_typical_step!==undefined)assert.ok(metric.boundary_step_over_typical_step<6,'Loop boundary stays within recorded signal variation');
 }
}
for(const[id,sha]of Object.entries(manifest.ground_unchanged_sha256)){
 assert.equal(hash(path.join(root,'assets/audio/engines',id+'.mp3')),sha);
 assert.ok(!data.HOA.engines[id].recorded);
}
console.log('47 decoded/unique aircraft files, source hashes, loop metrics and 17 unchanged ground files: pass');

let clock=0,serial=0,manual=false,rejectNext=false,decodeFailure=false,resumeFailure=false;
const nodes=[],parameters=[],pending=[],requests=[],frames=new Map,timers=new Map,listeners=new Map,ducks=[];
const parameter=(value=0)=>{
 const p={value,calls:[],setTargetAtTime(x,t,tau){assert.ok(Number.isFinite(x));this.value=x;this.calls.push([x,t,tau])},setValueAtTime(x){this.value=x},cancelScheduledValues(){},cancelAndHoldAtTime(){}};
 parameters.push(p);return p;
};
function node(kind){
 const n={kind,disconnected:false,connections:[],connect(other){this.connections.push(other);return other},disconnect(){this.disconnected=true;this.connections=[]},start(...args){this.started=args},stop(){this.stopped=true},gain:parameter(),frequency:parameter(),playbackRate:parameter(1),Q:parameter()};nodes.push(n);return n;
}
class AudioContext{
 constructor(){this.state='suspended';this.destination=node('destination')}
 get currentTime(){return clock/1000}
 resume(){if(resumeFailure){resumeFailure=false;return Promise.reject(Error('resume blocked'))}this.state='running';return Promise.resolve()}
 suspend(){this.state='suspended';return Promise.resolve()}
 createGain(){return node('gain')}
 createBiquadFilter(){return node('filter')}
 createBufferSource(){return node('source')}
 createOscillator(){return node('oscillator')}
 createDynamicsCompressor(){const n=node('compressor');for(const k of['threshold','knee','ratio','attack','release'])n[k]=parameter();return n}
 createAnalyser(){const n=node('analyser');n.frequencyBinCount=512;n.getByteFrequencyData=a=>a.fill(7);return n}
 decodeAudioData(a,resolve,reject){
  if(decodeFailure){decodeFailure=false;const error=Error('bad audio');reject(error);return Promise.reject(error)}
  const b={duration:a.duration};resolve(b);return Promise.resolve(b);
 }
}
const Mix={off:false,activity:false,on(f){this.changed=f},active(k,on){this.activity=on}};
const store={get(k,otherwise){return k==='eng-vol'?3:otherwise},set(){}};
const env={HOA:data.HOA,store,Mix,AudioContext,URL,Map,Set,Promise,Math,Number,console,
 document:{baseURI:'https://example.test/',hidden:false,addEventListener(k,f){listeners.set(k,f)}},
 location:{protocol:'https:'},performance:{now:()=>clock},Deck:{duck:v=>ducks.push(v)},
 CustomEvent:class{constructor(type,opts){this.type=type;this.detail=opts.detail}},dispatchEvent(){},toast(){},
 requestAnimationFrame:f=>{const id=++serial;frames.set(id,f);return id},cancelAnimationFrame:id=>frames.delete(id),
 setTimeout:f=>{const id=++serial;timers.set(id,f);return id},clearTimeout:id=>timers.delete(id),
 fetch(url){
  requests.push(url);const id=path.basename(new URL(url).pathname,'.mp3');
  const response={ok:!rejectNext,status:rejectNext?503:200,arrayBuffer:async()=>({duration:manifest.outputs.find(o=>o.id===id)?.duration_seconds||31.72})};rejectNext=false;
  return manual?new Promise((resolve,reject)=>pending.push({url,resolve:()=>resolve(response),reject})):Promise.resolve(response);
 }
};env.window=env;vm.createContext(env);
vm.runInContext(fs.readFileSync(path.join(root,'js/engine.js'),'utf8'),env);
const Eng=env.Eng;
const tick=()=>{clock+=100;const ready=[...frames.values()];frames.clear();ready.forEach(f=>f(clock))};
const release=()=>{const ready=[...timers.values()];timers.clear();ready.forEach(f=>f())};
assert.equal(Eng.vol,1,'Stored volume is clamped');
Eng.cabin(true);
assert.equal(await Eng.start('ca-43',{rpm:.24}),true);
assert.equal(nodes.find(n=>n.kind==='filter').frequency.value,950,'Canopy state survives initialization');
assert.equal(Eng.cur.h,null);assert.equal(nodes.filter(n=>n.kind==='oscillator').length,0);
assert.ok(requests[0].endsWith('?v='+data.HOA.engines['ca-43'].version));
const startVoice=Eng.cur,segments=startVoice.sp.segments;
assert.equal(startVoice.stage,'starting');
assert.equal(startVoice.s.s.loop,false,'Startup is one-shot');
assert.deepEqual(Array.from(startVoice.s.s.started),[startVoice.startedAt,...segments.startup]);
assert.equal(startVoice.s.s.playbackRate.value,1,'Natural startup pitch and duration');
for(const [key,name]of [['i','idle'],['p','power']]){
 assert.equal(startVoice[key].s.loopStart,segments[name][0]);
 assert.equal(startVoice[key].s.loopEnd,segments[name][0]+segments[name][1]);
 assert.equal(startVoice[key].s.started[0],startVoice.loopAt,'Loops scheduled near end of actual startup');
}
assert.ok(startVoice.loopAt>startVoice.startedAt);
assert.equal(Eng.phase(startVoice.sp,1),'Starting');
clock=(startVoice.readyAt+.1)*1000;tick();
assert.equal(startVoice.stage,'running');
assert.notEqual(Eng.phase(startVoice.sp,.24),'Starting');
assert.equal(startVoice.s.g.gain.value,Math.cos(Math.PI/2));
assert.equal(startVoice.i.s.playbackRate.value,1);
assert.equal(startVoice.p.s.playbackRate.value,1);
Eng.volume(-4);assert.equal(Eng.vol,0);Eng.volume(8);assert.equal(Eng.vol,1);
Eng.volume(NaN);assert.equal(Eng.vol,1);Mix.off=true;Mix.changed();
assert.equal(nodes.find(n=>n.kind==='gain').gain.value,0,'Master mute reaches engine output');
Mix.off=false;Mix.changed();
Eng.set(Infinity);assert.equal(Eng.cur.want,0);Eng.set(.65);tick();
assert.ok(Eng.cur.rpm>=0&&Eng.cur.rpm<.65);
const former=Eng.cur;Eng.stop(true);release();
for(const n of [former.s.s,former.s.g,former.i.s,former.i.g,former.p.s,former.p.g,former.lp,former.g])assert.ok(n.disconnected);
assert.equal(frames.size,0);

// Cancelling during startup must stop even future-scheduled loops.
await Eng.start('ca-43',{rpm:.24});const cancelledVoice=Eng.cur;Eng.shut();release();
assert.equal(Eng.cur,null);
for(const key of ['s','i','p']){assert(cancelledVoice[key].s.stopped);assert(cancelledVoice[key].s.disconnected)}
manual=true;
const older=Eng.start('ca-29'),newer=Eng.start('sf-61');
pending[1].resolve();assert.equal(await newer,true);pending[0].resolve();
assert.equal(await older,false);assert.equal(Eng.cur.id,'sf-61','Latest aircraft wins an out-of-order fetch');
pending.length=0;
const cancelled=Eng.start('ca-18');Eng.stop();pending[0].resolve();assert.equal(await cancelled,false);assert.equal(Eng.cur,null);
pending.length=0;
const hiddenStart=Eng.start('aew-12');env.document.hidden=true;listeners.get('visibilitychange')();
pending[0].resolve();assert.equal(await hiddenStart,true);
assert.equal(Eng._ctx.state,'suspended','A load completing in a hidden tab stays suspended');
Eng.stop();env.document.hidden=false;pending.length=0;
const controls=Object.fromEntries(['go','t','o','run','v'].map(k=>['#eng-'+k,{}]));
controls['#eng-c']={isConnected:true,clientWidth:180,clientHeight:50,getContext:()=>({clearRect(){},fillRect(){}})};
env.$=selector=>controls[selector];env.devicePixelRatio=1;env.calm=()=>true;
env.addEventListener=()=>{};env.removeEventListener=()=>{};
const dispose=vm.runInContext("engInit({id:'ga-10'}, {})",env);
const panelStart=controls['#eng-go'].onclick();
assert.equal(Eng.pending.id,'ga-10');assert.equal(Eng.pending.own,'page');
dispose();const label=controls['#eng-go'].textContent;pending[0].resolve();await panelStart;
assert.equal(Eng.cur,null,'Navigation cancels a pending page engine');
assert.equal(controls['#eng-go'].textContent,label,'Disposed panel is not updated after decode');
manual=false;pending.length=0;

await Eng._ctx.suspend();resumeFailure=true;
assert.equal(await Eng.start('aew-8'),false,'AudioContext resume rejection is handled');
assert.equal(await Eng.start('aew-8'),true,'A blocked resume can be retried');
rejectNext=true;assert.equal(await Eng.start('ca-36'),false);
assert.equal(await Eng.start('ca-36'),true,'Failed requests can be retried');
decodeFailure=true;assert.equal(await Eng.start('ca-17'),false);
assert.equal(await Eng.start('ca-17'),true,'Decode failures can be retried without an unhandled rejection');
assert.equal(await Eng.start('ca-22',{ext:true}),true);
assert.equal(Eng.cur.h,null,'A stale longer aircraft file cannot activate the howl layer');
Eng.set(7,5);assert.equal(Eng.cur.rpm,1);assert.equal(Eng.cur.share,1);
Eng.set(-2,-1);assert.equal(Eng.cur.rpm,0);assert.equal(Eng.cur.share,0);
Eng.set(.75,.8);tick();
assert.ok(Eng.cur.i.s.playbackRate.value<=1.02&&Eng.cur.p.s.playbackRate.value<=1.001);
env.document.hidden=true;listeners.get('visibilitychange')();assert.equal(Eng._ctx.state,'suspended');
env.document.hidden=false;listeners.get('visibilitychange')();await Promise.resolve();await Promise.resolve();
assert.equal(Eng._ctx.state,'running');
await Eng.start('mbt-81',{ext:true});
assert.ok(Eng.cur.h);assert.equal(Eng.cur.modulators.length,2,'Legacy ground sound retains its designed layer');
assert.ok(!requests.at(-1).includes('?v='));
Eng.stop();release();assert.equal(Mix.activity,false);assert.equal(ducks.at(-1),false);
assert.equal(frames.size,0);
assert.ok(nodes.filter(n=>n.kind==='source'||n.kind==='oscillator').every(n=>n.stopped&&n.disconnected));
assert.ok(parameters.every(p=>p.calls.every(([x])=>Number.isFinite(x))));
console.log('One-shot natural-speed startup, scheduled idle handoff, startup cancellation, race/cancel/retry, cache version, mute, bounded controls, cabin, ground compatibility and node release: pass');
