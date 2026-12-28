/* The hangar doors. Four steel leaves on two rails, drawn in advance from a full 3D scene in separate layers (frame, leaves, daylight at
   five widths, beacons), so the light on the floor and walls really comes from the gap. Doors.html() is the closed state shown while a
   vehicle loads, Doors.open() rolls them back and moves through onto the apron. A click, Enter or Space skips it. Calm motion only fades. Archive navigation uses a separate brief instrument scan. */
(()=>{const P='assets/ui/hangar/',W=[.35,2.2,7,16,30],HALF=15,LEAF=7.62,PX=2.8160;   /* PX: percent of picture width per metre at the doors */
const BOX={l1:[7.427,15.76,21.853,57.076],l2:[28.254,15.089,22.015,58.131],r2:[49.731,15.089,22.015,58.036],r1:[70.72,15.76,21.853,57.076]};/*BOX*/
const calm=()=>document.documentElement.dataset.motion==='calm';
const T_={sea:'Opening the dock',sky:'Opening the bay',space:'Opening the bay'};
const leaf=k=>{const[x,y,w,h]=BOX[k];return`<img class="lf" data-l="${k}" src="${P}${k}.webp" alt="" style="left:${x}%;top:${y}%;width:${w}%;height:${h}%">`};
function html(env){return`<div class="hg-l"><button type="button" class="dr-cancel" data-cancel-hangar>Return to archive</button><div class="dr" aria-hidden="true"><b class="dr-g"></b>${leaf('l1')}${leaf('r1')}${leaf('l2')}${leaf('r2')}<img class="fr" src="${P}frame.webp" alt="">${W.map((_,i)=>`<b class="sp" style="--m:url(${new URL(P+'light-'+i+'.webp',document.baseURI).href})"></b>`).join('')}${['l','r'].map(s=>`<b class="bk" style="--m:url(${new URL(P+'beacon-'+s+'.webp',document.baseURI).href})"></b>`).join('')}<canvas width="640" height="360"></canvas></div><div class="dr-t"><h2>${T_[env]||'Opening the hangar'}</h2><i></i><p id="hg-s" role="status" aria-live="polite"></p></div><button type="button" class="dr-enter" hidden>Enter scene · click or press Enter</button></div>`}
/* opening width 0..1 over time: the motors take up the slack, run at a steady speed, then slow to the stops */
const travel=t=>{const a=.20,b=.30,v=1/(1-a/2-b/2);return t<a?v*t*t/(2*a):t<1-b?v*(t-a/2):1-v*(1-t)*(1-t)/(2*b)};
const sm=(a,b,x)=>{x=Math.min(1,Math.max(0,(x-a)/(b-a)));return x*x*(3-2*x)};
function pose(o,half,t,k=1){const g=half*HALF*2,L={};o.querySelectorAll('.lf').forEach(e=>L[e.dataset.l]=e);const inner=half*HALF,outer=Math.max(0,inner-LEAF+.24),jolt=t>0&&t<.10?Math.sin(t*190)*.05*(1-t*10):0;
 for(const[k,s,d]of[['l2',-1,inner],['r2',1,inner],['l1',-1,outer],['r1',1,outer]]){const w=BOX[k][2]||1;L[k].style.transform=`translate3d(${(s*d*PX/w*100+jolt*s*8/w).toFixed(3)}%,${(jolt*.5).toFixed(3)}%,0)`}
 const sp=o.querySelectorAll('.sp');for(let i=0;i<5;i++){const c=W[i],p=W[i-1]??0,n=W[i+1];let v=g<=0?0:g<c?(g-p)/(c-p):n?1-(g-c)/(n-c):1;if(i===0&&g>0&&g<c)v=g/c;sp[i].style.opacity=(k*Math.max(0,Math.min(1,v))).toFixed(3)}}
function open(o,{tint='#ffe2bd',done,start,quick}={}){
 if(!o||o.dataset.go)return;o.dataset.go=1;let finished=false;
 const end=()=>{if(finished)return;finished=true;o.classList.add('off');o.style.pointerEvents='none';removeEventListener('keydown',skip,true);o.removeEventListener('pointerdown',skip);clearTimeout(guard);setTimeout(()=>o.remove(),360);done?.()};
 const skip=e=>{if(document.querySelector('dialog[open]')||e.target?.closest?.('[data-cancel-hangar]'))return;if(e.type==='keydown'&&!['Enter',' ','Escape'].includes(e.key))return;end()},guard=setTimeout(end,4000);
 if(calm()||quick||!o.querySelector('.dr')||[...o.querySelectorAll('.lf,.fr')].some(i=>!i.complete||!i.naturalWidth)){start?.();end();return}
 o.dataset.ready='true';const enter=o.querySelector('.dr-enter');if(enter)enter.hidden=false;
 o.querySelector('.dr').style.setProperty('--sun',tint);o.addEventListener('pointerdown',skip);addEventListener('keydown',skip,true);window.snd?.('bay');o.querySelector('.dr-t').classList.add('off');let elapsed=0,last=0,started=false;
 const step=now=>{if(finished)return;elapsed+=last?Math.min(90,now-last):0;last=now;if(!started&&elapsed>PRE*.5){started=true;start?.()}if(at(o,elapsed,tint)){end();return}requestAnimationFrame(step)};requestAnimationFrame(step)
}
const PRE=160,RUN=1250,PUSH=650,PT=900,motes=Array.from({length:70},()=>({x:Math.random(),y:Math.random(),z:.3+Math.random()*.9,a:Math.random()*6.3,s:.4+Math.random()}));
/* everything on screen as a function of elapsed time: beacons first, then the doors, then the walk forward. True once it is over */
function at(o,e,tint){const d=o.querySelector('.dr'),bk=o.querySelectorAll('.bk'),cv=o.querySelector('canvas'),x=cv.getContext('2d'),t=Math.min(1,Math.max(0,(e-PRE)/RUN)),half=travel(t),push=Math.min(1,Math.max(0,(e-PUSH)/PT));
 const a=e*.0052,q=push*push*(3-2*push);pose(o,half,t,1-.9*q);const z=1+q*q*.65;[a,a+2.2].forEach((v,i)=>bk[i].style.opacity=(Math.pow(Math.max(0,Math.cos(v)),5)*.95*sm(0,300,e)*(1-.75*half)).toFixed(3));
 o.querySelector('.dr-g').style.opacity=(1-sm(.08,.85,half)).toFixed(3);d.style.transform=`translate(-50%,-50%) scale(${z.toFixed(4)})`;o.style.background=half>.002?'none':'';d.style.opacity=(1-sm(.80,1,push)).toFixed(3);
 x.clearRect(0,0,640,360);if(half>.004){x.globalCompositeOperation='lighter';x.fillStyle=tint;for(const m of motes){const w=m.a+e*.0007*m.s,px=(m.x+Math.sin(w)*.012+e*.000006*m.s)%1*640,py=((m.y+Math.cos(w*.7)*.010+e*.000012*m.s)%1)*360,l=Math.max(0,1-Math.abs(px-320)/(40+half*330))*Math.min(1,half*6);if(l>.02){x.globalAlpha=l*.42*m.z;x.beginPath();x.arc(px,py,.6+m.z*.8,0,7);x.fill()}}x.globalAlpha=1}
 return push>=1}
/* Archive route changes share a cancellable, short scan; the router owns freshness. */
let routeJob=null;
function cancelTransition(){routeJob?.cancel()}
function transition(o,{label='',paint=()=>{},current=()=>true}={}){
 cancelTransition();if(!o||calm()){if(current())paint();return Promise.resolve()}
 return new Promise((resolve,reject)=>{
  const job={ended:false,timers:[],cancel:null};
  const finish=error=>{if(job.ended)return;job.ended=true;job.timers.forEach(clearTimeout);if(routeJob===job){routeJob=null;o.classList.remove('go','shut')}error?reject(error):resolve()};
  job.cancel=()=>finish();routeJob=job;const title=o.querySelector('b span');if(title)title.textContent=label;
  o.classList.add('go');void o.offsetWidth;o.classList.add('shut');window.snd?.('on');
  job.timers.push(setTimeout(()=>{
   if(!current()){finish();return}
   try{paint()}catch(error){finish(error);return}
   o.classList.remove('shut');job.timers.push(setTimeout(finish,180));
  },170));
 });
}
window.Doors={html,open,at,transition,cancelTransition,warm(){for(const f of['frame','l1','l2','r1','r2','light-0','light-1','light-2','light-3','light-4','beacon-l','beacon-r']){const i=new Image;i.src=P+f+'.webp'}}};
})();
