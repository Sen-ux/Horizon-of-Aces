/* Horizon's scene scheduler and render-pass budget. Three.js remains the WebGL 2
   GPU backend; this layer owns frame pacing, pass caches and device measurements.
   No readPixels/finish, CPU grass deformation or synchronous GPU timing. */
export const FRAME_POLICY = Object.freeze([
  {fps:60, reflection:40, contact:50, shadow:50, contactSize:512, blurPairs:2, transmission:1},
  {fps:45, reflection:70, contact:80, shadow:80, contactSize:384, blurPairs:1, transmission:.7},
  {fps:30, reflection:120, contact:125, shadow:125, contactSize:256, blurPairs:1, transmission:.5},
  {fps:30, reflection:240, contact:180, shadow:180, contactSize:256, blurPairs:1, transmission:.4}
]);
const clamp=v=>Math.max(0,Math.min(3,v|0));
const clock=()=>performance.now();

export class HorizonEngine {
  constructor(renderer,{budget=null,now=clock}={}) {
    this.renderer=renderer;this.budget=budget;this.clock=now;this.level=0;
    this.passes={reflection:{last:-Infinity,dirty:true},contact:{last:-Infinity,dirty:true},shadow:{last:-Infinity,dirty:true}};
    this.nextFrame=0;this.lastRAF=0;this.rafMs=16.667;this.lastFrame=0;this.lastReport=0;
    this.frames=0;this.frameCount=0;this.workTotal=0;this.intervalTotal=0;this.intervalCount=0;this.skipped=0;
    this.cpuMs=0;this.gpuMs=null;this.fps=0;this.active=true;this.idle=false;
    this.pendingQueries=[];this.query=null;this.disposed=false;this.passCounts={reflection:0,contact:0,shadow:0};
    this.stats={backend:'WebGL 2',fps:0,cpuMs:0,gpuMs:null,drawCalls:0,triangles:0,textures:0,geometries:0,quality:0,targetFPS:60};
    if(renderer?.info)renderer.info.autoReset=false;
    try{this.gl=renderer?.getContext?.();this.timer=this.gl?.getExtension?.('EXT_disjoint_timer_query_webgl2')||null;}catch{this.timer=null;}
  }
  get policy(){return FRAME_POLICY[this.level];}
  get pending(){return Object.values(this.passes).some(p=>p.dirty);}
  setQuality(level){
    this.level=clamp(level);this.nextFrame=0;
    if(this.renderer)this.renderer.transmissionResolutionScale=this.policy.transmission;
    this.pipeline?.setQuality?.(this.level);
    this.invalidate();
  }
  attachPipeline(pipeline){if(this.pipeline&&this.pipeline!==pipeline)this.pipeline.dispose();this.pipeline=pipeline;pipeline?.setQuality?.(this.level);return pipeline;}
  render(scene,camera,options){if(this.pipeline)this.pipeline.render(scene,camera,options);else this.renderer.render(scene,camera);}
  invalidate(...names){for(const name of names.length?names:Object.keys(this.passes)){const p=this.passes[name];if(p)p.dirty=true;}}
  reset(){
    this.nextFrame=0;this.lastRAF=0;this.lastFrame=0;this.frameCount=0;this.workTotal=0;this.intervalTotal=0;this.intervalCount=0;
    this.cpuMs=0;this.gpuMs=null;this.fps=0;this.lastReport=0;this.idle=false;Object.assign(this.stats,{fps:0,cpuMs:0,gpuMs:null});
    for(const p of Object.values(this.passes)){p.last=-Infinity;p.dirty=true;}
    this.clearQueries();
  }
  setActive(on){
    if(this.active===!!on)return;this.active=!!on;this.lastRAF=0;this.lastFrame=0;this.nextFrame=0;this.intervalCount=0;this.intervalTotal=0;this.frameCount=0;
    if(!on)this.clearQueries();else this.invalidate('reflection');
  }
  /* Called on RAF before simulation as well as rendering. The cap avoids running
     CPU updates at 120/144Hz when the presentation budget is 30–60Hz. */
  due(now,{hidden=false,ready=true}={}){
    if(this.disposed||!this.active||hidden||!ready){this.lastRAF=0;this.lastFrame=0;return false;}
    if(this.lastRAF){const gap=now-this.lastRAF;if(gap>3&&gap<180)this.rafMs=gap;}
    this.lastRAF=now;
    if(now+.6<this.nextFrame){this.skipped++;return false;}
    const interval=1000/this.policy.fps;
    this.nextFrame=this.nextFrame&&now-this.nextFrame<interval*2?this.nextFrame+interval:now+interval;
    return true;
  }
  shouldPass(name,now,{dirty=false,animated=false,backgroundMs=0}={}){
    const p=this.passes[name];if(!p)return false;
    p.dirty=p.dirty||dirty;
    if(!p.dirty&&!animated)return false;
    const interval=!p.dirty&&backgroundMs?Math.max(this.policy[name],backgroundMs):this.policy[name];
    if(now-p.last+1e-4<interval)return false;
    p.last=now;p.dirty=false;this.passCounts[name]++;return true;
  }
  skipPass(name){const p=this.passes[name];if(p)p.dirty=false;}
  beginFrame(now){
    this.idle=false;this.frameStarted=now;this.renderer?.info?.reset?.();this.pollGPU();
    /* Four asynchronous samples/second at most. A short queue avoids an
       unbounded backlog on slow GPUs. Disjoint samples are thrown away. */
    if(this.timer&&!this.query&&this.pendingQueries.length<3&&now-(this.lastQueryAt??-Infinity)>=250){
      const gl=this.gl;let q=null;
      try{q=gl.createQuery();if(q){gl.beginQuery(this.timer.TIME_ELAPSED_EXT,q);this.query=q;this.lastQueryAt=now;}}
      catch{if(q)gl.deleteQuery?.(q);this.timer=null;}
    }
  }
  endFrame(now,{workStarted=this.frameStarted}={}){
    if(this.query){try{this.gl.endQuery(this.timer.TIME_ELAPSED_EXT);this.pendingQueries.push(this.query);}catch{this.gl.deleteQuery?.(this.query);}this.query=null;}
    const cost=Math.max(0,this.clock()-workStarted);this.cpuMs=this.cpuMs?this.cpuMs*.9+cost*.1:cost;
    const gap=this.lastFrame?now-this.lastFrame:0;this.lastFrame=now;
    if(gap>0&&gap<250){this.intervalTotal+=gap;this.intervalCount++;}this.frameCount++;this.frames++;this.workTotal+=cost;
    const info=this.renderer?.info;
    Object.assign(this.stats,{cpuMs:this.cpuMs,gpuMs:this.gpuMs,drawCalls:info?.render?.calls||0,triangles:info?.render?.triangles||0,textures:info?.memory?.textures||0,geometries:info?.memory?.geometries||0,quality:this.level,targetFPS:this.policy.fps});
    /* RAF gap is measured BEFORE intentional frame skipping. A 30fps cap must
       never masquerade as a slow GPU and force another quality downgrade. */
    const pressure=Math.max(this.rafMs,cost,this.gpuMs||0);
    if(this.frames>12&&pressure<180)this.budget?.sample?.(pressure,now);
    if(now-this.lastReport>=750){
      this.fps=this.intervalTotal>0?Math.min(this.policy.fps,1000*this.intervalCount/this.intervalTotal):0;
      this.stats.fps=this.fps;this.frameCount=0;this.intervalTotal=0;this.intervalCount=0;this.workTotal=0;this.lastReport=now;
    }
    return this.stats;
  }
  markIdle(){this.idle=true;this.lastFrame=0;this.frameCount=0;this.intervalTotal=0;this.intervalCount=0;this.fps=0;this.stats.fps=0;}
  pollGPU(){
    if(!this.timer||!this.pendingQueries.length)return;
    const gl=this.gl;
    try{
      if(gl.getParameter(this.timer.GPU_DISJOINT_EXT)){this.clearQueries();this.gpuMs=null;return;}
      while(this.pendingQueries.length){const q=this.pendingQueries[0];if(!gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE))break;
        const ms=gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6;gl.deleteQuery(q);this.pendingQueries.shift();
        if(Number.isFinite(ms)&&ms>0&&ms<1000)this.gpuMs=this.gpuMs===null?ms:this.gpuMs*.7+ms*.3;
      }
    }catch{this.clearQueries();this.timer=null;this.gpuMs=null;}
  }
  clearQueries(){
    if(this.query){try{this.gl.endQuery(this.timer.TIME_ELAPSED_EXT);}catch{}this.gl?.deleteQuery?.(this.query);this.query=null;}
    for(const q of this.pendingQueries)this.gl?.deleteQuery?.(q);this.pendingQueries.length=0;
  }
  snapshot(){return {...this.stats,idle:this.idle,frames:this.frames,skipped:this.skipped,passes:{...this.passCounts},atmosphere:this.pipeline?.stats?{...this.pipeline.stats}:null,gpuTimer:!!this.timer};}
  label(){
    const s=this.stats,tri=s.triangles>=1e6?(s.triangles/1e6).toFixed(2)+'m':Math.round(s.triangles/1000)+'k';
    return `WebGL 2 · ${this.idle?'Idle':s.fps?Math.round(s.fps)+' fps':'Measuring'} · CPU ${s.cpuMs.toFixed(1)} ms · GPU ${s.gpuMs===null?'timing unavailable':s.gpuMs.toFixed(1)+' ms'} · ${s.drawCalls} draws · ${tri} triangles`;
  }
  dispose(){if(this.disposed)return;this.disposed=true;this.clearQueries();this.pipeline?.dispose();this.pipeline=null;if(this.renderer?.info)this.renderer.info.autoReset=true;}
}

/* One immutable geometry/material can be drawn in several spatial batches.
   Partitioning by translation is conservative: each batch still computes bounds
   using every scaled/rotated instance, so trees/buildings never pop at cell edges. */
export function spatialBins(instances,cellSize=120){
  if(instances.length<2)return [instances];const bins=new Map;
  for(const v of instances){const key=Math.floor(v[0]/cellSize)+':'+Math.floor(v[2]/cellSize);let bin=bins.get(key);if(!bin){bin=[];bins.set(key,bin);}bin.push(v);}
  return [...bins.values()];
}
