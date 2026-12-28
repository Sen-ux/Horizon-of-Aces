#!/usr/bin/env python3
"""Build startup, stationary idle and stationary power from credited recordings.

No network, oscillators, Doppler edits, pitch changes or cross-engine mixtures.
Requires ffmpeg, numpy and scipy. Source files and their original-speed regions
are pinned in engine-audio-profiles.json; ground files outside that manifest are
preserved. Run with --source-dir /path/to/verified/source/videos.
"""
from __future__ import annotations
import argparse
import hashlib
import json
from pathlib import Path
import subprocess
import numpy as np
from scipy import signal

ROOT = Path(__file__).resolve().parents[1]
RATE = 44100
IDLE, POWER, GUARD, CROSSFADE = 8, 11, .12, .65


def digest(path):
    with path.open('rb') as stream:
        return hashlib.file_digest(stream, 'sha256').hexdigest()


def decode(path, region=None):
    command = ['ffmpeg', '-nostdin', '-v', 'error']
    if region:
        command += ['-ss', str(region[0])]
    command += ['-i', str(path)]
    if region:
        command += ['-t', str(region[1]-region[0])]
    command += ['-vn', '-ac', '2', '-ar', str(RATE), '-f', 'f32le', '-']
    raw = subprocess.run(command, check=True, stdout=subprocess.PIPE).stdout
    return np.frombuffer(raw, dtype='<f4').reshape(-1, 2).copy()


def rms(x):
    return float(np.sqrt(np.mean(np.asarray(x, dtype=np.float64)**2)))


def loop_edit(samples, duration):
    n, c = round(duration*RATE), round(CROSSFADE*RATE)
    if len(samples) < n+c:
        raise ValueError('Source excerpt shorter than loop plus overlap')
    result = samples[:n].copy()
    tail, head = samples[n:n+c], samples[:c]
    w = (.5-.5*np.cos(np.linspace(0, np.pi, c)))[:, None]
    correlation = float(np.mean(tail*head))/(rms(tail)*rms(head)+1e-12)
    compensation = np.sqrt(np.maximum(.5, (1-w)**2+w**2+2*w*(1-w)*np.clip(correlation, -.4, 1)))
    result[:c] = (tail*(1-w)+head*w)/compensation
    return result


def colour(x, profile):
    # Modest microphone-position voicing. No resampling or source mixing.
    hp = profile.get('highpass_hz', 40)
    lp = profile.get('lowpass_hz', 14000)
    filt = signal.butter(2, [hp, lp], btype='bandpass', fs=RATE, output='sos')
    x = signal.sosfiltfilt(filt, x, axis=0)
    mid = x.mean(axis=1, keepdims=True)
    return mid+(x-mid)*profile.get('stereo_width', 1)


def scale(x, target):
    x = x-x.mean(axis=0)
    x *= min(target/max(rms(x), 1e-9), .82/max(float(np.max(np.abs(x))), 1e-9))
    return x


def guarded(x):
    n = round(GUARD*RATE)
    return np.concatenate([x[-n:], x, x[:n]])


def metrics(audio, segments):
    result = {}
    for name, (start, duration) in segments.items():
        x = audio[round(start*RATE):round((start+duration)*RATE)]
        differences = np.diff(x, axis=0)
        f, spectrum = signal.welch(x.mean(axis=1), RATE, nperseg=8192)
        bands = [float(spectrum[(f>=a)&(f<b)].sum()) for a,b in
                 [(30,120),(120,300),(300,800),(800,2000),(2000,5000),(5000,11000)]]
        total = sum(bands) or 1
        result[name] = {'rms_dbfs':round(20*np.log10(rms(x)+1e-12),3),
                        'peak_dbfs':round(20*np.log10(float(np.max(np.abs(x)))+1e-12),3),
                        'band_power_fractions':[round(v/total,6) for v in bands]}
        if name != 'startup':
            result[name]['boundary_step_over_typical_step'] = round(rms(x[0]-x[-1])/(rms(differences)+1e-12),4)
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--source-dir', type=Path, required=True)
    parser.add_argument('--profiles', type=Path, default=ROOT/'tools/engine-audio-profiles.json')
    args = parser.parse_args()
    config = json.loads(args.profiles.read_text())
    sources = {s['id']:s for s in config['sources']}
    paths = {}
    for sid, source in sources.items():
        p = args.source_dir/source.get('file',sid+'.mp4')
        if digest(p) != source['source_sha256']:
            raise ValueError(f'Source checksum mismatch: {p}')
        paths[sid] = p
    cache = {}

    def region(sid, which):
        bounds = sources[sid]['regions'][which]
        key = (sid, tuple(bounds))
        if key not in cache:
            cache[key] = decode(paths[sid], bounds)
            if abs(len(cache[key])/RATE-(bounds[1]-bounds[0]))>.01:
                raise ValueError(f'Source interval truncated: {sid} {which}')
        return cache[key], bounds

    destination = ROOT/'assets/audio/engines'
    old = json.loads((ROOT/'data/engines.js').read_text().split('HOA.engines=',1)[1].strip().removesuffix(';'))
    aircraft = {p['id'] for p in config['profiles']}
    ground = {id:digest(destination/(id+'.mp3')) for id in old if id not in aircraft}
    outputs = []
    for profile in config['profiles']:
        id, sid = profile['id'], profile['source']
        if profile.get('rate',1)!=1 or profile.get('secondary'):
            raise ValueError('Startup bank cannot pitch-shift or mix unrelated engines')
        raw, startup_bounds = region(sid,'startup')
        startup = scale(colour(raw.copy(),profile),.105)
        fade = min(round(.025*RATE),len(startup)//4)
        startup[:fade] *= np.linspace(0,1,fade)[:,None]
        startup[-fade:] *= np.linspace(1,0,fade)[:,None]
        startup_seconds = len(startup)/RATE
        layers, edits = [], {}
        for which, seconds, target in [('idle',IDLE,.105),('power',POWER,.135)]:
            source_id = profile.get(which+'_source',sid)
            sample, bounds = region(source_id,which)
            count = round((seconds+CROSSFADE)*RATE)
            if len(sample)<count:
                raise ValueError(f'{source_id} {which} requires {seconds+CROSSFADE}s')
            pos = profile.get('excerpt_position',.5)
            if which=='power': pos=1-pos
            at = round((len(sample)-count)*pos)
            x = scale(loop_edit(colour(sample[at:at+count].copy(),profile),seconds),target)
            layers.append(guarded(x))
            edits[which] = {'source':source_id,'seconds':[round(bounds[0]+at/RATE,6),round(bounds[0]+(at+count)/RATE,6)],'playback_ratio':1}
        gap = np.zeros((round(GUARD*RATE),2))
        pcm = np.concatenate([startup,gap,*layers]).astype('<f4')
        segments = {'startup':[0,startup_seconds], 'idle':[round(startup_seconds+2*GUARD,6),IDLE],
                    'power':[round(startup_seconds+IDLE+4*GUARD,6),POWER]}
        p = destination/(id+'.mp3')
        subprocess.run(['ffmpeg','-nostdin','-v','error','-y','-f','f32le','-ar',str(RATE),
                        '-ac','2','-i','pipe:0','-c:a','libmp3lame','-b:a','160k',
                        '-write_xing','1','-map_metadata','-1',str(p)],input=pcm.tobytes(),check=True)
        check = decode(p)
        if len(check)!=len(pcm) or not np.isfinite(check).all():
            raise ValueError('Decoding/gapless duration mismatch: '+id)
        entry = {'id':id,'file':id+'.mp3','bytes':p.stat().st_size,'sha256':digest(p),
                 'decoded_pcm_sha256':hashlib.sha256(check.astype('<f4').tobytes()).hexdigest(),
                 'duration_seconds':len(check)/RATE,'segments':segments,
                 'startup_edit':{'source':sid,'seconds':startup_bounds,'playback_ratio':1,'one_shot':True},
                 'idle_edits':[edits['idle']],'power_edits':[edits['power']],
                 'metrics':metrics(check,segments)}
        outputs.append(entry)
        keep = {k:v for k,v in old[id].items() if k in ('t','ab','kind')}
        keep.update(recorded=True,version=config['version'],family=profile['family'],segments=segments,
                    note=profile.get('note','Recorded startup, then stationary running sound.'),
                    cr=profile.get('credit','Edited public-domain startup and stationary aircraft recordings. Source and exact-match limitations are listed in the audio credits.'))
        old[id] = keep
        print(f'{id}: startup {startup_seconds:.2f}s; {entry["bytes"]} bytes',flush=True)
    if len({e['sha256'] for e in outputs})!=len(outputs):
        raise ValueError('Duplicate aircraft outputs')
    if any(digest(destination/(id+'.mp3'))!=sha for id,sha in ground.items()):
        raise ValueError('Unrelated ground recording changed')
    (ROOT/'data/engines.js').write_text('/* Recorded one-shot startups and stationary loops. Provenance: docs/AUDIO_CREDITS.md. */\nHOA.engines='+json.dumps(old,ensure_ascii=False,separators=(',',':'))+';\n')
    manifest = {k:config[k] for k in ('schema','version','description','sources','processing','review')}
    manifest.update(outputs=outputs,ground_unchanged_sha256=ground)
    (destination/'manifest.json').write_text(json.dumps(manifest,indent=2)+'\n')
    print(f'Built {len(outputs)} startup banks; preserved {len(ground)} other files.')


if __name__=='__main__':
    main()
