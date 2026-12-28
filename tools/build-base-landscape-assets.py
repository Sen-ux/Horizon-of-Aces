#!/usr/bin/env python3
"""Reproducible, local-only extraction of the supplied CC BY landscape GLBs.

Read the source GLBs, preserve UVs/normals/tangent handedness, flatten authored
node transforms, keep selected meshes, and embed only their used textures.
Never downloads a replacement source and never alters the uploaded originals.
"""
import argparse, copy, hashlib, io, json, math, pathlib, struct
import numpy as np
from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parents[1]
OUT = ROOT / 'assets/vendor/hoa-field-landscape'
TYPES = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
DIM = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}

class Source:
    def __init__(self, path):
        self.path = pathlib.Path(path); self.bytes = self.path.read_bytes()
        assert self.bytes[:4] == b'glTF'
        offset = 12
        while offset < len(self.bytes):
            n, kind = struct.unpack_from('<II', self.bytes, offset)
            data = self.bytes[offset + 8:offset + 8 + n]
            if kind == 0x4e4f534a: self.g = json.loads(data)
            elif kind == 0x004e4942: self.bin = data
            offset += 8 + n
        self.world = {}
        def visit(i, parent):
            node = self.g['nodes'][i]
            if 'matrix' in node: matrix = np.array(node['matrix']).reshape(4, 4).T
            else:
                x, y, z, w = node.get('rotation', [0, 0, 0, 1])
                matrix = np.eye(4)
                matrix[:3, :3] = np.array([[1-2*(y*y+z*z), 2*(x*y-z*w), 2*(x*z+y*w)],
                    [2*(x*y+z*w), 1-2*(x*x+z*z), 2*(y*z-x*w)],
                    [2*(x*z-y*w), 2*(y*z+x*w), 1-2*(x*x+y*y)]]) @ np.diag(node.get('scale', [1,1,1]))
                matrix[:3, 3] = node.get('translation', [0,0,0])
            self.world[i] = parent @ matrix
            for child in node.get('children', []): visit(child, self.world[i])
        for i in self.g['scenes'][self.g.get('scene', 0)]['nodes']: visit(i, np.eye(4))

    def array(self, index):
        a = self.g['accessors'][index]; v = self.g['bufferViews'][a['bufferView']]
        dtype = np.dtype(TYPES[a['componentType']]); width = DIM[a['type']]
        data = np.ndarray((a['count'], width), dtype=dtype, buffer=self.bin,
            offset=v.get('byteOffset', 0)+a.get('byteOffset', 0),
            strides=(v.get('byteStride', width*dtype.itemsize), dtype.itemsize)).copy()
        if a.get('normalized') and a['componentType'] != 5126:
            data = data.astype(np.float32)/np.iinfo(dtype).max
        return data

    def primitive(self, node_index, primitive_index=0):
        node = self.g['nodes'][node_index]; p = self.g['meshes'][node['mesh']]['primitives'][primitive_index]
        attrs = {k: self.array(v) for k, v in p['attributes'].items()}
        W = self.world[node_index]; xyz = attrs['POSITION']
        attrs['POSITION'] = xyz @ W[:3, :3].T + W[:3, 3]
        if 'NORMAL' in attrs:
            normal = attrs['NORMAL'] @ np.linalg.inv(W[:3, :3]); normal /= np.linalg.norm(normal, axis=1, keepdims=True).clip(1e-12)
            attrs['NORMAL'] = normal
        if 'TANGENT' in attrs:
            tangent = attrs['TANGENT'][:, :3] @ W[:3, :3].T
            tangent /= np.linalg.norm(tangent, axis=1, keepdims=True).clip(1e-12)
            attrs['TANGENT'] = np.column_stack((tangent, attrs['TANGENT'][:, 3]*np.sign(np.linalg.det(W[:3, :3]))))
        indices = self.array(p['indices']).ravel() if 'indices' in p else np.arange(len(xyz))
        if np.linalg.det(W[:3, :3]) < 0: indices = indices.reshape(-1,3)[:, [0,2,1]].ravel()
        return {'name': node.get('name', str(node_index)), 'node': node_index, 'attrs': attrs, 'indices': indices, 'material': p.get('material', 0)}

    def image(self, index):
        if index in getattr(self, 'extra_images', {}):return self.extra_images[index]
        image = self.g['images'][index]; v = self.g['bufferViews'][image['bufferView']]
        return self.bin[v.get('byteOffset',0):v.get('byteOffset',0)+v['byteLength']], image['mimeType']

def atlas_sticks(source, primitives):
    """Preserve all native 256px pixels; join twenty stick surfaces into one draw."""
    side=256;pad=8;cell=side+2*pad;columns=5;rows=4
    atlases=[Image.new('RGB',(columns*cell,rows*cell)) for _ in range(2)]
    joined={k:[] for k in primitives[0]['attrs']};indices=[];offset=0
    for i,p in enumerate(primitives):
        mat=source.g['materials'][p['material']];x=i%columns*cell;y=i//columns*cell
        for channel,info in enumerate([mat['pbrMetallicRoughness']['baseColorTexture'],mat['normalTexture']]):
            data,_=source.image(source.g['textures'][info['index']]['source']);im=Image.open(io.BytesIO(data)).convert('RGB');assert im.size==(side,side)
            # Edge padding prevents neighbouring images leaking into mip levels.
            a=np.pad(np.asarray(im),((pad,pad),(pad,pad),(0,0)),mode='edge');atlases[channel].paste(Image.fromarray(a),(x,y))
        for k,a in p['attrs'].items():
            a=a.copy()
            if k=='TEXCOORD_0':a[:,0]=(a[:,0]*side+x+pad)/(columns*cell);a[:,1]=(a[:,1]*side+y+pad)/(rows*cell)
            joined[k].append(a)
        indices.append(p['indices']+offset);offset+=len(p['attrs']['POSITION'])
    source.extra_images={};tex=[]
    for channel,im in enumerate(atlases):
        stream=io.BytesIO();fmt='JPEG' if channel==0 else 'PNG'
        im.save(stream,fmt,**({'quality':94,'subsampling':0,'optimize':True} if channel==0 else {'optimize':True}));ii=len(source.g['images']);source.g['images'].append({})
        source.extra_images[ii]=(stream.getvalue(),'image/jpeg' if channel==0 else 'image/png');ti=len(source.g['textures']);source.g['textures'].append({'source':ii});tex.append(ti)
    mi=len(source.g['materials']);source.g['materials'].append({'name':'Source_sticks_native_256_atlas','doubleSided':True,'normalTexture':{'index':tex[1]},'pbrMetallicRoughness':{'baseColorTexture':{'index':tex[0]},'metallicFactor':0,'roughnessFactor':.96}})
    return [{'name':'Stick_pile_source_geometry','node':[p['node'] for p in primitives],'attrs':{k:np.concatenate(v) for k,v in joined.items()},'indices':np.concatenate(indices),'material':mi}]

def components(primitive):
    """Connected source surfaces, including vertices split at authored UV seams."""
    a = primitive['attrs']['POSITION']; ids = {}; weld = []
    for p in a:
        key = tuple(np.round(p, 5)); weld.append(ids.setdefault(key, len(ids)))
    parent = list(range(len(ids)))
    def root(x):
        while parent[x] != x: parent[x] = parent[parent[x]]; x = parent[x]
        return x
    for a,b,c in np.array(weld)[primitive['indices'].reshape(-1,3)]:
        ra = root(a); parent[root(b)] = ra; parent[root(c)] = ra
    groups = {}
    for face, tri in enumerate(primitive['indices'].reshape(-1,3)):
        groups.setdefault(root(weld[tri[0]]), []).append(face)
    result=[]
    for faces in groups.values():
        indices=primitive['indices'].reshape(-1,3)[faces].ravel(); used, inverse=np.unique(indices, return_inverse=True)
        q={**primitive,'attrs':{k:v[used].copy() for k,v in primitive['attrs'].items()},'indices':inverse.astype(np.uint32)}
        result.append(q)
    return sorted(result, key=lambda p:len(p['indices']), reverse=True)

def save_glb(source, primitives, destination, width=None, normalize=True, extra=None):
    g={'asset':{'version':'2.0','generator':'HOA uploaded landscape extraction (source geometry, UVs and maps retained)',
         'extras':{'source':source.g['asset'].get('extras',{}),'sourceSHA256':hashlib.sha256(source.bytes).hexdigest(),**(extra or {})}},
       'scene':0,'scenes':[{'nodes':[]}],'nodes':[],'meshes':[],'buffers':[{}],'bufferViews':[],'accessors':[], 'materials':[], 'textures':[], 'images':[], 'samplers':[]}
    if source.g.get('extensionsUsed'):g['extensionsUsed']=copy.deepcopy(source.g['extensionsUsed'])
    binary=bytearray(); materials={};textures={};images={};samplers={};image_report=[]
    def buffer(data, target=None):
        while len(binary)%4:binary.append(0)
        view={'buffer':0,'byteOffset':len(binary),'byteLength':len(data)}
        if target:view['target']=target
        index=len(g['bufferViews']);g['bufferViews'].append(view);binary.extend(data);return index
    def acc(data, kind):
        data=np.asarray(data,dtype=np.uint32 if kind=='SCALAR' else np.float32)
        if kind=='SCALAR' and data.max(initial=0)<65536:data=data.astype(np.uint16)
        item={'bufferView':buffer(data.tobytes(),34963 if kind=='SCALAR' else 34962),'componentType':5123 if data.dtype==np.uint16 else 5125 if kind=='SCALAR' else 5126,'count':len(data),'type':kind}
        if kind!='SCALAR':item.update(min=data.min(axis=0).tolist(),max=data.max(axis=0).tolist())
        index=len(g['accessors']);g['accessors'].append(item);return index
    def image(old):
        if old in images:return images[old]
        data,mime=source.image(old);im=Image.open(io.BytesIO(data)); original=list(im.size)
        # Retain native image bytes below 2K. Normal green-channel convention
        # remains that of the supplied glTF, not its separate Unreal FBX ZIP.
        is_normal=old in {source.g['textures'][m['normalTexture']['index']]['source'] for m in source.g['materials'] if 'normalTexture' in m}
        is_control=old in {source.g['textures'][info['index']]['source'] for m in source.g['materials'] for info in [m.get('occlusionTexture',{}),m.get('pbrMetallicRoughness',{}).get('metallicRoughnessTexture',{})] if 'index' in info}
        limit=1024 if source.path.stem in ['cliff_rock_boulder_field','moss_covered_rock_pile'] and (is_normal or is_control) else 2048
        if max(im.size)>limit:
            if im.mode=='P':im=im.convert('RGBA' if 'transparency' in im.info else 'RGB')
            scale=limit/max(im.size);size=tuple(max(1,round(v*scale)) for v in im.size)
            if is_normal:
                im=im.convert('RGB').resize(size,Image.Resampling.LANCZOS)
                normal=np.asarray(im,dtype=np.float32)/127.5-1
                normal/=np.linalg.norm(normal,axis=2,keepdims=True).clip(1e-6)
                im=Image.fromarray(np.uint8(np.clip((normal+1)*127.5,0,255)))
            else:im=im.resize(size,Image.Resampling.LANCZOS)
            stream=io.BytesIO();fmt='PNG' if 'A' in im.mode or is_control or is_normal else 'JPEG'
            im.save(stream,fmt,**({'quality':94,'subsampling':0,'optimize':True} if fmt=='JPEG' else {'optimize':True}))
            data=stream.getvalue();mime='image/png' if fmt=='PNG' else 'image/jpeg'
        index=len(g['images']);images[old]=index
        g['images'].append({'name':f'{source.path.stem}_image_{old}','bufferView':buffer(data),'mimeType':mime})
        image_report.append({'sourceIndex':old,'sourceSize':original,'size':list(im.size),'sha256':hashlib.sha256(data).hexdigest(),'bytes':len(data),'mimeType':mime})
        return index
    def tex(old):
        if old in textures:return textures[old]
        t=copy.deepcopy(source.g['textures'][old]);t['source']=image(t['source'])
        if 'sampler' in t:
            s=t['sampler']
            if s not in samplers:samplers[s]=len(g['samplers']);g['samplers'].append(copy.deepcopy(source.g['samplers'][s]))
            t['sampler']=samplers[s]
        index=len(g['textures']);textures[old]=index;g['textures'].append(t);return index
    def remap(value):
        if isinstance(value,dict):
            for k,v in value.items():
                if k.endswith('Texture') and isinstance(v,dict) and 'index' in v:v['index']=tex(v['index'])
                else:remap(v)
        elif isinstance(value,list):
            for v in value:remap(v)
    positions=np.concatenate([p['attrs']['POSITION'] for p in primitives])
    low=positions.min(axis=0);high=positions.max(axis=0);origin=(low+high)/2;origin[1]=low[1]
    scale=width/max(high[0]-low[0],high[2]-low[2]) if width else 1
    for p in primitives:
        mat=p['material']
        if mat not in materials:
            m=copy.deepcopy(source.g['materials'][mat]);m.pop('emissiveTexture',None);m['emissiveFactor']=[0,0,0]
            remap(m);materials[mat]=len(g['materials']);g['materials'].append(m)
        attrs={k:v.copy() for k,v in p['attrs'].items()}
        if normalize:attrs['POSITION']=(attrs['POSITION']-origin)*scale
        q={'attributes':{k:acc(v,'VEC'+str(v.shape[1])) for k,v in attrs.items()},'indices':acc(p['indices'],'SCALAR'),'material':materials[mat],'mode':4}
        ni=len(g['nodes']);mi=len(g['meshes']);g['meshes'].append({'name':p['name'],'primitives':[q]});g['nodes'].append({'name':p['name'],'mesh':mi});g['scenes'][0]['nodes'].append(ni)
    while len(binary)%4:binary.append(0)
    g['buffers'][0]['byteLength']=len(binary)
    meta=json.dumps(g,separators=(',',':'),ensure_ascii=False).encode();meta+=b' '*(-len(meta)%4)
    data=struct.pack('<III',0x46546c67,2,12+8+len(meta)+8+len(binary))+struct.pack('<II',len(meta),0x4e4f534a)+meta+struct.pack('<II',len(binary),0x004e4942)+binary
    pathlib.Path(destination).write_bytes(data)
    return {'filename':pathlib.Path(destination).name,'bytes':len(data),'sha256':hashlib.sha256(data).hexdigest(),'triangles':sum(len(p['indices'])//3 for p in primitives),'sourceNodes':[p['node'] for p in primitives],'sourceBounds':[low.tolist(),high.tolist()],'sourceScale':scale,'dimensions':((high-low)*scale).tolist(),'textures':image_report}

if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('--uploads',type=pathlib.Path,required=True);parser.add_argument('--scratch',type=pathlib.Path,required=True)
    args=parser.parse_args();args.scratch.mkdir(parents=True,exist_ok=True);OUT.mkdir(parents=True,exist_ok=True)
    reports=[]
    def extract(filename,ids,target,width):
        s=Source(args.uploads/filename);ps=[s.primitive(i) for i in ids]
        report=save_glb(s,ps,args.scratch/(target+'.glb'),width,extra={'derivation':'selected source geometry; presentation removed; uniform scene scale; textures at most 2048; no generated replacement geometry'})
        reports.append(report);print(json.dumps({k:v for k,v in report.items() if k not in ['textures','sourceBounds']}),flush=True)
    for node,name,width in [(4,'rock-46',2.4),(12,'rock-40',2.8),(22,'rock-33',2.1),(54,'rock-17',1.8)]:extract('lowpoly_rocks_-_1.glb',[node],name,width)
    extract('cliff_rock_boulder_field.glb',[3,4,5],'cliff-field',11)
    extract('moss_covered_rock_pile.glb',[4,5,6],'moss-pile',7.5)
    s=Source(args.uploads/'thats_one_big_pile_of_stick.glb');ps=atlas_sticks(s,[s.primitive(i) for i in range(4,24)])
    reports.append(save_glb(s,ps,args.scratch/'stick-pile.glb',4.8,extra={'derivation':'all twenty source stick meshes combined; invisible plane removed; two 5x4 atlases with native 256px tiles and 8px gutters; uniform scene scale; no generated geometry'}))
    s=Source(args.uploads/'update_dirt_road_through_forest.glb')
    for node in [13,55]:
        parts=components(s.primitive(node));summary=[]
        for i,p in enumerate(parts[:20]):
            xyz=p['attrs']['POSITION'];summary.append({'component':i,'triangles':len(p['indices'])//3,'size':(xyz.max(axis=0)-xyz.min(axis=0)).round(3).tolist()})
        print('ROAD COMPONENTS',node,json.dumps(summary),flush=True)
        if parts:save_glb(s,[parts[0]],args.scratch/f'road-component-{node}.glb',2.2)
    (args.scratch/'pre-export-manifest.json').write_text(json.dumps(reports,indent=2))
