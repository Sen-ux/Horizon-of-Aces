/* Real-time airfield atmosphere and service equipment.
   The sky layers, height fog and light shafts are raster approximations. They
   supplement the existing baked base light, PMREM probes and planar reflections;
   this module does not claim to trace light paths through the scene. */
import * as T from './vendor/three.min.js';
import {planCockpitAccess} from './cockpit-access.js?v=20261228-startup-access';
import {roundedBoxGeometry,tyreProfileGeometry} from './model-refinement.js?v=20261228-base-life';

const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
const frac=n=>n-Math.floor(n);
const hash=(x,z)=>{x=frac(x*.1031);z=frac(z*.1030);const d=x*(z+33.33)+z*(x+33.33);return frac((x+z+d*2)*(x+d));};
const noise=(x,z)=>{const a=Math.floor(x),b=Math.floor(z);let u=frac(x),v=frac(z);u=u*u*(3-2*u);v=v*v*(3-2*v);return (hash(a,b)*(1-u)+hash(a+1,b)*u)*(1-v)+(hash(a,b+1)*(1-u)+hash(a+1,b+1)*u)*v;};
const fbm=(x,z)=>noise(x,z)*.5+noise(x*2.1+3,z*2.1+3)*.27+noise(x*4.3+7,z*4.3+7)*.15+noise(x*9.1,z*9.1)*.08;
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
const GLSL_NOISE=`float h2(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1.,0.)),f.x),mix(h2(i+vec2(0.,1.)),h2(i+vec2(1.,1.)),f.x),f.y);}float fb(vec2 p){return ns(p)*.5+ns(p*2.1+3.)*.27+ns(p*4.3+7.)*.15+ns(p*9.1)*.08;}`;
const VERT=`varying vec2 vUv;varying vec3 vWorld;void main(){vUv=uv;vec4 p=modelMatrix*vec4(position,1.);vWorld=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}`;
const CLOUD=`uniform float weatherTime,cloudCover,cloudOpacity,night;uniform vec2 weatherWind;uniform vec3 sunDirection,sunColour;varying vec2 vUv;varying vec3 vWorld;${GLSL_NOISE}
void main(){vec2 p=vWorld.xz*.004+weatherWind*weatherTime*.0006;float f=fb(p),edge=.64-cloudCover*.28;float den=smoothstep(edge-.06,edge+.13,f);float detail=fb(p*2.2+7.);float rim=smoothstep(edge-.045,edge+.025,f)*(1.-smoothstep(edge+.025,edge+.10,f));vec3 V=normalize(cameraPosition-vWorld);float forward=pow(max(dot(-V,sunDirection),0.),8.);vec3 c=mix(vec3(.46,.54,.59),vec3(.80,.85,.87),clamp(detail*.8+.33,0.,1.));c+=sunColour*rim*(.08+forward*.18);float border=smoothstep(0.,.12,vUv.x)*smoothstep(0.,.12,1.-vUv.x)*smoothstep(0.,.12,vUv.y)*smoothstep(0.,.12,1.-vUv.y);float horizon=smoothstep(.035,.16,abs(V.y));c*=mix(vec3(1.),vec3(.035,.055,.10),night);gl_FragColor=vec4(c,den*cloudOpacity*border*horizon);
#include <colorspace_fragment>
}`;
const FOG=`uniform float weatherTime,fogOpacity,fogHeight,hasShadow;uniform vec2 weatherWind;uniform vec3 sunDirection,sunColour,fogColour;uniform sampler2D baseShadow;uniform mat4 baseShadowMatrix;varying vec2 vUv;varying vec3 vWorld;${GLSL_NOISE}
float visibility(vec3 p){if(hasShadow<.5)return 1.;vec4 q=baseShadowMatrix*vec4(p,1.);vec3 u=q.xyz/q.w;if(u.x<.01||u.y<.01||u.x>.99||u.y>.99||u.z>1.)return 1.;float s=0.;for(int i=0;i<4;i++){vec2 d=vec2(float(i%2)-.5,float(i/2)-.5)*.0011;s+=step(u.z-.0012,texture2D(baseShadow,u.xy+d).r);}return s*.25;}
void main(){float y=clamp(vWorld.y/fogHeight,0.,1.);float h=smoothstep(0.,.055,y)*(1.-smoothstep(.12,1.,y));float edge=pow(max(0.,sin(vUv.x*3.14159265)),2.);vec2 p=vWorld.xz*.095+weatherWind*weatherTime*.018;float den=fb(p)*.55+fb(p*.42+9.)*.45;den=smoothstep(.22,.73,den);float d=distance(cameraPosition,vWorld);float near=smoothstep(2.,8.,d);float far=1.-smoothstep(160.,460.,d);vec3 V=normalize(cameraPosition-vWorld);float mu=dot(V,-sunDirection),g=.64;float phase=(1.-g*g)/pow(max(.08,1.+g*g-2.*g*mu),1.5);float sun=visibility(vWorld);vec3 c=fogColour+sunColour*sun*clamp(phase*.065,.015,.48);gl_FragColor=vec4(c,clamp(h*edge*den*near*far*fogOpacity,0.,.13));
#include <colorspace_fragment>
}`;
const SHAFT=`uniform float weatherTime,strength;uniform vec3 colour;varying vec2 vUv;varying vec3 vWorld;${GLSL_NOISE}
void main(){float edge=pow(max(0.,sin(vUv.x*3.14159265)),3.);float lengthFade=smoothstep(0.,.15,vUv.y)*(1.-smoothstep(.65,1.,vUv.y));float grain=.8+.2*fb(vWorld.xz*.6+weatherTime*.015);float near=smoothstep(.4,3.,distance(cameraPosition,vWorld));gl_FragColor=vec4(colour,edge*lengthFade*grain*near*strength);
#include <colorspace_fragment>
}`;

export function environmentProfile(name,base){
 const B=base?.B||base||{},dusk=name.endsWith('dusk'),sea=name==='sea',open=name==='sky',studio=name==='studio'||name==='space';
 const overcast=!studio&&!open&&!sea&&(B.si||1)<1.8;
 return {name,active:!studio,land:!!base&&!['range','highland'].includes(name),cover:studio?0:open?.48:sea?.54:dusk?.56:overcast?.78:.31,
  fog:studio||open?0:sea?.048:dusk?.065:overcast?.048:.023,height:sea?2.8:overcast?2.2:1.6,
  wind:new T.Vector2(sea?1.5:.75,name==='severograd'?-.5:.27),shadow:overcast?.23:.30,cloudOpacity:overcast?.29:.20,
  sun:new T.Vector3(...(B.sun||[-5,7,6])).normalize(),colour:new T.Color(B.sc||'#f4e6cf'),fogColour:new T.Color(dusk?'#777a7b':sea?'#8b9da2':'#a3b2b7'),lamp:clamp((B.halo||.1)*(dusk?.08:.027),0,.08)};
}

/* A model-space bounding box, independent of the viewer's parked heading. */
function boundsInFrame(object,frame){
 frame.updateWorldMatrix(true,true);const inverse=frame.matrixWorld.clone().invert(),bounds=new T.Box3,matrix=new T.Matrix4,box=new T.Box3;
 object.traverse(o=>{if(!o.isMesh||o.userData.k==='plume'||!o.geometry?.attributes?.position)return;if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();matrix.multiplyMatrices(inverse,o.matrixWorld);box.copy(o.geometry.boundingBox).applyMatrix4(matrix);bounds.union(box);});return bounds;
}
function wheelFootprint(object,frame){
 const inverse=frame.matrixWorld.clone().invert(),matrix=new T.Matrix4,point=new T.Vector3,bounds=new T.Box3;
 object.traverse(o=>{const p=o.geometry?.attributes?.position;if(!o.isMesh||!p)return;matrix.multiplyMatrices(inverse,o.matrixWorld);for(let i=0;i<p.count;i++){point.fromBufferAttribute(p,i).applyMatrix4(matrix);if(point.y<.85)bounds.expandByPoint(point);}});return bounds;
}
const isAircraft=item=>item?.model?.env==='base'&&item.cls!=='Ground'&&!/^(msa|sds)-/.test(item.id);

export function createAtmosphere({scene,baseUniforms={}}){
 const group=new T.Group;group.name='weather-and-light-shafts';scene.add(group);
 const support=new T.Group;support.name='airfield-ground-support';scene.add(support);
 const nearEquipment=new T.Group;nearEquipment.name='cockpit-access-and-chocks';support.add(nearEquipment);
 const distantEquipment=new T.Group;distantEquipment.name='parked-ground-equipment';support.add(distantEquipment);
 const allGeometries=new Set,vehicleGeometries=new Set,materials=new Set,primitives=new Map;
 const keep=(g,set=allGeometries)=>(set.add(g),g),material=m=>(materials.add(m),m);
 const std=(colour,roughness=.72,metalness=.12,extra={})=>material(new T.MeshStandardMaterial({color:colour,roughness,metalness,...extra}));
 const paint=std('#b3a061',.64,.17),steel=std('#566167',.47,.70),rubber=std('#20282a',.94,0),dark=std('#333d42',.8,.1),ivory=std('#b4b5a6',.64,.12),silver=std('#8b9697',.36,.76);
 const glass=std('#23393f',.13,.23,{transparent:true,opacity:.76,depthWrite:false});
 const amber=std('#af6b1c',.24,.1,{emissive:'#ffac30',emissiveIntensity:.45});
 const lamp=std('#d8dacb',.3,.1,{emissive:'#ffe0ae',emissiveIntensity:.20});
 const red=std('#752727',.45,.08,{emissive:'#cf382c',emissiveIntensity:.10});
 const safety=std('#b57d37',.82,.05),black=std('#252c2d',.8,.05);
 const primitive=(key,build)=>{if(!primitives.has(key))primitives.set(key,keep(build()));return primitives.get(key);};
 const boxGeo=()=>primitive('box',()=>new T.BoxGeometry(1,1,1));
 function mesh(parent,g,m,p=[0,0,0],scale=[1,1,1]){const q=new T.Mesh(g,m);q.position.set(...p);q.scale.set(...scale);q.castShadow=q.receiveShadow=true;q.raycast=()=>{};parent.add(q);return q;}
 const box=(p,s,m,parent)=>mesh(parent,boxGeo(),m,p,s);
 const cylinder=(parent,r,length,m,p,axis='y',segments=14)=>{const q=mesh(parent,primitive('c'+segments,()=>new T.CylinderGeometry(1,1,1,segments)),m,p,[r,length,r]);if(axis==='x')q.rotation.z=Math.PI/2;else if(axis==='z')q.rotation.x=Math.PI/2;return q;};
 const rod=(parent,a,b,r,m)=>{const v=new T.Vector3(...a),w=new T.Vector3(...b),q=cylinder(parent,r,v.distanceTo(w),m,v.clone().add(w).multiplyScalar(.5).toArray());q.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),w.sub(v).normalize());return q;};
 function bevel(parent,p,s,m,bevel=.06){
  return mesh(parent,primitive('rounded:'+s.join(':')+':'+bevel,()=>roundedBoxGeometry(s,bevel)),m,p);
 }
 function tyre(parent,x,z,r=.38,y=r){
  mesh(parent,primitive('support-tyre-profile',()=>tyreProfileGeometry(32)),rubber,[x,y,z],[.27,r,r]);
  cylinder(parent,r*.52,.285,silver,[x,y,z],'x',24);cylinder(parent,r*.22,.3,dark,[x,y,z],'x',16);
 }
 function batch(parent){
  parent.updateMatrixWorld(true);const inv=parent.matrixWorld.clone().invert(),byMaterial=new Map;
  parent.traverse(o=>{if(!o.isMesh)return;let g=o.geometry.clone().applyMatrix4(new T.Matrix4().multiplyMatrices(inv,o.matrixWorld));if(g.index){const flat=g.toNonIndexed();g.dispose();g=flat;}if(!byMaterial.has(o.material))byMaterial.set(o.material,[]);byMaterial.get(o.material).push(g);});
  parent.clear();for(const[m,geos]of byMaterial){const joined=new T.BufferGeometry;for(const key of ['position','normal','uv']){const arrays=geos.map(g=>g.getAttribute(key)).filter(Boolean);if(arrays.length!==geos.length)continue;const out=new Float32Array(arrays.reduce((n,a)=>n+a.array.length,0));let off=0;for(const a of arrays){out.set(a.array,off);off+=a.array.length;}joined.setAttribute(key,new T.BufferAttribute(out,arrays[0].itemSize));}geos.forEach(g=>g.dispose());joined.computeBoundingSphere();mesh(parent,keep(joined,vehicleGeometries),m);}
 }
 function towTractor(){
  const g=new T.Group;g.name='aircraft-tow-tractor';
  bevel(g,[0,.65,0],[2.12,.56,3.85],paint,.09);bevel(g,[0,.82,1.15],[2.03,.40,1.25],paint,.07);box([0,.44,-1.98],[2.22,.25,.20],rubber,g);box([0,.44,1.98],[2.22,.25,.20],rubber,g);
  box([0,1.05,-.55],[1.52,.70,1.5],dark,g);box([0,1.66,-.55],[1.65,.11,1.7],ivory,g);
  for(const x of[-.74,.74]){box([x,1.30,-.55],[.075,.64,1.5],glass,g);for(const z of[-1.28,.18])rod(g,[x,.93,z],[x,1.64,z],.045,steel);rod(g,[x*1.3,1.34,-.1],[x,1.3,-.15],.026,steel);box([x*1.3,1.34,-.1],[.10,.20,.13],black,g);}
  box([0,1.31,.21],[1.46,.56,.035],glass,g);box([0,1.31,-1.31],[1.46,.56,.035],glass,g);
  for(const x of[-1.05,1.05])for(const z of[-1.20,1.20])tyre(g,x,z,.42);
  for(let i=0;i<9;i++)box([-.69+i*.17,.80,1.793],[.035,.16,.018],dark,g);
  for(const x of[-.82,.82]){box([x,.86,1.82],[.30,.14,.04],lamp,g);box([x,.68,-1.945],[.27,.12,.035],red,g);box([x,.94,-1.82],[.28,.07,.10],ivory,g);}
  cylinder(g,.105,.12,amber,[0,1.80,-.55]);cylinder(g,.13,.045,dark,[0,1.72,-.55]);
  cylinder(g,.07,.45,steel,[0,.4,2.12],'z');rod(g,[-.32,.4,2.1],[.32,.4,2.1],.055,steel);
  for(const x of[-1.04,1.04])box([x,.58,-.15],[.20,.06,.62],steel,g);
  batch(g);return g;
 }
 function gpuCart(){
  const g=new T.Group;g.name='ground-power-cart';bevel(g,[0,.72,0],[1.25,.88,1.85],ivory,.06);box([0,.27,0],[1.40,.13,2.05],steel,g);
  for(const x of[-.70,.70])for(const z of[-.62,.62])tyre(g,x,z,.22);
  for(let i=0;i<7;i++)box([-.635,.59+i*.071,.03],[.018,.026,1.2],dark,g);
  box([0,.92,.938],[.65,.32,.025],dark,g);box([-.20,.94,.957],[.15,.12,.012],glass,g);cylinder(g,.026,.025,amber,[.19,.98,.96],'z',8);
  rod(g,[-.30,.23,1.04],[0,.23,2.35],.034,steel);rod(g,[.30,.23,1.04],[0,.23,2.35],.034,steel);
  const coil=primitive('coiled-gpu-lead',()=>new T.TorusGeometry(.28,.022,6,32));for(let i=0;i<3;i++){const q=mesh(g,coil,rubber,[0,1.19+i*.018,-.12+i*.09]);q.rotation.x=Math.PI/2;}rod(g,[.24,1.19,.14],[.48,1.02,.90],.023,rubber);batch(g);return g;
 }
 function ladder(height,reach=.40){
  const h=clamp(height,.8,4.8),g=new T.Group;g.name='rolling-cockpit-access-steps';const run=clamp(h*.62,.7,2.9),steps=Math.max(4,Math.ceil(h/.24)),width=.60;
  for(const z of[-width/2,width/2])rod(g,[0,h,z],[-run,.15,z],.035,steel);
  for(let i=1;i<=steps;i++){const f=i/steps;box([-run*(1-f),h*f-.025,0],[.24,.055,width],silver,g);box([-run*(1-f)-.105,h*f+.005,0],[.018,.012,width],black,g);}
  box([(reach-.08)/2,h,0],[reach+.08,.07,.69],silver,g);box([reach-.04,h+.05,0],[.065,.12,.69],rubber,g);
  if(reach>.45)for(const z of[-.37,.37]){rod(g,[0,h+.76,z],[reach-.10,h+.76,z],.026,paint);rod(g,[reach-.10,h+.08,z],[reach-.10,h+.76,z],.026,paint);}
  for(const z of[-.37,.37]){rod(g,[-run,.72,z],[0,h+.76,z],.026,paint);rod(g,[0,h+.08,z],[0,h+.76,z],.026,paint);rod(g,[-run,.14,z],[-run,.72,z],.026,paint);rod(g,[0,h+.08,z],[0,.16,z],.032,steel);}
  rod(g,[-run,.15,-.44],[-run,.15,.44],.035,steel);rod(g,[0,.15,-.44],[0,.15,.44],.035,steel);
  for(const x of[-run,0])for(const z of[-.41,.41]){const q=cylinder(g,.09,.055,rubber,[x,.09,z],'z',10);q.castShadow=true;}
  rod(g,[0,.2,-.34],[-run,h*.55,.34],.021,steel);rod(g,[0,.2,.34],[-run,h*.55,-.34],.021,steel);
  g.userData.clearanceParts=[new T.Box3(new T.Vector3(-run-.10,0,-.47),new T.Vector3(.12,h+.80,.47)),new T.Box3(new T.Vector3(-.12,h-.055,-.40),new T.Vector3(reach,h+.80,.40))];
  batch(g);return g;
 }
 function chockPair(parent,center,width,radius){
  const g=primitive('chock',()=>{const points=[[-.12,0,-.22],[.12,0,-.22],[.07,.15,-.22],[-.07,.15,-.22],[-.12,0,.22],[.12,0,.22],[.07,.15,.22],[-.07,.15,.22]],faces=[0,2,1,0,3,2,4,5,6,4,6,7,0,1,5,0,5,4,3,7,6,3,6,2,0,4,7,0,7,3,1,2,6,1,6,5],g=new T.BufferGeometry;g.setAttribute('position',new T.Float32BufferAttribute(faces.flatMap(i=>points[i]),3));g.setAttribute('uv',new T.Float32BufferAttribute(faces.flatMap(i=>[points[i][0]+.5,points[i][1]+.5]),2));g.computeVertexNormals();return g;});
  for(const side of[-1,1]){const q=mesh(parent,g,safety,[center.x,.018,center.z+side*(radius+.08)],[1,1,clamp(width/.44,.8,2.4)]);q.rotation.y=Math.PI/2;}
 }
 function cone(parent,x,z){const g=new T.Group;box([0,.025,0],[.38,.05,.38],black,g);const c=mesh(g,primitive('cone',()=>new T.CylinderGeometry(.026,.14,.46,12)),safety,[0,.28,0]);c.receiveShadow=true;mesh(g,primitive('cone-band',()=>new T.CylinderGeometry(.068,.087,.08,12)),ivory,[0,.34,0]);g.position.set(x,0,z);parent.add(g);}

 const uniforms={night:baseUniforms.night||{value:0},weatherTime:{value:0},cloudCover:{value:.4},cloudOpacity:{value:.2},weatherWind:{value:new T.Vector2(.75,.27)},sunDirection:{value:new T.Vector3(-5,7,6).normalize()},sunColour:{value:new T.Color('#f4e6cf')},fogColour:{value:new T.Color('#a3b2b7')},fogOpacity:{value:.025},fogHeight:{value:2},baseShadow:{value:null},baseShadowMatrix:{value:new T.Matrix4},hasShadow:{value:0}};
 const cloudMaterial=material(new T.ShaderMaterial({uniforms,vertexShader:VERT,fragmentShader:CLOUD,transparent:true,depthWrite:false,side:T.DoubleSide,toneMapped:false}));
 const cloud=mesh(group,keep(new T.PlaneGeometry(3000,3000).rotateX(-Math.PI/2)),cloudMaterial,[0,250,0]);cloud.name='wind-driven-cloud-cover';cloud.castShadow=cloud.receiveShadow=false;cloud.frustumCulled=false;cloud.renderOrder=-5;
 const fogMaterial=material(new T.ShaderMaterial({uniforms,vertexShader:VERT,fragmentShader:FOG,transparent:true,depthWrite:false,side:T.DoubleSide,toneMapped:false}));
 const fogs=[];for(let i=0;i<12;i++){const q=mesh(group,keep(new T.PlaneGeometry(1,1)),fogMaterial);q.castShadow=q.receiveShadow=false;q.renderOrder=2;q.userData.seed=i;q.frustumCulled=false;fogs.push(q);}
 const lampShafts=new T.Group;lampShafts.name='apron-lamp-light-shafts';group.add(lampShafts);
 const beamUniforms={weatherTime:uniforms.weatherTime,strength:{value:0},colour:{value:new T.Color('#f4c992')}};
 const beamMaterial=material(new T.ShaderMaterial({uniforms:beamUniforms,vertexShader:VERT,fragmentShader:SHAFT,transparent:true,depthWrite:false,side:T.DoubleSide,toneMapped:false}));
 const beamGeometry=keep(new T.PlaneGeometry(1,1));
 const frameQuaternion=new T.Quaternion,frameCentre=new T.Vector3,frameTarget=new T.Vector3,frameDirection=new T.Vector3,framePoint=new T.Vector3,frameSize=new T.Vector3,frameRay=new T.Ray;
 let profile=environmentProfile('studio'),vehicle=null,currentBase=null,elapsed=0,disposed=false,lastCalm=false,lastNear=true,lastHeading=null,latePlacement=false,visible=true,weatherEnabled=true,supportEnabled=true,appearanceDirty=false,volumetric=false;

 function clearVehicle(){nearEquipment.clear();distantEquipment.clear();for(const g of vehicleGeometries)g.dispose();vehicleGeometries.clear();vehicle=null;lastHeading=null;latePlacement=false;}
 function setEnvironment({name,base=null,sun=null,color=null}){
  profile=environmentProfile(name,base);currentBase=base;if(sun)profile.sun.fromArray(Array.isArray(sun)?sun:[sun.x,sun.y,sun.z]).normalize();if(color)profile.colour.set(color);
  for(const[k,v]of Object.entries({cloudCover:profile.cover,cloudOpacity:profile.cloudOpacity,fogOpacity:profile.fog,fogHeight:profile.height}))uniforms[k].value=v;
  uniforms.weatherWind.value.copy(profile.wind);uniforms.sunDirection.value.copy(profile.sun);uniforms.sunColour.value.copy(profile.colour);uniforms.fogColour.value.copy(profile.fogColour);
  uniforms.hasShadow.value=base?1:0;uniforms.baseShadow.value=baseUniforms.sh?.value||null;if(baseUniforms.shm)uniforms.baseShadowMatrix.value.copy(baseUniforms.shm.value);
  if(baseUniforms.cloudCover)baseUniforms.cloudCover.value=profile.cover;if(baseUniforms.cloudShadow)baseUniforms.cloudShadow.value=weatherEnabled?profile.shadow:0;if(baseUniforms.weatherWind)baseUniforms.weatherWind.value.copy(profile.wind);
  cloud.position.y=name==='sky'?-250:250;group.visible=visible&&weatherEnabled&&profile.active;support.visible=visible&&supportEnabled&&profile.land&&isAircraft(vehicle?.item);
  lampShafts.clear();beamUniforms.strength.value=profile.lamp;beamUniforms.colour.value.set(base?.B?.lc||'#f4c992');
  if(base?.lamps&&profile.lamp>.009){const source=base.fixtureLights?.sourceLamps||base.lamps,list=source.map((l,index)=>({l,index})).filter(({l})=>l[1]>5&&Math.hypot(l[0],l[2])<160&&l[3]>.7).sort((a,b)=>Math.hypot(a.l[0],a.l[2])-Math.hypot(b.l[0],b.l[2])).slice(0,8);for(const {l,index} of list){const q=mesh(lampShafts,beamGeometry,beamMaterial,[l[0],l[1]*.47,l[2]],[Math.max(2,l[1]*.38),l[1],1]);q.castShadow=q.receiveShadow=false;q.renderOrder=3;q.userData.fixtureLamp=index;q.visible=base.lamps[index][3]>0;}}
  if(vehicle)placeSupport();return profile;
 }
 function setVehicle({model,item,nodes=[]}){clearVehicle();if(!model||!item)return;vehicle={model,item,nodes,bounds:boundsInFrame(model,model)};latePlacement=true;placeSupport();}
 function placeSupport(){
  nearEquipment.clear();distantEquipment.clear();for(const g of vehicleGeometries)g.dispose();vehicleGeometries.clear();if(!vehicle||!currentBase)return;
  const {model,item,nodes,bounds}=vehicle;if(!isAircraft(item)||!profile.land)return;model.updateWorldMatrix(true,true);const sz=bounds.getSize(new T.Vector3);if(sz.x>110||sz.z>160)return;
  const q=model.getWorldQuaternion(new T.Quaternion),pos=model.getWorldPosition(new T.Vector3);nearEquipment.position.copy(pos);nearEquipment.quaternion.copy(q);nearEquipment.scale.copy(model.getWorldScale(new T.Vector3));
  /* The tug and cart are outside the entire rotation sweep, not under a wing. */
  const worldBox=bounds.clone().applyMatrix4(model.matrixWorld),centre=worldBox.getCenter(new T.Vector3),radius=Math.hypot(sz.x,sz.z)*.5;
  const apron=currentBase.meta?.b||[-80,80,-80,80],tugX=Math.min(apron[1]-3,Math.max(centre.x+radius+3.8,worldBox.max.x+4));
  const tugZ=clamp(centre.z+sz.z*.24,apron[2]+6,apron[3]-6);
  if(tugX>worldBox.max.x+2.5&&tugX>=centre.x+radius+2.6&&tugX<apron[1]-1){const tug=towTractor();tug.position.set(tugX,0,tugZ);tug.rotation.y=-.28;distantEquipment.add(tug);const gpu=gpuCart();gpu.position.set(tugX,0,tugZ-5.2);gpu.rotation.y=.30;distantEquipment.add(gpu);cone(distantEquipment,tugX-1.6,tugZ+2.8);cone(distantEquipment,tugX-1.6,tugZ-2.8);}
  const canopy=nodes.find(n=>/canopy/i.test(n.grp||'')||/canopy/i.test(n.label||'')||/canopy/i.test(n.o?.name||''));
  if(canopy&&sz.z<43&&!/helicopter|rotor|drone|unmanned/i.test(item.role||'')){
   const access=vehicle.accessPlan??=planCockpitAccess(model,nodes);
   if(access){
    const stair=ladder(access.height,access.platformReach);stair.position.set(access.x,0,access.z);stair.rotation.y=access.rotation;nearEquipment.add(stair);
    stair.userData.platformHeight=access.height;stair.userData.canopy=access.canopies.join(',');stair.userData.boardingSide=access.side<0?'port':'starboard';stair.userData.clearance=access.clearance;
   }
  }
  const wheels=nodes.filter(n=>['wheel','gear'].includes(n.kind)&&n.o).slice(0,18),wheelPositions=[];
  for(const n of wheels){const wb=wheelFootprint(n.o,model);if(wb.isEmpty())continue;const c=wb.getCenter(new T.Vector3),s=wb.getSize(new T.Vector3);if(wb.min.y>.18||s.y<.12||wheelPositions.some(v=>v.distanceTo(c)<.35))continue;wheelPositions.push(c);chockPair(nearEquipment,c,s.x,Math.max(s.z,s.y)*.50);}
  /* Preserve the parked world heading; the near equipment is removed while the model turns. */
  lastHeading=q.clone();nearEquipment.updateMatrixWorld(true);distantEquipment.updateMatrixWorld(true);for(const o of distantEquipment.children)o.userData.occlusionBox=new T.Box3().setFromObject(o).expandByScalar(.25);
 }
 function update({dt=.016,time=0,camera,quality=0,calm=false,enginesRunning=false,turntable=false,gearMoving=false,wind=null}={}){
  if(disposed||!visible)return {animated:false,shadowDirty:false,sunlight:1};if(!calm)elapsed+=Math.min(.1,Math.max(0,dt));uniforms.weatherTime.value=weatherEnabled?elapsed:0;if(baseUniforms.weatherTime)baseUniforms.weatherTime.value=weatherEnabled?elapsed:0;
  if(wind?.time){uniforms.weatherTime.value=weatherEnabled?wind.time.value*(wind.speed??5)/5:0;if(baseUniforms.weatherTime)baseUniforms.weatherTime.value=uniforms.weatherTime.value;}if(wind?.direction?.value){profile.wind.copy(wind.direction.value);uniforms.weatherWind.value.copy(profile.wind);if(baseUniforms.weatherWind)baseUniforms.weatherWind.value.copy(profile.wind);}if(baseUniforms.shm)uniforms.baseShadowMatrix.value.copy(baseUniforms.shm.value);
  const level=clamp(quality|0,0,3),count=level===3?0:level===2?4:level===1?8:12;let shadowDirty=appearanceDirty;appearanceDirty=false;
  if(vehicle&&latePlacement){vehicle.model.updateWorldMatrix(true,true);const q=vehicle.model.getWorldQuaternion(frameQuaternion);if(!lastHeading||1-Math.abs(q.dot(lastHeading))>1e-6){placeSupport();shadowDirty=true;}latePlacement=false;}
  /* Access steps belong to the parked aircraft, not its moving canopy. The
     canopy hinge must never remove them or rebuild them at the raised height. */
  const nearOn=!!currentBase&&!enginesRunning&&!turntable&&!gearMoving;
  if(nearOn!==lastNear){nearEquipment.visible=nearOn;lastNear=nearOn;shadowDirty=true;}
  if(vehicle&&!turntable&&nearOn){const q=vehicle.model.getWorldQuaternion(frameQuaternion);if(lastHeading&&1-Math.abs(q.dot(lastHeading))>1e-5){placeSupport();shadowDirty=true;}}
  support.visible=visible&&supportEnabled&&profile.land&&isAircraft(vehicle?.item);group.visible=visible&&weatherEnabled&&profile.active;
  if(camera&&vehicle){const target=vehicle.model.localToWorld(vehicle.bounds.getCenter(frameTarget)),direction=frameDirection.copy(target).sub(camera.position),distance=direction.length(),ray=frameRay.set(camera.position,direction.normalize()),point=framePoint;for(const o of distantEquipment.children){const hit=ray.intersectBox(o.userData.occlusionBox,point),on=!hit||point.distanceTo(camera.position)>distance;if(o.visible!==on){o.visible=on;shadowDirty=true;}}}
  const r=vehicle?Math.max(10,vehicle.bounds.getSize(frameSize).length()*.35):18;
  for(let i=0;i<fogs.length;i++){const f=fogs[i];f.visible=!volumetric&&i<count&&profile.fog>0;if(!f.visible)continue;const a=i*2.39996,d=r+7+(i%4)*15,drift=Math.sin(elapsed*.017+i)*2.8;f.position.set(Math.cos(a)*d+drift*profile.wind.x,profile.height*.5,Math.sin(a)*d+drift*profile.wind.y);f.scale.set(23+(i%3)*8,profile.height,1);if(camera)f.rotation.y=Math.atan2(camera.position.x-f.position.x,camera.position.z-f.position.z);}
  lampShafts.visible=!volumetric&&level<2;for(const beam of lampShafts.children){beam.visible=(currentBase?.lamps?.[beam.userData.fixtureLamp]?.[3]||0)>0;if(camera)beam.rotation.y=Math.atan2(camera.position.x-beam.position.x,camera.position.z-beam.position.z);}
  cloud.visible=profile.active;if(camera){cloud.position.x=camera.position.x;cloud.position.z=camera.position.z;}
  amber.emissiveIntensity=calm?.45:.42+Math.pow(Math.max(0,Math.sin(elapsed*.75)),7)*.24;
  const centre=vehicle?vehicle.model.getWorldPosition(frameCentre):frameCentre.set(0,0,0),dir=profile.sun,projection=250/Math.max(.15,dir.y);
  const x=(centre.x+dir.x*projection)*.004+profile.wind.x*uniforms.weatherTime.value*.0006,z=(centre.z+dir.z*projection)*.004+profile.wind.y*uniforms.weatherTime.value*.0006,edge=.64-profile.cover*.28;
  const sunlight=weatherEnabled&&profile.active?1-profile.shadow*smooth(edge-.06,edge+.13,fbm(x,z)):1;
  const motionChanged=lastCalm!==calm;lastCalm=calm;
  return {animated:visible&&profile.active&&!calm&&level<3&&(weatherEnabled||supportEnabled&&support.visible),shadowDirty:shadowDirty||motionChanged,sunlight,profile};
 }
 function setVisible(on){if(visible!==!!on)appearanceDirty=true;visible=!!on;group.visible=visible&&weatherEnabled&&profile.active;support.visible=visible&&supportEnabled&&profile.land&&isAircraft(vehicle?.item);}
 function setWeatherVisible(on){if(weatherEnabled!==!!on)appearanceDirty=true;weatherEnabled=!!on;group.visible=visible&&weatherEnabled&&profile.active;if(baseUniforms.cloudShadow)baseUniforms.cloudShadow.value=weatherEnabled?profile.shadow:0;if(baseUniforms.weatherTime)baseUniforms.weatherTime.value=weatherEnabled?elapsed:0;uniforms.weatherTime.value=weatherEnabled?elapsed:0;}
 function setSupportVisible(on){if(supportEnabled!==!!on)appearanceDirty=true;supportEnabled=!!on;support.visible=visible&&supportEnabled&&profile.land&&isAircraft(vehicle?.item);}
 function dispose(){if(disposed)return;disposed=true;clearVehicle();group.removeFromParent();support.removeFromParent();for(const g of allGeometries)g.dispose();for(const m of materials)m.dispose();allGeometries.clear();materials.clear();primitives.clear();}
 return {group,support,nearEquipment,distantEquipment,setEnvironment,setVehicle,clearVehicle,update,setVisible,setWeatherVisible,setSupportVisible,setVolumetric(on){volumetric=!!on;appearanceDirty=true;for(const f of fogs)f.visible=false;lampShafts.visible=!volumetric;},setLighting({sun,color}={}){if(sun)profile.sun.fromArray(sun).normalize();if(color)profile.colour.set(color);uniforms.sunDirection.value.copy(profile.sun);uniforms.sunColour.value.copy(profile.colour);appearanceDirty=true;},dispose,get profile(){return profile},get vehicle(){return vehicle}};
}
