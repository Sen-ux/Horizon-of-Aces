# 2K model surfaces and radar opening

Updated 28 December 2026.

## Model textures

The inspection viewer prepares every external model texture at **2048 × 2048** before GPU upload. This includes the base colour, tangent-space normal, packed ambient-occlusion/roughness/metalness map, alternate liveries and the scale figure. `js/model-textures.js` owns this policy; changing framebuffer quality does not silently reduce these texture dimensions.

The original texture files and UV coordinates are preserved. The asset audit counted 296 model WebPs: 116 at 4096², 31 at 3072², 121 at 2048² and 28 at 1024². All vehicle colour and normal maps already met or exceeded 2K. Larger sources are filtered down to a 2K working image. The older 1K ORM masks and scale-figure maps are resampled to the same working dimensions; that does not invent additional authored detail. The separate repeating microfinish tile remains at its native resolution.

Colour maps use sRGB; normal and ORM maps remain non-colour data. Bitmap resizing requests no colour conversion, premultiplication or orientation change, and GLB maps keep `flipY=false`. A canvas fallback handles browsers without bitmap resizing. Existing 2K sources avoid an unnecessary copy. Mipmaps and hardware-limited anisotropic filtering keep distant and grazing-angle surfaces readable. Owned bitmaps remain available for graphics recovery and are closed once when their texture is disposed.

Failed or superseded model loads release completed textures and geometry. Progress callbacks from an older load cannot overwrite the current model's loading text.
The scale-figure loader also releases partial loads and can retry after a failed request. A late X-ray response cannot disable or replace the state of a newly opened vehicle.

## Material response

The existing bundled Three.js renderer continues to provide physical lighting and reflections. The update refines the material and its surface shader rather than replacing the engine.

- The original ORM map controls painted surfaces, exposed metal, roughness and ambient occlusion.
- Clearcoat is suppressed on exposed metal and very rough regions, avoiding a varnished appearance on tyres and similar surfaces.
- The coating uses the original panel normal map so its reflected light follows the panel relief.
- The fine finish uses a shallow scalar height field. Screen-space surface derivatives convert that height to a normal perturbation, and detail fades below pixel scale.
- Surface grain stays attached to moving meshes and instances. A volume-equivalent determinant scale restores the normalized GLB coordinates without changing as a part rotates beneath a nonuniform vehicle refit. Nonuniformly stretched parts intentionally use an averaged grain scale.
- X-ray cutting keeps its separate vehicle-space coordinate system.

This is real-time physically based raster rendering, with the existing environment illumination, shadows and reflection passes. It is not a new live path tracer.

## Physical fittings

`js/surface-details.js` adds shallow service fasteners with actual bevels and recessed sockets to suitable existing canopy frames, hatches, access/fuelling panels, gear doors and radar frames. These fittings can produce parallax, highlights and shadows because they are geometry.

Placement is limited to explicit supported parts. A centre probe, footprint probes and an obstruction check reject unsupported or covered locations. Original wheels already contain modelled hub hardware, so the module does not add another set of bolts. Existing silhouettes, camouflage, insignia and mechanisms remain intact.

Instances share geometry and material and are grouped by their source part. Their transforms follow that part during articulation. They do not intercept picking, disappear with invisible source parts, respect wireframe, and hide during X-ray inspection. Parts with local clipping planes are excluded. A projected-size budget omits subpixel fittings at a distance and uses the real viewport resolution. Construction is bounded; the module releases its geometry and material when a vehicle is closed or replaced.

The original dimensions are measured before fittings are mounted, and camera outline sampling excludes the new instance batches.

## Radar opening

The new opening uses the site's own atlas coastline, named archive stations, a phosphor sweep and afterglow, compass/azimuth marks, extent rings and restrained replay tracks. Archive status and progress sit alongside the scope. Track labels describe a reconstruction, not live information.

The sequence lasts **2.75 seconds**, followed by a **230 ms fade**. It appears once per session and can be dismissed with the Enter archive button, Escape, Enter or Space. It honours the existing skip-startup preference and reduced-motion settings. Focus returns to the archive or an already-open inspection view, and the opening never changes body scrolling.

The canvas is capped at 30 frames per second and approximately 2.4 million pixels. Static map content is cached. Animation frames, the deadline timer and event listeners are removed when it finishes. Missing atlas/canvas access, denied session storage and a hidden document leave the archive usable. Desktop, portrait tablet, phone, short-phone and landscape layouts are supported.

## Verification and limits

- `node tools/validate.mjs` verifies site data, routes and referenced assets.
- `node tools/rendering-check.mjs` passes six rendering regression groups.
- `node tools/texture-check.mjs` passes eleven texture/material contract groups, including orientation, colour/data handling, fallback, disposal and the actual shader metric under representative quantized model transforms.
- The radar passed 24 DOM/native-canvas checks for rendering, completion, keyboard/focus behaviour, reduced motion, fallback, cleanup and responsive canvas budgets. Canvas-layer renders were inspected at several viewport sizes.
- An offline shader compiler accepted 32 assembled GLSL stages, including the updated paint shader and its instanced variant, alongside the environment shaders.
- Representative CA-29, CA-43, MBT-27 and battleship geometry checks verified 113 added fittings, unchanged original buffers and bounds, moving-part attachment, picking, visibility, clipping exclusions, X-ray, wireframe, distance budgets and repeated disposal. Offline close-up renders were inspected for canopy and hatch placement.

The available review browser disables WebGL. The code, geometry and offline shader checks are therefore not a claim of final GPU pixel accuracy or device frame rates. Interactive GPU appearance still needs an on-device review in a WebGL-enabled browser. Original texture masters and model assets remain available for further refinement.
