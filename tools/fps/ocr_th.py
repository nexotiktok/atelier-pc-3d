import sys, json, subprocess, re
from PIL import Image
import numpy as np
def ocr(img, psm, wl=None):
    img.save('/tmp/th/_o.png'); cmd=['tesseract','/tmp/th/_o.png','-','--psm',str(psm)]
    if wl: cmd+=['-c','tessedit_char_whitelist='+wl]
    return subprocess.run(cmd,capture_output=True,text=True).stdout.strip()
def read(f):
    a=np.array(Image.open(f).convert('RGB')).astype(int); H,W=a.shape[:2]; s=W/1010
    top=int(72*s); bot=int(705*s); split=int(168*s)
    m=a.mean(2); lab=(m[top:bot,int(10*s):split-int(8*s)]<100).sum(1)>0
    rows=[];y=0
    while y<len(lab):
        if lab[y]:
            y0=y
            while y<len(lab) and lab[y]: y+=1
            if y-y0>int(6*s): rows.append((top+y0,top+y))
        y+=1
    out=[]
    for y0,y1 in rows:
        yc=(y0+y1)//2; x=split+int(4*s)
        while x<W-1 and m[yc-int(10*s):yc+int(10*s),x].min()<=235: x+=1
        x0=x+1; x1=min(W,x0+int(70*s))
        crop=np.where(m[y0-int(3*s):y1+int(3*s),x0:x1]<120,0,255).astype(np.uint8)
        val=''
        for sc in (3,2,4):
            ci=Image.fromarray(crop); ci=ci.resize((ci.width*sc,ci.height*sc), Image.LANCZOS)
            pad=Image.new('L',(ci.width+60,ci.height+40),255); pad.paste(ci,(30,20))
            for psm in (7,8,13):
                t=ocr(pad,psm,'0123456789.'); mm=re.fullmatch(r'\d{1,3}\.\d',t)
                if mm: val=t; break
            if val: break
        nm=np.where(m[y0-int(3*s):y1+int(3*s),:split]<110,0,255).astype(np.uint8)
        ni=Image.fromarray(nm); ni=ni.resize((ni.width*2,ni.height*2))
        out.append((ocr(ni,7), val))
    return out
if __name__=='__main__':
    res={}
    for f in sys.argv[1:]:
        r=read(f); res[f]=r; print(f,len(r)); [print('  ',a,'|',b) for a,b in r]
    json.dump(res,open('/tmp/th/th_raw.json','w'),indent=0)
