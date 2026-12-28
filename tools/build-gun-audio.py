#!/usr/bin/env python3
"""Build native gun previews from credited local recordings.

No networking, pitch shifts, time stretching, shot sequencing or synthesis.
Requires Python 3, NumPy, SciPy and FFmpeg. The source catalog is the single
source of truth for the manifest and the generated runtime profile block.
"""
import argparse
import hashlib
import json
import re
import subprocess
import wave
from pathlib import Path

import numpy as np
from scipy.signal import butter, sosfilt

RATE = 44100
ROOT = Path(__file__).resolve().parents[1]
CATALOG = ROOT / "tools/gun-audio-catalog.json"
BEGIN = "/* BEGIN GENERATED GUN CATALOG */"
END = "/* END GENERATED GUN CATALOG */"


def sha(path):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def decode(path):
    data = subprocess.check_output([
        "ffmpeg", "-v", "error", "-i", str(path), "-vn", "-ac", "1",
        "-ar", str(RATE), "-f", "f32le", "-",
    ])
    return np.frombuffer(data, dtype="<f4").astype(np.float64)


def fade(data, attack=.003, release=.22):
    data = data.copy()
    a = min(len(data), round(attack * RATE))
    b = min(len(data), round(release * RATE))
    if a > 1:
        data[:a] *= np.linspace(0, 1, a) ** 1.5
    if b > 1:
        data[-b:] *= np.linspace(1, 0, b) ** 1.5
    return data


def prepare(data, item):
    start, end = item["segment"]
    if not 0 <= start < end <= len(data) / RATE:
        raise ValueError("Source interval outside recording: " + str(item))
    data = data[round(start * RATE):round(end * RATE)].copy()
    high, low = item["filterHz"]
    data = sosfilt(butter(2, high, btype="highpass", fs=RATE, output="sos"), data)
    data = sosfilt(butter(2, low, btype="lowpass", fs=RATE, output="sos"), data)
    return fade(data, *item["fadeSeconds"])


def write_audio(path, data):
    if not np.isfinite(data).all() or not np.any(data):
        raise ValueError("Invalid source audio: " + str(path))
    data = data - np.mean(data)
    peak = np.max(np.abs(data))
    rms = np.sqrt(np.mean(data * data))
    data *= min(.84 / peak, .17 / max(rms, .000001))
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


def public_profiles(catalog):
    profiles = {}
    for key, item in catalog["profiles"].items():
        rec = {k: item[k] for k in ["weapon", "calibreMm", "mechanism", "barrels"]}
        rec.update({"family": key, "available": bool(item.get("source")), "adapted": False})
        if rec["available"]:
            source = catalog["sources"][item["source"]]
            rec.update({"path": f"assets/audio/guns/{key}.wav?v=2",
                        "sourceId": source["url"].split("/video/")[-1].split("/")[0],
                        "sourceUrl": source["url"], "sourceMatch": item["sourceMatch"],
                        "limitation": item.get("limitation", ""), "nativePlayback": True})
        else:
            rec["reason"] = item["reason"]
        profiles[key] = rec
    return profiles


def sync_runtime(profiles, equipment):
    path = ROOT / "js/sound.js"
    original = path.read_text()
    if original.count(BEGIN) != 1 or original.count(END) != 1:
        raise ValueError("Runtime catalog markers are missing or duplicated")
    encoded = json.dumps(profiles, separators=(",", ":"), ensure_ascii=False)
    mapping = json.dumps(equipment, separators=(",", ":"), ensure_ascii=False)
    block = (BEGIN + "\nconst GUN_PROFILES=Object.freeze(Object.fromEntries(Object.entries(" +
             encoded + ").map(([k,v])=>[k,Object.freeze(v)])));\nconst EQUIPMENT_GUNS=Object.freeze(" +
             mapping + ");\n" + END)
    before, rest = original.split(BEGIN)
    _, after = rest.split(END)
    path.write_text(before + block + after)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source-dir", type=Path, required=True)
    parser.add_argument("--output", type=Path, default=ROOT / "assets/audio/guns")
    parser.add_argument("--catalog", type=Path, default=CATALOG)
    args = parser.parse_args()
    catalog = json.loads(args.catalog.read_text())
    used = {item["source"] for item in catalog["profiles"].values() if item.get("source")}
    for ident, family in catalog["equipment"].items():
        if family not in catalog["profiles"]:
            parser.error(f"Unknown weapon profile {family} for {ident}")
    # Validate every required source before changing any output.
    for name in used:
        source = catalog["sources"][name]
        source_path = args.source_dir / source["input"]
        if not source_path.is_file():
            parser.error("Missing source file: " + str(source_path))
        actual = sha(source_path)
        if actual != source["sha256"]:
            parser.error(f"Source checksum mismatch: {source_path}. Expected {source['sha256']}; "
                         f"received {actual}. Obtain the exact playback file credited at {source['url']}. "
                         "No outputs were changed.")
    decoded = {name: decode(args.source_dir / catalog["sources"][name]["input"]) for name in used}
    prepared = {key: prepare(decoded[item["source"]], item)
                for key, item in catalog["profiles"].items() if item.get("source")}
    args.output.mkdir(parents=True, exist_ok=True)
    manifest_path = args.output / "manifest.json"
    previous = json.loads(manifest_path.read_text()) if manifest_path.exists() else {}
    bank = {}
    for key, data in prepared.items():
        item = catalog["profiles"][key]
        high, low = item["filterHz"]
        bank[key] = {
            "file": key + ".wav", "source": item["source"],
            "weapon": item["weapon"], "calibreMm": item["calibreMm"],
            "mechanism": item["mechanism"], "barrels": item["barrels"],
            "sourceMatch": item["sourceMatch"], "segments": [item["segment"]],
            "processing": f"One contiguous native-speed recording; mono 44.1 kHz PCM, {high} Hz high-pass, "
                          f"{low} Hz low-pass, boundary fades and whole-file level normalization.",
            "playbackSpeed": 1, "pitchShiftSemitones": 0, "resequenced": False,
            "adapted": False, "limitation": item.get("limitation", ""),
            **write_audio(args.output / (key + ".wav"), data),
        }
    profiles = public_profiles(catalog)
    manifest = {
        "formatVersion": 2, "reviewed": catalog["reviewed"],
        "notice": "The appearance of U.S. Department of Defense visual information does not imply or constitute DoD endorsement.",
        "review": "Source metadata and selected firing frames/waveforms reviewed. Natural-sound B-roll selected; "
                  "no completed listening review is claimed. Calibre and mechanism are explicit; unavailable families have no audio substitute.",
        "sources": {name: catalog["sources"][name] for name in catalog["sources"] if name in used},
        "families": bank, "profiles": profiles, "equipment": catalog["equipment"],
    }
    manifest_path.write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + "\n")
    # Remove only superseded files previously owned by this bank.
    current_files = {x["file"] for x in bank.values()}
    for item in previous.get("families", {}).values():
        filename = item.get("file", "")
        if re.fullmatch(r"[a-z0-9-]+\.wav", filename) and filename not in current_files:
            (args.output / filename).unlink(missing_ok=True)
    if args.output.resolve() == (ROOT / "assets/audio/guns").resolve():
        sync_runtime(profiles, catalog["equipment"])
    for name, item in bank.items():
        print(f"{name:18s} {item['duration']:.3f}s  peak={item['peak']:.3f}  rms={item['rms']:.3f}  {item['bytes']} bytes")
    print(f"Wrote {len(bank)} native recordings; {len(profiles) - len(bank)} unavailable profiles. "
          f"Total audio: {sum(x['bytes'] for x in bank.values()):,} bytes.")


if __name__ == "__main__":
    main()
