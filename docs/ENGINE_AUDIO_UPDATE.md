# Recorded aircraft engine update

## Result

All 47 aircraft now use separate edits of real aircraft recordings. The 11 source videos are official DVIDS B-Roll items individually marked **PUBLIC DOMAIN**. The aircraft bank contains only recorded material, with filtering, modest resampling, level balancing and loop crossfades. No synthesized wail, melodic layer, artificial pulse generator or oscillator is used for an aircraft.

These are interpretations for fictional aircraft. A profile is not presented as an exact recording of its fictional engine. Related variants share a plausible source family but use their own excerpts, blend proportions and filtering. The lower and higher power layers are presentation states assembled from field recordings; they are not calibrated measurements of engine RPM or thrust.

The existing 17 ground-vehicle files and their descriptions are unchanged, including their legacy third layer. All 64 engine profiles are retained, including the existing 28 `ab` flags, so the viewer continues to identify aircraft with afterburners correctly. No real-world platform names were added to fiction-facing profile text.

## Verified sources

Each link below is the individual publication with its public-domain notice, creator and recording description. The source videos were downloaded through certificate-validated HTTPS. Exact media URLs and original file SHA256s are in `assets/audio/engines/manifest.json` and `tools/engine-audio-profiles.json`.

| Source key | Original publication | Credited creator | Material used |
| --- | --- | --- | --- |
| `f15-test` | [F-15 Test Cell B-Roll](https://www.dvidshub.net/video/738043/f-15-test-cell-b-roll) | SrA Anthony Clingerman | Jet test-cell exhaust; close nozzle footage. |
| `f16-test` | [177th Fighter Wing gas turbine engine testing](https://www.dvidshub.net/video/512154/177th-fighter-wing-gas-turbine-engine-testing) | Andrew Moseley | Gas-turbine test run, including full afterburner. |
| `f100-test` | [South Carolina Air National Guard engine test](https://www.dvidshub.net/video/975275/south-carolina-air-national-guard-engine-test) | SrA Alexis Goodman | Engine acceptance test; dry running and afterburner. |
| `c17-taxi` | [B-Roll Ten Pittsburgh C-17 Globemaster III Clips of Aircraft Taxiing on Apron Before Takeoff](https://www.dvidshub.net/video/842153/b-roll-ten-pittsburgh-c-17-globemaster-iii-clips-aircraft-taxiing-apron-before-takeoff) | Richard Kaulfers | Transport fan/engine start and apron taxi. |
| `apache-range` | [12th CAB conducts Apache live fire during Saber Guardian 25](https://www.dvidshub.net/video/966632/12th-cab-conducts-apache-live-fire-during-saber-guardian-25) | PFC Hunter Carpenter | Rotor-flight intervals from 84.2–103s; firing sequences excluded by edit region. |
| `rq21-engine` | [MRF-D readies RQ-21A for flight](https://www.dvidshub.net/video/761694/mrf-d-readies-rq-21a-flight) | Sgt Alexandria Nowell | Small piston engine and pusher propeller during preflight preparation. |
| `wc130-engine` | [Hurricane Hunters WC-130J engine run](https://www.dvidshub.net/video/737873/hurricane-hunters-wc-130j-engine-run) | Christopher Carranza | Turboprop engine run. |
| `f22-takeoff` | [F-22 Raptor Takeoff B-Roll (60FPS)](https://www.dvidshub.net/video/529648/f-22-raptor-takeoff-b-roll-60fps) | Tybee Hurst | Fighter takeoff and departure. |
| `uh60-takeoff` | [B-Roll of four UH-60 Black Hawks taking off](https://www.dvidshub.net/video/863502/b-roll-four-uh-60-black-hawks-taking-off) | MSgt Becky Vanshur | Utility-helicopter takeoff; separate rotor source from the attack helicopter. |
| `b52-takeoff` | [Bomber Task Force Europe 24-3: B-52 pre-flight checks and take offs B-Roll](https://www.dvidshub.net/video/926524/bomber-task-force-europe-24-3-b-52-pre-flight-checks-and-take-offs-b-roll) | SSgt Kyle Wilson | Multi-engine bomber preflight and departure. |
| `f35-tinker` | [F-35s stop at Tinker](https://www.dvidshub.net/video/819044/f-35s-stop-tinker) | Chris Seaton | Turbine aircraft operating at an airfield. |

The governing source terms are the [DVIDS copyright and restrictions page](https://www.dvidshub.net/about/copyright). Its U.S. Government-work/public-domain treatment is verified against each selected item's own notice; it is not assumed for every item hosted on DVIDS. No endorsement is implied:

> The appearance of U.S. Department of War (DoW) visual information does not imply or constitute DoW endorsement.

No source agency or service endorses Horizon of Aces. Exact real aircraft and engine identities are retained in these source publications and the technical provenance files, while the website's aircraft profiles describe the fictional propulsion categories.

## Source-to-profile mapping

A second source supplies the smaller component of a blend. Mix weights, source intervals to five decimal places, playback ratios and all output hashes are in the manifest. The recipe file additionally records each profile's filter bounds, stereo width and source-position choice, making the edits reproducible.

| Aircraft | Presentation family | Main recorded source | Secondary recorded source |
| --- | --- | --- | --- |
| `ca-43` | fighter | `f15-test` | `f100-test` (22%) |
| `sf-25` | fighter | `f22-takeoff` | `f16-test` (19%) |
| `ca-29` | fighter | `f100-test` | `f35-tinker` (14%) |
| `sf-61` | fighter | `f35-tinker` | `f100-test` (31%) |
| `ca-18` | fighter | `f16-test` | `f15-test` (25%) |
| `ca-36` | fighter | `f100-test` | `f22-takeoff` (24%) |
| `ca-17` | fighter | `f16-test` | `f35-tinker` (11%) |
| `ca-22` | fighter | `f100-test` | `f16-test` (20%) |
| `ca-47` | fighter | `f35-tinker` | `f15-test` (27%) |
| `ca-24` | fighter | `f15-test` | `f35-tinker` (38%) |
| `sf-52` | fighter | `f22-takeoff` | `f15-test` (34%) |
| `if-31` | fighter | `f16-test` | `f100-test` (38%) |
| `ga-10` | transport | `c17-taxi` | — |
| `sa-34` | fighter | `f15-test` | `f16-test` (32%) |
| `sa-15` | fighter | `f100-test` | `f15-test` (38%) |
| `aew-12` | transport | `c17-taxi` | `b52-takeoff` (12%) |
| `aew-8` | transport | `c17-taxi` | — |
| `ea-24` | transport | `f35-tinker` | `c17-taxi` (34%) |
| `sb-2` | transport | `c17-taxi` | `b52-takeoff` (27%) |
| `sb-52` | bomber | `b52-takeoff` | — |
| `sb-16` | fighter | `f16-test` | `b52-takeoff` (29%) |
| `at-46` | transport | `c17-taxi` | `b52-takeoff` (8%) |
| `ta-17` | transport | `c17-taxi` | — |
| `tr-9` | fighter | `f35-tinker` | `f100-test` (13%) |
| `uca-47` | transport | `f35-tinker` | `c17-taxi` (23%) |
| `uca-58` | transport | `f100-test` | `f35-tinker` (29%) |
| `ura-4` | transport | `c17-taxi` | `f35-tinker` (11%) |
| `xuca-99` | fighter | `f22-takeoff` | `f35-tinker` (36%) |
| `acf-01` | transport | `b52-takeoff` | `c17-taxi` (43%) |
| `acf-02` | transport | `c17-taxi` | `b52-takeoff` (40%) |
| `xsf-90` | fighter | `f16-test` | `f15-test` (43%) |
| `xsb-07` | transport | `b52-takeoff` | `c17-taxi` (31%) |
| `xsf-92` | fighter | `f35-tinker` | `f22-takeoff` (35%) |
| `ca-43m` | fighter | `f15-test` | `f100-test` (34%) |
| `ca-43r` | fighter | `f100-test` | `f15-test` (41%) |
| `ca-43m-voss` | fighter | `f15-test` | `f16-test` (18%) |
| `ca-29n` | fighter | `f100-test` | `f35-tinker` (32%) |
| `ca-29d` | fighter | `f100-test` | `f16-test` (27%) |
| `xsf-61` | fighter | `f35-tinker` | `f16-test` (41%) |
| `sf-61m` | fighter | `f35-tinker` | `f22-takeoff` (30%) |
| `sf-25k` | fighter | `f22-takeoff` | `f100-test` (29%) |
| `ca-18m` | fighter | `f16-test` | `f35-tinker` (34%) |
| `ea-ca-36` | fighter | `f100-test` | `f35-tinker` (38%) |
| `ah-64` | rotor | `apache-range` | — |
| `uh-60` | rotor | `uh60-takeoff` | — |
| `uca-9` | prop | `wc130-engine` | — |
| `uca-21` | piston | `rq21-engine` | — |

## Editing and file layout

The build reads the checksum-verified local videos and extracts 44.1 kHz stereo PCM. A third-order bandpass removes excessive subsonic energy and sets the profile's upper spectrum. A small reduction of the test-cell resonance at 1793 Hz retains the recorded engine texture without introducing a replacement tone. Stereo width and slow, bounded level correction compensate for field-recording camera positions. Source playback ratios remain between 0.9062 and 1.08648; no pitch oscillation is imposed on the aircraft recordings.

Each layer uses a 650 ms correlation-compensated crossfade. The join follows adjacent source samples, and 120 ms of circular guard audio around each layer protects the loop points from MP3 block-edge effects. The final clips are encoded with gapless metadata at 160 kbit/s stereo MP3. The builder decodes every result again before accepting it.

| Segment | Start | End | Duration |
| --- | ---: | ---: | ---: |
| Idle loop | 0.12 s | 8.12 s | 8 s |
| Higher-power loop | 8.36 s | 19.36 s | 11 s |
| Complete encoded aircraft file | 0 s | 19.48 s | 19.48 s |

The aircraft files have no third howl segment. The runtime also checks `recorded` before constructing any third-layer source or modulation oscillator, so even an older longer file cannot reactivate that layer. New aircraft requests append `?v=20261228-recorded-1` to bypass cached old files; ground requests keep their previous URLs.

## Playback and lifecycle changes

The public `Eng` methods remain compatible with record pages and the hangar. The idle and higher-power recordings blend with equal-power gain curves. Recorded turbine and rotor playback changes stay narrow so the natural source character is retained. Piston profiles use a slightly wider speed range. Canopy filtering survives audio-context initialization, and a hidden page suspends playback even when its recording finishes loading after the page becomes hidden.

Volume, requested power and externally driven engine share are bounded to valid numeric ranges. Master mute reaches the engine output gain. Each request has a generation token: a later aircraft choice or Stop invalidates an earlier asynchronous fetch/decode. Failed fetches, malformed audio and failed decoding do not poison the cache. A blocked audio-context resume reports failure and can be retried. The decoded-buffer cache is bounded to six entries.

`Eng.pending` exposes only the pending aircraft ID and owner, allowing a record page or hangar to cancel its own work when it closes. A disposed record panel cancels its pending start and does not update detached controls when an old promise resolves. Released voices fade, then disconnect their source, gain and filter nodes; legacy ground modulation nodes are also stopped and disconnected.

## Verification

The following commands passed after the update:

```sh
node --check js/engine.js
node tools/engine-audio-check.mjs
node tools/validate.mjs
```

The dedicated runtime harness checks out-of-order responses, cancellation during fetch, hidden-tab completion, page navigation during loading, audio-context resume failure/retry, fetch/decode failure/retry, cache-version URLs, stored-volume bounds, master mute, bounded power/share controls, canopy state, loop bounds, the absence of aircraft oscillators, legacy ground compatibility and release of all source/modulation nodes. It also checks output hashes against the build manifest and the stored ground-file baseline.

The 47 MP3 files total **18,369,245 bytes**. All 47 MP3 hashes and all 47 decoded-PCM hashes are unique; the 94 layer edit signatures and six-band spectral signatures are also distinct. All files have exactly **859,068 decoded stereo frames** (19.48 seconds at 44.1 kHz), and all 17 ground hashes match their pre-update values. Across the 94 aircraft loop layers, the highest decoded peak is **-1.241 dBFS**. Layer RMS ranges from **-23.663 to -17.169 dBFS**. The largest loop-boundary step is **4.1611 times** that recording's typical sample-to-sample RMS step; none exceeds the test threshold of six. The manifest includes each layer's exact values and six-band spectral power fractions.

Different hashes and spectra establish different edits, not a substitute for perceptual listening. The loop metrics check technical continuity, decoding and level headroom; they do not prove that every join is inaudible.

### Review limitation

Source descriptions, source copyright notices, sampled video frames, signal levels, spectra, waveform transients, decoding and loop metrics were reviewed. The active model could not perceive the Video Tool's audio blocks, so a human listening pass has **not** been completed. In particular, the selected field-recording excerpts still need listening acceptance for incidental speech/background sounds, any unexpected music or gunfire, subjective loop joins, and whether the 47 edits feel sufficiently distinct. Do not describe this update as listened-to or perceptually approved. The attack-helicopter edit avoids visible live-fire passages and the large transient near 81 seconds, but this remains a waveform/visual selection rather than an auditory guarantee.

## Rebuild

Obtain the exact source videos listed in the manifest from their individual source pages, retain their source keys as filenames (`f15-test.mp4`, etc.), and use a local source directory outside the website:

```sh
python tools/build-engine-audio.py --source-dir /path/to/verified-engine-videos
node tools/engine-audio-check.mjs
```

The builder requires `ffmpeg`, `numpy` and `scipy`, verifies source SHA256s and has no network-download behavior. It rewrites only the 47 aircraft MP3 files, their profile fields in `data/engines.js`, and the engine manifest. It checks that all ground MP3s remain unchanged. The full source videos are not shipped with the website.
