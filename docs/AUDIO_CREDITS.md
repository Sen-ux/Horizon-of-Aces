# Audio sources and credits

Updated 28 December 2026 for the startup, weapon-calibre and aircraft-access corrections.

## Aircraft engines

The 47 aircraft profiles use real recorded startup excerpts followed by stationary running loops. A startup plays once at its original speed. Its final portion crossfades into the idle loop; the power control then blends stationary running excerpts. No aircraft path adds an oscillator, synthetic howl, flyby or Doppler pitch ramp. Changing the power control does not restart the startup recording.

The source bank covers aircraft engine families. Several fictional aircraft share a real source family, with individual excerpt positions and modest microphone-style tonal edits. These are not 47 independently recorded exact engines. The attack-helicopter profile, in particular, uses a documented T700-family helicopter source rather than claiming to be an Apache recording. The source report states each limitation.

[ENGINE_AUDIO_UPDATE.md](ENGINE_AUDIO_UPDATE.md) lists the source pages, contributors, licences, selected startup windows and full profile mapping. The [engine manifest](../assets/audio/engines/manifest.json) pins the inputs and outputs, timestamps, original playback speed, measured loop seams and decoded PCM hashes. Segment offsets are supplied by each profile; the former fixed 19.48-second loop-only layout no longer applies to aircraft.

Startup cancellation, navigation and aircraft switching stop both the one-shot source and any loops scheduled to start later. Hidden tabs suspend the audio clock. Aircraft audio is loaded on demand, and the decoded cache has a 64 MiB retention budget and six-entry ceiling; an active voice can retain its own buffer outside that cache. Revisioned URLs prevent the old running-only clips being reused from cache.

## Guns and cannons

The owner approved aligning the fictional gun specifications and displayed barrel counts with real weapon families. Gun previews now use contiguous recorded shots or bursts at their original speed. The bank contains seven playable recording families: M61-type 20 mm rotary, GAU-22 25 mm rotary, GAU-8 30 mm rotary, M230 30 mm chain, M2 12.7 mm machine gun, M256-family 120 mm tank gun and M777 155 mm howitzer.

Seventeen of 38 mapped records have a supported recording. Twenty-one records remain explicitly unavailable because a usable recording of their correct calibre and mechanism has not been verified. Their visual inspection and firing previews remain available. The site does not turn an Apache report into a revolver or a single-barrel aircraft cannon by repeating or retiming it, does not pitch-shift a 20 mm recording into a different calibre, and does not silently play a generic motor effect for an unmapped gun.

[GUN_AUDIO_SOURCES.md](GUN_AUDIO_SOURCES.md) gives the complete source and availability table. The [gun manifest](../assets/audio/guns/manifest.json) and [catalogue](../tools/gun-audio-catalog.json) provide the per-record mapping, source timestamps, file hashes and reasons for missing audio. Recorded previews retain their field acoustics and bypass the artificial reverb used for unrelated fictional effects.

## Retained ground-vehicle sound bank

The 17 ground-vehicle recordings remain the previously authored mixes. They
combine licensed machinery recordings with the legacy designed drive layer.
The third segment starts at 19.60 seconds and lasts 12 seconds. It is available
only to the legacy bank, not the new recorded aircraft profiles.

The source table below is retained from the earlier credits and filtered to the
current ground bank. The originals were accessed through the ESC-50 dataset
(Karol J. Piczak), whose records identify individual clip licences. Each clip
retains its author's licence; the dataset's collection terms are separate.

| Recording | Author | Licence | Ground vehicles |
| --- | --- | --- | --- |
| [idle truck.flac](https://www.freesound.org/people/Corsica_S/sounds/22882/) | Corsica_S | CC BY | SAM-12 |
| [Bobcat idling 080320.wav](https://www.freesound.org/people/BoilingSand/sounds/50661/) | BoilingSand | CC BY | ARV-21, IFV-30 |
| [1951 Mercury-Turnover and Cold Start.wav](https://www.freesound.org/people/lonemonk/sounds/62565/) | lonemonk | CC BY | SPG-61 |
| [Diesel Electric.wav](https://www.freesound.org/people/Benboncan/sounds/70300/) | Benboncan | CC BY | MBT-14, SAM-40 |
| [samurai_engine.wav](https://www.freesound.org/people/Corsica_S/sounds/106014/) | Corsica_S | CC BY | MCV-7 |
| [samurai_tailpipe.wav](https://www.freesound.org/people/Corsica_S/sounds/106015/) | Corsica_S | CC BY | IFV-30 |
| [Diesel Truck Idling Front.wav](https://www.freesound.org/people/ibirdfilm/sounds/128160/) | ibirdfilm | CC0 | APC-18, MRL-24, SPA-35 |
| [Car Engine Idling.wav](https://www.freesound.org/people/jpkweli/sounds/154758/) | jpkweli | CC0 | SPA-35 |
| [Diesel Engine Rattle.wav](https://www.freesound.org/people/Stevious42/sounds/259622/) | Stevious42 | CC BY | MRL-24, SAM-40 |
| [engine2_idle_loop2.wav](https://www.freesound.org/people/ReadeOnly/sounds/186936/) | ReadeOnly | CC0 | LT-11 |
| [engine3_idle_loop.wav](https://www.freesound.org/people/ReadeOnly/sounds/186940/) | ReadeOnly | CC0 | IFV-42 |
| [Diesel_start_idle2.wav](https://www.freesound.org/people/phenoxy/sounds/195451/) | phenoxy | CC BY | MBT-14, SAM-6 |
| [big crane idle ](https://www.freesound.org/people/Yuval/sounds/209992/) | Yuval | CC BY | SPG-61 |
| [big crane idle ](https://www.freesound.org/people/Yuval/sounds/209992/) | Yuval | CC BY | ARV-21, MBT-27 |
| [Idle and Rev - Engine.wav](https://www.freesound.org/people/wikusv/sounds/232272/) | wikusv | CC BY | MBT-90, SAM-12 |
| [Car Engine.wav](https://www.freesound.org/people/ceberation/sounds/235507/) | ceberation | CC BY | MCV-7 |
| [Chrysler Start and Idle (Exhaust perspective)](https://www.freesound.org/people/lonemonk/sounds/240671/) | lonemonk | CC BY | MBT-90 |
| [Diesel-drive2.wav](https://www.freesound.org/people/fastson/sounds/243773/) | fastson | CC0 | MBT-27 |
| [Diesel-drive2.wav](https://www.freesound.org/people/fastson/sounds/243773/) | fastson | CC0 | APC-18, IFV-42 |
| [Diesel-drive.wav](https://www.freesound.org/people/fastson/sounds/243783/) | fastson | CC0 | LT-11, MBT-81, SAM-6, UGV-8 |
| [Jet Plane 5](https://www.freesound.org/people/cliftonmcarlson/sounds/251963/) | cliftonmcarlson | CC BY | MBT-81 |

Licence references: [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)
and [Creative Commons attribution licences](https://creativecommons.org/licenses/).
The earlier ESC-50 metadata identified CC BY without a version. The linked
original recording pages govern the exact terms. All retained clips were edited.
Before commercial reuse, review those original licences and the dataset's
separate non-commercial collection terms; the current source records do not
relabel the collection as freely commercially redistributable.

## Other previews and verification

Missile, explosion, electronic and fictional-energy effect previews retain the archive's prior sound design. Explicit gun and cannon records use the recorded-or-unavailable path described above. Unrelated sealed parts without an assigned sound have silent visual previews.

Engine and effects volume controls share the master mute. Fetch/decode failures can be retried, stale requests cannot replace a later selection, and stopping or hiding a preview cancels pending playback. Source-file checksums, PCM decoding, finite sample levels, loop bounds, lifecycle tests and the production model geometry are checked separately.

The development model cannot hear the Video Tool's audio stream. Its source review uses original publication descriptions, visible events, waveform/PCM measurements and exact timestamps; this is not a claim of subjective listening acceptance. The local Chromium wrapper has no browser executable, so a native browser audio test could not run in this environment. These limits are retained in the source-specific reports.
