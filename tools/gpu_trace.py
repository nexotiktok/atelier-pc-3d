# Relevé géométrique des cartes graphiques d'après les photos LDLC (aucune photo n'est utilisée comme texture).
# Pour chaque carte : choix automatique de la vue de face (côté ventilateurs), redressement, puis
#   - contour exact du carénage (polygone),
#   - centre et rayon de chaque ventilateur, couleur des pales, du moyeu et de la collerette,
#   - zones de couleur du carénage (plaques, liserés, logos) vectorisées avec leur couleur moyenne,
# écrits dans js/3d/gpu-trace.js et extrudés en relief par gpu.js.
#   python3 tools/gpu_trace.py [id...]        (pip install opencv-python-headless numpy)
#   SHEET=1 : planche de contrôle (vue choisie redressée + relevé) dans le dossier donné par OUTDIR
import json, os, re, sys, cv2, numpy as np
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CAT = json.load(open(os.path.join(ROOT, 'data/catalog.json')))
GPUS = {it['id']: it for it in CAT['items'] if it['cat'] == 'gpu'}
OUTDIR = os.environ.get('OUTDIR', '/tmp/gpu-trace')
W = 1200  # largeur de l'image redressée

def bgmask(img, thr=236):
    h, w = img.shape[:2]
    white = (img.min(axis=2) >= thr).astype(np.uint8)
    ff = white.copy(); m = np.zeros((h + 2, w + 2), np.uint8)
    for x in range(0, w, max(1, w // 16)):
        for y in (0, h - 1):
            if ff[y, x] == 1: cv2.floodFill(ff, m, (x, y), 2)
    for y in range(0, h, max(1, h // 16)):
        for x in (0, w - 1):
            if ff[y, x] == 1: cv2.floodFill(ff, m, (x, y), 2)
    obj = (ff != 2).astype(np.uint8) * 255
    obj = cv2.morphologyEx(obj, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8))
    return obj

def components(mask):
    n, lab, st, _ = cv2.connectedComponentsWithStats(mask)
    return [((lab == i).astype(np.uint8) * 255, st[i, cv2.CC_STAT_AREA]) for i in range(1, n) if st[i, cv2.CC_STAT_AREA] > mask.size * 0.03]

def circles(gray, H):
    g = cv2.medianBlur(gray, 5)
    c = cv2.HoughCircles(g, cv2.HOUGH_GRADIENT, dp=1.5, minDist=H * 0.55, param1=90, param2=45, minRadius=int(H * 0.22), maxRadius=int(H * 0.5))
    return [] if c is None else c[0].tolist()

def fanness(gray, x, y, r):
    # un ventilateur = intensité périodique le long d'un cercle (7 à 13 pales) : pic du spectre dans cette bande
    best = 0
    for k in (0.55, 0.7, 0.82):
        a = np.linspace(0, 2 * np.pi, 512, endpoint=False)
        xs = np.clip((x + k * r * np.cos(a)).astype(int), 0, gray.shape[1] - 1); ys = np.clip((y + k * r * np.sin(a)).astype(int), 0, gray.shape[0] - 1)
        v = gray[ys, xs].astype(np.float32); v -= v.mean()
        if v.std() < 6: continue
        mag = np.abs(np.fft.rfft(v))
        best = max(best, mag[5:16].max() / (mag[1:60].mean() + 1e-3))
    return best

def good_fans(gray, cs):
    cs = [c for c in cs if fanness(gray, *c) > 2.8]
    cs.sort(key=lambda c: -c[2]); keep = []
    for c in cs:
        if all(np.hypot(c[0] - o[0], c[1] - o[1]) > (c[2] + o[2]) * 0.85 for o in keep): keep.append(c)
    if keep:  # rayons homogènes (même gamme de ventilateurs)
        rm = np.median([c[2] for c in keep]); keep = [c for c in keep if 0.75 < c[2] / rm < 1.3]
    return sorted(keep, key=lambda c: c[0])

def rectify(img, cmask, aspect):
    cnts, _ = cv2.findContours(cmask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    c = max(cnts, key=cv2.contourArea)
    rect = cv2.minAreaRect(c); box = cv2.boxPoints(rect)
    # ordre : haut-gauche, haut-droit, bas-droit, bas-gauche ; grand côté horizontal
    s = box.sum(1); d = np.diff(box, axis=1)[:, 0]
    q = np.array([box[np.argmin(s)], box[np.argmin(d)], box[np.argmax(s)], box[np.argmax(d)]], np.float32)
    wq = np.linalg.norm(q[1] - q[0]); hq = np.linalg.norm(q[3] - q[0])
    if hq > wq: q = np.roll(q, -1, axis=0); wq, hq = hq, wq
    Hh = int(W / aspect)
    M = cv2.getPerspectiveTransform(q, np.float32([[0, 0], [W, 0], [W, Hh], [0, Hh]]))
    out = cv2.warpPerspective(img, M, (W, Hh), flags=cv2.INTER_AREA, borderValue=(255, 255, 255))
    m = cv2.warpPerspective(cmask, M, (W, Hh), flags=cv2.INTER_NEAREST)
    fill = cv2.contourArea(c) / max(1, wq * hq)
    return out, m, fill, wq / max(1, hq)

def expected_fans(it):
    n = it['name']
    if re.search(r'Pegasus|D6 8G|GT ?1030', n): return 1
    if re.search(r'ProArt', n): return 3 if it['length'] > 280 else 2
    if re.search(r'2X|Dual|DUAL|Ghost|INFINITY|MECH|EXPERT|PURE|Python II\b', n): return 2
    if re.search(r'Low Profile|LP BRK', n): return 3
    return 3 if it['length'] >= 250 else 2

def hex_faces(cmask, aspect):
    # vue de trois quarts : silhouette ≈ hexagone (face + tranche). On le coupe en deux quadrilatères par une diagonale i→i+3
    cnts, _ = cv2.findContours(cmask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    hull = cv2.convexHull(max(cnts, key=cv2.contourArea)); per = cv2.arcLength(hull, True); poly = None
    for e in np.linspace(0.005, 0.06, 40):
        a = cv2.approxPolyDP(hull, per * e, True)[:, 0, :]
        if len(a) == 6: poly = a.astype(np.float32); break
    if poly is None: return []
    out = []
    for i in range(3):
        q1 = np.array([poly[(i + k) % 6] for k in range(4)]); q2 = np.array([poly[(i + 3 + k) % 6] for k in range(4)])
        for q in (q1, q2):
            # quadrilatère quasi parallélogramme dont le grand côté est horizontal après redressement
            l01, l12, l23, l30 = [np.linalg.norm(q[(k + 1) % 4] - q[k]) for k in range(4)]
            if min(l01, l23) / max(l01, l23) < 0.7 or min(l12, l30) / max(l12, l30) < 0.5: continue
            if l12 > l01: q = np.roll(q, -1, axis=0); l01, l12 = l12, l01
            if abs(np.log((l01 / max(l12, 1)) / aspect)) > 0.35: continue
            out.append(q)
    return out

def warp(img, cmask, q, aspect):
    q = np.array(q, np.float32)
    # ordre haut-gauche, haut-droit, bas-droit, bas-gauche (le grand côté q0→q1 est en haut ou en bas)
    c = q.mean(0); ang = np.arctan2(q[:, 1] - c[1], q[:, 0] - c[0]); q = q[np.argsort(ang)]  # sens horaire depuis la gauche
    s_ = q.sum(1); k0 = int(np.argmin(s_)); q = np.roll(q, -k0, axis=0)
    if np.linalg.norm(q[1] - q[0]) < np.linalg.norm(q[3] - q[0]): q = np.array([q[0], q[3], q[2], q[1]])
    Hh = int(W / aspect)
    M = cv2.getPerspectiveTransform(q, np.float32([[0, 0], [W, 0], [W, Hh], [0, Hh]]))
    r = cv2.warpPerspective(img, M, (W, Hh), flags=cv2.INTER_AREA, borderValue=(255, 255, 255))
    m = np.full((Hh, W), 255, np.uint8)
    m = cv2.bitwise_and(m, cv2.warpPerspective(cmask, M, (W, Hh), flags=cv2.INTER_NEAREST))
    return r, m

# corrections manuelles après contrôle visuel des planches : id -> nom de la photo à utiliser
FORCE = json.load(open(os.path.join(ROOT, 'tools/gpu-trace-force.json'))) if os.path.exists(os.path.join(ROOT, 'tools/gpu-trace-force.json')) else {}

def pick(pid):
    it = GPUS[pid]; L, H = it['length'], it.get('height') or 120; aspect = L / H; nexp = expected_fans(it)
    d = os.path.join(ROOT, 'assets/photos', pid); best = None
    for f in sorted(os.listdir(d), key=lambda s: int(s.split('.')[0]) if s.split('.')[0].isdigit() else 99):
        if not f.endswith('.jpg') or (pid in FORCE and f != FORCE[pid]): continue
        img = cv2.imread(os.path.join(d, f))
        if img is None: continue
        sc = 1600 / max(img.shape[:2]); img = cv2.resize(img, None, fx=sc, fy=sc, interpolation=cv2.INTER_AREA) if sc < 1 else img
        for cm, area in components(bgmask(img)):
          cands = []
          r, m, fill, asp = rectify(img, cm, aspect)
          forced = pid in FORCE
          if (fill >= 0.8 or forced) and abs(np.log(asp / aspect)) <= (0.6 if forced else 0.3): cands.append((r, m, fill, asp))
          for q in hex_faces(cm, aspect):
            r2, m2 = warp(img, cm, q, aspect); cands.append((r2, m2, 0.7, aspect))  # vue de trois quarts : moins sûre qu'une vue de face
          for r, m, fill, asp in cands:
            gray = cv2.cvtColor(r, cv2.COLOR_BGR2GRAY); Hh = r.shape[0]; cs = circles(gray, Hh)
            # vue de face : cercles alignés au milieu de la hauteur, de rayon comparable
            cs = good_fans(gray, [c for c in cs if abs(c[1] - Hh / 2) < Hh * 0.18 and c[2] > Hh * (0.3 if nexp > 1 else 0.25)])
            span = (max(c[0] + c[2] for c in cs) - min(c[0] - c[2] for c in cs)) / r.shape[1] if cs else 0
            if not cs and forced and nexp > 0:  # choix manuel : ventilateurs répartis régulièrement, comme sur la photo
                Ww = r.shape[1]; rad = min(Hh * 0.42, Ww / nexp * 0.46)
                cs = [(Ww * (i + 0.5) / nexp, Hh / 2, rad) for i in range(nexp)]
            score = fill * 4 - abs(len(cs) - nexp) * 2.5 + span * 2 - abs(np.log(asp / aspect)) * 3
            if cs and (best is None or score > best[0]): best = (score, f, r, m, cs)
            # la photo peut être retournée (ventilateurs vers le bas de l'image) : indifférent pour la face
    return best

def kmeans_regions(r, m, fans, k=4):
    Hh, Ww = r.shape[:2]
    face = (m > 0).astype(np.uint8)
    face = cv2.erode(face, np.ones((5, 5), np.uint8))
    for (x, y, rad) in fans: cv2.circle(face, (int(x), int(y)), int(rad * 1.12), 0, -1)
    lab = cv2.cvtColor(r, cv2.COLOR_BGR2LAB).astype(np.float32)
    pts = lab[face > 0]
    if len(pts) < 500: return [], None
    crit = (cv2.TERM_CRITERIA_EPS + cv2.TERM_CRITERIA_MAX_ITER, 30, 0.5)
    _, lbl, ctr = cv2.kmeans(pts[::7], k, None, crit, 3, cv2.KMEANS_PP_CENTERS)
    dist = ((lab[:, :, None, :] - ctr[None, None]) ** 2).sum(-1); full = dist.argmin(-1)
    full[face == 0] = -1
    counts = [(full == i).sum() for i in range(k)]; base = int(np.argmax(counts))
    regions = []
    for i in range(k):
        if i == base: continue
        mk = (full == i).astype(np.uint8) * 255
        mk = cv2.morphologyEx(mk, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8)); mk = cv2.morphologyEx(mk, cv2.MORPH_CLOSE, np.ones((7, 7), np.uint8))
        cnts, hier = cv2.findContours(mk, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_SIMPLE)
        if hier is None: continue
        bgr = cv2.cvtColor(np.uint8([[ctr[i]]]), cv2.COLOR_LAB2BGR)[0, 0]
        polys = []
        for j, c in enumerate(cnts):
            if hier[0][j][3] != -1 or cv2.contourArea(c) < Ww * Hh * 0.0012: continue
            a = cv2.approxPolyDP(c, Ww * 0.0025, True)[:, 0, :]
            holes = []
            ch = hier[0][j][2]
            while ch != -1:
                if cv2.contourArea(cnts[ch]) > Ww * Hh * 0.0008: holes.append(cv2.approxPolyDP(cnts[ch], Ww * 0.0025, True)[:, 0, :])
                ch = hier[0][ch][0]
            nz = lambda p: [[round(float(x) / Ww, 4), round(1 - float(y) / Hh, 4)] for x, y in p]
            polys.append({'p': nz(a), 'h': [nz(h) for h in holes]})
        if polys: regions.append({'c': '#%02x%02x%02x' % (int(bgr[2]), int(bgr[1]), int(bgr[0])), 'L': float(ctr[i][0]), 'polys': polys})
    bb = cv2.cvtColor(np.uint8([[ctr[base]]]), cv2.COLOR_LAB2BGR)[0, 0]
    return regions, '#%02x%02x%02x' % (int(bb[2]), int(bb[1]), int(bb[0]))

def ring_color(r, x, y, r0, r1):
    mk = np.zeros(r.shape[:2], np.uint8); cv2.circle(mk, (int(x), int(y)), int(r1), 255, -1); cv2.circle(mk, (int(x), int(y)), int(r0), 0, -1)
    v = np.median(r[mk > 0], axis=0); return '#%02x%02x%02x' % (int(v[2]), int(v[1]), int(v[0]))

def trace(pid):
    b = pick(pid)
    if not b: return None
    _, f, r, m, cs = b
    Hh, Ww = r.shape[:2]
    # orientation du modèle : équerre à gauche (u = 0), connecteur PCIe doré en bas (v = 0)
    hsv = cv2.cvtColor(r, cv2.COLOR_BGR2HSV)
    gold = ((hsv[:, :, 0] > 12) & (hsv[:, :, 0] < 32) & (hsv[:, :, 1] > 90) & (hsv[:, :, 2] > 120) & (m > 0)).astype(np.uint8)
    ys, xs = np.nonzero(gold); fx = fy = False
    if len(xs) > Ww * Hh * 0.002:
        fy = ys.mean() < Hh / 2; fx = xs.mean() > Ww / 2
    if fy: r = r[::-1].copy(); m = m[::-1].copy(); cs = [(x, Hh - y, rr) for x, y, rr in cs]
    if fx: r = r[:, ::-1].copy(); m = m[:, ::-1].copy(); cs = [(Ww - x, y, rr) for x, y, rr in cs]
    cs = sorted(cs, key=lambda c: c[0])
    nexp = expected_fans(GPUS[pid])
    if pid in FORCE and nexp and len(cs) != nexp:
        # nombre de ventilateurs connu par la gamme : on les répartit sur la zone ventilée relevée
        rad = float(np.median([c[2] for c in cs])) if cs else Hh * 0.42
        rad = min(rad, Hh * 0.46, Ww / nexp * 0.48)
        x0, x1 = Ww * 0.03, Ww * 0.97
        need = nexp * 2 * rad * 1.03
        if x1 - x0 < need:
            mid = (x0 + x1) / 2; x0, x1 = max(Ww * 0.02, mid - need / 2), min(Ww * 0.98, mid + need / 2)
            if x1 - x0 < need: rad = (x1 - x0) / nexp / 2.06
        y = Hh * 0.5
        step = (x1 - x0) / nexp
        cs = []
        for i in range(nexp):
            x = x0 + step * (i + 0.5); col = np.nonzero(m[:, int(x)] > 0)[0]
            if len(col) > Hh * 0.2:  # hauteur réelle de la carte sur la photo à cet endroit
                y0, y1 = col.min(), col.max(); cs.append((x, (y0 + y1) / 2, min(rad, (y1 - y0) * 0.45)))
            else: cs.append((x, y, rad))
    cnts, _ = cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    c = max(cnts, key=cv2.contourArea); a = cv2.approxPolyDP(c, Ww * 0.002, True)[:, 0, :]
    outline = [[round(float(x) / Ww, 4), round(1 - float(y) / Hh, 4)] for x, y in a]
    regions, base = kmeans_regions(r, m, cs)
    fans = []
    for (x, y, rad) in cs:
        fans.append({'u': round(x / Ww, 4), 'v': round(1 - y / Hh, 4), 'r': round(rad / Hh, 4),
                     'blade': ring_color(r, x, y, rad * 0.4, rad * 0.85), 'hub': ring_color(r, x, y, 0, rad * 0.2), 'bezel': ring_color(r, x, y, rad * 1.0, rad * 1.08)})
    if os.environ.get('SHEET'):
        os.makedirs(OUTDIR, exist_ok=True); vis = r.copy()
        for fn in fans: cv2.circle(vis, (int(fn['u'] * Ww), int((1 - fn['v']) * Hh)), int(fn['r'] * Hh), (0, 0, 255), 3)
        for rg in regions:
            for p in rg['polys']: cv2.polylines(vis, [np.int32([[x * Ww, (1 - y) * Hh] for x, y in p['p']])], True, (0, 200, 0), 2)
        cv2.imwrite(os.path.join(OUTDIR, pid + '.jpg'), np.vstack([r, vis]))
    return {'src': f, 'base': base, 'outline': outline, 'fans': fans, 'regions': regions}

if __name__ == '__main__':
    # python3 tools/gpu_trace.py id… : relevé dans tools/gpu-trace/<id>.json ; « merge » : assemble js/3d/gpu-trace.js
    D = os.path.join(ROOT, 'tools/gpu-trace'); os.makedirs(D, exist_ok=True)
    args = sys.argv[1:]
    if args != ['merge']:
        for pid in args or sorted(GPUS):
            try: t = trace(pid)
            except Exception as e: print(pid, 'ERR', e, flush=True); continue
            if t: json.dump(t, open(os.path.join(D, pid + '.json'), 'w'), separators=(',', ':')); print(pid, t['src'], len(t['fans']), 'fans', len(t['regions']), 'regions', flush=True)
            else: print(pid, 'pas de vue de face', flush=True)
    data = {f[:-5]: json.load(open(os.path.join(D, f))) for f in sorted(os.listdir(D)) if f.endswith('.json')}
    with open(os.path.join(ROOT, 'js/3d/gpu-trace.js'), 'w') as f:
        f.write('// Généré par tools/gpu_trace.py — relevé géométrique des photos LDLC (contour, ventilateurs, zones de couleur)\nexport const GPU_TRACE = ' + json.dumps(data, separators=(',', ':')) + ';\n')
