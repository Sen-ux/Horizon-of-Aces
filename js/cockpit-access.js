/* Parked boarding steps clear the actual canopy animation and airframe.
   All calculations use model space, so a parked heading does not change sides. */
import * as T from './vendor/three.min.js';
const cv=a=>new T.Vector3(a[0],a[2],-a[1]);
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
function localBox(object,frame){
 frame.updateWorldMatrix(true,true);const inverse=frame.matrixWorld.clone().invert(),box=new T.Box3,m=new T.Matrix4;
 object.traverse(o=>{if(!o.isMesh||!o.geometry?.attributes.position||o.userData.k==='plume')return;o.geometry.computeBoundingBox();m.multiplyMatrices(inverse,o.matrixWorld);box.union(o.geometry.boundingBox.clone().applyMatrix4(m));});return box;
}

export function poseCanopy(node,fraction){
 const o=node.o,u=node.u||o.userData,base=node.accessRest,axis=node.ax||u.axis&&cv(u.axis).normalize();
 o.position.copy(base.position);o.quaternion.copy(base.quaternion);o.scale.copy(base.scale);
 if(node.kind==='hinge'&&axis){
  const lift=u.rise?Math.min(1,fraction/.10):0;
  if(u.rise)o.position.addScaledVector(cv(u.rise),lift);
  const turn=u.rise?Math.max(0,fraction-.10)/.90:fraction;
  o.quaternion.setFromAxisAngle(axis,(u.angle||0)*Math.PI/180*turn).multiply(base.quaternion);
 }else if(node.kind==='slide'&&u.path?.length>=6){
  const P=u.path;let i=3;while(i<P.length-3&&P[i]<fraction)i+=3;
  const k=clamp((fraction-P[i-3])/Math.max(1e-6,P[i]-P[i-3]),0,1);
  o.position.y+=P[i-1]+(P[i+2]-P[i-1])*k;
  o.position.z-=P[i-2]+(P[i+1]-P[i-2])*k;
 }
}

// Clip a triangle to the narrow boarding corridor; a wing or intake elsewhere
// must not push the steps metres away from the cockpit.
function clip(poly,axis,value,greater){
 const out=[];for(let i=0;i<poly.length;i++){
  const a=poly[i],b=poly[(i+1)%poly.length],da=(a[axis]-value)*(greater?1:-1),db=(b[axis]-value)*(greater?1:-1);
  if(da>=0)out.push(a);
  if((da>=0)!==(db>=0)){const t=da/(da-db);out.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t]);}
 }return out;
}
function corridorEdge(meshes,z,height,side,minY=.015){
 let edge=side<0?Infinity:-Infinity;
 for(const mesh of meshes){
  const b=mesh.bounds;if(b.max.z<z-.50||b.min.z>z+.50||b.max.y<minY||b.min.y>height+.82)continue;
  const p=mesh.points,indices=mesh.indices,count=indices?indices.count:p.length/3;
  for(let i=0;i<count;i+=3){
   let poly=[];for(let k=0;k<3;k++){const at=(indices?indices.getX(i+k):i+k)*3;poly.push([p[at],p[at+1],p[at+2]]);}
   if(poly.every(a=>a[2]<z-.50)||poly.every(a=>a[2]>z+.50)||poly.every(a=>a[1]<minY)||poly.every(a=>a[1]>height+.82))continue;
   for(const [axis,value,greater]of [[2,z-.50,true],[2,z+.50,false],[1,minY,true],[1,height+.82,false]]){poly=clip(poly,axis,value,greater);if(!poly.length)break;}
   for(const a of poly)edge=side<0?Math.min(edge,a[0]):Math.max(edge,a[0]);
  }
 }return edge;
}

export function planCockpitAccess(model,nodes){
 const canopies=nodes.filter(n=>n.o&&(/canopy/i.test(n.grp||'')||/canopy/i.test(n.label||'')||/canopy/i.test(n.o.name))&&['hinge','slide'].includes(n.kind));
 if(!canopies.length)return null;
 const saved=canopies.map(n=>({n,position:n.o.position.clone(),quaternion:n.o.quaternion.clone(),scale:n.o.scale.clone()}));
 for(const n of canopies)n.accessRest??={position:(n.p1||n.o.position).clone(),quaternion:(n.q0||n.o.quaternion).clone(),scale:n.o.scale.clone()};
 let closed,sweep=[];
 try{
  canopies.forEach(n=>poseCanopy(n,0));model.updateWorldMatrix(true,true);
  closed=new T.Box3;for(const n of canopies)closed.union(localBox(n.o,model));
  for(let sample=0;sample<=48;sample++){
   canopies.forEach(n=>poseCanopy(n,sample/48));model.updateWorldMatrix(true,true);
   for(const n of canopies)sweep.push(localBox(n.o,model).expandByScalar(.09));
  }
 }finally{for(const s of saved){s.n.o.position.copy(s.position);s.n.o.quaternion.copy(s.quaternion);s.n.o.scale.copy(s.scale);}model.updateWorldMatrix(true,true);}
 if(closed.isEmpty())return null;
 const centre=closed.getCenter(new T.Vector3),height=clamp(closed.min.y-.11,.8,4.8),inverse=model.matrixWorld.clone().invert(),matrix=new T.Matrix4,point=new T.Vector3;
 const descendants=new Set;for(const n of canopies)n.o.traverse(o=>descendants.add(o));
 const meshes=[];
 model.traverse(o=>{
  if(!o.isMesh||descendants.has(o)||o.userData.k==='plume'||!o.geometry?.attributes.position||!o.visible)return;
  const a=o.geometry.attributes.position,points=new Float32Array(a.count*3),bounds=new T.Box3;matrix.multiplyMatrices(inverse,o.matrixWorld);
  for(let i=0;i<a.count;i++){point.fromBufferAttribute(a,i).applyMatrix4(matrix);point.toArray(points,i*3);bounds.expandByPoint(point);}
  meshes.push({points,indices:o.geometry.index,bounds});
 });
 const hinges=canopies.filter(n=>n.kind==='hinge'&&Math.abs((n.ax||cv(n.u?.axis||n.o.userData.axis||[1,0,0])).z)>.65);
 // A lateral hinge occupies one side: board at the opposite, opening edge.
 let side=-1;
 if(hinges.length===1){const pivot=hinges[0].o.parent.localToWorld(hinges[0].accessRest.position.clone()).applyMatrix4(inverse);if(Math.abs(pivot.x-centre.x)>.10)side=Math.sign(centre.x-pivot.x);}
 const candidates=[],range=closed.max.z-closed.min.z;
 for(const offset of [0,.18,-.18,.32,-.32,.42,-.42,.48,-.48,.5+.12/range,-.5-.12/range]){
  const z=centre.z+range*offset;
  let boundary=corridorEdge(meshes,z,height,side);
  if(!Number.isFinite(boundary))boundary=side<0?closed.min.x:closed.max.x;
  const bodyEdge=boundary;
  for(const b of sweep)if(b.max.z>=z-.50&&b.min.z<=z+.50&&b.min.y<=height+.82&&b.max.y>=.015)boundary=side<0?Math.min(boundary,b.min.x):Math.max(boundary,b.max.x);
  const origin=boundary+side*.53;
  const edge=side<0?closed.min.x:closed.max.x;
  const score=Math.abs(origin-side*.16-edge)+Math.abs(z-centre.z)*.35;
  candidates.push({x:origin,z,height,side,rotation:side<0?0:Math.PI,boundary,bodyEdge,score});
 }
 candidates.sort((a,b)=>a.score-b.score);
 const plan=candidates[0];
 let upper=corridorEdge(meshes,plan.z,height,side,height-.055);
 if(!Number.isFinite(upper))upper=side<0?closed.min.x:closed.max.x;
 for(const b of sweep)if(b.max.z>=plan.z-.50&&b.min.z<=plan.z+.50&&b.min.y<=height+.82&&b.max.y>=height-.055)upper=side<0?Math.min(upper,b.min.x):Math.max(upper,b.max.x);
 const platformReach=clamp(side*(plan.x-upper)-.13,.40,1.60);
 return {...plan,platformReach,clearance:.13,closed,sweep,canopies:canopies.map(n=>n.o.name)};
}
