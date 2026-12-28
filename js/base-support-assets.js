/* Supplied CC BY storage models for the wall-side workshop areas.
   Covered assemblies retain the actual source cloth, crates and barrels.
   Source geometry/materials are shared by static instances and owned once. */
import * as T from './vendor/three.min.js';
import {inspectPerimeterSite} from './base-perimeter.js?v=20261228-field-audio';

export const BASE_SUPPORT_ASSETS=Object.freeze([
 Object.freeze({id:'container',url:'./assets/vendor/hoa-field-support/military-container.glb'}),
 Object.freeze({id:'storage',url:'./assets/vendor/hoa-field-support/crates-and-barrels.glb'})
]);
const VARIANTS={container:['container'],storage:['crates-covered','barrels-covered']};
const BUS_PARKING={falkenheim:[18,42],severograd:[-23.94,67.94],ravenswick:[26,34]};
const finite=Number.isFinite,clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const vector=v=>v?.isVector3?v.clone():new T.Vector3(...(Array.isArray(v)?v:[0,0,0]));
const boxOf=v=>v?.isBox3?v:v?.box?.isBox3?v.box:v?.min&&v?.max?new T.Box3(vector(v.min),vector(v.max)):null;
function overlap(a,b,pad=0){return a.min.x<b.max.x+pad&&a.max.x>b.min.x-pad&&a.min.z<b.max.z+pad&&a.max.z>b.min.z-pad&&a.min.y<b.max.y&&a.max.y>b.min.y;}
function spanHits(span,box,pad=.25){const a=vector(span.a),b=vector(span.b),r=(+span.radius||.08)+pad,bottom=finite(span.bottom)?span.bottom:Math.min(a.y,b.y)-.1,top=finite(span.top)?span.top:Math.max(a.y,b.y)+3.5;if(box.max.y<=bottom||box.min.y>=top)return false;let lo=0,hi=1;for(const k of ['x','z']){const d=b[k]-a[k],min=box.min[k]-r,max=box.max[k]+r;if(Math.abs(d)<1e-9){if(a[k]<min||a[k]>max)return false;}else{let p=(min-a[k])/d,q=(max-a[k])/d;if(p>q)[p,q]=[q,p];lo=Math.max(lo,p);hi=Math.min(hi,q);if(lo>hi)return false;}}return true;}
function release(root){if(!root?.isObject3D)return;const geometries=new Set,materials=new Set,textures=new Set;root.traverse(o=>{if(!o.isMesh)return;geometries.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material])if(m){materials.add(m);for(const t of Object.values(m))if(t?.isTexture)textures.add(t);}});root.removeFromParent();geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());textures.forEach(t=>t.dispose());}
function prepare(root,spec){
 if(!root?.isObject3D)throw new TypeError('A loaded support GLB scene is required');root.updateMatrixWorld(true);const variants=[];
 for(const id of VARIANTS[spec.id]||[]){
  const source=root.getObjectByName(id);if(!source)throw new Error('Missing supplied assembly: '+id);
  const box=new T.Box3().setFromObject(source),size=box.getSize(new T.Vector3),center=box.getCenter(new T.Vector3),parts=[];let triangles=0;
  if(box.isEmpty()||!size.toArray().every(finite)||Math.min(...size.toArray())<.2||Math.abs(box.min.y)>.025||Math.hypot(center.x,center.z)>.025)throw new Error('Support source needs grounded metre-scale preparation');
  if(id==='container'?(size.x>4||size.y>4||size.z>12):(size.x>4||size.y>2.5||size.z>4))throw new Error('Support source exceeds its maintenance footprint');
  source.traverse(o=>{if(!o.isMesh||!o.geometry?.attributes.position)return;if(o.isSkinnedMesh||o.isInstancedMesh||o.morphTargetInfluences?.some(v=>Math.abs(v)>1e-6))throw new Error('Support models require a static authored pose');const count=(o.geometry.index?.count||o.geometry.attributes.position.count)/3;triangles+=count;parts.push({geometry:o.geometry,material:o.material,matrix:o.matrixWorld.clone(),triangles:count});});
  if(!parts.length||parts.length>12||triangles>20000)throw new Error('Support assembly exceeds its scenery budget');
  variants.push({id,parts,width:size.x,height:size.y,length:size.z,triangles,placements:[]});
 }
 if(!variants.length)throw new Error('Unknown support asset');return {root,spec,variants};
}

export function createBaseSupportAssets({scene,base=null,name='',sampleFloor=null,surfaceAt=null,getColliders=()=>[],getCollisionSpans=()=>[],onChange=()=>{},loadGLTF=null}={}){
 if(!scene?.add)throw new TypeError('Support scenery requires a scene');
 const group=new T.Group;group.name='base-supplied-support';group.visible=false;scene.add(group);
 const stats={name,active:false,loading:false,state:'idle',assetState:'not-loaded',modelLoads:0,modelDisposals:0,instances:0,containers:0,storageGroups:0,sourceTriangles:0,triangles:0,drawCalls:0,visibleDrawCalls:0,visibleTriangles:0,placements:[],requested:{},supported:{},omitted:{},rejected:0,errors:{},reservedMaintenanceSpace:null};
 const sources=new Map,batches=[],colliders=[];let disposed=false,visible=true,dirty=true,pending=null,request=0,site=null,sourceBoxes=[],sourceSpans=[],signature='',runway=new T.Box3;
 const loader=loadGLTF||((url)=>new T.GLTFLoader().loadAsync(url));
 function notify(){if(disposed)return;dirty=true;onChange(stats);}
 function clearBatches(){for(const b of batches){b.mesh.removeFromParent();b.mesh.dispose?.();}batches.length=colliders.length=0;for(const k of ['instances','containers','storageGroups','triangles','drawCalls','visibleDrawCalls','visibleTriangles'])stats[k]=0;stats.placements=[];stats.supported={};signature='';}
 function floorAt(x,z,indoors){const p=sampleFloor?.(x,z)||site?.sourceAt(x,z);if(!p||p.walkable===false||p.layer===50||p.layer===9)return null;const y=finite(p.height)?p.height:p.y;if(!finite(y))return null;if(indoors){if([11,12,13].includes(p.layer)&&(!finite(p.hard)||y-p.hard>.15))return null;}else if(![10,43].includes(p.layer))return null;return {y,layer:p.layer};}
 function protectedArea(box,indoors){
  const b=base?.meta?.b;if(!b)return true;
  // Through aisle, spawn, doorway and room for a future authorized engine cart.
  if(box.min.x<3.6&&box.max.x>-3.6&&box.min.z<b[3]+8&&box.max.z>b[2]-1)return true;
  if(indoors){
   if(box.min.x<b[0]+1.15||box.max.x>b[1]-1.15||box.min.z<b[2]+1.15||box.max.z>18)return true;
   const reserve=stats.reservedMaintenanceSpace;
   if(reserve&&overlap(box,reserve,.3))return true;
  }else{
   // Keep the forecourt connection open for walking and the shuttle turn-out.
   if(box.min.x<18&&box.max.x>-8&&box.min.z<120&&box.max.z>18)return true;
   if(box.min.x<b[1]+4&&box.max.x>b[0]-4&&box.min.z<b[3]+6&&box.max.z>b[2]-4)return true;
   for(const {id,box:q}of site.buildings){
    if(overlap(box,q,4))return true;
    const x=(q.min.x+q.max.x)/2,z=(q.min.z+q.max.z)/2,hangar=/^(hangar|hall|works)/.test(id);
    if(box.min.x<(hangar?q.max.x+1:x+3)&&box.max.x>(hangar?q.min.x-1:x-3)&&box.min.z<q.max.z+18&&box.max.z>q.min.z-18)return true;
    if(box.min.z<(hangar?q.max.z+1:z+3)&&box.max.z>(hangar?q.min.z-1:z-3)&&box.min.x<q.max.x+18&&box.max.x>q.min.x-18)return true;
   }
  }
  for(const [x,z]of [[10,34],BUS_PARKING[name]||[10,34]])if(Math.hypot(clamp(x,box.min.x,box.max.x)-x,clamp(z,box.min.z,box.max.z)-z)<12)return true;
  return !indoors&&!runway.isEmpty()&&overlap(box,runway);
 }
 function poseAt(model,x,z,yaw){
  const indoors=model.id!=='container',centre=floorAt(x,z,indoors);if(!centre)return null;const c=Math.cos(yaw),s=Math.sin(yaw),hw=model.width/2+.08,hl=model.length/2+.08,points=[];
  if(!indoors){const aw=hw+2.8,al=hl+2.8;for(const [rx,rz]of [[aw,0],[-aw,0],[0,al],[0,-al],[aw,al],[-aw,al],[aw,-al],[-aw,-al]])if(!floorAt(x+c*rx+s*rz,z-s*rx+c*rz,false))return null;}
  for(const rz of [-hl,0,hl])for(const rx of [-hw,0,hw]){const q=floorAt(x+c*rx+s*rz,z-s*rx+c*rz,indoors);if(!q)return null;points.push([rx,rz,q.y]);}
  const sx=(points.filter(p=>p[0]>0).reduce((n,p)=>n+p[2],0)-points.filter(p=>p[0]<0).reduce((n,p)=>n+p[2],0))/(6*hw),sz=(points.filter(p=>p[1]>0).reduce((n,p)=>n+p[2],0)-points.filter(p=>p[1]<0).reduce((n,p)=>n+p[2],0))/(6*hl);
  if(Math.hypot(sx,sz)>.035||points.some(p=>Math.abs(p[2]-centre.y-sx*p[0]-sz*p[1])>.025))return null;
  const pitch=-Math.atan(sz),roll=Math.atan(sx),w=hw+model.height*Math.abs(Math.sin(roll)),l=hl+model.height*Math.abs(Math.sin(pitch)),ex=Math.abs(c)*w+Math.abs(s)*l,ez=Math.abs(s)*w+Math.abs(c)*l;
  const low=Math.min(...points.map(p=>p[2])),high=Math.max(...points.map(p=>p[2])),box=new T.Box3(new T.Vector3(x-ex,low+.015,z-ez),new T.Vector3(x+ex,high+model.height+.015,z+ez)),clearance=box.clone();clearance.min.y+=.045;
  if(protectedArea(box,indoors)||sourceBoxes.some(q=>overlap(clearance,q,indoors?.5:1.2))||colliders.some(q=>overlap(box,q,indoors?1.4:3))||sourceSpans.some(q=>spanHits(q,box,.7)))return null;
  const pose=new T.Group;pose.position.set(x,centre.y+.015,z);pose.rotation.set(pitch,yaw,roll,'YXZ');pose.updateMatrix();return {position:pose.position.clone(),matrix:pose.matrix.clone(),yaw,pitch,roll,box,indoors};
 }
 function candidates(model){
  const b=base.meta.b,places=[],seen=new Set,add=(x,z,score)=>{const key=Math.round(x*100)+':'+Math.round(z*100);if(seen.has(key))return;seen.add(key);if(floorAt(x,z,model.id!=='container'))places.push({x,z,score});};
  if(model.id!=='container'){
   // Wall-side mechanic zones only. No random obstacles in aircraft aisles.
   for(const z of [b[2]+4,b[2]+8,b[2]+12,-18,-12,-6,0,8,14])for(const x of [b[0]+3,b[0]+7,b[1]-3,b[1]-7,-11,11]){
    const back=z<b[2]+13,side=Math.min(x-b[0],b[1]-x)<8;if(!back&&!side)continue;add(x,z,(back?0:15)+Math.abs(x)*.04+Math.abs(z-(b[2]+5))*.35);
   }
  }else{
   const buildings=site.buildings.filter(({box:q})=>Math.abs((q.min.x+q.max.x)/2)<300&&(q.min.z+q.max.z)/2>-600&&(q.min.z+q.max.z)/2<200);
   for(const {id,box:q}of buildings)for(const d of [9,15,22])for(const sx of [-1,1])for(const sz of [-1,1])add((sx<0?q.min.x:q.max.x)+sx*(model.width/2+d),(sz<0?q.min.z:q.max.z)+sz*(model.length/2+d),(/^(works|shop|shed|plant|block)/.test(id)?0:15)+d*.4+Math.hypot(q.min.x,q.min.z)*.03);
   for(let z=-500;z<160;z+=12)for(let x=-220;x<220;x+=10){let near=Infinity;for(const {box:q}of buildings)near=Math.min(near,Math.hypot(Math.max(q.min.x-x,0,x-q.max.x),Math.max(q.min.z-z,0,z-q.max.z)));if(near>8&&near<28)add(x,z,40+near*.4+Math.hypot(x,z)*.04);}
  }
  return places.sort((a,b)=>a.score-b.score||a.z-b.z||a.x-b.x);
 }
 function refresh(){
  if(disposed)return false;clearBatches();stats.requested={};stats.omitted={};stats.sourceTriangles=stats.rejected=0;
  if(!sources.size||!base?.meta?.b||base.B?.x){stats.active=false;group.visible=false;notify();return false;}
  site=inspectPerimeterSite(base,{surfaceAt});const b=base.meta.b;stats.reservedMaintenanceSpace=new T.Box3(new T.Vector3(b[1]-7,-1,b[2]+2.6),new T.Vector3(b[1]-1.5,4,b[2]+10.5));
  sourceBoxes=(getColliders?.()||[]).map(boxOf).filter(q=>q&&!q.isEmpty()&&!String(q.userData?.id||'').startsWith('base-support-')).map(q=>q.clone());sourceSpans=getCollisionSpans?.()||[];
  runway.makeEmpty();const point=new T.Vector3;for(const mesh of base.floors||[]){const p=mesh.geometry?.attributes.position,t=mesh.geometry?.attributes.tin;if(!p||!t)continue;for(let i=0;i<p.count;i++)if(Math.round(t.getW(i)*255)===9)runway.expandByPoint(point.fromBufferAttribute(p,i).applyMatrix4(mesh.matrixWorld));}if(!runway.isEmpty()){const along=runway.max.z-runway.min.z>=runway.max.x-runway.min.x;runway.min.x-=along?12:40;runway.max.x+=along?12:40;runway.min.z-=along?40:12;runway.max.z+=along?40:12;runway.min.y=-1000;runway.max.y=1000;}
  const models=[...sources.values()].flatMap(s=>s.variants).sort((a,b)=>a.id.localeCompare(b.id));
  for(const model of models){
   model.placements=[];stats.sourceTriangles+=model.triangles;const desired=2;stats.requested[model.id]=desired;
   for(const p of candidates(model)){if(model.placements.length>=desired)break;for(const yaw of [0,Math.PI/2,Math.PI,-Math.PI/2]){const pose=poseAt(model,p.x,p.z,yaw);if(!pose){stats.rejected++;continue;}const index=model.placements.length;pose.box.userData={id:`base-support-${model.id}-${index}`,kind:'storage'};colliders.push(pose.box);model.placements.push(pose);stats.placements.push({kind:model.id,index,position:pose.position.toArray(),yaw,pitch:pose.pitch,roll:pose.roll,width:model.width,length:model.length,height:model.height,indoors:pose.indoors,bounds:[...pose.box.min.toArray(),...pose.box.max.toArray()]});break;}}
   const count=model.placements.length;stats.supported[model.id]=count;stats.omitted[model.id]=desired-count;stats.instances+=count;stats[model.id==='container'?'containers':'storageGroups']+=count;stats.triangles+=count*model.triangles;if(!count)continue;
   for(const part of model.parts)for(const cast of [true,false]){const mesh=new T.InstancedMesh(part.geometry,part.material,count);mesh.name=`support-${model.id}-${cast?'near':'far'}`;mesh.castShadow=cast;mesh.receiveShadow=true;mesh.frustumCulled=true;mesh.visible=false;mesh.count=0;mesh.userData.baseSupportAsset=true;group.add(mesh);batches.push({mesh,model,part,cast});}
  }
  stats.drawCalls=batches.length;stats.active=stats.instances>0;stats.state=stats.assetState=stats.active?'ready':'no-safe-slots';group.visible=visible&&stats.active;update({quality:1});notify();return stats.active;
 }
 function loadAssets(manifest=BASE_SUPPORT_ASSETS){
  if(disposed)return Promise.resolve(false);const list=Array.isArray(manifest)?manifest:manifest?.assets||[];const specs=list.filter(s=>VARIANTS[s?.id]&&typeof s.url==='string'&&s.url).map(s=>({...s}));if(!specs.length)return Promise.resolve(false);
  if(new Set(specs.map(s=>s.id)).size!==specs.length)return Promise.reject(new Error('Duplicate support asset id'));
  const key=JSON.stringify(specs);if(pending?.key===key)return pending.promise;if(specs.every(s=>sources.get(s.id)?.spec.url===s.url))return Promise.resolve(stats.active);
  const id=++request;stats.loading=true;stats.state=stats.assetState='loading';notify();
  const promise=(async()=>{
   const results=await Promise.allSettled(specs.map(async spec=>({spec,result:await loader(spec.url)})));
   if(disposed||id!==request){for(const item of results)if(item.status==='fulfilled')release(item.value.result?.scene||item.value.result);return false;}
   let accepted=false;for(let i=0;i<results.length;i++){const item=results[i],kind=specs[i].id;if(item.status==='rejected'){stats.errors[kind]=item.reason?.message||String(item.reason);continue;}const {spec,result}=item.value,root=result?.scene||result;let prepared;try{prepared=prepare(root,spec);}catch(e){release(root);stats.errors[kind]=e.message;continue;}const old=sources.get(kind);if(old){release(old.root);stats.modelDisposals++;}sources.set(kind,prepared);stats.modelLoads++;delete stats.errors[kind];accepted=true;}
   const ready=accepted?refresh():stats.active;if(!accepted){stats.state=stats.assetState=stats.active?'ready':'failed';notify();}return ready;
  })().finally(()=>{if(pending?.id===id){pending=null;stats.loading=false;}});pending={id,key,promise};return promise;
 }
 function update({camera=null,quality=1}={}){
  if(disposed)return {animated:false,dirty:false,shadowDirty:false};const changed=dirty;dirty=false;if(!stats.active||!visible)return {animated:false,dirty:changed,shadowDirty:changed};
  const level=typeof quality==='string'?({sharp:0,balanced:1,fast:3}[quality]??1):clamp(quality|0,0,3),distance=[400,280,180,110][level],shadow=[140,110,75,45][level],sets=new Map;let next='';
  for(const source of sources.values())for(const model of source.variants){const near=[],far=[];model.placements.forEach((pose,i)=>{const d=camera?.isOrthographicCamera?Math.abs(camera.top-camera.bottom)/(2*Math.max(.01,camera.zoom)):camera?Math.max(0,pose.position.distanceTo(camera.position)-model.length):0;if(d<shadow)near.push(i);else if(d<distance)far.push(i);});sets.set(model.id,{near,far});next+=model.id+':'+near.join(',')+'|'+far.join(',')+';';}
  if(next===signature)return {animated:false,dirty:changed,shadowDirty:changed};signature=next;stats.visibleDrawCalls=stats.visibleTriangles=0;const matrix=new T.Matrix4;
  for(const batch of batches){const ids=sets.get(batch.model.id)[batch.cast?'near':'far'];for(let i=0;i<ids.length;i++)batch.mesh.setMatrixAt(i,matrix.multiplyMatrices(batch.model.placements[ids[i]].matrix,batch.part.matrix));batch.mesh.count=ids.length;batch.mesh.visible=ids.length>0;batch.mesh.instanceMatrix.needsUpdate=true;if(ids.length){batch.mesh.computeBoundingBox();batch.mesh.computeBoundingSphere();stats.visibleDrawCalls++;stats.visibleTriangles+=ids.length*batch.part.triangles;}}
  return {animated:false,dirty:true,shadowDirty:true};
 }
 function setVisible(on){if(disposed)return;visible=!!on;group.visible=visible&&stats.active;notify();}
 function dispose(){if(disposed)return;disposed=true;request++;clearBatches();for(const source of sources.values()){release(source.root);stats.modelDisposals++;}sources.clear();sourceBoxes=[];sourceSpans=[];site=null;stats.active=stats.loading=false;stats.state=stats.assetState='disposed';group.removeFromParent();}
 return {group,stats,loadAssets,refresh,update,setVisible,getColliders:()=>colliders,dispose};
}
