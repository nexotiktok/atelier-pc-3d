"""Transcrit le graphique « Relative Performance – Games 1280x720 » du test TechPowerUp du Ryzen 7 9800X3D (RTX 4090) -> tools/fps/tpu_cpu.json"""
import subprocess, re, json, os
import numpy as np
from PIL import Image
H = os.path.dirname(os.path.abspath(__file__))
R = 'amd-ryzen-7-9800x3d'; f = f'{H}/charts/cpu--{R}--relative-performance-games-1280-720.png'
im = Image.open(f).convert('L'); im = im.crop((14, 80, im.width, im.height)); a = np.array(im); gray = (a > 40) & (a < 200)
for y in range(a.shape[0]):
    xs = np.where(gray[y])[0]; a[y, (xs.max() + 1 if len(xs) > 20 else 0):] = 128
im = Image.fromarray(a).resize((im.width * 3, im.height * 3), Image.LANCZOS).point(lambda v: 0 if v > 180 else 255); im.save('/tmp/ocrcpu.png')
txt = subprocess.run(['tesseract', '/tmp/ocrcpu.png', '-', '--psm', '6'], capture_output=True, text=True).stdout
rows = [[re.sub(r'\s+', ' ', m.group(1)).strip(), float(m.group(2).replace(',', '.'))] for m in re.finditer(r'^(.+?):\s*([\d]+[\.,]\d)\s*%', txt, re.M)]
json.dump(dict(src=f'https://www.techpowerup.com/review/{R}/images/relative-performance-games-1280-720.png', note='TechPowerUp, test du Ryzen 7 9800X3D, jeux 1280x720, RTX 4090', rows=rows), open(H + '/tpu_cpu.json', 'w'), indent=1)
print(len(rows)); print(rows)
