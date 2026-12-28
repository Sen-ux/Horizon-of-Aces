/* Deterministic automatic-wind and damped-response checks, without a renderer.
   Set HOA_WIND_GPU_FIXTURE to write the actual GLSL plus CPU reference samples
   for an independent native-driver parity probe. That probe is not browser QA. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createWindField, createWindUniforms, copyWindUniforms, stepWindSpring, WIND_FIELD_GLSL} from '../js/wind-field.js';

const near = (a, b, tolerance = 1e-9) => assert(Math.abs(a - b) <= tolerance, `${a} differs from ${b} by more than ${tolerance}`);
const vectorNear = (a, b, tolerance = 1e-9) => {near(a.x, b.x, tolerance); near(a.y, b.y, tolerance);};
const finite = value => assert((value?.toArray?.() || [value]).every(Number.isFinite), 'Wind remains finite');
const snapshot = wind => Object.fromEntries(Object.entries(wind.uniforms).map(([key, {value}]) => [key, value?.toArray?.() || value]));
function simulate(wind, seconds, timestep) {
  for (let i = 0; i < Math.round(seconds / timestep); i++) wind.update({dt: timestep});
}

const first = createWindField({name: 'fort-halden'}), second = createWindField({name: 'fort-halden'});
const refs = new Map(Object.entries(first.uniforms).map(([key, uniform]) => [key, [uniform, uniform.value]]));
const original = first.sampleAt(-80, 24, .45).clone();
simulate(first, 12, 1 / 60); simulate(second, 12, 1 / 60);
assert.deepEqual(snapshot(first), snapshot(second), 'A location and timestep sequence give reproducible wind');
assert(first.sampleAt(-80, 24, .45).distanceTo(original) > .05, 'Wind evolves automatically without a user control');
for (const [key, [uniform, value]] of refs) {
  assert.equal(first.uniforms[key], uniform, 'Compiled shader uniform references are stable');
  if (value?.isVector2) assert.equal(uniform.value, value, 'Vector objects are updated in place');
}
for (const point of [[0, 0, .4], [-120, 65, 1.7], [850, -330, 18], [-900, 240, 50]]) {
  const a = first.sampleAt(...point), b = second.sampleAt(...point);
  finite(a); vectorNear(a, b); assert(a.length() < 20);
  vectorNear(a, first.responseAt(...point, 0, .75), 1e-12);
}
assert(first.sampleAt(0, 0, 1).distanceTo(first.sampleAt(28, 19, 1)) > .05, 'World-space gusts vary coherently with location');
assert(first.sampleAt(-50, 20, 8).length() > first.sampleAt(-50, 20, .2).length(), 'Height shear increases exposure above the ground');
vectorNear(first.vector.value.clone().multiplyScalar(1 / .065), first.velocity.value);
near(first.speed, first.velocity.value.length()); near(first.direction.value.length(), 1);

const foliage = first.responseAt(-80, 24, .45, 11, .76);
const canopy = first.responseAt(-80, 24, .45, 1.65, .82);
assert(foliage.distanceTo(canopy) > .01, 'Different stiffness and damping produce distinct responses to the same gust');
const responseGap = foliage.distanceTo(canopy);
const fine = createWindField({name: 'fort-halden'}); simulate(fine, 12, 1 / 120);
vectorNear(first.velocity.value, fine.velocity.value, .01);
vectorNear(first.uniforms.hoaWindTravel.value, fine.uniforms.hoaWindTravel.value, .04);
vectorNear(first.sampleAt(12, -8, 2), fine.sampleAt(12, -8, 2), .02);

for (const options of [{calm: true}, {active: false}]) {
  const before = snapshot(first), sampled = first.sampleAt(44, 50, 2).clone();
  for (let i = 0; i < 30; i++) first.update({dt: .05, ...options});
  assert.deepEqual(snapshot(first), before, 'Reduced motion and inactive scenes hold the exact existing pose');
  vectorNear(first.sampleAt(44, 50, 2), sampled); assert.equal(first.enabled, false);
}
first.update({dt: 1 / 60}); assert.equal(first.enabled, true);
const beforeInvalid = snapshot(first);
for (const dt of [0, -1, NaN, Infinity]) first.update({dt});
assert.deepEqual(snapshot(first), beforeInvalid, 'Invalid and non-positive timesteps cannot advance the simulation');
const beforeStall = first.time.value; first.update({dt: 60}); near(first.time.value - beforeStall, .1);
assert(first.stats.clampedFrames > 0, 'A resumed hidden tab cannot create a giant simulation step');

const copied = createWindUniforms(), copiedRefs = new Map(Object.entries(copied));
copyWindUniforms(copied, first); assert.deepEqual(Object.fromEntries(Object.entries(copied).map(([k, {value}]) => [k, value?.toArray?.() || value])), snapshot(first));
first.update({dt: 1 / 60}); copyWindUniforms(copied, first);
for (const [key, ref] of copiedRefs) assert.equal(copied[key], ref);
first.setEnvironment({name: 'shiosaki', direction: [0, 1]});
near(first.time.value, 0); near(first.velocity.value.x, 0); assert(first.velocity.value.y > 5);
assert.equal(first.environment, 'shiosaki');
for (const [key, [ref]] of refs) assert.equal(first.uniforms[key], ref, 'Changing a base retains material bindings');
for (let i = 0; i < 600; i++) {
  first.update({dt: .1}); finite(first.velocity.value); finite(first.uniforms.hoaWindTravel.value);
  assert(first.speed > 1 && first.speed < 15); finite(first.responseAt(i * .7, -i * .3, .45, 11, .76));
}

function spring(seconds, dt, options, target = .4) {
  const state = {value: 0, velocity: 0};
  for (let i = 0; i < Math.round(seconds / dt); i++) stepWindSpring(state, target, dt, options);
  return state;
}
const options = {mass: 1, stiffness: 12, damping: 6, limit: .8};
const spring60 = spring(5, 1 / 60, options), spring240 = spring(5, 1 / 240, options);
near(spring60.value, .4, .001); near(spring60.value, spring240.value, .001); near(spring60.velocity, spring240.velocity, .001);
const light = spring(.35, 1 / 60, {...options, mass: .35, damping: 2.8});
const heavy = spring(.35, 1 / 60, {...options, mass: 2.8, damping: 8});
assert(light.value > heavy.value * 1.5, 'A light attachment responds faster than a heavy one under the same load');
const bounded = {value: 0, velocity: 0};
for (let i = 0; i < 2000; i++) {
  stepWindSpring(bounded, i % 120 < 60 ? 100 : -100, i % 2 ? 1 / 15 : 1 / 120, {...options, limit: .6});
  assert(Number.isFinite(bounded.value) && Number.isFinite(bounded.velocity)); assert(Math.abs(bounded.value) <= .6);
}
const frozenSpring = {...bounded};
for (const dt of [0, -1, NaN, Infinity]) stepWindSpring(bounded, 1, dt, options);
assert.deepEqual(bounded, frozenSpring);

const scenarios = [];
for (const name of ['fort-halden', 'shiosaki']) {
  const wind = createWindField({name});
  for (const seconds of [0, 4.25, 16.5]) {
    simulate(wind, seconds, 1 / 60);
    const queries = [];
    for (const [x, z, height] of [[0, 0, .2], [-80, 24, .45], [350, -170, 8], [-900, 540, 1.7]]) {
      for (const [frequency, damping] of [[0, .75], [1.65, .82], [11, .76]]) {
        queries.push({input: [x, z, height, frequency, damping], expected: wind.responseAt(x, z, height, frequency, damping).toArray()});
      }
    }
    scenarios.push({name, uniforms: snapshot(wind), queries});
  }
  wind.dispose();
}
if (process.env.HOA_WIND_GPU_FIXTURE) fs.writeFileSync(process.env.HOA_WIND_GPU_FIXTURE, JSON.stringify({glsl: WIND_FIELD_GLSL, scenarios}, null, 2));
const beforeDispose = snapshot(first); first.dispose(); first.dispose(); first.update({dt: 1});
assert.deepEqual(snapshot(first), beforeDispose); assert.equal(first.enabled, false);
second.dispose(); fine.dispose();
console.log(JSON.stringify({scope: 'Deterministic CPU wind and response dynamics; native GPU parity is a separate probe',
  cpuReferenceQueries: scenarios.reduce((n, s) => n + s.queries.length, 0),
  foliageCanopyResponseDifference: responseGap,
  tests: ['autonomous coherent world-space gusts', 'reproducible fields and stable uniforms', 'distinct material responses', 'timestep refinement', 'calm/inactive pose retention', 'invalid/resume timestep safety', 'copy and environment lifetime', 'bounded mass/spring/damper response', 'idempotent disposal']}, null, 2));
