import sys,re,html,json,subprocess
UA="Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36"
def get(u): return subprocess.run(["curl","-sL","-A",UA,"-H","Accept-Language: fr-FR",u],capture_output=True,text=True).stdout
def clean(x):
    x=re.sub(r'<label[^>]*>.*?</label>','',x,flags=re.S)
    x=re.sub(r'<[^>]+>',' ',x); x=html.unescape(x); return re.sub(r'\s+',' ',x).strip()
def specs(url):
    s=get(url)
    t=re.search(r'<table id="product-parameters">(.*?)</table>',s,re.S)
    d={}; lab=None
    if t:
        for tr in re.findall(r'<tr[^>]*>(.*?)</tr>',t.group(1),re.S):
            l=re.search(r'<td class="label"[^>]*>(.*?)</td>',tr,re.S)
            if l: lab=clean(l.group(1))
            v=re.search(r'<td class="checkbox"[^>]*>(.*?)</td>',tr,re.S)
            if lab and v:
                d.setdefault(lab,[]).append(clean(v.group(1)))
    title=re.search(r'<h1[^>]*>(.*?)</h1>',s,re.S)
    pr=re.search(r'<div class="price"><div class="price">([\d\s&nbsp;]+)€<sup>(\d*)</sup>',s)
    price=float(re.sub(r'\D','',pr.group(1))+'.'+(pr.group(2) or '00')) if pr else None
    img=re.search(r'<meta property="og:image" content="([^"]+)"',s)
    return dict(url=url,title=clean(title.group(1)) if title else None,price=price,image=img.group(1) if img else None,specs={k:(v if len(v)>1 else v[0]) for k,v in d.items()})
if __name__=="__main__":
    out=[]
    for u in sys.argv[1:]:
        out.append(specs(u))
    print(json.dumps(out,ensure_ascii=False,indent=1))
