# Native gun audio sources and counterpart mapping

Reviewed: 28 December 2026.

## What is shipped

The user approved aligning gun specifications and audio with real counterparts. The sound desk now declares **38 weapon mappings**, including all **30 aircraft gun records and the two Air gun armament records**. **17 mappings have playable recordings**, including **13 of the 32 aircraft/Air armament mappings**. They share **7 native recording files from 7 credited source clips**, totaling **1,540,632 bytes**.

Every shipped preview is one continuous excerpt played at its recorded speed. No gun preview changes pitch, stretches time, rebuilds a shot sequence, adds a generated gun sound, or borrows an unrelated cannon recording. The previous 20 mm-to-30 mm speed edit and the AH-64 reports arranged to imitate revolver, single and twin aircraft cannons have been removed, together with their obsolete WAV files.

A known weapon with no usable source has an explicit unavailable profile. `Fx.recording`, `Fx.warm`, `Fx.ready` and `Fx.gun` do not fetch or play substitute audio for it. Unsupported ground guns and cannon effects also cannot enter the procedural effects path. Non-gun impact, motor, electronic and fictional aether effects retain their existing behavior.

The mapping describes the selected real weapon family for a fictional project record. It does not assert that the fictional aircraft or vehicle is itself a real production platform. Generic ground vehicles without an established calibre are not assigned an invented one. Catalog support for a ground vehicle does not create a new playback interface.

## Complete mapping

“Recorded” means a correctly identified calibre and mechanism in a real firing recording. “Weapon family” identifies the source weapon family. “Calibre and mechanism” is narrower evidence and is explicitly qualified below. Microphone position, range ambience, barrel length, mounting and recording conditions still affect the sound; these clips are not acoustic measurements of the project's fictional installations.

| Real weapon profile | Equipment IDs | Audio status |
| --- | --- | --- |
| M61 Vulcan — 20 mm, 6 barrels, rotary | `sf-25`, `sf-25k`, `ca-22`, `ca-24`, `ea-24`, `sa-15`, `gp-27`, `acg-30`, `ciws-20` | Recorded; calibre and mechanism |
| GAU-22/A — 25 mm, 4 barrels, rotary | `ca-29`, `ca-29n`, `ca-29d` | Recorded; weapon family |
| GAU-8/A Avenger — 30 mm, 7 barrels, rotary | `ga-10` | Recorded; weapon family |
| M230 — 30 mm, 1 barrel, chain | `ah-64` | Recorded; weapon family |
| Mauser BK 27 — 27 mm, 1 barrel, revolver | `ca-18`, `ca-18m`, `ca-17` | Unavailable; no substitute |
| GSh-30-1 — 30 mm, 1 barrel, single-barrel | `ca-43`, `ca-43m`, `ca-43r`, `ca-43m-voss`, `ca-47`, `sa-34`, `xsf-92` | Unavailable; no substitute |
| 30M791 — 30 mm, 1 barrel, revolver | `ca-36`, `ea-ca-36`, `sf-61`, `sf-61m`, `xsf-61`, `sf-52`, `xsf-90` | Unavailable; no substitute |
| GSh-6-23M — 23 mm, 6 barrels, rotary | `if-31` | Unavailable; no substitute |
| GSh-23L — 23 mm, 2 barrels, twin-barrel | `tr-9` | Unavailable; no substitute |
| M256 — 120 mm, 1 barrel, smoothbore | `tc-120` | Recorded; weapon family |
| M2 Browning — 12.7 mm, 1 barrel, recoil-operated | `mg-12` | Recorded; weapon family |
| M777A2 — 155 mm, 1 barrel, howitzer | `art-155` | Recorded; weapon family |
| Oerlikon KDA — 35 mm, 1 barrel, gas-operated | `ac-35` | Unavailable; no substitute |
| Paired Oerlikon KDA — 35 mm, 2 barrels, gas-operated | `spa-35` | Unavailable; no substitute |

The 20 mm test-stand source is credited under its published title, **“20-mm A-10 Test Fire.”** The A-10 wording is inconsistent with that 20 mm recording and is not used to identify the weapon. The source and firing view support 20 mm and a six-barrel rotary mechanism; a particular M61 variant is not independently established. The runtime and manifest therefore mark it as a **calibre-and-mechanism match**, not an exact-variant recording. The same family recording serves CIWS-20; it does not claim to capture a naval installation's acoustics.

## Source credits and reuse

Each selected item is the official DVIDS **B-Roll** publication marked **PUBLIC DOMAIN**. The original MP4s are build inputs and are not shipped with the website. Exact source playback URLs and SHA-256 values are retained in `tools/gun-audio-catalog.json` and `assets/audio/guns/manifest.json`.

| Source key | Official publication | Credit, date and source identifier | Recorded identity |
| --- | --- | --- | --- |
| `bench20` | [20-mm A-10 Test Fire](https://www.dvidshub.net/video/593484/20-mm-10-test-fire) | Airman 1st Class Cole Benjamin, 2D Audiovisual Squadron; 2016-05-11; `180409-F-IS508-001` | 20 mm six-barrel rotary cannon on a test stand. Calibre and mechanism match the M61 family; the source title incorrectly mentions A-10 and does not establish a particular M61 variant. |
| `bench30` | [A-10 30-mm Test Fire](https://www.dvidshub.net/video/593485/10-30-mm-test-fire) | Airman 1st Class Cole Benjamin, 2D Audiovisual Squadron; 2016-05-04; `180409-F-IS508-002` | A-10 GAU-8/A 30 mm seven-barrel rotary cannon firing on a test stand. |
| `f35` | [F-35A perform strafe run (B-Roll)](https://www.dvidshub.net/video/621072/f-35a-perform-strafe-run-b-roll) | Jon Zanone, 2D Audiovisual Squadron; 2018-08-13; `180813-F-PO690-1602` | F-35A GAU-22/A 25 mm four-barrel rotary cannon, a ground recording of a strafe with real aircraft and outdoor sound. |
| `apache` | [Rising Thunder 21 Japanese Gunnery Table B-Roll](https://www.dvidshub.net/video/823876/rising-thunder-21-japanese-gunnery-table-b-roll) | Capt. Kyle Abraham, 16th Combat Aviation Brigade; 2021-12-03; `211203-A-OE827-562` | AH-64 M230 30 mm chain gun firing, with its natural sequence of shots. |
| `tank120` | [2nd Tank Battalion conducts marksmanship qualification training](https://www.dvidshub.net/video/658203/2nd-tank-battalion-conducts-marksmanship-qualification-training) | Cpl. Kenny Gomez, II MEF Information Group; 2019-01-30; `190130-M-CO238-662` | M1A1 Abrams 120 mm smoothbore tank gun |
| `m2` | [4/2CR at a M2 .50-caliber machine gun live-fire range](https://www.dvidshub.net/video/914247/4-2cr-m2-50-caliber-machine-gun-live-fire-range) | Markus Rauchenberger, Training Support Activity Europe; 2024-02-29; `240229-A-BS310-2000` | M2 .50-calibre machine gun |
| `howitzer155` | [2CR Soldiers conduct Table VI qualification on an M777A2 medium towed Howitzer](https://www.dvidshub.net/video/960878/2cr-soldiers-conduct-table-vi-qualification-m777a2-medium-towed-howitzer) | Spc. Sar Paw, 5th Mobile Public Affairs Detachment; 2025-05-02; `250502-A-GV482-1006` | M777A2 155 mm towed howitzer |

[DVIDS copyright and use information](https://www.dvidshub.net/about/copyright) applies. Credits and the source identity remain attached to the derivatives. No official emblem or endorsement is claimed.

**The appearance of U.S. Department of Defense visual information does not imply or constitute DoD endorsement.**

## Selected intervals and processing

“Native” refers to the original pitch, timing and spacing of the firing reports. The recordings are decoded to mono 44.1 kHz, filtered to control rumble and high-frequency noise, faded at their boundaries, and adjusted with whole-file gain. They remain contiguous excerpts. There is no synthetic reverb on the recorded paths; their real acoustic tails are retained.

| Output file | Source | Source interval, seconds | Duration | Practical limitation |
| --- | --- | --- | --- | --- |
| `m61-20.wav` | `bench20` | 4.385–6.785 | 2.400 s | The test stand recording confirms 20 mm and six barrels; the source does not identify an exact M61 variant. |
| `gau22-25.wav` | `f35` | 17.740–20.140 | 2.400 s | Field recording includes the aircraft flyby and outdoor ambience. |
| `gau8-30.wav` | `bench30` | 9.545–11.945 | 2.400 s | Test stand acoustics differ from an installed aircraft gun. |
| `m230-30.wav` | `apache` | 2.686–4.950 | 2.264 s | Outdoor AH-64 range recording; the microphone captures delayed reports and environmental sound. |
| `m256-120.wav` | `tank120` | 85.150–88.350 | 3.200 s | Distant outdoor M1A1 recording includes engine and range ambience. |
| `m2-127.wav` | `m2` | 31.200–33.600 | 2.400 s | Outdoor range recording includes ambient sound and may contain other range reports. |
| `m777-155.wav` | `howitzer155` | 28.750–31.150 | 2.400 s | Crew and range ambience remain around the native artillery report. |

The catalog records each high/low-pass cutoff and fade duration. The manifest records `playbackSpeed: 1`, `pitchShiftSemitones: 0`, `resequenced: false`, the single source interval, derived SHA-256, bytes, sample rate, peak and RMS. Output is 16-bit mono PCM WAV. Whole-file gain targets RMS at most 0.17 and peak at most 0.84; it does not add hard clipping. Existing distortion or distant ambience in a source cannot be repaired by normalization and remains a limitation.

## Missing source families

- **Mauser BK 27 (27 mm):** A reusable, verified Mauser BK 27 firing recording is not yet available.
- **GSh-30-1 (30 mm):** A reusable, verified GSh-30-1 firing recording is not yet available.
- **30M791 (30 mm):** A reusable, verified 30 mm aircraft revolver-cannon recording is not yet available.
- **GSh-6-23M (23 mm):** A reusable, verified GSh-6-23 firing recording is not yet available.
- **GSh-23L (23 mm):** A reusable, verified GSh-23L firing recording is not yet available.
- **Oerlikon KDA (35 mm):** An isolated single KDA 35 mm cannon recording is not yet available; paired Gepard fire is not substituted.
- **Paired Oerlikon KDA (35 mm):** A verified paired KDA 35 mm cannon preview is not yet available.

Missing previews are deliberate gaps, not aliases to the AH-64 or a different calibre. In particular, a 30 mm chain gun is not presented as a GSh-30-1, a revolver cannon or a twin-barrel aircraft gun. A paired KDA installation is not presented as the native cadence of one isolated KDA cannon.

Research identified potential Mauser BK 27 firing videos in Levente B.'s [first-person Gripen report](https://combatant.blog.hu/2020/10/31/oszi_szunetbeli_elesloveszet_a_bakonyban), whose site carries CC BY 4.0. The embedded footage is from the author's Combatant Blog channel. A normal public download did not succeed; no protected access was bypassed and the footage is not included in this bank. Ordinary [Bundeswehr site footage requires prior permission for republication](https://www.bundeswehr.de/de/organisation/marine/benutzerhinweise), so it was not treated as open stock. The KNDS 30M791 music-backed promotional film was excluded. Unverified user uploads and commercial game effects were not substituted.

The public-domain [French Mirage close-air-support B-roll](https://www.dvidshub.net/video/604143/82-erqs-det-1-jtacs-conduct-coalition-forces-cas-training) is retained as a research lead. The inspected frames show flybys and ground impacts, but they do not establish the exact cannon or isolate a verified revolver-cannon report. It is not shipped as 30M791 audio. Public-domain [Romanian Gepard live-fire B-roll](https://www.dvidshub.net/video/920608/us-and-romanian-air-defense-live-fire-exercise-saber-strike-2024-b-roll) provides a paired 35 mm lead; it is not substituted for the single KDA, and no unused SPA-35 preview asset or new vehicle audio control is added.

## Playback behavior

- `Fx.profile(id, gunText)` exposes the declared family, weapon, calibre, mechanism, barrel count, availability and any unavailable reason. `Fx.recording` returns only playable profiles.
- Recognized **weapon names** can resolve a newly added record. Calibre or barrel count alone cannot select an unrelated source. Explicit equipment mappings take precedence.
- `Fx.warm` can fetch bytes without creating an AudioContext. `Fx.ready` resumes and decodes on the user's action. Concurrent preparation/playback shares one download and decode per file.
- A newer request, stop, document hiding, master mute or zero effects volume cancels pending playback, including a decode already in progress. Finished or stopped sources disconnect; a cleanup timer covers suspended contexts.
- Recorded samples use the existing effects volume and master output. They bypass the generated field/hangar reverb. A fetch/decode failure returns `false` and permits a later retry, with no generated replacement.
- Viewer gun selection and firing controls consume profile availability. Gun animation and turret movement remain separate from the availability of a sound recording.

## Verification and limits

`tools/gun-audio-check.mjs` exercises the actual sound desk with explicit Web Audio/document/fetch fixtures. It checks PCM format and hashes, native interval duration, source and profile consistency, canonical calibres, missing-family behavior, removal of obsolete WAVs, silent prewarm, shared caching, latest-request ordering, cancellation, failure/retry, mute/volume and ground/non-gun routing. These fixtures do not claim to measure audible quality.

`tools/gun-audio-browser-check.mjs` independently decodes every shipped file through native Chromium Web Audio and checks real click-initiated playback, mute and natural completion. It uses a minimal local page without the archive's music player. Set `HOA_CHROMIUM_PATH` and `PLAYWRIGHT_MODULE` to installed executables/modules when the defaults are unavailable.

The source review used official metadata, visible firing/recoil/smoke and numerical audio envelope analysis. **A completed listening review is not claimed.** The clips retain source ambience and microphone limitations; exact perceptual loudness and subjective acceptance remain listening-review tasks. Functional test results for the final integration are recorded in the release verification output.

## Rebuilding

`tools/gun-audio-catalog.json` is the source of truth for source credits, crop intervals, weapon profiles, explicit gaps and equipment mapping. The builder makes no network requests. Place the exact credited playback files in a local source directory:

| Input filename | Source key |
| --- | --- |
| `test-20mm.mp4` | `bench20` |
| `test-30mm.mp4` | `bench30` |
| `f35.mp4` | `f35` |
| `apache-japan.mp4` | `apache` |
| `ground-tank120-658203.mp4` | `tank120` |
| `ground-m2-914247.mp4` | `m2` |
| `ground-howitzer155-960878.mp4` | `howitzer155` |

With Python 3, NumPy, SciPy and FFmpeg installed:

```sh
python3 tools/build-gun-audio.py --source-dir /path/to/local/source-clips
node tools/gun-audio-check.mjs
node tools/gun-audio-browser-check.mjs
```

Before writing any output, the builder checks every required source against its fixed SHA-256 and validates the source intervals. A mismatch stops the build. It writes the WAVs and manifest, removes only superseded WAVs previously owned by that manifest, and synchronizes the marked generated profile block inside `js/sound.js`. It never invents missing audio. Using `--output /path/to/preview-bank` builds an isolated bank without modifying the site's runtime profile block. Different FFmpeg/SciPy versions can slightly change derived bytes; regenerate the manifest and audio together and review the result.
