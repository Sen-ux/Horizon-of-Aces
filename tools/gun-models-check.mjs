/* Cross-check actual equipment, packed model metadata and the recording catalog.
   The six IF-31 bores are measured from loaded geometry. No audio/GPU claim. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import vm from 'node:vm';
import * as T from '../js/vendor/three.min.js';
const root=new URL('../',import.meta.url),data={};data.window=data;
vm.runInNewContext(fs.readFileSync(new URL('data/equipment.js',root),'utf8'),data);
const catalog=JSON.parse(fs.readFileSync(new URL('tools/gun-audio-catalog.json',root))),source=fs.readFileSync(new URL('js/viewer.js',root),'utf8'),ctx={TextDecoder};
vm.createContext(ctx);vm.runInContext(source.slice(source.indexOf('function unpack('),source.indexOf('\nasync function bin(')),ctx);
const opened=new Map;
function packed(id){if(opened.has(id))return opened.get(id);const bytes=zlib.gunzipSync(fs.readFileSync(new URL(`assets/models/${id}/model.bin.gz`,root))),doc=JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12)));const result={bytes,doc};opened.set(id,result);return result;}
let aircraft=0,records=0;
for(const e of data.HOA.equipment){const key=catalog.equipment[e.id];if(!key)continue;const profile=catalog.profiles[key],id=e.model.use||e.id,{doc}=packed(id),name=['gp-27','ciws-20'].includes(id)?'barrels':'gun',gun=doc.nodes.find(n=>n.name===name);assert(gun,`${e.id} has its actual gun mount`);
 for(const k of ['calibreMm','barrels','mechanism'])assert.equal(gun.extras[k],profile[k],`${e.id}: model ${k} agrees with source catalogue`);
 if(e.gun){aircraft++;assert.equal(+e.gun.match(/([\d.]+)\s*mm/)[1],profile.calibreMm,`${e.id}: equipment calibre agrees`);assert(gun.extras.label.includes(`${profile.calibreMm} mm`));if(gun.extras.mz)assert.equal(gun.extras.mz[3],profile.calibreMm);}
 else assert(e.text.includes(`${profile.calibreMm} mm`),`${e.id}: armament copy contains its actual calibre`);
 records++;
}
assert.equal(aircraft,30);assert.equal(records,38);
const {bytes}=packed('if-31'),array=bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),{scene}=await new T.GLTFLoader().parseAsync(ctx.unpack(array),'');
const gun=scene.getObjectByName('gun');assert.equal(gun.userData.kind,'spin');assert.equal(gun.children.length,6);
for(const child of gun.children){assert.equal(child.userData.boreMm,23);const a=child.geometry.attributes.position,r=[];for(let i=0;i<a.count;i++)if(Math.abs(a.getZ(i))<1e-6)r.push(Math.hypot(a.getX(i),a.getY(i)));assert(Math.abs(Math.min(...r)*2000-23)<1e-5,'Each actual open bore is 23 mm across');}
const hull=scene.getObjectByName('gun_d');assert.equal(hull.userData.kind,'hinge');assert.equal(hull.userData.angle,108,'Original independent gun door is retained');
console.log(`PASS: ${records} recording/model/spec mappings, ${aircraft} aircraft, ${opened.size} unique packed models; six measured 23 mm IF-31 bores and original door.`);
