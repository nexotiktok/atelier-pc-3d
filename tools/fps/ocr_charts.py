"""Transcrit les graphiques TechPowerUp (barres « Carte: xx.x FPS ») en JSON : tools/fps/tpu_raw.json.
Chaque valeur garde sa source (URL de l'image). Contrôle : nombre de barres lues vs attendues, revue visuelle manuelle."""
import subprocess, re, json, os, glob
from PIL import Image, ImageOps
H = os.path.dirname(os.path.abspath(__file__)); out = {}
for f in sorted(glob.glob(H + '/charts/*.png')):
    rev, rest = os.path.basename(f)[:-4].split('--'); m = re.match(r'(.+)-(\d{4})-(\d{3,4})$', rest); game, res = m.group(1), m.group(3) + 'p'
    im = Image.open(f).convert('L'); im = im.crop((14, 80, im.width, im.height))
    import numpy as np; a = np.array(im); gray = (a > 40) & (a < 200)  # fond blanc à droite des barres -> gris (sinon il serait pris pour du texte)
    for y in range(a.shape[0]):
        xs = np.where(gray[y])[0]; a[y, (xs.max() + 1 if len(xs) > 20 else 0):] = 128
    im = Image.fromarray(a); im = im.resize((im.width * 3, im.height * 3), Image.LANCZOS)
    im = im.point(lambda v: 0 if v > 180 else 255)  # texte blanc sur barres -> noir sur blanc (en-tête retiré)
    tmp = '/tmp/ocr.png'; im.save(tmp)
    txt = subprocess.run(['tesseract', tmp, '-', '--psm', '6'], capture_output=True, text=True).stdout
    rows = []
    for line in txt.splitlines():
        mm = re.search(r'((?:RTX|RX|Arc|GTX|Sapphire|ASUS)[\w +\-\.]*?)\s*(\d+)\s*GB[:;]?\s*([\d]+[\.,]\d)\s*FPS', line)
        if mm: rows.append([re.sub(r'\s+', ' ', mm.group(1)).strip() + ' ' + mm.group(2) + ' GB', float(mm.group(3).replace(',', '.'))])
    out.setdefault(game, {}).setdefault(res, {})[rev] = dict(src=f'https://www.techpowerup.com/review/{rev}/images/{game}-{res.replace("p","")}.png', rows=rows)
    print(game, res, rev[:20], len(rows))
json.dump(out, open(H + '/tpu_raw.json', 'w'), indent=1)
