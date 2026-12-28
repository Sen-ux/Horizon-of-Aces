/* Numerical checks for the illustrative coarse MAC solver; not validation of
   real aircraft loads, aerodynamic coefficients or engineering predictions. */
import assert from 'node:assert/strict';
import {AirflowSolver,makeObstacleMask,normalizeFlowDimensions} from '../js/airflow-worker.js';
const dims=[16,12,20],bounds={min:[-12,0,-15],max:[12,18,15]};
const uniform=new AirflowSolver({dims,bounds,direction:[1,0,0],speed:4,iterations:60});uniform.step(5);assert.ok(uniform.metrics.divergenceAfter<1e-6,'Uniform through-flow is divergence free');assert.ok(Math.abs(uniform.sampleWorld([0,8,0])[0]-4)<1e-5);
const solid=makeObstacleMask({dims,bounds,boxes:[{min:[-2,0,-3],max:[2,8,3]}]}),flow=new AirflowSolver({dims,bounds,solid,direction:[1,0,.18],speed:5,iterations:64});flow.project();const initial={...flow.metrics};assert.ok(initial.divergenceAfter<initial.divergenceBefore*.55,'The pressure solve reduces obstacle-induced divergence');
for(let i=0;i<25;i++)flow.step();const frame=flow.snapshot();assert.ok(frame.segments.length>0,'Resolved velocities generate three-dimensional streamlines');assert.ok(frame.metrics.maxSpeed>0&&frame.metrics.maxSpeed<30,'Velocity stays finite and bounded');for(const value of frame.velocity)assert.ok(Number.isFinite(value));for(const value of frame.pressure)assert.ok(Number.isFinite(value));
for(let z=0;z<flow.nz;z++)for(let y=0;y<flow.ny;y++)for(let x=0;x<flow.nx;x++)if(flow.blocked(x,y,z)){assert.equal(flow.u[flow.ui(x,y,z)],0);assert.equal(flow.u[flow.ui(x+1,y,z)],0);assert.equal(flow.v[flow.vi(x,y,z)],0);assert.equal(flow.v[flow.vi(x,y+1,z)],0);assert.equal(flow.w[flow.wi(x,y,z)],0);assert.equal(flow.w[flow.wi(x,y,z+1)],0);}
const detour=flow.sampleWorld([0,10,0]);assert.ok(Math.hypot(detour[1],detour[2])>.01,'The obstacle produces a nonuniform three-dimensional deflection');
flow.setWind({direction:[0,0,-1],speed:3});flow.step(3);assert.equal(flow.wind[0],0);assert.equal(flow.wind[2],-3);assert.ok(flow.dt>0&&flow.dt<=.05);assert.equal(flow.sampleWorld([100,2,0]).every(v=>v===0),true);
const calm=new AirflowSolver({dims:[8,8,8],bounds:{min:[0,0,0],max:[1.1,1.1,1.1]},speed:0,viscosity:.5});calm.step(4);assert.ok(calm.snapshot().velocity.every(Number.isFinite),'Small cells obey the explicit diffusion timestep limit');
const normalized=normalizeFlowDimensions([999,999,999]);assert.ok(normalized.reduce((a,b)=>a*b,1)<=60000);assert.throws(()=>new AirflowSolver({solid:new Uint8Array(2)}),/mask size/);
console.log(JSON.stringify({initialProjection:initial,finalMetrics:frame.metrics,grid:dims,fluidCells:frame.metrics.fluidCells,streamlineSegments:frame.segments.length/6,simulationTime:frame.time,dt:frame.dt,scope:'Illustrative solver numerical checks only; no engineering CFD certification'},null,2));
console.log('PASS: uniform flow, pressure-divergence reduction, solid no-through boundaries, 3D deflection, bounded advection, fixed timestep, wind updates and size limits.');
