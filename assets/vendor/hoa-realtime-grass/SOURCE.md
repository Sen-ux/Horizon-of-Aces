# Realtime Grass — mfhscoobydoo

This folder contains the real grass cards from the user-supplied
`realtime-grass.zip`, downloaded from the following Sketchfab model:

- **Title:** Realtime Grass
- **Creator:** [mfhscoobydoo](https://sketchfab.com/mfhscoobydoo)
- **Source:** [Realtime Grass on Sketchfab](https://sketchfab.com/3d-models/realtime-grass-07d38555cae844f7abdeace9d19c4777)
- **License:** [Creative Commons Attribution 4.0 International](https://creativecommons.org/licenses/by/4.0/)
- **Attribution:** “Realtime Grass” by mfhscoobydoo, licensed under CC BY 4.0.
- **Source publication date:** 20 December 2017. License and creator checked
  against the Sketchfab model metadata on 28 December 2026.

## Included material and changes

The original FBX contains a dense demonstration carpet, a ground plane and the
separate grass cards intended for scattering over a landscape. The author's
description identifies those separate cards as the reusable game assets.

`realtime-grass.glb` contains exactly six of those standalone cards: `Plate1`,
`Plate2`, `Plate3`, and their authored bent counterparts `Plate1.001`,
`Plate2.001`, `Plate3.001`. Each card retains its original three connected quads,
triangulated to six triangles. Imported per-corner normals are preserved by
splitting vertices at normal boundaries. The complete variant library has 36
triangles and 72 exported vertices (48 unique source vertices).

Each card is translated so the centre of its bottom root edge is at the origin,
uniformly scaled by 0.45, and oriented with width along X, height along +Y and
the authored bend towards +Z. Standing cards are 0.45 metres tall and about
1.155 metres wide. Bent cards remain lower, approximately 0.264–0.287 metres
tall, preserving their authored proportions. Node transforms are identity.

The three original RGBA `Plate1.png`, `Plate2.png`, and `Plate3.png` files are
embedded **byte for byte**, at their genuine **960 × 374** source resolution.
They are not resized, recoloured, redrawn or recompressed. Source UVs are
retained, with only the V-axis convention conversion required by glTF. No
normal maps are supplied, and none are fabricated. Materials use the original
colour and alpha, alpha masking at 0.45, two-sided surfaces, roughness 0.85 and
zero metallic response.

The 2,000 demonstration copies, six sideways duplicate display cards and the
2,048-triangle ground plane are excluded. The separate 1024 × 1024
`TopSeamless.png` display-floor texture is not embedded in the grass card asset.

## Runtime contract

The GLB has six nodes, each with one mesh primitive. Upright/bent counterparts
share one of three original texture materials:

| Node | Source object | Height in metres | Triangles |
| --- | --- | ---: | ---: |
| `GrassPlate1_Upright` | `Plate1` | 0.450000 | 6 |
| `GrassPlate2_Upright` | `Plate2` | 0.450000 | 6 |
| `GrassPlate3_Upright` | `Plate3` | 0.450000 | 6 |
| `GrassPlate1_Bent` | `Plate1.001` | 0.276603 | 6 |
| `GrassPlate2_Bent` | `Plate2.001` | 0.286571 | 6 |
| `GrassPlate3_Bent` | `Plate3.001` | 0.264079 | 6 |

The standard attributes are `POSITION`, `NORMAL`, and `TEXCOORD_0`. Added
attributes allow the renderer to animate this geometry without moving roots:

- `_WIND`: original texture root-to-tip fraction in X (0 to 1), a stable variant
  phase in Y, and flexibility 1 in Z.
- `_ROOT`: the local position of the corresponding point on the bottom root
  edge. Each vertex's U coordinate selects its bottom-edge anchor; Y is zero.

Each upright/bent pair has identical triangle indices, UVs, root attributes and
vertex ordering. A renderer can select between the two authored position and
normal buffers per instance while sharing the texture and draw call.

`conversion-report.json` records exact bounds, source object names, source ZIP
and FBX SHA-256 hashes, original PNG hashes and the exported GLB hash. These
hashes are provenance and reproducibility checks.

## Reproduce the conversion

Use Blender 4.3.2 or a compatible newer version, plus the original uploaded ZIP:

```bash
blender -b --factory-startup --python assets/vendor/hoa-realtime-grass/convert_from_source.py -- \
  --source-zip /absolute/path/to/realtime-grass.zip \
  --work-dir /absolute/path/to/scratch
```

The script imports the source FBX using Blender, selects only the named source
cards, and writes a minimal glTF 2.0 binary with untouched PNG payloads. Output
defaults to this directory; `--out /absolute/path/to/output` selects another
location. The original archive is not modified. Conversion intermediates stay
in the explicit scratch directory.
