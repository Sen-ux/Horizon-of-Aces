"""Extract mfhscoobydoo's authored grass cards from the supplied Sketchfab ZIP.

Run with Blender 4.3 or newer; no third-party Python modules are required:

  blender -b --factory-startup --python convert_from_source.py -- \
    --source-zip /path/to/realtime-grass.zip --work-dir /path/to/scratch

The source PNG bytes are embedded unchanged. A small explicit glTF writer keeps
the imported per-corner normals, the source triangulation and the wind/root
attributes intact without depending on glTF export add-on version settings.
"""

import argparse
import hashlib
import json
import struct
import sys
import zipfile
from pathlib import Path

import bpy


SOURCE_URL = (
    "https://sketchfab.com/3d-models/"
    "realtime-grass-07d38555cae844f7abdeace9d19c4777"
)
METRES_PER_SOURCE_UNIT = 0.45
ALPHA_CUTOFF = 0.45
OUTPUT_NAME = "realtime-grass.glb"


def digest(data):
    return hashlib.sha256(data).hexdigest()


def clean(number):
    return 0.0 if abs(number) < 1e-7 else float(number)


def bounds(points):
    return [
        [min(p[i] for p in points) for i in range(3)],
        [max(p[i] for p in points) for i in range(3)],
    ]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source-zip", required=True, type=Path)
    parser.add_argument("--work-dir", required=True, type=Path)
    parser.add_argument("--out", type=Path, default=Path(__file__).resolve().parent)
    args = parser.parse_args(sys.argv[sys.argv.index("--") + 1:])
    args.out.mkdir(parents=True, exist_ok=True)
    source_dir = args.work_dir / "realtime-grass-conversion-source"
    source_dir.mkdir(parents=True, exist_ok=True)
    members = ["source/FInal.fbx"] + [
        "textures/Plate%d.png" % n for n in range(1, 4)
    ]
    source_bytes = {}
    with zipfile.ZipFile(args.source_zip) as archive:
        for member in members:
            info = archive.getinfo(member)
            if info.file_size > 100 * 1024 * 1024:
                raise ValueError("Unexpected source member size: " + member)
            data = archive.read(member)
            target = source_dir / member
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_bytes(data)
            source_bytes[member] = data

    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.fbx(filepath=str(source_dir / "source/FInal.fbx"))
    all_meshes = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    for obj in all_meshes:
        obj.data.calc_loop_triangles()
    source_scene_triangles = sum(len(o.data.loop_triangles) for o in all_meshes)

    gltf = {
        "asset": {
            "version": "2.0",
            "generator": "HOA source-card converter / Blender " + bpy.app.version_string,
            "copyright": "Realtime grass by mfhscoobydoo, CC BY 4.0",
            "extras": {"sourceURL": SOURCE_URL, "licenseURL": "https://creativecommons.org/licenses/by/4.0/"},
        },
        "scene": 0,
        "scenes": [{"name": "Authored grass card variants", "nodes": []}],
        "nodes": [], "meshes": [], "materials": [], "textures": [],
        "images": [], "bufferViews": [], "accessors": [],
        "samplers": [{"magFilter": 9729, "minFilter": 9987, "wrapS": 33071, "wrapT": 33071}],
    }
    binary = bytearray()

    def add_view(data, target=None):
        binary.extend(b"\0" * (-len(binary) % 4))
        view = {"buffer": 0, "byteOffset": len(binary), "byteLength": len(data)}
        if target is not None:
            view["target"] = target
        gltf["bufferViews"].append(view)
        binary.extend(data)
        return len(gltf["bufferViews"]) - 1

    def add_accessor(rows, width, component=5126, position=False):
        flat = [v for row in rows for v in row] if width != 1 else rows
        data = struct.pack("<" + ("f" if component == 5126 else "H") * len(flat), *flat)
        view = add_view(data, 34963 if component == 5123 else 34962)
        accessor = {
            "bufferView": view, "byteOffset": 0, "componentType": component,
            "count": len(rows), "type": {1: "SCALAR", 2: "VEC2", 3: "VEC3"}[width],
        }
        if position:
            accessor["min"], accessor["max"] = bounds(rows)
        gltf["accessors"].append(accessor)
        return len(gltf["accessors"]) - 1

    texture_report = []
    for plate in range(1, 4):
        filename = "Plate%d.png" % plate
        data = source_bytes["textures/" + filename]
        if data[:8] != b"\x89PNG\r\n\x1a\n":
            raise ValueError("Expected the original PNG texture")
        width, height = struct.unpack(">II", data[16:24])
        gltf["images"].append({"name": filename, "bufferView": add_view(data), "mimeType": "image/png"})
        gltf["textures"].append({"name": "Plate%d" % plate, "sampler": 0, "source": plate - 1})
        gltf["materials"].append({
            "name": "RealtimeGrass_Plate%d" % plate,
            "pbrMetallicRoughness": {
                "baseColorFactor": [1, 1, 1, 1],
                "baseColorTexture": {"index": plate - 1, "texCoord": 0},
                "metallicFactor": 0, "roughnessFactor": 0.85,
            },
            "alphaMode": "MASK", "alphaCutoff": ALPHA_CUTOFF, "doubleSided": True,
            "extras": {"sourceImage": filename, "sourceSHA256": digest(data)},
        })
        texture_report.append({"file": filename, "size": [width, height], "bytes": len(data), "sha256": digest(data), "embeddedUnchanged": True})

    variant_report = []
    for bent in (False, True):
        for plate in range(1, 4):
            source_name = "Plate%d" % plate + (".001" if bent else "")
            name = "GrassPlate%d_%s" % (plate, "Bent" if bent else "Upright")
            obj = bpy.data.objects[source_name]
            mesh = obj.data
            uv_layer = mesh.uv_layers.active
            if uv_layer is None or len(mesh.vertices) != 8 or len(mesh.loop_triangles) != 6:
                raise ValueError("Unexpected authored card topology: " + source_name)
            world_vertices = [obj.matrix_world @ v.co for v in mesh.vertices]
            roots_by_u = {}
            for loop in mesh.loops:
                uv = uv_layer.data[loop.index].uv
                if abs(uv.y) < 1e-5:
                    roots_by_u[round(uv.x)] = world_vertices[loop.vertex_index]
            if set(roots_by_u) != {0, 1}:
                raise ValueError("Expected the two authored bottom-edge roots")
            left, right = roots_by_u[0], roots_by_u[1]
            root_centre = (left + right) * 0.5
            normal_matrix = obj.matrix_world.to_3x3().inverted().transposed()

            def position(world):
                p = (world - root_centre) * METRES_PER_SOURCE_UNIT
                # Orientation-preserving cyclic basis: width X, up Y, bend +Z.
                return [clean(p.y), clean(p.z), clean(p.x)]

            positions, normals, texcoords, wind, roots, indices = [], [], [], [], [], []
            lookup = {}
            for triangle in mesh.loop_triangles:
                for loop_index in triangle.loops:
                    loop = mesh.loops[loop_index]
                    uv = uv_layer.data[loop_index].uv
                    normal = (normal_matrix @ mesh.corner_normals[loop_index].vector).normalized()
                    n = [clean(normal.y), clean(normal.z), clean(normal.x)]
                    p = position(world_vertices[loop.vertex_index])
                    uv_gl = [float(uv.x), float(1 - uv.y)]
                    key = (loop.vertex_index, *n, *uv_gl)
                    if key not in lookup:
                        lookup[key] = len(positions)
                        positions.append(p)
                        normals.append(n)
                        texcoords.append(uv_gl)
                        wind.append([max(0, min(1, float(uv.y))), (plate - 1) / 3.0 + (0.137 if bent else 0), 1.0])
                        ground_root = position(left.lerp(right, uv.x))
                        ground_root[1] = 0.0
                        roots.append(ground_root)
                    indices.append(lookup[key])

            attributes = {
                "POSITION": add_accessor(positions, 3, position=True),
                "NORMAL": add_accessor(normals, 3),
                "TEXCOORD_0": add_accessor(texcoords, 2),
                "_WIND": add_accessor(wind, 3),
                "_ROOT": add_accessor(roots, 3),
            }
            primitive = {"attributes": attributes, "indices": add_accessor(indices, 1, 5123), "material": plate - 1, "mode": 4}
            gltf["meshes"].append({"name": name, "primitives": [primitive]})
            lo, hi = bounds(positions)
            metadata = {
                "sourceObject": source_name, "sourceURL": SOURCE_URL,
                "sourceCreator": "mfhscoobydoo", "sourceLicense": "CC BY 4.0",
                "role": "Authored bent grass strip" if bent else "Authored upright grass strip",
                "heightMetres": hi[1] - lo[1], "metresPerSourceUnit": METRES_PER_SOURCE_UNIT,
                "groundOrigin": "Centre of the authored bottom root edge; +Y up, metres",
                "windAttribute": "_WIND: original texture root-to-tip fraction, variant phase, flexibility",
                "rootAttribute": "_ROOT: per-vertex anchor on the authored bottom edge in local metres",
            }
            gltf["nodes"].append({"name": name, "mesh": len(gltf["meshes"]) - 1, "extras": metadata})
            gltf["scenes"][0]["nodes"].append(len(gltf["nodes"]) - 1)
            variant_report.append({
                "name": name, "sourceObject": source_name, "sourceVertices": len(mesh.vertices),
                "exportedVertices": len(positions), "triangles": len(indices) // 3,
                "sourceWorldBounds": bounds(world_vertices), "gltfBoundsMetres": [lo, hi],
                "sourceRootCentre": list(root_centre), "material": "RealtimeGrass_Plate%d" % plate,
            })

    binary.extend(b"\0" * (-len(binary) % 4))
    gltf["buffers"] = [{"byteLength": len(binary)}]
    json_chunk = json.dumps(gltf, separators=(",", ":"), ensure_ascii=False).encode("utf-8")
    json_chunk += b" " * (-len(json_chunk) % 4)
    data = struct.pack("<4sII", b"glTF", 2, 12 + 8 + len(json_chunk) + 8 + len(binary))
    data += struct.pack("<II", len(json_chunk), 0x4E4F534A) + json_chunk
    data += struct.pack("<II", len(binary), 0x004E4942) + binary
    (args.out / OUTPUT_NAME).write_bytes(data)
    report = {
        "source": {"title": "Realtime grass", "creator": "mfhscoobydoo", "url": SOURCE_URL,
                   "license": "CC BY 4.0", "licenseURL": "https://creativecommons.org/licenses/by/4.0/",
                   "archiveSHA256": digest(args.source_zip.read_bytes()),
                   "fbxSHA256": digest(source_bytes["source/FInal.fbx"]),
                   "meshObjects": len(all_meshes), "triangles": source_scene_triangles},
        "conversion": {"blender": bpy.app.version_string, "metresPerSourceUnit": METRES_PER_SOURCE_UNIT,
                       "sourceNormalsPreserved": True, "sourceUVsPreserved": True,
                       "textureChanges": "None: original PNG bytes embedded without recompression or resizing",
                       "geometryChanges": "Selected six standalone upright/bent cards; recentered roots; uniform scale and orientation conversion; triangulated authored quads; split corners to preserve normals",
                       "excluded": "2,000 demonstration card copies, six sideways display duplicates, and the 2,048-triangle display ground plane/TopSeamless texture"},
        "runtime": {"url": "assets/vendor/hoa-realtime-grass/" + OUTPUT_NAME, "upAxis": "+Y", "units": "metres",
                    "alphaMode": "MASK", "alphaCutoff": ALPHA_CUTOFF, "doubleSided": True,
                    "nodeTransforms": "Identity; geometry is already rooted and in final coordinate system",
                    "attributes": ["POSITION", "NORMAL", "TEXCOORD_0", "_WIND", "_ROOT"]},
        "output": {"file": OUTPUT_NAME, "bytes": len(data), "sha256": digest(data), "triangles": 36},
        "textures": texture_report, "variants": variant_report,
    }
    (args.out / "conversion-report.json").write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({"output": report["output"], "variants": [{"name": v["name"], "vertices": v["exportedVertices"], "bounds": v["gltfBoundsMetres"]} for v in variant_report]}))


if __name__ == "__main__":
    main()
