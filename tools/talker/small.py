"""Уменьшенные кадры персонажей для телефона: scene/<имя>/NN.webp в scene/<имя>/s/NN.webp.

pip install pillow; python tools/talker/small.py (из корня сайта)
"""
import glob, os
from PIL import Image

for name in ('guy', 'girl'):
    os.makedirs(f'scene/{name}/s', exist_ok=True)
    for f in glob.glob(f'scene/{name}/*.webp'):
        Image.open(f).resize((400, 400), Image.LANCZOS).save(
            f'scene/{name}/s/{os.path.basename(f)}', 'webp', quality=66, alpha_quality=50, method=6)
