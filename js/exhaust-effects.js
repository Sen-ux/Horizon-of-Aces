/* Nozzle-local exhaust. Dry turbines produce refractive hot air; visible flame
   is reserved for the aircraft's declared afterburner. The same attachment is
   used by both effects, including scaled aircraft and vectoring nozzles. */
import * as T from './vendor/three.min.js';

export const MAX_HEAT_SOURCES=8;
export const EXHAUST_STEPS=Object.freeze([20,16,12,8]);
// The compact bundled Three build omits exports for these WebGL blend factors.
const ONE_FACTOR=201,ZERO_FACTOR=200;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const smooth=(a,b,x)=>{const q=clamp((x-a)/(b-a),0,1);return q*q*(3-2*q);};
const identity=s=>{let h=2166136261;for(const c of s){h^=c.charCodeAt(0);h=Math.imul(h,16777619);}return (h>>>0)/4294967296;};

export const EXHAUST_VERTEX=`
varying vec3 localPoint,localEye;
void main(){localPoint=position;localEye=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;

export const EXHAUST_FRAGMENT=`
varying vec3 localPoint,localEye;
uniform float a,t,L,r,seed,rectangular;
uniform int steps;
uniform vec2 shape;
void main(){
 vec3 ray=normalize(localPoint-localEye);
 vec3 inv=sign(ray+vec3(.0000001))/max(abs(ray),vec3(.000001));
 vec3 nearT=(vec3(-shape*r*1.65,-L)-localEye)*inv;
 vec3 farT=(vec3(shape*r*1.65,0.)-localEye)*inv;
 vec3 lower=min(nearT,farT),upper=max(nearT,farT);
 float first=max(0.,max(lower.x,max(lower.y,lower.z))),last=min(upper.x,min(upper.y,upper.z));
 if(last<=first||a<.001)discard;
 float stride=(last-first)/float(steps),flameLength=L*(.23+.77*a);
 float jitter=fract(sin(dot(floor(gl_FragCoord.xy),vec2(12.9898,78.233)))*43758.5453);
 vec3 radiance=vec3(0.);float opacity=0.;
 for(int i=0;i<20;i++){
  if(i>=steps)break;
  vec3 p=localEye+ray*(first+(float(i)+jitter)*stride);
  float z=-p.z,u=z/flameLength;if(u<=0.||u>=1.)continue;
  vec2 crossSection=p.xy/shape;float angle=atan(crossSection.y,crossSection.x);
  float width=r*(.92+.10*smoothstep(0.,.08,u))*(1.-.70*pow(u,1.35));
  float circle=length(crossSection),square=pow(pow(abs(crossSection.x),4.)+pow(abs(crossSection.y),4.),.25);
  float q=mix(circle,square,rectangular)/max(.001,width);
  float flow=z/r-t*(29.+seed*7.)+seed*31.;
  q+=u*(.065*sin(flow*1.8+angle*3.)+.045*sin(flow*3.1-angle*5.));
  float envelope=exp(-q*q*3.2)*pow(1.-u,1.55)*smoothstep(0.,.025,u);
  float phase=z/(r*(1.65+.20*seed))-.11*pow(u,1.4);
  float compression=pow(max(0.,cos(phase*6.2831853)),10.);
  float diamondWidth=.15+.42*abs(sin(phase*3.14159265));
  float diamonds=(1.-smoothstep(diamondWidth,diamondWidth+.17,q))*compression*exp(-u*3.6);
  float blueRim=exp(-pow((q-.82)/.20,2.))*exp(-u*8.);
  vec3 warm=mix(vec3(.86,.32,.10),vec3(.65,.31,.22),seed*.38);
  radiance+=(warm*envelope*.45+vec3(1.,.72,.40)*diamonds*.90+vec3(.20,.30,1.)*blueRim*.10)*(stride/r);
  opacity+=envelope*stride/r;
 }
 gl_FragColor=vec4(radiance*a*.66,clamp(opacity*a*.20,0.,.55));
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;

export function createEngineExhaust({jet,id='',index=0,afterburner=false,clock={value:0}}={}){
 if(!Array.isArray(jet)||jet.length<7||jet.some(v=>!Number.isFinite(v)))return null;
 const [x,y,z,radius,sx,sy,kind]=jet;if(radius<=0||sx<=0||sy<=0)return null;
 const seed=identity(id+':'+index),length=radius*(10.5+seed*2.1),shape=new T.Vector2(sx,sy);
 const uniforms={a:{value:0},t:clock,L:{value:length},r:{value:radius},seed:{value:seed},rectangular:{value:kind===2?1:0},shape:{value:shape},steps:{value:20}};
 const geometry=new T.BoxGeometry(sx*radius*3.3,sy*radius*3.3,length).translate(0,0,-length/2);
 const material=new T.ShaderMaterial({vertexShader:EXHAUST_VERTEX,fragmentShader:EXHAUST_FRAGMENT,uniforms,side:T.BackSide,
  transparent:true,depthWrite:false,toneMapped:true,blending:T.CustomBlending,blendSrc:ONE_FACTOR,blendDst:ONE_FACTOR,blendSrcAlpha:ZERO_FACTOR,blendDstAlpha:ONE_FACTOR});
 const mesh=new T.Mesh(geometry,material);mesh.name='nozzle-exhaust-'+index;mesh.position.set(x,z,-y);mesh.renderOrder=5;mesh.userData.k='plume';mesh.visible=false;mesh.raycast=()=>{};
 const effect={mesh,material,radius,shape,seed,afterburner:!!afterburner,heatLength:radius*8,heatWidth:radius*2.8,heatStrength:0,power:0,flame:0,glow:0};
 effect.update=(rpm,{quality=0,calm=false}={})=>{
  const power=Number.isFinite(rpm)?clamp(rpm,0,1):0,lit=smooth(.055,.22,power),flame=effect.afterburner?smooth(.91,.985,power):0;
  effect.power=power;effect.flame=flame;effect.glow=effect.afterburner?.14*smooth(.06,.85,power)+2.6*flame:.055*smooth(.12,1,power);
  effect.heatLength=radius*(8+power*(kind===1?14:20))*(.93+seed*.14);
  effect.heatWidth=radius*(2.4+.65*power);
  effect.heatStrength=calm?0:lit*(.12+.86*power)*(kind===1?.82:1);
  uniforms.a.value=flame;uniforms.steps.value=EXHAUST_STEPS[clamp(quality|0,0,3)];mesh.visible=flame>.001;
  return effect;
 };
 return effect;
}

/* Used in the existing full-screen HDR resolve. Each bounding volume is in
   nozzle coordinates, with x/y in [-1,1] and z in [-1,0]. Ray parameters stay
   in world metres after the affine transform, so foreground clipping remains
   correct for perspective/orthographic cameras and non-uniform model scale. */
export const HEAT_DECLARATIONS=`
uniform int heatCount,heatSamples;
uniform mat4 heatInverse[${MAX_HEAT_SOURCES}],cameraWorld,cameraView;
uniform vec4 heatState[${MAX_HEAT_SOURCES}];
uniform vec2 sceneTexel;
uniform float heatTime;
float heatHash(vec3 p){p=fract(p*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
float heatNoise(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(mix(heatHash(i),heatHash(i+vec3(1,0,0)),f.x),mix(heatHash(i+vec3(0,1,0)),heatHash(i+vec3(1,1,0)),f.x),f.y),
 mix(mix(heatHash(i+vec3(0,0,1)),heatHash(i+vec3(1,0,1)),f.x),mix(heatHash(i+vec3(0,1,1)),heatHash(i+vec3(1,1,1)),f.x),f.y),f.z);
}
vec3 heatRefraction(vec2 uv){
 if(heatCount==0)return vec3(0.,0.,1.e20);
 float depth=texture2D(sceneDepth,uv).r;
 vec4 nearClip=inverseProjection*vec4(uv*2.-1.,-1.,1.);
 vec4 farClip=inverseProjection*vec4(uv*2.-1.,depth*2.-1.,1.);
 vec3 start=(cameraWorld*vec4(nearClip.xyz/nearClip.w,1.)).xyz;
 vec3 end=(cameraWorld*vec4(farClip.xyz/farClip.w,1.)).xyz,delta=end-start;
 float surfaceDistance=length(delta);vec3 direction=delta/max(.00001,surfaceDistance);
 vec2 offset=vec2(0.);float nearestDepth=1.e20;
 for(int i=0;i<${MAX_HEAT_SOURCES};i++){
  if(i>=heatCount)break;
  vec3 p=(heatInverse[i]*vec4(start,1.)).xyz,d=mat3(heatInverse[i])*direction;
  vec3 inv=sign(d+vec3(.0000001))/max(abs(d),vec3(.000001));
  vec3 a=(vec3(-1.,-1.,-1.)-p)*inv,b=(vec3(1.,1.,0.)-p)*inv;
  vec3 lo=min(a,b),hi=max(a,b);
  float first=max(0.,max(lo.x,max(lo.y,lo.z))),last=min(surfaceDistance-.025,min(hi.x,min(hi.y,hi.z)));
  if(last<=first)continue;
  vec4 state=heatState[i];float stride=(last-first)/float(heatSamples),weight=0.;vec2 flowOffset=vec2(0.);
  for(int j=0;j<3;j++){
   if(j>=heatSamples)break;
   vec3 q=p+d*(first+(float(j)+.5)*stride);float axial=-q.z;
   float width=.30+.55*axial,radial=length(q.xy)/width;
   float envelope=(1.-smoothstep(.55,1.,radial))*smoothstep(0.,.07,axial)*(1.-smoothstep(.55,1.,axial));
   vec3 flow=vec3(q.xy*8.,axial*12.-heatTime*(5.+state.y*11.))+state.z*37.;
   vec2 noise=vec2(heatNoise(flow),heatNoise(flow+vec3(17.7,5.3,29.1)))-.5;
   flowOffset+=noise*envelope;weight+=envelope;
  }
  if(weight<.0001)continue;
  float thickness=clamp((last-first)*state.w,0.,1.6);
  offset+=flowOffset/float(heatSamples)*thickness*state.x*7.5;
  nearestDepth=min(nearestDepth,-(cameraView*vec4(start+direction*first,1.)).z);
 }
 float magnitude=length(offset);offset*=min(1.,4.5/max(.0001,magnitude));
 return vec3(offset*sceneTexel,nearestDepth);
}`;
