#!/usr/bin/env python3
"""Separate the existing flat editorial artwork into transparent motion planes.

Requires ImageMagick. Original WebP files remain the source and reduced-motion
fallback. No generated layers or input images leave the workspace.

Planes:
  center   neutral ink drawing (the black line work)
  outer-a  green washes and accents
  outer-b  clay/terracotta accents

Color fills are extended underneath nearby ink, so a wash plane can slide
without exposing paper where a line used to cover it.
"""
import colorsys
import math
import subprocess
from collections import deque
from pathlib import Path

PAPER = (242, 232, 217)
PAPER_CLASS, INK_CLASS, GREEN_CLASS, CLAY_CLASS = 0, 1, 2, 3
PAPER_TOLERANCE = 12
FILL_DEPTH = 16  # px of wash color carried underneath crossing ink
WASH_EDGE = 6  # px of pale anti-aliased edge absorbed into a wash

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


def classify(red: int, green: int, blue: int) -> int:
    """Sort one pixel into paper, neutral ink, green wash, or clay accent."""
    distance = math.sqrt((red - PAPER[0]) ** 2 + (green - PAPER[1]) ** 2 + (blue - PAPER[2]) ** 2)
    # Wide enough to drop the anti-aliased paper fringe, so no ghost rim is left
    # on the ink plane around a wash that moves away.
    if distance <= PAPER_TOLERANCE:
        return PAPER_CLASS
    maximum, minimum = max(red, green, blue), min(red, green, blue)
    chroma = maximum - minimum
    # Near-neutral pixels are ink; any tint comes from a wash blended into it.
    if chroma < 14:
        return INK_CLASS
    hue, _, _ = colorsys.rgb_to_hsv(red / 255, green / 255, blue / 255)
    degrees = hue * 360
    # Paper grain is warm with low chroma; require a clear cast before moving a
    # pixel off the ink plane, otherwise gray strokes drift into the washes.
    if 65 <= degrees <= 195 and green >= red * 1.03 and green - red >= 5 and chroma >= 15:
        return GREEN_CLASS
    if (degrees <= 48 or degrees >= 330) and red >= green * 1.12 and red - blue >= 45 and chroma >= 40:
        return CLAY_CLASS
    return INK_CLASS


def alpha_for(red: int, green: int, blue: int) -> float:
    distance = math.sqrt((red - PAPER[0]) ** 2 + (green - PAPER[1]) ** 2 + (blue - PAPER[2]) ** 2)
    return min(1, max(0, (distance - PAPER_TOLERANCE) / 18))


def write_pixel(output: bytearray, pixel: int, red: int, green: int, blue: int, alpha: float) -> None:
    j = pixel * 4
    for channel, value in enumerate((red, green, blue)):
        output[j + channel] = round(max(0, min(255, PAPER[channel] + (value - PAPER[channel]) / alpha)))
    output[j + 3] = round(alpha * 255)


def split_hands(name: str, width: int, height: int, rgb: bytes, kind: bytearray) -> list[bytearray]:
    """The organization hero splits its two hands instead of its color washes."""
    planes = [bytearray(width * height * 4) for _ in range(3)]
    for pixel in range(width * height):
        cls = kind[pixel]
        if cls == PAPER_CLASS:
            continue
        i = pixel * 3
        red, green, blue = rgb[i], rgb[i + 1], rgb[i + 2]
        plane = 0 if cls in (GREEN_CLASS, CLAY_CLASS) else 1 if pixel % width < width / 2 else 2
        write_pixel(planes[plane], pixel, red, green, blue, alpha_for(red, green, blue))
    return planes


def dominant_color(rgb: bytes, kind: bytearray, cls: int) -> tuple[int, int, int]:
    """Median-ish color of a wash: average of the central half of its pixels."""
    buckets = []
    for pixel, value in enumerate(kind):
        if value == cls:
            i = pixel * 3
            buckets.append((rgb[i], rgb[i + 1], rgb[i + 2]))
    if not buckets:
        return PAPER
    buckets.sort(key=lambda c: c[0] + c[1] + c[2])
    middle = buckets[len(buckets) // 4: len(buckets) * 3 // 4] or buckets
    red = sum(c[0] for c in middle) // len(middle)
    green = sum(c[1] for c in middle) // len(middle)
    blue = sum(c[2] for c in middle) // len(middle)
    return red, green, blue


def separate_struck_wash(width: int, height: int, rgb: bytes, kind: bytearray) -> None:
    """Keep dark ink blended over a wash on the ink plane.

    A dark pixel with a wash hue is usually the wash's own shaded edge, which
    must travel with the wash. But where a black stroke crosses a wash, the
    blended edge pixels are also dark and tinted; those hug real ink and belong
    to the drawing, so move them back when a strongly black pixel is nearby.
    """
    pixels = width * height
    solid_ink = bytearray(pixels)
    for pixel in range(pixels):
        if kind[pixel] != INK_CLASS:
            continue
        i = pixel * 3
        red, green, blue = rgb[i], rgb[i + 1], rgb[i + 2]
        if max(red, green, blue) < 55 and max(red, green, blue) - min(red, green, blue) < 14:
            solid_ink[pixel] = 1
    moved: list[int] = []
    for pixel in range(pixels):
        if kind[pixel] not in (GREEN_CLASS, CLAY_CLASS):
            continue
        i = pixel * 3
        if max(rgb[i], rgb[i + 1], rgb[i + 2]) >= 90:
            continue
        column, row = pixel % width, pixel // width
        near_ink = False
        for dy in range(-2, 3):
            ny = row + dy
            if ny < 0 or ny >= height:
                continue
            for dx in range(-2, 3):
                nx = column + dx
                if 0 <= nx < width and solid_ink[ny * width + nx]:
                    near_ink = True
                    break
            if near_ink:
                break
        if near_ink:
            moved.append(pixel)
    for pixel in moved:
        kind[pixel] = INK_CLASS


def absorb_wash_fringe(width: int, height: int, rgb: bytes, kind: bytearray) -> None:
    """Fold pale ink-classified flecks that hug a wash back into the wash plane.

    Anti-aliased rims and grain specks around a painted shape carry almost no
    darkness; left on the ink plane they read as a ghost outline once the wash
    slides away. Real drawing strokes contain strongly dark pixels, so they stay.
    """
    pixels = width * height
    seen = bytearray(pixels)
    for start in range(pixels):
        if seen[start] or kind[start] != INK_CLASS:
            continue
        queue: deque[int] = deque([start])
        seen[start] = 1
        members: list[int] = []
        darkest = 255
        touches_wash = False
        wash_class = INK_CLASS
        while queue:
            pixel = queue.popleft()
            members.append(pixel)
            column, row = pixel % width, pixel // width
            i = pixel * 3
            darkest = min(darkest, max(rgb[i], rgb[i + 1], rgb[i + 2]))
            for dx in (-1, 0, 1):
                for dy in (-1, 0, 1):
                    nx, ny = column + dx, row + dy
                    if nx < 0 or ny < 0 or nx >= width or ny >= height:
                        continue
                    neighbour = ny * width + nx
                    if kind[neighbour] in (GREEN_CLASS, CLAY_CLASS):
                        touches_wash = True
                        wash_class = kind[neighbour]
                    if not seen[neighbour] and kind[neighbour] == INK_CLASS:
                        seen[neighbour] = 1
                        queue.append(neighbour)
        if touches_wash and darkest >= 90 and len(members) <= 1200:
            for pixel in members:
                kind[pixel] = wash_class


def split_washes(width: int, height: int, rgb: bytes, kind: bytearray) -> list[bytearray]:
    """Ink stays on the center plane; green and clay washes move independently."""
    pixels = width * height
    planes = [bytearray(pixels * 4) for _ in range(3)]

    # Pale anti-aliased wash edges belong to the wash, not the ink drawing.
    absorb_wash_fringe(width, height, rgb, kind)
    separate_struck_wash(width, height, rgb, kind)
    washes = bytearray(kind)
    queue: deque[tuple[int, int]] = deque()
    for pixel in range(pixels):
        if kind[pixel] in (GREEN_CLASS, CLAY_CLASS):
            queue.append((pixel, 0))
    while queue:
        pixel, depth = queue.popleft()
        if depth >= WASH_EDGE:
            continue
        column, row = pixel % width, pixel // width
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            nx, ny = column + dx, row + dy
            if nx < 0 or ny < 0 or nx >= width or ny >= height:
                continue
            neighbour = ny * width + nx
            if kind[neighbour] != INK_CLASS or washes[neighbour] != INK_CLASS:
                continue
            i = neighbour * 3
            red, green, blue = rgb[i], rgb[i + 1], rgb[i + 2]
            if max(red, green, blue) < 120:
                continue  # dark ink crossing the wash stays on the ink plane
            if red > green or green < blue:
                continue  # warm or bluish neutral, not a green wash edge
            washes[neighbour] = kind[pixel]
            queue.append((neighbour, depth + 1))

    for pixel in range(pixels):
        cls = washes[pixel]
        if cls == PAPER_CLASS:
            continue
        i = pixel * 3
        red, green, blue = rgb[i], rgb[i + 1], rgb[i + 2]
        plane = 0 if cls == INK_CLASS else 1 if cls == GREEN_CLASS else 2
        write_pixel(planes[plane], pixel, red, green, blue, alpha_for(red, green, blue))

    # Carry a flat wash color underneath crossing ink so a sliding plane leaves no seam.
    green_fill = dominant_color(rgb, washes, GREEN_CLASS)
    clay_fill = dominant_color(rgb, washes, CLAY_CLASS)
    carried = bytearray([255]) * pixels
    queue = deque()
    for pixel in range(pixels):
        if washes[pixel] in (GREEN_CLASS, CLAY_CLASS):
            carried[pixel] = washes[pixel]
            queue.append((pixel, 0))
    while queue:
        pixel, depth = queue.popleft()
        if depth >= FILL_DEPTH:
            continue
        column, row = pixel % width, pixel // width
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            nx, ny = column + dx, row + dy
            if nx < 0 or ny < 0 or nx >= width or ny >= height:
                continue
            neighbour = ny * width + nx
            if washes[neighbour] != INK_CLASS or carried[neighbour] != 255:
                continue
            carried[neighbour] = carried[pixel]
            queue.append((neighbour, depth + 1))
    for pixel in range(pixels):
        wash = carried[pixel]
        if wash == 255 or washes[pixel] == wash:
            continue
        plane = 1 if wash == GREEN_CLASS else 2
        output = planes[plane]
        j = pixel * 4
        output[j:j + 3] = bytes(green_fill if wash == GREEN_CLASS else clay_fill)
        output[j + 3] = 255
    return planes


def split(name: str, source: str) -> None:
    width, height = map(int, subprocess.check_output(['identify', '-format', '%w %h', source]).decode().split())
    rgb = subprocess.check_output(['convert', source, '-depth', '8', 'rgb:-'])
    kind = bytearray(width * height)
    for pixel in range(width * height):
        i = pixel * 3
        kind[pixel] = classify(rgb[i], rgb[i + 1], rgb[i + 2])

    planes = split_hands(name, width, height, rgb, kind) if name == 'hero-organization' else split_washes(width, height, rgb, kind)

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
