import sys,re,html,json,urllib.parse,subprocess
UA="Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36"
def get(u):
    return subprocess.run(["curl","-sL","-A",UA,"-H","Accept-Language: fr-FR",u],capture_output=True,text=True).stdout
def search(q):
    u="https://www.ldlc.com/recherche/"+urllib.parse.quote(q)+"/"
    s=get(u); out=[]
    parts=s.split('class="pdt-item"')[1:]
    for b in parts:
        t=re.search(r'<h3 class="title-3"><a href="([^"]+)"[^>]*>(.*?)</a>',b,re.S)
        d=re.search(r'<p class="desc">(.*?)</p>',b,re.S)
        p=re.search(r'<div class="price"><div class="price">([\d\s&nbsp;]+)€<sup>(\d*)</sup>',b)
        st=re.search(r'data-stock-web="(\d)"',b)
        if not t: continue
        price=None
        if p: price=float(re.sub(r'\D','',p.group(1))+'.'+(p.group(2) or '00'))
        out.append(dict(title=html.unescape(t.group(2).strip()),url="https://www.ldlc.com"+t.group(1),desc=html.unescape(d.group(1).strip()) if d else '',price=price,stock=st.group(1) if st else None))
    return out
if __name__=="__main__":
    for q in sys.argv[1:]:
        print("###",q)
        for r in search(q)[:6]:
            print(f"  {r['price']}€ s{r['stock']} | {r['title']} | {r['url']}\n      {r['desc'][:230]}")
