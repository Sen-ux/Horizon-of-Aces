/* Horizon atmosphere compositor. The scene is rendered once into a depth-backed
   HDR target. A bounded, lower-resolution ray march integrates height mist and
   sunlight shadowing, then a depth-aware resolve preserves foreground edges.
   This is a real-time single-scattering approximation, not path tracing. */
import * as T from './vendor/three.min.js';
import {MAX_HEAT_SOURCES,HEAT_DECLARATIONS} from './exhaust-effects.js?v=20261228-exhaust';

export const VOLUME_QUALITY = Object.freeze([
  {scale:.5,steps:28,distance:340,samples:2},
  {scale:.4,steps:20,distance:280,samples:2},
  {scale:.3,steps:12,distance:220,samples:0},
  {scale:.25,steps:8,distance:160,samples:0}
]);
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const VERTEX='varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
export const VOLUME_FRAGMENT=`
varying vec2 vUv;
uniform sampler2D sceneDepth,staticShadow;
#ifdef HOA_DYNAMIC_SHADOW_COMPARE
uniform highp sampler2DShadow dynamicShadow;
#else
uniform sampler2D dynamicShadow;
#endif
uniform mat4 inverseProjection,cameraWorld,staticShadowMatrix,dynamicShadowMatrix;
uniform vec3 eye,sunDirection,sunColour,hazeColour;
uniform vec2 wind;
uniform float elapsed,density,heightFalloff,maxDistance,staticReady,dynamicReady;
uniform int stepCount;
uniform vec4 lampPosition[4];
uniform vec3 lampColour[4];
float hash3(vec3 p){p=fract(p*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
float noise3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(mix(hash3(i),hash3(i+vec3(1,0,0)),f.x),mix(hash3(i+vec3(0,1,0)),hash3(i+vec3(1,1,0)),f.x),f.y),
 mix(mix(hash3(i+vec3(0,0,1)),hash3(i+vec3(1,0,1)),f.x),mix(hash3(i+vec3(0,1,1)),hash3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float lightVisibility(vec3 p){
 float s=1.;vec4 q=staticShadowMatrix*vec4(p,1.);vec3 u=q.xyz/max(q.w,.00001);
 if(staticReady>.5&&u.x>.002&&u.y>.002&&u.x<.998&&u.y<.998&&u.z>0.&&u.z<1.)s=step(u.z-.0012,texture2D(staticShadow,u.xy).r);
 q=dynamicShadowMatrix*vec4(p,1.);u=q.xyz/max(q.w,.00001);
 if(dynamicReady>.5&&u.x>.002&&u.y>.002&&u.x<.998&&u.y<.998&&u.z>0.&&u.z<1.){
  #ifdef HOA_DYNAMIC_SHADOW_COMPARE
  s*=texture(dynamicShadow,vec3(u.xy,u.z-.0015));
  #else
  s*=step(u.z-.0015,texture2D(dynamicShadow,u.xy).r);
  #endif
 }
 return s;
}
void main(){
 float depth=texture2D(sceneDepth,vUv).x;
 vec4 nearClip=inverseProjection*vec4(vUv*2.-1.,-1.,1.);
 vec4 farClip=inverseProjection*vec4(vUv*2.-1.,depth*2.-1.,1.);
 vec3 start=(cameraWorld*vec4(nearClip.xyz/nearClip.w,1.)).xyz;
 vec3 end=(cameraWorld*vec4(farClip.xyz/farClip.w,1.)).xyz;
 vec3 ray=end-start;float lengthToSurface=length(ray);ray/=max(.00001,lengthToSurface);
 float travel=min(lengthToSurface,maxDistance),ds=travel/float(stepCount);
 float jitter=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453);
 float mu=dot(ray,sunDirection),g=.58;
 float phase=(1.-g*g)/(12.56637*pow(max(.08,1.+g*g-2.*g*mu),1.5));
 vec3 scattering=vec3(0.);float transmittance=1.;
 for(int i=0;i<28;i++){
  if(i>=stepCount)break;
  vec3 p=start+ray*(float(i)+jitter)*ds;
  vec3 flow=p*.035+vec3(wind.x,0.,wind.y)*elapsed*.012;
  float densityVariation=.55+.65*noise3(flow)+.16*noise3(flow*2.17+7.);
  float rho=density*exp(-max(0.,p.y)*heightFalloff)*densityVariation;
  float a=1.-exp(-rho*ds);
  vec3 light=hazeColour*.36+sunColour*(.22+phase*5.)*lightVisibility(p);
  for(int j=0;j<4;j++){
   vec3 d=lampPosition[j].xyz-p;float r=lampPosition[j].w;
   float attenuation=pow(max(0.,1.-length(d)/max(.01,r)),2.);
   light+=lampColour[j]*attenuation*.30;
  }
  scattering+=transmittance*a*light;transmittance*=1.-a;
  if(transmittance<.015)break;
 }
 gl_FragColor=vec4(scattering,1.-transmittance);
}`;

export const COMPOSITE_FRAGMENT=`
varying vec2 vUv;
uniform sampler2D sceneColour,sceneDepth,volume;
uniform vec2 volumeTexel;
uniform mat4 inverseProjection;
uniform float volumeEnabled,nightMix;
${HEAT_DECLARATIONS}
float viewDepth(vec2 uv){float d=texture2D(sceneDepth,uv).x;vec4 q=inverseProjection*vec4(uv*2.-1.,d*2.-1.,1.);return abs(q.z/q.w);}
void main(){
 vec3 heat=heatRefraction(vUv);vec2 sampleUv=vUv;
 if(dot(heat.xy,heat.xy)>0.){
  vec2 shifted=clamp(vUv+heat.xy,sceneTexel*.5,1.-sceneTexel*.5);
  /* Never refract a surface lying in front of the hot-air volume. */
  float behind=smoothstep(heat.z+.025,heat.z+.20,viewDepth(shifted));
  sampleUv=mix(vUv,shifted,behind);
 }
 vec3 colour=texture2D(sceneColour,sampleUv).rgb;
 if(volumeEnabled>.5){
  float d=viewDepth(vUv);vec4 f=vec4(0.),nearestFog=vec4(0.);float weights=0.,nearestDelta=1.e20;
  vec2 coordinate=vUv/volumeTexel-.5,base=floor(coordinate),blend=fract(coordinate);
  for(int i=0;i<4;i++){
   vec2 corner=vec2(float(i%2),float(i/2));
   vec2 uv=clamp((base+corner+.5)*volumeTexel,volumeTexel*.5,1.-volumeTexel*.5);
   vec2 bilinear=mix(1.-blend,blend,corner);
   float delta=abs(viewDepth(uv)-d),w=bilinear.x*bilinear.y*exp(-delta/max(.5,d*.018));
   vec4 fog=texture2D(volume,uv);
   if(delta<nearestDelta){nearestDelta=delta;nearestFog=fog;}
   f+=fog*w;weights+=w;
  }
  f=weights>.00001?f/weights:nearestFog;colour=colour*(1.-f.a)+f.rgb;
 }
 /* A restrained night grade also darkens the photographed horizon. Geometry
    and lamps receive their independent physical light changes in the scene. */
 colour=mix(colour,colour*vec3(.32,.43,.64),nightMix*.65);
 gl_FragColor=vec4(colour,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;

export function createHorizonVolume({renderer,baseUniforms={},onFallback=()=>{}}){
 const bufferSize=new T.Vector2,clearColour=new T.Color,heatMatrix=new T.Matrix4,heatScale=new T.Vector3,lampWorld=new T.Vector3,lampDefaultColour=new T.Color('#ffc780');
 const colour=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:true,samples:2,minFilter:T.LinearFilter});
 colour.depthTexture=new T.DepthTexture(1,1,T.UnsignedIntType);
 colour.texture.name='Horizon HDR scene';colour.depthTexture.name='Horizon scene depth';
 const volume=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:false,minFilter:T.NearestFilter,magFilter:T.NearestFilter});
 volume.texture.name='Horizon scattered light';
 const fallback=new T.DataTexture(new Uint8Array([255,255,255,255]),1,1);fallback.needsUpdate=true;
 const U={sceneDepth:{value:colour.depthTexture},staticShadow:{value:fallback},dynamicShadow:{value:fallback},
  inverseProjection:{value:new T.Matrix4},cameraWorld:{value:new T.Matrix4},staticShadowMatrix:{value:new T.Matrix4},dynamicShadowMatrix:{value:new T.Matrix4},
  eye:{value:new T.Vector3},sunDirection:{value:new T.Vector3(0,1,0)},sunColour:{value:new T.Color('#ffe7cb')},hazeColour:{value:new T.Color('#889bab')},
  wind:{value:new T.Vector2(.75,.27)},elapsed:{value:0},density:{value:.0035},heightFalloff:{value:.045},maxDistance:{value:340},
  staticReady:{value:0},dynamicReady:{value:0},stepCount:{value:28},
  lampPosition:{value:Array.from({length:4},()=>new T.Vector4)},lampColour:{value:Array.from({length:4},()=>new T.Color(0))}};
 const C={sceneColour:{value:colour.texture},sceneDepth:U.sceneDepth,volume:{value:volume.texture},volumeTexel:{value:new T.Vector2(1,1)},inverseProjection:U.inverseProjection,volumeEnabled:{value:1},nightMix:{value:0},
  cameraWorld:U.cameraWorld,cameraView:{value:new T.Matrix4},sceneTexel:{value:new T.Vector2(1,1)},heatTime:{value:0},heatCount:{value:0},heatSamples:{value:3},
  heatInverse:{value:Array.from({length:MAX_HEAT_SOURCES},()=>new T.Matrix4)},heatState:{value:Array.from({length:MAX_HEAT_SOURCES},()=>new T.Vector4)}};
 const volumeMaterial=new T.ShaderMaterial({vertexShader:VERTEX,fragmentShader:VOLUME_FRAGMENT,uniforms:U,depthTest:false,depthWrite:false,toneMapped:false});
 const compositeMaterial=new T.ShaderMaterial({vertexShader:VERTEX,fragmentShader:COMPOSITE_FRAGMENT,uniforms:C,depthTest:false,depthWrite:false,toneMapped:true});
 const geometry=new T.PlaneGeometry(2,2),quad=new T.Mesh(geometry,volumeMaterial),screen=new T.Scene,camera2D=new T.OrthographicCamera(-1,1,1,-1,0,1);
 screen.add(quad);quad.frustumCulled=false;
 let quality=0,enabled=true,weather=true,active=false,disposed=false,width=0,height=0,builtQuality=-1,night=0,compareShadow=false;
 let supported=renderer.extensions?.has?.('EXT_color_buffer_float')===true&&!renderer.capabilities.logarithmicDepthBuffer&&!renderer.capabilities.reversedDepthBuffer;
 const stats={name:'Horizon atmosphere',steps:28,width:0,height:0,enabled:false,passes:0,heatSources:0,supported,
  fallbackReason:supported?'':renderer.capabilities.logarithmicDepthBuffer||renderer.capabilities.reversedDepthBuffer?'unsupported-depth-mode':'HDR colour targets unavailable'};
 function setQuality(level){quality=clamp(level|0,0,3);}
 function setEnvironment({base=null,name='',nightMix=0}={}){
  active=!!base&&!['studio','space'].includes(name);night=clamp(nightMix,0,1);C.nightMix.value=night;
  const fog=baseUniforms.fogk?.value||.0014;U.density.value=clamp(fog*2,.0018,.006);U.heightFalloff.value=name==='severograd'?.065:.045;
 }
 function resize(){
  renderer.getDrawingBufferSize(bufferSize);const w=Math.max(1,bufferSize.x|0),h=Math.max(1,bufferSize.y|0),p=VOLUME_QUALITY[quality];
  if(w===width&&h===height&&builtQuality===quality)return;
  const samples=Math.min(p.samples,renderer.capabilities.maxSamples||0),sampleChange=colour.samples!==samples,sizeChange=colour.width!==w||colour.height!==h;
  colour.samples=samples;if(sampleChange&&!sizeChange)colour.dispose();colour.setSize(w,h);
  volume.setSize(Math.max(1,Math.ceil(w*p.scale)),Math.max(1,Math.ceil(h*p.scale)));
  C.volumeTexel.value.set(1/volume.width,1/volume.height);C.sceneTexel.value.set(1/w,1/h);width=w;height=h;builtQuality=quality;
  Object.assign(stats,{width:volume.width,height:volume.height,steps:p.steps});
 }
 function heatSources(exhaust,calm,time){
  let count=0;
  if(!calm&&enabled&&supported)for(const source of exhaust){
   const e=source?.exhaust||source;
   if(!e?.mesh||!(e.heatStrength>.001)||!(e.heatLength>0)||!(e.heatWidth>0))continue;
   e.mesh.updateWorldMatrix(true,false);
   heatScale.setFromMatrixScale(e.mesh.matrixWorld);
   if(Math.min(heatScale.x,heatScale.y,heatScale.z)<.000001)continue;
   C.heatInverse.value[count].makeScale(1/(e.heatWidth*e.shape.x),1/(e.heatWidth*e.shape.y),1/e.heatLength).multiply(heatMatrix.copy(e.mesh.matrixWorld).invert());
   C.heatState.value[count].set(e.heatStrength,e.power,e.seed,1/Math.max(.02,e.radius*2*Math.sqrt(heatScale.x*heatScale.y*e.shape.x*e.shape.y)));
   if(++count===MAX_HEAT_SOURCES)break;
  }
  C.heatCount.value=count;C.heatSamples.value=quality<1?3:quality<3?2:1;C.heatTime.value=time;stats.heatSources=count;
 }
 function render(scene,camera,{time=0,sun=null,wind=null,lamps=[],exhaust=[],calm=false}={}){
  if(disposed)return;
  heatSources(exhaust,calm,time);
  if((!active&&!C.heatCount.value)||!enabled||!supported){renderer.render(scene,camera);stats.enabled=false;stats.passes=1;return;}
  camera.updateWorldMatrix(true,false);
  const p=VOLUME_QUALITY[quality];U.inverseProjection.value.copy(camera.projectionMatrixInverse);U.cameraWorld.value.copy(camera.matrixWorld);U.eye.value.setFromMatrixPosition(camera.matrixWorld);C.cameraView.value.copy(camera.matrixWorldInverse);
  U.elapsed.value=time;U.stepCount.value=p.steps;U.maxDistance.value=p.distance;
  if(baseUniforms.sund)U.sunDirection.value.copy(baseUniforms.sund.value);
  if(baseUniforms.sunc)U.sunColour.value.copy(baseUniforms.sunc.value).multiplyScalar(.55);
  if(wind?.x!==undefined)U.wind.value.copy(wind);else if(baseUniforms.weatherWind)U.wind.value.copy(baseUniforms.weatherWind.value);
  U.staticShadow.value=baseUniforms.sh?.value||fallback;U.staticReady.value=baseUniforms.sh?.value?1:0;
  if(baseUniforms.shm)U.staticShadowMatrix.value.copy(baseUniforms.shm.value);
  let lampCount=0;for(const l of lamps){if(!l||(l.intensity??1)<=0)continue;let visible=true;for(let parent=l;parent;parent=parent.parent)if(parent.visible===false){visible=false;break;}if(!visible)continue;
   const v=l.getWorldPosition?l.getWorldPosition(lampWorld):l.position||l;if(![v.x,v.y,v.z].every(Number.isFinite))continue;U.lampPosition.value[lampCount].set(v.x,v.y,v.z,l.distance||l.range||20);U.lampColour.value[lampCount].copy(l.color||l.colour||lampDefaultColour).multiplyScalar((l.intensity??1)*.18);if(++lampCount===4)break;
  }for(let i=lampCount;i<4;i++){U.lampPosition.value[i].set(0,0,0,0);U.lampColour.value[i].set(0);}
  const target=renderer.getRenderTarget(),face=renderer.getActiveCubeFace?.()||0,mip=renderer.getActiveMipmapLevel?.()||0,alpha=renderer.getClearAlpha(),auto=renderer.autoClear,previousHDR=baseUniforms.hdr?.value;renderer.getClearColor(clearColour);
  let failure=null;
  try{
   resize();renderer.autoClear=false;
   if(baseUniforms.hdr)baseUniforms.hdr.value=1;
   renderer.setRenderTarget(colour);renderer.setClearColor('#26323c',1);renderer.clear();renderer.render(scene,camera);
   // r188 PCF shadows live in a comparison DepthTexture; the colour attachment
   // is not an RGBA-packed depth map. Basic shadows use the same depth channel.
   const shadow=sun?.shadow?.map?.depthTexture,nextCompare=!!shadow&&shadow.compareFunction!=null;
   if(nextCompare!==compareShadow){compareShadow=nextCompare;volumeMaterial.defines=compareShadow?{HOA_DYNAMIC_SHADOW_COMPARE:1}:{};volumeMaterial.needsUpdate=true;}
   U.dynamicShadow.value=shadow||fallback;U.dynamicReady.value=shadow?1:0;
   if(sun?.shadow?.matrix)U.dynamicShadowMatrix.value.copy(sun.shadow.matrix);
   C.volumeEnabled.value=active&&weather?1:0;
   if(C.volumeEnabled.value){quad.material=volumeMaterial;renderer.setRenderTarget(volume);renderer.setClearColor(0,0);renderer.clear();renderer.render(screen,camera2D);}
   quad.material=compositeMaterial;renderer.setRenderTarget(target,face,mip);renderer.setClearColor(clearColour,alpha);renderer.clear();renderer.render(screen,camera2D);
   stats.enabled=true;stats.passes=C.volumeEnabled.value?3:2;
  }catch(error){failure=error;supported=stats.supported=false;stats.enabled=false;stats.passes=1;stats.heatSources=0;stats.fallbackReason='Atmosphere pass failed';}
  finally{if(baseUniforms.hdr)baseUniforms.hdr.value=previousHDR;renderer.setRenderTarget(target,face,mip);renderer.setClearColor(clearColour,alpha);renderer.autoClear=auto;}
  if(failure){onFallback(failure);renderer.render(scene,camera);}
 }
 function dispose(){if(disposed)return;disposed=true;stats.enabled=false;stats.passes=0;stats.heatSources=0;quad.removeFromParent();colour.depthTexture.dispose();colour.dispose();volume.dispose();volumeMaterial.dispose();compositeMaterial.dispose();geometry.dispose();fallback.dispose();}
 return {render,setQuality,setEnvironment,setEnabled(on){enabled=!!on;},setWeatherVisible(on){weather=!!on;},setNight(value){night=clamp(value,0,1);C.nightMix.value=night;},dispose,stats,
  get supported(){return supported;},get active(){return active&&enabled&&supported&&!disposed;},
  get uniforms(){return U;},get compositeUniforms(){return C;},get targets(){return {colour,volume};}};
}
