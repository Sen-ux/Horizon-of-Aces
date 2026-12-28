# HOA field foliage — supplied Sketchfab models

These are derived, self-contained glTF 2.0 assets made from the GLBs supplied by the project owner. The uploaded originals are preserved. Geometry was selected and transformed from those models; no replacement trees or bushes were procedurally created.

## Attribution

### Low Poly Winter Tree Pack

- **Creator:** [99.Miles](https://sketchfab.com/99.Miles)
- **Original model:** [Low Poly Winter Tree Pack](https://sketchfab.com/3d-models/low-poly-winter-tree-pack-824b124215fe4e459b895c9a5ff6f5a5)
- **Licence:** [Creative Commons Attribution 4.0 International](https://creativecommons.org/licenses/by/4.0/)
- **Supplied files:** `low_poly_winter_tree_pack.glb` and `low-poly-winter-tree-pack.zip`.
- **Derived file:** `winter-trees.glb`.

### Tall Bush

- **Uploader / credited creator:** [SCADL & Co](https://sketchfab.com/scadl)
- **Additional credits supplied in the model description:** original work by **@yellika**, optimisation by **@Moora**.
- **Original model:** [Tall Bush](https://sketchfab.com/3d-models/tall-bush-acc6c43913864ace8d5942d65417ab35)
- **Licence:** [Creative Commons Attribution 4.0 International](https://creativecommons.org/licenses/by/4.0/)
- **Supplied files:** `tall_bush.glb` and `tall-bush.zip`.
- **Derived file:** `tall-bush.glb`.

The creator, source and licence metadata embedded in each supplied GLB is retained in its derivative. SHA-256 values, exact source node names, textures, sizes and derivation notes are recorded in `manifest.json`. Attribution identifies the source work; it does not imply the creators endorse HOA.

## Changes from the originals

1. Three complete winter tree variants were selected as matching silhouette/trunk and branch-card pairs. The large snow display terrain, repeated presentation plants and unused materials were removed. Frosted branch and trunk silhouettes are retained.
2. All 96 triangles and both leaf materials of Tall Bush are retained.
3. Geometry accessors — positions, UVs, normals and indices — are copied without decimation or regeneration. Node transforms remove the source display layout, set Y-up metre scale, and place each plant's base at Y=0. The winter variants are 9 m tall; Tall Bush is 1.65 m tall before runtime variation.
4. Original colour, cutout alpha, normal and metallic/roughness maps are retained where the source has them. Embedded PNG maps are capped at 1,024 pixels on the longest side. Smaller source maps are never enlarged. Alpha is preserved rather than flattened into a background colour.
5. Blended branch and leaf cards use double-sided alpha masking with cutoff 0.25, preventing transparent sorting errors in instanced clusters. Depth shadows use the same cutouts.
6. Runtime wind uses HOA's shared field and different bounded spring responses for tree crowns and bushes. Geometry and instance transforms are not uploaded every wind frame. The rest geometry remains the original source geometry.

## Runtime use and budgets

| Derived model | Variants | Triangles per plant | Embedded texture limit | Runtime placement limit |
|---|---:|---:|---:|---:|
| `winter-trees.glb` | 3 | 88 / 85 / 70 | 1,024 px | 192 existing Severograd tree placements |
| `tall-bush.glb` | 1 | 96 | 1,024 px | 96 bushes per non-winter base |

The winter variants replace the earlier bark-only added tree layer; the packed base's original conifers remain. Their actual crown radii plus the maximum wind bend fit within each existing planting envelope. Their roots and trunk collision positions remain aligned with that original placement set. Winter ground snow remains part of the base scene.

Bush clusters are placed only on clear natural terrain near the planted woodland. Their whole crown and wind envelope must fit the terrain footprint. Paving, buildings, stations, the runway strip with 30 m side clearance, and the shuttle's fallback parking search area are excluded. Bushes are non-blocking vegetation; no additional rigid collider set is added.

Spatial instancing, distance culling, quality-dependent instance counts and near-camera shadows bound runtime cost. Source geometry/material/texture ownership remains independent of the transient render layout, so rebuilding a scene does not dispose a texture still used by another mesh.

## Rebuild and verification

From the repository root, with Python 3, NumPy and Pillow installed:

```sh
python tools/build-field-foliage.py --source-dir /path/to/the/supplied/uploads
python tools/field-foliage-check.py --source-dir /path/to/the/supplied/uploads
node tools/landscape-assets-check.mjs
```

The conversion is local and requires no network or account access. It reads the original uploads, writes only this derived vendor directory, and never overwrites those source inputs. `--max-texture` can select a source-capped size up to 2,048; the shipped release uses 1,024.

The binary validation compares each shipped primitive against its source accessor bytes, checks source hashes, root/height bounds, texture dimensions and alpha coverage, preserved normals and complete source pairs. Runtime validation imports the shipped files through the bundled GLTFLoader and tests actual base terrain placement, winter/summer asset selection, wind bounds, quality budgets, immutable wind buffers and disposal. Blender renders are used separately for visual inspection; pixel decoding is intentionally stubbed in the Node runtime test.
