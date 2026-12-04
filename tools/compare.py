# python3 tools/compare.py out.png "Titre" photo.jpg rendu1.png [rendu2.png ...]  → [rendus 3D | photo LDLC]
import sys
from PIL import Image, ImageDraw, ImageFont
out, title, ph, *renders = sys.argv[1:]
H = 520
def fit(p):
    im = Image.open(p).convert('RGB'); sc = H / im.size[1]; return im.resize((int(im.size[0] * sc), H))
ims = [fit(r) for r in renders]; pim = fit(ph)
W = sum(i.size[0] for i in ims) + pim.size[0] + 10 * len(ims)
C = Image.new('RGB', (W, H + 40), (24, 26, 30)); d = ImageDraw.Draw(C)
try: f = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 18)
except Exception: f = None
x = 0
for i, im in enumerate(ims): C.paste(im, (x, 40)); d.text((x + 8, 10), f'3D (rendu {i + 1})', fill=(230, 230, 230), font=f); x += im.size[0] + 10
C.paste(pim, (x, 40)); d.text((x + 8, 10), 'Photo produit LDLC', fill=(255, 210, 120), font=f)
d.text((W - pim.size[0] - 10 - 8 * len(title) - 40, 10), title, fill=(150, 200, 255), font=f)
C.save(out)
