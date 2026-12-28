/* Grounded, sparse copies of the user's supplied rocks and brushwood scans.
   Authored glTF geometry/textures are shared by instances; distant LOD changes
   never remove physical obstacles. A failed source never gets a substitute. */
import * as T from './vendor/three.min.js';
import {inspectPerimeterSite} from './base-perimeter.js?v=20261228-field-audio';

const ROOT='assets/vendor/hoa-field-landscape/';
export const FIELD_LANDSCAPE_ASSETS=Object.freeze([
 {id:'rock-46',url:ROOT+'rock-46.glb',kind:'rock',count:4,burial:.12},
 {id:'rock-40',url:ROOT+'rock-40.glb',kind:'rock',count:4,burial:.07},
 {id:'rock-33',url:ROOT+'rock-33.glb',kind:'rock',count:4,burial:.16},
 {id:'rock-17',url:ROOT+'rock-17.glb',kind:'rock',count:4,burial:.10},
 {id:'cliff-field',url:ROOT+'cliff-field.glb',kind:'scan',count:1,burial:.24},
 {id:'moss-pile',url:ROOT+'moss-pile.glb',kind:'scan',count:1,burial:.12,biomes:['temperate']},
 {id:'stick-pile',url:ROOT+'stick-pile.glb',kind:'wood',count:1,burial:.07},
].map(s=>Object.freeze(s)));

const finite=Number.isFinite,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const natural=layer=>layer===11||layer===12||layer===13;
const hash=text=>{let v=2166136261;for(const c of text)v=Math.imul(v^c.charCodeAt(0),16777619);return v>>>0;};
const vector=v=>v?.isVector3?v.clone():new T.Vector3(...(Array.isArray(v)?v:[0,0,0]));
const asBox=v=>v?.isBox3?v:v?.box?.isBox3?v.box:v?.min&&v?.max?new T.Box3(vector(v.min),vector(v.max)):null;
const xzOverlap=(a,b,pad=0)=>a.min.x<b.max.x+pad&&a.max.x>b.min.x-pad&&a.min.z<b.max.z+pad&&a.max.z>b.min.z-pad;
function release(root){
 const geometry=new Set,materials=new Set,textures=new Set;
 root?.traverse(o=>{if(!o.isMesh)return;geometry.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material])if(m){materials.add(m);for(const t of Object.values(m))if(t?.isTexture)textures.add(t);}});
 root?.removeFromParent();geometry.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());textures.forEach(t=>t.dispose());
}
function intersectsSpan(span,box,pad=1.2){
 const a=vector(span.a),b=vector(span.b),radius=(+span.radius||.08)+pad;let low=0,high=1;
 for(const axis of ['x','z']){const d=b[axis]-a[axis],min=box.min[axis]-radius,max=box.max[axis]+radius;
  if(Math.abs(d)<1e-8){if(a[axis]<min||a[axis]>max)return false;}
  else{let u=(min-a[axis])/d,v=(max-a[axis])/d;if(u>v)[u,v]=[v,u];low=Math.max(low,u);high=Math.min(high,v);if(low>high)return false;}}
 return true;
}
function prepare(root,spec){
 if(!root?.isObject3D)throw new TypeError('Landscape source must contain a glTF scene');
 root.updateMatrixWorld(true);const near=[],far=[],bounds=new T.Box3;let triangles=0;
 root.traverse(o=>{
  if(!o.isMesh||!o.geometry?.attributes.position)return;
  if(o.isSkinnedMesh||o.isInstancedMesh||o.morphTargetInfluences?.some(v=>Math.abs(v)>1e-6))throw new Error('Landscape sources require a static mesh pose');
  const count=(o.geometry.index?.count||o.geometry.attributes.position.count)/3;
  if(!finite(count)||count<1)throw new Error('Invalid source geometry');
  const distant=o.userData.hoaLOD==='far'||/_far(?:_\d+)?$/.test(o.name);
  const part={geometry:o.geometry,material:o.material,matrix:o.matrixWorld.clone(),triangles:count};
  (distant?far:near).push(part);triangles+=count;
  if(!distant){if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();bounds.union(o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld));}
 });
 if(!near.length||near.length+far.length>12||triangles>65000)throw new Error('Landscape source exceeds the scenery geometry budget');
 const size=bounds.getSize(new T.Vector3),centre=bounds.getCenter(new T.Vector3);
 if(bounds.isEmpty()||!size.toArray().every(finite)||size.y<.03||Math.max(size.x,size.z)>16||Math.min(size.x,size.z)<.1)throw new Error('Landscape source needs metre-scale bounds');
 const offset=new T.Matrix4().makeTranslation(-centre.x,-bounds.min.y,-centre.z);
 for(const p of [...near,...far])p.matrix.premultiply(offset);
 bounds.applyMatrix4(offset);
 return {spec,root,near,far:far.length?far:near,bounds,size,triangles,nearTriangles:near.reduce((n,p)=>n+p.triangles,0),placements:[]};
}

export function createBaseLandscapeProps({scene,base=null,name='',sampleFloor=null,surfaceAt=null,getColliders=()=>[],getCollisionSpans=()=>[],onChange=()=>{},loadGLTF=null}={}){
 if(!scene?.add)throw new TypeError('Landscape props require a scene');
 const group=new T.Group;group.name='uploaded-landscape-props';group.visible=false;scene.add(group);
 const stats={name,active:false,loading:false,assetState:'not-loaded',placements:[],requested:{},supported:{},omitted:{},errors:{},objects:0,rocks:0,scans:0,wood:0,colliders:0,drawCalls:0,visibleDrawCalls:0,triangles:0,visibleTriangles:0,sourceTriangles:0,modelLoads:0,modelDisposals:0,rejected:{},runwayClearance:16,treeCanopyClearance:4.5};
 const assets=new Map,batches=[],colliders=[],occupied=[];let disposed=false,visible=true,dirty=true,serial=0,pending=null,site=null,obstacles=[],spans=[],manifest=[],signature='';
 const loader=loadGLTF||((url)=>new T.GLTFLoader().loadAsync(url));
 const notify=()=>{dirty=true;if(!disposed)onChange(stats);};
 const reject=reason=>{stats.rejected[reason]=(stats.rejected[reason]||0)+1;return null;};
 function clearLayout(){
  for(const b of batches){b.mesh.removeFromParent();b.mesh.dispose?.();}batches.length=0;colliders.length=0;occupied.length=0;
  stats.placements=[];stats.supported={};stats.omitted={};stats.requested={};stats.rejected={};
  for(const k of ['objects','rocks','scans','wood','colliders','drawCalls','visibleDrawCalls','triangles','visibleTriangles','sourceTriangles'])stats[k]=0;
  for(const model of assets.values())model.placements=[];signature='';
 }
 function floorAt(x,z){
  // The authored surface classification wins: terrain relief cannot turn a
  // paved service lane, water or runway into an eligible planting surface.
  const raw=sampleFloor?.(x,z)||site?.sourceAt(x,z);if(!raw||!natural(raw.layer)||raw.walkable===false)return null;
  let y=finite(raw.height)?raw.height:raw.y;if(!finite(y))return null;
  const relief=surfaceAt?.(x,z);if(relief&&finite(relief.height))y=Math.max(y,relief.height);
  return {y,layer:raw.layer};
 }
 function protectedArea(box){
  // Full approach strips stay clear, including their unpaved continuations.
  for(const c of site?.corridors||[]){const lo=c.axis==='z'?box.min.x:box.min.z,hi=c.axis==='z'?box.max.x:box.max.z;if(lo<c.pavementMax+16&&hi>c.pavementMin-16)return true;}
  const parking=base?.meta?.b;if(parking&&box.min.x<parking[1]+6&&box.max.x>parking[0]-6&&box.min.z<parking[3]+6&&box.max.z>parking[2]-6)return true;
  if(box.min.x<34&&box.max.x>-34&&box.min.z<96&&box.max.z>-38)return true;
  for(const {box:b}of site?.buildings||[])if(xzOverlap(box,b,18))return true;
  return false;
 }
 function candidatePose(model,p,index){
  const spec=model.spec,scale=spec.kind==='rock'?[.38,.62,.85,1.04][index%4]:1;
  const yaw=(hash(name+spec.id+':'+p.x+','+p.z)%6283)/1000,c=Math.cos(yaw),s=Math.sin(yaw),hw=model.size.x*scale/2,hl=model.size.z*scale/2;
  const ex=Math.abs(c)*hw+Math.abs(s)*hl,ez=Math.abs(s)*hw+Math.abs(c)*hl;
  const box=new T.Box3(new T.Vector3(p.x-ex,-1000,p.z-ez),new T.Vector3(p.x+ex,1000,p.z+ez));
  if(protectedArea(box))return reject('approach-or-building');
  // Trunk boxes are deliberately expanded to avoid placing a pile inside the
  // visual canopy. Other source clutter receives a smaller walking margin.
  if(obstacles.some(o=>xzOverlap(box,o.box,/tree|conifer|oak|pine|birch/i.test(o.id)?4.5:2)))return reject('existing-obstacle');
  if(occupied.some(b=>xzOverlap(box,b,1.2)))return reject('other-pile');
  if(spans.some(span=>intersectsSpan(span,box)))return reject('perimeter');
  const points=[],padding=spec.kind==='rock'?1.4:2,stepsX=Math.max(2,Math.ceil((hw*2+padding*2)/1.3)),stepsZ=Math.max(2,Math.ceil((hl*2+padding*2)/1.3));
  for(let ix=0;ix<=stepsX;ix++)for(let iz=0;iz<=stepsZ;iz++){
   const x=-hw-padding+(hw*2+padding*2)*ix/stepsX,z=-hl-padding+(hl*2+padding*2)*iz/stepsZ;
   const support=floorAt(p.x+c*x+s*z,p.z-s*x+c*z);if(!support)return reject('non-natural-footprint');
   points.push(support.y);
  }
  const low=Math.min(...points),high=Math.max(...points);
  if(high-low>(spec.kind==='scan'?.48:.30))return reject('uneven-support');
  const burial=clamp(+spec.burial||.08,.015,.3)*scale,y=low-burial;
  const matrix=new T.Matrix4().compose(new T.Vector3(p.x,y,p.z),new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),yaw),new T.Vector3(scale,scale,scale));
  box.copy(model.bounds).applyMatrix4(matrix);const blocking=spec.kind!=='rock'||model.size.y*scale>.22;
  return {position:new T.Vector3(p.x,y,p.z),matrix,box,yaw,scale,burial,supportMin:low,supportMax:high,blocking};
 }
 function candidates(id){
  const choices=[],seed=hash(name+id),dx=(seed%19)-9,dz=((seed>>>8)%19)-9;
  // Sparse natural strips near the compound, without replacing paved layout.
  for(let z=-500+dz;z<=210;z+=19)for(let x=-310+dx;x<=310;x+=19){
   if(Math.hypot(x,z)<75||!floorAt(x,z))continue;
   let distance=Infinity;for(const {box:b}of site?.buildings||[])distance=Math.min(distance,Math.hypot(Math.max(b.min.x-x,0,x-b.max.x),Math.max(b.min.z-z,0,z-b.max.z)));
   if(distance<23||distance>155)continue;
   const noise=hash(id+':'+x+':'+z)%1000/1000;choices.push({x,z,score:Math.abs(distance-48)*.65+Math.hypot(x,z)*.08+noise*18});
  }
  return choices.sort((a,b)=>a.score-b.score||a.z-b.z||a.x-b.x);
 }
 function refresh(){
  if(disposed)return false;clearLayout();
  if(!base||base.B?.x||!manifest.length){stats.active=false;group.visible=false;stats.assetState=manifest.length?'no-operational-base':'disabled';notify();return false;}
  site=inspectPerimeterSite(base,{surfaceAt});
  obstacles=[...(site.obstacles||[]),...(getColliders?.()||[]).map(value=>({box:asBox(value),id:value.userData?.id||value.id||''}))].filter(o=>o.box&&!o.box.isEmpty()&&!String(o.id).startsWith('base-landscape-'));
  spans=getCollisionSpans?.()||[];const biome=name==='severograd'?'snow':'temperate';
  // Large piles reserve space first, then the four small source-rock variants.
  const order=manifest.slice().sort((a,b)=>(a.kind==='rock')-(b.kind==='rock'));
  for(const spec of order){
   const desired=clamp(Math.floor(+spec.count||0),0,12);stats.requested[spec.id]=desired;stats.supported[spec.id]=0;stats.omitted[spec.id]=desired;
   const model=assets.get(spec.id);if(!model||spec.biomes&&!spec.biomes.includes(biome))continue;
   stats.sourceTriangles+=model.triangles;
   for(const point of candidates(spec.id)){
    if(model.placements.length>=desired)break;
    const pose=candidatePose(model,point,model.placements.length);if(!pose)continue;
    const index=model.placements.length;pose.box.userData={id:`base-landscape-${spec.id}-${index}`,kind:spec.kind};
    model.placements.push(pose);occupied.push(pose.box);if(pose.blocking)colliders.push(pose.box);
    stats.placements.push({id:spec.id,index,kind:spec.kind,position:pose.position.toArray(),yaw:pose.yaw,scale:pose.scale,burial:pose.burial,supportMin:pose.supportMin,supportMax:pose.supportMax,blocking:pose.blocking,width:model.size.x*pose.scale,length:model.size.z*pose.scale,height:model.size.y*pose.scale,box:[pose.box.min.toArray(),pose.box.max.toArray()]});
   }
   const count=model.placements.length;stats.supported[spec.id]=count;stats.omitted[spec.id]=desired-count;stats.objects+=count;stats[spec.kind==='rock'?'rocks':spec.kind==='wood'?'wood':'scans']+=count;stats.triangles+=count*model.nearTriangles;
   if(!count)continue;
   for(const lod of ['near','far'])for(const part of model[lod]){
    const mesh=new T.InstancedMesh(part.geometry,part.material,count);mesh.name=`landscape-${spec.id}-${lod}`;mesh.count=0;mesh.visible=false;mesh.castShadow=lod==='near';mesh.receiveShadow=true;mesh.frustumCulled=true;mesh.userData.landscapeProp=true;group.add(mesh);batches.push({mesh,model,part,lod});
   }
  }
  stats.colliders=colliders.length;stats.drawCalls=batches.length;stats.active=stats.objects>0;stats.assetState=stats.active?'ready':assets.size?'no-clear-ground':'failed';group.visible=visible&&stats.active;update({quality:1});notify();return stats.active;
 }
 function loadAssets(specs=FIELD_LANDSCAPE_ASSETS){
  if(disposed)return Promise.resolve(false);if(!Array.isArray(specs))return Promise.reject(new TypeError('Landscape manifest must be an array'));
  const wanted=specs.map(s=>({...s}));const ids=new Set;
  for(const spec of wanted){if(!spec.id||!spec.url||ids.has(spec.id)||!['rock','scan','wood'].includes(spec.kind))return Promise.reject(new Error('Invalid landscape asset manifest'));ids.add(spec.id);}
  const key=JSON.stringify(wanted);if(pending?.key===key)return pending.promise;
  if(!wanted.length){serial++;pending=null;manifest=[];clearLayout();for(const model of assets.values()){release(model.root);stats.modelDisposals++;}assets.clear();stats.active=stats.loading=false;stats.assetState='disabled';group.visible=false;notify();return Promise.resolve(false);}
  const biome=name==='severograd'?'snow':'temperate',eligible=wanted.filter(s=>!s.biomes||s.biomes.includes(biome));
  if(manifest.length&&key===JSON.stringify(manifest)&&eligible.every(s=>assets.get(s.id)?.spec.url===s.url))return Promise.resolve(stats.active);
  const token=++serial;stats.loading=true;stats.assetState='loading';notify();
  const missing=eligible.filter(s=>assets.get(s.id)?.spec.url!==s.url);
  const promise=(async()=>{
   // Decode at most two models together. Cancellation stops queued requests,
   // and biome-ineligible sources never incur network/texture allocation.
   const results=[];let cursor=0;
   async function worker(){while(cursor<missing.length){if(disposed||token!==serial)return;const i=cursor++,spec=missing[i];try{results[i]={status:'fulfilled',value:{spec,result:await loader(spec.url)}};}catch(reason){results[i]={status:'rejected',reason};}}}
   await Promise.all([worker(),worker()]);
   if(disposed||token!==serial){for(const item of results)if(item?.status==='fulfilled')release(item.value.result?.scene||item.value.result);return false;}
   manifest=wanted;
   for(const [id,model]of assets)if(!ids.has(id)){release(model.root);assets.delete(id);stats.modelDisposals++;}
   results.forEach((item,i)=>{
    const spec=missing[i];if(item.status==='rejected'){stats.errors[spec.id]=item.reason?.message||String(item.reason);return;}
    const root=item.value.result?.scene||item.value.result;let model;
    try{model=prepare(root,spec);}catch(error){release(root);stats.errors[spec.id]=error.message;return;}
    const old=assets.get(spec.id);if(old){release(old.root);stats.modelDisposals++;}assets.set(spec.id,model);stats.modelLoads++;delete stats.errors[spec.id];
   });
   for(const spec of wanted)if(assets.has(spec.id))assets.get(spec.id).spec=spec;
   return refresh();
  })().finally(()=>{if(pending?.token===token){pending=null;stats.loading=false;}});
  pending={token,key,promise};return promise;
 }
 function update({camera=null,quality=1}={}){
  if(disposed)return {animated:false,dirty:false,shadowDirty:false};const changed=dirty;dirty=false;
  if(!stats.active||!visible)return {animated:false,dirty:changed,shadowDirty:changed};
  const level=clamp(quality|0,0,3),nearDistance=[105,80,55,36][level],farDistance=[330,260,180,125][level],sets=new Map;let next='';
  for(const [id,model]of assets){const near=[],far=[];model.placements.forEach((p,i)=>{const d=camera?.isOrthographicCamera?Math.abs(camera.top-camera.bottom)/(2*Math.max(.01,camera.zoom)):camera?Math.max(0,p.position.distanceTo(camera.position)-model.size.length()):0;if(d<nearDistance)near.push(i);else if(d<farDistance)far.push(i);});sets.set(id,{near,far});next+=id+':'+near.join(',')+'|'+far.join(',')+';';}
  if(next===signature)return {animated:false,dirty:changed,shadowDirty:changed};signature=next;stats.visibleDrawCalls=stats.visibleTriangles=0;
  const matrix=new T.Matrix4;
  for(const b of batches){const indices=sets.get(b.model.spec.id)[b.lod];indices.forEach((i,j)=>b.mesh.setMatrixAt(j,matrix.multiplyMatrices(b.model.placements[i].matrix,b.part.matrix)));b.mesh.count=indices.length;b.mesh.visible=indices.length>0;b.mesh.instanceMatrix.needsUpdate=true;if(indices.length){b.mesh.computeBoundingBox();b.mesh.computeBoundingSphere();stats.visibleDrawCalls++;stats.visibleTriangles+=indices.length*b.part.triangles;}}
  return {animated:false,dirty:true,shadowDirty:true};
 }
 function setVisible(value){if(disposed)return;visible=!!value;group.visible=visible&&stats.active;notify();}
 function dispose(){if(disposed)return;disposed=true;serial++;clearLayout();for(const model of assets.values()){release(model.root);stats.modelDisposals++;}assets.clear();group.removeFromParent();site=null;obstacles=[];spans=[];manifest=[];stats.active=stats.loading=false;stats.assetState='disposed';}
 return {group,stats,loadAssets,refresh,update,setVisible,getColliders:()=>colliders,dispose};
}
