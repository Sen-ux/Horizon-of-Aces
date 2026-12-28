# Base activities, planting and fixture repairs

28 December 2026. This update builds on the published Realtime Grass and automatic wind release.

This describes the earlier base-activities release. The subsequent
[supplied-assets update](UPLOADED_ASSETS_UPDATE.md) enables the uploaded Jeep and
Tall Bush, adds workshop storage and natural clutter, and replaces the extra
Severograd trees with complete supplied winter variants. Its source-status
section supersedes the pending Jeep/bush entries below. Bus and truck sources
remain pending.

## Available in the base explorer

Two original website aircraft are parked at full scale in each operational base scene. Selection follows the base's recorded squadrons in `data/world.js` and checks the equipment's existing operator list. Existing records and their established/proposed status are preserved.

| Base | Aircraft / squadron |
| --- | --- |
| Fort Halden, both variants | CA-29 Wraith / Strix; CA-22 Harrierhawk / Lancer |
| Vardensk | CA-43 Borealis / Sable; CA-47 Revenant / Crown |
| Falkenheim | CA-18 Valiant / Adler; SF-25 Peregrine / Eisen |
| Severograd | CA-43 Borealis / Taiga; IF-31 Stratos / Buran |
| Montclair | CA-36 Mistral / Lynx; CA-18 Valiant / Mirage |
| Vultureni | CA-47 Revenant / Lynxhound; SA-34 Ballista / Harrow |
| Brunnthal | CA-17 Shrike / Ibex; CA-18 Valiant / Kestrel |
| Shiosaki | CA-24 Osprey / Tern; CA-29N Wraith / Raijin |
| Ravenswick | CA-18 Valiant / Griffin; SF-61 Tempest / Harrier |
| Crow's Rest, both variants | CA-43 Borealis / Reaper; CA-22 Harrierhawk / Nomad |

Approach an aircraft and press **E**, select it in the scene, or use **Parked aircraft**. The inspection dialog shows designation, role, operator, base, squadron, manufacturer when recorded, status and the existing description. Links lead to its archive record and full interactive model. Opening a dialog releases mouse capture and stops movement. Close returns focus without silently recapturing the mouse.

Placements check the real floor, walls, overhead structures and existing clutter. Aircraft retain their deployed landing gear and physical size. A 6.5 m central aisle and the initial walking approach remain clear. Two models load sequentially; distant models and shadows are reduced with render quality. Collision bounds remain stable when a model is visually culled. Loading failure is isolated to the affected aircraft, and late loads cannot attach to a disposed tour.

The ground-shadow bake includes the registered scene vehicles and supplied vegetation, so the custom pavement/terrain shaders can receive their shadows. It uses the existing combined depth field rather than a separate dark overlay. Scene ownership and source materials are restored after each bake. Updates are coalesced by quality (120–400 ms for moving activity changes); vegetation layout/LOD changes and camera relocation refresh the cached field without forcing a full bake for every wind tick.

## Floating lights

The packed light metadata did not always match the modelled fixtures. Fort Halden's hangar points were approximately 16 m away in Z; Falkenheim and Vultureni also contained displaced points. Glows now use connected emissive fixture geometry and retain a specific source mesh/instance owner. Metadata without a distinct physical fixture is omitted.

| Scene | Corrected points (>0.1 m) | Maximum old offset | Unmatched points omitted |
| --- | ---: | ---: | ---: |
| Fort Halden, either variant | 16 | 16.0004 m | 0 |
| Falkenheim | 24 | 18.0005 m | 0 |
| Vultureni | 246 | 27.0004 m | 0 |
| Montclair | 28 | 17.0001 m | 6 |

When a detailed hangar replaces an original source instance, that original's halos and light shafts are suppressed with it. They return only when the original geometry returns at a distant LOD. The replacement's supplied lamp bodies and suspension cables remain paired. The volumetric pass also reads nested point lights in world coordinates and ignores lights under hidden parents or with zero power.

## Planting and wind

The additional planting layer increases from 96 to 192 tree placements per operational scene, on top of the original base vegetation. These placements have trunk collisions and canopy clearance, including wind movement. Planting avoids runway corridors, paved routes, structures, entrances and the shuttle forecourt. The existing supplied Sketchfab woodland and meadow models remain the visual sources; source credits are in [LIVING_BASES_UPDATE.md](LIVING_BASES_UPDATE.md#supplied-landscape-assets). Meadow flowers, forest-floor patches and sticks are more frequent where the terrain allows them; Fort Halden supports 120 flower clusters, 20 forest-floor patches and 59 stick placements. Quality tiers still limit distant draws and shadows.

Severograd uses the actual supplied bark and branch meshes as leafless winter trees, while keeping the original base conifers. Its added layer has no green leaf cards, flowers or exposed forest-floor patches. The winter adaptation retains source geometry and textures and does not manufacture a replacement tree shape.

The Realtime Grass model, its supplied textures and automatic spatial wind are preserved. Flags, grass, trees and hanging props continue to sample the shared wind field. No wind speed or direction setting was added. The optional airflow display remains a clearly labelled coarse illustration.

## Shuttle and service models: source files pending

The driving controller, interaction UI and service-parking layer are implemented and tested, but **a visible/drivable shuttle, new jeeps, new trucks and the separate bush pack are not enabled in this release**. Their actual Sketchfab source archives have not been supplied. `js/base-service-assets.js` deliberately has empty entries: it makes no missing requests and creates no substitute vehicle meshes.

These were checked as downloadable CC BY 4.0 candidates on the official Sketchfab metadata. The download endpoint requires a signed-in user. Import the user-downloaded ZIPs, verify their geometry/materials, retain their attribution, then set local model URLs in the service manifest.

| Purpose | Source candidate | Creator |
| --- | --- | --- |
| Shuttle | [Etalon a079](https://sketchfab.com/3d-models/etalon-a079-42089a0a58d545f9b99de4f2d124f99b) | Randonavt |
| Utility jeep | [Low poly Humvee](https://sketchfab.com/3d-models/low-poly-humvee-1183335985d34497a5b4be723758c0ba) | SIpriv |
| Cargo transport | [Low-poly Military Truck 2k](https://sketchfab.com/3d-models/low-poly-military-truck-2k-by-jungle-jim-87141126703d42a69a9e73f2673fdb1a) | Jungle Jim |
| Bushes | [Bush models pack (gameready, LODs)](https://sketchfab.com/3d-models/bush-models-pack-gameready-lods-f2d9ffd3e6a94cf0b9464ccd66a4c2f8) | LOLIPOP |

The optional bus uses grounded bicycle steering, bounded physics substeps, full-body obstacle/fence checks, braking, reverse, a roughly 40 km/h cap, a chase camera and verified disembarkation space. Controls are W/S or arrows for forward/reverse, A/D for steering, Space for braking, E at the door to board or exit after stopping, and touch controls. Blur, hidden tabs and dialogs stop input. Walking and driving share the same collision data; grass streaming and dynamic shadow updates follow the driving camera. The controller is ready for a real model through `loadAssets({url,length,frontAxis,doorSide,wheelNodes})` or `useAsset(root, config)`.

Service clutter accepts only supplied model geometry. Placements are limited by clear, supported parking rather than by a mandatory prop count. A source model is shared across static instances and disposed once. No combat designation or fictional equipment adoption is invented for generic support vehicles.

## Verification and limits

The focused checks cover actual archive GLB parsing and placements across all 12 operational layouts; lamp anchors across all 15 packed layouts; hangar replacement loading/LOD/disposal; nested point-light transforms; wind/planting clearance; walking/driving collisions; modal/keyboard/touch behavior; and the actual viewer's base-to-CAD-to-vehicle lifecycle.

Aircraft geometry checks use the shipped model files. Source texture files are checked, while image decoding is stubbed in Node/DOM tests. Bus and clutter controller tests use explicitly labelled geometry fixtures because their real sources are pending. These checks do not establish browser image quality, source bus orientation/wheel setup, or a measured user-device frame rate.

Principal checks: `base-vehicles-check.mjs`, `base-shuttle-check.mjs`, `base-clutter-check.mjs`, `base-activities-check.mjs`, `base-explorer-check.mjs`, `viewer-lifecycle-check.mjs`, `lamp-fixtures-check.mjs`, `base-shadows-check.mjs`, `horizon-volume-check.mjs`, `living-airfield-check.mjs` and `landscape-assets-check.mjs`. DOM checks use jsdom; the viewer lifecycle check also needs Node's `--experimental-vm-modules` flag.
