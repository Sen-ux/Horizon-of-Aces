/* Modelled airfields for the hangar viewer. Each base is one small file of buildings, props and ground in metres
   (tools in the project notes), lit by its own 360 degree sky. Nothing here is a photograph: the supplied base
   artwork guided the layout and materials. */
import * as T from './vendor/three.min.js';
import {spatialBins} from './horizon-engine.js?v=20261228-terrain';
import {ENV_SURFACE_GLSL} from './environment-materials.js?v=20261228-terrain';
import {createFixtureLights} from './lamp-fixtures.js?v=20261228-base-life';
const url=p=>new URL(p,document.baseURI).href,D='assets/bases/3d/';
/* Hangar shells contain outward-wound, single-sheet panels. Keep them opaque on both sides. */
export const isHangarShell=id=>/^hangar[\w-]*$/i.test(id||'');
/* sun: direction, colour, strength. amb: sky light. wet: standing water. fog: haze per metre. halo: how strongly lamps glow. env: light on the vehicle. */
export const BASES={
'fort-halden':{n:'Fort Halden, peacetime',f:'veyra',sun:[-5,6.5,6],sc:'#ffeed8',si:3.1,amb:1.25,wet:.42,fog:.0011,halo:.10,env:1.75,ex:1.0},
'fort-halden-mobilised':{n:'Fort Halden, mobilised',f:'veyra',sun:[-5,4.2,6],sc:'#ffe0bd',si:2.7,amb:1.2,wet:.55,fog:.0014,halo:.25,env:1.75,ex:1.0},
'vardensk':{n:'Vardensk Royal Airbase',f:'darsen',sun:[4,9,4],sc:'#dfe7f0',si:1.0,amb:1.5,wet:.92,fog:.0020,halo:.62,env:2.01,ex:1.05},
'falkenheim':{n:'Falkenheim Research Station',f:'karska',sun:[-5,7,4],sc:'#fff0dc',si:2.9,amb:1.2,wet:.6,fog:.0010,halo:.10,env:1.75,ex:1.0},
'severograd':{n:'Severograd Air Complex',f:'vostral',sun:[4,8,4],sc:'#e2ebf4',si:.95,amb:1.45,wet:.85,fog:.0024,halo:.55,env:1.93,ex:1.0},
'montclair':{n:'Montclair Air Station',f:'valenne',sun:[5,8,4],sc:'#eceef0',si:1.0,amb:1.45,wet:1,fog:.0024,halo:.60,env:1.93,ex:1.05},
'vultureni':{n:'Vultureni Military Aerodrome',f:'ostavia',sun:[5,9,4],sc:'#dfe7ee',si:.9,amb:1.55,wet:.9,fog:.0022,halo:.55,env:2.10,ex:1.1},
'brunnthal':{n:'Brunnthal Air Station',f:'rensia',sun:[4,9,4],sc:'#eef0f0',si:1.35,amb:1.4,wet:.75,fog:.0014,halo:.45,env:1.93,ex:1.05},
'shiosaki':{n:'Shiosaki Naval Air Station',f:'seiran',sun:[6,7,3],sc:'#e6edf2',si:1.1,amb:2.3,wet:.85,fog:.0017,halo:.40,lc:'#fff2e4',kl:.55,lit:.5,env:1.55,ex:1.75},
'ravenswick':{n:'Royal Air Station Ravenswick',f:'avelorn',sun:[2,9,5],sc:'#eeece6',si:1.0,amb:1.45,wet:.92,fog:.0020,halo:.65,env:2.01,ex:1.05},
'crows-rest':{n:"Crow's Rest, peacetime",f:'vulture-aviation',sun:[5,9,4],sc:'#e6ecf0',si:1.0,amb:1.45,wet:.8,fog:.0022,halo:.45,env:2.01,ex:1.0},
'crows-rest-dusk':{n:"Crow's Rest, contract pending",f:'vulture-aviation',sun:[6,2,-3.4],sc:'#ff9a5c',si:1.5,amb:1.7,lit:2.2,wet:.95,fog:.0022,halo:1.0,env:2.62,ex:1.25},
/* open settings for the platforms that are too large for an airfield. x: only offered with those records. sk: borrow another sky. */
'flightline':{n:'Heavy aircraft apron (proposed)',x:1,sk:'brunnthal',sun:[5,7.5,5.5],sc:'#f3efe6',si:2.0,amb:1.35,wet:.62,fog:.0012,halo:.25,env:1.85,ex:1.0},
'range':{n:'Highland firing range (proposed)',x:1,sk:'highland',sun:[6,4.8,4.5],sc:'#ffe6c8',si:2.8,amb:1.2,wet:.62,fog:.0011,halo:.2,env:1.75,ex:1.0},
'highland':{n:'Installation site, 1:10 (proposed)',x:1,sun:[6,4.8,4.5],sc:'#ffe6c8',si:2.8,amb:1.2,wet:.55,fog:.0042,halo:.05,env:1.75,ex:1.0}};
const NOISE=`float h2(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}float fb(vec2 p){return ns(p)*.5+ns(p*2.1+3.)*.27+ns(p*4.3+7.)*.15+ns(p*9.1)*.08;}`;
const SKY=`uniform sampler2D sky;vec2 duv(vec3 d){return vec2(atan(d.x,-d.z)/6.2831853+.5,asin(clamp(d.y,-1.,1.))/3.14159265+.5);}
vec3 skyc(vec3 d,float l){return textureLod(sky,duv(d),l).rgb;}
/* display colour back to scene light, so a fogged wall in a reflection matches the sky behind it */
vec3 inv(vec3 y){y=clamp(pow(y,vec3(2.2)),0.,.93);return (-(.59*y-.03)+sqrt(max((.59*y-.03)*(.59*y-.03)+4.*.14*y*(2.51-2.43*y),0.)))/(2.*(2.51-2.43*y))*.62;}`;
const LIGHT=`uniform vec3 sund,sunc;uniform float ambk,fogk,shk,dusk,lit;uniform mat4 shm;uniform sampler2D sh;uniform float shs;
uniform float weatherTime,cloudCover,cloudShadow;uniform vec2 weatherWind;
float weatherLight(vec3 p){vec2 q=(p.xz+sund.xz/max(.15,sund.y)*(250.-p.y))*.004+weatherWind*weatherTime*.0006;float edge=.64-cloudCover*.28;return 1.-cloudShadow*smoothstep(edge-.06,edge+.13,fb(q));}
vec3 amb(vec3 n){vec3 a=pow(skyc(normalize(vec3(n.x,max(n.y,-.1)*.8+.42,n.z)),8.),vec3(2.2)),g=pow(skyc(vec3(0.,1.,0.),9.),vec3(2.2))*.26;return mix(a,g,smoothstep(.25,-.95,n.y))*ambk;}
float shade(vec3 p,vec3 n){vec4 q=shm*vec4(p+n*.10,1.);vec3 u=q.xyz/q.w;if(u.x<.01||u.y<.01||u.x>.99||u.y>.99||u.z>1.)return 1.;float s=0.,b=.0006;float r=mix(2.6,1.05,shk)/shs;float a=h2f(gl_FragCoord.xy)*6.28;for(int i=0;i<9;i++){float k=float(i),t=a+k*2.4,d=sqrt((k+.5)/9.)*r*1.6;s+=step(u.z-b,texture2D(sh,u.xy+vec2(cos(t),sin(t))*d).r);}return s/9.;}`;
const OUT=`uniform float probe;vec4 finish(vec3 c,vec3 w,float a){vec3 v=w-cameraPosition;float d=length(v);v/=d;float f=1.-exp(-pow(d*fogk,1.25));vec3 fd=normalize(vec3(v.x,.018,v.z));
#ifdef TONE_MAPPING
 vec3 o=linearToOutputTexel(vec4(toneMapping(c),1.)).rgb;return vec4(mix(o,skyc(fd,3.),f),a);
#else
 vec3 k=mix(c,inv(skyc(fd,3.)),f);return vec4(mix(k,vec3(dot(k,vec3(.3,.6,.1))),.45*step(.5,probe)),a);
#endif
}`;
const VS=`attribute vec4 dat,tin,bnc;varying vec3 wp,vn,tc,vb;varying vec2 vu;varying vec3 vd;flat varying float lay;
void main(){vec4 p=vec4(position,1.);vec3 n=normal;
#ifdef USE_INSTANCING
 p=instanceMatrix*p;n=mat3(instanceMatrix)*n;
#endif
 p=modelMatrix*p;wp=p.xyz;vn=normalize(n);vu=uv/256.;vd=dat.xyz;tc=tin.rgb*2.0079;vb=bnc.rgb*bnc.rgb;lay=floor(tin.a*255.+.5);gl_Position=projectionMatrix*viewMatrix*p;}`;
const FS=`precision highp sampler2DArray;uniform sampler2DArray ta,tb;uniform sampler2D decal;uniform vec3 lampc;varying vec3 wp,vn,tc,vb;varying vec2 vu;varying vec3 vd;flat varying float lay;float h2f(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}`+SKY+NOISE+LIGHT+OUT+`
/* cut: x = height above which a roof is left out, yzw = an upright plane in front of the camera. Nothing solid may stand between the camera and the vehicle */
uniform vec4 cut;void main(){if(wp.y>cut.x||dot(wp.xz,cut.yz)>cut.w)discard;vec3 N=normalize(vn);
#if defined(CUT) || defined(HANGAR_INTERIOR)
 if(!gl_FrontFacing&&lay!=LEAF&&lay!=LEAF+1.&&lay!=LEAF+2.)N=-N;
#endif
 float ao=vd.x,em=vd.z;if(lay>39.5&&lay<42.5){vec3 g=lay<40.5?tc*lampc:lay<41.5?inv(skyc(vec3(0.,1.,0.),7.))*.62:vec3(1.,.10,.06);gl_FragColor=finish(g*(em*2.6+.12),wp,1.);return;}
 vec3 al,nm=vec3(0.,0.,1.);float ro=.6;vec3 V=normalize(cameraPosition-wp);
 if(lay>43.5){vec4 d=texture2D(decal,vu);if(d.a<.5)discard;al=pow(d.rgb,vec3(2.2));ro=.8;em=0.;}
 else{vec3 q=vec3(vu,lay);vec4 A=texture(ta,q),B=texture(tb,q).bgra;
#ifdef CUT
 if(B.r<.42&&(lay==MESH||(lay>=LEAF&&lay<=LEAF+2.)))discard;
#endif
 al=pow(A.rgb,vec3(2.2))*tc*tc;ro=B.r;nm=vec3(B.b*2.-1.,B.g*2.-1.,0.);nm.z=sqrt(max(0.,1.-dot(nm.xy,nm.xy)));}
 vec3 dp1=dFdx(wp),dp2=dFdy(wp);vec2 du1=dFdx(vu),du2=dFdy(vu);vec3 p2=cross(dp2,N),p1=cross(N,dp1);vec3 Tn=p2*du1.x+p1*du2.x,Bn=p2*du1.y+p1*du2.y;float im=inversesqrt(max(dot(Tn,Tn),dot(Bn,Bn))+1e-20);float nk=1.-smoothstep(40.,160.,distance(cameraPosition,wp));vec3 n=normalize(N*nm.z+(Tn*nm.x+Bn*nm.y)*im*nk);
 bool glass=lay>=GLASS&&lay<=GLASS+2.&&ro<.25;
 /* Slight rain streaks and accumulated dust vary in world metres, not in repeated UV tiles. */
 if(lay<18.){float low=exp(-max(0.,wp.y)*.65),streak=pow(fb(vec2(wp.x+wp.z*.71,wp.y)*vec2(1.8,.18)),3.)*(1.-abs(N.y));float dust=low*fb(wp.xz*.55)*.48+streak*.52;al*=1.-dust*.18;ro=clamp(ro+dust*.12,.04,.98);}
 float nl=max(dot(n,sund),0.);
#ifdef CUT
 if(lay>=LEAF&&lay<=LEAF+2.)nl=nl*.7+.3*max(dot(-V,sund)*.5+.5,0.);
#endif
 float s=(nl>0.?shade(wp,N):0.)*weatherLight(wp);vec3 L=amb(n)*ao+vb+sunc*nl*s+lampc*vd.y*(.35+.65*ao)*2.4;vec3 c;
 vec3 R=reflect(-V,n);if(R.y<-.05)R.y=-R.y*.5;float F=pow(1.-max(dot(n,V),0.),5.);
 if(glass){float lum=dot(al,vec3(.3,.6,.1));c=al*L*.5+al*mix(vec3(1.),lampc,.35)*em*lit*(lum>.06?1.6:.2);vec3 r=inv(skyc(normalize(R),2.));c=mix(c,r*max(ao,.32),clamp(.22+.76*F+(1.-min(1.,lit*1.4))*.22,0.,.9));}
 else{c=al*L;vec3 r=inv(skyc(normalize(R),3.+ro*4.5));float k=(1.-ro)*(1.-ro);c+=r*ao*k*(.05+.55*F)*1.2;vec3 H=normalize(V+sund);float g=exp2(8.*(1.-ro)+1.);c+=sunc*s*nl*pow(max(dot(n,H),0.),g)*(1.-ro)*.35;c+=al*lampc*em*.0;}
 gl_FragColor=finish(c,wp,1.);}`;
/* ground: tiling surfaces, slab joints, worn paint, puddles and planar reflections */
const GS=`precision highp sampler2DArray;uniform sampler2DArray ta,tb;uniform vec3 lampc;uniform sampler2D refl;uniform mat4 rm;uniform float wet,time,joint,reflon;varying vec3 wp,vn,tc,vb;varying vec2 vu;varying vec3 vd;flat varying float lay;float h2f(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}`+SKY+NOISE+LIGHT+OUT+ENV_SURFACE_GLSL+`
vec4 tile(sampler2DArray t,vec2 p,float l,float s){vec2 u=p/s;float b=smoothstep(.35,.65,ns(p*.11));vec2 dx=dFdx(u),dy=dFdy(u);mat2 m=mat2(.8,.6,-.6,.8);return mix(textureGrad(t,vec3(u,l),dx,dy),textureGrad(t,vec3(m*u*.83+.37,l),m*dx*.83,m*dy*.83),b);}
void main(){vec2 p=wp.xz;vec3 V=normalize(cameraPosition-wp);float D=distance(cameraPosition,wp),e=vd.z,al=1.;float n1=fb(p*.13),n2=fb(p*1.7+5.),n3=fb(p*.021+9.);
 if(lay==WATER){vec2 g=vec2(0.);float a=.5,q=.20;vec2 z=p;for(int i=0;i<6;i++){float k=float(i);vec2 o=vec2(cos(k*1.9),sin(k*1.9))*time*(.35+.1*k);float fd=clamp(1.6-D*q*.02,0.,1.);float h=ns(z*q+o),hx=ns((z+vec2(.35/q*.3,0.))*q+o),hy=ns((z+vec2(0.,.35/q*.3))*q+o);g+=vec2(hx-h,hy-h)*a*fd*2.6;a*=.62;q*=1.9;z=mat2(.8,-.6,.6,.8)*z;}
  vec3 N=normalize(vec3(-g.x,1.,-g.y)),L=reflect(-V,N);L.y=abs(L.y)+.02;float F=.03+.97*pow(1.-max(dot(N,V),0.),5.);vec3 c=mix(vec3(.022,.052,.068),inv(skyc(normalize(L),3.)),clamp(F,0.,1.));c+=vec3(.5)*smoothstep(.72,.95,fb(p*.35+time*.05)*1.25)*.35*clamp(1.-D/260.,0.,1.);gl_FragColor=finish(c,wp,1.);return;}
 float ly=lay==PAINT?PLAIN:lay,sc=lay==GRASS?2.6:lay==SNOW?5.:lay==ASPH?3.2:4.;vec4 A,B;if(lay==GRATE){vec3 q=vec3(vu,lay);A=texture(ta,q);B=texture(tb,q).bgra;}else{A=tile(ta,p,ly,sc);B=tile(tb,p,ly,sc).bgra;}suppliedSurface(lay,p,A,B);
 vec3 c=pow(A.rgb,vec3(2.2))*tc*tc;float ro=B.r;vec3 nm=vec3(B.b*2.-1.,0.,1.-B.g*2.);if(lay==APRON||lay==ASPH)nm.xz*=.32;float nk=1.-smoothstep(12.,60.,D);vec3 N=normalize(vec3(nm.x*nk,1.,nm.z*nk));float hard=1.;
 if(lay==APRON){vec2 q=p/joint+vec2(.32,.18),jd=abs(fract(q)-.5);float w=max(fwidth(q.x),fwidth(q.y));float jt=smoothstep(.4965-w,.4990,max(jd.x,jd.y))*clamp(1.-w*6.,.0,1.);vec2 id=floor(q+.5);c*=(.80+.36*n1)*(.90+.18*n2)*(.90+.18*h2(id))*(1.-.62*jt);float st=smoothstep(.62,.80,fb(p*vec2(.30,.05)+20.));c*=1.-.22*st;}
 else if(lay==ASPH){c*=(.78+.42*n1)*(.90+.20*n2);float sm=abs(fract(p.x/3.6+.5)-.5);c*=1.-.28*smoothstep(.494,.4985,sm)*clamp(1.-D/90.,0.,1.);float cr=smoothstep(.030,.0,abs(fb(p*.21+31.)-.5))*smoothstep(.52,.72,n3);c*=1.-.35*cr*clamp(1.-D/50.,0.,1.);}
 else if(lay==PAINT){float wr=smoothstep(.60,.44,fb(p*5.3)*.62+n1*.30+.06);al=mix(1.,.30,1.-wr);c*=.80+.25*n2;hard=1.;}
 else if(lay==GRASS){c*=(.62+.62*n1)*(.72+.52*fb(p*.55+3.));c=mix(c,c*vec3(1.35,1.12,.62),smoothstep(.42,.70,n3)*.7);float fl=step(.9965,h2(floor(p*9.)))*step(.45,n1)*clamp(1.-D/30.,0.,1.)*step(3.5,joint);c=mix(c,vec3(.8),fl);hard=0.;N=normalize(N+vec3(n2-.5,0.,h2(floor(p*3.))-.5)*.25);}
 else if(lay==SNOW){c*=.84+.22*n2;hard=0.;N=normalize(N+vec3(ns(p*1.3)-.5,0.,ns(p*1.3+9.)-.5)*.5);}
 else if(lay==SOIL){c*=.7+.6*n1;hard=0.;}
 if(e<.999){float k=fb(p*1.1+2.)*.6+fb(p*4.7)*.4;float kk=k*.55+fb(p*9.3)*.45;float a2=smoothstep(.0,.30,e*1.25-kk*.95+.12);c*=mix(.62,1.,smoothstep(.3,1.,a2));al*=a2*.97;if(al<.01)discard;}
 float pd=smoothstep(.50,.66,fb(p*.17+vec2(3.7,1.2))*.72+n2*.16+.12*fb(p*.9))*hard*wet;float damp=hard*wet*(.45+.55*smoothstep(.25,.6,n1));c*=1.-.30*damp;c*=1.-.35*pd;
 float ao=vd.x*(surfaceReady>.5&&(lay==GRASS||lay==SOIL||lay==APRON||lay==ASPH)?mix(1.,B.a,.6):1.),nl=max(dot(N,sund),0.),s=shade(wp,vec3(0.,1.,0.))*weatherLight(wp);vec3 L=amb(N)*ao+vb+sunc*nl*s+lampc*vd.y*2.0;c*=L;
 if(hard>.5&&wet>.01&&reflon>.5){vec3 Nr=normalize(vec3(nm.x*nk*.16*(1.-pd),1.,nm.z*nk*.16*(1.-pd)));vec3 R=reflect(-V,Nr);R.y=abs(R.y);float F=.045+.955*pow(1.-max(dot(Nr,V),0.),4.6);float gl=mix(.40*damp*(1.-ro*.30),1.,pd);
  vec4 q=rm*vec4(wp,1.);vec2 u=q.xy/q.w+Nr.xz*vec2(.05,.10);float rg=mix(1.6+ro*3.5,.35,pd);vec4 r=vec4(0.);float jt=h2f(gl_FragCoord.xy+.5);for(int i=0;i<8;i++){float k=float(i)-4.+jt;r+=textureLod(refl,u+vec2((fract(jt*7.+float(i)*.618)-.5)*.004*rg,k*.0034*(.22+rg*.42)),.7+rg*.75);}r/=8.;vec3 sk=inv(skyc(normalize(vec3(R.x,R.y+.02,R.z)),1.5+rg));vec3 rc=mix(sk,r.rgb/max(r.a,.02),clamp(r.a,0.,1.));c=mix(c,rc,clamp(F*gl*1.25,0.,.92));}
 gl_FragColor=finish(c,wp,al);}`;
const DOME=`uniform float probe,farok,weatherTime,night,hdr;uniform vec2 weatherWind;uniform sampler2D far;`+SKY+`varying vec3 d;void main(){vec3 n=normalize(d);vec2 u=duv(n);float upper=smoothstep(.12,.45,n.y);u+=weatherWind*vec2(.000012,.0000045)*weatherTime*upper;vec3 c=textureLod(sky,u,0.).rgb;float e=degrees(asin(clamp(n.y,-1.,1.)));float k=smoothstep(27.,23.,e)*step(-3.,e)*farok;if(k>0.)c=mix(c,textureLod(far,vec2(atan(n.x,-n.z)/6.2831853+.5,(e+3.)/30.),0.).rgb,k);if(night>.001){float top=smoothstep(-.02,.25,n.y);vec3 dark=mix(vec3(.055,.075,.12),vec3(.008,.017,.038),smoothstep(0.,.9,n.y));vec2 star=floor(u*vec2(1700.,900.));float st=fract(sin(dot(star,vec2(12.9898,78.233)))*43758.5453);dark+=vec3(.45,.50,.6)*smoothstep(.9993,1.,st)*top;c=mix(c,mix(c*vec3(.12,.16,.24),dark,top),night);}if(probe>.5){vec3 l=inv(c);float m=dot(l,vec3(.3,.6,.1));c=l*(1.+1.4*smoothstep(.55,1.1,m));}else if(hdr>.5)c=inv(c);gl_FragColor=vec4(c,1.);}`;
let tex=null,layers=null,mset=null,materialFlight=null,materialRenderer=null,materialSize=0,materialEpoch=0;
/* Keep ownership of the array framebuffers as well as their textures. A new
   graphics context must release the old cache, and invalidate pending uploads. */
export const reset=()=>{
 materialEpoch++;materialFlight=null;materialRenderer=null;materialSize=0;
 for(const target of layers||[])target.dispose();layers=null;tex=null;
 for(const material of new Set([...Object.values(mset||{}),...Object.values(mat||{})]))material.dispose();
 mset=null;mat=null;uni.ta.value=uni.tb.value=null;
};
const img=(l,u,q)=>new Promise((ok,no)=>l.load(url(u),ok,undefined,no));
/* unpack the two material sheets into texture arrays on the graphics card */
async function materials(R,small){
 const S=small?256:512,G=6,N=27;
 if(materialRenderer===R&&materialSize===S){if(tex)return tex;if(materialFlight)return materialFlight;}
 else{if(materialRenderer)reset();materialRenderer=R;materialSize=S;}
 const epoch=materialEpoch;
 const pending=(async()=>{
  const l=new T.TextureLoader,loaded=await Promise.allSettled([img(l,D+'mat-a.webp'),img(l,D+'mat-b.webp')]);
  const sources=loaded.filter(r=>r.status==='fulfilled').map(r=>r.value),targets=[];
  const previousTarget=R.getRenderTarget?.()||null,ac=R.autoClear;let rendererTouched=false;
  try{
   if(epoch!==materialEpoch){const error=new Error('Obsolete base material upload');error.name='AbortError';throw error;}
   const failed=loaded.find(r=>r.status==='rejected');if(failed)throw failed.reason;
   for(const t of sources){
    t.colorSpace=T.NoColorSpace;t.generateMipmaps=false;t.minFilter=T.LinearFilter;
    const rt=new T.WebGLArrayRenderTarget(S,S,N,{depthBuffer:false,generateMipmaps:false,minFilter:T.LinearMipmapLinearFilter,magFilter:T.LinearFilter});targets.push(rt);
    rt.texture.wrapS=rt.texture.wrapT=T.RepeatWrapping;rt.texture.anisotropy=Math.min(small?4:8,R.capabilities.getMaxAnisotropy());rt.texture.colorSpace=T.NoColorSpace;
    const m=new T.ShaderMaterial({depthTest:false,depthWrite:false,toneMapped:false,uniforms:{t:{value:t},c:{value:new T.Vector2}},vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:`uniform sampler2D t;uniform vec2 c;varying vec2 v;void main(){vec2 q=(clamp(v,.5/512.,1.-.5/512.)+c)/${G}.;gl_FragColor=texture2D(t,q);}`}),q=new T.Mesh(new T.PlaneGeometry(2,2),m),s=new T.Scene,o=new T.OrthographicCamera(-1,1,1,-1,0,1);s.add(q);
    try{rendererTouched=true;R.autoClear=false;for(let i=0;i<N;i++){m.uniforms.c.value.set(i%G,G-1-Math.floor(i/G));rt.texture.generateMipmaps=i===N-1;R.setRenderTarget(rt,i);R.render(s,o);}}
    finally{m.dispose();q.geometry.dispose();}
   }
   layers=targets;tex=targets.map(rt=>rt.texture);return tex;
  }catch(error){for(const target of targets)target.dispose();throw error;}
  finally{if(rendererTouched){R.setRenderTarget(previousTarget);R.autoClear=ac;}for(const t of sources)t.dispose();}
 })();
 materialFlight=pending;
 try{return await pending;}finally{if(materialFlight===pending)materialFlight=null;}
}
async function unpack(id){const j=await fetch(url(D+id+'.json')).then(r=>{if(!r.ok)throw Error('base '+r.status);return r.json()}),b=atob(j.gz),n=b.length,u=new Uint8Array(n);for(let i=0;i<n;i++)u[i]=b.charCodeAt(i);const buf=await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();const h=new DataView(buf).getUint32(4,true);return{h:JSON.parse(new TextDecoder().decode(new Uint8Array(buf,8,h))),buf,o:8+h}}
export const uni={ta:{value:null},tb:{value:null},sky:{value:null},decal:{value:null},sund:{value:new T.Vector3(0,1,0)},sunc:{value:new T.Color},ambk:{value:1},fogk:{value:.002},shk:{value:1},dusk:{value:0},lit:{value:.6},shm:{value:new T.Matrix4},sh:{value:null},shs:{value:4096},lampc:{value:new T.Color('#ffbe7a')},probe:{value:0},night:{value:0},hdr:{value:0},far:{value:null},farok:{value:0},refl:{value:null},rm:{value:new T.Matrix4},wet:{value:.8},time:{value:0},weatherTime:{value:0},cloudCover:{value:.4},cloudShadow:{value:0},weatherWind:{value:new T.Vector2(.75,.27)},joint:{value:5},reflon:{value:1},cut:{value:new T.Vector4(1e4,0,0,1e4)}};
let mat=null;function shaders(){if(mat)return mat;const K={LEAF:'21.',MESH:'24.',GLASS:'18.',WATER:'50.',PAINT:'43.',PLAIN:'17.',GRASS:'11.',SNOW:'12.',SOIL:'13.',ASPH:'9.',APRON:'10.',GRATE:'26.'},mk=(f,o,d={})=>new T.ShaderMaterial({uniforms:uni,vertexShader:VS,fragmentShader:f,defines:{...K,...d},...o});
 const dep=(c,twoSided=false)=>new T.ShaderMaterial({uniforms:uni,defines:{...K,...(c?{CUT:1}:{})},side:(c||twoSided)?T.DoubleSide:T.FrontSide,vertexShader:VS,fragmentShader:'precision highp sampler2DArray;uniform sampler2DArray tb;varying vec3 wp,vn,tc,vb;varying vec2 vu;varying vec3 vd;flat varying float lay;void main(){\n#ifdef CUT\nif(texture(tb,vec3(vu,lay)).b<.42&&(lay==MESH||(lay>=LEAF&&lay<=LEAF+2.)))discard;\n#endif\ngl_FragColor=vec4(1.);}'});
 mat={solid:mk(FS,{}),hangar:mk(FS,{side:T.DoubleSide,transparent:false,depthWrite:true},{HANGAR_INTERIOR:1}),cut:mk(FS,{side:T.DoubleSide},{CUT:1}),ground:mk(GS,{}),over:mk(GS,{transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-6}),dep:dep(0),depc:dep(1),depHangar:dep(0,true),dome:new T.ShaderMaterial({uniforms:uni,side:T.BackSide,depthWrite:false,toneMapped:false,vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);}',fragmentShader:DOME}),
 halo:new T.ShaderMaterial({uniforms:{...uni,k:{value:.5},ph:{value:800}},transparent:true,depthWrite:false,toneMapped:false,blending:T.AdditiveBlending,vertexShader:'attribute float s;uniform float ph;uniform vec4 cut;varying float a;void main(){vec4 world=modelMatrix*vec4(position,1.);vec4 p=viewMatrix*world;float d=max(.01,-p.z);p.xyz*=1.-min(.5,.15/d);gl_Position=projectionMatrix*p;gl_PointSize=min(260.,s*ph*3.4/d);a=s*exp(-d*.0045)*smoothstep(1.,6.,d)*step(world.y,cut.x)*step(dot(world.xz,cut.yz),cut.w);}',fragmentShader:'uniform float k;uniform vec3 lampc;varying float a;void main(){float r=length(gl_PointCoord-.5)*2.;float g=exp(-r*r*5.)*.42+exp(-r*r*60.)*.7;gl_FragColor=vec4(lampc*g*k*a*max(0.,1.-r),1.);}'})};return mat}
/* where crates, carts and trucks stand on the open apron, on a half-metre grid: the camera uses it to stay in front of them */
function props(solids,b){const c=.5,x0=b[0]-4,z0=b[2]-4,w=Math.ceil((b[1]-b[0]+8)/c),d=Math.ceil((b[3]-b[2]+8)/c),h=new Float32Array(w*d),v=new T.Vector3,M=new T.Matrix4;for(const q of solids){const P=q.geometry.attributes.position,I=q.geometry.index,n=I.count,k=q.isInstancedMesh?q.count:1;if(!q.isInstancedMesh)q.updateMatrix();for(let j=0;j<k;j++){if(q.isInstancedMesh)q.getMatrixAt(j,M);else M.copy(q.matrix);const o=M.elements;if(q.isInstancedMesh&&(o[12]<x0||o[12]>b[1]+4||o[14]<z0||o[14]>b[3]+4))continue;for(let i=0;i<n;i+=3){let ax=1e9,bx=-1e9,az=1e9,bz=-1e9,ay=1e9,by=-1e9;for(let e=0;e<3;e++){v.fromBufferAttribute(P,I.getX(i+e)).applyMatrix4(M);ax=Math.min(ax,v.x);bx=Math.max(bx,v.x);az=Math.min(az,v.z);bz=Math.max(bz,v.z);ay=Math.min(ay,v.y);by=Math.max(by,v.y)}if(by<.8||by>5||ay>3.5||bx-ax>9||bz-az>9||bx<x0||ax>b[1]+4||bz<z0||az>b[3]+4)continue;for(let X=Math.max(0,Math.floor((ax-x0)/c));X<=Math.min(w-1,(bx-x0)/c);X++)for(let Z=Math.max(0,Math.floor((az-z0)/c));Z<=Math.min(d-1,(bz-z0)/c);Z++)if(by>h[Z*w+X])h[Z*w+X]=by}}}
 /* poles, wires and fence posts are thinner than three cells and are left out */const r=new Float32Array(w*d);for(let z=0;z<d-2;z++)for(let x=0;x<w-2;x++){let m=9;for(let i=0;i<9;i++)m=Math.min(m,h[(z+(i/3|0))*w+x+i%3]);if(m>.8)for(let i=0;i<9;i++){const q=(z+(i/3|0))*w+x+i%3;r[q]=Math.max(r[q],h[q])}}
 return(x,z)=>{const X=Math.floor((x-x0)/c),Z=Math.floor((z-z0)/c);return X<0||Z<0||X>=w||Z>=d?0:r[Z*w+X]}}
/* Base materials are shared. A staged load may bake its shadow synchronously,
   but must not change the displayed base while optional geometry is loading. */
const BASE_STATE_KEYS=['ta','tb','sky','far','farok','decal','sund','sunc','ambk','fogk','shk','dusk','lit','lampc','wet','refl','joint','sh','shs','shm','night','hdr'];
const BASE_STATE_OBJECTS=new Set(['sund','sunc','lampc','shm']);
function captureBaseState(M){const state={halo:M.halo.uniforms.k.value};for(const key of BASE_STATE_KEYS){const value=uni[key].value;state[key]=BASE_STATE_OBJECTS.has(key)?value.clone():value;}return state;}
function applyBaseState(state,M){for(const key of BASE_STATE_KEYS){if(BASE_STATE_OBJECTS.has(key))uni[key].value.copy(state[key]);else uni[key].value=state[key];}M.halo.uniforms.k.value=state.halo;}
/* build one base; activate() commits its lighting after async refinements finish. */
export async function load(id,R,refl,small,isCurrent=()=>true){const B=BASES[id],l=new T.TextureLoader,big=!small&&R.capabilities.maxTextureSize>=8192,loaded=await Promise.allSettled([materials(R,small),unpack(id),img(l,D+(B.sk||id)+'-sky.webp'),big?img(l,D+(B.sk||id)+'-far.webp').catch(()=>null):null]);
 const failed=loaded.find(r=>r.status==='rejected');if(failed){for(const i of [2,3])if(loaded[i].status==='fulfilled')loaded[i].value?.dispose();throw failed.reason;}
 const [t,file,sky,far]=loaded.map(r=>r.value),{h,buf,o}=file;let dc=null;try{dc=h.meta.decal?await img(l,D+h.meta.decal+'-decal.webp'):null;}catch(error){sky.dispose();far?.dispose();throw error;}
 /* A newer location may have won while the last texture was loading. Keep its shared lighting intact. */
 if(!isCurrent()){sky.dispose();far?.dispose();dc?.dispose();return null}
 const M=mset||(mset=shaders()),g=new T.Group,solids=[],floors=[],mA=new T.Matrix4,ax=new T.Vector3(0,1,0),qu=new T.Quaternion,ps=new T.Vector3,sv=new T.Vector3;
 sky.colorSpace=T.NoColorSpace;sky.wrapS=T.RepeatWrapping;sky.minFilter=T.LinearMipmapLinearFilter;sky.generateMipmaps=true;if(far){far.colorSpace=T.NoColorSpace;far.wrapS=T.RepeatWrapping;far.generateMipmaps=false;far.minFilter=T.LinearFilter}if(dc){dc.colorSpace=T.NoColorSpace;dc.anisotropy=8;dc.minFilter=T.LinearMipmapLinearFilter}
 for(const p of h.p){const n=p.n,v=o+p.v,G=new T.BufferGeometry;G.setAttribute('position',new T.BufferAttribute(new Int16Array(buf,v,n*4),4));G.setAttribute('normal',new T.BufferAttribute(new Int8Array(buf,v+n*8,n*4),4,true));G.setAttribute('uv',new T.BufferAttribute(new Int16Array(buf,v+n*12,n*2),2));G.setAttribute('dat',new T.BufferAttribute(new Uint8Array(buf,v+n*16,n*4),4,true));G.setAttribute('tin',new T.BufferAttribute(new Uint8Array(buf,v+n*20,n*4),4,true));G.setAttribute('bnc',new T.BufferAttribute(new Uint8Array(buf,v+n*24,n*4),4,true));G.setIndex(new T.BufferAttribute(p.big?new Uint32Array(buf,o+p.x,p.i):new Uint16Array(buf,o+p.x,p.i),1));
  const hangarShell=!p.g&&!p.cut&&isHangarShell(p.id),m=p.g?(p.g===1?M.ground:M.over):p.cut?M.cut:hangarShell?M.hangar:M.solid;G.computeBoundingBox();G.computeBoundingSphere();
  const batches=p.inst?spatialBins(p.inst,id==='highland'?48:120):[null];
  for(const instances of batches){let q;if(instances){q=new T.InstancedMesh(G,m,instances.length);instances.forEach(([x,y,z,r,k],i)=>q.setMatrixAt(i,mA.compose(ps.set(x,y,z),qu.setFromAxisAngle(ax,r),sv.setScalar(k*p.sc))));q.instanceMatrix.needsUpdate=true;q.computeBoundingBox();q.computeBoundingSphere()}else{q=new T.Mesh(G,m);q.scale.set(p.sc,p.sy,p.sc)}
   q.frustumCulled=true;q.raycast=()=>{};q.renderOrder=p.g===2?-1:p.g===1?-2:-3;q.userData.cut=p.cut;q.userData.hangarShell=hangarShell;q.userData.basePart=p.id;q.userData.baseAssetId=p.id;q.userData.baseScale=p.sc;q.userData.baseLayer=p.g||0;(p.g?floors:solids).push(q);g.add(q)}}
 const H=new T.BufferGeometry,fixtureLights=createFixtureLights({group:g,solids,metadata:h.lamps,geometry:H}),L=fixtureLights.lamps,hl=new T.Points(H,M.halo);hl.frustumCulled=false;hl.renderOrder=4;hl.raycast=()=>{};g.add(hl);
 const dome=new T.Mesh(new T.SphereGeometry(1800,48,32),M.dome);dome.frustumCulled=false;dome.renderOrder=-9;dome.raycast=()=>{};g.add(dome);
 const U=uni,s=2048,rt=new T.WebGLRenderTarget(s,s,{depthBuffer:true,minFilter:T.NearestFilter,magFilter:T.NearestFilter,generateMipmaps:false});rt.depthTexture=new T.DepthTexture(s,s,T.UnsignedIntType);
 const geometrySet=new Set([...solids,...floors].map(q=>q.geometry)),packedMeshes=new Set([...solids,...floors,dome,hl]),depthMaterials=new Map,hiddenDepth=new T.MeshDepthMaterial({visible:false});
 const renderStats={sourceParts:h.p.length,drawBatches:solids.length+floors.length,sharedGeometries:geometrySet.size,shadowSize:s,shadowCasterGroups:0,shadowCasterMeshes:0,shadowBakes:0};
 let disposed=false,baseState=null,shadowCasters=[];
 const within=(object,parent)=>{for(let p=object;p;p=p.parent)if(p===parent)return true;return false;};
 const shown=object=>{for(let p=object;p;p=p.parent)if(!p.visible)return false;return true;};
 function releaseDepthMaterial(material){material.map=material.alphaMap=material.displacementMap=null;material.clippingPlanes=null;material.dispose();}
 function clearDepthMaterials(){for(const material of depthMaterials.values())releaseDepthMaterial(material);depthMaterials.clear();}
 function setShadowCasters(groups=[]){
  if(disposed)return false;
  const unique=[...new Set((Array.isArray(groups)?groups:[groups]).filter(object=>object?.isObject3D&&!within(object,g)&&!within(g,object)))];
  const next=unique.filter(object=>!unique.some(parent=>parent!==object&&within(object,parent)));
  if(next.length===shadowCasters.length&&next.every((object,index)=>object===shadowCasters[index]))return false;
  shadowCasters=next;renderStats.shadowCasterGroups=next.length;
  // The base may outlive a tour. Do not keep its released maps alive through
  // cached depth variants after the registered activity groups are removed.
  clearDepthMaterials();return true;
 }
 function depthFor(source){
  if(!source||source.visible===false)return hiddenDepth;
  let depth=depthMaterials.get(source);
  if(!depth){depth=new T.MeshDepthMaterial;depth.name='base-ground-shadow-depth';depthMaterials.set(source,depth);}
  const alphaTest=source.alphaToCoverage?.5:source.alphaTest||0,map=alphaTest>0||source.alphaHash?source.map||null:null,alphaMap=source.alphaMap||null;
  const side=source.shadowSide??([T.BackSide,T.FrontSide,T.DoubleSide][source.side]??T.FrontSide),clipping=source.clipShadows?source.clippingPlanes:null;
  const signature=[source.version,map?.id,map?.channel,alphaMap?.id,alphaMap?.channel,alphaTest>0,!!source.alphaHash,side,source.displacementMap?.id,source.displacementMap?.channel,clipping?.length||0,!!source.clipIntersection].join(':');
  Object.assign(depth,{map,alphaMap,alphaTest,alphaHash:!!source.alphaHash,side,opacity:source.opacity??1,wireframe:!!source.wireframe,
   wireframeLinewidth:source.wireframeLinewidth||1,displacementMap:source.displacementMap||null,displacementScale:source.displacementScale??1,displacementBias:source.displacementBias||0,
   clipShadows:!!source.clipShadows,clippingPlanes:clipping||null,clipIntersection:!!source.clipIntersection});
  if(depth.userData.shadowSignature!==signature){depth.userData.shadowSignature=signature;depth.needsUpdate=true;}
  return depth;
 }
 const dispose=()=>{if(disposed)return;disposed=true;shadowCasters=[];renderStats.shadowCasterGroups=renderStats.shadowCasterMeshes=0;clearDepthMaterials();hiddenDepth.dispose();fixtureLights.dispose();geometrySet.forEach(G=>G.dispose());[...solids,...floors].forEach(q=>q.dispose?.());H.dispose();dome.geometry.dispose();for(const [key,texture] of [['sky',sky],['far',far],['decal',dc],['sh',rt.depthTexture]]){if(texture&&U[key].value===texture){U[key].value=null;if(key==='far')U.farok.value=0;}}sky.dispose();far?.dispose();dc?.dispose();rt.depthTexture.dispose();rt.dispose();};
 function bakeShadow({center=[0,0,-22],extent=95}={}){if(disposed)return false;
  const focus=center?.isVector3?center:new T.Vector3(...center),c=new T.OrthographicCamera(-extent,extent,extent*.8,-extent*.8,10,900),d=U.sund.value;c.position.copy(focus).addScaledVector(d,440);c.lookAt(focus);c.updateMatrixWorld();
  const keep=solids.map(q=>q.material),solidVisibility=solids.map(q=>q.visible),floorVisibility=floors.map(q=>q.visible),haloVisible=hl.visible,domeVisible=dome.visible;
  const sc=new T.Scene,ac=R.autoClear,shadowEnabled=R.shadowMap?.enabled,previousTarget=R.getRenderTarget?.()??null,previousFace=R.getActiveCubeFace?.()??0,previousMip=R.getActiveMipmapLevel?.()??0;
  const candidates=shadowCasters.filter(object=>object.parent&&shown(object)&&!within(object,g)&&!within(g,object));
  const roots=[g,...candidates.filter(object=>!candidates.some(parent=>parent!==object&&within(object,parent)))],transforms=[],parents=new Map,staged=[],usedDepths=new Set;let meshCount=0;
  try{
   // Collect complete world transforms before removing any parent. No
   // decomposition is used, so nested rotated/non-uniform scales keep shear.
   for(const object of roots){
    object.updateWorldMatrix(true,true);
    if(object.parent&&!parents.has(object.parent))parents.set(object.parent,object.parent.children.slice());
    transforms.push({object,parent:object.parent,matrix:object.matrix.clone(),world:object.matrixWorld.clone(),auto:object.matrixAutoUpdate,worldAuto:object.matrixWorldAutoUpdate,needs:object.matrixWorldNeedsUpdate});
   }
   for(const root of roots)root.traverseVisible(object=>{
    if(packedMeshes.has(object)||!object.material)return;
    const original=object.material,list=Array.isArray(original)?original:[original],casts=object.isMesh&&object.castShadow&&list.some(material=>material&&material.visible!==false);
    const forMaterial=source=>{if(!casts||!source||source.visible===false)return hiddenDepth;if(object.customDepthMaterial)return object.customDepthMaterial;usedDepths.add(source);return depthFor(source);};
    const depth=Array.isArray(original)?list.map(forMaterial):forMaterial(original);
    staged.push({object,material:original,before:object.onBeforeRender,after:object.onAfterRender,ownBefore:Object.hasOwn(object,'onBeforeRender'),ownAfter:Object.hasOwn(object,'onAfterRender')});object.material=depth;
    if(casts){
     meshCount++;
     // Renderer render items retain the depth argument. Keeping the source
     // material on the object during callbacks also preserves custom wind
     // compilers that read object.material.userData.windUniforms.
     object.onBeforeRender=function(renderer,scene,camera,geometry,material,group){object.material=original;object.onBeforeShadow(renderer,object,camera,camera,geometry,material,group);};
     object.onAfterRender=function(renderer,scene,camera,geometry,material,group){try{object.onAfterShadow(renderer,object,camera,camera,geometry,material,group);}finally{object.material=depth;}};
    }
   });
   solids.forEach(q=>{q.material=q.userData.cut?M.depc:q.userData.hangarShell?M.depHangar:M.dep;if(!B.x&&(q.userData.basePart==='fence'||/flag/.test(q.userData.basePart||'')))q.visible=false;});floors.forEach(f=>f.visible=false);hl.visible=dome.visible=false;
   for(const state of transforms){state.object.matrix.copy(state.world);state.object.matrixAutoUpdate=false;state.object.matrixWorldNeedsUpdate=true;sc.add(state.object);}
   sc.updateMatrixWorld(true);R.autoClear=true;if(R.shadowMap)R.shadowMap.enabled=false;R.setRenderTarget(rt);R.render(sc,c);
  }finally{
   try{R.setRenderTarget(previousTarget,previousFace,previousMip);}
   finally{
    R.autoClear=ac;if(R.shadowMap)R.shadowMap.enabled=shadowEnabled;
    for(const state of staged){state.object.material=state.material;if(state.ownBefore)state.object.onBeforeRender=state.before;else delete state.object.onBeforeRender;if(state.ownAfter)state.object.onAfterRender=state.after;else delete state.object.onAfterRender;}
    for(const state of transforms){
     const object=state.object;object.removeFromParent();state.parent?.add(object);object.matrix.copy(state.matrix);object.matrixWorld.copy(state.world);object.matrixAutoUpdate=state.auto;object.matrixWorldAutoUpdate=state.worldAuto;object.matrixWorldNeedsUpdate=state.needs;
    }
    for(const [parent,children]of parents){const order=new Map(children.map((object,index)=>[object,index]));parent.children.sort((a,b)=>(order.get(a)??Infinity)-(order.get(b)??Infinity));}
    solids.forEach((q,i)=>{q.material=keep[i];q.visible=solidVisibility[i];});floors.forEach((f,i)=>f.visible=floorVisibility[i]);hl.visible=haloVisible;dome.visible=domeVisible;
    for(const [source,depth]of depthMaterials)if(!usedDepths.has(source)){releaseDepthMaterial(depth);depthMaterials.delete(source);}
   }
  }
  renderStats.shadowCasterMeshes=meshCount;renderStats.shadowBakes++;
  U.shm.value.set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);U.sh.value=rt.depthTexture;
  return true;
 }
 const previousState=captureBaseState(M);
 try{
  U.ta.value=t[0];U.tb.value=t[1];U.sky.value=sky;U.far.value=far;U.farok.value=far?1:0;U.decal.value=dc;U.sund.value.set(...B.sun).normalize();U.sunc.value.set(B.sc).multiplyScalar(B.si);U.ambk.value=B.amb;U.fogk.value=B.fog;U.shk.value=B.si>1.8||id==='crows-rest-dusk'?1:0;U.dusk.value=id.endsWith('dusk')?1:0;U.lit.value=B.lit??(B.si>1.8?.16:.55);U.lampc.value.set(B.lc||'#ffbe7a');U.wet.value=B.wet;U.refl.value=refl;M.halo.uniforms.k.value=B.halo;U.joint.value=h.meta.joint||5;U.sh.value=null;U.shs.value=s;
  U.night.value=0;U.hdr.value=0;bakeShadow();baseState=captureBaseState(M);
 }catch(error){dispose();throw error;}
 finally{applyBaseState(previousState,M);}
 /* Static buildings and vegetation never need their local matrices recomposed
    each frame. GPU shaders continue to animate water/weather independently. */
 g.updateMatrixWorld(true);g.traverse(q=>{q.matrixAutoUpdate=false;});
 return{g,solids,floors,dome,hl,lamps:L,fixtureLights,meta:h.meta,B,top:props(solids,h.meta.b),renderStats,activate(){if(!disposed)applyBaseState(baseState,M);},bakeShadow,setShadowCasters,
 setLighting({direction=B.sun,color=B.sc,strength=B.si,ambient=B.amb,night=0,lamps=B.lit??.5,halo=B.halo}={}){if(disposed)return;U.sund.value.fromArray(direction).normalize();U.sunc.value.set(color).multiplyScalar(strength);U.ambk.value=ambient;U.night.value=night;U.dusk.value=night>.2?1:0;U.lit.value=lamps;U.shk.value=1;M.halo.uniforms.k.value=halo;bakeShadow({extent:130});baseState=captureBaseState(M);},dispose}}
