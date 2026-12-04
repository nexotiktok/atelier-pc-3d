import json,re,time,html
from specs import get
d=json.load(open('raw_ldlc.json'))
for r in d:
    for k in range(3):
        s=get(r['url'])
        m=re.search(r'Garantie commerciale</h3></td>\s*<td[^>]*>(.*?)</td>',s,re.S)
        if m:
            r['warranty']=re.sub(r'\s+',' ',html.unescape(re.sub(r'<[^>]+>',' ',m.group(1)))).strip(); break
        time.sleep(3)
    print(r['title'],'->',r.get('warranty'),flush=True); time.sleep(0.8)
json.dump(d,open('raw_ldlc.json','w'),ensure_ascii=False,indent=1)
