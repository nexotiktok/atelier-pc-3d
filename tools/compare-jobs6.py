# Comparaisons « 3D | photo LDLC » du lot realiste6 : python3 tools/compare-jobs6.py [noms…]  (serveur http :8765, rendu via /tmp/pcheck/solo.js = tools/solo-pieces.js)
PFX = __import__('os').environ.get('PFX', 'realiste6')
import subprocess, json, os, sys
R = '/workspace/pc-configurateur'; OUT = R + '/screenshots'; TMP = '/tmp/shots/cmp6'
os.makedirs(TMP, exist_ok=True)
idx = json.load(open(R + '/assets/tex/index.json'))
J = [  # (nom, cat, id, [vues], photo de référence)
    # corrections (priorité 1)
    ('gpu-dual-tranche', 'gpu', 'PB00689546', ['a', 'edge'], 'PB00689546/3.jpg'),
    ('case-a3', 'case', 'PB00630729', ['px', 'f34'], 'PB00630729/1.jpg'),
    ('case-o11xl', 'case', 'PB00573061', ['f34', 'a'], 'PB00573061/1.jpg'),
    ('aio-lf3-360', 'aio', 'PB00681208', ['a', 'pz:arc-en-ciel'], 'PB00681208/2.jpg'),
    # nouveaux modèles photo (priorité 2)
    ('gpu-asus-dual-5060', 'gpu', 'PB00681083', ['a', 'bk34'], 'PB00681083/2.jpg'),
    ('gpu-asus-dual-5060ti', 'gpu', 'PB00676833', ['a', 'bk34'], 'PB00676833/1.jpg'),
    ('gpu-asus-tuf-5060', 'gpu', 'PB00686247', ['a', 'bk34'], 'PB00686247/6.jpg'),
    ('gpu-gb-5060-gamingoc', 'gpu', 'PB00684427', ['a', 'edge'], 'PB00684427/5.jpg'),
    ('gpu-gb-5060ti-windforce', 'gpu', 'PB00677310', ['a', 'edge'], 'PB00677310/1.jpg'),
    ('gpu-gb-9060xt-gamingoc', 'gpu', 'PB00686684', ['a', 'edge'], 'PB00686684/7.jpg'),
    ('gpu-gb-5060-windforcemax', 'gpu', 'PB00703193', ['a', 'bk34'], 'PB00703193/1.jpg'),
    ('gpu-gb-5060ti-gamingoc', 'gpu', 'PB00677312', ['a'], 'PB00677312/1.jpg'),
    ('gpu-asus-prime-5060ti', 'gpu', 'PB00676842', ['a', 'bk34'], 'PB00676842/1.jpg'),
    ('gpu-asus-prime-9060xt', 'gpu', 'PB00686368', ['a', 'bk34'], 'PB00686368/1.jpg'),
    ('gpu-asus-dual-9060xt', 'gpu', 'PB00749585', ['a', 'bk34'], 'PB00749585/1.jpg'),
    ('gpu-gainward-5060ti-python3oc', 'gpu', 'PB00677296', ['a'], 'PB00677296/2.jpg'),
    ('gpu-asrock-9060xt-challenger', 'gpu', 'PB00686694', ['a', 'bk34'], 'PB00686694/1.jpg'),
    ('ram-vengeance-ddr5', 'ram', 'PB00720778', ['a'], 'PB00720778/0.jpg'),
    ('ram-vengeance-rgb-ddr5', 'ram', 'PB00749066', ['a:arc-en-ciel'], 'PB00749066/0.jpg'),
    ('ram-aegis5', 'ram', 'PB00669830', ['a'], 'PB00669830/0.jpg'),
    ('ram-flarex5-32', 'ram', 'PB00548235', ['a'], 'PB00548235/1.jpg'),
    ('ram-ripjawsv', 'ram', 'PB00194889', ['a'], 'PB00194889/0.jpg'),
    ('case-b508a', 'case', 'PB00696696', ['f34', 'px'], 'PB00696696/0.jpg'),
    ('case-2000d', 'case', 'PB00560861', ['f34', 'px'], 'PB00560861/1.jpg'),
    ('cooler-freezer36', 'cooler', 'PB00606845', ['px', 'a'], 'PB00606845/0.jpg'),
    ('cooler-hyper212-3dhp', 'cooler', 'PB00714756', ['px', 'a'], 'PB00714756/0.jpg'),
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
