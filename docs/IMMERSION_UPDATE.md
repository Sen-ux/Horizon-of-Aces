# Interface, rendering and environment update

28 December 2026. Built on the world-history and dossier release at `7d6c0f7`.

## Music and navigation

The header now has a labelled **Music** control with playback status. It opens a compact panel in normal page flow. Transport, track selection, seeking, elapsed time, volume and music mute are directly available; shuffle, repeat and optional page-follow sit under playback options. The player uses the same audio element when collapsed, while changing pages, and inside its native dialog in the 3D viewer. Track and time persist across reloads. The existing seven uploaded tracks are unchanged.

The viewer has its own **Music** button because the page header is intentionally inaccessible while the viewer is open. The dialog returns keyboard focus to that button when closed. Music and environmental sound obey the master mute. Browsers can require an initial interaction before audible playback; the site attempts playback on entry and retains its interaction fallback.

Archive navigation uses a short instrument-style scan with a cancellable transition. The mechanical hangar entrance remains specific to inspection scenes, with an explicit Enter scene control. Reduced motion skips or freezes nonessential movement. The new stylesheet adds restrained instrument markings, clearer selected states, visible control labels and responsive spacing.

## Rendering

`js/rendering.js` is a small rendering-policy and material module on top of the existing bundled Three.js WebGL engine. It works with the scene, base lighting and inspection controls already in the project.

| System | Implementation |
| --- | --- |
| Vehicle paint | Physically based paint with a restrained clearcoat, separate aircraft/ground/naval finish parameters, and reduced normal-map exaggeration |
| Artwork consistency | Original albedo/livery maps, camouflage, markings, UVs, dimensions and moving-part metadata are retained |
| Exposed metal | The original metallic channel selects metal; painted surfaces remain dielectric |
| Surface detail | Object-space grain and roughness variation remain consistent across split meshes and during movement |
| Canopies | Physical refraction, tint, thickness and reflections on High/Balanced; transparent reflective glass on Performance/Low |
| Illumination | Existing baked base bounce light and filtered environment probes, with changing direct sunlight under cloud cover |
| Shadows | Soft PCF vehicle shadows, scale-aware bias, cached contact shadows and shadow-aware atmosphere |
| Reflections | Filtered environment reflections plus planar wet-ground/water reflections, with quality-dependent resolution and cadence |
| Water | A concentrated, indexed surface grid with six geometric swell components, fine shader ripples, glints, foam and hull wake |
| Atmosphere | Moving upper clouds, cloud shade, low fog with sunlight scattering, and light shafts from actual apron lamp positions |

The atmospheric shafts, fog and reflections use real-time raster techniques. The update does not introduce live path tracing or physically complete volumetric simulation. The existing base illumination includes light baked in advance. Reflected sky/environment lighting is filtered and cached; wet-ground reflections are updated during scene rendering.

### Conservative model correction

The CA-29 and CA-43 base models receive a small UV-seam shading repair in their static `body_paint` meshes: 60 and 41 vertex normals respectively. Candidate edges must be manifold, share exact positions, have different UVs, have adjacent face angles of at most 3 degrees, and keep all participating normals within 6 degrees. The largest actual normal corrections are approximately 2.68 and 2.47 degrees. Armour plates, canopies, weapons, controls, vertex positions, indices and articulated hierarchies are preserved.

This is a surface and scene upgrade with a targeted shading correction. It does not replace all of the existing models with newly sculpted meshes. The inherited models remain the source of the silhouette, proportions and working parts.

## Airfield equipment and weather

The environment module adds cockpit access stairs, tow tractors, ground power carts, coiled leads, cones and wheel chocks where suitable. Stair height and placement come from the actual canopy and port-side skin. Tugs and carts stay outside the vehicle's rotation envelope. Access equipment clears while the engine, landing gear, canopy or turntable is moving. Props that obstruct the camera's inspection sightline hide temporarily.

The model checks produced stairs for 24 aircraft and tug/power-cart groups for 35. Ground vehicles and unsuitable airborne structures are excluded. Support props are batched by material; the largest tested set uses 35 meshes and 17,812 vertices.

**Weather** and **Ground equipment** are independent saved controls. The studio and space environment do not receive airfield weather. Calm motion freezes atmospheric drift and waves while retaining the static lighting and materials.

## Sound

Four original non-musical ambience beds cover the apron, indoor inspection space, sea and high-altitude airflow. Shiosaki adds a subdued water layer. Space is silent. Each scene change crossfades, active vehicle engines lower the background bed, and an independent saved **Environment** volume is available in Preferences. Closing the viewer cancels pending sound loads and stops its ambience. Hidden pages suspend the ambience context and preserve the current loop.

The four MP3s total approximately 1.44 MB. Source provenance, preparation, levels and playback behaviour are recorded in [AMBIENCE_CREDITS.md](AMBIENCE_CREDITS.md). Vehicle engines, weapon effects and the uploaded music retain their existing sources.

## Performance controls

| Setting | Pixel-ratio ceiling | Vehicle shadow map | Reflection scale | Water grid |
| --- | ---: | ---: | ---: | ---: |
| High | 2 | 2048 | 100% | 192 × 192 cells |
| Balanced | 1.35 | 2048 | 75% | 128 × 128 cells |
| Performance | 1 | 1024 | 50% | 80 × 80 cells |
| Automatic minimum | 0.75 | 512 | 30% | 48 × 48 cells |

Device pixel ratio, screen size and the compact-device cap can lower the actual pixel ratio. Reflection targets fit within a 1024-pixel bound before the scale is applied. The lower settings reduce fog layers, reflection updates and canopy refraction. Vehicle geometry is retained.

Automatic mode starts at High on a desktop and Balanced on compact devices. It measures continuously rendered frames, uses multiple sample windows before changing quality, and restores detail only after sustained headroom and a cooldown. Idle/loading gaps are ignored. The current automatic level is shown beside the selector. Manual presets stay selected.

## Reliability corrections

- A late or failed location request can no longer replace a more recently selected base or its shared textures/shadow uniforms.
- Scene-ready callbacks, hangar reveal callbacks and deferred focus restoration check the current viewer token.
- Changing quality while in the cockpit retains the original exterior glass settings.
- The scale figure is reattached after graphics-context recovery.
- Rebuilt viewer controls release their old resize observer and mixer subscription.
- Music dialogs take keyboard priority over the viewer and the hangar reveal.
- Weather and ground-equipment changes invalidate cached shadows/reflections.

## Validation and limits

The checks performed for this release include:

- Six renderer regression groups: presets, automatic degradation/recovery, reflection cadence, indexed water geometry, material map preservation and cockpit glass restoration.
- Eight music/transition groups, four existing playback/resume groups, fourteen application-behaviour groups, and twelve archive-integration groups covering all 237 dossiers and nine national histories.
- Twelve environmental-audio controller groups, successful MP3 decoding and level checks without clipped samples.
- Fifty-four unique base-environment GLBs exercised for support bounds, operational clearance, saved toggles, reduced motion and disposal.
- A targeted delayed-base race test proving stale requests cannot change the active base's uniforms or allocate a stale scene.
- Thirty assembled shader stages passed offline GLSL compilation using the bundled shader chunks. The harness supplies the renderer's declarations and output-function stand-ins; it does not execute a browser's graphics driver.
- The repository data/asset validator passed. The inherited geometry validator checked 97 models and 13,665,645 triangles with zero reported faults; it also recorded 77 pre-existing zero-area triangles from quantised geometry.
- Actual CA-29/CA-43 geometry buffers, dimensions and moving hierarchies were compared before and after the narrow shading repair. Representative imported aircraft/tank assets were inspected through offline Blender renders and against the project artwork.

The available review browser reports that WebGL is disabled. Interactive reflections, lighting, frame rate and final visual appearance therefore require an on-device WebGL review. Audio input is also unavailable in the review runtime: decoding and signal measurements do not certify the audible timbre or loop join. Offline model renders and DOM/media doubles are not a substitute for those checks.

For repeatable repository checks:

```sh
node tools/validate.mjs
node tools/model-check.mjs
node tools/rendering-check.mjs
```
