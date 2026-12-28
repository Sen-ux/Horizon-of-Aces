#!/usr/bin/env python3
"""Verify shipped foliage bytes, source correspondence, rooted bounds and pixels.

Run with --source-dir pointing at the unmodified user uploads. This performs
actual PNG decoding; the separate Node runtime test intentionally stubs pixels.
"""
import argparse, hashlib, importlib.util, io, json
from pathlib import Path
import numpy as np
from PIL import Image

spec=importlib.util.spec_from_file_location('field_builder',Path(__file__).with_name('build-field-foliage.py'))
builder=importlib.util.module_from_spec(spec);spec.loader.exec_module(builder)
parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--source-dir',type=Path,required=True);a=parser.parse_args()
root=Path(__file__).resolve().parents[1]/'assets/vendor/hoa-field-foliage';manifest=json.loads((root/'manifest.json').read_text());reports=[]

def image_bytes(asset,index):
 image=asset.doc['images'][index];view=asset.doc['bufferViews'][image['bufferView']];start=view.get('byteOffset',0)
 return asset.bin[start:start+view['byteLength']]

for record in manifest['assets']:
 source=builder.Source(a.source_dir/record['sourceFile']);output=builder.Source(root/record['file'])
 assert hashlib.sha256(source.bytes).hexdigest()==record['sourceSha256'],'Source upload changed'
 assert hashlib.sha256(output.bytes).hexdigest()==record['sha256'],'Manifest does not match shipped binary'
 assert len(output.bytes)==record['bytes']
 assert len(output.bytes)<(6_000_000 if record['file']=='winter-trees.glb' else 2_200_000),'Foliage payload budget exceeded'
 assert all('uri'not in item for key in ['buffers','images'] for item in output.doc[key]),'Derived assets must be self-contained'
 for key,value in source.doc['asset'].get('extras',{}).items():assert output.doc['asset']['extras'][key]==value,'Embedded creator/licence/source metadata changed'
 assert all(m.get('alphaMode')=='MASK' and m.get('alphaCutoff')==.25 and m.get('doubleSided') for m in output.doc['materials']),'Both source cutout materials must survive as stable alpha masks'

 copied_accessors=0;triangle_total=0;variant_report=[]
 for variant in record['variants']:
  root_index=output.names[variant['name']];node=output.doc['nodes'][root_index]
  assert len(node['children'])==2,'Complete source variant requires both authored materials'
  points=[];triangles=0
  for index in node['children']:
   child=output.doc['nodes'][index];source_node=source.doc['nodes'][source.names[child['extras']['sourceNode']]]
   assert child['extras']['sourceNode']in variant['sourceNodes']
   original=source.doc['meshes'][source_node['mesh']];derived=output.doc['meshes'][child['mesh']]
   assert len(original['primitives'])==len(derived['primitives'])
   assert np.linalg.det(output.world(index)[:3,:3])>0,'Source winding must stay right-handed'
   for old,new in zip(original['primitives'],derived['primitives']):
    assert old['attributes'].keys()==new['attributes'].keys(),'Original UV/normal attributes missing'
    for attr,old_index in old['attributes'].items():
     new_index=new['attributes'][attr]
     assert source.accessor_bytes(old_index)==output.accessor_bytes(new_index),f'Authored {attr} values were rebuilt'
     copied_accessors+=1
    assert source.accessor_bytes(old['indices'])==output.accessor_bytes(new['indices']),'Source topology changed'
    triangles+=output.doc['accessors'][new['indices']]['count']//3;copied_accessors+=1
    normals=output.accessor(new['attributes']['NORMAL']);assert np.isfinite(normals).all();assert np.max(np.abs(np.linalg.norm(normals,axis=1)-1))<.005,'Source normals must remain valid'
   points.append(output.points(index))
  points=np.concatenate(points);low=points.min(0);high=points.max(0)
  assert np.isfinite(points).all()
  assert abs(low[1])<1e-5 and abs(high[1]-variant['heightMetres'])<1e-5,'Actual transformed vertices must be grounded and metre scaled'
  assert low[0]<=0<=high[0] and low[2]<=0<=high[2],'Root axis must remain inside the plant footprint'
  assert np.max(np.abs(low-np.asarray(variant['bounds']['min'])))<1e-5
  assert np.max(np.abs(high-np.asarray(variant['bounds']['max'])))<1e-5
  assert triangles==variant['triangles'];triangle_total+=triangles
  assert abs(np.hypot(points[:,0],points[:,2]).max()-variant['maxRadiusMetres'])<1e-5
  variant_report.append({'name':variant['name'],'triangles':triangles,'height':round(high[1]-low[1],6),'radius':round(variant['maxRadiusMetres'],6),'minimumY':round(low[1],8)})

 image_report=[]
 for image in record['images']:
  old=Image.open(io.BytesIO(image_bytes(source,image['sourceIndex'])));new_data=image_bytes(output,image['outputIndex']);new=Image.open(io.BytesIO(new_data));new.load()
  assert new.format=='PNG' and list(new.size)==image['outputSize']
  assert new.width<=old.width and new.height<=old.height and max(new.size)<=1024,'No texture upscaling or oversized upload'
  assert hashlib.sha256(new_data).hexdigest()==image['sha256']
  row={'index':image['outputIndex'],'size':list(new.size),'mode':new.mode}
  if 'A'in old.getbands():
   assert new.mode=='RGBA','Original leaf/branch alpha was flattened'
   h=new.getchannel('A').histogram();total=sum(h);transparent=sum(h[:64])/total;solid=sum(h[192:])/total
   assert transparent>.1 and solid>.02,'Leaf/branch cutouts lost their opaque or transparent regions'
   assert sum(h[1:255])>0,'Fine original edge alpha was discarded'
   row.update(transparentFraction=round(transparent,4),solidFraction=round(solid,4))
  image_report.append(row)
 assert len(image_report)==len(output.doc['images'])
 if record['file']=='winter-trees.glb':
  assert triangle_total==243
  assert all('normalTexture'in m and 'metallicRoughnessTexture'in m['pbrMetallicRoughness'] for m in output.doc['materials']),'Winter normal/roughness maps must be retained'
 else:assert triangle_total==96
 reports.append({'file':record['file'],'bytes':len(output.bytes),'copiedAccessors':copied_accessors,'variants':variant_report,'images':image_report})

print(json.dumps({'passed':True,'scope':'Actual source and shipped GLB topology, transforms, attribution metadata and decoded PNG alpha; GPU runtime is validated separately','reports':reports},indent=2))
