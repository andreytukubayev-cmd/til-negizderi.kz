"""Измеряет громкость каждой казахской фразы 24 раза в секунду: 0 пауза, 9 самый открытый звук.

Запуск после tools/make-audio.py: python tools/talker/levels.py
Результат audio/levels.json читает js/talker.js.
"""
import json, subprocess
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import numpy as np

AUDIO = Path(__file__).resolve().parents[2] / 'audio'
RATE, FPS = 12000, 24

def levels(name):
    pcm = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(AUDIO / f'{name}.mp3'), '-ac', '1', '-ar', str(RATE), '-f', 's16le', '-'],
                         capture_output=True, check=True).stdout
    a = np.frombuffer(pcm, '<i2').astype(float)
    step = RATE // FPS
    a = np.pad(a, (0, -len(a) % step)).reshape(-1, step)
    rms = np.sqrt((a ** 2).mean(1))
    rel = rms / max(1, np.percentile(rms, 92))
    return ''.join(str(int(v)) for v in np.where(rel < .05, 0, np.clip(np.round(9 * rel ** .7), 1, 9)))

if __name__ == '__main__':
    names = [n for n in json.loads((AUDIO / 'index.json').read_text()) if n[0] != 'r']
    with ThreadPoolExecutor() as pool:
        data = dict(zip(names, pool.map(levels, names)))
    (AUDIO / 'levels.json').write_text(json.dumps(data, separators=(',', ':')))
    print(len(data), 'фраз')
