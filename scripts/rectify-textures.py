"""Pull the two lit screens out of the reference photo and square them up."""
import sys
import numpy as np
from PIL import Image
src, out = sys.argv[1:3]
im = Image.open(src).convert("RGB")
k = im.width / 2000  # corner coordinates below are for a 2000px-wide photo
def rectify(quad, size, name):
    w, h = size
    rows, rhs = [], []
    for (X, Y), (x, y) in zip([(0, 0), (w, 0), (w, h), (0, h)], quad):
        x *= k; y *= k
        rows += [[X, Y, 1, 0, 0, 0, -x * X, -x * Y], [0, 0, 0, X, Y, 1, -y * X, -y * Y]]
        rhs += [x, y]
    c = np.linalg.solve(np.array(rows, float), np.array(rhs, float))
    im.transform(size, Image.Transform.PERSPECTIVE, c, Image.Resampling.BICUBIC).save(f"{out}/{name}", quality=92)
rectify([(553, 494), (1569, 485), (1566, 725), (561, 731)], (2048, 494), "billboard.jpg")
rectify([(0, 633), (236, 641), (239, 777), (0, 805)], (1024, 512), "screen.jpg")
im.resize((1600, 1200), Image.Resampling.LANCZOS).save(f"{out}/photo.jpg", quality=84)
