"""Étape 2 : sélectionne les produits utiles dans listing.json puis lit CHAQUE fiche LDLC (prix affiché, caractéristiques, garantie, photo).
Sortie : tools/catalog/fiches.json. Les fiches sans prix affiché (indisponibles/retirées) sont écartées, jamais complétées.
Usage : python3 tools/catalog/select_fetch.py [--max N]"""
import re, json, time, os, sys, html
from concurrent.futures import ThreadPoolExecutor
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.dirname(HERE))
from specs import get, clean
SKIP = re.compile(r'version tray|\btray\b|bulk|bundle|reconditionn|so-dimm|kit de fixation|pour serveur|pour nas|vidéosurveillance|threadripper|workstation|rtx pro|quadro|exos|ironwolf|skyhawk|2\.5" 9\.5mm|mac pro|ddr3\b|ddr3-', re.I)
def keep(i):
    t, d, c = i['title'], i['desc'], i['cat']
    if c == 'hdd':  # disques durs : « bulk » = disque nu standard chez LDLC ; on écarte lots, surveillance, 2,5"
        return '3.5"' in d and not re.search(r'\(x ?\d+\)|^\d+ x |vidéosurveillance|skyhawk|purple|reconditionn|externe|synology|\bSAS\b|pack de|serveur', t + ' ' + d, re.I)
    if SKIP.search(t) or SKIP.search(d): return False
    if c == 'cpu': return bool(re.search(r'socket (AM4|AM5|1700|1851)', d, re.I))
    if c == 'mobo': return bool(re.search(r'Socket (AM4|AM5|1700|1851)', d))
    if c == 'gpu': return bool(re.search(r'GeForce|Radeon|Arc', t + d))
    if c == 'ram': return 'DDR4' in t + d or 'DDR5' in t + d
    if c == 'ssd': return 'M.2' in d or '2.5"' in d
    if c == 'hdd': return '3.5"' in d
    if c == 'aio': return bool(re.search(r'watercooling', d, re.I)) and not re.search(r'embout|valve|bouchon|raccord|tube|pompe seule|réservoir|waterblock seul', t + d, re.I)
    if c == 'cooler': return not re.search(r'watercooling|pâte|fixation', d, re.I)
    return True
def fiche(pid):
    u = f'https://www.ldlc.com/fiche/{pid}.html'
    for k in range(3):
        s = get(u)
        if s and 'product-parameters' in s: break
        time.sleep(3)
    t = re.search(r'<table id="product-parameters">(.*?)</table>', s or '', re.S); d = {}; lab = None
    if t:
        for tr in re.findall(r'<tr[^>]*>(.*?)</tr>', t.group(1), re.S):
            l = re.search(r'<td class="label"[^>]*>(.*?)</td>', tr, re.S)
            if l: lab = clean(l.group(1))
            v = re.search(r'<td class="checkbox"[^>]*>(.*?)</td>', tr, re.S)
            if lab and v: d.setdefault(lab, []).append(clean(v.group(1)))
    title = re.search(r'<h1[^>]*>(.*?)</h1>', s or '', re.S)
    pr = re.search(r'<div class="price"><div class="price">([\d\s&nbsp;]+)€<sup>(\d*)</sup>', s or '')
    img = re.search(r'<meta property="og:image" content="([^"]+)"', s or '')
    w = re.search(r'Garantie commerciale</h3></td>\s*<td[^>]*>(.*?)</td>', s or '', re.S)
    st = re.search(r'"availability"\s*:\s*"([^"]+)"', s or '')
    return dict(url=u, ldlc_id=pid, title=clean(title.group(1)) if title else None,
                price=float(re.sub(r'\D', '', pr.group(1)) + '.' + (pr.group(2) or '00')) if pr else None,
                image=img.group(1) if img else None, warranty=re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', w.group(1)))).strip() if w else None,
                availability=st.group(1).split('/')[-1] if st else None, specs={k: (v if len(v) > 1 else v[0]) for k, v in d.items()},
                retrieved=time.strftime('%Y-%m-%d %H:%M %Z'))
if __name__ == '__main__':
    L = json.load(open(os.path.join(HERE, 'listing.json')))['items']
    for i in L:
        if i['cat'] == 'cooler' and re.search(r'watercooling', i['desc'], re.I): i['cat'] = 'aio'
    seen = set(); sel = []
    for i in L:
        if i['id'] in seen or not keep(i): continue
        seen.add(i['id']); sel.append(i)
    print('sélection', len(sel), flush=True)
    old = {}
    p = os.path.join(HERE, 'fiches.json')
    if os.path.exists(p) and '--fresh' not in sys.argv: old = {r['ldlc_id']: r for r in json.load(open(p))}
    todo = [i for i in sel if i['id'] not in old]
    def job(i):
        r = fiche(i['id']); r['cat'] = i['cat']; time.sleep(0.4); return r
    out = list(old.values())
    with ThreadPoolExecutor(3) as ex:
        for n, r in enumerate(ex.map(job, todo)):
            out.append(r)
            if n % 25 == 0: print(n, r['cat'], r['price'], (r['title'] or '')[:50], len(r['specs']), flush=True); json.dump(out, open(p, 'w'), ensure_ascii=False)
    json.dump(out, open(p, 'w'), ensure_ascii=False)
    print('fiches', len(out), 'avec prix', sum(1 for r in out if r['price']))
