"""Marque « 3D · photo » (photo3d=True) les pièces dont le modèle 3D est cuit d'après leur propre photo LDLC (liste photo3d-extra.json),
en place dans data/catalog.json et js/catalog-data.js (aucune autre donnée modifiée). Relancé aussi en fin de build.py."""
import json, os
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE))
IDS = set(json.load(open(os.path.join(HERE, 'photo3d-extra.json')))['ids'])
def run():
    p = os.path.join(ROOT, 'data', 'catalog.json'); c = json.load(open(p)); n = 0
    for i in c['items']:
        if i['id'] in IDS and not i.get('photo3d'): i['photo3d'] = True; n += 1
    json.dump(c, open(p, 'w'), ensure_ascii=False, indent=0)
    q = os.path.join(ROOT, 'js', 'catalog-data.js'); s = open(q).read(); pre = 'window.CATALOG='
    d = json.loads(s[len(pre):].rstrip().rstrip(';'))
    for i in d['items']:
        if i['id'] in IDS: i['photo3d'] = True
    open(q, 'w').write(pre + json.dumps(d, ensure_ascii=False, separators=(',', ':')) + ';\n')
    print('photo3d +', n, '· total', sum(1 for i in c['items'] if i.get('photo3d')))
if __name__ == '__main__': run()
