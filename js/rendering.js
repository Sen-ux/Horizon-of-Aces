/* Rendering policy shared by the inspection scenes. Geometry and liveries stay at
   full detail; the budget adjusts pixels, reflections and atmospheric layers. */
import * as T from './vendor/three.min.js';

export const QUALITY = Object.freeze([
  {name:'High', dpr:2, shadow:2048, reflection:1, interval:0, water:192},
  {name:'Balanced', dpr:1.35, shadow:2048, reflection:.75, interval:32, water:128},
  {name:'Performance', dpr:1, shadow:1024, reflection:.5, interval:65, water:80},
  {name:'Low', dpr:.75, shadow:512, reflection:.3, interval:100, water:48}
]);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export class RenderBudget {
  constructor(change=()=>{}) {this.change=change;this.mode='auto';this.level=0;this.reset();}
  reset(){this.samples=[];this.slow=0;this.fast=0;this.changedAt=0;this.reflectedAt=-Infinity;}
  set(mode='auto',compact=false){
    this.mode=mode==='high'?'sharp':['auto','sharp','balanced','fast'].includes(mode)?mode:'auto';
    this.level=this.mode==='fast'?2:this.mode==='balanced'||this.mode==='auto'&&compact?1:0;
    this.reset();this.change(this.profile,this.level);
  }
  get profile(){return QUALITY[this.level];}
  get label(){return (this.mode==='auto'?'Auto · ':'')+this.profile.name;}
  sample(ms,now){
    if(this.mode!=='auto'||!Number.isFinite(ms)||ms<4||ms>180)return false;
    this.samples.push(ms);if(this.samples.length<45)return false;
    const a=this.samples.sort((x,y)=>x-y),median=a[22],p90=a[40];this.samples=[];
    this.slow=median>32||p90>58?this.slow+1:0;
    this.fast=median<19&&p90<25?this.fast+1:0;
    let next=this.level;
    if(this.slow>=2&&now-this.changedAt>1800)next=Math.min(3,next+1);
    else if(this.fast>=5&&now-this.changedAt>10000)next=Math.max(0,next-1);
    if(next===this.level)return false;
    this.level=next;this.changedAt=now;this.slow=this.fast=0;this.reflectedAt=-Infinity;
    this.change(this.profile,this.level);return true;
  }
  reflect(now,force=false){
    if(!force&&now-this.reflectedAt<this.profile.interval)return false;
    this.reflectedAt=now;return true;
  }
}

/* A concentrated grid gives the hull actual wave silhouettes without spending
   vertices on the horizon. The outermost ring remains 1.5 km from the origin. */
export function waterGeometry(level=0){
  const n=QUALITY[clamp(level|0,0,3)].water,g=new T.PlaneGeometry(2,2,n,n).rotateX(-Math.PI/2),p=g.attributes.position;
  const stretch=x=>Math.sign(x)*(Math.abs(x)*2+Math.pow(Math.abs(x),3)*1498);
  for(let i=0;i<p.count;i++)p.setXYZ(i,stretch(p.getX(i)),0,stretch(p.getZ(i)));
  p.needsUpdate=true;g.computeBoundingBox();g.boundingBox.min.y=-.4;g.boundingBox.max.y=.4;
  g.computeBoundingSphere();return g;
}
export const WATER_VERTEX=`uniform float time;varying vec3 wp;varying vec2 vu;
void main(){vu=uv;vec3 p=position;vec2 q=(modelMatrix*vec4(p,1.)).xz;float fq=.62,hh=0.;
 for(int i=0;i<6;i++){float s=float(i),an=.62+sin(s*2.399+.7)*(.55+.030*s);vec2 d=vec2(sin(an),cos(an));float sl=i<3?.030:.052,x=dot(d,q)*fq-time*sqrt(fq)*.95+s*1.7,w=exp(sin(x)-1.),dw=w*cos(x);hh+=(w-.47)*sl/fq;q-=d*dw*.42/fq;fq*=1.245;}
 vec4 world=modelMatrix*vec4(p,1.);world.y+=hh;wp=world.xyz;gl_Position=projectionMatrix*viewMatrix*world;}`;

/* Paint remains a dielectric. The supplied ORM map chooses exposed metal,
   roughness and occlusion; the original camouflage, markings and UVs are kept.
   The surface shader masks clearcoat by finish. Both base and coat normals follow
   the actual panel relief so reflections do not float over a flat varnish layer. */
export function paintMaterial(item,tx){
  const ground=item?.cls==='Ground',naval=item?.cls==='Naval';
  const m=new T.MeshPhysicalMaterial({map:tx.base,normalMap:tx.nrm,clearcoatNormalMap:tx.nrm,roughnessMap:tx.orm,metalnessMap:tx.orm,aoMap:tx.orm,
    roughness:1,metalness:1,aoMapIntensity:.78,envMapIntensity:1,
    clearcoat:ground?.045:naval?.09:.16,clearcoatRoughness:ground?.55:naval?.42:.34,
    specularIntensity:1,ior:1.46,side:T.DoubleSide,shadowSide:T.BackSide});
  const n=ground?.80:naval?.68:.72;m.normalScale.set(n,n);
  m.clearcoatNormalScale.set(n*.72,n*.72);
  m.userData.hoaPaint=true;return m;
}
export function setGlassQuality(material,level,seated=false){
  const data=material.userData.hoaGlass;if(!data)return;
  const transmission=level<2?.78:0,changed=!!material.transmission!==!!transmission;
  const original=material.userData.n||[material.specularIntensity,material.opacity,material.clearcoat];
  const opacity=transmission?1:data.opacity;
  material.transmission=transmission;material.opacity=opacity*(seated?.45:1);
  material.specularIntensity=original[0]*(seated?.10:1);material.clearcoat=original[2]*(seated?.06:1);
  material.color.set(transmission?data.clear:data.tint);
  if(changed)material.needsUpdate=true;
  if(material.userData.n||seated)material.userData.n=[original[0],opacity,original[2]];
}

/* Repair only measured small UV-seam normal breaks on an aircraft body.
   Exact positions must share a manifold edge with a dihedral of at most 3°;
   the authored normals must differ by 1–6°, and every member of a repair group
   must agree within 6°. This leaves deliberate creases and all moving meshes
   alone. The caller explicitly opts aircraft in; ground/naval models stay as
   authored. Positions, indices, UVs, bounds and part transforms never change. */
export function refineSurfaceNormals(root,{aircraft=false}={}){
  if(!aircraft||!root)return 0;
  let repaired=0;const done=new Set,faceLimit=Math.cos(3*Math.PI/180),normalLimit=Math.cos(6*Math.PI/180),noiseLimit=Math.cos(Math.PI/180);
  root.traverse(o=>{
    if(!o.isMesh||o.isSkinnedMesh||o.name!=='body_paint'||!/^paint(?:\.|$)/.test(o.material?.name||''))return;
    const g=o.geometry;if(done.has(g)||g.userData.hoaUvSeamsRepaired)return;done.add(g);
    const p=g.attributes.position,n=g.attributes.normal,uv=g.attributes.uv,ix=g.index;
    if(!p||!n||!uv||!ix||p.count!==n.count||p.count!==uv.count||Object.keys(g.morphAttributes).length)return;
    const positionIds=new Uint32Array(p.count),coordinates=new Map,positionGroups=[],normal=new Float64Array(n.count*3);
    for(let i=0;i<p.count;i++){
      const key=p.getX(i)+','+p.getY(i)+','+p.getZ(i);let id=coordinates.get(key);
      if(id===undefined){id=coordinates.size;coordinates.set(key,id);positionGroups.push([]);}positionIds[i]=id;positionGroups[id].push(i);
      const x=n.getX(i),y=n.getY(i),z=n.getZ(i),len=Math.hypot(x,y,z);
      if(len>0){normal[i*3]=x/len;normal[i*3+1]=y/len;normal[i*3+2]=z/len;}
    }
    const dot=(a,b)=>normal[a*3]*normal[b*3]+normal[a*3+1]*normal[b*3+1]+normal[a*3+2]*normal[b*3+2];
    const uvSplit=(a,b)=>Math.max(Math.abs(uv.getX(a)-uv.getX(b)),Math.abs(uv.getY(a)-uv.getY(b)))>=1e-6;
    const candidate=new Uint8Array(positionGroups.length);let candidates=0;
    for(let k=0;k<positionGroups.length;k++){
      const group=positionGroups[k];if(group.length<2||group.length>24)continue;
      for(let a=0;a<group.length&&!candidate[k];a++)for(let b=a+1;b<group.length;b++){
        const d=dot(group[a],group[b]);if(d>=normalLimit&&d<=noiseLimit&&uvSplit(group[a],group[b])){candidate[k]=1;candidates++;break;}
      }
    }
    if(!candidates){g.userData.hoaUvSeamsRepaired=true;return;}
    const triangles=Math.floor(ix.count/3),faces=new Float64Array(triangles*3),edges=new Map;
    const addEdge=(a,b,f)=>{
      let pa=positionIds[a],pb=positionIds[b];if(pa===pb||!candidate[pa]&&!candidate[pb])return;
      if(pa>pb){[pa,pb]=[pb,pa];[a,b]=[b,a];}
      const key=pa+','+pb,edge=edges.get(key);
      if(!edge)edges.set(key,[f,a,b]);else if(edge.length<9)edge.push(f,a,b);
    };
    for(let f=0;f<triangles;f++){
      const a=ix.getX(f*3),b=ix.getX(f*3+1),c=ix.getX(f*3+2);
      if(!candidate[positionIds[a]]&&!candidate[positionIds[b]]&&!candidate[positionIds[c]])continue;
      const ax=p.getX(b)-p.getX(a),ay=p.getY(b)-p.getY(a),az=p.getZ(b)-p.getZ(a),bx=p.getX(c)-p.getX(a),by=p.getY(c)-p.getY(a),bz=p.getZ(c)-p.getZ(a);
      const x=ay*bz-az*by,y=az*bx-ax*bz,z=ax*by-ay*bx,len=Math.hypot(x,y,z);if(len<1e-15)continue;
      faces[f*3]=x/len;faces[f*3+1]=y/len;faces[f*3+2]=z/len;
      addEdge(a,b,f);addEdge(b,c,f);addEdge(c,a,f);
    }
    const links=new Map;
    const pair=(a,b)=>{
      if(a===b)return;const d=dot(a,b);
      if(d<normalLimit||d>noiseLimit||!uvSplit(a,b))return;
      if(!links.has(a))links.set(a,new Set);if(!links.has(b))links.set(b,new Set);links.get(a).add(b);links.get(b).add(a);
    };
    for(const e of edges.values()){
      if(e.length!==6)continue;const a=e[0]*3,b=e[3]*3;
      if(faces[a]*faces[b]+faces[a+1]*faces[b+1]+faces[a+2]*faces[b+2]<faceLimit)continue;
      pair(e[1],e[4]);pair(e[2],e[5]);
    }
    const visited=new Set;let out=null,count=0;
    for(const first of links.keys()){
      if(visited.has(first))continue;const group=[],queue=[first];visited.add(first);
      while(queue.length){const i=queue.pop();group.push(i);for(const j of links.get(i))if(!visited.has(j)){visited.add(j);queue.push(j);}}
      if(group.length<2||group.length>8)continue;
      let safe=true;for(let a=0;a<group.length&&safe;a++)for(let b=a+1;b<group.length;b++)if(dot(group[a],group[b])<normalLimit){safe=false;break;}
      if(!safe)continue;
      let x=0,y=0,z=0;for(const i of group){x+=normal[i*3];y+=normal[i*3+1];z+=normal[i*3+2];}const len=Math.hypot(x,y,z);if(!len)continue;x/=len;y/=len;z/=len;
      for(const i of group){if(x*normal[i*3]+y*normal[i*3+1]+z*normal[i*3+2]>.9999996)continue;if(!out){
          if(n.isInterleavedBufferAttribute){const array=new n.data.array.constructor(n.count*3);for(let j=0;j<n.count;j++)for(let k=0;k<3;k++)array[j*3+k]=n.data.array[j*n.data.stride+n.offset+k];out=new T.BufferAttribute(array,3,n.normalized);}
          else out=n.clone();
        }out.setXYZ(i,x,y,z);count++;}
    }
    if(out){g.setAttribute('normal',out);if(g.hasAttribute('tangent'))g.deleteAttribute('tangent');}
    g.userData.hoaUvSeamsRepaired=true;repaired+=count;
  });return repaired;
}
