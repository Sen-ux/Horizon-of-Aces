# Environmental ambience

Added 28 December 2026 for the interactive vehicle environments.

These four sound beds were generated with OpenAI Sound specifically for Horizon of Aces. They are original non-musical sound design, not historical field recordings. No third-party recording, soundtrack or identifiable spoken dialogue was supplied as a generation reference. The existing music playlist and vehicle-engine recordings remain separate and retain their existing credits.

| Site asset | Intended environment and sound sources |
| --- | --- |
| `assets/audio/ambience/airfield.mp3` | Open apron: light wind, distant ground-support machinery and sparse distant birds |
| `assets/audio/ambience/hangar.mp3` | Indoor inspection space: ventilation, distant workshop room tone and spacious reverberation |
| `assets/audio/ambience/sea.mp3` | Open water: maritime wind, gentle waves and water against a hull |
| `assets/audio/ambience/altitude.mp3` | Above the clouds: restrained airflow with slow turbulence |

## Preparation

Each generated source was 24 seconds of stereo PCM at 48 kHz. The original WAV and matching continuation file were retained privately. The website exports remove DC offset, overlap the final and initial 1.5 seconds with an equal-power crossfade, and normalise the result to a consistent background level. Each MP3 loop is 22.5 seconds, stereo, 48 kHz, encoded at 128 kbit/s and approximately 353 KiB. The four exports total 1,444,016 bytes.

The decoded MP3s measure approximately −24.44 dBFS RMS, with peaks between −11.06 and −7.68 dBFS and no clipped samples. Decoding, duration, levels and one-second signal windows were checked. Audio input was unavailable to the review model, so these measurements do not constitute an auditory review of timbre, content or the loop join.

## Playback

`js/ambience.js` supplies `window.Ambient`. The viewer calls `Ambient.enter({environment})` after a scene is ready and `Ambient.stop({immediate:true})` when it closes or fails. An optional `interior:true` selects indoor room tone, and `enabled:false` disables the scene bed.

The controller uses a single Web Audio context and a bounded four-buffer cache. Scene changes crossfade between voices. The volume defaults to 28%, is saved separately as `ambience-vol`, and obeys the master sound switch. It reduces ambience to 62% of that level while a foreground vehicle engine is running. Hiding the page suspends the context; returning resumes the same loop when the viewer is still open. Closing cancels outstanding loads and disconnects voices so late downloads cannot restart sound.

The first playback waits for a trusted interaction and the browser's audio permission. Repeated entry into the same sound environment does not restart the loop. Shiosaki blends a quiet water bed into its apron ambience. The inspection studio uses subdued hangar room tone. The space environment remains silent.

Source and controller checks do not establish physical-device audio behaviour or listening quality. The controller's twelve focused checks cover gesture gating, relative asset selection, same-scene continuity, crossfades, master mute, independent volume, engine ducking, visibility, pending-load cancellation, silence in space, coastal blending, load failures and cleanup.
