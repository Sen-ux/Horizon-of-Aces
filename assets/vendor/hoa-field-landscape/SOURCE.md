# Uploaded field landscape assets

These derivatives use the user's uploaded Sketchfab GLBs. The original GLBs
and ZIPs were inspected without modifying them. No replacement model, generated
rock, generated stick pile, or externally fetched texture is included.

## Credits and licence

All four included works are licensed under
[Creative Commons Attribution 4.0 International](https://creativecommons.org/licenses/by/4.0/).
The models have been modified as described below. Attribution does not imply
that any creator endorses this website.

| Included derivatives | Original work and creator | Source |
| --- | --- | --- |
| `rock-46.glb`, `rock-40.glb`, `rock-33.glb`, `rock-17.glb` | **Lowpoly Rocks - 1**, by **Loïc Norgeot** (@norgeotloic) | [Sketchfab model](https://sketchfab.com/3d-models/lowpoly-rocks-1-d9ffac943bb24a609c1082c1aa118d76) |
| `cliff-field.glb` | **Cliff Rock Boulder Field**, by **Per's Scan Collection / PersScans** (@perz_scans) | [Sketchfab model](https://sketchfab.com/3d-models/cliff-rock-boulder-field-d1f2ce6f71aa4c19adbdc541cc888194) |
| `moss-pile.glb` | **Moss covered rock pile**, by **Lassi Kaukonen** (@thesidekick) | [Sketchfab model](https://sketchfab.com/3d-models/moss-covered-rock-pile-b7461a9388fc4a6f96726d54df7e641d) |
| `stick-pile.glb` | **That's one big pile of stick**, by **Loïc Norgeot** (@norgeotloic) | [Sketchfab model](https://sketchfab.com/3d-models/thats-one-big-pile-of-stick-ded075151a294ad094b43903ba2f8f59) |

The Lowpoly Rocks collection credits original scans by **@3dhdscan,
@reductio, @quintessenz, @saschahenrisch, @dqh18, @struffelproductions,
@calidos, @archaeo3d, @kudo, @not_lonely, @demidroid, @suramis, and
@baptisteberard**. These acknowledgements are retained alongside the pack
creator's attribution; no unsupported mapping of an individual rock to a
particular scan creator is asserted.

## What changed

The source scene transforms are flattened; each selected object is centred in
XZ and grounded at its lowest source vertex. Uniform scale puts the selected
geometry into this site's metre-based scene. The exact scale factor, selected
source node indices, original upload hashes, resulting file hashes, dimensions,
triangle counts and embedded texture hashes are recorded in `manifest.json`.
This is an artistic scene scale, not a claim that these scans preserve the
physical dimensions of the original photographed site.

| Asset | Geometry treatment | Texture treatment |
| --- | --- | --- |
| Four individual rocks | Selected source rocks 46, 40, 33 and 17. Their original 499–500 triangles are retained. Maximum horizontal spans are 2.4, 2.8, 2.1 and 1.8 metres before runtime size variation. | Original embedded 1024×1024 colour and normal images are retained byte-for-byte. No upscaling. |
| Cliff field | Source scale figure removed. Actual scan surfaces retained; 24,000-triangle near mesh and 5,279-triangle far mesh are produced by decimating source geometry. Maximum horizontal span is 11 metres. | Source 4K colour is filtered to 2048×2048 JPEG quality 94; source normal and packed material maps are filtered to 1024×1024 lossless PNG. Normal vectors are renormalised after filtering. |
| Moss pile | The two dark presentation/base meshes are removed. Actual scanned rocks remain; near/far geometry is 32,000/7,040 triangles. Maximum horizontal span is 7.5 metres. The presentation's artificial emissive lighting is removed so the pile responds to scene lighting. | Colour is 2048×2048 JPEG quality 94; normal and packed occlusion/material data are 1024×1024 lossless PNG. Normal vectors are renormalised after filtering. |
| Stick pile | All twenty stick-material surfaces are retained and combined. The invisible source display plane is removed. Near/far geometry is 39,999/8,799 triangles. Maximum horizontal span is 4.8 metres. | The twenty native 256×256 colour maps and twenty normal maps are packed into two 1360×1088 atlases, with eight-pixel edge gutters. Individual tiles are never enlarged. Colour uses JPEG quality 94 and normal data uses PNG. UVs are remapped to their original tiles; the common roughness is 0.96. |

The supplied GLB normal-map convention is retained. The separate FBX pack's
description mentions an Unreal-oriented green channel; it is not a reason to
flip a normal map a second time after Sketchfab's glTF conversion. The four
small-rock images remain exactly the supplied GLB images. Dense-mesh LODs retain
the source material UVs while Blender recalculates the tangent basis for the
reduced geometry. Colour JPEG compression is lossy; the image dimensions and
normal/data encoding are reported explicitly rather than described as lossless
for every image.

Each dense asset contains both LOD meshes and a shared texture/material set.
Only one LOD is drawn for a given placement. The four tiny source rocks use the
same original mesh at both draw-distance tiers. No Draco, Meshopt, Basis/KTX or
other new browser decoder is required.

## Forest-road upload: retained as a reference

**[UPDATE] Dirt Road Through Forest**, by **99.Miles** (@99.Miles), is also
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/):
[Sketchfab model](https://sketchfab.com/3d-models/update-dirt-road-through-forest-c4676cdf7715484382400ff63faffd45).

The uploaded `update_dirt_road_through_forest.glb` and matching ZIP are recorded
with their hashes in `manifest.json`, but contribute **no shipped geometry or
textures**. Inspection shows a complete elevated forest-road diorama. Its
road/trail meshes, banks and broken-rock surfaces depend on the authored
terrain; the mesh labelled `Wood_Log` contains roadside fence posts. Importing
these into the existing bases would overlay their walking/driving floor and
break the relationship between roads and collision. The diorama remains a
reference for a separately authored trail integration. It does not replace any
airfield road or runway in this release.

## Runtime placement and budgets

`js/base-landscape-props.js` defaults to four placements of each small-rock
variant, one cliff field, one moss pile, and one stick pile: **19 requested
objects per temperate base**. Snow bases request the same manifest but omit
the moss pile by biome and do not download it. Unsafe placement slots are
omitted and counted; the module does not force assets into unsuitable terrain.

Every candidate uses sampled natural ground (surface classes 11/12/13), with a
margin around its entire rotated footprint. Paving, runway strips, water,
building entrances, service forecourts, existing clutter, trees and perimeter
spans are excluded. The full runway approach corridor remains open, including
16 metres outside the runway edges. Buildings retain 18 metres of clearance,
and tree-trunk collision boxes are expanded by 4.5 metres for visible canopy
clearance. Large scanned piles remain sparse; the small rocks use varied scale
and rotation. Rock/pile roots are buried slightly below the lowest sampled
terrain point; steep or discontinuous support is rejected.

Large stones and piles have full-footprint physical colliders. The smallest
flat stones are nonblocking detail. Culling never removes a collider. Instanced
geometry shares source resources, and static instance matrices change only
when the selected LOD/distance tier changes. At most two GLBs are requested and
decoded concurrently. Passing `loadAssets([])` disables this layer and loads
nothing. Failed files create no substitute objects.

`manifest.json` gives the final total network bytes and an RGBA8 estimate of
decoded image storage, both with and without mipmaps. This estimate excludes
geometry buffers, decoder working memory and driver overhead; it is not a
measured GPU memory reading. All images have been decoded with Pillow during
the build. CPU Blender renders inspect the selected source silhouettes and
material assignment; Node tests use the real GLTFLoader geometry and packed
base layouts with an ImageBitmap metadata stand-in. Those checks do not claim
in-browser visual or frame-rate acceptance.

## Reproduce

From the repository root, with the original attachments in `../upload`:

```sh
python tools/build-base-landscape-assets.py --uploads ../upload --scratch ../landscape-import/prepared
/usr/bin/blender --background --factory-startup --disable-autoexec --python tools/decimate-base-landscape-assets.py -- ../landscape-import/prepared assets/vendor/hoa-field-landscape
python tools/finalize-base-landscape-assets.py --uploads ../upload --prepared ../landscape-import/prepared
node tools/base-landscape-props-check.mjs
```

The conversion used Blender 4.3.2. No scripts embedded in the uploaded files are
executed. The optional `tools/render-base-landscape-assets.py` produces CPU
inspection renders from the prepared GLBs.
