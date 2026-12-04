import json,time
from specs import specs
out=[]
for line in open('picks.txt'):
    cat,pid=line.split()
    r=specs(f"https://www.ldlc.com/fiche/{pid}.html"); r['cat']=cat; r['ldlc_id']=pid
    r['retrieved']=time.strftime('%Y-%m-%d %H:%M %Z')
    out.append(r); print(cat,r['price'],r['title'],len(r['specs']),flush=True)
    time.sleep(0.7)
json.dump(out,open('raw_ldlc.json','w'),ensure_ascii=False,indent=1)
