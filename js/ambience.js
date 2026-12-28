/* Environmental sound beds for the inspection scenes.
   Generated non-musical ambience; see docs/AMBIENCE_CREDITS.md.
   One audio context, a bounded decoded-buffer cache and crossfaded loop voices.
   The archive stays silent until a trusted interaction permits playback. */
'use strict';
const Ambient=window.Ambient=(()=>{
  const CLIPS={
    airfield:{src:'assets/audio/ambience/airfield.mp3',label:'Airfield wind and distant ground support'},
    hangar:{src:'assets/audio/ambience/hangar.mp3',label:'Hangar ventilation and room tone'},
    sea:{src:'assets/audio/ambience/sea.mp3',label:'Maritime wind and water'},
    altitude:{src:'assets/audio/ambience/altitude.mp3',label:'High-altitude airflow'}
  };
  const bounded=(value,fallback=.28)=>Number.isFinite(Number(value))?Math.max(0,Math.min(1,Number(value))):fallback;
  let vol=bounded(store.get('ambience-vol',.28)),ctx=null,out=null,unlocked=false,wanted=null;
  let request=0,loading=null,currentKey='',state='stopped',idleTimer=0;
  const cache=new Map,voices=new Set;

  function profile(options){
    const environment=String(typeof options==='string'?options:options?.environment||'');
    const interior=typeof options==='object'&&options?.interior;
    let clips=[];
    if(!environment||/^(space|orbit|orbital)$/.test(environment))clips=[];
    else if(interior||/^(studio|hangar|interior)$/.test(environment))clips=[['hangar',.82]];
    else if(/^(sea|ocean|harbour|coast)$/.test(environment))clips=[['sea',1]];
    else if(/^(sky|high|altitude|airborne)$/.test(environment))clips=[['altitude',.78]];
    else if(environment==='shiosaki')clips=[['airfield',.86],['sea',.22]];
    else clips=[['airfield',1]];
    return {environment,clips,key:JSON.stringify(clips)};
  }
  function publish(next){
    if(state===next)return;
    state=next;
    dispatchEvent(new CustomEvent('hoa:ambience',{detail:{state,environment:wanted?.environment||'',label:label()}}));
  }
  function label(){return wanted?.clips.map(([id])=>CLIPS[id].label).join(' · ')||'Quiet environment'}
  function gain(){return Mix.off||document.hidden?0:vol*(Mix.live.includes('engine')?.62:1)}
  function updateGain(){
    if(out&&ctx)out.gain.setTargetAtTime(gain(),ctx.currentTime,.12);
    Mix.active('ambience',!!wanted&&voices.size>0&&!document.hidden&&vol>0);
  }
  function ensure(){
    if(ctx)return ctx;
    const C=window.AudioContext||window.webkitAudioContext;
    if(!C)return null;
    try{ctx=new C({latencyHint:'playback'})}catch(e){ctx=new C()}
    out=ctx.createGain();out.gain.value=gain();out.connect(ctx.destination);
    return ctx;
  }
  function remove(voice){
    if(!voices.delete(voice))return;
    try{voice.source.disconnect();voice.gain.disconnect()}catch(e){}
    if(!voices.size){currentKey='';if(!wanted)publish('stopped')}
    updateGain();
  }
  function fadeOut(voice,seconds=.9){
    if(voice.ending)return;
    voice.ending=true;
    const now=ctx.currentTime,p=voice.gain.gain;
    if(p.cancelAndHoldAtTime)p.cancelAndHoldAtTime(now);
    else{p.cancelScheduledValues(now);p.setValueAtTime(p.value,now)}
    p.setTargetAtTime(0,now,Math.max(.008,seconds/5));
    try{voice.source.stop(now+seconds)}catch(e){remove(voice)}
  }
  function stopVoices(immediate){
    for(const voice of voices)fadeOut(voice,immediate?.025:.4);
    currentKey='';
    if(immediate){for(const voice of [...voices])remove(voice)}
  }
  async function buffer(id,signal){
    if(cache.has(id))return cache.get(id);
    const path=CLIPS[id].src;
    const address=window.HOA?.file?await window.HOA.file(path):new URL(path,document.baseURI).href;
    const response=await fetch(address,{signal,credentials:'same-origin'});
    if(!response.ok)throw new Error('Environmental audio could not be loaded');
    const data=await response.arrayBuffer();
    if(signal.aborted)throw new DOMException('Cancelled','AbortError');
    const decoded=await ctx.decodeAudioData(data);
    if(signal.aborted)throw new DOMException('Cancelled','AbortError');
    cache.set(id,decoded);
    return decoded;
  }
  function voiceFor(id,level,decoded,offset){
    const source=ctx.createBufferSource(),channel=ctx.createGain(),now=ctx.currentTime;
    source.buffer=decoded;source.loop=true;
    channel.gain.setValueAtTime(0,now);channel.gain.linearRampToValueAtTime(level,now+1.4);
    source.connect(channel);channel.connect(out);
    const voice={source,gain:channel,id,ending:false};voices.add(voice);
    source.onended=()=>remove(voice);
    source.start(now,offset%Math.max(.1,decoded.duration));
    return voice;
  }
  async function activate(){
    clearTimeout(idleTimer);
    if(!wanted||!wanted.clips.length||!vol||state==='unavailable')return false;
    if(document.hidden){publish('paused');return false}
    if(!unlocked){publish('waiting');return false}
    const ticket=request,selection=wanted;
    try{
      if(!ensure()){publish('unavailable');return false}
      if(ctx.state!=='running')await ctx.resume();
      if(ticket!==request||!wanted||document.hidden)return false;
      if(ctx.state!=='running'){publish('waiting');return false}
      updateGain();
      if(currentKey===selection.key&&[...voices].some(v=>!v.ending)){publish('playing');return true}
      if(loading?.key===selection.key&&loading.ticket===ticket)return loading.promise;
      loading?.abort.abort();
      const abort=new AbortController,job={key:selection.key,ticket,abort,promise:null};
      loading=job;publish('loading');
      job.promise=(async()=>{
        try{
          const buffers=await Promise.all(selection.clips.map(([id])=>buffer(id,abort.signal)));
          if(abort.signal.aborted||ticket!==request||!wanted||document.hidden||!vol)return false;
          for(const old of voices)fadeOut(old,.9);
          selection.clips.forEach(([id,level],i)=>voiceFor(id,level,buffers[i],i*7.3));
          currentKey=selection.key;updateGain();publish('playing');return true;
        }catch(error){
          if(error.name!=='AbortError'&&ticket===request){stopVoices(false);publish('unavailable');updateGain();console.warn('Environmental ambience:',error.message)}
          return false;
        }finally{if(loading===job)loading=null}
      })();
      return job.promise;
    }catch(error){
      if(ticket===request)publish(error.name==='NotAllowedError'?'waiting':'unavailable');
      return false;
    }
  }
  function enter(options){
    const next=profile(options);
    if(options?.enabled===false||!next.clips.length){stop();return Promise.resolve(false)}
    if(wanted?.key===next.key){wanted=next;if(state==='unavailable')publish('waiting');return activate()}
    request++;loading?.abort.abort();loading=null;wanted=next;
    if(state==='unavailable')publish('waiting');
    return activate();
  }
  function stop(options={}){
    wanted=null;request++;loading?.abort.abort();loading=null;
    stopVoices(!!options.immediate||document.hidden||ctx?.state!=='running');publish('stopped');updateGain();
    clearTimeout(idleTimer);
    if(ctx){const ticket=request;idleTimer=setTimeout(()=>{if(!wanted&&ticket===request&&ctx.state==='running')ctx.suspend().catch(()=>{})},options.immediate?30:650)}
  }
  function volume(value){
    vol=bounded(value,vol);store.set('ambience-vol',vol);updateGain();
    if(!vol){request++;loading?.abort.abort();loading=null;stopVoices(false);publish(wanted?'muted':'stopped')}
    else if(wanted)activate();
  }
  function unlock(event){
    if(!event.isTrusted)return;
    if(event.type==='keydown'&&(event.repeat||event.ctrlKey||event.metaKey||event.altKey||['Shift','Control','Alt','Meta','Escape','Tab'].includes(event.key)))return;
    unlocked=true;if(wanted)activate();
  }
  document.addEventListener('pointerdown',unlock,{capture:true,passive:true});
  document.addEventListener('keydown',unlock,true);
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){
      request++;loading?.abort.abort();loading=null;updateGain();
      if(ctx?.state==='running')ctx.suspend().catch(()=>{});
      if(wanted)publish('paused');
    }else if(wanted){activate()}
  });
  addEventListener('pagehide',()=>stop({immediate:true}));
  Mix.on(()=>updateGain());
  return {enter,stop,volume,get vol(){return vol},get active(){return !!wanted&&voices.size>0&&!document.hidden&&vol>0},get environment(){return wanted?.environment||''},get state(){return state},get label(){return label()}};
})();
