# Realtime grass and automatic wind

Updated 28 December 2026.

The walking and vehicle environments now use the supplied **Realtime Grass**
asset as their field vegetation. The previous procedural green blades and
sparse replacement clumps have been removed from the primary rendering path.
Wind runs automatically in code. There is no wind-speed slider, direction
selector or wind setting in the explorer.

## Supplied grass

[Realtime Grass by mfhscoobydoo](https://sketchfab.com/3d-models/realtime-grass-07d38555cae844f7abdeace9d19c4777)
is licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
The site's footer credits the creator, source, licence and conversion. Full
provenance and reproduction instructions are in
[the asset source record](../assets/vendor/hoa-realtime-grass/SOURCE.md).

The converter extracts the six standalone landscape cards that the creator
intended for reuse: three upright shapes and their three authored bent shapes.
It excludes the dense demonstration carpet and display ground. The resulting
GLB is **870,992 bytes**. Each card has six triangles; the six-shape library
contains 36 triangles in total.

The three original colour-and-alpha PNGs are embedded byte for byte, at their
native **960 × 374** resolution. They are not upscaled to claim extra detail.
Original UVs, curved geometry and normals are preserved, with coordinate and
root-position adjustments for the site's metre scale. Standing cards are
0.45 m high before the scene's restrained scale variation.

The renderer selects the exact upright or bent position and normal buffers per
instance. The matching pairs share a material, reducing six shape variants to
at most three colour draws per populated tile. Randomised yaw, scale and shape
selection are deterministic and fixed after placement. Small colour variation
preserves the authored texture detail.

Grass uses double-sided alpha masking with depth writes, root shading,
wind-adjusted normals, restrained light transmission and the site's sun,
cloud-shadow and distance-haze lighting. Nearby dynamic shadows use the same
source alpha and vertex deformation. There are no opaque card backgrounds or
alpha-blended sorting between overlapping cards.

## Planting and performance bounds

Cards are planted on eligible natural grass surfaces. Placement checks sample
the card and wind envelope against the actual terrain, checking pavement,
water, obstruction and sharp relief transitions. Roots follow the local
terrain plane. Snow-covered Severograd retains its winter treatment.

The grass cache follows the walking camera in 16 m tiles. Tile preparation
yields at short intervals with a 4 ms work target; no more than two tiles can
finish in one update. A 6 m density taper at the cache boundary removes whole
cards consistently in colour and shadows, preserving the original leaf edges
while softening the transition to distant ground. The work target is
cooperative, not a guaranteed browser-frame time. A card's vertex,
instance transform, shape selection and colour buffers stay unchanged during
wind animation. Only the shared wind uniforms advance.

| Renderer level | Visible card ceiling | Tile ceiling | Distance limit | Shadow distance |
| --- | ---: | ---: | ---: | ---: |
| High | 36,000 | 24 | 104 m | 22 m |
| Balanced | 20,000 | 18 | 84 m | 15 m |
| Performance | 8,000 | 10 | 62 m | Off |
| Automatic emergency budget | 2,400 | 4 | 38 m | Off |

These are ceilings, not promises that every frame draws that many cards.
Frustum checks, natural-ground coverage, distance density and the total card
budget reduce actual submissions. The high ceiling is 216,000 grass triangles,
compared with the former 24,000 × 66-triangle procedural ceiling. Alpha-tested
foliage still costs pixel work, so triangle reduction alone is not an FPS
measurement. The renderer's existing adaptive resolution, frame scheduling and
reflection/shadow budgets remain in force.

The grass asset loads once through the bundled GLTFLoader. Failure leaves the
existing natural ground visible and records an asset error. It does not recreate
the discarded spike layer. Stale loads after disposal release their resources.
Source geometry, textures, per-tile buffers and materials have explicit owners.

## Shared wind simulation

`js/wind-field.js` owns a world-space velocity field in metres per second. A
slowly varying mean flow is integrated with damping. Four spatial curl modes
are carried by the accumulated air displacement, producing gusts that travel
through world coordinates. Height-dependent shear gives low grass and tree
crowns different exposure to the same flow.

CPU objects and GPU materials use the same mode constants, phase, mean velocity
and transport state. Objects do not run unrelated gust clocks. The material
responses are deliberately different:

- **Grass:** quadratic aerodynamic loading, bounded compliance and a fast,
  damped spring response bend the source cards. Root-to-tip weights fix the
  entire bottom edge to the terrain.
- **Flags and windsocks:** local flow turns their supports through damped yaw
  inertia. Cloth tension and sag depend on dynamic pressure. A flow-driven
  vortex-shedding approximation uses transported air distance for flutter;
  the attached edge stays fixed. Colour and depth deformation match.
- **Trees and flowers:** filtered wind, quadratic drag and bounded compliance
  act through their rooted bending weights. Tree crowns have a slower response
  than leaves and flower stems. Normals follow the deformation.
- **Suspended signs and lamps:** local wind pressure supplies force, gravity
  supplies the restoring torque, and mass, hinge inertia and damping govern
  motion. Bounded substeps keep large or resumed frame intervals stable.

This is a bounded real-time environmental physics approximation. The material
shader uses an analytic damped response to the wind modes; it is not a full
cloth finite-element solver, branch fracture system or two-way fluid/vegetation
solver. The optional illustrative **3D airflow** view remains a separate
building-flow diagnostic. Its inflow samples the automatic field, without
controlling or enabling vegetation motion.

The **Weather** button controls visual atmosphere. It does not switch wind on
or off. Reduced-motion mode, a hidden document and an inactive viewer freeze
environmental animation. Resuming does not integrate a large elapsed-time jump.

## Validation

Focused checks cover the actual supplied GLB, source PNG/decoded-alpha
integrity, grounded placement, quality ceilings, automatic wind, frozen poses,
unchanged animation buffers, shadow shader consistency, asynchronous load
ownership and disposal. The explorer DOM check verifies that wind controls are
absent and that diagnostic inflow follows the automatic field. Real-layout
checks sampled 7,270 transformed roots and 13,220 full-card footprints across
Fort Halden, Shiosaki and Highland. They also checked hundreds of incremental refill
updates and 541 owned resources released exactly once. The viewer
lifecycle check covers base changes, CAD/airflow teardown, return to a vehicle
and closing the viewer.

The shared CPU and GLSL velocity samplers were also compared by executing the
actual wind shader using native Mesa GLES transform feedback. All 72 sampled
positions, heights, material responses and times agreed within
**0.0000045 m/s**. This measures consistency of the implementation, not accuracy
against physical wind observations.

The grass material check compiled 10 native GLES shader stages and linked
five programs. Cloth added 12 stages and six programs, and the supplied
landscape added 34 stages and 17 programs, all without failures. Cloth vertex
probes confirmed fixed attachment edges, unit normals and identical colour
and shadow positions. These checks cover the affected colour, depth, HDR,
cutout and normal-map paths.

Offline Blender references use the exported GLB and original textures. Native
software shader/pixel probes assess the actual material hooks. These checks do
not establish the final browser image or a measured frame rate on a visitor's
GPU. The live site's **Render info** remains the source for device measurements.

Run the focused repository checks:

```sh
node tools/validate.mjs
node tools/realtime-grass-check.mjs
node tools/wind-field-check.mjs
node tools/living-airfield-check.mjs
node tools/landscape-assets-check.mjs
```

The source integrity check uses fingerprints independently verified against the
original uploaded archive. The conversion script accepts that archive to
reproduce the GLB. DOM/lifecycle checks use the existing development-only jsdom
installation:

```sh
node tools/base-explorer-check.mjs
node --experimental-vm-modules tools/viewer-lifecycle-check.mjs
```

Set `HOA_JSDOM_MODULE` to its absolute `lib/api.js` path when jsdom is installed
outside the repository. The runtime site still requires no package build.
