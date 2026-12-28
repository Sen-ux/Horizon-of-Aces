/* Actual packed fixture geometry plus the shipped hangar LODs. This is a
   placement/lifecycle check; image pixels and browser appearance are not tested. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import {baseAt,T,loadGLTF} from './realtime-grass-check.mjs';
import {BASES} from '../js/bases.js';
import {createFixtureLights} from '../js/lamp-fixtures.js';
import {mountLicensedBuildings} from '../js/licensed-buildings.js';
import {createAtmosphere} from '../js/atmosphere.js';

globalThis.self=globalThis;
globalThis.ProgressEvent=class{constructor(type,init){this.type=type;Object.assign(this,init);}};
globalThis.createImageBitmap=async()=>({width:1024,height:1024,close(){}});
const matrix=new T.Matrix4,instance=new T.Matrix4,point=new T.Vector3,rows=[];
function loadBase(name){
 const base=baseAt(name),packed=JSON.parse(fs.readFileSync(new URL('../assets/bases/3d/'+name+'.json',import.meta.url))),bytes=zlib.gunzipSync(Buffer.from(packed.gz,'base64')),header=JSON.parse(bytes.toString('utf8',8,8+bytes.readUInt32LE(4)));
 for(const mesh of base.solids){const part=header.p.find(p=>p.id===mesh.userData.basePart);mesh.userData.baseAssetId=part.id;mesh.userData.baseScale=part.sc;}
 const geometry=new T.BufferGeometry,fixtureLights=createFixtureLights({group:base.g,solids:base.solids,metadata:header.lamps,geometry});
 return {...base,fixtureLights,lamps:fixtureLights.lamps,geometry,metadata:header.lamps};
}
function ownerMatrix(base,owner){owner.source.updateWorldMatrix(true,false);matrix.copy(base.g.matrixWorld).invert().multiply(owner.source.matrixWorld);if(owner.index>=0){owner.source.getMatrixAt(owner.index,instance);matrix.multiply(instance);}return matrix;}
for(const name of Object.keys(BASES)){
 const base=loadBase(name),fixture=base.fixtureLights,unique=new Set;
 assert(fixture.stats.total>0&&fixture.stats.total<=base.metadata.length,'Only the budgeted authored lights receive halos');
 for(let i=0;i<base.lamps.length;i++){
  const owner=fixture.ownerAt(i);assert(owner&&base.solids.includes(owner.source),'Every glow has a physical source owner');
  const key=owner.source.uuid+':'+owner.index+':'+owner.local.toArray().join(',');assert(!unique.has(key),'A fixture receives one glow');unique.add(key);
  point.copy(owner.local).applyMatrix4(ownerMatrix(base,owner));assert(point.distanceTo(new T.Vector3(...base.lamps[i]))<1e-8,'A halo is exactly at its current fixture centre');
  assert(point.distanceTo(new T.Vector3().fromBufferAttribute(base.geometry.attributes.position,i))<.0001,'GPU and shaft positions share the same grounded fixture');
  assert(Number.isFinite(base.lamps[i][3])&&base.lamps[i][3]>0);
 }
 if(name==='fort-halden'){
  const hangar=base.solids.find(q=>q.userData.basePart==='hangar'),lights=base.lamps.filter((l,i)=>{const owner=fixture.ownerAt(i);return owner.source===hangar&&owner.index===0;}).sort((a,b)=>a[2]-b[2]);
  assert.equal(lights.length,2);assert(Math.abs(lights[0][2]-30.25)<.01&&Math.abs(lights[1][2]-41.75)<.01,'Measured fixture positions replace the old 16 m offset');
  assert.equal(fixture.stats.corrected,16);
 }
 if(name==='montclair')assert.equal(fixture.stats.unmatched,6,'Metadata without a distinct modelled lamp is not drawn');
 rows.push({name,fixtures:fixture.stats.total,corrected:fixture.stats.corrected,unmatchedMetadata:fixture.stats.unmatched});
 fixture.dispose();fixture.dispose();base.geometry.dispose();base.dispose();
}

// Exercise actual async load, source removal, far-LOD restoration, re-entry and
// disposal. The replacement's authored cable/body and emissive meshes share
// each instance transform, while the old fixture halo and shaft follow it.
const base=loadBase('fort-halden'),scene=new T.Scene;scene.add(base.g);
base.B={...base.B,halo:1};const atmosphere=createAtmosphere({scene});atmosphere.setEnvironment({name:'crows-rest-dusk',base});
const shafts=atmosphere.group.getObjectByName('apron-lamp-light-shafts'),baseline=base.lamps.map(l=>l[3]);
assert(shafts.children.length>0);
const replacement=await mountLicensedBuildings({base,loadAsset:lod=>loadGLTF('https://hoa.test/assets/vendor/tevy-hangar/lod'+lod+'.glb')});
assert.equal(replacement.stats.replacements,2);assert.deepEqual(replacement.stats.errors,[]);
const camera=new T.PerspectiveCamera;camera.position.set(-50,3,10);
function checkVisibility(){
 atmosphere.update({camera});let hidden=0;
 for(let i=0;i<base.lamps.length;i++){const owner=base.fixtureLights.ownerAt(i),removed=owner.source.userData.hoaReplacedInstances?.has(owner.index)||false;assert.equal(base.lamps[i][3],removed?0:baseline[i],'Halo intensity tracks its source instance');assert(Math.abs(base.geometry.attributes.s.getX(i)-base.lamps[i][3])<1e-6);if(removed)hidden++;}
 for(const shaft of shafts.children)assert.equal(shaft.visible,base.lamps[shaft.userData.fixtureLamp][3]>0,'The source shaft disappears/restores with its fixture');
 assert.equal(base.fixtureLights.stats.hidden,hidden);return hidden;
}
assert(checkVisibility()>0,'Loading the replacements removes old glows');
for(const lod of replacement.group.children){const emission=lod.children.find(m=>m.material.name==='high_bay_lamp'),body=lod.children.find(m=>m.material.name==='galvanized'),cable=lod.children.find(m=>m.material.name==='black_rubber');if(emission)assert(body&&cable,'High bay lamps keep their supplied bodies and suspension whenever present');else assert.equal(lod.name,'hangar-lod-2','Only the distant LOD omits the interior lamp assembly together');}
camera.position.set(2000,20,2000);replacement.update({camera,quality:0});assert.equal(checkVisibility(),0,'Distant source restoration returns its own glows');
camera.position.set(-50,3,10);replacement.update({camera,quality:0});assert(checkVisibility()>0,'Returning to the detailed hangars hides their obsolete glows again');
const materials=new Set;replacement.group.traverse(o=>{if(o.isMesh)materials.add(o.material);});const disposed=new Map;for(const material of materials)material.addEventListener('dispose',()=>disposed.set(material,(disposed.get(material)||0)+1));
replacement.dispose();replacement.dispose();assert.equal(checkVisibility(),0);assert(!base.g.children.includes(replacement.group));for(const material of materials)assert.equal(disposed.get(material),1,'Replacement material is released once');
const version=base.geometry.attributes.s.version;base.fixtureLights.dispose();const ownerSource=base.solids.find(q=>q.userData.basePart==='hangar');assert.equal(base.fixtureLights.setInstanceVisible(ownerSource,0,false),false);assert.equal(base.geometry.attributes.s.version,version,'A disposed fixture registry cannot mutate a later scene');
atmosphere.dispose();base.geometry.dispose();base.dispose();
console.log(JSON.stringify({scope:'Packed fixture positions and ownership; actual hangar LOD lifecycle',bases:rows},null,2));
console.log('PASS: physical halo anchors, removal of unowned metadata, replacement load/LOD/dispose, authored hangar lamp bodies and cables, shared shaft visibility, one-time cleanup.');
