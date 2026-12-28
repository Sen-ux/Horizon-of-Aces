# Recorded aircraft gun previews

Updated 28 December 2026.

The sound desk provides recorded mappings for **all 30 aircraft gun records and both Air gun armament previews** through `js/sound.js`. They resolve to **11 preview files derived from four credited source recordings**. The old generated gun howl is no longer on either aircraft playback path (`Fx.gun`, or `Fx.effect` for GP-27/ACG-30).

The archive's aircraft and most of its gun calibres are fictional. The recording mappings are therefore explicit about their limits: **one direct type/family match (the AH-64's 30 mm chin gun), 31 representative or edited adaptations, and zero unavailable current records**. The 31 adaptations are not claimed to be recordings of 31 separate real guns. The fiction-facing aircraft names, gun descriptions and calibres are unchanged.

Ground gun previews, artillery, explosions, missiles, electronic effects and aether previews retain their existing procedural sound design. The files described here are sound effects, not music.

## Source recordings and attribution

Each linked DVIDS item identifies the work as **PUBLIC DOMAIN** and **B-Roll**. The short audio excerpts are derived from the publicly served playback media on those official pages. The source pages, exact playback URLs, original file SHA-256 hashes, editing windows, derived asset hashes and levels are preserved in [`assets/audio/guns/manifest.json`](../assets/audio/guns/manifest.json). That manifest is a source record and build output; the app does not need to fetch it to play a preview.

| Source key | Official source | Creator and date | Source identity and use |
| --- | --- | --- | --- |
| `bench20` | [20-mm A-10 Test Fire — DVIDS 593484](https://www.dvidshub.net/video/593484/20-mm-10-test-fire) | Airman 1st Class Cole Benjamin, 2D Audiovisual Squadron; 11 May 2016; VIRIN `180409-F-IS508-001` | A 20 mm six-barrel rotary gun on a test stand. Used for the six-barrel family. The official title is reproduced exactly; its unusual “A-10” wording is **not** used as evidence that the 20 mm gun belongs to an A-10, or that an exact model has been verified. |
| `bench30` | [A-10 30-mm Test Fire — DVIDS 593485](https://www.dvidshub.net/video/593485/10-30-mm-test-fire) | Airman 1st Class Cole Benjamin, 2D Audiovisual Squadron; 4 May 2016; VIRIN `180409-F-IS508-002` | A-10 30 mm rotary cannon firing on a test stand. Used as the seven-barrel reference for the fictional 40 mm gun. |
| `f35` | [F-35A perform strafe run (B-Roll) — DVIDS 621072](https://www.dvidshub.net/video/621072/f-35a-perform-strafe-run-b-roll) | Jon Zanone, 2D Audiovisual Squadron; 13 August 2018; VIRIN `180813-F-PO690-1602` | F-35A strafe at the Utah Test and Training Range, recorded from the ground. Used as a representative four-barrel cannon sound. The recording contains some aircraft and outdoor noise. This is the raw B-roll item, not the separate music edit. |
| `apache` | [Rising Thunder 21 Japanese Gunnery Table B-Roll — DVIDS 823876](https://www.dvidshub.net/video/823876/rising-thunder-21-japanese-gunnery-table-b-roll) | Capt. Kyle Abraham, 16th Combat Aviation Brigade; 3 December 2021; VIRIN `211203-A-OE827-562` | Japanese Ground Self-Defense Force AH-64 firing its 30 mm chain gun at Yakima Training Center. Supplies the contiguous helicopter burst and individual recorded reports for the explicitly fictional single-barrel, revolver and twin-barrel rhythms. |

[DVIDS copyright and use information](https://www.dvidshub.net/about/copyright) applies. Source credits are retained even though the selected works are marked public domain. No official emblem or endorsement is claimed.

**The appearance of U.S. Department of War (DoW) visual information does not imply or constitute DoW endorsement.**

## Complete aircraft and armament mapping

“Representative” means a real firing recording of the relevant broad family, selected for a fictional gun with a different calibre or identity. “Edited” means the real recorded reports have been retimed or repitched; it does not mean a separately recorded real weapon of that mechanism was obtained.

| Preview asset | Current equipment IDs | Coverage | Recording treatment |
| --- | --- | --- | --- |
| `rotary-six-27.wav` | `sf-25`, `sf-25k`, `ca-22`, `ca-24`, `ea-24`, `gp-27` | 6 representative adaptations | Contiguous 20 mm six-barrel test firing; the fictional descriptions are 27 mm. |
| `rotary-six-30.wav` | `sa-15`, `acg-30` | 2 edited adaptations | Same credited 20 mm test firing at 0.90 speed. This is not claimed as an independently recorded 30 mm cannon. |
| `rotary-four.wav` | `ca-29`, `ca-29n`, `ca-29d` | 3 representative adaptations | Contiguous F-35A field recording for the fictional 27 mm four-barrel family. |
| `rotary-seven.wav` | `ga-10` | 1 representative adaptation | Contiguous A-10 30 mm test firing for the fictional 40 mm seven-barrel gun. |
| `chain-30.wav` | `ah-64` | 1 direct type/family match | Original AH-64 30 mm chain-gun cadence, not resequenced. It is a range recording, not a measurement of the fictional aircraft's installation or cockpit acoustics. |
| `single-30.wav` | `ca-43`, `ca-43m`, `ca-43r`, `ca-43m-voss`, `xsf-92` | 5 edited adaptations | Recorded AH-64 reports at an edited 19 reports/second. No claim to a real GSh-series or other exact single-barrel cannon recording. |
| `single-35.wav` | `if-31`, `sa-34` | 2 edited adaptations | Recorded reports at an edited 16 reports/second and 0.91 sample speed. |
| `revolver-27.wav` | `ca-18`, `ca-18m`, `ca-17` | 3 edited adaptations | Recorded reports at an edited 28 reports/second and 1.06 sample speed. No claim to a BK-27 recording. |
| `revolver-30.wav` | `sf-61`, `sf-61m`, `xsf-61`, `ca-36`, `ea-ca-36`, `ca-47` | 6 edited adaptations | Recorded reports at an edited 25 reports/second. No claim to a DEFA, ADEN or other exact revolver-cannon recording. |
| `revolver-35.wav` | `sf-52`, `xsf-90` | 2 edited adaptations | Recorded reports at an edited 23 reports/second and 0.93 sample speed; these two canon records are revolver guns, not single-barrel guns. |
| `twin-27.wav` | `tr-9` | 1 edited adaptation | Recorded reports at an edited 34 reports/second and 1.03 sample speed. No claim to an exact real twin-barrel gun recording. |

The edited cadences are presentation choices, not canon specifications or verified real weapon rates. New records with recognizable gun descriptions resolve through the same mechanism/calibre family rules. Unknown descriptions return an unavailable preview instead of silently substituting procedural noise. Sound-desk mapping and viewer reachability are verified separately: all 30 aircraft gun mounts now reach their recording through the viewer. Selection uses the model's gun-part metadata, including the AH-64's “Chin gun.” That movable mount retains its Turn control and has a separate firing preview; its muzzle effect follows the mount. The other 29 aircraft retain their existing fixed-gun controls.

## Edits and packaging

The source audio is decoded to mono 44.1 kHz. Output files are ordinary 16-bit PCM WAV files, 1.92–2.67 seconds each. The bank totals **2,086,472 bytes of audio** (about 1.99 MiB), plus the small source manifest. Only the selected family is downloaded; the page does not preload the entire bank.

| Source | Selected source interval, seconds | Processing |
| --- | --- | --- |
| `bench20` | 4.385–6.785 | Contiguous firing and decay, 100 Hz high-pass and 14 kHz low-pass, short boundary fades, level normalization. The 30 mm fictional variant is replayed at 0.90 speed. |
| `bench30` | 9.545–11.945 | Contiguous firing and decay, 100 Hz high-pass and 14 kHz low-pass, boundary fades and normalization. Visible muzzle flash confirms firing in this take. |
| `f35` | 17.740–20.140 | Contiguous strafe sound, 180 Hz high-pass and 13 kHz low-pass, boundary fades and normalization. Some aircraft noise remains. |
| `apache`, contiguous | 2.686–4.950 | Natural sequence of approximately 95 ms spaced reports, 180 Hz high-pass and 13 kHz low-pass, boundary fades and normalization. The picture shows firing smoke before the delayed sound arrives at the camera. |
| `apache`, individual reports | Five 88 ms excerpts beginning at 2.696, 2.798, 2.894, 3.084 and 3.273; final report/decay at 4.610–4.930 | Short fades isolate recorded transients, five takes alternate, the reports are sequenced into the disclosed fictional rhythm, then a recorded final decay is appended. |

The processing uses no generated noise, oscillators, synthesized howls, additional music, commercial game samples or artificial reverb on the aircraft-gun paths. The recordings retain real acoustic texture and some source ambience. Normalization targets RMS no greater than 0.17 and limits the PCM peak to 0.84; the current bank measures approximately 0.062–0.140 RMS with 0.840 maximum peak. Peak limiting is implemented as whole-file gain reduction, not hard clipping.

## Playback behaviour

- `Fx.warm` fetches bytes without creating an AudioContext or playing sound. `Fx.ready` resumes the context on the user's fire action and decodes while the gun door opens.
- Concurrent warm, prepare and fire calls share a download and decode. Decoded buffers are reused by gun family. The finite bank bounds the cache at eleven recordings.
- A new fire request supersedes the previous request. `Fx.stop`, page visibility changes, master mute and zero effects volume also invalidate pending playback, including an already running decode.
- Finished or superseded sources disconnect their nodes. A timer also disconnects stopped nodes when a suspended context cannot dispatch its end event.
- Aircraft samples go through the existing effects volume and master-mute output, without the procedural effect reverb. Other effects retain their existing processing.
- AH-64's firing preview leaves turret motion independent. With reduced motion it plays the requested recording without a flash. Deferred preparation checks the viewer session, and closing or replacing the viewer cancels playback and disposes the muzzle effect.
- A download or decode failure returns `false`, shows a retry message for the current active request and allows a later retry. It does not play a synthetic aircraft gun as a fallback.

## Verification and limits

`node tools/gun-audio-check.mjs` passed. It executes the real sound desk in a fixture with explicitly mocked Web Audio, document and fetch APIs. It verifies all 32 mappings against the canonical gun descriptions, distinct asset hashes, valid PCM headers, sample rates/durations, finite samples, headroom, DC offset, silent file endpoints, cache sharing, silent prewarm, context resume, last-click ordering, stop/hide/mute/zero-volume cancellation during decode, retry after network/decode/resume failure, cleanup and the retained procedural ground/non-gun paths.

`node tools/viewer-gun-state-check.mjs` passed with jsdom supplied through `HOA_JSDOM_MODULE`. It decodes all 30 actual packed aircraft models with Three.js and executes the actual viewer selection, controls, firing and cleanup functions. It checks AH-64's separate Turn and Fire controls, muzzle attachment under rotation, all 29 existing fixed-gun paths, canonical calibre sizing, one recording per burst, reduced motion, stale preparation callbacks and flash geometry/material disposal. DOM and audio callbacks are explicit fixtures; this is a functional integration check, not a rendered-image or listening test.

All eleven WAV files also decoded successfully through FFmpeg. `node --check js/sound.js` and the verification-script syntax checks passed.

`tools/gun-audio-browser-check.mjs` provides a separate native Chromium check for all eleven decodes, click-initiated playback, master mute and natural-end cleanup. It uses a minimal local page and does not load the archive's music player. That check could not run in the implementation environment: the installed `/usr/bin/chromium` wrapper pointed to a missing browser binary and Playwright had no cached executable. Use `HOA_CHROMIUM_PATH` to select an installed Chromium executable and `PLAYWRIGHT_MODULE` to select Playwright if needed.

The source review used official metadata, video frames of firing and audio waveform/spectrum analysis. The video inspection tool did not provide audible input to this agent, so **a completed listening review is not claimed**. Natural-sound B-roll was selected; no soundtrack edit was selected or added. Listening acceptance, exact perceptual loudness and the subjective quality of the edited fictional rhythms remain unverified in this environment.

## Rebuilding

The original MP4s are not included in the site. The manifest identifies each exact official playback file and source hash. Place those four source files in a local directory using these build input names:

| Local input filename | Source key |
| --- | --- |
| `test-20mm.mp4` | `bench20` |
| `test-30mm.mp4` | `bench30` |
| `f35.mp4` | `f35` |
| `apache-japan.mp4` | `apache` |

With Python 3, NumPy, SciPy and FFmpeg installed:

```sh
python3 tools/build-gun-audio.py --source-dir /path/to/local/source-clips
node tools/gun-audio-check.mjs
```

The build script makes no network requests. Before decoding or writing output, it verifies all four inputs against the fixed source SHA-256 values recorded in the manifest. A mismatch stops the build and identifies the required source publication; obtain the exact listed playback file rather than substituting another edit with the same name. It then crops, filters, retimes, fades and normalizes the supplied recordings, writes the PCM bank, and records source/derived hashes and processing details. Its output can be sent to another directory with `--output`. Rebuilding with a different FFmpeg/SciPy version can change derived bytes slightly; review and regenerate the manifest together with the audio when doing so.
