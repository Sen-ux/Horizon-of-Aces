"""Lossless JSON / append-only geometry edits for the archive's HOAM wrapper.

Existing encoded buffer-view bytes are preserved. New plain glTF buffer views
receive the same reversible column/delta encoding as tools/unpack-model.mjs.
"""
from pathlib import Path
import gzip
import json
import struct


class PackedModel:
    def __init__(self, path):
        self.path = Path(path)
        raw = gzip.decompress(self.path.read_bytes())
        self.magic, self.version, _ = struct.unpack_from('<III', raw)
        size = struct.unpack_from('<I', raw, 12)[0]
        self.doc = json.loads(raw[20:20 + size])
        self.binary = bytearray(raw[28 + size:])

    def node(self, name):
        return next(n for n in self.doc['nodes'] if n.get('name') == name)

    @staticmethod
    def encode(data, stride=2):
        rows = len(data) // stride
        columns = stride // 2
        count = rows * columns
        result = bytearray(data)
        for column in range(columns):
            previous = 0
            for row in range(rows):
                value = struct.unpack_from('<H', data, (row * columns + column) * 2)[0]
                delta = (value - previous + 32768) % 65536 - 32768
                previous = value
                zigzag = (delta << 1) ^ (delta >> 15)
                index = column * rows + row
                result[index] = zigzag & 255
                result[index + count] = zigzag >> 8
        return result

    def accessor(self, values, components, component_type=5126, target=34962):
        while len(self.binary) % 4:
            self.binary.append(0)
        fmt = {5126: 'f', 5123: 'H', 5125: 'I'}[component_type]
        raw = struct.pack('<' + fmt * len(values), *values)
        view = len(self.doc['bufferViews'])
        self.doc['bufferViews'].append({'buffer': 0, 'byteOffset': len(self.binary), 'byteLength': len(raw), 'target': target})
        self.binary.extend(self.encode(raw) if self.magic == 0x4D414F48 else raw)
        record = {'bufferView': view, 'componentType': component_type, 'count': len(values) // components, 'type': {1: 'SCALAR', 2: 'VEC2', 3: 'VEC3', 4: 'VEC4'}[components]}
        if components == 3:
            record.update(min=[min(values[i::3]) for i in range(3)], max=[max(values[i::3]) for i in range(3)])
        self.doc['accessors'].append(record)
        return len(self.doc['accessors']) - 1

    def mesh(self, name, positions, normals, indices, material, uv=None):
        attributes = {'POSITION': self.accessor(positions, 3), 'NORMAL': self.accessor(normals, 3)}
        if uv is not None:
            attributes['TEXCOORD_0'] = self.accessor(uv, 2)
        primitive = {'attributes': attributes, 'indices': self.accessor(indices, 1, 5123, 34963), 'material': material, 'mode': 4}
        self.doc['meshes'].append({'name': name, 'primitives': [primitive]})
        return len(self.doc['meshes']) - 1

    def write(self):
        while len(self.binary) % 4:
            self.binary.append(0)
        self.doc['buffers'][0]['byteLength'] = len(self.binary)
        meta = json.dumps(self.doc, separators=(',', ':'), ensure_ascii=False).encode()
        meta += b' ' * ((-len(meta)) % 4)
        raw = struct.pack('<IIIII', self.magic, self.version, 28 + len(meta) + len(self.binary), len(meta), 0x4E4F534A)
        raw += meta + struct.pack('<II', len(self.binary), 0x004E4942) + self.binary
        self.path.write_bytes(gzip.compress(raw, compresslevel=9, mtime=0))
