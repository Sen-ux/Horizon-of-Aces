// CPU/API texture contracts. These tests do not decode, resize, or edit images,
// and they do not claim browser colour accuracy or a WebGL visual review.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import * as T from '../js/vendor/three.min.js';
import {MODEL_TEXTURE_SIZE,isModelTexture,prepareModelTexture} from '../js/model-textures.js';
import {paintMaterial} from '../js/rendering.js';
import {surface,detail,U} from '../js/xray.js';

let groups=0;
async function check(name,run){await run();groups++;console.log('pass  '+name);}
const originalBitmap=Object.getOwnPropertyDescriptor(globalThis,'createImageBitmap');
const originalDocument=Object.getOwnPropertyDescriptor(globalThis,'document');
function install(name,value){Object.defineProperty(globalThis,name,{value,writable:true,configurable:true});}
function resetBrowser(){delete globalThis.createImageBitmap;delete globalThis.document;}
function texture(width,height=width){return new T.Texture(Object.freeze({width,height}));}
function bitmap(width=MODEL_TEXTURE_SIZE,height=width){return{width,height,closed:0,close(){this.closed++;}};}
function canvasFallback({available=true}={}){
  const calls=[],context={drawImage(...args){calls.push(args);}},canvas={width:0,height:0,getContext(kind,options){assert.equal(kind,'2d');assert.equal(options.alpha,false);return available?context:null;}};
  install('document',{createElement(tag){assert.equal(tag,'canvas');return canvas;}});
  return{calls,context,canvas};
}
function assertWorking(t,srgb){
  assert.deepEqual([t.image.width,t.image.height],[2048,2048]);
  assert.equal(t.colorSpace,srgb?T.SRGBColorSpace:T.NoColorSpace);
  assert.equal(t.flipY,false);assert.equal(t.generateMipmaps,true);
  assert.equal(t.minFilter,T.LinearMipmapLinearFilter);assert.equal(t.magFilter,T.LinearFilter);
  assert(t.version>0,'The prepared source must be uploaded on the next use');
}

try{
  await check('the model policy covers base maps, masks and variant liveries only',()=>{
    assert.equal(MODEL_TEXTURE_SIZE,2048);
    for(const path of ['assets/models/ca-29/base.webp','assets/models/ca-29/nrm.webp','assets/models/ssn/orm.webp','assets/models/ca-43/base-voss.webp?v=2','assets/models/crew/base.webp#cache'])assert(isModelTexture(path),path);
    for(const path of ['assets/equipment/ca-29.webp','assets/ui/surface.webp','assets/models/ca-29/model.bin.gz','assets/models/base.webp'])assert(!isModelTexture(path),path);
  });

  await check('existing 2K colour and data maps retain their source and UV transforms',async()=>{
    resetBrowser();install('createImageBitmap',()=>{throw Error('A 2K source must not be copied');});
    for(const srgb of [true,false]){
      const t=texture(2048),source=t.image;
      t.offset.set(.13,.21);t.repeat.set(.8,.9);t.rotation=.12;t.center.set(.4,.6);t.wrapS=T.RepeatWrapping;
      const result=await prepareModelTexture(t,{srgb,anisotropy:32});
      assert.equal(result,t);assert.equal(t.image,source);assertWorking(t,srgb);
      assert.deepEqual(t.offset.toArray(),[.13,.21]);assert.deepEqual(t.repeat.toArray(),[.8,.9]);
      assert.equal(t.rotation,.12);assert.deepEqual(t.center.toArray(),[.4,.6]);assert.equal(t.wrapS,T.RepeatWrapping);
      assert.equal(t.anisotropy,16);assert.deepEqual(t.userData.hoaTexture,{source:[2048,2048],working:[2048,2048],role:srgb?'colour':'data'});
      t.dispose();
    }
  });

  await check('1K, 3K and 4K sources request 2K without flipping or converting data',async()=>{
    resetBrowser();
    for(const size of [1024,3072,4096])for(const srgb of [false,true]){
      const t=texture(size),source=t.image,b=bitmap();let calls=0;
      install('createImageBitmap',async(image,options)=>{
        calls++;assert.equal(image,source);
        assert.deepEqual(options,{resizeWidth:2048,resizeHeight:2048,resizeQuality:'high',imageOrientation:'none',premultiplyAlpha:'none',colorSpaceConversion:'none'});
        return b;
      });
      await prepareModelTexture(t,{srgb,anisotropy:4});
      assert.equal(calls,1);assert.equal(t.image,b);assert.equal(source.width,size);assert.equal(source.height,size);
      assertWorking(t,srgb);assert.equal(t.anisotropy,4);assert.deepEqual(t.userData.hoaTexture.source,[size,size]);
      assert.equal(b.closed,0,'Pixels must remain available for upload and context restoration');
      t.dispose();t.dispose();assert.equal(b.closed,1,'Shared ORM/normal slots must close the bitmap only once');
    }
  });

  await check('decoded natural dimensions override the HTML element layout size',async()=>{
    resetBrowser();const t=new T.Texture(Object.freeze({naturalWidth:2048,naturalHeight:2048,width:100,height:100})),source=t.image;
    install('createImageBitmap',()=>{throw Error('Layout dimensions must not trigger a resize');});
    await prepareModelTexture(t,{anisotropy:0});assert.equal(t.image,source);assert.equal(t.anisotropy,1);
    assert.deepEqual(t.userData.hoaTexture.source,[2048,2048]);t.dispose();
  });

  await check('missing bitmap support uses a correctly sized canvas fallback',async()=>{
    resetBrowser();const f=canvasFallback(),t=texture(4096),source=t.image;
    await prepareModelTexture(t,{srgb:false});assert.equal(t.image,f.canvas);assertWorking(t,false);
    assert.deepEqual(f.calls,[[source,0,0,2048,2048]]);assert.equal(f.context.imageSmoothingEnabled,true);assert.equal(f.context.imageSmoothingQuality,'high');
    t.dispose();
  });

  await check('unsupported bitmap options and ignored resize options fall back safely',async()=>{
    for(const reason of ['reject','wrong size']){
      resetBrowser();const f=canvasFallback(),t=texture(1024),source=t.image,b=bitmap(1024);
      install('createImageBitmap',async()=>{if(reason==='reject')throw new TypeError('Unsupported resize');return b;});
      await prepareModelTexture(t,{srgb:true});assertWorking(t,true);assert.equal(t.image,f.canvas);
      assert.deepEqual(f.calls,[[source,0,0,2048,2048]]);assert.equal(b.closed,reason==='wrong size'?1:0);
      t.dispose();
    }
  });

  await check('missing decoded pixels and unavailable fallback reject explicitly',async()=>{
    resetBrowser();
    for(const source of [null,{}, {width:0,height:2048},{width:2048,height:0}]){
      const t=new T.Texture(source);await assert.rejects(prepareModelTexture(t),/no decoded pixels/);t.dispose();
    }
    const t=texture(4096),source=t.image;canvasFallback({available:false});
    await assert.rejects(prepareModelTexture(t),/could not prepare/);assert.equal(t.image,source);t.dispose();
  });

  await check('paint keeps original map identities and gives coat the same panel relief',()=>{
    const tx={base:new T.Texture,nrm:new T.Texture,orm:new T.Texture};
    for(const cls of ['Fighters and attack','Ground','Naval','Armaments']){
      const m=paintMaterial({cls},tx);
      assert.equal(m.map,tx.base);assert.equal(m.normalMap,tx.nrm);assert.equal(m.clearcoatNormalMap,tx.nrm);
      assert.equal(m.roughnessMap,tx.orm);assert.equal(m.metalnessMap,tx.orm);assert.equal(m.aoMap,tx.orm);
      assert.equal(m.roughness,1);assert.equal(m.metalness,1);assert(m.isMeshPhysicalMaterial);
      assert(m.clearcoat>0&&m.clearcoat<.2);assert(m.clearcoatNormalScale.x>0&&m.clearcoatNormalScale.x<m.normalScale.x);
      m.dispose();
    }
    Object.values(tx).forEach(t=>t.dispose());
  });

  await check('detail remains disabled until supplied and replacement disposes the old tile',()=>{
    assert.equal(U.detailReady.value,0);assert.equal(U.det.value,null);
    const a=new T.Texture,b=new T.Texture;let disposed=0;a.addEventListener('dispose',()=>disposed++);
    detail(a);assert.equal(U.det.value,a);assert.equal(U.detailReady.value,1);assert.equal(a.colorSpace,T.NoColorSpace);
    assert.equal(a.wrapS,T.RepeatWrapping);assert.equal(a.wrapT,T.RepeatWrapping);assert.equal(a.minFilter,T.LinearMipmapLinearFilter);
    detail(a);assert.equal(disposed,0);detail(b);assert.equal(disposed,1);assert.equal(U.det.value,b);b.dispose();
  });

  await check('the surface hook preserves shared X-ray uniforms and base shader stages',()=>{
    const m=surface(new T.MeshPhysicalMaterial),vertex=['common','begin_vertex'],fragment=['common','map_fragment','roughnessmap_fragment','normal_fragment_maps','lights_physical_fragment'];
    const shader={uniforms:{existing:{value:7}},vertexShader:vertex.map(k=>`#include <${k}>`).join('\n'),fragmentShader:fragment.map(k=>`#include <${k}>`).join('\n')};
    m.onBeforeCompile(shader);
    for(const k of vertex)assert(shader.vertexShader.includes(`#include <${k}>`));
    for(const k of fragment)assert(shader.fragmentShader.includes(`#include <${k}>`));
    assert.equal(shader.uniforms.xs,U.xs);assert.equal(shader.uniforms.xi,U.xi);assert.equal(shader.uniforms.det,U.det);assert.equal(shader.uniforms.existing.value,7);
    assert(shader.fragmentShader.includes('dFdx(')&&shader.fragmentShader.includes('dFdy('),'Relief must use the actual rendered surface derivatives');
    m.dispose();
  });

  await check('actual quantized mesh scales stay restored through rotated nonuniform refits and instances',()=>{
    // Evaluate the scalar expressions from the actual injected vertex shader.
    // This is a matrix-invariance check, not an emulation of rasterization.
    const m=surface(new T.MeshPhysicalMaterial),shader={uniforms:{},vertexShader:'#include <common>\n#include <begin_vertex>',fragmentShader:''};m.onBeforeCompile(shader);
    const modelExpression=shader.vertexShader.match(/float metric=([^;]+);/)?.[1],instanceExpression=shader.vertexShader.match(/metric\*=([^;]+);/)?.[1];
    assert(modelExpression&&instanceExpression,'Both mesh and instance quantization scales must be accounted for');
    const expression=src=>new Function('modelMatrix','instanceMatrix','pow','max','abs','determinant','mat3',`return ${src};`);
    const meshMetric=expression(modelExpression),instanceMetric=expression(instanceExpression);
    const evaluate=(fn,modelMatrix,instanceMatrix)=>fn(modelMatrix,instanceMatrix,Math.pow,Math.max,Math.abs,x=>x.determinant(),x=>x);
    const records=readFileSync(new URL('../data/equipment.js',import.meta.url),'utf8').split('\n').filter(l=>l.startsWith('{"id":')).map(l=>JSON.parse(l.replace(/,$/,'')));
    const header=id=>{const b=gunzipSync(readFileSync(new URL(`../assets/models/${id}/model.bin.gz`,import.meta.url)));return JSON.parse(b.subarray(20,20+b.readUInt32LE(12)).toString());};
    const near=(actual,expected)=>assert(Math.abs(actual-expected)<Math.max(1,Math.abs(expected))*1e-9,`${actual} differs from expected stable scale ${expected}`);
    for(const [id,name,instanced]of [['ca-29','body_paint',false],['ca-29','flap_L_paint',false],['sb-52','body_paint',false],['sb-52','flap2_L_paint',false],['mbt-27','body_paint',false],['mbt-27','link_L_paint',true]]){
      const node=header(id).nodes.find(n=>n.name===name);assert(node,`${id}/${name}`);
      const fit=records.find(e=>e.id===id).model.fit?.s||[1,1,1],scale=node.scale||[1,1,1];
      assert(scale.every(s=>s>0));
      const root=new T.Matrix4().makeTranslation(11,-4,6).multiply(new T.Matrix4().makeScale(...fit));
      const quantization=new T.Matrix4().makeScale(...scale),expected=Math.cbrt(Math.abs(fit.reduce((a,b)=>a*b,1)*scale.reduce((a,b)=>a*b,1)));
      for(const angle of [0,.31,Math.PI/2,Math.PI,4.8]){
        const rotation=new T.Matrix4().makeRotationX(angle).multiply(new T.Matrix4().makeRotationY(angle*.7));
        const moving=new T.Matrix4().makeTranslation(angle,3-angle,-angle*.5).multiply(rotation).multiply(quantization);
        const modelMatrix=instanced?root:root.clone().multiply(moving),instanceMatrix=instanced?moving:new T.Matrix4;
        const metric=evaluate(meshMetric,modelMatrix,instanceMatrix)*(instanced?evaluate(instanceMetric,modelMatrix,instanceMatrix):1);
        near(metric,expected);
      }
    }
    // A mirrored part must preserve finite, positive detail scale.
    const mirrored=new T.Matrix4().makeScale(-2,3,4);near(evaluate(meshMetric,mirrored,new T.Matrix4),Math.cbrt(24));
    m.dispose();
  });
  console.log(`${groups} texture/material contract groups passed; no pixel or GPU visual claims`);
}finally{
  if(originalBitmap)Object.defineProperty(globalThis,'createImageBitmap',originalBitmap);else delete globalThis.createImageBitmap;
  if(originalDocument)Object.defineProperty(globalThis,'document',originalDocument);else delete globalThis.document;
}
