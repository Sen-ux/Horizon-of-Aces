/* Integrated packed bases + original aircraft and supplied Sketchfab GLBs.
   Base shader/materials, image decoding and DOM presentation are explicit
   test fixtures; source geometry is real. No GPU/pixel/FPS acceptance claim. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import zlib from 'node:zlib';
import * as T from '../js/vendor/three.min.js';
import {BASES} from '../js/bases.js';
import {createTerrain} from '../js/terrain.js';
import {createLivingAirfield} from '../js/living-airfield.js';
import {createBasePerimeter} from '../js/base-perimeter.js';
import {createBaseTour} from '../js/base-tour.js';
import {createBaseActivities} from '../js/base-activities.js';
import {decodeArchiveModel} from '../js/base-vehicles.js';
import {loadSupportGLTF,installSupportLoaderEnvironment} from './base-support-assets-check.mjs';
let JSDOM;
try{({JSDOM}=await import(process.env.HOA_JSDOM_MODULE||'jsdom'));}
catch(error){if(error.code!=='ERR_MODULE_NOT_FOUND')throw error;console.error('Set HOA_JSDOM_MODULE to a jsdom installation.');process.exit(1);}
const repo=new URL('../',import.meta.url),dataContext={};dataContext.window=dataContext;vm.createContext(dataContext);
for(const file of ['world','equipment','people'])vm.runInContext(fs.readFileSync(new URL('data/'+file+'.js',repo),'utf8'),dataContext);
const {equipment,nations}=dataContext.HOA,dom=new JSDOM('<main></main>',{url:'https://hoa.test/',pretendToBeVisual:true}),{window}=dom;
const NativeAbortController=globalThis.AbortController;
installSupportLoaderEnvironment();
// Geometry/placement fixture with the custom-base shader fields expected by
// the living-tree manager. This test never renders or validates its pixels.
const sourceMaterial=new T.ShaderMaterial({
 vertexShader:'void main(){vec4 p=vec4(position,1.);vec3 n=normal;\n#ifdef USE_INSTANCING\np=instanceMatrix*p;\n#endif\np=modelMatrix*p;gl_Position=projectionMatrix*viewMatrix*p;}',
 fragmentShader:'void main(){gl_FragColor=vec4(1.);}'
}),report=[];
function loadBase(name){
 const packed=JSON.parse(fs.readFileSync(new URL('assets/bases/3d/'+name+'.json',repo)));
 const bytes=zlib.gunzipSync(Buffer.from(packed.gz,'base64'));
 const buffer=bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),n=new DataView(buffer).getUint32(4,true);
 const header=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,8,n))),offset=8+n,g=new T.Group,solids=[],floors=[];
 const matrix=new T.Matrix4,position=new T.Vector3,rotation=new T.Quaternion,scale=new T.Vector3,up=new T.Vector3(0,1,0);
 for(const part of header.p){
  const geometry=new T.BufferGeometry,v=offset+part.v;
  geometry.setAttribute('position',new T.BufferAttribute(new Int16Array(buffer,v,part.n*4),4));
  geometry.setAttribute('normal',new T.BufferAttribute(new Int8Array(buffer,v+part.n*8,part.n*4),4,true));
  geometry.setAttribute('tin',new T.BufferAttribute(new Uint8Array(buffer,v+part.n*20,part.n*4),4,true));
  geometry.setIndex(new T.BufferAttribute(part.big?new Uint32Array(buffer,offset+part.x,part.i):new Uint16Array(buffer,offset+part.x,part.i),1));
  let object;
  if(part.inst){
   object=new T.InstancedMesh(geometry,sourceMaterial,part.inst.length);
   part.inst.forEach(([x,y,z,yaw,k],index)=>object.setMatrixAt(index,matrix.compose(position.set(x,y,z),rotation.setFromAxisAngle(up,yaw),scale.setScalar(k*part.sc))));
  }else{object=new T.Mesh(geometry,sourceMaterial);object.scale.set(part.sc,part.sy,part.sc);}
  object.userData.basePart=part.id;object.userData.cut=part.cut;
  (part.g?floors:solids).push(object);g.add(object);
 }
 g.updateMatrixWorld(true);
 return {g,solids,floors,meta:header.meta,B:BASES[name],dispose(){
  for(const object of [...solids,...floors]){object.geometry.dispose();object.dispose?.();}g.removeFromParent();
 }};
}

async function loadGLTF(url){
 const asset=await loadSupportGLTF(url);
 let textured=0;asset.scene.traverse(object=>{for(const material of Array.isArray(object.material)?object.material:[object.material])if(material?.map)textured++;});
 assert(textured>0,url+' retains its supplied colour maps through the actual GLTF loader');
 return asset;
}
async function loadModel(record,{signal,source}){
 assert(!signal.aborted);
 const bytes=zlib.gunzipSync(fs.readFileSync(new URL('assets/models/'+source+'/model.bin.gz',repo)));
 const asset=await new T.GLTFLoader().parseAsync(decodeArchiveModel(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)),'');
 asset.textures=Object.fromEntries(['base','nrm','orm'].map(name=>[name,new T.DataTexture(new Uint8Array([255,255,255,255]),1,1)]));return asset;
}
for(const [name,definition]of Object.entries(BASES)){
 if(definition.x)continue;
 delete globalThis.document;delete globalThis.window;
 const scene=new T.Scene,base=loadBase(name);scene.add(base.g);
 const terrain=createTerrain({scene}),living=createLivingAirfield({scene}),perimeter=createBasePerimeter({scene});
 terrain.setEnvironment({name,base});living.setEnvironment({name,base,surfaceAt:terrain.surfaceAt});perimeter.setEnvironment({name,base,surfaceAt:terrain.surfaceAt});
 Object.assign(globalThis,{window,document:window.document,location:window.location,AbortController:window.AbortController});
 const root=document.createElement('section');root.innerHTML='<canvas class="gl" tabindex="0"></canvas><div class="tour-tools"><div class="tour-mode"></div></div>';document.querySelector('main').append(root);
 const camera=new T.PerspectiveCamera(65,1.7,.055,4200),staticColliders=()=>[...terrain.getColliders(),...living.getColliders()];
 let activities;
 const walker=createBaseTour({camera,element:root.querySelector('canvas'),sampleFloor:terrain.sampleFloor,getColliders:()=>[...staticColliders(),...(activities?.getColliders()||[])],getCollisionSpans:perimeter.getCollisionSpans,bindKeyboard:false,bindPointer:false});
 walker.setEnvironment({spawn:[0,0,28]});
 activities=createBaseActivities({root,scene,camera,base,name,walker,terrain,perimeter,getStaticColliders:staticColliders,equipment,nations,loadModel,loadGLTF});
 // DOM event listeners require jsdom signals. Node's fetch, used by the
 // bundled image loader, requires its own native AbortSignal implementation.
 globalThis.AbortController=NativeAbortController;
 const pending=activities.loadAssets();assert.equal(activities.loadAssets(),pending,'An integrated load is single-flight');await pending;
 assert.equal(activities.vehicles.stats.loaded,2,name+' retains both assigned aircraft');
 assert.equal(activities.shuttle.ready,false,'An absent bus source is never substituted');
 const managers=[activities.vehicles,activities.support,activities.landscapeProps,activities.clutter];
 for(const manager of managers)assert.equal(Object.keys(manager.stats.errors).length,0,name+' loads each actual supplied model: '+JSON.stringify(manager.stats.errors));
 assert(activities.support.stats.instances>0,name+' has actual supplied workshop/storage models');
 assert(activities.landscapeProps.stats.objects>0,name+' has actual supplied landscape geometry');
 const roots=activities.getPickRoots();assert.equal(roots.length,5);for(const manager of managers)assert(roots.includes(manager.group),'All supplied groups participate in picking and ground shadows');
 const boxes=activities.getColliders();assert.equal(boxes.length,managers.reduce((n,m)=>n+m.getColliders().length,0),'Walker owns the complete set of supplied solid props');
 for(let i=0;i<managers.length;i++)for(let j=i+1;j<managers.length;j++)for(const a of managers[i].getColliders())for(const b of managers[j].getColliders())assert(!a.intersectsBox(b),name+' independent supplied managers never overlap: '+JSON.stringify([a.userData,b.userData]));
 const existing=staticColliders();for(const manager of managers)for(const box of manager.getColliders()){
  // Aircraft collision proxies intentionally pad the floor by 0.12 m.
  // Check their real authored bounds with the same 0.12 m ground-contact
  // tolerance as placement; low leaf decals beneath the bay are not walls.
  const aircraft=box.userData?.kind==='archive-vehicle'?activities.vehicles.getInteractables().find(target=>target.id===box.userData.id):null;
  if(box.userData?.kind==='archive-vehicle')assert(aircraft,'Every aircraft collision proxy has an actual model target');
  const raised=(aircraft?.bounds||box).clone();raised.min.y+=aircraft ? .12 : .1;
  const overlaps=existing.filter(obstacle=>raised.intersectsBox(obstacle));
  if(overlaps.length)console.error('STATIC_OVERLAP_DETAIL',JSON.stringify({base:name,manager:manager.group.name,object:box.userData,bounds:[raised.min.toArray(),raised.max.toArray()],obstacles:overlaps.map(obstacle=>({owner:terrain.getColliders().includes(obstacle)?'terrain':'living',data:obstacle.userData,bounds:[obstacle.min.toArray(),obstacle.max.toArray()]}))}));
  assert.equal(overlaps.length,0,name+' supplied object clears existing building/tree solids: '+JSON.stringify(box.userData));
 }
 assert(walker.enter({spawn:[0,0,28]}),name+' initial walking point remains open');
 walker.setInput({forward:1});for(let frame=0;frame<720;frame++)walker.update(1/60);walker.setInput({forward:0});assert(walker.state.position.z<-3,name+' the complete hangar aisle stays walkable');
 const colliders=boxes.length;camera.position.set(3000,100,3000);activities.update(1/60,{quality:3});assert.equal(activities.getColliders().length,colliders,'Culling cannot remove a collision');
 const top=new T.OrthographicCamera(-60,60,60,-60,.1,5000);top.position.set(0,2000,0);top.lookAt(0,0,0);for(const manager of managers)manager.update({camera:top,quality:0});
 report.push({base:name,aircraft:activities.vehicles.stats.loaded,support:JSON.parse(JSON.stringify(activities.support.stats)),landscape:JSON.parse(JSON.stringify(activities.landscapeProps.stats)),clutter:JSON.parse(JSON.stringify(activities.clutter.stats)),colliders});
 const resources=new Set;for(const group of roots)group.traverse(o=>{if(o.geometry)resources.add(o.geometry);for(const material of Array.isArray(o.material)?o.material:[o.material])if(material){resources.add(material);for(const value of Object.values(material))if(value?.isTexture)resources.add(value);}});
 const disposed=new Map;for(const resource of resources)resource.addEventListener('dispose',()=>disposed.set(resource,(disposed.get(resource)||0)+1));
 activities.dispose();activities.dispose();assert.equal(activities.getColliders().length,0);assert(roots.every(group=>!group.parent),'Every attached source group is detached');for(const resource of resources)assert.equal(disposed.get(resource),1,'A rendered owned resource is freed exactly once');
 walker.dispose();root.remove();perimeter.dispose();living.dispose();terrain.dispose();base.dispose();assert.equal(scene.children.length,0,name+' closes without stranded meshes');
}
assert.equal(report.length,12);sourceMaterial.dispose();dom.window.close();
console.log(JSON.stringify({scope:'Actual packed base and aircraft geometry, supplied GLBs and exact model-relative image files; base shader/materials, image decode and DOM are test fixtures; no GPU, pixel or FPS acceptance',passed:true,report},null,2));
