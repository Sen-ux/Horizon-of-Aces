#!/usr/bin/env python3
"""Move existing PNG bytes beside oversized support GLBs without re-encoding.

Run after convert-field-support.py. Geometry, accessors, materials, image bytes,
UVs and texture dimensions are preserved. Only GLB packaging changes.
"""
from __future__ import annotations
import argparse
import copy
import hashlib
import json
from pathlib import Path
import re
import struct

ROOT = Path(__file__).resolve().parents[1]
NOTICE = ('Externalized the largest existing PNG image payloads to sibling files; '
          'all image bytes, geometry, UVs, materials and 2K dimensions are unchanged. '
          'The GLB resolves those files relative to its own URL.')


def digest(data):
    return hashlib.sha256(data).hexdigest()


def read_glb(path):
    raw = path.read_bytes()
    assert struct.unpack_from('<III', raw) == (0x46546C67, 2, len(raw))
    size, kind = struct.unpack_from('<II', raw, 12)
    assert kind == 0x4E4F534A
    document = json.loads(raw[20:20 + size])
    offset = 20 + size
    binary_size, kind = struct.unpack_from('<II', raw, offset)
    assert kind == 0x004E4942 and offset + 8 + binary_size == len(raw)
    assert len(document['buffers']) == 1 and 'uri' not in document['buffers'][0]
    return document, raw[offset + 8:], raw


def pack(document, binary):
    encoded = json.dumps(document, ensure_ascii=False, separators=(',', ':')).encode()
    encoded += b' ' * (-len(encoded) % 4)
    padded = binary + b'\0' * (-len(binary) % 4)
    return (struct.pack('<III', 0x46546C67, 2, 28 + len(encoded) + len(padded))
            + struct.pack('<II', len(encoded), 0x4E4F534A) + encoded
            + struct.pack('<II', len(padded), 0x004E4942) + padded)


def repackage(document, binary, selected, stem):
    result = copy.deepcopy(document)
    removed = set()
    external = []
    for index in selected:
        image = result['images'][index]
        assert image['mimeType'] == 'image/png' and 'uri' not in image
        view_index = image.pop('bufferView')
        assert view_index not in removed, 'External images must own their buffer view'
        removed.add(view_index)
        view = document['bufferViews'][view_index]
        start = view.get('byteOffset', 0)
        payload = binary[start:start + view['byteLength']]
        assert payload.startswith(b'\x89PNG\r\n\x1a\n')
        filename = f'{stem}-image-{index}.png'
        image['uri'] = filename
        external.append((index, filename, payload))

    mapping = {}
    views = []
    output = bytearray()
    for index, view in enumerate(document['bufferViews']):
        if index in removed:
            continue
        assert view.get('buffer', 0) == 0
        output.extend(b'\0' * (-len(output) % 4))
        updated = copy.deepcopy(view)
        updated['byteOffset'] = len(output)
        start = view.get('byteOffset', 0)
        payload = binary[start:start + view['byteLength']]
        assert len(payload) == view['byteLength']
        output.extend(payload)
        mapping[index] = len(views)
        views.append(updated)

    def remap(value):
        if isinstance(value, dict):
            for key, child in value.items():
                if key == 'bufferView':
                    assert child in mapping, 'A removed image view has another consumer'
                    value[key] = mapping[child]
                else:
                    remap(child)
        elif isinstance(value, list):
            for child in value:
                remap(child)

    remap(result)
    result['bufferViews'] = views
    result['buffers'][0]['byteLength'] = len(output)
    # Verify every retained view, including all geometry/index/interleaved data.
    for old_index, new_index in mapping.items():
        old, new = document['bufferViews'][old_index], views[new_index]
        original = binary[old.get('byteOffset', 0):old.get('byteOffset', 0) + old['byteLength']]
        retained = output[new['byteOffset']:new['byteOffset'] + new['byteLength']]
        assert original == retained
    assert result['materials'] == document['materials']
    assert result['meshes'] == document['meshes']
    assert result['nodes'] == document['nodes']
    assert result['textures'] == document['textures']
    return result, bytes(output), external


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--folder', type=Path, default=ROOT / 'assets/vendor/hoa-field-support')
    parser.add_argument('--limit-mib', type=float, default=11.5)
    args = parser.parse_args()
    limit = int(args.limit_mib * 1024 * 1024)
    manifest_path = args.folder / 'manifest.json'
    manifest = json.loads(manifest_path.read_text())
    changes = []
    for asset in manifest['assets']:
        path = args.folder / asset['file']
        document, binary, original = read_glb(path)
        assert digest(original) == asset['sha256'] and len(original) == asset['bytes']
        if len(original) <= limit:
            continue
        candidates = sorted((i for i, image in enumerate(document['images'])
                             if image.get('mimeType') == 'image/png' and 'bufferView' in image),
                            key=lambda i: (-document['bufferViews'][document['images'][i]['bufferView']]['byteLength'], i))
        selected = []
        for index in candidates:
            selected.append(index)
            result, output, external = repackage(document, binary, selected, path.stem)
            packed = pack(result, output)
            if len(packed) <= limit:
                break
        else:
            raise ValueError(f'{path.name}: PNG externalization cannot meet the transfer limit')
        files = []
        for index, filename, payload in external:
            image = asset['images'][index]
            assert digest(payload) == image['sha256'] and len(payload) == image['bytes']
            (args.folder / filename).write_bytes(payload)
            image['uri'] = filename
            files.append({'file': filename, 'imageIndex': index, 'mimeType': 'image/png',
                          'bytes': len(payload), 'sha256': digest(payload)})
        old_hash = asset['sha256']
        asset['bytes'], asset['sha256'] = len(packed), digest(packed)
        asset['externalFiles'] = files
        asset['networkBytes'] = len(packed) + sum(item['bytes'] for item in files)
        asset['packaging'] = {'embeddedGLBBytes': len(original), 'embeddedGLBSHA256': old_hash,
                              'fileLimitBytes': limit, 'preservesImageAndGeometryBytes': True}
        if NOTICE not in asset['changes']:
            asset['changes'].append(NOTICE)
        path.write_bytes(packed)
        changes.append((asset, old_hash))
        print(json.dumps({'model': asset['file'], 'bytes': asset['bytes'],
                          'externalFiles': files, 'networkBytes': asset['networkBytes']}))

    manifest_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + '\n')
    source_path = args.folder / 'SOURCE.md'
    text = source_path.read_text()
    for asset, old_hash in changes:
        text = text.replace(old_hash, asset['sha256'])
        text = re.sub(r'(\*\*Runtime file:\*\* `' + re.escape(asset['file'])
                      + r'` — )[0-9.]+ MB',
                      lambda match: match.group(1) + f"{asset['bytes'] / 1e6:.2f} MB", text)
    marker = '\n## GLB packaging and adjacent textures\n'
    text = text.split(marker)[0].rstrip()
    lines = [marker, NOTICE, '',
             'Run `python tools/externalize-field-support-images.py` after the conversion command above. '
             'The deterministic packaging pass keeps each GLB below 11.5 MiB. It never decodes, '
             'resizes, filters or re-encodes an image. Retained buffer views are checked byte-for-byte; '
             'the manifest keeps the previous embedded-GLB hash and every adjacent-image hash.', '',
             'Keep each listed PNG beside its GLB when publishing or copying the package. '
             'The standard glTF loader resolves each image URI from that GLB’s directory. '
             'The complete network payload is effectively unchanged; it is split across files.', '',
             '| GLB | Adjacent image | Exact PNG bytes | SHA-256 |',
             '| --- | --- | ---: | --- |']
    for asset in manifest['assets']:
        for item in asset.get('externalFiles', []):
            lines.append(f"| `{asset['file']}` | `{item['file']}` | {item['bytes']:,} | `{item['sha256']}` |")
    source_path.write_text(text + '\n' + '\n'.join(lines) + '\n')


if __name__ == '__main__':
    main()
