/* Route/data/DOM integration check. Set HOA_JSDOM_MODULE to an installed jsdom
   module, or install jsdom locally. This does not exercise a GPU renderer. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const {JSDOM}=await import(process.env.HOA_JSDOM_MODULE||'jsdom');
const root=fileURLToPath(new URL('../',import.meta.url)),read=p=>fs.readFileSync(path.join(root,p),'utf8');
const html=read('index.html'),dom=new JSDOM(html,{url:'https://hoa.test/',runScripts:'outside-only'}),w=dom.window;
w.matchMedia=()=>({matches:false,addEventListener(){}});
for(const script of w.document.querySelectorAll('script[src]')){
 const src=script.getAttribute('src').split('?')[0];
 if(src.startsWith('data/'))w.eval(read(src));
}
/* Keep the classic-script shared lexical scope used by the real page. */
w.eval(read('js/core.js')+'\n'+read('js/base-pages.js')+'\nwindow.check={routes,parse,ref,BT,INDEX};');
const {routes,parse,ref,BT,INDEX}=w.check,main=w.document.querySelector('#main');
assert.equal(parse('#bases').page,'bases');assert.equal(Object.keys(BT).length,12);
main.innerHTML=routes.bases.html();routes.bases.init();
assert.equal(main.querySelectorAll('.base-card').length,10);
assert.equal(INDEX.filter(x=>x.h.startsWith('base-')).length,10);
const search=main.querySelector('#base-search');search.value='coastal';search.dispatchEvent(new w.Event('input'));
assert(main.querySelectorAll('.base-card').length>=2);search.value='not-a-real-airfield';search.dispatchEvent(new w.Event('input'));assert.equal(main.querySelectorAll('.base-card').length,0);assert.match(main.querySelector('#base-count').textContent,/0 bases/);
for(const [id,record] of Object.entries(BT)){
 const route=parse('#base-'+id);assert.equal(route.page,'base');assert.equal(parse('#tour-'+id).over,'tour');assert.equal(ref('base-'+id).g,'Bases');
 main.innerHTML=routes.base.html(route);
 assert(main.querySelector('a[href="#tour-'+id+'"]'));
 for(const a of main.querySelectorAll('a[href^="#"]'))assert.notEqual(parse(a.hash)?.page,'missing','Every base record links to a valid route: '+a.hash);
 for(const img of main.querySelectorAll('img'))assert(fs.existsSync(path.join(root,img.getAttribute('src'))),'Base artwork exists for '+record.name);
 assert.match(main.textContent,/coarse visual simulation/);
}
assert.equal(parse('#tour-no-such-base').page,'missing');assert.equal(parse('#base-constructor').page,'missing');
assert.equal(parse('#inspect-ca-43').over,'inspect');assert.equal(parse('#equip-ca-43').page,'equip');
const nav=[...w.document.querySelectorAll('#nav a')];assert.equal(nav.filter(a=>a.hash==='#bases').length,1);
assert.equal(new Set(nav.map(a=>a.dataset.r)).size,nav.length);
dom.window.close();
console.log('PASS: 10 base cards, 12 scene routes, search/empty results, indexed records, valid links/artwork, CFD disclosure, invalid-route handling and existing aircraft routes.');
