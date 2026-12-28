/* Archive radar opening. A short reconstruction of the fictional theatre picture,
   not a live feed. Static map geometry is prepared once; only the phosphor sweep,
   contact afterglow and replay tracks are drawn at 30 fps. */
'use strict';
(()=>{
 const doc=document.documentElement,boot=document.getElementById('boot');if(!boot)return;
 const canvas=document.getElementById('boot-scope'),skip=document.getElementById('boot-skip'),line=document.getElementById('boot-lines'),phase=document.getElementById('boot-phase'),percent=document.getElementById('boot-percent'),bearing=document.getElementById('boot-bearing');
 let running=true,raf=0,deadline=0,lastFrame=-Infinity,phaseIndex=-1,W=0,H=0,D=1,CX=0,CY=0,R=1,mapScale=1,staticCanvas=null,x=null,started=performance.now();
 const TAU=Math.PI*2,DURATION=2750,SCAN=2.16,coast=[],buckets=Array.from({length:72},()=>[]),relays=[],tracks=[];
 const world=typeof HOA!=='undefined'?HOA:{};
 const motion=typeof prefs!=='undefined'?prefs.motion:null;
 const reduced=doc.dataset.motion==='calm'||motion==='calm'||((!motion||motion==='auto')&&window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
 const alreadySeen=()=>{try{return !!sessionStorage.getItem('hoa-boot')}catch{return false}};
 function finish(remember=true){
  if(!running)return;running=false;cancelAnimationFrame(raf);clearTimeout(deadline);
  removeEventListener('resize',resize);removeEventListener('keydown',key,true);document.removeEventListener('visibilitychange',visibility);document.removeEventListener('focusin',focus,true);skip?.removeEventListener('click',skipNow);
  const hadFocus=boot.contains(document.activeElement);doc.dataset.boot='done';boot.setAttribute('aria-hidden','true');boot.removeAttribute('aria-modal');boot.inert=true;
  if(remember)try{sessionStorage.setItem('hoa-boot','1')}catch{}
  if(hadFocus&&!document.querySelector('dialog[open]'))(document.querySelector('#hangar:not([hidden])')||document.getElementById('main'))?.focus({preventScroll:true});
  staticCanvas=null;
 }
 function skipNow(){finish()}
 function key(e){
  if(!running||document.querySelector('dialog[open]'))return;
  if(e.key==='Escape'||e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();finish();}
  else if(e.key==='Tab'){e.preventDefault();skip.focus({preventScroll:true});}
 }
 function focus(e){if(running&&!boot.contains(e.target)&&!document.querySelector('dialog[open]'))skip?.focus({preventScroll:true})}
 function visibility(){if(document.hidden)finish()}
 if(!canvas||!skip||doc.dataset.boot==='done'||alreadySeen()||reduced||(typeof prefs!=='undefined'&&prefs.skipIntro)){finish(false);return;}
 try{x=canvas.getContext('2d',{alpha:false})}catch{}
 if(!x){finish();return;}
 boot.inert=false;boot.setAttribute('aria-hidden','false');boot.setAttribute('aria-modal','true');
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 const compact=()=>!(W>=560&&H<=550)&&(W<760||(W<=1100&&H>W));
 const angle=(px,py)=>(Math.atan2(py,px)+Math.PI/2+TAU)%TAU;
 const point=(px,py)=>[CX+(px-510)*mapScale,CY+(py-210)*mapScale];
 const labels=['Linking the Fort Halden archive','Reconstructing the theatre coastline','Restoring national registers','Correlating service and equipment files','Archive ready'];
 const stages=[0,.45,1.05,1.70,2.35];
 /* The map and named fixed stations come from the site's own canonical atlas. */
 if(typeof Atlas!=='undefined'&&Atlas.G?.coast&&Atlas.arcs){
  for(const id of Atlas.G.coast){const arc=Atlas.arcs[id];if(!arc||arc.length<4)continue;const step=arc.length>900?6:4;
   for(let k=0;k<arc.length-2;k+=step){const j=Math.min(k+step,arc.length-2),a=[arc[k],arc[k+1],arc[j],arc[j+1]];if(a.every(Number.isFinite))coast.push(a);}
  }
 }
 if(!coast.length)labels[1]='Restoring the theatre grid';
 const names=['fort-halden','ravenswick','vardensk','falkenheim','montclair','crow-s-rest','vultureni','severograd','shiosaki'];
 for(const id of names){const p=world.points?.find(p=>p.id===id);if(p)relays.push({...p,scanAngle:angle(p.x-510,p.y-210)});}
 /* Deliberately labelled replay tracks, with fixed paths and no implied live data. */
 for(const [i,p]of [[182,130,.74],[326,258,-.40],[579,108,1.16],[682,237,-.65],[831,218,.45]].entries())tracks.push({x:p[0],y:p[1],heading:p[2],label:'R'+String(i+1).padStart(2,'0'),scanAngle:angle(p[0]-510,p[1]-210)});
 const count=document.getElementById('boot-record-count');if(count)count.textContent=`${world.nations?.length||9} NATIONS / ${world.people?.length||237} PERSONNEL / ${world.equipment?.length||101} EQUIPMENT`;
 function path(ctx,segments){ctx.beginPath();for(const a of segments){const p=point(a[0],a[1]),q=point(a[2],a[3]);ctx.moveTo(...p);ctx.lineTo(...q);}ctx.stroke();}
 function resize(){
  if(!running)return;try{
   W=Math.max(1,canvas.clientWidth||innerWidth||1);H=Math.max(1,canvas.clientHeight||innerHeight||1);D=Math.min(2,devicePixelRatio||1,Math.sqrt(2400000/(W*H)));
   canvas.width=Math.round(W*D);canvas.height=Math.round(H*D);
   const small=compact();R=small?Math.min(W*.395,H*(H<540?.15:H<=700?.19:.235)):Math.min(H*(H<=550?.29:.36),W*.245);CX=small?W*.5:W*.715;CY=small?(H<540?H*.24:Math.max(160,Math.min(H*.30,H-385))):H*.48;mapScale=R/545;
   buckets.forEach(a=>a.length=0);for(const a of coast){const midX=(a[0]+a[2])*.5-510,midY=(a[1]+a[3])*.5-210;buckets[Math.floor(angle(midX,midY)/TAU*72)%72].push(a);}
   staticCanvas=document.createElement('canvas');staticCanvas.width=canvas.width;staticCanvas.height=canvas.height;const s=staticCanvas.getContext('2d',{alpha:false});if(!s)throw Error('No static canvas');
   s.setTransform(D,0,0,D,0,0);const bg=s.createRadialGradient(CX,CY,0,CX,CY,Math.max(W,H)*.85);bg.addColorStop(0,'#142b31');bg.addColorStop(.48,'#0c1b22');bg.addColorStop(1,'#080f15');s.fillStyle=bg;s.fillRect(0,0,W,H);
   /* Fine engineering grid and a subdued lens vignette. */
   s.strokeStyle='#668d9210';s.lineWidth=.7;s.beginPath();for(let k=0;k<W;k+=48){s.moveTo(k,0);s.lineTo(k,H)}for(let k=0;k<H;k+=48){s.moveTo(0,k);s.lineTo(W,k)}s.stroke();
   s.save();s.beginPath();s.arc(CX,CY,R,0,TAU);s.clip();s.fillStyle='#13353a37';s.fillRect(CX-R,CY-R,R*2,R*2);
   s.strokeStyle='#8cbab323';s.lineWidth=1;for(let i=1;i<=4;i++){s.beginPath();s.arc(CX,CY,R*i/4,0,TAU);s.stroke();}
   s.strokeStyle='#8cbab319';s.beginPath();for(let i=0;i<8;i++){const a=i*Math.PI/4;s.moveTo(CX,CY);s.lineTo(CX+Math.sin(a)*R,CY-Math.cos(a)*R);}s.stroke();
   s.strokeStyle='#87b8b34a';s.lineWidth=.75;path(s,coast);s.restore();
   s.strokeStyle='#8ba7ad50';s.lineWidth=1;s.beginPath();s.arc(CX,CY,R+9,0,TAU);s.stroke();
   s.font=`500 ${small?8:9}px 'B612 Mono',monospace`;s.textAlign='center';s.textBaseline='middle';
   for(let i=0;i<72;i++){const a=i*TAU/72,long=i%6===0,r1=R+12,r2=R+(long?21:16);s.strokeStyle=long?'#b4cbc585':'#89a7a44d';s.beginPath();s.moveTo(CX+Math.sin(a)*r1,CY-Math.cos(a)*r1);s.lineTo(CX+Math.sin(a)*r2,CY-Math.cos(a)*r2);s.stroke();if(long){s.fillStyle=i===0?'#e0bf78':'#91b0b3';const t=i===0?'N':i===18?'E':i===36?'S':i===54?'W':String(i*5).padStart(3,'0');s.fillText(t,CX+Math.sin(a)*(R+34),CY-Math.cos(a)*(R+34));}}
   s.fillStyle='#dbbb7299';s.beginPath();s.moveTo(CX,CY-R-24);s.lineTo(CX-3,CY-R-18);s.lineTo(CX+3,CY-R-18);s.closePath();s.fill();
   s.strokeStyle='#c0d7d56b';s.beginPath();s.moveTo(CX-6,CY);s.lineTo(CX+6,CY);s.moveTo(CX,CY-6);s.lineTo(CX,CY+6);s.stroke();
   s.textAlign='left';s.fillStyle='#8eaaa978';for(let i=1;i<4;i++)s.fillText(String(i*25).padStart(3,'0'),CX+5,CY-R*i/4+10);
   // This scale describes the archive extent, not a fictitious real radar range.
   if(!small){s.fillStyle='#779599';s.font="500 9px 'B612 Mono',monospace";s.textAlign='center';s.fillText('THEATRE EXTENT 100%  /  NORTH UP',CX,CY+R+56);}
  }catch(e){console.warn('Archive radar unavailable',e);finish();}
 }
 function updateStatus(t){let next=0;for(let i=0;i<stages.length;i++)if(t>=stages[i])next=i;
  if(next!==phaseIndex){phaseIndex=next;if(line)line.textContent=labels[next];if(phase)phase.textContent=String(next+1).padStart(2,'0')+' / 05';boot.dataset.phase=String(next);}
  const p=Math.round(clamp(t/2.45,0,1)*100);boot.style.setProperty('--boot-progress',p+'%');if(percent)percent.textContent=String(p).padStart(3,'0')+'%';
 }
 function draw(now){
  if(!running)return;if(document.hidden){finish();return;}const t=Math.max(0,(now-started)/1000);if(t*1000>=DURATION){finish();return;}raf=requestAnimationFrame(draw);if(now-lastFrame<1000/30)return;lastFrame=now;
  try{if(!staticCanvas)return;x.setTransform(1,0,0,1,0,0);x.drawImage(staticCanvas,0,0);x.setTransform(D,0,0,D,0,0);const sweep=clamp((t-.10)/SCAN,0,1.16)*TAU,sw=sweep-Math.PI/2;
   x.save();x.beginPath();x.arc(CX,CY,R,0,TAU);x.clip();
   /* Explicit arc geometry keeps the light fan aligned across canvas backends. */
   for(let i=0;i<32;i++){const a=sw-.80+i*.025;x.fillStyle=`rgba(160,214,185,${.20*Math.pow((i+1)/32,2.1)})`;x.beginPath();x.moveTo(CX,CY);x.arc(CX,CY,R,a,a+.0255);x.closePath();x.fill();}
   for(let i=0;i<buckets.length;i++){const a=(i+.5)/buckets.length*TAU,age=(sweep-a+TAU)%TAU;if(sweep<a)continue;x.globalAlpha=.10+.68*Math.exp(-age/1.35);x.strokeStyle='#a3d8c4';x.lineWidth=1.15;path(x,buckets[i]);}x.globalAlpha=1;
   x.shadowColor='#a8dfc9';x.shadowBlur=10;x.strokeStyle='#b6e3c7b0';x.lineWidth=1.2;x.beginPath();x.moveTo(CX,CY);x.lineTo(CX+Math.cos(sw)*R,CY+Math.sin(sw)*R);x.stroke();x.shadowBlur=0;
   for(const relay of relays){if(sweep<relay.scanAngle)continue;const age=(sweep-relay.scanAngle)%TAU,[px,py]=point(relay.x,relay.y),fresh=Math.exp(-age*2.8);x.globalAlpha=.35+.6*fresh;x.strokeStyle=relay.id==='fort-halden'?'#e4c27e':'#9dcbc1';x.lineWidth=1;x.strokeRect(px-2.5,py-2.5,5,5);if(fresh>.1){x.beginPath();x.arc(px,py,5+(1-fresh)*7,0,TAU);x.globalAlpha=fresh*.5;x.stroke();}
    if(!compact()&&['fort-halden','vardensk','shiosaki'].includes(relay.id)){x.globalAlpha=.4+.45*fresh;x.font="500 8px 'B612 Mono',monospace";x.fillStyle='#b5cbc6';x.textAlign='left';x.fillText(relay.name.toUpperCase(),px+8,py+3);}}
   for(const track of tracks){if(sweep<track.scanAngle)continue;const age=(sweep-track.scanAngle)%TAU,fade=.25+.65*Math.exp(-age*1.15),move=Math.max(0,t-.25)*4,dx=Math.cos(track.heading),dy=Math.sin(track.heading),[px,py]=point(track.x+dx*move,track.y+dy*move);x.globalAlpha=fade;x.strokeStyle='#dfbd76';x.fillStyle='#e2bf78';x.lineWidth=1.1;
    for(let i=1;i<=3;i++){x.globalAlpha=fade*(1-i*.23);x.fillRect(px-dx*i*5-1,py-dy*i*5-1,1.5,1.5);}x.globalAlpha=fade;x.beginPath();x.moveTo(px+dx*6,py+dy*6);x.lineTo(px-dx*3-dy*3,py-dy*3+dx*3);x.lineTo(px-dx*3+dy*3,py-dy*3-dx*3);x.closePath();x.stroke();if(!compact()){x.font="500 8px 'B612 Mono',monospace";x.textAlign='left';x.fillText(track.label,px+8,py-7);}}
   x.globalAlpha=1;x.restore();
   /* Gradient gives the archive typography a quiet, independent reading area. */
   if(!compact()){const veil=x.createLinearGradient(0,0,W*.57,0);veil.addColorStop(0,'#09121af0');veil.addColorStop(.64,'#09121ace');veil.addColorStop(1,'#09121a00');x.fillStyle=veil;x.fillRect(0,0,W*.57,H);}
   if(bearing)bearing.textContent=String(Math.floor((sweep/TAU*360)%360)).padStart(3,'0')+'°';updateStatus(t);
  }catch(e){console.warn('Archive radar drawing stopped',e);finish();}
 }
 resize();if(!running)return;
 addEventListener('resize',resize);addEventListener('keydown',key,true);document.addEventListener('visibilitychange',visibility);document.addEventListener('focusin',focus,true);skip.addEventListener('click',skipNow);
 skip.focus({preventScroll:true});started=performance.now();updateStatus(0);raf=requestAnimationFrame(draw);deadline=setTimeout(()=>finish(),DURATION+30);
})();
