# Forest floor and scanned sticks

Working assets prepared from the two user-supplied archives. Source originals, native FBX files and inspection renders are retained outside the repository. The exact source model records were checked against the official Sketchfab API on 28 December 2026; model names and triangle counts match the supplied archives.

## Attribution and licence

**“Oak & Pine forest grounds vol 2.0 Teaser” by 3dhdscan**, [source model](https://sketchfab.com/3d-models/oak-pine-forest-grounds-vol-20-teaser-1f35a238a61f45cbbca5e18834270a76), [author](https://sketchfab.com/3dhdscan), licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Modified for Horizon of Aces: resized and repacked textures, corrected tangent-normal orientation. Only the supplied teaser texture set is used, not the author's advertised full six-material package.

**“Lowpoly Sticks - Free Download” by Loïc Norgeot**, [source model](https://sketchfab.com/3d-models/lowpoly-sticks-free-download-ca6179af591c417fb4a124f605b6e63d), [author](https://sketchfab.com/norgeotloic), licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Modified for Horizon of Aces: five source LOD4 meshes selected, transforms baked, uniformly scaled by 0.6, bottom-centred pivots, standard PBR materials and GLB export. Original 256px image bytes are preserved.

Retain these credits, source links, licence links and modification notices when redistributing the assets. These third-party assets retain their CC BY 4.0 licence; they are not CC0. No endorsement by the original authors is implied.

Official metadata verification URLs and original upload SHA-256 hashes are in `manifest.json`.

## Forest material

Paths: `material/{2048,1024,512}/{base,normal,orm}.webp`.

- `base.webp`: sRGB base colour. Resampled in linear light, encoded as quality-90 WebP.
- `normal.webp`: linear tangent-space OpenGL (+Y) normal map. Source green channel flipped, vectors filtered and renormalized. Use positive normal-scale Y; do not flip it again. Lossless WebP.
- `orm.webp`: linear R = ambient occlusion, G = roughness, B = metallic. The source is entirely nonmetallic. Lossless WebP.

Use the material on small terrain-conforming, edge-feathered patches beneath trees. A 2.5m UV tile is an art-direction starting point, not a measured source scale. The source forest FBX contains a 500,000-triangle flat presentation plane and a 39,600-triangle sphere; neither is included. The material supplies leaf/soil detail, while the stick GLBs supply actual raised debris.

| Resolution | Total download bytes for base, normal and ORM |
| --- | ---: |
| 512 | 1,134,584 |
| 1024 | 4,355,784 |
| 2048 | 15,491,724 |

The high-frequency lossless maps make the 2K tier large. Prefer 512px for default terrain patches, 1024px when useful at close range, and load only the chosen tier. Each tier has three textures; sharing them across patches avoids per-patch texture copies. Without GPU compression, three RGBA textures with full mip chains require approximately 4MiB at 512, 16MiB at 1024 or 64MiB at 2048.

## Standalone stick variants

All files have one mesh primitive, one material, 150 triangles, UVs, normals, tangents and two embedded 256px JPEG textures. Coordinates are metres, Y is up, the long axis is Z, and the pivot is at the lowest point and horizontal bounds centre. The working scale is exactly 0.6 times imported FBX world coordinates; these are authored dimensions rather than surveyed physical measurements.

| File | Shape | X × Y × Z metres | Bytes |
| --- | --- | --- | ---: |
| `sticks/stick-06.glb` | forked branch | 0.565 × 0.225 × 0.921 | 61,768 |
| `sticks/stick-11.glb` | bent mottled branch | 0.151 × 0.116 × 0.912 | 59,132 |
| `sticks/stick-12.glb` | dark long branch | 0.133 × 0.087 × 0.924 | 51,340 |
| `sticks/stick-16.glb` | slender pale stick | 0.072 × 0.068 × 0.564 | 55,404 |
| `sticks/stick-17.glb` | brown side branch | 0.255 × 0.117 × 0.840 | 53,532 |

Five files total **281,176 bytes** and **750 triangles** for one of each. The original texture orientation is preserved for sticks; no forest-specific normal flip is applied to them. Source diffuse and normal maps are unchanged. The authored material is nonmetallic with roughness 0.92.

A starting, unbenchmarked budget is 120 desktop or 32 mobile instances (18,000 or 4,800 triangles), batched into at most five geometry/material groups. Cull distant debris and keep it away from pavement and access routes. Instances on sloping terrain should align with the local surface normal; bottom pivots alone do not guarantee every point touches an uneven surface.

## Validation

All five GLBs were parsed and checked for finite vertices, valid triangle indices, unit normals/tangents, orthogonal tangent bases, bottom pivots and unchanged embedded source image bytes. Every texture was decoded and checked for its declared size. The prepared GLBs were also reimported for an offline visual review. No animation, skinning, mesh decoder or required material extension is used.
