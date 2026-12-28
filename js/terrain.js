/* Terrain enrichment for the existing airfield layouts.
   The base's real floor triangles decide where earth and vegetation can exist.
   Roads, aprons, water, parking clearance and building footprints stay clear.
   The supplied textured grass cards share the automatic scene wind field.
   Anchored leaf bending and its shadow deformation run on the GPU. */
import * as T from './vendor/three.min.js';
import {ENV_SURFACE_GLSL} from './environment-materials.js?v=20261228-terrain';
import {createWindField} from './wind-field.js?v=20261228-grass';
import {createRealtimeGrass} from './grass-layer.js?v=20261228-grass';

const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t);};
const fract=v=>v-Math.floor(v);
const hash=(x,z)=>fract(Math.sin(x*127.1+z*311.7)*43758.5453123);
const noise=(x,z)=>{const X=Math.floor(x),Z=Math.floor(z),u=smooth(0,1,fract(x)),v=smooth(0,1,fract(z));return (hash(X,Z)*(1-u)+hash(X+1,Z)*u)*(1-v)+(hash(X,Z+1)*(1-u)+hash(X+1,Z+1)*u)*v;};
const natural=l=>l===11||l===12||l===13;
const RADIUS=224,STEP=4,WIDTH=RADIUS*2/STEP+1,CHUNK=112;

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
 function clearGrassCell(x,z,size,minY){return !floor.some(x,z,x+size,z+size,t=>t[10]!==11&&triangleOverlapsSquare(t,x,z,size))&&clearCell(x,z,size,minY);}
 return {at,floorAt,clearCell,clearGrassCell,sourceTriangles,obstructions,colliders,radius,get checks(){return checks}};
}

function terrainProfile(name){return {name,snow:name==='severograd',coastal:name==='shiosaki'||name==='ravenswick',height:name==='highland'?.28:name==='range'?1.25:name==='severograd'?.58:name==='shiosaki'?.46:.74,rockiness:name==='highland'?.85:name==='range'?.7:.25,dry:name==='range'?.31:name==='highland'?.21:name==='fort-halden-mobilised'?.16:.045};}

export function createTerrain({scene,baseUniforms={},onChange=()=>{},windField=null,loadGLTF=null}){
 const group=new T.Group;group.name='terrain-and-wind-grass';scene.add(group);const ground=new T.Group;ground.name='natural-terrain-relief';group.add(ground);const grass=new T.Group;grass.name='authored-realtime-grass';group.add(grass);const rocks=new T.Group;rocks.name='cc0-natural-boulder-outcrops';group.add(rocks);
 const uniforms={...baseUniforms,surfaceColour:baseUniforms.surfaceColour||{value:null},surfaceData:baseUniforms.surfaceData||{value:null},surfaceReady:baseUniforms.surfaceReady||{value:0},naturalMeters:baseUniforms.naturalMeters||{value:2},ta:baseUniforms.ta||{value:null},sky:baseUniforms.sky||{value:null},sh:baseUniforms.sh||{value:null},shm:baseUniforms.shm||{value:new T.Matrix4},sund:baseUniforms.sund||{value:new T.Vector3(0,1,0)},sunc:baseUniforms.sunc||{value:new T.Color('#eee4d2')},ambk:baseUniforms.ambk||{value:1},fogk:baseUniforms.fogk||{value:.002},shs:baseUniforms.shs||{value:2048},probe:baseUniforms.probe||{value:0},weatherTime:baseUniforms.weatherTime||{value:0},weatherWind:baseUniforms.weatherWind||{value:new T.Vector2(.75,.27)},cloudCover:baseUniforms.cloudCover||{value:.4},cloudShadow:baseUniforms.cloudShadow||{value:0},hasShadow:{value:0},windTime:{value:0},wind:{value:new T.Vector2},dryGrass:{value:0},rockiness:{value:0}};
 const earthMaterial=new T.ShaderMaterial({uniforms,vertexShader:GROUND_VERTEX,fragmentShader:GROUND_FRAGMENT});
 const wind=windField||createWindField({name:'studio'});uniforms.windTime=wind.time;uniforms.wind=wind.vector;
 const rockMeshes=[],earthGeometries=new Set,horizonGeometries=new Set;const horizon=new T.Group;horizon.name='continuous-ground-to-horizon';group.add(horizon);
 let sampler=null,field=null,horizonField=null,profile=terrainProfile('studio'),currentBase=null,active=false,visible=true,weatherEnabled=true,disposed=false,dirty=true,boulderAsset=null,rockInstanceBytes=0,grassBytes=0;
 let rockRequest=0,grassRequest=0,pendingRock=null,pendingGrass=null,rockURLLoaded=null,grassURLLoaded=null;
 const readGLTF=loadGLTF||(url=>new T.GLTFLoader().loadAsync(url));
 const stats={terrainChunks:0,terrainVertices:0,terrainTriangles:0,gpuBytes:0,visibleTriangles:0,visibleDrawCalls:0,quality:0,bounds:[-RADIUS,RADIUS,-RADIUS,RADIUS],windSimulation:'Shared advected wind; rooted textured cards with damped leaf response',sourceTriangles:0,obstructions:0,surfaceChecks:0,buildMilliseconds:0,rockInstances:0,rockTriangles:0,rockPlacements:[],boulderAsset:'not loaded',assetGeometryBytes:0,assetTextureBytes:0};
 const foliage=createRealtimeGrass({group:grass,uniforms,wind,surfaceAt:grassSurfaceAt,clearFootprint:grassFootprintClear,lightingGLSL:LIGHT,noiseGLSL:NOISE,onChange:()=>{syncGrassStats();dirty=true;onChange();}});
 function syncGrassStats(){const next=foliage.stats.grassInstanceBytes;stats.gpuBytes=Math.max(0,stats.gpuBytes-grassBytes)+next;grassBytes=next;Object.assign(stats,foliage.stats);}
 syncGrassStats();
 function clearRocks(){stats.gpuBytes=Math.max(0,stats.gpuBytes-rockInstanceBytes);rockInstanceBytes=0;for(const q of rockMeshes)q.dispose?.();rockMeshes.length=0;rocks.clear();stats.rockInstances=stats.rockTriangles=0;stats.rockPlacements=[];}
 function clear(){foliage.setEnvironment({profile,active:false});syncGrassStats();horizonField=null;horizon.clear();for(const g of horizonGeometries)g.dispose();horizonGeometries.clear();ground.clear();clearRocks();for(const g of earthGeometries)g.dispose();earthGeometries.clear();sampler=null;field=null;for(const k of ['terrainChunks','terrainVertices','terrainTriangles','gpuBytes','visibleTriangles','visibleDrawCalls','sourceTriangles','obstructions','surfaceChecks','buildMilliseconds','horizonTriangles','horizonRadius'])stats[k]=0;grassBytes=0;}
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
 // A square annulus overlaps the authored field edge and extends to 3.8km.
 // Coastal sectors remain sea; no land is generated across Shiosaki's harbour.
 function horizonHeight(x,z){if(profile.name==='shiosaki'&&x>-36)return null;if(profile.name==='ravenswick'&&z<-399)return null;const r=Math.max(Math.abs(x),Math.abs(z));if(r<700||r>3800)return null;const sx=clamp(x,-895,895),sz=clamp(z,profile.name==='ravenswick'?-398:-895,895),sample=sampler.floorAt(sx,sz);if(!sample||sample.layer===50)return null;const t=smooth(sample.layer===9?1250:880,sample.layer===9?2100:1500,r),ridge=22+noise(x*.0016+9,z*.0019)*90+noise(x*.004,z*.003)*22;return {y:sample.y-.035+t*ridge,layer:profile.snow?12:11,tint:natural(sample.layer)?sample.tint:profile.snow?[.95,.97,1]:[.78,.84,.65]};}
 function buildHorizon(){const radii=[700,800,895,980,1150,1400,1750,2200,2800,3800],axes=[...radii.map(x=>-x).reverse(),0,...radii],xs=[...axes],zs=[...axes];if(profile.name==='shiosaki')xs.push(-36);if(profile.name==='ravenswick')zs.push(-399);xs.sort((a,b)=>a-b);zs.sort((a,b)=>a-b);const positions=[],colours=[],surfaces=[],indices=[],cells=new Set;
  for(const z of zs)for(const x of xs){const s=horizonHeight(x,z);positions.push(x,s?.y??-.085,z);colours.push(...(s?.tint||[.55,.65,.5]));surfaces.push(s?.layer??-1);}
  for(let z=0;z<zs.length-1;z++)for(let x=0;x<xs.length-1;x++){const a=z*xs.length+x,b=a+1,c=a+xs.length,d=c+1;if([a,b,c,d].some(k=>surfaces[k]<0))continue;indices.push(a,c,b,b,c,d);cells.add(z*(xs.length-1)+x);}
  const g=new T.BufferGeometry;g.setAttribute('position',new T.Float32BufferAttribute(positions,3));g.setAttribute('tint',new T.Float32BufferAttribute(colours,3));g.setAttribute('surface',new T.Float32BufferAttribute(surfaces,1));g.setIndex(indices);g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();horizonGeometries.add(g);const mesh=new T.Mesh(g,earthMaterial);mesh.name='continuous-outer-terrain';mesh.frustumCulled=true;mesh.raycast=()=>{};horizon.add(mesh);horizonField={xs,zs,positions,surfaces,cells};stats.horizonTriangles=indices.length/3;stats.horizonRadius=3800;stats.gpuBytes+=positions.length*8+colours.length*4+surfaces.length*4+g.index.array.byteLength;
 }
 function horizonSurface(x,z){const radius=Math.max(Math.abs(x),Math.abs(z));if(!horizonField||radius<700||radius>3800)return null;const {xs,zs,positions:p,surfaces,cells}=horizonField,X=xs.findIndex((v,i)=>i<xs.length-1&&x>=v&&x<=xs[i+1]),Z=zs.findIndex((v,i)=>i<zs.length-1&&z>=v&&z<=zs[i+1]);if(X<0||Z<0||!cells.has(Z*(xs.length-1)+X))return null;const a=Z*xs.length+X,b=a+1,c=a+xs.length,d=c+1,u=(x-xs[X])/(xs[X+1]-xs[X]),v=(z-zs[Z])/(zs[Z+1]-zs[Z]),h=i=>p[i*3+1],y=u+v<=1?h(a)+u*(h(b)-h(a))+v*(h(c)-h(a)):h(d)+(1-u)*(h(c)-h(d))+(1-v)*(h(b)-h(d));return {y,layer:surfaces[a],tint:[.78,.84,.65]};}
 function buildRocks(){
  clearRocks();if(!boulderAsset||!sampler||!field||!active||profile.snow)return;const count=['range','highland'].includes(profile.name)?14:profile.coastal?8:5,S=profile.name==='highland'?.1:1,placements=[],matrix=new T.Matrix4,rotation=new T.Quaternion,up=new T.Vector3(0,1,0),point=new T.Vector3,size=new T.Vector3;
  for(let i=0;i<220&&placements.length<count;i++){const angle=i*2.39996323,r=82+(i%7)*15,x=Math.cos(angle)*r,z=Math.sin(angle)*r,s=sampler.at(x,z);if(!s||![11,13].includes(s.layer))continue;const k=(.70+hash(i,31)*.65)*S,margin=2.1*k;let safe=true,min=Infinity,max=-Infinity;for(const [dx,dz]of [[0,0],[-margin,-margin],[margin,-margin],[-margin,margin],[margin,margin]]){const n=sampler.at(x+dx,z+dz);if(!n||![11,13].includes(n.layer)){safe=false;break;}const h=reliefAt(x+dx,z+dz,n);min=Math.min(min,h);max=Math.max(max,h);}if(!safe||max-min>.32*k||placements.some(p=>Math.hypot(p.x-x,p.z-z)<7))continue;const y=reliefAt(x,z,s)-boulderAsset.bounds.min.y*k-boulderAsset.height*k*.14;matrix.compose(point.set(x,y,z),rotation.setFromAxisAngle(up,hash(i,73)*Math.PI*2),size.setScalar(k));placements.push({x,y,z,k,matrix:matrix.clone()});}
  boulderAsset.scene.traverse(o=>{if(!o.isMesh||!placements.length)return;const mesh=new T.InstancedMesh(o.geometry,o.material,placements.length);mesh.name='licensed-boulder-'+(o.name||rockMeshes.length);placements.forEach((p,i)=>mesh.setMatrixAt(i,new T.Matrix4().multiplyMatrices(p.matrix,o.matrixWorld)));mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingBox();mesh.computeBoundingSphere();mesh.frustumCulled=true;mesh.castShadow=false;mesh.receiveShadow=true;mesh.raycast=()=>{};mesh.userData.capacity=placements.length;mesh.userData.triangles=(o.geometry.index?.count||o.geometry.attributes.position.count)/3;rocks.add(mesh);rockMeshes.push(mesh);stats.rockTriangles+=mesh.userData.triangles*placements.length;stats.gpuBytes+=placements.length*64;rockInstanceBytes+=placements.length*64;});stats.rockInstances=placements.length;stats.rockPlacements=placements.map(({x,y,z,k})=>({x,y,z,scale:k}));dirty=true;
 }
 function freeAsset(asset){const geometries=new Set,materials=new Set,textures=new Set;asset?.traverse(o=>{if(!o.isMesh)return;geometries.add(o.geometry);for(const m of (Array.isArray(o.material)?o.material:[o.material])){materials.add(m);for(const v of Object.values(m))if(v?.isTexture)textures.add(v);}});geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());textures.forEach(t=>t.dispose());}
 function useBoulderAsset(asset){if(disposed){freeAsset(asset);return false;}if(boulderAsset?.scene===asset)return true;clearRocks();freeAsset(boulderAsset?.scene);asset.updateMatrixWorld(true);const bounds=new T.Box3().setFromObject(asset);boulderAsset={scene:asset,bounds,height:bounds.max.y-bounds.min.y};const textures=new Set,geometries=new Set;asset.traverse(o=>{if(!o.isMesh)return;geometries.add(o.geometry);for(const m of (Array.isArray(o.material)?o.material:[o.material]))for(const v of Object.values(m))if(v?.isTexture)textures.add(v);});stats.assetGeometryBytes=[...geometries].reduce((n,g)=>n+Object.values(g.attributes).reduce((k,a)=>k+a.array.byteLength,0)+(g.index?.array.byteLength||0),0);stats.assetTextureBytes=[...textures].reduce((n,t)=>n+(t.image?.width||0)*(t.image?.height||0)*4*4/3,0);stats.boulderAsset='CC0 tevy broken-granite-boulder';buildRocks();onChange();return true;}
 function useGrassAsset(asset,options){const accepted=foliage.useAsset(asset,options);syncGrassStats();return accepted;}
 function loadAssets({boulderURL,grassURL}={}){
  if(disposed)return Promise.resolve(false);
  const assetURL=path=>typeof document!=='undefined'?new URL('assets/vendor/'+path,document.baseURI).href:null;
  const rock=boulderURL||assetURL('tevy-environment/broken-granite-boulder.glb'),clump=grassURL||assetURL('hoa-realtime-grass/realtime-grass.glb'),tasks=[];
  if(rock&&(!boulderAsset||(boulderURL&&rockURLLoaded!==rock))){
   if(pendingRock?.url===rock)tasks.push(pendingRock.promise);else{
    const request=++rockRequest,promise=Promise.resolve().then(()=>readGLTF(rock)).then(result=>{if(disposed||request!==rockRequest){freeAsset(result.scene);return false;}const ok=useBoulderAsset(result.scene);if(ok)rockURLLoaded=rock;return ok;}).finally(()=>{if(pendingRock?.request===request)pendingRock=null;});pendingRock={url:rock,request,promise};tasks.push(promise);
   }
  }
  if(clump&&(!foliage.source||(grassURL&&grassURLLoaded!==clump))){
   if(pendingGrass?.url===clump)tasks.push(pendingGrass.promise);else{
    const request=++grassRequest;foliage.loading();syncGrassStats();
    const promise=Promise.resolve().then(()=>readGLTF(clump)).then(result=>{if(disposed||request!==grassRequest){freeAsset(result.scene);return false;}const ok=useGrassAsset(result.scene);if(ok)grassURLLoaded=clump;return ok;}).catch(error=>{if(!disposed&&request===grassRequest){foliage.failure(error);syncGrassStats();}throw error;}).finally(()=>{if(pendingGrass?.request===request)pendingGrass=null;});pendingGrass={url:clump,request,promise};tasks.push(promise);
   }
  }
  // The textured ground remains usable if this download fails. Never replace
  // the requested source with the old procedural green-spike vegetation.
  return Promise.allSettled(tasks).then(results=>results.length?results.some(r=>r.status==='fulfilled'&&r.value):!!(foliage.source||boulderAsset));
 }
 function setEnvironment({name='studio',base=null}={}){
  if(disposed)return profile;if(base===currentBase&&name===profile.name)return profile;const start=performance.now();clear();currentBase=base;profile=terrainProfile(name);active=!!base&&!['studio','space','sea','sky'].includes(name);group.visible=visible&&active;
  wind.setEnvironment({name,direction:uniforms.weatherWind.value});uniforms.dryGrass.value=profile.dry;uniforms.rockiness.value=profile.rockiness;uniforms.hasShadow.value=baseUniforms.sh?.value?1:0;
  if(active&&(base.floors||[]).length){sampler=createBaseSurfaceSampler(base);buildField();buildEarth();buildHorizon();buildRocks();stats.sourceTriangles=sampler.sourceTriangles;stats.obstructions=sampler.obstructions;stats.surfaceChecks=sampler.checks;}
  foliage.setEnvironment({profile,active:active&&!!field});foliage.setVisible(visible);syncGrassStats();stats.buildMilliseconds=performance.now()-start;dirty=true;return profile;
 }
 /* Sphere/frustum intersection without allocating vectors or relying on a
    vendor export. It uses the camera's standard world-to-clip matrix. */
 const clip=new T.Matrix4;
 function inView(sphere){const e=clip.elements,x=sphere.center.x,y=sphere.center.y,z=sphere.center.z,r=sphere.radius;for(let axis=0;axis<3;axis++)for(let sign=-1;sign<=1;sign+=2){const a=e[3]+sign*e[axis],b=e[7]+sign*e[axis+4],c=e[11]+sign*e[axis+8],d=e[15]+sign*e[axis+12];if(a*x+b*y+c*z+d<-r*Math.hypot(a,b,c))return false;}return true;}
 function update({dt=.016,camera,quality=0,calm=false,walking=false,weatherEnabled:weather}={}){
  if(typeof weather==='boolean')setWeatherVisible(weather);
  const running=!disposed&&visible&&active&&group.visible;wind.update({dt,calm,active:running});
  if(!running)return {animated:false,shadowDirty:false,dirty:false};
  const level=clamp(quality|0,0,3);stats.quality=level;uniforms.hasShadow.value=baseUniforms.sh?.value?1:0;
  const vegetation=foliage.update({camera,quality:level,walking,calm});syncGrassStats();
  if(camera){camera.updateMatrixWorld();clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);}
  let drawCalls=stats.visibleGrassDrawCalls,triangles=stats.visibleGrassTriangles,changed=dirty||vegetation.dirty;dirty=false;
  for(const q of ground.children){const on=!camera||inView(q.geometry.boundingSphere);if(q.visible!==on)changed=true;q.visible=on;if(on){drawCalls++;triangles+=q.geometry.index.count/3;}}
  for(const q of rockMeshes){const count=Math.min(q.userData.capacity,[14,10,4,0][level]),on=count>0&&(!camera||inView(q.boundingSphere));if(q.visible!==on||q.count!==count)changed=true;q.visible=on;q.count=count;if(on){drawCalls++;triangles+=count*q.userData.triangles;}}
  for(const q of horizon.children)if(!camera||inView(q.geometry.boundingSphere)){drawCalls++;triangles+=q.geometry.index.count/3;}
  stats.visibleDrawCalls=drawCalls;stats.visibleTriangles=triangles;stats.surfaceChecks=sampler?.checks||0;
  return {animated:vegetation.animated,shadowDirty:vegetation.shadowDirty,dirty:changed,stats};
 }
 function setVisible(on){const next=!!on;if(next!==visible)dirty=true;visible=next;group.visible=visible&&active;foliage.setVisible(visible);if(!visible){wind.update({dt:0,active:false});stats.visibleDrawCalls=stats.visibleTriangles=0;}syncGrassStats();}
 function setWeatherVisible(on){if(weatherEnabled!==!!on)dirty=true;weatherEnabled=!!on;/* Visual weather never pauses the physical scene wind. */}
 function surfaceAt(x,z){if(!sampler||!field)return null;const s=sampler.at(x,z),outer=horizonSurface(x,z);if(s)return {...s,height:Math.max(reliefAt(x,z,s),outer?.y??-Infinity)};return outer&&Math.max(Math.abs(x),Math.abs(z))>900?{...outer,height:outer.y,extended:true}:null;}
 // Raised relief cells were already checked against every source floor and
 // obstruction triangle. Reuse their exact rendered plane for grass placement;
 // this avoids repeating the broad-phase floor query at every leaf root.
 function grassSurfaceAt(x,z){
  if(field){const fx=(x+RADIUS)/STEP,fz=(z+RADIUS)/STEP,X=Math.floor(fx),Z=Math.floor(fz);
   if(X>=0&&Z>=0&&X<WIDTH-1&&Z<WIDTH-1&&field.cells[Z*(WIDTH-1)+X]){const i=Z*WIDTH+X,ids=[i,i+1,i+WIDTH,i+WIDTH+1];
    if(field.layer[i]===11&&ids.every(k=>field.height[k]>field.baseY[k]+.09)){const u=fx-X,v=fz-Z,h=field.height,height=u+v<=1?h[i]+u*(h[i+1]-h[i])+v*(h[i+WIDTH]-h[i]):h[i+WIDTH+1]+(1-u)*(h[i+WIDTH]-h[i+WIDTH+1])+(1-v)*(h[i+1]-h[i+WIDTH+1]);return {layer:11,height,y:height};}
   }
  }return surfaceAt(x,z);
 }
 function grassFootprintClear(x,z,r,minY){
  if(!sampler||!field)return false;const x0=Math.floor((x-r+RADIUS)/STEP),x1=Math.floor((x+r+RADIUS)/STEP),z0=Math.floor((z-r+RADIUS)/STEP),z1=Math.floor((z+r+RADIUS)/STEP);let clear=x0>=0&&z0>=0&&x1<WIDTH-1&&z1<WIDTH-1;
  if(clear)for(let Z=z0;Z<=z1&&clear;Z++)for(let X=x0;X<=x1;X++)if(!field.cells[Z*(WIDTH-1)+X]||field.layer[Z*WIDTH+X]!==11){clear=false;break;}
  return clear||sampler.clearGrassCell(x-r,z-r,r*2,minY);
 }
 function sampleFloor(x,z){if(!sampler)return null;const s=sampler.floorAt(x,z),outer=horizonSurface(x,z);if(s){const naturalSurface=natural(s.layer)?surfaceAt(x,z):null,height=naturalSurface?.height??s.y;if(outer&&outer.y>height+.001)return {...outer,height:outer.y,extended:true};return {...s,height};}return outer?{...outer,height:outer.y,extended:true}:null;}
 function dispose(){if(disposed)return;disposed=true;clear();foliage.dispose();syncGrassStats();freeAsset(boulderAsset?.scene);boulderAsset=null;group.removeFromParent();earthMaterial.dispose();currentBase=null;rockRequest++;grassRequest++;if(!windField)wind.dispose();}
 return {group,ground,grass,rocks,horizon,uniforms,wind,foliage,stats,sampleFloor,getColliders:()=>sampler?.colliders||[],setEnvironment,update,setVisible,setWeatherVisible,surfaceAt,loadAssets,useBoulderAsset,useGrassAsset,dispose,get profile(){return profile}};
}
