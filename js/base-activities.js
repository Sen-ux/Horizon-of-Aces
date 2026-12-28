/* Parked aircraft inspection and ground transport share the walking scene.
   This bridge owns its UI/listeners; model managers own their GPU resources. */
import * as T from './vendor/three.min.js';
import {createBaseVehicles} from './base-vehicles.js?v=20261228-startup-access';
import {createBaseShuttle} from './base-shuttle.js?v=20261228-base-life';
import {createBaseClutter} from './base-clutter.js?v=20261228-base-life';
import {createBaseSupportAssets} from './base-support-assets.js?v=20261228-supplied-assets';
import {createBaseLandscapeProps} from './base-landscape-props.js?v=20261228-supplied-assets';
import {BASE_SERVICE_ASSETS} from './base-service-assets.js?v=20261228-supplied-assets';
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const editable=target=>target?.isContentEditable||/^(INPUT|SELECT|TEXTAREA|BUTTON|A)$/.test(target?.tagName||'');
const movement=new Set(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space']);
// Clip the sight line against each narrow, upright fence panel in its own
// frame. An axis-aligned bounding box would block large empty diagonal areas.
function fenceBlocks(origin,end,span){
 const a=span.a?.isVector3?span.a:new T.Vector3(...(span.a||[0,0,0])),b=span.b?.isVector3?span.b:new T.Vector3(...(span.b||[0,0,0]));
 const length=Math.hypot(b.x-a.x,b.z-a.z);if(length<1e-6)return false;
 const ux=(b.x-a.x)/length,uz=(b.z-a.z)/length,r=Math.max(.03,span.radius||.1),ox=origin.x-a.x,oz=origin.z-a.z,ex=end.x-a.x,ez=end.z-a.z;
 const start=[ox*ux+oz*uz,-ox*uz+oz*ux,origin.y],finish=[ex*ux+ez*uz,-ex*uz+ez*ux,end.y];
 const ranges=[[-r,length+r],[-r,r],[span.bottom??Math.min(a.y,b.y)-.1,span.top??Math.max(a.y,b.y)+(span.height||3)]];let lo=.001,hi=.999;
 for(let axis=0;axis<3;axis++){const delta=finish[axis]-start[axis],[min,max]=ranges[axis];if(Math.abs(delta)<1e-9){if(start[axis]<min||start[axis]>max)return false;}else{let t0=(min-start[axis])/delta,t1=(max-start[axis])/delta;if(t0>t1)[t0,t1]=[t1,t0];lo=Math.max(lo,t0);hi=Math.min(hi,t1);if(lo>hi)return false;}}
 return true;
}

export function createBaseActivities({root,scene,camera,base,name,walker,terrain,perimeter,
 getCamera=()=>camera,isCAD=()=>false,getStaticColliders=()=>[],onChange=()=>{},onDrivingChange=()=>{},
 equipment=globalThis.window?.HOA?.equipment||[],nations=globalThis.window?.HOA?.nations||[],
 serviceAssets=BASE_SERVICE_ASSETS,supportAssets,landscapePropsAssets,loadModel,loadGLTF}={}){
 const canvas=root.querySelector('canvas.gl'),panel=root.querySelector('.tour-tools'),off=new AbortController;
 const listen=(target,event,fn,options={})=>target.addEventListener(event,fn,{...options,signal:off.signal});
 const hint=document.createElement('div'),rosterButton=document.createElement('button'),dialog=document.createElement('dialog');
 hint.className='tour-interaction';hint.hidden=true;hint.innerHTML='<button type="button" data-interact><kbd>E</kbd> <span></span></button><small></small>';
 rosterButton.type='button';rosterButton.className='tour-parked';rosterButton.textContent='Parked aircraft';rosterButton.setAttribute('aria-haspopup','dialog');rosterButton.hidden=true;
 dialog.className='tour-vehicle-dialog';dialog.setAttribute('aria-labelledby','tour-vehicle-title');
 root.append(hint,dialog);panel?.querySelector('.tour-mode')?.append(rosterButton);
 const keys=new Set,mobile={forward:0,right:0,brake:false},raycaster=new T.Raycaster,eye=new T.Vector3,point=new T.Vector3,hit=new T.Vector3,ray=new T.Ray;
 let disposed=false,dirty=true,shadowDirty=true,loading=null,current=null,lastHint=-Infinity,vehicles=null,shuttle=null,clutter=null,support=null,landscapeProps=null,restoreFocus=null;
 const sceneryColliders=()=>[...getStaticColliders(),...(vehicles?.getColliders()||[]),...(support?.getColliders()||[]),...(landscapeProps?.getColliders()||[])];
 const externalColliders=()=>[...sceneryColliders(),...(clutter?.getColliders()||[])];
 function changed(){if(disposed)return;dirty=true;onChange();}
 function refreshColliders(){if(disposed)return;walker.refreshColliders();shuttle?.refreshColliders();shadowDirty=true;changed();}
 vehicles=createBaseVehicles({scene,base,name,equipment,nations,loadModel,onChange:refreshColliders});
 support=createBaseSupportAssets({scene,name,base,sampleFloor:terrain?.sampleFloor,surfaceAt:terrain?.surfaceAt,getColliders:()=>[...getStaticColliders(),...vehicles.getColliders()],getCollisionSpans:()=>perimeter?.getCollisionSpans?.()||[],onChange:refreshColliders,loadGLTF});
 landscapeProps=createBaseLandscapeProps({scene,name,base,sampleFloor:terrain?.sampleFloor,surfaceAt:terrain?.surfaceAt,getColliders:()=>[...getStaticColliders(),...vehicles.getColliders(),...support.getColliders()],getCollisionSpans:()=>perimeter?.getCollisionSpans?.()||[],onChange:refreshColliders,loadGLTF});
 clutter=createBaseClutter({scene,name,base,sampleFloor:terrain?.sampleFloor,surfaceAt:terrain?.surfaceAt,getColliders:sceneryColliders,getCollisionSpans:()=>perimeter?.getCollisionSpans?.()||[],onChange:refreshColliders,loadGLTF});
 shuttle=createBaseShuttle({scene,camera,name,sampleFloor:terrain?.sampleFloor,surfaceAt:terrain?.surfaceAt,getColliders:externalColliders,getCollisionSpans:()=>perimeter?.getCollisionSpans?.()||[],onChange:changed,loadGLTF,bounds:new T.Box3(new T.Vector3(-1500,-80,-1500),new T.Vector3(1500,800,1500))});
 rosterButton.hidden=!vehicles.roster.length;
 function clearInput({stop=false}={}){keys.clear();mobile.forward=mobile.right=0;mobile.brake=false;shuttle.setInput({forward:0,right:0,brake:false});if(stop)shuttle.stop();walker.setInput({forward:0,right:0,sprint:false});}
 function pushInput(){shuttle.setInput({forward:Math.max(-1,Math.min(1,mobile.forward+(keys.has('KeyW')||keys.has('ArrowUp')?1:0)-(keys.has('KeyS')||keys.has('ArrowDown')?1:0))),right:Math.max(-1,Math.min(1,mobile.right+(keys.has('KeyD')||keys.has('ArrowRight')?1:0)-(keys.has('KeyA')||keys.has('ArrowLeft')?1:0))),brake:mobile.brake||keys.has('Space')});}
 function setInput(input={}){Object.assign(mobile,input);pushInput();}
 function notifyReason(){if(shuttle.state.reason)window.toast?.(shuttle.state.reason);changed();}
 function board(){if(disposed||isCAD()||dialog.open||!walker.state.enabled)return false;
  const position=walker.state.position.clone();if(!shuttle.canBoard(position))return false;camera.getWorldPosition(eye);const door=shuttle.getBoardingPoint();door.y+=1;if(blocked(eye,door))return false;
  clearInput();walker.releasePointerLock();if(!shuttle.enter({position})){notifyReason();return false;}
  walker.exit({restoreCamera:false});root.classList.add('driving-mode');onDrivingChange(true);canvas.focus({preventScroll:true});lastHint=-Infinity;changed();return true;
 }
 function exit({force=false}={}){if(!shuttle.state.enabled)return true;
  // Regular exits require a stopped bus and a verified standing position.
  const result=shuttle.exit({force});if(!result&&!force){notifyReason();return false;}
  clearInput();root.classList.remove('driving-mode');refreshColliders();
  if(!isCAD()){const okay=walker.enter({spawn:result?.position||walker.state.position,yaw:result?.yaw??walker.state.yaw,pitch:0,resetStart:false});if(!okay)window.toast?.('No safe standing space is available here. Use the survey view.');}
  onDrivingChange(false);canvas.focus({preventScroll:true});lastHint=-Infinity;changed();return true;
 }
 function closeDialog(){if(!dialog.open)return;if(typeof dialog.close==='function')dialog.close();else dialog.removeAttribute('open');}
 function showDialog(html){if(disposed)return;clearInput({stop:true});walker.releasePointerLock();restoreFocus=document.activeElement;dialog.innerHTML=html;
  if(!dialog.open){if(typeof dialog.showModal==='function')dialog.showModal();else dialog.setAttribute('open','');}
  dialog.querySelector('[data-close]')?.focus({preventScroll:true});hint.hidden=true;changed();
 }
 function inspect(target){if(!target?.record||disposed)return false;const record=target.record,status=record.status==='proposed'?'Proposed design':record.status==='established'?'Established type':record.status;
  const facts=[['Role',record.role],['Operator',target.operatorName],['Base',target.baseName],['Squadron',target.squadron],['Manufacturer',record.maker]].filter(([,v])=>v);
  showDialog(`<header><div><p class="eyebrow">Aircraft inspection</p><h2 id="tour-vehicle-title">${esc(target.title)}</h2></div><button type="button" class="x" data-close aria-label="Close aircraft inspection">Close</button></header><img class="tour-vehicle-image" src="assets/equipment/${encodeURIComponent(record.id)}.webp" alt="${esc(target.title)} archive artwork"><div class="tour-vehicle-body">${status?`<p class="tour-vehicle-badge${record.status==='proposed'?' proposed':''}">${esc(status)}</p>`:''}<dl>${facts.map(([k,v])=>`<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl><p>${esc(record.text||'')}</p><div class="row"><a class="btn" href="${esc(target.inspectHref)}">Inspect in 3D</a><a class="btn ghost" href="${esc(target.archiveHref)}">Open vehicle record</a></div></div>`);return true;
 }
 function showRoster(){const items=vehicles.roster;showDialog(`<header><div><p class="eyebrow">${esc(base?.B?.n||name)}</p><h2 id="tour-vehicle-title">Parked aircraft</h2></div><button type="button" class="x" data-close aria-label="Close parked aircraft">Close</button></header><div class="tour-vehicle-body"><p>Aircraft assigned to this base. Approach one and press E, or select a record below.</p><div class="tour-vehicle-roster">${items.map(item=>`<button type="button" data-vehicle="${esc(item.equipmentId)}"><strong>${esc(item.title)}</strong><span>${esc(item.squadron)} · ${esc(item.record.role)}</span></button>`).join('')}</div></div>`);}
 function blocked(origin,end,ignore){const length=origin.distanceTo(end);if(length<.1)return false;ray.set(origin,point.copy(end).sub(origin).normalize());for(const box of [...externalColliders(),...shuttle.getColliders()]){
   if(box.userData?.id===ignore||box.distanceToPoint(origin)<.04)continue;
   if(ray.intersectBox(box,hit)&&origin.distanceTo(hit)<length-.16)return true;
  }return (perimeter?.getCollisionSpans?.()||[]).some(span=>fenceBlocks(origin,end,span));
 }
 function nearby(){if(disposed||isCAD()||!walker.state.enabled||document.querySelector('dialog[open]'))return null;camera.getWorldPosition(eye);
  if(shuttle.canBoard(walker.state.position)){const door=shuttle.getBoardingPoint();door.y+=1;if(!blocked(eye,door))return {kind:'shuttle'};}
  let chosen=null,distance=9;
  for(const target of vehicles.getInteractables()){if(!target.root.visible)continue;target.bounds.clampPoint(eye,point);const d=point.distanceTo(eye);if(d<=distance&&!blocked(eye,point.clone(),target.id)){chosen={kind:'vehicle',target};distance=d;}}
  return chosen;
 }
 function interact(){if(shuttle.state.enabled)return exit();current=nearby();if(current?.kind==='shuttle')return board();if(current?.target)return inspect(current.target);return false;}
 function inspectAt(ndc){if(disposed||shuttle.state.enabled||dialog.open)return false;const active=getCamera();active.updateMatrixWorld(true);raycaster.setFromCamera(ndc,active);const target=vehicles.pick(raycaster,isCAD()?900:14);if(!target)return false;const endpoint=raycaster.ray.intersectBox(target.bounds,new T.Vector3);if(!endpoint||blocked(raycaster.ray.origin,endpoint,target.id))return false;return inspect(target);}
 function refreshHint(now){if(now-lastHint<120)return;lastHint=now;current=nearby();const driving=shuttle.state.enabled,show=!isCAD()&&!document.querySelector('dialog[open]')&&(driving||!!current);hint.hidden=!show;if(!show)return;
  hint.querySelector('span').textContent=driving?'Leave shuttle':current.kind==='shuttle'?'Board shuttle':`Inspect ${current.target.title}`;
  hint.querySelector('small').textContent=driving?`${Math.abs(shuttle.state.speed*3.6).toFixed(0)} km/h · ${shuttle.state.speed<-.05?'Reverse · ':''}Space to brake${shuttle.state.blocked?' · Route blocked':''}`:current.kind==='shuttle'?'Drive around the base':current.target.squadron;
 }
 listen(hint,'click',interact);listen(rosterButton,'click',showRoster);
 listen(dialog,'click',event=>{if(event.target.closest('[data-close]'))closeDialog();const id=event.target.closest('[data-vehicle]')?.dataset.vehicle;if(id)inspect(vehicles.roster.find(item=>item.equipmentId===id));if(event.target.closest('a'))closeDialog();});
 listen(dialog,'cancel',event=>{event.preventDefault();closeDialog();});
 listen(dialog,'keydown',event=>{if(event.key==='Escape'){event.preventDefault();event.stopPropagation();closeDialog();}});
 listen(dialog,'close',()=>{if(disposed)return;clearInput();if(restoreFocus?.isConnected&&!dialog.contains(restoreFocus))restoreFocus.focus?.({preventScroll:true});else canvas.focus({preventScroll:true});restoreFocus=null;lastHint=-Infinity;changed();});
 listen(window,'keydown',event=>{if(disposed||event.ctrlKey||event.metaKey||event.altKey||editable(event.target)||document.querySelector('dialog[open]')||isCAD())return;
  if(event.code==='KeyE'&&!event.repeat){event.preventDefault();event.stopPropagation();interact();return;}
  if(!shuttle.state.enabled)return;if(movement.has(event.code)){event.preventDefault();event.stopPropagation();keys.add(event.code);pushInput();}else if(event.code==='KeyR'&&!event.repeat){event.preventDefault();event.stopPropagation();clearInput();shuttle.reset();}else if(event.code==='Escape'){clearInput({stop:true});}
 },{capture:true});
 listen(window,'keyup',event=>{if(!keys.delete(event.code))return;pushInput();if(shuttle.state.enabled){event.preventDefault();event.stopPropagation();}},{capture:true});
 listen(window,'blur',()=>clearInput({stop:true}));listen(document,'visibilitychange',()=>{if(document.hidden)clearInput({stop:true});});
 function loadAssets(){if(loading)return loading;loading=(async()=>{await vehicles.loadAssets();if(disposed)return;await support.loadAssets(supportAssets);if(disposed)return;await landscapeProps.loadAssets(landscapePropsAssets);if(disposed)return;await clutter.loadAssets(serviceAssets||{});if(disposed)return;if(serviceAssets?.shuttle?.url)await shuttle.loadAssets(serviceAssets.shuttle);if(!disposed)refreshColliders();})();return loading;}
 function update(dt,{now=performance.now(),calm=false,quality=1}={}){if(disposed)return {animated:false,dirty:false,shadowDirty:false};
  if(document.querySelector('dialog[open]')&&(keys.size||mobile.forward||mobile.right||mobile.brake))clearInput({stop:true});
  const activeCamera=getCamera(),parked=vehicles.update({camera:activeCamera,quality}),props=clutter.update({camera:activeCamera,quality}),workshop=support.update({camera:activeCamera,quality}),landscape=landscapeProps.update({camera:activeCamera,quality}),drive=shuttle.update(dt,{paused:isCAD(),calm});refreshHint(now);
  const result={animated:!!drive.animated,dirty:dirty||parked||!!props?.dirty||!!workshop?.dirty||!!landscape?.dirty||drive.dirty,shadowDirty:shadowDirty||parked||!!props?.shadowDirty||!!workshop?.shadowDirty||!!landscape?.shadowDirty||drive.shadowDirty};dirty=shadowDirty=false;return result;
 }
 function dispose(){if(disposed)return;disposed=true;off.abort();clearInput({stop:true});shuttle.dispose();clutter.dispose();landscapeProps.dispose();support.dispose();vehicles.dispose();hint.remove();dialog.remove();rosterButton.remove();root.classList.remove('driving-mode');}
 return {loadAssets,update,dispose,interact,inspect,inspectAt,showRoster,board,exit,setInput,clearInput,refreshColliders,
  lookBy:(dx,dy)=>shuttle.lookBy(dx,dy),zoom:delta=>shuttle.zoom(delta),reset:()=>shuttle.reset(),
  getColliders:()=>[...vehicles.getColliders(),...support.getColliders(),...landscapeProps.getColliders(),...clutter.getColliders(),...shuttle.getColliders()],getPickRoots:()=>[vehicles.group,support.group,landscapeProps.group,clutter.group,shuttle.group],
  get driving(){return shuttle.state.enabled},get vehicles(){return vehicles},get shuttle(){return shuttle},get clutter(){return clutter},get support(){return support},get landscapeProps(){return landscapeProps},get dialog(){return dialog}};
}
