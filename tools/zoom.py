import sys
from PIL import Image, ImageDraw
# usage: zoom.py out.png path_or_id:idx x0 y0 x1 y1 [step=50] [size=1000]
out, src = sys.argv[1], sys.argv[2]
x0, y0, x1, y1 = map(int, sys.argv[3:7]); step = int(sys.argv[7]) if len(sys.argv) > 7 else 50; S = int(sys.argv[8]) if len(sys.argv) > 8 else 1000
path = src if '/' in src else 'assets/photos/%s/%s.jpg' % tuple(src.split(':'))
im = Image.open(path).convert('RGB').crop((x0, y0, x1, y1)); sc = S / max(im.size)
im = im.resize((int(im.size[0] * sc), int(im.size[1] * sc))); d = ImageDraw.Draw(im)
for g in range((x0 // step) * step, x1 + 1, step):
    if g < x0: continue
    X = (g - x0) * sc; d.line([(X, 0), (X, im.size[1])], fill=(255, 0, 0) if g % (step * 4) == 0 else (255, 160, 160)); d.text((X + 2, 2), str(g), fill=(0, 0, 255))
for g in range((y0 // step) * step, y1 + 1, step):
    if g < y0: continue
    Y = (g - y0) * sc; d.line([(0, Y), (im.size[0], Y)], fill=(255, 0, 0) if g % (step * 4) == 0 else (255, 160, 160)); d.text((2, Y + 2), str(g), fill=(0, 0, 255))
im.save(out)
