/* The real packed base loader and shadow bake execute here. Image decoding
   and the renderer are explicit CPU fixtures; this checks submitted depth
   geometry/materials, ownership and exceptions, not browser shadow pixels. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import * as T from '../js/vendor/three.min.js';
import {load,reset,uni} from '../js/bases.js';

const repo=new URL('../',import.meta.url),saved={document:globalThis.document,fetch:globalThis.fetch,load:T.TextureLoader.prototype.load};
globalThis.document={baseURI:repo.href};
globalThis.fetch=async path=>new Response(fs.readFileSync(fileURLToPath(path)),{status:200});
T.TextureLoader.prototype.load=function(path,complete){const texture=new T.Texture({width:3072,height:3072});queueMicrotask(()=>complete(texture));return texture;};

const frames=[],callerTarget={name:'caller-render-target'};
const renderer={
 autoClear:false,target:callerTarget,face:2,mip:3,shadowMap:{enabled:true,needsUpdate:true,autoUpdate:false},localClippingEnabled:true,
 capabilities:{maxTextureSize:8192,getMaxAnisotropy:()=>8},getRenderTarget(){return this.target;},getActiveCubeFace(){return this.face;},getActiveMipmapLevel(){return this.mip;},
 setRenderTarget(target,face=0,mip=0){this.target=target;this.face=face;this.mip=mip;},throwAt:null,onDepth:null,
 render(scene,camera){
  if(!this.target?.depthTexture)return; // Material-array upload is stubbed.
  assert.equal(this.shadowMap.enabled,false,'The extra depth bake never recursively updates scene shadow maps');
  scene.updateMatrixWorld(true);camera.updateMatrixWorld(true);
  const entries=[],visibleObjects=[];
  scene.traverseVisible(object=>{
   if(!object.material)return;visibleObjects.push(object);
   const materials=Array.isArray(object.material)?object.material:[object.material];
   materials.forEach((material,index)=>{if(material?.visible)entries.push({object,material,index,matrix:object.matrixWorld.clone()});});
  });
  const frame={entries,visibleObjects,scene,camera,target:this.target};frames.push(frame);this.onDepth?.(frame);
  // Match the real renderer's order: it captures render-item material first,
  // invokes object.onBeforeRender, compiles that depth material, then draws.
  for(const {object,material,index}of entries){
   const group=Array.isArray(object.material)?{materialIndex:index}:null;
   object.onBeforeRender(this,scene,camera,object.geometry,material,group);
   if(material.userData.fixtureWind){
    const shader={uniforms:{},vertexShader:'#include <begin_vertex>',fragmentShader:''};material.onBeforeCompile(shader,this);
    assert.equal(shader.uniforms.fixtureClock.value,7,'The live source wind uniform survives the depth compiler');
   }
   if(object.name===this.throwAt)throw new Error('Injected depth-render failure');
   object.onAfterRender(this,scene,camera,object.geometry,material,group);
  }
 }
};

const externalGeometries=new Set,externalMaterials=new Set,externalTextures=new Set;
function geometry(){const value=new T.BoxGeometry(2,2,3);externalGeometries.add(value);return value;}
function material(values={}){const value=new T.MeshStandardMaterial(values);externalMaterials.add(value);return value;}
function texture(){const value=new T.DataTexture(new Uint8Array([255,255,255,255]),1,1);externalTextures.add(value);return value;}
function mesh(name,mat=material(),casts=true){const object=new T.Mesh(geometry(),mat);object.name=name;object.castShadow=casts;return object;}
function snapshot(object){return {parent:object.parent,children:object.children.slice(),matrix:object.matrix.clone(),world:object.matrixWorld.clone(),position:object.position.clone(),quaternion:object.quaternion.clone(),scale:object.scale.clone(),auto:object.matrixAutoUpdate,worldAuto:object.matrixWorldAutoUpdate,visible:object.visible,material:object.material,before:object.onBeforeRender,after:object.onAfterRender,ownBefore:Object.hasOwn(object,'onBeforeRender'),ownAfter:Object.hasOwn(object,'onAfterRender')};}
function restored(object,state){
 assert.equal(object.parent,state.parent);assert.deepEqual(object.children,state.children);assert.equal(object.visible,state.visible);assert.equal(object.material,state.material);assert.equal(object.matrixAutoUpdate,state.auto);assert.equal(object.matrixWorldAutoUpdate,state.worldAuto);
 assert.equal(object.onBeforeRender,state.before);assert.equal(object.onAfterRender,state.after);assert.equal(Object.hasOwn(object,'onBeforeRender'),state.ownBefore);assert.equal(Object.hasOwn(object,'onAfterRender'),state.ownAfter);
 for(const field of ['matrix','world']){const actual=field==='world'?object.matrixWorld:object.matrix;actual.elements.forEach((value,i)=>assert(Math.abs(value-state[field].elements[i])<1e-10,'World and local transforms are preserved without decomposition'));}
 assert(object.position.equals(state.position));assert(object.quaternion.equals(state.quaternion));assert(object.scale.equals(state.scale));
}

let base;
try{
 base=await load('fort-halden',renderer,null,false);base.activate();assert(base.solids.length>10,'The actual packed hangar is loaded');
 const scene=new T.Scene,before=new T.Group,baseParent=new T.Group,middle=new T.Group,outer=new T.Group,hiddenParent=new T.Group,after=new T.Group;
 scene.add(before,baseParent,middle,outer,hiddenParent,after);baseParent.add(base.g);baseParent.position.set(3,2,-4);baseParent.rotation.y=.2;baseParent.scale.set(1.1,1.2,.9);
 outer.position.set(-9,3,5);outer.rotation.set(.2,.4,.13);outer.scale.set(2,.7,1.3);
 const preceding=new T.Group,activity=new T.Group,following=new T.Group;outer.add(preceding,activity,following);activity.position.set(4,1,-2);activity.rotation.y=.7;
 const opaque=mesh('opaque-aircraft'),cutMap=texture(),alphaMap=texture(),displacement=texture(),planes=[new T.Plane(new T.Vector3(0,1,0),0)];
 const cutMaterial=material({map:cutMap,alphaMap,alphaTest:.42,side:T.DoubleSide,displacementMap:displacement,displacementScale:.06,displacementBias:-.02});cutMaterial.shadowSide=T.FrontSide;cutMaterial.clipShadows=true;cutMaterial.clippingPlanes=planes;cutMaterial.clipIntersection=true;
 const cutout=mesh('cutout-tree',cutMaterial);
 const instanced=new T.InstancedMesh(geometry(),cutMaterial,3);instanced.name='instanced-service-vehicles';instanced.castShadow=true;
 for(let i=0;i<3;i++)instanced.setMatrixAt(i,new T.Matrix4().makeTranslation(i*5,0,0));const instanceBuffer=instanced.instanceMatrix;
 const windMaterial=material();windMaterial.userData.windUniforms={fixtureClock:{value:7}};const wind=mesh('wind-caster',windMaterial),customDepth=new T.MeshDepthMaterial;customDepth.userData.fixtureWind=true;externalMaterials.add(customDepth);
 customDepth.onBeforeCompile=shader=>{assert.equal(wind.material,windMaterial,'Custom depth compilers see the source surface material');Object.assign(shader.uniforms,wind.material.userData.windUniforms);};wind.customDepthMaterial=customDepth;
 let beforeShadow=0,afterShadow=0;wind.onBeforeRender=()=>{throw new Error('A surface render hook must not run in the depth bake');};wind.onAfterRender=()=>{throw new Error('A surface render hook must not run in the depth bake');};
 wind.onBeforeShadow=function(r,object,mainCamera,shadowCamera,G,M){assert.equal(this,wind);assert.equal(object,wind);assert.equal(M,customDepth);assert.equal(wind.material,windMaterial);beforeShadow++;};
 wind.onAfterShadow=function(){assert.equal(wind.material,windMaterial);afterShadow++;};
 const noncaster=mesh('non-casting-shell',material(),false),childCaster=mesh('casting-child');noncaster.add(childCaster);
 const hiddenBranch=new T.Group;hiddenBranch.visible=false;hiddenBranch.add(mesh('hidden-child'));
 const pointMaterial=new T.ShaderMaterial,points=new T.Points(geometry(),pointMaterial);points.name='non-mesh-points';points.castShadow=true;externalMaterials.add(pointMaterial);
 // The local bundle omits Line constructors. This explicit renderable fixture
 // supplies their public flags/geometry/material without adding a dependency.
 const lineMaterial=new T.ShaderMaterial,lines=new T.Group;lines.isLine=true;lines.geometry=geometry();lines.material=lineMaterial;lines.name='non-mesh-lines';lines.castShadow=true;externalMaterials.add(lineMaterial);
 activity.add(opaque,cutout,instanced,wind,noncaster,hiddenBranch,points,lines);
 const hiddenRoot=new T.Group;hiddenRoot.add(mesh('ancestor-hidden'));hiddenParent.visible=false;hiddenParent.add(hiddenRoot);
 const baseDetail=new T.Group,detailMesh=mesh('base-attached-detail');baseDetail.add(detailMesh);base.g.add(baseDetail);
 base.hl.visible=false;base.dome.visible=false;base.floors[0].visible=false;
 scene.updateMatrixWorld(true);const snapshots=new Map;scene.traverse(object=>snapshots.set(object,snapshot(object)));
 const sourceOwned=new Map([...externalGeometries,...externalMaterials,...externalTextures].map(value=>[value,0]));for(const value of sourceOwned.keys())value.addEventListener('dispose',()=>sourceOwned.set(value,sourceOwned.get(value)+1));
 const instanceMatrices=Array.from(instanced.instanceMatrix.array),bakeBefore=base.renderStats.shadowBakes;
 assert.equal(base.setShadowCasters([activity,activity,opaque,base.g,baseDetail,scene,baseParent,hiddenRoot]),true);
 assert.equal(base.renderStats.shadowCasterGroups,2,'Nested, duplicate, base-owned and ancestor roots are filtered');
 assert.equal(base.setShadowCasters([activity,hiddenRoot]),false,'The same registry is idempotent');
 renderer.target=callerTarget;renderer.face=2;renderer.mip=3;renderer.autoClear=false;renderer.shadowMap.enabled=true;
 const ownedDepths=new Map,sourceToDepth=new Map;
 renderer.onDepth=frame=>{
  assert(frame.scene.children.includes(base.g)&&frame.scene.children.includes(activity));assert(!frame.scene.children.includes(hiddenRoot));
  for(const object of [opaque,cutout,instanced,wind,childCaster,detailMesh])assert(frame.entries.some(entry=>entry.object===object),object.name+' contributes depth');
  for(const name of ['non-casting-shell','hidden-child','ancestor-hidden','non-mesh-points','non-mesh-lines'])assert(!frame.entries.some(entry=>entry.object.name===name),name+' does not contribute depth');
  assert.equal(instanced.instanceMatrix,instanceBuffer);assert.deepEqual(Array.from(instanced.instanceMatrix.array),instanceMatrices);
  for(const entry of frame.entries){
   const state=snapshots.get(entry.object);if(state)entry.matrix.elements.forEach((value,i)=>assert(Math.abs(value-state.world.elements[i])<1e-10));
   if(entry.material.name==='base-ground-shadow-depth'){
    if(!ownedDepths.has(entry.material)){ownedDepths.set(entry.material,0);entry.material.addEventListener('dispose',()=>ownedDepths.set(entry.material,ownedDepths.get(entry.material)+1));}
    if(sourceToDepth.has(entry.object))assert.equal(entry.material,sourceToDepth.get(entry.object),'Repeated bakes reuse their depth materials');else sourceToDepth.set(entry.object,entry.material);
   }
  }
  const cut=frame.entries.find(entry=>entry.object===cutout).material;
  assert(cut.isMeshDepthMaterial);assert.equal(cut.map,cutMap);assert.equal(cut.alphaMap,alphaMap);assert.equal(cut.alphaTest,cutMaterial.alphaTest);assert.equal(cut.side,T.FrontSide);assert.equal(cut.displacementMap,displacement);assert.equal(cut.displacementScale,.06);assert.equal(cut.displacementBias,-.02);assert.equal(cut.clippingPlanes,planes);assert.equal(cut.clipIntersection,true);
  assert.equal(frame.entries.find(entry=>entry.object===wind).material,customDepth,'An explicit wind depth material is borrowed unchanged');
 };
 assert(base.bakeShadow({center:[12,0,8],extent:150}));assert.equal(base.renderStats.shadowBakes,bakeBefore+1);assert.equal(base.renderStats.shadowCasterMeshes,6);
 assert.equal(uni.sh.value,frames.at(-1).target.depthTexture);assert.equal(base.floors[0].material.uniforms.sh,uni.sh,'The packed floor samples the combined building and model depth texture');
 assert.equal(renderer.target,callerTarget);assert.equal(renderer.face,2);assert.equal(renderer.mip,3);assert.equal(renderer.autoClear,false);assert.equal(renderer.shadowMap.enabled,true);assert.equal(renderer.shadowMap.needsUpdate,true);
 for(const [object,state]of snapshots)restored(object,state);
 const matrix=uni.shm.value.clone();cutMaterial.alphaTest=.6;base.bakeShadow({center:[12,0,8],extent:150});assert.equal(beforeShadow,2);assert.equal(afterShadow,2);for(const [object,state]of snapshots)restored(object,state);
 renderer.throwAt='wind-caster';assert.throws(()=>base.bakeShadow({center:[40,0,20],extent:95}),/Injected depth-render failure/);renderer.throwAt=null;
 for(const [object,state]of snapshots)restored(object,state);assert.equal(renderer.target,callerTarget);assert.equal(renderer.face,2);assert.equal(renderer.mip,3);assert.equal(renderer.autoClear,false);assert.equal(renderer.shadowMap.enabled,true);assert(uni.shm.value.equals(matrix),'A failed bake does not publish a new projection');
 assert.equal(beforeShadow,3);assert.equal(afterShadow,2,'Exception fixture throws before the after-shadow callback');
 assert.equal(base.setShadowCasters([]),true);assert.equal(base.renderStats.shadowCasterGroups,0);
 for(const [depth,count]of ownedDepths){assert.equal(count,1,'Clearing owners releases each cached ordinary depth material once');assert.equal(depth.map,null);assert.equal(depth.alphaMap,null);assert.equal(depth.displacementMap,null);assert.equal(depth.clippingPlanes,null,'Retained render-item references cannot keep former source maps or clip planes');}
 assert([...sourceOwned.values()].every(count=>count===0),'Depth cleanup never disposes borrowed source geometry, maps, materials or custom depth');
 renderer.onDepth=frame=>{assert(!frame.scene.children.includes(activity));assert(!frame.entries.some(entry=>entry.object===opaque||entry.object===cutout||entry.object===wind));assert(frame.entries.some(entry=>entry.object===detailMesh),'Base-attached supplied detail remains part of the base bake');};
 base.bakeShadow();assert.equal(base.renderStats.shadowCasterMeshes,1);for(const [object,state]of snapshots)restored(object,state);
 const lastDepth=frames.at(-1).entries.find(entry=>entry.object===detailMesh).material;let lastFreed=0;lastDepth.addEventListener('dispose',()=>lastFreed++);
 base.dispose();base.dispose();assert.equal(lastFreed,1);assert.equal(base.setShadowCasters([activity]),false);assert.equal(base.bakeShadow(),false);assert([...sourceOwned.values()].every(count=>count===0));
 assert.equal(activity.parent,outer);assert.equal(hiddenRoot.parent,hiddenParent);assert.equal(wind.material,windMaterial);assert.equal(wind.customDepthMaterial,customDepth);
 console.log(JSON.stringify({scope:'Actual packed base loader and depth-bake submission; explicit renderer/image fixtures, no GPU pixels',combinedCasterMeshes:6,registeredRootCount:2,successfulCombinedBakes:2,forcedExceptionRestored:true,originalInstanceBufferPreserved:true,cachedDepthMaterialsReleased:ownedDepths.size},null,2));
}finally{
 base?.dispose();reset();for(const value of externalGeometries)value.dispose();for(const value of externalMaterials)value.dispose();for(const value of externalTextures)value.dispose();
 globalThis.document=saved.document;globalThis.fetch=saved.fetch;T.TextureLoader.prototype.load=saved.load;
}
console.log('PASS: combined base/vehicle/vegetation depth submission; alpha cutouts, displacement and shadow clipping; original instanced buffers and custom wind depth hooks; hidden/non-caster/point/line exclusion; exact transform, parent order, material, hook, visibility and renderer-state restoration on success and failure; cached depth reuse and source-safe disposal.');
