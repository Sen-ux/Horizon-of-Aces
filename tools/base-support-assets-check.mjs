/* Real supplied GLBs, original archive airframes and all 12 packed bases.
   Image headers are parsed for texture metadata; Blender/browser acceptance
   checks the actual decoded pixels. No geometric stand-ins are used here. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import vm from 'node:vm';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {T,baseAt,createTerrain,repo} from './realtime-grass-check.mjs';
import {BASES} from '../js/bases.js';
import {createLivingAirfield} from '../js/living-airfield.js';
import {createBasePerimeter} from '../js/base-perimeter.js';
import {createBaseVehicles,decodeArchiveModel} from '../js/base-vehicles.js';
import {createBaseSupportAssets,BASE_SUPPORT_ASSETS} from '../js/base-support-assets.js';
import {createBaseClutter} from '../js/base-clutter.js';

export function installSupportLoaderEnvironment(){
 globalThis.self=globalThis;globalThis.ProgressEvent=class{constructor(type,init){this.type=type;Object.assign(this,init);}};
 globalThis.createImageBitmap=async blob=>{
  const b=Buffer.from(await blob.arrayBuffer());let width,height;
  if(b.subarray(0,8).toString('hex')==='89504e470d0a1a0a'){width=b.readUInt32BE(16);height=b.readUInt32BE(20);}
  else{assert.equal(b.readUInt16BE(0),0xffd8);for(let off=2;off<b.length;){assert.equal(b[off++],255);let marker=b[off++];while(marker===255)marker=b[off++];if(marker===0xd8||marker===0xd9)continue;const len=b.readUInt16BE(off);if([0xc0,0xc1,0xc2].includes(marker)){height=b.readUInt16BE(off+3);width=b.readUInt16BE(off+5);break;}off+=len;}}
  assert(width>0&&height>0&&width<=2048&&height<=2048);return {width,height,close(){}};
 };
}
export async function loadSupportGLTF(url){
 const p=new URL(url,'https://hoa.test/'),file=p.protocol==='file:'?p:new URL('.'+p.pathname,repo),directory=new URL('./',file),b=fs.readFileSync(file),n=b.readUInt32LE(12),json=JSON.parse(b.toString('utf8',20,20+n)),images=new Map;
 // Exercise GLTFLoader's real model-relative image resolution. Node fetch does
 // not read file: URLs, so the LoadingManager supplies exact local file bytes.
 // Validate each URI before parsing; a missing image must fail, not silently
 // become an untextured material through GLTFLoader's image-error fallback.
 for(const image of json.images||[])if(image.uri){
  assert(/^[A-Za-z0-9][A-Za-z0-9._-]*\.(png|jpe?g)$/.test(image.uri),'Adjacent source texture is a safe relative filename');
  const path=new URL(image.uri,directory);assert(path.href.startsWith(directory.href));
  const payload=fs.readFileSync(path),mime=image.mimeType||(/\.png$/i.test(image.uri)?'image/png':'image/jpeg');
  images.set(path.href,`data:${mime};base64,${payload.toString('base64')}`);
 }
 const manager=new (new T.GLTFLoader().manager.constructor);manager.setURLModifier(request=>{if(images.has(request))return images.get(request);assert(!request.startsWith('file:'),'Every resolved file texture must be declared by the model');return request;});
 return new T.GLTFLoader(manager).parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),directory.href);
}
export function archiveData(){const context={};context.window=context;vm.createContext(context);for(const name of ['world','equipment','people'])vm.runInContext(fs.readFileSync(new URL('data/'+name+'.js',repo),'utf8'),context);return context.window.HOA;}
export async function loadArchive(record,{source,skin}){const b=zlib.gunzipSync(fs.readFileSync(new URL('assets/models/'+source+'/model.bin.gz',repo))),buffer=decodeArchiveModel(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)),asset=await new T.GLTFLoader().parseAsync(buffer,'');asset.textures=Object.fromEntries(['base','nrm','orm'].map(k=>[k,new T.DataTexture(new Uint8Array([255,255,255,255]),1,1)]));return asset;}
function resources(root){const all=new Set;root.traverse(o=>{if(!o.isMesh)return;all.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material]){all.add(m);for(const t of Object.values(m))if(t?.isTexture)all.add(t);}});return all;}
function watcher(root){const all=resources(root),count=new Map;for(const o of all)o.addEventListener('dispose',()=>count.set(o,(count.get(o)||0)+1));return {alive(){for(const o of all)assert.equal(count.get(o),undefined);},freed(){for(const o of all)assert.equal(count.get(o),1,'Source resources released exactly once');}};}
function auditFiles(){const manifest=JSON.parse(fs.readFileSync(new URL('assets/vendor/hoa-field-support/manifest.json',repo))),report=[];
 for(const a of manifest.assets){const file=new URL('assets/vendor/hoa-field-support/'+a.file,repo),b=fs.readFileSync(file),n=b.readUInt32LE(12),json=JSON.parse(b.toString('utf8',20,20+n));assert.equal(createHash('sha256').update(b).digest('hex'),a.sha256);assert.equal(b.length,a.bytes);assert(b.length<=11.5*1024*1024,'Each support GLB stays within the deployment transport budget');assert(!json.extensionsRequired?.includes('KHR_materials_pbrSpecularGlossiness'));assert(!json.materials.some(m=>m.extensions?.KHR_materials_pbrSpecularGlossiness));assert.equal(a.sourceTriangles,a.triangles);assert.equal(a.variants.reduce((s,v)=>s+v.triangles,0),a.triangles);assert(a.images.every(i=>i.size[0]<=2048&&i.size[1]<=2048&&i.size[0]<=i.sourceSize[0]&&i.size[1]<=i.sourceSize[1]));const bin=b.subarray(28+n),external=[];for(let i=0;i<json.images.length;i++){const im=json.images[i];let img;if(im.uri){assert(/^[A-Za-z0-9][A-Za-z0-9._-]*\.png$/.test(im.uri));assert.equal(im.bufferView,undefined);assert.equal(im.uri,a.images[i].uri);img=fs.readFileSync(new URL(im.uri,file));external.push({file:im.uri,imageIndex:i,mimeType:im.mimeType,bytes:img.length,sha256:createHash('sha256').update(img).digest('hex')});}else{assert.equal(a.images[i].uri,undefined);const v=json.bufferViews[im.bufferView];img=bin.subarray(v.byteOffset,v.byteOffset+v.byteLength);}assert.equal(img.length,a.images[i].bytes);assert.equal(createHash('sha256').update(img).digest('hex'),a.images[i].sha256,'Packaging preserves the exact previously reviewed image bytes');if(a.images[i].role==='normal'||a.images[i].alpha)assert.equal(im.mimeType,'image/png');}assert.deepEqual(external,a.externalFiles||[]);assert.equal(a.networkBytes||a.bytes,a.bytes+external.reduce((sum,item)=>sum+item.bytes,0));
 report.push({id:a.id,bytes:a.bytes,externalFiles:external,networkBytes:a.networkBytes||a.bytes,triangles:a.triangles,parts:a.variants.reduce((s,v)=>s+v.parts,0),textureBytes:a.images.reduce((s,i)=>s+i.bytes,0),decodedTextureMiB:+(a.images.reduce((s,i)=>s+i.size[0]*i.size[1]*4*4/3,0)/1024/1024).toFixed(2)});
 }return report;
}

async function run(){
 installSupportLoaderEnvironment();const assets=auditFiles(),data=archiveData(),layouts=[];
 // A valid published GLB copied without its real adjacent PNG must fail before
 // GLTFLoader can replace the unavailable image with an untextured material.
 const missingDirectory=fs.mkdtempSync(path.join(os.tmpdir(),'hoa-missing-texture-'));
 try{const file=path.join(missingDirectory,'crates-and-barrels.glb');fs.copyFileSync(new URL('assets/vendor/hoa-field-support/crates-and-barrels.glb',repo),file);await assert.rejects(loadSupportGLTF(pathToFileURL(file).href),{code:'ENOENT'});}finally{fs.rmSync(missingDirectory,{recursive:true,force:true});}
 const scene0=new T.Scene;let calls=0;const empty=createBaseSupportAssets({scene:scene0,loadGLTF:()=>{calls++;throw Error('not requested');}});assert.equal(await empty.loadAssets([]),false);assert.equal(calls,0);assert.equal(empty.group.children.length,0);empty.dispose();assert.equal(scene0.children.length,0);
 const jeepConfig={jeep:{url:'./assets/vendor/hoa-field-support/jeep-wrangler.glb',length:4.26039032,frontAxis:'-z'}};
 for(const [name,definition]of Object.entries(BASES)){
  if(definition.x)continue;const scene=new T.Scene,base=baseAt(name);scene.add(base.g);const terrain=createTerrain({scene}),living=createLivingAirfield({scene}),perimeter=createBasePerimeter({scene});terrain.setEnvironment({name,base});living.setEnvironment({name,base,surfaceAt:terrain.surfaceAt});perimeter.setEnvironment({name,base,surfaceAt:terrain.surfaceAt});
  const vehicles=createBaseVehicles({scene,base,name,equipment:data.equipment,nations:data.nations,loadModel:loadArchive});await vehicles.loadAssets();assert.equal(vehicles.stats.loaded,2);
  const watched=[];let support,clutter;const getColliders=()=>[...terrain.getColliders(),...living.getColliders(),...vehicles.getColliders(),...(support?.getColliders()||[]),...(clutter?.getColliders()||[])];
  support=createBaseSupportAssets({scene,base,name,sampleFloor:terrain.sampleFloor,surfaceAt:terrain.surfaceAt,getColliders,getCollisionSpans:perimeter.getCollisionSpans,loadGLTF:async url=>{const a=await loadSupportGLTF(url);watched.push(watcher(a.scene));return a;}});
  const sourceManifest=BASE_SUPPORT_ASSETS;const p=support.loadAssets(sourceManifest);assert.equal(p,support.loadAssets(sourceManifest));await p;assert.equal(support.stats.modelLoads,2,name+' accepts two real supplied source files');assert.deepEqual(support.stats.errors,{});assert(support.stats.storageGroups>0,name+' has a usable mechanic storage position');assert(support.stats.instances<=6);assert.equal(support.getColliders().length,support.stats.instances);
  for(const pos of support.stats.placements){const [x,y,z]=pos.position,ground=terrain.sampleFloor(x,z);assert(Math.abs(ground.height+.015-y)<.002,name+' source grounded');assert(pos.indoors?Math.abs(x)>3.6:Math.hypot(x-10,z-34)>12);const box=new T.Box3(new T.Vector3(...pos.bounds.slice(0,3)),new T.Vector3(...pos.bounds.slice(3)));for(const aircraft of vehicles.getColliders())assert(!box.intersectsBox(aircraft),name+' storage clears full real aircraft bounds');if(pos.indoors)assert(!box.intersectsBox(support.stats.reservedMaintenanceSpace),name+' engine-cart work area remains open');}
  const own=support.getColliders().slice();for(let i=0;i<own.length;i++)for(let j=i+1;j<own.length;j++)assert(!own[i].intersectsBox(own[j]));
  const placements=JSON.stringify(support.stats.placements);support.refresh();assert.equal(JSON.stringify(support.stats.placements),placements,'Self-returned colliders never change placement');
  const camera=new T.PerspectiveCamera;camera.position.set(0,1.7,0);support.update({camera,quality:0});assert(support.stats.visibleDrawCalls>0);camera.position.set(3000,400,3000);const hidden=support.update({camera,quality:3});assert(hidden.dirty&&hidden.shadowDirty);assert.equal(support.stats.visibleDrawCalls,0);assert.equal(support.getColliders().length,own.length);assert.equal(support.update({camera,quality:3}).dirty,false);const survey=new T.OrthographicCamera(-500,500,500,-500,.1,5000);survey.position.set(0,2000,0);support.update({camera:survey,quality:3});assert.equal(support.stats.visibleDrawCalls,0);survey.zoom=20;support.update({camera:survey,quality:3});assert(support.stats.visibleDrawCalls>0,'Orthographic zoom reveals scenery');
  clutter=createBaseClutter({scene,base,name,sampleFloor:terrain.sampleFloor,surfaceAt:terrain.surfaceAt,getColliders,getCollisionSpans:perimeter.getCollisionSpans,loadGLTF:loadSupportGLTF});await clutter.loadAssets(jeepConfig);assert.deepEqual(clutter.stats.errors,{});assert.equal(clutter.stats.sourceTriangles,49718);assert(clutter.stats.drawCalls<=4,'Merged Jeep keeps bounded draw calls');for(const box of clutter.getColliders())for(const other of support.getColliders())assert(!box.intersectsBox(other),'Actual Jeeps clear actual support assemblies');
  layouts.push({name,storage:support.stats.storageGroups,containers:support.stats.containers,jeeps:clutter.stats.jeeps,supportTriangles:support.stats.triangles,supportDrawCalls:support.stats.drawCalls,placements:support.stats.placements.map(p=>({kind:p.kind,p:p.position.map(n=>+n.toFixed(3)),yaw:p.yaw}))});
  watched.forEach(w=>w.alive());clutter.dispose();support.dispose();support.dispose();watched.forEach(w=>w.freed());vehicles.dispose();perimeter.dispose();living.dispose();terrain.dispose();base.dispose();assert.equal(scene.children.length,0);
 }
 assert.equal(layouts.length,12);
 // Actual source cancellation, source validation and partial outage.
 const root=(await loadSupportGLTF(BASE_SUPPORT_ASSETS[0].url)).scene,freed=watcher(root);let resolve;const scene=new T.Scene,late=createBaseSupportAssets({scene,loadGLTF:()=>new Promise(r=>resolve=r)}),pending=late.loadAssets([BASE_SUPPORT_ASSETS[0]]);await Promise.resolve();late.dispose();resolve({scene:root});assert.equal(await pending,false);freed.freed();assert.equal(scene.children.length,0);
 const invalid=(await loadSupportGLTF(BASE_SUPPORT_ASSETS[0].url)).scene,iw=watcher(invalid);invalid.getObjectByName('container').scale.setScalar(100);const bad=createBaseSupportAssets({scene:new T.Scene,loadGLTF:async()=>({scene:invalid})});assert.equal(await bad.loadAssets([BASE_SUPPORT_ASSETS[0]]),false);assert.match(bad.stats.errors.container,/footprint/);bad.dispose();iw.freed();
 const base=baseAt('fort-halden'),s=new T.Scene;s.add(base.g);const terrain=createTerrain({scene:s});terrain.setEnvironment({name:'fort-halden',base});const partial=createBaseSupportAssets({scene:s,base,name:'fort-halden',sampleFloor:terrain.sampleFloor,surfaceAt:terrain.surfaceAt,getColliders:terrain.getColliders,loadGLTF:url=>url.includes('container')?Promise.reject(Error('offline')):loadSupportGLTF(url)});await partial.loadAssets(BASE_SUPPORT_ASSETS);assert.equal(partial.stats.modelLoads,1);assert.equal(partial.stats.errors.container,'offline');assert(partial.stats.storageGroups>0);partial.dispose();terrain.dispose();base.dispose();
 const output={passed:true,scope:'Actual supplied geometry/materials and actual source base + aircraft placement; image dimensions/headers here, decoded pixels reviewed separately',assets,layouts,checks:['all 12 real bases','all 24 genuine archive aircraft','full source geometry retained','normalized real Jeep: 2 material parts','grounded mechanic and yard placement','central aisles, doors, runway and reserved work area','full static colliders survive LOD','near/far and orthographic visibility','empty manifest, shared requests and partial outage','invalid source and late-load exact resource disposal']};console.log(JSON.stringify(output,null,2));
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)await run();
