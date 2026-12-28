/* Optional supplied Sketchfab service vehicles. No geometry is created until
   a real glTF source is accepted. Static copies share its original resources;
   the layer owns and disposes those resources once, including late loads. */
import * as T from './vendor/three.min.js';
import {inspectPerimeterSite} from './base-perimeter.js?v=20261228-field-audio';

const AXES={'-z':0,'+z':Math.PI,'+x':Math.PI/2,'-x':-Math.PI/2},KINDS=['truck','jeep'];
const DEFAULTS={jeep:{length:4.2,min:3,max:5},truck:{length:7.2,min:2,max:3}};
const MAX_SOURCE_TRIANGLES=240000,MAX_SOURCE_MESHES=64,MAX_TOTAL_TRIANGLES=1200000;
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n)),finite=Number.isFinite;
const BUS_PARKING={falkenheim:[18,42],severograd:[-23.94,67.94],ravenswick:[26,34]};
const vector=value=>value?.isVector3?value.clone():new T.Vector3(...(Array.isArray(value)?value:[0,0,0]));
function asBox(value){return value?.isBox3?value:value?.box?.isBox3?value.box:value?.min&&value?.max?new T.Box3(vector(value.min),vector(value.max)):null;}
function hash(text){let n=2166136261;for(const c of text)n=Math.imul(n^c.charCodeAt(0),16777619);return n>>>0;}
function owned(root){const geometries=new Set,materials=new Set,textures=new Set,skeletons=new Set;root?.traverse(object=>{if(!object.isMesh)return;if(object.skeleton)skeletons.add(object.skeleton);geometries.add(object.geometry);for(const m of Array.isArray(object.material)?object.material:[object.material])if(m){materials.add(m);for(const t of Object.values(m))if(t?.isTexture)textures.add(t);}});return {geometries,materials,textures,skeletons};}
function release(root){if(!root?.isObject3D)return;const all=owned(root);root.removeFromParent();all.geometries.forEach(v=>v.dispose());all.materials.forEach(v=>v.dispose());all.textures.forEach(v=>v.dispose());all.skeletons.forEach(v=>v.dispose?.());}
function overlap(a,b,pad=0){return a.min.x<b.max.x+pad&&a.max.x>b.min.x-pad&&a.min.z<b.max.z+pad&&a.max.z>b.min.z-pad&&a.min.y<b.max.y&&a.max.y>b.min.y;}
function lineInBox(span,box,pad=.15){const a=vector(span.a),b=vector(span.b),radius=(+span.radius||.08)+pad;let lo=0,hi=1;const bottom=finite(span.bottom)?span.bottom:Math.min(a.y,b.y)-.1,top=finite(span.top)?span.top:Math.max(a.y,b.y)+3.5;if(box.max.y<=bottom||box.min.y>=top)return false;for(const k of ['x','z']){const d=b[k]-a[k],min=box.min[k]-radius,max=box.max[k]+radius;if(Math.abs(d)<1e-9){if(a[k]<min||a[k]>max)return false;}else{let p=(min-a[k])/d,q=(max-a[k])/d;if(p>q)[p,q]=[q,p];lo=Math.max(lo,p);hi=Math.min(hi,q);if(lo>hi)return false;}}return true;}

function prepare(root,kind,config){
 if(!root?.isObject3D)throw new TypeError('A loaded glTF scene is required');
 const axis=config.frontAxis||'-z';if(!(axis in AXES))throw new Error('Invalid vehicle forward axis');
 const wrapper=new T.Group;wrapper.rotation.y=AXES[axis];wrapper.add(root);wrapper.updateMatrixWorld(true);
 const box=new T.Box3().setFromObject(wrapper),size=box.getSize(new T.Vector3),center=box.getCenter(new T.Vector3);
 if(box.isEmpty()||!size.toArray().every(finite)||Math.min(...size.toArray())<.001)throw new Error('Vehicle source has no usable bounds');
 const length=clamp(+config.length||DEFAULTS[kind].length,kind==='jeep'?3:5,kind==='jeep'?6:11),scale=length/size.z,width=size.x*scale,height=size.y*scale;
 if(width<1.1||width>3.4||height<1.1||height>4.4)throw new Error('Vehicle scale or forward axis needs correction');
 wrapper.scale.setScalar(scale);wrapper.position.set(-center.x*scale,-box.min.y*scale,-center.z*scale);wrapper.updateMatrixWorld(true);
 const parts=[];let triangles=0;
 root.traverse(object=>{
  if(!object.isMesh||!object.geometry?.attributes.position)return;
  if(object.isSkinnedMesh||object.morphTargetInfluences?.some(v=>Math.abs(v)>1e-6))throw new Error('Service clutter requires a static glTF pose');
  const count=object.isInstancedMesh?object.count:1,transforms=[];
  for(let i=0;i<count;i++){const matrix=object.matrixWorld.clone();if(object.isInstancedMesh){const instance=new T.Matrix4;object.getMatrixAt(i,instance);matrix.multiply(instance);}transforms.push(matrix);}
  const per=(object.geometry.index?.count||object.geometry.attributes.position.count)/3;triangles+=per*count;
  parts.push({geometry:object.geometry,material:object.material,transforms,triangles:per});
 });
 if(!parts.length||parts.length>MAX_SOURCE_MESHES||triangles>MAX_SOURCE_TRIANGLES)throw new Error('Vehicle source exceeds the static scenery budget');
 return {kind,root,wrapper,parts,width,height,length,triangles,config,url:config.url,placements:[]};
}

export function createBaseClutter({scene,name='',base=null,sampleFloor=null,surfaceAt=null,getColliders=()=>[],getCollisionSpans=()=>[],onChange=()=>{},loadGLTF=null}={}){
 if(!scene?.add)throw new TypeError('Service clutter requires a scene');
 const group=new T.Group;group.name='base-service-vehicles';group.visible=false;scene.add(group);
 const stats={active:false,loading:false,assetState:'not-loaded',name,vehicles:0,jeeps:0,trucks:0,drawCalls:0,visibleDrawCalls:0,triangles:0,visibleTriangles:0,sourceTriangles:0,modelLoads:0,modelDisposals:0,placements:[],requested:{jeep:0,truck:0},supported:{jeep:0,truck:0},omitted:{jeep:0,truck:0},runwayClearance:12,approachClearance:40,errors:{},rejected:0};
 const assets=new Map,batches=[],colliders=[];let disposed=false,visible=true,dirty=true,request=0,pending=null,site=null,runway=new T.Box3,sourceBoxes=[],sourceSpans=[],lastSignature='';
 const loader=loadGLTF||((url)=>new T.GLTFLoader().loadAsync(url));
 const notify=()=>{dirty=true;onChange(stats);};
 function clearBatches(){for(const batch of batches){batch.mesh.removeFromParent();batch.mesh.dispose?.();}batches.length=0;colliders.length=0;stats.vehicles=stats.jeeps=stats.trucks=stats.drawCalls=stats.visibleDrawCalls=stats.triangles=stats.visibleTriangles=0;stats.placements=[];stats.supported={jeep:0,truck:0};lastSignature='';}
 function floorAt(x,z){const raw=sampleFloor?.(x,z)||site?.sourceAt(x,z);if(!raw||raw.layer!==10||raw.walkable===false)return null;let y=finite(raw.height)?raw.height:raw.y;if(!finite(y))return null;const relief=surfaceAt?.(x,z);if(relief&&finite(relief.height))y=Math.max(y,relief.height);return {y,layer:raw.layer};}
 function protectedArea(box){
  // Preserve the walking/shuttle forecourt, its approach and authored exhibit.
  for(const [x,z]of [[10,34],BUS_PARKING[name]||[10,34]]){const nearX=clamp(x,box.min.x,box.max.x),nearZ=clamp(z,box.min.z,box.max.z);if(Math.hypot(nearX-x,nearZ-z)<12)return true;}
  if(box.min.x<18&&box.max.x>2&&box.min.z<20&&box.max.z>-28)return true;
  const parking=base?.meta?.b;if(parking&&box.min.x<parking[1]&&box.max.x>parking[0]&&box.min.z<parking[3]+4&&box.max.z>parking[2]-4)return true;
  if(!runway.isEmpty()&&overlap(box,runway))return true;
  for(const {id,box:b}of site?.buildings||[]){
   if(overlap(box,b,3))return true;
   const x=(b.min.x+b.max.x)/2,z=(b.min.z+b.max.z)/2,hangar=/^(hangar|hall|works)/.test(id),x0=hangar?b.min.x-1:x-3,x1=hangar?b.max.x+1:x+3,z0=hangar?b.min.z-1:z-3,z1=hangar?b.max.z+1:z+3;
   if(box.min.x<x1&&box.max.x>x0&&box.min.z<b.max.z+18&&box.max.z>b.min.z-18)return true;
   if(box.min.z<z1&&box.max.z>z0&&box.min.x<b.max.x+18&&box.max.x>b.min.x-18)return true;
  }
  return false;
 }
 function poseAt(model,x,z,yaw){
  const centre=floorAt(x,z);if(!centre)return null;const c=Math.cos(yaw),s=Math.sin(yaw),halfW=model.width/2+.18,halfL=model.length/2+.2,points=[];
  // A broad pavement patch distinguishes parking aprons from narrow roads.
  const apronW=halfW+3,apronL=halfL+2.5;for(const [dx,dz]of [[apronW,0],[-apronW,0],[0,apronL],[0,-apronL],[apronW,apronL],[-apronW,apronL],[apronW,-apronL],[-apronW,-apronL]])if(!floorAt(x+c*dx+s*dz,z-s*dx+c*dz))return null;
  for(const rz of [-halfL,-halfL*.5,0,halfL*.5,halfL])for(const rx of [-halfW,0,halfW]){const q=floorAt(x+c*rx+s*rz,z-s*rx+c*rz);if(!q)return null;points.push([rx,rz,q.y]);}
  const sx=(points.filter(p=>p[0]>0).reduce((a,p)=>a+p[2],0)-points.filter(p=>p[0]<0).reduce((a,p)=>a+p[2],0))/(10*halfW),sz=(points.filter(p=>p[1]===halfL).reduce((a,p)=>a+p[2],0)-points.filter(p=>p[1]===-halfL).reduce((a,p)=>a+p[2],0))/(6*halfL);
  if(Math.hypot(sx,sz)>.10||points.some(p=>Math.abs(p[2]-(centre.y+sx*p[0]+sz*p[1]))>.12))return null;
  const pitch=-Math.atan(sz),roll=Math.atan(sx),w=halfW+model.height*Math.abs(Math.sin(roll)),l=halfL+model.height*Math.abs(Math.sin(pitch)),ex=Math.abs(c)*w+Math.abs(s)*l,ez=Math.abs(s)*w+Math.abs(c)*l,low=Math.min(...points.map(p=>p[2])),high=Math.max(...points.map(p=>p[2])),box=new T.Box3(new T.Vector3(x-ex,low,z-ez),new T.Vector3(x+ex,high+model.height,z+ez));
  if(protectedArea(box)||sourceBoxes.some(b=>overlap(box,b,1.1))||colliders.some(b=>overlap(box,b,2))||sourceSpans.some(span=>lineInBox(span,box,.9)))return null;
  const transform=new T.Group;transform.position.set(x,centre.y,z);transform.rotation.set(pitch,yaw,roll,'YXZ');transform.updateMatrix();const position=transform.position.clone(),matrix=transform.matrix.clone();
  return {position,yaw,pitch,roll,box,matrix};
 }
 function candidates(model){
  const places=[],seen=new Set,buildings=(site?.buildings||[]).filter(({box:b})=>Math.abs((b.min.x+b.max.x)/2)<350&&(b.min.z+b.max.z)/2>-700&&(b.min.z+b.max.z)/2<250),add=(x,z,score)=>{const key=Math.round(x*10)+':'+Math.round(z*10);if(seen.has(key))return;seen.add(key);if(!floorAt(x,z))return;places.push({x,z,score});};
  for(const {id,box:b}of buildings){const rank=/^(works|shop|shed|plant|block|ops)/.test(id)?0:/^(hangar|hall)/.test(id)?10:20;for(const distance of [8,14,21,28])for(const sx of [-1,1])for(const sz of [-1,1]){const x=(sx<0?b.min.x:b.max.x)+sx*(model.width*.5+distance),z=(sz<0?b.min.z:b.max.z)+sz*(model.length*.5+distance);add(x,z,rank+distance*.35+Math.hypot(x,z)*.025);}}
  for(let z=-650;z<=180;z+=10)for(let x=-240;x<=240;x+=8){let nearest=Infinity;for(const {box:b}of buildings)nearest=Math.min(nearest,Math.hypot(Math.max(b.min.x-x,0,x-b.max.x),Math.max(b.min.z-z,0,z-b.max.z)));if(nearest>=7&&nearest<50)add(x,z,35+nearest*.2+Math.hypot(x,z)*.035);}
  return places.sort((a,b)=>a.score-b.score||a.z-b.z||a.x-b.x);
 }
 function refresh(){
  if(disposed)return false;clearBatches();if(!assets.size||!base||base.B?.x){stats.active=false;group.visible=false;notify();return false;}
  site=inspectPerimeterSite(base,{surfaceAt});runway.makeEmpty();const point=new T.Vector3;for(const object of base.floors||[]){const P=object.geometry?.attributes.position,C=object.geometry?.attributes.tin;if(!P||!C)continue;for(let i=0;i<P.count;i++)if(Math.round(C.getW(i)*255)===9){point.fromBufferAttribute(P,i).applyMatrix4(object.matrixWorld);runway.expandByPoint(point);}}if(!runway.isEmpty()){const alongZ=runway.max.z-runway.min.z>=runway.max.x-runway.min.x,ex=alongZ?12:40,ez=alongZ?40:12;runway.min.x-=ex;runway.max.x+=ex;runway.min.z-=ez;runway.max.z+=ez;runway.min.y=-1000;runway.max.y=1000;}sourceBoxes=(getColliders?.()||[]).map(asBox).filter(b=>b&&!b.isEmpty()&&!String(b.userData?.id||'').startsWith('base-clutter-')).map(b=>b.clone());sourceSpans=getCollisionSpans?.()||[];stats.rejected=0;stats.sourceTriangles=0;stats.requested={jeep:0,truck:0};stats.supported={jeep:0,truck:0};stats.omitted={jeep:0,truck:0};let triangleBudget=MAX_TOTAL_TRIANGLES;
  for(const kind of KINDS){const model=assets.get(kind);if(!model)continue;model.placements=[];stats.sourceTriangles+=model.triangles;const options=DEFAULTS[kind],desired=Math.min(options.max,options.min+hash(name+kind)%(options.max-options.min+1),Math.floor(triangleBudget/Math.max(1,model.triangles))),choices=candidates(model);stats.requested[kind]=desired;
   for(const p of choices){if(model.placements.length>=desired)break;for(const yaw of [0,Math.PI/2,Math.PI,-Math.PI/2]){const pose=poseAt(model,p.x,p.z,yaw);if(!pose){stats.rejected++;continue;}const index=model.placements.length;pose.box.userData={id:`base-clutter-${kind}-${index}`,kind:'vehicle'};colliders.push(pose.box);model.placements.push(pose);stats.placements.push({kind,index,position:pose.position.toArray(),yaw,width:model.width,length:model.length,height:model.height});break;}}
   const count=model.placements.length;stats.supported[kind]=count;stats.omitted[kind]=desired-count;stats[kind==='jeep'?'jeeps':'trucks']=count;stats.vehicles+=count;stats.triangles+=count*model.triangles;triangleBudget-=count*model.triangles;if(!count)continue;
   for(const part of model.parts)for(const cast of [true,false]){const mesh=new T.InstancedMesh(part.geometry,part.material,count*part.transforms.length);mesh.name=`service-${kind}-${cast?'near':'far'}`;mesh.castShadow=cast;mesh.receiveShadow=true;mesh.frustumCulled=true;mesh.count=0;mesh.visible=false;mesh.userData.baseClutter=true;group.add(mesh);batches.push({mesh,model,part,cast});}
  }
  stats.drawCalls=batches.length;stats.active=stats.vehicles>0;stats.assetState=stats.active?'ready':'no-clear-parking';group.visible=visible&&stats.active;lastSignature='';update({quality:1});notify();return stats.active;
 }
 function loadAssets(config={}){
  if(disposed)return Promise.resolve(false);const specs=KINDS.filter(kind=>config[kind]?.url).map(kind=>[kind,{...config[kind]}]);if(!specs.length)return Promise.resolve(false);
  const key=JSON.stringify(specs);if(pending?.key===key)return pending.promise;if(specs.every(([kind,spec])=>assets.get(kind)?.url===spec.url))return Promise.resolve(stats.active);
  const id=++request;stats.loading=true;stats.assetState='loading';notify();const promise=(async()=>{
   const settled=await Promise.allSettled(specs.map(async([kind,spec])=>({kind,spec,result:await loader(spec.url)})));
   if(disposed||id!==request){for(const item of settled)if(item.status==='fulfilled')release(item.value.result?.scene||item.value.result);return false;}
   let accepted=false;for(let i=0;i<settled.length;i++){const item=settled[i],kind=specs[i][0];if(item.status==='rejected'){stats.errors[kind]=item.reason?.message||String(item.reason);continue;}const {spec,result}=item.value,root=result?.scene||result;let model;try{model=prepare(root,kind,spec);}catch(error){release(root);stats.errors[kind]=error.message;continue;}const old=assets.get(kind);if(old){release(old.root);stats.modelDisposals++;}assets.set(kind,model);stats.modelLoads++;delete stats.errors[kind];accepted=true;}
   const ready=accepted?refresh():stats.active;if(!accepted){stats.assetState=stats.active?'ready':'failed';notify();}return ready;
  })().finally(()=>{if(pending?.id===id){pending=null;stats.loading=false;}});pending={key,id,promise};return promise;
 }
 function update({camera=null,quality=1}={}){
  if(disposed)return {animated:false,dirty:false,shadowDirty:false};const changed=dirty;dirty=false;if(!stats.active||!visible)return {animated:false,dirty:changed,shadowDirty:changed};
  const level=clamp(quality|0,0,3),distance=[520,380,250,160][level],shadow=[180,130,85,55][level],sets=new Map;let signature='';
  for(const kind of KINDS){const model=assets.get(kind);if(!model)continue;const near=[],far=[];model.placements.forEach((pose,i)=>{const d=camera?.isOrthographicCamera?Math.abs(camera.top-camera.bottom)/(2*Math.max(.01,camera.zoom)):camera?Math.max(0,pose.position.distanceTo(camera.position)-model.length):0;if(d<shadow)near.push(i);else if(d<distance)far.push(i);});sets.set(kind,{near,far});signature+=kind+':'+near.join(',')+'|'+far.join(',')+';';}
  if(signature===lastSignature)return {animated:false,dirty:changed,shadowDirty:changed};lastSignature=signature;stats.visibleDrawCalls=stats.visibleTriangles=0;
  const matrix=new T.Matrix4;for(const batch of batches){const ids=sets.get(batch.model.kind)[batch.cast?'near':'far'];let count=0;for(const i of ids)for(const transform of batch.part.transforms)batch.mesh.setMatrixAt(count++,matrix.multiplyMatrices(batch.model.placements[i].matrix,transform));batch.mesh.count=count;batch.mesh.visible=count>0;batch.mesh.instanceMatrix.needsUpdate=true;if(count){batch.mesh.computeBoundingBox();batch.mesh.computeBoundingSphere();stats.visibleDrawCalls++;stats.visibleTriangles+=count*batch.part.triangles;}}
  return {animated:false,dirty:true,shadowDirty:true};
 }
 function setVisible(on){if(disposed)return;visible=!!on;group.visible=visible&&stats.active;notify();}
 function dispose(){if(disposed)return;disposed=true;request++;clearBatches();for(const model of assets.values()){release(model.root);stats.modelDisposals++;}assets.clear();group.removeFromParent();site=null;sourceBoxes=[];sourceSpans=[];stats.active=stats.loading=false;stats.assetState='disposed';}
 return {group,stats,loadAssets,refresh,update,setVisible,getColliders:()=>colliders,dispose};
}
