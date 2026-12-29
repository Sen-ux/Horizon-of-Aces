/* Narrow source regression checks for the hangar visibility change. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');
const bases=read('js/bases.js'),licensed=read('js/licensed-buildings.js');
assert(bases.includes('hangar:mk(FS,{side:T.DoubleSide,transparent:false,depthWrite:true},{HANGAR_INTERIOR:1})'));
assert(bases.includes('#if defined(CUT) || defined(HANGAR_INTERIOR)'));
assert(bases.includes('hangarShell=!p.g&&!p.cut&&isHangarShell(p.id)'));
assert(bases.includes('q.userData.hangarShell?M.depHangar:M.dep'));
assert(bases.includes('depHangar:dep(0,true)'));
assert(bases.includes('solid:mk(FS,{})'));
assert(bases.includes('if(wp.y>cut.x||dot(wp.xz,cut.yz)>cut.w)discard;'));
assert(licensed.includes("if(!m.transparent&&!/floor|marking/i.test(m.name||'')){m.side=T.DoubleSide;m.shadowSide=T.DoubleSide;}"));
console.log('PASS: opaque two-sided hangar shells, depth/shadow path, normal correction, and preservation of cutaways and transparent materials.');
