/* CPU state/resource contracts for the HDR compositor. Shader syntax is checked
   separately with EGL; this test does not claim a browser FPS measurement. */
import assert from 'node:assert/strict';
import * as T from '../js/vendor/three.min.js';
import {createHorizonVolume,VOLUME_QUALITY} from '../js/horizon-volume.js';

class Renderer {
 constructor({hdr=true,log=false,reversed=false}={}){this.capabilities={maxSamples:4,logarithmicDepthBuffer:log,reversedDepthBuffer:reversed};this.extensions={has:name=>hdr&&name==='EXT_color_buffer_float'};this.target={name:'host target'};this.face=3;this.mip=2;this.autoClear=true;this.colour=new T.Color('#335577');this.alpha=.4;this.width=800;this.height=600;this.calls=[];this.materials=new Set;this.geometries=new Set;this.failVolume=false;}
 getDrawingBufferSize(v){return v.set(this.width,this.height);}
 getRenderTarget(){return this.target;}
 getActiveCubeFace(){return this.face;}
 getActiveMipmapLevel(){return this.mip;}
 setRenderTarget(target,face=0,mip=0){this.target=target;this.face=face;this.mip=mip;}
 getClearAlpha(){return this.alpha;}
 getClearColor(c){return c.copy(this.colour);}
 setClearColor(c,a=1){this.colour.set(c);this.alpha=a;}
 clear(){this.calls.push({clear:true,target:this.target});}
 render(scene,camera){const material=scene.children[0]?.material;if(material){this.materials.add(material);this.geometries.add(scene.children[0].geometry);if(this.failVolume&&material.fragmentShader.includes('lightVisibility')){this.failVolume=false;throw Error('Simulated atmosphere target failure');}}this.calls.push({scene,camera,target:this.target,material,autoClear:this.autoClear,hdr:this.uniforms?.hdr.value});}
}
function make(renderer=new Renderer){const uniforms={hdr:{value:.25},fogk:{value:.002},sund:{value:new T.Vector3(0,1,0)},sunc:{value:new T.Color(1,.8,.6)},sh:{value:new T.DepthTexture(16,16)},shm:{value:new T.Matrix4}};renderer.uniforms=uniforms;let error=null;const api=createHorizonVolume({renderer,baseUniforms:uniforms,onFallback:e=>{error=e;}});return {renderer,uniforms,api,get error(){return error;}};}
function state(r){return {target:r.target,face:r.face,mip:r.mip,autoClear:r.autoClear,colour:r.colour.toArray(),alpha:r.alpha};}
function renderCalls(r){return r.calls.filter(c=>c.scene);}
const ctx=make(),{renderer:r,api,uniforms}=ctx,original=state(r),scene=new T.Scene,camera=new T.PerspectiveCamera(50,4/3,.1,4000),parent=new T.Group;parent.position.set(7,3,-5);parent.rotation.y=.4;parent.add(camera);camera.position.set(2,1,4);
const dynamicDepth=new T.DepthTexture(64,64);dynamicDepth.compareFunction=515;const sun={shadow:{map:{texture:new T.Texture,depthTexture:dynamicDepth},matrix:new T.Matrix4}};
api.setEnvironment({base:{},name:'fort-halden'});assert.equal(api.supported,true);assert.equal(api.active,true);
api.render(scene,camera,{sun,time:4});assert.deepEqual(state(r),original,'HDR pass restores host target/cube face/mip, clear state and autoClear');assert.equal(uniforms.hdr.value,.25,'HDR flag restores');
assert.equal(renderCalls(r).length,3,'Scene, ray march and composite are submitted');assert.equal(renderCalls(r)[0].hdr,1,'Custom source shaders output HDR only during the scene pass');
assert.deepEqual(api.uniforms.cameraWorld.value.elements,camera.matrixWorld.elements,'Compositor uses current camera world transforms');assert.deepEqual(api.uniforms.eye.value.toArray(),new T.Vector3().setFromMatrixPosition(camera.matrixWorld).toArray(),'Parented camera eye is in world space');
assert.equal(api.uniforms.dynamicShadow.value,dynamicDepth,'r188 PCF samples the actual DepthTexture');assert.notEqual(api.uniforms.dynamicShadow.value,sun.shadow.map.texture,'Colour attachment is not interpreted as packed depth');
const station=new T.Group,hinge=new T.Group,lamp=new T.PointLight('#ffd1a0',22,16,2),offLamp=new T.PointLight('#fff',0,16),hiddenStation=new T.Group,hiddenLamp=new T.PointLight('#fff',50,16);
station.position.set(80,3,-40);station.rotation.y=.45;hinge.position.set(2.8,2.94,2.2);hinge.rotation.z=.18;lamp.position.set(0,-.5,.06);station.add(hinge);hinge.add(lamp);scene.add(station,hiddenStation);hiddenStation.add(hiddenLamp);hiddenStation.visible=false;
api.render(scene,camera,{sun,lamps:[offLamp,hiddenLamp,lamp]});const actualLamp=lamp.getWorldPosition(new T.Vector3);assert(new T.Vector3().fromArray(api.uniforms.lampPosition.value[0].toArray()).distanceTo(actualLamp)<1e-8,'A parented swinging lamp illuminates its world position');assert.equal(api.uniforms.lampPosition.value[0].w,16);assert.equal(api.uniforms.lampPosition.value[1].w,0,'Hidden and unpowered lamps do not consume the light budget');
hinge.rotation.z=-.26;station.position.x=94;api.render(scene,camera,{sun,lamps:[lamp]});assert(new T.Vector3().fromArray(api.uniforms.lampPosition.value[0].toArray()).distanceTo(lamp.getWorldPosition(new T.Vector3))<1e-8,'The volume follows a changed hinge and parent transform');
station.visible=false;api.render(scene,camera,{sun,lamps:[lamp]});assert(api.uniforms.lampPosition.value.every(v=>v.w===0)&&api.uniforms.lampColour.value.every(v=>v.r===0&&v.g===0&&v.b===0),'An invisible ancestor removes all stale lamp illumination');station.visible=true;lamp.intensity=0;api.render(scene,camera,{sun,lamps:[lamp]});assert(api.uniforms.lampPosition.value.every(v=>v.w===0),'An unpowered lamp leaves no phantom light');scene.remove(station,hiddenStation);
const volumeMaterial=[...r.materials].find(m=>m.fragmentShader.includes('lightVisibility')),compositeMaterial=[...r.materials].find(m=>m!==volumeMaterial);
assert.equal(volumeMaterial.defines.HOA_DYNAMIC_SHADOW_COMPARE,1,'PCF selects a comparison sampler');assert.equal(volumeMaterial.toneMapped,false,'Ray-marched radiance remains linear HDR');assert.equal(compositeMaterial.toneMapped,true,'Final resolve owns display tone mapping');
assert.equal(api.targets.volume.texture.magFilter,T.NearestFilter,'Bilateral resolve receives unblended low-resolution samples');
const resizeCalls={colour:0,volume:0},targetDisposals={colour:0,volume:0};
for(const key of ['colour','volume']){const target=api.targets[key],setSize=target.setSize.bind(target);target.setSize=(...args)=>{resizeCalls[key]++;return setSize(...args);};target.addEventListener('dispose',()=>targetDisposals[key]++);}
for(let i=0;i<120;i++){api.setQuality(0);api.render(scene,camera,{sun});}
assert.deepEqual(resizeCalls,{colour:0,volume:0},'Repeated quality requests do not rebuild targets');assert.deepEqual(targetDisposals,{colour:0,volume:0},'Steady frames do not release targets');
api.setQuality(2);api.render(scene,camera,{sun});assert.equal(api.targets.colour.samples,0);assert.equal(targetDisposals.colour,1,'MSAA change reallocates HDR attachments even at unchanged dimensions');assert.equal(api.targets.volume.width,240);assert.equal(api.targets.volume.height,180);assert.equal(api.stats.steps,12);
api.setQuality(3);api.render(scene,camera,{sun});assert.equal(targetDisposals.colour,1,'Lower fog resolution alone keeps HDR attachments');assert.equal(api.targets.volume.width,200);assert.equal(api.uniforms.stepCount.value,8);
r.width=1024;r.height=768;api.render(scene,camera,{sun});assert.equal(api.targets.colour.width,1024);assert.equal(api.targets.colour.height,768);assert.equal(api.targets.volume.width,256);assert.equal(api.targets.volume.height,192);
dynamicDepth.compareFunction=null;api.render(scene,camera,{sun});assert.equal(volumeMaterial.defines.HOA_DYNAMIC_SHADOW_COMPARE,undefined,'Basic depth uses a regular sampler');assert.equal(api.uniforms.dynamicShadow.value,dynamicDepth);
sun.shadow.map=null;api.render(scene,camera,{sun});assert.equal(api.uniforms.dynamicReady.value,0,'Removed shadow targets are no longer sampled');
r.calls.length=0;api.setWeatherVisible(false);api.setNight(.8);api.render(scene,camera);assert.equal(renderCalls(r).length,2,'Weather-off skips the ray march but keeps the display resolve');assert.equal(compositeMaterial.uniforms.volumeEnabled.value,0);assert.equal(compositeMaterial.uniforms.nightMix.value,.8);
api.setEnvironment({name:'studio'});r.calls.length=0;api.render(scene,camera);assert.equal(api.active,false);assert.equal(renderCalls(r).length,1);assert.equal(renderCalls(r)[0].target,original.target,'Studio retains direct rendering');
api.setEnvironment({base:{},name:'fort-halden'});api.setWeatherVisible(true);
const resources=[api.targets.colour,api.targets.volume,api.targets.colour.depthTexture,volumeMaterial,compositeMaterial,...r.geometries,api.uniforms.dynamicShadow.value],disposals=new Map;
for(const resource of resources){if(disposals.has(resource))continue;disposals.set(resource,0);resource.addEventListener('dispose',()=>disposals.set(resource,disposals.get(resource)+1));}
api.dispose();api.dispose();for(const [resource,count] of disposals)assert.equal(count,1,'Owned '+resource.type+' resource disposes exactly once');assert.equal(api.active,false);r.calls.length=0;api.render(scene,camera);assert.equal(r.calls.length,0,'Disposed compositor cannot submit work');
for(const options of [{hdr:false},{log:true},{reversed:true}]){const q=make(new Renderer(options));q.api.setEnvironment({base:{},name:'fort-halden'});q.api.render(scene,camera);assert.equal(q.api.supported,false);assert.equal(q.api.active,false);assert.equal(renderCalls(q.renderer).length,1,'Unsupported target/depth mode falls back directly');assert.equal(q.renderer.materials.size,0,'Unsupported devices allocate no GPU pass');q.api.dispose();}
const failure=make();failure.api.setEnvironment({base:{},name:'fort-halden'});const before=state(failure.renderer);failure.renderer.failVolume=true;failure.api.render(scene,camera);assert.ok(failure.error);assert.equal(failure.api.supported,false);assert.equal(failure.api.active,false);assert.deepEqual(state(failure.renderer),before,'Pass failure restores renderer state');assert.equal(failure.uniforms.hdr.value,.25);assert.equal(renderCalls(failure.renderer).at(-1).scene,scene,'A failed atmosphere pass still displays the scene');failure.api.dispose();
// A known world point reconstructed from a hardware depth projection must land
// on the original surface for both supported camera projections.
for(const cam of [camera,new T.OrthographicCamera(-10,10,8,-8,.1,500)]){cam.updateWorldMatrix(true,false);const originalPoint=new T.Vector3(.25,-.3,-12).applyMatrix4(cam.matrixWorld),clip=originalPoint.clone().project(cam),depth=(clip.z+1)/2;const view=new T.Vector4(clip.x,clip.y,depth*2-1,1).applyMatrix4(cam.projectionMatrixInverse);view.multiplyScalar(1/view.w);const restored=new T.Vector3(view.x,view.y,view.z).applyMatrix4(cam.matrixWorld);assert.ok(restored.distanceTo(originalPoint)<1e-8,'Hardware depth reconstructs the expected surface');}
console.log('PASS: HDR/display ownership, r188 PCF/Basic shadow textures, current camera/depth reconstruction, resize/MSAA lifecycle, stable quality, weather/night state, direct fallback and one-time disposal.');
