"""Склеивает кадры персонажа в пачки: браузер делает 3 запроса вместо 56.
Запуск из корня: python3 tools/talker/pack.py . После новых кадров поднимите PACK в js/talker.js."""
import json, pathlib, struct

for name in ('guy', 'girl'):
    home = pathlib.Path('scene') / name
    count = json.loads((home / 'clip.json').read_text())['count']
    rare = [i for i in range(1, count) if i % 4 == 0]
    rest = [i for i in range(1, count) if i % 4]
    for folder in (home, home / 's'):
        for label, frames in (('a', rare), ('b', rest)):
            files = [(folder / f'{i:02d}.webp').read_bytes() for i in frames]
            head = struct.pack('<H', len(frames)) + b''.join(struct.pack('<HI', i, len(f)) for i, f in zip(frames, files))
            (folder / f'{label}.bin').write_bytes(head + b''.join(files))
            print(folder, label, len(frames), sum(map(len, files)) // 1000, 'КБ')
