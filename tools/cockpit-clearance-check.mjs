/* Uses every production cockpit model, not a replacement test airframe. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import zlib from 'node:zlib';
import * as T from '../js/vendor/three.min.js';
import {decodeArchiveModel} from '../js/base-vehicles.js';
import {createAtmosphere} from '../js/atmosphere.js';
import {poseCanopy} from '../js/cockpit-access.js';
const root=new URL('../',import.meta.url),data={};data.window=data;vm.runInNewContext(fs.readFileSync(new URL('data/equipment.js',root),'utf8'),data);
function boxInFrame(object,frame){
 object.updateWorldMatrix(true,true);frame.updateWorldMatrix(true,true);const inverse=frame.matrixWorld.clone().invert(),box=new T.Box3,matrix=new T.Matrix4;
 object.traverse(o=>{if(!o.isMesh)return;o.geometry.computeBoundingBox();box.union(o.geometry.boundingBox.clone().applyMatrix4(matrix.multiplyMatrices(inverse,o.matrixWorld)));});return box;
}
function intersectsAirframe(box,model,excluded){
 const inverse=model.matrixWorld.clone().invert(),matrix=new T.Matrix4,triangle={a:new T.Vector3,b:new T.Vector3,c:new T.Vector3};let hit=null;
 model.traverse(o=>{
  if(hit||!o.isMesh||excluded.has(o)||!o.geometry?.attributes.position||!o.visible)return;
  matrix.multiplyMatrices(inverse,o.matrixWorld);o.geometry.computeBoundingBox();if(!box.intersectsBox(o.geometry.boundingBox.clone().applyMatrix4(matrix)))return;
  const attr=o.geometry.attributes.position,index=o.geometry.index,count=index?index.count:attr.count;
  for(let i=0;i<count;i+=3){[triangle.a,triangle.b,triangle.c].forEach((p,k)=>p.fromBufferAttribute(attr,index?index.getX(i+k):i+k).applyMatrix4(matrix));if(box.intersectsTriangle(triangle)){hit=o.name;break;}}
 });return hit;
}
const rows=[];
for(const item of data.HOA.equipment.filter(e=>e.model?.env==='base'&&!/helicopter|rotor|drone|unmanned/i.test(e.role||'')&&e.cls!=='Ground')){
 const source=item.model.use||item.id,file=new URL('assets/models/'+source+'/model.bin.gz',root);if(!fs.existsSync(file))continue;
 const bytes=zlib.gunzipSync(fs.readFileSync(file));const model=(await new T.GLTFLoader().parseAsync(decodeArchiveModel(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)),'' )).scene;
 const nodes=[];model.traverse(o=>{const u=o.userData;if(u.part)nodes.push({o,u,part:u.part,grp:u.group||o.name,label:u.label,kind:u.kind,q0:o.quaternion.clone(),ax:u.axis?new T.Vector3(u.axis[0],u.axis[2],-u.axis[1]).normalize():null,v:0,t:0});});
 if(!nodes.some(n=>n.part==='canopy')){model.traverse(o=>o.geometry?.dispose());continue;}
 const fit=data.HOA.equipment.find(e=>e.id===source)?.model?.fit;if(fit)model.scale.fromArray(fit.s);
 const scene=new T.Scene;scene.add(model);const api=createAtmosphere({scene});api.setEnvironment({name:'fort-halden',base:{meta:{b:[-100,100,-100,100]},B:{sun:[-5,7,6]},lamps:[]}});
 api.setVehicle({model,item,nodes});api.update();const stair=api.nearEquipment.getObjectByName('rolling-cockpit-access-steps'),plan=api.vehicle.accessPlan;
 assert(stair,item.id+' has boarding steps');stair.updateWorldMatrix(true,true);const toModel=model.matrixWorld.clone().invert().multiply(stair.matrixWorld),boxes=stair.userData.clearanceParts.map(b=>b.clone().applyMatrix4(toModel)),excluded=new Set;
 const canopies=nodes.filter(n=>n.part==='canopy');for(const n of canopies)n.o.traverse(o=>excluded.add(o));
 for(const box of boxes)assert.equal(intersectsAirframe(box,model,excluded),null,item.id+' stairs clear static airframe, wings, intakes and landing gear');
 stair.traverse(o=>{const a=o.geometry?.attributes.position;if(!a)return;const transform=model.matrixWorld.clone().invert().multiply(o.matrixWorld);for(let i=0;i<a.count;i++){const p=new T.Vector3().fromBufferAttribute(a,i).applyMatrix4(transform);assert(boxes.some(b=>b.clone().expandByScalar(.002).containsPoint(p)),item.id+' clearance proxy misses '+p.toArray().join(','));}});
 const expected={ 'ca-17':'port','ca-18m':'port','ca-36':'starboard','ea-ca-36':'starboard','tr-9':'starboard' }[item.id];if(expected)assert.equal(stair.userData.boardingSide,expected,item.id+' boards opposite its side hinge');
 const original=stair.position.clone();
 for(let i=0;i<=96;i++){
  for(const node of canopies)poseCanopy(node,i/96);model.updateWorldMatrix(true,true);api.update({dt:1/60});
  for(const node of canopies)for(const box of boxes)assert(!box.intersectsBox(boxInFrame(node.o,model)),item.id+' steps and handrails clear canopy at '+i+'/96');
  assert.equal(api.nearEquipment.visible,true);assert(stair.position.equals(original));
 }
 api.setEnvironment({name:'crows-rest-dusk',base:{meta:{b:[-100,100,-100,100]},B:{sun:[-5,7,6]},lamps:[]}});
 assert(api.nearEquipment.getObjectByName(stair.name).position.equals(original),'Lighting switch cannot move steps to open-canopy position');
 rows.push({id:item.id,side:stair.userData.boardingSide,x:plan.x,z:plan.z,platformHeight:plan.height,platformReach:plan.platformReach,sweepSamples:97,staticIntersection:false});
 api.dispose();const geometries=new Set,materials=new Set;model.traverse(o=>{if(o.geometry)geometries.add(o.geometry);if(o.material)materials.add(o.material)});geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());
}
assert(rows.length>=25,'Full production cockpit fleet inspected');
console.log(JSON.stringify({passed:true,cockpits:rows.length,rows,scope:'Actual production model geometry; conservative canopy boxes and exact airframe triangle/step-box intersections. No GPU screenshot acceptance claimed.'},null,2));
