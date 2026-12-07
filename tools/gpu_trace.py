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

def finish(gray, mk):
    # matière d'une zone d'après la photo : brossé (stries orientées), mouchetis (points), lisse ; brillance = reflets à grande échelle.
    # Les arêtes, textes et vis sont exclus : seule la texture fine de la surface compte.
    g = gray.astype(np.float32)
    ed = cv2.dilate(cv2.Canny(cv2.GaussianBlur(gray, (5, 5), 0), 30, 80), np.ones((7, 7), np.uint8))
    sel = (mk > 0) & (ed == 0)
    if sel.sum() < 400: return {'t': 'smooth', 'g': 0.3}
    res = g - cv2.GaussianBlur(g, (0, 0), 2.0)
    en = float(res[sel].std())
    gx = cv2.Sobel(res, cv2.CV_32F, 1, 0); gy = cv2.Sobel(res, cv2.CV_32F, 0, 1)
    jxx, jyy, jxy = (cv2.GaussianBlur(q, (0, 0), 4) for q in (gx * gx, gy * gy, gx * gy))
    cohm = np.hypot(jxx - jyy, 2 * jxy) / (jxx + jyy + 1e-6)
    coh = float(np.median(cohm[sel]))
    ang = (np.degrees(0.5 * np.arctan2(2 * float(jxy[sel].mean()), float((jxx - jyy)[sel].mean()))) + 90) % 180
    big = cv2.GaussianBlur(g, (0, 0), 12)[sel]; gl = float(np.clip((np.percentile(big, 95) - np.percentile(big, 5)) / 110, 0, 1))
    pk = ((np.abs(res) > max(10, en * 2.5)) & sel).astype(np.uint8); n, _, st, _ = cv2.connectedComponentsWithStats(pk)
    dots = int(((st[1:, 4] >= 2) & (st[1:, 4] <= 30)).sum()) / max(1, sel.sum()) * 1e4
    if dots > 60 and en > 4: t = 'speckle'
    elif coh > 0.42 and en > 1.6: t = 'brushed'
    else: t = 'smooth'
    return {'t': t, 'a': round(float(ang)), 'g': round(gl, 2), 'e': round(en, 1), 'c': round(coh, 2), 'd': round(dots, 1)}

def kmeans_regions(r, m, fans, k=4):
    gray_o = cv2.cvtColor(r, cv2.COLOR_BGR2GRAY)
    Hh, Ww = r.shape[:2]
    face = (m > 0).astype(np.uint8)
    face = cv2.erode(face, np.ones((5, 5), np.uint8))
    for (x, y, rad) in fans: cv2.circle(face, (int(x), int(y)), int(rad * 1.12), 0, -1)
    # lissage préservant les bords : efface reflets, rainures et texte avant le regroupement par couleur
    sm = cv2.pyrMeanShiftFiltering(cv2.resize(r, (Ww // 2, Hh // 2)), 10, 22); sm = cv2.resize(sm, (Ww, Hh), interpolation=cv2.INTER_NEAREST)
    r = sm
    lab = cv2.cvtColor(r, cv2.COLOR_BGR2LAB).astype(np.float32)
    pts = lab[face > 0]
    if len(pts) < 500: return [], None, {'t': 'smooth', 'g': 0.4}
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
            if hier[0][j][3] != -1 or cv2.contourArea(c) < Ww * Hh * 0.002: continue
            a = cv2.approxPolyDP(c, Ww * 0.0025, True)[:, 0, :]
            holes = []
            ch = hier[0][j][2]
            while ch != -1:
                if cv2.contourArea(cnts[ch]) > Ww * Hh * 0.0008: holes.append(cv2.approxPolyDP(cnts[ch], Ww * 0.0025, True)[:, 0, :])
                ch = hier[0][ch][0]
            nz = lambda p: [[round(float(x) / Ww, 4), round(1 - float(y) / Hh, 4)] for x, y in p]
            polys.append({'p': nz(a), 'h': [nz(h) for h in holes]})
        if polys: regions.append({'c': '#%02x%02x%02x' % (int(bgr[2]), int(bgr[1]), int(bgr[0])), 'L': float(ctr[i][0]), 'polys': polys, 'f': finish(gray_o, cv2.erode(mk, np.ones((5, 5), np.uint8)))})
    bb = cv2.cvtColor(np.uint8([[ctr[base]]]), cv2.COLOR_LAB2BGR)[0, 0]
    bf = finish(gray_o, cv2.erode(((full == base) * 255).astype(np.uint8), np.ones((7, 7), np.uint8)))
    return regions, '#%02x%02x%02x' % (int(bb[2]), int(bb[1]), int(bb[0])), bf

def ring_color(r, x, y, r0, r1, pct=None):
    mk = np.zeros(r.shape[:2], np.uint8); cv2.circle(mk, (int(x), int(y)), int(r1), 255, -1); cv2.circle(mk, (int(x), int(y)), int(r0), 0, -1)
    px = r[mk > 0]
    if pct is None: v = np.median(px, axis=0)
    else:  # percentile de luminance : la couleur des pales, pas celle des jours entre elles
        lum = px.astype(np.float32) @ np.float32([0.114, 0.587, 0.299]); sel = px[np.abs(lum - np.percentile(lum, pct)) < 12]; v = np.median(sel if len(sel) else px, axis=0)
    return '#%02x%02x%02x' % (int(v[2]), int(v[1]), int(v[0]))

def bezel_width(r, m, x, y, rad):
    # largeur de la collerette : on s'éloigne du bord du ventilateur tant que la couleur reste celle de l'anneau
    lab = cv2.cvtColor(r, cv2.COLOR_BGR2LAB).astype(np.float32); ref = None; w = 0.0
    for k in np.arange(1.04, 1.3, 0.02):  # on saute le liseré du bord
        mk = np.zeros(r.shape[:2], np.uint8); cv2.circle(mk, (int(x), int(y)), int(rad * (k + 0.02)), 255, -1); cv2.circle(mk, (int(x), int(y)), int(rad * k), 0, -1)
        sel = (mk > 0) & (m > 0)
        if sel.sum() < 30 or sel.sum() < (mk > 0).sum() * 0.5: break
        c = np.median(lab[sel], axis=0)
        if ref is None: ref = c
        elif np.linalg.norm(c - ref) > 20: break
        w = k + 0.02 - 1.0
    if w >= 0.27: w = 0.0  # saturé : mesure peu fiable → largeur par défaut
    return round(float(w), 3)

def ring_led(r, x, y, rad):
    # anneau lumineux autour du ventilateur (Gigabyte Gaming, AORUS…) : pixels saturés et lumineux sur la collerette
    mk = np.zeros(r.shape[:2], np.uint8); cv2.circle(mk, (int(x), int(y)), int(rad * 1.1), 255, -1); cv2.circle(mk, (int(x), int(y)), int(rad * 0.9), 0, -1)
    hsv = cv2.cvtColor(r, cv2.COLOR_BGR2HSV)[mk > 0]; px = r[mk > 0]; hot = (hsv[:, 1] > 100) & (hsv[:, 2] > 140)
    if hot.mean() < 0.06: return None
    v = np.median(px[hot], axis=0); return '#%02x%02x%02x' % (int(v[2]), int(v[1]), int(v[0]))

def refine_circle(gray, m, c):
    # recale un cercle sur le bord circulaire le plus net (collerette du ventilateur) : centre ±4 %, rayon 80–108 %
    x, y, rad = c; H, W = gray.shape
    g = cv2.GaussianBlur(gray, (5, 5), 0).astype(np.float32)
    mag = cv2.magnitude(cv2.Sobel(g, cv2.CV_32F, 1, 0), cv2.Sobel(g, cv2.CV_32F, 0, 1))
    ang = np.linspace(0, 2 * np.pi, 120, endpoint=False); ca, sa = np.cos(ang), np.sin(ang)
    best = (-1, x, y, rad)
    for dx in np.linspace(-0.04, 0.04, 5) * rad:
        for dy in np.linspace(-0.04, 0.04, 5) * rad:
            for rr in np.linspace(0.75, 1.05, 16) * rad:
                xs = np.clip((x + dx + rr * ca).astype(int), 0, W - 1); ys = np.clip((y + dy + rr * sa).astype(int), 0, H - 1)
                if (m[ys, xs] == 0).mean() > 0.02: continue  # le cercle doit rester dans la silhouette de la carte
                v = mag[ys, xs]; sc = np.median(v) + v.mean() * 0.5  # médiane : le bord doit être continu tout autour
                if sc > best[0]: best = (sc, x + dx, y + dy, rr)
    return best[1:] if best[0] >= 0 else (x, y, rad)

def panel_lines(r, m, fans):
    # arêtes droites du carénage (joints, chanfreins, bandes) hors ventilateurs → rainures en relief
    Hh, Ww = r.shape[:2]
    gray = cv2.cvtColor(cv2.bilateralFilter(r, 9, 40, 9), cv2.COLOR_BGR2GRAY)
    ed = cv2.Canny(gray, 25, 70)
    keep = cv2.erode((m > 0).astype(np.uint8), np.ones((15, 15), np.uint8))
    for (x, y, rad) in fans: cv2.circle(keep, (int(x), int(y)), int(rad * 1.1), 0, -1)
    ed[keep == 0] = 0
    ls = cv2.HoughLinesP(ed, 1, np.pi / 180, 40, minLineLength=int(Ww * 0.05), maxLineGap=int(Ww * 0.006))
    out = []
    if ls is None: return out
    for x1, y1, x2, y2 in sorted(ls.reshape(-1, 4).astype(int).tolist(), key=lambda q: -np.hypot(q[2] - q[0], q[3] - q[1])):
        dup = any(abs(x1 - a) + abs(y1 - b) + abs(x2 - c) + abs(y2 - d) < Ww * 0.03 or abs(x1 - c) + abs(y1 - d) + abs(x2 - a) + abs(y2 - b) < Ww * 0.03 for a, b, c, d in out)
        if not dup: out.append((x1, y1, x2, y2))
        if len(out) >= 40: break
    return [[round(a / Ww, 4), round(1 - b / Hh, 4), round(c / Ww, 4), round(d / Hh * -1 + 1, 4)] for a, b, c, d in out]

def text_boxes(r, m, fans):
    # inscriptions du carénage (nom de gamme) : amas de petits traits très contrastés, alignés horizontalement, hors ventilateurs
    Hh, Ww = r.shape[:2]; gray = cv2.cvtColor(r, cv2.COLOR_BGR2GRAY)
    grad = cv2.morphologyEx(gray, cv2.MORPH_GRADIENT, np.ones((3, 3), np.uint8))
    _, bw = cv2.threshold(grad, 0, 255, cv2.THRESH_BINARY | cv2.THRESH_OTSU)
    keep = cv2.erode((m > 0).astype(np.uint8), np.ones((9, 9), np.uint8))
    for (x, y, rad) in fans: cv2.circle(keep, (int(x), int(y)), int(rad * 1.08), 0, -1)
    bw[keep == 0] = 0
    cl = cv2.morphologyEx(bw, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_RECT, (max(9, Ww // 90), 3)))
    n, _, st, _ = cv2.connectedComponentsWithStats(cl); out = []
    for x, y, w, h, a in st[1:]:
        if h < Hh * 0.025 or h > Hh * 0.09 or w < h * 3.5 or w > Ww * 0.35: continue
        fill = bw[y:y + h, x:x + w].mean() / 255
        if not 0.18 < fill < 0.6: continue  # du texte : ni plein, ni vide
        hs = cv2.cvtColor(r[y:y + h, x:x + w], cv2.COLOR_BGR2HSV).reshape(-1, 3)
        if ((hs[:, 0] > 12) & (hs[:, 0] < 32) & (hs[:, 1] > 80)).mean() > 0.15: continue  # contacts PCIe dorés
        roi = r[y:y + h, x:x + w].reshape(-1, 3); lum = roi @ np.float32([0.114, 0.587, 0.299])
        sel = roi[lum >= np.percentile(lum, 85)] if lum.mean() < 128 else roi[lum <= np.percentile(lum, 15)]
        if not len(sel): continue
        fg = np.median(sel, axis=0)
        out.append([round(x / Ww, 4), round(1 - (y + h) / Hh, 4), round((x + w) / Ww, 4), round(1 - y / Hh, 4), '#%02x%02x%02x' % (int(fg[2]), int(fg[1]), int(fg[0]))])
    return sorted(out, key=lambda b: -(b[2] - b[0]) * (b[3] - b[1]))[:4]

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
    gray0 = cv2.cvtColor(r, cv2.COLOR_BGR2GRAY)
    cs = sorted([refine_circle(gray0, m, c) for c in cs], key=lambda c: c[0])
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
    lines = panel_lines(r, m, cs)
    texts = text_boxes(r, m, cs)
    regions, base, bfin = kmeans_regions(r, m, cs)
    fans = []
    for (x, y, rad) in cs:
        fans.append({'u': round(x / Ww, 4), 'v': round(1 - y / Hh, 4), 'r': round(rad / Hh, 4),
                     'blade': ring_color(r, x, y, rad * 0.4, rad * 0.85, 70), 'led': ring_led(r, x, y, rad), 'bw': bezel_width(r, m, x, y, rad), 'hub': ring_color(r, x, y, 0, rad * 0.2), 'bezel': ring_color(r, x, y, rad * 1.0, rad * 1.08)})
    if os.environ.get('SHEET'):
        os.makedirs(OUTDIR, exist_ok=True); vis = r.copy()
        for fn in fans: cv2.circle(vis, (int(fn['u'] * Ww), int((1 - fn['v']) * Hh)), int(fn['r'] * Hh), (0, 0, 255), 3)
        for a, b, c, d in lines: cv2.line(vis, (int(a * Ww), int((1 - b) * Hh)), (int(c * Ww), int((1 - d) * Hh)), (255, 120, 0), 2)
        for a, b, c, d, _ in texts: cv2.rectangle(vis, (int(a * Ww), int((1 - d) * Hh)), (int(c * Ww), int((1 - b) * Hh)), (255, 0, 255), 2)
        for rg in regions:
            for p in rg['polys']: cv2.polylines(vis, [np.int32([[x * Ww, (1 - y) * Hh] for x, y in p['p']])], True, (0, 200, 0), 2)
        cv2.imwrite(os.path.join(OUTDIR, pid + '.jpg'), np.vstack([r, vis]))
    return {'src': f, 'base': base, 'fin': bfin, 'outline': outline, 'fans': fans, 'regions': regions, 'lines': lines, 'texts': texts}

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
    if args and args != ['merge']: sys.exit(0)  # relevés en parallèle : l'assemblage se fait une seule fois, avec « merge »
    data = {f[:-5]: json.load(open(os.path.join(D, f))) for f in sorted(os.listdir(D)) if f.endswith('.json')}
    with open(os.path.join(ROOT, 'js/3d/gpu-trace.js'), 'w') as f:
        f.write('// Généré par tools/gpu_trace.py — relevé géométrique des photos LDLC (contour, ventilateurs, zones de couleur)\nexport const GPU_TRACE = ' + json.dumps(data, separators=(',', ':')) + ';\n')
