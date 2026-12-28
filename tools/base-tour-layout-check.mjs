/* Executes the real walker against all fielded layouts, generated terrain,
   source/living colliders and security-fence access openings. CPU checks only. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import * as T from '../js/vendor/three.min.js';
import {BASES} from '../js/bases.js';
import {createTerrain} from '../js/terrain.js';
import {createLivingAirfield} from '../js/living-airfield.js';
import {createBasePerimeter} from '../js/base-perimeter.js';
import {createBaseTour} from '../js/base-tour.js';

// Only geometry is used by this check. A minimal source ShaderMaterial allows
// living-airfield's tree-material hook to run without creating a renderer.
const sourceMaterial=new T.ShaderMaterial({vertexShader:'void main(){vec4 p=vec4(position,1.);vec3 n=normal;p=modelMatrix*p;gl_Position=projectionMatrix*viewMatrix*p;}',fragmentShader:'void main(){gl_FragColor=vec4(1.);}'});
function loadBase(id){
 const file=JSON.parse(fs.readFileSync(new URL('../assets/bases/3d/'+id+'.json',import.meta.url))),bytes=zlib.gunzipSync(Buffer.from(file.gz,'base64')),buffer=bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),n=new DataView(buffer).getUint32(4,true),header=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,8,n))),offset=8+n,g=new T.Group,solids=[],floors=[],matrix=new T.Matrix4,position=new T.Vector3,rotation=new T.Quaternion,up=new T.Vector3(0,1,0),scale=new T.Vector3;
 for(const p of header.p){const geometry=new T.BufferGeometry,v=offset+p.v;geometry.setAttribute('position',new T.BufferAttribute(new Int16Array(buffer,v,p.n*4),4));geometry.setAttribute('normal',new T.BufferAttribute(new Int8Array(buffer,v+p.n*8,p.n*4),4,true));geometry.setAttribute('tin',new T.BufferAttribute(new Uint8Array(buffer,v+p.n*20,p.n*4),4,true));geometry.setIndex(new T.BufferAttribute(p.big?new Uint32Array(buffer,offset+p.x,p.i):new Uint16Array(buffer,offset+p.x,p.i),1));let object;
  if(p.inst){object=new T.InstancedMesh(geometry,sourceMaterial,p.inst.length);p.inst.forEach(([x,y,z,r,k],i)=>object.setMatrixAt(i,matrix.compose(position.set(x,y,z),rotation.setFromAxisAngle(up,r),scale.setScalar(k*p.sc))));}else{object=new T.Mesh(geometry,sourceMaterial);object.scale.set(p.sc,p.sy,p.sc);}object.userData.basePart=p.id;object.userData.cut=p.cut;(p.g?floors:solids).push(object);g.add(object);
 }g.updateMatrixWorld(true);return {g,solids,floors,meta:header.meta,B:BASES[id],dispose(){for(const o of [...solids,...floors]){o.geometry.dispose();o.dispose?.();}g.removeFromParent();}};
}
const results=[];let samples=0;
for(const [name,definition]of Object.entries(BASES)){
 if(definition.x)continue;
 const scene=new T.Scene,base=loadBase(name);scene.add(base.g);const terrain=createTerrain({scene}),living=createLivingAirfield({scene}),perimeter=createBasePerimeter({scene});terrain.setEnvironment({name,base});living.setEnvironment({name,base,surfaceAt:terrain.surfaceAt});perimeter.setEnvironment({name,base,surfaceAt:terrain.surfaceAt});
 const camera=new T.PerspectiveCamera(66,1.7,.055,4200),tour=createBaseTour({camera,sampleFloor:terrain.sampleFloor,surfaceAt:terrain.surfaceAt,getColliders:()=>[...terrain.getColliders(),...living.getColliders()],getCollisionSpans:perimeter.getCollisionSpans,bindKeyboard:false});tour.setEnvironment({bounds:new T.Box3(new T.Vector3(-1500,-80,-1500),new T.Vector3(1500,800,1500)),spawn:[0,0,28]});
 assert(tour.enter({spawn:[0,0,28]}),name+' has a safe first-person start');const start=tour.state.position.clone();let travelled=0;
 for(let i=0;i<8;i++){tour.enter({spawn:start,yaw:i*Math.PI/4});tour.setInput({forward:1});for(let j=0;j<90;j++){tour.update(1/60);samples++;const p=tour.state.position,s=terrain.sampleFloor(p.x,p.z);assert(s&&s.layer!==50,name+' stays supported on land');assert(Math.abs(camera.position.y-p.y-1.7)<1e-7,name+' eye height');assert([...p.toArray()].every(Number.isFinite));}travelled+=tour.state.distance;}
 assert(travelled>12,name+' start has a usable walking route');
 let crossed=0;for(const gate of perimeter.stats.gates){const center=new T.Vector3(...gate.center),normal=new T.Vector3(gate.normal[0],0,gate.normal[1]),inside=center.clone().addScaledVector(normal,-2);tour.enter({spawn:inside,yaw:Math.atan2(-normal.x,-normal.z)});assert(tour.state.position.distanceTo(inside)<.5,name+' gate has a safe inner approach');tour.setInput({forward:1});for(let j=0;j<132;j++)tour.update(1/60);const progress=tour.state.position.clone().sub(center).dot(normal);assert(progress>2.8,name+' actual walker passes the service-gate aperture');crossed++;}
 results.push({name,start:start.toArray().map(v=>+v.toFixed(3)),sourceColliders:terrain.getColliders().length,livingColliders:living.getColliders().length,fenceSpans:perimeter.getCollisionSpans().length,shortRouteMetres:+travelled.toFixed(2),gatesCrossed:crossed});
 tour.dispose();perimeter.dispose();living.dispose();terrain.dispose();base.dispose();assert.equal(scene.children.length,0,name+' cleans up every owned group');
}
assert.equal(results.length,12);sourceMaterial.dispose();console.log(JSON.stringify({passed:results.length,walkingSamples:samples,layouts:results},null,2));console.log('PASS: all twelve fielded layouts have supported walking starts, traversable nearby routes, real open-gate crossings and clean teardown.');
