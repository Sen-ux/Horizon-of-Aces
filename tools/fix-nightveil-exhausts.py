#!/usr/bin/env python3
"""Expose SB-2 fixed rear exhaust ducts without changing its wing or rig.

Two existing engine controls each represent an engine pair. Each fixed duct has
two open passages. The exit plane is behind the local wing surface, and both
dry-exhaust anchors sit immediately aft of it. Retired vector flap geometry is
left encoded but detached, so unrelated mesh buffers remain byte-identical.
"""
from pathlib import Path
from packed_model import PackedModel

ROOT = Path(__file__).resolve().parents[1]


def duct(model, material):
    p, n, ix = [], [], []
    def face(vertices, normal):
        k = len(p)//3
        for v in vertices:
            p.extend(v)
            n.extend(normal)
        ix.extend([k,k+1,k+2,k,k+2,k+3])
    def box(x0,x1,y0,y1,z0,z1):
        face([(x0,y0,z0),(x0,y0,z1),(x0,y1,z1),(x0,y1,z0)],(-1,0,0))
        face([(x1,y0,z1),(x1,y0,z0),(x1,y1,z0),(x1,y1,z1)],(1,0,0))
        face([(x0,y0,z0),(x1,y0,z0),(x1,y0,z1),(x0,y0,z1)],(0,-1,0))
        face([(x0,y1,z1),(x1,y1,z1),(x1,y1,z0),(x0,y1,z0)],(0,1,0))
        face([(x1,y0,z0),(x0,y0,z0),(x0,y1,z0),(x1,y1,z0)],(0,0,-1))
        face([(x0,y0,z1),(x1,y0,z1),(x1,y1,z1),(x0,y1,z1)],(0,0,1))
    # Five walls, including the centre divider, leave two visibly open ports.
    box(-1.25,1.25,-.28,-.225,-1.8,1.6)
    box(-1.25,1.25,.225,.28,-1.8,1.6)
    box(-1.25,-1.195,-.225,.225,-1.8,1.6)
    box(1.195,1.25,-.225,.225,-1.8,1.6)
    box(-.045,.045,-.225,.225,-1.8,1.6)
    return model.mesh('Fixed divided exhaust duct',p,n,ix,material)


def apply():
    model = PackedModel(ROOT/'assets/models/sb-2/model.bin.gz')
    if model.node('nozzle_L').get('extras',{}).get('fixedOutletRevision'):
        print('SB-2 fixed ducts already applied')
        return
    model.doc['materials'].append({'name':'exhaust_fixed_metal','pbrMetallicRoughness':{'baseColorFactor':[.075,.08,.085,1], 'metallicFactor':.65, 'roughnessFactor':.62}})
    mesh = duct(model,len(model.doc['materials'])-1)
    for suffix, x in [('L',4.45),('R',-4.45)]:
        parent = model.node('nozzle_'+suffix)
        parent['translation'] = [x,4.86,-15.4]
        parent['extras'].update(label='Engine pair '+('left' if x>0 else 'right'), jet=[x,17.22,4.86,.18,6.2,1,1], passages=2, fixedOutlet=[x,17.2,4.86], fixedOutletRevision='divided-fixed-v1')
        shell = model.node('nozzle_'+suffix+'_paint')
        shell['name'] = 'fixed_exhaust_'+suffix
        shell['mesh'] = mesh
        shell['translation'] = [0,0,0]
        shell['scale'] = [1,1,1]
        shell['extras'] = {'passages':2,'fixed':True}
        parent['children'] = [model.doc['nodes'].index(shell)]
    for node in model.doc['nodes']:
        if node.get('extras',{}).get('group') == 'vector':
            node.pop('extras',None)
        if node.get('name','').startswith('nozzle_v'):
            node['name'] = node['name'].replace('nozzle_v','retired_nozzle_')
    model.write()
    print('SB-2: four fixed open passages, two engine-pair controls, dry anchors at z=-17.22 m')


if __name__ == '__main__':
    apply()
