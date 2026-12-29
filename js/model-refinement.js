import * as T from './vendor/three.min.js';

/* Geometry work is deliberately local: keep authored creases, UV seams,
   silhouettes, livery atlases and mechanism pivots. Airfield equipment uses
   these small reusable profiles instead of scaling a handful of plain boxes. */
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const finish=g=>{g.computeBoundingBox();g.computeBoundingSphere();return g;};

export function roundedBoxGeometry(size,radius=.04){
  const half=size.map(v=>v*.5),r=Math.min(radius,...half.map(v=>v*.45));
  const coords=half.map(h=>[-h,-h+r*.5,-h+r,h-r,h-r*.5,h]);
  const positions=[],normals=[],uv=[],indices=[];
  const faces=[[0,1,2,1],[0,2,1,-1],[1,2,0,1],[1,0,2,-1],[2,0,1,1],[2,1,0,-1]];
  for(const [axis,u,v,sign] of faces){
    const start=positions.length/3;
    for(let j=0;j<6;j++)for(let i=0;i<6;i++){
      const p=[0,0,0];p[axis]=half[axis]*sign;p[u]=coords[u][i];p[v]=coords[v][j];
      const c=p.map((x,k)=>clamp(x,-half[k]+r,half[k]-r));
      const n=p.map((x,k)=>x-c[k]),length=Math.hypot(...n);for(let k=0;k<3;k++)n[k]/=length;
      positions.push(...p.map((x,k)=>c[k]+n[k]*r));normals.push(...n);uv.push((p[u]/size[u])+.5,(p[v]/size[v])+.5);
    }
    for(let j=0;j<5;j++)for(let i=0;i<5;i++){
      const a=start+j*6+i,b=a+1,c=a+7,d=a+6;indices.push(a,b,c,a,c,d);
    }
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setAttribute('normal',new T.Float32BufferAttribute(normals,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(indices);return finish(g);
}

/* A convex chamfered cross-section, swept through measured body stations.
   Each station is [z, halfWidth, bottom, top, cornerRadius]. */
export function bodyLoftGeometry(stations){
  const rings=stations.map(([z,w,b,t,c])=>{c=Math.min(c,w*.3,(t-b)*.35);return [[-w+c,b,z],[w-c,b,z],[w,b+c,z],[w,t-c,z],[w-c,t,z],[-w+c,t,z],[-w,t-c,z],[-w,b+c,z]];});
  const p=[],uv=[];const tri=(a,b,c)=>{p.push(...a,...b,...c);for(const q of[a,b,c])uv.push(q[0],q[1]+q[2]);};
  for(let k=0;k<rings.length-1;k++)for(let i=0;i<8;i++){const j=(i+1)%8;tri(rings[k][i],rings[k+1][j],rings[k+1][i]);tri(rings[k][i],rings[k][j],rings[k+1][j]);}
  for(const [ring,reverse] of [[rings[0],true],[rings.at(-1),false]])for(let i=1;i<7;i++){if(reverse)tri(ring[0],ring[i+1],ring[i]);else tri(ring[0],ring[i],ring[i+1]);}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeVertexNormals();return finish(g);
}

/* Revolve a closed axial/radial profile around X. Width and radius remain one
   so a single cached tyre can serve multiple support-wheel sizes. */
export function tyreProfileGeometry(segments=32){
  const profile=[[-.50,.52],[-.54,.64],[-.50,.82],[-.42,.95],[-.27,1],[.27,1],[.42,.95],[.50,.82],[.54,.64],[.50,.52]];
  const p=[],n=[],uv=[],index=[];
  for(let j=0;j<profile.length;j++){
    const a=profile[(j+profile.length-1)%profile.length],b=profile[(j+1)%profile.length],dx=b[0]-a[0],dr=b[1]-a[1],len=Math.hypot(dx,dr);
    for(let i=0;i<=segments;i++){const angle=i/segments*Math.PI*2,c=Math.cos(angle),s=Math.sin(angle);p.push(profile[j][0],profile[j][1]*c,profile[j][1]*s);n.push(-dr/len,dx/len*c,dx/len*s);uv.push(i/segments,j/(profile.length-1));}
  }
  for(let j=0;j<profile.length;j++)for(let i=0;i<segments;i++){const a=j*(segments+1)+i,b=((j+1)%profile.length)*(segments+1)+i;index.push(a,a+1,b,a+1,b+1,b);}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('normal',new T.Float32BufferAttribute(n,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(index);return finish(g);
}

export function routedTubeGeometry(points,radius=.02,{radialSegments=8,subdivisions=4}={}){
  const input=points.map(p=>new T.Vector3(...p)),path=[];
  for(let i=0;i<input.length-1;i++)for(let j=0;j<subdivisions;j++){
    const a=input[Math.max(0,i-1)],b=input[i],c=input[i+1],d=input[Math.min(input.length-1,i+2)],t=j/subdivisions,t2=t*t,t3=t2*t;
    const q=new T.Vector3();for(const k of['x','y','z'])q[k]=.5*((2*b[k])+(-a[k]+c[k])*t+(2*a[k]-5*b[k]+4*c[k]-d[k])*t2+(-a[k]+3*b[k]-3*c[k]+d[k])*t3);path.push(q);
  }
  path.push(input.at(-1).clone());const p=[],n=[],uv=[],index=[];
  let previous=new T.Vector3(0,1,0);
  for(let j=0;j<path.length;j++){
    const tangent=path[Math.min(path.length-1,j+1)].clone().sub(path[Math.max(0,j-1)]).normalize();
    if(Math.abs(previous.dot(tangent))>.95)previous=new T.Vector3(1,0,0);
    const u=previous.clone().addScaledVector(tangent,-previous.dot(tangent)).normalize(),v=new T.Vector3().crossVectors(tangent,u).normalize();previous=u;
    for(let i=0;i<=radialSegments;i++){const a=i/radialSegments*Math.PI*2,normal=u.clone().multiplyScalar(Math.cos(a)).addScaledVector(v,Math.sin(a));p.push(...path[j].clone().addScaledVector(normal,radius).toArray());n.push(...normal.toArray());uv.push(i/radialSegments,j/(path.length-1));}
  }
  for(let j=0;j<path.length-1;j++)for(let i=0;i<radialSegments;i++){const a=j*(radialSegments+1)+i,b=a+radialSegments+1;index.push(a,a+1,b,a+1,b+1,b);}
  // Ends are buried in connectors or mounting pads; leaving them open avoids
  // coplanar caps and saves triangles on these closed-looking assemblies.
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('normal',new T.Float32BufferAttribute(n,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(index);return finish(g);
}

/* One conforming pass on measured coarse smooth curves. Original vertices,
   intake lips, armour/wing creases and mechanism axes never move. A curved
   midpoint is admitted only when both adjoining faces share the authored
   smooth normals, or its displacement lies in an adjoining flat cap plane.
   Each side of a UV seam receives its own interpolated UV, at the same point. */
const edgeKey=(a,b)=>a<b?a+':'+b:b+':'+a;
function curvedEdges(mesh,toModel,{minAngle=8,minError=.0015,maxError=.004,mpu=1}={}){
  const g=mesh.geometry,p=g.attributes.position,n=g.attributes.normal,ix=g.index,count=p.count;
  const pos=new Float64Array(count*3),normal=new Float64Array(count*3),ids=new Uint32Array(count),weld=new Map(),faces=new Float32Array(ix.count);
  const bounds=[Infinity,Infinity,Infinity,-Infinity,-Infinity,-Infinity];
  for(let i=0;i<count;i++){
    const k=i*3,x=p.getX(i),y=p.getY(i),z=p.getZ(i);pos.set([x,y,z],k);const key=x+','+y+','+z;let id=weld.get(key);if(id===undefined){id=weld.size;weld.set(key,id);}ids[i]=id;
    const nx=n.getX(i),ny=n.getY(i),nz=n.getZ(i),length=Math.hypot(nx,ny,nz)||1;normal.set([nx/length,ny/length,nz/length],k);
    bounds[0]=Math.min(bounds[0],x);bounds[1]=Math.min(bounds[1],y);bounds[2]=Math.min(bounds[2],z);bounds[3]=Math.max(bounds[3],x);bounds[4]=Math.max(bounds[4],y);bounds[5]=Math.max(bounds[5],z);
  }
  const matrix=toModel.elements,metric=(x,y,z)=>Math.hypot(matrix[0]*x+matrix[4]*y+matrix[8]*z,matrix[1]*x+matrix[5]*y+matrix[9]*z,matrix[2]*x+matrix[6]*y+matrix[10]*z)*mpu;
  const candidates=new Map(),minimumDot=Math.cos(28*Math.PI/180),maximumDot=Math.cos(minAngle*Math.PI/180);
  const dot=(a,b)=>normal[a]*normal[b]+normal[a+1]*normal[b+1]+normal[a+2]*normal[b+2];
  const offer=(a,b,f)=>{
    let pa=ids[a],pb=ids[b];if(pa===pb)return;if(pa>pb){[a,b]=[b,a];[pa,pb]=[pb,pa];}
    const ai=a*3,bi=b*3,dotAB=dot(ai,bi);if(dotAB<minimumDot||dotAB>maximumDot)return;
    const key=edgeKey(pa,pb);if(candidates.has(key))return;
    const dx=pos[bi]-pos[ai],dy=pos[bi+1]-pos[ai+1],dz=pos[bi+2]-pos[ai+2],length=metric(dx,dy,dz);if(length<.012||length>6)return;
    const da=normal[ai]*dx+normal[ai+1]*dy+normal[ai+2]*dz,db=normal[bi]*dx+normal[bi+1]*dy+normal[bi+2]*dz;
    const delta=[(normal[bi]*db-normal[ai]*da)*.125,(normal[bi+1]*db-normal[ai+1]*da)*.125,(normal[bi+2]*db-normal[ai+2]*da)*.125],error=metric(...delta);
    if(error<minError||error>maxError||error>length*.065)return;
    if(Math.min(normal[ai]*faces[f]+normal[ai+1]*faces[f+1]+normal[ai+2]*faces[f+2],normal[bi]*faces[f]+normal[bi+1]*faces[f+1]+normal[bi+2]*faces[f+2])<.85)return;
    const midpoint=delta.map((d,c)=>clamp((pos[ai+c]+pos[bi+c])*.5+d,bounds[c],bounds[c+3]));
    candidates.set(key,{key,a,b,midpoint,delta,error,incidents:[]});
  };
  for(let k=0;k<ix.count;k+=3){
    const a=ix.getX(k),b=ix.getX(k+1),c=ix.getX(k+2),ai=a*3,bi=b*3,ci=c*3,ax=pos[bi]-pos[ai],ay=pos[bi+1]-pos[ai+1],az=pos[bi+2]-pos[ai+2],bx=pos[ci]-pos[ai],by=pos[ci+1]-pos[ai+1],bz=pos[ci+2]-pos[ai+2],nx=ay*bz-az*by,ny=az*bx-ax*bz,nz=ax*by-ay*bx,length=Math.hypot(nx,ny,nz);
    if(length<1e-16)continue;faces[k]=nx/length;faces[k+1]=ny/length;faces[k+2]=nz/length;offer(a,b,k);offer(b,c,k);offer(c,a,k);
  }
  if(!candidates.size)return {g,mesh,ids,candidates:[]};
  // Only candidate edges need adjacency objects. A second compact pass counts
  // every face, including non-manifold or hard-edge neighbours rejected above.
  for(let k=0;k<ix.count;k+=3)for(let j=0;j<3;j++){
    let a=ix.getX(k+j),b=ix.getX(k+(j+1)%3);if(ids[a]>ids[b])[a,b]=[b,a];const e=candidates.get(edgeKey(ids[a],ids[b]));if(e&&e.incidents.length<3)e.incidents.push([a,b,k]);
  }
  const safe=[];
  for(const e of candidates.values()){
    if(e.incidents.length!==2)continue;let valid=true;
    for(const[a,b,f]of e.incidents){
      const ai=a*3,bi=b*3;if(Math.min(normal[ai]*faces[f]+normal[ai+1]*faces[f+1]+normal[ai+2]*faces[f+2],normal[bi]*faces[f]+normal[bi+1]*faces[f+1]+normal[bi+2]*faces[f+2])<.7){valid=false;break;}
      if(dot(a*3,e.a*3)>.9998&&dot(b*3,e.b*3)>.9998)continue;
      // A circular rim may meet a flat end cap. Its cap remains exactly planar;
      // sharp intake corners cannot pass this tangent-plane check.
      const planar=dot(a*3,b*3)>.9999,normalError=Math.abs(e.delta[0]*faces[f]+e.delta[1]*faces[f+1]+e.delta[2]*faces[f+2]);
      if(!planar||normalError>Math.hypot(...e.delta)*.002){valid=false;break;}
    }
    if(valid)safe.push(e);
  }
  safe.sort((a,b)=>b.error-a.error||a.key.localeCompare(b.key));return {g,mesh,ids,candidates:safe};
}
function guardSlivers({g,ids},selected){
  const p=g.attributes.position,ix=g.index,n=g.attributes.normal;
  const point=i=>[p.getX(i),p.getY(i),p.getZ(i)];
  const normal=i=>[n.getX(i),n.getY(i),n.getZ(i)];
  const cross=(a,b,c)=>{const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2],u=c[0]-a[0],v=c[1]-a[1],w=c[2]-a[2];return[y*w-z*v,z*u-x*w,x*v-y*u];};
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const add=(a,b)=>a.map((x,i)=>x+b[i]);
  // Reject a whole affected face when curvature would overturn a very thin
  // source bevel. Recheck after removals because neighbouring masks change.
  let again=true;
  while(again){again=false;
    for(let k=0;k<ix.count;k+=3){
      const a=ix.getX(k),b=ix.getX(k+1),c=ix.getX(k+2),keys=[edgeKey(ids[a],ids[b]),edgeKey(ids[b],ids[c]),edgeKey(ids[c],ids[a])],es=keys.map(key=>selected.get(key)),mask=(es[0]?1:0)|(es[1]?2:0)|(es[2]?4:0);if(!mask)continue;
      const pp=[point(a),point(b),point(c),es[0]?.midpoint,es[1]?.midpoint,es[2]?.midpoint],nn=[normal(a),normal(b),normal(c)];nn.push(add(nn[0],nn[1]),add(nn[1],nn[2]),add(nn[2],nn[0]));
      const triangles=mask===1?[[0,3,2],[3,1,2]]:mask===2?[[1,4,0],[4,2,0]]:mask===4?[[2,5,1],[5,0,1]]:mask===3?[[1,4,3],[0,3,2],[3,4,2]]:mask===5?[[0,3,5],[3,1,2],[3,2,5]]:mask===6?[[2,5,4],[0,1,5],[1,4,5]]:[[0,3,5],[3,1,4],[5,4,2],[3,4,5]];
      const original=cross(pp[0],pp[1],pp[2]),area=dot(original,original);
      if(triangles.some(([a,b,c])=>{const face=cross(pp[a],pp[b],pp[c]);return dot(face,original)<=area*.0001||dot(face,add(add(nn[a],nn[b]),nn[c]))<=0;})){
        for(const key of keys)selected.delete(key);again=true;
      }
    }
  }
  return selected;
}
function splitCurves({g,ids},selected){
  const attributes=Object.entries(g.attributes).filter(([key])=>key!=='tangent'),out=new Map(attributes.map(([key,a])=>[key,Array.from({length:a.count*a.itemSize},(_,k)=>a.getComponent(Math.floor(k/a.itemSize),k%a.itemSize))]));
  const ix=g.index,newIndices=[],midpoints=new Map();let count=g.attributes.position.count;
  const midpoint=(a,b,e)=>{
    const key=edgeKey(a,b);if(midpoints.has(key))return midpoints.get(key);const id=count++;midpoints.set(key,id);
    for(const[name,attr]of attributes){const values=out.get(name);if(name==='position'){values.push(...e.midpoint);for(let c=3;c<attr.itemSize;c++)values.push((attr.getComponent(a,c)+attr.getComponent(b,c))*.5);}else if(name==='normal'){let x=attr.getX(a)+attr.getX(b),y=attr.getY(a)+attr.getY(b),z=attr.getZ(a)+attr.getZ(b),length=Math.hypot(x,y,z)||1;values.push(x/length,y/length,z/length);for(let c=3;c<attr.itemSize;c++)values.push((attr.getComponent(a,c)+attr.getComponent(b,c))*.5);}else for(let c=0;c<attr.itemSize;c++)values.push((attr.getComponent(a,c)+attr.getComponent(b,c))*.5);}
    return id;
  };
  for(let k=0;k<ix.count;k+=3){
    const a=ix.getX(k),b=ix.getX(k+1),c=ix.getX(k+2),ab=selected.get(edgeKey(ids[a],ids[b])),bc=selected.get(edgeKey(ids[b],ids[c])),ca=selected.get(edgeKey(ids[c],ids[a]));
    const x=ab?midpoint(a,b,ab):-1,y=bc?midpoint(b,c,bc):-1,z=ca?midpoint(c,a,ca):-1,mask=(ab?1:0)|(bc?2:0)|(ca?4:0);
    if(mask===0)newIndices.push(a,b,c);
    else if(mask===1)newIndices.push(a,x,c,x,b,c);
    else if(mask===2)newIndices.push(b,y,a,y,c,a);
    else if(mask===4)newIndices.push(c,z,b,z,a,b);
    else if(mask===3)newIndices.push(b,y,x,a,x,c,x,y,c);
    else if(mask===5)newIndices.push(a,x,z,x,b,c,x,c,z);
    else if(mask===6)newIndices.push(c,z,y,a,b,z,b,y,z);
    else newIndices.push(a,x,z,x,b,y,z,y,c,x,y,z);
  }
  const refined=new T.BufferGeometry();for(const[name,a]of attributes)refined.setAttribute(name,new T.Float32BufferAttribute(out.get(name),a.itemSize));refined.setIndex(newIndices);refined.name=g.name;refined.userData={...g.userData,hoaCurvesRefined:true};
  if(g.drawRange.start===0&&g.drawRange.count===ix.count)refined.setDrawRange(0,newIndices.length);else refined.drawRange={...g.drawRange};
  for(const group of g.groups)refined.addGroup(group.start,group.count===ix.count?newIndices.length:group.count,group.materialIndex);return finish(refined);
}
export function refineModelGeometry({model,item={},maxAddedTriangles=18000}={}){
  if(!model)throw new TypeError('refineModelGeometry requires a model');
  const changes=[],stats={meshes:0,curvedEdges:0,beforeTriangles:0,afterTriangles:0,addedTriangles:0,drawCallsAdded:0,maxDisplacementMetres:0,parts:[]},mpu=Math.max(.001,Number(item.model?.mpu)||1),inverse=new T.Matrix4();
  model.updateWorldMatrix(true,true);inverse.copy(model.matrixWorld).invert();let disposed=false;const contexts=[];
  model.traverse(o=>{
    if(!o.isMesh||o.isInstancedMesh||o.isSkinnedMesh||!o.geometry?.attributes.position)return;
    const g=o.geometry,triangles=(g.index?.count||g.attributes.position.count)/3;stats.beforeTriangles+=triangles;
    const shell=/^(body_paint|canopy_(paint|glass))$/.test(o.name),mechanical=/^(gear_(?!.*door)|wheel\d*_|end[fr]_|nozzle_).*_paint$/.test(o.name);
    if(!shell&&!mechanical||g.userData.hoaCurvesRefined||!g.index||!g.attributes.normal||!g.attributes.uv||Object.keys(g.morphAttributes).length||Array.isArray(o.material)||g.groups.length>1||triangles>250000)return;
    contexts.push(curvedEdges(o,new T.Matrix4().multiplyMatrices(inverse,o.matrixWorld),{minAngle:shell?4:8,minError:shell?.0008:.0015,maxError:item.cls==='Naval'?.02:.004,mpu}));
  });
  let remainingEdges=contexts.reduce((sum,c)=>sum+c.candidates.length,0),budget=Math.min(Math.max(0,Math.floor(maxAddedTriangles/2)),Math.floor(stats.beforeTriangles*.12/2));
  for(const context of contexts){
    const candidates=context.candidates;if(!candidates.length)continue;
    // Share the whole-model ceiling between parts, so one wing-side gear or
    // repeated wheel cannot consume every triangle before its paired part.
    const allowance=Math.min(candidates.length,Math.floor(budget*candidates.length/remainingEdges));remainingEdges-=candidates.length;if(!allowance)continue;
    const selected=guardSlivers(context,new Map(candidates.slice(0,allowance).map(e=>[e.key,e])));if(!selected.size)continue;const refined=splitCurves(context,selected),original=context.g,mesh=context.mesh,added=(refined.index.count-original.index.count)/3;
    budget-=added/2;stats.meshes++;stats.curvedEdges+=selected.size;stats.addedTriangles+=added;for(const e of selected.values())stats.maxDisplacementMetres=Math.max(stats.maxDisplacementMetres,e.error);stats.parts.push({name:mesh.name,before:original.index.count/3,after:refined.index.count/3});changes.push({mesh,original,refined});mesh.geometry=refined;
  }
  stats.afterTriangles=stats.beforeTriangles+stats.addedTriangles;
  return {stats,dispose(){if(disposed)return;disposed=true;for(const{mesh,original,refined}of changes){if(mesh.geometry===refined)mesh.geometry=original;refined.dispose();}changes.length=0;}};
}

export {refineBaseGeometry} from './building-details.js?v=20261229-hangar-interior';
