// CPU-side renderer regressions; no browser or WebGL context required.
// These checks complement, rather than replace, an on-device visual review.
import assert from 'node:assert/strict';
import * as T from '../js/vendor/three.min.js';
import {RenderBudget,waterGeometry,paintMaterial,setGlassQuality} from '../js/rendering.js';

let groups=0;
function check(name,f){f();groups++;console.log('pass  '+name);}

check('manual quality presets and legacy High preference',()=>{
  const q=new RenderBudget;
  for(const [mode,level]of [['sharp',0],['high',0],['balanced',1],['fast',2]]){
    q.set(mode);assert.equal(q.level,level);
    for(let i=0;i<300;i++)q.sample(65,10000+i*65);
    assert.equal(q.level,level,'Manual quality must stay selected');
  }
});
check('automatic quality has hysteresis, degrades and recovers',()=>{
  const q=new RenderBudget;q.set('auto');
  for(let i=0;i<44;i++)q.sample(80,i*80);
  assert.equal(q.level,0,'A short burst must not cause an immediate downgrade');
  for(let i=0;i<300;i++)q.sample(42,5000+i*42);
  assert.equal(q.level,3);
  for(let i=0;i<2400;i++)q.sample(16,20000+i*16);
  assert.equal(q.level,0,'Sustained headroom must recover detail');
  q.set('auto',true);assert.equal(q.level,1,'Compact devices start at Balanced');
  for(let i=0;i<200;i++)q.sample(2000,60000+i*2000);
  assert.equal(q.level,1,'Idle/loading pauses are not performance samples');
});
check('reflection cadence and explicit invalidation',()=>{
  const q=new RenderBudget;q.set('fast');
  assert(q.reflect(0));assert(!q.reflect(12));assert(q.reflect(16,true));
  assert(!q.reflect(50));assert(q.reflect(100));
});
check('all water budgets preserve the horizon and finite indexed geometry',()=>{
  let previous=Infinity;
  for(let level=0;level<4;level++){
    const g=waterGeometry(level),p=g.attributes.position;
    assert(p.count<previous);previous=p.count;
    assert.equal(g.boundingBox.min.x,-1500);assert.equal(g.boundingBox.max.z,1500);
    assert([...p.array].every(Number.isFinite));
    assert([...g.index.array].every(n=>n<p.count));
    assert.equal(g.index.count%3,0);g.dispose();
  }
});
check('artwork and dielectric/metal masks stay assigned to their original maps',()=>{
  const tx={base:new T.Texture,nrm:new T.Texture,orm:new T.Texture};
  for(const cls of ['Fighters and attack','Ground','Naval']){
    const m=paintMaterial({cls},tx);
    assert.equal(m.map,tx.base);assert.equal(m.normalMap,tx.nrm);
    assert.equal(m.metalnessMap,tx.orm);assert.equal(m.roughnessMap,tx.orm);
    assert(m.isMeshPhysicalMaterial);assert(m.clearcoat<.2);m.dispose();
  }
  Object.values(tx).forEach(t=>t.dispose());
});
check('changing quality from the cockpit preserves exterior glass settings',()=>{
  const m=new T.MeshPhysicalMaterial({specularIntensity:1,clearcoat:.45});
  m.userData.hoaGlass={tint:'#3f2c16',opacity:.42,clear:'#dfc49d'};
  setGlassQuality(m,0);m.userData.n=[1,1,.45];m.specularIntensity=.1;m.clearcoat=.027;
  setGlassQuality(m,2,true);assert.equal(m.transmission,0);assert.equal(m.opacity,.42*.45);
  assert.deepEqual(m.userData.n,[1,.42,.45]);
  setGlassQuality(m,0,true);assert.equal(m.transmission,.78);
  setGlassQuality(m,0,false);assert.equal(m.specularIntensity,1);assert.equal(m.clearcoat,.45);assert.equal(m.opacity,1);
  m.dispose();
});
console.log(`${groups} rendering regression groups passed`);
