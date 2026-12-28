/* Close-up surface detail for every paint finish, and the X-ray view.
   Each vehicle has a small file of proposed internals (structure, ducts, engines, tanks, crew stations). It is fetched the first time
   X-ray is pressed. The skin then turns to glass from nose to tail. Weapons have no internals and stay sealed. */
import * as T from './vendor/three.min.js';
export const U={det:{value:null},detailReady:{value:0},ds:{value:2},dk:{value:1},xs:{value:1e9},xi:{value:new T.Matrix4},xl:{value:1}};
/* Fine finish follows each mesh, including articulated and instanced parts.
   A volume-equivalent scale restores normalized GLB coordinates without changing
   with part rotation under a nonuniform vehicle refit. It is a deliberate scalar
   approximation for stretched parts; it cannot make the grain swim as they turn.
   Vehicle-space coordinates are used only by the X-ray cut. The existing grain
   tile's red channel defines a very shallow height field; screen derivatives
   turn that height into a view-space normal, with subpixel detail faded out. */
export function surface(m){m.onBeforeCompile=s=>{Object.assign(s.uniforms,U);
 s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vOp,vOn;varying float vXz;uniform mat4 xi;').replace('#include <begin_vertex>',`#include <begin_vertex>
 {vec4 q=vec4(position,1.);float metric=pow(max(abs(determinant(mat3(modelMatrix))),1e-12),1./3.);
 #ifdef USE_INSTANCING
 q=instanceMatrix*q;metric*=pow(max(abs(determinant(mat3(instanceMatrix))),1e-12),1./3.);
 #endif
 vOp=position*metric;vOn=normalize(normal);vXz=(xi*modelMatrix*q).z;}`);
 s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vOp,vOn;varying float vXz;uniform sampler2D det;uniform float ds,dk,xs,detailReady;vec2 dA,grain,grainFade;')
 .replace('#include <map_fragment>',`#include <map_fragment>
 if(vXz>xs)discard;
 {vec3 an=pow(abs(normalize(vOn)),vec3(5.));an/=max(an.x+an.y+an.z,.0001);vec3 p=vOp*ds,q=p*.137;
 float fine=(texture2D(det,p.zy).r-.5)*an.x+(texture2D(det,p.zx+.37).r-.5)*an.y+(texture2D(det,p.yx+.71).r-.5)*an.z;
 float coarse=(texture2D(det,q.zy).r-.5)*an.x+(texture2D(det,q.zx).r-.5)*an.y+(texture2D(det,q.yx).r-.5)*an.z;
 float footprint=max(length(dFdx(p)),length(dFdy(p)))*float(textureSize(det,0).x);
 grain=vec2(fine,coarse);grainFade=vec2(1.-smoothstep(1.,8.,footprint),1.-smoothstep(2.,10.,footprint*.137))*detailReady;dA=grain*grainFade;
 diffuseColor.rgb*=1.+dk*(dA.x*.08+dA.y*.04);}`)
 .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n roughnessFactor=clamp(roughnessFactor+dk*(dA.x*.06+dA.y*.045),.07,1.);')
 .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
 {vec2 heightScale=vec2(.00016,.00045)*grainFade*dk/max(ds*.5,.001);
 vec2 dh=vec2(dot(dFdx(grain),heightScale),dot(dFdy(grain),heightScale));
 vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition),rx=cross(dy,normal),ry=cross(normal,dx);
 float determinant=dot(dx,rx)*faceDirection;
 vec3 gradient=sign(determinant)*(dh.x*rx+dh.y*ry);
 if(abs(determinant)>1e-12)normal=normalize(abs(determinant)*normal-gradient);}`)
 .replace('#include <lights_physical_fragment>',`#include <lights_physical_fragment>
 #ifdef USE_CLEARCOAT
 // Rough rubber and exposed metal do not receive the paint's protective coat.
 material.clearcoat*=(1.-smoothstep(.05,.55,metalnessFactor))*(1.-smoothstep(.60,.82,roughnessFactor));
 material.clearcoatRoughness=clamp(max(material.clearcoatRoughness,roughnessFactor*.72),.15,.85);
 #endif`)};m.customProgramCacheKey=()=>'surf-physical-v3-2k';return m}
export function detail(t){if(U.det.value&&U.det.value!==t)U.det.value.dispose();t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=8;t.colorSpace=T.NoColorSpace;t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.needsUpdate=true;U.det.value=t;U.detailReady.value=1}
/* the skin as glass: clear when seen square on, bright toward the edges, with a line of light where the change is passing */
const shell=()=>new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{xs:U.xs,xi:U.xi,xl:U.xl},vertexShader:`varying vec3 n,v;varying float z;uniform mat4 xi;void main(){vec4 q=vec4(position,1.);vec3 m=normal;
 #ifdef USE_INSTANCING
 q=instanceMatrix*q;m=mat3(instanceMatrix)*m;
 #endif
 vec4 w=modelMatrix*q;z=(xi*w).z;vec4 e=viewMatrix*w;v=-e.xyz;n=normalMatrix*m;gl_Position=projectionMatrix*e;}`,fragmentShader:`varying vec3 n,v;varying float z;uniform float xs,xl;void main(){if(z<=xs)discard;float f=1.-abs(dot(normalize(n),normalize(v)));float r=pow(f,2.6),l=exp(-(z-xs)/(xl*.012));vec3 c=mix(vec3(.30,.43,.52),vec3(.86,.95,1.),r)+vec3(.9,.62,.25)*l;gl_FragColor=vec4(c,min(1.,.028+.40*r+l*.75));
 #include <colorspace_fragment>
 }`});
const K={frame:['Structure','#7d919e',.40,.50],deck:['Decks','#8fb0c4',.05,.6],duct:['Intake ducts','#6db4d6',.10,.42],cold:['Engine, cold section','#a9b7c0',.85,.34],hot:['Engine, hot section','#a9683c',.82,.40,'#ff4a10',.075],fuel:['Fuel tanks','#d2a53a',.15,.40],avion:['Equipment and sensors','#6fbf8e',.20,.50],crew:['Crew stations','#cbbfa6',.05,.70],drive:['Drive, lines and controls','#b9708e',.45,.42],gear:['Landing gear','#8b959b',.40,.50],power:['Power core','#9fe9f5',.20,.30,'#4fd6ee',1.1]};
const SEE={fuel:.80,deck:.16};
export const order=Object.keys(K);
export const name=(k,ground)=>ground&&k==='cold'?'Engine':ground&&k==='hot'?'Exhaust':ground&&k==='duct'?'Air intake':K[k][0];
export const colour=k=>K[k][1];
/* a dark film over everything behind the internals, so they read against bright sky and concrete */
export function veil(){const m=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({transparent:true,depthTest:false,depthWrite:false,uniforms:{a:{value:0}},vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:'uniform float a;void main(){gl_FragColor=vec4(.018,.030,.040,a);}'}));m.frustumCulled=false;m.renderOrder=2;m.visible=false;m.raycast=()=>{};return m}
/* file: header length, header, then per part planar coordinates and an index list, each stored as differences */
export function parse(b){const dv=new DataView(b),n=dv.getUint32(0,true),h=JSON.parse(new TextDecoder().decode(new Uint8Array(b,4,n)));let o=4+n;const out=[];for(const m of h.m){const v=m.v,q=new Uint16Array(b,o,v*3);o+=v*6+(4-v*6%4)%4;const P=new Float32Array(v*3);for(let a=0;a<3;a++){let s=0;for(let i=0;i<v;i++){s=(s+q[a*v+i])&65535;const w=h.o[a]+s*h.s;if(a===0)P[i*3]=w;else if(a===1)P[i*3+2]=-w;else P[i*3+1]=w}}
 const r=m.w===2?new Uint16Array(b,o,m.i):new Uint32Array(b,o,m.i),I=m.v<65536?new Uint16Array(m.i):new Uint32Array(m.i);o+=m.i*m.w+(4-m.i*m.w%4)%4;let s=0;for(let i=0;i<m.i;i++){s=m.w===2?(s+r[i])&65535:(s+r[i])>>>0;I[i]=s}
 const g=new T.BufferGeometry;g.setAttribute('position',new T.BufferAttribute(P,3));g.setIndex(new T.BufferAttribute(I,1));g.computeVertexNormals();out.push({k:m.k,p:m.p,g})}return out}
/* hang the internals inside the model. Parts that belong to something that moves are fixed to it at its rest position */
export function mount(parts,model,nodes){const mt={},all=[],by=new Map(nodes.map(n=>[n.o.name,n]));const nothing=()=>{};
 for(const p of parts){if(!K[p.k])continue;const c=K[p.k],M=mt[p.k]=mt[p.k]||new T.MeshStandardMaterial({color:c[1],metalness:c[2],roughness:c[3],side:T.DoubleSide,emissive:c[4]||'#000',emissiveIntensity:c[5]||0,transparent:true,opacity:SEE[p.k]??1,depthWrite:p.k!=='deck'});const m=new T.Mesh(p.g,M);m.userData={k:'xray',x:p.k};m.renderOrder=p.k in SEE?3.5:3;m.raycast=nothing;const n=by.get(p.p);if(n){const at=new T.Vector3;let o=n.o;while(o&&o!==model){const r=by.get(o.name);at.x+=o.position.x;at.y+=r?r.y0:o.position.y;at.z+=o.position.z;o=o.parent}m.position.copy(at).negate();n.o.add(m)}else model.add(m);all.push(m)}
 const G=shell(),sk=[];model.traverse(o=>{if(!o.isMesh||o.userData.k!=='paint'||!o.visible)return;let q=o;while(q&&!/^gear/.test(q.name))q=q.parent;if(!q)sk.push(o)});const sh=sk.map(o=>{let s;if(o.isInstancedMesh){s=new T.InstancedMesh(o.geometry,G,o.count);s.instanceMatrix=o.instanceMatrix;s.frustumCulled=false}else s=new T.Mesh(o.geometry,G);s.userData={k:'shell'};s.raycast=nothing;s.renderOrder=4;s.position.copy(o.position);s.quaternion.copy(o.quaternion);s.scale.copy(o.scale);o.parent.add(s);return s});
 return{all,sh,mats:[...Object.values(mt),G],kinds:order.filter(k=>mt[k]),show(on){all.forEach(m=>m.visible=on&&(!this.only||m.userData.x===this.only));sh.forEach(m=>m.visible=on)},only:null}}
