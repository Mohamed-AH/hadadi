"""Shrinks the home-screen PNGs (icons, iOS launch screens) to 256-colour palettes: the teak gradient makes full-colour
PNGs 5–20× larger for no visible gain. Called by render_png.mjs. Needs Pillow. Usage: python3 tools/logo/shrink_png.py <png>..."""
import sys
from PIL import Image

for f in sys.argv[1:]:
    im = Image.open(f)
    im.load()
    q = im.quantize(256, method=Image.Quantize.FASTOCTREE if im.mode == "RGBA" else Image.Quantize.MEDIANCUT)
    q.save(f, optimize=True)
