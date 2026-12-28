/* Real archive GLBs, real packed hangars, roster provenance and teardown.
   This CPU check does not fabricate aircraft bounds or replacement models. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import zlib from 'node:zlib';
import * as T from '../js/vendor/three.min.js';
import {BASES} from '../js/bases.js';
import {createBaseSurfaceSampler} from '../js/terrain.js';
import {createBaseTour} from '../js/base-tour.js';
import {BASE_VEHICLE_ROSTER,decodeArchiveModel,createBaseVehicles} from '../js/base-vehicles.js';

const repo=new URL('../',import.meta.url),context={};context.window=context;
vm.createContext(context);
for(const file of ['world','equipment','people'])vm.runInContext(fs.readFileSync(new URL('data/'+file+'.js',repo),'utf8'),context);
const data=context.window.HOA,equipment=data.equipment,nations=data.nations;
const sourceMaterial=new T.MeshStandardMaterial;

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

let parsed=0,inFlight=0,peakInFlight=0;
async function readArchive(record,{signal,source,skin}){
 assert(!signal.aborted);
 inFlight++;peakInFlight=Math.max(peakInFlight,inFlight);
 try{
  for(const name of [skin,'nrm','orm'])assert(fs.existsSync(new URL('assets/models/'+source+'/'+name+'.webp',repo)),source+' ships '+name+' map');
  const bytes=zlib.gunzipSync(fs.readFileSync(new URL('assets/models/'+source+'/model.bin.gz',repo)));
  const buffer=bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),unpacked=decodeArchiveModel(buffer);
  assert.equal(new DataView(unpacked).getUint32(0,true),0x46546C67);
  assert.equal(new DataView(buffer).getUint32(0,true),0x4D414F48,'Decoding never mutates the archive buffer');
  const asset=await new Promise((resolve,reject)=>new T.GLTFLoader().parse(unpacked,'',resolve,reject));
  let gear=0,meshCount=0;
  asset.scene.traverse(object=>{if(object.userData.kind==='gear')gear++;if(object.isMesh)meshCount++;});
  assert(gear>=3,record.id+' retains deployed landing-gear nodes');
  assert(meshCount>20,record.id+' uses the detailed original assembly');
  parsed++;
  // Geometry and all source materials are parsed by the real GLTFLoader. The
  // image decoder is the only substitution; source texture paths above exist.
  asset.textures=Object.fromEntries(['base','nrm','orm'].map(name=>[name,new T.DataTexture(new Uint8Array([255,255,255,255]),1,1)]));
  return asset;
 }finally{inFlight--;}
}

const report=[];
for(const [name,definition] of Object.entries(BASES)){
 if(definition.x)continue;
 const scene=new T.Scene,base=loadBase(name);scene.add(base.g);
 const source=createBaseSurfaceSampler(base),events=[];
 const vehicles=createBaseVehicles({scene,base,name,equipment,nations,loadModel:readArchive,onChange:()=>events.push(vehicles.stats.colliderVersion)});
 assert.equal(vehicles.stats.state,'idle');assert.equal(vehicles.getInteractables().length,0,'Loading is lazy');
 assert.equal(vehicles.roster.length,2,name+' has two documented squadron types');
 for(const item of vehicles.roster){
  assert(item.record.ops.includes(definition.f),name+' never invents adoption');
  const owner=nations.find(nation=>nation.id===definition.f)||data.companies?.find(company=>company.id===definition.f);
  if(owner?.sq){
   const squadron=owner.sq.find(([unit])=>item.squadron===unit+' Squadron');
   assert(squadron,name+' squadron exists in the operator record');
   assert(squadron[1].includes(item.record.code),name+' parks the squadron’s documented aircraft');
  }
  assert(data.people.some(person=>person.aff===definition.f&&person.air.includes(item.squadron)),name+' squadron is corroborated by assigned crews');
 }
 const loading=vehicles.loadAssets();assert.equal(vehicles.loadAssets(),loading,'Load is idempotent');
 await loading;
 assert.equal(vehicles.stats.state,'ready',name+': '+JSON.stringify(vehicles.stats.errors));
 assert.equal(vehicles.stats.loaded,2,name+' parks both full-size aircraft');
 assert.equal(vehicles.stats.colliderVersion,2);assert(events.includes(1)&&events.includes(2),'Every completed collider attachment wakes the scene');
 assert.equal(vehicles.getColliders().length,2);
 const targets=vehicles.getInteractables(),aisle=new T.Box3(new T.Vector3(-3.15,-1,-20),new T.Vector3(3.15,8,35));
 for(const target of targets){
  assert(target.bounds.min.x>=base.meta.b[0]+1.5&&target.bounds.max.x<=base.meta.b[1]-1.5,name+' maintains side-wall clearance');
  assert(target.bounds.max.z<21,name+' keeps the spawn and door approach clear');
  assert(!target.bounds.intersectsBox(aisle),name+' keeps a six-metre central aisle');
  const body=target.bounds.clone();body.min.y+=.12;
  assert(!source.colliders.some(box=>box.intersectsBox(body)),name+' aircraft clears every source structure collider');
  assert(target.dimensions.x>8&&target.dimensions.z>12&&target.dimensions.y>2.5,'Aircraft retain metre-scale dimensions');
  assert(Math.abs(target.bounds.min.y-target.floorHeight-.015)<.001,'Landing gear meets the actual hangar floor');
  assert.equal(target.record,equipment.find(record=>record.id===target.equipmentId),'Inspect uses the original equipment record');
  const ray=new T.Raycaster(new T.Vector3(0,1.7,target.position.z),target.bounds.getCenter(new T.Vector3).sub(new T.Vector3(0,1.7,target.position.z)).normalize(),0,20);
  assert.equal(vehicles.pick(ray,20)?.id,target.id,name+' crosshair selects the visible adjacent aircraft');
 }
 assert(!targets[0].bounds.intersectsBox(targets[1].bounds),'Aircraft never overlap');
 const camera=new T.PerspectiveCamera(66,1.7,.055,4200),tour=createBaseTour({camera,sampleFloor:source.floorAt,getColliders:()=>[...source.colliders,...vehicles.getColliders()],bindKeyboard:false,bindPointer:false});
 tour.setEnvironment({spawn:[0,0,28]});assert(tour.enter({spawn:[0,0,28]}));
 tour.setInput({forward:1});for(let i=0;i<12*60;i++)tour.update(1/60);tour.setInput({forward:0});
 assert(tour.state.position.z<-3,name+' walking spawn can reach the length of the central aisle');
 const left=targets[0];assert(tour.enter({spawn:[0,0,left.position.z]}));
 tour.setInput({right:-1});for(let i=0;i<9*60;i++)tour.update(1/60);tour.setInput({right:0});
 assert(tour.state.blocked,name+' walking is blocked by a parked aircraft');
 assert(tour.state.position.x>left.bounds.max.x,name+' cannot walk inside the aircraft');
 assert.equal(vehicles.nearest(camera.position)?.id,left.id,name+' collision leaves the aircraft within Inspect range');
 const version=vehicles.stats.colliderVersion;
 vehicles.update({camera,quality:'balanced'});camera.position.set(600,6,600);vehicles.update({camera,quality:'fast'});
 assert.equal(vehicles.stats.visible,0,'Distant archive geometry is culled');
 assert.equal(vehicles.stats.colliderVersion,version,'Culling does not mutate the physics layout');
 camera.position.set(0,1.7,0);vehicles.update({camera,quality:'sharp'});assert.equal(vehicles.stats.visible,2);
 const topCamera=new T.OrthographicCamera(-500,500,500,-500,.1,5000);topCamera.position.set(0,2000,0);topCamera.lookAt(0,0,0);
 vehicles.update({camera:topCamera,quality:'fast'});assert.equal(vehicles.stats.visible,0,'A very broad survey may cull detailed aircraft');
 topCamera.zoom=20;topCamera.updateProjectionMatrix();vehicles.update({camera:topCamera,quality:'fast'});assert.equal(vehicles.stats.visible,2,'Zooming a high orthographic camera reveals aircraft without moving the camera closer');
 const resources=new Set;
 for(const target of targets)target.root.traverse(object=>{
  if(object.geometry)resources.add(object.geometry);
  for(const material of Array.isArray(object.material)?object.material:[object.material])if(material){resources.add(material);for(const value of Object.values(material))if(value?.isTexture)resources.add(value);}
 });
 const disposalCounts=new Map;resources.forEach(resource=>{disposalCounts.set(resource,0);resource.addEventListener('dispose',()=>disposalCounts.set(resource,disposalCounts.get(resource)+1));});
 report.push({base:name,aircraft:targets.map(target=>target.record.code).join(' / '),positions:targets.map(target=>target.position.toArray().map(n=>+n.toFixed(2))),triangles:vehicles.stats.triangles});
 tour.dispose();vehicles.dispose();vehicles.dispose();assert.equal(vehicles.group.parent,null);assert.equal(vehicles.getColliders().length,0);
 assert([...disposalCounts.values()].every(count=>count===1),'All owned mesh, material and texture resources are released exactly once');
 base.dispose();
}
assert.equal(peakInFlight,1,'Large aircraft load one at a time');

// Failure and cancellation run against an actual base; no late attachment or
// colliders survive a tour transition, even if the loader cannot abort parsing.
{
 const base=loadBase('fort-halden'),scene=new T.Scene;scene.add(base.g);let complete,notifications=0,loadCalls=0;
 const vehicle=createBaseVehicles({scene,base,name:'fort-halden',equipment,nations,onChange:()=>notifications++,loadModel:()=>{loadCalls++;return new Promise(resolve=>complete=resolve);}});
 const waiting=vehicle.loadAssets();assert.equal(loadCalls,1);vehicle.dispose();const count=notifications;
 const asset=await readArchive(equipment.find(record=>record.id==='ca-29'),{signal:new AbortController().signal,source:'ca-29',skin:'base'}),geometries=new Set;asset.scene.traverse(object=>{if(object.geometry)geometries.add(object.geometry);});
 let freed=0;geometries.forEach(geometry=>geometry.addEventListener('dispose',()=>freed++));complete(asset);await waiting;
 assert.equal(freed,geometries.size,'A late parse is fully disposed');assert.equal(loadCalls,1,'Disposal cancels the next queued model');
 assert.equal(notifications,count,'A late result never wakes a disposed scene');assert.equal(vehicle.group.children.length,0);assert.equal(vehicle.stats.state,'disposed');
 const failed=createBaseVehicles({scene,base,name:'fort-halden',equipment,nations,loadModel:async()=>{throw new Error('offline');}});
 await failed.loadAssets();assert.equal(failed.stats.state,'error');assert.equal(failed.stats.errors.length,2);assert.equal(failed.getColliders().length,0);failed.dispose();
 const partial=createBaseVehicles({scene,base,name:'fort-halden',equipment,nations,loadModel:(record,options)=>record.id==='ca-29'?Promise.reject(new Error('offline')):readArchive(record,options)});
 await partial.loadAssets();assert.equal(partial.stats.state,'partial');assert.equal(partial.stats.loaded,1);assert.equal(partial.getColliders().length,1);assert.equal(partial.getInteractables()[0].equipmentId,'ca-22');partial.dispose();
 const wrongOperator=createBaseVehicles({scene,base:{...base,B:{...base.B,f:'seiran'}},name:'fort-halden',equipment,nations,loadModel:()=>{throw new Error('Must not load an invalid roster');}});
 await wrongOperator.loadAssets();assert.equal(wrongOperator.roster.length,0);wrongOperator.dispose();base.dispose();
}

// A low solid ceiling must reject a bay even when its surrounding vertical
// wall faces leave the entire aisle clear. Aircraft are never shrunk to fit.
{
 const base=loadBase('fort-halden'),scene=new T.Scene;scene.add(base.g);
 const ceiling=new T.Mesh(new T.BoxGeometry(48,.25,70),sourceMaterial);ceiling.position.set(-1,3,0);ceiling.userData.basePart='low-test-ceiling';base.g.add(ceiling);base.solids.push(ceiling);
 const vehicle=createBaseVehicles({scene,base,name:'fort-halden',equipment,nations,loadModel:readArchive});
 await vehicle.loadAssets();assert.equal(vehicle.stats.state,'error');assert.equal(vehicle.stats.loaded,0,'The source roof blocks every over-height original aircraft');assert.equal(vehicle.getColliders().length,0);
 vehicle.dispose();base.dispose();
}

sourceMaterial.dispose();
console.log(JSON.stringify(report,null,2));
console.log(`PASS: ${parsed} original archive assemblies; all 12 operational base layouts; source-supported squadron/operator matching; true-scale floor, wall and aisle clearance; walker collision and Inspect targeting; bounded loading/culling; failure and late-disposal safety.`);
