/* CC0 scanned surfaces, imported locally from Poly Haven. The original 2K
   colour/OpenGL normal/ARM maps stay on disk; the GPU packs only the three
   surfaces used by the current setting. See assets/vendor/polyhaven/manifest.json. */
import * as T from './vendor/three.min.js';

export const ENV_SURFACE_GLSL=`
uniform highp sampler2DArray surfaceColour,surfaceData;
uniform float surfaceReady,naturalMeters;
bool suppliedSurface(float layer,vec2 worldXZ,inout vec4 A,inout vec4 B){
 if(surfaceReady<.5)return false;
 float slot=layer==9.?0.:layer==10.?1.:(layer==11.||layer==13.)?2.:-1.;
 if(slot<0.)return false;
 float meters=slot==2.?naturalMeters:2.;vec2 uv=worldXZ/meters;
 vec2 dx=dFdx(uv),dy=dFdy(uv);
 A=textureGrad(surfaceColour,vec3(uv,slot),dx,dy);
 vec4 data=textureGrad(surfaceData,vec3(uv,slot),dx,dy);
 B=vec4(data.b,data.g,data.r,data.a);return true;
}`;

const RESOLUTION=[2048,1024,512,512];
const maps=['base','normal','arm'];
/* Keep the established illustrated base palette while using scanned detail. */
const COLOUR_GAIN={asphalt_track:[2.20,2.66,2.90],hangar_concrete_floor:[2.39,2.60,2.79],sparse_grass:[.84,1.36,1.90],rocky_terrain_02:[1,1,1]};
const URL_OF=(id,channel,resolution)=>new URL(`../assets/vendor/polyhaven/${id}/${channel}${resolution<2048?'-'+resolution:''}.webp`,import.meta.url).href;
export function createEnvironmentMaterials({renderer,baseUniforms,compact=false,onChange=()=>{}}){
 const uniforms={surfaceColour:{value:null},surfaceData:{value:null},surfaceReady:{value:0},naturalMeters:{value:2}};
 Object.assign(baseUniforms,uniforms);
 let epoch=0,disposed=false,current=null,targets=[],key='',pendingKey='',pending=null;
 const stats={sourceResolution:2048,resolution:0,layers:0,nominalGpuBytes:0,ready:false,sources:[],backend:'GPU texture-array packing'};
 const load=(id,channel,resolution)=>new T.TextureLoader().loadAsync(URL_OF(id,channel,resolution)).then(texture=>{
  texture.colorSpace=T.NoColorSpace;texture.flipY=true;texture.generateMipmaps=false;texture.minFilter=texture.magFilter=T.LinearFilter;
  return texture;
 });
 function release(){for(const rt of targets)rt.dispose();targets=[];key='';uniforms.surfaceColour.value=uniforms.surfaceData.value=null;uniforms.surfaceReady.value=0;Object.assign(stats,{ready:false,resolution:0,layers:0,nominalGpuBytes:0,sources:[]});}
 async function setEnvironment({name='studio',base=null,quality=0}={}){
  if(disposed)return stats;
  if(!base){epoch++;current=null;pendingKey='';pending=null;release();return stats;}
  quality=Math.max(0,Math.min(3,quality|0));
  current={name,base,quality};
  const natural=['range','highland'].includes(name)?'rocky_terrain_02':'sparse_grass';
  const ids=['asphalt_track','hangar_concrete_floor',natural],resolution=Math.min(compact?(quality===0?1024:512):2048,RESOLUTION[quality]);
  const nextKey=ids.join(':')+':'+resolution;
  if(key===nextKey){
   /* Returning to the installed set also cancels a different pending set.
      Otherwise an A -> B -> A switch could install B after A was selected. */
   if(pending&&pendingKey!==nextKey){epoch++;pendingKey='';pending=null;}
   uniforms.naturalMeters.value=natural==='rocky_terrain_02'?90:2;return stats;
  }
  if(pendingKey===nextKey&&pending)return pending;
  const request=++epoch;pendingKey=nextKey;
  const task=(async()=>{
   const results=await Promise.allSettled(ids.flatMap(id=>maps.map(channel=>load(id,channel,resolution))));
   const textures=results.filter(r=>r.status==='fulfilled').map(r=>r.value),output=[],released=new Set;
   const releaseSource=texture=>{if(!released.has(texture)){released.add(texture);texture.dispose();texture.image=null;}};
   let plane=null,material=null,previousTarget=null,previousClear=true,touched=false,changed=false;
   try{
    if(disposed||request!==epoch)return stats;
    const failed=results.find(r=>r.status==='rejected');if(failed)throw failed.reason;
    previousTarget=renderer.getRenderTarget();previousClear=renderer.autoClear;
    for(let i=0;i<2;i++){
     const rt=new T.WebGLArrayRenderTarget(resolution,resolution,3,{depthBuffer:false,generateMipmaps:false,minFilter:T.LinearMipmapLinearFilter,magFilter:T.LinearFilter});
     rt.texture.wrapS=rt.texture.wrapT=T.RepeatWrapping;rt.texture.colorSpace=T.NoColorSpace;rt.texture.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());output.push(rt);
    }
    const U={colourGain:{value:new T.Vector3(1,1,1)},colour:{value:null},normal:{value:null},arm:{value:null},dataPass:{value:0}};
    material=new T.ShaderMaterial({uniforms:U,depthTest:false,depthWrite:false,toneMapped:false,
     vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
     fragmentShader:'uniform sampler2D colour,normal,arm;uniform vec3 colourGain;uniform float dataPass;varying vec2 v;void main(){if(dataPass<.5){gl_FragColor=vec4(clamp(texture2D(colour,v).rgb*colourGain,0.,.97),1.);}else{vec3 n=texture2D(normal,v).rgb,a=texture2D(arm,v).rgb;gl_FragColor=vec4(n.rg,a.g,a.r);}}'});
    plane=new T.Mesh(new T.PlaneGeometry(2,2),material);const scene=new T.Scene,camera=new T.OrthographicCamera(-1,1,1,-1,0,1);scene.add(plane);
    touched=true;renderer.autoClear=false;
    for(let slot=0;slot<3;slot++){
     U.colourGain.value.fromArray(COLOUR_GAIN[ids[slot]]);U.colour.value=textures[slot*3];U.normal.value=textures[slot*3+1];U.arm.value=textures[slot*3+2];
     for(let pass=0;pass<2;pass++){U.dataPass.value=pass;output[pass].texture.generateMipmaps=slot===2;renderer.setRenderTarget(output[pass],slot);renderer.render(scene,camera);}
     /* Only one source triplet needs GPU storage at a time. The packed arrays
        own the pixels; release temporary uploads before the next layer. */
     for(let channel=0;channel<3;channel++)releaseSource(textures[slot*3+channel]);
    }
    for(const rt of targets)rt.dispose();targets=output;key=nextKey;
    uniforms.surfaceColour.value=targets[0].texture;uniforms.surfaceData.value=targets[1].texture;uniforms.surfaceReady.value=1;uniforms.naturalMeters.value=natural==='rocky_terrain_02'?90:2;
    Object.assign(stats,{ready:true,resolution,layers:3,nominalGpuBytes:Math.round(resolution*resolution*3*4*4/3*2),sources:ids});changed=true;
   }catch(error){for(const rt of output)rt.dispose();console.warn('Optional scanned surface set unavailable; retaining base materials.',error);}
   finally{if(touched){renderer.setRenderTarget(previousTarget);renderer.autoClear=previousClear;}plane?.geometry.dispose();material?.dispose();for(const texture of textures)releaseSource(texture);}
   /* Notify only after restoring caller state. A consumer error must not roll
      back or dispose a successfully installed pair of texture arrays. */
   if(changed&&!disposed&&request===epoch)try{onChange();}catch(error){console.warn('Scanned surface change notification failed.',error);}
   return stats;
  })();
  pending=task;
  try{return await task;}finally{if(pending===task){pending=null;pendingKey='';}}
 }
 function setQuality(quality){return current?setEnvironment({...current,quality}):Promise.resolve(stats);}
 function dispose(){if(disposed)return;disposed=true;epoch++;pending=null;pendingKey='';current=null;release();}
 return {uniforms,stats,setEnvironment,setQuality,dispose};
}
