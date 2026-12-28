/* Automatic scene wind, in metres/second. A slowly forced mean flow carries
   coherent curl gusts through world space. Foliage uses the same modes with
   material-specific damped spring response; sparse hinges integrate on CPU.
   This is a bounded real-time environmental model, not engineering CFD. */
import * as T from './vendor/three.min.js';

const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const WIND_MODES=Object.freeze([
 {x:.041,z:.023,rate:.12,amplitude:1.05,phase:.73},
 {x:-.063,z:.087,rate:-.27,amplitude:.62,phase:1.41},
 {x:.19,z:-.14,rate:.43,amplitude:.27,phase:2.17},
 {x:.61,z:.47,rate:-.81,amplitude:.13,phase:3.13}
]);
const gl=n=>Number(n).toFixed(8);
const modeGLSL=WIND_MODES.map(m=>`v+=hoaWindMode(p,height,vec2(${gl(m.x)},${gl(m.z)}),${gl(m.rate)},${gl(m.amplitude)},${gl(m.phase)},frequency,damping);`).join('\n');

export const WIND_FIELD_GLSL=`
uniform float hoaWindTime,hoaWindSeed,hoaWindDistance;
uniform vec2 hoaWindBase,hoaWindTravel;
float hoaWindShear(float height){return clamp(.52+.16*log(1.+max(0.,height)),.52,1.15);}
float hoaSpringWave(float phase,float omega,float frequency,float damping){
 if(frequency<=0.)return cos(phase);
 float q=frequency*frequency,a=q-omega*omega,b=2.*damping*frequency*omega;
 return q*(a*cos(phase)+b*sin(phase))/max(.000001,a*a+b*b);
}
vec2 hoaWindMode(vec2 p,float height,vec2 k,float rate,float amplitude,float phaseScale,float frequency,float damping){
 float phase=dot(k,p-hoaWindTravel)+rate*hoaWindTime+hoaWindSeed*phaseScale;
 float omega=rate-dot(k,hoaWindBase);
 return normalize(vec2(k.y,-k.x))*amplitude*hoaSpringWave(phase,omega,frequency,damping);
}
vec2 hoaWindResponseAt(vec2 p,float height,float frequency,float damping){
 vec2 v=hoaWindBase;
 ${modeGLSL}
 return v*hoaWindShear(height);
}
vec2 hoaWindAt(vec2 p,float height){return hoaWindResponseAt(p,height,0.,1.);}
`;

export function createWindUniforms(){return {
 hoaWindTime:{value:0},hoaWindSeed:{value:0},hoaWindDistance:{value:0},
 hoaWindBase:{value:new T.Vector2},hoaWindTravel:{value:new T.Vector2}
};}

/* Keep material uniform references stable after compilation. The fallback is
   for existing standalone fixtures/callers using the old deformation vector. */
export function copyWindUniforms(target,wind){
 const source=wind?.uniforms;
 if(source){for(const key of ['hoaWindTime','hoaWindSeed','hoaWindDistance'])target[key].value=source[key]?.value??target[key].value;
  for(const key of ['hoaWindBase','hoaWindTravel'])target[key].value.copy(source[key].value);
 }else if(wind){target.hoaWindTime.value=wind.time?.value??target.hoaWindTime.value;
  const vector=wind.velocity?.value||wind.vector?.value||wind.vector;
  if(vector&&Number.isFinite(vector.x)&&Number.isFinite(vector.y))target.hoaWindBase.value.copy(vector).multiplyScalar(wind.velocity?1:1/.065);
 }
 return target;
}

function seedFor(name){let n=2166136261;for(const c of String(name))n=Math.imul(n^c.charCodeAt(0),16777619);return (n>>>0)/4294967296*Math.PI*2;}
function springWave(phase,omega,frequency,damping){if(!(frequency>0))return Math.cos(phase);const q=frequency*frequency,a=q-omega*omega,b=2*damping*frequency*omega;return q*(a*Math.cos(phase)+b*Math.sin(phase))/Math.max(.000001,a*a+b*b);}
export function sampleWindUniforms(U,x,z,height=1,frequency=0,damping=.75,out=new T.Vector2){
 const base=U.hoaWindBase.value,travel=U.hoaWindTravel.value,time=U.hoaWindTime.value,seed=U.hoaWindSeed.value;
 out.copy(base);for(const m of WIND_MODES){const phase=m.x*(x-travel.x)+m.z*(z-travel.y)+m.rate*time+seed*m.phase,omega=m.rate-m.x*base.x-m.z*base.y,w=m.amplitude*springWave(phase,omega,frequency,damping)/Math.hypot(m.x,m.z);out.x+=m.z*w;out.y-=m.x*w;}
 return out.multiplyScalar(clamp(.52+.16*Math.log1p(Math.max(0,height)),.52,1.15));
}

/* Semi-implicit mass/spring/damper with small bounded substeps. Target is an
   equilibrium angle or displacement after gravity/drag have been evaluated. */
export function stepWindSpring(state,target,dt,{mass=1,stiffness=12,damping=6,limit=Infinity}={}){
 if(!Number.isFinite(target)||!Number.isFinite(dt)||dt<=0)return state;
 mass=Math.max(.01,Number(mass)||1);stiffness=Math.max(0,Number(stiffness)||0);damping=Math.max(0,Number(damping)||0);
 if(!Number.isFinite(state.value))state.value=0;if(!Number.isFinite(state.velocity))state.velocity=0;
 const span=Math.min(.1,dt),count=Math.max(1,Math.ceil(span/(1/120))),h=span/count;
 target=clamp(target,-limit,limit);
 for(let i=0;i<count;i++){
  const acceleration=(stiffness*(target-state.value)-damping*state.velocity)/mass;
  state.velocity+=acceleration*h;state.value+=state.velocity*h;
  if(Math.abs(state.value)>limit){state.value=clamp(state.value,-limit,limit);if(state.velocity*state.value>0)state.velocity=0;}
 }
 return state;
}

export function createWindField({name='studio'}={}){
 const uniforms=createWindUniforms(),time=uniforms.hoaWindTime,velocity=uniforms.hoaWindBase;
 const direction={value:new T.Vector2(1,0)},vector={value:new T.Vector2},momentum=new T.Vector2,target=new T.Vector2;
 let environment='',heading=0,meanSpeed=4.2,enabled=false,disposed=false;
 const stats={steps:0,clampedFrames:0,modeCount:WIND_MODES.length,simulation:'shared advected wind with spring/damper material responses'};
 function syncLegacy(){direction.value.copy(velocity.value);if(direction.value.lengthSq()>1e-9)direction.value.normalize();vector.value.copy(velocity.value).multiplyScalar(.065);}
 function setEnvironment(value={}){
  const config=typeof value==='string'?{name:value}:value;environment=config.name||'studio';
  const d=config.direction,x=Array.isArray(d)?d[0]:d?.x,z=Array.isArray(d)?d[1]:d?.y??d?.z;
  heading=Number.isFinite(x)&&Number.isFinite(z)&&Math.hypot(x,z)>.001?Math.atan2(z,x):Math.atan2(.27,.75);
  const coastal=/shiosaki|ravenswick/.test(environment),highland=environment==='highland';
  meanSpeed=coastal?5.4:highland?6.2:environment==='range'?4.8:4.2;
  uniforms.hoaWindSeed.value=seedFor(environment);time.value=0;uniforms.hoaWindDistance.value=0;uniforms.hoaWindTravel.value.set(0,0);momentum.set(0,0);
  velocity.value.set(Math.cos(heading),Math.sin(heading)).multiplyScalar(meanSpeed);syncLegacy();enabled=false;stats.steps=0;
 }
 function update({dt=1/60,calm=false,active=true}={}){
  enabled=!disposed&&!!active&&!calm;if(!enabled||!Number.isFinite(dt)||dt<=0)return {animated:false,changed:false};
  if(dt>.1)stats.clampedFrames++;const span=Math.min(.1,dt),n=Math.max(1,Math.ceil(span/(1/60))),h=span/n;
  for(let i=0;i<n;i++){
   time.value+=h;const t=time.value,s=uniforms.hoaWindSeed.value;
   const angle=heading+.13*Math.sin(t*.061+s)+.055*Math.sin(t*.017+s*2.1);
   const speed=meanSpeed*(.86+.12*Math.sin(t*.093+s*.7)+.07*Math.sin(t*.037+s*1.3));
   target.set(Math.cos(angle),Math.sin(angle)).multiplyScalar(speed);
   momentum.x+=((target.x-velocity.value.x)*.8-momentum.x*1.8)*h;
   momentum.y+=((target.y-velocity.value.y)*.8-momentum.y*1.8)*h;
   velocity.value.addScaledVector(momentum,h);uniforms.hoaWindTravel.value.addScaledVector(velocity.value,h);uniforms.hoaWindDistance.value+=velocity.value.length()*h;stats.steps++;
  }
  syncLegacy();return {animated:true,changed:true};
 }
 function sampleAt(x,z,height=1,out=new T.Vector2){return sampleWindUniforms(uniforms,x,z,height,0,.75,out);}
 function responseAt(x,z,height=1,naturalFrequency=8,damping=.75,out=new T.Vector2){return sampleWindUniforms(uniforms,x,z,height,naturalFrequency,damping,out);}
 function dispose(){disposed=true;enabled=false;}
 setEnvironment({name});
 return {uniforms,time,velocity,vector,direction,stats,setEnvironment,update,sampleAt,responseAt,dispose,get enabled(){return enabled},get speed(){return velocity.value.length()},get environment(){return environment}};
}
