/* Halo positions are measured from the authored emissive fixtures. Several
   old packed metadata points still use the pre-centred building origin; using
   them directly leaves glows metres away from their lamp bodies. Metadata
   supplies intensity and a budget, never the final position or ownership. */
import * as T from './vendor/three.min.js';

function emissiveFixtures(geometry){
 const p=geometry.attributes.position,c=geometry.attributes.tin,ix=geometry.index,parents=new Map,coordinates=new Map;
 if(!p||!c)return [];
 function root(i){let j=parents.get(i);while(j!==parents.get(j))j=parents.get(j);parents.set(i,j);return j;}
 for(let i=0;i<(ix?.count||p.count);i+=3){const ids=[0,1,2].map(k=>ix?ix.getX(i+k):i+k);if(Math.round(c.getW(ids[0])*255)!==40)continue;
  for(const id of ids){if(!parents.has(id))parents.set(id,id);const key=p.getX(id)+','+p.getY(id)+','+p.getZ(id);if(coordinates.has(key))parents.set(root(id),root(coordinates.get(key)));else coordinates.set(key,id);}
  for(const id of ids.slice(1))parents.set(root(id),root(ids[0]));
 }
 const components=new Map,point=new T.Vector3;
 for(const id of parents.keys()){const key=root(id);let bounds=components.get(key);if(!bounds)components.set(key,bounds=new T.Box3);bounds.expandByPoint(point.fromBufferAttribute(p,id));}
 return [...components.values()].map(bounds=>({position:bounds.getCenter(new T.Vector3),bounds}));
}

// Rectangular minimum-cost assignment. A nearest-first pass lets a row of
// displaced hangar lights steal its neighbours' fixtures and leaves the last
// lamp at the opposite end of the base. Solve the bounded layout together.
function assignment(cost,rows,columns){
 const u=new Float64Array(rows+1),v=new Float64Array(columns+1),p=new Int32Array(columns+1),way=new Int32Array(columns+1);
 for(let i=1;i<=rows;i++){
  p[0]=i;let j0=0;const minimum=new Float64Array(columns+1).fill(Infinity),used=new Uint8Array(columns+1);
  do{used[j0]=1;const i0=p[j0];let delta=Infinity,j1=0;
   for(let j=1;j<=columns;j++)if(!used[j]){const next=cost[(i0-1)*columns+j-1]-u[i0]-v[j];if(next<minimum[j]){minimum[j]=next;way[j]=j0;}if(minimum[j]<delta){delta=minimum[j];j1=j;}}
   for(let j=0;j<=columns;j++)if(used[j]){u[p[j]]+=delta;v[j]-=delta;}else minimum[j]-=delta;j0=j1;
  }while(p[j0]);
  do{const j1=way[j0];p[j0]=p[j1];j0=j1;}while(j0);
 }
 const result=[];for(let j=1;j<=columns;j++)if(p[j])result.push([p[j]-1,j-1]);return result;
}

export function createFixtureLights({group,solids=[],metadata=[],geometry=null}={}){
 const owners=new Map,cache=new Map,fixtures=[],lamps=[],sourceLamps=[],matches=[];
 const inverse=new T.Matrix4,local=new T.Matrix4,instance=new T.Matrix4,transform=new T.Matrix4;
 const stats={metadata:metadata.length,total:0,corrected:0,unmatched:0,hidden:0,owners:0,maximumCorrection:0};let disposed=false;
 group?.updateWorldMatrix(true,true);if(group)inverse.copy(group.matrixWorld).invert();
 for(const source of solids){
  // These source floodlight towers have always used their modelled lenses;
  // they were never part of the separate packed halo/shaft budget.
  if(/^(mast|mastlow|pole|high)$/.test(source.userData.basePart||''))continue;
  let components=cache.get(source.geometry);if(!components)cache.set(source.geometry,components=emissiveFixtures(source.geometry));if(!components.length)continue;
  source.updateWorldMatrix(true,false);local.multiplyMatrices(inverse,source.matrixWorld);
  for(let index=0;index<(source.isInstancedMesh?source.count:1);index++){
   if(source.isInstancedMesh){source.getMatrixAt(index,instance);transform.multiplyMatrices(local,instance);}else transform.copy(local);
   for(const component of components)fixtures.push({source,index:source.isInstancedMesh?index:-1,local:component.position,position:component.position.clone().applyMatrix4(transform)});
  }
 }
 // Retain the closest complete intensity assignment. The strong height term
 // keeps a runway marker distinct from a nearby roof light. Every assigned
 // point is subsequently snapped to its real fixture, with one glow per body.
 const rows=Math.min(metadata.length,fixtures.length),columns=Math.max(metadata.length,fixtures.length),swapped=metadata.length>fixtures.length,cost=new Float64Array(rows*columns),assigned=new Map;
 for(let row=0;row<rows;row++)for(let column=0;column<columns;column++){const l=metadata[swapped?column:row],p=fixtures[swapped?row:column].position,dx=l[0]-p.x,dy=l[1]-p.y,dz=l[2]-p.z;cost[row*columns+column]=dx*dx+64*dy*dy+dz*dz;}
 for(const [row,column]of assignment(cost,rows,columns)){const i=swapped?column:row,j=swapped?row:column,l=metadata[i],p=fixtures[j].position;assigned.set(j,{i,distance:Math.hypot(l[0]-p.x,l[1]-p.y,l[2]-p.z)});}
 for(let j=0;j<fixtures.length;j++){
  const pair=assigned.get(j);if(!pair)continue;const fixture=fixtures[j],p=fixture.position,index=lamps.length,value=[p.x,p.y,p.z,metadata[pair.i][3]];lamps.push(value);sourceLamps.push(value.slice());matches.push(fixture);
  let instances=owners.get(fixture.source);if(!instances)owners.set(fixture.source,instances=new Map);let indices=instances.get(fixture.index);if(!indices)instances.set(fixture.index,indices=[]);indices.push(index);
  if(pair.distance>.1)stats.corrected++;stats.maximumCorrection=Math.max(stats.maximumCorrection,pair.distance);
 }
 stats.total=lamps.length;stats.unmatched=metadata.length-lamps.length;stats.owners=[...owners.values()].reduce((n,m)=>n+m.size,0);cache.clear();
 if(geometry){geometry.setAttribute('position',new T.Float32BufferAttribute(lamps.flatMap(l=>l.slice(0,3)),3));geometry.setAttribute('s',new T.Float32BufferAttribute(lamps.map(l=>l[3]),1));}
 function setInstanceVisible(source,index,visible){
  if(disposed)return false;const indices=owners.get(source)?.get(index);if(!indices)return false;let changed=false;
  for(const i of indices){const value=visible?sourceLamps[i][3]:0;if(lamps[i][3]===value)continue;stats.hidden+=visible?-1:1;lamps[i][3]=value;geometry?.attributes.s.setX(i,value);changed=true;}if(changed&&geometry)geometry.attributes.s.needsUpdate=true;return changed;
 }
 return {lamps,stats,sourceLamps,setInstanceVisible,ownerAt(index){const owner=matches[index];return owner?{source:owner.source,index:owner.index,local:owner.local.clone()}:null;},dispose(){if(disposed)return;disposed=true;owners.clear();matches.length=0;}};
}
