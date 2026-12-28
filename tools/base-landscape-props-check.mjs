/* Actual uploaded-source GLBs and the twelve packed operational bases.
   ImageBitmap is metadata-only in Node: these checks do not claim WebGL
   rendering, frame-rate acceptance, or pixel-perfect in-game appearance. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {BASES} from '../js/bases.js';
import {createLivingAirfield} from '../js/living-airfield.js';
import {createBasePerimeter,inspectPerimeterSite} from '../js/base-perimeter.js';
import {createBaseLandscapeProps,FIELD_LANDSCAPE_ASSETS} from '../js/base-landscape-props.js';
import {T,baseAt,createTerrain,repo} from './realtime-grass-check.mjs';

globalThis.self=globalThis;
globalThis.ProgressEvent=class {constructor(type,init){this.type=type;Object.assign(this,init);}};
function imageSize(data){
 if(data.readUInt32BE(0)===0x89504e47)return {width:data.readUInt32BE(16),height:data.readUInt32BE(20)};
 assert.equal(data.readUInt16BE(0),0xffd8,'Embedded image is a standard JPEG or PNG');
 for(let p=2;p<data.length;){if(data[p]!==255){p++;continue;}const m=data[p+1];p+=2;if(m===0xd8||m===0xd9)continue;const size=data.readUInt16BE(p);if([0xc0,0xc1,0xc2].includes(m))return {height:data.readUInt16BE(p+3),width:data.readUInt16BE(p+5)};p+=size;}
 throw Error('JPEG dimensions missing');
}
globalThis.createImageBitmap=async blob=>({...imageSize(Buffer.from(await blob.arrayBuffer())),close(){}});
function glb(data){assert.equal(data.readUInt32LE(0),0x46546c67);assert.equal(data.readUInt32LE(8),data.length);const size=data.readUInt32LE(12),json=JSON.parse(data.toString('utf8',20,20+size));return {json,binary:data.subarray(28+size)};}
async function actualGLTF(url){const file=new URL(url,repo),data=fs.readFileSync(file);return new T.GLTFLoader().parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.length),'');}
function watcher(root){const objects=new Set,counts=new Map;root.traverse(o=>{if(!o.isMesh)return;objects.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material]){objects.add(m);for(const t of Object.values(m))if(t?.isTexture)objects.add(t);}});for(const o of objects)o.addEventListener('dispose',()=>counts.set(o,(counts.get(o)||0)+1));return {alive(){for(const o of objects)assert.equal(counts.get(o),undefined);},freed(){for(const o of objects)assert.equal(counts.get(o),1,'Owned GLB resource is disposed once');}};}
const overlap=(a,b,pad=0)=>a.min.x<b.max.x+pad&&a.max.x>b.min.x-pad&&a.min.z<b.max.z+pad&&a.max.z>b.min.z-pad;

const assetReport=[];let networkBytes=0,decodedRGBABytes=0;
const provenance=JSON.parse(fs.readFileSync(new URL('assets/vendor/hoa-field-landscape/manifest.json',repo)));
for(const spec of FIELD_LANDSCAPE_ASSETS){
 const data=fs.readFileSync(new URL(spec.url,repo)),{json,binary}=glb(data);networkBytes+=data.length;
 const recorded=provenance.derived.find(d=>d.id===spec.id);assert(recorded);assert.equal(createHash('sha256').update(data).digest('hex'),recorded.sha256,'Manifest matches the exact shipped derivative');
 assert.equal(json.asset.extras.sourceSHA256,recorded.sourceSHA256,'Each GLB carries the uploaded-source hash');assert.equal(json.asset.extras.license,'CC-BY-4.0');
 let triangles=0,near=0,far=0;
 for(const node of json.nodes){if(node.mesh===undefined)continue;for(const p of json.meshes[node.mesh].primitives){const n=json.accessors[p.indices].count/3;triangles+=n;if(/_far$/.test(node.name))far+=n;else near+=n;const pos=json.accessors[p.attributes.POSITION];assert(pos.min.every(Number.isFinite)&&pos.max.every(Number.isFinite));assert(p.attributes.NORMAL!==undefined&&p.attributes.TEXCOORD_0!==undefined,'Source normals and UVs retained');}}
 if(spec.kind==='rock'){assert(near>=498&&near<=500);assert.equal(far,0,'Small original rock meshes are intact');}
 else {assert(far>0&&far<near*.25,'Dense supplied piles have a reduced source-mesh LOD');assert(near<=40000);assert(Math.abs(recorded.nearBounds[0][1])<1e-5&&Math.abs(recorded.farBounds[0][1])<1e-5,'Both shipped LODs have metre-grounded roots');}
 assert(triangles<=65000);const textures=[];
 for(const image of json.images){assert(!image.uri,'Textures are self-contained');const v=json.bufferViews[image.bufferView],bytes=binary.subarray(v.byteOffset,v.byteOffset+v.byteLength),size=imageSize(bytes);assert(size.width<=2048&&size.height<=2048,'No texture is above the intended 2K tier');decodedRGBABytes+=size.width*size.height*4;textures.push({...size,mime:image.mimeType});}
 for(const m of json.materials){assert(m.normalTexture,'Supplied normal maps remain attached');assert(m.pbrMetallicRoughness.baseColorTexture,'Supplied colour maps remain attached');assert(!m.emissiveFactor||m.emissiveFactor.every(n=>n===0),'Outdoor rock scans do not emit light');}
 assetReport.push({id:spec.id,bytes:data.length,sha256:createHash('sha256').update(data).digest('hex'),nearTriangles:near,farTriangles:far,textures});
}
assert.equal(FIELD_LANDSCAPE_ASSETS.length,7);
// Intended final network budget; no decoder extension or texture upscaling.
assert(networkBytes<34*1024*1024,'The compact landscape download stays below 34 MiB');

const disabledScene=new T.Scene;let disabledCalls=0;
const disabled=createBaseLandscapeProps({scene:disabledScene,loadGLTF:async()=>{disabledCalls++;throw Error('must not load');}});
assert.equal(await disabled.loadAssets([]),false);assert.equal(disabledCalls,0);assert.equal(disabled.group.children.length,0);disabled.dispose();assert.equal(disabledScene.children.length,0);

const layouts=[];
for(const [name,definition]of Object.entries(BASES)){
 if(definition.x)continue;
 const scene=new T.Scene,base=baseAt(name);scene.add(base.g);base.g.updateMatrixWorld(true);
 const terrain=createTerrain({scene}),living=createLivingAirfield({scene}),perimeter=createBasePerimeter({scene});
 terrain.setEnvironment({name,base});living.setEnvironment({name,base,surfaceAt:terrain.surfaceAt});perimeter.setEnvironment({name,base,surfaceAt:terrain.surfaceAt});
 const roots=[],watchers=[],urls=[];let activeLoads=0,maxLoads=0,props;
 const sources=()=>[...terrain.getColliders(),...living.getColliders()];
 props=createBaseLandscapeProps({scene,base,name,sampleFloor:terrain.sampleFloor,surfaceAt:terrain.surfaceAt,getColliders:sources,getCollisionSpans:perimeter.getCollisionSpans,loadGLTF:async url=>{
  urls.push(url);activeLoads++;maxLoads=Math.max(maxLoads,activeLoads);
  try{const result=await actualGLTF(url);roots.push(result.scene);watchers.push(watcher(result.scene));return result;}finally{activeLoads--;}
 }});
 const first=props.loadAssets(),second=props.loadAssets();assert.equal(first,second,'Repeated in-flight requests are shared');await first;
 assert(maxLoads<=2,'No more than two models decode concurrently');assert.equal(urls.length,name==='severograd'?6:7);
 if(name==='severograd'){assert(!urls.some(u=>u.includes('moss-pile')),'Winter never requests the unused moss scan');assert.equal(props.stats.omitted['moss-pile'],1);}
 assert(props.stats.active,name+' has some verified natural placement');assert(props.stats.objects>0&&props.stats.objects<=19);
 assert.equal(props.stats.placements.length,props.stats.objects);assert.equal(props.getColliders().length,props.stats.colliders);
 const site=inspectPerimeterSite(base,{surfaceAt:terrain.surfaceAt});
 for(const p of props.stats.placements){
  assert(Math.abs(p.position[1]-(p.supportMin-p.burial))<1e-6,'Lowest source vertex is rooted into terrain');
  const box=new T.Box3(new T.Vector3(...p.box[0]),new T.Vector3(...p.box[1]));assert(box.min.y<=p.supportMin+.001,'No raised source origin');
  for(const {box:b}of site.buildings)assert(!overlap(box,b,18-1e-7),name+' keeps hangar entrances and building clearances');
  for(const c of site.corridors){const lo=c.axis==='z'?box.min.x:box.min.z,hi=c.axis==='z'?box.max.x:box.max.z;assert(lo>=c.pavementMax+16||hi<=c.pavementMin-16,name+' preserves full runway approach corridor');}
  const c=Math.cos(p.yaw),s=Math.sin(p.yaw);
  for(const dx of [-p.width/2,0,p.width/2])for(const dz of [-p.length/2,0,p.length/2]){
   const sample=terrain.sampleFloor(p.position[0]+c*dx+s*dz,p.position[2]-s*dx+c*dz);
   assert(sample&&[11,12,13].includes(sample.layer),name+' every object corner stays on natural ground');
  }
 }
 for(const spec of FIELD_LANDSCAPE_ASSETS)assert.equal(props.stats.supported[spec.id]+props.stats.omitted[spec.id],props.stats.requested[spec.id]);
 for(let i=0;i<props.stats.placements.length;i++)for(let j=i+1;j<props.stats.placements.length;j++){
  const a=props.stats.placements[i].box,b=props.stats.placements[j].box;assert(!overlap(new T.Box3(new T.Vector3(...a[0]),new T.Vector3(...a[1])),new T.Box3(new T.Vector3(...b[0]),new T.Vector3(...b[1]))),'Source piles do not overlap each other');
 }
 const collisions=props.getColliders().slice(),camera=new T.PerspectiveCamera;camera.position.set(0,3,0);props.update({camera,quality:0});assert(props.stats.visibleDrawCalls>0);
 camera.position.set(2500,400,2500);const far=props.update({camera,quality:3});assert(far.shadowDirty);assert.equal(props.stats.visibleDrawCalls,0);assert.deepEqual(props.getColliders(),collisions,'Distance culling keeps physical collisions');assert.equal(props.update({camera,quality:3}).dirty,false,'No repeated instance uploads for an unchanged LOD selection');
 props.setVisible(false);assert.equal(props.group.visible,false);props.setVisible(true);assert.equal(props.group.visible,true);
 const before=JSON.stringify(props.stats.placements);props.refresh();assert.equal(JSON.stringify(props.stats.placements),before,'Static placements are deterministic');
 await props.loadAssets();assert.equal(urls.length,name==='severograd'?6:7,'Accepted sources are reused');
 layouts.push({name,requested:{...props.stats.requested},supported:{...props.stats.supported},omitted:{...props.stats.omitted},objects:props.stats.objects,colliders:props.stats.colliders,nearTriangles:props.stats.triangles,drawCalls:props.stats.drawCalls});
 watchers.forEach(w=>w.alive());props.dispose();props.dispose();watchers.forEach(w=>w.freed());assert.equal(props.group.parent,null);assert.equal(props.getColliders().length,0);
 perimeter.dispose();living.dispose();terrain.dispose();base.dispose();assert.equal(scene.children.length,0,name+' removes every owned group');
}
assert.equal(layouts.length,12);

// A cancelled request releases the genuine already-loaded source and never
// starts queued downloads after the parent scene has been destroyed.
const lateSource=await actualGLTF(FIELD_LANDSCAPE_ASSETS[0].url),lateWatch=watcher(lateSource.scene),lateScene=new T.Scene;let resolveLate,lateCalls=0;
const late=createBaseLandscapeProps({scene:lateScene,loadGLTF:()=>{lateCalls++;return new Promise(resolve=>{resolveLate=resolve;});}});
const lateRequest=late.loadAssets([FIELD_LANDSCAPE_ASSETS[0]]);late.dispose();resolveLate(lateSource);assert.equal(await lateRequest,false);lateWatch.freed();assert.equal(lateScene.children.length,0);assert.equal(lateCalls,1);
const failed=createBaseLandscapeProps({scene:new T.Scene,loadGLTF:async()=>{throw Error('unavailable source');}});assert.equal(await failed.loadAssets([FIELD_LANDSCAPE_ASSETS[0]]),false);assert.equal(failed.group.children.length,0);assert.equal(failed.getColliders().length,0);assert.match(failed.stats.errors['rock-46'],/unavailable/);failed.dispose();

const report={validation:'Actual GLTFLoader geometry and real source floor/collider layouts; ImageBitmap metadata stand-in, no GPU/FPS claim',networkBytes,decodedRGBABytes,estimatedWithMipmapsBytes:Math.ceil(decodedRGBABytes*4/3),assets:assetReport,layouts};
if(process.env.HOA_LANDSCAPE_REPORT)fs.writeFileSync(process.env.HOA_LANDSCAPE_REPORT,JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify(report,null,2));
