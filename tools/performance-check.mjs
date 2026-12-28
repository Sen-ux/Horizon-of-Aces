/* Reproducible CPU/asset checks; no browser, GPU driver or FPS benchmark.
   Run: node tools/performance-check.mjs
   Geometry submission estimates use actual base bounds over 16 stated views.
   GPU timer tests exercise asynchronous API semantics with a mock context. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import vm from 'node:vm';
import {fileURLToPath} from 'node:url';
import {performance} from 'node:perf_hooks';
import * as T from '../js/vendor/three.min.js';
import {HorizonEngine, FRAME_POLICY, spatialBins} from '../js/horizon-engine.js';
import {load as loadBase, reset as resetBases, uni as baseUniforms} from '../js/bases.js';

const root = new URL('../', import.meta.url);
const read = path => fs.readFileSync(new URL(path, root));
const round = (value, places = 2) => +value.toFixed(places);
const report = {scope:'CPU-only checks and nominal allocation estimates. No measured GPU memory, GPU frame time or browser FPS.', checks:[]};
function renderer(gl = null) {
  return {autoClear:true, target:null, renders:0, binds:0,
    capabilities:{maxTextureSize:8192, getMaxAnisotropy:()=>8},
    getContext:()=>gl, getRenderTarget(){return this.target;},
    setRenderTarget(target){this.target=target;this.binds++;},
    render(){this.renders++;},
    info:{autoReset:true, render:{calls:0,triangles:0}, memory:{textures:0,geometries:0},
      reset(){this.render.calls=0;this.render.triangles=0;}}
  };
}

function cacheFixture() {
  const source=read('js/bases.js').toString();
  const region=source.slice(source.indexOf('let tex='),source.indexOf('async function unpack('))
    .replace('export const reset=', 'const reset=');
  assert.ok(region.includes('async function materials('),'The cache contract must remain available for an isolated lifecycle test');
  const requests=[], targets=[];
  class Loader {
    load(path, ok, progress, fail) {
      const texture=new T.Texture;texture.userData.disposals=0;
      texture.addEventListener('dispose',()=>texture.userData.disposals++);
      requests.push({path,texture,ok:()=>ok(texture),fail});return texture;
    }
  }
  class Target extends T.WebGLArrayRenderTarget {
    constructor(...args){super(...args);this.disposals=0;this.addEventListener('dispose',()=>this.disposals++);targets.push(this);}
  }
  const context=vm.createContext({T:{...T,TextureLoader:Loader,WebGLArrayRenderTarget:Target},
    url:p=>p,D:'',mat:null,uni:{ta:{value:'old'},tb:{value:'old'}}});
  vm.runInContext(region+'\nthis.materials=materials;this.reset=reset;',context);
  return {requests,targets,context};
}

async function checkCache() {
  const f=cacheFixture(),r=renderer(),previous={name:'previous-target'};r.target=previous;
  const a=f.context.materials(r,false),b=f.context.materials(r,false);
  assert.equal(f.requests.length,2,'Concurrent first loads share the two source requests');
  f.requests.forEach(q=>q.ok());const [one,two]=await Promise.all([a,b]);
  assert.equal(one,two,'Concurrent loads share one array pair');
  assert.equal(r.renders,54,'Only27layers in each of two arrays are uploaded');
  assert.equal(f.targets.length,2);assert.ok(f.targets.every(t=>t.depth===27&&t.width===512&&t.height===512));
  assert.equal(r.target,previous);assert.equal(r.autoClear,true);
  assert.ok(f.requests.every(q=>q.texture.userData.disposals===1));
  assert.equal(await f.context.materials(r,false),one);assert.equal(f.requests.length,2);
  let materialDisposals=0;const material=new T.ShaderMaterial;
  material.addEventListener('dispose',()=>materialDisposals++);f.context.mat={shared:material};
  vm.runInContext('mset=mat;',f.context);
  const compact=f.context.materials(r,true);assert.equal(f.requests.length,4);
  assert.ok(f.targets.every(t=>t.disposals===1),'A changed array size releases the previous cache');
  f.requests.slice(2).forEach(q=>q.ok());await compact;
  assert.equal(f.targets.length,4);assert.ok(f.targets.slice(2).every(t=>t.width===256));f.context.reset();
  assert.ok(f.targets.every(t=>t.disposals===1));assert.equal(materialDisposals,1,'Shared shader material is disposed once');
  assert.equal(f.context.uni.ta.value,null);assert.equal(f.context.uni.tb.value,null);

  const stale=cacheFixture(),oldRenderer=renderer(),newRenderer=renderer();
  const old=stale.context.materials(oldRenderer,false).catch(error=>error);
  stale.context.reset();const current=stale.context.materials(newRenderer,true);
  stale.requests.slice(2).forEach(q=>q.ok());const winner=await current;
  stale.requests.slice(0,2).forEach(q=>q.ok());const error=await old;
  assert.equal(error.name,'AbortError');assert.equal(oldRenderer.renders,0);assert.equal(oldRenderer.binds,0,'Stale completion performs no GPU target operations');
  assert.equal(await stale.context.materials(newRenderer,true),winner);
  assert.equal(stale.targets.length,2);assert.ok(stale.targets.every(t=>t.width===256&&t.depth===27));
  assert.ok(stale.requests.every(q=>q.texture.userData.disposals===1));stale.context.reset();

  const failed=cacheFixture(),broken=renderer();broken.target=previous;
  let p=failed.context.materials(broken,false).catch(error=>error);
  failed.requests[0].ok();failed.requests[1].fail(new Error('Atlas fetch failed'));
  assert.match((await p).message,/Atlas fetch failed/);assert.equal(failed.targets.length,0);
  assert.equal(failed.requests[0].texture.userData.disposals,1);
  const render=broken.render;broken.render=function(){render.call(this);if(this.renders===3)throw new Error('Upload failed');};
  p=failed.context.materials(broken,false).catch(error=>error);failed.requests.slice(2).forEach(q=>q.ok());
  assert.match((await p).message,/Upload failed/);assert.equal(failed.targets.length,1);
  assert.equal(failed.targets[0].disposals,1);assert.equal(broken.target,previous);assert.equal(broken.autoClear,true);
  assert.ok(failed.requests.slice(2).every(q=>q.texture.userData.disposals===1));failed.context.reset();
  report.checks.push('Shared material single-flight, 27 layers, size changes, stale reset, partial failure, upload failure and deterministic ownership');
}

function environmentFixture({compact=false,onChange=()=>{}}={}) {
  const source=read('js/environment-materials.js').toString().replace(/^import .*;\s*$/m,'')
    .replace(/\bexport\s+(?=const|function)/g,'').replaceAll('import.meta.url',JSON.stringify(new URL('js/environment-materials.js',root).href));
  const requests=[],targets=[],warnings=[],liveSources=new Set(),passes=[];let peakLiveSources=0;
  class Loader {
    loadAsync(path){return new Promise((resolve,reject)=>{
      const texture=new T.Texture({width:2048,height:2048});texture.userData={path,disposals:0};
      texture.addEventListener('dispose',()=>{texture.userData.disposals++;liveSources.delete(texture);});
      requests.push({texture,path,ok:()=>resolve(texture),fail:reject});
    });}
  }
  class Target extends T.WebGLArrayRenderTarget {
    constructor(...args){super(...args);this.disposals=0;this.addEventListener('dispose',()=>this.disposals++);targets.push(this);}
  }
  const context=vm.createContext({T:{...T,TextureLoader:Loader,WebGLArrayRenderTarget:Target},URL,
    console:{warn:(...args)=>warnings.push(args)}});
  vm.runInContext(source+'\nthis.create=createEnvironmentMaterials;',context);
  const r=renderer(),previous={name:'calling-render-target'};r.target=previous;
  r.setRenderTarget=function(target,slot=0){this.target=target;this.slot=slot;this.binds++;};
  r.render=function(scene){const u=scene.children[0].material.uniforms;
    for(const name of ['colour','normal','arm']){const texture=u[name].value;
      assert.equal(texture.userData.disposals,0,'GPU packing never reuses a disposed source');
      assert.equal(texture.flipY,true,'OpenGL surface maps retain the base-atlas orientation');liveSources.add(texture);}
    peakLiveSources=Math.max(peakLiveSources,liveSources.size);
    passes.push({slot:this.slot,pass:u.dataPass.value,colour:u.colour.value.userData.path,normal:u.normal.value.userData.path,arm:u.arm.value.userData.path,mips:this.target.texture.generateMipmaps});
    this.renders++;if(this.failAt===this.renders)throw new Error('Surface upload failed');
  };
  const baseUniforms={},api=context.create({renderer:r,baseUniforms,compact,onChange:()=>onChange({r,previous,api,targets})});
  return {api,r,previous,baseUniforms,requests,targets,warnings,passes,get peakLiveSources(){return peakLiveSources;}};
}

async function checkEnvironmentMaterials() {
  let notifications=0;const f=environmentFixture({onChange:({r,previous})=>{
    notifications++;assert.equal(r.target,previous,'Notification runs after the caller render target is restored');
    assert.equal(r.autoClear,true,'Notification observes the caller clear policy');
  }});
  const a={name:'fort-halden',base:{},quality:1};
  const p=f.api.setEnvironment(a),same=f.api.setEnvironment(a);assert.equal(f.requests.length,9,'Concurrent requests share one three-surface load');
  f.requests.slice().reverse().forEach(q=>q.ok());await Promise.all([p,same]);
  assert.equal(f.r.renders,6);assert.equal(f.targets.length,2);assert.equal(f.api.stats.nominalGpuBytes,32*1048576);
  assert.ok(f.targets.every(t=>t.width===1024&&t.depth===3));assert.equal(f.peakLiveSources,3,'Only one source triplet is live on the GPU during packing');
  assert.ok(f.requests.every(q=>q.texture.userData.disposals===1&&q.texture.image===null));assert.equal(notifications,1);
  assert.equal(f.warnings.length,0);assert.equal(f.baseUniforms.surfaceReady.value,1);
  for(let slot=0;slot<3;slot++)for(let pass=0;pass<2;pass++){
    const r=f.passes[slot*2+pass];assert.equal(r.slot,slot);assert.equal(r.pass,pass);assert.equal(r.mips,slot===2);
    assert.ok(r.colour.endsWith('/base-1024.webp')&&r.normal.endsWith('/normal-1024.webp')&&r.arm.endsWith('/arm-1024.webp'));
  }
  const installed=f.baseUniforms.surfaceColour.value;
  const abandoned=f.api.setEnvironment({name:'highland',base:{},quality:1});assert.equal(f.requests.length,18);
  await f.api.setEnvironment(a);f.requests.slice(9).forEach(q=>q.ok());await abandoned;
  assert.equal(f.r.renders,6,'A -> B -> A cancels the obsolete B upload');assert.equal(f.baseUniforms.surfaceColour.value,installed);
  assert.equal(f.api.stats.sources[2],'sparse_grass');assert.equal(f.baseUniforms.naturalMeters.value,2);assert.equal(notifications,1);
  assert.ok(f.requests.every(q=>q.texture.userData.disposals===1));
  const low=f.api.setQuality(3);assert.ok(f.requests.slice(18).every(q=>q.texture.userData.path.endsWith('-512.webp')),'Low quality downloads the smaller working files');f.requests.slice(18).forEach(q=>q.ok());await low;
  assert.equal(f.api.stats.nominalGpuBytes,8*1048576);assert.ok(f.targets.slice(0,2).every(t=>t.disposals===1));
  const high=f.api.setQuality(0);assert.ok(f.requests.slice(27).every(q=>!/-[0-9]+\.webp$/.test(q.texture.userData.path)),'High quality uses native 2K files');f.requests.slice(27).forEach(q=>q.ok());await high;
  assert.equal(f.api.stats.nominalGpuBytes,128*1048576);assert.equal(f.api.stats.resolution,2048);
  f.api.dispose();assert.ok(f.targets.every(t=>t.disposals===1));assert.equal(f.baseUniforms.surfaceReady.value,0);
  await f.api.setEnvironment(a);assert.equal(f.requests.length,36,'Disposed manager cannot start another upload');

  const throwing=environmentFixture({onChange:()=>{throw new Error('Consumer callback failed');}});
  const t=throwing.api.setEnvironment(a);throwing.requests.forEach(q=>q.ok());await t;
  assert.equal(throwing.api.stats.ready,true);assert.ok(throwing.targets.every(rt=>rt.disposals===0),'Consumer error does not dispose successful arrays');
  assert.equal(throwing.r.target,throwing.previous);assert.equal(throwing.warnings.length,1);throwing.api.dispose();

  const stale=environmentFixture();const obsolete=stale.api.setEnvironment(a);
  await stale.api.setEnvironment({name:'sea',base:null});stale.requests.forEach(q=>q.ok());await obsolete;
  assert.equal(stale.r.renders,0);assert.equal(stale.r.binds,0);assert.equal(stale.api.stats.ready,false);
  assert.ok(stale.requests.every(q=>q.texture.userData.disposals===1));stale.api.dispose();

  const failure=environmentFixture();const bad=failure.api.setEnvironment(a);
  failure.requests.forEach((q,i)=>i===3?q.fail(new Error('Missing map')):q.ok());await bad;
  assert.equal(failure.targets.length,0);assert.equal(failure.api.stats.ready,false);
  assert.ok(failure.requests.filter((q,i)=>i!==3).every(q=>q.texture.userData.disposals===1));
  const retry=failure.api.setEnvironment(a);failure.r.failAt=3;failure.requests.slice(9).forEach(q=>q.ok());await retry;
  assert.equal(failure.api.stats.ready,false);assert.ok(failure.targets.every(rt=>rt.disposals===1));
  assert.equal(failure.r.target,failure.previous);assert.equal(failure.r.autoClear,true);
  assert.ok(failure.requests.slice(9).every(q=>q.texture.userData.disposals===1));failure.api.dispose();

  const compact=environmentFixture({compact:true});const c=compact.api.setEnvironment({...a,quality:0});compact.requests.forEach(q=>q.ok());await c;
  assert.equal(compact.api.stats.resolution,1024);assert.equal(compact.api.stats.nominalGpuBytes,32*1048576);
  const balanced=compact.api.setQuality(1);compact.requests.slice(9).forEach(q=>q.ok());await balanced;
  assert.equal(compact.api.stats.resolution,512);assert.equal(compact.api.stats.nominalGpuBytes,8*1048576);compact.api.dispose();
  report.scannedSurfaces={desktopArrayMiB:{high:128,balanced:32,performance:8},compactArrayMiB:{high:32,balanced:8},
    peakMockedSourceTextures:f.peakLiveSources,nominalSourceTripletMiB:48,
    note:'Nominal RGBA8 allocations including array mipmaps. Driver allocation and deferred GPU release are not measured.'};
  report.checks.push('Scanned surface GPU packing order, orientation, source-triplet disposal, desktop/compact budgets, A -> B -> A cancellation, scene exit, failures and safe notification');
}

function checkEngine() {
  const pacing=[];
  for(const hz of [30,60,144])for(let level=0;level<4;level++) {
    const e=new HorizonEngine(renderer());e.setQuality(level);let frames=0;
    for(let i=0;i<hz*5;i++)if(e.due(1000+i*1000/hz))frames++;
    const target=Math.min(hz,FRAME_POLICY[level].fps)*5;
    assert.ok(Math.abs(frames-target)<=1,`${hz}Hz display, level${level}: ${frames} versus ${target} frames`);
    pacing.push({displayHz:hz,level,framesInFiveSeconds:frames});e.dispose();
  }
  let clock=0;const pressures=[],r=renderer(),e=new HorizonEngine(r,{now:()=>clock,budget:{sample:ms=>pressures.push(ms)}});
  e.setQuality(2);assert.equal(r.info.autoReset,false);
  let accepted=0;
  for(let i=0;i<120;i++) {const now=1000+i*1000/60;if(!e.due(now))continue;
    accepted++;clock=now;e.beginFrame(now);r.info.render.calls+=2;r.info.render.triangles+=1234;
    r.info.render.calls+=5;r.info.render.triangles+=4321;clock=now+2;e.endFrame(now);
  }
  assert.ok(pressures.length>0&&pressures.every(ms=>ms<18),'Intentional30fps skipping must not look like slow GPU pressure');
  assert.equal(e.snapshot().drawCalls,7);assert.equal(e.snapshot().triangles,5555,'Pass counters aggregate until endFrame');
  assert.equal(e.snapshot().gpuMs,null);assert.match(e.label(),/GPU timing unavailable/);
  assert.equal(e.due(4000,{hidden:true}),false);assert.equal(e.due(5000,{ready:false}),false);
  e.setActive(false);assert.equal(e.due(6000),false);e.setActive(true);assert.equal(e.due(7000),true);
  e.markIdle();assert.equal(e.snapshot().idle,true);assert.equal(e.snapshot().fps,0);
  e.reset();assert.equal(e.snapshot().fps,0);assert.equal(e.snapshot().cpuMs,0);assert.equal(e.snapshot().gpuMs,null);
  e.setQuality(0);const runs=[];
  for(let now=0;now<300;now+=5)if(e.shouldPass('reflection',now,{dirty:true}))runs.push(now);
  assert.ok(runs.length>1&&runs.slice(1).every((v,i)=>v-runs[i]>=40),'Repeated drag invalidation cannot bypass reflection cadence');
  assert.equal(e.shouldPass('contact',0,{dirty:true}),true);
  assert.equal(e.shouldPass('contact',16,{dirty:true}),false);
  assert.equal(e.shouldPass('contact',50),true,'A throttled dirty contact update remains pending');
  assert.equal(e.shouldPass('contact',100),false,'A static clean pass is cached');
  e.skipPass('shadow');assert.equal(e.shouldPass('shadow',0),false);
  e.dispose();assert.equal(r.info.autoReset,true);assert.equal(e.due(9000),false);

  const queries=[];let active=null,disjoint=false;
  const timer={TIME_ELAPSED_EXT:1,GPU_DISJOINT_EXT:2};
  const gl={QUERY_RESULT_AVAILABLE:3,QUERY_RESULT:4,getExtension:()=>timer,
    createQuery(){const q={available:false,ns:8000000,deleted:false};queries.push(q);return q;},
    beginQuery(target,q){assert.equal(active,null);active=q;},endQuery(){active=null;},
    getParameter:()=>disjoint,getQueryParameter:(q,p)=>p===3?q.available:q.ns,
    deleteQuery:q=>{q.deleted=true;}};
  clock=1000;const gpu=new HorizonEngine(renderer(gl),{now:()=>clock});
  gpu.beginFrame(1000);clock=1002;gpu.endFrame(1000);gpu.pollGPU();assert.equal(gpu.gpuMs,null);
  queries[0].available=true;gpu.pollGPU();assert.equal(gpu.gpuMs,8);assert.equal(queries[0].deleted,true);
  clock=1300;gpu.beginFrame(1300);clock=1302;gpu.endFrame(1300);
  disjoint=true;gpu.pollGPU();assert.equal(gpu.gpuMs,null);assert.equal(gpu.pendingQueries.length,0);assert.equal(queries[1].deleted,true);
  disjoint=false;clock=1600;gpu.beginFrame(1600);gpu.setActive(false);assert.equal(active,null);assert.equal(queries[2].deleted,true);
  gpu.dispose();

  const zeroStart=queries.length;clock=0;const atZero=new HorizonEngine(renderer(gl),{now:()=>clock});
  atZero.beginFrame(0);clock=2;atZero.endFrame(0);clock=16;atZero.beginFrame(16);clock=18;atZero.endFrame(16);
  assert.equal(queries.length-zeroStart,1,'A sample at timestamp zero still enforces the GPU timer interval');
  for(const now of [250,500,750,1000]){clock=now;atZero.beginFrame(now);clock=now+2;atZero.endFrame(now);}
  assert.equal(queries.length-zeroStart,3,'Unavailable GPU results have a bounded three-query backlog');
  atZero.dispose();assert.ok(queries.slice(zeroStart).every(q=>q.deleted));
  const failedQueries=[];const brokenGL={...gl,createQuery(){const q={deleted:false};failedQueries.push(q);return q;},beginQuery(){throw new Error('Query unavailable');}};
  const brokenGPU=new HorizonEngine(renderer(brokenGL),{now:()=>0});brokenGPU.beginFrame(0);
  assert.equal(brokenGPU.timer,null);assert.equal(failedQueries[0].deleted,true,'A failed beginQuery releases its newly created query');brokenGPU.dispose();
  const fps=new HorizonEngine(renderer(),{now:()=>clock});
  for(let i=0;i<180;i++){const now=1000+i*1000/60;clock=now;fps.beginFrame(now);clock=now+1;fps.endFrame(now);}
  assert.ok(Math.abs(fps.snapshot().fps-60)<.01,'FPS windows count their actual intervals after reporting resets');fps.dispose();
  report.scheduler={pacing,reflectionPassesDuring300msRepeatedInvalidation:runs.length,acceptedAt30fpsOn60Hz:accepted};
  report.checks.push('Frame pacing at 30/60/144 Hz; hidden, unready, inactive and idle states; pass caching; pressure sampling; asynchronous unavailable/disjoint GPU timers');
}

function checkViewerEntryGate() {
  const source=read('js/viewer.js').toString(),start=source.indexOf('function tick('),end=source.indexOf('\nlet drew=0;',start);
  assert.ok(start>=0&&end>start,'The viewer animation loop is available for its CPU-entry check');
  const stop={},r=renderer(),engine=new HorizonEngine(r);engine.setQuality(2);
  let workCalls=0,rafCalls=0,now=0;
  const context=vm.createContext({engine,alive:true,raf:0,rest:0,dirty:true,last:0,model:{},sceneReady:true,
    document:{hidden:false},performance:{now:()=>now},cancelAnimationFrame:()=>{},
    requestAnimationFrame:()=>++rafCalls,hum:()=>{workCalls++;throw stop;}});
  vm.runInContext(source.slice(start,end)+'\nthis.run=tick;',context);
  const invoke=time=>{now=time;try{context.run(time);}catch(error){if(error!==stop)throw error;}};
  for(let i=0;i<144;i++)invoke(1000+i*1000/144);
  assert.equal(workCalls,30,'The actual viewer loop reaches simulation only30times per144Hz second at Performance');
  assert.equal(rafCalls,144,'RAF remains the browser clock while simulation is capped');
  context.document.hidden=true;invoke(3000);assert.equal(workCalls,30);
  context.document.hidden=false;context.sceneReady=false;invoke(4000);assert.equal(workCalls,30);
  context.sceneReady=true;context.rest=5;context.dirty=false;
  for(const pass of ['reflection','contact','shadow'])engine.skipPass(pass);
  invoke(5000);assert.equal(workCalls,30,'Settled idle scenes do not enter simulation or picking work');
  context.dirty=true;invoke(6000);assert.equal(workCalls,31,'User input wakes a settled scene');
  context.alive=false;const scheduled=rafCalls;invoke(7000);assert.equal(rafCalls,scheduled,'A closed viewer schedules no frame');
  engine.dispose();report.checks.push('Actual viewer loop CPU entry: cap before simulation, hidden/unready gates, settled idle, input wake and close');
}

async function checkViewerStageLoads() {
  const source=read('js/viewer.js').toString();
  const personSource=source.slice(source.indexOf('async function person(){'),source.indexOf('/* one fixed spot beside the nose'));
  const disposeSource=source.slice(source.indexOf('function disposeStage(){'),source.indexOf('/* a long lens at the bases'));
  assert.ok(personSource&&disposeSource,'Actual stage-owned asset loaders are available for lifecycle checks');
  const requests=[],disposed=new Map(),warnings=[];
  const track=value=>{disposed.set(value,0);value.addEventListener('dispose',()=>disposed.set(value,disposed.get(value)+1));return value;};
  const request=kind=>new Promise((ok,fail)=>{requests.push({kind,ok,fail});});
  const context=vm.createContext({T,crew:null,crewP:null,crewEpoch:0,scene:new T.Scene,alive:true,
    reflRT:null,contact:null,env:{},photo:null,SCR:null,glb:()=>request('geometry'),
    tex:path=>request(path),parse:async value=>value,console:{warn:(...args)=>warnings.push(args)}});
  vm.runInContext(disposeSource+'\n'+personSource+'\nthis.person=person;this.disposeStage=disposeStage;',context);
  const fulfill=(start,{failAt=-1}={})=>{
    const geometry=track(new T.BoxGeometry),material=track(new T.MeshStandardMaterial),gltf={scene:new T.Group};
    gltf.scene.add(new T.Mesh(geometry,material));const textures=[track(new T.Texture),track(new T.Texture),track(new T.Texture)];
    for(let i=0;i<4;i++){if(i===failAt)requests[start+i].fail(new Error('Fixture asset failure'));else requests[start+i].ok(i===0?gltf:textures[i-1]);}
    return {geometry,material,textures};
  };
  const obsolete=context.person(),shared=context.person();assert.equal(requests.length,4,'Concurrent callers share one stage-owned crew request');
  context.disposeStage();assert.equal(context.crewEpoch,1);context.scene=new T.Scene;
  const current=context.person();assert.equal(requests.length,8);const latest=fulfill(4);await current;const installed=context.crew;
  assert.equal(context.scene.children.length,1);assert.equal(installed.parent,context.scene);assert.equal(disposed.get(latest.material),1,'Replaced source materials are released');
  const old=fulfill(0);await Promise.all([obsolete,shared]);
  assert.equal(context.crew,installed,'An old graphics-context completion cannot overwrite the current figure');
  assert.equal(context.scene.children.length,1,'An old completion cannot install a second crew group');
  assert.ok([old.geometry,old.material,...old.textures].every(value=>disposed.get(value)===1),'Every stale source resource is released once');
  context.disposeStage();assert.ok([latest.geometry,...latest.textures].every(value=>disposed.get(value)===1));
  context.scene=new T.Scene;const failed=context.person(),partial=fulfill(8,{failAt:2});await failed;
  assert.equal(context.crewP,null);assert.equal(context.crew,null);assert.equal(warnings.length,1);
  assert.ok([partial.geometry,partial.material,partial.textures[0],partial.textures[2]].every(value=>disposed.get(value)===1),'Partial crew downloads release successful resources and permit retry');
  const hidden=context.person();context.alive=false;fulfill(12);await hidden;assert.equal(context.crew.visible,false,'A retained figure finishing while closed stays hidden');context.disposeStage();

  const surfaceStart=source.indexOf('const surfaceOwner=R,'),surfaceEnd=source.indexOf(';environmentMaterials=',surfaceStart);
  assert.ok(surfaceStart>=0&&surfaceEnd>surfaceStart,'The microdetail callback captures its graphics owner');
  const surfaceRequests=[],installedTextures=[],surfaceContext=vm.createContext({R:{},on:{signal:{aborted:false}},dirty:false,
    tex:()=>new Promise(ok=>surfaceRequests.push(ok)),X:{detail:texture=>installedTextures.push(texture)},console:{warn:()=>{}}});
  vm.runInContext('this.start=()=>{'+source.slice(surfaceStart,surfaceEnd)+';};',surfaceContext);
  surfaceContext.start();surfaceContext.on.signal.aborted=true;surfaceContext.R={};surfaceContext.on={signal:{aborted:false}};surfaceContext.start();
  const newDetail=track(new T.Texture),oldDetail=track(new T.Texture);surfaceRequests[1](newDetail);await Promise.resolve();surfaceRequests[0](oldDetail);await Promise.resolve();
  assert.deepEqual(installedTextures,[newDetail]);assert.equal(disposed.get(oldDetail),1,'An obsolete microdetail image is disposed instead of replacing the installed one');
  surfaceContext.start();surfaceContext.R={};const wrongOwner=track(new T.Texture);surfaceRequests[2](wrongOwner);await Promise.resolve();
  assert.equal(disposed.get(wrongOwner),1,'Renderer identity also rejects obsolete microdetail callbacks');
  report.checks.push('Actual viewer stage loads: shared crew requests, context-reset race, stale/partial disposal, closed visibility and renderer-owned microdetail callback');
}

async function checkViewerProbeRecovery() {
  const source=read('js/viewer.js').toString(),start=source.indexOf('function light('),end=source.indexOf('/* HOA.file is an optional hook',start);
  assert.ok(start>=0&&end>start,'The actual environment probe is available for failure recovery checks');
  const scene=new T.Scene,oldLight={name:'existing-light'},previousTarget={name:'caller-target'};
  const visible=Array.from({length:10},()=>new T.Group);visible[4].visible=false;visible.forEach(o=>scene.add(o));scene.environment=oldLight;
  let previousDisposals=0,generatorDisposals=0,resultDisposals=0,fail='render';
  const oldTarget={texture:oldLight,dispose(){previousDisposals++;}},result={texture:{name:'new-light'},dispose(){resultDisposals++;}};
  const r=renderer();r.target=previousTarget;r.shadowMap={autoUpdate:true};r.getActiveCubeFace=()=>2;r.getActiveMipmapLevel=()=>1;
  r.setRenderTarget=function(target,face,mip){this.target=target;this.face=face;this.mip=mip;this.binds++;};
  const uni={probe:{value:.2},reflon:{value:.7}};
  class Generator {
    constructor(){if(fail==='constructor')throw new Error('Fixture constructor failure');}
    fromScene(){assert.equal(scene.environment,null);assert.equal(uni.probe.value,1);assert.equal(uni.reflon.value,0);assert.equal(r.shadowMap.autoUpdate,false);assert.ok(visible.every(o=>!o.visible));r.target={name:'probe-target'};r.autoClear=false;if(fail==='render')throw new Error('Fixture probe render failure');return result;}
    dispose(){generatorDisposals++;}
  }
  const context=vm.createContext({T:{...T,PMREMGenerator:Generator},scene,R:r,uni,
    terrain:{grass:visible[0]},yaw:visible[1],env:{rt:oldTarget,shadow:visible[2],contact:visible[3],floor:visible[4],dome:visible[5],sea:visible[6]},crew:visible[7],atmosphere:{group:visible[8],support:visible[9]}});
  vm.runInContext(source.slice(start,end)+'\nthis.probe=envProbe;',context);
  const restored=()=>{assert.equal(r.target,previousTarget);assert.equal(r.face,2);assert.equal(r.mip,1);assert.equal(r.autoClear,true);assert.equal(r.shadowMap.autoUpdate,true);assert.equal(uni.probe.value,.2);assert.equal(uni.reflon.value,.7);visible.forEach((o,i)=>assert.equal(o.visible,i!==4));};
  assert.throws(()=>context.probe(),/probe render failure/);restored();assert.equal(scene.environment,oldLight);assert.equal(context.env.rt,oldTarget);assert.equal(previousDisposals,0);assert.equal(generatorDisposals,1);
  fail='constructor';assert.throws(()=>context.probe(),/constructor failure/);restored();assert.equal(scene.environment,oldLight);assert.equal(previousDisposals,0);
  fail='';context.probe();restored();assert.equal(scene.environment,result.texture);assert.equal(context.env.rt,result);assert.equal(previousDisposals,1);assert.equal(generatorDisposals,2);assert.equal(resultDisposals,0);

  const callbackStart=source.indexOf('environmentMaterials?.setEnvironment({name,base,quality:Q3.step})'),callbackEnd=source.indexOf(';engine?.reset()',callbackStart);
  assert.ok(callbackStart>=0&&callbackEnd>callbackStart,'The optional asynchronous probe has a completion guard and rejection handler');
  let resolve,wakes=0,probes=0;const warnings=[],base={};
  const callback=vm.createContext({environmentMaterials:{setEnvironment:()=>new Promise(ok=>{resolve=ok;})},name:'test-base',envName:'test-base',base,currentBase:base,tk:1,token:1,alive:true,Q3:{step:0},envProbe(){probes++;throw new Error('Fixture optional probe failure');},wake(){wakes++;},console:{warn:(...args)=>warnings.push(args)}});
  vm.runInContext('this.refresh=()=>'+source.slice(callbackStart,callbackEnd)+';',callback);
  const pending=callback.refresh();resolve();await pending;assert.equal(probes,1);assert.equal(wakes,1);assert.equal(warnings.length,1,'Optional probe failures resolve through a visible-scene fallback instead of an unhandled rejection');
  const obsolete=callback.refresh();callback.token=2;resolve();await obsolete;assert.equal(probes,1);assert.equal(wakes,1,'Obsolete probe completion performs no rendering or wake work');
  report.checks.push('Actual environment probe: render/constructor failure restores visibility, lighting, uniforms and renderer target; successful replacement disposes old light; optional asynchronous failures are caught');
}

function baseData(id) {
  const raw=zlib.gunzipSync(Buffer.from(JSON.parse(read(`assets/bases/3d/${id}.json`)).gz,'base64'));
  return JSON.parse(raw.subarray(8,8+raw.readUInt32LE(4)));
}
function frustum(camera) {
  camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
  const e=new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).elements;
  return [[e[3]+e[0],e[7]+e[4],e[11]+e[8],e[15]+e[12]], [e[3]-e[0],e[7]-e[4],e[11]-e[8],e[15]-e[12]],
    [e[3]+e[1],e[7]+e[5],e[11]+e[9],e[15]+e[13]], [e[3]-e[1],e[7]-e[5],e[11]-e[9],e[15]-e[13]],
    [e[3]+e[2],e[7]+e[6],e[11]+e[10],e[15]+e[14]], [e[3]-e[2],e[7]-e[6],e[11]-e[10],e[15]-e[14]]]
    .map(p=>{const n=Math.hypot(...p.slice(0,3));return p.map(v=>v/n);});
}
function intersects(sphere,planes) {
  const c=sphere.center;return planes.every(p=>p[0]*c.x+p[1]*c.y+p[2]*c.z+p[3]>=-sphere.radius);
}
function orbitViews() {
  const camera=new T.PerspectiveCamera(24,1.6,.1,2000),views=[];
  for(const distance of [45,100])for(let i=0;i<8;i++) {
    const angle=i*Math.PI/4;camera.position.set(Math.cos(angle)*distance,distance*.18,Math.sin(angle)*distance);
    camera.lookAt(0,3,0);views.push(frustum(camera));
  }
  return views;
}

async function checkBases() {
  const saved={fetch:globalThis.fetch,document:globalThis.document,load:T.TextureLoader.prototype.load};
  globalThis.document={baseURI:root.href};
  globalThis.fetch=async path=>new Response(fs.readFileSync(fileURLToPath(path)),{status:200});
  const sourceTextures=[];
  T.TextureLoader.prototype.load=function(path,ok){const texture=new T.Texture({width:3072,height:3072});texture.userData.path=path;texture.userData.disposals=0;texture.addEventListener('dispose',()=>texture.userData.disposals++);sourceTextures.push(texture);queueMicrotask(()=>ok(texture));return texture;};
  const r=renderer(),views=orbitViews(),rows=[],owners=[],callerTarget={name:'base-fixture-caller-target'};let active=null;
  r.target=callerTarget;r.getActiveCubeFace=()=>2;r.getActiveMipmapLevel=()=>1;
  r.setRenderTarget=function(target,face,mip){this.target=target;this.face=face;this.mip=mip;this.binds++;};
  let stagingBase='',fenceBakeChecks=0;const renderBase=r.render;
  r.render=function(scene,...args){scene.traverse(o=>{if(o.userData.basePart==='fence'){
    assert.equal(o.visible,['flightline','highland'].includes(stagingBase),'The static bake excludes replaced operational fences and retains proposal fencing');fenceBakeChecks++;
  }});return renderBase.call(this,scene,...args);};
  const capture=()=>Object.fromEntries(Object.entries(baseUniforms).map(([key,u])=>[key,u.value?.toArray?u.value.toArray():u.value]));
  try {
    for(const id of ['crows-rest','flightline','highland','shiosaki']) {
      stagingBase=id;
      const source=baseData(id),baseline=source.p.reduce((s,p)=>s+p.i/3*(p.inst?.length||1),0);
      const before=capture(),halo=active?.base.hl.material.uniforms.k.value;
      const started=performance.now(),base=await loadBase(id,r,null,false);const loadMs=performance.now()-started;
      assert.deepEqual(capture(),before,'Preparing a staged base preserves the displayed base uniforms');
      if(active)assert.equal(active.base.hl.material.uniforms.k.value,halo,'Preparing a base preserves the installed halo intensity');
      assert.equal(r.target,callerTarget);assert.equal(r.face,2);assert.equal(r.mip,1);assert.equal(r.autoClear,true,'Shadow baking restores the caller render state');
      const meshes=[...base.solids,...base.floors];base.g.updateMatrixWorld(true);
      assert.ok(base.solids.filter(o=>o.userData.basePart==='fence').every(o=>o.visible),'Shadow baking restores original fence visibility for the perimeter replacement owner');
      const groups=meshes.map(q=>{
        assert.equal(q.frustumCulled,true,`${id} base batches permit frustum culling`);
        assert.equal(q.matrixAutoUpdate,false,`${id} static base does not recompose matrices each frame`);
        const sphere=(q.isInstancedMesh?q.boundingSphere:q.geometry.boundingSphere)?.clone().applyMatrix4(q.matrixWorld);
        assert.ok(sphere&&Number.isFinite(sphere.radius)&&sphere.radius>=0,`${id} conservative bounds are finite`);
        return {sphere,triangles:q.geometry.index.count/3*(q.isInstancedMesh?q.count:1)};
      });
      assert.equal(groups.reduce((sum,g)=>sum+g.triangles,0),baseline,'Partitioning preserves every source triangle/instance');
      const predictions=views.map(planes=>{const visible=groups.filter(g=>intersects(g.sphere,planes));
        return {calls:visible.length,triangles:visible.reduce((sum,g)=>sum+g.triangles,0)};});
      const avg=k=>predictions.reduce((s,v)=>s+v[k],0)/predictions.length;
      assert.ok(avg('triangles')<baseline*(id==='highland'?.85:.5),`${id} spatial batches eliminate a meaningful amount of offscreen geometry`);
      assert.ok(avg('calls')<90,'Culling uses bounded batches rather than one draw per prop');
      const geometries=new Set(meshes.map(q=>q.geometry)),disposals=new Map;
      for(const g of geometries)g.addEventListener('dispose',()=>disposals.set(g,(disposals.get(g)||0)+1));
      let instancesDisposed=0;const instanced=meshes.filter(q=>q.isInstancedMesh);
      for(const q of instanced)q.addEventListener('dispose',()=>instancesDisposed++);
      rows.push({id,sourceParts:source.p.length,batches:meshes.length,sharedGeometries:geometries.size,
        unculledTriangles:baseline,averageVisibleTriangles:Math.round(avg('triangles')),
        trianglesAvoidedPercent:round(100*(1-avg('triangles')/baseline)),averageVisibleCalls:round(avg('calls')),
        CPUFixtureLoadMs:round(loadMs),shadowSize:base.renderStats?.shadowSize});
      let released=false;const owner={base,dispose(){if(released)return;released=true;base.dispose();base.dispose();assert.ok([...geometries].every(g=>disposals.get(g)===1),'Shared source geometry is released exactly once');assert.equal(instancesDisposed,instanced.length,'Every instance buffer owner is released');}};owners.push(owner);
      if(id==='flightline'){
        owner.dispose();assert.deepEqual(capture(),before,'Cancelling staged B preserves displayed A sky, shadow and lighting');
        assert.equal(before.sky.userData.disposals,0,'Cancelling B does not release A sky');base.activate();assert.deepEqual(capture(),before,'A disposed staged base cannot reactivate');
      }else{
        base.activate();assert.notEqual(baseUniforms.sky.value,before.sky,'Activation commits the new sky');assert.notEqual(baseUniforms.sh.value,before.sh,'Activation commits the new shadow');
        assert.equal(base.hl.material.uniforms.k.value,base.B.halo);assert.equal(baseUniforms.wet.value,base.B.wet);assert.equal(baseUniforms.sky.value.userData.disposals,0);
        const installed=capture();active?.dispose();assert.deepEqual(capture(),installed,'Disposing old A cannot clear newly activated C');active=owner;
      }
    }
    assert.ok(fenceBakeChecks>0,'The actual base fixtures contain source fences for the shadow regression');
    const beforeFailure=capture(),haloBeforeFailure=active.base.hl.material.uniforms.k.value,failedOwners=new Map,firstFailedTexture=sourceTextures.length,render=r.render;
    const track=value=>{if(failedOwners.has(value))return;failedOwners.set(value,0);value.addEventListener('dispose',()=>failedOwners.set(value,failedOwners.get(value)+1));};
    r.render=function(scene){scene.traverse(o=>{if(o.geometry)track(o.geometry);if(o.isInstancedMesh)track(o);});track(this.target);track(this.target.depthTexture);throw new Error('Fixture base shadow failure');};
    await assert.rejects(loadBase('shiosaki',r,null,false),/base shadow failure/);r.render=render;
    assert.deepEqual(capture(),beforeFailure,'A failed shadow bake cannot alter the displayed base');assert.equal(active.base.hl.material.uniforms.k.value,haloBeforeFailure);
    assert.equal(r.target,callerTarget);assert.equal(r.face,2);assert.equal(r.mip,1);assert.equal(r.autoClear,true);
    assert.ok([...failedOwners.values()].every(n=>n===1),'Failed staging releases owned geometry, instance buffers and shadow targets');
    assert.ok(sourceTextures.slice(firstFailedTexture).every(t=>t.userData.disposals===1),'Failed staging releases its downloaded sky/far/decal textures');
    active.dispose();assert.equal(baseUniforms.sky.value,null);assert.equal(baseUniforms.sh.value,null,'Disposing the active base clears its own live texture references');active=null;
    const v=[[0,0,0,0,1],[119,0,0,0,1],[120,0,0,0,1],[-1,0,0,0,1]];
    assert.deepEqual(spatialBins(v,120).flat().sort((a,b)=>a[0]-b[0]),v.slice().sort((a,b)=>a[0]-b[0]));
    assert.equal(spatialBins(v,120).length,3,'Negative coordinates and exact cell boundaries are preserved');
  } finally {
    for(const owner of owners)owner.dispose();
    resetBases();globalThis.fetch=saved.fetch;T.TextureLoader.prototype.load=saved.load;
    if(saved.document===undefined)delete globalThis.document;else globalThis.document=saved.document;
  }
  report.baseSubmission={views:'16 orbit views; 24 degree FOV; aspect 1.6; distance 45/100 m; target Y=3 m. Base meshes only; no occlusion, shadow or main GPU measurement.',rows};
  report.checks.push('Actual base loading, shared geometry, conservative instance bounds, static transforms, spatial submission reduction and disposal');
  report.checks.push('Operational fence replacement: old fence meshes are excluded from the static shadow bake and their visibility is restored for the perimeter owner');
  report.checks.push('Actual base staging: B load/cancellation preserves A uniforms; explicit activation commits; old disposal cannot clear current textures; failed shadow bake restores caller state and releases staged resources');
}

function packedModel(id) {
  const raw=zlib.gunzipSync(read(`assets/models/${id}/model.bin.gz`));
  const src=new Uint8Array(raw),dst=new Uint8Array(src),header=new DataView(src.buffer),n=header.getUint32(12,true),offset=28+n;
  const json=JSON.parse(new TextDecoder().decode(src.subarray(20,20+n)));
  if(header.getUint32(0,true)===0x4d414f48) {
    new DataView(dst.buffer).setUint32(0,0x46546c67,true);
    for(const view of json.bufferViews||[]) {
      const a=offset+(view.byteOffset||0),stride=view.byteStride||2,rows=Math.floor(view.byteLength/stride),cols=stride/2,N=rows*cols;
      if(stride%2||!rows)continue;const w=new DataView(dst.buffer,a,N*2);
      for(let k=0;k<cols;k++){let x=0;for(let i=0;i<rows;i++){const p=a+k*rows+i,z=src[p]|src[p+N]<<8;x=x+((z>>1)^-(z&1))&65535;w.setUint16((i*cols+k)*2,x,true);}}
    }
  }
  return {json,buffer:dst.buffer};
}

async function modelCosts() {
  const rows=[];
  for(const id of ['ca-29','ca-43','mbt-27','bb']) {
    const packed=packedModel(id),j=packed.json;
    const primitives=j.nodes.filter(n=>n.mesh!==undefined).flatMap(n=>j.meshes[n.mesh].primitives);
    const triangles=primitives.reduce((sum,p)=>sum+(p.indices!==undefined?j.accessors[p.indices].count:j.accessors[p.attributes.POSITION].count)/3,0);
    const gltf=await new Promise((resolve,reject)=>new T.GLTFLoader().parse(packed.buffer,'',resolve,reject));
    const model=gltf.scene,box=new T.Box3().setFromObject(model),center=box.getCenter(new T.Vector3()),radius=box.getSize(new T.Vector3()).length()*.5;
    for(let i=0;i<200;i++)model.updateMatrixWorld(true);
    const matrixStart=performance.now();for(let i=0;i<1000;i++)model.updateMatrixWorld(true);const matrixMs=(performance.now()-matrixStart)/1000;
    const ray=new T.Raycaster(),times=[];let hits=0;
    for(let i=0;i<4;i++) {const a=i*Math.PI/2,from=new T.Vector3(Math.cos(a)*radius*2.7,radius*.3,Math.sin(a)*radius*2.7).add(center);
      ray.set(from,center.clone().sub(from).normalize());ray.intersectObject(model,true);}
    for(let i=0;i<16;i++) {
      const a=i*Math.PI/8,from=new T.Vector3(Math.cos(a)*radius*2.7,radius*.3,Math.sin(a)*radius*2.7).add(center);
      ray.set(from,center.clone().sub(from).normalize());const start=performance.now();hits+=ray.intersectObject(model,true).length;times.push(performance.now()-start);
    }
    times.sort((a,b)=>a-b);
    rows.push({id,sourceMeshDrawCalls:primitives.length,sourceTriangles:triangles,nodes:j.nodes.length,
      sourceGeometryMiB:round(j.bufferViews.reduce((sum,v)=>sum+v.byteLength,0)/1048576),
      CPUForcedMatrixTraversalMs:round(matrixMs,4),CPURaycastP50Ms:round(times[8]),CPURaycastP95Ms:round(times[15]),rayHits:hits});
    model.traverse(o=>{o.geometry?.dispose();if(o.material)for(const m of Array.isArray(o.material)?o.material:[o.material])m.dispose();});
  }
  report.models={method:'Node CPU timing; 1000 forced matrix traversals after 200 warmups; 16 orbit rays after 4 warmups per actual decoded model. No texture upload, rendering or FPS measurement.',rows};
  report.nominalAllocationMiB={modelThree2KMapsWithMips:64,baseArrayPair512x512x27WithMips:72,
    previousBaseArrayPair512x512x36WithMips:96,base2048RGBA8AndUIntDepth:32,previousBase4096RGBA8AndUIntDepth:128};
}

await checkCache();await checkEnvironmentMaterials();checkEngine();checkViewerEntryGate();await checkViewerStageLoads();await checkViewerProbeRecovery();await checkBases();await modelCosts();
console.log(JSON.stringify(report,null,2));
console.log('PASS: CPU scheduling, resource lifecycle, geometry submission and representative model costs. Browser GPU performance remains a device measurement.');
