# Living bases and recorded aircraft effects

Prepared 28 December 2026 against published baseline
`2aa73dc8c4176981554b1d397143eca4ed21a12e`.

This release combines the saved base-exploration and scenery work with the
aircraft audio, access-step and exhaust update. It retains the existing static
GitHub Pages deployment and requires no runtime package installation.

## What is included

| Area | Result |
| --- | --- |
| Bases | Searchable records for ten locations and twelve walking scenes, with grounded movement, touch controls, open service gates and collision checks. |
| Survey tools | Orthographic CAD-style views, wireframe/feature edges, a metre grid and two-point surface measurements. Optional illustrative three-dimensional airflow runs in a worker. |
| Scenery | Continuous outer terrain, dimensional grass, shared wind for grass, trees, flags and windsocks, additional service structures and suspended props. Supplied woodland, meadow, sticks and forest-floor assets are connected to eligible scenes. |
| Perimeter | 3.85 m security fences, angled crowns and a 60 m keep-out from modelled runway pavement and approaches. These are scene dimensions rather than an aviation-compliance claim. |
| Rendering | A depth-backed HDR atmosphere pass, daylight/dusk/night changes, bounded shadow/reflection work, quality presets, distance grouping and GPU wind deformation. |
| Aircraft engines | 47 individually edited engine recordings, with separate idle/high-power layers and distinct decoded audio. Existing ground-engine recordings retain their baseline bytes. |
| Gun previews | Eleven recorded sound families cover the current aircraft and air-armament sound mappings. All thirty aircraft gun mounts are reachable in the viewer. The AH-64 retains its chin-gun rotation control and adds a separate firing action whose flash follows the moving mount. The documentation distinguishes the direct type/family match from representative adaptations. |
| Access and exhaust | Cockpit ladders remain fixed through canopy movement. Nozzle-aligned burner effects follow the model and its engine capability; hot-air refraction uses the existing scene/depth resolve. |
| Lifecycle | Pending playback is cancelled on navigation, disposal, mute and hidden-page changes; stale requests cannot restart or stop a newer aircraft's voice. |

The scene and control details are in [LIVING_BASES_UPDATE.md](LIVING_BASES_UPDATE.md).
Aircraft-specific implementation is in
[AIRCRAFT_EFFECTS_UPDATE.md](AIRCRAFT_EFFECTS_UPDATE.md).

## Verification in the continuation checkout

The following existing checks passed against the combined working tree:

| Checks | Coverage |
| --- | --- |
| `validate.mjs` | Content counts, profile coverage, distinct engine files, attributions, routes and referenced assets. |
| `rendering-check.mjs`, `performance-check.mjs` | Quality budgets, adaptive scheduling, idle/hidden/closed behavior, resource ownership, cached passes and CPU-side geometry submission. |
| `perimeter-check.mjs` | All twelve operational layouts, terrain anchoring, larger fence dimensions, approach/pavement clearance, walking openings and resource cleanup. |
| `base-tour-check.mjs`, `base-tour-layout-check.mjs` | Supported eye height, movement, walls/fences/water, input cleanup, twelve viable walking starts, twelve real gate crossings and 8,640 movement samples. |
| `living-airfield-check.mjs`, `landscape-assets-check.mjs` | Ground placement, coastal exclusions, wind state, shared buffers, quality limits, actual GLB node resolution, delayed loading and disposal. |
| `airfield-support-check.mjs` | Access steps remain visible and in the same place while the canopy opens or closes and after lighting changes. |
| `exhaust-check.mjs`, `horizon-volume-check.mjs` | 38 real model layouts, 86 nozzles, declared afterburner capability, model/vectoring transforms, heat-source limits, HDR/depth ownership, camera modes and fallback. |
| `engineering-check.mjs`, `airflow-check.mjs` | Orthographic survey cameras, measurements, material restoration, worker cancellation and numerical flow checks including solid boundaries and reduced divergence. |
| `base-pages-check.mjs`, `base-explorer-check.mjs` | Ten base records, twelve scene routes, search/empty states, touch/keyboard controls, survey modes and unavailable-graphics behavior. |
| `viewer-lifecycle-check.mjs` | Actual viewer/controller transitions through base, survey/airflow, another base, a vehicle, reopening and closing, using explicit renderer/image stubs. |
| `engine-audio-check.mjs`, `gun-audio-check.mjs`, `viewer-engine-state-check.mjs` | Recorded-bank integrity, decode measurements, unique engine PCM, playback ownership, delayed request cancellation, retry and source-node cleanup. |
| `viewer-gun-state-check.mjs` | All thirty real packed aircraft gun models, preserved chin-mount rotation, separate firing, mount-following muzzle effects, reduced motion and cancellation/disposal on scene exit. |

An expanded scratch run of the real-GLB landscape harness also passed all eleven
nonwinter terrestrial variants. Severograd retains its winter planting. The
maximum landscape grouping observed in that run was 107, within its existing
110-group bound. This is a structural/placement check, not a GPU draw-time result.

The source audit verified all fifteen selected DVIDS publications against their
individual public-domain notices. Woodland and meadow licence versions are now
recorded as CC BY 4.0 with primary-source verification links; original source
notices remain beside the assets. Woodland manifest hashes were corrected to
match the inspected, shipped GLBs. The gun builder rejects substituted source
files before decoding or writing any output.

The viewer lifecycle run reported no caught errors. It emitted fifteen Three.js
warnings while cloning architectural materials whose uniforms contain render
targets. That path immediately rebinds the original shared uniforms before
attaching the material, so reflection and shadow texture ownership is retained.
The traced check confirmed this existing clone/rebind behavior; it is not a
missing sampler or a new HDR failure.

## Practical limits

The available development browser cannot provide a working WebGL context, and
the local Chromium executable needed by the optional native audio check is not
installed. DOM tests, CPU geometry checks and the prior software shader review
therefore do not establish final hardware-browser appearance, frame rate, GPU
memory use, or subjective listening acceptance.

Distinct file and decoded-PCM hashes establish separate engine edits; they do
not establish that a listener will find every pair equally distinguishable.
Fictional gun names and calibres use documented representative recordings where
an exact source is unavailable. See [ENGINE_AUDIO_UPDATE.md](ENGINE_AUDIO_UPDATE.md)
and [GUN_AUDIO_SOURCES.md](GUN_AUDIO_SOURCES.md).

The airflow view is an illustrative CFD-style simulation. It does not provide
validated aerodynamic analysis. The survey is a scene measurement tool, without
parametric CAD solids or STEP/IGES import/export.

Free3D catalogue candidates remain references where redistribution permission
was not established. The implemented grass and supplied, attributed landscape
assets are identified in [AIRFIELD_REFERENCE_SOURCES.md](AIRFIELD_REFERENCE_SOURCES.md)
and the living-bases report. The site does not claim those reference listings as
production imports.

## Release verification

Publishing the commit and verifying a successful GitHub Pages deployment are
separate steps from the local checks above. After the release is authorised,
verify the resulting commit on `main`, the corresponding Pages workflow result,
and the deployed page's script/asset revisions before reporting it as live.
