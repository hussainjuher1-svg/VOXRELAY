#!/usr/bin/env python3
"""Separate the existing flat editorial artwork into transparent motion planes.

Requires ImageMagick. Original WebP files remain the source and reduced-motion
fallback. No generated layers or input images leave the workspace.
"""
import math
import subprocess
from pathlib import Path

PAPER = (242, 232, 217)
ARTWORKS = {
    'hero-workflow': 'public/images/editorial-hero/workflow.webp',
    'hero-interpreter': 'public/images/editorial-hero/interpreter.webp',
    'hero-organization': 'public/images/editorial-hero/organization.webp',
    'chapter-01': 'public/images/editorial-ink/prepare.webp',
    'chapter-02': 'public/images/editorial-ink/listen.webp',
    'chapter-03': 'public/images/editorial-ink/close.webp',
    'study-interpreter': 'public/images/editorial-ink/interpreter-at-work.webp',
    'study-organization': 'public/images/editorial-ink/working-together.webp',
}


def split(name: str, source: str) -> None:
    width, height = map(int, subprocess.check_output(['identify', '-format', '%w %h', source]).decode().split())
    rgb = subprocess.check_output(['convert', source, '-depth', '8', 'rgb:-'])
    planes = [bytearray(width * height * 4) for _ in range(3)]
    for pixel in range(width * height):
        i = pixel * 3
        red, green, blue = rgb[i:i + 3]
        distance = math.sqrt(sum((value - paper) ** 2 for value, paper in zip((red, green, blue), PAPER)))
        if distance <= 5:
            continue
        alpha = min(1, (distance - 5) / 18)
        maximum = max(red, green, blue)
        chroma = maximum - min(red, green, blue)
        green_ink = chroma > 26 and maximum > 90 and green > red * 1.07
        clay_ink = chroma > 26 and maximum > 90 and red > green * 1.12
        if name == 'hero-organization':
            # The two hands are separate; the speech forms remain grounded.
            plane = 0 if green_ink or clay_ink else 1 if pixel % width < width / 2 else 2
        else:
            # Keep the main ink drawing intact; animate the two colored accents.
            plane = 1 if green_ink else 2 if clay_ink else 0
        output = planes[plane]
        j = pixel * 4
        for channel, value in enumerate((red, green, blue)):
            output[j + channel] = round(max(0, min(255, PAPER[channel] + (value - PAPER[channel]) / alpha)))
        output[j + 3] = round(alpha * 255)

    folder = Path('public/images/editorial-motion') / name
    folder.mkdir(parents=True, exist_ok=True)
    for index, label in enumerate(('center', 'outer-a', 'outer-b')):
        subprocess.run([
            'convert', '-size', f'{width}x{height}', '-depth', '8', 'rgba:-',
            '-define', 'webp:lossless=true', str(folder / f'{label}.webp'),
        ], input=planes[index], check=True)
    print(name)


if __name__ == '__main__':
    for key, path in ARTWORKS.items():
        split(key, path)
