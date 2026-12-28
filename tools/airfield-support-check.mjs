/* Parked access equipment must survive canopy animation and lighting changes. */
import assert from 'node:assert/strict';
import * as T from '../js/vendor/three.min.js';
import {createAtmosphere} from '../js/atmosphere.js';
const scene=new T.Scene,model=new T.Group,paint=new T.MeshStandardMaterial;
const body=new T.Mesh(new T.BoxGeometry(2,2,12),paint);body.position.y=1.2;model.add(body);
const hinge=new T.Group;hinge.name='canopy';hinge.position.set(0,2,3);const glass=new T.Mesh(new T.BoxGeometry(1.5,.7,2.2),paint);glass.position.z=-.4;hinge.add(glass);model.add(hinge);scene.add(model);
const node={o:hinge,grp:'canopy',label:'Cockpit canopy',kind:'hinge',v:0,t:0},item={id:'ca-29',cls:'Fighter',role:'Fighter',model:{env:'base'}},base={g:new T.Group,meta:{b:[-80,80,-80,80]},B:{sun:[-5,7,6]},lamps:[]};
const api=createAtmosphere({scene});api.setEnvironment({name:'fort-halden',base});api.setVehicle({model,item,nodes:[node]});api.update();
let stairs=api.nearEquipment.getObjectByName('rolling-cockpit-access-steps');assert(stairs);assert(api.nearEquipment.visible);const placement=stairs.position.clone(),height=stairs.userData.platformHeight;
for(const opening of [true,false]){node.t=opening?1:0;for(let i=0;i<=30;i++){node.v=opening?i/30:1-i/30;hinge.rotation.x=node.v*.95;model.updateMatrixWorld(true);api.update({dt:1/60});assert(api.nearEquipment.visible,'Canopy motion retains access steps');assert.equal(api.nearEquipment.getObjectByName(stairs.name),stairs,'Canopy motion retains the same mesh');assert(stairs.position.equals(placement));}}
node.v=node.t=1;hinge.rotation.x=.95;api.setEnvironment({name:'crows-rest-dusk',base});api.update();stairs=api.nearEquipment.getObjectByName(stairs.name);assert.equal(stairs.userData.platformHeight,height,'Environment changes keep the parked cockpit height');assert.equal(stairs.position.z,placement.z,'Steps stay at the original cockpit access point');
api.update({enginesRunning:true});assert.equal(api.nearEquipment.visible,false);api.update({enginesRunning:false});assert.equal(api.nearEquipment.visible,true);api.setSupportVisible(false);assert.equal(api.support.visible,false);api.setSupportVisible(true);api.dispose();body.geometry.dispose();glass.geometry.dispose();paint.dispose();
console.log('PASS: access steps remain visible and fixed throughout canopy opening/closing, retain their parked height after lighting changes, and preserve support visibility controls.');
