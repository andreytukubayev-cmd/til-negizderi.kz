"""Озвучивает все фразы тем бесплатными моделями Piper.

Казахские голоса: ISSAI KazakhTTS, CC BY 4.0. Русский диктор: ru_RU-dmitri, набор данных CC0.

Запуск после изменения фраз в js/wheels_library.js:
  pip install piper-tts
  скачать и распаковать voice-kk-issai-high.tar.gz из релиза rhasspy/piper v0.0.2
  и vits-piper-ru_RU-dmitri-medium.tar.bz2 из релиза tts-models k2-fsa/sherpa-onnx
  node tools/phrases.js > phrases.json
  python tools/make-audio.py kk-issai-high.onnx ru_RU-dmitri-medium.onnx phrases.json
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

RU = {  # порядковые числительные и сокращения модель сама не читает
    '14:00-17:00': 'с четырнадцати до семнадцати часов', 'до 18:00': 'до восемнадцати часов', ':00': ' часов',
    '37, 45 и 12-й': 'тридцать седьмой, сорок пятый и двенадцатый', 'во 2-м': 'во втором', 'на 2-м': 'на втором', 'а 1-м': 'а первом',
    'а 1-й': 'а первой', '19-й': 'девятнадцатой', '243-я': 'двести сорок третья', 'В 3-й': 'В третьей', '3-й': 'третий', '2-й': 'второй',
    '25-го': 'двадцать пятого', '11-м': 'одиннадцатом', '38.5': 'тридцать восемь и пять', '15-16 марта': 'пятнадцатого и шестнадцатого марта',
    '15 декабря': 'пятнадцатое декабря', '1 февраля': 'первого февраля', '1 сентября': 'первого сентября', 'с 9 до 18': 'с девяти до восемнадцати',
    'с 2 до 4 часов': 'с двух до четырёх часов', '27 страница': 'двадцать седьмая страница', '208 кабинет': 'двести восьмой кабинет',
    '305 кабинет': 'триста пятый кабинет', '2019-2024': 'две тысячи девятнадцатый, две тысячи двадцать четвёртый', 'После 23': 'После двадцати трёх',
    'до 5 часов': 'до пяти часов', '№453-2': 'номер четыреста пятьдесят три, дробь два', '14 кегль': 'четырнадцатый кегль',
    'Word, Times New Roman': 'ворд, таймс нью роман', 'ZOOM': 'зум', 'СМС': 'эсэмэс', 'ЦОНа': 'цона', 'ТОО': 'тэ о о', 'МРП': 'эм эр пэ', ' / ': ', '
}
def spoken_ru(t):
    for a, b in RU.items():
        t = t.replace(a, b)
    return re.sub(r'(\d) (\d{3})\b', r'\1\2', t)

def main(kazakh, russian, phrases):
    voices = {'kk': PiperVoice.load(kazakh), 'ru': PiperVoice.load(russian)}
    OUT.mkdir(exist_ok=True)
    names = []
    for p in json.loads(Path(phrases).read_text('utf8')):
        names.append(p['name'])
        if p['voice'] == 'w':  # переводы девушки записывает make-audio-women.py
            continue
        target = OUT / f"{p['name']}.mp3"
        if target.exists():  # имя зависит от текста, поэтому старый файл подходит
            continue
        ru = p['voice'] == 'r'
        voice = voices['ru' if ru else 'kk']
        cfg = SynthesisConfig(length_scale=1.0) if ru else \
            SynthesisConfig(speaker_id=SPEAKERS[p['voice']], length_scale=1.1, noise_scale=0.5, noise_w_scale=0.6)
        text = spoken_ru(p['text']) if ru else spoken(p['text'])
        audio = np.concatenate([c.audio_float_array for c in voice.synthesize(text, cfg)])
        audio = np.pad(audio / max(0.01, np.abs(audio).max()) * (0.7 if ru else 0.85), (1100, 2200))
        subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-f', 's16le', '-ar', str(voice.config.sample_rate), '-ac', '1',
                        '-i', '-', '-b:a', '40k', str(target)],
                       input=(audio * 32767).astype('<i2').tobytes(), check=True)
    for f in OUT.glob('*.mp3'):
        if f.stem not in names:
            f.unlink()
    (OUT / 'index.json').write_text(json.dumps(sorted(names)))
    print(len(names), 'фраз')

if __name__ == '__main__':
    main(*sys.argv[1:])
