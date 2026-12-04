"""Étape 1 du pipeline catalogue : liste les produits des catégories LDLC (tri par défaut du site).
Sortie : tools/catalog/listing.json  (id PB, titre, prix affiché, stock, description courte, catégorie interne).
Usage : python3 tools/catalog/ldlc_list.py   (rafraîchit tout)"""
import re, html, json, time, os, sys
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from specs import get
HERE = os.path.dirname(os.path.abspath(__file__))
B = 'https://www.ldlc.com/informatique/pieces-informatique/'
CATS = {  # catégorie interne -> (chemin LDLC, pages à lire)
 'cpu': ('processeur/c4300/', 3), 'mobo': ('carte-mere/c4293/', 4), 'gpu': ('carte-graphique-interne/c4684/', 4),
 'ram': ('memoire-pc/c4703/', 3), 'ssd': ('disque-ssd/c4698/', 3), 'hdd': ('disque-dur-interne/c4697/', 5),
 'psu': ('alimentation-pc/c4289/', 3), 'case': ('boitier-pc/c4678/', 3), 'cooler': ('radiateur-processeur/c4712/', 3),
 'aio': ('watercooling/c4715/', 3), 'fans': ('ventilateur-boitier/c4673/', 2),
}
def parse(s, cat):
    out = []
    for b in s.split('class="pdt-item"')[1:]:
        t = re.search(r'<h3 class="title-3"><a href="/fiche/(PB\d+)\.html"[^>]*>(.*?)</a>', b, re.S)
        if not t: continue
        d = re.search(r'<p class="desc">(.*?)</p>', b, re.S)
        p = re.search(r'<div class="price"><div class="price">([\d\s&nbsp;]+)€<sup>(\d*)</sup>', b)
        st = re.search(r'data-stock-web="(\d)"', b)
        out.append(dict(id=t.group(1), cat=cat, title=html.unescape(t.group(2).strip()), desc=html.unescape(d.group(1).strip()) if d else '',
                        price=float(re.sub(r'\D', '', p.group(1)) + '.' + (p.group(2) or '00')) if p else None, stock=st.group(1) if st else None))
    return out
if __name__ == '__main__':
    only = sys.argv[1:]  # ex. : python3 ldlc_list.py hdd  (relit seulement ces catégories, garde les autres)
    res = []
    if only:
        old = json.load(open(os.path.join(HERE, 'listing.json')))['items']; res = [i for i in old if i['cat'] not in only]
    for cat, (path, n) in CATS.items():
        if only and cat not in only: continue
        for pg in range(1, n + 1):
            u = B + path + ('' if pg == 1 else f'page{pg}/')
            items = parse(get(u) or '', cat); res += items
            if not items: break
            print(cat, pg, len(items), flush=True); time.sleep(0.8)
    json.dump(dict(retrieved=time.strftime('%Y-%m-%d %H:%M %Z'), items=res), open(os.path.join(HERE, 'listing.json'), 'w'), ensure_ascii=False, indent=0)
    print(len(res))
