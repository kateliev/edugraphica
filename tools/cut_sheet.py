"""Edugraphica — cut the anatomy turnaround sheets into transparent per-view pictures.

Input (anatomy/img/): three pixel-aligned sheets made with Gemini, each with the figure
three times: front | back | side (facing left).
    body+skin.jpg      the body          -> skin-{front,back,side}.png
    body+muscles.jpg   the muscles       -> muscles-{front,back,side}.png
                       (its labels, leader lines and dots are removed: everything outside the
                       body outline goes, and grey line pixels inside it are painted over)
    skeleton.jpg       the skeleton      -> skeleton-{front,back,side}.png
All three layers of a view use the same crop, so they lie exactly over each other; the side
view is mirrored to face right. Prints where each view goes in the 200 x 440 diagram box
(head top y = 10, soles y = 426, figure centred on x = 100): copy it into IMG in anatomy/body.js.

Usage:  python tools/cut_sheet.py [anatomy/img]
Needs Pillow and numpy.
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageOps

DIR = Path(sys.argv[1] if len(sys.argv) > 1 else 'anatomy/img')
TOP, SOLE, CX = 10, 426, 100
MARGIN = 6


def load(name):
    return np.asarray(Image.open(DIR / name).convert('RGB')).astype(np.int16)


def figure_mask(a):
    """Not background: flood the near-white background from the border."""
    im = Image.fromarray(a.astype(np.uint8))
    h, w = a.shape[:2]
    for x, y in [(0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1)] + [(x, 0) for x in range(0, w, 16)] + [(x, h - 1) for x in range(0, w, 16)] \
            + [(0, y) for y in range(0, h, 16)] + [(w - 1, y) for y in range(0, h, 16)]:
        if im.getpixel((x, y)) != (255, 0, 255) and sum(im.getpixel((x, y))) > 700:
            ImageDraw.floodfill(im, (x, y), (255, 0, 255), thresh=40)
    b = np.asarray(im).astype(np.int16)
    return ~((b[..., 0] == 255) & (b[..., 1] == 0) & (b[..., 2] == 255))


def dilate(m, r=1):
    out = m.copy()
    for dy in range(-r, r + 1):
        for dx in range(-r, r + 1):
            out |= np.roll(np.roll(m, dy, 0), dx, 1)
    return out


def inpaint(a, mask, rounds=60):
    """Fill masked pixels from their unmasked neighbours, layer by layer (simple diffusion)."""
    a = a.astype(np.float32).copy()
    known = ~mask
    for _ in range(rounds):
        if known.all():
            break
        acc = np.zeros_like(a)
        n = np.zeros(mask.shape, np.float32)
        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1):
                if dx or dy:
                    k = np.roll(np.roll(known, dy, 0), dx, 1)
                    acc += np.roll(np.roll(a, dy, 0), dx, 1) * k[..., None]
                    n += k
        grow = ~known & (n > 0)
        a[grow] = acc[grow] / n[grow][:, None]
        known |= grow
    return a


skin, mus, ske = load('body+skin.jpg'), load('body+muscles.jpg'), load('skeleton.jpg')
h, w = skin.shape[:2]
body = figure_mask(skin)
bones = figure_mask(ske)


def leader_lines(a, body):
    """Mask of the label leader lines inside the body. Every line leaves its label horizontally,
    outside the body; inside, it is a thin straight line (level or slanted) darker than the pixels
    3 px above and below. Follow each one from the body edge inwards, keeping to a straight line
    once its slope is known, and add a disc for the dot at its end."""
    lum = a.mean(axis=2)
    h, w = lum.shape
    dark_out = ~body & (lum < 200)
    mask = np.zeros_like(body)
    for y in range(3, h - 3):
        x = 0
        while x < w:
            if not dark_out[y, x]:
                x += 1
                continue
            x0 = x
            while x < w and dark_out[y, x]:
                x += 1
            if x - x0 < 6:                      # a run of at least 6 px: a line, not a letter
                continue
            for start, step in ((x, 1), (x0 - 1, -1)):
                if not (0 <= start < w and body[y, start:start + 3 * step:step].any()):
                    continue
                cx, cy, miss, pts = start, float(y), 0, [(start, y)]
                contrast = lambda yc, xc: min(lum[yc - 3, xc], lum[yc + 3, xc]) - lum[yc, xc]
                while 0 <= cx < w and miss < 3:
                    if len(pts) >= 8:          # straight line: predict y from the slope so far
                        (ax, ay), (bx, by) = pts[0], pts[-1]
                        cy = ay + (by - ay) / (bx - ax) * (cx - ax) if bx != ax else by
                    yc0 = int(round(cy))
                    best = max((yc for yc in (yc0 - 1, yc0, yc0 + 1) if 3 <= yc < h - 3), key=lambda yc: contrast(yc, cx))
                    if contrast(best, cx) > 18:
                        mask[best, cx] = True
                        pts.append((cx, best))
                        if len(pts) < 8:
                            cy = best
                        miss = 0
                    else:
                        miss += 1
                    cx += step
                lx, ly = pts[-1]
                yy, xx = np.ogrid[:h, :w]
                mask |= (yy - ly) ** 2 + (xx - lx) ** 2 <= 20
    return mask


# muscle sheet: remove the label leader lines and their dots inside the body
mus_clean = inpaint(mus, dilate(leader_lines(mus, body), 1))

thirds = {'front': (0, w // 3), 'back': (w // 3, 2 * w // 3), 'side': (2 * w // 3, w)}
for view, (a, bnd) in thirds.items():
    ys, xs = np.nonzero(body[:, a:bnd])
    top, sole, cx = ys.min(), ys.max(), (xs.min() + xs.max()) / 2 + a
    ys2, xs2 = np.nonzero(bones[:, a:bnd])
    x0 = min(xs.min(), xs2.min()) + a - MARGIN
    x1 = max(xs.max(), xs2.max()) + a + MARGIN + 1
    y0 = min(top, ys2.min()) - MARGIN
    y1 = max(sole, ys2.max()) + MARGIN + 1
    s = (SOLE - TOP) / (sole - top)
    for name, arr, alpha in (('skin', skin, body), ('muscles', mus_clean, body), ('skeleton', ske, bones)):
        rgba = np.dstack([np.clip(arr, 0, 255).astype(np.uint8), (alpha * 255).astype(np.uint8)])
        im = Image.fromarray(rgba[y0:y1, x0:x1], 'RGBA')
        if view == 'side':
            im = ImageOps.mirror(im)
        im.save(DIR / f'{name}-{view}.png', optimize=True)
    # placement of the crop: figure centre at CX (mirrored for the side view), head top at TOP
    off = (x1 - cx) if view == 'side' else (cx - x0)
    print(f"{view}: {{ x: {CX - off * s:.1f}, y: {TOP - (top - y0) * s:.1f}, w: {(x1 - x0) * s:.1f}, h: {(y1 - y0) * s:.1f} }}")
