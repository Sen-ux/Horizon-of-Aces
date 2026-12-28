# Test and repair report, 26 December 2026

**Historical report.** The later world-lore, dossier and usability review is documented in [UX_LORE_UPDATE.md](UX_LORE_UPDATE.md). The publication and release statements below refer to this earlier correction-pack review.

This answers the master correction pack. It was checked against exactly the version the pack audited, which is kept as a backup. Nothing was published and the repository was not touched.

**Release gate: not fully met.** Everything that can be tested on this computer passes. The lines marked **Not tested** need your devices, your ears or your GitHub page. The lines marked **Open** need something only you can supply.

## 1. The twelve code findings

| Finding | What was done | Result |
| --- | --- | --- |
| QA-01 Guns used the door sound | Each gun has its own designed burst, built from the record's own type and calibre text and timed with the flame. Effects have their own sounds and their own volume. | Pass |
| QA-02 17 ground vehicles shared five engine files | 17 separate files, each from its own pair of licensed recordings. The pack's 17 mixes were measured and not used, because they stayed very close to each other. | Pass |
| QA-03 Hidden parts could be clicked | Every parent of a part is checked, and parts cut away or covered are ignored. | Pass |
| QA-04 A failed start left a dead page | The artwork, Try again and Back are shown. Also covers a browser without 3D, a failed download and a lost graphics card. | Pass |
| QA-05 Sealed parts showed only a short message | A labelled card with the name, the reason and a cosmetic preview. Escape closes it. | Pass |
| QA-06 Double click and two fingers worked parts | One click works a part. A double click only looks closer. Two fingers never work anything. | Pass by simulated touch, not on a real phone |
| QA-07 An old skin could land on a new model | Every load is tied to the record and skin that asked for it. Old downloads are cancelled and old textures released. | Pass |
| QA-08 Reset and close left things running | Reset puts back view, parts, light and sound. Close stops all sound and releases the base after 45 seconds. | Pass |
| QA-09 Broken addresses caused an error | They lead to the "Not on file" page. | Pass |
| QA-10 Music could stay turned down | It comes back after a normal stop and after a failed engine sound, at the visitor's own level. | Pass |
| QA-11 The sound display resized on every frame | It resizes only when its size changes. The music display too. | Pass |
| QA-12 Labels showed for parts out of view | Labels hide outside the view and fade behind the vehicle. | Pass |

## 2. Repairs on the models

All 101 records were opened in the running site and photographed before and after: the opening view, six studio views beside the artwork, and every working part half way and fully moved.

| Fault found | Records | Repair |
| --- | --- | --- |
| Turret hatches swung into the vehicle | all tanks and turreted vehicles | Hinge direction corrected |
| Rear doors swung into the vehicle | IFV-42, SAM-6 | Hinge direction corrected |
| Refuelling boom rose into the tail | AT-46 | Now lowers |
| Reversed lettering on one side | crewed and uncrewed aircraft | That side now has its own paint |
| Black patches on the body when the wheels are up | TA-17 | Paint made again with the wheels moved away |
| Open slot and black plates behind the cockpit | CA-29, CA-29D, CA-29N | A fuelling door that opens, and a real vent. A second vent that ran into the gun housing was removed |
| Pale plates on the wing roots | CA-17 | Removed |
| Hull open underneath | the nine surface ship classes | Closed |
| Broken nose ring | UGB-12, and seated better on the GBU family | Made again |
| Triangles without area | 86 of 96 models | 246,365 before, 77 left in 13.4 million |
| Main wings a little short for the body (your request) | 45 fixed-wing records | Lengthened by 12 percent, then replaced in round ten: artwork wings, longer only on the 11 aircraft that looked short |

Looked at and left alone, because the supplied artwork shows them: the turret height of SPA-35, the small pieces behind the fins of CA-24, the visible gear doors of CA-29, the dark panels on UCA-47 and XUCA-99, and the silhouettes of CA-43 and GA-10.

## 3. Release checklist

| Line | Result | How |
| --- | --- | --- |
| Backup and separate test copy | Pass | The audited ZIP and its unpacked copy are kept. All work was done on a copy |
| Every record opens, no missing files, no script errors | Pass | 101 of 101 in Chrome |
| Six views of every record beside the artwork | Pass by eye | Done by me on small pictures. Your own look is still worth having |
| Every working part at rest, half way and fully moved | Pass by eye, and by measurement for hinged parts | At the end of travel, hinged covers stay outside the hull |
| Canopies through their whole movement | Pass by measurement, one small note | 26 airframes, eight steps each, every edge tested against the aircraft. Nothing cuts in once the canopy has lifted off its seal. On CA-29 a frame corner about 1 cm wide still touches beside the hinge in the first third |
| Swing wings through their whole movement | Pass by measurement | Five aircraft, six steps each. The nearest fixed part stays at least 11 cm away (EA-24, fully swept). Flaps and swept-back wings are never out together. IF-31 swings forward, so its flaps are free at any time |
| Pilot's view of the gun sight | Pass by eye | All 26 cockpits photographed. The strut of the CA-29 family is out of the way |
| Wings against the artwork | Pass by eye, one small difference | The plan shape of every wing was drawn over its picture through the camera that picture was solved with. On CA-29D the far wing is a little longer in the picture than the near one. The model follows the near one on both sides. This check was made at the artwork's length, before 11 aircraft got longer wings |
| Five records that share a model | Pass, after a correction | The first check passed them too easily. XSF-61's paint had slipped and five schemes were too far from their artwork. All were redrawn in round nine and measured: at most 0.2 percent of the paint lies off its place |
| CA-29, CA-29D and CA-29N beside their artwork | Pass by overlay | Rebuilt in round nine. Outlines laid over the pictures |
| Camera from every angle, including straight above | Pass | 59 records at a base, 40 angles each: the lens stays at 24 degrees |
| Tracks, figure for scale, waterline, light | Pass | In the running site |
| Click, double click, drag, two fingers, keyboard, Escape, reset | Pass | Simulated input |
| Sealed parts open a card, with no invented load | Pass | |
| Fast switching, memory steady | Pass | Twenty records opened twice over: 22 pictures and 39 shapes held after each round. The old version went from 31 to 41 and kept growing, because its shadow pass held on to the last vehicle's picture. That is fixed |
| No 3D, or a failed file | Pass | Tested with 3D switched off, a blocked file and a lost graphics card |
| Every gun fires clear of its own aircraft | Pass | Line of fire followed through all 23 airframes that carry one |
| Engine sounds: own file each, clean loops, no clipping, start and stop | Pass by measurement | 64 different files, all made again in round ten. Two run-ups were recorded from the page: no gap and no jump in level |
| Sound only after a click, stops on reset, switch, close and hidden tab | Pass | |
| How the sounds come across to a listener | **Not tested** | They were never played through speakers |
| Outside recordings | **Not tested** | The sound sites cannot be reached from here. None were added |
| Parts list on a phone stays above the buttons | Pass | It used to cover them once more buttons were added |
| Page widths 360, 390, 768, 1024, 1366, 1920 and 3440 | Pass | 18 addresses at each width: no sideways scrolling, no overlap in the header |
| Reduced motion | Pass | |
| Search, filters, compare, pinned records, Back, shared links, focus | Pass | |
| Chrome | Pass | Software graphics |
| Edge | **Not tested** | Same engine as Chrome |
| Safari | Engine tested, app **not tested** | Safari's engine (WebKit) was installed here and run: nine pages, four vehicles, a gun and an engine start, no errors |
| Firefox | **Not tested** | Could not be installed here |
| Real phones, a real graphics card, true speed | **Not tested** | None here. In a still scene the new version draws about a third fewer steps and triangles per frame than the old one |
| Live GitHub Pages | **Not tested** | Only run on a local server |
| Validators | Pass | `tools/validate.mjs` 21 of 21, `tools/model-check.mjs` no faults |
| 89 established, 12 proposed, 237 people, no spoilers | Pass | Counted by the validator |
| Portraits | **Open** | 0 of 237 supplied |
| Songs | **Open** | None supplied. The deck was tested with test tones |
| Pictures of five company facilities | **Open** | Those pages show the emblem |
| Public story link | **Open** | Not supplied, so there is no Play button |

## 4. Changed files

- **New:** `js/sound.js`, `tools/model-check.mjs`, `docs/QA_REPORT.md`, 17 ground engine sounds in `assets/audio/engines/`.
- **Removed:** the five shared ground sounds, `g-ifv`, `g-tank`, `g-truck`, `g-turbine` and `g-ugv`.
- **Code and pages:** `index.html`, `css/site.css`, `js/app.js`, `js/bases.js`, `js/core.js`, `js/engine.js`, `js/pages.js`, `js/player.js`, `js/viewer.js`.
- **Data:** `data/engines.js`. No canon record, route, flag, emblem, map or supplied picture was changed.
- **Tools and documents:** `tools/validate.mjs`, `tools/manifest.mjs`, `README.md` and the files in `docs/`.
- **Models with new shape and paint (53):** ACF-01, ACF-02, AEW-8, AEW-12, AT-46, CA-17, CA-18, CA-18M, CA-22, CA-24, CA-29, CA-29D, CA-29N, CA-36, CA-43, CA-47, EA-24, EA-CA-36, GA-10, IF-31, SA-15, SA-34, SB-2, SB-16, SB-52, SF-25, SF-52, SF-61, SF-61M, TA-17, TR-9, UCA-9, UCA-21, UCA-47, UCA-58, URA-4, XSB-07, XSF-90, XSF-92, XUCA-99, UGB-12, GBU-24, GBU-38, GBU-53 and the ship classes AOR, BB, CG, CV, CVN, DDG, FFG, LHD and MCS.
- **Models with cleaned geometry only (34):** the ground vehicles, both helicopters, SSN, MSA-03, ODS-01, SDS-01, the scale figure and ten armaments.

### Round ten

- **New sounds:** all 64 files in `assets/audio/engines/`, about 9 MB more than before.
- **New shape and paint:** all 40 fixed-wing models, with their paint schemes.
- **New internals:** every aircraft. The X-ray used to show real spars and tanks in one wing and only a grid in the other.
- **Code:** `js/viewer.js`, `js/engine.js`, `js/sound.js`. **Data:** `data/engines.js`, `data/equipment.js` (sizes, and the guns are no longer marked as proposed).

## 5. Before you publish

1. Open the site on your phone and on a computer with a graphics card. Try one aircraft, one tank and one ship.
2. Listen to a few engines and guns with headphones.
3. After the pull request is merged, open the live page once with the browser's private window.
