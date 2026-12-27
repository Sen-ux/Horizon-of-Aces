// node tools/unpack-model.mjs ca-43 [out.glb]   : writes the model of one record as a plain .glb file
import fs from 'node:fs';import zlib from 'node:zlib';
const [,,id,out]=process.argv;if(!id){console.log('usage: node tools/unpack-model.mjs <record id> [out.glb]');process.exit(1)}
const b=zlib.gunzipSync(fs.readFileSync(new URL(`../assets/models/${id}/model.bin.gz`,import.meta.url))),src=new Uint8Array(b),dst=new Uint8Array(src),h=new DataView(src.buffer);
if(h.getUint32(0,true)===0x4D414F48){
  const n=h.getUint32(12,true),o=28+n;new DataView(dst.buffer).setUint32(0,0x46546C67,true);
  for(const v of JSON.parse(new TextDecoder().decode(src.subarray(20,20+n))).bufferViews){
    // each view: 16-bit columns, differences from row to row, low bytes first and then high bytes
    const a=o+(v.byteOffset||0),s=v.byteStride||2,m=Math.floor(v.byteLength/s),c=s/2,N=m*c;if(s%2||!m)continue;
    const w=new DataView(dst.buffer,a,N*2);
    for(let k=0;k<c;k++){let x=0;for(let i=0;i<m;i++){const p=a+k*m+i,z=src[p]|src[p+N]<<8;x=x+((z>>1)^-(z&1))&65535;w.setUint16((i*c+k)*2,x,true)}}
  }
}
fs.writeFileSync(out||`${id}.glb`,dst);console.log((out||`${id}.glb`)+' written. Textures stay beside the model as base, nrm and orm images.');
