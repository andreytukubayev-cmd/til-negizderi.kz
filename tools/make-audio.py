"""Озвучивает все фразы тем бесплатными моделями Piper.

Казахские голоса: ISSAI KazakhTTS, CC BY 4.0. Русский диктор: ru_RU-dmitri, набор данных CC0.

Запуск после изменения фраз в js/wheels_library.js:
  pip install piper-tts
  скачать и распаковать voice-kk-issai-high.tar.gz из релиза rhasspy/piper v0.0.2
  и vits-piper-ru_RU-dmitri-medium.tar.bz2 из релиза tts-models k2-fsa/sherpa-onnx
  node tools/phrases.js > phrases.json
  python tools/make-audio.py kk-issai-high.onnx ru_RU-dmitri-medium.onnx phrases.json [папка распознавателя]

Русский диктор глотает первый согласный фразы («что» звучит как «то»). Поэтому перед каждым предложением
он говорит короткое «да...», а запись отрезается ровно там, где начинается нужное слово: длительность звуков
сообщает сама модель. Распознаватель (sherpa-onnx-small-zipformer-ru-2024-09-18) проверяет, что первый звук слышен.
"""
import json, os, re, subprocess, sys
from pathlib import Path
import numpy as np
import onnxruntime
from piper import PiperVoice, SynthesisConfig

SPEAKERS = {'m': 1, 'f': 3}  # Исеке и Рая
OUT = Path(os.environ.get('AUDIO') or Path(__file__).resolve().parent.parent / 'audio')   # AUDIO=audio/deti для раздела малышей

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

LEAD = 'dˈa... '   # разгон диктора, в запись не попадает
class Russian:
    def __init__(self, path):
        self.voice = PiperVoice.load(path)
        # Длительности звуков (/Ceil_output_0) модель считает, но не отдаёт: дописываем их в список её ответов
        name = b'/Ceil_output_0'
        item = b'\x0a' + bytes([len(name)]) + name
        graph = b'\x62' + bytes([len(item)]) + item
        self.net = onnxruntime.InferenceSession(Path(path).read_bytes() + b'\x3a' + bytes([len(graph)]) + graph)
        self.rate = self.voice.config.sample_rate

    def sentence(self, sounds):
        ids, start = self.voice.config.phoneme_id_map, 0
        seq = [*ids['^'], *ids['_']]
        for i, c in enumerate([*LEAD, *sounds]):
            if i == len(LEAD):
                start = len(seq)
            if c in ids:
                seq += [*ids[c], *ids['_']]
        seq += ids['$']
        audio, lengths = self.net.run(None, {'input': np.array([seq], np.int64), 'input_lengths': np.array([len(seq)], np.int64),
                                             'scales': np.array([0.667, 1, 0.8], np.float32)})
        # 30 мс до слова плавно нарастают, чтобы не было щелчка
        cut = max(0, int(lengths.ravel()[:start].sum()) * 256 - 660)
        audio = audio.ravel()[cut:].copy()
        audio[:440] *= np.linspace(0, 1, 440)
        return audio

    def say(self, text):
        return np.concatenate([self.sentence(s) for s in self.voice.phonemize(text)])

class Ear:
    def __init__(self, folder):
        import sherpa_onnx
        part = lambda kind: str(sorted(Path(folder).glob(f'{kind}*.onnx'))[0])
        self.net = sherpa_onnx.OfflineRecognizer.from_transducer(part('encoder'), part('decoder'), part('joiner'), f'{folder}/tokens.txt', num_threads=4)

    def first_ok(self, text, audio, rate):
        words = lambda t: re.sub('[^а-я ]', '', t.lower().replace('ё', 'е')).split()
        s = self.net.create_stream()
        s.accept_waveform(rate, np.pad(audio, 1600))
        self.net.decode_stream(s)
        want, heard = words(text), words(s.result.text)
        return bool(heard) and heard[0][0] == want[0][0]

class KazakhEar:
    """Проверяет казахскую запись: слышен ли первый звук и похоже ли слово. Модель omnilingual-asr-1600-languages-300M-ctc-int8
    (релиз asr-models k2-fsa/sherpa-onnx), папку задаёт KK_EAR. Одиночное слово она узнаёт плохо, поэтому перед ним
    приклеивается известная фраза тем же голосом, а сравниваются не буквы, а классы звуков: похожие буквы модель путает."""
    KNOWN = 'Біз далада ойнадық.'
    def __init__(self, folder, kk):
        import sherpa_onnx
        self.net = sherpa_onnx.OfflineRecognizer.from_omnilingual_asr_ctc(model=f'{folder}/model.int8.onnx', tokens=f'{folder}/tokens.txt', num_threads=2)
        self.rate, self.known = kk.config.sample_rate, {}
        for who in SPEAKERS.values():
            cfg = SynthesisConfig(speaker_id=who, length_scale=1.2, noise_scale=0.5, noise_w_scale=0.4)
            for _ in range(20):   # сама приклеиваемая фраза должна узнаваться и перед другими словами, иначе проверка ничего не значит
                say = lambda text: np.concatenate([c.audio_float_array for c in kk.synthesize(text, cfg)])
                self.known[who] = np.concatenate([say(self.KNOWN), np.zeros(int(self.rate * .45), np.float32)])
                if all(re.search('ойнад', self.hear(np.concatenate([self.known[who], say(t)]))) for t in ('Бұл не?', 'Маған мынау керек', 'Қабылдау қашан?')):
                    break
    def hear(self, audio):
        s = self.net.create_stream()
        s.accept_waveform(self.rate, np.concatenate([audio, np.zeros(4000, np.float32)]).astype(np.float32))
        self.net.decode_stream(s)
        return s.result.text
    def classes(self, text):
        from unidecode import unidecode
        same = {'ә': 'a', 'ө': 'o', 'ү': 'u', 'ұ': 'u', 'і': 'i', 'ы': 'y', 'қ': 'k', 'ғ': 'g', 'ң': 'n', 'һ': 'h'}
        text = re.sub('[^a-z]', '', unidecode(''.join(same.get(c, c) for c in text.lower())).lower())
        for n, group in enumerate(['kqghx', 'td', 'pbfvw', 'szjc', 'mn', 'lr']):
            text = re.sub(f'[{group}]', str(n), text)
        return re.sub('[aeiouy]+', 'v', text)
    def score(self, text, audio, who):
        import difflib
        tail = re.search(r'ойнад\S*\s*(.*)', self.hear(np.concatenate([self.known[who], audio])))
        if not tail:
            return 0
        want, heard = self.classes(text), self.classes(tail[1])
        return difflib.SequenceMatcher(None, want, heard).ratio() + (want[:1] == heard[:1])   # от 0 до 2, больше 1 значит первый звук слышен

def mp3(path, rate):
    raw = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', str(path), '-f', 'f32le', '-ar', str(rate), '-ac', '1', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32)

def main(kazakh, russian, phrases, ear=None):
    kk, ru_voice, ear = PiperVoice.load(kazakh), Russian(russian), ear and Ear(ear)
    kk_ear = os.environ.get('KK_EAR') and KazakhEar(os.environ['KK_EAR'], kk)
    pace = float(os.environ.get('PACE', 1.1))   # малышам медленнее: PACE=1.5
    doubtful, redone = [], []
    OUT.mkdir(exist_ok=True)
    names = []
    for p in json.loads(Path(phrases).read_text('utf8')):
        names.append(p['name'])
        if p['voice'] == 'w':  # переводы девушки записывает make-audio-women.py
            continue
        target = OUT / f"{p['name']}.mp3"
        ru = p['voice'] == 'r'
        if target.exists():  # имя зависит от текста, поэтому старый файл подходит
            # RECHECK=1: казахские записи с непонятным началом переписываются (потом поднять FILES в sw.js)
            if ru or not (kk_ear and os.environ.get('RECHECK')) or kk_ear.score(spoken(p['text']), mp3(target, kk.config.sample_rate), SPEAKERS[p['voice']]) >= 1.5:
                continue
            redone.append(p['name'])
        if ru:
            text, rate = spoken_ru(p['text']), ru_voice.rate
            for _ in range(8):   # каждая запись немного другая, берём первую с отчётливым началом
                audio = ru_voice.say(text)
                if not ear or re.match(r'\W*\d', text) or ear.first_ok(text, audio, rate):
                    break
            else:
                doubtful.append(text)
        else:
            rate = kk.config.sample_rate
            cfg = SynthesisConfig(speaker_id=SPEAKERS[p['voice']], length_scale=pace, noise_scale=0.5, noise_w_scale=0.4 if kk_ear else 0.6)
            best = (-1, None)
            for _ in range(8 if kk_ear else 1):   # короткие слова модель иногда начинает не с начала: берём запись, где первый звук слышен
                audio = np.concatenate([c.audio_float_array for c in kk.synthesize(spoken(p['text']), cfg)])
                mark = kk_ear.score(spoken(p['text']), audio, SPEAKERS[p['voice']]) if kk_ear else 2
                if mark > best[0]:
                    best = (mark, audio)
                if mark >= 1.85:
                    break
            audio = best[1]
            if best[0] < 1.5:
                doubtful.append(f"{best[0]:.2f} {p['text']}")
        audio = np.pad(audio / max(0.01, np.abs(audio).max()) * (0.7 if ru else 0.85), (int(rate * .18) if kk_ear and not ru else 1100, 2200))   # телефон открывает звук не сразу, тишина бережёт первую букву
        subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-f', 's16le', '-ar', str(rate), '-ac', '1',
                        '-i', '-', '-b:a', '40k', str(target)],
                       input=(audio * 32767).astype('<i2').tobytes(), check=True)
    for f in OUT.glob('*.mp3'):
        if f.stem not in names:
            f.unlink()
    (OUT / 'index.json').write_text(json.dumps(sorted(names)))
    print(len(names), 'фраз')
    if redone:
        print('переписано:', len(redone), *redone)
    print('проверить слухом:', *doubtful, sep='\n')

if __name__ == '__main__':
    main(*sys.argv[1:])
