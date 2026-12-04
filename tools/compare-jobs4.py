# Génère les comparaisons « 3D | photo » : python3 tools/compare-jobs.py  (serveur http sur :8765 requis)
PFX = __import__('os').environ.get('PFX', 'realiste4')
import subprocess, json, os
R = '/workspace/pc-configurateur'; OUT = R + '/screenshots'; TMP = '/tmp/shots/cmp'
os.makedirs(TMP, exist_ok=True)
idx = json.load(open(R + '/assets/tex/index.json'))
J = []  # (nom, cat, id, [vues], photo)
for pid, nm in [('PB00671029', 'gpu-reaper'), ('PB00677295', 'gpu-python3'), ('PB00689546', 'gpu-dual'), ('PB00666540', 'gpu-ventus'), ('PB00660757', 'gpu-gamingoc'), ('PB00660815', 'gpu-aorus'), ('PB00686662', 'gpu-pulse')]:
    J.append((nm, 'gpu', pid, ['a', 'bk34'], f"{pid}/{ {'PB00660815': 3, 'PB00660757': 3, 'PB00666540': 3, 'PB00689546': 6, 'PB00686662': 2, 'PB00671029': 1, 'PB00677295': 5}[pid]}.jpg"))
for pid, nm in [('PB00497126', 'ram-tridentz5'), ('PB00654376', 'ram-furybeast'), ('PB00654408', 'ram-furybeast-rgb'), ('PB00718536', 'ram-flarex5'), ('PB00436982', 'ram-lpx')]:
    J.append((nm, 'ram', pid, ['a'], f"{pid}/{idx[pid]['side']['src']}.jpg"))
for pid, nm in [('PB00659304', 'mobo-tuf-b850'), ('PB00663113', 'mobo-gb-b650m'), ('PB00659302', 'mobo-strix-b850i'), ('PB00751789', 'mobo-pro-z890a'), ('PB00660752', 'mobo-prime-b860m'), ('PB00537254', 'mobo-pro-b760m'), ('PB00662186', 'mobo-mag-x870e')]:
    src = idx[pid]['board']['src'] if pid in idx and 'board' in idx[pid] else 0
    ph = ('../../' + src) if isinstance(src, str) else f"{pid}/{src}.jpg"
    J.append((nm, 'mobo', pid, ['a', 'front'], ph))
for pid, nm in [('PB00691107', 'case-dk351'), ('PB00650335', 'case-h5flow'), ('PB00669882', 'case-frame4000d'), ('PB00573061', 'case-o11xl'), ('PB00630729', 'case-a3'), ('PB00534746', 'case-north')]:
    J.append((nm, 'case', pid, ['f34t', 'f34'] if pid == 'PB00650335' else ['f34', 'a:arc-en-ciel'] if pid == 'PB00573061' else ['f34', 'a'], f"{pid}/0.jpg"))
J += [('cooler-pa120se', 'cooler', 'PB00581740', ['px', 'a'], 'PB00581740/1.jpg'), ('cooler-pa120se-argb', 'cooler', 'PB00581738', ['px:arc-en-ciel', 'a:arc-en-ciel'], 'PB00581738/0.jpg'),
      ('cooler-purerock3', 'cooler', 'PB00672696', ['a'], 'PB00672696/1.jpg'),
      ('aio-lf3-360', 'aio', 'PB00681208', ['pz:arc-en-ciel', 'a'], 'PB00681208/0.jpg'), ('fans-rs120', 'fans', 'PB00655521', ['pz'], 'PB00655521/2.jpg'), ('fans-slinf', 'fans', 'PB00503238', ['pz'], 'PB00503238/1.jpg'),
      ('psu-rm850e', 'psu', 'PB00663406', ['a'], 'PB00663406/1.jpg')]
import sys
only = set(sys.argv[1:])
jobs = [j for j in J if not only or j[0] in only]
lst = ','.join(f'{c}:{i}:{v}' for (_, c, i, vs, _) in jobs for v in vs)
subprocess.run(['node', '/tmp/pcheck/solo.js', TMP + '/r', lst, '900', '640'], cwd='/tmp/pcheck')
n = 0
for (nm, c, i, vs, ph) in jobs:
    rs = [f'{TMP}/r_{n + k}.png' for k in range(len(vs))]; n += len(vs)
    subprocess.run(['python3', R + '/tools/compare.py', f'{OUT}/{PFX}-compare-{nm}.png', nm, f'{R}/assets/photos/{ph}', *rs])
    print('ok', nm)
