import json, sys, os
from PIL import Image, ImageDraw
man = json.load(open('assets/photos/manifest.json'))
cat = sys.argv[1]; out = sys.argv[2]; S = int(sys.argv[3]) if len(sys.argv) > 3 else 200
rows = [(k, v) for k, v in man.items() if v['cat'] == cat]
n = max(len(v['photos']) for _, v in rows)
W = Image.new('RGB', (S * n, (S + 16) * len(rows)), 'white'); d = ImageDraw.Draw(W)
for r, (k, v) in enumerate(rows):
    for c, p in enumerate(v['photos']):
        try: im = Image.open(p['file']).convert('RGB'); im.thumbnail((S, S)); W.paste(im, (c * S, r * (S + 16) + 16))
        except Exception as e: pass
    d.text((2, r * (S + 16) + 2), f"{k} {v['name'][:60]}", fill='red')
W.save(out)
