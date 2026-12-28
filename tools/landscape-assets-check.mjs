/* Exercise the shipped GLBs through the bundled GLTFLoader and place them on
   real base geometry. Image decoding is explicitly stubbed: this checks asset
   structure, placement, wind buffers and ownership, not final GPU appearance. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import {fileURLToPath} from 'node:url';
import * as T from '../js/vendor/three.min.js';
import {BASES,uni} from '../js/bases.js';
import {createTerrain,createBaseSurfaceSampler} from '../js/terrain.js';
import {createLivingAirfield} from '../js/living-airfield.js';
import {createLandscapeAssets} from '../js/landscape-assets.js';

const repo=new URL('../',import.meta.url),reports=[];
globalThis.self=globalThis;
globalThis.createImageBitmap=async()=>({width:1024,height:1024,close(){}});
globalThis.ProgressEvent=class{constructor(type,init){this.type=type;Object.assign(this,init);}};
const baseSource=fs.readFileSync(new URL('js/bases.js',repo),'utf8'),vertex=baseSource.match(/const VS=`([\s\S]*?)`;/)?.[1];
const material=new T.ShaderMaterial({uniforms:uni,vertexShader:vertex,fragmentShader:'void main(){gl_FragColor=vec4(1.);}'});
function baseAt(name){
 const file=JSON.parse(fs.readFileSync(new URL('assets/bases/3d/'+name+'.json',repo))),bytes=zlib.gunzipSync(Buffer.from(file.gz,'base64')),buffer=bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),n=new DataView(buffer).getUint32(4,true),header=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,8,n))),offset=8+n,g=new T.Group,solids=[],floors=[];
 const matrix=new T.Matrix4,position=new T.Vector3,rotation=new T.Quaternion,scale=new T.Vector3,up=new T.Vector3(0,1,0);
 for(const p of header.p){
  const geometry=new T.BufferGeometry,v=offset+p.v;
  geometry.setAttribute('position',new T.BufferAttribute(new Int16Array(buffer,v,p.n*4),4));
  geometry.setAttribute('normal',new T.BufferAttribute(new Int8Array(buffer,v+p.n*8,p.n*4),4,true));
  geometry.setAttribute('uv',new T.BufferAttribute(new Int16Array(buffer,v+p.n*12,p.n*2),2));
  for(const [key,shift]of [['dat',16],['tin',20],['bnc',24]])geometry.setAttribute(key,new T.BufferAttribute(new Uint8Array(buffer,v+p.n*shift,p.n*4),4,true));
  geometry.setIndex(new T.BufferAttribute(p.big?new Uint32Array(buffer,offset+p.x,p.i):new Uint16Array(buffer,offset+p.x,p.i),1));
  let mesh;
  if(p.inst){mesh=new T.InstancedMesh(geometry,material,p.inst.length);p.inst.forEach(([x,y,z,r,k],i)=>mesh.setMatrixAt(i,matrix.compose(position.set(x,y,z),rotation.setFromAxisAngle(up,r),scale.setScalar(k*p.sc))));}
  else{mesh=new T.Mesh(geometry,material);mesh.scale.set(p.sc,p.sy,p.sc);}
  mesh.userData.basePart=p.id;mesh.userData.cut=p.cut;g.add(mesh);(p.g?floors:solids).push(mesh);
 }
 return {g,solids,floors,meta:header.meta,B:BASES[name],dispose(){for(const mesh of [...solids,...floors]){mesh.geometry.dispose();mesh.dispose?.();}g.removeFromParent();}};
}
async function loadGLTF(url){
 const path=new URL('.'+new URL(url).pathname,repo),bytes=fs.readFileSync(path);
 return new T.GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
}
async function loadTexture(url){assert(fs.existsSync(new URL('.'+new URL(url).pathname,repo)));return new T.Texture({width:1024,height:1024});}

for(const name of ['fort-halden','shiosaki','severograd']){
 delete globalThis.document;
 const scene=new T.Scene,base=baseAt(name);scene.add(base.g);
 const terrain=createTerrain({scene});terrain.setEnvironment({name,base});
 const living=createLivingAirfield({scene});living.setEnvironment({name,base,surfaceAt:terrain.surfaceAt});
 globalThis.document={baseURI:'https://hoa.test/'};
 const requested=[],landscape=createLandscapeAssets({scene,loadGLTF:url=>{requested.push(url);return loadGLTF(url);},loadTexture:url=>{assert.notEqual(name,'severograd','Winter never loads exposed floor textures');return loadTexture(url);}});landscape.setEnvironment({name,base,terrain,living});
 assert(living.trees.visible,'The original trees remain until the supplied assets are usable');
 await landscape.loadAssets();await Promise.resolve();
 assert.deepEqual(landscape.stats.errors,[],name+' loads the real asset node names');
 assert.equal(landscape.stats.assetStates[name==='severograd'?'winterTrees':'trees'],'ready');
 assert(landscape.stats.trees>0&&landscape.stats.trees<=192,name+' has bounded supplied tree instances');
 if(name==='severograd'){assert.equal(landscape.stats.trees,192);assert.equal(landscape.stats.bushes,0);assert.equal(landscape.stats.sticks,0);assert.equal(landscape.stats.patches,0);assert.equal(requested.length,1);assert(requested[0].endsWith('/hoa-field-foliage/winter-trees.glb'),'Winter loads the actual supplied winter pack');assert(landscape.stats.draws<=64);assert(landscape.stats.triangles<=192*88,'All winter instances retain their authored low triangle counts');}
 else{assert.equal(landscape.stats.assetStates.bush,'ready');assert(landscape.stats.bushes>0&&landscape.stats.bushes<=96,name+' has bounded real bush instances');assert(landscape.stats.sticks>0&&landscape.stats.sticks<=60,name+' has bounded raised debris');assert(landscape.stats.patches>0&&landscape.stats.patches<=20,name+' has forest material patches');}
 assert(landscape.stats.draws<=168,'Spatial grouping bounds the submitted asset draw groups including bush clusters');
 assert(landscape.stats.layoutVersion<=3,'Asynchronous assets are assembled in a bounded batch');
 assert.equal(living.trees.visible,false,'Loaded supplied trees replace the original tree set');
 if(name==='fort-halden')assert(landscape.stats.flowers>0&&landscape.stats.flowers<=120);
 else assert.equal(landscape.stats.flowers,0,'Coastal and winter sites do not receive meadow flowers');
 const sampler=createBaseSurfaceSampler(base,{radius:720}),obstacles=living.getColliders().filter(b=>b.userData?.id!=='tree-trunk');
 for(const p of landscape.stats.placements){const surface=terrain.sampleFloor(p.x,p.z);assert((name==='severograd'?[11,12,13]:[11,13]).includes(surface?.layer),p.kind+' stays on natural ground');assert(Math.abs(surface.height-p.y)<.05,p.kind+' follows the real terrain height');
  if(name==='severograd')assert(p.windEnvelope<=p.canopyRadius+1e-7,'Actual winter crown plus maximum wind bend fits the existing tree clearance');
  if(p.kind==='bush'){
   assert(Math.hypot(p.x-10,p.z-34)>92+p.clearance,'Bush wind envelopes avoid the shuttle parking search area');
   assert(sampler.clearCell(p.x-p.clearance,p.z-p.clearance,p.clearance*2,p.y-.05),'The full bush and wind envelope avoids pavement, buildings and base obstructions');
   for(const b of obstacles)assert(!(p.x+p.clearance>b.min.x&&p.x-p.clearance<b.max.x&&p.z+p.clearance>b.min.z&&p.z-p.clearance<b.max.z&&b.max.y>p.y+.1),'Bush clusters do not intersect stations or their routes');
  }
 }
 let patchVertices=0;const matrices=[],buffers=[];
 landscape.group.traverse(o=>{
  if(!o.isMesh)return;
  if(name==='severograd'){assert(['winter-silhouette','winter-branches'].includes(o.userData.authoredPart),'Winter displays complete authored card and branch pairs');assert([12,76,29,56,18,52].includes(o.geometry.index.count/3),'Winter retains actual source topology');assert.equal(o.material.alphaTest,.25);assert.equal(o.material.transparent,false);assert(o.material.map&&o.material.normalMap,'Winter albedo alpha and original normal maps survive import');}
  if(o.userData.landscapeKind==='bush'){assert([44,52].includes(o.geometry.index.count/3),'Bush geometry is copied from the uploaded model');assert.equal(o.material.alphaTest,.25);assert.equal(o.customDepthMaterial.alphaTest,o.material.alphaTest,'Bush depth shadows share the actual cutout');assert.equal(o.material.transparent,false);const shader={uniforms:{},vertexShader:'#include <beginnormal_vertex>\n#include <begin_vertex>',fragmentShader:'#include <tonemapping_fragment>'};o.material.onBeforeCompile(shader);assert(shader.vertexShader.includes('transformed=hoaBendAsset(transformed)'),'Bush vertices use the shared wind field');assert.equal(shader.uniforms.hoaAssetMaxBend.value,.28);}
  if(o.isInstancedMesh){matrices.push([o.instanceMatrix,o.instanceMatrix.version]);assert(Number.isFinite(o.boundingSphere.radius));}
  for(const a of Object.values(o.geometry.attributes))buffers.push([a,a.version]);
  if(o.userData.landscapeKind==='floor'){
   const positions=o.geometry.attributes.position,used=new Set(o.geometry.index.array);
   for(const i of used){const surface=terrain.sampleFloor(positions.getX(i),positions.getZ(i));assert([11,13].includes(surface?.layer),'Forest patches never cover pavement or water');assert(Math.abs(positions.getY(i)-surface.height)<.03,'Forest patches conform to relief');patchVertices++;}
  }
 });
 const camera=new T.PerspectiveCamera(55,1.5,.05,5000);camera.position.set(-50,2,20);camera.lookAt(-50,2,-80);
 for(let i=0;i<40;i++){terrain.update({dt:1/60,camera});living.update({dt:1/60,camera,wind:terrain.wind});landscape.update({camera,wind:terrain.wind});}
 const before=landscape.stats.visibleTriangles;landscape.update({camera,quality:3,wind:terrain.wind});assert(landscape.stats.visibleTriangles<=before,'Performance mode reduces submitted geometry');
 for(const [a,version]of [...matrices,...buffers])assert.equal(a.version,version,'Wind animation does not upload instance or vertex buffers');
 const survey=new T.OrthographicCamera(-1600,1600,1600,-1600,.1,25000);survey.position.set(0,12000,0);survey.lookAt(0,0,0);survey.updateMatrixWorld(true);
 landscape.update({camera:survey,wind:terrain.wind});const wide=landscape.stats.visibleTriangles;assert.equal(wide,0,'A broad survey view omits small foliage detail');
 survey.zoom=40;survey.updateProjectionMatrix();landscape.update({camera:survey,wind:terrain.wind});assert(landscape.stats.visibleTriangles>wide,'Zooming the high CAD camera restores the planted geometry');
 assert(landscape.group.getObjectByName('supplied-woodland-trees').children.some(o=>o.visible),'Winter and summer trees remain available in a zoomed orthographic view');
 if(name!=='severograd'){assert(landscape.group.getObjectByName('supplied-verge-bushes').children.some(o=>o.visible),'Bush LOD uses orthographic span, not camera height');assert(landscape.group.getObjectByName('conforming-forest-floor').children.some(o=>o.visible),'Ground patches use the same orthographic LOD metric');}
 const closeSurvey=landscape.stats.visibleTriangles;landscape.update({camera:survey,quality:3,wind:terrain.wind});assert(landscape.stats.visibleTriangles<=closeSurvey,'CAD view preserves performance quality limits');
 const time=landscape.uniforms.time.value;terrain.update({dt:1/60,camera});landscape.update({camera,wind:terrain.wind,calm:true});assert.equal(landscape.uniforms.time.value,time,'Reduced motion holds the asset pose');
 landscape.setVisible(false);assert(living.trees.visible,'Hiding the supplied layer restores the original trees');landscape.setVisible(true);assert(!living.trees.visible);
 const resources=new Set;landscape.group.traverse(o=>{if(o.isMesh){resources.add(o.geometry);resources.add(o.material);if(o.customDepthMaterial)resources.add(o.customDepthMaterial);}});
 const disposed=new Map;for(const r of resources)r.addEventListener('dispose',()=>disposed.set(r,(disposed.get(r)||0)+1));
 reports.push({name,trees:landscape.stats.trees,bushes:landscape.stats.bushes,flowers:landscape.stats.flowers,sticks:landscape.stats.sticks,patches:landscape.stats.patches,patchVertices,draws:landscape.stats.draws,triangles:landscape.stats.triangles});
 landscape.dispose();landscape.dispose();assert(living.trees.visible);assert(!scene.children.includes(landscape.group));for(const r of resources)assert.equal(disposed.get(r),1,'Every owned rendered resource is released once');
 // A base switch during loading must not restore trees into the wrong scene.
 const pending=[];const late=createLandscapeAssets({scene,loadGLTF:url=>new Promise(resolve=>pending.push({url,resolve})),loadTexture});late.setEnvironment({name,base,terrain,living});const loading=late.loadAssets();late.setEnvironment({name:'studio'});late.dispose();
 for(const {url,resolve}of pending)resolve(await loadGLTF(url));await loading;await Promise.resolve();assert(!scene.children.includes(late.group));assert(living.trees.visible,'Late asset completions never hide the active fallback');
 living.dispose();terrain.dispose();base.dispose();
}
material.dispose();
console.log(JSON.stringify({scope:'Shipped GLB structure, real-base placement and lifecycle; image pixels and GPU output are not assessed',reports},null,2));
console.log('PASS: real winter trees and bush source meshes, batched loading, planted roots, full foliage/wind clearances, pavement/water exclusion, coastal/winter selection, GPU-only wind buffers, quality budgets, late-load teardown and original-tree restoration.');
