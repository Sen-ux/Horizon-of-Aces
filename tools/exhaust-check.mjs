/* Real model metadata and render-state checks for nozzle flame/heat behavior.
   GPU image correctness is checked separately by the software shader probe. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import vm from 'node:vm';
import * as T from '../js/vendor/three.min.js';
import {createEngineExhaust,MAX_HEAT_SOURCES,EXHAUST_STEPS} from '../js/exhaust-effects.js';
import {createHorizonVolume} from '../js/horizon-volume.js';

const context={HOA:{}};vm.runInNewContext(fs.readFileSync(new URL('../data/engines.js',import.meta.url),'utf8'),context);
const root=new URL('../assets/models/',import.meta.url);let aircraft=0,nozzles=0,dry=0,burners=0;
for(const id of fs.readdirSync(root)){
 const file=new URL(id+'/model.bin.gz',root);if(!fs.existsSync(file))continue;
 const bytes=zlib.gunzipSync(fs.readFileSync(file)),length=bytes.readUInt32LE(12),model=JSON.parse(bytes.subarray(20,20+length)),jets=model.nodes.filter(n=>n.extras?.kind==='engine'&&n.extras.jet);
 if(!jets.length)continue;aircraft++;assert(jets.length<=MAX_HEAT_SOURCES,'All existing nozzles fit the shader budget: '+id);
 for(const [index,node] of jets.entries()){
  const afterburner=!!context.HOA.engines[id]?.ab,e=createEngineExhaust({id,index,jet:node.extras.jet,afterburner});assert(e,id+' has finite, positive exhaust dimensions');nozzles++;
  e.update(0);assert.equal(e.heatStrength,0);assert.equal(e.mesh.visible,false);assert.equal(e.glow,0);
  e.update(.65);assert(e.heatStrength>0,'Dry exhaust carries refractive hot air');assert.equal(e.mesh.visible,false,'Cruise power has no afterburner flame');assert(e.heatLength>e.radius*8);
  e.update(1);assert.equal(e.mesh.visible,afterburner,'Flame follows the declared engine, not the model nozzle type');assert.equal(e.flame,afterburner?1:0);if(afterburner)burners++;else dry++;
  for(let quality=0;quality<4;quality++){e.update(1,{quality});assert.equal(e.material.uniforms.steps.value,EXHAUST_STEPS[quality]);}
  e.update(1,{calm:true});assert.equal(e.heatStrength,0,'Reduced motion disables refraction');assert.equal(e.mesh.visible,afterburner,'Reduced motion keeps a steady burner state');
  e.update(NaN);assert.equal(e.heatStrength,0);assert.equal(e.mesh.visible,false);e.mesh.geometry.dispose();e.material.dispose();
 }
}
assert(aircraft>35&&dry>20&&burners>30,'Both engine classes and the real aircraft catalogue are covered');
assert.equal(createEngineExhaust({jet:[0,0,0,0,1,1,0]}),null);assert.equal(createEngineExhaust({jet:[0,0,0,1,NaN,1,0]}),null);

class Renderer{
 constructor(){this.capabilities={maxSamples:4};this.extensions={has:()=>true};this.target={name:'host'};this.autoClear=true;this.colour=new T.Color('#284257');this.alpha=.75;this.draws=[];}
 getDrawingBufferSize(v){return v.set(960,540);}getRenderTarget(){return this.target;}getClearAlpha(){return this.alpha;}getClearColor(c){return c.copy(this.colour);}
 setRenderTarget(v){this.target=v;}setClearColor(c,a){this.colour.set(c);this.alpha=a;}clear(){}
 render(scene,camera){this.draws.push({scene,camera,target:this.target});}
}
const renderer=new Renderer,scene=new T.Scene,camera=new T.PerspectiveCamera(45,16/9,.1,300),parent=new T.Group;
parent.position.set(4,3,-5);parent.rotation.set(.2,.9,-.1);parent.scale.set(1.2,.8,1.6);scene.add(parent);
const e=createEngineExhaust({id:'ca-43',jet:[1.2,15,2,.45,1,1,0],afterburner:true});parent.add(e.mesh);e.mesh.rotation.x=.3;e.update(.8);
const pipeline=createHorizonVolume({renderer}),U=pipeline.compositeUniforms;
pipeline.setEnvironment({name:'studio'});pipeline.render(scene,camera,{time:3,exhaust:[{exhaust:e}]});
assert.equal(pipeline.stats.heatSources,1);assert.equal(renderer.draws.length,2,'Heat in a studio adds a resolve, without a second scene render or fog ray march');assert.equal(U.volumeEnabled.value,0);
assert.deepEqual(U.sceneTexel.value.toArray(),[1/960,1/540]);assert.equal(U.heatTime.value,3);
const normalize=U.heatInverse.value[0],axisPoint=new T.Vector3(0,0,-e.heatLength*.5).applyMatrix4(e.mesh.matrixWorld).applyMatrix4(normalize);
assert(axisPoint.distanceTo(new T.Vector3(0,0,-.5))<1e-10,'Heat follows a scaled, parented and vectoring nozzle');
const edge=new T.Vector3(e.heatWidth*e.shape.x,e.heatWidth*e.shape.y,0).applyMatrix4(e.mesh.matrixWorld).applyMatrix4(normalize);
assert(edge.distanceTo(new T.Vector3(1,1,0))<1e-10,'Cross-section dimensions survive model scale');
const matrices=U.heatInverse.value,states=U.heatState.value,slot=matrices[0];
for(let i=0;i<30;i++)pipeline.render(scene,camera,{time:i/30,exhaust:[e]});
assert.equal(U.heatInverse.value,matrices);assert.equal(U.heatState.value,states);assert.equal(U.heatInverse.value[0],slot,'Steady frames reuse uniform storage');
for(let q=0;q<4;q++){pipeline.setQuality(q);pipeline.render(scene,camera,{exhaust:[e]});assert.equal(U.heatSamples.value,q===0?3:q===3?1:2);}
renderer.draws.length=0;pipeline.render(scene,camera,{exhaust:[e],calm:true});assert.equal(U.heatCount.value,0);assert.equal(renderer.draws.length,1,'Reduced motion uses direct studio rendering');
pipeline.render(scene,camera,{exhaust:Array.from({length:20},()=>e)});assert.equal(U.heatCount.value,MAX_HEAT_SOURCES,'Unexpected future model counts remain bounded');
renderer.draws.length=0;pipeline.render(scene,camera,{exhaust:[]});assert.equal(U.heatCount.value,0);assert.equal(renderer.draws.length,1,'Changing aircraft clears old heat sources');
pipeline.setEnvironment({name:'fort-halden',base:{}});pipeline.setWeatherVisible(false);renderer.draws.length=0;pipeline.render(scene,camera,{exhaust:[e]});assert.equal(renderer.draws.length,2,'Weather-off keeps operational exhaust and skips atmospheric fog');
pipeline.setEnabled(false);renderer.draws.length=0;pipeline.render(scene,camera,{exhaust:[e]});assert.equal(U.heatCount.value,0);assert.equal(renderer.draws.length,1,'Disabled pipeline leaves the direct renderer intact');
pipeline.dispose();renderer.draws.length=0;pipeline.render(scene,camera,{exhaust:[e]});assert.equal(renderer.draws.length,0);assert.equal(pipeline.stats.heatSources,0);
e.mesh.geometry.dispose();e.material.dispose();
console.log(`PASS: ${aircraft} aircraft model layouts, ${nozzles} nozzles (${burners} afterburning / ${dry} dry), declared burner behavior, reduced motion, vectoring/model transforms, bounded shared HDR resolve, quality and scene-switch cleanup.`);
