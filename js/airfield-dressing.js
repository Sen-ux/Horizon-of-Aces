/* Small service stations placed against real building edges. Layout is derived
   from the loaded base, checked against its hardstand and the parked vehicle's
   complete rotation sweep. Shared, batched geometry keeps the additions cheap. */
import * as T from './vendor/three.min.js';
import {createBaseSurfaceSampler} from './terrain.js?v=20261228-terrain';

const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const BUILDING=/^(hangar|hangarc|hall|works|shop|shed|ops|bunker|bunk|term|big|mid|hq|plant|blockA|blockB|blockC)/;
const TREE=/^(fir|round|birch|maple|cyp|leaves|bush)/;
const STATIONS={
 'fort-halden':{name:'Peacetime line service',types:['service','wheel','service'],paint:'#6f8272',case:'#8c957a'},
 'fort-halden-mobilised':{name:'Mobilisation and dispatch',types:['logistics','service','logistics'],paint:'#7f795b',case:'#8e8060'},
 'vardensk':{name:'Wet-weather readiness',types:['weather','service','wheel'],paint:'#657d83',case:'#60757a'},
 'falkenheim':{name:'Flight test instrumentation',types:['research','service','research'],paint:'#82918a',case:'#d0c7a5'},
 'severograd':{name:'Winter flight operations',types:['winter','service','winter'],paint:'#9b7756',case:'#b1b8b0'},
 'montclair':{name:'Precision line maintenance',types:['precision','service','wheel'],paint:'#81918c',case:'#adaf9a'},
 'vultureni':{name:'Heavy maintenance bay',types:['repair','service','logistics'],paint:'#73785e',case:'#84805d'},
 'brunnthal':{name:'Engine and wheel service',types:['wheel','precision','service'],paint:'#7d8886',case:'#b0ad92'},
 'shiosaki':{name:'Naval apron equipment',types:['marine','service','weather'],paint:'#789191',case:'#afb4a0'},
 'ravenswick':{name:'Coastal rescue readiness',types:['rescue','service','marine'],paint:'#78878b',case:'#a4a58a'},
 'crows-rest':{name:'Contractor field workshop',types:['repair','service','logistics'],paint:'#88765d',case:'#8d9678'},
 'crows-rest-dusk':{name:'Contractor night readiness',types:['repair','service','logistics'],paint:'#88765d',case:'#8d9678'},
 'flightline':{name:'Heavy aircraft dispatch',types:['logistics','wheel','service'],paint:'#858d76',case:'#9d9c80'},
 'range':{name:'Range service point',types:['range','service','logistics'],paint:'#89826a',case:'#a09a79'},
 'highland':{name:'Remote installation survey',types:['research','logistics','weather'],paint:'#85918d',case:'#acaa91'}
};

export function createAirfieldDressing({scene,onChange=()=>{}}){
 const group=new T.Group;group.name='base-specific-airfield-service-stations';scene.add(group);
 const geometryCache=new Map,templates=new Map,ownedGeometry=new Set,clusters=[];
 const materials=[new T.MeshStandardMaterial({vertexColors:true,roughness:.68,metalness:.18}),new T.MeshStandardMaterial({vertexColors:true,roughness:.39,metalness:.65}),new T.MeshStandardMaterial({vertexColors:true,roughness:.93,metalness:0})];
 let currentBase=null,sampler=null,currentName='',profile=null,vehicle=null,active=false,visible=true,disposed=false,needsPlacement=false,palletAsset=null,assetPromise=null;
 const stats={stations:0,meshes:0,triangles:0,vertices:0,visibleStations:0,visibleTriangles:0,visibleDrawCalls:0,gpuBytes:0,placements:[],profile:'',rejected:0,palletAsset:'fallback',assetTextureBytes:0};
 const colour=new T.Color,matrix=new T.Matrix4,world=new T.Matrix4,position=new T.Vector3,scale=new T.Vector3,rotation=new T.Quaternion,up=new T.Vector3(0,1,0);
 const geometry=(key,build)=>{if(!geometryCache.has(key)){const g=build();geometryCache.set(key,g);ownedGeometry.add(g);}return geometryCache.get(key);};
 const cube=()=>geometry('cube',()=>new T.BoxGeometry(1,1,1));
 const cylinder=()=>geometry('cylinder',()=>new T.CylinderGeometry(1,1,1,32));
 const cone=()=>geometry('cone',()=>new T.CylinderGeometry(.12,1,1,24));
 const torus=(r,t)=>geometry('torus-'+r+'-'+t,()=>new T.TorusGeometry(r,t,8,32));
 function rounded(w,h,d,r=.045){return geometry(['rounded',w,h,d,r].join(':'),()=>{const g=new T.BoxGeometry(w,h,d,4,4,4),P=g.attributes.position,N=g.attributes.normal,p=new T.Vector3,c=new T.Vector3,b=Math.min(r,w*.15,h*.15,d*.15);for(let i=0;i<P.count;i++){p.fromBufferAttribute(P,i);c.set(clamp(p.x,-w*.5+b,w*.5-b),clamp(p.y,-h*.5+b,h*.5-b),clamp(p.z,-d*.5+b,d*.5-b));p.sub(c).normalize();N.setXYZ(i,p.x,p.y,p.z);p.multiplyScalar(b).add(c);P.setXYZ(i,p.x,p.y,p.z);}return g;});}
 function template(type){
  const key=currentName+':'+type;if(templates.has(key))return templates.get(key);const pieces=[],extras=[];const paint=profile.paint,caseColour=profile.case,steel='#68777a',silver='#a8b4b2',rubber='#20292b',red='#aa4037',ivory='#d6d3bd',amber='#d59c4b',wood='#88775a';
  const part=(g,p,s=[1,1,1],c=paint,kind=0,euler=null)=>{const m=new T.Matrix4,q=new T.Quaternion;if(euler)q.setFromAxisAngle(new T.Vector3(euler[0]?1:0,euler[1]?1:0,euler[2]?1:0),euler[0]||euler[1]||euler[2]);m.compose(new T.Vector3(...p),q,new T.Vector3(...s));pieces.push({g,m,c,kind});};
  const box=(p,s,c=paint,kind=0)=>part(cube(),p,s,c,kind);
  const bevel=(p,s,c=paint,r=.045)=>part(rounded(...s,r),p,[1,1,1],c);
  const cyl=(p,r,h,c=steel,axis='y',kind=1)=>part(cylinder(),p,[r,h,r],c,kind,axis==='x'?[0,0,Math.PI/2]:axis==='z'?[Math.PI/2,0,0]:null);
  const ring=(p,r,t,c=rubber,axis='z',kind=2)=>part(torus(r,t),p,[1,1,1],c,kind,axis==='y'?[Math.PI/2,0,0]:axis==='x'?[0,Math.PI/2,0]:null);
  const rod=(a,b,r,c=steel,kind=1)=>{const A=new T.Vector3(...a),B=new T.Vector3(...b),D=B.clone().sub(A),q=new T.Quaternion().setFromUnitVectors(up,D.clone().normalize()),m=new T.Matrix4().compose(A.add(B).multiplyScalar(.5),q,new T.Vector3(r,D.length(),r));pieces.push({g:cylinder(),m,c,kind});};
  const cable=(points,r=.018,c=rubber)=>{for(let i=1;i<points.length;i++)rod(points[i-1],points[i],r,c,2);};
  function safetyCone(x,z){box([x,.025,z],[.33,.05,.33],rubber,2);part(cone(),[x,.25,z],[.12,.45,.12],amber);cyl([x,.32,z],.064,.07,ivory,'y',0);}
  function extinguisher(x,z){cyl([x,.40,z],.105,.62,red,'y',0);part(rounded(.13,.08,.12,.025),[x,.75,z],[1,1,1],rubber,2);cyl([x,.77,z],.025,.09,silver);box([x,.39,z+.108],[.095,.18,.008],ivory);rod([x-.06,.78,z],[x+.12,.78,z],.018,steel);cable([[x+.08,.73,z],[x+.18,.62,z],[x+.18,.26,z],[x+.12,.24,z+.05]],.018);box([x,.04,z],[.26,.05,.26],rubber,2);}
  function caseBox(x,y,z,w=.75,h=.4,d=.52,c=caseColour){bevel([x,y+h*.5,z],[w,h,d],c);box([x,y+h*.72,z+d*.5+.006],[w*.92,.025,.014],rubber,2);for(const dx of[-w*.32,w*.32]){box([x+dx,y+h*.53,z+d*.5+.015],[.06,.12,.025],silver,1);box([x+dx,y+h+.006,z],[.055,.015,d*.92],steel,1);}rod([x-.10,y+h+.025,z],[x+.10,y+h+.025,z],.018,rubber,2);for(const dx of[-w*.45,w*.45])for(const dz of[-d*.43,d*.43])box([x+dx,y+.035,z+dz],[.075,.07,.075],rubber,2);}
  function reel(x,z,large=false){const r=large?.41:.30,y=r+.15;for(const dz of[-.18,.18])cyl([x,y,z+dz],r+.035,.045,paint,'z',0);cyl([x,y,z],.10,.43,silver,'z');for(let i=-2;i<=2;i++)ring([x,y,z+i*.055],r-.045,.026,rubber);for(const dx of[-.28,.28])rod([x+dx,.04,z-.22],[x,y,z],.028,steel);rod([x-.34,.04,z-.22],[x+.34,.04,z-.22],.025,steel);cable([[x+r*.7,y*.7,z],[x+r*.95,.17,z+.24],[x+.35,.04,z+.54],[x+.08,.035,z+.62],[x-.15,.04,z+.52]],.023);}
  function cart(x,z){bevel([x,.60,z],[.85,.66,.55],paint);for(let i=0;i<4;i++){box([x,.37+i*.14,z+.285],[.76,.105,.02],caseColour);rod([x-.16,.40+i*.14,z+.31],[x+.16,.40+i*.14,z+.31],.012,silver);}box([x,.95,z],[.90,.045,.60],rubber,2);for(const dx of[-.33,.33])for(const dz of[-.20,.20])cyl([x+dx,.13,z+dz],.09,.065,rubber,'x',2);rod([x-.47,.87,z-.2],[x-.47,.87,z+.2],.025,steel);}
  function pallet(x,z,w=1.25,d=.95){if(palletAsset){const shift=new T.Matrix4().makeTranslation(x,-palletAsset.bounds.min.y,z);palletAsset.scene.traverse(o=>{if(!o.isMesh)return;const g=o.geometry.clone();for(const name of ['position','normal']){const a=g.attributes[name];if(a&&!(a.array instanceof Float32Array)){const values=new Float32Array(a.count*3);for(let i=0;i<a.count;i++)values.set([a.getX(i),a.getY(i),a.getZ(i)],i*3);g.setAttribute(name,new T.BufferAttribute(values,3));}}g.applyMatrix4(new T.Matrix4().multiplyMatrices(shift,o.matrixWorld));g.computeBoundingSphere();ownedGeometry.add(g);extras.push({geometry:g,material:o.material});for(const a of Object.values(g.attributes))stats.gpuBytes+=a.array.byteLength;stats.gpuBytes+=g.index?.array.byteLength||0;});return palletAsset.height;}
   for(const dx of[-w*.36,0,w*.36])box([x+dx,.07,z],[.12,.14,d],wood);for(let i=0;i<5;i++)box([x-w*.4+i*w*.2,.165,z],[w*.17,.055,d],wood);return .1925;}
  function logistics(x=0,z=0){const deck=pallet(x,z)+.0075;caseBox(x,deck,z,1.05,.76,.78);for(const dx of[-.34,.34]){box([x+dx,deck+.79,z],[.04,.025,.82],rubber,2);box([x+dx,deck+.41,z+.404],[.04,.76,.025],rubber,2);box([x+dx,deck+.41,z-.404],[.04,.76,.025],rubber,2);}box([x,deck+.46,z+.411],[.28,.17,.012],ivory);caseBox(x+.80,0,z+.25,.44,.42,.48,wood);}
  function wheelRack(x,z){for(const dx of[-.60,.60])for(const dz of[-.28,.28])rod([x+dx,.04,z+dz],[x+dx,1.30,z+dz],.025,steel);for(const h of[.14,.69,1.28])for(const dz of[-.28,.28])rod([x-.62,h,z+dz],[x+.62,h,z+dz],.025,steel);for(const dx of[-.38,.05,.44]){ring([x+dx,.48,z],.23,.085,rubber,'x');cyl([x+dx,.48,z],.13,.12,silver,'x');}caseBox(x,.73,z,.72,.31,.42);}
  function tripod(x,z,instrument=true){for(let i=0;i<3;i++){const a=i*Math.PI*2/3;rod([x+Math.cos(a)*.44,.035,z+Math.sin(a)*.44],[x,1.20,z],.022,steel);}cyl([x,1.23,z],.11,.07,silver);if(instrument){bevel([x,1.40,z],[.30,.24,.34],caseColour,.035);cyl([x,1.42,z+.20],.075,.12,rubber,'z',2);cyl([x,1.42,z+.27],.061,.012,'#7e9ea0','z',1);}else{ring([x,1.26,z],.12,.012,silver);rod([x,1.2,z],[x,1.58,z],.018,steel);}}
  function rescue(x,z){ring([x,1.04,z],.34,.075,amber,'z',0);for(const dx of[-.36,.36])rod([x+dx,.04,z-.06],[x+dx,1.51,z-.06],.024,ivory,0);rod([x-.40,1.51,z-.06],[x+.40,1.51,z-.06],.025,ivory,0);for(const dz of[-.18,.18])rod([x-.48,.035,z+dz],[x+.48,.035,z+dz],.023,steel);for(let i=0;i<3;i++)ring([x+.50,.07+i*.025,z+.20],.18,.018,ivory,'y',2);}
  function workbench(x,z){for(const dx of[-.63,.63])for(const dz of[-.26,.26])box([x+dx,.46,z+dz],[.06,.91,.06],steel,1);bevel([x,.94,z],[1.42,.08,.69],wood,.02);box([x,.31,z],[1.25,.045,.55],steel,1);caseBox(x-.30,0,z,.55,.37,.43);bevel([x+.42,1.04,z+.05],[.23,.12,.25],steel,.018);rod([x+.42,1.10,z+.09],[x+.42,1.10,z+.42],.014,silver);for(let i=0;i<4;i++)rod([x-.5+i*.12,1.0,z-.10],[x-.48+i*.12,1.0,z+.13],.012,silver);}
  switch(type){
   case 'service':cart(-.64,-.20);reel(.66,-.15);extinguisher(1.20,.68);safetyCone(-1.25,.66);break;
   case 'logistics':logistics(-.35,-.15);caseBox(.72,0,-.46,.57,.56,.60);safetyCone(-1.19,.69);break;
   case 'wheel':wheelRack(-.50,-.12);reel(.78,-.15);extinguisher(1.22,.62);break;
   case 'precision':cart(-.74,-.16);caseBox(.42,0,-.26,.75,.44,.55);caseBox(.42,.44,-.26,.64,.32,.46,ivory);tripod(1.12,.42,false);break;
   case 'research':caseBox(-.55,0,-.16,.89,.48,.61);caseBox(-.55,.48,-.16,.75,.35,.51,ivory);tripod(.78,.0);reel(-1.10,.66);break;
   case 'winter':bevel([-.55,.44,-.18],[1.02,.76,.73],amber,.07);bevel([-.55,.86,-.18],[1.08,.10,.79],amber,.04);box([-.55,.46,.195],[.35,.19,.014],ivory);cyl([.75,.56,-.12],.25,.64,paint,'z',0);ring([.75,.56,.22],.21,.018,steel,'z',1);for(let i=-2;i<=2;i++)rod([.75+i*.065,.38,.237],[.75+i*.065,.74,.237],.012,rubber,2);for(const dx of[.48,1.02])rod([dx,.04,-.37],[dx,.04,.19],.027,steel);rod([.75,.1,-.1],[.75,.38,-.1],.04,steel);rod([-1.12,.13,-.38],[-1.03,1.56,-.37],.027,wood,0);bevel([-1.12,.16,-.38],[.37,.28,.055],steel,.015);extinguisher(1.20,.62);break;
   case 'marine':rescue(-.64,-.20);reel(.75,-.13,true);caseBox(.58,0,.60,.60,.30,.42);break;
   case 'rescue':rescue(-.68,-.24);caseBox(.63,0,-.19,.83,.59,.57,ivory);box([.63,.36,.105],[.09,.32,.016],red);box([.63,.36,.106],[.30,.09,.018],red);extinguisher(1.17,.64);break;
   case 'weather':caseBox(-.68,0,-.20,.89,.72,.70);bevel([-.68,.77,-.20],[.98,.10,.79],paint);reel(.63,-.15,true);safetyCone(1.20,.64);break;
   case 'repair':workbench(-.45,-.12);reel(.78,-.18);ring([1.18,.35,.57],.25,.09,rubber,'x');cyl([1.18,.35,.57],.15,.12,steel,'x');safetyCone(-1.21,.68);break;
   case 'range':logistics(-.48,-.16);for(let i=0;i<3;i++)box([.72+i*.11,.52,-.10],[.065,.98,.70],wood);for(const dx of[-1.12,1.15])safetyCone(dx,.67);rod([-.88,.49,.76],[.90,.49,.76],.045,ivory,0);break;
  }
  /* Geometry is joined by finish once. Repeated stations share those buffers;
     only a small number of opaque draws survives, rather than one per tool. */
  const built=[];for(let kind=0;kind<materials.length;kind++){const all=pieces.filter(p=>p.kind===kind);if(!all.length)continue;const positions=[],normals=[],colours=[];
   for(const p of all){let g=p.g.clone().applyMatrix4(p.m);if(g.index){const flat=g.toNonIndexed();g.dispose();g=flat;}const P=g.attributes.position,N=g.attributes.normal;colour.set(p.c);for(let i=0;i<P.count;i++){positions.push(P.getX(i),P.getY(i),P.getZ(i));normals.push(N.getX(i),N.getY(i),N.getZ(i));colours.push(colour.r,colour.g,colour.b);}g.dispose();}
   const G=new T.BufferGeometry;G.setAttribute('position',new T.Float32BufferAttribute(positions,3));G.setAttribute('normal',new T.Float32BufferAttribute(normals,3));G.setAttribute('color',new T.Float32BufferAttribute(colours,3));G.computeBoundingBox();G.computeBoundingSphere();ownedGeometry.add(G);built.push({geometry:G,material:materials[kind]});stats.gpuBytes+=(positions.length+normals.length+colours.length)*4;
  }built.push(...extras);templates.set(key,built);return built;
 }
 function freeAsset(asset){const geos=new Set,mats=new Set,textures=new Set;asset?.traverse(o=>{if(!o.isMesh)return;geos.add(o.geometry);for(const m of (Array.isArray(o.material)?o.material:[o.material])){mats.add(m);for(const v of Object.values(m))if(v?.isTexture)textures.add(v);}});geos.forEach(g=>g.dispose());mats.forEach(m=>m.dispose());textures.forEach(t=>t.dispose());}
 function usePalletAsset(asset){if(disposed){freeAsset(asset);return false;}if(palletAsset?.scene===asset)return true;freeAsset(palletAsset?.scene);asset.updateMatrixWorld(true);const bounds=new T.Box3().setFromObject(asset);palletAsset={scene:asset,bounds,height:bounds.max.y-bounds.min.y};stats.palletAsset='CC0 tevy wooden-pallet';const textures=new Set;asset.traverse(o=>{if(!o.isMesh)return;for(const m of (Array.isArray(o.material)?o.material:[o.material]))for(const v of Object.values(m))if(v?.isTexture)textures.add(v);});stats.assetTextureBytes=[...textures].reduce((n,t)=>n+(t.image?.width||0)*(t.image?.height||0)*4*4/3,0);clearPlacements();releaseTemplates();needsPlacement=active;onChange();return true;}
 function loadAssets({palletURL}={}){if(assetPromise)return assetPromise;if(disposed)return Promise.resolve(false);const url=palletURL||new URL('assets/vendor/tevy-environment/wooden-pallet.glb',document.baseURI).href;assetPromise=new T.GLTFLoader().loadAsync(url).then(result=>usePalletAsset(result.scene)).catch(()=>{stats.palletAsset='fallback';return false;});return assetPromise;}
 function clearPlacements(){group.clear();clusters.length=0;stats.stations=stats.meshes=stats.triangles=stats.vertices=stats.visibleStations=stats.visibleTriangles=stats.visibleDrawCalls=stats.rejected=0;stats.placements=[];}
 function releaseTemplates(){for(const g of ownedGeometry)g.dispose();ownedGeometry.clear();geometryCache.clear();templates.clear();stats.gpuBytes=0;}
 /* Highland is labelled 1:10 in BASES and its source buildings are actually
    one-tenth normal dimensions; only that display-scale installation follows it. */
 function setEnvironment({name='studio',base=null}={}){if(disposed)return;if(currentBase===base&&currentName===name)return;clearPlacements();releaseTemplates();currentBase=base;currentName=name;profile=STATIONS[name]?{...STATIONS[name],scale:name==='highland'?.1:1}:null;stats.profile=profile?.name||'';active=!!base&&!!profile;group.visible=visible&&active;sampler=active?createBaseSurfaceSampler(base):null;needsPlacement=active;}
 function setVehicle({model=null,item=null}={}){vehicle=model?{model,item,center:new T.Vector3,radius:0,ready:false}:null;needsPlacement=active;}
 function vehicleFootprint(){if(!vehicle)return;const model=vehicle.model;model.updateWorldMatrix(true,true);const inverse=model.matrixWorld.clone().invert(),bounds=new T.Box3,tempBox=new T.Box3;model.traverse(o=>{if(!o.isMesh||!o.geometry?.attributes.position||o.userData.k==='plume')return;if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();world.multiplyMatrices(inverse,o.matrixWorld);tempBox.copy(o.geometry.boundingBox).applyMatrix4(world);bounds.union(tempBox);});if(bounds.isEmpty()){vehicle.radius=0;return;}const size=bounds.getSize(new T.Vector3),s=model.getWorldScale(new T.Vector3);bounds.getCenter(vehicle.center);vehicle.center.applyMatrix4(model.matrixWorld);vehicle.radius=Math.hypot(size.x*s.x,size.z*s.z)*.5+1.65*(profile?.scale||1);vehicle.ready=true;}
 function place(){
  clearPlacements();if(!active||!sampler)return;vehicleFootprint();currentBase.g?.updateWorldMatrix(true,true);const buildings=[],obstacles=[],box=new T.Box3,S=profile.scale;
  for(const object of currentBase.solids||[]){const G=object.geometry;if(!G?.attributes?.position)continue;if(!G.boundingBox)G.computeBoundingBox();object.updateWorldMatrix(true,false);const id=object.userData.basePart||'',count=object.isInstancedMesh?object.count:1;
   for(let i=0;i<count;i++){if(object.isInstancedMesh){if(object.userData.hoaOriginalMatrices?.has(i))matrix.copy(object.userData.hoaOriginalMatrices.get(i));else object.getMatrixAt(i,matrix);world.multiplyMatrices(object.matrixWorld,matrix);}else world.copy(object.matrixWorld);box.copy(G.boundingBox).applyMatrix4(world);const w=box.max.x-box.min.x,d=box.max.z-box.min.z;if(Math.hypot((box.max.x+box.min.x)*.5,(box.max.z+box.min.z)*.5)>210)continue;
    const record={object,index:i,id,matrix:world.clone(),bounds:box.clone()};if(BUILDING.test(id)&&w>12*S&&d>10*S)buildings.push(record);if(!TREE.test(id)&&(object.isInstancedMesh||w<20&&d<20))obstacles.push(record);else if(!object.isInstancedMesh&&!TREE.test(id)){const P=G.attributes.position,I=G.index,a=new T.Vector3,b=new T.Vector3,c=new T.Vector3;if(I)for(let k=0;k<I.count;k+=3){a.fromBufferAttribute(P,I.getX(k)).applyMatrix4(world);b.fromBufferAttribute(P,I.getX(k+1)).applyMatrix4(world);c.fromBufferAttribute(P,I.getX(k+2)).applyMatrix4(world);if(Math.max(a.y,b.y,c.y)<=.12||Math.min(a.y,b.y,c.y)>1.9)continue;const obstacle=new T.Box3().setFromPoints([a,b,c]);obstacles.push({object,index:i,id,bounds:obstacle});}}
   }
  }
  buildings.sort((a,b)=>Math.hypot(a.matrix.elements[12],a.matrix.elements[14])-Math.hypot(b.matrix.elements[12],b.matrix.elements[14]));
  const candidates=[];
  for(const host of buildings.slice(0,6)){const box=host.object.geometry.boundingBox,e=host.matrix.elements,sx=Math.hypot(e[0],e[1],e[2]),sz=Math.hypot(e[8],e[9],e[10]),width=(box.max.x-box.min.x)*sx,depth=(box.max.z-box.min.z)*sz;if(width<13*S||depth<13*S)continue;
   for(const side of [-1,1])for(const along of [-2.7,6.2,14,23]){if(along*S>depth-4*S)continue;const localX=side<0?box.min.x+2.75*S/sx:box.max.x-2.75*S/sx,localZ=box.max.z-along*S/sz;position.set(localX,box.min.y,localZ).applyMatrix4(host.matrix);const yaw=Math.atan2(e[8],e[10]);candidates.push({host,x:position.x,z:position.z,yaw,score:Math.hypot(position.x,position.z)+Math.abs(along)*.12*S,side});}
  }
  /* Open aprons and quays use their actual outer hardstand edge, with the
     same surface, taxi-lane and collision checks as hangar service bays. */
  const spacing=Math.max(1,4*S),extent=currentName==='highland'?42:144;
  for(let z=-extent;z<=extent;z+=spacing)for(let x=-extent;x<=extent;x+=spacing){const s=sampler.floorAt(x,z);if(!s||s.layer!==10)continue;for(const [dx,dz]of [[1,0],[-1,0],[0,1],[0,-1]]){const edge=sampler.floorAt(x+dx*6*S,z+dz*6*S);if(edge&&[11,12,13,50].includes(edge.layer)){candidates.push({host:null,x,z,yaw:Math.atan2(dx,dz),score:Math.hypot(x,z)+60*S});break;}}}
  candidates.sort((a,b)=>a.score-b.score||a.x-b.x);const bounds=currentBase.meta?.b||[-30,30,-40,40],taxiHalf=clamp((bounds[1]-bounds[0])*.20,9*S,24*S),placed=[];
  for(const candidate of candidates){if(clusters.length>=6)break;const {x,z,yaw,host}=candidate,cs=Math.cos(yaw),sn=Math.sin(yaw);const corners=[[-1.65,-1.00],[1.65,-1.00],[-1.65,1.00],[1.65,1.00],[0,0]].map(([dx,dz])=>[x+(dx*cs+dz*sn)*S,z+(-dx*sn+dz*cs)*S]);let floorY=-Infinity,floorLow=Infinity,okay=true;
   /* A central taxi corridor remains empty even before a vehicle is chosen. */
   if(Math.abs(x)<taxiHalf+1.8*S&&z>bounds[2]-4*S&&z<bounds[3]+45*S)okay=false;
   if(vehicle&&vehicle.ready&&Math.hypot(x-vehicle.center.x,z-vehicle.center.z)<vehicle.radius+2.1*S)okay=false;
   for(const [X,Z]of corners){const surface=sampler.floorAt(X,Z);if(!surface||![10,17,26,43].includes(surface.layer)||(currentBase.top?.(X,Z)||0)>.48){okay=false;break;}floorY=Math.max(floorY,surface.y);floorLow=Math.min(floorLow,surface.y);}if(floorY-floorLow>.12)okay=false;
   const x0=Math.min(...corners.map(c=>c[0])),x1=Math.max(...corners.map(c=>c[0])),z0=Math.min(...corners.map(c=>c[1])),z1=Math.max(...corners.map(c=>c[1]));
   if(obstacles.some(o=>!(o.object===host?.object&&o.index===host?.index)&&o.bounds.max.y>floorY+.12*S&&o.bounds.min.y<floorY+1.9*S&&o.bounds.max.x+.20*S>x0&&o.bounds.min.x-.20*S<x1&&o.bounds.max.z+.20*S>z0&&o.bounds.min.z-.20*S<z1))okay=false;
   if(placed.some(o=>Math.hypot(o.x-x,o.z-z)<4.8*S))okay=false;if(!okay){stats.rejected++;continue;}
   const type=profile.types[clusters.length%profile.types.length],station=new T.Group;station.name=`${currentName}-${type}-station-${clusters.length+1}`;station.position.set(x,floorY+.008*S,z);station.rotation.y=yaw;station.scale.setScalar(S);let triangles=0;
   for(const part of template(type)){const mesh=new T.Mesh(part.geometry,part.material);mesh.castShadow=true;mesh.receiveShadow=true;mesh.frustumCulled=true;mesh.raycast=()=>{};station.add(mesh);triangles+=(part.geometry.index?.count||part.geometry.attributes.position.count)/3;stats.vertices+=part.geometry.attributes.position.count;stats.meshes++;}station.userData.triangles=triangles;station.userData.distance=0;station.userData.radius=2.1*S;station.userData.kind=type;station.userData.host=host?.id||'hardstand-edge';station.userData.bounds={x0,x1,z0,z1};station.updateMatrix();station.matrixAutoUpdate=false;group.add(station);clusters.push(station);placed.push(candidate);stats.triangles+=triangles;stats.placements.push({type,x:+x.toFixed(3),y:+(floorY+.008*S).toFixed(3),z:+z.toFixed(3),host:host?.id||'hardstand-edge',hardstand:true});
  }stats.stations=clusters.length;needsPlacement=false;
 }
 function update({camera,quality=0}={}){if(disposed||!visible||!active||!group.visible)return {animated:false,shadowDirty:false,dirty:false};let dirty=false;if(needsPlacement){place();dirty=true;}const level=clamp(quality|0,0,3),distance=[150,115,78,0][level],limit=[6,4,2,0][level];if(camera){for(const c of clusters)c.userData.distance=c.position.distanceTo(camera.position);clusters.sort((a,b)=>a.userData.distance-b.userData.distance);}let count=0,draws=0,triangles=0;for(const c of clusters){const on=count<limit&&c.userData.distance<distance;if(c.visible!==on)dirty=true;c.visible=on;if(on){count++;draws+=c.children.length;triangles+=c.userData.triangles;}}stats.visibleStations=count;stats.visibleDrawCalls=draws;stats.visibleTriangles=triangles;return {animated:false,shadowDirty:dirty,dirty,stats};}
 function setVisible(on){visible=!!on;group.visible=visible&&active;if(!visible)stats.visibleStations=stats.visibleTriangles=stats.visibleDrawCalls=0;}
 function dispose(){if(disposed)return;disposed=true;clearPlacements();releaseTemplates();freeAsset(palletAsset?.scene);palletAsset=null;materials.forEach(m=>m.dispose());group.removeFromParent();vehicle=null;sampler=currentBase=null;}
 return {group,stats,setEnvironment,setVehicle,update,setVisible,loadAssets,usePalletAsset,dispose,get profile(){return profile}};
}
