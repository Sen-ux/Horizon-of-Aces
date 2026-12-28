/* Native Chromium Web Audio acceptance for the shipped PCM bank and user-gesture
   playback. Uses an isolated local page, so the site's music player is not loaded.
   Needs Playwright and Chromium; optional PLAYWRIGHT_MODULE / HOA_CHROMIUM_PATH.
   This checks actual browser decoding/playback state, not audible sound quality. */
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
const root=path.resolve(fileURLToPath(new URL('../',import.meta.url)));
const modulePath=process.env.PLAYWRIGHT_MODULE||(process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES?path.join(process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES,'playwright/index.mjs'):'playwright');
const {chromium}=await import(modulePath.startsWith('/')?pathToFileURL(modulePath).href:modulePath);
const manifest=JSON.parse(await fs.readFile(path.join(root,'assets/audio/guns/manifest.json'),'utf8'));
const pageHTML=`<!doctype html><html><body><button id="fire">Fire preview</button><script>
const store={get:(k,d)=>d,set(){}};const toast=message=>{window.lastToast=message};
</script><script src="/js/sound.js"></script><script>
document.getElementById('fire').onclick=async()=>{window.playResult=await Fx.gun('sf-25')};
</script></body></html>`;
const server=http.createServer(async(req,res)=>{
 try{const pathname=new URL(req.url,'http://localhost').pathname;if(pathname==='/'){res.setHeader('Content-Type','text/html');res.end(pageHTML);return}
  const file=path.resolve(root,'.'+pathname);if(!file.startsWith(root+path.sep)){res.writeHead(403);res.end();return}
  const data=await fs.readFile(file);res.setHeader('Content-Type',file.endsWith('.js')?'text/javascript':file.endsWith('.wav')?'audio/wav':'application/json');res.end(data);
 }catch{res.writeHead(404);res.end()}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
let browser;
try{
 browser=await chromium.launch({headless:true,executablePath:process.env.HOA_CHROMIUM_PATH||'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage']});
 const page=await browser.newPage(),errors=[];page.on('pageerror',error=>errors.push(error.message));
 await page.goto(`http://127.0.0.1:${server.address().port}/`);
 const result=await page.evaluate(async families=>{
  const context=new AudioContext({sampleRate:44100}),out=[];
  try{for(const[family,item]of Object.entries(families)){
   const response=await fetch('/assets/audio/guns/'+item.file),buffer=await context.decodeAudioData(await response.arrayBuffer());
   const samples=buffer.getChannelData(0);let peak=0,square=0;for(const x of samples){peak=Math.max(peak,Math.abs(x));square+=x*x}
   out.push({family,duration:buffer.duration,sampleRate:buffer.sampleRate,channels:buffer.numberOfChannels,peak,rms:Math.sqrt(square/samples.length)});
  }}finally{await context.close()}return out;
 },manifest.families);
 assert.equal(result.length,Object.keys(manifest.families).length);for(const item of result){assert.equal(item.channels,1);assert.equal(item.sampleRate,44100);assert(item.peak>.1&&item.peak<.86);assert(item.rms>.005&&item.rms<.18);assert(Math.abs(item.duration-manifest.families[item.family].duration)<.00002)}
 await page.click('#fire');await page.waitForFunction(()=>window.playResult===true);
 assert.equal(await page.evaluate(()=>Fx.busy&&Mix.live.includes('fx')),true,'Native Web Audio starts from a real click');
 await page.evaluate(()=>Mix.toggle(true));assert.equal(await page.evaluate(()=>Fx.busy||Mix.live.includes('fx')),false,'Master mute stops the actual preview');
 await page.evaluate(()=>{Mix.toggle(false);Fx.volume(.25);window.playResult=null});await page.click('#fire');await page.waitForFunction(()=>window.playResult===true);
 await page.waitForFunction(()=>!Fx.busy,{},{timeout:5000});assert.equal(await page.evaluate(()=>Mix.live.includes('fx')),false,'Native onended cleans up the completed preview');
 assert.deepEqual(errors,[]);console.log(JSON.stringify({browser:await browser.version(),decoded:result,userGesturePlayback:true,masterMuteStops:true,naturalEndCleanup:true,pageErrors:errors,auditoryReview:false},null,2));
 console.log('PASS: all recorded gun files decode in native Chromium Web Audio; user-gesture playback, mute and natural-end cleanup work.');
}finally{
 if(browser)await browser.close();await new Promise(resolve=>server.close(resolve));
}
