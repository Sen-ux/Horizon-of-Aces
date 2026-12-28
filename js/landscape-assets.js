/* Supplied woodland/meadow/forest-floor assets. Source models stay immutable;
   only bounded instance transforms and small terrain-conforming patches are
   built on a location change. Wind is a shared GPU deformation in colour/depth. */
import * as T from './vendor/three.min.js';
import {createBaseSurfaceSampler} from './terrain.js?v=20261228-grass';
import {WIND_FIELD_GLSL,createWindUniforms,copyWindUniforms} from './wind-field.js?v=20261228-grass';
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),hash=(x,z)=>{const n=Math.sin(x*127.1+z*311.7)*43758.5453123;return n-Math.floor(n);},UP=new T.Vector3(0,1,0);
const ROOT='assets/vendor/',FLOWER_BASES=new Set(['fort-halden','fort-halden-mobilised','falkenheim','montclair','brunnthal','ravenswick','vultureni']);
const FILES={trees:'hoa-woodland/trees.glb',winterTrees:'hoa-field-foliage/winter-trees.glb',bush:'hoa-field-foliage/tall-bush.glb',daisy:'hoa-meadow/meadow-daisy-cluster.glb',daffodil:'hoa-meadow/meadow-daffodil-yellow.glb',...Object.fromEntries(['06','11','12','16','17'].map(n=>['stick'+n,'hoa-forest-floor/sticks/stick-'+n+'.glb']))};
const WINTER_VARIANTS=['WinterFrostBirch','WinterBareBirch','WinterSlenderTree'];
export const LANDSCAPE_WIND=`
${WIND_FIELD_GLSL}
uniform float hoaAssetSpan,hoaAssetCompliance,hoaAssetFrequency,hoaAssetDamping,hoaAssetMaxBend;
#ifdef HOA_WIND_WEIGHTS
attribute vec3 _wind;
#endif
mat4 hoaAssetTransform(){
 mat4 hm=modelMatrix;
 #ifdef USE_INSTANCING
 hm=modelMatrix*instanceMatrix;
 #endif
 return hm;
}
float hoaAssetWeightAt(vec3 p){
 float w=clamp(p.y/max(.01,hoaAssetSpan),0.,1.);
 #ifdef HOA_WIND_WEIGHTS
 w=clamp(_wind.x,0.,1.);
 #endif
 return w;
}
vec3 hoaAssetTipLocal(){
 mat4 hm=hoaAssetTransform();vec3 root=hm[3].xyz;
 float height=length(hm[1].xyz)*hoaAssetSpan,flex=1.;
 #ifdef HOA_WIND_WEIGHTS
 flex=mix(.75,1.25,clamp(_wind.z,0.,1.));
 #endif
 // The shared advected field is the sole forcing. Source weights describe
 // anchoring/compliance; trees and flowers filter it with different springs.
 vec2 velocity=hoaWindResponseAt(root.xz,height,hoaAssetFrequency,hoaAssetDamping);
 vec2 drag=velocity*length(velocity)*hoaAssetCompliance*flex;
 drag/=1.+length(drag)/max(.01,hoaAssetMaxBend);
 vec3 offset=vec3(drag.x,-min(.18,dot(drag,drag)*.38),drag.y)*height;
 return vec3(dot(offset,hm[0].xyz)/max(1e-8,dot(hm[0].xyz,hm[0].xyz)),dot(offset,hm[1].xyz)/max(1e-8,dot(hm[1].xyz,hm[1].xyz)),dot(offset,hm[2].xyz)/max(1e-8,dot(hm[2].xyz,hm[2].xyz)));
}
vec3 hoaBendAsset(vec3 p){
 float w=hoaAssetWeightAt(p);return p+hoaAssetTipLocal()*w*w;
}
vec3 hoaAssetNormal(vec3 p,vec3 n){
 // Inverse transpose of the local height-bend Jacobian. It keeps lighting
 // aligned with the bent stem/card instead of using the undeformed normal.
 vec3 gradient=hoaAssetTipLocal()*(2.*hoaAssetWeightAt(p)/max(.01,hoaAssetSpan));
 return normalize(n-vec3(0.,dot(n,gradient)/max(.25,1.+gradient.y),0.));
}
vec3 hoaAssetTangent(vec3 p,vec3 tangent){
 vec3 gradient=hoaAssetTipLocal()*(2.*hoaAssetWeightAt(p)/max(.01,hoaAssetSpan));
 return normalize(tangent+gradient*tangent.y);
}`;
export const LANDSCAPE_FOG=`
uniform sampler2D hoaAssetSky;uniform float hoaAssetFog,hoaAssetHasSky,hoaAssetNight;varying vec3 hoaAssetWorld;
vec3 hoaFogRadiance(vec3 c){c=clamp(pow(c,vec3(2.2)),0.,.93);return (-(.59*c-.03)+sqrt(max((.59*c-.03)*(.59*c-.03)+4.*.14*c*(2.51-2.43*c),0.)))/(2.*(2.51-2.43*c))*.62;}
vec3 hoaAssetHaze(vec3 c){if(hoaAssetHasSky<.5)return c;vec3 v=hoaAssetWorld-cameraPosition;float d=length(v);vec3 h=normalize(vec3(v.x,max(.1,d*.018),v.z));vec2 uv=vec2(atan(h.x,-h.z)/6.2831853+.5,asin(clamp(h.y,-1.,1.))/3.14159265+.5);vec3 fog=hoaFogRadiance(textureLod(hoaAssetSky,uv,3.).rgb)*mix(vec3(1.),vec3(.025,.045,.085),hoaAssetNight);return mix(c,fog,1.-exp(-pow(d*hoaAssetFog,1.25)));}
`;

export function createLandscapeAssets({scene,baseUniforms={},onChange=()=>{},loadGLTF,loadTexture}={}){
 const group=new T.Group;group.name='supplied-landscape-assets';scene.add(group);const treeGroup=new T.Group,bushGroup=new T.Group,flowerGroup=new T.Group,stickGroup=new T.Group,patchGroup=new T.Group;treeGroup.name='supplied-woodland-trees';bushGroup.name='supplied-verge-bushes';flowerGroup.name='sparse-meadow-flowers';stickGroup.name='forest-stick-clutter';patchGroup.name='conforming-forest-floor';group.add(treeGroup,bushGroup,flowerGroup,stickGroup,patchGroup);
 const field=createWindUniforms(),U={...field,time:field.hoaWindTime,wind:{value:new T.Vector2},sky:baseUniforms.sky||{value:null},fog:baseUniforms.fogk||{value:.0015},night:baseUniforms.night||{value:0},hasSky:{value:0}};
 const assets=new Map,variants=new Map,pending=new Map,instanceMeshes=[],ownedMaterials=new Set,patchGeometries=new Set,materialCache=new Map;
 let base=null,terrain=null,living=null,name='',active=false,visible=true,disposed=false,requested=false,dirty=true,floorTextures=null,floorPending=null,rebuildQueued=false,loadingBatches=0,rebuildPending=false,layoutVersion=0;
 const stats={active:false,trees:0,bushes:0,flowers:0,sticks:0,patches:0,patchTriangles:0,draws:0,triangles:0,visibleDraws:0,visibleTriangles:0,quality:0,windBufferUploads:0,textureTier:1024,assetStates:{},placements:[],patchCells:[],errors:[],layoutVersion:0};
 const matrix=new T.Matrix4,position=new T.Vector3,rotation=new T.Quaternion,tilt=new T.Quaternion,scale=new T.Vector3;
 const url=p=>new URL(ROOT+p,typeof document!=='undefined'?document.baseURI:import.meta.url).href;
 const gltf=loadGLTF||((u)=>new T.GLTFLoader().loadAsync(u)),texture=loadTexture||((u)=>new T.TextureLoader().loadAsync(u));
 function resourceSets(roots){const geometry=new Set,materials=new Set,textures=new Set;for(const root of roots)root?.traverse(o=>{if(!o.isMesh)return;geometry.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material]){materials.add(m);for(const v of Object.values(m))if(v?.isTexture)textures.add(v);}});return {geometry,materials,textures};}
 function freeSource(root){const r=resourceSets([root]);r.geometry.forEach(g=>g.dispose());r.materials.forEach(m=>m.dispose());r.textures.forEach(t=>t.dispose());}
 function clearLayout(){living?.setTreeReplacement?.(false);for(const o of instanceMeshes)o.dispose?.();instanceMeshes.length=0;for(const g of patchGeometries)g.dispose();patchGeometries.clear();for(const m of ownedMaterials)m.dispose();ownedMaterials.clear();materialCache.clear();treeGroup.clear();bushGroup.clear();flowerGroup.clear();stickGroup.clear();patchGroup.clear();for(const k of ['trees','bushes','flowers','sticks','patches','patchTriangles','draws','triangles','visibleDraws','visibleTriangles'])stats[k]=0;stats.placements=[];stats.patchCells=[];}
 function extract(root,label){root.updateWorldMatrix(true,true);const inverse=root.matrixWorld.clone().invert(),parts=[],bounds=new T.Box3;
  root.traverse(o=>{if(!o.isMesh||!o.geometry.attributes.position)return;if(Array.isArray(o.material))throw Error('Grouped material unsupported in '+label);const geometry=o.geometry.clone().applyMatrix4(new T.Matrix4().multiplyMatrices(inverse,o.matrixWorld));geometry.computeBoundingBox();geometry.computeBoundingSphere();bounds.union(geometry.boundingBox);parts.push({geometry,material:o.material,authoredPart:o.userData.foliagePart||o.userData.woodlandPart||'',triangles:(geometry.index?.count||geometry.attributes.position.count)/3});});
  if(!parts.length||bounds.isEmpty())throw Error('No geometry in '+label);let radius=0;for(const p of parts){const a=p.geometry.attributes.position;for(let i=0;i<a.count;i++)radius=Math.max(radius,Math.hypot(a.getX(i),a.getZ(i)));}return {label,parts,bounds,radius,height:Math.max(.01,bounds.max.y-bounds.min.y)};
 }
 function prepare(key,root){root.updateWorldMatrix(true,true);const result=[];try{if(key==='trees'||key==='winterTrees'){for(const label of key==='winterTrees'?WINTER_VARIANTS:['BroadleafTree','SlenderTree']){const node=root.getObjectByName(label);if(!node)throw Error('Missing '+label);result.push(extract(node,label));}}else result.push(extract(root,key==='bush'?'TallBush':key));}catch(error){for(const v of result)for(const p of v.parts)p.geometry.dispose();throw error;}variants.set(key,result);assets.set(key,root);}
 function queueRebuild(){if(disposed)return;if(loadingBatches){rebuildPending=true;return;}if(rebuildQueued)return;rebuildPending=false;rebuildQueued=true;queueMicrotask(()=>{rebuildQueued=false;if(!disposed){rebuild();onChange();}});}
 async function oneAsset(key){if(assets.has(key))return true;if(pending.has(key))return pending.get(key);stats.assetStates[key]='loading';const task=gltf(url(FILES[key])).then(result=>{const root=result.scene||result;if(disposed){freeSource(root);return false;}try{prepare(key,root);}catch(error){freeSource(root);throw error;}stats.assetStates[key]='ready';queueRebuild();return true;}).catch(error=>{if(!disposed){stats.assetStates[key]='failed';stats.errors.push(key+': '+(error?.message||error));dirty=true;onChange();}return false;}).finally(()=>pending.delete(key));pending.set(key,task);return task;}
 async function floorAsset(){if(floorTextures)return true;if(floorPending)return floorPending;stats.assetStates.floor='loading';floorPending=Promise.allSettled(['base','normal','orm'].map(channel=>texture(url('hoa-forest-floor/material/1024/'+channel+'.webp')))).then(results=>{if(disposed||results.some(r=>r.status==='rejected')){results.forEach(r=>{if(r.status==='fulfilled')r.value.dispose();});if(!disposed){stats.assetStates.floor='failed';stats.errors.push('Forest floor textures unavailable');}return false;}const list=results.map(r=>r.value);list.forEach(t=>{t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;});list[0].colorSpace=T.SRGBColorSpace;list[1].colorSpace=list[2].colorSpace=T.NoColorSpace;floorTextures={base:list[0],normal:list[1],orm:list[2]};stats.assetStates.floor='ready';queueRebuild();return true;}).finally(()=>floorPending=null);return floorPending;}
 function loadAssets(){requested=true;if(disposed||!active)return Promise.resolve(false);const winter=name==='severograd',keys=winter?['winterTrees']:['trees','bush',...Object.keys(FILES).filter(k=>k.startsWith('stick'))];if(FLOWER_BASES.has(name))keys.push('daisy','daffodil');loadingBatches++;return Promise.all([...keys.map(oneAsset),...(winter?[]:[floorAsset()])]).then(a=>a.some(Boolean)).finally(()=>{loadingBatches--;if(!loadingBatches&&rebuildPending)queueRebuild();});}
 function patchMaterial(){const key='floor';if(materialCache.has(key))return materialCache.get(key);const m=new T.MeshStandardMaterial({map:floorTextures.base,normalMap:floorTextures.normal,aoMap:floorTextures.orm,roughnessMap:floorTextures.orm,metalnessMap:floorTextures.orm,roughness:1,metalness:1,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});ownedMaterials.add(m);m.onBeforeCompile=s=>{fogHook(s);s.vertexShader='attribute float hoaEdge;varying float hoaPatchEdge;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nhoaPatchEdge=hoaEdge;');s.fragmentShader='varying float hoaPatchEdge;\n'+s.fragmentShader.replace('#include <alphatest_fragment>','#include <alphatest_fragment>\nfloat hoaThreshold=fract(sin(dot(floor(hoaAssetWorld.xz*23.),vec2(12.9898,78.233)))*43758.5453);if(hoaPatchEdge<hoaThreshold)discard;');};m.customProgramCacheKey=()=> 'hoa-forest-patch-v1';materialCache.set(key,m);return m;}
 function fogHook(s){Object.assign(s.uniforms,{hoaAssetSky:U.sky,hoaAssetFog:U.fog,hoaAssetNight:U.night,hoaAssetHasSky:U.hasSky});s.vertexShader='varying vec3 hoaAssetWorld;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvec4 hoaWorld=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nhoaWorld=instanceMatrix*hoaWorld;\n#endif\nhoaAssetWorld=(modelMatrix*hoaWorld).xyz;');s.fragmentShader=LANDSCAPE_FOG+'\n'+s.fragmentShader.replace('#include <tonemapping_fragment>','gl_FragColor.rgb=hoaAssetHaze(gl_FragColor.rgb);\n#include <tonemapping_fragment>');}
 function materialsFor(part,kind,span){const key=part.geometry.uuid+':'+kind;if(materialCache.has(key))return materialCache.get(key);const m=part.material.clone(),depth=new T.MeshDepthMaterial({depthPacking:3201,map:m.map,alphaMap:m.alphaMap,alphaTest:m.alphaTest,side:m.side}),moving=kind==='tree'||kind==='flower'||kind==='bush',tree=kind==='tree',bush=kind==='bush',winter=part.authoredPart.startsWith('winter-');ownedMaterials.add(m);ownedMaterials.add(depth);const uniforms={...field,hoaAssetSpan:{value:span},hoaAssetCompliance:{value:winter?.0035:tree?.0042:bush?.009:.013},hoaAssetFrequency:{value:winter?2.5:tree?1.9:bush?5:8.8},hoaAssetDamping:{value:winter?.84:tree?.82:bush?.78:.76},hoaAssetMaxBend:{value:winter?.16:tree?.32:bush?.28:.55}};
  const windHook=(s,normals=false)=>{Object.assign(s.uniforms,uniforms);s.vertexShader=LANDSCAPE_WIND+'\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ntransformed=hoaBendAsset(transformed);');if(normals)s.vertexShader=s.vertexShader.replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\nobjectNormal=hoaAssetNormal(position,objectNormal);\n#ifdef USE_TANGENT\nobjectTangent=hoaAssetTangent(position,objectTangent);\n#endif');};if(moving){const defines=part.geometry.attributes._wind?{HOA_WIND_WEIGHTS:1}:{};m.defines={...m.defines,...defines};depth.defines={...depth.defines,...defines};depth.onBeforeCompile=s=>windHook(s);depth.customProgramCacheKey=()=> 'hoa-landscape-depth-v2-shared-wind-'+kind;}
  m.onBeforeCompile=s=>{fogHook(s);if(moving)windHook(s,true);};m.customProgramCacheKey=()=> 'hoa-landscape-colour-v2-shared-wind-'+kind;const result={material:m,depth};materialCache.set(key,result);return result;
 }
 function batch(variant,placements,kind,parent){if(!placements.length)return;const buckets=new Map,tile=kind==='tree'?240:kind==='bush'?120:kind==='flower'?180:240;for(const p of placements){const key=Math.floor(p.x/tile)+':'+Math.floor(p.z/tile);let b=buckets.get(key);if(!b)buckets.set(key,b=[]);b.push(p);}
  for(const items of buckets.values())for(const part of variant.parts){const M=materialsFor(part,kind,variant.height),mesh=new T.InstancedMesh(part.geometry,M.material,items.length);mesh.name='supplied-'+kind+'-'+variant.label;mesh.customDepthMaterial=M.depth;mesh.castShadow=kind!=='stick';mesh.receiveShadow=true;mesh.frustumCulled=true;mesh.raycast=()=>{};
   items.forEach((p,i)=>{rotation.setFromAxisAngle(UP,p.yaw??hash(p.x+13,p.z)*Math.PI*2);if(p.normal){tilt.setFromUnitVectors(UP,p.normal);rotation.premultiply(tilt);}matrix.compose(position.set(p.x,p.y,p.z),rotation,scale.setScalar(p.scale??1));mesh.setMatrixAt(i,matrix);});mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingBox();mesh.computeBoundingSphere();const windMargin=kind==='tree'?items.reduce((r,p)=>Math.max(r,variant.height*(p.scale??1)*.33),3):kind==='bush'?items.reduce((r,p)=>Math.max(r,variant.height*(p.scale??1)*.3),.6):.35;mesh.boundingBox.expandByScalar(windMargin);mesh.boundingSphere.radius+=windMargin;mesh.userData={landscapeKind:kind,capacity:items.length,triangles:part.triangles,variant:variant.label,authoredPart:part.authoredPart};parent.add(mesh);instanceMeshes.push(mesh);stats.draws++;stats.triangles+=items.length*part.triangles;
  }
 }
 function rebuild(){clearLayout();stats.active=active;group.visible=visible&&active;stats.layoutVersion=++layoutVersion;if(!active){dirty=true;return;}const winter=name==='severograd',sampler=createBaseSurfaceSampler(base,{radius:720}),obstacles=(living?.getColliders?.()||[]).filter(b=>b.userData?.id!=='tree-trunk');
  const sample=(x,z,margin=.25)=>{const s=terrain?.surfaceAt?.(x,z);if(!s||!(winter?[11,12,13]:[11,13]).includes(s.layer))return null;for(const b of obstacles)if(x>=b.min.x-margin&&x<=b.max.x+margin&&z>=b.min.z-margin&&z<=b.max.z+margin&&b.max.y>s.height+.1)return null;return s;};
  const clear=(x,z,r=.4)=>{let hi=-Infinity,lo=Infinity;for(const [dx,dz]of [[0,0],[-r,-r],[r,-r],[r,r],[-r,r]]){const s=sample(x+dx,z+dz,.15);if(!s)return null;hi=Math.max(hi,s.height);lo=Math.min(lo,s.height);}if(hi-lo>Math.max(.18,r*.22)||!sampler.clearCell(x-r,z-r,r*2,lo))return null;const s=sample(x,z,.15);return {x,y:s.height,z,layer:s.layer};};
  const treePlacements=(living?.getTreePlacements?.()||[]).filter(p=>Number.isFinite(p.x)&&Number.isFinite(p.z)&&sample(p.x,p.z,.25)).slice(0,192),treeVariants=variants.get(winter?'winterTrees':'trees');
  if(treeVariants){const lists=treeVariants.map(()=>[]);for(const p of treePlacements){const index=Math.floor(hash(Math.floor(p.x/180)+9,Math.floor(p.z/180)+31)*treeVariants.length),v=treeVariants[index],height=clamp(p.height||v.height*(p.k||1),4,17),s=sample(p.x,p.z),fit=winter&&Number.isFinite(p.canopyRadius)?(p.canopyRadius-.2)/(v.radius+v.height*.16):Infinity,k=Math.min(height/v.height,fit);lists[index].push({...p,y:s.height-.035,scale:k});stats.placements.push({kind:'tree',x:p.x,y:s.height-.035,z:p.z,height:v.height*k,variant:v.label,...(winter?{canopyRadius:p.canopyRadius,windEnvelope:(v.radius+v.height*.16)*k+.2}:{})});}lists.forEach((items,i)=>batch(treeVariants[i],items,'tree',treeGroup));stats.trees=lists.reduce((n,a)=>n+a.length,0);living?.setTreeReplacement?.(visible&&stats.trees>0);}
  // Complete source winter trees include their frost/branch cutouts. Ground
  // snow and the base's original conifers stay intact; green accents are local
  // to the non-winter environments.
  if(winter){dirty=true;return;}
  const bush=variants.get('bush')?.[0];if(bush&&treePlacements.length){
   let runwayMin=Infinity,runwayMax=-Infinity;for(const q of base.floors||[]){const P=q.geometry.attributes.position,C=q.geometry.attributes.tin;if(!C)continue;q.updateWorldMatrix(true,false);for(let i=0;i<P.count;i++)if(Math.round(C.getW(i)*255)===9){position.fromBufferAttribute(P,i).applyMatrix4(q.matrixWorld);runwayMin=Math.min(runwayMin,position.x-30);runwayMax=Math.max(runwayMax,position.x+30);}}
   const centres=treePlacements.filter(p=>Math.hypot(p.x,p.z)<340).slice(0,96),items=[];
   for(let i=0;i<centres.length*8&&items.length<96;i++){const c=centres[Math.floor(i/8)],a=i*2.399963,r=4+hash(i,83)*8,x=c.x+Math.cos(a)*r,z=c.z+Math.sin(a)*r,k=.72+hash(x+42,z)*.44,clearance=(bush.radius+bush.height*.28)*k+.35;
    // Keep the full wind envelope off paving and away from the runway strip,
    // stations and the shuttle's complete fallback parking search area.
    if(x+clearance>runwayMin&&x-clearance<runwayMax||Math.hypot(x-10,z-34)<92+clearance||items.some(p=>Math.hypot(p.x-x,p.z-z)<p.clearance+clearance)||treePlacements.some(p=>Math.hypot(p.x-x,p.z-z)<clearance+.8))continue;
    const p=clear(x,z,clearance);if(!p)continue;items.push({...p,y:p.y-.025,scale:k,clearance});stats.placements.push({kind:'bush',...p,y:p.y-.025,scale:k,height:bush.height*k,clearance,variant:bush.label});
   }batch(bush,items,'bush',bushGroup);stats.bushes=items.length;
  }
  const flowerVariants=['daisy','daffodil'].flatMap(k=>variants.get(k)||[]);if(FLOWER_BASES.has(name)&&flowerVariants.length){const sets=flowerVariants.map(()=>[]),placed=[];for(let i=0;i<1100&&placed.length<120;i++){const a=i*2.399963,r=32+(i%15)*9,x=Math.cos(a)*r,z=Math.sin(a)*r,p=clear(x,z,.35);if(!p||p.layer!==11||placed.some(q=>Math.hypot(q.x-x,q.z-z)<2.3))continue;const index=placed.length%flowerVariants.length,scale=.75+hash(x,z)*.45;sets[index].push({...p,scale});placed.push(p);stats.placements.push({kind:'flower',...p,scale,variant:flowerVariants[index].label});}sets.forEach((items,i)=>batch(flowerVariants[i],items,'flower',flowerGroup));stats.flowers=placed.length;}
  const centres=[];for(const p of treePlacements){if(centres.some(q=>Math.hypot(q.x-p.x,q.z-p.z)<24)||!clear(p.x+2,p.z-1,1.1))continue;centres.push({x:p.x+2,z:p.z-1,r:6.5+hash(p.x,p.z)*2});if(centres.length===20)break;}
  if(floorTextures&&treeVariants)for(const centre of centres){const r=centre.r,step=1.25,n=Math.ceil(r*2/step),P=[],UV=[],E=[],indices=[],valid=[],ys=[];
   for(let z=0;z<=n;z++)for(let x=0;x<=n;x++){const X=centre.x-r+x*step,Z=centre.z-r+z*step,d=Math.hypot(X-centre.x,Z-centre.z),s=sample(X,Z,.12),edge=clamp((r-d+.35*(hash(X,Z)-.5))/1.9,0,1),okay=!!s&&edge>0;P.push(X,(s?.height||0)+.022,Z);UV.push(X/3.5,-Z/3.5);E.push(edge);valid.push(okay);ys.push(s?.height||0);}
   for(let z=0;z<n;z++)for(let x=0;x<n;x++){const a=z*(n+1)+x,b=a+1,c=a+n+1,d=c+1;if(![a,b,c,d].every(i=>valid[i]))continue;const X=P[a*3],Z=P[a*3+2],min=Math.min(ys[a],ys[b],ys[c],ys[d]);if(!sampler.clearCell(X,Z,step,min)||!sample(X+step*.5,Z+step*.5,.65))continue;indices.push(a,c,b,b,c,d);stats.patchCells.push({x:X,z:Z,size:step});}
   if(!indices.length)continue;const geometry=new T.BufferGeometry;geometry.setAttribute('position',new T.Float32BufferAttribute(P,3));geometry.setAttribute('uv',new T.Float32BufferAttribute(UV,2));geometry.setAttribute('uv1',geometry.attributes.uv.clone());geometry.setAttribute('hoaEdge',new T.Float32BufferAttribute(E,1));geometry.setIndex(indices);geometry.computeVertexNormals();geometry.computeBoundingBox();geometry.computeBoundingSphere();patchGeometries.add(geometry);const mesh=new T.Mesh(geometry,patchMaterial());mesh.name='terrain-conforming-forest-floor';mesh.userData.landscapeKind='floor';mesh.receiveShadow=true;mesh.frustumCulled=true;mesh.raycast=()=>{};patchGroup.add(mesh);stats.patches++;stats.patchTriangles+=indices.length/3;stats.draws++;stats.triangles+=indices.length/3;
  }
  const stickVariants=Object.keys(FILES).filter(k=>k.startsWith('stick')).flatMap(k=>variants.get(k)||[]);if(treeVariants&&stickVariants.length){const sets=stickVariants.map(()=>[]);for(let i=0;i<centres.length*3;i++){const c=centres[Math.floor(i/3)],a=i*2.399963,r=1+hash(i,71)*(c.r-1.5),x=c.x+Math.cos(a)*r,z=c.z+Math.sin(a)*r,p=clear(x,z,.55);if(!p)continue;const hx=sample(x+.18,z),lx=sample(x-.18,z),hz=sample(x,z+.18),lz=sample(x,z-.18);if(!hx||!lx||!hz||!lz)continue;const normal=new T.Vector3(-(hx.height-lx.height)/.36,1,-(hz.height-lz.height)/.36).normalize(),index=i%stickVariants.length,k=.8+hash(i,15)*.5;sets[index].push({...p,y:p.y+.018,scale:k,normal});stats.placements.push({kind:'stick',...p,scale:k,variant:stickVariants[index].label});stats.sticks++;}sets.forEach((items,i)=>batch(stickVariants[i],items,'stick',stickGroup));}
  dirty=true;
 }
 function setEnvironment({name:next='studio',base:nextBase=null,terrain:nextTerrain=null,living:nextLiving=null}={}){if(disposed)return;if(next===name&&nextBase===base&&nextTerrain===terrain&&nextLiving===living)return;clearLayout();base=nextBase;terrain=nextTerrain;living=nextLiving;name=next;active=!!base&&!base.B?.x&&!['sea','sky','space','studio'].includes(name);rebuild();if(requested)loadAssets();}
 function update({camera,quality=0,wind=null,calm=false}={}){if(disposed||!visible||!active)return {animated:false,dirty:false,shadowDirty:false};const level=clamp(quality|0,0,3),enabled=!calm&&(wind?.enabled??!!wind);if(enabled&&wind){copyWindUniforms(field,wind);U.wind.value.copy(field.hoaWindBase.value).multiplyScalar(.065);}U.hasSky.value=U.sky.value?1:0;let changed=dirty,shadowDirty=dirty,draws=0,triangles=0;dirty=false;stats.quality=level;
  // Survey-camera height is independent of apparent size. Use its visible
  // span for LOD; normal renderer frustum culling still removes offscreen cells.
  const surveyDistance=camera?.isOrthographicCamera?Math.max(Math.abs(camera.right-camera.left),Math.abs(camera.top-camera.bottom))/(2*Math.max(.001,camera.zoom||1)):null;
  const distance=sphere=>surveyDistance??(camera?Math.max(0,sphere.center.distanceTo(camera.position)-sphere.radius):0);
  for(const q of instanceMeshes){const kind=q.userData.landscapeKind,d=distance(q.boundingSphere),range=(kind==='tree'?[1050,800,600,420]:kind==='bush'?[220,170,115,70]:kind==='flower'?[100,80,55,30]:[130,100,65,35])[level],ratio=(kind==='tree'?[1,.85,.62,.40]:[1,.75,.45,.25])[level],count=Math.max(1,Math.floor(q.userData.capacity*ratio)),on=d<range,cast=on&&level<3&&d<(kind==='tree'?[150,110,65,0]:[65,45,25,0])[level];if(q.visible!==on||q.count!==(on?count:0)){changed=true;shadowDirty=true;}if(q.castShadow!==cast)shadowDirty=true;q.visible=on;q.count=on?count:0;q.castShadow=cast;if(on){draws++;triangles+=count*q.userData.triangles;}if(enabled&&U.wind.value.lengthSq()>1e-8&&cast&&(kind==='tree'||kind==='flower'||kind==='bush'))shadowDirty=true;}
  for(const q of patchGroup.children){const d=distance(q.geometry.boundingSphere),on=d<[300,250,180,120][level];if(q.visible!==on)changed=true;q.visible=on;if(on){draws++;triangles+=q.geometry.index.count/3;}}
  stats.visibleDraws=draws;stats.visibleTriangles=triangles;return {animated:enabled&&U.wind.value.lengthSq()>1e-8&&(stats.trees>0||stats.flowers>0||stats.bushes>0),dirty:changed,shadowDirty,stats};
 }
 function setVisible(on){visible=!!on;group.visible=visible&&active;living?.setTreeReplacement?.(visible&&stats.trees>0);dirty=true;}
 function dispose(){if(disposed)return;disposed=true;clearLayout();for(const list of variants.values())for(const v of list)for(const p of v.parts)p.geometry.dispose();variants.clear();const r=resourceSets(assets.values());r.geometry.forEach(g=>g.dispose());r.materials.forEach(m=>m.dispose());r.textures.forEach(t=>t.dispose());assets.clear();if(floorTextures)for(const t of Object.values(floorTextures))t.dispose();floorTextures=null;group.removeFromParent();base=terrain=living=null;}
 return {group,stats,uniforms:U,setEnvironment,loadAssets,update,setVisible,dispose};
}
