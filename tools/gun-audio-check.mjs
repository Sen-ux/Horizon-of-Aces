/* Local asset and playback-lifecycle checks. The real sound.js executes in a VM
   with explicit Web Audio / document / fetch fixtures; this is not a listening
   test or a substitute for browser Web Audio acceptance. Run: node tools/gun-audio-check.mjs */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import crypto from 'node:crypto';

const repo=new URL('../',import.meta.url),read=path=>fs.readFileSync(new URL(path,repo)),manifest=JSON.parse(read('assets/audio/guns/manifest.json'));
const deferred=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b});return{promise,resolve,reject}};
const turn=async()=>{for(let i=0;i<12;i++)await Promise.resolve()};

function pcm(bytes){
 const b=Buffer.from(bytes);assert.equal(b.toString('ascii',0,4),'RIFF');assert.equal(b.toString('ascii',8,12),'WAVE');
 let format,data;for(let offset=12;offset+8<=b.length;){const size=b.readUInt32LE(offset+4),name=b.toString('ascii',offset,offset+4);if(name==='fmt ')format=b.subarray(offset+8,offset+8+size);if(name==='data')data=b.subarray(offset+8,offset+8+size);offset+=8+size+(size&1)}
 assert(format&&data,'PCM WAV contains format and data');assert.equal(format.readUInt16LE(0),1);assert.equal(format.readUInt16LE(2),1);assert.equal(format.readUInt16LE(14),16);const sampleRate=format.readUInt32LE(4),samples=new Float32Array(data.length/2);for(let i=0;i<samples.length;i++)samples[i]=data.readInt16LE(i*2)/32768;
 return{length:samples.length,duration:samples.length/sampleRate,sampleRate,samples,recorded:true,sourceHash:crypto.createHash('sha256').update(b).digest('hex'),getChannelData:()=>samples};
}

function fixture(){
 const audio={contexts:[],sources:[],gains:[],fetches:[],decodes:[],warnings:[],toasts:[],fetchGate:new Map,decodeGate:null,failFetch:0,failDecode:0,failResume:0};
 const storage=new Map,events=new Map,timers=new Map;let tid=0;
 class Param{constructor(){this.value=0}setTargetAtTime(v){this.value=v}cancelScheduledValues(){}}
 class Node{constructor(){this.connections=[];this.disconnected=false}connect(n){this.connections.push(n);return n}disconnect(){this.disconnected=true;this.connections=[]}}
 class AudioContext{constructor(){this.sampleRate=44100;this.currentTime=0;this.state='suspended';this.destination=new Node;audio.contexts.push(this)}
  createGain(){const n=new Node;n.gain=new Param;audio.gains.push(n);return n}
  createDynamicsCompressor(){const n=new Node;for(const k of ['threshold','knee','ratio','attack','release'])n[k]=new Param;return n}
  createConvolver(){return new Node}
  createBuffer(channels,length,sampleRate){const data=Array.from({length:channels},()=>new Float32Array(length));return{length,sampleRate,duration:length/sampleRate,getChannelData:i=>data[i]}}
  createBufferSource(){const n=new Node;n.playbackRate=new Param;n.playbackRate.value=1;n.starts=[];n.stops=[];n.start=t=>n.starts.push(t);n.stop=t=>n.stops.push(t);n.finish=()=>n.onended?.();audio.sources.push(n);return n}
  async resume(){this.resumes=(this.resumes||0)+1;if(audio.failResume){audio.failResume--;throw Error('resume denied')}this.state='running'}
  async decodeAudioData(bytes){audio.decodes.push(bytes);if(audio.decodeGate)await audio.decodeGate.promise;if(audio.failDecode){audio.failDecode--;throw Error('decode failed')}return pcm(bytes)}
 }
 const context={AudioContext,document:{hidden:false,getElementById:()=>null,addEventListener:(name,fn)=>events.set(name,fn)},store:{get:(k,d)=>storage.has(k)?storage.get(k):d,set:(k,v)=>storage.set(k,v)},toast:message=>audio.toasts.push(message),console:{warn:(...a)=>audio.warnings.push(a)},setTimeout:(fn)=>{const id=++tid;timers.set(id,fn);return id},clearTimeout:id=>timers.delete(id),fetch:async path=>{
  audio.fetches.push(path);const gate=audio.fetchGate.get(path.split('/').pop().split('?')[0]);if(gate)await gate.promise;
  if(audio.failFetch){audio.failFetch--;return{ok:false,status:503}}
  const b=read(path.split('?')[0]);return{ok:true,status:200,arrayBuffer:async()=>b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)};
 }};context.window=context;vm.createContext(context);vm.runInContext(read('data/equipment.js').toString(),context);vm.runInContext(read('js/sound.js').toString(),context);
 return{...context,audio,storage,events,flushTimers(){for(const[id,fn]of [...timers]){timers.delete(id);fn()}}};
}

const base=fixture(),equipment=base.HOA.equipment;
const mapping=Object.entries(manifest.equipment).map(([id,family])=>({id,family,equipment:equipment.find(e=>e.id===id),profile:base.Fx.profile(id)}));
assert.equal(manifest.formatVersion,2);
for(const e of equipment.filter(e=>e.gun))assert(base.Fx.profile(e.id,e.gun),e.id+' declares a recorded or unavailable weapon profile');
const available=mapping.filter(e=>e.profile?.available),unavailable=mapping.filter(e=>!e.profile?.available);
assert(available.length>=13,'The four core real weapon families remain available');
assert(Object.keys(manifest.families).length>=4);
const hashes=new Set;let bytes=0;
for(const[family,item]of Object.entries(manifest.families)){
 const b=read('assets/audio/guns/'+item.file),wave=pcm(b),hash=crypto.createHash('sha256').update(b).digest('hex');
 assert.equal(hash,item.sha256);hashes.add(hash);bytes+=b.length;
 assert.equal(wave.sampleRate,44100);assert(wave.duration>.25&&wave.duration<8);assert(Math.abs(wave.duration-item.duration)<.00002);
 let peak=0,square=0,dc=0;for(const x of wave.samples){assert(Number.isFinite(x));peak=Math.max(peak,Math.abs(x));square+=x*x;dc+=x}
 const rms=Math.sqrt(square/wave.length);assert(peak>.1&&peak<.86,'Level headroom retained');assert(rms>.005&&rms<.18);assert(Math.abs(dc/wave.length)<.002);assert.equal(wave.samples[0],0);assert.equal(wave.samples.at(-1),0);
 assert(manifest.sources[item.source]?.url.startsWith('https://'));
 assert.equal(item.playbackSpeed,1);assert.equal(item.pitchShiftSemitones,0);assert.equal(item.resequenced,false);
 assert.equal(item.segments.length,1,'Every preview is one contiguous source interval');
 assert(Math.abs(wave.duration-(item.segments[0][1]-item.segments[0][0]))<1/44100);
 assert.equal(item.calibreMm,manifest.profiles[family].calibreMm);assert.equal(item.mechanism,manifest.profiles[family].mechanism);
 assert(mapping.some(e=>e.family===family),'Every shipped family has an equipment mapping');
}
const shipped=fs.readdirSync(new URL('assets/audio/guns/',repo)).filter(n=>n.endsWith('.wav')).sort();
assert.deepEqual(shipped,Object.values(manifest.families).map(x=>x.file).sort(),'No superseded fictional-pitch files remain in the bank');
for(const row of mapping){
 assert(row.equipment,row.id+' exists in equipment data');assert(row.profile,row.id+' has a profile');assert.equal(row.profile.family,row.family);
 const canonical=row.equipment.gun||'',mm=/(\d+(?:\.\d+)?)\s*mm/i.exec(canonical);
 if(mm)assert.equal(row.profile.calibreMm,Number(mm[1]),row.id+' recording profile agrees with canonical calibre');
 if(canonical){const byName=base.Fx.profile('unmapped-future-record',canonical);if(byName)assert.equal(byName.family,row.family,row.id+' named weapon agrees with explicit mapping')}
 const before=base.audio.sources.length,fetches=base.audio.fetches.length;
 assert.equal(await base.Fx.gun(row.id,canonical),row.profile.available);
 if(row.profile.available){
  assert(manifest.families[row.family]);const node=base.audio.sources.at(-1);assert(node.buffer.recorded);assert.equal(node.playbackRate.value,1);assert.equal(node.connections[0].connections.length,1,'Native recording bypasses artificial reverb');node.finish();
 }else{
  assert(!manifest.families[row.family]);assert.equal(base.Fx.recording(row.id,canonical),null);assert(row.profile.reason.length>10);
  assert.equal(base.audio.sources.length,before,'Unavailable gun creates no substitute');assert.equal(base.audio.fetches.length,fetches);
 }
}
assert.equal(base.audio.fetches.length,Object.keys(manifest.families).length);assert.equal(base.audio.decodes.length,Object.keys(manifest.families).length);assert.equal(base.Fx.busy,false);
assert.equal(base.Fx.profile('unknown','30 mm single-barrel gun'),null,'Calibre and barrel count do not guess a real source identity');
assert.equal(base.Fx.profile('unknown','27 mm six-barrel rotary gun'),null);
assert.equal(base.Fx.profile('unknown','25 mm GAU-22/A four-barrel rotary cannon').family,'gau22-25');
assert.equal(base.Fx.profile('unknown','30 mm M230 chain gun').family,'m230-30');
{
 const f=fixture(),unknown={id:'unknown',gun:'30 mm single-barrel gun',domain:'Ground'};
 assert.equal(await f.Fx.effect(unknown),false,'An unmapped gun cannot fall through to a procedural motor effect');
 assert.equal(f.Fx._wave('effect',unknown),null);assert.equal(f.audio.contexts.length,0);assert.equal(f.audio.sources.length,0);assert.equal(f.audio.fetches.length,0);
}

// Prewarming stays silent and family sharing avoids duplicate network/decodes.
{
 const f=fixture();assert.equal(await f.Fx.warm('sf-25'),true);assert.equal(f.audio.contexts.length,0);assert.equal(f.audio.sources.length,0);
 assert.equal(await f.Fx.ready('sf-25'),true);assert.equal(f.audio.contexts[0].resumes,1);assert.equal(f.audio.sources.length,0);assert.equal(await f.Fx.gun('sf-25'),true);assert.equal(f.audio.fetches.length,1);assert.equal(f.audio.decodes.length,1);
 const old=f.audio.sources.at(-1);assert.equal(await f.Fx.gun('ca-29'),true);assert(old.stops.length);const now=f.audio.sources.at(-1);old.finish();assert(f.Fx.busy);f.Fx.stop(true);f.flushTimers();assert(now.disconnected);assert(!f.Fx.busy);
}
{
 const f=fixture(),gate=deferred();f.audio.fetchGate.set('m61-20.wav',gate);const old=f.Fx.gun('sf-25');await turn();assert.equal(await f.Fx.gun('ca-29'),true);gate.resolve();assert.equal(await old,false);assert.equal(f.audio.sources.length,1);assert.equal(f.audio.sources[0].buffer.sourceHash,manifest.families['gau22-25'].sha256);
}
{
 const f=fixture(),gate=deferred();f.audio.fetchGate.set('m61-20.wav',gate);const jobs=[f.Fx.warm('sf-25'),f.Fx.ready('sf-25'),f.Fx.gun('sf-25')];gate.resolve();assert.deepEqual(await Promise.all(jobs),[true,true,true]);assert.equal(f.audio.fetches.length,1);assert.equal(f.audio.decodes.length,1);
}
for(const action of ['stop','hidden','mute','volume','unavailable']){
 const f=fixture(),gate=deferred();f.audio.decodeGate=gate;const pending=f.Fx.gun('ca-29');await turn();assert.equal(f.audio.decodes.length,1);
 if(action==='stop')f.Fx.stop(true);if(action==='hidden'){f.document.hidden=true;f.events.get('visibilitychange')()}if(action==='mute')f.Mix.toggle(true);if(action==='volume')f.Fx.volume(0);if(action==='unavailable')await f.Fx.gun('unknown','unidentified weapon');
 gate.resolve();assert.equal(await pending,false,action+' cancels pending playback');assert.equal(f.audio.sources.length,0);assert.equal(f.Fx.busy,false);
}
for(const failure of ['failFetch','failDecode','failResume']){
 const f=fixture();f.audio[failure]=1;assert.equal(await f.Fx.gun('ga-10'),false);assert.equal(f.audio.sources.length,0);await turn();assert.equal(await f.Fx.gun('ga-10'),true);assert(f.audio.sources[0].buffer.recorded);
}
{
 const f=fixture();f.Mix.toggle(true);assert.equal(await f.Fx.gun('ca-29'),false);assert.equal(await f.Fx.ready('ca-29'),false);assert.equal(f.audio.contexts.length,0);f.Mix.toggle(false);f.Fx.volume(0);assert.equal(await f.Fx.gun('ca-29'),false);f.Fx.volume(.3);assert.equal(await f.Fx.gun('ca-29'),true);assert.equal(f.storage.get('fx-vol'),.3);assert(Math.abs(f.audio.gains[0].gain.value-.27)<1e-9);f.Mix.toggle(true);assert.equal(f.audio.gains[0].gain.value,0);f.flushTimers();assert(f.audio.sources[0].disconnected);
}
for(const row of unavailable){
 const f=fixture();assert.equal(await f.Fx.warm(row.id),false);assert.equal(await f.Fx.ready(row.id),false);assert.equal(await f.Fx.gun(row.id),false);assert.equal(await f.Fx.effect(row.equipment),false);assert.equal(f.audio.contexts.length,0);assert.equal(f.audio.sources.length,0);assert.equal(f.audio.fetches.length,0);assert.equal(f.Fx._wave('gun',row.equipment),null);
}
{
 const f=fixture();for(const row of available){assert.equal(await f.Fx.effect(row.equipment),true);assert(f.audio.sources.at(-1).buffer.recorded)}
 for(const id of ['gbu-5','ew-14']){assert.equal(await f.Fx.effect({id,domain:'Ground'}),true);assert(!f.audio.sources.at(-1).buffer.recorded);assert.equal(f.audio.sources.at(-1).connections[0].connections.length,2)}
 f.Fx.stop();f.flushTimers();assert(f.audio.sources.every(s=>s.disconnected));
}
console.log(JSON.stringify({mappedWeapons:mapping.length,available:available.length,unavailable:unavailable.length,recordedFamilies:Object.keys(manifest.families).length,sourceRecordings:Object.keys(manifest.sources).length,bytes,validation:'native contiguous PCM and source hashes, canonical calibres, explicit missing families, no synthetic gun fallback, silent prewarm, async cache/cancellation/retry/mute/volume, effect routing'},null,2));
console.log('PASS: native gun assets and playback lifecycle. Audio nodes are fixtures; listening acceptance is not claimed.');
