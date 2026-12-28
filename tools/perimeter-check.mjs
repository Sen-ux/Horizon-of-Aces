/* Independent CPU geometry/lifecycle checks against the shipped airfield files.
   Run: node tools/perimeter-check.mjs
   This does not measure browser frame rate or certify GPU visual appearance. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import * as T from '../js/vendor/three.min.js';
import {BASES} from '../js/bases.js';
import {createTerrain} from '../js/terrain.js';
import {createBasePerimeter} from '../js/base-perimeter.js';

const root=new URL('../',import.meta.url);
const sourceMaterial=new T.MeshBasicMaterial({side:T.DoubleSide});
const natural=new Set([11,12,13]);
const foliage=/^(fir|round|birch|maple|cyp|leaves|bush)/;
const epsilon=1e-4;

function loadBase(id){
  const file=JSON.parse(fs.readFileSync(new URL('assets/bases/3d/'+id+'.json',root)));
  const bytes=zlib.gunzipSync(Buffer.from(file.gz,'base64'));
  const buffer=bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength);
  const n=new DataView(buffer).getUint32(4,true),header=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,8,n))),offset=8+n;
  const g=new T.Group,solids=[],floors=[],matrix=new T.Matrix4,point=new T.Vector3,rotation=new T.Quaternion,up=new T.Vector3(0,1,0),scale=new T.Vector3;
  for(const p of header.p){
    const geometry=new T.BufferGeometry,v=offset+p.v;
    geometry.setAttribute('position',new T.BufferAttribute(new Int16Array(buffer,v,p.n*4),4));
    geometry.setAttribute('normal',new T.BufferAttribute(new Int8Array(buffer,v+p.n*8,p.n*4),4,true));
    geometry.setAttribute('tin',new T.BufferAttribute(new Uint8Array(buffer,v+p.n*20,p.n*4),4,true));
    geometry.setIndex(new T.BufferAttribute(p.big?new Uint32Array(buffer,offset+p.x,p.i):new Uint16Array(buffer,offset+p.x,p.i),1));
    let object;
    if(p.inst){object=new T.InstancedMesh(geometry,sourceMaterial,p.inst.length);p.inst.forEach(([x,y,z,r,k],i)=>object.setMatrixAt(i,matrix.compose(point.set(x,y,z),rotation.setFromAxisAngle(up,r),scale.setScalar(k*p.sc))));}
    else{object=new T.Mesh(geometry,sourceMaterial);object.scale.set(p.sc,p.sy,p.sc);}
    object.userData.basePart=p.id;object.userData.baseAssetId=p.id;object.userData.cut=p.cut;(p.g?floors:solids).push(object);g.add(object);
  }
  g.updateMatrixWorld(true);
  return {g,solids,floors,meta:header.meta,B:BASES[id],dispose(){for(const object of [...solids,...floors]){object.geometry.dispose();object.dispose?.();}g.removeFromParent();}};
}

// The oracle reads unmodified source triangles directly, independently of the
// perimeter module's spatial index, route builder and surface sampler.
function sourceOracle(base){
  const triangles=[],boxes=[],a=new T.Vector3,b=new T.Vector3,c=new T.Vector3,instance=new T.Matrix4,matrix=new T.Matrix4;
  for(const object of base.floors){
    const {position:P,tin:C}=object.geometry.attributes,I=object.geometry.index;
    for(let i=0;i<I.count;i+=3){
      const ia=I.getX(i);a.fromBufferAttribute(P,ia).applyMatrix4(object.matrixWorld);b.fromBufferAttribute(P,I.getX(i+1)).applyMatrix4(object.matrixWorld);c.fromBufferAttribute(P,I.getX(i+2)).applyMatrix4(object.matrixWorld);
      const denominator=(b.z-c.z)*(a.x-c.x)+(c.x-b.x)*(a.z-c.z);
      if(Math.abs(denominator)<1e-8)continue;
      triangles.push({a:a.clone(),b:b.clone(),c:c.clone(),denominator,layer:Math.round(C.getW(ia)*255),minX:Math.min(a.x,b.x,c.x),maxX:Math.max(a.x,b.x,c.x),minZ:Math.min(a.z,b.z,c.z),maxZ:Math.max(a.z,b.z,c.z)});
    }
  }
  for(const object of base.solids){
    if(object.userData.basePart==='fence'&&!object.visible)continue;
    if(!object.isInstancedMesh||foliage.test(object.userData.basePart||''))continue;
    object.geometry.computeBoundingBox();
    for(let i=0;i<object.count;i++){
      object.getMatrixAt(i,instance);matrix.multiplyMatrices(object.matrixWorld,instance);
      const box=object.geometry.boundingBox.clone().applyMatrix4(matrix);
      if(box.max.y>.45)boxes.push({box,part:object.userData.basePart});
    }
  }
  function floorAt(x,z){
    let top=null;
    for(const t of triangles){
      if(x<t.minX-epsilon||x>t.maxX+epsilon||z<t.minZ-epsilon||z>t.maxZ+epsilon)continue;
      const u=((t.b.z-t.c.z)*(x-t.c.x)+(t.c.x-t.b.x)*(z-t.c.z))/t.denominator;
      const v=((t.c.z-t.a.z)*(x-t.c.x)+(t.a.x-t.c.x)*(z-t.c.z))/t.denominator;
      if(u<-epsilon||v<-epsilon||u+v>1+epsilon)continue;
      const y=u*t.a.y+v*t.b.y+(1-u-v)*t.c.y;
      if(!top||y>top.y+epsilon||Math.abs(y-top.y)<=epsilon&&!natural.has(t.layer))top={y,layer:t.layer};
    }
    return top;
  }
  const runway=new T.Box3;
  for(const t of triangles)if(t.layer===9){runway.expandByPoint(t.a);runway.expandByPoint(t.b);runway.expandByPoint(t.c);}
  return {floorAt,boxes,triangles,runway};
}

function point(value){return Array.isArray(value)?new T.Vector3(...value):value.clone();}
function xzNormal(value){return Array.isArray(value)?new T.Vector2(...value):value.clone();}
function runwayClearance(runway,p){
  if(runway.isEmpty())return Infinity;
  const width=runway.max.x-runway.min.x,depth=runway.max.z-runway.min.z;
  if(depth>width*3)return Math.max(runway.min.x-p.x,p.x-runway.max.x);
  if(width>depth*3)return Math.max(runway.min.z-p.z,p.z-runway.max.z);
  return Infinity;
}
function distanceToSpanXZ(p,span){
  const a=point(span.a),b=point(span.b),dx=b.x-a.x,dz=b.z-a.z,length=dx*dx+dz*dz;
  const fraction=length?Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.z-a.z)*dz)/length)):0;
  return Math.hypot(p.x-a.x-dx*fraction,p.z-a.z-dz*fraction);
}
function meshInventory(group){const list=[];group.traverse(o=>{if(o.isMesh)list.push(o);});return list;}
const ownedDisposals=new Map;
function trackResource(resource){if(!resource?.addEventListener||ownedDisposals.has(resource))return;ownedDisposals.set(resource,0);resource.addEventListener('dispose',()=>ownedDisposals.set(resource,ownedDisposals.get(resource)+1));}
function trackMeshes(meshes){for(const mesh of meshes){trackResource(mesh.geometry);if(mesh.isInstancedMesh)trackResource(mesh);for(const material of Array.isArray(mesh.material)?mesh.material:[mesh.material]){trackResource(material);for(const value of Object.values(material))if(value?.isTexture)trackResource(value);for(const uniform of Object.values(material.uniforms||{}))if(uniform?.value?.isTexture)trackResource(uniform.value);}}}
function finiteBounds(mesh,label){
  for(const value of mesh.geometry.attributes.position.array)assert.ok(Number.isFinite(value),label+' has finite vertices');
  if(mesh.instanceMatrix)for(const value of mesh.instanceMatrix.array)assert.ok(Number.isFinite(value),label+' has finite instance transforms');
  if(mesh.isInstancedMesh){const matrix=new T.Matrix4;for(let i=0;i<mesh.count;i++){mesh.getMatrixAt(i,matrix);assert.ok(matrix.determinant()>0,label+' keeps right-handed instance transforms');}}
  mesh.computeBoundingBox?.();mesh.computeBoundingSphere?.();
  mesh.geometry.computeBoundingBox();mesh.geometry.computeBoundingSphere();
  const bounds=mesh.boundingBox||mesh.geometry.boundingBox,sphere=mesh.boundingSphere||mesh.geometry.boundingSphere;
  assert.ok([...bounds.min.toArray(),...bounds.max.toArray(),...sphere.center.toArray(),sphere.radius].every(Number.isFinite),label+' has finite culling bounds');
  assert.equal(mesh.frustumCulled,true,label+' supports per-camera frustum culling');
}

const scene=new T.Scene,camera=new T.PerspectiveCamera(43,1.6,.1,4000),terrain=createTerrain({scene}),perimeter=createBasePerimeter({scene});
camera.position.set(-55,15,58);camera.lookAt(0,0,0);camera.updateMatrixWorld(true);
const report={scope:'CPU geometry, actual source placement, budgets and disposal; no GPU/FPS measurement',height:3.2,crownRise:.65,minimumPavementSetback:60,fielded:[],excluded:[],sampledFencePoints:0,postChecks:0,collisionSpans:0,frameBufferChecks:0};

for(const [name,definition] of Object.entries(BASES)){
  const base=loadBase(name);scene.add(base.g);scene.updateMatrixWorld(true);
  const originalFences=base.solids.filter(o=>o.userData.basePart==='fence').map(object=>({object,visible:object.visible}));
  terrain.setEnvironment({name,base});
  perimeter.setEnvironment({name,base,surfaceAt:terrain.surfaceAt});
  perimeter.update({camera,quality:0});
  if(definition.x){
    assert.equal(perimeter.group.visible,false,name+' is a proposed setting');
    assert.equal(meshInventory(perimeter.group).length,0,name+' creates no fence geometry');
    assert.equal(perimeter.getCollisionSpans().length,0,name+' creates no invisible fence collisions');
    for(const prior of originalFences)assert.equal(prior.object.visible,prior.visible,name+' keeps original proposal artwork visible');
    report.excluded.push(name);base.dispose();continue;
  }
  const stats=perimeter.stats,segments=stats.segments,posts=stats.postPlacements,gates=stats.gates,oracle=sourceOracle(base);
  assert.ok(Array.isArray(segments)&&segments.length>20,name+' has a substantial perimeter');
  assert.ok(Array.isArray(posts)&&posts.length>20,name+' has supported fence spans');
  assert.ok(Array.isArray(gates)&&gates.length>0,name+' retains an access opening');
  assert.equal(stats.height,3.2,name+' uses the enlarged security fence');
  assert.equal(stats.totalHeight,3.85,name+' includes the raised angled crown');
  assert.equal(stats.runwayClearance,60,name+' advertises the measured pavement setback');
  assert.equal(stats.wireStrands,3,name+' has three security-wire strands');
  assert.ok(stats.barbInstances>0,name+' has actual barb geometry');
  for(const prior of originalFences)assert.equal(prior.object.visible,false,name+' replaces original coarse fencing without overlap');
  const parking=base.meta.b;
  let nearestPavement=Infinity;
  const physicalSpans=[...segments,...gates.flatMap(g=>g.leaves)];
  for(const segment of physicalSpans){
    const a=point(segment.a),b=point(segment.b),length=a.distanceTo(b);
    assert.ok(length>.05&&length<8,name+' spans stay bounded');
    const count=Math.max(4,Math.ceil(length/.4));
    for(let i=0;i<=count;i++){
      const p=a.clone().lerp(b,i/count),floor=oracle.floorAt(p.x,p.z);
      assert.ok(floor,name+' fence stays on a supplied ground surface');
      assert.notEqual(floor.layer,50,name+' fence does not cross water');
      assert.notEqual(floor.layer,9,name+' fence does not cross runway asphalt');
      const outer=p.clone().add(new T.Vector3(segment.normal[0]*.75,3.85,segment.normal[1]*.75));
      // Include the wider uprights/footings and crown steel, not just the line
      // through panel centres, in the independent pavement-distance oracle.
      const clearance=Math.min(runwayClearance(oracle.runway,p)-.14,runwayClearance(oracle.runway,outer)-.052);
      nearestPavement=Math.min(nearestPavement,clearance);
      assert.ok(clearance>=60-epsilon,name+' keeps all fence and open-gate steel at least 60 m from runway pavement: '+clearance);
      assert.ok(!(p.x>parking[0]-1&&p.x<parking[1]+1&&p.z>parking[2]-1&&p.z<parking[3]+1),name+' fence clears the vehicle parking envelope');
      for(const {box,part} of oracle.boxes)assert.ok(!(p.x>box.min.x+.03&&p.x<box.max.x-.03&&p.z>box.min.z+.03&&p.z<box.max.z-.03&&box.max.y>p.y+.15),name+' fence crosses source '+part+' at '+JSON.stringify(p.toArray())+' within '+JSON.stringify([box.min.toArray(),box.max.toArray()]));
      report.sampledFencePoints++;
    }
  }
  for(const post of posts){
    const position=point(post.position),top=point(post.top),tip=point(post.tip),normal=xzNormal(post.normal),outward=new T.Vector2(tip.x-top.x,tip.z-top.z),floor=oracle.floorAt(position.x,position.z),relief=terrain.surfaceAt(position.x,position.z);
    assert.ok(floor&&floor.layer!==50,name+' post has ground support');
    const expected=relief?.height??floor.y;
    assert.ok(Math.abs(position.y-expected)<.16,name+' post follows the rendered ground height');
    assert.ok(Math.abs(top.y-position.y-3.2)<epsilon,name+' upright is 3.2 m above ground');
    assert.ok(Math.abs(tip.y-top.y-.65)<epsilon,name+' security outrigger rises 0.65 m above the upright');
    assert.ok(Math.abs(outward.dot(normal)-.75)<epsilon,name+' security outrigger reaches 0.75 m outward');
    assert.ok(Math.abs(outward.x*normal.y-outward.y*normal.x)<.04,name+' outrigger follows the outward normal');
    if(!post.gate){const [x0,x1,z0,z1]=stats.bounds;assert.ok(normal.dot(new T.Vector2(position.x-(x0+x1)/2,position.z-(z0+z1)/2))>0,name+' security overhang faces away from the compound');}
    report.postChecks++;
  }
  const collisions=perimeter.getCollisionSpans();
  assert.equal(collisions.length,physicalSpans.length,name+' every physical panel and open gate leaf has one walker collision span');
  assert.strictEqual(perimeter.getCollisionSpans(),collisions,name+' exposes cached collision data');
  for(let i=0;i<collisions.length;i++){
    const collision=collisions[i],source=physicalSpans[i];
    assert.deepEqual(collision.a,source.a,name+' collision follows the rendered start point');
    assert.deepEqual(collision.b,source.b,name+' collision follows the rendered end point');
    assert.ok(collision.bottom<=Math.min(source.a[1],source.b[1]),name+' collision reaches the ground');
    assert.ok(collision.top>=Math.max(source.a[1],source.b[1])+3.85-epsilon,name+' collision reaches the security crown');
    assert.ok(collision.radius>=.1&&collision.radius<=.2,name+' collision includes upright width without sealing the gate');
    assert.equal(collision.kind,i<segments.length?'fence':'open-gate-leaf');
  }
  report.collisionSpans+=collisions.length;
  for(const gate of gates){
    const a=point(gate.a),b=point(gate.b),center=a.clone().lerp(b,.5),length=a.distanceTo(b),direction=b.clone().sub(a),nearest=new T.Vector3;
    assert.ok(Math.abs(Math.hypot(b.x-a.x,b.z-a.z)-9)<epsilon,name+' access opening remains nine metres wide');
    assert.equal(gate.openAngle,90,name+' access leaves stay fully open');
    for(const segment of segments){
      const p=point(segment.a).lerp(point(segment.b),.5),fraction=Math.max(0,Math.min(1,p.clone().sub(a).dot(direction)/direction.lengthSq()));nearest.copy(a).addScaledVector(direction,fraction);
      assert.ok(!(p.distanceTo(nearest)<.12&&p.distanceTo(center)<length*.5-.15),name+' access opening is not sealed by a fence panel');
    }
    for(let offset=-5;offset<=5;offset+=.25){
      const p=center.clone().add(new T.Vector3(gate.normal[0]*offset,0,gate.normal[1]*offset));
      for(const collision of collisions)assert.ok(distanceToSpanXZ(p,collision)>.32+collision.radius,name+' a walker can cross the gate centre without a phantom fence collision');
    }
  }
  const meshes=meshInventory(perimeter.group);
  assert.ok(meshes.length>0);meshes.forEach(mesh=>finiteBounds(mesh,name));trackMeshes(meshes);
  const versions=meshes.map(mesh=>({mesh,matrix:mesh.instanceMatrix?.version,attributes:Object.fromEntries(Object.entries(mesh.geometry.attributes).map(([k,a])=>[k,a.version]))}));
  for(let i=0;i<120;i++)perimeter.update({camera,quality:0});
  for(const {mesh,matrix,attributes} of versions){assert.equal(mesh.instanceMatrix?.version,matrix,name+' static fencing does not upload instance transforms each frame');for(const [key,version]of Object.entries(attributes))assert.equal(mesh.geometry.attributes[key].version,version,name+' static fencing does not rewrite geometry');report.frameBufferChecks++;}
  const quality=[];
  for(let q=0;q<4;q++){perimeter.update({camera,quality:q});quality.push({level:q,draws:perimeter.stats.visibleDrawCalls,triangles:perimeter.stats.visibleTriangles});}
  assert.ok(quality[3].draws<=quality[0].draws,name+' lower detail does not add draw submissions');
  perimeter.setVisible(false);perimeter.update({camera,quality:0});assert.equal(perimeter.group.visible,false);perimeter.setVisible(true);perimeter.update({camera,quality:0});assert.equal(perimeter.group.visible,true);
  assert.strictEqual(perimeter.getCollisionSpans(),collisions,name+' render detail and visibility preserve the cached physical collisions');
  assert.equal(collisions.length,physicalSpans.length,name+' render detail does not remove walker barriers');
  report.fielded.push({name,segments:segments.length,posts:stats.posts,outriggers:posts.length,gates:gates.length,barbs:stats.barbInstances,nearestPavement:Number.isFinite(nearestPavement)?+nearestPavement.toFixed(3):null,bounds:stats.bounds,collisions:collisions.length,meshes:meshes.length,quality});
  perimeter.setEnvironment({name:'studio'});
  assert.equal(collisions.length,0,name+' location exit clears previous collision spans');
  for(const prior of originalFences)assert.equal(prior.object.visible,prior.visible,name+' restores the original fence visibility on location exit');
  base.dispose();
}
for(const name of ['studio','sky','sea','space']){perimeter.setEnvironment({name});assert.equal(perimeter.group.visible,false);assert.equal(meshInventory(perimeter.group).length,0);assert.equal(perimeter.getCollisionSpans().length,0);report.excluded.push(name);}
terrain.dispose();perimeter.dispose();perimeter.dispose();sourceMaterial.dispose();
assert.equal(perimeter.getCollisionSpans().length,0,'Disposal clears walker collision data');
assert.equal(scene.children.length,0,'Disposal leaves no terrain, perimeter or base objects');
for(const [resource,count] of ownedDisposals)assert.equal(count,1,'Each owned '+resource.type+' resource is disposed exactly once');
report.disposedResources=ownedDisposals.size;
assert.equal(report.fielded.length,12);assert.equal(report.excluded.length,7);
console.log(JSON.stringify(report,null,2));
console.log('PASS: operational scope, enlarged fence dimensions, 60 m pavement and approach clearance, actual ground/water/building clearances, relief anchoring, outward military fence tops, open-gate walker collisions, finite bounds, static buffers, quality budgets and cleanup.');
