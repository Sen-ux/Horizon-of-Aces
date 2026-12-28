# Woodland assets for Horizon of Aces

## Attribution and source

**Low Poly Tree Scene Free**, by **Nicholas-3D / Nicholas 3D (@Nicholas01)**. The user supplied `low-poly-tree-scene-free.zip`; these GLBs contain selected meshes and textures from that upload.

- Original listing: <https://sketchfab.com/3d-models/low-poly-tree-scene-free-89daa5e21f0d4f08a59dba0d566e88bd>
- Author: <https://sketchfab.com/Nicholas01>
- Publisher's Fab mirror: <https://www.fab.com/listings/38e872cc-bb49-4f70-b063-68bc92bbb57e>
- License: **[Creative Commons Attribution 4.0 (CC BY 4.0)](https://creativecommons.org/licenses/by/4.0/)**, verified on 28 December 2026 through the [original model's public Sketchfab metadata](https://api.sketchfab.com/v3/models/89daa5e21f0d4f08a59dba0d566e88bd). The publisher's metadata identifies the version-specific licence URL and permits commercial use with attribution. Preserve the creator, title, source and licence links, and this modification notice when distributing these assets.
- The primary scene listing credits the author's [grass pack](https://sketchfab.com/3d-models/realistic-grass-pack-for-games-free-9b958d613e9a44dbba580748e7a1789c) and [tree pack](https://sketchfab.com/3d-models/more-realistic-trees-free-b5b506fc4f5d4af9b546283bdf0c6a15). Those linked packs were not downloaded for this conversion.
- The Sketchfab listing carries a **NoAI** tag. This conversion used deterministic mesh/texture processing in Blender and Pillow. No generative asset synthesis or model training was used. The Fab mirror displays different AI metadata; this note preserves the original listing's tag without resolving that inconsistency.

Suggested credit: “Woodland trees and grass adapted from *Low Poly Tree Scene Free* by Nicholas-3D (@Nicholas01), CC BY 4.0. Isolated, rescaled and converted to glTF for Horizon of Aces.” Link the title to the original listing and the licence to its version-specific page.

Input archive SHA-256: `ae3abde7ff612def445603db7fa04389e425c375913a134c52cd50d61a5ceab1`.

The original `source/LowPolyTrees.blend` is unchanged; its SHA-256 is `4331dd1f69454c2050fcbc0cae4d746415da6d44025f4eb155e1f86b96f752ab` and matches the archive entry. Source scenes, ground, water, cameras, lighting and repeated presentation placements are not included.

## Runtime contract

All geometry is in **metres, glTF Y-up**. Geometry is rooted at ground level; wind weights may be derived from local vertex height. No animation, skin, external texture URI, decoder extension, or custom wind attribute is required.

| File / named root | Height | Local width × depth | Triangles | Material parts |
| --- | ---: | ---: | ---: | --- |
| `trees.glb` / `BroadleafTree` | 10 m | 7.208 × 7.959 m | 4,599 | Bark + foliage |
| `trees.glb` / `SlenderTree` | 8 m | 4.857 × 4.742 m | 1,806 | Bark + foliage |
| `grass-clump.glb` / `GrassClump` | 0.30 m | 0.687 × 0.696 m | 80 | Grass |

`trees.glb` is a compact collection. Both variants share its bark and leaf materials/textures. Their collection display positions are `(-6, 0, 0)` and `(6, 0, 0)` respectively. **Set the selected variant root's position to `(0, 0, 0)` before placing or instancing it.** Child geometry already has the correct local root and scale; do not subtract the collection offset from vertices. `GrassClump` already has identity placement.

Children are named `BroadleafTree_Bark`, `BroadleafTree_Foliage`, `SlenderTree_Bark`, `SlenderTree_Foliage`, and `GrassClump_Grass`. Each has a `woodlandPart` extra (`bark`, `foliage`, or `grass`). Roots carry `metresPerUnit`, `rootGrounded`, and `nominalHeightMetres` extras. Exact local bounds, counts, hashes, and texture sizes are in `manifest.json`.

For the winter planting at Severograd, the runtime selects the two authored `bark` parts and omits their leaf cards. These are the original trunks and branches from the supplied model, with their original bark materials; no replacement branch geometry is generated. The broad bark mesh is 9.206 m tall with 2,775 triangles, and the slender bark mesh is 7.277 m tall with 276 triangles. The shipped GLB remains unchanged. Existing base conifers are retained, while summer flowers and exposed forest-floor accents are omitted from this winter layer.

Keep leaf and grass materials double-sided with **alpha mask cutoff 0.5**. Keep their depth writing and cutout shadows. Replacing them with opaque material exposes the rectangular cards; alpha blending is unnecessary. Bark is opaque. Base color maps are sRGB; normal/roughness maps are linear data. Tangents are supplied.

## Selection and conversion

The broad tree uses source `Bark.001` + `Leaves`; the slender tree uses `Bark` + `Leaves.001`; grass uses `Grass_B_Low_Dense`. The dense grass retains its authored 80-triangle clump. Its disconnected cards were grounded individually to remove small source root-height offsets. No arbitrary geometry was generated and no geometry decimation was needed.

Blender 4.3.2 was run with `--factory-startup --disable-autoexec --threads 2`. Source data was appended through the library API without activating or evaluating the uploaded scene; static mesh copies were used. Inventory found no embedded Text blocks or drivers. Source tree mesh axes were converted to the export convention, roots grounded, and uniform metre dimensions applied. Selected source objects had no modifiers to evaluate.

The source's complex Blender shading was rebuilt as core glTF metallic/roughness PBR: color, tangent-space normal, bark roughness, and binary alpha. Metalness is zero. Foliage roughness is 0.68; grass roughness is 0.78. Trunk normals use smooth shading.

| Supplied texture | Embedded working texture | Treatment |
| --- | --- | --- |
| `bark_willow_diff_2k.jpeg` | `bark-base`, 2048² JPEG | sRGB color; quality 92 |
| `bark_willow_nor_gl_2k.png` | `bark-normal`, 1024² PNG | OpenGL tangent normal; resized vectors renormalized |
| `bark_willow_rough_2k@channels=G.png` | `bark-roughness`, 1024² PNG | Linear roughness packed into glTF metallic/roughness channels |
| `Twig_Leaf_Long_Diffuse_C1-Twig_Leaf_Long_Opacity.png` | `leaf-base`, 1024² RGBA PNG | Supplied color and alpha retained |
| `Twig_Leaf_Long_Normal.png` | `leaf-normal`, 1024² PNG | Linear tangent normal |
| `Grass_Clumps_C_2_png-Grass_Clumps_C_3_png.png` | `grass-base`, 1024² RGBA PNG | Supplied color and alpha retained |
| `Grass_Clumps_C_Normal.png` | `grass-normal`, 1024² PNG | Linear tangent normal |

Only textures from the supplied archive were used. Soil, water and other presentation maps are excluded. Packed normal data uses lossless PNG. The tree collection embeds its shared textures once.

## Verification and intended use

Binary inspection checks self-contained GLB 2.0, finite positions/UVs/normals/tangents, unit normals, triangle counts, image dimensions, material alpha modes, and absence of scene animation/camera/light data. Exported GLBs were re-imported into a clean Blender scene for visual review with two CPU threads. This is an asset check, not a browser/GPU performance acceptance test.

These are efficient leaf-card and grass-card assets. The broad tree has a more detailed trunk for foreground and middle distance; the slender tree is useful for lighter secondary or more distant planting. Neither is a scanned hero tree for an extreme close-up. Use camera-distance budgets and shared instanced geometry/materials, retain alpha testing, and avoid scaling these metre assets to the tiny proportions of the source presentation diorama. Grass complements ground geometry; cards do not replace close-up individual blade thickness.
