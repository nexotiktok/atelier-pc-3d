# Télécharge la galerie photo (JSON-LD "image") de chaque pièce visible depuis sa fiche LDLC -> assets/photos/<id>/<n>.jpg
import json, re, os, time, subprocess, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
cat = json.load(open(os.path.join(ROOT, 'data/catalog.json')))
cats = set(sys.argv[1:] or ['case', 'gpu', 'mobo', 'ram', 'cooler', 'fans', 'psu', 'ssd'])
UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36'
IDS = set(os.environ.get('IDS', '').split())  # IDS="PB… PB…" : seulement ces pièces
man = {}
for it in cat['items']:
    if it['cat'] not in cats: continue
    if IDS and it['id'] not in IDS: continue
    d = os.path.join(ROOT, 'assets/photos', it['id']); os.makedirs(d, exist_ok=True)
    html = subprocess.run(['curl', '-s', '-A', UA, it['source']['url']], capture_output=True, text=True).stdout
    m = re.search(r'"image":\s*\[([^\]]*)\]', html)
    urls = re.findall(r'"(https://media\.ldlc\.com/[^"]+)"', m.group(1)) if m else [it['image']]
    files = []
    for n, u in enumerate(urls[:10]):
        f = os.path.join(d, f'{n}.jpg')
        if not os.path.exists(f) or os.path.getsize(f) < 2000:
            subprocess.run(['curl', '-s', '-A', UA, '-o', f, u]); time.sleep(0.4)
        files.append({'file': f'assets/photos/{it["id"]}/{n}.jpg', 'url': u})
    man[it['id']] = {'name': it['name'], 'cat': it['cat'], 'page': it['source']['url'], 'photos': files}
    print(it['id'], it['cat'], len(files), flush=True); time.sleep(0.8)
old = {}
p = os.path.join(ROOT, 'assets/photos/manifest.json')
if os.path.exists(p): old = json.load(open(p))
old.update(man); json.dump(old, open(p, 'w'), ensure_ascii=False, indent=1)
