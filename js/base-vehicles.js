/* Parked archive aircraft for operational base tours. Aircraft keep their
   original metre scale, deployed landing gear and supplied archive materials.
   Nothing in this module adds an operator or changes an equipment record. */
import * as T from './vendor/three.min.js';
import {createBaseSurfaceSampler} from './terrain.js?v=20261228-grass';
import {paintMaterial} from './rendering.js?v=20261228-2k';
import {prepareModelTexture} from './model-textures.js?v=20261228-2k';

// data/world.js nations[].base/sq is the base roster. Crow's Rest uses the
// company's sq entries, also corroborated by data/people.js flight crews.
const roster = (operator, entries) => Object.freeze({operator, entries:Object.freeze(entries.map(([id,squadron])=>Object.freeze({id,squadron})))});
const halden=roster('veyra',[['ca-29','Strix'],['ca-22','Lancer']]);
const crows=roster('vulture-aviation',[['ca-43','Reaper'],['ca-22','Nomad']]);
export const BASE_VEHICLE_ROSTER=Object.freeze({
 'fort-halden':halden, 'fort-halden-mobilised':halden,
 vardensk:roster('darsen',[['ca-43','Sable'],['ca-47','Crown']]),
 falkenheim:roster('karska',[['ca-18','Adler'],['sf-25','Eisen']]),
 // Severograd's western bay is wider; Borealis needs that full-size bay.
 severograd:roster('vostral',[['ca-43','Taiga'],['if-31','Buran']]),
 montclair:roster('valenne',[['ca-36','Lynx'],['ca-18','Mirage']]),
 vultureni:roster('ostavia',[['ca-47','Lynxhound'],['sa-34','Harrow']]),
 brunnthal:roster('rensia',[['ca-17','Ibex'],['ca-18','Kestrel']]),
 shiosaki:roster('seiran',[['ca-24','Tern'],['ca-29n','Raijin']]),
 ravenswick:roster('avelorn',[['ca-18','Griffin'],['sf-61','Harrier']]),
 'crows-rest':crows, 'crows-rest-dusk':crows
});

/** Decode the shipped lossless column/delta container after gzip inflation. */
export function decodeArchiveModel(buffer){
 const header=new DataView(buffer);
 if(header.getUint32(0,true)!==0x4D414F48)return buffer;
 const n=header.getUint32(12,true),offset=28+n,out=buffer.slice(0),src=new Uint8Array(buffer);
 new DataView(out).setUint32(0,0x46546C67,true);
 const json=JSON.parse(new TextDecoder().decode(src.subarray(20,20+n)));
 for(const view of json.bufferViews){
  const start=offset+(view.byteOffset||0),stride=view.byteStride||2,rows=Math.floor(view.byteLength/stride),columns=stride/2,length=rows*columns;
  if(stride%2||!rows)continue;
  const dest=new DataView(out,start,length*2);
  for(let column=0;column<columns;column++){
   let value=0;
   for(let row=0;row<rows;row++){
    const index=start+column*rows+row,encoded=src[index]|src[index+length]<<8;
    value=(value+((encoded>>1)^-(encoded&1)))&65535;
    dest.setUint16((row*columns+column)*2,value,true);
   }
  }
 }
 return out;
}

function abortError(){const error=new Error('Archive vehicle load cancelled');error.name='AbortError';return error;}
function checkSignal(signal){if(signal?.aborted)throw abortError();}

// Own every resource once, including shared geometry within a source GLB.
function release(root,extraTextures=[]){
 const geometries=new Set,materials=new Set,textures=new Set(extraTextures);
 root?.traverse(object=>{
  if(object.geometry)geometries.add(object.geometry);
  for(const material of Array.isArray(object.material)?object.material:[object.material])if(material){
   materials.add(material);
   for(const value of Object.values(material))if(value?.isTexture)textures.add(value);
  }
 });
 root?.removeFromParent();
 geometries.forEach(value=>value.dispose());materials.forEach(value=>value.dispose());textures.forEach(value=>value.dispose());
}

async function archiveTexture(path,srgb,signal){
 let texture;
 try{
  checkSignal(signal);
  texture=await new T.TextureLoader().loadAsync(new URL(path,document.baseURI).href);
  checkSignal(signal);
  await prepareModelTexture(texture,{srgb,anisotropy:4});
  checkSignal(signal);
  return texture;
 }catch(error){texture?.dispose();throw error;}
}

async function loadArchiveVehicle(record,{signal,source,skin}={}){
 const directory='assets/models/'+source+'/',loader=new T.GLTFLoader;
 const structure=async()=>{
  const response=await fetch(new URL(directory+'model.bin.gz?v=20261228-startup-access',document.baseURI),{signal});
  if(!response.ok)throw new Error(record.code+' structure: HTTP '+response.status);
  let buffer=await response.arrayBuffer();checkSignal(signal);
  const bytes=new Uint8Array(buffer);
  if(bytes[0]===31&&bytes[1]===139)buffer=await new Response(new Blob([buffer]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  checkSignal(signal);
  return new Promise((resolve,reject)=>loader.parse(decodeArchiveModel(buffer),'',resolve,reject));
 };
 const settled=await Promise.allSettled([
  structure(),archiveTexture(directory+skin+'.webp',true,signal),
  archiveTexture(directory+'nrm.webp',false,signal),archiveTexture(directory+'orm.webp',false,signal)
 ]);
 const failed=settled.find(value=>value.status==='rejected');
 if(failed||signal?.aborted){
  const root=settled[0].status==='fulfilled'?settled[0].value.scene:null;
  release(root,settled.slice(1).filter(value=>value.status==='fulfilled').map(value=>value.value));
  throw failed?.reason||abortError();
 }
 return {scene:settled[0].value.scene,textures:{base:settled[1].value,nrm:settled[2].value,orm:settled[3].value}};
}

function fitArchive(root,fit){
 if(!fit?.s)return;
 const [x,y,z]=fit.s,wheels=[];
 root.scale.set(x,y,z);
 root.traverse(object=>{
  if(object.name==='gun'&&fit.gun)object.scale.z=fit.gun;
  if(object.userData.kind==='wheel')wheels.push(object);
 });
 if(Math.abs(y/z-1)<.012)return;
 for(const wheel of wheels){
  const wrapper=new T.Group,k=Math.min(y,z),radius=wheel.userData.r||.4;
  wrapper.position.copy(wheel.position);
  if(/^wheel/.test(wheel.name))wrapper.position.y-=(y-k)*radius/y;
  wrapper.scale.set(k/x,k/y,k/z);wheel.position.set(0,0,0);
  wheel.parent.add(wrapper);wrapper.add(wheel);
 }
}

function parkMaterials(root,record,textures={}){
 const originals=new Set,replacements=new Map;
 const materialFor=original=>{
  const kind=(original?.name||'paint').split('.')[0];
  if(replacements.has(kind))return replacements.get(kind);
  let material;
  if(kind==='paint')material=paintMaterial(record,textures);
  else if(kind==='glass')material=new T.MeshPhysicalMaterial({color:'#20323a',metalness:.12,roughness:.17,clearcoat:.35,transparent:true,opacity:.48,depthWrite:false,side:T.DoubleSide});
  else{
   material=original?.clone()||new T.MeshStandardMaterial({color:'#252a2e'});
   if(material.emissive)material.emissive.set(0);
   if('emissiveIntensity' in material)material.emissiveIntensity=0;
  }
  material.name='parked-'+kind;
  replacements.set(kind,material);return material;
 };
 root.traverse(object=>{
  if(!object.isMesh)return;
  const list=Array.isArray(object.material)?object.material:[object.material];
  list.forEach(material=>{if(material)originals.add(material);});
  const kinds=list.map(material=>(material?.name||'paint').split('.')[0]);
  object.material=Array.isArray(object.material)?list.map(materialFor):materialFor(object.material);
  object.castShadow=!kinds.includes('glass');object.receiveShadow=kinds.includes('paint');
  object.userData.baseVehicleShadow=object.castShadow;
  if(kinds.includes('glass'))object.renderOrder=3;
  object.frustumCulled=true;
 });
 originals.forEach(material=>material.dispose());
}

function resourceCounts(root){
 const geometries=new Set,buffers=new Set,textures=new Set;let meshes=0,triangles=0,geometryBytes=0,textureBytes=0;
 root.traverse(object=>{
  if(!object.isMesh)return;meshes++;
  triangles+=(object.geometry.index?.count||object.geometry.attributes.position?.count||0)/3*(object.isInstancedMesh?object.count:1);
  geometries.add(object.geometry);
  for(const material of Array.isArray(object.material)?object.material:[object.material])
   for(const value of Object.values(material))if(value?.isTexture)textures.add(value);
 });
 for(const geometry of geometries){
  if(geometry.index)buffers.add(geometry.index);
  for(const attribute of Object.values(geometry.attributes))buffers.add(attribute.isInterleavedBufferAttribute?attribute.data:attribute);
 }
 for(const buffer of buffers)geometryBytes+=buffer.array.byteLength;
 for(const texture of textures)textureBytes+=(texture.image?.width||texture.image?.naturalWidth||0)*(texture.image?.height||texture.image?.naturalHeight||0)*4*4/3;
 return {meshes,triangles,geometryBytes,textureBytes};
}

// The terrain sampler keeps vertical walls as colliders. Include the actual
// central hangar's horizontal roof/beam faces as conservative overhead limits.
function ceilingBoxes(base,envelope){
 const boxes=[],a=new T.Vector3,b=new T.Vector3,c=new T.Vector3,u=new T.Vector3,v=new T.Vector3,normal=new T.Vector3;
 for(const object of base.solids||[]){
  if(object.isInstancedMesh)continue;
  const positions=object.geometry.attributes.position,index=object.geometry.index;
  if(!positions||!index)continue;object.updateWorldMatrix(true,false);
  for(let i=0;i<index.count;i+=3){
   a.fromBufferAttribute(positions,index.getX(i)).applyMatrix4(object.matrixWorld);
   b.fromBufferAttribute(positions,index.getX(i+1)).applyMatrix4(object.matrixWorld);
   c.fromBufferAttribute(positions,index.getX(i+2)).applyMatrix4(object.matrixWorld);
   if(Math.min(a.y,b.y,c.y)<2.4)continue;
   normal.crossVectors(u.subVectors(b,a),v.subVectors(c,a)).normalize();
   if(Math.abs(normal.y)<.7)continue;
   const box=new T.Box3().setFromPoints([a,b,c]);
   if(box.max.x<envelope[0]||box.min.x>envelope[1]||box.max.z<envelope[2]||box.min.z>envelope[3])continue;
   box.expandByScalar(.03);boxes.push(box);
  }
 }
 return boxes;
}

/** One manager owns at most two original archive models, loaded sequentially.
 * loadModel(record,{signal,source,skin}) may supply {scene,textures} for tests.
 * Ownership of that scene and its textures passes to this manager.
 */
export function createBaseVehicles({scene,base,name,equipment=[],nations=[],onChange=()=>{},loadModel=loadArchiveVehicle}={}){
 const group=new T.Group;group.name='base-archive-vehicles';scene?.add(group);
 const controller=new AbortController,targets=[],colliders=[],allocation=new Map;
 const definition=BASE_VEHICLE_ROSTER[name],operatorId=base?.B?.f,byId=new Map(equipment.map(record=>[record.id,record]));
 const operatorName=nations.find(nation=>nation.id===operatorId)?.name||(operatorId==='vulture-aviation'?'Vulture Aviation Company':operatorId||'');
 const baseName=base?.B?.n||name||'',envelope=base?.meta?.b;
 const rosterEntries=definition?.operator===operatorId&&!base?.B?.x&&envelope?definition.entries:[];
 const roster=rosterEntries.flatMap(entry=>{
  const record=byId.get(entry.id);
  if(!record?.model||record.model.env!=='base'||!record.ops?.includes(operatorId))return [];
  return [{id:name+':'+record.id,equipmentId:record.id,record,title:record.code+' '+record.name,
   operatorId,operatorName,baseName,squadron:entry.squadron+' Squadron',
   archiveHref:'#equip-'+record.id,inspectHref:'#inspect-'+record.id}];
 });
 const stats={state:'idle',planned:roster.length,loaded:0,visible:0,colliderVersion:0,meshes:0,triangles:0,geometryBytes:0,textureBytes:0,errors:[],placements:[],source:'Original website archive models'};
 let disposed=false,promise=null,sampler=null,overhead=[],lastQuality=1;
 const point=new T.Vector3,rayPoint=new T.Vector3;
 function notify(){if(!disposed)onChange();}
 function recount(){
  for(const key of ['meshes','triangles','geometryBytes','textureBytes'])stats[key]=targets.reduce((sum,target)=>sum+allocation.get(target.id)[key],0);
  stats.loaded=targets.length;stats.visible=targets.filter(target=>target.root.visible).length;
 }
 function place(root,index){
  root.updateMatrixWorld(true);
  const original=new T.Box3().setFromObject(root),size=original.getSize(new T.Vector3),center=original.getCenter(new T.Vector3);
  if(original.isEmpty()||![size.x,size.y,size.z].every(value=>Number.isFinite(value)&&value>0))return null;
  const normalised=new T.Group;normalised.name='parked-aircraft';normalised.add(root);
  root.position.x-=center.x;root.position.y-=original.min.y;root.position.z-=center.z;
  const side=index%2?1:-1,aisle=3.25,margin=1.6;
  const minX=(side<0?envelope[0]+margin:aisle)+size.x/2;
  const maxX=(side<0?-aisle:envelope[1]-margin)-size.x/2;
  if(minX>maxX)return null;
  const middle=(minX+maxX)/2,minZ=envelope[2]+margin+size.z/2,maxZ=Math.min(envelope[3]-margin,21)-size.z/2;
  const nearby=sampler.colliders.filter(box=>box.min.x<maxX+size.x/2+.35&&box.max.x>minX-size.x/2-.35&&box.min.z<envelope[3]&&box.max.z>envelope[2]&&box.min.y<size.y+.5);
  const unique=values=>[...new Set(values.map(value=>Math.round(value*10000)/10000))];
  const xEdges=nearby.flatMap(box=>[box.min.x-size.x/2-.31,box.max.x+size.x/2+.31]).filter(x=>x>=minX&&x<=maxX).sort((a,b)=>Math.abs(a-middle)-Math.abs(b-middle));
  const zEdges=nearby.flatMap(box=>[box.min.z-size.z/2-.31,box.max.z+size.z/2+.31]).filter(z=>z>=minZ&&z<=maxZ).sort((a,b)=>Math.abs(a)-Math.abs(b));
  const xValues=unique([middle,minX,maxX,...xEdges.slice(0,16)]);
  const zValues=unique([0,-4,4,-8,8,-12,12,-16,16,...zEdges.slice(0,32)]);
  for(const z of zValues)for(const x of xValues){
   if(z-size.z/2<envelope[2]+margin||z+size.z/2>Math.min(envelope[3]-margin,21))continue;
   const floorPoints=[[-.48,-.48],[0,-.48],[.48,-.48],[-.48,0],[0,0],[.48,0],[-.48,.48],[0,.48],[.48,.48]];
   const floors=floorPoints.map(([fx,fz])=>sampler.floorAt(x+size.x*fx,z+size.z*fz));
   // A thin winter snow layer over the paved slab remains valid parking.
   // Natural ground without a supporting hard surface is never a hangar bay.
   if(floors.some(floor=>!floor||floor.layer===50||!Number.isFinite(floor.y)||([11,12,13].includes(floor.layer)&&(!Number.isFinite(floor.hard)||floor.y-floor.hard>.15))))continue;
   const floorHeight=Math.max(...floors.map(floor=>floor.y));
   if(floorHeight-Math.min(...floors.map(floor=>floor.y))>.12)continue;
   normalised.position.set(x,floorHeight+.015,z);normalised.updateMatrixWorld(true);
   const bounds=new T.Box3().setFromObject(normalised),clearance=bounds.clone().expandByScalar(.3);
   clearance.min.y=bounds.min.y+.12;
   if(sampler.colliders.some(box=>box.intersectsBox(clearance))||overhead.some(box=>box.intersectsBox(clearance)))continue;
   if(targets.some(target=>target.bounds.clone().expandByScalar(1.2).intersectsBox(clearance)))continue;
   return {root:normalised,bounds,position:normalised.position.clone(),dimensions:size,floorHeight};
  }
  return null;
 }
 function loadAssets(){
  if(promise)return promise;
  if(disposed||!roster.length){if(!disposed)stats.state='ready';return Promise.resolve(stats);}
  stats.state='loading';
  promise=(async()=>{
   try{
   sampler=createBaseSurfaceSampler(base);overhead=ceilingBoxes(base,envelope);
   for(let index=0;index<roster.length;index++){
    if(disposed)break;
    const descriptor=roster[index],record=descriptor.record,source=record.model.use||record.id;
    const sourceRecord=byId.get(source)||record,skin=record.model.skin||record.model.liv?.[0]?.[1]||'base';
    let asset=null,accepted=false;
    try{
     asset=await loadModel(record,{signal:controller.signal,source,skin});
     if(!asset?.scene?.isObject3D)throw new Error('The archive model has no scene');
     if(disposed)break;
     fitArchive(asset.scene,sourceRecord.model?.fit);
     parkMaterials(asset.scene,record,asset.textures);
     const parked=place(asset.scene,index);
     if(!parked)throw new Error('No full-size parking bay clears the hangar structure');
     const target={...descriptor,...parked};
     target.root.userData.baseVehicle=target.id;
     group.add(target.root);targets.push(target);accepted=true;
     const collider=target.bounds.clone().expandByScalar(.12);
     collider.userData={kind:'archive-vehicle',id:target.id,equipmentId:record.id};colliders.push(collider);
     allocation.set(target.id,{...resourceCounts(target.root),textures:Object.values(asset.textures||{})});
     stats.placements.push({id:record.id,position:target.position.toArray(),bounds:[...target.bounds.min.toArray(),...target.bounds.max.toArray()],dimensions:target.dimensions.toArray()});
     stats.colliderVersion++;recount();notify();
    }catch(error){
     if(!disposed&&error?.name!=='AbortError')stats.errors.push({id:record.id,message:error?.message||String(error)});
    }finally{
     if(asset&&!accepted)release(asset.scene,Object.values(asset.textures||{}));
    }
   }
   }catch(error){
    if(!disposed&&error?.name!=='AbortError')stats.errors.push({id:'layout',message:error?.message||String(error)});
   }finally{
    sampler=null;overhead=[];
    if(!disposed){stats.state=stats.errors.length?(targets.length?'partial':'error'):'ready';notify();}
   }
   return stats;
  })();
  notify();
  return promise;
 }
 function update({camera,quality=lastQuality}={}){
  if(disposed)return false;
  const level=Number.isFinite(quality)?Math.max(0,Math.min(3,quality)):({sharp:0,balanced:1,fast:3,auto:1}[quality]??1);
  lastQuality=level;
  if(!camera)return false;camera.getWorldPosition(point);
  const distance=[240,190,150,120][level],shadowDistance=[95,65,40,0][level];
  const surveyDistance=camera.isOrthographicCamera?Math.max(Math.abs(camera.right-camera.left),Math.abs(camera.top-camera.bottom))/(2*Math.max(.001,camera.zoom||1)):null;
  let changed=false;
  for(const target of targets){
   const d=surveyDistance??target.bounds.distanceToPoint(point),visible=d<distance;
   if(target.root.visible!==visible){target.root.visible=visible;changed=true;}
   const shadow=visible&&d<shadowDistance;
   if(target.root.userData.shadow!==shadow){
    target.root.userData.shadow=shadow;changed=true;
    target.root.traverse(object=>{if(object.isMesh)object.castShadow=shadow&&object.userData.baseVehicleShadow;});
   }
  }
  stats.visible=targets.filter(target=>target.root.visible).length;
  return changed;
 }
 function nearest(position,maxDistance=9){
  if(disposed||!position)return null;
  if(position.isVector3)point.copy(position);else if(Array.isArray(position))point.fromArray(position);else point.set(position.x,position.y||0,position.z);
  let best=null,bestDistance=maxDistance;
  for(const target of targets){
   if(!target.root.visible)continue;
   const distance=target.bounds.distanceToPoint(point);
   if(distance<=bestDistance){best=target;bestDistance=distance;}
  }
  return best;
 }
 function pick(raycaster,maxDistance=12){
  if(disposed||!raycaster?.ray)return null;
  let best=null,bestDistance=Math.min(maxDistance,raycaster.far??Infinity);
  for(const target of targets){
   if(!target.root.visible||!raycaster.ray.intersectBox(target.bounds,rayPoint))continue;
   const distance=raycaster.ray.origin.distanceTo(rayPoint);
   if(distance>=(raycaster.near||0)&&distance<=bestDistance){best=target;bestDistance=distance;}
  }
  return best;
 }
 function dispose(){
  if(disposed)return;disposed=true;controller.abort();
  targets.forEach(target=>release(target.root,allocation.get(target.id)?.textures||[]));targets.length=0;colliders.length=0;allocation.clear();
  sampler=null;overhead=[];group.removeFromParent();group.clear();
  stats.state='disposed';stats.colliderVersion++;stats.loaded=stats.visible=stats.meshes=stats.triangles=stats.geometryBytes=stats.textureBytes=0;
 }
 return {group,roster,stats,loadAssets,update,getColliders:()=>colliders,getInteractables:()=>targets,nearest,pick,dispose,get ready(){return promise||Promise.resolve(stats);}};
}
