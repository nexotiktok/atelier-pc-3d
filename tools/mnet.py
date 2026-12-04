import json,re,html,time,urllib.parse
from specs import get
d=json.load(open('raw_ldlc.json'))
def norm(s): return re.sub(r'[^a-z0-9]','',s.lower())
for r in d:
    q=r['title']
    found=None
    for attempt in range(2):
        s=get("https://www.materiel.net/recherche/"+urllib.parse.quote(re.sub(r'[()/]',' ',q))+"/")
        if s: break
        time.sleep(4)
    for b in s.split('class="c-products-list__item"')[1:]:
        t=re.search(r'<a href="(https://www.materiel.net/produit/\d+\.html)"[^>]*title="([^"]+)"',b)
        p=re.search(r'<span class="o-product__price">([\d\s&nbsp;\.]+)€<sup>(\d*)</sup>',b)
        if t and p and norm(html.unescape(t.group(2)))==norm(q):
            found=dict(url=t.group(1),title=html.unescape(t.group(2)),price=float(re.sub(r'\D','',p.group(1))+'.'+(p.group(2) or '00')),retrieved=time.strftime('%Y-%m-%d %H:%M %Z'))
            break
    r['materiel']=found
    print(q,'->',found and (found['price'],found['url']),flush=True)
    time.sleep(1)
json.dump(d,open('raw_ldlc.json','w'),ensure_ascii=False,indent=1)
