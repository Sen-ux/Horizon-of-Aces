/* Emit full GLES 3 shader stages from the actual imported foliage materials.
   Usage: node tools/field-foliage-shaders.mjs /path/to/scratch-output
   The stages can be compiled with a GLES 3 / WebGL 2 shader compiler. */
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import * as T from '../js/vendor/three.min.js';
import {createLandscapeAssets} from '../js/landscape-assets.js';
const out=path.resolve(process.argv[2]||'/tmp/hoa-field-foliage-shaders'),repo=new URL('../',import.meta.url);fs.mkdirSync(out,{recursive:true});
const bundled=fs.readFileSync(new URL('js/vendor/three.min.js',repo),'utf8'),chunkName=bundled.match(/([\w$]+)=\{alphahash_fragment:/)?.[1];assert(chunkName,'Bundled Three shader chunks not found');
const audit=path.join(out,'three-shader-chunks.mjs');fs.writeFileSync(audit,bundled+'\nexport {'+chunkName+' as ShaderChunk};\n');const {ShaderChunk:C}=await import(pathToFileURL(audit));
const expand=s=>s.replace(/#include <(\w+)>/g,(_,key)=>{assert(key in C,'Missing bundled chunk '+key);return expand(C[key]);});
const header={vert:'#version 300 es\nprecision highp float;precision highp int;\n#define attribute in\n#define varying out\n#define texture2D texture\n#define textureCube texture\n',frag:'#version 300 es\nprecision highp float;precision highp int;\n#define varying in\n#define texture2D texture\n#define textureCube texture\nlayout(location=0) out vec4 pc_fragColor;\n#define gl_FragColor pc_fragColor\n'};
const common='uniform mat4 modelMatrix,modelViewMatrix,projectionMatrix,viewMatrix;uniform mat3 normalMatrix;uniform vec3 cameraPosition;uniform bool isOrthographic;\n',attrs='in vec3 position,normal,color;in vec4 tangent;in vec2 uv,uv1,uv2,uv3;in mat4 instanceMatrix;in vec3 instanceColor;\n';
const lightDefs=['NUM_DIR_LIGHTS 1','NUM_SUN_LIGHTS 0','NUM_LIGHT_PROBE_GRIDS 0','NUM_POINT_LIGHTS 0','NUM_SPOT_LIGHTS 0','NUM_HEMI_LIGHTS 1','NUM_RECT_AREA_LIGHTS 0','NUM_LIGHT_PROBES 0','NUM_CLIPPING_PLANES 0','UNION_CLIPPING_PLANES 0','NUM_SPOT_LIGHT_COORDS 0','NUM_SPOT_LIGHT_MAPS 0','NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS 0','NUM_DIR_LIGHT_SHADOWS 0','NUM_POINT_LIGHT_SHADOWS 0','NUM_SPOT_LIGHT_SHADOWS 0'];
function emit(mesh,label,depth=false){
 const material=depth?mesh.customDepthMaterial:mesh.material;
 const shader={uniforms:{},vertexShader:C[depth?'depth_vert':'meshphysical_vert'],fragmentShader:C[depth?'depth_frag':'meshphysical_frag']};material.onBeforeCompile(shader);
 assert(shader.vertexShader.includes('transformed=hoaBendAsset(transformed)'));
 const defines=['USE_INSTANCING','USE_MAP','MAP_UV uv','USE_ALPHATEST',...lightDefs];
 if(material.side===T.DoubleSide)defines.push('DOUBLE_SIDED');
 if(depth)defines.push('DEPTH_PACKING 3201');else{
  defines.push('STANDARD');if(material.isMeshPhysicalMaterial)defines.push('PHYSICAL','USE_SPECULAR');
  if(material.normalMap)defines.push('USE_NORMALMAP','USE_NORMALMAP_TANGENTSPACE','NORMALMAP_UV uv');
  if(material.roughnessMap)defines.push('USE_ROUGHNESSMAP','ROUGHNESSMAP_UV uv');
  if(material.metalnessMap)defines.push('USE_METALNESSMAP','METALNESSMAP_UV uv');
  if(mesh.geometry.attributes.tangent)defines.push('USE_TANGENT');
 }
 for(const [key,value]of Object.entries(material.defines||{}))if(!defines.includes(key))defines.push(key+' '+value);
 const prefix=defines.map(d=>'#define '+d+'\n').join('');
 for(const stage of ['vert','frag'])fs.writeFileSync(path.join(out,label+(depth?'-depth':'-colour')+'.'+stage),header[stage]+prefix+common+(stage==='vert'?attrs:'vec4 linearToOutputTexel(vec4 value){return value;}\n')+expand(shader[stage==='vert'?'vertexShader':'fragmentShader']));
}
globalThis.self=globalThis;globalThis.document={baseURI:'https://hoa.test/'};globalThis.createImageBitmap=async()=>({width:1024,height:1024,close(){}});globalThis.ProgressEvent=class{constructor(type,init){this.type=type;Object.assign(this,init);}};
const loadGLTF=async url=>{const b=fs.readFileSync(new URL('.'+new URL(url).pathname,repo));return new T.GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'');};
const scene=new T.Scene,groundGeometry=new T.PlaneGeometry(1400,1400).rotateX(-Math.PI/2),groundMaterial=new T.MeshBasicMaterial;
groundGeometry.setAttribute('tin',new T.BufferAttribute(new Uint8Array(groundGeometry.attributes.position.count*4).map((_,i)=>i%4===3?11:100),4,true));
const floor=new T.Mesh(groundGeometry,groundMaterial),base={g:new T.Group,floors:[floor],solids:[],B:{}};base.g.add(floor);scene.add(base.g);
const living={getTreePlacements:()=>[{x:140,z:0,k:1,height:9,canopyRadius:8}],getColliders:()=>[],setTreeReplacement(){}};
const terrain={surfaceAt:()=>({height:0,layer:11})};
const landscape=createLandscapeAssets({scene,loadGLTF,loadTexture:async()=>new T.Texture({width:1024,height:1024})});
let count=0;const seen=new Set;
for(const name of ['severograd','fort-halden']){
 landscape.setEnvironment({name,base,terrain,living});await landscape.loadAssets();await Promise.resolve();assert.deepEqual(landscape.stats.errors,[]);
 landscape.group.traverse(o=>{if(!o.isMesh||!o.userData.authoredPart?.match(/^(winter-|bush-)/))return;const label=o.userData.authoredPart;if(seen.has(label))return;seen.add(label);emit(o,label);emit(o,label,true);count+=4;});
}
assert.equal(count,16,'Compile both winter and both bush materials in colour/depth');landscape.dispose();groundGeometry.dispose();groundMaterial.dispose();console.log(JSON.stringify({output:out,shaderStages:count,materials:[...seen]},null,2));
