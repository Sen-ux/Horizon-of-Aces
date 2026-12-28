# Living bases, walking and survey tools

Updated 28 December 2026.

## Opening a base

The **Bases** navigation item opens `#bases`: ten established locations and
twelve scene variants. Every location has a searchable record, artwork and a
direct walking link. For example, `#base-fort-halden` is the record and
`#tour-fort-halden` opens its modelled environment. The catalogue and records
remain available when WebGL 2 cannot start.

Walking uses a 1.7 m eye height and a 0.32 m body radius. W/A/S/D or arrow keys
move; dragging looks around; Shift moves faster; R returns to the starting
position. Pointer lock is requested only through **Capture mouse**. Touch
devices have a movement pad. Ground sampling follows the actual source
surfaces and added terrain relief. Bounded movement substeps, wall sliding,
fence spans, water checks and steep-edge checks keep the visitor on supported
ground. This is a scene explorer, not a full character-physics engine.

## Environment changes

The operational fence is 3.85 m high: 3.2 m uprights and a 0.65 m angled crown.
The crown extends 0.75 m outward and carries three barbed-wire strands. Posts,
rails and the intermediate rail are heavier, and the held-open service gate
provides a 9 m opening. The general compound margin is 32 m.

The runway keep-out is 60 m from modelled pavement and approach areas. The
geometry check measures at least 60.056 m clearance, including the crown, in
the eleven layouts that contain the modelled runway layer. Shiosaki has a
coastal apron in its source layout rather than that runway layer; it is checked
against its compound and coast. These distances are scene-design choices,
not claims of compliance with an aviation or perimeter-security standard.

The grass layer uses the six supplied Realtime Grass variants by mfhscoobydoo,
with their original cutout textures and authored curved shapes. These replace
the earlier procedural blade layer and sparse grass accents. Near tiles follow
a walking camera in bounded batches; bending stays in the GPU shader. See
[REALTIME_GRASS_UPDATE.md](REALTIME_GRASS_UPDATE.md) for source details and limits.
The outer terrain extends from the original field to a 3.8 km horizon with
coast-aware sampling, providing continuous ground under the distant view.

Each operational variant adds two service structures appropriate to its
profile, a faction flag, a windsock, four suspended signs or lights, and 96
additional trees placed against source-surface and clearance checks. Existing
tree clusters also receive wind deformation. The shared, damped wind state
drives grass, cloth, tree movement and the weighted suspended props. Wind runs automatically, independently of the visual Weather toggle.
Reduced-motion preferences and inactive viewers freeze environmental animation
without uploading new grass vertices each frame. Flag and windsock depth shaders match their
visible deformation; their dynamic shadows are distance- and quality-limited.

The uploaded wind-mod archive was used to understand the desired behaviour.
No meshes, textures or executable game files from it are distributed by this
website. The Free3D catalogue and official airfield photograph review is
recorded in [AIRFIELD_REFERENCE_SOURCES.md](AIRFIELD_REFERENCE_SOURCES.md).
Those Free3D candidates remain references because their public listings did
not establish general redistribution permission; no mesh from those listings
is represented as a production import.

### Supplied landscape assets

The uploaded vegetation is now connected to the actual viewer. Eligible
locations replace the 96 added trees with the supplied broadleaf and slender
tree models. Original trees remain available while assets load and are restored
when the supplied layer is hidden or disposed. The snowy Severograd scene keeps
its original planting. Selected temperate bases receive up to 48 sparse flower
clusters. Up to 42 scanned sticks and 14 terrain-conforming forest-floor patches
add ground detail under trees, with pavement and water excluded.

- [Low Poly Tree Scene Free — Nicholas-3D](../assets/vendor/hoa-woodland/SOURCE.md):
  two tree variants (its archived grass clumps are no longer loaded);
  **CC BY 4.0**, with the source's NoAI
  notice retained.
- [Low poly trees, flowers and grass — MMC Works](../assets/vendor/hoa-meadow/SOURCE.md):
  daisy and daffodil accents; **CC BY 4.0**, with the source's
  NoAI notice retained.
- [Oak & Pine forest grounds vol 2.0 Teaser — 3dhdscan, and Lowpoly Sticks — Loïc Norgeot](../assets/vendor/hoa-forest-floor/README.md):
  scanned floor material and five stick variants; **CC BY 4.0**.

Source versions, conversions and attribution limits are documented beside the
assets. These are conversions of supplied material. The real shipped GLBs are
loaded through the bundled loader in the regression test, catching source-node
mismatches before release. Wind deformation stays in the colour/depth shaders;
instance and vertex buffers remain unchanged during animation. Spatial grouping,
distance limits and quality presets bound submitted geometry. The forest layer
loads one shared 1024-pixel texture tier; the archived 512/2048 variants are not
fetched alongside it.

## Lighting and rendering

The Horizon engine continues to use Three.js and WebGL 2 as its GPU backend.
The new `horizon-volume.js` compositor adds a depth-backed HDR scene target,
low-resolution integration of height mist and scattered light, static and
dynamic sunlight-shadow sampling, local lamp scattering, and a depth-aware
resolve. High/Balanced/Performance budgets bound ray-march work and render
resolution. This is a single-scattering real-time approximation.

The compositor uses the bundled renderer's actual depth-shadow format, handles
ordinary and orthographic cameras, and applies display tone mapping once.
Unsupported HDR targets or a failed atmosphere pass return to direct rendering
and the previous atmospheric layers. The renderer restores targets, clear
state and temporary uniforms after each pass.

Scene, Daylight, Dusk and Night controls change sun direction, colour,
illumination, sky appearance, probe lighting and lamp intensity. They do not
change the story timeline. While walking, bounded shadow coverage follows the
visitor; static base shadows are rebaked only after meaningful camera movement.
The existing engine still caps simulation work, schedules cached reflections
and shadows, adapts quality and stops work while the viewer is closed or the
document is hidden. **Render info** reports measurements from the visitor's
device when available.

## CAD and airflow scope

**CAD survey** provides an independent orbit camera, true orthographic top,
front and side views, pan and zoom, feature edges, wireframe, a metre grid and
two-point surface measurements. Distances are in the scene's metre scale.
The survey restores the original materials and walking camera when closed.
It does not import STEP/IGES, generate parametric solids or export a CAD model.

**3D airflow** starts an optional Web Worker with a coarse three-dimensional
incompressible-flow solver. It uses a staggered velocity grid, pressure
projection, bounded advection and voxelised building boxes. Animated
streamlines show the resulting local direction and relative speed. The default
scene grid is 28 × 16 × 36. The worker starts only on request and is terminated
when the flow is switched off or the explorer closes.

This is an illustrative CFD-style view. It does not resolve detailed terrain,
porous fencing, aerodynamic boundary layers, engineering turbulence models or
aircraft aerodynamics, and is not validated for design or safety decisions.
Its label in the interface states that limitation. There are no visible wind
controls: the diagnostic solver samples the automatic environmental field for
its inflow. The optional flow view does not control vegetation and is not a
structural-load analysis of the moving flags or grass.

## Validation and remaining visual review

The automated checks exercise walking support and thin fences, real-layout
gate access, CAD geometry picking and measurements, material/camera ownership,
worker lifecycle and numerical flow behaviour. All twelve operational variants
have a viable walking start, and 8,640 real-layout movement samples stay on
supported ground. The capsule also crosses each of the twelve actual open
service gates.

The numerical airflow test checks finite velocities, no-through solid cells,
three-dimensional deflection and pressure-projection divergence reduction.
These are solver checks, not evidence of engineering accuracy.

Terrain, cloth, tree, shadow, sky, cloud, survey and volumetric shader stages
were assembled and compiled with Mesa EGL/GLES 3.2 on the development host.
Resource and render-state tests cover HDR targets, quality changes, comparison
depth shadows, fallback and disposal. Existing content, geometry and renderer
regressions remain part of the release checks. A DOM lifecycle smoke test also runs the actual viewer and packed bases through base → CAD/airflow → second base → vehicle → base → close; image decoding, PMREM and GPU calls are explicitly stubbed in that test.

The supplied landscape material review additionally compiled 34 shader stages and linked 17 programs using the real tree, flower, stick and forest-floor materials, including colour/depth wind consistency and HDR/display branches.

The available cloud browser cannot create a WebGL context. DOM/routing checks
and software shader compilation do not establish a measured GPU frame rate,
real-device memory use or the final interactive image. GPU performance and
final visual acceptance must be assessed on a WebGL-capable device. Offline
geometry previews, when supplied, are labelled as such.

Run the dependency-free checks from the repository root:

```sh
node tools/validate.mjs
node tools/rendering-check.mjs
node tools/performance-check.mjs
node tools/perimeter-check.mjs
node tools/base-tour-check.mjs
node tools/base-tour-layout-check.mjs
node tools/living-airfield-check.mjs
node tools/realtime-grass-check.mjs
node tools/wind-field-check.mjs
node tools/landscape-assets-check.mjs
node tools/airfield-support-check.mjs
node tools/engineering-check.mjs
node tools/airflow-check.mjs
node tools/horizon-volume-check.mjs
```

DOM tests use jsdom 26.1.0, installed as a development-only tool. If it is
outside the repository, set `HOA_JSDOM_MODULE` to its absolute `lib/api.js` path:

```sh
node tools/base-pages-check.mjs
node tools/base-explorer-check.mjs
node --experimental-vm-modules tools/viewer-lifecycle-check.mjs
```

The runtime site has no new package-install or build requirement.
