#!/usr/bin/env python3
"""Cut a Gemini badge image (flat light-grey background) out to a 1024x1024 transparent PNG.

Usage: scripts/badge-cutout.py <input.jpg> mobile/assets/badges/<artId>.png
Needs: pip install pillow numpy scipy
"""
import sys, numpy as np
from PIL import Image
from scipy import ndimage
src, dst = sys.argv[1], sys.argv[2]
a = np.asarray(Image.open(src).convert('RGB')).astype(np.float32)
h, w, _ = a.shape
edge = np.concatenate([a[:8].reshape(-1,3), a[-8:].reshape(-1,3), a[:, :8].reshape(-1,3), a[:, -8:].reshape(-1,3)])
bg = np.median(edge, axis=0)
d = np.linalg.norm(a - bg, axis=2)
alpha = np.clip((d - 10) / 30, 0, 1)
# keep the biggest connected shape (figure + equipment), drop stray lines/specks
lab, n = ndimage.label(alpha > 0.5)
if n > 1:
    sizes = ndimage.sum(np.ones_like(lab), lab, range(1, n + 1))
    keep = lab == (np.argmax(sizes) + 1)
    keep = ndimage.binary_fill_holes(keep) | keep
    keep = ndimage.binary_dilation(keep, iterations=3)
    alpha = alpha * keep
# un-mix the grey from soft edges
am = np.maximum(alpha, 1e-3)[..., None]
rgb = np.clip((a - (1 - alpha[..., None]) * bg) / am, 0, 255)
out = np.dstack([rgb, alpha * 255]).astype(np.uint8)
img = Image.fromarray(out, 'RGBA')
# square crop around the shape with a margin, then 1024x1024
ys, xs = np.where(alpha > 0.05)
cx, cy = (xs.min() + xs.max()) / 2, (ys.min() + ys.max()) / 2
side = max(xs.max() - xs.min(), ys.max() - ys.min()) * 1.08
box = tuple(int(v) for v in (cx - side/2, cy - side/2, cx + side/2, cy + side/2))
canvas = Image.new('RGBA', (box[2]-box[0], box[3]-box[1]), (0, 0, 0, 0))
canvas.paste(img.crop(box), (0, 0))
canvas.resize((1024, 1024), Image.LANCZOS).save(dst)
print('bg', bg, 'components', n)
