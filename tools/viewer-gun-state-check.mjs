/* Real packed aircraft models, Three.js transforms and the actual viewer gun
   controller. DOM/audio callbacks are fixtures; no GPU or listening claim.
   Run: node tools/viewer-gun-state-check.mjs (jsdom or HOA_JSDOM_MODULE). */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import vm from 'node:vm';
import {pathToFileURL} from 'node:url';
import * as T from '../js/vendor/three.min.js';

const jsdomPath=process.env.HOA_JSDOM_MODULE||'jsdom';
const {JSDOM}=await import(jsdomPath.startsWith('/')?pathToFileURL(jsdomPath).href:jsdomPath);
const repo=new URL('../',import.meta.url),source=fs.readFileSync(new URL('js/viewer.js',repo),'utf8');
const part=(from,to)=>{const a=source.indexOf(from),b=source.indexOf(to,a);assert(a>=0&&b>a,'Viewer source boundary exists: '+from);return source.slice(a,b);};
const gunController=part('const ACT=','const Q='),dropController=part('function drop(){','/* models are GLB'),actionController=part('let ex=1;function act','\nexport function close');
const data={};data.window=data;vm.runInNewContext(fs.readFileSync(new URL('data/equipment.js',repo),'utf8'),data);
const unpacker={TextDecoder};vm.createContext(unpacker);vm.runInContext(part('function unpack(','\nasync function bin('),unpacker);

async function fixture(item){
 const bytes=zlib.gunzipSync(fs.readFileSync(new URL('assets/models/'+(item.model.use||item.id)+'/model.bin.gz',repo)));
 const packed=bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength);
 const {scene:model}=await new T.GLTFLoader().parseAsync(unpacker.unpack(packed),'');
 if(item.model.fit?.s)model.scale.fromArray(item.model.fit.s);
 const holder=new T.Group;holder.add(model);const nodes=[],groups={};
 model.traverse(o=>{const u=o.userData;if(!u.part)return;const n={o,u,part:u.part,label:u.label,kind:u.kind,grp:u.group||o.name,v:0,t:0,run:null,ax:u.axis?new T.Vector3(u.axis[0],u.axis[2],-u.axis[1]).normalize():null,q0:o.quaternion.clone()};nodes.push(n);if(!/^(wheel|fan|link|sealed|ram|fold)$/.test(n.kind))(groups[n.grp]??=[]).push(n);});
 const dom=new JSDOM('<div id="root"><button data-v="c"></button><button data-a="xray"></button><div id="parts"></div><div id="dots"></div><div id="key"></div><div id="man"></div><p class="hg-n"></p></div>');
 const document=dom.window.document,root=document.getElementById('root'),calls=[],timers=new Map;let timerId=0;
 const state={T,document,root,holder,model,nodes,groups,item,token:1,alive:true,ms:[],PLV:'',PLF:'',photo:{time:{value:0}},reduceMotion:false,
  el:Object.fromEntries(['parts','dots','key','man'].map(id=>[id,document.getElementById(id)])),
  $:(selector,within=root)=>within.querySelector(selector),CSS:{escape:x=>x},esc:x=>String(x),engineUI:()=>'',calm:()=>state.reduceMotion,
  performance:{now:()=>100},setTimeout(fn,delay){const id=++timerId;timers.set(id,{fn,delay});return id},wake(){calls.push(['wake'])},
  sm:(a,b,x)=>{x=Math.max(0,Math.min(1,(x-a)/(b-a)));return x*x*(3-2*x)},
  soundRequest:0,sceneReady:true,cuts:[],atmosphere:null,surfaceDetails:null,modelRefinement:null,gOn:false,setHover:()=>{},S:{},ck:null,hud:null,xr:null,
  X:{U:{xs:{value:0}}},jets:null,gear:null,lights:{burn:{intensity:0}},env:{jacks:new T.Group},hover:null,
  window:{Mix:{off:false},Eng:{cabin(){}},Ambient:{stop(){}},Fx:Object.fromEntries(['warm','ready','gun','stop'].map(k=>[k,(...args)=>calls.push([k,...args])])),snd:k=>calls.push(['interface',k])}
 };
 vm.createContext(state);vm.runInContext(gunController+'\n'+dropController+'\n'+actionController,state);
 const snapshot=()=>vm.runInContext('({ng,shot})',state);
 const flush=delay=>{for(const[id,timer]of [...timers])if(delay===undefined||timer.delay===delay){timers.delete(id);timer.fn();}};
 return{state,calls,flush,snapshot,close(){state.alive=false;state.token++;state.drop();flush();dom.window.close();}};
}

const aircraft=data.HOA.equipment.filter(e=>e.gun);assert.equal(aircraft.length,30);
const checked=[];
for(const item of aircraft){
 const f=await fixture(item),s=f.state;s.setGun();const {ng}=f.snapshot();
 assert(ng,item.id+' has a reachable preview');assert.equal(ng.o.name,'gun');assert.equal(ng.part,'gun');assert.equal(ng.grp,'gun');assert.notEqual(ng.o.name,'gun_d');
 s.list();assert(s.el.parts.querySelector('[data-g="gun"]'),item.id+' retains its working-parts control');
 const mm=+(/(\d+)\s*mm/.exec(item.gun)||[])[1];assert.equal(ng.fl.material.uniforms.r.value,mm*.0018,'Calibre comes from the equipment record');
 assert(ng.fl.position.toArray().every(Number.isFinite));assert.equal(ng.fl.parent,ng.aimed?ng.o:s.model);
 assert.equal(!!ng.aimed,item.id==='ah-64','Only the actual movable chin mount needs a separate trigger');
 f.flush(1800);assert.deepEqual(f.calls.find(c=>c[0]==='warm'),['warm',item.id,item.gun]);
 if(ng.aimed){
  const fire=s.el.parts.querySelector('[data-a="fire"]');assert(fire,'AH-64 has a separate fire button');assert.equal(s.el.parts.querySelector('[data-g="gun"] i').textContent,'Turn');
  s.work('gun');assert.equal(ng.run,100,'Turn remains reachable');assert.equal(f.snapshot().shot,null,'Turning alone does not fire');
  s.act('fire',fire);assert(f.snapshot().shot);assert.equal(ng.t,0,'Firing does not drive the yaw target');assert.equal(ng.run,100,'Firing preserves the independent mount motion');assert.equal(fire.disabled,true);
  const vertices=[],p=new T.Vector3,inv=ng.o.matrixWorld.clone().invert();ng.o.traverse(o=>{const a=o===ng.fl?null:o.geometry?.attributes.position;if(a)for(let i=0;i<a.count;i++)vertices.push(p.fromBufferAttribute(a,i).applyMatrix4(o.matrixWorld).applyMatrix4(inv).clone());});
  const front=Math.max(...vertices.map(p=>p.z)),tip=new T.Box3().setFromPoints(vertices.filter(p=>p.z>front-.03));
  assert(ng.fl.position.x>=tip.min.x&&ng.fl.position.x<=tip.max.x&&ng.fl.position.y>=tip.min.y&&ng.fl.position.y<=tip.max.y,'AH-64 flash originates on the actual barrel tip, not the offset turret housing');
  assert(Math.abs(ng.fl.position.z-front)<.02);assert(new T.Vector3(0,0,-1).applyQuaternion(ng.fl.quaternion).z>.999,'Flash points forward along the barrel');
  const local=ng.fl.position.clone(),before=ng.fl.getWorldPosition(new T.Vector3());ng.o.rotateY(Math.PI/3);s.model.updateMatrixWorld(true);
  assert(ng.fl.getWorldPosition(new T.Vector3()).distanceTo(ng.o.localToWorld(local.clone()))<1e-9,'Flash follows its actual mount transform');assert(ng.fl.getWorldPosition(new T.Vector3()).distanceTo(before)>.1);
 }else{s.work('gun');assert(f.snapshot().shot,item.id+' working-part button reaches firing');assert(s.groups.gun.every(n=>n.t===1));}
 f.flush(0);assert.deepEqual(f.calls.find(c=>c[0]==='ready'),['ready',item.id,item.gun]);
 s.guns(1);s.guns(.1);assert.equal(f.calls.filter(c=>c[0]==='gun').length,1,'A burst starts its recording once');assert.deepEqual(f.calls.find(c=>c[0]==='gun'),['gun',item.id,item.gun]);
 s.guns(2);assert.equal(f.snapshot().shot,null,'Finished bursts release shot state');assert.equal(ng.fl.visible,false);assert(s.groups.gun.every(n=>n.t===0));
 if(ng.aimed)assert.equal(s.el.parts.querySelector('[data-a="fire"]').disabled,false);
 let disposed=0;ng.fl.geometry.addEventListener('dispose',()=>disposed++);ng.fl.material.addEventListener('dispose',()=>disposed++);
 s.fire();const ready=f.calls.filter(c=>c[0]==='ready').length;f.close();assert.equal(f.snapshot().shot,null);assert.equal(f.snapshot().ng,null);assert.equal(disposed,2,'Real drop disposes flash geometry/material');assert.equal(f.calls.filter(c=>c[0]==='ready').length,ready,'Dropped views cancel deferred readiness');assert(f.calls.some(c=>c[0]==='stop'));
 checked.push({id:item.id,label:ng.label,movable:ng.aimed});
}

// A previous view of the same aircraft must not prewarm or resume its replacement.
{
 const f=await fixture(aircraft.find(e=>e.id==='ah-64'));f.state.setGun();f.state.fire();f.state.token++;f.flush();
 assert(!f.calls.some(c=>c[0]==='warm'||c[0]==='ready'),'Viewer token invalidates delayed same-aircraft callbacks');f.close();
}
// Reduced motion keeps AH-64's recording accessible without a flash or turn.
{
 const f=await fixture(aircraft.find(e=>e.id==='ah-64'));f.state.reduceMotion=true;f.state.setGun();f.state.list();f.state.act('fire');
 assert.equal(f.snapshot().shot,null);assert.equal(f.snapshot().ng.fl.visible,false);assert.equal(f.snapshot().ng.run,null);assert.deepEqual(f.calls.find(c=>c[0]==='gun'),['gun','ah-64',f.state.item.gun]);f.close();
}
// Ordinary ground guns and standalone armaments retain their existing controls.
for(const id of ['mbt-81','acg-30','gp-27']){
 const f=await fixture(data.HOA.equipment.find(e=>e.id===id));f.state.setGun();assert.equal(f.snapshot().ng,null);f.close();
}
console.log(JSON.stringify({aircraftGuns:checked.length,chinMount:checked.find(e=>e.movable),fixedGuns:checked.filter(e=>!e.movable).length,scope:'Real GLTF geometry/metadata and Three.js transforms; actual selection, controls, firing and drop; explicit DOM/audio fixtures'},null,2));
console.log('PASS: all aircraft gun mounts reach their firing preview, AH-64 retains Turn plus Fire, flash follows mount, reduced motion and lifecycle cleanup.');
