/* Actual page helper and part dialog with the real sound catalogue.
   Canvas/audio calls are explicit fixtures; assertions cover routing and copy. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {pathToFileURL} from 'node:url';
const path=process.env.HOA_JSDOM_MODULE||'jsdom', {JSDOM}=await import(path.startsWith('/')?pathToFileURL(path).href:path);
const root=new URL('../',import.meta.url),dom=new JSDOM('<div id="host"></div><dialog id="part"></dialog>'),d=dom.window.document;
const canvas={fillRect(){},beginPath(){},lineTo(){},moveTo(){},closePath(){},fill(){},save(){},clip(){},stroke(){},restore(){},arc(){},createLinearGradient(){return{addColorStop(){}}},createRadialGradient(){return{addColorStop(){}}}};
dom.window.HTMLCanvasElement.prototype.getContext=()=>canvas;dom.window.HTMLDialogElement.prototype.showModal=function(){this.open=true};dom.window.HTMLDialogElement.prototype.close=function(){this.open=false;this.onclose?.()};
const catalog=JSON.parse(fs.readFileSync(new URL('tools/gun-audio-catalog.json',root))),calls=[],ctx={document:d,console,Math,performance:{now:()=>0},requestAnimationFrame:()=>1,cancelAnimationFrame(){},calm:()=>true,$:(s,r=d)=>r.querySelector(s),esc:s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;'),label:e=>[e.code,e.name].filter(Boolean).join(' ')};ctx.window=ctx;
ctx.Fx={vol:.5,profile(id){const family=catalog.equipment[id],p=catalog.profiles[family];return p?{...p,family,available:!!p.source,sourceUrl:p.source?catalog.sources[p.source].url:null}:null},effect:e=>calls.push(e.id),volume(){},stop:()=>calls.push('stop')};
vm.createContext(ctx);vm.runInContext(fs.readFileSync(new URL('data/equipment.js',root),'utf8'),ctx);ctx.E=Object.fromEntries(ctx.HOA.equipment.map(e=>[e.id,e]));
const source=fs.readFileSync(new URL('js/pages.js',root),'utf8'),panel=source.slice(source.indexOf('function effectPanel('),source.indexOf('routes.equip=')),effects=source.slice(source.indexOf('function FX('),source.indexOf('/* ---------- Lattice */'));
vm.runInContext(panel+'\n'+effects,ctx);
for(const id of ['gp-27','acg-30','tc-120','mg-12','art-155','ciws-20']){const html=ctx.effectPanel(ctx.E[id]);assert(html.includes('Preview recorded gunfire'),id+' exposes the recording');assert(html.includes('Recording source'));assert(!html.includes('is not a recording'));assert(!html.includes(' disabled'));}
let html=ctx.effectPanel(ctx.E['ac-35']);assert(html.includes('Recording unavailable'));assert(html.includes('Preview visual effect'));assert(html.includes(' disabled'));
ctx.partCard('Nose gun, 20 mm','sf-25');d.querySelector('[data-fxgo]').click();assert.equal(calls.at(-1),'sf-25','Part preview preserves the equipment ID instead of prefixing part-');d.querySelector('#part').close();
ctx.partCard('Nose gun, 30 mm','ca-43');const count=calls.length;d.querySelector('[data-fxgo]').click();assert.equal(calls.length,count,'Unavailable gun does not call an unrelated audio effect');assert(d.querySelector('[data-fxv]').disabled);d.querySelector('#part').close();
ctx.partCard('Weapon bay','sf-25');const other=calls.length;d.querySelector('[data-fxgo]').click();assert.equal(calls.length,other,'An unrelated sealed aircraft part does not play its aircraft gun');assert(d.querySelector('#part').textContent.includes('No audio preview'));d.querySelector('#part').close();
ctx.partCard('Sealed jammer','ew-14');d.querySelector('[data-fxgo]').click();assert.equal(calls.at(-1),'ew-14','Non-gun part retains its actual effect identity');d.querySelector('#part').close();dom.window.close();
console.log('PASS: recorded and unavailable weapon labels, disabled unavailable audio, exact part IDs, unrelated-part silence, EW routing and dialog cleanup.');
