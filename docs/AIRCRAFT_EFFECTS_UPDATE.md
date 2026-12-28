# Aircraft audio, access steps and exhaust

Updated 28 December 2026.

## Access steps

Opening or closing a cockpit canopy no longer hides the nearby ladder. The
ladder uses cached parked canopy bounds, so changing lighting or reopening the
canopy does not move its placement. Engine-running, landing-gear and turntable
clearance rules continue to control nearby ground equipment.

## Exhaust and heat distortion

`js/exhaust-effects.js` defines nozzle-local flame and hot-air volumes. Visible
afterburner flames follow the aircraft's declared engine capability. Dry turbine
exhaust is represented by heat refraction rather than an always-on coloured
flame. Burner envelopes include tapered turbulence, compression patterns and
restrained glow; nozzle size, shape and aircraft identity vary their appearance.
Both effects follow vectoring nozzles and the model's transforms.

Heat refraction samples the existing HDR scene colour and depth in the final
resolve. It does not require a second render of the scene. Depth rejection
protects foreground objects and prevents sampling an object in front of the hot
air. Perspective and orthographic cameras are supported. The shader caps the
active sources at eight, covering the maximum nozzle count in the current
models. Quality settings bound both flame and heat integration work.

Reduced motion disables animated heat refraction while retaining a steady
burner state. Heat operates independently of the Weather toggle. If the HDR
pipeline is unsupported or fails, the viewer returns to direct rendering.
Flames can remain visible in that fallback; scene refraction requires the
working HDR/depth compositor.

## Recorded audio

Aircraft engine profiles and aircraft cannon previews now use adapted field
recordings. See [AUDIO_CREDITS.md](AUDIO_CREDITS.md),
[ENGINE_AUDIO_UPDATE.md](ENGINE_AUDIO_UPDATE.md) and
[GUN_AUDIO_SOURCES.md](GUN_AUDIO_SOURCES.md) for the source records, processing,
exact/direct versus comparable-family mappings, and retained legacy material.
Fictional equipment labels remain the archive's own designations.

Aircraft gun previews select their mount from model metadata. AH-64's movable
chin gun now offers a firing preview alongside its existing Turn control, and
the muzzle effect follows the mount. Its reduced-motion preview plays the
recording without a flash. Fixed aircraft guns retain their door and firing
sequence, and closing or replacing the viewer cancels deferred preparation.

## Verification

- Access-step checks exercise canopy opening/closing, cached placement, lighting
  changes and the existing ground-equipment clearance controls.
- Exhaust checks use 38 actual aircraft model layouts and 86 nozzles: 41 with
  declared afterburners and 45 dry. They cover declared capability, vectoring,
  non-uniform scale, quality changes, reduced motion and stale-source cleanup.
- HDR tests cover render-state restoration, current camera/depth reconstruction,
  shadow formats, target ownership, resize, fallback and disposal.
- Seven exhaust/composite shader stages compiled under Mesa GLES 3.2. A software
  pixel probe confirmed localized refraction, time-dependent turbulence and
  foreground protection for perspective and orthographic cameras. In the
  foreground fixture, all 1,197 protected pixels remained unchanged.
- The viewer lifecycle check exercises base → CAD/airflow → second base → vehicle
  → base → close, with explicit rendering/image stubs and real controller and
  packed-base code.
- Gun-controller checks decode all 30 actual aircraft models and exercise mount
  selection, controls, firing and disposal. AH-64's separate Turn/Fire controls,
  transformed muzzle attachment, reduced motion and cancelled callbacks pass;
  all 29 existing fixed-gun paths remain reachable.

These are functional, software-rendering and shader checks. They do not establish
the final interactive image, hardware GPU memory usage or measured browser frame
rates on a visitor's device. Audio decode and waveform checks are distinguished
from subjective listening acceptance in the source reports.
