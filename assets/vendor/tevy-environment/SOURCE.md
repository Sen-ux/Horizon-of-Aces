# CC0 environment models — tevy.dev

The models in this directory were published by tevy.dev under **CC0 1.0
Universal**. The source pages and the GLB asset metadata state that license.
Retrieved on 2026-12-28. Attribution is not required; this record preserves the
provenance of the assets used by Horizon of Aces.

- License: https://creativecommons.org/publicdomain/zero/1.0/
- Legal text: https://creativecommons.org/publicdomain/zero/1.0/legalcode
- Author's repository and license statement: https://github.com/iruizsalinas/tevy

| Local file | Source model | Version | Source triangles | Original download |
| --- | --- | --- | ---: | --- |
| wooden-pallet.glb | [Wooden Pallet](https://tevy.dev/models/wooden-pallet) | v1, 2026-10-26 | 688 | https://tevy.dev/models/wooden-pallet/v1/lod0.glb |
| broken-granite-boulder.glb | [Broken Granite Boulder](https://tevy.dev/models/broken-granite-boulder) | v1, 2026-11-07 | 686 | https://tevy.dev/models/broken-granite-boulder/v1/lod0.glb |
| grass-clump.glb | [Wild Grass Clump](https://tevy.dev/models/grass-clump) | v1, LOD1 | 718 | https://tevy.dev/models/grass-clump/v1/lod1.glb |

## Conversion and use

Source Meshopt compression was decoded offline with the official decoder
distributed with Three.js r188. Source KTX2 textures were decoded using Khronos
KTX Software 4.4.2. Images are embedded as PNG, or JPEG quality 94 for colour
maps. Alpha-bearing grass remains PNG. No runtime Meshopt or KTX2 decoder is
needed. `KHR_mesh_quantization` is retained and supported by the existing viewer.

Geometry, UVs, materials, node transforms, vertex colours and any `_WIND`
attributes are preserved. Original source texture resolutions are preserved:
the pallet has 512–1024 px maps, the boulder has 128–512 px maps, and the grass
clump has a 256 px normal map and a 512 px colour/alpha map. These are
not native 2K textures. Vehicle texture resolution is managed independently.

All models use metres with Y up. The pallet is approximately 1.2 m wide,
0.151 m tall and 0.8 m deep. Its bottom is approximately Y = −0.0024 m.
The boulder plus grass occupies approximately 1.609 × 0.664 × 1.236 m. Its bottom
is Y = −0.0649 m, so placement should account for local ground height.
The grass clump occupies approximately 0.927 × 0.708 × 0.995 m, with a bottom
at Y = −0.0331 m. Its one material uses alpha testing at 0.5 and double-sided
leaves. The source `_WIND` attribute is preserved as Three.js `_wind`:
R controls sway weight, G carries phase and B controls flutter, as documented
at https://tevy.dev/docs. This permits vertex-shader wind without CPU vertex
deformation. The imported clumps are intended as limited verge accents,
alongside the larger instanced blade field.

The pallet uses one material. The boulder uses two: 650 triangles for the rock
and 36 triangles for the small grass tuft. Instances should share geometry and
materials, stay outside vehicle movement areas, and be omitted from unnecessary
secondary rendering passes.
