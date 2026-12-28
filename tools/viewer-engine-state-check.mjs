/* Exercise the actual viewer sound controller with delayed engine loads. The
   engine's fetch/decode graph is covered separately by engine-audio-check. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const viewer=fs.readFileSync(new URL('../js/viewer.js',import.meta.url),'utf8'),from=viewer.indexOf('let soundRequest=0;'),to=viewer.indexOf('\nlet ar=0;',from);
assert(from>=0&&to>from,'Viewer sound-controller boundary is present');
const controller=viewer.slice(from,to);
function setup(){
 const requests=[],ui=[],wakes=[];let stops=0;
 const E={cur:null,pending:null,spec:()=>({}),start(id,options){const request={id,options};requests.push(request);E.cur=null;E.pending={id,own:options.own};return new Promise((resolve,reject)=>{request.resolve=ok=>{if(request===requests.at(-1)&&E.pending?.id===id){E.pending=null;if(ok)E.cur={id,own:options.own};}resolve(ok);};request.reject=()=>{if(request===requests.at(-1))E.pending=null;reject(Error('Audio unavailable'));};});},stop(){stops++;E.cur=null;E.pending=null;}};
 const state={window:{Eng:E},item:{id:'ca-43'},token:10,alive:true,nodes:[{kind:'engine',t:1}],gear:null,gOn:false,ui(){ui.push(state.item.id);},wake(){wakes.push(state.item.id);}};
 vm.createContext(state);vm.runInContext(controller,state);return {state,E,requests,ui,wakes,get stops(){return stops;}};
}
const flush=()=>new Promise(resolve=>queueMicrotask(resolve));

// Changing working parts during a slow fetch must not keep restarting it.
const same=setup();same.state.sound();same.state.sound();same.state.nodes.push({kind:'engine',t:1});same.state.sound();assert.equal(same.requests.length,1,'One pending start per aircraft');
same.requests[0].resolve(true);await flush();same.state.sound();assert.equal(same.requests.length,1,'An existing hangar voice is reused');

// A cancelled request for a previous aircraft must not shut down the current
// ground vehicle or update its controls when the old promise resolves.
const changed=setup();changed.state.sound();changed.state.item={id:'mbt-27'};changed.state.token++;changed.state.nodes=[];changed.state.gOn=true;changed.state.sound();
const uiBefore=changed.ui.length;changed.requests[0].resolve(false);await flush();assert.equal(changed.state.gOn,true);assert.equal(changed.ui.length,uiBefore);assert.equal(changed.wakes.length,0);
changed.requests[1].resolve(true);await flush();assert.equal(changed.state.gOn,true);assert.deepEqual(changed.wakes,['mbt-27']);

// Off -> on on the same aircraft also needs a request identity, even though
// neither the item ID nor the viewer token changes.
const retry=setup();retry.state.nodes=[];retry.state.gOn=true;retry.state.sound();retry.state.gOn=false;retry.state.sound();assert.equal(retry.stops,1);assert.equal(retry.E.pending,null);
retry.state.gOn=true;retry.state.sound();retry.requests[0].resolve(false);await flush();assert.equal(retry.state.gOn,true,'Old cancellation cannot affect the new request');retry.requests[1].resolve(true);await flush();assert.deepEqual(retry.wakes,['ca-43']);

const off=setup();off.state.sound();off.state.nodes[0].t=0;off.state.sound();assert.equal(off.stops,1,'Off during loading invalidates the engine request immediately');off.requests[0].resolve(false);await flush();assert.equal(off.wakes.length,0,'Cancelled starts do not wake an idle scene');
const audible=setup();audible.E.cur={id:'ca-43',own:'hangar'};audible.state.nodes[0].t=0;audible.state.sound();assert.equal(audible.stops,0,'Audible engines keep their normal RPM shutdown');

const closed=setup();closed.state.sound();closed.state.alive=false;closed.state.gOn=true;closed.requests[0].resolve(false);await flush();assert.equal(closed.state.gOn,true);assert.equal(closed.wakes.length,0,'Closed viewers ignore async completion');
const failure=setup();failure.state.gOn=true;failure.state.sound();failure.requests[0].reject();await flush();assert.equal(failure.state.gOn,false);assert.deepEqual(failure.wakes,['ca-43'],'An active failure updates the correct controls');
const owner=setup();owner.E.cur={id:'ca-43',own:'page'};owner.state.sound();assert.equal(owner.requests.length,1,'The hangar does not reuse a page-owned RPM controller');

console.log('PASS: pending-load deduplication, off-before-load cancellation, normal shutdown, cross-aircraft and same-aircraft stale callbacks, closed-view isolation, ownership and active-error handling.');
