# Terrain, building detail and GPU rendering

Updated 28 December 2026.

## Delivered scope

The inspection scene now has varied natural ground, wind-driven vegetation,
more detailed buildings and service equipment, bounded curved-surface
refinement for vehicles, and a dedicated Horizon rendering layer. The original
vehicle artwork, liveries, dimensions, hard-edged intake outlines, mechanism
pivots and base layouts remain the reference.

`js/horizon-engine.js` owns frame scheduling, cached render passes and device
measurements. The existing Three.js WebGL 2 renderer remains the GPU backend.
This is a specialised scene engine built around that backend; it is not a new
graphics driver, a replacement for all of Three.js, or a live path tracer.

## Geometry

### Vehicles

`js/model-refinement.js` adds conforming curve midpoints only where the authored
smooth normals support them. It retains the original vertices, UV channels,
materials, hierarchy and transforms. Intake boundaries, deliberate armour
planes, wings and joints are protected. Thin faces that would invert are
rejected. This is a bounded geometry refinement, not a claim that every vehicle
was rebuilt from scratch.

The independent catalogue check covered all 97 models and 524 refined meshes.
The catalogue total changes from 13,665,645 to 14,681,185 triangles, with at most
18,000 additional triangles on one vehicle and no additional vehicle draw
calls. Only the selected vehicle is mounted. Checks found no new zero-area
triangles, reversed smooth faces or changed physical boundary edges. Original
bounds stayed within 0.1 mm, and disposal restores the original geometries.

Refinement occurs once while a model loads. On the development Node host the
minimum/median/95th percentile/maximum construction times were approximately
7/693/1,622/2,083 ms. This preprocessing is CPU work; it is not performed during
animation. Existing 2K vehicle working textures and their material policy are
preserved.

### Buildings

`js/building-details.js` derives physical window frames, mullions, roof seams,
edge trim, drainage and wall vents from actual source planes and material
boundaries. It uses shared geometry, instance batches, frustum culling and
distance/quality budgets. The base's foreground cutaway remains usable.

`js/licensed-buildings.js` replaces up to two suitable secondary hangars with
the CC0 tevy aircraft hangar. It preserves the original footprint and entrance
bearing, removes the supplied outside apron, and hides the corresponding
original instance to avoid overlap. Original obstruction transforms remain
available to the terrain and clutter placement checks. Unsuitable locations
retain their original buildings with the architectural detail pass.

The imported geometry is merged by material and instanced. Prepared near,
medium and far versions contain 43,747 / 19,535 / 2,088 triangles and require
16 / 16 / 8 material draws. The original source files had 64 / 64 / 28 primitive
draws. At the tested Fort Halden view, added architecture plus imported hangars
uses 97,762 triangles at High and 19,800 at Low. These are added-geometry costs,
not the total scene cost.

The supplied building and prop maps retain their genuine source resolutions,
which range from 128 to 1024 pixels according to asset and LOD. They are not
described as newly authored 2K maps. The vehicle maps and new scanned ground
sources have separate 2K policies.

Support equipment also has rounded body edges, tyre shoulders and hubs.
Its geometry increases from 5,892 to 11,080 triangles while retaining the same
35 material-batched draws. Cockpit ladders, chocks, and support visibility
continue to follow the existing vehicle interaction rules.

## Terrain, vegetation and airfield dressing

`js/terrain.js` samples the real decoded base floor triangles. Natural relief
is confined to grass, soil and snow, with boundaries tapered back into the
existing surface. Aprons, taxi routes, water, buildings and the parked vehicle
area stay clear. The original parking plane is unchanged.

Airfields receive small banks and uneven ground; range/highland profiles have
different relief and rock placement. Snow settings omit green grass. The
existing Highland proposal is explicitly a 1:10 display, so its terrain,
vegetation and service equipment follow that scale.

The main grass field uses five-triangle instanced blades. A shared damped wind
state supplies direction and gust strength; the GPU bends each blade while
keeping its root anchored. This is a lightweight wind approximation, not a
separate CPU physics simulation for every blade. The cap is 24,000 allocated
blades; view/distance/quality limits reduce the visible number, and Low omits
the field. Reduced motion and the Weather control freeze the wind.

Actual sourced CC0 granite boulders and grass clumps supplement the field.
The grass clump's authored wind weights drive GPU sway and flutter. Accent
clumps share one draw, with 48/24/8/0 maximum instances by quality tier. The
48-instance maximum adds 34,464 triangles; these accents are omitted from the
reflection and environment-probe passes. Boulder placement is capped at 14
instances (9,604 triangles) in the upland settings.

`js/airfield-dressing.js` adds service stations near appropriate hardstand and
building edges. They are checked against obstacles, taxi corridors and the
displayed vehicle's full rotation sweep. Geometry is joined by finish and
shared between repeated stations. Logical variants include:

| Setting | Added service character |
| --- | --- |
| Fort Halden | Routine line service and wheel equipment |
| Fort Halden, mobilised | Dispatch cases and palletised supplies |
| Vardensk | Wet-weather readiness equipment |
| Falkenheim | Flight-test instruments and cases |
| Severograd | Winter grit supplies, heater and snow tools |
| Montclair | Precision maintenance equipment |
| Brunnthal | Engine and wheel service equipment |
| Vultureni | Heavy workshop equipment |
| Shiosaki | Naval apron and marine equipment |
| Ravenswick | Coastal rescue equipment |
| Crows Rest, including dusk | Contractor repair and logistics equipment |
| Flightline | Heavy-aircraft dispatch supplies |
| Range / Highland | Range service / scaled installation survey equipment |

Common equipment includes cable reels, tool carts, extinguishers, cases,
cones and wheel racks. Genuine CC0 textured pallets are used in logistics
stations. The Ground equipment control includes these additions. Six stations
use at most 18 generated-geometry draws before sourced pallet additions; the
most detailed tested arrangement contains 42,760 generated triangles.

## Operational-base security fencing

`js/base-perimeter.js` adds military security fencing to the 12 fielded base
layout variants. The 2.4 metre chain-link panels use metal posts with
outward-angled outriggers extending 0.55 metres out and 0.45 metres up. Three
physical upper wire strands carry repeated four-point barbs. Each layout has
a 9 metre clear service entrance with matching gate leaves held open at 90
degrees. Shared corner posts support both outward arms and connected wire
strands; gate hinges use one upgraded upright.
The three settings explicitly marked proposed—Flightline, Range and Highland—
remain outside this fielded-base feature.

Perimeter placement follows the source land and obstacle geometry, with
heights adjusted to the terrain relief where it is present. Coastal water,
runway approaches, vehicle display space and designated access openings are
kept clear. Fences belong to the base structure and remain enabled when the
Ground equipment control is off.
Runs terminate at runway approaches and source spans that cannot accept a
fence; they do not form a completely sealed boundary around the cropped scene.

Existing coarse fence meshes are hidden while their replacement is active;
their original visibility is restored on a location switch or disposal. Those
replaced meshes are also excluded from the static base-shadow bake so they do
not leave shadows behind.

Shared geometry and spatial instance batches bound the submission cost.
Fine wire/barb details have distance and quality budgets; the renderer uses
conservative bounds to cull batches separately for each camera. Fence geometry
is static after placement. Closing or replacing a base hides or disposes the
perimeter with the rest of its scene resources.

The operational layouts contain 264–495 retained panels each, with approximately
0.43–0.74 MB of allocated fence data. This is a geometry and allocation budget,
not a browser frame-rate measurement.

The portable `node tools/perimeter-check.mjs` checks the operational layouts,
exclusions, placement and resource lifecycle against the source geometry.
The final fixture passed 41,292 sampled ground/clearance points, 4,762 outward
outrigger records, positive instance transforms, 643 unchanged mesh buffers
and 651 exact-once resource-disposal checks across the 12 fielded variants.

## Free asset research and provenance

Selected assets are stored locally; the live viewer does not hotlink them from
third-party sites. Their publisher pages explicitly identify them as CC0.
Licence/source records are kept beside the assets.

| Source | Selected assets | Record |
| --- | --- | --- |
| [tevy](https://tevy.dev/models/aircraft-hangar) | Aircraft hangar, pallet, granite boulder, wild-grass clump | [Hangar source](../assets/vendor/tevy-hangar/SOURCE.md), [Environment sources](../assets/vendor/tevy-environment/SOURCE.md) |
| [Poly Haven](https://polyhaven.com/license) | Asphalt Track, Hangar Concrete Floor, Sparse Grass, Rocky Terrain 02 | [Surface sources and preparation](../assets/vendor/polyhaven/SOURCE.md) |

The research also reviewed [Grab3D's CC0 hangar](https://grab3d.com/models/buildings/hangar/)
and [Poly Haven's modular factory facade](https://polyhaven.com/a/modular_factory_facade).
These are alternatives, not shipped dependencies. The selected hangar better
fits the intended military/industrial appearance and has useful supplied LODs.

Meshopt/KTX2 models were decoded offline into ordinary GLBs so the website does
not need additional runtime compression decoders. UVs, vertex colour, alpha,
wind weights and materials were retained. Each scanned surface has verified
2K colour, OpenGL normal and ARM sources plus filtered working variants.
Runtime colour calibration keeps the original base artwork's palette.

## Rendering and CPU work

The engine uses these presentation budgets:

| Profile | Frame cap | Reflection minimum interval | Contact/shadow minimum interval | Ground working maps |
| --- | ---: | ---: | ---: | ---: |
| High | 60 fps | 40 ms | 50 ms | 2048² |
| Balanced | 45 fps | 70 ms | 80 ms | 1024² |
| Performance | 30 fps | 120 ms | 125 ms | 512² |
| Low, reached by Auto when needed | 30 fps | 240 ms | 180 ms | 512² |

These are caps, not promised achieved frame rates. Compact devices cap ground
maps at 1024² for High and 512² otherwise. Intentional frame limiting is
excluded from the automatic quality pressure calculation. Automatic quality
has hysteresis and can recover after a sustained fast period.

Main work includes:

- GPU vertex animation for grass and waves, with no per-frame blade vertex or
  instance-buffer uploads.
- Spatially partitioned base instances with conservative bounds. Buildings and
  trees outside the view are rejected before submission.
- Cached contact shadows, directional shadows and reflections. Continuous
  dragging cannot bypass their cadence limits; static weather reflections
  update less frequently.
- Fewer contact blur passes and smaller targets at lighter settings.
- One explicit scene-matrix update for the coordinated passes; static base
  local transforms are frozen.
- Throttled hover raycasts and part-label occlusion checks. Click picking stays
  immediate. Full triangle raycasting remains CPU work.
- No simulation/render submission while hidden, unready or settled idle.
- Shared material loads, stale-request guards and deterministic disposal of
  textures, render targets, model refinements and imported instance buffers.
- Staged base lighting is activated only when the selected scene is ready;
  cancelled loads leave the displayed sky, shadows and light settings intact.
  Failed reflection-probe refreshes restore the previous lighting and state.

The optional **Render info** control reports the current frame rate, CPU
submission time, total draw/triangle counters across all passes, and GPU time
when the browser supports the asynchronous timer extension. Unsupported GPU
timing is labelled unavailable. No synchronous readback/finish is used to time
frames, and invalid/disjoint GPU samples are discarded.

## Performance evidence and limits

The deterministic base-only fixture evaluates 16 representative orbit views.
It predicts the following reduction in submitted base triangles after spatial
partitioning. This excludes the new detail and is not an FPS measurement.

| Base | Predicted base triangles avoided |
| --- | ---: |
| Crows Rest | 70.85% |
| Flightline | 75.69% |
| Shiosaki | 58.32% |
| Highland | 28.02% |

Some draw-call counts increase because one broad batch becomes several smaller
visible batches. This trades a limited number of calls for substantial
offscreen triangle rejection.

Unused base texture-array layers and the old 4096² static shadow target were
removed/reduced. For the base arrays plus static shadow, nominal RGBA8/depth
allocation changes from 224 MiB to 104 MiB. The new scanned surface arrays add
128/32/8 MiB at desktop High/Balanced/Performance, making those resources
approximately 232/136/112 MiB in total. High spends more memory on the new
surfaces; the lighter profiles save memory. These are allocation estimates,
not measured driver memory.

Vehicle maps, sky images, reflection targets and imported model textures are
additional. The hangar's three source LOD texture sets have an upper bound of
48/12/3 MiB respectively if uploaded; actual residency depends on which LODs
are rendered. Pallet/boulder/grass-clump textures add approximately
12/3.08/1.67 MiB when used. During surface packing only one three-map source set
is uploaded at a time, then released.

The ordinary airfield surface download is approximately 14.10 MB at 2K,
3.31 MB at 1K and 0.75 MB at 512 pixels. These are local deployment file totals
for the selected three surface sets, excluding HTTP/cache overhead and other
assets. Lower profiles request the smaller files directly.

## Validation

- All 97 vehicle models passed topology, boundaries, UV, hierarchy and cleanup
  checks.
- All 15 base layouts were checked for natural-surface placement and service
  station clearance, including the scaled Highland convention. Terrain checks
  covered 251,530 triangle centres and 316,096 grass roots.
- Imported model loading, partial failures, stale completion, source-instance
  restoration, bounds and LOD transitions were exercised.
- The portable `node tools/performance-check.mjs` covers real cache logic,
  surface packing ownership, stale A→B→A selection, frame pacing at simulated
  30/60/144 Hz display clocks, the actual viewer CPU gate, timer-query failure
  cases, base culling and resource disposal.
- Existing rendering, texture, model, content, asset-reference and X-ray/scale
  figure integration checks remain part of the release gate.
- Shader stages were assembled and compiled offline, including the imported
  building cut hook, ground/blade grass, the sourced grass PBR wind hook,
  physical paint and texture packing.
- Offline Blender renders inspect the generated building and service geometry
  and the imported hangar's actual source materials.

The available review browser has WebGL disabled. Consequently this release has
no measured browser GPU frame rate and no claim of live visual GPU acceptance.
Offline shader compilation and Blender renders do not substitute for a browser
driver test. The on-device Render info display supplies the remaining hardware
measurements. Browser page navigation and the non-WebGL fallback can still be
reviewed after deployment.
