#!/usr/bin/env python3
"""Attach source provenance and audit the final offline landscape derivatives."""
import argparse, hashlib, importlib.util, io, json, pathlib, shutil, struct
from PIL import Image
ROOT=pathlib.Path(__file__).resolve().parents[1];OUT=ROOT/'assets/vendor/hoa-field-landscape'
SOURCES=[
 {'key':'rocks','file':'lowpoly_rocks_-_1.glb','zip':'lowpoly-rocks-1.zip','title':'Lowpoly Rocks - 1','author':'Loïc Norgeot','authorURL':'https://sketchfab.com/norgeotloic','url':'https://sketchfab.com/3d-models/lowpoly-rocks-1-d9ffac943bb24a609c1082c1aa118d76','outputs':['rock-46','rock-40','rock-33','rock-17']},
 {'key':'cliff','file':'cliff_rock_boulder_field.glb','zip':'cliff-rock-boulder-field.zip','title':'Cliff Rock Boulder Field','author':"Per's Scan Collection / PersScans",'authorURL':'https://sketchfab.com/perz_scans','url':'https://sketchfab.com/3d-models/cliff-rock-boulder-field-d1f2ce6f71aa4c19adbdc541cc888194','outputs':['cliff-field']},
 {'key':'moss','file':'moss_covered_rock_pile.glb','zip':'moss-covered-rock-pile.zip','title':'Moss covered rock pile','author':'Lassi Kaukonen','authorURL':'https://sketchfab.com/thesidekick','url':'https://sketchfab.com/3d-models/moss-covered-rock-pile-b7461a9388fc4a6f96726d54df7e641d','outputs':['moss-pile']},
 {'key':'sticks','file':'thats_one_big_pile_of_stick.glb','zip':'thats-one-big-pile-of-stick.zip','title':"That's one big pile of stick",'author':'Loïc Norgeot','authorURL':'https://sketchfab.com/norgeotloic','url':'https://sketchfab.com/3d-models/thats-one-big-pile-of-stick-ded075151a294ad094b43903ba2f8f59','outputs':['stick-pile']},
 {'key':'road','file':'update_dirt_road_through_forest.glb','zip':'update-dirt-road-through-forest.zip','title':'[UPDATE] Dirt Road Through Forest','author':'99.Miles','authorURL':'https://sketchfab.com/99.Miles','url':'https://sketchfab.com/3d-models/update-dirt-road-through-forest-c4676cdf7715484382400ff63faffd45','outputs':[],'status':'reference-only','reason':'Road, banks and broken-rock surfaces are baked into an elevated forest diorama. Wood_Log is the roadside fence-post mesh. Importing these would overlay the existing airfield terrain/collision and disrupt roads; no road geometry or imagery is shipped.'},
]
LICENSE='https://creativecommons.org/licenses/by/4.0/'
def digest(data):return hashlib.sha256(data).hexdigest()
def read(path):
 data=path.read_bytes();size=struct.unpack_from('<I',data,12)[0];return json.loads(data[20:20+size]),data[28+size:]
def write(path,g,binary):
 j=json.dumps(g,separators=(',',':'),ensure_ascii=False).encode();j+=b' '*(-len(j)%4)
 path.write_bytes(struct.pack('<III',0x46546c67,2,12+8+len(j)+8+len(binary))+struct.pack('<II',len(j),0x4e4f534a)+j+struct.pack('<II',len(binary),0x004e4942)+binary)

if __name__=='__main__':
 parser=argparse.ArgumentParser();parser.add_argument('--uploads',required=True,type=pathlib.Path);parser.add_argument('--prepared',required=True,type=pathlib.Path);args=parser.parse_args()
 spec=importlib.util.spec_from_file_location('hoa_source',ROOT/'tools/build-base-landscape-assets.py');module=importlib.util.module_from_spec(spec);spec.loader.exec_module(module)
 pre={a['filename']:a for a in json.loads((args.prepared/'pre-export-manifest.json').read_text())}
 for name in ['rock-46','rock-40','rock-33','rock-17']:shutil.copyfile(args.prepared/(name+'.glb'),OUT/(name+'.glb'))
 report={'license':'CC-BY-4.0','licenseURL':LICENSE,'sourcePolicy':'Only uploaded original GLBs are used. Source uploads remain unmodified. No fetched replacement models.','sources':SOURCES,'derived':[]}
 for source in SOURCES:
  source['license']='CC-BY-4.0';source['licenseURL']=LICENSE;source['sourceFiles']=[]
  for filename in [source['file'],source['zip']]:
   path=args.uploads/filename
   if path.exists():data=path.read_bytes();source['sourceFiles'].append({'filename':filename,'bytes':len(data),'sha256':digest(data)})
  for name in source['outputs']:
   path=OUT/(name+'.glb');g,binary=read(path)
   g['asset']['copyright']=f"{source['title']} by {source['author']}, CC BY 4.0. Source: {source['url']}. HOA derivative; see SOURCE.md."
   g['asset'].setdefault('extras',{}).update({'sourceURL':source['url'],'sourceTitle':source['title'],'sourceAuthor':source['author'],'sourceFile':source['file'],'sourceSHA256':source['sourceFiles'][0]['sha256'],'license':'CC-BY-4.0','licenseURL':LICENSE,'sourceNodes':pre[path.name]['sourceNodes'],'metresPerSourceUnit':pre[path.name]['sourceScale'],'modifications':'Selected source geometry; display surfaces removed; centred/grounded and uniformly scaled; source UVs and normal convention retained; dense scans have decimated source-mesh LODs; see SOURCE.md.'})
   write(path,g,binary);model=module.Source(path);near=[];far=[]
   for ni,node in enumerate(g['nodes']):
    if 'mesh' not in node:continue
    for pi in range(len(g['meshes'][node['mesh']]['primitives'])):(far if node.get('name','').endswith('_far') else near).append(model.primitive(ni,pi))
   def bounds(ps):
    xyz=module.np.concatenate([p['attrs']['POSITION'] for p in ps]);return [xyz.min(axis=0).tolist(),xyz.max(axis=0).tolist()]
   textures=[]
   for im in g['images']:
    v=g['bufferViews'][im['bufferView']];data=binary[v.get('byteOffset',0):v.get('byteOffset',0)+v['byteLength']];image=Image.open(io.BytesIO(data));image.load()
    assert max(image.size)<=2048
    textures.append({'name':im.get('name'),'size':list(image.size),'mode':image.mode,'mimeType':im['mimeType'],'bytes':len(data),'sha256':digest(data),'decodedRGBABytes':image.width*image.height*4})
   data=path.read_bytes();report['derived'].append({'id':name,'filename':path.name,'sourceKey':source['key'],'sourceFile':source['file'],'sourceSHA256':source['sourceFiles'][0]['sha256'],'sha256':digest(data),'bytes':len(data),'sourceNodes':pre[path.name]['sourceNodes'],'metresPerSourceUnit':pre[path.name]['sourceScale'],'nearTriangles':sum(len(p['indices'])//3 for p in near),'farTriangles':sum(len(p['indices'])//3 for p in far),'nearBounds':bounds(near),'farBounds':bounds(far) if far else None,'materials':len(g['materials']),'textures':textures})
 report['totals']={'networkBytes':sum(d['bytes'] for d in report['derived']),'decodedRGBABytes':sum(t['decodedRGBABytes'] for d in report['derived'] for t in d['textures'])}
 report['totals']['estimatedWithMipmapsBytes']=round(report['totals']['decodedRGBABytes']*4/3)
 (OUT/'manifest.json').write_text(json.dumps(report,indent=2,ensure_ascii=False)+'\n')
 print(json.dumps(report['totals']))
