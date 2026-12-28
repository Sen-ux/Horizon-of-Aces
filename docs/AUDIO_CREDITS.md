# Audio sources and credits

Updated 28 December 2026.

## Aircraft engines

All **47 aircraft** now use individually edited real aircraft recordings. The
bank draws from **11 official DVIDS B-roll records**, each marked public domain
on its source page. Every aircraft has its own idle and higher-power loop mix.
The aircraft paths no longer use the old synthesized wail or generated tonal
layers.

These are authored interpretations for fictional aircraft. Several profiles
share a real recording as an ingredient, with different source pairings, edit
windows, tonal balance, rates and proportions. They are not 47 independently
recorded exact real-world engines. File and decoded-audio checks confirm that
no two delivered aircraft files are identical; listening is still needed to
judge perceptual distinctness.

[ENGINE_AUDIO_UPDATE.md](ENGINE_AUDIO_UPDATE.md) lists every source page,
creator, recording identity, licence notice and aircraft mapping. The
[machine-readable manifest](../assets/audio/engines/manifest.json) records edit
intervals, processing, file and decoded-PCM hashes, levels and loop checks. The
builder and its profile recipes are under `tools/`.

Aircraft files are stereo 44.1 kHz MP3s, 19.48 seconds long. The player crossfades
these loop regions as engine speed changes:

| Region | Start | Length |
| --- | ---: | ---: |
| Idle | 0.12 seconds | 8 seconds |
| Higher power | 8.36 seconds | 11 seconds |

Each region has a 0.12-second cyclic guard. Aircraft fetch URLs carry the new
recorded-bank revision so cached old files are not reused. The player also
explicitly prevents recorded profiles from constructing the legacy third voice.

## Aircraft guns

Eleven local PCM previews cover **30 aircraft gun records and two aircraft
armament records**. They use four official public-domain B-roll recordings.
One catalogue entry is a direct type/family match; the other 31 are documented
adaptations for fictional calibres or mechanisms. This includes sample-based
single, revolver and twin rhythms, rather than unsupported claims of exact
recordings of those real mechanisms.

[GUN_AUDIO_SOURCES.md](GUN_AUDIO_SOURCES.md) gives the complete mapping, source
credits, edit details and the distinction between recorded source and fictional
interpretation. The [gun manifest](../assets/audio/guns/manifest.json) records
the same provenance with PCM measurements and hashes. Aircraft previews never
fall back to the old procedural gun howl when a recording fails to load.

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

Ground guns and non-gun effects retain the existing procedural sound design.
Engines and effects have independent volume controls under the shared master
mute. Navigation and explicit stops invalidate pending requests; hidden tabs suspend
playback. Late asynchronous completions cannot take over a newer viewer session.

The source reports distinguish decode, level, loop, waveform and runtime checks
from subjective listening. A native browser listening review was unavailable
in the development environment, so an inaudible join or an exact perceived
match to a real engine or weapon is not claimed.
