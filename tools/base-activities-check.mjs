/* DOM/controller integration with EXPLICIT TEST FIXTURES: aircraft, shuttle,
   jeeps and transports below are simple injected geometry, not production
   assets or a visual/GPU acceptance test. Real activity, walker, shuttle,
   clutter, placement and explorer code execute unchanged. */
import assert from 'node:assert/strict';
import * as T from '../js/vendor/three.min.js';
import {createBaseTour} from '../js/base-tour.js';
import {createBaseActivities} from '../js/base-activities.js';
import {createBaseExplorer} from '../js/base-explorer.js';

let JSDOM;
try{({JSDOM}=await import(process.env.HOA_JSDOM_MODULE||'jsdom'));}
catch(error){if(error.code!=='ERR_MODULE_NOT_FOUND')throw error;console.error('Set HOA_JSDOM_MODULE to a jsdom installation, then run node tools/base-activities-check.mjs.');process.exit(1);}
const dom=new JSDOM('<main></main>',{url:'https://hoa.test/',pretendToBeVisual:true}),{window}=dom,document=window.document;
Object.assign(globalThis,{window,document,location:window.location,AbortController:window.AbortController});
let hidden=false;
Object.defineProperty(document,'hidden',{configurable:true,get:()=>hidden});
// jsdom has no native top-layer dialog implementation. These explicit DOM
// shims implement open/close events only; they do not claim browser inertness.
window.HTMLDialogElement.prototype.showModal=function(){this.setAttribute('open','');};
window.HTMLDialogElement.prototype.close=function(){if(!this.open)return;this.removeAttribute('open');this.dispatchEvent(new window.Event('close'));};
const toasts=[];window.toast=message=>toasts.push(message);

const equipment=[
 {id:'ca-29',code:'CA-29',name:'Fixture Wraith',role:'Fixture multirole fighter',maker:'Fixture <Works>',cls:'Fighter',ops:['veyra'],status:'established',text:'Literal <script>fixture</script> & archive text.',model:{env:'base'}},
 {id:'ca-22',code:'CA-22',name:'Fixture Harrierhawk',role:'Fixture attack aircraft',maker:'Fixture Works',cls:'Fighter',ops:['veyra'],status:'proposed',text:'An explicitly proposed fixture record.',model:{env:'base'}}
];
const nations=[{id:'veyra',name:'Fixture Veyra'}];
window.HOA={equipment,nations,baseTours:[{name:'Fixture field',variants:[{id:'fort-halden',label:'Test'}]}]};
const serviceAssets={
 shuttle:{url:'test-fixture:shuttle',length:8,frontAxis:'-z'},
 truck:{url:'test-fixture:truck',length:7.2,frontAxis:'-z'},
 jeep:{url:'test-fixture:jeep',length:4.2,frontAxis:'-z'}
};

function fixtureModel(kind){
 const root=new T.Group;root.name='EXPLICIT TEST FIXTURE '+kind;
 const sizes={aircraft:[12,3.4,18],shuttle:[2.4,3,8],truck:[2.5,2.7,7.2],jeep:[1.8,1.7,4.2]},size=sizes[kind];
 const material=new T.MeshStandardMaterial({color:'#888888'});material.name='paint';
 const mesh=new T.Mesh(new T.BoxGeometry(...size),material);mesh.position.y=size[1]/2;root.add(mesh);
 return {scene:root,textures:kind==='aircraft'?Object.fromEntries(['base','nrm','orm'].map(name=>[name,new T.DataTexture(new Uint8Array([255,255,255,255]),1,1)])):undefined};
}

function fixtureBase(){
 const g=new T.Group,geometry=new T.PlaneGeometry(320,320).rotateX(-Math.PI/2),colours=new Uint8Array(geometry.attributes.position.count*4);
 for(let i=0;i<colours.length;i+=4)colours.set([127,127,127,10],i);
 geometry.setAttribute('tin',new T.BufferAttribute(colours,4,true));
 const material=new T.MeshStandardMaterial({color:'#777777'}),floor=new T.Mesh(geometry,material);floor.userData.baseLayer=10;g.add(floor);
 const shedGeometry=new T.BoxGeometry(10,5,18),shed=new T.Mesh(shedGeometry,material);shed.position.set(80,2.5,-80);shed.userData.basePart='shed-fixture';g.add(shed);g.updateMatrixWorld(true);
 return {g,floors:[floor],solids:[shed],meta:{b:[-26,24,-34,40]},B:{n:'Fixture hangar & apron',f:'veyra'},dispose(){geometry.dispose();shedGeometry.dispose();material.dispose();g.removeFromParent();}};
}

function key(target,code,type='keydown',extra={}){
 const event=new window.KeyboardEvent(type,{code,key:code==='Space'?' ':code.startsWith('Key')?code.slice(3).toLowerCase():code,bubbles:true,cancelable:true,...extra});
 target.dispatchEvent(event);return event;
}
function pointer(target,type,id,x=500,y=300){
 const event=new window.MouseEvent(type,{bubbles:true,cancelable:true,clientX:x,clientY:y,button:0});Object.defineProperty(event,'pointerId',{value:id});target.dispatchEvent(event);
}

function fixture({explorer=false,assets=serviceAssets,modelLoader=null}={}){
 const state={changes:0,drivingChanges:[],modelCalls:[],assetCalls:[],walls:[],spans:[],time:0};
 const root=document.createElement('section');root.innerHTML='<canvas class="gl" tabindex="0"></canvas><div class="hg-b"></div>';
 if(!explorer)root.querySelector('.hg-b').innerHTML='<div class="tour-tools"><div class="tour-mode"></div></div>';
 document.querySelector('main').append(root);const canvas=root.querySelector('canvas');
 Object.defineProperties(canvas,{clientWidth:{value:1000},clientHeight:{value:600}});canvas.getBoundingClientRect=()=>({left:0,top:0,width:1000,height:600});canvas.setPointerCapture=()=>{};
 const scene=new T.Scene,base=fixtureBase();scene.add(base.g);
 const camera=new T.PerspectiveCamera(43,1.7,.25,2800);camera.position.set(7,11,17);camera.lookAt(0,2,0);camera.setViewOffset(1000,600,10,5,980,590);
 const original={position:camera.position.clone(),quaternion:camera.quaternion.clone(),near:camera.near,far:camera.far,fov:camera.fov,view:{...camera.view}};
 const terrain={sampleFloor:(x,z)=>Math.abs(x)<1500&&Math.abs(z)<1500?{height:0,y:0,layer:10}:null,surfaceAt:()=>null,getColliders:()=>state.walls};
 const perimeter={group:new T.Group,stats:{bounds:[-140,140,-140,140]},getCollisionSpans:()=>state.spans};
 const loadModel=(record,options)=>{state.modelCalls.push(record.id);return modelLoader?modelLoader(record,options):Promise.resolve(fixtureModel('aircraft'));};
 const loadGLTF=async url=>{state.assetCalls.push(url);assert(url.startsWith('test-fixture:'),'Only explicit test fixtures may be decoded here');return fixtureModel(url.split(':')[1]);};
 let activities=null,walker=null,bridge=null;
 if(explorer){
  bridge=createBaseExplorer({root,scene,camera,base,name:'fort-halden',terrain,perimeter,living:{group:new T.Group,getColliders:()=>[]},onChange:()=>state.changes++,activityOptions:{equipment,nations,serviceAssets:assets,supportAssets:[],landscapePropsAssets:[],loadModel,loadGLTF}});
  activities=bridge.activities;walker=bridge.walker;
 }else{
  walker=createBaseTour({camera,element:canvas,sampleFloor:terrain.sampleFloor,getColliders:()=>[...state.walls,...(activities?.getColliders()||[])],getCollisionSpans:()=>state.spans,onChange:()=>state.changes++,bindKeyboard:true});
  walker.setEnvironment({spawn:[0,0,28]});
  activities=createBaseActivities({root,scene,camera,base,name:'fort-halden',walker,terrain,perimeter,getStaticColliders:()=>state.walls,onChange:()=>state.changes++,onDrivingChange:value=>state.drivingChanges.push(value),equipment,nations,serviceAssets:assets,supportAssets:[],landscapePropsAssets:[],loadModel,loadGLTF});
  walker.enter({spawn:[0,0,28]});camera.clearViewOffset();
 }
 Object.assign(state,{root,canvas,scene,base,camera,original,terrain,perimeter,activities,walker,bridge});
 state.advance=(frames=1,dt=1/60)=>{
  for(let i=0;i<frames;i++){
   state.time+=dt*1000;
   if(bridge)bridge.update(dt,{now:state.time,quality:1});
   else{walker.update(dt);activities.update(dt,{now:state.time,quality:1});}
  }
 };
 state.dispose=()=>{if(bridge)bridge.dispose();else{activities.dispose();walker.dispose();}base.dispose();root.remove();};
 return state;
}

// Inspect content, physical visibility and input/modal lifecycle.
{
 const f=fixture(),{activities:a,walker,camera,canvas,root}=f;
 assert.equal(f.modelCalls.length,0,'Archive loading is lazy');assert.equal(a.shuttle.ready,false);
 await a.loadAssets();assert.deepEqual(f.modelCalls,['ca-29','ca-22']);assert.equal(f.assetCalls.length,3);assert.equal(a.shuttle.ready,true);assert(a.clutter.stats.vehicles>0,'Injected service fixtures produce actual clutter placements');
 assert.equal(root.querySelector('.tour-parked').hidden,false);assert.equal(a.vehicles.getInteractables().length,2);
 assert(walker.enter({spawn:[-3,0,0],yaw:Math.PI/2}));canvas.focus();f.advance();
 key(canvas,'KeyE');assert(a.dialog.open,'E opens the adjacent aircraft Inspect panel');assert.match(a.dialog.textContent,/Fixture Wraith/);
 assert.match(a.dialog.textContent,/Fixture <Works>/);assert.match(a.dialog.textContent,/<script>fixture<\/script>/);assert.equal(a.dialog.querySelector('script'),null,'Archive strings remain plain text');
 assert.equal(a.dialog.querySelector('a[href="#inspect-ca-29"]').textContent,'Inspect in 3D');assert(a.dialog.querySelector('a[href="#equip-ca-29"]'));
 const paused=walker.state.position.clone();key(canvas,'KeyW');f.advance(30);assert(walker.state.position.equals(paused),'An open modal suspends walking');
 key(a.dialog,'Escape');assert.equal(a.dialog.open,false);assert.equal(document.activeElement,canvas);f.advance(10);assert(walker.state.position.equals(paused),'Closing a modal never resurrects movement');key(canvas,'KeyW','keyup');
 a.inspect(a.vehicles.roster[1]);assert.match(a.dialog.textContent,/Proposed design/);a.dialog.querySelector('[data-close]').click();
 root.querySelector('.tour-parked').click();assert(a.dialog.open);assert.equal(a.dialog.querySelectorAll('[data-vehicle]').length,2);a.dialog.querySelector('[data-vehicle="ca-29"]').click();assert.match(a.dialog.textContent,/Fixture Wraith/);a.dialog.querySelector('[data-close]').click();
 f.walls.push(new T.Box3(new T.Vector3(-5.4,0,-20),new T.Vector3(-5.1,5,20)));a.refreshColliders();
 assert.equal(a.interact(),false,'E cannot inspect an aircraft through a solid wall');assert.equal(a.inspectAt(new T.Vector2),false,'Click inspection also obeys the wall');
 f.walls.length=0;a.refreshColliders();assert.equal(a.inspectAt(new T.Vector2),true,'Removing the intervening wall restores inspection');a.dialog.querySelector('[data-close]').click();

 // The opposite side is inside the distance radius but its ray crosses the
 // actual bus collider. Neither keyboard interaction nor direct board may
 // teleport the player through its body.
 const door=a.shuttle.getBoardingPoint(),wrongSide=door.clone();wrongSide.x=2*a.shuttle.state.position.x-door.x;
 assert(walker.enter({spawn:wrongSide}));assert(a.shuttle.canBoard(walker.state.position),'Wrong-side regression is within the geometric boarding radius');
 assert.equal(a.board(),false,'The bus body blocks direct wrong-side boarding');assert.equal(a.interact(),false,'The bus body blocks the E interaction too');
 const fenceX=door.x+.7;f.spans.push({a:[fenceX,0,door.z-5],b:[fenceX,0,door.z+5],bottom:0,top:3,radius:.06});a.refreshColliders();
 assert(walker.enter({spawn:[door.x+1.4,0,door.z]}));assert(a.shuttle.canBoard(walker.state.position));
 assert.equal(a.board(),false,'A security-fence panel blocks boarding from its far side');assert.equal(a.interact(),false);
 f.spans.length=0;a.refreshColliders();assert(walker.enter({spawn:door}));assert(a.board());assert(a.driving&&!walker.state.enabled);assert(root.classList.contains('driving-mode'));assert.equal(document.activeElement,canvas);

 const start=a.shuttle.state.position.clone();key(canvas,'KeyW');f.advance(60);assert(a.shuttle.state.position.z<start.z-.8);assert(a.shuttle.state.speed>1.6);
 assert.equal(a.exit(),false,'A moving bus cannot be exited');assert(a.driving);assert.match(toasts.at(-1),/Stop/);
 key(canvas,'ArrowUp');key(canvas,'KeyW','keyup');const speed=a.shuttle.state.speed;f.advance(20);assert(a.shuttle.state.speed>speed,'Releasing W preserves a still-held ArrowUp');key(canvas,'ArrowUp','keyup');
 key(canvas,'Space');f.advance(60);key(canvas,'Space','keyup');assert.equal(a.shuttle.state.speed,0,'The brake stops the bus');
 const block=a.shuttle.getBounds().clone().expandByScalar(8);block.min.y=0;block.max.y=5;f.walls.push(block);a.refreshColliders();
 assert.equal(a.exit(),false,'Stopped bus still refuses an obstructed exit');assert(a.driving&&!walker.state.enabled);assert.match(toasts.at(-1),/obstructed/);
 f.walls.length=0;a.refreshColliders();assert(a.exit());assert(walker.state.enabled&&!a.driving);assert(!a.shuttle.getBounds().containsPoint(walker.state.position));assert.equal(camera.position.y,1.7);
 assert(walker.enter({spawn:a.shuttle.getBoardingPoint()}));assert(a.board());

 key(canvas,'KeyW');f.advance(30);assert(a.shuttle.state.speed>0);
 const external=document.createElement('dialog');document.body.append(external);external.showModal();f.advance();assert.equal(a.shuttle.state.speed,0,'Any application modal stops driving');const frozen=a.shuttle.state.position.clone();external.close();external.remove();f.advance(30);assert(a.shuttle.state.position.equals(frozen),'Modal close cannot resume held throttle');key(canvas,'KeyW','keyup');
 const input=document.createElement('input');root.append(input);input.focus();key(input,'KeyW');f.advance(15);assert.equal(a.shuttle.state.speed,0,'Typing does not drive');input.remove();canvas.focus();key(canvas,'KeyW','keydown',{ctrlKey:true});f.advance(15);assert.equal(a.shuttle.state.speed,0,'Modified shortcuts do not drive');
 key(canvas,'KeyW');f.advance(30);window.dispatchEvent(new window.Event('blur'));assert.equal(a.shuttle.state.speed,0);f.advance(30);assert.equal(a.shuttle.state.speed,0,'Blur clears held throttle');key(canvas,'KeyW','keyup');
 key(canvas,'KeyW');f.advance(30);hidden=true;document.dispatchEvent(new window.Event('visibilitychange'));assert.equal(a.shuttle.state.speed,0);hidden=false;document.dispatchEvent(new window.Event('visibilitychange'));f.advance(15);assert.equal(a.shuttle.state.speed,0,'Returning to the tab does not restart driving');key(canvas,'KeyW','keyup');
 const cameraBefore=camera.position.clone();a.lookBy(90,20);assert(camera.position.distanceTo(cameraBefore)>.5,'Driver dragging changes the chase view');const distance=camera.position.distanceTo(a.shuttle.state.position);a.zoom(300);assert(camera.position.distanceTo(a.shuttle.state.position)>distance,'Driver zoom changes viewing distance');
 a.reset();a.clearInput({stop:true});assert(a.exit());

 // Drive the bus into an otherwise clear line from a nearby viewer to the
 // right-hand fixture aircraft. The vehicle is within click range throughout.
 assert(walker.enter({spawn:a.shuttle.getBoardingPoint()}));assert(a.board());key(canvas,'KeyW');
 for(let i=0;i<330&&a.shuttle.state.position.z>18.1;i++)f.advance();
 key(canvas,'KeyW','keyup');a.clearInput({stop:true});assert(a.shuttle.state.position.z<18.2);assert(a.exit());
 const behind=a.shuttle.state.position.z+a.shuttle.state.length/2+.7;
 assert(walker.enter({spawn:[a.shuttle.state.position.x,0,behind],yaw:0}));camera.updateMatrixWorld(true);
 const ray=new T.Raycaster;ray.setFromCamera(new T.Vector2,camera);assert(a.vehicles.pick(ray,14),'An aircraft is geometrically within the ray’s inspection range');
 assert.equal(a.inspectAt(new T.Vector2),false,'A parked bus occludes aircraft inspection');
 assert(walker.enter({spawn:[a.shuttle.state.position.x+3,0,behind],yaw:0}));assert(a.inspectAt(new T.Vector2),'Walking around the bus reveals the aircraft');a.dialog.querySelector('[data-close]').click();
 const detached=root.querySelector('.tour-parked');a.dispose();a.dispose();const changes=f.changes;
 detached.click();key(canvas,'KeyE');window.dispatchEvent(new window.Event('blur'));assert.equal(f.changes,changes,'Disposed activity listeners cannot mutate the scene');
 assert.equal(root.querySelector('.tour-interaction,.tour-vehicle-dialog,.tour-parked'),null);assert.equal(a.getColliders().length,0);assert.equal(f.scene.children.length,1);assert(!root.classList.contains('driving-mode'));walker.dispose();f.base.dispose();root.remove();
}

// The real explorer bridge routes touch/camera/reset controls to the active
// driver and restores the caller's camera even when disposed while driving.
{
 const f=fixture({explorer:true}),{bridge,activities:a,walker,canvas,root,camera}=f;await bridge.loadAssets();
 assert(walker.enter({spawn:[-3,0,0],yaw:Math.PI/2}));pointer(canvas,'pointerdown',1);pointer(canvas,'pointerup',1);assert(a.dialog.open,'Canvas clicks are connected to aircraft inspection');a.dialog.querySelector('[data-close]').click();
 assert(walker.enter({spawn:a.shuttle.getBoardingPoint()}));key(canvas,'KeyE');assert(bridge.driving);assert(!bridge.walking);assert.equal(root.querySelector('[data-move=brake]').hidden,false);assert.equal(root.querySelector('.tour-crosshair').hidden,true);assert.match(root.querySelector('.tour-help').textContent,/Space brakes/);
 const forward=root.querySelector('[data-move=forward]'),right=root.querySelector('[data-move=right]');pointer(forward,'pointerdown',10);pointer(right,'pointerdown',11);f.advance(45);assert(a.shuttle.state.speed>1);assert(Math.abs(a.shuttle.state.yaw)>.01);pointer(right,'pointerup',11);f.advance(15);assert(a.shuttle.state.speed>1.5,'Multi-touch release preserves acceleration');pointer(forward,'pointerup',10);
 const driverCamera=camera.position.clone();pointer(canvas,'pointerdown',12);pointer(canvas,'pointermove',12,600,330);pointer(canvas,'pointerup',12,600,330);assert(camera.position.distanceTo(driverCamera)>.5,'Explorer drag reaches the shuttle camera');
 root.querySelector('[data-tour=reset]').click();assert.equal(a.shuttle.state.speed,0);assert(a.shuttle.state.position.distanceTo(new T.Vector3(10,0,34))<.001,'Driver reset moves the shuttle, not the old walker');
 root.querySelector('[data-tour=cad]').click();assert(bridge.isCAD&&!bridge.driving&&!bridge.walking);assert.equal(root.querySelector('.tour-pad').hidden,true);
 root.querySelector('[data-tour=walk]').click();assert(bridge.walking&&!bridge.isCAD&&!bridge.driving);assert.equal(root.querySelector('[data-move=brake]').hidden,true);assert.equal(root.querySelector('.tour-crosshair').hidden,false);
 assert(walker.enter({spawn:a.shuttle.getBoardingPoint()}));assert(a.board());key(canvas,'KeyW');f.advance(20);
 const detached=root.querySelector('[data-move=forward]');bridge.dispose();bridge.dispose();assert.equal(a.shuttle.state.enabled,false);assert.equal(root.querySelector('.tour-tools,.tour-pad,.tour-interaction,.tour-vehicle-dialog'),null);assert.equal(f.scene.children.length,1);
 assert(camera.position.distanceTo(f.original.position)<1e-8);assert(Math.abs(camera.quaternion.dot(f.original.quaternion))>1-1e-8);for(const field of ['near','far','fov'])assert.equal(camera[field],f.original[field]);assert.deepEqual(camera.view,f.original.view);
 const changes=f.changes;pointer(detached,'pointerdown',99);key(canvas,'KeyW');window.dispatchEvent(new window.Event('blur'));assert.equal(f.changes,changes,'Explorer teardown removes driving, touch and keyboard handlers');f.base.dispose();root.remove();
}

// Missing licensed assets leave the optional managers empty, while cancelling
// a slow archive request tears down UI immediately and frees its late result.
{
 const f=fixture({assets:{shuttle:null,truck:null,jeep:null}});await f.activities.loadAssets();assert.equal(f.assetCalls.length,0);assert.equal(f.activities.shuttle.ready,false);assert.equal(f.activities.shuttle.group.children.length,0);assert.equal(f.activities.clutter.stats.vehicles,0);assert.equal(f.activities.clutter.group.children.length,0);f.dispose();
 let finish;const pending=fixture({modelLoader:()=>new Promise(resolve=>finish=resolve)}),loading=pending.activities.loadAssets();assert.equal(pending.modelCalls.length,1);pending.activities.dispose();const changes=pending.changes;
 const asset=fixtureModel('aircraft'),geometry=asset.scene.children[0].geometry;let freed=0;geometry.addEventListener('dispose',()=>freed++);finish(asset);await loading;
 assert.equal(freed,1);assert.equal(pending.assetCalls.length,0);assert.equal(pending.changes,changes);assert.equal(pending.root.querySelector('.tour-interaction,.tour-vehicle-dialog,.tour-parked'),null);pending.walker.dispose();pending.base.dispose();pending.root.remove();
}

dom.window.close();
console.log('PASS: explicit mock-asset DOM integration; escaped aircraft records and proposed labels; solid-wall, bus-body and fence line-of-sight; safe boarding/exit; keyboard, multi-touch, brake, modifier, modal, blur and visibility gating; chase camera and CAD/walk transitions; missing-asset behavior; cancellation and full camera/DOM/listener cleanup. No GPU or source-asset visual acceptance is claimed.');
