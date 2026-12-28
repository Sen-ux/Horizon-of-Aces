#!/usr/bin/env python3
"""Build the recorded aircraft engine bank from the verified local source videos.

Usage: python tools/build-engine-audio.py --source-dir /path/to/source-videos
Requires ffmpeg, numpy and scipy. This tool deliberately does not fetch sources.
Source identities, licenses, edit regions and authored profiles live alongside it
in engine-audio-profiles.json. The 17 legacy ground recordings are not touched.
"""
from __future__ import annotations

import argparse
from fractions import Fraction
import hashlib
import json
from pathlib import Path
import subprocess

import numpy as np
from scipy import ndimage, signal

ROOT = Path(__file__).resolve().parents[1]
RATE = 44100
IDLE, POWER, GUARD, CROSSFADE = 8, 11, .12, .65


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def decode(path):
    raw = subprocess.run([
        'ffmpeg', '-nostdin', '-v', 'error', '-i', str(path), '-vn',
        '-ac', '2', '-ar', str(RATE), '-f', 'f32le', '-'],
        check=True, stdout=subprocess.PIPE).stdout
    return np.frombuffer(raw, dtype='<f4').reshape(-1, 2).copy()


def rms(x):
    return float(np.sqrt(np.mean(np.asarray(x, dtype=np.float64) ** 2)))


def loop_edit(samples, duration):
    """Make a periodic edit; the join follows adjacent samples of the source.

    The first .65s blend the recording's continuation with its beginning.
    Correlation-aware compensation prevents a dip for uncorrelated broadband
    exhaust without over-amplifying coherent rotor/piston components.
    """
    n, c = round(duration * RATE), round(CROSSFADE * RATE)
    result = samples[:n].copy()
    tail, head = samples[n:n+c], samples[:c]
    if len(tail) != c:
        raise ValueError('Source excerpt is shorter than the loop plus overlap')
    w = (.5 - .5 * np.cos(np.linspace(0, np.pi, c)))[:, None]
    correlation = float(np.mean(tail * head)) / (rms(tail) * rms(head) + 1e-12)
    compensation = np.sqrt(np.maximum(.5, (1-w)**2 + w**2 +
                                      2*w*(1-w)*np.clip(correlation, -.4, 1)))
    result[:c] = (tail * (1-w) + head * w) / compensation
    return result


def excerpt(source, region, seconds, speed, position, hp, lp, width):
    # Extra source at each side lets the zero-phase filters settle outside the
    # eventual loop. The published edit interval records the actual input span.
    needed = (seconds + CROSSFADE) * speed
    lo, hi = region
    if hi - lo < needed:
        raise ValueError(f'Insufficient source region: {region}, need {needed}')
    start = lo + (hi - lo - needed) * position
    a, b = round(start * RATE), round((start + needed) * RATE)
    margin = round(.1 * RATE)
    pad = source[max(0, a-margin):min(len(source), b+margin)]
    left = a - max(0, a-margin)
    filt = signal.butter(3, [hp, lp], btype='bandpass', fs=RATE, output='sos')
    x = signal.sosfiltfilt(filt, pad, axis=0)[left:left+(b-a)]
    # Suppress the narrow test-cell resonance, while retaining the recorded
    # broadband engine detail; no replacement tone is added.
    if hp < 120:
        bn, an = signal.iirnotch(1793, 13, fs=RATE)
        x = .72*x + .28*signal.filtfilt(bn, an, x, axis=0)
    ratio = Fraction(1 / speed).limit_denominator(10000)
    x = signal.resample_poly(x, ratio.numerator, ratio.denominator, axis=0)
    count = round((seconds + CROSSFADE) * RATE)
    if len(x) < count:
        x = np.pad(x, ((0, count-len(x)), (0, 0)), mode='edge')
    x = x[:count]
    mid = x.mean(axis=1, keepdims=True)
    x = mid + (x-mid) * width
    # Correct slow approach/recession level changes, preserving fast engine
    # pulses. A narrow bound avoids dragging quiet speech/background forward.
    envelope = np.sqrt(ndimage.uniform_filter1d(
        np.mean(x*x, axis=1), round(RATE*.8), mode='reflect') + 1e-12)
    correction = np.clip(np.median(envelope)/(envelope+1e-9), .72, 1.38)
    correction = ndimage.uniform_filter1d(correction, round(RATE*.35), mode='reflect')
    x *= correction[:, None]
    return x / max(rms(x), 1e-9), [round(start, 5), round(start+needed, 5)]


def build_layer(profile, sources, decoded, which):
    duration = IDLE if which == 'idle' else POWER
    # Idle and loaded excerpts are independent field observations, not a claim
    # that camera recordings represent calibrated engine RPM or cockpit SPL.
    rate = profile['rate'] * (.985 if which == 'idle' else 1)
    pos = profile['excerpt_position'] if which == 'idle' else 1-profile['excerpt_position']
    hp, lp = profile['highpass_hz'], profile['lowpass_hz']
    if which == 'idle':
        lp *= .8
    parts, edits = [], []
    for i, source_id in enumerate([profile['primary'], profile['secondary']]):
        if not source_id:
            continue
        weight = (1-profile['secondary_mix']) if not i else profile['secondary_mix']
        if not profile['secondary']:
            weight = 1
        speed = rate * (1.006 if i else 1)
        x, used = excerpt(decoded[source_id], sources[source_id]['regions'][which],
                          duration, speed, (pos + .37*i) % 1, hp, lp,
                          profile['stereo_width'])
        parts.append(x * weight)
        edits.append({'source': source_id, 'seconds': used,
                      'playback_ratio': round(speed, 6), 'mix': weight})
    result = loop_edit(sum(parts), duration)
    result -= result.mean(axis=0)
    result *= (.105 if which == 'idle' else .145) / max(rms(result), 1e-9)
    peak = float(np.max(np.abs(result)))
    if peak > .90:
        result *= .90 / peak
    return result, edits


def guarded(x):
    n = round(GUARD * RATE)
    return np.concatenate([x[-n:], x, x[:n]])


def metrics(audio):
    result = {}
    for name, start, duration in [('idle', GUARD, IDLE),
                                   ('power', IDLE+3*GUARD, POWER)]:
        x = audio[round(start*RATE):round((start+duration)*RATE)]
        differences = np.diff(x, axis=0)
        boundary = x[0]-x[-1]
        f, spectrum = signal.welch(x.mean(axis=1), RATE, nperseg=8192)
        bands = [float(spectrum[(f>=a)&(f<b)].sum()) for a,b in
                 [(30,120),(120,300),(300,800),(800,2000),(2000,5000),(5000,11000)]]
        total = sum(bands) or 1
        result[name] = {
            'rms_dbfs': round(20*np.log10(rms(x)+1e-12), 3),
            'peak_dbfs': round(20*np.log10(float(np.max(np.abs(x)))+1e-12), 3),
            'boundary_step_over_typical_step': round(rms(boundary)/(rms(differences)+1e-12), 4),
            'boundary_step': round(float(np.max(np.abs(boundary))), 7),
            'band_power_fractions': [round(v/total, 6) for v in bands],
        }
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--source-dir', type=Path, required=True)
    parser.add_argument('--profiles', type=Path, default=ROOT/'tools/engine-audio-profiles.json')
    args = parser.parse_args()
    config = json.loads(args.profiles.read_text())
    sources = {s['id']: s for s in config['sources']}
    decoded = {}
    for sid, source in sources.items():
        p = args.source_dir/(sid+'.mp4')
        if digest(p) != source['source_sha256']:
            raise ValueError(f'Source checksum mismatch: {p}')
        decoded[sid] = decode(p)
    destination = ROOT/'assets/audio/engines'
    old = json.loads((ROOT/'data/engines.js').read_text().split('HOA.engines=', 1)[1].strip().removesuffix(';'))
    aircraft = {p['id'] for p in config['profiles']}
    ground = {id: digest(destination/(id+'.mp3')) for id in old if id not in aircraft}
    outputs = []
    for profile in config['profiles']:
        id = profile['id']
        idle, ie = build_layer(profile, sources, decoded, 'idle')
        power, pe = build_layer(profile, sources, decoded, 'power')
        pcm = np.concatenate([guarded(idle), guarded(power)]).astype('<f4')
        path = destination/(id+'.mp3')
        subprocess.run(['ffmpeg', '-nostdin', '-v', 'error', '-y', '-f', 'f32le',
                        '-ar', str(RATE), '-ac', '2', '-i', 'pipe:0',
                        '-c:a', 'libmp3lame', '-b:a', '160k', '-write_xing', '1',
                        '-map_metadata', '-1', str(path)], input=pcm.tobytes(), check=True)
        check = decode(path)
        if len(check) != len(pcm) or not np.all(np.isfinite(check)):
            raise ValueError(f'Decoding failure or gapless duration mismatch: {id}')
        entry = {'id': id, 'file': id+'.mp3', 'bytes': path.stat().st_size,
                 'sha256': digest(path),
                 'decoded_pcm_sha256': hashlib.sha256(check.astype('<f4').tobytes()).hexdigest(),
                 'duration_seconds': len(check)/RATE,
                 'idle_edits': ie, 'power_edits': pe, 'metrics': metrics(check)}
        outputs.append(entry)
        keep = {k: v for k, v in old[id].items() if k in ('t', 'ab', 'kind')}
        keep.update(recorded=True, version=config['version'],
                    family=profile['family'], note=profile['note'],
                    cr='Recorded aircraft audio edited from public-domain military field recordings. An interpretation of this fictional engine; see audio credits.')
        old[id] = keep
        print(f'{id}: {entry["bytes"]} bytes; source excerpts and seam metrics recorded', flush=True)
    if len({e['sha256'] for e in outputs}) != len(outputs):
        raise ValueError('Two aircraft outputs are identical')
    if any(digest(destination/(id+'.mp3')) != sha for id, sha in ground.items()):
        raise ValueError('A legacy ground recording changed')
    (ROOT/'data/engines.js').write_text(
        '/* Aircraft use edited real recordings. Fictional engine interpretations; full provenance in docs/AUDIO_CREDITS.md. Ground profiles retain their legacy sound design. */\nHOA.engines='
        + json.dumps(old, ensure_ascii=False, separators=(',', ':')) + ';\n')
    manifest = {k: config[k] for k in ('schema', 'version', 'description', 'sources', 'processing', 'review')}
    manifest['outputs'] = outputs
    manifest['ground_unchanged_sha256'] = ground
    (destination/'manifest.json').write_text(json.dumps(manifest, indent=2)+'\n')
    print(f'Built {len(outputs)} unique aircraft files; preserved {len(ground)} ground files.')


if __name__ == '__main__':
    main()
