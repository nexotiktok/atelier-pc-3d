import sys
from PIL import Image, ImageDraw
# usage: gridsheet.py out.png id:idx id:idx ...  (grille tous les 100 px, coordonnées d'origine 1600)
items = sys.argv[2:]; S = 480; cols = 3
W = Image.new('RGB', (S * cols, S * ((len(items) + cols - 1) // cols)), 'white'); d = ImageDraw.Draw(W)
for i, it in enumerate(items):
    pid, idx = it.split(':'); im = Image.open(f'assets/photos/{pid}/{idx}.jpg').convert('RGB'); sc = S / max(im.size)
    im = im.resize((int(im.size[0] * sc), int(im.size[1] * sc))); ox, oy = (i % cols) * S, (i // cols) * S; W.paste(im, (ox, oy))
    for g in range(0, 1601, 100):
        c = (255, 0, 0) if g % 400 == 0 else (255, 170, 170)
        d.line([(ox + g * sc, oy), (ox + g * sc, oy + S)], fill=c, width=1); d.line([(ox, oy + g * sc), (ox + S, oy + g * sc)], fill=c, width=1)
    d.text((ox + 3, oy + 3), it, fill='blue')
W.save(sys.argv[1])
