# Comparaisons « 3D | photo LDLC » du lot realiste7 : python3 tools/compare-jobs7.py [noms…]  (serveur http :8765, rendu via /tmp/pcheck/solo.js = tools/solo-pieces.js)
PFX = __import__('os').environ.get('PFX', 'realiste7')
import subprocess, json, os, sys
R = '/workspace/pc-configurateur'; OUT = R + '/screenshots'; TMP = '/tmp/shots/cmp7'
os.makedirs(TMP, exist_ok=True)
idx = json.load(open(R + '/assets/tex/index.json'))
J = [  # (nom, cat, id, [vues], photo de référence)
    # corrections r7
    ('gpu-dual-tranche', 'gpu', 'PB00689546', ['a', 'edge'], 'PB00689546/3.jpg'),
    ('gpu-gb-5060-gamingoc-tranche', 'gpu', 'PB00684427', ['a', 'edge'], 'PB00684427/8.jpg'),
    ('gpu-gb-5060ti-windforce-tranche', 'gpu', 'PB00677310', ['a', 'edge'], 'PB00677310/7.jpg'),
    ('gpu-gb-9060xt-gamingoc-tranche', 'gpu', 'PB00686684', ['a', 'edge'], 'PB00686684/7.jpg'),
    ('gpu-asus-tuf-5060-tranche', 'gpu', 'PB00686247', ['a', 'edge'], 'PB00686247/2.jpg'),
    ('case-o11xl', 'case', 'PB00573061', ['f34', 'a'], 'PB00573061/1.jpg'),
    ('pump-lf3', 'cooler', 'PB00681208', ['a', 'front:arc-en-ciel'], 'PB00681208/3.jpg'),
    ('cooler-hyper212-3dhp', 'cooler', 'PB00714756', ['px', 'a'], 'PB00714756/0.jpg'),
    # nouveaux modèles photo r7
    ('gpu-asus-tuf-5060ti', 'gpu', 'PB00676840', ['a', 'bk34'], 'PB00676840/1.jpg'),
    ('gpu-msi-5070-gamingtrio', 'gpu', 'PB00668553', ['a'], 'PB00668553/1.jpg'),
    ('gpu-gb-5060ti-gamingoc-8g', 'gpu', 'PB00677459', ['a', 'edge'], 'PB00677459/9.jpg'),
    ('cooler-freezer36-black', 'cooler', 'PB00606846', ['px', 'a'], 'PB00606846/0.jpg'),
    ('ram-ripjaws-m5-neo-noir', 'ram', 'PB00668629', ['a:arc-en-ciel'], 'PB00668629/0.jpg'),
    ('ram-ripjaws-m5-neo-blanc', 'ram', 'PB00648118', ['a:arc-en-ciel'], 'PB00648118/0.jpg'),
    ('case-purebase500', 'case', 'PB00581486', ['f34', 'px'], 'PB00581486/0.jpg'),
]
only = set(sys.argv[1:])
jobs = [j for j in J if not only or j[0] in only]
for f in os.listdir(TMP): os.remove(os.path.join(TMP, f))
lst = ','.join(f'{c}:{i}:{v}' for (_, c, i, vs, _) in jobs for v in vs)
subprocess.run(['node', '/tmp/pcheck/solo.js', TMP + '/r', lst, '900', '640'], cwd='/tmp/pcheck')
n = 0
for (nm, c, i, vs, ph) in jobs:
    rs = [f'{TMP}/r_{n + k}.png' for k in range(len(vs))]; n += len(vs)
    subprocess.run(['python3', R + '/tools/compare.py', f'{OUT}/{PFX}-compare-{nm}.png', nm, f'{R}/assets/photos/{ph}', *rs])
    print('ok', nm, flush=True)
