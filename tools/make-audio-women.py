"""Озвучивает русские переводы реплик девушки (голос w) бесплатной моделью Supertonic 3.

Код MIT, модель OpenRAIL-M (github.com/supertone-inc/supertonic). Каждую запись проверяет
распознаватель речи: если он слышит не то, фраза записывается заново.

  pip install sherpa-onnx numpy
  скачать sherpa-onnx-supertonic-3-tts-int8-2026-05-11 (релиз tts-models проекта k2-fsa/sherpa-onnx)
  и sherpa-onnx-small-zipformer-ru-2024-09-18 (релиз asr-models)
  node tools/phrases.js > phrases.json
  python tools/make-audio-women.py <папка Supertonic> <папка распознавателя> phrases.json
"""
import difflib, glob, json, os, re, subprocess, sys
from pathlib import Path
import numpy as np
import sherpa_onnx as so

HERE = Path(__file__).resolve().parent
OUT = Path(os.environ.get('AUDIO') or HERE.parent / 'audio')
source = (HERE / 'make-audio.py').read_text('utf8')
scope = {'re': re}
exec(source[source.index('RU = {'):source.index('def main(')], scope)   # те же правила чтения чисел
spoken_ru = scope['spoken_ru']

SMALL = 'ноль один два три четыре пять шесть семь восемь девять десять одиннадцать двенадцать тринадцать четырнадцать пятнадцать шестнадцать семнадцать восемнадцать девятнадцать'.split()
TENS = 'двадцать тридцать сорок пятьдесят шестьдесят семьдесят восемьдесят девяносто'.split()
HUNDREDS = 'сто двести триста четыреста пятьсот шестьсот семьсот восемьсот девятьсот'.split()
def words(n):
    """Большие числа модель путает, пишем их словами."""
    out = []
    if n >= 1000:
        k = n // 1000
        head = re.sub('один$', 'одна', re.sub('два$', 'две', words(k)))
        last = 0 if k % 100 in range(11, 15) else k % 10
        out.append(('' if k == 1 else head + ' ') + {1: 'тысяча', 2: 'тысячи', 3: 'тысячи', 4: 'тысячи'}.get(last, 'тысяч'))
        n %= 1000
    if n >= 100:
        out.append(HUNDREDS[n // 100 - 1]); n %= 100
    if n >= 20:
        out.append(TENS[n // 10 - 2]); n %= 10
    if n or not out:
        out.append(SMALL[n])
    return ' '.join(out)

def main(voice_dir, ear_dir, phrases):
    v, e = Path(voice_dir), Path(ear_dir)
    tts = so.OfflineTts(so.OfflineTtsConfig(model=so.OfflineTtsModelConfig(num_threads=4, supertonic=so.OfflineTtsSupertonicModelConfig(
        duration_predictor=str(v / 'duration_predictor.int8.onnx'), text_encoder=str(v / 'text_encoder.int8.onnx'),
        vector_estimator=str(v / 'vector_estimator.int8.onnx'), vocoder=str(v / 'vocoder.int8.onnx'),
        tts_json=str(v / 'tts.json'), unicode_indexer=str(v / 'unicode_indexer.bin'), voice_style=str(v / 'voice.bin')))))
    part = lambda kind: sorted(glob.glob(f'{e}/{kind}*.onnx'))[0]
    ear = so.OfflineRecognizer.from_transducer(part('encoder'), part('decoder'), part('joiner'), str(e / 'tokens.txt'), num_threads=4)
    clean = lambda s: re.sub(r'[^а-я ]', '', s.lower().replace('ё', 'е')).strip()
    bad = []
    for p in json.loads(Path(phrases).read_text('utf8')):
        target = OUT / f"{p['name']}.mp3"
        if p['voice'] != 'w' or target.exists():
            continue
        text, best = spoken_ru(p['text']), (-1, None, '')
        text = re.sub(r'\d{4,}', lambda m: words(int(m[0])), text).replace('5 эм эр пэ', 'пять эм эр пэ')
        text += '' if text[-1] in '.!?' else '.'
        for steps in (10, 14, 18, 24):
            g = so.GenerationConfig()
            g.sid, g.num_steps, g.speed, g.extra = 1, steps, 1.0, {'lang': 'ru'}
            out = tts.generate(text, g)
            audio = np.array(out.samples, dtype=np.float32)
            s = ear.create_stream()
            s.accept_waveform(out.sample_rate, audio)
            ear.decode_stream(s)
            heard = clean(s.result.text)
            score = difflib.SequenceMatcher(None, clean(text).replace(' ', ''), heard.replace(' ', '')).ratio()
            if score > best[0]:
                best = (score, audio, heard)
            if score > .9:
                break
        if best[0] < .8:
            bad.append((round(best[0], 2), text, best[2]))
        loud = np.flatnonzero(np.abs(best[1]) > .01)
        audio = best[1][max(0, loud[0] - 2000):loud[-1] + 5000]
        audio = audio / np.abs(audio).max() * .75
        subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-f', 's16le', '-ar', str(out.sample_rate), '-ac', '1', '-i', '-', '-ar', '24000', '-b:a', '40k', str(target)],
                       input=(audio * 32767).astype('<i2').tobytes(), check=True)
    names = {p['name'] for p in json.loads(Path(phrases).read_text('utf8'))}
    for f in OUT.glob('*.mp3'):
        if f.stem not in names:
            f.unlink()
    (OUT / 'index.json').write_text(json.dumps(sorted(names)))
    print('на проверку слухом:', *bad, sep='\n')

if __name__ == '__main__':
    main(*sys.argv[1:])
