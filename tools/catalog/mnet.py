"""Étape 3 (optionnelle) : cherche chaque produit sur Materiel.net (même groupe que LDLC) ; offre retenue SEULEMENT si le titre normalisé est identique.
Sortie : tools/catalog/mnet.json {id LDLC: {url, title, price, retrieved}}"""
import json, re, html, time, urllib.parse, os, sys
from concurrent.futures import ThreadPoolExecutor
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.dirname(HERE))
from specs import get
def norm(s): return re.sub(r'[^a-z0-9]', '', s.lower())
def find(r):
    q = r['title']; s = ''
    for a in range(2):
        s = get('https://www.materiel.net/recherche/' + urllib.parse.quote(re.sub(r'[()/]', ' ', q)) + '/')
        if s: break
        time.sleep(4)
    for b in s.split('class="c-products-list__item"')[1:]:
        t = re.search(r'<a href="(https://www.materiel.net/produit/\d+\.html)"[^>]*title="([^"]+)"', b)
        p = re.search(r'<span class="o-product__price">([\d\s&nbsp;\.]+)€<sup>(\d*)</sup>', b)
        if t and p and norm(html.unescape(t.group(2))) == norm(q):
            return dict(url=t.group(1), title=html.unescape(t.group(2)), price=float(re.sub(r'\D', '', p.group(1)) + '.' + (p.group(2) or '00')), retrieved=time.strftime('%Y-%m-%d %H:%M %Z'))
    return None
if __name__ == '__main__':
    F = [r for r in json.load(open(os.path.join(HERE, 'fiches.json'))) if r['price'] and r['title']]
    p = os.path.join(HERE, 'mnet.json'); out = json.load(open(p)) if os.path.exists(p) else {}
    todo = [r for r in F if r['ldlc_id'] not in out]
    def job(r): x = find(r); time.sleep(0.5); return r['ldlc_id'], x
    with ThreadPoolExecutor(3) as ex:
        for n, (pid, x) in enumerate(ex.map(job, todo)):
            out[pid] = x
            if n % 50 == 0: print(n, sum(1 for v in out.values() if v), flush=True); json.dump(out, open(p, 'w'), ensure_ascii=False)
    json.dump(out, open(p, 'w'), ensure_ascii=False); print('trouvés', sum(1 for v in out.values() if v), '/', len(out))
