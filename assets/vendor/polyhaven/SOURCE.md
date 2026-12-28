# Scanned environment surfaces — Poly Haven

These surface maps were downloaded from the authors' official Poly Haven asset
pages on 28 December 2026. The publisher lists the assets as CC0. The project
keeps this attribution and provenance even though CC0 does not require credit.

| Asset | Author | Use | Source |
| --- | --- | --- | --- |
| Asphalt Track | Dimitrios Savva | Runway and taxiway asphalt | https://polyhaven.com/a/asphalt_track |
| Hangar Concrete Floor | Dimitrios Savva | Apron and hangar concrete | https://polyhaven.com/a/hangar_concrete_floor |
| Sparse Grass | Amal Kumar | Grass verges and natural soil | https://polyhaven.com/a/sparse_grass |
| Rocky Terrain 02 | Amal Kumar | Range and highland ground | https://polyhaven.com/a/rocky_terrain_02 |

Publisher's licence: https://polyhaven.com/license

CC0 declaration: https://creativecommons.org/publicdomain/zero/1.0/

## Files and preparation

Each asset has a genuine 2048 × 2048 colour map, OpenGL normal map and packed
ambient-occlusion/roughness/metalness map. Source JPEG checksums were verified
against the official file API. Deployment files are WebP conversions at the
original pixel dimensions: quality 90 for colour, 96 for data maps. Filtered
1024 and 512 pixel variants avoid downloading and decoding full-resolution maps
when a lower rendering budget is selected.

`manifest.json` records the exact source URL, source checksum, author, pixel
dimensions, deployment checksum and conversion for every file. A rendering
shader calibrates the colour to the established base artwork. The downloaded
source detail, normal channels and surface roughness retain their intended use.

The asphalt, concrete and sparse-grass samples represent 2 metre tiles. The
rocky terrain sample represents a 90 metre aerial patch. These scales are used
in the shader so stones and grass are not enlarged to building size.

The renderer packs the selected three surfaces into two GPU texture arrays.
Colour is kept in its encoded form for the base's existing lighting pipeline;
normal and ARM channels remain non-colour data. Snow, painted runway markings,
drains and other special layers retain the existing authored materials.

Only the chosen setting's surface set is loaded. Native 2K working maps are
used at desktop High, 1K at Balanced and 512 pixels at Performance/Low. Compact
devices cap these ground arrays at 1K for High and 512 for the other levels.
The separate 2K vehicle texture policy is unchanged.
