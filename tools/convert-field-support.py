#!/usr/bin/env python3
"""Prepare the user's three CC BY Sketchfab support assets for HOA.

Run: python tools/convert-field-support.py --source /path/to/uploads
Requires NumPy and Pillow. Originals are read only. Geometry is transformed and
batched by material; it is never decimated or procedurally replaced. The two
covered storage assemblies are kept intact and independently grounded.
"""
from __future__ import annotations
import argparse, copy, hashlib, io, json, math, struct
from pathlib import Path
import numpy as np
from PIL import Image

HERE = Path(__file__).resolve().parents[1]
MAX_TEXTURE = 2048
SPECS = [
 dict(key='jeep', file='jeep_wrangler_free.glb', output='jeep-wrangler.glb', title='Jeep Wrangler (free)',
      creator='Dfuxxc / 3DFU_XXX', handle='3DFU_XXX', uid='4528c95e2c0c425585fc3a3f49f6bad9', scale=.01, yaw=math.pi),
 dict(key='container', file='military_container.glb', output='military-container.glb', title='Military Container',
      creator='erlendbro', handle='erlendbro', uid='246b8bbf724b40e5b6005391323fd462', scale=1., yaw=math.pi),
 dict(key='storage', file='crates_and_barrels.glb', output='crates-and-barrels.glb', title='Crates And Barrels',
      creator='SpatialNeglect / Mateusz Woliński', handle='jeandiz', uid='5ae3c72285474862a89d69c2f2ad2246', scale=1., yaw=0),
]
DTYPES={5120:'i1',5121:'u1',5122:'<i2',5123:'<u2',5125:'<u4',5126:'<f4'}
ITEMS={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}
def sha(data):return hashlib.sha256(data).hexdigest()
def parse_glb(path):
 b=path.read_bytes();assert b[:4]==b'glTF' and struct.unpack_from('<I',b,4)[0]==2
 assert struct.unpack_from('<I',b,8)[0]==len(b)
 d=binbuf=None
 off=12
 while off<len(b):
  n,t=struct.unpack_from('<II',b,off);p=b[off+8:off+8+n]
  if t==0x4e4f534a:d=json.loads(p)
  elif t==0x004e4942:binbuf=p
  off+=8+n
 assert d and binbuf is not None and not d.get('skins') and not d.get('animations')
 return d,binbuf,b

def accessor(d,buf,index):
 a=d['accessors'][index];assert 'sparse' not in a
 v=d['bufferViews'][a['bufferView']];dtype=np.dtype(DTYPES[a['componentType']]);n=ITEMS[a['type']]
 x=np.ndarray((a['count'],n),dtype=dtype,buffer=buf,offset=v.get('byteOffset',0)+a.get('byteOffset',0),strides=(v.get('byteStride',dtype.itemsize*n),dtype.itemsize)).copy()
 if a.get('normalized'):
  info=np.iinfo(dtype);x=np.maximum(x.astype(np.float64)/info.max,-1.)
 return x

def local_matrix(n):
 if 'matrix' in n:return np.array(n['matrix'],dtype=np.float64).reshape((4,4),order='F')
 t=n.get('translation',[0,0,0]);x,y,z,w=n.get('rotation',[0,0,0,1]);s=n.get('scale',[1,1,1])
 m=np.array([[1-2*y*y-2*z*z,2*x*y-2*z*w,2*x*z+2*y*w,0],[2*x*y+2*z*w,1-2*x*x-2*z*z,2*y*z-2*x*w,0],[2*x*z-2*y*w,2*y*z+2*x*w,1-2*x*x-2*y*y,0],[0,0,0,1]],dtype=np.float64)
 m[:3,:3] *= s;m[:3,3]=t;return m

def source_parts(d,buf,spec):
 c,s=math.cos(spec['yaw']),math.sin(spec['yaw']);root=np.array([[c,0,s,0],[0,1,0,0],[-s,0,c,0],[0,0,0,1]],dtype=np.float64);root[:3,:3]*=spec['scale'];parts=[]
 def visit(i,parent):
  node=d['nodes'][i];m=parent@local_matrix(node)
  if 'mesh' in node:
   for p in d['meshes'][node['mesh']]['primitives']:
    assert p.get('mode',4)==4 and not p.get('targets')
    a={k:accessor(d,buf,ix) for k,ix in p['attributes'].items()}
    pos=a['POSITION'].astype(np.float64);a['POSITION']=(pos@m[:3,:3].T+m[:3,3]).astype('<f4')
    if 'NORMAL' in a:
     n=a['NORMAL']@np.linalg.inv(m[:3,:3]);a['NORMAL']=(n/np.maximum(1e-20,np.linalg.norm(n,axis=1,keepdims=True))).astype('<f4')
    if 'TANGENT' in a:
     t=a['TANGENT'][:,:3]@m[:3,:3].T;t/=np.maximum(1e-20,np.linalg.norm(t,axis=1,keepdims=True));a['TANGENT']=np.column_stack((t,a['TANGENT'][:,3]*np.sign(np.linalg.det(m[:3,:3])))).astype('<f4')
    ix=accessor(d,buf,p['indices']).reshape(-1) if 'indices' in p else np.arange(len(pos),dtype=np.uint32)
    if np.linalg.det(m[:3,:3])<0:ix=ix.reshape((-1,3))[:,[0,2,1]].reshape(-1)
    parts.append(dict(name=node.get('name','part'),material=p.get('material',0),attrs=a,indices=ix))
  for ch in node.get('children',[]):visit(ch,m)
 for i in d['scenes'][d.get('scene',0)]['nodes']:visit(i,root)
 return parts

def image_bytes(d,buf,idx):
 v=d['bufferViews'][d['images'][idx]['bufferView']];return buf[v.get('byteOffset',0):v.get('byteOffset',0)+v['byteLength']]

def rgba_image(data):
 im=Image.open(io.BytesIO(data));im.load()
 if 'A' in im.getbands() or 'transparency' in im.info:return im.convert('RGBA')
 return im.convert('RGB')

def roles_for(d):
 roles={}
 def use(t,role):
  if t is not None:roles.setdefault(d['textures'][t['index']]['source'],set()).add(role)
 for m in d.get('materials',[]):
  p=m.get('pbrMetallicRoughness',{});use(p.get('baseColorTexture'),'colour');use(p.get('metallicRoughnessTexture'),'data')
  use(m.get('normalTexture'),'normal');use(m.get('occlusionTexture'),'data');use(m.get('emissiveTexture'),'colour')
  for ext in m.get('extensions',{}).values():
   for k,t in ext.items():
    if k.endswith('Texture'):use(t,'data' if 'specular' in k.lower() else 'colour')
 return roles

def reduce_image(im,role,limit=MAX_TEXTURE):
 w,h=im.size;factor=min(1,limit/max(w,h));size=(max(1,round(w*factor)),max(1,round(h*factor)))
 if size!=im.size:
  im=im.resize(size,Image.Resampling.LANCZOS)
  if role=='normal':
   v=np.asarray(im.convert('RGB'),dtype=np.float32)/127.5-1.;v/=np.maximum(1e-8,np.linalg.norm(v,axis=2,keepdims=True));im=Image.fromarray(np.clip(np.rint((v+1)*127.5),0,255).astype(np.uint8),'RGB')
 return im

class Writer:
 def __init__(self,d):self.d=d;self.buf=bytearray();d['bufferViews']=[];d['accessors']=[]
 def view(self,data,target=None):
  while len(self.buf)%4:self.buf.append(0)
  v={'buffer':0,'byteOffset':len(self.buf),'byteLength':len(data)}
  if target:v['target']=target
  index=len(self.d['bufferViews']);self.d['bufferViews'].append(v);self.buf.extend(data);return index
 def attribute(self,array,index=False):
  a=np.ascontiguousarray(array,dtype='<u4' if index else '<f4');count=len(a);n=1 if index else a.shape[1]
  v=self.view(a.tobytes(),34963 if index else 34962);obj={'bufferView':v,'componentType':5125 if index else 5126,'count':count,'type':'SCALAR' if n==1 else 'VEC'+str(n)}
  if not index:obj.update(min=a.min(axis=0).tolist(),max=a.max(axis=0).tolist())
  i=len(self.d['accessors']);self.d['accessors'].append(obj);return i
 def finish(self,path):
  self.d['buffers']=[{'byteLength':len(self.buf)}]
  while len(self.buf)%4:self.buf.append(0)
  js=json.dumps(self.d,ensure_ascii=False,separators=(',',':')).encode();js+=b' '*((-len(js))%4)
  out=struct.pack('<III',0x46546c67,2,28+len(js)+len(self.buf))+struct.pack('<II',len(js),0x4e4f534a)+js+struct.pack('<II',len(self.buf),0x004e4942)+self.buf
  path.write_bytes(out);return out

def convert(spec,source,out):
 d,buf,original=parse_glb(source/spec['file']);parts=source_parts(d,buf,spec);materials=copy.deepcopy(d['materials']);textures=copy.deepcopy(d.get('textures',[]));samplers=copy.deepcopy(d.get('samplers',[]));ims=[rgba_image(image_bytes(d,buf,i)) for i in range(len(d.get('images',[])))];changes=[]
 if spec['key']=='jeep':
  # The core MR sampler ignores alpha. The optional specular sampler reads
  # only alpha, so both source maps can share one exact RGBA texture.
  rgb=np.asarray(ims[4].convert('RGB'));alpha=np.asarray(ims[6].convert('RGBA'))[:,:,3];ims[4]=Image.fromarray(np.dstack((rgb,alpha)),'RGBA')
  materials[1]['extensions']['KHR_materials_specular']['specularTexture']['index']=4
  changes.append('Packed original glass specular alpha into glass metallic/roughness texture alpha, removing one GPU texture. Glass-only maps use 1024: base has three source colours and normal is 90% flat; 2048 body maps retain hero detail.')
 if spec['key']=='container':
  # The supplied specular RGB is exactly white; only its alpha varies. The
  # original F0 scalar maps to KHR_materials_specular, with core PBR fallback.
  old=materials[0]['extensions']['KHR_materials_pbrSpecularGlossiness'];sg=ims[1];assert np.all(np.asarray(sg)[:,:,:3]==255)
  rough=255-np.asarray(sg)[:,:,3];ao=np.asarray(ims[3].convert('RGB'))[:,:,0]
  ims[1]=Image.fromarray(np.stack((ao,rough,np.zeros_like(rough)),axis=2),'RGB')
  m=materials[0];m['pbrMetallicRoughness']={'baseColorFactor':old.get('diffuseFactor',[1,1,1,1]),'baseColorTexture':old['diffuseTexture'],'metallicFactor':0,'roughnessFactor':1,'metallicRoughnessTexture':{'index':1}};m['occlusionTexture']={'index':1}
  m['extensions']={'KHR_materials_specular':{'specularFactor':old['specularFactor'][0]/.04}}
  changes.append('Converted actual source specular/glossiness: ORM=(source AO, 1-source gloss alpha, 0 metal). Constant source dielectric F0 retained by optional KHR_materials_specular; core PBR works without deprecated extension.')
 # Keep only referenced image/texture records, including extension maps.
 used_textures=set()
 def collect(v):
  if isinstance(v,dict):
   for k,x in v.items():
    if k.endswith('Texture') and isinstance(x,dict) and 'index' in x:used_textures.add(x['index'])
    else:collect(x)
  elif isinstance(v,list):
   for x in v:collect(x)
 collect(materials);tmap={k:i for i,k in enumerate(sorted(used_textures))};used_images=sorted({textures[k]['source'] for k in used_textures});imap={k:i for i,k in enumerate(used_images)}
 def remap(v):
  if isinstance(v,dict):
   for k,x in v.items():
    if k.endswith('Texture') and isinstance(x,dict) and 'index' in x:x['index']=tmap[x['index']]
    else:remap(x)
  elif isinstance(v,list):
   for x in v:remap(x)
 remap(materials);newtextures=[]
 for k in sorted(used_textures):t=copy.deepcopy(textures[k]);t['source']=imap[t['source']];newtextures.append(t)
 ext=sorted({k for m in materials for k in m.get('extensions',{})})
 outdoc={'asset':{'version':'2.0','generator':'HOA source-preserving field-support preparation','copyright':f"{spec['title']} — {spec['creator']} — CC BY 4.0","extras":{'source':f"https://sketchfab.com/3d-models/{spec['uid']}",'sourceSHA256':sha(original),'license':'CC-BY-4.0','sourceAsset':d['asset']}},'scene':0,'scenes':[{'nodes':[]}],'nodes':[],'meshes':[],'materials':materials,'textures':newtextures,'samplers':samplers,'images':[]}
 if ext:outdoc['extensionsUsed']=ext
 w=Writer(outdoc);roleDoc=copy.deepcopy(d);roleDoc['materials']=materials;roleDoc['textures']=newtextures;roles=roles_for(roleDoc);image_report=[]
 for source_idx in used_images:
  idx=imap[source_idx];im=ims[source_idx];old_size=list(im.size);rs=roles.get(idx,set());role='normal' if 'normal' in rs else 'colour' if rs=={'colour'} else 'data';im=reduce_image(im,role,1024 if spec['key']=='storage' or spec['key']=='jeep' and source_idx>=3 else MAX_TEXTURE);data=io.BytesIO()
  if role=='colour' and im.mode=='RGB':im.save(data,format='JPEG',quality=93,subsampling=0,optimize=True);mime='image/jpeg'
  else:im.save(data,format='PNG',optimize=True,compress_level=9);mime='image/png'
  payload=data.getvalue();v=w.view(payload);outdoc['images'].append({'name':f"{spec['key']}-{source_idx}-{role}",'bufferView':v,'mimeType':mime});image_report.append({'sourceIndex':source_idx,'role':role,'sourceSize':old_size,'size':list(im.size),'mimeType':mime,'bytes':len(payload),'sha256':sha(payload),'alpha':im.mode=='RGBA'})
 if spec['key']=='storage':
  groups=[('crates-covered',[p for p in parts if p['name'].startswith('Crate') or p['name']=='Cloth_Cloth_0']),('barrels-covered',[p for p in parts if p['name'].startswith('Barrel') or p['name']=='Cloth2_Cloth2_0'])]
 else:groups=[(spec['key'],parts)]
 variants=[]
 for name,assembly in groups:
  positions=np.concatenate([p['attrs']['POSITION'] for p in assembly]);lo=positions.min(axis=0);hi=positions.max(axis=0);offset=np.array([(lo[0]+hi[0])/2,lo[1],(lo[2]+hi[2])/2],dtype=np.float32)
  parent=len(outdoc['nodes']);outdoc['nodes'].append({'name':name,'children':[],'extras':{'variant':name,'dimensions':(hi-lo).tolist(),'grounded':True,'units':'metres'}});outdoc['scenes'][0]['nodes'].append(parent)
  triangles=0
  for material in sorted({p['material'] for p in assembly}):
   batch=[p for p in assembly if p['material']==material];keys=set.intersection(*(set(p['attrs']) for p in batch));assert 'POSITION'in keys and 'NORMAL'in keys
   merged={};cursor=0;ix=[]
   for p in batch:ix.append(p['indices']+cursor);cursor+=len(p['attrs']['POSITION'])
   for key in sorted(keys):
    arr=np.concatenate([p['attrs'][key] for p in batch]);
    if key=='POSITION':arr=arr-offset
    merged[key]=w.attribute(arr)
   indices=np.concatenate(ix);triangles+=len(indices)//3
   primitive={'attributes':merged,'indices':w.attribute(indices,True),'material':material,'mode':4};meshidx=len(outdoc['meshes']);outdoc['meshes'].append({'name':f'{name}-{materials[material].get("name",material)}','primitives':[primitive]});ni=len(outdoc['nodes']);outdoc['nodes'].append({'name':outdoc['meshes'][-1]['name'],'mesh':meshidx,'extras':{'sourceMeshes':[p['name'] for p in batch]}});outdoc['nodes'][parent]['children'].append(ni)
  variants.append({'name':name,'dimensions':(hi-lo).tolist(),'sourceMeshes':[p['name'] for p in assembly],'triangles':triangles,'parts':len({p['material'] for p in assembly})})
 source_tris=sum(len(p['indices'])//3 for p in parts);assert sum(v['triangles'] for v in variants)==source_tris
 output=w.finish(out/spec['output'])
 return {'id':spec['key'],'file':spec['output'],'title':spec['title'],'creator':spec['creator'],'creatorURL':f"https://sketchfab.com/{spec['handle']}",'sourceURL':f"https://sketchfab.com/3d-models/{spec['uid']}",'license':'CC-BY-4.0','licenseURL':'https://creativecommons.org/licenses/by/4.0/','sourceFile':spec['file'],'sourceBytes':len(original),'sourceSHA256':sha(original),'bytes':len(output),'sha256':sha(output),'sourceTriangles':source_tris,'triangles':source_tris,'variants':variants,'images':image_report,'units':'metres','upAxis':'+y','frontAxis':'-z' if spec['key']!='storage' else None,'changes':['Baked source node transforms; retained every source triangle, normal, tangent and shared UV channel.','Grounded and horizontally centred intact assemblies; metre units.','Batched static parts by original material; no decimation.',('Capped small storage-prop images at 1024' if spec['key']=='storage' else 'Capped vehicle/container images at 2048')+' without upscaling; resampled normal maps renormalized. Opaque colour uses JPEG 93 with 4:4:4 sampling; alpha, normal and packed data remain PNG.']+changes}

def main():
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--source',type=Path,required=True);p.add_argument('--out',type=Path,default=HERE/'assets/vendor/hoa-field-support');args=p.parse_args();args.out.mkdir(parents=True,exist_ok=True)
 report={'schema':1,'preparedFor':'Horizon of Aces','license':'CC-BY-4.0','maxTextureSize':MAX_TEXTURE,'assets':[]}
 for spec in SPECS:
  item=convert(spec,args.source,args.out);report['assets'].append(item);print(f"{item['file']}: {item['sourceBytes']/1e6:.2f} MB -> {item['bytes']/1e6:.2f} MB; {item['triangles']:,} original triangles",flush=True)
 (args.out/'manifest.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')
 lines=['# Uploaded field-support assets','', 'These three models were supplied by the user as local GLB and ZIP downloads. The originals are not changed. All are **CC BY 4.0**. Attribution is retained below and in the GLB metadata. The Jeep is generic ground support scenery; it does not establish a fictional military operator or combat designation.','']
 for a in report['assets']:
  lines.extend([f"## {a['title']}",'',f"**Creator:** [{a['creator']}]({a['creatorURL']})",'',f"**Source:** {a['sourceURL']}",'',f"**License:** [{a['license']}]({a['licenseURL']})",'',f"**Runtime file:** `{a['file']}` — {a['bytes']/1e6:.2f} MB, {a['triangles']:,} original triangles.",''])
  for v in a['variants']:
   x,y,z=v['dimensions'];lines.append(f"- `{v['name']}`: {x:.6f} m wide × {y:.6f} m high × {z:.6f} m deep; {v['parts']} material batches; floor at Y=0.")
  lines+=['']+[f'- {c}'for c in a['changes']]+['',f"Source SHA-256: `{a['sourceSHA256']}`",'',f"Runtime SHA-256: `{a['sha256']}`",'']
 lines+=['## Reproduction and interpretation','', '`python tools/convert-field-support.py --source /path/to/user/uploads` (NumPy and Pillow). The manifest records original and output hashes, texture dimensions, encoding and original assembly names. The Jeep source unit was normalized by 0.01; container and storage source dimensions were retained. Jeep nose and container door end face -Z. Both use Y-up. Crates and barrels remain two complete covered assemblies with their original cloth and source positions relative to the enclosed props.','', 'The separately linked Marbore jet engine is not part of these three converted uploads. No model or texture was extracted from its Sketchfab viewer. An authorised source upload is required before that engine can be imported; no substitute engine is shipped.','']
 (args.out/'SOURCE.md').write_text('\n'.join(lines))
if __name__=='__main__':main()
