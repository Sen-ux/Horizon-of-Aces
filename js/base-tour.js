/* Grounded first-person inspection. World units are metres. No simulation runs
   here until the host calls update(); keyboard, pointer and camera state have
   explicit ownership and teardown. Pointer lock is only requested by the UI. */
import * as T from './vendor/three.min.js';

const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),finite=v=>Number.isFinite(v);
const vector=v=>v?.isVector3?v.clone():new T.Vector3(...(Array.isArray(v)?v:[0,0,0]));
const KEY={KeyW:'forward',ArrowUp:'forward',KeyS:'back',ArrowDown:'back',KeyA:'left',ArrowLeft:'left',KeyD:'right',ArrowRight:'right',ShiftLeft:'sprint',ShiftRight:'sprint'};
const BODY_RADIUS=.32,BODY_HEIGHT=1.80,EYE_HEIGHT=1.70,STEP=.36,MAX_SLOPE=.82;

function boxOf(item){if(item?.isBox3)return item;if(item?.box?.isBox3)return item.box;if(item?.min&&item?.max)return new T.Box3(vector(item.min),vector(item.max));return null;}
function normalizedSpan(span){if(!span?.a||!span?.b)return null;const a=vector(span.a),b=vector(span.b);if(![...a.toArray(),...b.toArray()].every(finite))return null;return {a,b,radius:Math.max(0,Number(span.radius)||.08),bottom:finite(span.bottom)?span.bottom:Math.min(a.y,b.y)-.1,top:finite(span.top)?span.top:Math.max(a.y,b.y)+(Number(span.height)||3)};}
function gridIndex(records,size=16){const cells=new Map;records.forEach((record,index)=>{const b=record.box||new T.Box3().setFromPoints([record.span.a,record.span.b]).expandByScalar(record.span.radius);for(let z=Math.floor(b.min.z/size);z<=Math.floor(b.max.z/size);z++)for(let x=Math.floor(b.min.x/size);x<=Math.floor(b.max.x/size);x++){const key=x+':'+z;let bucket=cells.get(key);if(!bucket)cells.set(key,bucket=[]);bucket.push(index);}});return {records,near(x,z,radius){const ids=new Set;for(let Z=Math.floor((z-radius)/size);Z<=Math.floor((z+radius)/size);Z++)for(let X=Math.floor((x-radius)/size);X<=Math.floor((x+radius)/size);X++)for(const index of cells.get(X+':'+Z)||[])ids.add(index);return ids;}};}

export function createBaseTour({camera,element=null,sampleFloor=null,surfaceAt=null,getColliders=()=>[],getCollisionSpans=()=>[],onChange=()=>{},bindKeyboard=true,bindPointer=false,eventTarget=typeof window!=='undefined'?window:null,eyeHeight=EYE_HEIGHT}={}){
  if(!camera?.isCamera)throw new TypeError('Base tour requires a camera');
  const eye=clamp(Number(eyeHeight)||EYE_HEIGHT,1.4,2.1),state={enabled:false,position:new T.Vector3,yaw:0,pitch:0,eyeHeight:eye,moving:false,blocked:false,pointerLocked:false,ready:false,reason:'Choose a base',distance:0};
  const mobile={forward:0,right:0,sprint:false},keys=new Set,heldCodes=new Set,removers=[],direction=new T.Vector3,look=new T.Vector3;
  let floorSource=sampleFloor,reliefSource=surfaceAt,boxesSource=getColliders,spansSource=getCollisionSpans,index=gridIndex([]),bounds=null,preferredSpawn=null,resetPose=null,savedCamera=null,disposed=false,drag=null,keysBound=false,pointerBound=false;
  const doc=element?.ownerDocument||(typeof document!=='undefined'?document:null);

  function notify(){onChange(state);}
  function listen(target,name,fn,options){target?.addEventListener?.(name,fn,options);removers.push(()=>target?.removeEventListener?.(name,fn,options));}
  function clearInput(){keys.clear();heldCodes.clear();mobile.forward=mobile.right=0;mobile.sprint=false;state.moving=false;drag=null;}
  function sample(x,z){
    if(!floorSource||!finite(x)||!finite(z))return null;
    if(bounds&&(x<bounds.min.x+BODY_RADIUS||x>bounds.max.x-BODY_RADIUS||z<bounds.min.z+BODY_RADIUS||z>bounds.max.z-BODY_RADIUS))return null;
    const original=floorSource(x,z);if(!original||original.layer===50||original.walkable===false)return null;
    const y=finite(original.height)?original.height:original.y;if(!finite(y))return null;
    const relief=reliefSource?.(x,z),height=relief&&finite(relief.height)?Math.max(y,relief.height):y;
    return {y:height,layer:original.layer};
  }
  function collision(x,y,z){
    for(const id of index.near(x,z,BODY_RADIUS+.2)){
      const record=index.records[id];
      if(record.box){const b=record.box;if(y+BODY_HEIGHT<=b.min.y+.025||y>=b.max.y-.025)continue;const qx=clamp(x,b.min.x,b.max.x),qz=clamp(z,b.min.z,b.max.z);if((x-qx)**2+(z-qz)**2<(BODY_RADIUS+.025)**2)return true;}
      else{const s=record.span;if(y+BODY_HEIGHT<=s.bottom||y>=s.top)continue;const dx=s.b.x-s.a.x,dz=s.b.z-s.a.z,length=dx*dx+dz*dz,t=length?clamp(((x-s.a.x)*dx+(z-s.a.z)*dz)/length,0,1):0;if((x-s.a.x-dx*t)**2+(z-s.a.z-dz*t)**2<(BODY_RADIUS+s.radius)**2)return true;}
    }
    return false;
  }
  function support(x,z,from=null,travel=0){
    const s=sample(x,z);if(!s)return null;
    let low=s.y,high=s.y;
    for(const [dx,dz]of [[BODY_RADIUS,0],[-BODY_RADIUS,0],[0,BODY_RADIUS],[0,-BODY_RADIUS]]){const q=sample(x+dx,z+dz);if(!q)return null;low=Math.min(low,q.y);high=Math.max(high,q.y);}
    if(high-low>BODY_RADIUS*2*MAX_SLOPE)return null;
    if(from!==null&&(s.y-from>STEP||from-s.y>STEP+.08))return null;
    if(collision(x,s.y,z))return null;
    return s;
  }
  function refreshColliders(){
    const records=[];for(const entry of boxesSource?.()||[]){const box=boxOf(entry);if(box&&!box.isEmpty()&&[...box.min.toArray(),...box.max.toArray()].every(finite))records.push({box:box.clone()});}
    for(const entry of spansSource?.()||[]){const span=normalizedSpan(entry);if(span)records.push({span});}
    index=gridIndex(records);return records.length;
  }
  function safeSpawn(preferred=preferredSpawn){
    const p=vector(preferred||[0,0,25]);
    const candidates=[[p.x,p.z],[0,28],[-12,24],[12,24],[-20,20],[20,20],[0,45]];
    for(let radius=3;radius<=96;radius+=3)for(let k=0;k<24;k++){const a=k*Math.PI/12;candidates.push([p.x+Math.cos(a)*radius,p.z+Math.sin(a)*radius]);}
    for(const [x,z]of candidates){const s=support(x,z);if(s)return new T.Vector3(x,s.y,z);}
    return null;
  }
  function aim(){
    const c=Math.cos(state.pitch);direction.set(-Math.sin(state.yaw)*c,Math.sin(state.pitch),-Math.cos(state.yaw)*c);
    camera.position.copy(state.position);camera.position.y+=eye;camera.up.set(0,1,0);camera.lookAt(look.copy(camera.position).add(direction));camera.near=.055;camera.far=Math.max(camera.far||0,4200);camera.updateProjectionMatrix();camera.updateMatrixWorld(true);
  }
  function reset(){if(disposed)return false;refreshColliders();const p=safeSpawn(resetPose?.position||preferredSpawn);if(!p){state.ready=false;state.reason='No safe walking position is available';clearInput();notify();return false;}state.position.copy(p);state.yaw=resetPose?.yaw||0;state.pitch=resetPose?.pitch||0;state.ready=true;state.reason='';state.blocked=false;clearInput();if(state.enabled)aim();notify();return true;}
  function setEnvironment({sampleFloor:floor,surfaceAt:relief,getColliders:boxes,getCollisionSpans:spans,bounds:limit,spawn}={}){
    if(disposed)return false;
    if(floor!==undefined)floorSource=floor;if(relief!==undefined)reliefSource=relief;if(boxes!==undefined)boxesSource=boxes;if(spans!==undefined)spansSource=spans;
    bounds=limit?boxOf(limit)?.clone()||null:null;preferredSpawn=spawn?vector(spawn):null;resetPose=null;clearInput();refreshColliders();
    if(state.enabled)return reset();state.ready=!!floorSource;return state.ready;
  }
  function enter({spawn=preferredSpawn,yaw=0,pitch=0,resetStart=true}={}){
    if(disposed)return false;
    if(!state.enabled)savedCamera={position:camera.position.clone(),quaternion:camera.quaternion.clone(),up:camera.up.clone(),near:camera.near,far:camera.far,fov:camera.fov,zoom:camera.zoom};
    refreshColliders();const p=safeSpawn(spawn);if(!p){state.ready=false;state.reason='No safe walking position is available';notify();return false;}
    state.position.copy(p);state.yaw=finite(yaw)?yaw:0;state.pitch=clamp(finite(pitch)?pitch:0,-1.35,1.35);if(resetStart||!resetPose)resetPose={position:p.clone(),yaw:state.yaw,pitch:state.pitch};state.enabled=state.ready=true;state.reason='';state.distance=0;clearInput();aim();notify();return true;
  }
  function releasePointerLock(){if(doc?.pointerLockElement===element)doc.exitPointerLock?.();state.pointerLocked=false;}
  function exit({restoreCamera=true}={}){if(disposed)return;state.enabled=false;clearInput();releasePointerLock();if(restoreCamera&&savedCamera){camera.position.copy(savedCamera.position);camera.quaternion.copy(savedCamera.quaternion);camera.up.copy(savedCamera.up);camera.near=savedCamera.near;camera.far=savedCamera.far;if(finite(savedCamera.fov))camera.fov=savedCamera.fov;camera.zoom=savedCamera.zoom;camera.updateProjectionMatrix();camera.updateMatrixWorld(true);}savedCamera=null;notify();}
  function setInput({forward=mobile.forward,right=mobile.right,sprint=mobile.sprint}={}){mobile.forward=clamp(Number(forward)||0,-1,1);mobile.right=clamp(Number(right)||0,-1,1);mobile.sprint=!!sprint;if(state.enabled)notify();}
  function setLook(yaw,pitch){if(disposed||!state.enabled)return;state.yaw=finite(yaw)?yaw:state.yaw;state.pitch=clamp(finite(pitch)?pitch:state.pitch,-1.35,1.35);aim();notify();}
  function lookBy(dx,dy){setLook(state.yaw-(Number(dx)||0)*.0027,state.pitch-(Number(dy)||0)*.0024);}
  function update(delta=1/60){
    if(disposed||!state.enabled||!state.ready)return {animated:false,dirty:false};
    if(doc?.hidden||doc?.querySelector?.('dialog[open]')){clearInput();return {animated:false,dirty:false};}
    const dt=clamp(Number(delta)||0,0,.10),forward=mobile.forward+(keys.has('forward')?1:0)-(keys.has('back')?1:0),right=mobile.right+(keys.has('right')?1:0)-(keys.has('left')?1:0),length=Math.hypot(forward,right),norm=Math.max(1,length),speed=mobile.sprint||keys.has('sprint')?5.2:2.65;
    const dx=(-Math.sin(state.yaw)*forward+Math.cos(state.yaw)*right)/norm*speed*dt,dz=(-Math.cos(state.yaw)*forward-Math.sin(state.yaw)*right)/norm*speed*dt,distance=Math.hypot(dx,dz);
    state.blocked=false;state.moving=false;if(distance<1e-8)return {animated:false,dirty:false};
    const steps=Math.max(1,Math.ceil(distance/.095)),sx=dx/steps,sz=dz/steps,old=state.position.clone();
    for(let i=0;i<steps;i++){
      const p=state.position,full=support(p.x+sx,p.z+sz,p.y,Math.hypot(sx,sz));
      if(full){p.set(p.x+sx,full.y,p.z+sz);continue;}
      state.blocked=true;const x=support(p.x+sx,p.z,p.y,Math.abs(sx));if(x)p.set(p.x+sx,x.y,p.z);
      const z=support(p.x,p.z+sz,p.y,Math.abs(sz));if(z)p.set(p.x,z.y,p.z+sz);
    }
    const moved=old.distanceTo(state.position);state.distance+=moved;state.moving=moved>1e-5;if(state.moving){aim();notify();}
    return {animated:state.moving,dirty:state.moving,blocked:state.blocked};
  }
  function keyboardEligible(e){const target=e.target;return state.enabled&&!doc?.querySelector?.('dialog[open]')&&!target?.isContentEditable&&!/^(INPUT|TEXTAREA|SELECT)$/.test(target?.tagName||'')&&!e.ctrlKey&&!e.metaKey&&!e.altKey;}
  function bindKeys(){if(keysBound||!eventTarget)return;keysBound=true;listen(eventTarget,'keydown',e=>{if(!keyboardEligible(e))return;if(e.code==='KeyR'){e.preventDefault?.();reset();return;}const key=KEY[e.code];if(key){heldCodes.add(e.code);keys.add(key);e.preventDefault?.();e.stopPropagation?.();notify();}},true);listen(eventTarget,'keyup',e=>{const key=KEY[e.code];if(key){heldCodes.delete(e.code);if(![...heldCodes].some(code=>KEY[code]===key))keys.delete(key);}});listen(eventTarget,'blur',clearInput);listen(doc,'visibilitychange',()=>{if(doc.hidden)clearInput();});}
  function bindPointerInput(){if(pointerBound||!element)return;pointerBound=true;listen(element,'pointerdown',e=>{if(!state.enabled||e.button!==0)return;drag={id:e.pointerId,x:e.clientX,y:e.clientY};element.setPointerCapture?.(e.pointerId);});listen(element,'pointermove',e=>{if(!state.enabled)return;if(doc?.pointerLockElement===element){lookBy(e.movementX,e.movementY);return;}if(drag?.id===e.pointerId){lookBy(e.clientX-drag.x,e.clientY-drag.y);drag.x=e.clientX;drag.y=e.clientY;}});const end=e=>{if(drag?.id===e.pointerId)drag=null;};listen(element,'pointerup',end);listen(element,'pointercancel',end);}
  async function requestPointerLock(){if(disposed||!state.enabled||!element?.requestPointerLock)return false;try{await element.requestPointerLock();if(disposed||!state.enabled){releasePointerLock();return false;}return doc?.pointerLockElement===element;}catch{return false;}}
  listen(doc,'pointerlockchange',()=>{state.pointerLocked=doc.pointerLockElement===element;if(!state.pointerLocked)clearInput();notify();});
  if(bindKeyboard)bindKeys();if(bindPointer)bindPointerInput();
  function dispose(){if(disposed)return;exit();disposed=true;removers.splice(0).forEach(remove=>remove());index=gridIndex([]);floorSource=reliefSource=boxesSource=spansSource=null;}
  return {state,enter,exit,update,setInput,lookBy,setLook,reset,setEnvironment,refreshColliders,requestPointerLock,releasePointerLock,bindKeys,bindPointerInput,dispose,getCamera:()=>camera};
}
