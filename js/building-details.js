import * as T from './vendor/three.min.js';
import {bodyLoftGeometry,routedTubeGeometry} from './model-refinement.js?v=20261229-hangar-interior';
import {mountLicensedBuildings} from './licensed-buildings.js?v=20261229-hangar-interior';

/* Physical architectural detail, extracted from the actual packed buildings.
   Window/door outlines come from material boundaries. Roofing and drainage use
   real roof planes, and vents require a solid-wall footprint. The source mesh,
   material layers, baked attributes, openings and building layout remain intact.
   Repeated buildings share one geometry and one instanced draw per asset type. */
const BUILDING=/^(hangar[\w-]*|tower|block[ABC]|lounge|works|manor|bunker|hall|shop|shed|ops|bunk|hq|plant2?|term|big|mid|tw|high)$/i;
const noPick=()=>{},up=new T.Vector3(0,1,0),clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
const round=n=>Math.round(n*10000);
const keyPoint=p=>p.toArray().map(round).join(',');
function profileFor(base){
  const name=base?.B?.n||'',nation=base?.B?.f||'';
  if(/Severograd|Vardensk/.test(name))return {name:'cold-weather seams and insulated frames',frame:.085,ribSpacing:.82,metal:.81,ventRows:8,drainRadius:.072};
  if(/Shiosaki/.test(name))return {name:'coastal corrosion-resistant fittings',frame:.060,ribSpacing:.65,metal:1.02,ventRows:7,drainRadius:.062};
  if(/Crow|Vultureni/.test(name))return {name:'reinforced industrial fittings',frame:.078,ribSpacing:1.02,metal:.73,ventRows:6,drainRadius:.075};
  if(/Falkenheim/.test(name))return {name:'research-station precision frames',frame:.055,ribSpacing:.64,metal:.98,ventRows:9,drainRadius:.058};
  if(/Montclair|Ravenswick/.test(name))return {name:'rain-weather drainage and glazing',frame:.065,ribSpacing:.76,metal:.89,ventRows:7,drainRadius:.080};
  if(/Brunnthal/.test(name)||nation==='rensia')return {name:'factory-built standing seams',frame:.072,ribSpacing:.9,metal:.87,ventRows:8,drainRadius:.067};
  return {name:/mobilised/.test(name)?'mobilisation workshop reinforcement':'standard airfield workshop fittings',frame:.065,ribSpacing:.85,metal:/mobilised/.test(name)?.78:.91,ventRows:7,drainRadius:.065};
}
function facesOf(geometry,scale){
  const p=geometry.attributes.position,ix=geometry.index,tin=geometry.attributes.tin;
  if(!p||!ix||!tin)return null;
  const points=Array.from({length:p.count},(_,i)=>new T.Vector3(p.getX(i)*scale,p.getY(i)*scale,p.getZ(i)*scale));
  const faces=[],planes=new Map(),bounds=new T.Box3().setFromPoints(points);
  for(let k=0;k<ix.count;k+=3){
    const ids=[ix.getX(k),ix.getX(k+1),ix.getX(k+2)],vertices=ids.map(i=>points[i]);
    const n=new T.Vector3().crossVectors(vertices[1].clone().sub(vertices[0]),vertices[2].clone().sub(vertices[0])),area=n.length()*.5;if(area<1e-7)continue;n.normalize();
    const layer=Math.round(tin.getW(ids[0])*255);if(ids.some(i=>Math.round(tin.getW(i)*255)!==layer))continue;
    const d=n.dot(vertices[0]),key=n.toArray().map(v=>Math.round(v*1000)).join(',')+':'+Math.round(d*200)+':'+layer;
    let plane=planes.get(key);if(!plane){plane={n:n.clone(),d,layer,faces:[],area:0,edges:new Map(),bounds:new T.Box3()};planes.set(key,plane);}
    const face={ids,vertices,n,area,layer,plane};faces.push(face);plane.faces.push(face);plane.area+=area;for(const v of vertices)plane.bounds.expandByPoint(v);
    for(let j=0;j<3;j++){const a=vertices[j],b=vertices[(j+1)%3],ka=keyPoint(a),kb=keyPoint(b),key=ka<kb?ka+'|'+kb:kb+'|'+ka;let e=plane.edges.get(key);if(!e){e={a,b,count:0};plane.edges.set(key,e);}e.count++;}
  }
  return {faces,planes:[...planes.values()],bounds,geometry,scale};
}
function sample(geometry,face,{layer=5,tint=1,ao=1}={}){
  const a=face.ids[0],attributes=geometry.attributes;
  const read=name=>Array.from({length:4},(_,c)=>attributes[name].getComponent(a,c));
  const dat=read('dat'),tin=read('tin'),bnc=read('bnc');dat[0]=clamp(dat[0]*ao,.1,1);dat[2]=0;
  tin[0]=clamp(tin[0]*tint,.12,.72);tin[1]=clamp(tin[1]*tint,.12,.72);tin[2]=clamp(tin[2]*tint,.12,.72);tin[3]=layer/255;
  return {dat,tin,bnc};
}
function insidePlane(p,plane,epsilon=.015){
  for(const f of plane.faces){
    const[a,b,c]=f.vertices,v0=c.clone().sub(a),v1=b.clone().sub(a),v2=p.clone().sub(a),d00=v0.dot(v0),d01=v0.dot(v1),d02=v0.dot(v2),d11=v1.dot(v1),d12=v1.dot(v2),den=d00*d11-d01*d01;
    if(Math.abs(den)<1e-12)continue;const u=(d11*d02-d01*d12)/den,v=(d00*d12-d01*d02)/den;
    if(u>=-epsilon&&v>=-epsilon&&u+v<=1+epsilon)return true;
  }return false;
}
function planeBasis(n){const u=new T.Vector3().crossVectors(up,n);if(u.lengthSq()<.02)u.set(1,0,0);u.normalize();return {u,v:new T.Vector3().crossVectors(n,u).normalize()};}
function scanIntervals(plane,u,v,x){
  const intervals=[];
  for(const f of plane.faces){
    const p=f.vertices.map(q=>[q.dot(u),q.dot(v)]),hits=[];
    for(let i=0;i<3;i++){const a=p[i],b=p[(i+1)%3];if(Math.abs(a[0]-b[0])<1e-8)continue;const t=(x-a[0])/(b[0]-a[0]);if(t>=-1e-7&&t<=1+1e-7)hits.push(a[1]+(b[1]-a[1])*t);}
    if(hits.length>=2)intervals.push([Math.min(...hits),Math.max(...hits)]);
  }
  intervals.sort((a,b)=>a[0]-b[0]);const merged=[];
  for(const interval of intervals){const previous=merged.at(-1);if(previous&&interval[0]<=previous[1]+.015)previous[1]=Math.max(previous[1],interval[1]);else merged.push(interval.slice());}return merged;
}
function architecturalGeometry(context,style,{triangleBudget=10000}={}){
  const arrays={position:[],normal:[],uv:[],dat:[],tin:[],bnc:[]},stats={windows:0,doorFrames:0,roofSeams:0,roofEdges:0,downpipes:0,vents:0,triangles:0};
  const box=new T.BoxGeometry(1,1,1),cylinder=new T.CylinderGeometry(1,1,1,12,1),frame=bodyLoftGeometry([[-.5,.5,-.5,.5,.12],[.5,.5,-.5,.5,.12]]).rotateX(-Math.PI/2);
  const add=(g,m,sampleData)=>{
    const amount=(g.index?.count||g.attributes.position.count)/3;if(stats.triangles+amount>triangleBudget)return false;
    const p=g.attributes.position,n=g.attributes.normal,ix=g.index,count=ix?.count||p.count,normalMatrix=m.clone().invert().transpose(),point=new T.Vector3(),normal=new T.Vector3();
    for(let j=0;j<count;j++){
      const i=ix?ix.getX(j):j;point.fromBufferAttribute(p,i).applyMatrix4(m);normal.fromBufferAttribute(n,i).transformDirection(normalMatrix);
      arrays.position.push(...point.toArray());arrays.normal.push(...normal.toArray());arrays.uv.push(point.x*256,(point.y+point.z)*256);for(const key of['dat','tin','bnc'])arrays[key].push(...sampleData[key]);
    }stats.triangles+=amount;return true;
  };
  const beam=(a,b,width,depth,n,s,g=frame)=>{
    const y=b.clone().sub(a),length=y.length();if(length<.02)return false;y.divideScalar(length);const z=n.clone().addScaledVector(y,-n.dot(y)).normalize(),x=new T.Vector3().crossVectors(y,z).normalize();if(z.lengthSq()<.5)return false;
    const matrix=new T.Matrix4().makeBasis(x,y,z);matrix.setPosition(a.clone().add(b).multiplyScalar(.5));matrix.scale(new T.Vector3(width,length,depth));return add(g,matrix,s);
  };
  const pipe=(a,b,r,s)=>{const matrix=new T.Matrix4().compose(a.clone().add(b).multiplyScalar(.5),new T.Quaternion().setFromUnitVectors(up,b.clone().sub(a).normalize()),new T.Vector3(r,a.distanceTo(b),r));return add(cylinder,matrix,s);};
  const source=context.geometry,center=context.bounds.getCenter(new T.Vector3()),height=context.bounds.max.y;
  const openings=context.planes.filter(p=>(p.layer>=18&&p.layer<=20||p.layer===4)&&Math.abs(p.n.y)<.45&&p.area>.12).sort((a,b)=>b.area-a.area);
  for(const plane of openings){
    const isDoor=plane.layer===4;if(isDoor&&plane.area<4)continue;
    const s=sample(source,plane.faces[0],{tint:style.metal}),edges=[...plane.edges.values()].filter(e=>e.count===1&&e.a.distanceTo(e.b)>.16);
    if(edges.length>120)continue;
    const offset=plane.n.clone().multiplyScalar(style.frame*.55),width=isDoor?style.frame*1.65:style.frame;
    for(const e of edges)beam(e.a.clone().add(offset),e.b.clone().add(offset),width,width*.9,plane.n,s);
    if(isDoor){stats.doorFrames++;continue;}stats.windows++;
    // Broad glazing gets real intermediate mullions, clipped to glass triangles
    // so a neighbouring masonry panel or an open bay never receives a bar.
    const {u,v}=planeBasis(plane.n),all=plane.faces.flatMap(f=>f.vertices),xs=all.map(p=>p.dot(u)),lo=Math.min(...xs),hi=Math.max(...xs);
    const divisions=Math.min(12,Math.floor((hi-lo)/1.4));
    if(divisions>1)for(let i=1;i<divisions;i++){
      const x=lo+(hi-lo)*i/divisions;
      for(const[a,b]of scanIntervals(plane,u,v,x)){if(b-a<.5)continue;const a3=u.clone().multiplyScalar(x).addScaledVector(v,a+.025).addScaledVector(plane.n,plane.d).add(offset),b3=u.clone().multiplyScalar(x).addScaledVector(v,b-.025).addScaledVector(plane.n,plane.d).add(offset);beam(a3,b3,width*.7,width*.75,plane.n,s);}
    }
  }
  const essentialTriangles=stats.triangles;
  const candidates=context.planes.filter(p=>p.n.y>.45&&p.layer<18&&p.area>8&&p.bounds.max.y>Math.max(2,height*.4)).sort((a,b)=>b.area-a.area);
  const roofs=candidates.filter(p=>p.area>=Math.max(8,(candidates[0]?.area||0)*.16)).slice(0,36);
  const totalSeams=roofs.reduce((sum,p)=>{const {u}=planeBasis(p.n),xs=p.faces.flatMap(f=>f.vertices.map(v=>v.dot(u)));return sum+(Math.max(...xs)-Math.min(...xs))/style.ribSpacing;},0);
  const roofSpacing=style.ribSpacing*Math.max(1,totalSeams/110),eaveHeight=Math.min(...roofs.map(p=>p.bounds.min.y)),roofBoundaries=new Map();
  for(const plane of roofs)for(const edge of plane.edges.values())if(edge.count===1){const key=[keyPoint(edge.a),keyPoint(edge.b)].sort().join('|');roofBoundaries.set(key,(roofBoundaries.get(key)||0)+1);}
  const roofKeys=new Set();
  for(const plane of roofs){
    const {u,v}=planeBasis(plane.n),all=plane.faces.flatMap(f=>f.vertices),xs=all.map(p=>p.dot(u)),lo=Math.min(...xs),hi=Math.max(...xs),s=sample(source,plane.faces[0],{tint:style.metal});
    const span=hi-lo;
    if(span>2&&plane.area>12)for(let x=Math.ceil((lo+.05)/roofSpacing)*roofSpacing;x<hi-.05;x+=roofSpacing){
      for(const[a,b]of scanIntervals(plane,u,v,x)){
        if(b-a<1.5)continue;const start=u.clone().multiplyScalar(x).addScaledVector(v,a+.008).addScaledVector(plane.n,plane.d+.026),end=u.clone().multiplyScalar(x).addScaledVector(v,b-.008).addScaledVector(plane.n,plane.d+.026);
        if(beam(start,end,.058,.052,plane.n,s))stats.roofSeams++;
      }
    }
    for(const edge of plane.edges.values()){
      if(edge.count!==1||edge.a.distanceTo(edge.b)<2.5)continue;
      const edgeId=[keyPoint(edge.a),keyPoint(edge.b)].sort().join('|');if(roofKeys.has(edgeId)||roofBoundaries.get(edgeId)!==1)continue;roofKeys.add(edgeId);
      const a=edge.a.clone().addScaledVector(plane.n,.04),b=edge.b.clone().addScaledVector(plane.n,.04);if(beam(a,b,.13,.09,plane.n,s))stats.roofEdges++;
      // Gutters follow only horizontal eaves at the lower edge of a sloped roof.
      if(Math.abs(a.y-b.y)>.12||Math.abs(plane.n.y-1)<.03||Math.max(a.y,b.y)>eaveHeight+.3)continue;
      const outward=a.clone().add(b).multiplyScalar(.5).sub(center);outward.y=0;outward.normalize();a.addScaledVector(outward,.09);b.addScaledVector(outward,.09);pipe(a,b,style.drainRadius,s);
      for(const endpoint of (stats.downpipes<4?[a]:[])){
        // All three probes must find the same wall; no drain is suspended over
        // a hangar door or through an opening in the facade.
        const direction=outward.clone().negate(),samples=[];let wall=null;
        for(const y of[.55,endpoint.y*.45,Math.max(.8,endpoint.y-.65)]){
          const ray=new T.Ray(new T.Vector3(endpoint.x,y,endpoint.z),direction),hit=new T.Vector3();let best=Infinity,bestHit=null,bestFace=null;
          for(const face of context.faces){if(Math.abs(face.n.y)>.2)continue;const found=ray.intersectTriangle(...face.vertices,false,hit);if(found){const distance=hit.distanceTo(ray.origin);if(distance<best&&distance<1.5){best=distance;bestHit=hit.clone();bestFace=face;}}}
          if(!bestHit){samples.length=0;break;}samples.push(bestHit);wall=bestFace;
        }
        if(samples.length!==3||samples[0].clone().setY(0).distanceTo(samples[2].clone().setY(0))>.15)continue;
        const foot=samples[0].clone().addScaledVector(outward,style.drainRadius+.025),neck=samples[2].clone().addScaledVector(outward,style.drainRadius+.025),bottom=foot.clone();bottom.y=.28;
        const path=[endpoint.toArray(),[endpoint.x,endpoint.y-.22,endpoint.z],neck.toArray(),bottom.toArray()],tube=routedTubeGeometry(path,style.drainRadius,{radialSegments:8,subdivisions:3});
        if(add(tube,new T.Matrix4(),s)){stats.downpipes++;for(const y of[1.1,Math.max(1.6,neck.y*.6)]){const a=bottom.clone().setY(y),b=a.clone().addScaledVector(outward,-style.drainRadius*2.2);pipe(a,b,.025,s);}}tube.dispose();
      }
    }
  }
  // Flush-mounted louvred grilles are tested against existing opaque walls.
  const walls=context.planes.filter(p=>Math.abs(p.n.y)<.1&&p.layer<8&&p.layer!==4&&p.area>8&&p.bounds.max.y>2).sort((a,b)=>b.area-a.area).slice(0,3);
  for(const plane of walls){
    const largest=[...plane.faces].sort((a,b)=>b.area-a.area)[0],c=largest.vertices[0].clone().add(largest.vertices[1]).add(largest.vertices[2]).multiplyScalar(1/3),{u,v}=planeBasis(plane.n),width=Math.min(1.25,Math.sqrt(plane.area)*.15),h=.7;
    if(c.y<1||c.y>height-.3)continue;
    const corners=[[-1,-1],[-1,1],[1,1],[1,-1]].map(([x,y])=>c.clone().addScaledVector(u,x*width*.5).addScaledVector(v,y*h*.5));
    if(corners.some(p=>!insidePlane(p,plane,.00001)))continue;
    const s=sample(source,largest,{tint:style.metal}),dark=sample(source,largest,{layer:17,tint:.32,ao:.75}),offset=plane.n.clone().multiplyScalar(.042);
    const midA=c.clone().addScaledVector(v,-h*.5).add(offset),midB=c.clone().addScaledVector(v,h*.5).add(offset);beam(midA,midB,width,.045,plane.n,dark,box);
    for(let i=0;i<4;i++)beam(corners[i].clone().add(offset),corners[(i+1)%4].clone().add(offset),.055,.08,plane.n,s);
    for(let i=1;i<style.ventRows;i++){
      const y=-h*.5+h*i/style.ventRows,a=c.clone().addScaledVector(u,-width*.45).addScaledVector(v,y).addScaledVector(plane.n,.085),b=c.clone().addScaledVector(u,width*.45).addScaledVector(v,y).addScaledVector(plane.n,.085);
      beam(a,b,.038,.075,plane.n.clone().addScaledVector(v,.6).normalize(),s);
    }stats.vents++;
  }
  box.dispose();cylinder.dispose();frame.dispose();
  if(!arrays.position.length)return {geometry:null,stats};
  const geometry=new T.BufferGeometry();for(const[name,array]of Object.entries(arrays))geometry.setAttribute(name,new T.Float32BufferAttribute(array,name==='position'||name==='normal'?3:name==='uv'?2:4));geometry.computeBoundingBox();geometry.computeBoundingSphere();geometry.userData.hoaArchitecturalDetail=true;geometry.userData.architecturalEssentialTriangles=essentialTriangles;return {geometry,stats};
}

export function refineBaseGeometry({base,quality=0,loadAsset=null}={}){
  const group=new T.Group();group.name='architectural-detail';group.userData.architecturalDetail=true;
  const stats={assetTypes:0,instances:0,drawCalls:0,geometryTriangles:0,visibleTriangles:0,visibleInstances:0,windows:0,doorFrames:0,roofSeams:0,roofEdges:0,downpipes:0,vents:0,originalGeometryChanged:false,assets:[],style:profileFor(base).name};
  if(!base?.g||!base.solids)return {group,stats,ready:Promise.resolve(),update(){},dispose(){}};
  const style=profileFor(base),assets=new Map(),batches=[],geometries=new Set(),materials=new Map(),scaleMatrix=new T.Matrix4(),instanceMatrix=new T.Matrix4();
  base.g.updateMatrixWorld(true);const inverse=base.g.matrixWorld.clone().invert();
  for(const source of base.solids){
    const id=source.userData.baseAssetId||source.userData.basePart||source.name,scale=source.userData.baseScale;
    if(!BUILDING.test(id)||!scale||source.userData.cut||!source.geometry.attributes.dat||!source.geometry.attributes.bnc)continue;
    let asset=assets.get(source.geometry);if(!asset){
      const context=facesOf(source.geometry,scale);if(!context)continue;const result=architecturalGeometry(context,style,{triangleBudget:/hangar|lounge|term|works/.test(id)?10000:6500});
      asset={id,scale,geometry:result.geometry,stats:result.stats,mat:source.material,matrices:[],owners:[],center:context.bounds.getCenter(new T.Vector3()),radius:context.bounds.getSize(new T.Vector3()).length()*.5};assets.set(source.geometry,asset);
    }
    if(!asset.geometry)continue;
    source.updateWorldMatrix(true,false);const placement=new T.Matrix4().multiplyMatrices(inverse,source.matrixWorld);scaleMatrix.makeScale(1/scale,1/scale,1/scale);
    if(source.isInstancedMesh)for(let i=0;i<source.count;i++){source.getMatrixAt(i,instanceMatrix);asset.matrices.push(placement.clone().multiply(instanceMatrix).multiply(scaleMatrix));asset.owners.push({source,index:i});}
    else{asset.matrices.push(placement.clone().multiply(scaleMatrix));asset.owners.push({source,index:-1});}
  }
  for(const asset of assets.values()){
    if(!asset.geometry||!asset.matrices.length)continue;
    let mat=materials.get(asset.mat);if(!mat){mat=asset.mat.clone();mat.uniforms=asset.mat.uniforms;mat.name='architectural-'+(asset.mat.name||'base-material');materials.set(asset.mat,mat);}
    const mesh=new T.InstancedMesh(asset.geometry,mat,asset.matrices.length);mesh.name='building-detail-'+asset.id;mesh.raycast=noPick;mesh.castShadow=false;mesh.receiveShadow=false;mesh.renderOrder=-3;mesh.frustumCulled=true;mesh.userData.architecturalDetail=true;
    const placements=asset.matrices.map((matrix,index)=>({matrix,owner:asset.owners[index],center:asset.center.clone().applyMatrix4(matrix),radius:asset.radius*new T.Vector3().setFromMatrixScale(matrix).length()/Math.sqrt(3)}));
    asset.matrices.forEach((matrix,i)=>mesh.setMatrixAt(i,matrix));mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();group.add(mesh);batches.push({mesh,placements,triangles:asset.stats.triangles,essentialTriangles:asset.geometry.userData.architecturalEssentialTriangles});geometries.add(asset.geometry);
    stats.assetTypes++;stats.instances+=asset.matrices.length;stats.drawCalls++;stats.geometryTriangles+=asset.stats.triangles;
    for(const key of['windows','doorFrames','roofSeams','roofEdges','downpipes','vents'])stats[key]+=asset.stats[key]*asset.matrices.length;
    stats.assets.push({id:asset.id,instances:asset.matrices.length,...asset.stats});
  }
  base.g.add(group);let licensed=null,disposed=false,lastOptions={quality},lastCamera=new T.Vector3(Infinity,Infinity,Infinity),lastQuality=-1;
  const localCamera=new T.Vector3(),groupInverse=new T.Matrix4();
  const update=({camera,quality:q=quality,wire=false}={})=>{
    if(disposed)return;lastOptions={camera,quality:q,wire};licensed?.update(lastOptions);for(const material of materials.values())material.wireframe=!!wire;
    const tier=clamp(Math.round(q||0),0,3),distance=[165,125,90,65][tier],instanceCap=[42,28,16,9][tier];
    if(camera){group.updateWorldMatrix(true,false);groupInverse.copy(group.matrixWorld).invert();camera.getWorldPosition(localCamera).applyMatrix4(groupInverse);}else localCamera.set(0,3,10);
    if(lastQuality===tier&&lastCamera.distanceToSquared(localCamera)<4)return;lastQuality=tier;lastCamera.copy(localCamera);
    const visible=[];for(const batch of batches)for(const p of batch.placements){if(p.owner.source.userData.hoaReplacedInstances?.has(p.owner.index))continue;const d=p.center.distanceTo(localCamera)-p.radius;if(d<distance)visible.push({batch,p,d});}visible.sort((a,b)=>a.d-b.d);visible.length=Math.min(visible.length,instanceCap);
    for(const batch of batches){batch.mesh.count=0;batch.activeTriangles=tier>=2?batch.essentialTriangles:batch.triangles;batch.mesh.geometry.setDrawRange(0,batch.activeTriangles*3);}stats.visibleTriangles=0;stats.visibleInstances=0;
    for(const {batch,p}of visible){batch.mesh.setMatrixAt(batch.mesh.count++,p.matrix);stats.visibleTriangles+=batch.activeTriangles;stats.visibleInstances++;}
    for(const batch of batches){batch.mesh.visible=batch.mesh.count>0;batch.mesh.instanceMatrix.needsUpdate=true;if(batch.mesh.count)batch.mesh.computeBoundingSphere();}
    return {dirty:true};
  };
  update({quality});
  const ready=mountLicensedBuildings({base,quality,loadAsset}).then(result=>{if(disposed){result.dispose();return;}licensed=result;group.add(result.group);stats.licensed=result.stats;lastQuality=-1;update(lastOptions);return result.stats;});
  return {group,stats,ready,update,dispose(){if(disposed)return;disposed=true;licensed?.dispose();group.removeFromParent();for(const batch of batches)batch.mesh.dispose?.();group.clear();for(const geometry of geometries)geometry.dispose();for(const material of materials.values())material.dispose();}};
}
