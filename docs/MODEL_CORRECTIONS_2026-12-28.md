# Gun specifications and model corrections — 28 December 2026

The owner approved aligning gun specifications and audio with real counterparts, then requested fixed, visible Nightveil exhaust exits and a correction to the AT-46's invisible landing gear. Fictional equipment names and model codes remain in place.

## Gun alignment

Equipment descriptions, packed gun labels, muzzle calibre values and structured gun metadata now agree with the recording catalogue. The catalogue remains the source for recording availability; this model change does not invent recordings for unavailable families.

| Selected weapon family | Calibre and mechanism | Aircraft records |
| --- | --- | --- |
| M61 | 20 mm, six-barrel rotary | SF-25, SF-25K, CA-22, CA-24, EA-24, SA-15 |
| GAU-22/A | 25 mm, four-barrel rotary | CA-29, CA-29N, CA-29D |
| GAU-8/A | 30 mm, seven-barrel rotary | GA-10 |
| Mauser BK 27 | 27 mm, single-barrel revolver | CA-18, CA-18M, CA-17 |
| 30M791 | 30 mm, single-barrel revolver | CA-36, EA-CA-36, SF-61, SF-61M, XSF-61, SF-52, XSF-90 |
| GSh-30-1 family | 30 mm, single barrel | CA-43, CA-43M, CA-43R, CA-43M Voss, CA-47, SA-34, XSF-92 |
| GSh-6-23M | 23 mm, six-barrel rotary | IF-31 |
| GSh-23L | 23 mm, twin barrel | TR-9 |
| M230 | 30 mm, single-barrel chain gun | AH-64 |

These are selected weapon counterparts for fictional aircraft. The future and experimental aircraft do not establish an exact real platform match. TR-9's 23 mm twin and SF-52/XSF-90's 30 mm revolver families were explicitly selected during this correction. EA-24 retains its fictional armed installation, which is stated in its gun description.

The standalone GP-27 and ACG-30 use 20 mm six-barrel specifications, as does CIWS-20. MG-12 is 12.7 mm; TC-120 is a 120 mm smoothbore; ART-155 is a 155 mm rifled howitzer. AC-35 is a single 35 mm gas-operated autocannon, and SPA-35 has two 35 mm gas-operated autocannons. Generic ground vehicles without an established calibre remain unspecified and gain no new firing interface.

IF-31 required the one barrel-count geometry replacement. Six separately placed barrels share a new mesh with measured 23 mm open bores. They occupy the existing gun-door aperture and retain the original door, hinge axis, 108-degree opening and muzzle origin. Other gun changes update specifications and metadata without rebuilding their geometry.

Weapon pages now identify an available recording and link its source. Unavailable recordings have a clear message, a visual-only preview and a disabled audio slider. Part previews retain the equipment ID, so they resolve to the correct gun or electronic effect. An unrelated sealed aircraft part does not play that aircraft's gun recording.

Primary specification references: [USAF M61 fact sheet](https://www.nationalmuseum.af.mil/Visit/Museum-Exhibits/Fact-Sheets/Display/Article/579640/AFmuseum/m61a1-vulcan-cannon/), [USAF GAU-22/A testing](https://www.af.mil/News/Features/Article/610801/ground-testing-for-f-35-gun-conducted-at-edwards-afb/), [USAF GAU-8 test history](https://www.aftc.af.mil/News/On-This-Day-in-Test-History/Article-Display-Test-History/Article/2482833/february-26-1974-live-firing-tests-of-a-30mm-gau-8-cannon-mounted-in-a-10/), [Rheinmetall medium-calibre cannons](https://www.rheinmetall.com/en/products/weapons-and-ammunition/medium-calibre-cannons), [KNDS 30M791](https://knds.com/fr/communiques-de-presse/nexter-une-societe-de-knds-fabrique-le-300eme-canon-du-rafale), [Rostec aircraft-cannon history](https://www.rostec.ru/media/news/glavnyy-kalibr-aviatsii-prodolzhenie/), and [Northrop Grumman 30×113 mm chain guns](https://www.northropgrumman.com/what-we-do/advanced-weapons/armament-systems/bushmaster-chain-guns/30x113mm).

## SB-2 Nightveil fixed exhausts

The two existing engine controls represent the aircraft's two engine pairs. Each now has a fixed rectangular duct divided into two visibly open passages, giving four passages in total. The previous vectoring-flap nodes are detached from the active assemblies and their vectoring metadata is removed.

The fixed outlet planes are at model coordinates `x = ±4.45`, `y = 4.86`, `z = −17.20` metres. Dry-exhaust anchors sit 20 mm aft at `z = −17.22`. Rays through all four passages confirm open interior depth of approximately 1.85–2.19 m and unobstructed rearward exits. A nine-point grid over each exhaust footprint also clears the hull. The non-afterburning exhaust path produces heat with no flame at full power.

The runtime material map explicitly handles `exhaust_fixed_metal` and the IF-31's `gun_metal`, so those untextured metal meshes do not inherit the aircraft paint texture. Both receive shadows.

## AT-46 landing gear

The geometry and rig were present. The universal 2.4 m deployed offset on the lower clipping plane removed most of the large transport's main-wheel geometry. Only 6,736 of 48,464 vertices survived per main assembly; no main-wheel point below 1.034 m survived. The nose-wheel assembly also lost its lowest 0.262 m.

The packed model now supplies `cbOpen = 3.87` m for both main assemblies and `cbOpen = 2.74` m for the nose. The viewer uses that optional value, with the previous 2.4 m value retained for other aircraft. The offset fades using the existing retraction curve. Fully retracted clipping planes, pivots, doors and geometry remain unchanged.

The actual viewer rig and plane functions were exercised through a complete raise/lower cycle. All **120,640 deployed gear, hydraulic-link and brace vertices** now pass both clipping planes, with a minimum numerical clearance of 28.8 mm. All three assemblies and their links stow, and lowering restores their original transforms and full deployed visibility. CPU renders of the resulting clipped triangles confirm the visible wheels and the clean retracted pose.

## Preservation and verification

Thirty-five packed model files changed: 33 unique gun models, SB-2 and AT-46. Every original encoded binary buffer is preserved as an identical prefix. Geometry additions are appended; replaced assemblies change references rather than rewriting unrelated geometry. Exact original canopy nodes were compared and preserved in every changed file. Existing material entries are retained. No supplied field-support or landscape asset is changed by this correction.

Relevant tools:

- [align-gun-models.py](../tools/align-gun-models.py), [fix-nightveil-exhausts.py](../tools/fix-nightveil-exhausts.py), [fix-at46-gear-clipping.py](../tools/fix-at46-gear-clipping.py), and [packed_model.py](../tools/packed_model.py) reproduce the narrow packed-model edits.
- [gun-models-check.mjs](../tools/gun-models-check.mjs) checks all 38 catalogue/specification/model mappings, including all 30 aircraft and six measured IF-31 bores.
- [weapon-preview-check.mjs](../tools/weapon-preview-check.mjs) checks recording labels, unavailable states, part identity, electronic-effect routing and dialog cleanup with explicit DOM/canvas/audio fixtures.
- [viewer-gun-state-check.mjs](../tools/viewer-gun-state-check.mjs) exercises all 30 aircraft gun paths with real packed models and the actual viewer controller.
- [model-corrections-check.mjs](../tools/model-corrections-check.mjs) exercises the real AT-46 rig and clipping equations, checks SB-2 passage/exit clearance, and optionally exports the transformed, clipped triangles for CPU review.
- [model-check.mjs](../tools/model-check.mjs) passes for all 97 models: 13,650,077 triangles and no index, finite-coordinate or working-axis faults. Its 77 inherited triangles below the area threshold remain within the existing catalogue tolerance. SB-2's 11 such triangles were confirmed against the prior model; the new geometry adds none.
- [validate.mjs](../tools/validate.mjs) passes archive counts, canon guards and referenced-asset checks.

### Review limits

The numerical tests use actual Three.js-loaded geometry and the actual viewer rig/clipping functions. Blender CPU renders use those transformed and clipped triangles with review lighting and plain material colours. They verify geometry and visible placement, not the final production shaders, textures or lighting. Native Chromium/WebGL rendering could not run because the installed Chromium wrapper has no browser executable; no native-browser visual acceptance is claimed. Audio decoding and playback tests are documented separately, and these geometry checks make no listening-quality claim.
