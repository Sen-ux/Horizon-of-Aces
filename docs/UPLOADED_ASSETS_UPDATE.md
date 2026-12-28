# Supplied workshop and landscape assets

28 December 2026 · Horizon of Aces · source assets supplied by the project owner.

This update uses the actual supplied Sketchfab geometry and maps. The upload
originals remain unchanged. Conversion scripts, source hashes, selected node
names, dimensions and texture records are retained beside the derived assets.

## What changes in the airfields

The walking scene now includes the supplied Jeep Wrangler in safe service
parking, storage containers in suitable paved yards, and the original covered
crate/barrel assemblies in wall-side mechanic areas. The layout checks retain
the hangar aisle, aircraft clearance, door approaches and reserved shuttle
space. This Jeep is environmental base support, with no invented aircraft
operator record or new canonical combat designation.

Four source rock variants, sparse cliff/moss clusters and a brushwood pile add
natural clutter outside hardstanding and runway approach strips. Large piles
retain collision even when distance-culling hides their rendered geometry.
Winter sites omit the moss-covered source.

The Tall Bush supplies clustered verge planting in non-winter bases. Three
complete winter-tree variants from 99.Miles replace the earlier bark-only added
trees at Severograd. The source display terrain is omitted. The trees and bushes
share the existing automatic wind field, with rooted deformation, normal/tangent
updates and matching shadow deformation. Wind remains absent from settings.
The original base conifers and the existing Realtime Grass integration remain.

The activities bridge loads aircraft before support clutter and natural props,
then parks service vehicles against the resulting complete collision layout.
All added groups participate in ground shadows, CAD picking, distance budgets
and resource cleanup on a base switch. The high orthographic camera uses the
visible survey scale when selecting detail.

Placement follows the available space at each base. Falkenheim, Severograd and
Ravenswick do not have suitable additional Jeep/container parking slots under
the clearance checks; they still receive their supported indoor storage and
natural scenery. Other scenes contain three to five parked Jeeps and one or
two storage containers. These Jeeps are static scenery; driving remains tied
to the separate shuttle controller.

## Asset preparation and rendering cost

Nine supplied source collections produce twelve GLBs. Source vertices, UVs and
material assignments remain intact for the Jeep, storage assemblies, winter
trees, bush and small rocks. The three large scanned piles use reduced source
geometry and a lower-detail distant level. Grounding after decimation measures
the vertices used by actual polygons, so unused Blender vertices cannot lift a
visible LOD above the floor.

Vehicle and scan colour maps retain their prepared 2K maximum. Small rocks,
foliage and appropriate supporting maps use smaller texture sizes; the uploaded
originals are unchanged. The Jeep and covered assemblies each reference one
PNG beside their GLB. Those images are copied byte for byte from the prepared
embedded textures, preserving the same pixels and material paths. This standard
glTF packaging keeps individual files manageable without another image resize
or lossy conversion. Their exact names and hashes are recorded in the manifest.

The combined support and Jeep maps have a nominal RGBA8 allocation of 200 MiB
with mipmaps, and the natural-prop maps about 121.7 MiB. These are upper estimates
for all those source maps, not measured device usage; only rendered materials
allocate their textures on the GPU. Shared instances reuse geometry and maps.
Quality settings reduce visible instances, shadow distance and distant detail.
The package does not establish a new hardware frame-rate target.

## Source credits

All nine imported source collections are CC BY 4.0. The creator names below
combine the uploaded metadata with the current public creator identity where
those differ. The source and conversion files contain the detailed modifications.

| Collection | Creator | Use |
|---|---|---|
| [Low Poly Winter Tree Pack](https://sketchfab.com/3d-models/824b124215fe4e459b895c9a5ff6f5a5) | [99.Miles](https://sketchfab.com/99.Miles) | Three intact grounded winter-tree variants; display terrain omitted. |
| [Tall Bush](https://sketchfab.com/3d-models/acc6c43913864ace8d5942d65417ab35) | SCADL & Co; original work by @yellika, optimisation by @Moora and SCADL | Source foliage cards, source alpha/maps, wind-driven verge clusters. |
| [Jeep Wrangler (free)](https://sketchfab.com/3d-models/4528c95e2c0c425585fc3a3f49f6bad9) | [Dfuxxc / 3DFU_XXX](https://sketchfab.com/3DFU_XXX) | Metre-scale parked support vehicle; source geometry/materials retained. |
| [Military Container](https://sketchfab.com/3d-models/246b8bbf724b40e5b6005391323fd462) | [erlendbro](https://sketchfab.com/erlendbro) | Yard storage; source specular/gloss maps converted to the supported PBR material path. |
| [Crates And Barrels](https://sketchfab.com/3d-models/5ae3c72285474862a89d69c2f2ad2246) | [SpatialNeglect / Mateusz Woliński](https://sketchfab.com/jeandiz) | Two intact covered workshop/storage assemblies. |
| [Cliff Rock Boulder Field](https://sketchfab.com/3d-models/d1f2ce6f71aa4c19adbdc541cc888194) | [Pers Scans / Per’s Scan Collection](https://sketchfab.com/perz_scans) | Sparse grounded scan, reduced scenery geometry and distant LOD. |
| [Moss covered rock pile](https://sketchfab.com/3d-models/b7461a9388fc4a6f96726d54df7e641d) | [Lassi Kaukonen](https://sketchfab.com/thesidekick) | Temperate scan cluster, reduced scenery geometry and distant LOD. |
| [Lowpoly Rocks – 1](https://sketchfab.com/3d-models/d9ffac943bb24a609c1082c1aa118d76) | [Loïc Norgeot](https://sketchfab.com/norgeotloic), with the original scan contributors below | Four intact 499–500-triangle rocks. |
| [That’s one big pile of stick](https://sketchfab.com/3d-models/ded075151a294ad094b43903ba2f8f59) | [Loïc Norgeot](https://sketchfab.com/norgeotloic) | Reduced source brushwood pile; presentation plane omitted; source textures atlased. |

Lowpoly Rocks original scan contributors: @3dhdscan, @reductio, @quintessenz,
@saschahenrisch, @dqh18, @struffelproductions, @calidos, @archaeo3d, @kudo,
@not_lonely, @demidroid, @suramis and @baptisteberard.

Licence: [Creative Commons Attribution 4.0 International](https://creativecommons.org/licenses/by/4.0/).
Changes include selecting source components, removing presentation transforms,
grounding/scaling, retaining or reducing geometry according to asset use,
texture resizing/encoding and material-compatible packing. No source attribution
implies the original creators endorse Horizon of Aces.

Detailed records:

- [Foliage source and conversion records](../assets/vendor/hoa-field-foliage/).
- [Support source and conversion records](../assets/vendor/hoa-field-support/).
- [Landscape source and conversion records](../assets/vendor/hoa-field-landscape/).

## References retained without importing the full scene

[UPDATE: Dirt Road Through Forest](https://sketchfab.com/3d-models/c4676cdf7715484382400ff63faffd45)
by 99.Miles is an entire elevated presentation environment. Its terrain and road
would conflict with the airfields’ existing elevations and hardstanding. It is
retained as a layout reference; the complete diorama is not inserted into a base.

[Marboré jet engine (3D photo)](https://sketchfab.com/3d-models/marbore-jet-engine-3d-photo-b1e0c0a586b241b5996b1f2bcbfc664a)
by Gerpho3D is a useful mechanic-bay reference. The public model metadata checked
for this update reports `isDownloadable: false` with no reuse licence. No engine
mesh was retrieved or imported from the viewer. An authorised source upload is
still required to use that specific model. A clear maintenance area is reserved
for a future supported engine display.

The drivable shuttle controller remains ready for a licensed bus asset, and the
transport slot remains available for a suitable truck. Neither source was among
this upload set. They remain empty and are not presented as finished vehicles.

## Verification

The focused support and natural-prop checks use the actual final files and all
twelve operational base layouts. They verify source hashes, image dimensions
and references, metre-scale bounds, grounding, aircraft/structure clearance,
reserved work areas, collisions, distance/orthographic culling, partial failure,
late loading and exactly-once disposal.

The combined activities check loads the original aircraft plus every applicable
new source in the production order. It verifies two aircraft per layout, no
cross-manager overlap, open walking starts and central aisles, persistent
collision when distant models are hidden, all shadow/picking groups and full
cleanup. Aircraft clearance uses their actual visual bounds and the established
0.12 m ground-contact tolerance; it does not mistake downward collision padding
for visible geometry intersecting a ground decal.

The foliage checks compare source accessor bytes and decode the actual alpha
images. All sixteen current foliage colour/depth shader stages compile in the
local EGL OpenGL ES 3.2 environment. The model source/derived renders were
inspected for silhouettes, material assignment and grounding. DOM/controller
checks cover inspection controls, keyboard/touch behavior, base switching, CAD
transitions, deferred cleanup and the complete viewer lifecycle. The source
validator and changed module/import checks also pass.

Node geometry/controller checks use explicitly substituted image decoding, DOM
and base rendering materials where needed. The cloud review browser cannot
create a WebGL context; its archive and fallback path work. These checks do not
establish live browser pixel quality, physical-device texture memory or FPS.

Principal commands:

```sh
node tools/base-support-assets-check.mjs
node tools/base-landscape-props-check.mjs
node tools/landscape-assets-check.mjs
node tools/supplied-assets-integration-check.mjs
node tools/base-activities-check.mjs
node tools/base-explorer-check.mjs
node --experimental-vm-modules tools/viewer-lifecycle-check.mjs
node tools/validate.mjs
```

DOM checks need jsdom and accept its `lib/api.js` path through
`HOA_JSDOM_MODULE`. `tools/field-foliage-check.py --source-dir <uploads>` compares
the shipped foliage with the original uploads. Conversion and rendering
commands are retained with each source package.
