#!/usr/bin/env python3
"""Apply the approved gun-family catalogue to packed gun metadata.

The IF-31's former single barrel is the only barrel-count change. Its six new
23 mm bores sit in the inherited gun-door aperture; the original door and all
unrelated scene nodes, animations, materials and encoded buffers stay intact.
"""
from pathlib import Path
import json
import math
from packed_model import PackedModel

ROOT = Path(__file__).resolve().parents[1]


def barrel(model, material):
    p, n, ix = [], [], []
    segments, outside, bore, length = 16, .021, .0115, .76
    def quad(vertices, normals):
        start = len(p) // 3
        for v, normal in zip(vertices, normals):
            p.extend(v)
            n.extend(normal)
        ix.extend([start, start+1, start+2, start, start+2, start+3])
    for i in range(segments):
        a, b = i*math.tau/segments, (i+1)*math.tau/segments
        ca, sa, cb, sb = math.cos(a), math.sin(a), math.cos(b), math.sin(b)
        quad([(outside*ca,outside*sa,-length),(outside*cb,outside*sb,-length),(outside*cb,outside*sb,0),(outside*ca,outside*sa,0)], [(ca,sa,0),(cb,sb,0),(cb,sb,0),(ca,sa,0)])
        quad([(bore*ca,bore*sa,0),(bore*cb,bore*sb,0),(bore*cb,bore*sb,-length),(bore*ca,bore*sa,-length)], [(-ca,-sa,0),(-cb,-sb,0),(-cb,-sb,0),(-ca,-sa,0)])
        quad([(outside*ca,outside*sa,0),(outside*cb,outside*sb,0),(bore*cb,bore*sb,0),(bore*ca,bore*sa,0)], [(0,0,1)]*4)
        quad([(bore*ca,bore*sa,-length),(bore*cb,bore*sb,-length),(outside*cb,outside*sb,-length),(outside*ca,outside*sa,-length)], [(0,0,-1)]*4)
    return model.mesh('23 mm barrel with open bore', p, n, ix, material)


def apply():
    catalog = json.loads((ROOT/'tools/gun-audio-catalog.json').read_text())
    equipment = [json.loads(s.rstrip(',')) for s in (ROOT/'data/equipment.js').read_text().splitlines() if s.startswith('{"id"')]
    changed = []
    visited = set()
    for item in equipment:
        family = catalog['equipment'].get(item['id'])
        if not family:
            continue
        ident = item.get('model', {}).get('use', item['id'])
        if ident in visited:
            continue
        visited.add(ident)
        path = ROOT/'assets/models'/ident/'model.bin.gz'
        if not path.exists():
            continue
        model = PackedModel(path)
        profile = catalog['profiles'][family]
        spec = {k: profile[k] for k in ['calibreMm','barrels','mechanism']}
        target_name = 'barrels' if ident in ['gp-27','ciws-20'] else 'gun'
        target = next((n for n in model.doc['nodes'] if n.get('name') == target_name), None)
        if not target:
            continue
        data = target.setdefault('extras', {})
        data.update(spec)
        if item.get('gun'):
            data['label'] = ('Chin gun' if ident == 'ah-64' else 'Nose gun') + f", {profile['calibreMm']:g} mm"
            if data.get('mz'):
                data['mz'][3] = profile['calibreMm']
        elif ident in ['gp-27','ciws-20']:
            data['label'] = f"{profile['calibreMm']:g} mm barrel cluster"
        if ident == 'if-31' and not data.get('barrelGeometryRevision'):
            model.doc['materials'].append({'name':'gun_metal','pbrMetallicRoughness':{'baseColorFactor':[.075,.08,.085,1], 'metallicFactor':.75, 'roughnessFactor':.48}})
            mesh = barrel(model, len(model.doc['materials'])-1)
            target['children'] = []
            # Same two-degree axis as the original gun, with bores terminating
            # at the existing muzzle/flash origin. Radial envelope is 0.077 m.
            angle = math.radians(-2)
            for index in range(6):
                theta = index * math.tau/6
                x, y = .056*math.cos(theta), .056*math.sin(theta)
                target['children'].append(len(model.doc['nodes']))
                model.doc['nodes'].append({'name':f'gun_barrel_{index+1}', 'mesh':mesh,
                    'translation':[x*math.cos(angle),y,-x*math.sin(angle)],
                    'rotation':[0,math.sin(angle/2),0,math.cos(angle/2)],
                    'extras':{'boreMm':23,'barrelIndex':index+1}})
            data['kind'] = 'spin'
            data['barrelGeometryRevision'] = 'six-open-bores-23mm-v1'
        model.write()
        changed.append(ident)
    print(f"Aligned {len(changed)} unique packed gun models: {', '.join(changed)}")


if __name__ == '__main__':
    apply()
