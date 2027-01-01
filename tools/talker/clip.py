"""Готовит персонажа для js/talker.js из короткого ролика на зелёном фоне.

На каждом кадре измеряет, насколько открыт рот и куда сдвинута голова, вырезает фон
и складывает кадры в scene/<имя>/ вместе с clip.json.

Запуск: python tools/talker/clip.py ролик.mp4 guy
Требуется: pip install opencv-python-headless, программа ffmpeg
"""
import json, subprocess, sys, tempfile
from pathlib import Path
import cv2
import numpy as np

SIZE = 640
# Координаты в кадрах ролика: лицо без рта (центр, радиус), рот (центр, полуразмеры), кадр молчания,
# куски с речью, вырезаемый квадрат (x, y, сторона), подбородок и плечи
CLIPS = {
    'guy': dict(face=(360, 265, 105), mouth=(360, 392, 62, 34), rest=66, parts=[(38, 56), (71, 106)], crop=(0, 0, 720), neck=(470, 560)),
    'girl': dict(face=(360, 215, 75), mouth=(357, 302, 42, 24), rest=104, parts=[(30, 47), (56, 88)], crop=(131, 40, 458), neck=(345, 420)),
}

def key(img):
    """Убирает зелёный фон и зелёный отсвет на краях."""
    p = img.astype(np.float32)
    b, g, r = cv2.split(p)
    top = np.maximum(r, b)
    extra = g - top
    alpha = np.clip(1 - (extra - 22) / 110, 0, 1)
    alpha = np.clip((cv2.GaussianBlur(alpha, (0, 0), .7) - .25) / .7, 0, 1)
    p[..., 1] = np.minimum(g, top + np.where(extra > 12, 0, 12))
    return np.dstack([p, alpha * 255]).clip(0, 255).astype(np.uint8)

def main(video, name):
    c = CLIPS[name]
    with tempfile.TemporaryDirectory() as tmp:
        subprocess.run(['ffmpeg', '-v', 'error', '-i', video, f'{tmp}/%03d.png'], check=True)
        frames = [cv2.imread(str(f)) for f in sorted(Path(tmp).glob('*.png'))]
    grey = [cv2.cvtColor(f, cv2.COLOR_BGR2GRAY).astype(np.float32) / 255 for f in frames]
    h, w = grey[0].shape
    fx, fy, fr = c['face']
    mask = np.zeros((h, w), np.uint8)
    cv2.ellipse(mask, (fx, fy), (fr, int(fr * .75)), 0, 0, 360, 255, -1)
    rest = c['rest']
    pose = [None] * len(frames)
    for order in (range(rest, len(frames)), range(rest - 1, -1, -1)):
        m = np.eye(2, 3, dtype=np.float32)
        for i in order:
            _, m = cv2.findTransformECC(grey[rest], grey[i], m.copy(), cv2.MOTION_EUCLIDEAN, (3, 60, 1e-5), mask, 5)
            pose[i] = m.copy()
    still = [cv2.warpAffine(f, m, (w, h), flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP) for f, m in zip(frames, pose)]

    # Рот открыт настолько, насколько видны зубы и тёмное между губами
    mx, my, mw, mh = c['mouth']
    def inner(img):
        hsv = cv2.cvtColor(img[my - mh:my + mh, mx - mw:mx + mw], cv2.COLOR_BGR2HSV).astype(int)
        return float(((hsv[..., 2] < 75) | ((hsv[..., 1] < 70) & (hsv[..., 2] > 130))).mean())
    raw = np.array([inner(s) for s in still])
    low = np.median(raw[max(0, rest - 3):rest + 4])
    keep = [rest] + [i for a, b in c['parts'] for i in range(a, b + 1)]
    openness = np.clip((raw - low) / (raw[keep].max() - low), 0, 1)

    # Непохожесть кадров после совмещения голов: по ней движок выбирает, где можно перейти с куска на кусок
    zone = [cv2.GaussianBlur(s, (0, 0), 2)[my - 2 * mh:my + 2 * mh:3, mx - 2 * mw:mx + 2 * mw:3].astype(np.float32) for s in (still[i] for i in keep)]
    apart = [[int(round(float(np.abs(a - b).mean()) * 10)) for b in zone] for a in zone]

    x, y, side = c['crop']
    k = SIZE / side
    out = Path(__file__).resolve().parents[2] / 'scene' / name
    out.mkdir(parents=True, exist_ok=True)
    heads = []
    for n, i in enumerate(keep):
        img = cv2.resize(key(frames[i])[y:y + side, x:x + side], (SIZE, SIZE), interpolation=cv2.INTER_AREA if k < 1 else cv2.INTER_CUBIC)
        cv2.imwrite(str(out / f'{n:02d}.webp'), img, [cv2.IMWRITE_WEBP_QUALITY, 72])
        px, py = pose[i] @ np.array([fx, fy, 1])
        heads.append([round(float(px - fx) * k, 1), round(float(py - fy) * k, 1), round(float(np.arctan2(pose[i][1, 0], pose[i][0, 0])), 4)])
    data = dict(count=len(keep), fps=24, size=SIZE, neck=[round((v - y) * k) for v in c['neck']], face=round((fy - y) * k),
                # Первый кадр молчит; у остальных указан кадр, который в ролике идёт следом
                next=[-1] + [n + 1 if n + 1 < len(keep) and keep[n + 1] == i + 1 else -1 for n, i in enumerate(keep) if n],
                open=[round(float(openness[i]), 2) for i in keep], head=heads, apart=apart)
    (out / 'clip.json').write_text(json.dumps(data, separators=(',', ':')))
    print(name, len(keep), 'кадров', sum(f.stat().st_size for f in out.iterdir()) // 1024, 'КБ')
    print('рот', data['open'])
    print('голова', [max(abs(p[i]) for p in heads) for i in range(3)], 'непохожесть', np.median(apart), np.max(apart))

if __name__ == '__main__':
    main(*sys.argv[1:])
