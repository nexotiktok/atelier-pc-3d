# « Cuisson » des photos produit LDLC en textures PBR redressées (albedo + alpha, normale, rugosité) + contour réel.
# Usage : python3 tools/bake.py tools/bake.json [id...]
import json, sys, os, cv2, numpy as np
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'assets/tex')

def load(pid, idx):
    if isinstance(idx, str):  # image hors galerie LDLC (ex. assets/photos-extra/...)
        im = cv2.imread(os.path.join(ROOT, idx), cv2.IMREAD_COLOR)
        if im is not None and max(im.shape[:2]) < 1200: im = cv2.resize(im, None, fx=2, fy=2, interpolation=cv2.INTER_CUBIC)
        return im
    return cv2.imread(os.path.join(ROOT, f'assets/photos/{pid}/{idx}.jpg'), cv2.IMREAD_COLOR)

def bgmask(img, thr=238):
    h, w = img.shape[:2]
    white = (img.min(axis=2) >= thr).astype(np.uint8)
    # fond = composante blanche connectée aux bords
    ff = white.copy(); m = np.zeros((h + 2, w + 2), np.uint8)
    for x, y in [(0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1), (w // 2, 0), (w // 2, h - 1), (0, h // 2), (w - 1, h // 2)]:
        if ff[y, x] == 1: cv2.floodFill(ff, m, (x, y), 2)
    obj = (ff != 2).astype(np.uint8) * 255
    obj = cv2.morphologyEx(obj, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    n, lab, st, _ = cv2.connectedComponentsWithStats(obj)
    if n > 1: k = 1 + np.argmax(st[1:, cv2.CC_STAT_AREA]); obj = ((lab == k) * 255).astype(np.uint8)
    return obj

def order(pts):
    pts = np.array(pts, np.float32); s = pts.sum(1); d = np.diff(pts, axis=1)[:, 0]
    return np.array([pts[np.argmin(s)], pts[np.argmin(d)], pts[np.argmax(s)], pts[np.argmax(d)]], np.float32)

def bake(pid, face, spec):
    img = load(pid, spec['img'])
    if img is None: print('missing', pid, spec); return None
    if spec.get('crop'): x0, y0, x1, y1 = spec['crop']; img = img[y0:y1, x0:x1]
    mask = bgmask(img, spec.get('thr', 238))
    if spec.get('open'): k = spec['open']; mask = cv2.morphologyEx(mask, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_RECT, (k, k)))
    if 'quad' in spec: src = np.array(spec['quad'], np.float32)
    else:
        cnts, _ = cv2.findContours(mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
        c = max(cnts, key=cv2.contourArea)
        if spec.get('fit') == 'core':  # rectangle « plein » : ignore les saillies (ports, antennes, capots qui débordent)
            m = mask > 0; cs = m.sum(0); rs = m.sum(1); fr = spec.get('core', 0.6)
            xs = np.where(cs > fr * cs.max())[0]; ys = np.where(rs > fr * rs.max())[0]; x, y, w, h = xs[0], ys[0], xs[-1] - xs[0], ys[-1] - ys[0]
            src = np.array([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], np.float32)
        elif spec.get('fit', 'rect') == 'bbox': x, y, w, h = cv2.boundingRect(c); src = np.array([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], np.float32)
        else: src = order(cv2.boxPoints(cv2.minAreaRect(c)))
    if spec['aspect'] == 'auto':
        e = [np.linalg.norm(src[1] - src[0]), np.linalg.norm(src[2] - src[1])]; spec['aspect'] = round(float(e[0] / e[1]), 4)
    W = spec.get('w', 1024); H = int(round(W / spec['aspect']))
    src = order(src) if 'quad' not in spec else src
    rot = spec.get('rot', 0)  # nombre de quarts de tour pour aligner l'axe « longueur » sur u
    for _ in range(rot % 4): src = np.roll(src, -1, axis=0)
    dst = np.array([[0, 0], [W, 0], [W, H], [0, H]], np.float32)
    M = cv2.getPerspectiveTransform(src, dst)
    alb = cv2.warpPerspective(img, M, (W, H), flags=cv2.INTER_AREA if W < img.shape[1] else cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
    al = cv2.warpPerspective(mask, M, (W, H), flags=cv2.INTER_LINEAR)
    if spec.get('flipx'): alb = alb[:, ::-1]; al = al[:, ::-1]
    if spec.get('flipy'): alb = alb[::-1]; al = al[::-1]
    if spec.get('fullalpha'): al[:] = 255
    if spec.get('holes'):  # [seuil, v0, v1(, u0, u1)] ou liste de bandes : dans la bande, le fond blanc vu À TRAVERS la pièce devient transparent (pas les logos hors bande) ; appliqué après fullalpha
        hs = spec['holes']; al = al.copy()
        for hb in (hs if isinstance(hs[0], list) else [hs]):
            thr_h, v0, v1 = hb[:3]; u0, u1 = (hb[3], hb[4]) if len(hb) > 4 else (0, 1)
            r0, r1 = int(v0 * al.shape[0]), int(v1 * al.shape[0]); c0, c1 = int(u0 * al.shape[1]), int(u1 * al.shape[1])
            wm = (alb[r0:r1, c0:c1].min(axis=2) >= thr_h).astype(np.uint8); wm = cv2.dilate(wm, np.ones((3, 3), np.uint8)); al[r0:r1, c0:c1][wm > 0] = 0
    if spec.get('whitefill'):  # [seuil, v0, v1, u0, u1, gris] : fond blanc de studio vu ENTRE les ailettes (derrière le ventilateur) → gris sombre, comme dans un boîtier
        thr_w, v0, v1, u0, u1, gv = spec['whitefill']; r0, r1 = int(v0 * alb.shape[0]), int(v1 * alb.shape[0]); c0, c1 = int(u0 * alb.shape[1]), int(u1 * alb.shape[1])
        sub = alb[r0:r1, c0:c1]; wm = (sub.min(axis=2) >= thr_w).astype(np.uint8); wm = cv2.GaussianBlur(cv2.dilate(wm, np.ones((2, 2), np.uint8)).astype(np.float32), (0, 0), 0.8)[..., None]
        alb = alb.copy(); alb[r0:r1, c0:c1] = (sub.astype(np.float32) * (1 - wm) + gv * wm).astype(np.uint8)
    if spec.get('ringcap'):  # [u, v, r, rMoyeu, seuil, pente] (r en fraction de la largeur) : ailettes claires vues entre les pales → assombries (photo de face rétro-éclairée) ; moyeu et cadre intacts
        cu, cv, rr, rh, knee, slope = spec['ringcap']; hh, ww = alb.shape[:2]; yy, xx = np.mgrid[0:hh, 0:ww]; d = np.hypot(xx - cu * ww, yy - cv * hh)
        ring = ((d < rr * ww) & (d > rh * ww)).astype(np.float32); ring = cv2.GaussianBlur(ring, (0, 0), 3)[..., None]
        f = alb.astype(np.float32); capd = np.where(f > knee, knee + (f - knee) * slope, f); capd = capd.mean(axis=2, keepdims=True).repeat(3, 2) * 0.5 + capd * 0.5  # désature aussi (pas de reflet bleuté)
        alb = np.clip(f * (1 - ring) + capd * ring, 0, 255).astype(np.uint8)
    if spec.get('flatten'):  # atténue les basses fréquences (intérieur vu à travers une maille, dégradés de studio) en gardant le grain
        sg, keep = spec['flatten']; f = alb.astype(np.float32); bl = cv2.GaussianBlur(f, (0, 0), sg); mu = bl.reshape(-1, 3).mean(0)
        alb = np.clip(f - bl + mu + (bl - mu) * keep, 0, 255).astype(np.uint8)
    glow = None
    if spec.get('glowmask'):  # LED cuites dans la photo : masque (saturé + lumineux) → émission pilotée par le RGB ; l'albédo y est assombri/désaturé
        sv, vv = spec['glowmask'] if isinstance(spec['glowmask'], list) else (90, 120)
        hsv = cv2.cvtColor(alb, cv2.COLOR_BGR2HSV); m = ((hsv[..., 1] > sv) & (hsv[..., 2] > vv)).astype(np.uint8) * 255
        m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((2, 2), np.uint8)); m = cv2.dilate(m, np.ones((3, 3), np.uint8))
        if spec.get('glowband'):  # [v0, v1(, u0, u1)] : seules les LED de cette zone (ex. M5 Neo : le « M » rouge est imprimé, pas lumineux)
            gb = spec['glowband']; v0, v1 = gb[:2]; u0, u1 = (gb[2], gb[3]) if len(gb) > 3 else (0, 1); keep = np.zeros_like(m)
            keep[int(v0 * m.shape[0]):int(v1 * m.shape[0]), int(u0 * m.shape[1]):int(u1 * m.shape[1])] = 1; m = m * keep
        glow = cv2.GaussianBlur(m, (0, 0), 1.6); k = (glow.astype(np.float32) / 255)[..., None]
        grey = cv2.cvtColor(cv2.cvtColor(alb, cv2.COLOR_BGR2GRAY), cv2.COLOR_GRAY2BGR).astype(np.float32) * 0.3
        alb = (alb.astype(np.float32) * (1 - k) + grey * k).astype(np.uint8)
    # contour réel (pour extruder la silhouette)
    cnts, _ = cv2.findContours((al > 128).astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    outline = []
    if cnts:
        c = max(cnts, key=cv2.contourArea); c = cv2.approxPolyDP(c, W * spec.get('simplify', 0.004), True)[:, 0, :]
        outline = [[round(float(x) / W, 4), round(float(y) / H, 4)] for x, y in c]
    # légère correction : désature les reflets de fond blancs restés sur les bords
    lum = cv2.cvtColor(alb, cv2.COLOR_BGR2GRAY).astype(np.float32) / 255
    # normale : hauteur ≈ luminance passe-haut (gravures, grilles, logos), force réglable
    hp = lum - cv2.GaussianBlur(lum, (0, 0), W / 64)
    hgt = cv2.GaussianBlur(hp, (0, 0), 1.0) * spec.get('bump', 3.0)
    gx = cv2.Sobel(hgt, cv2.CV_32F, 1, 0, ksize=3); gy = cv2.Sobel(hgt, cv2.CV_32F, 0, 1, ksize=3)
    n = np.dstack([-gx, gy, np.ones_like(gx)]); n /= np.linalg.norm(n, axis=2, keepdims=True)
    nrm = ((n * 0.5 + 0.5) * 255).astype(np.uint8)[:, :, ::-1]  # BGR pour imwrite
    # rugosité : zones claires & peu texturées = métal poli/brillant ; sombres mates = plastique
    detail = cv2.GaussianBlur(np.abs(hp), (0, 0), 3)
    r = np.clip(spec.get('rough', 0.55) - (lum - 0.5) * spec.get('roughk', 0.35) + detail * 1.5, 0.12, 0.95)
    rough = (r * 255).astype(np.uint8)
    base = os.path.join(OUT, f'{pid}_{face}')
    rgba = np.dstack([alb, al])
    cv2.imwrite(base + '.webp', rgba, [cv2.IMWRITE_WEBP_QUALITY, 88])
    cv2.imwrite(base + '_n.webp', nrm, [cv2.IMWRITE_WEBP_QUALITY, 85])
    cv2.imwrite(base + '_r.webp', rough, [cv2.IMWRITE_WEBP_QUALITY, 80])
    if glow is not None: cv2.imwrite(base + '_g.webp', glow, [cv2.IMWRITE_WEBP_QUALITY, 85])
    ring = (al > 128).astype(np.uint8); inner = cv2.erode(ring, np.ones((25, 25), np.uint8)); band = (ring - inner) > 0
    med = np.median(alb[band], axis=0) if band.any() else np.array([30, 30, 30])
    edge = '#%02x%02x%02x' % (int(med[2]), int(med[1]), int(med[0]))
    r = {'tex': f'assets/tex/{pid}_{face}', 'aspect': spec['aspect'], 'outline': outline, 'src': spec['img'], 'edge': edge}
    if glow is not None: r['glow'] = True
    if glow is not None:  # étendue horizontale des LED (u0, u1) : la barre lumineuse du dessus ne dépasse pas la zone éclairée de la photo
        cols = np.where((glow > 128).any(axis=0))[0]
        if len(cols): r['glowSpan'] = [round(cols[0] / glow.shape[1], 3), round((cols[-1] + 1) / glow.shape[1], 3)]
    return r

if __name__ == '__main__':
    cfg = json.load(open(sys.argv[1])); only = set(sys.argv[2:])
    idx_p = os.path.join(OUT, 'index.json'); idx = json.load(open(idx_p)) if os.path.exists(idx_p) else {}
    for pid, faces in cfg.items():
        if only and pid not in only: continue
        for face, spec in faces.items():
            r = bake(pid, face, spec)
            if r:
                old = idx.get(pid, {}).get(face, {}); r.update({k: v for k, v in old.items() if k in ('fans', 'raise', 'glow', 'ribs')}); r.update({k: v for k, v in spec.items() if k in ('fans',)})
                idx.setdefault(pid, {})[face] = r; print(pid, face, len(r['outline']), 'pts')
    json.dump(idx, open(idx_p, 'w'), indent=0)
    open(os.path.join(ROOT, 'js/photo-index.js'), 'w').write('window.PHOTO_INDEX=' + json.dumps(idx) + ';\n')
