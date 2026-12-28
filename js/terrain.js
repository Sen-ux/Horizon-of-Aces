/* Terrain enrichment for the existing airfield layouts.
   The base's real floor triangles decide where earth and vegetation can exist.
   Roads, aprons, water, parking clearance and building footprints stay clear.
   Grass uses GPU vertex bending with one shared damped wind state: this is a
   lightweight wind simulation, not a per-blade CPU physics solver. */
import * as T from './vendor/three.min.js';
import {ENV_SURFACE_GLSL} from './environment-materials.js?v=20261228-terrain';

const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t);};
const fract=v=>v-Math.floor(v);
const hash=(x,z)=>fract(Math.sin(x*127.1+z*311.7)*43758.5453123);
const noise=(x,z)=>{const X=Math.floor(x),Z=Math.floor(z),u=smooth(0,1,fract(x)),v=smooth(0,1,fract(z));return (hash(X,Z)*(1-u)+hash(X+1,Z)*u)*(1-v)+(hash(X,Z+1)*(1-u)+hash(X+1,Z+1)*u)*v;};
const natural=l=>l===11||l===12||l===13;
const RADIUS=224,STEP=4,WIDTH=RADIUS*2/STEP+1,CHUNK=112,GRASS_TILE=16;
const MAX_CHUNKS=24,MAX_BLADES=24000,BLADES_PER_CHUNK=1000;
const QUALITY=[{blades:24000,chunks:24,distance:180},{blades:14000,chunks:18,distance:145},{blades:4800,chunks:8,distance:100},{blades:0,chunks:0,distance:0}];

const NOISE=`float h2(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1.,0.)),f.x),mix(h2(i+vec2(0.,1.)),h2(i+vec2(1.,1.)),f.x),f.y);}float fb(vec2 p){return ns(p)*.5+ns(p*2.1+3.)*.27+ns(p*4.3+7.)*.15+ns(p*9.1)*.08;}`;
const LIGHT=`uniform sampler2D sky,sh;uniform sampler2DArray ta;uniform mat4 shm;uniform vec3 sund,sunc;uniform vec2 weatherWind;uniform float ambk,fogk,shs,hasShadow,probe,weatherTime,cloudCover,cloudShadow;
vec2 skyUv(vec3 d){return vec2(atan(d.x,-d.z)/6.2831853+.5,asin(clamp(d.y,-1.,1.))/3.14159265+.5);}
vec3 skyAt(vec3 d,float mip){return textureLod(sky,skyUv(d),mip).rgb;}
vec3 sceneSky(vec3 y){y=clamp(pow(y,vec3(2.2)),0.,.93);return (-(.59*y-.03)+sqrt(max((.59*y-.03)*(.59*y-.03)+4.*.14*y*(2.51-2.43*y),0.)))/(2.*(2.51-2.43*y))*.62;}
float shade(vec3 p){if(hasShadow<.5)return 1.;vec4 q=shm*vec4(p+vec3(0.,.08,0.),1.);vec3 u=q.xyz/q.w;if(u.x<.01||u.y<.01||u.x>.99||u.y>.99||u.z<0.||u.z>1.)return 1.;float a=0.;for(int i=0;i<4;i++){vec2 o=vec2(float(i%2)-.5,float(i/2)-.5)*2.2/shs;a+=step(u.z-.0008,texture2D(sh,u.xy+o).r);}return a*.25;}
float cloudLight(vec3 p){vec2 q=(p.xz+sund.xz/max(.15,sund.y)*(250.-p.y))*.004+weatherWind*weatherTime*.0006;float e=.64-cloudCover*.28;return 1.-cloudShadow*smoothstep(e-.06,e+.13,fb(q));}
vec3 ambient(vec3 n){return pow(skyAt(normalize(vec3(n.x,max(n.y,-.1)*.8+.42,n.z)),8.),vec3(2.2))*ambk;}
vec4 finish(vec3 c,vec3 p){vec3 v=p-cameraPosition;float d=max(.001,length(v));vec3 horizon=normalize(vec3(v.x/d,.018,v.z/d));float f=1.-exp(-pow(d*fogk,1.25));
#ifdef TONE_MAPPING
 return vec4(mix(linearToOutputTexel(vec4(toneMapping(c),1.)).rgb,skyAt(horizon,3.),f),1.);
#else
 vec3 k=mix(c,sceneSky(skyAt(horizon,3.)),f);return vec4(mix(k,vec3(dot(k,vec3(.3,.6,.1))),.45*step(.5,probe)),1.);
#endif
}`;
const GROUND_VERTEX=`attribute vec3 tint;attribute float surface;varying vec3 worldPoint,worldNormal,surfaceTint;flat varying float layer;
void main(){vec4 p=modelMatrix*vec4(position,1.);worldPoint=p.xyz;worldNormal=normalize(mat3(modelMatrix)*normal);surfaceTint=tint;layer=surface;gl_Position=projectionMatrix*viewMatrix*p;}`;
const GROUND_FRAGMENT=`precision highp sampler2DArray;varying vec3 worldPoint,worldNormal,surfaceTint;flat varying float layer;uniform float rockiness;
${NOISE}${LIGHT}${ENV_SURFACE_GLSL}
void main(){vec3 p=worldPoint,N=normalize(worldNormal);float scale=layer==11.?2.6:layer==12.?5.:4.;vec2 uv=p.xz/scale;vec4 A=texture(ta,vec3(uv,layer)),B=vec4(.9,.5,.5,1.);bool scanned=suppliedSurface(layer,p.xz,A,B);vec3 a=pow(A.rgb,vec3(2.2))*surfaceTint;float n=fb(p.xz*.13),fine=fb(p.xz*1.7+5.);
 if(layer==11.){a*=(.62+.62*n)*(.72+.52*fb(p.xz*.55+3.));a=mix(a,a*vec3(1.35,1.12,.62),smoothstep(.42,.70,fb(p.xz*.021+9.))*.7);}
 else if(layer==12.)a*=.84+.22*fine;else a*=.7+.6*n;
 float rock=rockiness*smoothstep(.05,.31,1.-N.y)*smoothstep(.42,.70,fb(p.xz*.35));a=mix(a,a*vec3(.93,.92,.89)+vec3(.045),rock);float detail=1.-smoothstep(15.,80.,distance(cameraPosition,p));vec3 perturb=scanned?vec3(B.b*2.-1.,0.,1.-B.g*2.):vec3(fine-.5,0.,ns(p.xz*1.7+9.)-.5)*.08;N=normalize(N+perturb*detail*.32);
 float s=shade(p)*cloudLight(p),ao=scanned?mix(.55,1.,B.a):.88;vec3 c=a*(ambient(N)*ao+sunc*max(0.,dot(N,sund))*s);gl_FragColor=finish(c,p);}`;
const GRASS_VERTEX=`uniform float windTime;uniform vec2 wind;varying vec3 worldPoint,worldNormal,rootPoint,surfaceTint;varying float bladeHeight,seed;
void main(){mat4 m=modelMatrix*instanceMatrix;vec4 p=m*vec4(position,1.);vec3 root=m[3].xyz;float t=clamp(position.y,0.,1.),height=length(m[1].xyz);seed=fract(sin(dot(root.xz,vec2(12.9898,78.233)))*43758.5453);
 float gust=.76+.24*sin(dot(root.xz,vec2(.091,.063))-windTime*1.35)+.12*sin(dot(root.xz,vec2(-.051,.11))-windTime*.83);
 float flutter=sin(windTime*3.1+seed*6.283+root.x*.23)*.065;vec2 bending=wind*gust+vec2(-wind.y,wind.x)*flutter;vec2 bend=bending*height*t*t;
 p.xz+=bend;p.y-=height*min(.22,dot(bending,bending)*.16)*t*t;vec3 tangent=normalize(m[1].xyz/height+vec3(2.*bending.x*t,-min(.44,dot(bending,bending)*.32)*t,2.*bending.y*t));vec3 metric=vec3(dot(m[0].xyz,m[0].xyz),dot(m[1].xyz,m[1].xyz),dot(m[2].xyz,m[2].xyz));vec3 nn=normalize(mat3(m)*(normal/max(metric,vec3(1e-8))));worldNormal=normalize(vec3(nn.x,nn.y-2.*t*dot(nn.xz,bending),nn.z));worldPoint=p.xyz;rootPoint=root;bladeHeight=t;surfaceTint=instanceColor;gl_Position=projectionMatrix*viewMatrix*p;}`;
const GRASS_FRAGMENT=`precision highp sampler2DArray;varying vec3 worldPoint,worldNormal,rootPoint,surfaceTint;varying float bladeHeight,seed;uniform float dryGrass;
${NOISE}${LIGHT}${ENV_SURFACE_GLSL}
void main(){vec3 p=worldPoint,N=normalize(worldNormal);if(!gl_FrontFacing)N=-N;vec4 A=texture(ta,vec3(rootPoint.xz/2.6,11.)),B=vec4(.9,.5,.5,1.);suppliedSurface(11.,rootPoint.xz,A,B);vec3 albedo=pow(A.rgb,vec3(2.2))*surfaceTint;float n=fb(rootPoint.xz*.13);albedo*=.85+.45*n;albedo=mix(albedo,albedo*vec3(1.52,1.17,.68),clamp(dryGrass+seed*.23,0.,.8));albedo*=mix(.60,1.22,bladeHeight);
 float s=shade(rootPoint)*cloudLight(p),diffuse=max(0.,dot(N,sund))*.62+.23;float back=pow(max(dot(normalize(cameraPosition-p),-sund),0.),3.)*.30*bladeHeight;vec3 light=ambient(vec3(0.,1.,0.))*.77+sunc*s*(diffuse+back);gl_FragColor=finish(albedo*light,p);}`;
const ASSET_GRASS_BEND=`
mat4 hoaGrassMatrix=modelMatrix*instanceMatrix;
vec3 hoaRoot=hoaGrassMatrix[3].xyz;
float hoaWeight=clamp(_wind.r,0.,1.);
float hoaHeight=length(hoaGrassMatrix[1].xyz)*hoaGrassSpan;
float hoaGust=.78+.22*sin(dot(hoaRoot.xz,vec2(.091,.063))-hoaGrassTime*1.35);
float hoaFlutter=sin(hoaGrassTime*3.2+_wind.g*6.2831853)*_wind.b*.05;
vec2 hoaBend=hoaGrassWind*hoaGust+vec2(-hoaGrassWind.y,hoaGrassWind.x)*hoaFlutter;
vec3 hoaOffset=vec3(hoaBend.x,-dot(hoaBend,hoaBend)*.14,hoaBend.y)*hoaHeight*hoaWeight*hoaWeight*.36;
/* Convert a world-space bend back through orthogonal instance axes. A clump's
   random heading never changes the prevailing wind direction. Root weights
   supplied by the source asset stay exactly anchored. */
transformed+=vec3(dot(hoaOffset,hoaGrassMatrix[0].xyz)/max(1e-8,dot(hoaGrassMatrix[0].xyz,hoaGrassMatrix[0].xyz)),dot(hoaOffset,hoaGrassMatrix[1].xyz)/max(1e-8,dot(hoaGrassMatrix[1].xyz,hoaGrassMatrix[1].xyz)),dot(hoaOffset,hoaGrassMatrix[2].xyz)/max(1e-8,dot(hoaGrassMatrix[2].xyz,hoaGrassMatrix[2].xyz)));
`;

/* Fixed-size spatial indices are discarded after a location rebuild. Large
   source triangles are clipped to this viewer's working radius when indexed. */
function spatialIndex(radius,cell=16){
 const n=Math.ceil(radius*2/cell),buckets=Array.from({length:n*n},()=>[]),entries=[];
 const cellAt=v=>clamp(Math.floor((v+radius)/cell),0,n-1);
 function add(record,x0,z0,x1,z1){if(x1<-radius||x0>radius||z1<-radius||z0>radius)return;const id=entries.push(record)-1;for(let z=cellAt(z0);z<=cellAt(z1);z++)for(let x=cellAt(x0);x<=cellAt(x1);x++)buckets[z*n+x].push(id);}
 return {entries,add,at(x,z){if(Math.abs(x)>radius||Math.abs(z)>radius)return [];return buckets[cellAt(z)*n+cellAt(x)];},some(x0,z0,x1,z1,test){for(let z=cellAt(z0);z<=cellAt(z1);z++)for(let x=cellAt(x0);x<=cellAt(x1);x++)for(const id of buckets[z*n+x])if(test(entries[id]))return true;return false;}};
}
function triangleHit(t,x,z){const ax=t[0],az=t[1],u=((t[4]-ax)*(z-az)-(t[5]-az)*(x-ax))*t[9],v=((t[3]-az)*(x-ax)-(t[2]-ax)*(z-az))*t[9];return u>=-1e-6&&v>=-1e-6&&u+v<=1.000001?t[6]+u*(t[7]-t[6])+v*(t[8]-t[6]):null;}
function triangle(a,b,c,layer,tint){const det=(b.z-a.z)*(c.x-a.x)-(b.x-a.x)*(c.z-a.z);if(Math.abs(det)<1e-7)return null;return [a.x,a.z,b.x,b.z,c.x,c.z,a.y,b.y,c.y,1/det,layer,...tint];}
function triangleOverlapsSquare(t,x,z,size){
 if(Math.max(t[0],t[2],t[4])<x||Math.min(t[0],t[2],t[4])>x+size||Math.max(t[1],t[3],t[5])<z||Math.min(t[1],t[3],t[5])>z+size)return false;
 const cx=x+size*.5,cz=z+size*.5;for(let i=0;i<3;i++){const j=(i+1)%3,nx=t[i*2+1]-t[j*2+1],nz=t[j*2]-t[i*2],a=nx*t[0]+nz*t[1],b=nx*t[2]+nz*t[3],c=nx*t[4]+nz*t[5],mid=nx*cx+nz*cz,r=(Math.abs(nx)+Math.abs(nz))*size*.5;if(Math.max(a,b,c)<mid-r||Math.min(a,b,c)>mid+r)return false;}return true;
}

export function createBaseSurfaceSampler(base,{radius=1600}={}){
 const floor=spatialIndex(radius,32),block=spatialIndex(radius,32),point=new T.Vector3,matrix=new T.Matrix4,instance=new T.Matrix4,box=new T.Box3;
 const a=new T.Vector3,b=new T.Vector3,c=new T.Vector3,colliders=[],staticColliderKeys=new Set;let sourceTriangles=0,obstructions=0;
 base.g?.updateWorldMatrix(true,true);
 for(const object of base.floors||[]){const P=object.geometry.attributes.position,I=object.geometry.index,C=object.geometry.attributes.tin;if(!P||!I||!C)continue;object.updateWorldMatrix(true,false);matrix.copy(object.matrixWorld);
  for(let j=0;j<I.count;j+=3){const ia=I.getX(j),ib=I.getX(j+1),ic=I.getX(j+2);a.fromBufferAttribute(P,ia).applyMatrix4(matrix);b.fromBufferAttribute(P,ib).applyMatrix4(matrix);c.fromBufferAttribute(P,ic).applyMatrix4(matrix);const layer=Math.round(C.getW(ia)*255),colour=[C.getX(ia)*2.0079,C.getY(ia)*2.0079,C.getZ(ia)*2.0079],t=triangle(a,b,c,layer,colour);sourceTriangles++;if(t)floor.add(t,Math.min(a.x,b.x,c.x),Math.min(a.z,b.z,c.z),Math.max(a.x,b.x,c.x),Math.max(a.z,b.z,c.z));}
 }
 const parking=base.meta?.b;if(parking)block.add({box:[parking[0]-.6,parking[2]-.6,parking[1]+.6,parking[3]+.6]},parking[0]-.6,parking[2]-.6,parking[1]+.6,parking[3]+.6);
 for(const object of base.solids||[]){const G=object.geometry,P=G.attributes.position,I=G.index,C=G.attributes.tin;if(!P||!I)continue;object.updateWorldMatrix(true,false);if(!G.boundingBox)G.computeBoundingBox();const tree=/^(fir|round|birch|maple|cyp|leaves|bush)/.test(object.userData.basePart||'');
  if(object.isInstancedMesh){for(let j=0;j<object.count;j++){if(object.userData.hoaOriginalMatrices?.has(j))instance.copy(object.userData.hoaOriginalMatrices.get(j));else object.getMatrixAt(j,instance);matrix.multiplyMatrices(object.matrixWorld,instance);box.copy(G.boundingBox).applyMatrix4(matrix);let x0=box.min.x-.35,z0=box.min.z-.35,x1=box.max.x+.35,z1=box.max.z+.35;
    if(tree){point.setFromMatrixPosition(matrix);const r=clamp((box.max.x-box.min.x)*.095,.45,1.5);x0=point.x-r;x1=point.x+r;z0=point.z-r;z1=point.z+r;}
    if(box.max.y>.03){block.add({box:[x0,z0,x1,z1]},x0,z0,x1,z1);obstructions++;if(!/^fence/.test(object.userData.basePart||''))colliders.push(new T.Box3(new T.Vector3(x0,box.min.y,z0),new T.Vector3(x1,tree?Math.min(box.max.y,box.min.y+2.2):box.max.y,z1)));}
   }
  }else{matrix.copy(object.matrixWorld);for(let j=0;j<I.count;j+=3){const ia=I.getX(j),ib=I.getX(j+1),ic=I.getX(j+2);const layer=C?Math.round(C.getW(ia)*255):0;if(layer>=21&&layer<=23)continue;a.fromBufferAttribute(P,ia).applyMatrix4(matrix);b.fromBufferAttribute(P,ib).applyMatrix4(matrix);c.fromBufferAttribute(P,ic).applyMatrix4(matrix);if(Math.max(a.y,b.y,c.y)<.03)continue;
    /* Unique quays, rails and crane legs are baked into a static mesh. Keep
       their vertical faces as small deduplicated boxes, not one giant box
       around an entire waterfront. Horizontal paving never becomes a wall. */
    const low=Math.min(a.y,b.y,c.y),high=Math.max(a.y,b.y,c.y);if(high>.35&&high-low>.25&&!/^fence/.test(object.userData.basePart||'')){const x0=Math.min(a.x,b.x,c.x)-.08,x1=Math.max(a.x,b.x,c.x)+.08,z0=Math.min(a.z,b.z,c.z)-.08,z1=Math.max(a.z,b.z,c.z)+.08,key=[x0,low,z0,x1,high,z1].map(n=>Math.round(n*100)).join(',');if(!staticColliderKeys.has(key)){staticColliderKeys.add(key);const bounds=new T.Box3(new T.Vector3(x0,low,z0),new T.Vector3(x1,high,z1));bounds.userData={id:object.userData.basePart||'static',kind:'static-face'};colliders.push(bounds);}}
    const t=triangle(a,b,c,layer,[1,1,1]);if(t){block.add({triangle:t},Math.min(a.x,b.x,c.x)-.25,Math.min(a.z,b.z,c.z)-.25,Math.max(a.x,b.x,c.x)+.25,Math.max(a.z,b.z,c.z)+.25);obstructions++;}}}
 }
 let checks=0;
 function floorAt(x,z){let top=null,y=-Infinity,hard=-Infinity;
  for(const id of floor.at(x,z)){const t=floor.entries[id],height=triangleHit(t,x,z);if(height===null)continue;if(!natural(t[10])&&t[10]!==50)hard=Math.max(hard,height);if(height>y+.0001||(Math.abs(height-y)<.0001&&!natural(t[10]))){top=t;y=height;}}
  return top?{y,layer:top[10],hard,tint:[top[11]**2,top[12]**2,top[13]**2]}:null;
 }
 function at(x,z){checks++;const s=floorAt(x,z);if(!s||!natural(s.layer)||s.hard>=s.y-.15)return null;const y=s.y;
  for(const id of block.at(x,z)){const o=block.entries[id];if(o.box){const q=o.box;if(x>=q[0]&&x<=q[2]&&z>=q[1]&&z<=q[3])return null;}else{const h=triangleHit(o.triangle,x,z);if(h!==null&&h>=y-.03)return null;}}
  return s;
 }
 function clearCell(x,z,size,minY){
  if(floor.some(x,z,x+size,z+size,t=>!natural(t[10])&&t[10]!==50&&triangleOverlapsSquare(t,x,z,size)))return false;
  return !block.some(x,z,x+size,z+size,o=>{if(o.box){const b=o.box;return b[2]>=x&&b[0]<=x+size&&b[3]>=z&&b[1]<=z+size;}return Math.max(o.triangle[6],o.triangle[7],o.triangle[8])>=minY-.03&&triangleOverlapsSquare(o.triangle,x,z,size);});
 }
 return {at,floorAt,clearCell,sourceTriangles,obstructions,colliders,radius,get checks(){return checks}};
}

function terrainProfile(name){return {name,snow:name==='severograd',coastal:name==='shiosaki'||name==='ravenswick',height:name==='highland'?.28:name==='range'?1.25:name==='severograd'?.58:name==='shiosaki'?.46:.74,rockiness:name==='highland'?.85:name==='range'?.7:.25,dry:name==='range'?.31:name==='highland'?.21:name==='fort-halden-mobilised'?.16:.045,blade:name==='highland'?.027:name==='range'?.32:.27};}

export function bladeGeometry(detailed=true){
 if(!detailed){const g=new T.BufferGeometry;g.setAttribute('position',new T.Float32BufferAttribute([-.5,0,0,.5,0,0,-.34,.35,.025,.34,.35,.025,-.17,.72,.10,.17,.72,.10,0,1,.21],3));g.setIndex([0,1,2,1,3,2,2,3,4,3,5,4,4,5,6]);g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();return g;}
 // Three separate curved leaves. Diamond cross sections have a real raised
 // midrib and a back face; close leaves retain volume when viewed edge-on.
 const positions=[],indices=[];
 for(let leaf=0;leaf<3;leaf++){const angle=leaf*2.399963,cs=Math.cos(angle),sn=Math.sin(angle),offset=positions.length/3,scale=leaf===0?1:.68+leaf*.10;
  for(const t of[0,.35,.72]){const w=(t===0?.56:t<.5?1:.48)*scale,curve=.25*t*t,thickness=.07*w;
   for(const [x,z]of[[-w*.5,0],[0,-thickness],[w*.5,0],[0,thickness]])positions.push(x*cs+(z+curve)*sn,t*scale,-x*sn+(z+curve)*cs);}
  positions.push(.25*sn,scale,.25*cs);
  for(let ring=0;ring<2;ring++)for(let k=0;k<4;k++){const a=offset+ring*4+k,b=offset+ring*4+(k+1)%4,c=a+4,d=b+4;indices.push(a,b,c,b,d,c);}
  for(let k=0;k<4;k++)indices.push(offset+8+k,offset+8+(k+1)%4,offset+12);
  indices.push(offset,offset+2,offset+1,offset,offset+3,offset+2);
 }
 const g=new T.BufferGeometry;g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setIndex(indices);g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();g.userData.dimensionalLeaves=3;return g;
}

export function createTerrain({scene,baseUniforms={},onChange=()=>{}}){
 const group=new T.Group;group.name='terrain-and-wind-grass';scene.add(group);const ground=new T.Group;ground.name='natural-terrain-relief';group.add(ground);const grass=new T.Group;grass.name='gpu-wind-grass';group.add(grass);const rocks=new T.Group;rocks.name='cc0-natural-boulder-outcrops';group.add(rocks);
 const uniforms={...baseUniforms,surfaceColour:baseUniforms.surfaceColour||{value:null},surfaceData:baseUniforms.surfaceData||{value:null},surfaceReady:baseUniforms.surfaceReady||{value:0},naturalMeters:baseUniforms.naturalMeters||{value:2},ta:baseUniforms.ta||{value:null},sky:baseUniforms.sky||{value:null},sh:baseUniforms.sh||{value:null},shm:baseUniforms.shm||{value:new T.Matrix4},sund:baseUniforms.sund||{value:new T.Vector3(0,1,0)},sunc:baseUniforms.sunc||{value:new T.Color('#eee4d2')},ambk:baseUniforms.ambk||{value:1},fogk:baseUniforms.fogk||{value:.002},shs:baseUniforms.shs||{value:2048},probe:baseUniforms.probe||{value:0},weatherTime:baseUniforms.weatherTime||{value:0},weatherWind:baseUniforms.weatherWind||{value:new T.Vector2(.75,.27)},cloudCover:baseUniforms.cloudCover||{value:.4},cloudShadow:baseUniforms.cloudShadow||{value:0},hasShadow:{value:0},windTime:{value:0},wind:{value:new T.Vector2},dryGrass:{value:0},rockiness:{value:0}};
 const earthMaterial=new T.ShaderMaterial({uniforms,vertexShader:GROUND_VERTEX,fragmentShader:GROUND_FRAGMENT});
 const grassMaterial=new T.ShaderMaterial({uniforms,vertexShader:GRASS_VERTEX,fragmentShader:GRASS_FRAGMENT,side:T.DoubleSide});
 const blade=bladeGeometry(),bladeLow=bladeGeometry(false),meshes=[],rockMeshes=[],accentMeshes=[],earthGeometries=new Set,windVelocity=new T.Vector2,windTarget=new T.Vector2,grassAnchor=new T.Vector2,grassQueue=[],horizonGeometries=new Set;const horizon=new T.Group;horizon.name='continuous-ground-to-horizon';group.add(horizon);let windSpeed=5,lastCalm=false,grassBytes=0,horizonField=null;
 let sampler=null,field=null,profile=terrainProfile('studio'),currentBase=null,active=false,visible=true,weatherEnabled=true,disposed=false,elapsed=0,dirty=true,boulderAsset=null,grassAsset=null,assetPromise=null,rockInstanceBytes=0,accentInstanceBytes=0;
 const stats={terrainChunks:0,terrainVertices:0,terrainTriangles:0,grassChunks:0,grassInstances:0,grassTriangles:0,gpuBytes:0,visibleGrassInstances:0,visibleTriangles:0,visibleDrawCalls:0,quality:0,bounds:[-RADIUS,RADIUS,-RADIUS,RADIUS],windSimulation:'GPU root-anchored bending; one shared damped wind state',sourceTriangles:0,obstructions:0,surfaceChecks:0,buildMilliseconds:0,rockInstances:0,rockTriangles:0,rockPlacements:[],boulderAsset:'not loaded',assetGeometryBytes:0,assetTextureBytes:0,accentClumps:0,accentTriangles:0,visibleAccentClumps:0,grassAsset:'not loaded',grassAssetGeometryBytes:0,grassAssetTextureBytes:0};

 function clearRocks(){stats.gpuBytes=Math.max(0,stats.gpuBytes-rockInstanceBytes);rockInstanceBytes=0;for(const q of rockMeshes)q.dispose?.();rockMeshes.length=0;rocks.clear();stats.rockInstances=stats.rockTriangles=0;stats.rockPlacements=[];}
 function clearAccents(){stats.gpuBytes=Math.max(0,stats.gpuBytes-accentInstanceBytes);accentInstanceBytes=0;for(const q of accentMeshes){q.removeFromParent();q.dispose?.();}accentMeshes.length=0;stats.accentClumps=stats.accentTriangles=stats.visibleAccentClumps=0;}
 function clear(){grassQueue.length=0;grassAnchor.set(0,0);grassBytes=0;horizonField=null;horizon.clear();for(const g of horizonGeometries)g.dispose();horizonGeometries.clear();for(const q of meshes)q.dispose?.();meshes.length=0;ground.clear();grass.clear();clearRocks();clearAccents();for(const g of earthGeometries)g.dispose();earthGeometries.clear();sampler=null;field=null;for(const k of ['terrainChunks','terrainVertices','terrainTriangles','grassChunks','grassInstances','grassTriangles','gpuBytes','visibleGrassInstances','visibleTriangles','visibleDrawCalls','sourceTriangles','obstructions','surfaceChecks','buildMilliseconds','horizonTriangles','horizonRadius','grassPending'])stats[k]=0;}
 function buildField(){
  const size=WIDTH*WIDTH,baseY=new Float32Array(size),height=new Float32Array(size),layer=new Uint8Array(size),tint=new Float32Array(size*3),valid=new Uint8Array(size),edge=new Uint8Array(size),cells=new Uint8Array((WIDTH-1)*(WIDTH-1));
  for(let z=0;z<WIDTH;z++)for(let x=0;x<WIDTH;x++){const i=z*WIDTH+x,X=x*STEP-RADIUS,Z=z*STEP-RADIUS,s=sampler.at(X,Z);if(!s)continue;baseY[i]=s.y;layer[i]=s.layer;tint.set(s.tint,i*3);valid[i]=1;edge[i]=255;}
  for(let z=0;z<WIDTH-1;z++)for(let x=0;x<WIDTH-1;x++){const i=z*WIDTH+x,ids=[i,i+1,i+WIDTH,i+WIDTH+1];if(!ids.every(j=>valid[j]&&layer[j]===layer[i]))continue;const X=x*STEP-RADIUS,Z=z*STEP-RADIUS,s=sampler.at(X+2,Z+2);if(!s||s.layer!==layer[i]||Math.abs(s.y-(baseY[i+1]+baseY[i+WIDTH])*.5)>=.08)continue;const a=sampler.at(X+STEP/3,Z+STEP/3),b=sampler.at(X+STEP*2/3,Z+STEP*2/3);if(!a||!b||Math.abs(a.y-(baseY[i]+baseY[i+1]+baseY[i+WIDTH])/3)>=.08||Math.abs(b.y-(baseY[i+1]+baseY[i+WIDTH]+baseY[i+WIDTH+1])/3)>=.08)continue;if(sampler.clearCell(X,Z,STEP,Math.min(...ids.map(j=>baseY[j]))))cells[z*(WIDTH-1)+x]=1;}
  /* Test the entire cell against source surfaces and obstruction footprints:
     a narrow path or tree trunk must not disappear between sampling points. */
  for(let z=0;z<WIDTH-1;z++)for(let x=0;x<WIDTH-1;x++)if(!cells[z*(WIDTH-1)+x]){const i=z*WIDTH+x;edge[i]=edge[i+1]=edge[i+WIDTH]=edge[i+WIDTH+1]=0;}
  /* Taper every exposed bank boundary into the old surface. The final edge is
     12 mm below the source, so there are no floating skirts or coplanar faces. */
  for(let z=0;z<WIDTH;z++)for(let x=0;x<WIDTH;x++){const i=z*WIDTH+x;if(!valid[i]||!x||!z||x===WIDTH-1||z===WIDTH-1){edge[i]=0;continue;}edge[i]=Math.min(edge[i],edge[i-1]+1,edge[i-WIDTH]+1);}
  for(let z=WIDTH-1;z>=0;z--)for(let x=WIDTH-1;x>=0;x--){const i=z*WIDTH+x;if(x<WIDTH-1&&z<WIDTH-1)edge[i]=Math.min(edge[i],edge[i+1]+1,edge[i+WIDTH]+1);if(!valid[i])continue;const X=x*STEP-RADIUS,Z=z*STEP-RADIUS,mounds=noise(X*.031+6,Z*.039+12)*.60+noise(X*.083,Z*.071)*.22+Math.max(0,.5-Math.abs(noise(X*.018,Z*.022)-.5))*1.3;const bank=profile.height*mounds*(.60+.60*smooth(35,165,Math.hypot(X,Z)))*smooth(0,4,edge[i]);height[i]=baseY[i]+bank-.012;}
  /* Accumulate normals once across the whole field, not separately per chunk.
     Shared boundary vertices therefore keep exactly the same lighting. */
  const normals=new Float32Array(size*3),addNormal=(i,x,y,z)=>{normals[i*3]+=x;normals[i*3+1]+=y;normals[i*3+2]+=z;};
  for(let z=0;z<WIDTH-1;z++)for(let x=0;x<WIDTH-1;x++)if(cells[z*(WIDTH-1)+x]){const a=z*WIDTH+x,b=a+1,c=a+WIDTH,d=c+1,nx=-STEP*(height[b]-height[a]),nz=-STEP*(height[c]-height[a]),mx=STEP*(height[c]-height[d]),mz=STEP*(height[b]-height[d]);for(const i of [a,c,b])addNormal(i,nx,STEP*STEP,nz);for(const i of [b,c,d])addNormal(i,mx,STEP*STEP,mz);}
  for(let i=0;i<size;i++){const o=i*3,k=Math.hypot(normals[o],normals[o+1],normals[o+2])||1;normals[o]/=k;normals[o+1]/=k;normals[o+2]/=k;}
  field={baseY,height,layer,tint,valid,cells,normals};
 }
 function reliefAt(x,z,s){const fx=(x+RADIUS)/STEP,fz=(z+RADIUS)/STEP,X=Math.floor(fx),Z=Math.floor(fz);if(X<0||Z<0||X>=WIDTH-1||Z>=WIDTH-1||!field.cells[Z*(WIDTH-1)+X])return s.y;const i=Z*WIDTH+X,u=fx-X,v=fz-Z,h=field.height;/* Same diagonal as the indexed mesh. */return Math.max(s.y,u+v<=1?h[i]+u*(h[i+1]-h[i])+v*(h[i+WIDTH]-h[i]):h[i+WIDTH+1]+(1-u)*(h[i+WIDTH]-h[i+WIDTH+1])+(1-v)*(h[i+1]-h[i+WIDTH+1]));}
 function buildEarth(){
  const N=CHUNK/STEP;for(let cz=0;cz<4;cz++)for(let cx=0;cx<4;cx++){const p=[],t=[],l=[],normal=[],ix=[],map=new Map;
   const vertex=(x,z)=>{const i=z*WIDTH+x;if(map.has(i))return map.get(i);const j=p.length/3;map.set(i,j);p.push(x*STEP-RADIUS,field.height[i],z*STEP-RADIUS);t.push(...field.tint.subarray(i*3,i*3+3));normal.push(...field.normals.subarray(i*3,i*3+3));l.push(field.layer[i]);return j;};
   for(let z=cz*N;z<(cz+1)*N;z++)for(let x=cx*N;x<(cx+1)*N;x++){if(!field.cells[z*(WIDTH-1)+x])continue;const a=vertex(x,z),b=vertex(x+1,z),c=vertex(x,z+1),d=vertex(x+1,z+1);ix.push(a,c,b,b,c,d);}
   if(!ix.length)continue;const G=new T.BufferGeometry;G.setAttribute('position',new T.Float32BufferAttribute(p,3));G.setAttribute('tint',new T.Float32BufferAttribute(t,3));G.setAttribute('surface',new T.Float32BufferAttribute(l,1));G.setAttribute('normal',new T.Float32BufferAttribute(normal,3));G.setIndex(ix);G.computeBoundingBox();G.computeBoundingSphere();earthGeometries.add(G);const mesh=new T.Mesh(G,earthMaterial);mesh.name=`terrain-${cx}-${cz}`;mesh.castShadow=false;mesh.receiveShadow=false;mesh.frustumCulled=true;mesh.raycast=()=>{};ground.add(mesh);stats.terrainVertices+=p.length/3;stats.terrainTriangles+=ix.length/3;stats.gpuBytes+=(p.length+t.length+l.length+p.length)*4+G.index.array.byteLength;
  }stats.terrainChunks=ground.children.length;
 }
 function grassCandidates(cx=0,cz=0){const candidates=[],X0=Math.floor(cx/GRASS_TILE),Z0=Math.floor(cz/GRASS_TILE);
  for(let z=Z0-8;z<=Z0+8;z++)for(let x=X0-8;x<=X0+8;x++){const X=(x+.5)*GRASS_TILE,Z=(z+.5)*GRASS_TILE;let count=0;for(let i=0;i<16;i++){const s=surfaceAt(x*GRASS_TILE+(i%4+.5)*GRASS_TILE/4,z*GRASS_TILE+(Math.floor(i/4)+.5)*GRASS_TILE/4);if(s&&s.layer===11)count++;}if(count>1)candidates.push({x,z,X,Z,key:x+':'+z,score:Math.hypot(X-cx,Z-cz)+Math.max(0,8-count)*2});}
  candidates.sort((a,b)=>a.score-b.score||a.z-b.z||a.x-b.x);return candidates.slice(0,MAX_CHUNKS);
 }
 function addGrassTile(tile){const roots=[],matrix=new T.Matrix4,rotation=new T.Quaternion,up=new T.Vector3(0,1,0),position=new T.Vector3,scale=new T.Vector3,colour=new T.Color;
  for(let k=0;k<3200&&roots.length<BLADES_PER_CHUNK;k++){const u=fract(k*.754877666+hash(tile.x,tile.z)),v=fract(k*.569840296+hash(tile.z+91,tile.x-53)),x=(tile.x+u)*GRASS_TILE,z=(tile.z+v)*GRASS_TILE,s=surfaceAt(x,z);if(!s||s.layer!==11)continue;let safe=true;for(const [dx,dz]of[[.18,0],[-.18,0],[0,.18],[0,-.18]])if(!surfaceAt(x+dx,z+dz)){safe=false;break;}if(!safe)continue;roots.push({x,z,y:s.height+.003,tint:s.tint,seed:hash(k+13,tile.x*31+tile.z)});}
  if(roots.length<100)return;const mesh=new T.InstancedMesh(blade,grassMaterial,roots.length);mesh.name='dimensional-grass-'+tile.key;mesh.castShadow=false;mesh.receiveShadow=false;mesh.frustumCulled=true;mesh.raycast=()=>{};
  roots.forEach((s,i)=>{const h=profile.blade*(.75+s.seed*1.5);matrix.compose(position.set(s.x,s.y,s.z),rotation.setFromAxisAngle(up,hash(i+tile.x,tile.z+19)*Math.PI*2),scale.set(.033+s.seed*.025,h,.033+s.seed*.025));mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,colour.setRGB(...s.tint));});mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true;mesh.computeBoundingBox();mesh.computeBoundingSphere();mesh.boundingBox.expandByScalar(.8);mesh.boundingSphere.radius+=.8;mesh.userData.capacity=roots.length;mesh.userData.center=new T.Vector3(tile.X,0,tile.Z);mesh.userData.distance=0;mesh.userData.tile=tile.key;mesh.userData.terrainKind='grass';grass.add(mesh);meshes.push(mesh);const bytes=roots.length*76;grassBytes+=bytes;stats.gpuBytes+=bytes;
 }
 function syncGrassStats(){stats.grassChunks=meshes.length;stats.grassInstances=meshes.reduce((n,q)=>n+q.userData.capacity,0);stats.grassTriangles=stats.grassInstances*(blade.index.count/3);stats.dimensionalBladeTriangles=blade.index.count/3;stats.grassPending=grassQueue.length;stats.grassAnchor=grassAnchor.toArray();}
 function buildGrass(){if(profile.snow)return;for(const tile of grassCandidates())addGrassTile(tile);syncGrassStats();}
 function followGrass(camera){if(profile.snow||!sampler)return;const x=Math.floor(camera.position.x/GRASS_TILE)*GRASS_TILE,z=Math.floor(camera.position.z/GRASS_TILE)*GRASS_TILE;if(x===grassAnchor.x&&z===grassAnchor.y)return;grassAnchor.set(x,z);const desired=grassCandidates(x,z),keys=new Set(desired.map(t=>t.key));
  for(let i=meshes.length-1;i>=0;i--)if(!keys.has(meshes[i].userData.tile)){const q=meshes[i],bytes=q.userData.capacity*76;q.removeFromParent();q.dispose?.();meshes.splice(i,1);stats.gpuBytes-=bytes;grassBytes-=bytes;}
  const existing=new Set(meshes.map(q=>q.userData.tile));grassQueue.length=0;grassQueue.push(...desired.filter(t=>!existing.has(t.key)));syncGrassStats();dirty=true;
 }
 // A square annulus overlaps the authored field edge and extends to 3.8km.
 // Coastal sectors remain sea; no land is generated across Shiosaki's harbour.
 function horizonHeight(x,z){if(profile.name==='shiosaki'&&x>-36)return null;if(profile.name==='ravenswick'&&z<-399)return null;const r=Math.max(Math.abs(x),Math.abs(z));if(r<700||r>3800)return null;const sx=clamp(x,-895,895),sz=clamp(z,profile.name==='ravenswick'?-398:-895,895),sample=sampler.floorAt(sx,sz);if(!sample||sample.layer===50)return null;const t=smooth(sample.layer===9?1250:880,sample.layer===9?2100:1500,r),ridge=22+noise(x*.0016+9,z*.0019)*90+noise(x*.004,z*.003)*22;return {y:sample.y-.035+t*ridge,layer:profile.snow?12:11,tint:natural(sample.layer)?sample.tint:profile.snow?[.95,.97,1]:[.78,.84,.65]};}
 function buildHorizon(){const radii=[700,800,895,980,1150,1400,1750,2200,2800,3800],axes=[...radii.map(x=>-x).reverse(),0,...radii],xs=[...axes],zs=[...axes];if(profile.name==='shiosaki')xs.push(-36);if(profile.name==='ravenswick')zs.push(-399);xs.sort((a,b)=>a-b);zs.sort((a,b)=>a-b);const positions=[],colours=[],surfaces=[],indices=[],cells=new Set;
  for(const z of zs)for(const x of xs){const s=horizonHeight(x,z);positions.push(x,s?.y??-.085,z);colours.push(...(s?.tint||[.55,.65,.5]));surfaces.push(s?.layer??-1);}
  for(let z=0;z<zs.length-1;z++)for(let x=0;x<xs.length-1;x++){const a=z*xs.length+x,b=a+1,c=a+xs.length,d=c+1;if([a,b,c,d].some(k=>surfaces[k]<0))continue;indices.push(a,c,b,b,c,d);cells.add(z*(xs.length-1)+x);}
  const g=new T.BufferGeometry;g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setAttribute('tint',new T.Float32BufferAttribute(colours,3));g.setAttribute('surface',new T.Float32BufferAttribute(surfaces,1));g.setIndex(indices);g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();horizonGeometries.add(g);const mesh=new T.Mesh(g,earthMaterial);mesh.name='continuous-outer-terrain';mesh.frustumCulled=true;mesh.raycast=()=>{};horizon.add(mesh);horizonField={xs,zs,positions,surfaces,cells};stats.horizonTriangles=indices.length/3;stats.horizonRadius=3800;stats.gpuBytes+=positions.length*8+colours.length*4+surfaces.length*4+g.index.array.byteLength;
 }
 function horizonSurface(x,z){if(!horizonField)return null;const {xs,zs,positions:p,surfaces,cells}=horizonField,X=xs.findIndex((v,i)=>i<xs.length-1&&x>=v&&x<=xs[i+1]),Z=zs.findIndex((v,i)=>i<zs.length-1&&z>=v&&z<=zs[i+1]);if(X<0||Z<0||!cells.has(Z*(xs.length-1)+X))return null;const a=Z*xs.length+X,b=a+1,c=a+xs.length,d=c+1,u=(x-xs[X])/(xs[X+1]-xs[X]),v=(z-zs[Z])/(zs[Z+1]-zs[Z]),h=i=>p[i*3+1],y=u+v<=1?h(a)+u*(h(b)-h(a))+v*(h(c)-h(a)):h(d)+(1-u)*(h(c)-h(d))+(1-v)*(h(b)-h(d));return {y,layer:surfaces[a],tint:[.78,.84,.65]};}
 function buildRocks(){
  clearRocks();if(!boulderAsset||!sampler||!field||!active||profile.snow)return;const count=['range','highland'].includes(profile.name)?14:profile.coastal?8:5,S=profile.name==='highland'?.1:1,placements=[],matrix=new T.Matrix4,rotation=new T.Quaternion,up=new T.Vector3(0,1,0),point=new T.Vector3,size=new T.Vector3;
  for(let i=0;i<220&&placements.length<count;i++){const angle=i*2.39996323,r=82+(i%7)*15,x=Math.cos(angle)*r,z=Math.sin(angle)*r,s=sampler.at(x,z);if(!s||![11,13].includes(s.layer))continue;const k=(.70+hash(i,31)*.65)*S,margin=2.1*k;let safe=true,min=Infinity,max=-Infinity;for(const [dx,dz]of [[0,0],[-margin,-margin],[margin,-margin],[-margin,margin],[margin,margin]]){const n=sampler.at(x+dx,z+dz);if(!n||![11,13].includes(n.layer)){safe=false;break;}const h=reliefAt(x+dx,z+dz,n);min=Math.min(min,h);max=Math.max(max,h);}if(!safe||max-min>.32*k||placements.some(p=>Math.hypot(p.x-x,p.z-z)<7))continue;const y=reliefAt(x,z,s)-boulderAsset.bounds.min.y*k-boulderAsset.height*k*.14;matrix.compose(point.set(x,y,z),rotation.setFromAxisAngle(up,hash(i,73)*Math.PI*2),size.setScalar(k));placements.push({x,y,z,k,matrix:matrix.clone()});}
  boulderAsset.scene.traverse(o=>{if(!o.isMesh||!placements.length)return;const mesh=new T.InstancedMesh(o.geometry,o.material,placements.length);mesh.name='licensed-boulder-'+(o.name||rockMeshes.length);placements.forEach((p,i)=>mesh.setMatrixAt(i,new T.Matrix4().multiplyMatrices(p.matrix,o.matrixWorld)));mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingBox();mesh.computeBoundingSphere();mesh.frustumCulled=true;mesh.castShadow=false;mesh.receiveShadow=true;mesh.raycast=()=>{};mesh.userData.capacity=placements.length;mesh.userData.triangles=(o.geometry.index?.count||o.geometry.attributes.position.count)/3;rocks.add(mesh);rockMeshes.push(mesh);stats.rockTriangles+=mesh.userData.triangles*placements.length;stats.gpuBytes+=placements.length*64;rockInstanceBytes+=placements.length*64;});stats.rockInstances=placements.length;stats.rockPlacements=placements.map(({x,y,z,k})=>({x,y,z,scale:k}));dirty=true;
 }
 function buildAccents(){
  clearAccents();if(!grassAsset||!sampler||!field||!active||profile.snow)return;const S=profile.name==='highland'?.1:1,rootMatrix=new T.Matrix4,pose=new T.Matrix4,rotation=new T.Quaternion,up=new T.Vector3(0,1,0),point=new T.Vector3,scale=new T.Vector3,placements=[];
  const radius=Math.max(Math.hypot(grassAsset.bounds.min.x,grassAsset.bounds.min.z),Math.hypot(grassAsset.bounds.max.x,grassAsset.bounds.max.z));
  for(const chunk of meshes)for(let i=0;i<16;i++){const fraction=(i+.37)/16;chunk.getMatrixAt(Math.floor((chunk.userData.capacity-1)*fraction),rootMatrix);const x=rootMatrix.elements[12],z=rootMatrix.elements[14],s=sampler.at(x,z),k=(.74+hash(x,z)*.36)*S,margin=Math.max(.2,radius)*k;if(!s||s.layer!==11)continue;let safe=true;const y=reliefAt(x,z,s);for(const [dx,dz]of [[-margin,-margin],[margin,-margin],[-margin,margin],[margin,margin]]){const n=sampler.at(x+dx,z+dz);if(!n||n.layer!==11||Math.abs(reliefAt(x+dx,z+dz,n)-y)>.12*S){safe=false;break;}}if(!safe)continue;pose.compose(point.set(x,y-grassAsset.bounds.min.y*k-.008*S,z),rotation.setFromAxisAngle(up,hash(x+11,z)*Math.PI*2),scale.setScalar(k));placements.push(pose.clone());}
  /* At most 384 uploaded clumps share one instanced draw per source material.
     Matrices change only when the local grass tiles move or an asset loads. */
  grassAsset.scene.traverse(o=>{if(!o.isMesh||!placements.length)return;const mesh=new T.InstancedMesh(o.geometry,o.material,placements.length);mesh.name='licensed-wind-grass-clumps';placements.forEach((m,i)=>mesh.setMatrixAt(i,new T.Matrix4().multiplyMatrices(m,o.matrixWorld)));mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingBox();mesh.computeBoundingSphere();mesh.boundingSphere.radius+=.35*S;mesh.castShadow=false;mesh.receiveShadow=true;mesh.frustumCulled=true;mesh.raycast=()=>{};mesh.userData.capacity=placements.length;mesh.userData.center=mesh.boundingSphere.center.clone();mesh.userData.triangles=(o.geometry.index?.count||o.geometry.attributes.position.count)/3;mesh.userData.terrainKind='licensed-grass';grass.add(mesh);accentMeshes.push(mesh);stats.accentTriangles+=placements.length*mesh.userData.triangles;stats.gpuBytes+=placements.length*64;accentInstanceBytes+=placements.length*64;});stats.accentClumps=placements.length;dirty=true;
 }
 function freeAsset(asset){const geometries=new Set,materials=new Set,textures=new Set;asset?.traverse(o=>{if(!o.isMesh)return;geometries.add(o.geometry);for(const m of (Array.isArray(o.material)?o.material:[o.material])){materials.add(m);for(const v of Object.values(m))if(v?.isTexture)textures.add(v);}});geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());textures.forEach(t=>t.dispose());}
 function useBoulderAsset(asset){if(disposed){freeAsset(asset);return false;}if(boulderAsset?.scene===asset)return true;clearRocks();freeAsset(boulderAsset?.scene);asset.updateMatrixWorld(true);const bounds=new T.Box3().setFromObject(asset);boulderAsset={scene:asset,bounds,height:bounds.max.y-bounds.min.y};const textures=new Set,geometries=new Set;asset.traverse(o=>{if(!o.isMesh)return;geometries.add(o.geometry);for(const m of (Array.isArray(o.material)?o.material:[o.material]))for(const v of Object.values(m))if(v?.isTexture)textures.add(v);});stats.assetGeometryBytes=[...geometries].reduce((n,g)=>n+Object.values(g.attributes).reduce((k,a)=>k+a.array.byteLength,0)+(g.index?.array.byteLength||0),0);stats.assetTextureBytes=[...textures].reduce((n,t)=>n+(t.image?.width||0)*(t.image?.height||0)*4*4/3,0);stats.boulderAsset='CC0 tevy broken-granite-boulder';buildRocks();onChange();return true;}
 function useGrassAsset(asset,{label='Supplied grass clump with GPU wind'}={}){
  if(disposed){freeAsset(asset);return false;}if(grassAsset?.scene===asset)return true;clearAccents();freeAsset(grassAsset?.scene);asset.updateMatrixWorld(true);
  const bounds=new T.Box3().setFromObject(asset),textures=new Set,geometries=new Set;grassAsset={scene:asset,bounds};
  asset.traverse(o=>{if(!o.isMesh)return;const geometry=o.geometry;geometries.add(geometry);if(!geometry.boundingBox)geometry.computeBoundingBox();const span=Math.max(.001,geometry.boundingBox.max.y-geometry.boundingBox.min.y);
   if(!geometry.attributes._wind){const positions=geometry.attributes.position,weights=new Float32Array(positions.count*3);for(let i=0;i<positions.count;i++){weights[i*3]=clamp((positions.getY(i)-geometry.boundingBox.min.y)/span,0,1);weights[i*3+1]=hash(positions.getX(i),positions.getZ(i));weights[i*3+2]=.7;}geometry.setAttribute('_wind',new T.Float32BufferAttribute(weights,3));}
   for(const material of(Array.isArray(o.material)?o.material:[o.material])){for(const v of Object.values(material))if(v?.isTexture)textures.add(v);material.onBeforeCompile=shader=>{shader.uniforms.hoaGrassTime=uniforms.windTime;shader.uniforms.hoaGrassWind=uniforms.wind;shader.uniforms.hoaGrassSpan={value:span};shader.vertexShader='attribute vec3 _wind;uniform float hoaGrassTime,hoaGrassSpan;uniform vec2 hoaGrassWind;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n'+ASSET_GRASS_BEND);};material.customProgramCacheKey=()=> 'hoa-supplied-grass-wind-v2';material.needsUpdate=true;}
  });
  stats.grassAssetGeometryBytes=[...geometries].reduce((n,g)=>n+Object.values(g.attributes).reduce((k,a)=>k+a.array.byteLength,0)+(g.index?.array.byteLength||0),0);stats.grassAssetTextureBytes=[...textures].reduce((n,t)=>n+(t.image?.width||0)*(t.image?.height||0)*4*4/3,0);stats.grassAsset=label;buildAccents();onChange();return true;
 }
 function loadAssets({boulderURL,grassURL}={}){
  if(assetPromise)return assetPromise;if(disposed)return Promise.resolve(false);
  const assetURL=path=>typeof document!=='undefined'?new URL('assets/vendor/'+path,document.baseURI).href:null,tasks=[],rock=boulderURL||assetURL('tevy-environment/broken-granite-boulder.glb'),clump=grassURL||assetURL('hoa-woodland/grass-clump.glb');
  if(rock)tasks.push(new T.GLTFLoader().loadAsync(rock).then(result=>useBoulderAsset(result.scene)));
  if(clump)tasks.push(new T.GLTFLoader().loadAsync(clump).then(result=>useGrassAsset(result.scene,{label:'Nicholas-3D supplied grass clump (CC Attribution), GPU wind'})).catch(error=>{if(grassURL||disposed)throw error;const fallback=assetURL('tevy-environment/grass-clump.glb');if(!fallback)throw error;return new T.GLTFLoader().loadAsync(fallback).then(result=>useGrassAsset(result.scene,{label:'CC0 tevy fallback grass clump, GPU wind'}));}));
  assetPromise=Promise.allSettled(tasks).then(results=>results.some(r=>r.status==='fulfilled'&&r.value));return assetPromise;
 }
 function setEnvironment({name='studio',base=null}={}){
  if(disposed)return profile;if(base===currentBase&&name===profile.name)return profile;const start=performance.now();clear();currentBase=base;profile=terrainProfile(name);active=!!base&&!['studio','space','sea','sky'].includes(name);group.visible=visible&&active;elapsed=0;uniforms.windTime.value=0;uniforms.wind.value.set(0,0);windVelocity.set(0,0);uniforms.dryGrass.value=profile.dry;uniforms.rockiness.value=profile.rockiness;uniforms.hasShadow.value=baseUniforms.sh?.value?1:0;
  if(active&&(base.floors||[]).length){sampler=createBaseSurfaceSampler(base);buildField();buildEarth();buildHorizon();buildGrass();buildRocks();buildAccents();stats.sourceTriangles=sampler.sourceTriangles;stats.obstructions=sampler.obstructions;stats.surfaceChecks=sampler.checks;}stats.buildMilliseconds=performance.now()-start;dirty=true;return profile;
 }
 /* Sphere/frustum intersection without allocating vectors or relying on a
    vendor export. It uses the camera's standard world-to-clip matrix. */
 const clip=new T.Matrix4;
 function inView(sphere){const e=clip.elements,x=sphere.center.x,y=sphere.center.y,z=sphere.center.z,r=sphere.radius;for(let axis=0;axis<3;axis++)for(let sign=-1;sign<=1;sign+=2){const a=e[3]+sign*e[axis],b=e[7]+sign*e[axis+4],c=e[11]+sign*e[axis+8],d=e[15]+sign*e[axis+12];if(a*x+b*y+c*z+d<-r*Math.hypot(a,b,c))return false;}return true;}
 function update({dt=.016,camera,quality=0,calm=false,walking=false,weatherEnabled:weather}={}){
  if(disposed||!visible||!active||!group.visible)return {animated:false,shadowDirty:false,dirty:false};if(typeof weather==='boolean')setWeatherVisible(weather);
  const level=clamp(quality|0,0,3),budget=QUALITY[level];lastCalm=calm;if(walking&&camera)followGrass(camera);if(grassQueue.length){for(let i=0;i<2&&grassQueue.length;i++)addGrassTile(grassQueue.shift());syncGrassStats();dirty=true;if(!grassQueue.length)buildAccents();}stats.quality=level;uniforms.hasShadow.value=baseUniforms.sh?.value?1:0;
  if(camera){camera.updateMatrixWorld();clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);for(const q of meshes)q.userData.distance=Math.hypot(q.userData.center.x-camera.position.x,q.userData.center.z-camera.position.z);meshes.sort((a,b)=>a.userData.distance-b.userData.distance);}
  let left=budget.blades,chunks=0,instances=0,drawCalls=0,triangles=0,changed=dirty;dirty=false;
  for(const q of meshes){const old=q.visible,previous=q.count,d=q.userData.distance;const density=(.20+.80*(1-smooth(35,budget.distance,d)))*(level===2?.64:1);const count=Math.min(left,Math.floor(q.userData.capacity*density));q.visible=chunks<budget.chunks&&count>16&&d<budget.distance&&(!camera||inView(q.boundingSphere));q.count=q.visible?count:0;const detailed=d<[44,34,20,0][level],geometry=detailed?blade:bladeLow;if(q.geometry!==geometry){q.geometry=geometry;changed=true;}if(q.visible){left-=q.count;instances+=q.count;chunks++;drawCalls++;triangles+=q.count*geometry.index.count/3;}if(old!==q.visible||previous!==q.count)changed=true;}
  for(const q of ground.children){const on=!camera||inView(q.geometry.boundingSphere);if(q.visible!==on)changed=true;q.visible=on;if(on){drawCalls++;triangles+=q.geometry.index.count/3;}}
  for(const q of rockMeshes){const count=Math.min(q.userData.capacity,[14,10,4,0][level]),on=count>0&&(!camera||inView(q.boundingSphere));if(q.visible!==on||q.count!==count)changed=true;q.visible=on;q.count=count;if(on){drawCalls++;triangles+=count*q.userData.triangles;}}
  let accents=0,accentBudget=[384,192,64,0][level];for(const q of accentMeshes){const distance=camera?Math.hypot(q.userData.center.x-camera.position.x,q.userData.center.z-camera.position.z):0,count=Math.min(q.userData.capacity,accentBudget),on=count>0&&distance<[115,90,65,0][level]&&(!camera||inView(q.boundingSphere));if(q.visible!==on||q.count!==(on?count:0))changed=true;q.visible=on;q.count=on?count:0;if(on){accentBudget-=count;accents+=count;drawCalls++;triangles+=count*q.userData.triangles;}}
  for(const q of horizon.children)if(!camera||inView(q.geometry.boundingSphere)){drawCalls++;triangles+=q.geometry.index.count/3;}
  stats.visibleGrassInstances=instances;stats.visibleAccentClumps=accents;stats.visibleDrawCalls=drawCalls;stats.visibleTriangles=triangles;
  if(weatherEnabled&&!calm){const step=Math.min(.05,Math.max(0,dt));elapsed+=step;uniforms.windTime.value=elapsed;const weatherWind=uniforms.weatherWind.value,strength=.30+.11*Math.sin(elapsed*.63)+.06*Math.sin(elapsed*1.37);const speedScale=windSpeed/5,headingLength=Math.max(.001,weatherWind.length());windTarget.set(weatherWind.x/headingLength*strength*speedScale,weatherWind.y/headingLength*strength*speedScale);/* one damped spring for the whole field; blade roots and coherent gusts are GPU work */const w=uniforms.wind.value;windVelocity.x+=(windTarget.x-w.x)*15*step;windVelocity.y+=(windTarget.y-w.y)*15*step;windVelocity.multiplyScalar(Math.exp(-5.6*step));w.addScaledVector(windVelocity,step);}
  return {animated:(instances>0||accents>0)&&weatherEnabled&&!calm,shadowDirty:false,dirty:changed,stats};
 }
 function setVisible(on){const next=!!on;if(next!==visible)dirty=true;visible=next;group.visible=visible&&active;if(!visible){stats.visibleGrassInstances=stats.visibleAccentClumps=stats.visibleDrawCalls=stats.visibleTriangles=0;}}
 function setWeatherVisible(on){if(weatherEnabled!==!!on)dirty=true;weatherEnabled=!!on;/* Hold the last pose; preference changes never snap thousands of blades. */}
 function surfaceAt(x,z){if(!sampler||!field)return null;const s=sampler.at(x,z),outer=horizonSurface(x,z);if(s)return {...s,height:Math.max(reliefAt(x,z,s),outer?.y??-Infinity)};return outer&&Math.max(Math.abs(x),Math.abs(z))>900?{...outer,height:outer.y,extended:true}:null;}
 function sampleFloor(x,z){if(!sampler)return null;const s=sampler.floorAt(x,z),outer=horizonSurface(x,z);if(s){const naturalSurface=natural(s.layer)?surfaceAt(x,z):null,height=naturalSurface?.height??s.y;if(outer&&outer.y>height+.001)return {...outer,height:outer.y,extended:true};return {...s,height};}return outer?{...outer,height:outer.y,extended:true}:null;}
 function setWind({direction,speed}={}){if(direction){const x=Array.isArray(direction)?direction[0]:direction.x,z=Array.isArray(direction)?direction[1]:direction.y??direction.z;if(Number.isFinite(x)&&Number.isFinite(z)&&Math.hypot(x,z)>.001)uniforms.weatherWind.value.set(x,z).normalize();}if(Number.isFinite(speed))windSpeed=clamp(speed,0,12);dirty=true;}
 const wind={time:uniforms.windTime,direction:uniforms.weatherWind,vector:uniforms.wind,get speed(){return windSpeed},get enabled(){return weatherEnabled&&!lastCalm}};
 function dispose(){if(disposed)return;disposed=true;clear();freeAsset(boulderAsset?.scene);freeAsset(grassAsset?.scene);boulderAsset=grassAsset=null;group.removeFromParent();blade.dispose();bladeLow.dispose();earthMaterial.dispose();grassMaterial.dispose();currentBase=null;}
 return {group,ground,grass,rocks,horizon,uniforms,wind,stats,setWind,sampleFloor,getColliders:()=>sampler?.colliders||[],setEnvironment,update,setVisible,setWeatherVisible,surfaceAt,loadAssets,useBoulderAsset,useGrassAsset,dispose,get profile(){return profile}};
}
