# Overhaul change log

## 28 December 2026 — supplied workshop and landscape models

- Integrated the uploaded Jeep Wrangler into safe service parking, with supplied military containers and covered crate/barrel assemblies in paved storage yards and mechanic areas.
- Added the actual Tall Bush and three complete winter-tree variants, retaining source alpha masks and the shared automatic wind field.
- Added four supplied rock variants, grounded cliff/moss scans and brushwood piles, with reduced distant geometry, persistent collisions and runway/doorway clearance.
- Connected all new groups to the base explorer's collision, survey picking, ground-shadow, loading and disposal paths.
- Removed an unfinished reference to an unavailable maintenance-engine file and corrected grounding after scan decimation.
- Retained source attribution, conversion scripts, dimensions, image records and hashes for nine CC BY collections. Bus, truck and Marboré source models remain pending.
- See [UPLOADED_ASSETS_UPDATE.md](UPLOADED_ASSETS_UPDATE.md) for sources, placement and verification details.

## 28 December 2026 — base aircraft, inspection and grounded lighting

- Parked two full-size archive aircraft per operational base, using recorded operators and squadron rosters, with a clear central walking aisle.
- Added nearby E/click inspection, an accessible aircraft popup and links to each vehicle's record and full model viewer.
- Corrected displaced light points using the actual fixture geometry, tied halos/shafts to replacement building visibility and fixed nested point-light world positions.
- Expanded supplied woodland/meadow planting with trunk collisions, canopy clearance and bounded draw/shadow budgets.
- Implemented shuttle driving and optional service-vehicle placement. The visible bus, jeep, truck and new bush imports remain disabled pending the requested Sketchfab source ZIPs.
- See [BASE_ACTIVITIES_UPDATE.md](BASE_ACTIVITIES_UPDATE.md) for the exact roster, controls, source-file status and verification limits.

## 28 December 2026 — recorded aircraft audio and exhaust

- Rebuilt all 47 aircraft engine profiles from credited real recordings, with distinct source edits and no synthesized aircraft wail.
- Added 11 recorded cannon preview families, complete current catalogue mappings and explicit adaptation/source credits.
- Connected all 30 aircraft gun mounts by model metadata; AH-64 retains its chin-gun Turn action and adds a separate Fire preview with a mount-following muzzle effect.
- Corrected pending audio cancellation, scene-switch callbacks, hidden-tab behavior, cached asset revisions and audio-node cleanup.
- Kept cockpit access steps in place through canopy opening/closing and lighting changes.
- Added nozzle-aligned afterburner flames and depth-aware heat refraction through the existing HDR resolve; preserved dry-engine capability and reduced-motion behavior.
- Connected supplied trees, meadow accents, sticks and forest-floor textures to the viewer with batched loading, placement checks, GPU wind and deterministic cleanup.
- Verified the actual model nozzle metadata, shader compilation, foreground-safe refraction, asset placement and controller lifecycles. Hardware-browser visual performance and subjective listening remain device acceptance checks.
- Verified and corrected the supplied woodland/meadow licence metadata and file receipts; pinned gun-source checksums prevent accidental rebuilding from substituted recordings.
- See [AIRCRAFT_EFFECTS_UPDATE.md](AIRCRAFT_EFFECTS_UPDATE.md), [AUDIO_CREDITS.md](AUDIO_CREDITS.md) and [LIVING_BASES_UPDATE.md](LIVING_BASES_UPDATE.md).

## 28 December 2026 — living bases, walkthroughs and survey tools

- Added the searchable Bases catalogue, ten locations, twelve walking scenes, grounded first-person controls and touch movement.
- Enlarged security fencing to 3.85 m with an angled barbed-wire crown, a 32 m compound margin and a 60 m runway keep-out.
- Added dimensional grass blades, connected outer terrain, shared wind for grass/flags/windsocks/trees, weighted hanging props, profile-specific service structures and additional trees.
- Added a bounded HDR volumetric atmosphere compositor, dynamic shadowed scattering and daylight/dusk/night controls over the existing WebGL 2 backend.
- Added CAD-style orthographic views, edges, grids and surface measurements, plus an optional, clearly labelled illustrative 3D airflow worker.
- Checked real-layout walking and gate access, numerical airflow, camera/material/worker ownership, shader compilation, HDR/depth-shadow compatibility and rendering fallback.
- See [LIVING_BASES_UPDATE.md](LIVING_BASES_UPDATE.md) for controls, asset status, validation and the limits of CAD/CFD and available browser GPU review.

## 28 December 2026 — terrain, architecture and GPU rendering

- Added source-aligned terrain relief, GPU wind grass, licensed grass accents and boulders, and distinct service stations for each base profile.
- Added guarded curved-surface refinement across the vehicle catalogue while protecting intake boundaries, artwork, dimensions and working joints.
- Detailed retained building surfaces and integrated CC0 hangars with footprint checks, shared materials and three distance LODs.
- Added military security perimeter fencing to fielded base layouts, with chain-link panels, outward-angled post tops, barbed-wire strands and access gates; proposed sites remain excluded.
- Imported CC0 scanned asphalt, concrete, grass and rocky-ground materials with genuine 2K sources and smaller direct-download working variants.
- Added the Horizon frame/pass engine over the existing WebGL 2 backend: capped simulation, adaptive quality, cached shadows/reflections, visibility rejection and optional CPU/GPU render information.
- Reduced repeated picking work, unused texture-array layers and static-shadow memory; fixed graphics resource, stale loading and callback ownership issues.
- Verified all 97 vehicle models, 15 base layouts and the renderer/resource regressions. GPU frame rates remain device measurements because the review browser disables WebGL.
- See [TERRAIN_GPU_UPDATE.md](TERRAIN_GPU_UPDATE.md) for the asset licences, measured costs, validation scope and remaining visual review limits.

## 28 December 2026 — 2K model surfaces and radar opening

- Standardised the viewer's model working textures to 2048 × 2048, including liveries, while preserving original texture files, UVs and markings.
- Added physical service fasteners to suitable existing frames and access panels, with surface/clearance probes, parent-following transforms, distance budgets and safe X-ray/picking behaviour.
- Refined the PBR shader with finish-dependent clearcoat, panel-aware coating normals, stable articulated/instanced microfinish and subpixel detail filtering.
- Replaced the opening with a responsive atlas radar, phosphor acquisition sweep, replay tracks and compact archive status; retained fast completion, skip and reduced-motion support.
- Added texture lifecycle and material regressions and verified shader compilation. See [MODEL_SURFACE_RADAR_UPDATE.md](MODEL_SURFACE_RADAR_UPDATE.md) for scope, validation and GPU-review limits.

## 28 December 2026 — rendering, atmosphere and accessible music

- Replaced ordinary page-door transitions with short cancellable instrument scans; refined the dedicated hangar reveal and reduced-motion behaviour.
- Added a labelled Music control, compact accessible transport/seek/volume controls and a native hangar player dialog using the same persistent audio element.
- Added physical paint and canopy finishes, consistent object-space surface detail, adaptive reflections/shadows, displaced water, and conservative CA-29/CA-43 body-normal seam repairs.
- Added cloud movement and shade, low fog, sunlight scattering, apron lamp shafts, subtle structure weathering, cockpit stairs, tow tractors, power carts and chocks.
- Added four original environment ambience beds, scene crossfades, engine ducking and independent saved volume.
- Added automatic quality degradation/recovery plus manual High, Balanced and Performance presets, and independent Weather/Ground equipment controls.
- Fixed stale location loading, cockpit material restoration, deferred focus races and graphics-recovery lifecycle issues.
- See [IMMERSION_UPDATE.md](IMMERSION_UPDATE.md) for implementation, validation and the available review environment's visual/audio limitations.

## 28 December 2026 — world histories, service dossiers and usability

- Added nine national histories with 63 chapters, ten chronology entries, eight aviation essays and five conflict studies. The collection has chapter navigation, searchable content, direct links, pins, aircraft references and links back to each nation and the atlas.
- Expanded all 237 personnel files with individual career records, qualifications, assessments, current appointments, tasking, equipment responsibilities and professional contacts. Added dossier section navigation and a desktop print layout.
- Refined the airfield-themed presentation with national-history cards, readable article layouts, clearer dossier hierarchy, responsive navigation and visible touch actions.
- Repaired callsign sorting, personnel pagination restoration, direct glossary-result navigation and a deferred navigation race. Invalid inherited-property routes now show the missing-record page.
- Improved menu and modal focus, search announcements, comparison-tray space, loading cancellation and the separation between display resets and saved activity.
- Verified that the existing compact music player retains playback while collapsing and navigating, and restores the saved track position after a fresh load.
- See [UX_LORE_UPDATE.md](UX_LORE_UPDATE.md) for content scope, validation results and the limits of the available WebGL review environment.

Baseline: commit 21587ce of Sen-ux/Horizon-of-Aces (six files).

## Problems found in the original

- Slugs dropped accented letters ("Céleste" became "c-leste"), so image paths and links would break. Ids are now stable and the old forms still redirect.
- Clicking a map layer or zoom button rebuilt the whole page and lost focus and position.
- The map was a flat 1000 by 410 drawing with polygon shards, no terrain, no pan and no touch support.
- Relations between countries were coloured but could not be read, and proposed labels were not separated from canon.
- No page for a single nation, company or vehicle; everything opened the same small dialog, with no address to share.
- 12 proposed variants, squadrons, callsign origins, relation rationales and several glossary terms from the handoff were missing.
- No artwork, flags or 3D were installed.

## What changed

- **Look.** Rebuilt around the supplied art: storm steel, wet tarmac, an amber taxi line, and the slash-and-rule title plates painted on the vehicle images. The Lattice page is deliberately bright.
- **Opening.** The overview uses the matched Fort Halden pair: a quiet afternoon turns into mobilisation. Visitors can switch between them.
- **Motion.** Radar start-up drawn from the real coastline (skippable, once per session), hangar-door page changes, a split-flap status board, inspection-light sweeps, folder and stamp on dossiers. A Calm setting, and the system reduced-motion setting, turn all of it off.
- **Atlas.** Satellite-style world at 8192 by 4096 with eroded terrain, simulated climate, rivers and bathymetry, plus vector borders with truly shared edges. Layers, search, relations with established and proposed labels, keyboard and touch.
- **3D hangar.** Vehicles and 24 armaments, original geometry built from the supplied images, with working canopies, control surfaces, gear, engines, turrets, lifts and radars. Vehicles stand on their own bases. Four Borealis liveries.
- **Dossiers.** All 237 people, with placeholder portraits by trade and personal colours, flight mates and aircraft links.
- **Armaments.** 101 records with artwork, operators, families, comparison and full-screen zoom.
- **Music deck.** Ready and empty. Plays songs from a visitor's device for testing.
- **Everyday tools.** Search (press /), pinned files, recent files, shareable addresses, list and photo views, remembered filters, previous and next, shortcuts, text size, contrast.

## Second round

- **Ground vehicles.** All 17 are now modelled in 3D. Turrets, guns, hatches, ramps, doors, sights and radars move. Tracks and wheels run on the spot, lifted on blocks, for a few seconds and then stop. Launchers are sealed exhibits with a label only.
- **Aircraft.** CA-43, CA-29, SF-25, SF-61, AEW-12 and ACF-01 rebuilt with fuller bodies, thicker wings and closer proportions to the artwork. The Crown-class carrier has a deeper hull, sponsons and a larger island.
- **True scale.** A 1.75 m figure stands beside the vehicle. A card shows a measured outline with length, width and height. Sizes are proposals. See `CANON_NOTES.md`.
- **Engines.** Each exhaust now starts on its own nozzle at the nozzle's true width. Start one engine or all of them, and set the power from idle to afterburner.
- **Engine sound.** 47 aircraft each have their own sound, in the hangar and on their record page. Ground vehicles share five. Nothing plays until it is asked for, and leaving the page stops it. Music drops while an engine runs.
- **Closer look.** Double-click any point on a model to move in on it.

## Third round

- **Bases are modelled.** All ten bases, plus the mobilised Fort Halden and the dusk Crow's Rest, are now 3D places instead of stretched pictures: hangars, headquarters, towers, masts, lamps, trees, fences, painted aprons and drains, laid out after the supplied artwork. You can look all the way round.
- **The world stays put.** Dragging moves the camera, not the vehicle. The 1.75 m figure stands still in one place. Only the Turntable button turns the vehicle, and the figure waits outside its sweep.
- **Light.** Sky light, shade and light bounced between walls and ground were ray traced in advance for each base. Lamps, windows and the vehicle's own light come from the same scene. Puddles are true mirror reflections of the hangars, lamps and vehicle.
- **Skies.** Clouds are real volumes, built puff by puff and lit from each base's own sun, over full 360 degree landscapes. The ship and airborne scenes have new skies too.
- **Aircraft proportions.** CA-43 has a fuller belly between the nose gear and the intakes. CA-29, SF-25 and SF-61 were redrawn slimmer from published three-view proportions: length, span and height are now within about one percent of the reference pack, except SF-61, which has no published size.
- **Engine sound.** Rebuilt to be smoother: no crackle or harsh top end, longer cross-fades between power settings and a lower starting volume.

## Fourth round

- **Every record now has a 3D model.** Added: 26 fighters, attack aircraft, trainers, helicopters and drones; seven bombers, tankers, transports and radar aircraft; eight ships and a submarine; and the four remaining special platforms. Four variants (SF-25K, SF-61M, XSF-61, CA-29D) share their sister aircraft's shape with their own paint. CA-29N, CA-18M and EA-CA-36 have their own airframes.
- **Working parts** on all of them: canopies, control surfaces, landing gear, propellers and rotors, engines with exhausts in the right place, ship turrets, radars and lifts.
- **New settings.** ODS-01 orbits above the archive's own world map. MSA-03 stands on a highland firing range and SDS-01 on a mountain site built at one tenth scale. Both places are proposals.
- **Sea.** Waves are built from natural wave trains with sun glitter and a clear horizon. Each ship has a wake that fits its hull.
- **Smaller downloads.** Model files are compressed to about a third of their earlier size (standard GLB inside gzip).
- **Armaments page.** The "3D models only" filter is gone because every record has one.

## Fifth round

- **Every model checked for gaps.** A test looks at each vehicle from 26 directions for surfaces that can be seen through, and checks that every part touches its neighbour. Loose pieces were moved into contact, gear doors now hang from the hull, legs reach their mounts, open pipe ends are closed, canopies meet their windscreens, and control surfaces have rounded noses that reach into the wing.
- **CA-43 belly** is fuller along its whole length, in all four paint schemes.
- **Flat engines, built into the hull**, on the five aircraft whose artwork shows none: XUCA-99, UCA-47, UCA-58, SB-2 and XSB-07. On XUCA-99 and UCA-47 they sit in a recess between two tail points, with nothing past the trailing edge. Hull skin wraps the sides and a toothed skirt covers the hinge. The flaps move. SB-2 has flat outlets over the wing. The other jets keep round nozzles, now with closed petals, a lined throat and a turbine face. The number and type of engines are proposals wherever the artwork does not show them.
- **Airframes refined.** XUCA-99, UCA-47 and SB-2 have smoother bodies that blend into the wing. UCA-58 is redrawn to follow its artwork. The stealth fighters' intakes now open under the edge of the nose, as in the artwork.
- **X-ray.** A button in the hangar turns the skin to glass and shows a proposed layout inside: structure, intake ducts, engines, tanks, crew stations, equipment and drive. Each layer can be shown alone. Weapons stay sealed and have no internals. All 77 vehicles have one.
- **Surfaces.** Grime runs back from seams in the direction of flow, or down the sides of ships and armour. Panels are touched up, sun fades the tops, and nozzle metal shows heat colours. A close-up layer adds grain and hairline scratches when you zoom in.
- **Hangar doors.** Opening a vehicle now rolls back four steel doors drawn from a full 3D scene. The daylight on the floor and walls was ray traced at five door widths. A click or a key skips it. Page changes use the same doors. Calm motion only fades.

## Sixth round

- **Every vehicle was compared with its own picture.** The camera of each artwork was worked out from points on the vehicle, the model was laid over the picture from that same camera, and the shape was corrected until the outlines met. All 77 vehicles went through this. The 24 armaments were compared side by side and already matched. Where a picture shows one side only, the side you can see was mirrored.
- **Redrawn from nothing:** most fighters (SF-61, SF-61M, CA-22, GA-10 and the rest of that group), all bombers, tankers and drones, both helicopters, AEW-12, ACF-01, ACF-02, MSA-03, SDS-01, ODS-01, all nine surface ships and the submarine. SF-61M now has its own airframe. MCV-7 and UGV-8 are new too. The other 15 ground vehicles had turrets, guns, noses and heights corrected.
- **Length.** Artwork perspective shortens what points at you. Lengths therefore come from the reference pack, not the picture. Every aircraft with a published size matches it, except the helicopters, whose length depends on where the rotor stops. The hangar camera now uses a longer lens, so nothing looks short or squashed.
- **Cockpits and canopies.** Frames, seals, mirrors, hinges and jacks on the canopy. Seats, sticks, throttles, pedals and lit screens inside. Canopies are cut from the hull line, so they close flush. Frames are painted like the hull, and the glass reflects the sky.
- **Landing gear.** Each leg folds the way its brace pulls, with working jacks. The doors are cut from the hull skin and close flush. The wells have pipes and structure.
- **Small parts.** Navigation, formation and landing lights, fuel points and probes, weapon bays and racks, guns, sensors, aerials, stencils and panels, placed on the skin itself. Weapon stores are sealed exhibits as before.
- **Ships.** Bridges with separate window panes and wipers, masts with yards and aerials, guard rails, doors, ladders, rafts, boats, anchors, lifts, catwalks, deck markings, propellers and rudders. The tanker has its replenishment rigs, hoses and pipework.
- **Heavy aircraft on the ground.** TA-17, AT-46, SB-52 and AEW-8 now stand on their wheels on a new wide apron, a proposed setting.
- **Engine sound.** Each of the 47 aircraft has its own duct tone, note and beat. A measurement compares every pair by tone, notes and rhythm. The closest pair is now three times as far apart as before.
- **X-ray** layouts were redrawn for the new shapes.
- **Opening view.** In the hangar, every vehicle first appears from the same side and height as in its artwork, and fills the picture. The 1.75 m figure stands beside it, never in front of it.
- **Paint and metal** were compared with the artwork. Jet pipes are worn grey steel instead of near black, ships and ground vehicles are cooler and greyer, and the submarine and the Blackstar are darker.
- **Clouds** behind the airborne scenes keep their relief when the sun is behind the viewer.
- **Smaller downloads.** The 3D shapes are packed about three times tighter than before, with nothing lost. `node tools/unpack-model.mjs <id>` turns any of them back into a standard GLB file.

## Seventh round

- **Engines are seated.** The rear hull now grows round each jet pipe as a smooth housing with a fixed lip, and a shaped plate closes the hull between the pipes. The flat brown plates are gone. Every bit of hull that passed through a pipe was cut away.
- **Nacelles** close in on the pipe instead of stopping square beside it. The flying wings have a sloping shelf under their flat nozzles, and their ducts are open all the way in.
- **Air intakes are clear.** On 28 aircraft the hull skin, a leg, an axle or a panel used to pass through the air duct. The hull now ends in a clean edge at the mouth and along the duct wall, so you can see in to the fan. CA-18 and CA-22 have their nose wheel behind the intake lip, UCA-47 has new intake housings that blend into the wing, and the engine mounts of GA-10 no longer reach into the fans.
- **Wing, tail, fin and canard roots.** The gap between each root and the hull was measured on every aircraft. Each root is now carried into the hull by a shaped fairing, so nothing stands off the skin. No part of the landing gear shows above the wing.
- **Nose guns.** 28 aircraft records now have a gun in the nose, behind a flush door on its side. CA-29 and its variants have a low housing above the intake, with the door at its front. Calibres run from 27 to 35 mm. GA-10 alone has 40 mm, on a seven-barrel gun that stays outside. There are rotary, revolver, single-barrel and twin-barrel types. In the hangar, **Fire** opens the door, runs the gun for a moment and closes the door. The glow is steady and never strobes. With reduced motion the button only opens and closes the door.
- **Guns fire clear of the aircraft.** The first version of the compartments had the barrel facing its own front wall. Each barrel now lies just under the door, with an open channel ahead of it that runs out through the skin where the nose narrows. The opening is square to the line of fire and the bore points two degrees away from the nose. The door swings above the shot. Probes and lights that stood on a gun door were left off on that side or moved below it. The CA-29 housing is taller at the front, so the whole barrel set fits inside.
- **Way back to the list.** Every armament record has a bar that stays on screen with **Back to armaments**, the previous record and the next one. The list opens where you left it, with the record you were reading outlined. The 3D hangar has the same buttons. On a keyboard, B goes back and the left and right arrows step through the records.
- **Vectoring nozzles.** CA-43, CA-47, SF-25, SF-61, SF-61M, XSF-90 and XSF-92 (and the variants that share their models) have round nozzles that tilt up and down on a ball joint. The flame follows. The flat nozzles already moved; their flames now follow too.
- **Cockpit view.** 31 aircraft have a **Cockpit** button. It puts you in the pilot's seat with the instruments, sight glass and mirrors in front of you. Drag or use the arrow keys to look round, scroll to narrow the view, press C or Escape to leave. The canopy glass shines less from inside, so the view stays clear, and the engine sounds muffled.
- **Shapes** moved closer to the pictures: canopies of CA-24, CA-29, CA-47 and XSF-90, noses of CA-29 and XSF-90, intake of CA-22, fins of SF-25, windows of SB-2, and jet pipe lengths on CA-17, CA-18, TR-9, SF-52, SB-16 and others. Intake ducts are dark, as in the pictures.
- **Camera on the base.** Crates, carts and trucks on the apron no longer block the view: the camera moves in front of them.
- **Engine sound no longer stutters.** Two causes were found. The loops had a loudness ripple of up to a third between about 1 and 30 times a second; it has been taken out of every octave band. The player also sent the browser a stream of tiny changes on every frame; it now sends a few, each one gliding, and uses a deeper sound buffer so the 3D view cannot starve it.
- **Every engine has a new voice.** All 47 aircraft have their own sound file, told apart by tone and notes rather than by pulsing. All of it is still built from the credited recordings. No game or game-mod sounds are used.

## Eighth round: correction pack and longer wings

- **Longer main wings.** On every fixed-wing aircraft the part of each main wing outside the body is about 12 percent longer. The whole aircraft becomes 7 to 12 percent wider, most on the slim-bodied ones. Flaps, ailerons, slats, tip lights, rails, stores and engine pods moved with the wing. Tails, foreplanes, bodies and landing gear did not change.
- **Hatches and doors.** Turret hatches and the rear doors of IFV-42 and SAM-6 used to swing into the vehicle. They now open outwards. The refuelling boom of AT-46 used to rise into the tail. It now lowers behind the aircraft.
- **Repairs on the models.** Reversed lettering on the far side of aircraft, baked black patches on TA-17, black plates and an open slot on CA-29, light plates on CA-17, ship hulls that were open underneath, and a broken nose ring on UGB-12. The fuelling point is now a flush door you can open.
- **Clean geometry.** Triangles without any area (about 246,000) and doubled triangles were removed from every model.
- **Hangar controls.** Hidden parts and parts behind something can no longer be clicked. One click works a part, a double click only moves the view to it, and two fingers never work anything. Labels fade when their part is out of sight. Reset puts back the view, the parts, the light and the sound.
- **Sealed parts** open a card with the name, the reason it is sealed and a clearly labelled effect preview.
- **When something fails.** If a model, a picture or 3D itself cannot load, you get the artwork with a Try again and a Back button.
- **Quick switching.** Stepping fast through records or liveries cancels the old load, so an old skin can no longer land on a new model. Old textures are released. The shadow pass used to keep the last vehicle's picture in memory; it no longer does, so memory stays level however many records you open.
- **Sound.** Each of the 17 ground vehicles has its own engine sound from its own pair of licensed recordings. The guns have their own designed sound, timed with the flame, instead of the door sound. Engines, guns and effects, music and interface have separate volumes, and one switch in the header (or S) mutes everything.
- **Ground engines** have their own Start and Stop button with the state shown, separate from the tracks.
- **Lists.** Filter armaments by operator and by established or proposed, sort them, and clear one filter or all. Copy link still works when the browser blocks the clipboard. Addresses with bad characters lead to the "not on file" page.
- **Speed.** The hangar lowers its own detail in steps on a slow device and raises it again. There is a setting for it. Shadows are redrawn only when something moves. The sound displays no longer resize themselves on every frame.
- `docs/QA_REPORT.md` has the full list of repairs, test results and open points.

## Ninth round: view from above, the Wraith family and shared paint

- **No more stretching when you look down.** The camera used to be squeezed under a hangar roof, and the lens widened from 24 to 58 degrees to make up for it. The lens and the distance now stay the same at every angle. The roof is left out while you are above it, and so is anything solid that stands between you and the vehicle. The Top button now looks straight down.
- **CA-29D has its own airframe.** It used to borrow the CA-29's. It was measured from its artwork: low pointed nose, box intakes in a bright frame, faceted shoulders, a rounded engine cover, wide-chord wings, dark splinter paint and teal marks. The cockpit window follows the picture too: a low front edge, a thick front hoop, upright sides and a back edge that leans.
- **CA-29 and CA-29N** were rebuilt on the same measured body, each with its own nose, cockpit position, intake, wing and markings.
- **Shared paint redrawn from the artwork:** CA-43M, CA-43R, the Voss aircraft, XSF-61 and SF-25K. They are painted on a fixed layout, so they can no longer slip.
- **Two faults from the eighth round fixed.** The paint of XSF-61 had slipped against its model and showed black edges. The pale wing borders of SF-25 had not grown with the longer wings.
- **Shiosaki** lit its aircraft more than twice as strongly as the other bases, which bleached dark paint. It now matches them.
- The CA-43 variants open from the side their pictures show. The Voss aircraft opens at Crow's Rest in daylight, so its violet can be seen.

## Tenth round: artwork wings, swing wings, canopies and wailing engines

- **The sight is clear.** The strut that lifts the canopy of CA-29D stood in front of the gun sight. CA-29, CA-29D and CA-29N now have two slim struts low on the sides instead.
- **Canopies open in five ways.** Up from the back (CA-18, CA-22, CA-24, CA-43, EA-24, IF-31, SA-15, SA-34, SB-16, SF-25, XSB-07 and their variants), up from the front (the CA-29 family), sliding back on a rail (CA-47, GA-10, SF-52, SF-61, SF-61M, XSF-61, XSF-90), over to one side (CA-17 and CA-18M to the left, CA-36, EA-CA-36 and TR-9 to the right) and in two halves (XSF-92). Every one lifts off its seal first and moves at a believable speed.
- **No canopy cuts into its aircraft.** The back edge of the old rear-hinged canopies used to dip into the body as they opened. The hinge now sits at the very back edge.
- **Every aircraft has the wing shape of its artwork again.** The 12 percent added to all of them in the eighth round is gone. Wing shapes were laid over the artwork to check them. On EA-CA-36 the wing tips now hang lower, because its picture shows that.
- **Longer wings only where they looked short.** CA-17, CA-18, CA-22, CA-29, CA-29D, CA-36, CA-43, EA-CA-36, SA-34, SF-52 and XSB-07 had a wingspan of about 55 to 70 percent of their length. Theirs are now about 75 to 85 percent. All others keep the length in the artwork.
- **Swing wings on the older jets.** CA-24, EA-24, IF-31, SA-15 and SB-16 stand with the wing of their artwork. A Wings button sweeps it back (on IF-31, whose picture shows it swept, forward) about a pivot in a short fixed root. Tip rails, pylons and stores turn the other way, so they keep pointing into the wind. Flaps and wings wait for each other: the wings sweep back only with the flaps in.
- **Engines wail.** Every engine file has a third part, a voice of its own that is far off at idle and climbs into a wail as the engine runs up. There are seven kinds. Under the roar lies a slow rise that never arrives.
- **Guns howl.** Every gun has a falling charge in each round, a ring in the barrel and a howl that slides away when it stops. The sound is worked out ahead of time, so firing does not make the picture hesitate.
- The view buttons no longer show Three-quarter and Cockpit as pressed at the same time.

## Checked

- Chrome at 1920x1080, 1440x900, 1366x768, 1280x800, 768 and 390 pixels wide: no sideways scrolling and no overlapping text found in the final captures.
- Every record, nation, company and personnel file opens. All 101 records open in 3D, and every working part was run once. No missing files and no script errors.
- Clicking a part on a model works it; dragging does not. Every part can also be worked from the list with a keyboard.
- Old addresses, Back, Escape, focus return and scroll position.
- Reduced motion: no animation runs, and saving another preference does not turn it back on.
- Music deck with test sounds: no autoplay, page cues, missing file message, songs from a device.
- Engine sound: nothing loads or plays before a click, and it stops on shut down, on leaving the page and on closing the hangar. Tested from a folder named like the repository too.
- Exhaust position and width against the nozzles on the four fighters, the AEW-12 and the ACF-01.
- `tools/validate.mjs`: all checks pass.
- Run again in round seven: all 101 records in 3D with their working parts, engine sounds, music deck, old addresses, the main pages, and the hangar with its cockpit view at phone width. The other page widths were last checked in round six; the page layout has not changed since.
- Every gun: a straight line and a ring of lines 8 cm wide followed forward from the muzzle through the finished model, with the door open. Nothing on the aircraft stands in the way.
- Round seven, by picture: every air intake looked into from the front, the tails and gun doors of about twenty aircraft, and the cockpit view on eight.

## Not checked

- How the engine sounds come across to a listener. They were checked by measurement only: level, tone, clean loops and difference from each other.
- The live GitHub Pages site. This has only run on a local server, from a folder named like yours.
- Physical phones, Safari on a real Apple device (its engine was tested), Firefox, or a graphics card. The 3D was tested with software rendering, so real speed on your devices is unknown.
