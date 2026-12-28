/* Illustrative 3D incompressible airflow, not an engineering-certified CFD tool.
   A staggered MAC grid uses semi-Lagrangian advection, a pressure Poisson solve,
   solid-face no-through conditions and a fixed, CFL-bounded simulation step.
   The sparse obstacle mask is supplied by the host; it is not a surface mesh.
   Numerical approach: https://www.dgp.toronto.edu/public_user/stam/reality/Research/pdf/ns.pdf
   This module is importable in Node for numerical tests as well as in a Worker. */
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const vec=v=>Array.isArray(v)?v:[v?.x||0,v?.y||0,v?.z||0];
export function normalizeFlowDimensions(dims=[28,16,36]){const result=[0,1,2].map(i=>clamp(Math.round(Number(dims?.[i])||12),8,56));while(result.reduce((a,b)=>a*b,1)>60000){const largest=result.indexOf(Math.max(...result));result[largest]--;}return result;}

export class AirflowSolver {
  constructor({dims=[28,16,36],bounds={min:[-50,0,-60],max:[50,45,60]},direction=[1,0,.25],speed=6,solid=null,iterations=32,dt=1/30,viscosity=.045}={}){
    this.dims=normalizeFlowDimensions(dims);
    [this.nx,this.ny,this.nz]=this.dims;this.count=this.nx*this.ny*this.nz;
    const min=vec(bounds.min),max=vec(bounds.max);this.bounds={min:min.map(Number),max:max.map(Number)};
    if(![...min,...max].every(Number.isFinite)||max.some((v,i)=>v-min[i]<1))throw new RangeError('Airflow domain must have finite, positive metre dimensions');
    this.h=this.dims.map((n,i)=>(max[i]-min[i])/n);this.inverseH=this.h.map(v=>1/v);this.iterations=clamp(Math.round(iterations),12,80);this.fixedDt=clamp(Number(dt)||1/30,.005,.05);this.viscosity=clamp(Number(viscosity)||0,0,.5);
    this.solid=new Uint8Array(this.count);if(solid){if(solid.length!==this.count)throw new RangeError('Obstacle mask size does not match the grid');for(let i=0;i<this.count;i++)this.solid[i]=solid[i]?1:0;}
    this.u=new Float32Array((this.nx+1)*this.ny*this.nz);this.v=new Float32Array(this.nx*(this.ny+1)*this.nz);this.w=new Float32Array(this.nx*this.ny*(this.nz+1));
    this.u0=new Float32Array(this.u.length);this.v0=new Float32Array(this.v.length);this.w0=new Float32Array(this.w.length);this.p=new Float32Array(this.count);this.p0=new Float32Array(this.count);this.div=new Float32Array(this.count);
    this.time=0;this.steps=0;this.metrics={divergenceBefore:0,divergenceAfter:0,maxSpeed:0,fluidCells:0,solidCells:0};
    this.setWind({direction,speed});this.u.fill(this.wind[0]);this.v.fill(this.wind[1]);this.w.fill(this.wind[2]);this.boundaries();
    this.metrics.solidCells=this.solid.reduce((a,b)=>a+b,0);this.metrics.fluidCells=this.count-this.metrics.solidCells;
  }
  index(x,y,z){return x+this.nx*(y+this.ny*z);}
  ui(x,y,z){return x+(this.nx+1)*(y+this.ny*z);}
  vi(x,y,z){return x+this.nx*(y+(this.ny+1)*z);}
  wi(x,y,z){return x+this.nx*(y+this.ny*z);}
  blocked(x,y,z){return x>=0&&y>=0&&z>=0&&x<this.nx&&y<this.ny&&z<this.nz&&!!this.solid[this.index(x,y,z)];}
  setWind({direction=this.wind||[1,0,0],speed=this.speed||6}={}){
    const d=vec(direction),length=Math.hypot(d[0],d[2])||1;this.speed=clamp(Number(speed)||0,0,25);this.wind=[d[0]/length*this.speed,0,d[2]/length*this.speed];
    const diffusionLimit=this.viscosity>0?.42/(this.viscosity*this.inverseH.reduce((sum,v)=>sum+v*v,0)):Infinity;
    this.dt=Math.min(this.fixedDt,.45*Math.min(...this.h)/Math.max(1,this.speed),diffusionLimit);
  }
  boundaries(){
    const {nx,ny,nz,u,v,w,wind}=this;
    for(let z=0;z<nz;z++)for(let y=0;y<ny;y++)for(let x=0;x<=nx;x++){const i=this.ui(x,y,z);if(this.blocked(x-1,y,z)||this.blocked(x,y,z))u[i]=0;else if(x===0||x===nx)u[i]=wind[0];}
    for(let z=0;z<nz;z++)for(let y=0;y<=ny;y++)for(let x=0;x<nx;x++){const i=this.vi(x,y,z);if(this.blocked(x,y-1,z)||this.blocked(x,y,z)||y===0||y===ny)v[i]=0;}
    for(let z=0;z<=nz;z++)for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){const i=this.wi(x,y,z);if(this.blocked(x,y,z-1)||this.blocked(x,y,z))w[i]=0;else if(z===0||z===nz)w[i]=wind[2];}
  }
  interpolate(data,sx,sy,sz,x,y,z){
    x=clamp(x,0,sx-1);y=clamp(y,0,sy-1);z=clamp(z,0,sz-1);const ax=Math.floor(x),ay=Math.floor(y),az=Math.floor(z),bx=Math.min(ax+1,sx-1),by=Math.min(ay+1,sy-1),bz=Math.min(az+1,sz-1),fx=x-ax,fy=y-ay,fz=z-az;
    const at=(X,Y,Z)=>data[X+sx*(Y+sy*Z)],c00=at(ax,ay,az)*(1-fx)+at(bx,ay,az)*fx,c10=at(ax,by,az)*(1-fx)+at(bx,by,az)*fx,c01=at(ax,ay,bz)*(1-fx)+at(bx,ay,bz)*fx,c11=at(ax,by,bz)*(1-fx)+at(bx,by,bz)*fx;
    return (c00*(1-fy)+c10*fy)*(1-fz)+(c01*(1-fy)+c11*fy)*fz;
  }
  velocity(x,y,z,old=false){
    const {nx,ny,nz}=this;
    return [this.interpolate(old?this.u0:this.u,nx+1,ny,nz,x,y-.5,z-.5),this.interpolate(old?this.v0:this.v,nx,ny+1,nz,x-.5,y,z-.5),this.interpolate(old?this.w0:this.w,nx,ny,nz+1,x-.5,y-.5,z)];
  }
  advect(){
    const {nx,ny,nz,dt,h,u,v,w}=this;this.u0.set(u);this.v0.set(v);this.w0.set(w);
    const sample=(component,x,y,z)=>{
      const velocity=this.velocity(x,y,z,true),bx=x-velocity[0]*dt/h[0],by=y-velocity[1]*dt/h[1],bz=z-velocity[2]*dt/h[2];
      if(this.blocked(Math.floor(bx),Math.floor(by),Math.floor(bz)))return 0;
      if(component===0)return this.interpolate(this.u0,nx+1,ny,nz,bx,by-.5,bz-.5);
      if(component===1)return this.interpolate(this.v0,nx,ny+1,nz,bx-.5,by,bz-.5);
      return this.interpolate(this.w0,nx,ny,nz+1,bx-.5,by-.5,bz);
    };
    for(let z=0;z<nz;z++)for(let y=0;y<ny;y++)for(let x=1;x<nx;x++)u[this.ui(x,y,z)]=sample(0,x,y+.5,z+.5);
    for(let z=0;z<nz;z++)for(let y=1;y<ny;y++)for(let x=0;x<nx;x++)v[this.vi(x,y,z)]=sample(1,x+.5,y,z+.5);
    for(let z=1;z<nz;z++)for(let y=0;y<ny;y++)for(let x=0;x<nx;x++)w[this.wi(x,y,z)]=sample(2,x+.5,y+.5,z);
    if(this.viscosity>0){
      const weight=this.viscosity*dt,inv=this.inverseH.map(v=>v*v);
      const diffuse=(data,copy,sx,sy,sz)=>{copy.set(data);for(let z=1;z<sz-1;z++)for(let y=1;y<sy-1;y++)for(let x=1;x<sx-1;x++){const i=x+sx*(y+sy*z),c=copy[i],lap=(copy[i-1]+copy[i+1]-2*c)*inv[0]+(copy[i-sx]+copy[i+sx]-2*c)*inv[1]+(copy[i-sx*sy]+copy[i+sx*sy]-2*c)*inv[2];data[i]=c+weight*lap;}};
      diffuse(u,this.u0,nx+1,ny,nz);diffuse(v,this.v0,nx,ny+1,nz);diffuse(w,this.w0,nx,ny,nz+1);
    }
    this.boundaries();
  }
  divergence(){
    const {nx,ny,nz,u,v,w,div}=this,[ix,iy,iz]=this.inverseH;let square=0,cells=0;
    for(let z=0;z<nz;z++)for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){const i=this.index(x,y,z);if(this.solid[i]){div[i]=0;continue;}const d=(u[this.ui(x+1,y,z)]-u[this.ui(x,y,z)])*ix+(v[this.vi(x,y+1,z)]-v[this.vi(x,y,z)])*iy+(w[this.wi(x,y,z+1)]-w[this.wi(x,y,z)])*iz;div[i]=d;square+=d*d;cells++;}
    return Math.sqrt(square/Math.max(1,cells));
  }
  project(){
    const {nx,ny,nz,dt,solid,div}=this,coeff=this.inverseH.map(v=>v*v);this.metrics.divergenceBefore=this.divergence();this.p.fill(0);this.p0.fill(0);
    for(let iteration=0;iteration<this.iterations;iteration++){
      const source=this.p,target=this.p0;
      for(let z=0;z<nz;z++)for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){
        const i=this.index(x,y,z);if(solid[i]){target[i]=0;continue;}let sum=0,weight=0;
        if(x>0&&!solid[i-1]){sum+=source[i-1]*coeff[0];weight+=coeff[0];}if(x<nx-1&&!solid[i+1]){sum+=source[i+1]*coeff[0];weight+=coeff[0];}
        if(y>0&&!solid[i-nx]){sum+=source[i-nx]*coeff[1];weight+=coeff[1];}if(y<ny-1&&!solid[i+nx]){sum+=source[i+nx]*coeff[1];weight+=coeff[1];}
        if(z>0&&!solid[i-nx*ny]){sum+=source[i-nx*ny]*coeff[2];weight+=coeff[2];}if(z<nz-1&&!solid[i+nx*ny]){sum+=source[i+nx*ny]*coeff[2];weight+=coeff[2];}
        target[i]=weight?(sum-div[i]/dt)/weight:0;
      }
      this.p=target;this.p0=source;
    }
    const p=this.p;
    for(let z=0;z<nz;z++)for(let y=0;y<ny;y++)for(let x=1;x<nx;x++)if(!this.blocked(x-1,y,z)&&!this.blocked(x,y,z))this.u[this.ui(x,y,z)]-=dt*(p[this.index(x,y,z)]-p[this.index(x-1,y,z)])/this.h[0];
    for(let z=0;z<nz;z++)for(let y=1;y<ny;y++)for(let x=0;x<nx;x++)if(!this.blocked(x,y-1,z)&&!this.blocked(x,y,z))this.v[this.vi(x,y,z)]-=dt*(p[this.index(x,y,z)]-p[this.index(x,y-1,z)])/this.h[1];
    for(let z=1;z<nz;z++)for(let y=0;y<ny;y++)for(let x=0;x<nx;x++)if(!this.blocked(x,y,z-1)&&!this.blocked(x,y,z))this.w[this.wi(x,y,z)]-=dt*(p[this.index(x,y,z)]-p[this.index(x,y,z-1)])/this.h[2];
    this.boundaries();this.metrics.divergenceAfter=this.divergence();
  }
  step(count=1){for(let k=0;k<clamp(Math.floor(count),1,6);k++){this.advect();this.project();this.time+=this.dt;this.steps++;}return this.metrics;}
  sampleWorld(point){const p=vec(point),q=p.map((v,i)=>(v-this.bounds.min[i])/this.h[i]);if(q.some((v,i)=>v<0||v>this.dims[i])||this.blocked(...q.map(Math.floor)))return [0,0,0];return this.velocity(...q);}
  streamlines({lines=48,steps=38}={}){
    const points=[],speeds=[],{min,max}=this.bounds,d=this.wind,length=Math.hypot(d[0],d[2])||1,forward=[d[0]/length,0,d[2]/length],side=[-forward[2],0,forward[0]],center=min.map((v,i)=>(v+max[i])/2),span=Math.min(max[0]-min[0],max[2]-min[2]),upstream=Math.max(max[0]-min[0],max[2]-min[2])*.37,ds=Math.min(...this.h)*.65;
    for(let line=0;line<lines;line++){
      const across=((line%12)/11-.5)*span*.90,level=Math.floor(line/12),p=[center[0]-forward[0]*upstream+side[0]*across,min[1]+(max[1]-min[1])*(.10+level*.18),center[2]-forward[2]*upstream+side[2]*across];
      for(let k=0;k<steps;k++){const v=this.sampleWorld(p),speed=Math.hypot(...v);if(speed<.02)break;const mid=p.map((x,i)=>x+v[i]/speed*ds*.5),vm=this.sampleWorld(mid),sm=Math.hypot(...vm);if(sm<.02)break;const next=p.map((x,i)=>x+vm[i]/sm*ds);if(next.some((v,i)=>v<=min[i]||v>=max[i]))break;const q=next.map((v,i)=>Math.floor((v-min[i])/this.h[i]));if(this.blocked(...q))break;points.push(...p,...next);speeds.push((speed+sm)*.5);for(let i=0;i<3;i++)p[i]=next[i];}
    }
    return {segments:new Float32Array(points),speeds:new Float32Array(speeds)};
  }
  snapshot(){
    const velocity=new Float32Array(this.count*3);let max=0;
    for(let z=0;z<this.nz;z++)for(let y=0;y<this.ny;y++)for(let x=0;x<this.nx;x++){const i=this.index(x,y,z);if(this.solid[i])continue;const v=[(this.u[this.ui(x,y,z)]+this.u[this.ui(x+1,y,z)])*.5,(this.v[this.vi(x,y,z)]+this.v[this.vi(x,y+1,z)])*.5,(this.w[this.wi(x,y,z)]+this.w[this.wi(x,y,z+1)])*.5];velocity.set(v,i*3);max=Math.max(max,Math.hypot(...v));}
    this.metrics.maxSpeed=max;return {dims:this.dims.slice(),bounds:this.bounds,velocity,pressure:this.p.slice(),time:this.time,steps:this.steps,dt:this.dt,wind:this.wind.slice(),metrics:{...this.metrics},...this.streamlines()};
  }
}

// Finite-volume obstacle cells are deliberately coarse axis-aligned envelopes.
export function makeObstacleMask({dims=[28,16,36],bounds,boxes=[]}){
  const [nx,ny,nz]=dims,min=vec(bounds.min),max=vec(bounds.max),h=dims.map((n,i)=>(max[i]-min[i])/n),mask=new Uint8Array(nx*ny*nz);
  for(const entry of boxes){const lo=vec(entry.min||entry.box?.min),hi=vec(entry.max||entry.box?.max);if(![...lo,...hi].every(Number.isFinite))continue;const a=lo.map((v,i)=>clamp(Math.floor((v-min[i])/h[i]),0,dims[i]-1)),b=hi.map((v,i)=>clamp(Math.floor((v-min[i])/h[i]),0,dims[i]-1));if(hi.some((v,i)=>v<min[i])||lo.some((v,i)=>v>max[i]))continue;for(let z=a[2];z<=b[2];z++)for(let y=a[1];y<=b[1];y++)for(let x=a[0];x<=b[0];x++)mask[x+nx*(y+ny*z)]=1;}
  return mask;
}

if(typeof WorkerGlobalScope!=='undefined'&&globalThis instanceof WorkerGlobalScope){
  let solver=null,session=0;
  globalThis.onmessage=event=>{const message=event.data||{};try{
    if(message.type==='init'){session=message.session;const config={...message.config};config.dims=normalizeFlowDimensions(config.dims);if(config.boxes&&!config.solid)config.solid=makeObstacleMask(config);solver=new AirflowSolver(config);solver.project();}
    else if(!solver||message.session!==session)return;
    else if(message.type==='wind')solver.setWind(message.wind);
    else if(message.type==='step')solver.step(message.count||2);
    else if(message.type==='dispose'){solver=null;globalThis.close();return;}
    if(!solver)return;const frame=solver.snapshot();globalThis.postMessage({type:'frame',session,...frame},[frame.velocity.buffer,frame.pressure.buffer,frame.segments.buffer,frame.speeds.buffer]);
  }catch(error){globalThis.postMessage({type:'error',session,message:error?.message||String(error)});}};
}
