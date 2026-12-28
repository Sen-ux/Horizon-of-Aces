# Recorded aircraft startup update

## Result

The aircraft bank now uses a one-shot recorded startup or caption-supported startup/preflight phase, followed by stationary running loops. The 47 aircraft files are separate edits drawn from **five real source aircraft types**. They are not 47 independently recorded engines. Playback retains original source speed, and each profile uses one source family throughout its startup and running segments.

The previous takeoff, flyby, taxi, live-fire and cross-engine composites have been replaced in this bank. Distinct filenames and hashes establish individual edits; they do not establish exact acoustic counterparts for the fictional fleet.

The closest source-type alignments are the MQ-9 recording for UCA-9, the RQ-21A recording for UCA-21, the A-10 recording for GA-10, and the HH-60 Black Hawk recording for UH-60. The AH-64 currently shares the T700/Black Hawk family recording. Its rotor and airframe acoustics are not an Apache-specific match. Most fictional jet aircraft share either the F-16 low-bypass or A-10 high-bypass source.

## Source publications and selected intervals

Every selected individual DVIDS publication is marked **PUBLIC DOMAIN**. Creator names, direct media URLs, source SHA256s, source aircraft identity, exact bounds and evidence are recorded in `tools/engine-audio-profiles.json` and the generated `assets/audio/engines/manifest.json`. The source videos were fetched with certificate validation.

| Source | Creator | Startup source seconds | Stationary source seconds for both running loops | Evidence and limits |
| --- | --- | ---: | ---: | --- |
| [B-Roll All Star Day F-16 Start Up and Pre-checks](https://www.dvidshub.net/video/943037/b-roll-all-star-day-f-16-start-up-and-pre-checks) (`f16-start`) | MSgt Jeffrey Grossi, 171st Air Refueling Wing | 0.25–34.5 (34.25s) | 85–145 | Source title explicitly identifies startup. Official shot notes identify under-aircraft jet streams at 15 and 30 seconds and departure at 185 seconds. The startup excerpt retains the opening start shot; loop frames at85,98,111,124,137 seconds show a chocked stationary F-16. Exact installed engine suffix was not verified. |
| [A-10 Thunderbolt II Pilot](https://www.dvidshub.net/video/51957/10-thunderbolt-ii-pilot) (`a10-start`) | SSgt Micah Theurich, 455th Air Expeditionary Wing | 70.5–124 (53.5s) | 198–236 | Official description explicitly includes starting the engines. The retained preflight sequence begins with the seated pilot preparing controls and extends through the chocked running-aircraft view. Source frames at76,92,96,100,112,120 seconds bracket the startup/preflight phase; later frames at170,195,200 seconds show the aircraft still chocked. Bounds retain a longer preflight/start excerpt because acoustic onset cannot be auditioned. They are not an audio-verified zero-RPM-to-idle cut. |
| [ARAC start-up](https://www.dvidshub.net/video/922192/arac-start-up) (`hh60-start`) | Capt. Jeffrey Windmueller, Army Reserve Aviation Command | 0.25–42.5 (42.25s) | 43.5–58.5 | Official description explicitly documents a Black Hawk start-up. Cockpit frames0–40 seconds show start procedures and accelerating main-rotor motion. The subsequent43.5–58.5 second interval remains on the ground: side-door view at44/48 seconds and grounded exterior view52/56 seconds. The running interval includes an original camera cut near51 seconds; no flight segment is used. |
| [MQ-9 Reaper](https://www.dvidshub.net/video/141870/mq-9-reaper) (`mq9-preflight`) | TSgt Ricky Best, 174th Attack Wing | 318–358 (40s) | 360–390 | Frame320.02 seconds shows the stationary propeller. Frames330.03 and340.01 show its acceleration;350/358 seconds show sustained rotation. Frames358,368,378,388 seconds show the aircraft stationary and chocked. The source was reviewed beyond its generic takeoff title; the start interval is well before taxi. |
| [MRF-D readies RQ-21A for flight](https://www.dvidshub.net/video/761694/mrf-d-readies-rq-21a-flight) (`rq21-start`) | LCpl Alexandria Nowell, Marine Rotational Force Darwin | 52.75–61 (8.25s) | 60.5–74 | Frame53.01 seconds shows the propeller stopped while crew prepare the starter. Frame58.02 shows rotation. Frames63/73 show the aircraft still fixed to its support stand. The later source shots include camera cuts and a grass insert while the aircraft stays stationary. |

The A-10 source is a lossless local MP4 remux of the official public HLS stream, not a new recording. Its source hash pins that local remux. All other selected source files are the public MP4 playback files from their respective DVIDS pages.

The F-16 source is identified as an F-16 from the 20th Fighter Wing; an exact installed engine suffix was not independently verified. The Black Hawk source is described as an HH-60 MEDEVAC. Its T700 family interpretation does not establish an identical airframe variant or rotor acoustic signature for every use.

### Review limits that affect acceptance

**No native listening review was possible.** Video Tool explicitly reported that the active model does not support audio input. The review used official descriptions, individual licence notices, chronological frame inspection, checksums and numerical decode/level/loop checks. It cannot certify the absence of incidental speech, wind, music, original audio edits or an audible loop join.

The MQ-9 and RQ-21 have visible stopped-to-rotating sequences. The F-16 source has an explicit startup title and timed jet-stream notes. The Black Hawk caption and cockpit/rotor sequence support its startup phase. The A-10 caption explicitly includes engine starts, but its exact acoustic onset and completion were not identified by listening. Its 53.5-second retained preflight/start phase should not be described as an auditioned, tightly aligned zero-RPM-to-idle cut.

The HH-60 and RQ-21 stationary ranges contain original camera changes. Their aircraft remain grounded or fixed on a support stand, but the recording perspective can change. This remains a listening-quality limitation.

A separate calibrated high-power run was not established for these recordings. Both loop sources use the same stationary interval. The runtime power presentation changes level and blend; it does not claim an authentic measured throttle or RPM transition.

## Profile mapping

The table gives each shipped aircraft source. Profile-specific excerpt placement, gentle bandpass and stereo balance create the individual edits at 1.0 speed. There are no secondary sources, artificial tonal layers, pitch shifts or Doppler edits.

| Aircraft | Recorded source | Match scope |
| --- | --- | --- |
| `ca-43` | `f16-start` | F-16 low-bypass turbofan startup and stationary run used as a family interpretation. This is not a verified recording of this fictional engine or its visual counterpart. |
| `sf-25` | `f16-start` | F-16 low-bypass turbofan startup and stationary run used as a family interpretation. This is not a verified recording of this fictional engine or its visual counterpart. |
| `ca-29` | `f16-start` | F-16 low-bypass turbofan startup and stationary run used as a family interpretation. This is not a verified recording of this fictional engine or its visual counterpart. |
| `sf-61` | `f16-start` | F-16 low-bypass turbofan startup and stationary run used as a family interpretation. This is not a verified recording of this fictional engine or its visual counterpart. |
| `ca-18` | `f16-start` | F-16 low-bypass turbofan startup and stationary run used as a family interpretation. This is not a verified recording of this fictional engine or its visual counterpart. |
| `ca-36` | `f16-start` | F-16 low-bypass turbofan startup and stationary run used as a family interpretation. This is not a verified recording of this fictional engine or its visual counterpart. |
| `ca-17` | `f16-start` | F-16 low-bypass turbofan startup and stationary run used as a family interpretation. This is not a verified recording of this fictional engine or its visual counterpart. |
| `ca-22` | `f16-start` | Recorded F-16 startup and stationary run used for the light-fighter interpretation. The fictional engine and exact installed source-engine suffix are not verified matches. |
| `ca-47` | `f16-start` | F-16 low-bypass turbofan startup and stationary run used as a family interpretation. This is not a verified recording of this fictional engine or its visual counterpart. |
| `ca-24` | `f16-start` | F-16 low-bypass turbofan startup and stationary run used as a family interpretation. This is not a verified recording of this fictional engine or its visual counterpart. |
| `sf-52` | `f16-start` | F-16 low-bypass turbofan startup and stationary run used as a family interpretation. This is not a verified recording of this fictional engine or its visual counterpart. |
| `if-31` | `f16-start` | F-16 low-bypass turbofan startup and stationary run used as a family interpretation. This is not a verified recording of this fictional engine or its visual counterpart. |
| `ga-10` | `a10-start` | Recorded A-10 startup/preflight and stationary run. Startup boundaries are caption-supported and have not been aligned by listening. |
| `sa-34` | `f16-start` | F-16 low-bypass turbofan startup and stationary run used as a family interpretation. This is not a verified recording of this fictional engine or its visual counterpart. |
| `sa-15` | `f16-start` | F-16 low-bypass turbofan startup and stationary run used as a family interpretation. This is not a verified recording of this fictional engine or its visual counterpart. |
| `aew-12` | `a10-start` | A-10 high-bypass turbofan startup/preflight and stationary run used as a broad family interpretation. This is not a recording of the corresponding transport, reconnaissance or experimental engine. |
| `aew-8` | `a10-start` | A-10 high-bypass turbofan startup/preflight and stationary run used as a broad family interpretation. This is not a recording of the corresponding transport, reconnaissance or experimental engine. |
| `ea-24` | `f16-start` | F-16 low-bypass turbofan startup and stationary run used as a family interpretation. This is not a verified recording of this fictional engine or its visual counterpart. |
| `sb-2` | `f16-start` | F-16 low-bypass turbofan startup and stationary run used as a family interpretation. This is not a verified recording of this fictional engine or its visual counterpart. |
| `sb-52` | `f16-start` | F-16 low-bypass turbofan startup and stationary run used as a family interpretation. This is not a verified recording of this fictional engine or its visual counterpart. |
| `sb-16` | `f16-start` | F-16 low-bypass turbofan startup and stationary run used as a family interpretation. This is not a verified recording of this fictional engine or its visual counterpart. |
| `at-46` | `a10-start` | A-10 high-bypass turbofan startup/preflight and stationary run used as a broad family interpretation. This is not a recording of the corresponding transport, reconnaissance or experimental engine. |
| `ta-17` | `a10-start` | A-10 high-bypass turbofan startup/preflight and stationary run used as a broad family interpretation. This is not a recording of the corresponding transport, reconnaissance or experimental engine. |
| `tr-9` | `f16-start` | F-16 low-bypass turbofan startup and stationary run used as a family interpretation. This is not a verified recording of this fictional engine or its visual counterpart. |
| `uca-47` | `f16-start` | F-16 low-bypass turbofan startup and stationary run used as a family interpretation. This is not a verified recording of this fictional engine or its visual counterpart. |
| `uca-58` | `a10-start` | A-10 high-bypass turbofan startup/preflight and stationary run used as a broad family interpretation. This is not a recording of the corresponding transport, reconnaissance or experimental engine. |
| `ura-4` | `a10-start` | A-10 high-bypass turbofan startup/preflight and stationary run used as a broad family interpretation. This is not a recording of the corresponding transport, reconnaissance or experimental engine. |
| `xuca-99` | `f16-start` | F-16 low-bypass turbofan startup and stationary run used as a family interpretation. This is not a verified recording of this fictional engine or its visual counterpart. |
| `acf-01` | `a10-start` | A-10 high-bypass turbofan startup/preflight and stationary run used as a broad family interpretation. This is not a recording of the corresponding transport, reconnaissance or experimental engine. |
| `acf-02` | `a10-start` | A-10 high-bypass turbofan startup/preflight and stationary run used as a broad family interpretation. This is not a recording of the corresponding transport, reconnaissance or experimental engine. |
| `xsf-90` | `f16-start` | F-16 low-bypass turbofan startup and stationary run used as a family interpretation. This is not a verified recording of this fictional engine or its visual counterpart. |
| `xsb-07` | `a10-start` | A-10 high-bypass turbofan startup/preflight and stationary run used as a broad family interpretation. This is not a recording of the corresponding transport, reconnaissance or experimental engine. |
| `xsf-92` | `f16-start` | F-16 low-bypass turbofan startup and stationary run used as a family interpretation. This is not a verified recording of this fictional engine or its visual counterpart. |
| `ca-43m` | `f16-start` | F-16 low-bypass turbofan startup and stationary run used as a family interpretation. This is not a verified recording of this fictional engine or its visual counterpart. |
| `ca-43r` | `f16-start` | F-16 low-bypass turbofan startup and stationary run used as a family interpretation. This is not a verified recording of this fictional engine or its visual counterpart. |
| `ca-43m-voss` | `f16-start` | F-16 low-bypass turbofan startup and stationary run used as a family interpretation. This is not a verified recording of this fictional engine or its visual counterpart. |
| `ca-29n` | `f16-start` | F-16 low-bypass turbofan startup and stationary run used as a family interpretation. This is not a verified recording of this fictional engine or its visual counterpart. |
| `ca-29d` | `f16-start` | F-16 low-bypass turbofan startup and stationary run used as a family interpretation. This is not a verified recording of this fictional engine or its visual counterpart. |
| `xsf-61` | `f16-start` | F-16 low-bypass turbofan startup and stationary run used as a family interpretation. This is not a verified recording of this fictional engine or its visual counterpart. |
| `sf-61m` | `f16-start` | F-16 low-bypass turbofan startup and stationary run used as a family interpretation. This is not a verified recording of this fictional engine or its visual counterpart. |
| `sf-25k` | `f16-start` | F-16 low-bypass turbofan startup and stationary run used as a family interpretation. This is not a verified recording of this fictional engine or its visual counterpart. |
| `ca-18m` | `f16-start` | F-16 low-bypass turbofan startup and stationary run used as a family interpretation. This is not a verified recording of this fictional engine or its visual counterpart. |
| `ea-ca-36` | `f16-start` | F-16 low-bypass turbofan startup and stationary run used as a family interpretation. This is not a verified recording of this fictional engine or its visual counterpart. |
| `ah-64` | `hh60-start` | Black Hawk T700-family startup and stationary rotor recording used as a family interpretation. This is not an Apache-specific recording; rotor and airframe acoustics differ. |
| `uh-60` | `hh60-start` | Recorded HH-60 Black Hawk startup and stationary run; the MEDEVAC source variant may differ from this UH-60 model. |
| `uca-9` | `mq9-preflight` | Recorded MQ-9 startup and stationary run. This matches the real source aircraft type used for the turboprop interpretation. |
| `uca-21` | `rq21-start` | Recorded RQ-21A startup and stationary run; exact engine subtype is not independently identified. |

### Specific recordings not established

A suitable startup interval was not established for the F-15, F-22, F-35, C-17, KC-46, B-2, B-52 or Apache during this pass. Candidate preflight videos are not automatically treated as engine-start evidence. In particular:

- [Apache B-roll957605](https://www.dvidshub.net/video/957605/ah64-apache-b-roll) shows a stopped rotor during preparation and then cuts to flight; that cut was not used as a startup.
- [MQ-9 “Engines up”928003](https://www.dvidshub.net/video/928003/engines-up) includes towing, ground-power equipment and taxi. The longer MQ-9 source141870 supplied the verified propeller transition instead.
- [C-17 B-roll842153](https://www.dvidshub.net/video/842153/b-roll-ten-pittsburgh-c-17-globemaster-iii-clips-aircraft-taxiing-apron-before-takeoff) describes preparation for engine starting but did not provide a clearly established full transition in the reviewed frames.
- [C-5M engine-start927908](https://www.dvidshub.net/video/927908/c-5m-super-galaxy-engine-start) is a short edited package. It was not stretched or labelled as a complete start.
- [NASA F-15D preflight1015181](https://www.dvidshub.net/video/1015181), [F-22 preflight150156](https://www.dvidshub.net/video/150156/f-22-raptor-b-roll), and [F-35 preflight757015](https://www.dvidshub.net/video/757015/pilot-step-and-launch) were retained as research candidates; no unverified event timing was added to the shipped source set.

These are source-availability and verification limits. A shared family source is disclosed as an interpretation rather than presented as the missing exact aircraft recording.

## Encoding and playback structure

The builder reads checksum-verified local sources and decodes only the selected bounds to 44.1kHz stereo PCM. It preserves the startup temporal envelope except for a whole-excerpt gain/peak constraint, modest bandpass/stereo edit and 25 ms endpoint fades. There is no per-window gain levelling of the startup.

Each aircraft file contains its variable-duration one-shot startup, a short gap, an 8-second stationary loop and an 11-second stationary presentation loop. The loops use 650 ms correlation-aware crossfades and 120 ms circular guards. MP3 output is 160 kbit/s with gapless metadata. Each encoded file is decoded again before acceptance. The per-profile `segments` object gives output offsets and durations; the source regions use start/end bounds.

| Source group | Startup duration | Complete decoded bank duration |
| --- | ---: | ---: |
| `f16-start` | 34.25s | 53.85s |
| `a10-start` | 53.5s | 73.1s |
| `hh60-start` | 42.25s | 61.85s |
| `mq9-preflight` | 40s | 59.6s |
| `rq21-start` | 8.25s | 27.85s |

The longest startup is 53.5 seconds and the longest complete bank is 73.1 seconds. Decoded PCM memory therefore depends on the number of cached files and their durations; the runtime owns the cache policy. The 17 existing ground-vehicle files remain outside this recipe. The builder verifies their hashes before and after generation.

## Rebuild and technical checks

Place the exact selected source files outside the website and run:

```sh
python3 tools/build-engine-audio.py --source-dir /path/to/verified-startup-sources
node tools/engine-audio-check.mjs
```

The build requires `ffmpeg`, `numpy` and `scipy`. It performs no network downloads. It writes the 47 aircraft MP3s, aircraft fields in `data/engines.js`, and the engine manifest, while preserving the other 17 files. Source SHA256 checking, full output decoding, unique file hashes, finite samples, segment metrics and unchanged ground hashes are part of the build acceptance path.

Per-output RMS, peaks, six spectral-band fractions, boundary-step ratios, exact source positions and MP3/decoded-PCM hashes are retained in the manifest. These numerical checks establish technical properties; they do not replace listening or prove perceptual distinctness.

## Rights and attribution

The governing terms are the [DVIDS copyright and restrictions](https://www.dvidshub.net/about/copyright), checked against each selected item’s own public-domain notice. No source agency or service endorses Horizon of Aces. The appearance of U.S. Department of Defense visual information does not imply or constitute DoD endorsement. The original source videos are not bundled with the website.
