"""Озвучивает все фразы тем бесплатной моделью Piper (голоса ISSAI KazakhTTS, CC BY 4.0).

Запуск после изменения фраз в js/wheels_library.js:
  pip install piper-tts
  скачать и распаковать voice-kk-issai-high.tar.gz из релиза rhasspy/piper v0.0.2
  node tools/phrases.js > phrases.json
  python tools/make-audio.py kk-issai-high.onnx phrases.json
"""
import json, re, subprocess, sys
from pathlib import Path
import numpy as np
from piper import PiperVoice, SynthesisConfig

SPEAKERS = {'m': 1, 'f': 3}  # Исеке и Рая
OUT = Path(__file__).resolve().parent.parent / 'audio'

def spoken(t):
    """Числа и сокращения пишем так, как их произносят."""
    t = re.sub(r'(\d) (\d{3})\b', r'\1\2', t)
    t = re.sub(r'(\d+):00-(\d+):00', r'\1-ден \2-ге дейін', t)
    t = re.sub(r'(\d+):00', r'\1', t)
    t = re.sub(r'(\d)-(\d)', r'\1, \2', t).replace('38.5', 'отыз сегіз бүтін оннан бес')
    for a, b in {'№': 'нөмір ', 'СМС': 'эсэмэс', 'ZOOM': 'зум', 'ХХК': 'ха ха ка', 'АЕК': 'а е ка', 'ЦОН': 'цон',
                 'Word, Times New Roman': 'ворд, таймс нью роман', ' / ': ', '}.items():
        t = t.replace(a, b)
    return t

def main(model, phrases):
    voice = PiperVoice.load(model)
    OUT.mkdir(exist_ok=True)
    names = []
    for p in json.loads(Path(phrases).read_text('utf8')):
        cfg = SynthesisConfig(speaker_id=SPEAKERS[p['voice']], length_scale=1.1, noise_scale=0.5, noise_w_scale=0.6)
        audio = np.concatenate([c.audio_float_array for c in voice.synthesize(spoken(p['kk']), cfg)])
        audio = np.pad(audio / max(0.01, np.abs(audio).max()) * 0.85, (1100, 2200))
        subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-f', 's16le', '-ar', str(voice.config.sample_rate), '-ac', '1',
                        '-i', '-', '-b:a', '40k', str(OUT / f"{p['name']}.mp3")],
                       input=(audio * 32767).astype('<i2').tobytes(), check=True)
        names.append(p['name'])
    for f in OUT.glob('*.mp3'):
        if f.stem not in names:
            f.unlink()
    (OUT / 'index.json').write_text(json.dumps(sorted(names)))
    print(len(names), 'фраз')

if __name__ == '__main__':
    main(*sys.argv[1:])
