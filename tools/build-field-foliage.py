#!/usr/bin/env python3
"""Derive the supplied Sketchfab foliage GLBs without rebuilding their geometry.

Usage: python tools/build-field-foliage.py --source-dir /path/to/uploads
Requires Python 3, Pillow and NumPy. Source files are read-only. Positions, UVs,
indices and normals are retained byte for byte; only a node transform grounds
and scales each selected source asset. Embedded maps are repacked as PNG, with
source resolutions capped at 1024 (never enlarged). No network is used.
"""
from __future__ import annotations
import argparse, copy, hashlib, io, json, struct
from pathlib import Path
import numpy as np
from PIL import Image

COMPONENTS = {5120: ('i1',1),5121:('u1',1),5122:('<i2',2),5123:('<u2',2),5125:('<u4',4),5126:('<f4',4)}
WIDTHS = {'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT2':4,'MAT3':9,'MAT4':16}
WINTER_VARIANTS = [
 ('WinterFrostBirch', 'Winter_Trees_Planes_Winter_Trees_Planes_0', 'Winter_Trees_Branches.009_Winter_Trees_Branches_0'),
 ('WinterBareBirch', 'Winter_Trees_Planes.001_Winter_Trees_Planes_0', 'Winter_Trees_Branches.010_Winter_Trees_Branches_0'),
 ('WinterSlenderTree', 'Winter_Trees_Planes.007_Winter_Trees_Planes_0', 'Winter_Trees_Branches.011_Winter_Trees_Branches_0'),
]

class Source:
 def __init__(self,path):
  self.path=path;self.bytes=path.read_bytes()
  magic,version,length=struct.unpack_from('<4sII',self.bytes)
  assert magic==b'glTF' and version==2 and length==len(self.bytes)
  json_length,json_type=struct.unpack_from('<I4s',self.bytes,12)
  assert json_type==b'JSON'
  self.doc=json.loads(self.bytes[20:20+json_length]);offset=20+json_length
  binary_length,binary_type=struct.unpack_from('<I4s',self.bytes,offset)
  assert binary_type==b'BIN\0'
  self.bin=self.bytes[offset+8:offset+8+binary_length]
  self.parents={c:i for i,node in enumerate(self.doc['nodes']) for c in node.get('children',[])}
  self.names={node.get('name'):i for i,node in enumerate(self.doc['nodes'])}
 def accessor_bytes(self,index):
  a=self.doc['accessors'][index];assert 'sparse' not in a,'Sparse source accessors need explicit handling'
  view=self.doc['bufferViews'][a['bufferView']];assert view.get('buffer',0)==0
  width=COMPONENTS[a['componentType']][1]*WIDTHS[a['type']];stride=view.get('byteStride',width)
  start=view.get('byteOffset',0)+a.get('byteOffset',0)
  return b''.join(self.bin[start+i*stride:start+i*stride+width] for i in range(a['count']))
 def accessor(self,index):
  a=self.doc['accessors'][index]
  return np.frombuffer(self.accessor_bytes(index),dtype=COMPONENTS[a['componentType']][0]).reshape(-1,WIDTHS[a['type']])
 def world(self,index):
  n=self.doc['nodes'][index]
  if 'matrix' in n:m=np.asarray(n['matrix'],dtype=float).reshape(4,4,order='F')
  else:
   m=np.eye(4);m[:3,3]=n.get('translation',[0,0,0])
   x,y,z,w=n.get('rotation',[0,0,0,1])
   rotation=np.array([[1-2*y*y-2*z*z,2*x*y-2*z*w,2*x*z+2*y*w],[2*x*y+2*z*w,1-2*x*x-2*z*z,2*y*z-2*x*w],[2*x*z-2*y*w,2*y*z+2*x*w,1-2*x*x-2*y*y]])
   m[:3,:3]=rotation@np.diag(n.get('scale',[1,1,1]))
  return self.world(self.parents[index])@m if index in self.parents else m
 def points(self,index):
  node=self.doc['nodes'][index];matrix=self.world(index)
  rows=[]
  for primitive in self.doc['meshes'][node['mesh']]['primitives']:
   p=self.accessor(primitive['attributes']['POSITION'])
   rows.append((np.c_[p,np.ones(len(p))]@matrix.T)[:,:3])
  return np.concatenate(rows)

class Derived:
 def __init__(self,source,maximum):
  self.source=source;self.maximum=maximum;self.bin=bytearray();self.cache={};self.image_report=[];self.variant_report=[]
  self.doc={'asset':copy.deepcopy(source.doc['asset']),'scene':0,'scenes':[{'name':'HOA field foliage','nodes':[]}],'nodes':[],'meshes':[],'materials':[],'accessors':[],'bufferViews':[],'buffers':[],'images':[],'textures':[],'samplers':copy.deepcopy(source.doc.get('samplers',[]))}
  self.doc['asset']['generator']='HOA source-preserving foliage subset builder 1'
  for k in ['extensionsUsed','extensionsRequired']:
   if source.doc.get(k):self.doc[k]=copy.deepcopy(source.doc[k])
 def buffer_view(self,data,target=None):
  while len(self.bin)%4:self.bin.append(0)
  v={'buffer':0,'byteOffset':len(self.bin),'byteLength':len(data)}
  if target:v['target']=target
  self.bin.extend(data);self.doc['bufferViews'].append(v);return len(self.doc['bufferViews'])-1
 def cached(self,category,index,build):
  key=(category,index)
  if key not in self.cache:self.cache[key]=build()
  return self.cache[key]
 def accessor(self,index):
  def build():
   a=copy.deepcopy(self.source.doc['accessors'][index]);view=self.source.doc['bufferViews'][a['bufferView']]
   a['bufferView']=self.buffer_view(self.source.accessor_bytes(index),view.get('target'));a.pop('byteOffset',None)
   self.doc['accessors'].append(a);return len(self.doc['accessors'])-1
  return self.cached('accessor',index,build)
 def image(self,index):
  def build():
   image=self.source.doc['images'][index];view=self.source.doc['bufferViews'][image['bufferView']];start=view.get('byteOffset',0)
   original=self.source.bin[start:start+view['byteLength']];im=Image.open(io.BytesIO(original));source_size=list(im.size)
   # RGB channels of all colour/cutout/PBR maps remain separate. RGBA is never
   # flattened; this also preserves the soft edge alpha used by MASK materials.
   mode='RGBA' if 'A' in im.getbands() else 'RGB';im=im.convert(mode)
   if max(im.size)>self.maximum:
    ratio=self.maximum/max(im.size);im=im.resize((max(1,round(im.width*ratio)),max(1,round(im.height*ratio))),Image.Resampling.LANCZOS)
   out=io.BytesIO();im.save(out,format='PNG',optimize=True,compress_level=9);data=out.getvalue()
   i=len(self.doc['images']);self.doc['images'].append({'name':image.get('name',f'SourceMap{index}'),'mimeType':'image/png','bufferView':self.buffer_view(data)})
   self.image_report.append({'sourceIndex':index,'outputIndex':i,'sourceSize':source_size,'outputSize':list(im.size),'mode':im.mode,'bytes':len(data),'sha256':hashlib.sha256(data).hexdigest()})
   return i
  return self.cached('image',index,build)
 def texture(self,index):
  def build():
   texture=copy.deepcopy(self.source.doc['textures'][index]);texture['source']=self.image(texture['source']);self.doc['textures'].append(texture);return len(self.doc['textures'])-1
  return self.cached('texture',index,build)
 def material(self,index):
  def build():
   m=copy.deepcopy(self.source.doc['materials'][index])
   def visit(v):
    if isinstance(v,dict):
     for key,child in v.items():
      if key.endswith('Texture') and isinstance(child,dict) and 'index'in child:child['index']=self.texture(child['index'])
      else:visit(child)
    elif isinstance(v,list):
     for child in v:visit(child)
   visit(m)
   if m.get('alphaMode')=='BLEND':m.update(alphaMode='MASK',alphaCutoff=.25)
   m['doubleSided']=True
   m.setdefault('extras',{})['hoaChange']='Original alpha retained; alpha-mask rendering replaces blended cards to prevent sorting artefacts.'
   self.doc['materials'].append(m);return len(self.doc['materials'])-1
  return self.cached('material',index,build)
 def mesh(self,index):
  def build():
   m=copy.deepcopy(self.source.doc['meshes'][index])
   for p in m['primitives']:
    p['attributes']={k:self.accessor(a) for k,a in p['attributes'].items()}
    if 'indices'in p:p['indices']=self.accessor(p['indices'])
    if 'material'in p:p['material']=self.material(p['material'])
    assert 'targets' not in p,'Morph targets need explicit handling'
   self.doc['meshes'].append(m);return len(self.doc['meshes'])-1
  return self.cached('mesh',index,build)
 def variant(self,label,node_names,height,parts):
  indices=[self.source.names[n] for n in node_names];points=np.concatenate([self.source.points(i) for i in indices]);minimum=points.min(0);maximum=points.max(0)
  # A cross-card tree's lowest silhouette vertices describe the actual trunk
  # foot better than its asymmetric crown bounding box. The bush uses its full
  # base footprint, whose stems have several different rooted card positions.
  foot=self.source.points(indices[0]);low=foot[foot[:,1]<=foot[:,1].min()+.005]
  origin=np.array([np.unique(low[:,0]).mean(),minimum[1],np.unique(low[:,2]).mean()])
  if label=='TallBush':origin=np.array([(minimum[0]+maximum[0])/2,minimum[1],(minimum[2]+maximum[2])/2])
  factor=height/(maximum[1]-minimum[1]);normalise=np.eye(4);normalise[:3,:3]*=factor;normalise[:3,3]=-origin*factor
  normal_points=(points-origin)*factor;lo=normal_points.min(0);hi=normal_points.max(0)
  root_index=len(self.doc['nodes']);root={'name':label,'children':[],'extras':{'sourceNodes':node_names,'heightMetres':height,'sourceUnitScale':factor,'grounded':True}}
  self.doc['nodes'].append(root);self.doc['scenes'][0]['nodes'].append(root_index)
  tris=0;primitives=0
  for index,part in zip(indices,parts):
   node=self.source.doc['nodes'][index];mesh=self.source.doc['meshes'][node['mesh']]
   for p in mesh['primitives']:
    assert p.get('mode',4)==4
    tris+=self.source.doc['accessors'][p.get('indices',p['attributes']['POSITION'])]['count']//3;primitives+=1
   root['children'].append(len(self.doc['nodes']))
   self.doc['nodes'].append({'name':label+'_'+part,'mesh':self.mesh(node['mesh']),'matrix':(normalise@self.source.world(index)).flatten('F').tolist(),'extras':{'foliagePart':part,'sourceNode':node['name']}})
  self.variant_report.append({'name':label,'sourceNodes':node_names,'heightMetres':height,'rootSourceMetres':origin.tolist(),'sourceScale':factor,'bounds':{'min':lo.tolist(),'max':hi.tolist()},'maxRadiusMetres':float(np.hypot(normal_points[:,0],normal_points[:,2]).max()),'triangles':tris,'meshParts':primitives})
 def write(self,path):
  changes=['Selected complete authored plant meshes; source display terrain and unselected layout plants omitted.','Geometry accessors including indices, positions, UVs and normals copied without decimation or regeneration.','Node transforms remove display placement, ground roots at Y=0 and set metre scale.','Embedded original textures downsampled to at most '+str(self.maximum)+' pixels without enlargement; RGBA cutout alpha and normal/metallic-roughness maps retained.','Alpha blending converted to double-sided MASK with cutoff 0.25 for stable instanced leaf and branch cutouts.']
  extras=self.doc['asset'].setdefault('extras',{});extras['hoaDerived']={'sourceFile':self.source.path.name,'sourceSha256':hashlib.sha256(self.source.bytes).hexdigest(),'changes':changes}
  while len(self.bin)%4:self.bin.append(0)
  self.doc['buffers']=[{'byteLength':len(self.bin)}]
  json_bytes=json.dumps(self.doc,separators=(',',':'),ensure_ascii=False).encode()
  json_bytes+=b' '*((-len(json_bytes))%4)
  data=struct.pack('<4sII',b'glTF',2,28+len(json_bytes)+len(self.bin))+struct.pack('<I4s',len(json_bytes),b'JSON')+json_bytes+struct.pack('<I4s',len(self.bin),b'BIN\0')+self.bin
  path.parent.mkdir(parents=True,exist_ok=True);path.write_bytes(data)
  return {'file':path.name,'bytes':len(data),'sha256':hashlib.sha256(data).hexdigest(),'sourceFile':self.source.path.name,'sourceSha256':hashlib.sha256(self.source.bytes).hexdigest(),'sourceMetadata':copy.deepcopy(self.source.doc['asset'].get('extras',{})),'changes':changes,'variants':self.variant_report,'images':self.image_report}

def main():
 parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--source-dir',type=Path,required=True);parser.add_argument('--output-dir',type=Path,default=Path(__file__).resolve().parents[1]/'assets/vendor/hoa-field-foliage');parser.add_argument('--max-texture',type=int,default=1024);a=parser.parse_args()
 assert 256<=a.max_texture<=2048
 winter=Derived(Source(a.source_dir/'low_poly_winter_tree_pack.glb'),a.max_texture)
 for name,plane,branches in WINTER_VARIANTS:winter.variant(name,[plane,branches],9,['winter-silhouette','winter-branches'])
 bush=Derived(Source(a.source_dir/'tall_bush.glb'),a.max_texture)
 bush.variant('TallBush',['ST_TallBush_ST_Blades_2_Mat_0','ST_TallBush_ST_Blades_1_Mat_0'],1.65,['bush-broadleaf','bush-needles'])
 assets=[winter.write(a.output_dir/'winter-trees.glb'),bush.write(a.output_dir/'tall-bush.glb')]
 manifest={'version':1,'licence':'CC-BY-4.0','licenceUrl':'https://creativecommons.org/licenses/by/4.0/','generator':'tools/build-field-foliage.py','textureMaximum':a.max_texture,'additionalTallBushCredits':['Original work: @yellika','Optimisation: @Moora','Uploaded by SCADL & Co'],'assets':assets}
 (a.output_dir/'manifest.json').write_text(json.dumps(manifest,indent=2,ensure_ascii=False)+'\n')
 print(json.dumps([{'file':x['file'],'bytes':x['bytes'],'variants':x['variants']}for x in assets],indent=2))

if __name__=='__main__':main()
