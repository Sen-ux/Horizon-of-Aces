/* The supplied realtime-grass cards are the field vegetation, not sparse accents
   over a procedural blade layer. Authored upright/bent pairs share UVs and
   indices, so their exact shapes can share three instanced material draws per
   spatial tile. Source images and meshes are never edited in place. */
import * as T from './vendor/three.min.js';
import {WIND_FIELD_GLSL} from './wind-field.js?v=20261228-grass';

const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const fract=v=>v-Math.floor(v);
const hash=(x,z)=>fract(Math.sin(x*127.1+z*311.7)*43758.5453123);
const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t);};
const TILE=16,MAX_TILES=24,CARDS_PER_TILE=1536,UP=new T.Vector3(0,1,0);
export const GRASS_QUALITY=[
 {cards:36000,tiles:24,distance:104,shadowDistance:22},
 {cards:20000,tiles:18,distance:84,shadowDistance:15},
 {cards:8000,tiles:10,distance:62,shadowDistance:0},
 {cards:2400,tiles:4,distance:38,shadowDistance:0}
];
export const GRASS_DEFORMATION=`
attribute vec3 grassBentPosition,grassBentNormal,grassRoot,grassWeight;
attribute float grassShape;attribute vec2 grassCoverage;
varying float hoaGrassCoverage,hoaGrassDecision;
${WIND_FIELD_GLSL}
vec3 hoaGrassOffset(mat4 hm,vec3 root,float weight,float shape){
 vec3 wr=(hm*vec4(root,1.)).xyz;
 float height=.45*length(hm[1].xyz);
 vec2 velocity=hoaWindResponseAt(wr.xz,height,mix(11.,8.5,shape),.76);
 // Quadratic drag, finite compliance and a bounded leaf deflection. The shared
 // field supplies every gust; this material adds no independent wind oscillator.
 vec2 drag=velocity*length(velocity)*.009;
 drag/=1.+length(drag)/.70;
 float w=clamp(weight,0.,1.);w*=w;
 return vec3(drag.x,-min(.23,dot(drag,drag)*.35),drag.y)*height*w;
}
vec3 hoaGrassLocalPosition(vec3 p){
 mat4 hm=modelMatrix*instanceMatrix;
 vec3 o=hoaGrassOffset(hm,grassRoot,grassWeight.x,grassShape);
 vec3 local=vec3(dot(o,hm[0].xyz)/max(1e-8,dot(hm[0].xyz,hm[0].xyz)),dot(o,hm[1].xyz)/max(1e-8,dot(hm[1].xyz,hm[1].xyz)),dot(o,hm[2].xyz)/max(1e-8,dot(hm[2].xyz,hm[2].xyz)));
 return mix(p,grassBentPosition,grassShape)+local;
}
`;

const VERTEX=`${GRASS_DEFORMATION}
varying vec2 grassUV;varying vec3 grassWorld,grassWorldRoot,grassNormal,grassColour;varying float grassFlex;
void main(){
 mat4 hm=modelMatrix*instanceMatrix;
 vec3 p=hoaGrassLocalPosition(position);
 vec4 wp=hm*vec4(p,1.);grassWorld=wp.xyz;
 grassWorldRoot=(hm*vec4(grassRoot,1.)).xyz;
 vec3 n=mix(normal,grassBentNormal,grassShape);
 vec3 metric=vec3(dot(hm[0].xyz,hm[0].xyz),dot(hm[1].xyz,hm[1].xyz),dot(hm[2].xyz,hm[2].xyz));
 vec3 wn=normalize(mat3(hm)*(n/max(metric,vec3(1e-8))));
 vec3 tipOffset=hoaGrassOffset(hm,grassRoot,1.,grassShape);
 float height=max(.01,.45*length(hm[1].xyz));
 vec3 up=normalize(hm[1].xyz);
 grassNormal=normalize(wn-up*(2.*grassWeight.x*dot(wn,tipOffset)/height));
 grassUV=uv;grassFlex=grassWeight.x;grassColour=instanceColor;hoaGrassCoverage=grassCoverage.x;hoaGrassDecision=grassCoverage.y;
 gl_Position=projectionMatrix*viewMatrix*wp;
}`;

function fragment(lighting,noise){return `
precision highp sampler2DArray;
varying float hoaGrassCoverage,hoaGrassDecision;
varying vec2 grassUV;varying vec3 grassWorld,grassWorldRoot,grassNormal,grassColour;varying float grassFlex;
uniform sampler2D grassMap;uniform vec3 grassBaseColour;uniform float grassAlpha,grassRange,dryGrass;
${noise}
${lighting}
void main(){
 if(hoaGrassDecision>=hoaGrassCoverage)discard;
 vec4 texel=texture2D(grassMap,grassUV);
 if(texel.a<grassAlpha)discard;
 float distanceToEye=length(grassWorld-cameraPosition);
 float fade=1.-smoothstep(grassRange*.78,grassRange,distanceToEye);
 float threshold=fract(sin(dot(floor(grassWorld.xz*43.),vec2(12.9898,78.233)))*43758.5453);
 if(fade<threshold)discard;
 // The supplied sRGB texture is decoded by its texture format. Preserve its
 // authored leaf detail; colour variation stays restrained and spatially stable.
 vec3 albedo=texel.rgb*grassBaseColour*grassColour;
 albedo=mix(albedo,albedo*vec3(1.13,1.02,.76),clamp(dryGrass,0.,.5));
 albedo*=mix(.69,1.06,smoothstep(0.,.82,grassFlex));
 vec3 N=normalize(grassNormal);if(!gl_FrontFacing)N=-N;
 float sunVisibility=shade(grassWorldRoot)*cloudLight(grassWorld);
 float wrap=.34+.66*max(0.,dot(N,sund));
 float transmission=pow(max(0.,dot(normalize(cameraPosition-grassWorld),-sund)),3.)*.23*smoothstep(.05,.8,grassFlex);
 vec3 light=ambient(vec3(0.,1.,0.))*.86+sunc*sunVisibility*(wrap+transmission);
 gl_FragColor=finish(albedo*light,grassWorld);
}`;}

function geometryBytes(g){return Object.values(g.attributes).reduce((n,a)=>n+a.array.byteLength,0)+(g.index?.array.byteLength||0);}
function disposeSource(root){const geometry=new Set,materials=new Set,textures=new Set;root?.traverse(o=>{if(!o.isMesh)return;geometry.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material]){materials.add(m);for(const t of Object.values(m))if(t?.isTexture)textures.add(t);}});geometry.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());textures.forEach(t=>t.dispose());}
const sameArray=(a,b)=>!!a&&!!b&&a.length===b.length&&a.every((v,i)=>v===b[i]);

export function createRealtimeGrass({group,uniforms,wind,surfaceAt,clearFootprint=()=>true,onChange=()=>{},lightingGLSL,noiseGLSL}){
 const tiles=new Map,candidateCache=new Map,queue=[],pairs=[],clip=new T.Matrix4,anchor=new T.Vector2,rotation=new T.Quaternion,tilt=new T.Quaternion,matrix=new T.Matrix4,position=new T.Vector3,size=new T.Vector3,colour=new T.Color;
 let source=null,profile={name:'studio',snow:false},active=false,disposed=false,visible=true,dirty=true,building=null,coverageKeys=new Set;
 const stats={grassAsset:'not loaded',grassState:'empty',grassChunks:0,grassDrawGroups:0,grassInstances:0,grassTriangles:0,grassPending:0,grassAnchor:[0,0],grassInstanceBytes:0,grassAssetGeometryBytes:0,grassAssetTextureBytes:0,visibleGrassInstances:0,visibleGrassDrawCalls:0,visibleGrassTriangles:0,grassWindBufferUploads:0,grassPlacements:[],grassVariants:6};

 function inView(s){const e=clip.elements,x=s.center.x,y=s.center.y,z=s.center.z,r=s.radius;for(let axis=0;axis<3;axis++)for(let sign=-1;sign<=1;sign+=2){const a=e[3]+sign*e[axis],b=e[7]+sign*e[axis+4],c=e[11]+sign*e[axis+8],d=e[15]+sign*e[axis+12];if(a*x+b*y+c*z+d<-r*Math.hypot(a,b,c))return false;}return true;}
 function destroyTile(tile){for(const q of tile.meshes){q.removeFromParent();q.dispose();q.geometry.dispose();}}
 function clearTiles(){building?.generator.return();building=null;coverageKeys.clear();stats.visibleGrassInstances=stats.visibleGrassDrawCalls=stats.visibleGrassTriangles=0;for(const tile of tiles.values())destroyTile(tile);tiles.clear();queue.length=0;syncStats();dirty=true;}
 function freePrepared(){for(const p of pairs){p.geometry.dispose();p.material.dispose();p.depth.dispose();}pairs.length=0;}
 function syncStats(){stats.grassChunks=tiles.size;stats.grassDrawGroups=0;stats.grassInstances=0;stats.grassTriangles=0;stats.grassInstanceBytes=0;stats.grassPlacements=[];for(const tile of tiles.values()){stats.grassDrawGroups+=tile.meshes.length;stats.grassInstances+=tile.placements.length;stats.grassTriangles+=tile.placements.length*6;stats.grassPlacements.push(...tile.placements);for(const q of tile.meshes)stats.grassInstanceBytes+=q.instanceMatrix.array.byteLength+(q.instanceColor?.array.byteLength||0)+geometryBytes(q.geometry);}stats.grassPending=queue.length+(building?1:0);stats.grassAnchor=anchor.toArray();}

 function prepare(asset){asset.updateMatrixWorld(true);const prepared=[];
  try{for(let i=1;i<=3;i++){
   const a=asset.getObjectByName('GrassPlate'+i+'_Upright'),b=asset.getObjectByName('GrassPlate'+i+'_Bent');
   if(!a?.isMesh||!b?.isMesh||Array.isArray(a.material)||!a.material.map)throw Error('Missing authored grass pair or cutout texture '+i);
   const ag=a.geometry,bg=b.geometry,root=ag.attributes._root||ag.attributes._ROOT,weight=ag.attributes._wind||ag.attributes._WIND;
   if(!root||!weight||!ag.attributes.normal||!bg.attributes.normal||!sameArray(ag.index?.array,bg.index?.array)||!sameArray(ag.attributes.uv?.array,bg.attributes.uv?.array))throw Error('Grass pair topology or roots do not match '+i);
   const g=ag.clone();g.setAttribute('grassBentPosition',bg.attributes.position.clone());g.setAttribute('grassBentNormal',bg.attributes.normal.clone());g.setAttribute('grassRoot',root.clone());g.setAttribute('grassWeight',weight.clone());
   g.computeBoundingBox();bg.computeBoundingBox();g.boundingBox.union(bg.boundingBox);g.computeBoundingSphere();g.boundingSphere.setFromPoints([g.boundingBox.min,g.boundingBox.max]);g.userData.sourceGrassPair=['GrassPlate'+i+'_Upright','GrassPlate'+i+'_Bent'];
   const map=a.material.map;map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
   const u={...uniforms,...wind.uniforms,grassMap:{value:map},grassBaseColour:{value:a.material.color.clone()},grassAlpha:{value:a.material.alphaTest||.45},grassRange:{value:GRASS_QUALITY[0].distance}};
   const material=new T.ShaderMaterial({uniforms:u,vertexShader:VERTEX,fragmentShader:fragment(lightingGLSL,noiseGLSL),side:T.DoubleSide,transparent:false,depthWrite:true});
   material.map=map;material.alphaTest=u.grassAlpha.value;material.name='authored-realtime-grass-'+i;material.userData.authoredGrass=true;material.userData.alphaCutoff=u.grassAlpha.value;
   const depth=new T.MeshDepthMaterial({depthPacking:3201,map,alphaTest:u.grassAlpha.value,side:T.DoubleSide});
   depth.onBeforeCompile=s=>{Object.assign(s.uniforms,wind.uniforms);s.vertexShader=GRASS_DEFORMATION+'\n'+s.vertexShader.replace('#include <begin_vertex>','vec3 transformed=hoaGrassLocalPosition(position);hoaGrassCoverage=grassCoverage.x;hoaGrassDecision=grassCoverage.y;');s.fragmentShader='varying float hoaGrassCoverage,hoaGrassDecision;\n'+s.fragmentShader.replace('#include <alphatest_fragment>','#include <alphatest_fragment>\nif(hoaGrassDecision>=hoaGrassCoverage)discard;');};depth.customProgramCacheKey=()=> 'hoa-realtime-grass-depth-v2';
   prepared.push({geometry:g,material,depth,map,index:i});
  }}catch(error){for(const p of prepared){p.geometry.dispose();p.material.dispose();p.depth.dispose();}throw error;}return prepared;
 }
 function useAsset(asset,{label='mfhscoobydoo Realtime Grass (CC BY 4.0)'}={}){
  if(disposed){disposeSource(asset);return false;}if(source===asset)return true;
  let next;try{next=prepare(asset);}catch(error){disposeSource(asset);stats.grassState='failed';stats.grassError=error.message;throw error;}
  clearTiles();freePrepared();disposeSource(source);source=asset;pairs.push(...next);
  const geometry=new Set,textures=new Set;source.traverse(o=>{if(o.isMesh){geometry.add(o.geometry);const ms=Array.isArray(o.material)?o.material:[o.material];for(const m of ms)for(const t of Object.values(m))if(t?.isTexture)textures.add(t);}});
  stats.grassAssetGeometryBytes=[...geometry].reduce((n,g)=>n+geometryBytes(g),0)+pairs.reduce((n,p)=>n+geometryBytes(p.geometry),0);stats.grassAssetTextureBytes=[...textures].reduce((n,t)=>n+(t.image?.width||0)*(t.image?.height||0)*4*4/3,0);stats.grassAsset=label;stats.grassState='ready';delete stats.grassError;
  schedule(anchor.x,anchor.y);buildQueued(2);onChange();return true;
 }
 function candidates(cx,cz){const list=[],X0=Math.floor(cx/TILE),Z0=Math.floor(cz/TILE);for(let z=Z0-7;z<=Z0+7;z++)for(let x=X0-7;x<=X0+7;x++){
  const key=x+':'+z;let count=candidateCache.get(key);if(count===undefined){count=0;for(let i=0;i<9;i++){const s=surfaceAt((x+(i%3+.5)/3)*TILE,(z+(Math.floor(i/3)+.5)/3)*TILE);if(s?.layer===11)count++;}candidateCache.set(key,count);if(candidateCache.size>1024)candidateCache.delete(candidateCache.keys().next().value);}
  if(count)list.push({key,x,z,X:(x+.5)*TILE,Z:(z+.5)*TILE,score:Math.hypot((x+.5)*TILE-cx,(z+.5)*TILE-cz)+Math.max(0,4-count)*3});
 }list.sort((a,b)=>a.score-b.score||a.z-b.z||a.x-b.x);return list.slice(0,MAX_TILES);}
 // Fade complete source cards out over the perimeter of the streamed field.
 // These two floats change only when a tile is built or its neighbours change;
 // wind animation still updates uniforms alone. The identical stable decision
 // is used in the colour and depth passes, preserving every surviving cutout.
 function applyBoundary(tile){
  const mask=(!coverageKeys.has((tile.x-1)+':'+tile.z)?1:0)|(!coverageKeys.has((tile.x+1)+':'+tile.z)?2:0)|(!coverageKeys.has(tile.x+':'+(tile.z-1))?4:0)|(!coverageKeys.has(tile.x+':'+(tile.z+1))?8:0);
  if(tile.coverageMask===mask)return false;tile.coverageMask=mask;
  for(const mesh of tile.meshes){const attribute=mesh.geometry.attributes.grassCoverage,items=mesh.userData.placements;
   for(let i=0;i<items.length;i++){const p=items[i];let d=Infinity;if(mask&1)d=Math.min(d,p.x-tile.x*TILE);if(mask&2)d=Math.min(d,(tile.x+1)*TILE-p.x);if(mask&4)d=Math.min(d,p.z-tile.z*TILE);if(mask&8)d=Math.min(d,(tile.z+1)*TILE-p.z);attribute.array[i*2]=smooth(0,6,d-p.margin);}
   attribute.needsUpdate=true;
  }return true;
 }
 function schedule(x,z){
  anchor.set(Math.floor(x/TILE)*TILE,Math.floor(z/TILE)*TILE);
  if(!active||!source||profile.snow){building?.generator.return();building=null;coverageKeys.clear();queue.length=0;syncStats();return;}
  const desired=candidates(anchor.x+TILE/2,anchor.y+TILE/2),keys=new Set(desired.map(t=>t.key));coverageKeys=keys;
  if(building&&!keys.has(building.key)){building.generator.return();building=null;}
  for(const[key,tile]of tiles)if(!keys.has(key)){destroyTile(tile);tiles.delete(key);}else applyBoundary(tile);
  queue.length=0;queue.push(...desired.filter(t=>!tiles.has(t.key)&&t.key!==building?.key));syncStats();dirty=true;
 }
 function* makeTile(t){const placements=[],buckets=[[],[],[]],meshes=[],sceneScale=profile.name==='highland'?.1:1;let committed=false;
  try{
   for(let k=0;k<5300&&placements.length<CARDS_PER_TILE;k++){
    if(k&&k%24===0)yield;
    const u=fract(k*.754877666+hash(t.x,t.z)),v=fract(k*.569840296+hash(t.z+91,t.x-53)),x=(t.x+u)*TILE,z=(t.z+v)*TILE,s=surfaceAt(x,z);if(s?.layer!==11)continue;
    const seed=hash(k+13,t.x*31+t.z),scale=(.72+seed*.54)*sceneScale,yaw=hash(k+t.x,t.z+19)*Math.PI*2,shape=hash(k+53,t.z*73+t.x)>.66?1:0,margin=1.10*scale;if(!clearFootprint(x,z,margin,s.height))continue;
    const h=[],samples=[[0,0],[-margin,0],[margin,0],[0,-margin],[0,margin],[-margin,-margin],[margin,-margin],[margin,margin],[-margin,margin]];let safe=true;
    for(const[dx,dz]of samples){const n=surfaceAt(x+dx,z+dz);if(n?.layer!==11){safe=false;break;}h.push(n.height);}
    if(!safe)continue;const sx=(h[2]-h[1])/(2*margin),sz=(h[4]-h[3])/(2*margin);if(Math.hypot(sx,sz)>.5)continue;
    // A card is aligned to the local ground plane. Reject roots that cross a
    // hard edge or a relief-cell discontinuity, including its wind envelope.
    if(samples.some(([dx,dz],i)=>Math.abs(h[i]-(h[0]+sx*dx+sz*dz))>.025*sceneScale))continue;
    const normal=new T.Vector3(-sx,1,-sz).normalize(),variant=Math.floor(hash(k+91,t.x*43+t.z)*3),p={x,y:h[0]-.004*sceneScale,z,scale,yaw,shape,variant,margin,normal:normal.toArray(),tile:t.key};placements.push(p);buckets[variant].push(p);
   }
   if(!placements.length)return;
   for(let index=0;index<3;index++){
    const items=buckets[index];if(!items.length)continue;const pair=pairs[index],geometry=pair.geometry.clone(),shapes=new Float32Array(items.length),coverage=new Float32Array(items.length*2);
    // The compact Three build does not export InstancedBufferAttribute. Its
    // binding contract is a buffer attribute with this divisor and type flag.
    const shapeAttribute=new T.BufferAttribute(shapes,1);shapeAttribute.isInstancedBufferAttribute=true;shapeAttribute.meshPerAttribute=1;geometry.setAttribute('grassShape',shapeAttribute);const coverageAttribute=new T.BufferAttribute(coverage,2);coverageAttribute.isInstancedBufferAttribute=true;coverageAttribute.meshPerAttribute=1;geometry.setAttribute('grassCoverage',coverageAttribute);
    const mesh=new T.InstancedMesh(geometry,pair.material,items.length);meshes.push(mesh);mesh.name='realtime-grass-'+t.key+'-plate'+(index+1);mesh.customDepthMaterial=pair.depth;mesh.castShadow=false;mesh.receiveShadow=false;mesh.frustumCulled=true;mesh.raycast=()=>{};
    for(let i=0;i<items.length;i++){
     if(i&&i%64===0)yield;const p=items[i];rotation.setFromAxisAngle(UP,p.yaw);tilt.setFromUnitVectors(UP,new T.Vector3().fromArray(p.normal));rotation.premultiply(tilt);matrix.compose(position.set(p.x,p.y,p.z),rotation,size.setScalar(p.scale));mesh.setMatrixAt(i,matrix);shapes[i]=p.shape;coverage[i*2]=1;coverage[i*2+1]=clamp(hash(p.x*2.37+19,p.z*3.11-11),.00001,.99999);const n=hash(p.x*.15+17,p.z*.15),tone=.90+n*.16;mesh.setColorAt(i,colour.setRGB(tone,.94+n*.11,.87+n*.13));
    }
    mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true;mesh.computeBoundingBox();yield;mesh.computeBoundingSphere();mesh.boundingBox.expandByScalar(.38*sceneScale);mesh.boundingSphere.radius+=.38*sceneScale;
    mesh.userData={terrainKind:'grass',authoredGrass:true,tile:t.key,capacity:items.length,triangles:6,variant:index+1,sourceNames:pair.geometry.userData.sourceGrassPair,placements:items};yield;
   }
   const bounds=new T.Box3;for(const mesh of meshes){bounds.union(mesh.boundingBox);group.add(mesh);}const sphere={center:bounds.getCenter(new T.Vector3),radius:bounds.min.distanceTo(bounds.max)*.5};
   const tile={...t,meshes,placements,sphere,distance:0};applyBoundary(tile);tiles.set(t.key,tile);committed=true;
  }finally{if(!committed)for(const mesh of meshes){mesh.removeFromParent();mesh.dispose();mesh.geometry.dispose();}}
 }
 function buildQueued(count){if(!source||!active||profile.snow)return;const start=performance.now();let finished=0;while((building||queue.length)&&finished<count){if(!building){const tile=queue.shift();building={key:tile.key,generator:makeTile(tile)};}if(building.generator.next().done){building=null;finished++;}if(performance.now()-start>=4)break;}if(finished)syncStats();else stats.grassPending=queue.length+(building?1:0);dirty=true;}
 function setEnvironment({profile:next,active:enabled}){profile=next;active=!!enabled&&!profile.snow;group.visible=visible&&active;clearTiles();candidateCache.clear();anchor.set(0,0);schedule(0,0);if(source)buildQueued(2);}
 function update({camera,quality=0,walking=false,calm=false}={}){
  if(disposed||!active||!visible)return {animated:false,dirty:false,shadowDirty:false};const level=clamp(quality|0,0,3),budget=GRASS_QUALITY[level];let changed=dirty,shadowDirty=false;dirty=false;
  if(walking&&camera){const x=Math.floor(camera.position.x/TILE)*TILE,z=Math.floor(camera.position.z/TILE)*TILE;if(x!==anchor.x||z!==anchor.y)schedule(x,z);}
  if(building||queue.length){buildQueued(2);changed=true;}if(camera){camera.updateMatrixWorld();clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);}
  for(const p of pairs)p.material.uniforms.grassRange.value=budget.distance;
  const ordered=[...tiles.values()];for(const t of ordered)t.distance=camera?Math.hypot(t.X-camera.position.x,t.Z-camera.position.z):0;ordered.sort((a,b)=>a.distance-b.distance);
  const submittedKeys=new Set;let left=budget.cards,tileCount=0,instances=0,draws=0,triangles=0;
  for(const tile of ordered){const d=tile.distance,on=tileCount<budget.tiles&&left>0&&d<budget.distance+TILE&&(!camera||inView(tile.sphere));if(on)tileCount++;
   const density=(.26+.74*(1-smooth(24,budget.distance,d)))*[1,.83,.66,.53][level];
   for(const q of tile.meshes){const count=on?Math.min(left,Math.floor(q.userData.capacity*density)):0,visibleNow=count>0,cast=visibleNow&&d<budget.shadowDistance;
    if(q.visible!==visibleNow||q.count!==count){changed=true;shadowDirty=true;}if(q.castShadow!==cast)shadowDirty=true;q.visible=visibleNow;q.count=count;q.castShadow=cast;if(visibleNow){submittedKeys.add(tile.key);left-=count;instances+=count;draws++;triangles+=count*6;if(cast&&wind.enabled&&!calm)shadowDirty=true;}
   }
  }
  // Low quality and the view frustum can submit a smaller field than the
  // resident cache. Fade that real perimeter as well. Camera/quality changes
  // may replace this set; a stationary field never rewrites these buffers.
  if(submittedKeys.size!==coverageKeys.size||[...submittedKeys].some(key=>!coverageKeys.has(key))){coverageKeys=submittedKeys;for(const tile of tiles.values())if(applyBoundary(tile)){changed=true;shadowDirty=true;}}
  stats.visibleGrassInstances=instances;stats.visibleGrassDrawCalls=draws;stats.visibleGrassTriangles=triangles;stats.grassQuality=level;
  return {animated:instances>0&&wind.enabled&&!calm,dirty:changed,shadowDirty};
 }
 function setVisible(on){visible=!!on;group.visible=visible&&active;if(!visible)stats.visibleGrassInstances=stats.visibleGrassDrawCalls=stats.visibleGrassTriangles=0;dirty=true;}
 function loading(){stats.grassState='loading';}
 function failure(error){stats.grassState='failed';stats.grassError=error?.message||String(error);dirty=true;onChange();}
 function dispose(){if(disposed)return;disposed=true;clearTiles();freePrepared();disposeSource(source);source=null;stats.grassAssetGeometryBytes=stats.grassAssetTextureBytes=0;stats.grassState='disposed';}
 return {stats,useAsset,setEnvironment,update,setVisible,loading,failure,dispose,get source(){return source},get tiles(){return tiles},get pairs(){return pairs}};
}
