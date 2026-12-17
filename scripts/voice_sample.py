"""Tạo vài đoạn nghe thử giọng VieNeu-TTS (Apache-2.0, chạy CPU, không cần khoá).

python scripts/voice_sample.py "Thiện Minh" "Hải Đăng" ...
Ghi ra public/audio/samples/<slug>.mp3
"""
import subprocess, sys, unicodedata, re
from pathlib import Path
from vieneu import Vieneu

TEXT = ("Bắt đầu từ một chuyện rất thật. Khách bấm đặt hàng, dịch vụ đơn hàng phải báo cho ba nơi: "
        "gửi email, trừ kho và ghi thống kê. Nếu gọi thẳng từng nơi bằng HTTP, kho chậm ba giây "
        "thì khách cũng phải chờ ba giây, kho sập thì đặt hàng cũng lỗi theo.")

def slug(s):
    s = unicodedata.normalize('NFD', s).replace('đ', 'd').replace('Đ', 'D')
    s = ''.join(c for c in s if unicodedata.category(c) != 'Mn')
    return re.sub(r'[^a-z0-9]+', '-', s.lower()).strip('-')

out = Path('public/audio/samples'); out.mkdir(parents=True, exist_ok=True)
tts = Vieneu()
import traceback
failed = 0
for voice in sys.argv[1:]:
    wav = out / f'{slug(voice)}.wav'
    try:
        tts.save(tts.infer(TEXT, voice=voice), str(wav))
    except Exception as e:
        failed += 1
        print(f'::error::{voice}: {type(e).__name__}: {e}'.replace('\n', ' | ')[:900])
        print('::error::' + ' | '.join(traceback.format_exc().splitlines()[-6:])[:900])
        continue
    mp3 = wav.with_suffix('.mp3')
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', str(wav), '-ac', '1', '-b:a', '64k', str(mp3)], check=True)
    wav.unlink()
    print(f'::notice::Đã tạo {mp3}')
sys.exit(1 if failed == len(sys.argv[1:]) else 0)
