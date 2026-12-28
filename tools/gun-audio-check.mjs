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
  createBufferSource(){const n=new Node;n.starts=[];n.stops=[];n.start=t=>n.starts.push(t);n.stop=t=>n.stops.push(t);n.finish=()=>n.onended?.();audio.sources.push(n);return n}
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

const base=fixture(),equipment=base.HOA.equipment.filter(e=>e.gun||/^(gp-27|acg-30)$/.test(e.id)),mapping=equipment.map(e=>({id:e.id,gun:e.gun,record:base.Fx.recording(e.id,e.gun)}));
assert.equal(mapping.length,32,'30 aircraft guns and two Air armament records are covered');
assert.equal(mapping.filter(e=>!e.record?.adapted).length,1,'Only AH-64 is labelled a direct type match');
assert.equal(mapping.find(e=>!e.record.adapted).id,'ah-64');
assert.equal(new Set(mapping.map(e=>e.record.family)).size,11);
assert.equal(Object.keys(manifest.sources).length,4,'Four independently credited source recordings');
const hashes=new Set;let bytes=0;
for(const[family,item]of Object.entries(manifest.families)){
 const path='assets/audio/guns/'+item.file,b=read(path),wave=pcm(b),hash=crypto.createHash('sha256').update(b).digest('hex');
 assert.equal(hash,item.sha256);assert(!hashes.has(hash),'Every family asset has distinct PCM content');hashes.add(hash);bytes+=b.length;
 assert.equal(wave.sampleRate,44100);assert(wave.duration>1.5&&wave.duration<3);assert(Math.abs(wave.duration-item.duration)<.00002);
 let peak=0,square=0,dc=0;for(const x of wave.samples){assert(Number.isFinite(x));peak=Math.max(peak,Math.abs(x));square+=x*x;dc+=x}
 const rms=Math.sqrt(square/wave.length);assert(peak>.1&&peak<.86,'Level headroom retained');assert(rms>.02&&rms<.18);assert(Math.abs(dc/wave.length)<.002);assert.equal(wave.samples[0],0);assert.equal(wave.samples.at(-1),0);
 assert(manifest.sources[item.source]?.url.startsWith('https://www.dvidshub.net/video/'));assert(item.segments.length);assert(mapping.some(e=>e.record.family===family),'No unused family recording');
}
for(const row of mapping){
 assert(row.record,`${row.id} resolves a recording`);assert(manifest.families[row.record.family]);
 if(row.gun)assert.equal(base.Fx.recording('future-airframe',row.gun).family,row.record.family,`${row.id} explicit map agrees with its canonical mechanism/calibre`);
 assert.equal(await base.Fx.gun(row.id,row.gun),true);assert(base.audio.sources.at(-1).buffer.recorded,'Aircraft path only starts decoded PCM');
 assert.equal(base.audio.sources.at(-1).connections[0].connections.length,1,'Recorded sound bypasses synthetic reverb');base.audio.sources.at(-1).finish();
}
assert.equal(base.audio.fetches.length,11,'Family sharing uses one download per asset');assert.equal(base.audio.decodes.length,11);assert.equal(base.Fx.busy,false);assert(!base.Mix.live.includes('fx'));

// Prewarming is silent and does not create an autoplay-sensitive AudioContext.
{
 const f=fixture();assert.equal(await f.Fx.warm('sf-25'),true);assert.equal(f.audio.contexts.length,0);assert.equal(f.audio.sources.length,0);
 assert.equal(await f.Fx.ready('sf-25'),true);assert.equal(f.audio.contexts[0].resumes,1);assert.equal(f.audio.sources.length,0);assert.equal(await f.Fx.gun('sf-25'),true);assert.equal(f.audio.fetches.length,1);assert.equal(f.audio.decodes.length,1);
 const old=f.audio.sources.at(-1);assert.equal(await f.Fx.gun('ca-29'),true);assert(old.stops.length);const now=f.audio.sources.at(-1);old.finish();assert.equal(f.Fx.busy,true);assert(f.Mix.live.includes('fx'));f.Fx.stop(true);f.flushTimers();assert(now.disconnected);assert.equal(f.Fx.busy,false);assert(!f.Mix.live.includes('fx'));
}

// The older fetch must never start after a later click wins.
{
 const f=fixture(),gate=deferred();f.audio.fetchGate.set('rotary-six-27.wav',gate);const old=f.Fx.gun('sf-25');await turn();const latest=f.Fx.gun('ca-29');assert.equal(await latest,true);gate.resolve();assert.equal(await old,false);assert.equal(f.audio.sources.length,1);assert.equal(f.audio.sources[0].buffer.sourceHash,manifest.families['rotary-four'].sha256);
}

// Concurrent warm/ready/fire calls share one in-flight download and decode.
{
 const f=fixture(),gate=deferred();f.audio.fetchGate.set('rotary-six-27.wav',gate);const warm=f.Fx.warm('sf-25'),ready=f.Fx.ready('sf-25'),gun=f.Fx.gun('sf-25');gate.resolve();assert.deepEqual(await Promise.all([warm,ready,gun]),[true,true,true]);assert.equal(f.audio.fetches.length,1);assert.equal(f.audio.decodes.length,1);assert.equal(f.audio.sources.length,1);
}

// Every lifecycle cancellation also invalidates a decode already in progress.
for(const action of ['stop','hidden','mute','volume']){
 const f=fixture(),gate=deferred();f.audio.decodeGate=gate;const pending=f.Fx.gun('ca-43');await turn();assert.equal(f.audio.decodes.length,1);
 if(action==='stop')f.Fx.stop(true);if(action==='hidden'){f.document.hidden=true;f.events.get('visibilitychange')()}if(action==='mute')f.Mix.toggle(true);if(action==='volume')f.Fx.volume(0);
 gate.resolve();assert.equal(await pending,false,action+' cancels pending decoded playback');assert.equal(f.audio.sources.length,0);assert.equal(f.Fx.busy,false);
}

// Failed network, decoding or resume is contained and can recover on a new click.
for(const failure of ['failFetch','failDecode','failResume']){
 const f=fixture();f.audio[failure]=1;assert.equal(await f.Fx.gun('ga-10'),false);assert.equal(f.audio.sources.length,0,'No synthetic substitute after failure');await turn();assert.equal(await f.Fx.gun('ga-10'),true);assert.equal(f.audio.sources.length,1);assert.equal(f.audio.sources[0].buffer.recorded,true);
}
{
 const f=fixture();f.Mix.toggle(true);assert.equal(await f.Fx.gun('ca-29'),false);assert.equal(await f.Fx.ready('ca-29'),false);assert.equal(f.audio.contexts.length,0);f.Mix.toggle(false);f.Fx.volume(0);assert.equal(await f.Fx.gun('ca-29'),false);f.Fx.volume(.3);assert.equal(await f.Fx.gun('ca-29'),true);assert.equal(f.storage.get('fx-vol'),.3);assert(Math.abs(f.audio.gains[0].gain.value-.27)<1e-9);f.Mix.toggle(true);assert.equal(f.audio.gains[0].gain.value,0);assert.equal(f.Fx.busy,false);f.flushTimers();assert(f.audio.sources[0].disconnected);
}
{
 const f=fixture();assert.equal(await f.Fx.gun('unknown','unidentified weapon'),false);assert.equal(f.audio.sources.length,0);
 for(const id of ['gp-27','acg-30']){assert.equal(await f.Fx.effect({id,domain:'Air'}),true);assert(f.audio.sources.at(-1).buffer.recorded)}
 for(const id of ['mg-12','tc-120','gbu-5','ew-14']){assert.equal(await f.Fx.effect({id,domain:'Ground'}),true);assert(!f.audio.sources.at(-1).buffer.recorded);assert.equal(f.audio.sources.at(-1).connections[0].connections.length,2)}
 f.Fx.stop();f.flushTimers();assert(f.audio.sources.every(s=>s.disconnected));
}

console.log(JSON.stringify({aircraftGuns:30,airArmamentPreviews:2,directTypeMatch:1,documentedAdaptations:31,unavailable:0,recordedFamilies:11,sourceRecordings:4,bytes,validation:'PCM format, SHA-256 integrity, distinct family files, finite levels/headroom/DC/endpoints, complete canonical mapping, silent prewarm, resume, caching, latest-click wins, stop/hide/mute/volume cancellation, failure retry, cleanup and procedural-effect regression'},null,2));
console.log('PASS: recorded gun assets and async playback lifecycle. Web Audio nodes are fixtures; listening acceptance is not claimed.');
