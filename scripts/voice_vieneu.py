"""Tạo thuyết minh cho một bài bằng VieNeu-TTS (Apache-2.0, chạy CPU, miễn phí).

python scripts/voice_vieneu.py /tmp/voice-<bài>.json
Đọc kế hoạch từ scripts/voice-plan.mjs, đọc từng câu riêng để biết mốc phụ đề,
ghi public/audio/<bài>/NN.mp3 và public/audio/<bài>/_part.json (scripts/voice-merge.mjs gộp vào manifest).
"""
import json, subprocess, sys, time
from pathlib import Path
import numpy as np
from vieneu import Vieneu

GAP = 0.3  # giây nghỉ giữa hai câu
job = json.loads(Path(sys.argv[1]).read_text())
tts = Vieneu()
sr = tts.sample_rate
out = {}
for st in job['steps']:
    if st['keep']:
        continue
    t0 = time.time()
    chunks, cues, at = [], [], 0.0
    for k, part in enumerate(st['parts']):
        wav = np.asarray(tts.infer(part, voice=job['voice']), dtype=np.float32).reshape(-1)
        dur = len(wav) / sr
        cues.append([round(at, 2), round(at + dur, 2)])
        chunks.append(wav)
        at += dur
        if k < len(st['parts']) - 1:
            chunks.append(np.zeros(int(GAP * sr), dtype=np.float32))
            at += GAP
    mp3 = Path('public') / st['f']
    mp3.parent.mkdir(parents=True, exist_ok=True)
    wav_path = mp3.with_suffix('.wav')
    tts.save(np.concatenate(chunks), str(wav_path))
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', str(wav_path), '-ac', '1', '-b:a', '64k', str(mp3)], check=True)
    wav_path.unlink()
    out[st['i']] = {'f': st['f'], 'dur': round(at, 2), 'h': st['h'], 'v': job['v'], 'm': 'vieneu-v3-turbo', 'cues': cues}
    print(f"{job['id']} cảnh {st['i'] + 1}: {at:.1f} giây, mất {time.time() - t0:.0f} giây", flush=True)

(Path('public/audio') / job['id']).mkdir(parents=True, exist_ok=True)
(Path('public/audio') / job['id'] / '_part.json').write_text(json.dumps({'id': job['id'], 'n': len(job['steps']), 'made': out}))
print(f"::notice::{job['id']}: tạo {len(out)} cảnh")
