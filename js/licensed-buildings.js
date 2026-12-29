import * as T from './vendor/three.min.js';

/* CC0 aircraft hangar by tevy.dev, source and conversion notes alongside the
   assets. Only selected secondary hangars are replaced. The original layout,
   frontage direction, parked-vehicle area and foreground cutaway stay intact.
   Source geometry is baked by material, then instanced; its 64 primitive draws
   become at most 16 shared draws per visible LOD, regardless of building count. */
const PATH='assets/vendor/tevy-hangar/',NO_PICK=()=>{},ZERO=new T.Matrix4().makeScale(0,0,0);
let libraryPromise=null,libraryRefs=0;
const boundsOf=(geometry,scale)=>{if(!geometry.boundingBox)geometry.computeBoundingBox();return geometry.boundingBox.clone().applyMatrix4(new T.Matrix4().makeScale(scale,scale,scale));};
const distance2dToBox=box=>Math.hypot(Math.max(box.min.x,0,-box.max.x),Math.max(box.min.z,0,-box.max.z));
function clipFloor(vertices,limit=24.05){
  let output=[];
  for(let i=0;i<vertices.length;i++){
    const a=vertices[i],b=vertices[(i+1)%vertices.length],insideA=a.p[2]<=limit,insideB=b.p[2]<=limit;
    if(insideA)output.push(a);
    if(insideA!==insideB){const t=(limit-a.p[2])/(b.p[2]-a.p[2]),lerp=(a,b)=>a.map((v,i)=>v+(b[i]-v)*t);output.push({p:lerp(a.p,b.p),n:lerp(a.n,b.n),uv:lerp(a.uv,b.uv),color:lerp(a.color,b.color)});}
  }return output;
}
export function prepareLicensedTemplate(scene){
  scene.updateMatrixWorld(true);const groups=new Map(),sourceGeometries=new Set(),bounds=new T.Box3();let originalTriangles=0;
  scene.traverse(mesh=>{
    if(!mesh.isMesh)return;sourceGeometries.add(mesh.geometry);const g=mesh.geometry,p=g.attributes.position,n=g.attributes.normal,uv=g.attributes.uv,color=g.attributes.color,ix=g.index;
    if(!p||!n||Array.isArray(mesh.material))return;
    const material=mesh.material;let output=groups.get(material);if(!output){output={p:[],n:[],uv:[],color:[],colorSize:4,material};groups.set(material,output);}
    const normalMatrix=mesh.normalMatrix.clone().getNormalMatrix(mesh.matrixWorld),isFloor=material.name==='hangar_floor'||/floor_markings/.test(mesh.name),count=ix?.count||p.count;originalTriangles+=count/3;
    for(let k=0;k<count;k+=3){
      const vertices=[];for(let j=0;j<3;j++){const i=ix?ix.getX(k+j):k+j;vertices.push({p:new T.Vector3().fromBufferAttribute(p,i).applyMatrix4(mesh.matrixWorld).toArray(),n:new T.Vector3().fromBufferAttribute(n,i).applyMatrix3(normalMatrix).normalize().toArray(),uv:uv?[uv.getX(i),uv.getY(i)]:[0,0],color:Array.from({length:output.colorSize},(_,c)=>color&&c<color.itemSize?color.getComponent(i,c):1)});}
      const polygon=isFloor?clipFloor(vertices):vertices;
      for(let i=1;i+1<polygon.length;i++)for(const v of[polygon[0],polygon[i],polygon[i+1]]){output.p.push(...v.p);output.n.push(...v.n);output.uv.push(...v.uv);output.color.push(...v.color);bounds.expandByPoint(new T.Vector3(...v.p));}
    }
  });
  const parts=[];
  for(const data of groups.values()){
    if(!data.p.length)continue;const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(data.p,3));geometry.setAttribute('normal',new T.Float32BufferAttribute(data.n,3));geometry.setAttribute('uv',new T.Float32BufferAttribute(data.uv,2));geometry.setAttribute('color',new T.Float32BufferAttribute(data.color,data.colorSize));geometry.computeBoundingBox();geometry.computeBoundingSphere();parts.push({geometry,material:data.material});
  }
  for(const geometry of sourceGeometries)geometry.dispose();
  return {parts,bounds,originalTriangles,triangles:parts.reduce((n,p)=>n+p.geometry.attributes.position.count/3,0)};
}
function disposeTemplates(templates){
  const textures=new Set(),materials=new Set();
  for(const template of templates)for(const part of template.parts){part.geometry.dispose();materials.add(part.material);for(const value of Object.values(part.material))if(value?.isTexture)textures.add(value);}
  for(const texture of textures)texture.dispose();for(const material of materials)material.dispose();
}
async function acquireLibrary(loadAsset){
  libraryRefs++;
  if(!libraryPromise)libraryPromise=(async()=>{
    const loaded=await Promise.allSettled([0,1,2].map(async lod=>{
      const gltf=await (loadAsset?loadAsset(lod):new T.GLTFLoader().loadAsync(new URL(PATH+'lod'+lod+'.glb',document.baseURI).href));return prepareLicensedTemplate(gltf.scene);
    }));
    const templates=loaded.filter(result=>result.status==='fulfilled').map(result=>result.value),failed=loaded.find(result=>result.status==='rejected');
    if(failed){disposeTemplates(templates);throw failed.reason;}return templates;
  })();
  try{return await libraryPromise;}catch(error){libraryRefs--;if(!libraryRefs)libraryPromise=null;throw error;}
}
async function releaseLibrary(){
  libraryRefs=Math.max(0,libraryRefs-1);if(libraryRefs||!libraryPromise)return;const promise=libraryPromise;libraryPromise=null;
  try{disposeTemplates(await promise);}catch{}
}
function placementCandidates(base){
  const result=[],worldInverse=base.g.matrixWorld.clone().invert();
  for(const source of base.solids){
    const id=source.userData.baseAssetId||source.userData.basePart||'',scale=source.userData.baseScale;if(!/^hangar[c]?$/i.test(id)||!scale||!source.isInstancedMesh)continue;
    const localBox=boundsOf(source.geometry,scale),size=localBox.getSize(new T.Vector3());if(size.x<20||size.z<15||size.y<5)continue;
    source.updateWorldMatrix(true,false);const sourceMatrix=new T.Matrix4().multiplyMatrices(worldInverse,source.matrixWorld);
    for(let index=0;index<source.count;index++){
      const original=new T.Matrix4();source.getMatrixAt(index,original);const placement=sourceMatrix.clone().multiply(original).multiply(new T.Matrix4().makeScale(1/scale,1/scale,1/scale)),worldBox=localBox.clone().applyMatrix4(placement),distance=distance2dToBox(worldBox);
      if(distance<55||distance>230)continue;
      result.push({source,index,id,original,placement,localBox,worldBox,distance});
    }
  }
  result.sort((a,b)=>a.distance-b.distance);return result.slice(0,2);
}
function materialFor(source,base){
  const m=source.clone(),nation=base.B?.f||'',tints={veyra:'#b8bdb8',darsen:'#aab6bf',vostral:'#a9b1b9',seiran:'#c6cccb','vulture-aviation':'#a4aaa5',ostavia:'#a6ada3',karska:'#c2c7c4',rensia:'#b2bbb4',valenne:'#c1c2bc',avelorn:'#b4bfc0'};
  if(/wall_cladding|door_cladding|roof_cladding/.test(m.name))m.color.multiply(new T.Color(tints[nation]||'#bec3bd'));
  // Retain original transparent windows and floor overlays. Opaque shell panels
  // and structure must remain visible from within the hangar, at every LOD.
  if(!m.transparent&&!/floor|marking/i.test(m.name||'')){m.side=T.DoubleSide;m.shadowSide=T.DoubleSide;}
  if(m.emissiveIntensity)m.emissiveIntensity=Math.min(m.emissiveIntensity,.65);
  const cut=base.solids.find(o=>o.material?.uniforms?.cut)?.material.uniforms.cut;
  if(cut){m.onBeforeCompile=shader=>{
    shader.uniforms.hoaBuildingCut=cut;shader.vertexShader='varying vec3 vHoaBuildingPosition;\n'+shader.vertexShader;
    shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
vec4 hoaBuilding=vec4(transformed,1.);
#ifdef USE_INSTANCING
hoaBuilding=instanceMatrix*hoaBuilding;
#endif
vHoaBuildingPosition=(modelMatrix*hoaBuilding).xyz;`);
    shader.fragmentShader='uniform vec4 hoaBuildingCut;varying vec3 vHoaBuildingPosition;\n'+shader.fragmentShader;
    shader.fragmentShader=shader.fragmentShader.replace('#include <clipping_planes_fragment>',`#include <clipping_planes_fragment>
if(vHoaBuildingPosition.y>hoaBuildingCut.x||dot(vHoaBuildingPosition.xz,hoaBuildingCut.yz)>hoaBuildingCut.w)discard;`);
  };m.customProgramCacheKey=()=> 'hoa-licensed-building-cut-v1';}
  return m;
}
export async function mountLicensedBuildings({base,quality=0,loadAsset=null}={}){
  const group=new T.Group();group.name='licensed-secondary-hangars';group.userData.licensedBuilding=true;
  const stats={status:'unused',source:'tevy.dev aircraft-hangar v2, CC0',replacements:0,drawCalls:0,triangles:0,lodCounts:[0,0,0],templates:[],placements:[],errors:[]};
  const empty={group,stats,update(){},dispose(){}};
  if(!base?.g||!base.solids)return empty;base.g.updateMatrixWorld(true);const candidates=placementCandidates(base);
  if(!candidates.length){stats.status='no-suitable-secondary-hangar';return empty;}
  if(!loadAsset&&typeof document==='undefined'){stats.status='offline-no-asset-load';return empty;}
  let library;try{library=await acquireLibrary(loadAsset);}catch(error){stats.status='asset-load-failed';stats.errors.push(error.message);return empty;}
  const baseline=library[0].bounds,sourceSize=baseline.getSize(new T.Vector3()),nativeCenter=baseline.getCenter(new T.Vector3()),levels=[],materials=new Set();
  for(let level=0;level<library.length;level++){
    const template=library[level],g=new T.Group();g.name='hangar-lod-'+level;group.add(g);const meshes=[];
    for(const part of template.parts){const material=materialFor(part.material,base),mesh=new T.InstancedMesh(part.geometry,material,candidates.length);mesh.count=0;mesh.raycast=NO_PICK;mesh.castShadow=mesh.receiveShadow=true;mesh.frustumCulled=true;mesh.name='licensed-'+part.material.name;mesh.userData.licensedBuilding=true;g.add(mesh);meshes.push(mesh);materials.add(material);}
    levels.push({g,meshes,template});stats.templates.push({lod:level,triangles:template.triangles,drawCalls:meshes.length});
  }
  for(const entry of candidates){
    const target=entry.localBox,size=target.getSize(new T.Vector3()),center=target.getCenter(new T.Vector3()),sx=size.x/sourceSize.x,sy=target.max.y/baseline.max.y,sz=(0-target.min.z)/(22.85-baseline.min.z);
    // z=22.85 is the source door plane; z=0 is the existing hangar frontage.
    // Removing the supplied outside apron keeps the parking surface unaltered.
    const fit=new T.Matrix4().makeTranslation(center.x-nativeCenter.x*sx,0,-22.85*sz).multiply(new T.Matrix4().makeScale(sx,sy,sz));entry.matrix=entry.placement.clone().multiply(fit);entry.center=baseline.getCenter(new T.Vector3()).applyMatrix4(entry.matrix);entry.radius=entry.worldBox.getSize(new T.Vector3()).length()*.5;
    const fittedBounds=baseline.clone().applyMatrix4(fit);if(fittedBounds.min.x<target.min.x-.02||fittedBounds.max.x>target.max.x+.02||fittedBounds.min.z<target.min.z-.02||fittedBounds.max.z>target.max.z+.02){entry.rejected=true;stats.errors.push('Kept '+entry.id+': replacement exceeded original footprint');continue;}
    entry.source.userData.hoaOriginalMatrices||=new Map();entry.source.userData.hoaOriginalMatrices.set(entry.index,entry.original.clone());entry.source.userData.hoaReplacedInstances||=new Set();entry.source.userData.hoaReplacedInstances.add(entry.index);entry.source.setMatrixAt(entry.index,ZERO);entry.source.instanceMatrix.needsUpdate=true;entry.hidden=true;base.fixtureLights?.setInstanceVisible(entry.source,entry.index,false);
    stats.replacements++;stats.placements.push({asset:entry.id,index:entry.index,bounds:[entry.worldBox.min.toArray(),entry.worldBox.max.toArray()],scale:[sx,sy,sz],frontagePreserved:true});
  }
  base.g.add(group);stats.status=stats.replacements?'loaded':'no-fitting-replacement';let disposed=false,lastPosition=new T.Vector3(Infinity,Infinity,Infinity),lastQuality=-1;const position=new T.Vector3(),inverse=new T.Matrix4();
  const update=({camera,quality:q=quality,wire=false}={})=>{
    if(disposed)return;for(const material of materials)material.wireframe=!!wire;const tier=Math.max(0,Math.min(3,Math.round(q||0)));
    if(camera){group.updateWorldMatrix(true,false);inverse.copy(group.matrixWorld).invert();camera.getWorldPosition(position).applyMatrix4(inverse);}else position.set(0,3,10);
    if(tier===lastQuality&&position.distanceToSquared(lastPosition)<4)return;lastQuality=tier;lastPosition.copy(position);stats.lodCounts=[0,0,0];stats.triangles=0;stats.drawCalls=0;
    for(const level of levels)for(const mesh of level.meshes)mesh.count=0;
    for(const entry of candidates){
      if(entry.rejected)continue;const distance=Math.max(0,position.distanceTo(entry.center)-entry.radius);let lod=tier>=2?2:tier===1?(distance<85?1:2):distance<75?0:distance<155?1:2;
      const useOriginal=distance>340||tier===3&&distance>190;
      if(useOriginal){if(entry.hidden){entry.source.setMatrixAt(entry.index,entry.original);entry.source.instanceMatrix.needsUpdate=true;entry.source.userData.hoaReplacedInstances.delete(entry.index);entry.hidden=false;base.fixtureLights?.setInstanceVisible(entry.source,entry.index,true);}continue;}
      if(!entry.hidden){entry.source.setMatrixAt(entry.index,ZERO);entry.source.instanceMatrix.needsUpdate=true;entry.source.userData.hoaReplacedInstances.add(entry.index);entry.hidden=true;base.fixtureLights?.setInstanceVisible(entry.source,entry.index,false);}
      const level=levels[lod],index=stats.lodCounts[lod]++;for(const mesh of level.meshes){mesh.setMatrixAt(index,entry.matrix);mesh.count=index+1;}stats.triangles+=level.template.triangles;
    }
    for(const level of levels){const count=level.meshes[0]?.count||0;level.g.visible=count>0;if(count)stats.drawCalls+=level.meshes.length;for(const mesh of level.meshes){mesh.instanceMatrix.needsUpdate=true;if(mesh.count)mesh.computeBoundingSphere();}}
  };
  update({quality});
  return {group,stats,update,dispose(){if(disposed)return;disposed=true;for(const entry of candidates){if(entry.hidden){entry.source.setMatrixAt(entry.index,entry.original);entry.source.instanceMatrix.needsUpdate=true;entry.source.userData.hoaReplacedInstances?.delete(entry.index);base.fixtureLights?.setInstanceVisible(entry.source,entry.index,true);}entry.source.userData.hoaOriginalMatrices?.delete(entry.index);}for(const level of levels)for(const mesh of level.meshes)mesh.dispose?.();for(const material of materials)material.dispose();group.removeFromParent();group.clear();releaseLibrary();}};
}
