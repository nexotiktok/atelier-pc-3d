# Contours réels des radiateurs / capots de carte mère : GrabCut initialisé par les rectangles « raise » de js/3d/mobo.js
# → polygone (unités carte) + couleur de tranche échantillonnée dans la photo. Usage : python3 tools/trace-raise.py [id...]
import re, json, sys, os, cv2, numpy as np
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
src = open(os.path.join(ROOT, 'js/3d/mobo.js')).read()
mb = src[src.index('const MB = {'):src.index('function buildMoboPhoto')]
BOARD = {'PB00659302': (1.7, 1.7)}
cat = json.load(open(os.path.join(ROOT, 'data/catalog.json')))
forms = {i['id']: i.get('form') for i in cat['items'] if i['cat'] == 'mobo'}
SZ = {'ATX': (2.44, 3.05), 'E-ATX': (2.77, 3.05), 'mATX': (2.44, 2.44), 'Mini-ITX': (1.7, 1.7)}
idx_p = os.path.join(ROOT, 'assets/tex/index.json'); idx = json.load(open(idx_p))
only = set(sys.argv[1:])
for m in re.finditer(r"(PB\d+): \{ socket.*?raise: (\[\[.*?\]\])", mb, re.S):
    pid = m.group(1)
    if only and pid not in only: continue
    if pid not in idx or 'board' not in idx[pid]: continue
    rs = json.loads(m.group(2)); bw, bh = SZ.get(forms.get(pid), SZ['ATX'])
    img = cv2.imread(os.path.join(ROOT, idx[pid]['board']['tex'] + '.webp'), cv2.IMREAD_COLOR); H, W = img.shape[:2]
    sx, sy = W / bw, H / bh; out = []
    for (u0, v0, u1, v1, h) in rs:
        x0, y0, x1, y1 = int(u0 * sx), int(v0 * sy), int(u1 * sx), int(v1 * sy)
        pad = int(0.04 * sx); X0, Y0, X1, Y1 = max(0, x0 - pad), max(0, y0 - pad), min(W, x1 + pad), min(H, y1 + pad)
        crop = img[Y0:Y1, X0:X1].copy(); mask = np.zeros(crop.shape[:2], np.uint8)
        rect = (x0 - X0 + 2, y0 - Y0 + 2, max(4, x1 - x0 - 4), max(4, y1 - y0 - 4))
        poly = None; col = None
        try:
            bg, fg = np.zeros((1, 65), np.float64), np.zeros((1, 65), np.float64)
            cv2.grabCut(crop, mask, rect, bg, fg, 4, cv2.GC_INIT_WITH_RECT)
            fm = np.where((mask == 1) | (mask == 3), 255, 0).astype(np.uint8)
            fm = cv2.morphologyEx(fm, cv2.MORPH_CLOSE, np.ones((15, 15), np.uint8)); fm = cv2.morphologyEx(fm, cv2.MORPH_OPEN, np.ones((9, 9), np.uint8))
            cs, _ = cv2.findContours(fm, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
            if cs:
                c = max(cs, key=cv2.contourArea); area = cv2.contourArea(c); ra = (x1 - x0) * (y1 - y0)
                if area > 0.45 * ra:  # sinon on garde le rectangle (GrabCut peu fiable sur ce bloc)
                    c = cv2.approxPolyDP(c, 0.006 * max(crop.shape[:2]) + 2, True)[:, 0, :]
                    poly = [[round((p[0] + X0) / sx, 4), round((p[1] + Y0) / sy, 4)] for p in c]
                    pix = crop[fm > 0]; col = np.median(pix, 0)
        except cv2.error: pass
        if col is None: col = np.median(img[y0:y1, x0:x1].reshape(-1, 3), 0)
        b, g, r = (col * 0.78).astype(int)
        out.append({'poly': poly, 'side': '#%02x%02x%02x' % (r, g, b)})
    idx[pid]['board']['raise'] = out; print(pid, sum(1 for o in out if o['poly']), '/', len(out), 'tracés')
json.dump(idx, open(idx_p, 'w'), indent=0)
open(os.path.join(ROOT, 'js/photo-index.js'), 'w').write('window.PHOTO_INDEX=' + json.dumps(idx) + ';\n')
