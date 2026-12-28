# Aircraft Hangar — tevy.dev

This directory contains adapted copies of the **Aircraft Hangar**, version 2
(2026-11-06), published by tevy.dev under **CC0 1.0 Universal**.

- Asset page: https://tevy.dev/models/aircraft-hangar
- Author's source repository and license statement: https://github.com/iruizsalinas/tevy
- License summary: https://creativecommons.org/publicdomain/zero/1.0/
- Full legal text: https://creativecommons.org/publicdomain/zero/1.0/legalcode
- Original pinned files: https://tevy.dev/models/aircraft-hangar/v2/lod0.glb,
  https://tevy.dev/models/aircraft-hangar/v2/lod1.glb,
  https://tevy.dev/models/aircraft-hangar/v2/lod2.glb
- Retrieved: 2026-12-28.

The author's page states that the assets are CC0. The original GLB asset metadata
also states `CC0 1.0, https://tevy.dev`. CC0 permits reuse, modification and
redistribution, including commercial use, without an attribution requirement.
This provenance record is retained voluntarily.

## Adaptations for this website

Meshopt compression was decoded offline using the official decoder distributed
with Three.js r188. KTX2 textures were decoded offline using the Khronos KTX
Software 4.4.2 tools. Images are embedded as PNG, or JPEG quality 94 for selected
colour maps. The resulting GLBs use the viewer's existing loader, without extra
runtime Meshopt or Basis Universal decoders.

The source geometry, material definitions, UVs, node hierarchy and transforms
were preserved. `KHR_mesh_quantization` remains, which the existing viewer
already supports. The files preserve their original texture resolutions:

| File | Source triangles | Largest texture | Other texture sizes |
| --- | ---: | ---: | ---: |
| lod0.glb | 43,770 | 1024 × 1024 | 512 × 512 |
| lod1.glb | 19,548 | 512 × 512 | 256 × 256 |
| lod2.glb | 2,084 | 256 × 256 | 128 × 128 |

These source textures are not described as native 2K assets. The website's 2K
vehicle textures are managed separately.

## Placement

The source model is in metres with Y up. Its open aircraft entrance faces +Z.
The nominal enclosed hall is 60 m wide and 45 m deep, with an 18 m nominal
height. The front door tracks are around Z = +22.85 to +23.85 m, and the floor
apron extends to Z = +29.5 m.

The measured LOD0 bounds are approximately:

- Minimum: X −30.9000 m, Y −0.09078 m, Z −23.49973 m.
- Maximum: X +30.9000 m, Y +18.64835 m, Z +29.50028 m.

Source nodes include `door_1` through `door_6`, `hangar_shell`, `structure`,
`floor_markings`, `office_block`, `service_doors` and `lights`.

The website may combine static material batches and choose a lower level of
detail for distant buildings. Source files retain the original part hierarchy.
