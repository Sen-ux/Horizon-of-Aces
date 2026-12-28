#!/usr/bin/env python3
"""Build the gun preview bank from the credited, locally supplied B-roll files.

No network or sound synthesis is used. Requires Python 3, numpy, scipy and ffmpeg.
See docs/GUN_AUDIO_SOURCES.md for source pages, filenames, review and limitations.
"""
import argparse
import hashlib
import json
import math
import subprocess
import wave
from pathlib import Path

import numpy as np
from scipy.signal import butter, resample_poly, sosfilt

RATE = 44100
ROOT = Path(__file__).resolve().parents[1]
SOURCES = {
    "bench20": {
        "input": "test-20mm.mp4",
        "title": "20-mm A-10 Test Fire",
        "url": "https://www.dvidshub.net/video/593484/20-mm-10-test-fire",
        "media": "https://d34w7g4gy10iej.cloudfront.net/video/1804/DOD_105490434/DOD_105490434-1024x576-1769k.mp4",
        "creator": "Airman 1st Class Cole Benjamin, 2D Audiovisual Squadron",
        "date": "2016-05-11", "virin": "180409-F-IS508-001",
        "sha256": "035d98f6f52cca7d993cec8561fdf38f09340efece15616f305fc7d3893c3535",
        "identity": "20 mm six-barrel rotary bench firing. The source's A-10 title is retained verbatim, not treated as a reliable aircraft identification.",
    },
    "bench30": {
        "input": "test-30mm.mp4",
        "title": "A-10 30-mm Test Fire",
        "url": "https://www.dvidshub.net/video/593485/10-30-mm-test-fire",
        "media": "https://d34w7g4gy10iej.cloudfront.net/video/1804/DOD_105490450/DOD_105490450-1024x576-1769k.mp4",
        "creator": "Airman 1st Class Cole Benjamin, 2D Audiovisual Squadron",
        "date": "2016-05-04", "virin": "180409-F-IS508-002",
        "sha256": "3b9a3e80f47b8301e17d2de4b09758d29e49829870543ed359703d7c098ba353",
        "identity": "A-10 30 mm rotary cannon bench firing, used as the seven-barrel family reference.",
    },
    "f35": {
        "input": "f35.mp4",
        "title": "F-35A perform strafe run (B-Roll)",
        "url": "https://www.dvidshub.net/video/621072/f-35a-perform-strafe-run-b-roll",
        "media": "https://d34w7g4gy10iej.cloudfront.net/video/1808/DOD_105955080/DOD_105955080-1024x576-1769k.mp4",
        "creator": "Jon Zanone, 2D Audiovisual Squadron",
        "date": "2018-08-13", "virin": "180813-F-PO690-1602",
        "sha256": "970d7b6b4a6122aa51145e6a69430353daa2a6585cdca70f6a91ef8e4c7524e8",
        "identity": "F-35A four-barrel cannon strafe recorded from the ground, including some aircraft and outdoor sound.",
    },
    "apache": {
        "input": "apache-japan.mp4",
        "title": "Rising Thunder 21 Japanese Gunnery Table B-Roll",
        "url": "https://www.dvidshub.net/video/823876/rising-thunder-21-japanese-gunnery-table-b-roll",
        "media": "https://d34w7g4gy10iej.cloudfront.net/video/2112/DOD_108712625/DOD_108712625.mp4",
        "creator": "Capt. Kyle Abraham, 16th Combat Aviation Brigade",
        "date": "2021-12-03", "virin": "211203-A-OE827-562",
        "sha256": "6e3af5362ce87c03c47218c06095e5668b35cfd4f4719087b6a5b18be4150290",
        "identity": "AH-64 30 mm chain gun firing. Individual recorded reports are also edited into explicitly fictional single, revolver and twin-barrel rhythms.",
    },
}


def sha(path):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def decode(path):
    data = subprocess.check_output([
        "ffmpeg", "-v", "error", "-i", str(path), "-vn", "-ac", "1",
        "-ar", str(RATE), "-f", "f32le", "-",
    ])
    return np.frombuffer(data, dtype="<f4").astype(np.float64)


def crop(data, start, end):
    return data[round(start * RATE):round(end * RATE)].copy()


def filter_audio(data, high=100, low=14000):
    data = sosfilt(butter(2, high, btype="highpass", fs=RATE, output="sos"), data)
    return sosfilt(butter(2, low, btype="lowpass", fs=RATE, output="sos"), data)


def fade(data, attack=.003, release=.22):
    data = data.copy()
    a, b = min(len(data), round(attack * RATE)), min(len(data), round(release * RATE))
    if a > 1:
        data[:a] *= np.linspace(0, 1, a) ** 1.5
    if b > 1:
        data[-b:] *= np.linspace(1, 0, b) ** 1.5
    return data


def speed(data, factor):
    # A documented sample edit: this changes pitch and time together, without
    # replacing any recorded material with oscillators or generated noise.
    n = round(factor * 1000)
    common = math.gcd(1000, n)
    return resample_poly(data, 1000 // common, n // common)


def sequence(data, cadence, pitch=1):
    # Five distinct reports from the clearly spaced 2.70–4.62 s firing sequence.
    # Their original echo is retained and gently truncated before the next shot.
    starts = [2.696, 2.798, 2.894, 3.084, 3.273]
    takes = [speed(fade(crop(data, t, t + .088), .001, .015), pitch) for t in starts]
    length = 1.52
    out = np.zeros(round((length + .4) * RATE))
    for index in range(round(length * cadence)):
        take = takes[index % len(takes)]
        at = round(index / cadence * RATE)
        out[at:at + len(take)] += take * [1, .91, .97, .88, .95][index % 5]
    # The last real report's longer decay, taken after the original burst ended.
    last = speed(fade(crop(data, 4.610, 4.930), .001, .12), pitch)
    at = round(length * RATE)
    out[at:at + min(len(last), len(out) - at)] += last[:len(out) - at] * .8
    return fade(out, .001, .12), starts


def write_audio(path, data):
    if not np.isfinite(data).all() or not np.any(data):
        raise ValueError("Invalid source audio: " + str(path))
    data = data - np.mean(data)
    peak = np.max(np.abs(data))
    rms = np.sqrt(np.mean(data * data))
    data *= min(.84 / peak, .17 / max(rms, .000001))
    # Keep both endpoints exactly silent after DC correction.
    data = fade(data, .0005, .001)
    pcm = np.rint(data * 32767).astype("<i2")
    with wave.open(str(path), "wb") as stream:
        stream.setnchannels(1)
        stream.setsampwidth(2)
        stream.setframerate(RATE)
        stream.writeframes(pcm.tobytes())
    return {
        "duration": round(len(data) / RATE, 5), "sampleRate": RATE,
        "peak": round(float(np.max(np.abs(pcm))) / 32767, 5),
        "rms": round(float(np.sqrt(np.mean((pcm.astype(float) / 32767) ** 2))), 5),
        "bytes": path.stat().st_size, "sha256": sha(path),
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source-dir", type=Path, required=True)
    parser.add_argument("--output", type=Path, default=ROOT / "assets/audio/guns")
    args = parser.parse_args()
    # Validate all inputs before changing any output; source clips are not shipped.
    for source in SOURCES.values():
        source_path = args.source_dir / source["input"]
        if not source_path.is_file():
            parser.error("Missing source file: " + str(source_path))
        actual = sha(source_path)
        if actual != source["sha256"]:
            parser.error(
                f"Source checksum mismatch for {source_path}. "
                f"Expected {source['sha256']}; received {actual}. "
                "Obtain the exact playback file listed in docs/GUN_AUDIO_SOURCES.md "
                f"from {source['url']}. No outputs were changed."
            )
    decoded = {name: decode(args.source_dir / item["input"]) for name, item in SOURCES.items()}
    args.output.mkdir(parents=True, exist_ok=True)
    bank = {}

    def put(key, data, source, processing, segments, **details):
        file = key + ".wav"
        bank[key] = {
            "file": file, "source": source, "processing": processing,
            "segments": segments, **details,
            **write_audio(args.output / file, data),
        }

    rotary20 = fade(filter_audio(crop(decoded["bench20"], 4.385, 6.785)), .004, .46)
    put("rotary-six-27", rotary20, "bench20",
        "Contiguous recorded firing and decay; 100 Hz high-pass, 14 kHz low-pass, fades and level normalization. Representative six-barrel sound; source is 20 mm, fictional label is 27 mm.",
        [[4.385, 6.785]], adapted=True)
    put("rotary-six-30", fade(speed(rotary20, .9), .004, .30), "bench20",
        "Same credited 20 mm firing take, replayed at 0.90 speed for the fictional 30 mm six-barrel family. No claim to be a separate 30 mm gun recording.",
        [[4.385, 6.785]], adapted=True, speed=.9)
    put("rotary-seven", fade(filter_audio(crop(decoded["bench30"], 9.545, 11.945)), .004, .38), "bench30",
        "Contiguous A-10 30 mm firing and decay; 100 Hz high-pass, 14 kHz low-pass, fades and level normalization. Representative seven-barrel sound for the fictional 40 mm gun.",
        [[9.545, 11.945]], adapted=True)
    put("rotary-four", fade(filter_audio(crop(decoded["f35"], 17.740, 20.140), 180, 13000), .006, .55), "f35",
        "Contiguous F-35A strafe sound; 180 Hz high-pass, 13 kHz low-pass, fades and level normalization. The field recording retains some aircraft noise. Representative four-barrel sound for the fictional 27 mm gun.",
        [[17.740, 20.140]], adapted=True)

    chain = filter_audio(decoded["apache"], 180, 13000)
    put("chain-30", fade(crop(chain, 2.686, 4.950), .002, .23), "apache",
        "Original contiguous AH-64 chain-gun burst and decay, with its recorded cadence; 180 Hz high-pass, 13 kHz low-pass, fades and level normalization.",
        [[2.686, 4.950]], adapted=False)
    for key, cadence, pitch in [
        ("single-30", 19, 1), ("single-35", 16, .91),
        ("revolver-27", 28, 1.06), ("revolver-30", 25, 1), ("revolver-35", 23, .93),
        ("twin-27", 34, 1.03),
    ]:
        data, starts = sequence(chain, cadence, pitch)
        put(key, data, "apache",
            "Five recorded AH-64 reports resequenced into a fictional firing rhythm, plus the final report's recorded decay. This is an adaptation, not a recording of a real gun of the named mechanism/calibre.",
            [[t, round(t + .088, 3)] for t in starts] + [[4.610, 4.930]],
            adapted=True, editedReportsPerSecond=cadence, speed=pitch)

    sources = {name: {**item, "sha256": sha(args.source_dir / item["input"]),
                      "licence": "DVIDS item marked PUBLIC DOMAIN",
                      "category": "B-Roll"} for name, item in SOURCES.items()}
    manifest = {
        "formatVersion": 1, "reviewed": "2026-12-28",
        "notice": "The appearance of U.S. Department of War (DoW) visual information does not imply or constitute DoW endorsement.",
        "review": "Official source metadata, firing frames and waveforms reviewed. Selected from natural-sound B-roll, not music edits. Auditory acceptance could not be performed in the agent environment; no claim of a completed listening review is made.",
        "sources": sources, "families": bank,
    }
    (args.output / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n")
    for name, item in bank.items():
        print(f"{name:18s} {item['duration']:.3f}s  peak={item['peak']:.3f}  rms={item['rms']:.3f}  {item['bytes']} bytes")
    print(f"Wrote {len(bank)} recorded previews ({sum(x['bytes'] for x in bank.values()):,} bytes).")


if __name__ == "__main__":
    main()
