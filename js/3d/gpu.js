// Carte graphique : repère local — x = longueur (0 = équerre), z = hauteur de carte (0 = connecteur PCIe, H = tranche visible côté vitre),
// y = 0 au dos (backplate), ventilateurs vers -y. Carénage propre à chaque modèle (d'après les photos LDLC).
import * as THREE from 'three';
import * as T from './textures.js';
import { MM } from './kit.js';
import * as PH from './photo.js';

// Styles : couleurs, pales, moyeux, plaques de façade (polygones en coordonnées normalisées u = x/L, w = z/H)
const STYLES = {
  python: { shroud: 0x141517, rough: 0.45, bezel: 0x232528, bezelW: 0.035, plate: 0x4a4f56, plateM: 0.75, blades: 9, hub: { text: 'GAINWARD', bg: '#121314', fg: '#9aa1a8' }, skirt: 0.78, ring: false, outline: 'chamfer' },
  dual:   { shroud: 0x2a2d31, rough: 0.5, bezel: 0x151618, bezelW: 0.03, plate: 0x9aa1a8, plateM: 0.85, blades: 11, hub: { text: 'ASUS', bg: '#141516', fg: '#c9ced3' }, skirt: 0.8, ring: true, outline: 'notch' },
  ventus: { shroud: 0x9ea4ab, rough: 0.35, brushed: true, bezel: 0x141517, bezelW: 0.03, plate: 0x1b1c1f, plateM: 0.4, blades: 9, hub: { text: 'msi', bg: '#111213', fg: '#c9ced3' }, skirt: 0.82, ring: false, outline: 'round' },
  gaming: { shroud: 0x121315, rough: 0.4, bezel: 0x2c2f34, bezelW: 0.03, plate: 0x7b828a, plateM: 0.85, blades: 11, hub: { text: 'GIGABYTE', bg: '#101112', fg: '#aab1b8' }, skirt: 0.86, ring: false, outline: 'angular', rgbLogo: true },
  aorus:  { shroud: 0x0f1012, rough: 0.3, bezel: 'rgb', bezelW: 0.025, plate: 0x26292e, plateM: 0.6, blades: 11, hub: { text: 'AORUS', bg: '#0e0f10', fg: '#c7ccd2' }, skirt: 0.9, ring: true, outline: 'angular', rgbLogo: true, rgbStrip: true },
  reaper: { shroud: 0x101011, rough: 0.55, bezel: 0x1b1b1d, bezelW: 0.045, plate: 0x1f1f21, plateM: 0.3, blades: 9, hub: { text: 'PC', bg: '#b3121f', fg: '#ffffff' }, skirt: 0.8, ring: false, outline: 'chamfer', octBezel: true },
  pulse:  { shroud: 0x141416, rough: 0.5, bezel: 0x1d1d1f, bezelW: 0.035, plate: 0xc0141e, plateM: 0.3, blades: 9, hub: { text: 'SAPPHIRE', bg: '#121213', fg: '#d0d0d0' }, skirt: 0.8, ring: false, outline: 'chamfer' },
  generic:{ shroud: 0x1a1b1e, rough: 0.5, bezel: 0x222326, bezelW: 0.03, plate: 0x50555c, plateM: 0.6, blades: 9, hub: null, skirt: 0.75, ring: false, outline: 'round' },
};
function plates(style, nf) {
  const P = [], bnd = []; for (let i = 1; i < nf; i++) bnd.push(i / nf);
  if (style === 'python') { for (const b of bnd) { P.push([[b - 0.035, 0], [b + 0.035, 0], [b, 0.42]], [[b - 0.035, 1], [b + 0.035, 1], [b, 0.58]]); } P.push([[0, 0], [0.03, 0], [0.03, 1], [0, 1]], [[0.97, 0], [1, 0], [1, 1], [0.97, 1]]); }
  if (style === 'dual') { P.push([[0.04, 0.88], [0.96, 0.88], [0.99, 0.97], [0.01, 0.97]], [[0.04, 0.12], [0.96, 0.12], [0.99, 0.03], [0.01, 0.03]]); for (const b of bnd) P.push([[b - 0.03, 0.12], [b + 0.03, 0.12], [b + 0.055, 0.5], [b + 0.03, 0.88], [b - 0.03, 0.88], [b - 0.055, 0.5]]); }
  if (style === 'ventus') { for (const b of bnd) P.push([[b - 0.025, 0], [b + 0.045, 0], [b + 0.025, 1], [b - 0.045, 1]]); P.push([[0, 0], [0.025, 0], [0.025, 1], [0, 1]], [[0.975, 0], [1, 0], [1, 1], [0.975, 1]]); }
  if (style === 'gaming') { for (const b of bnd) P.push([[b - 0.09, 1], [b + 0.07, 1], [b + 0.015, 0.62], [b - 0.02, 0.6]], [[b - 0.07, 0], [b + 0.09, 0], [b + 0.02, 0.4], [b - 0.015, 0.38]]); P.push([[0.955, 0.05], [1, 0.02], [1, 0.98], [0.955, 0.95]]); }
  if (style === 'aorus') { for (const b of bnd) P.push([[b - 0.06, 1], [b + 0.06, 1], [b + 0.02, 0.7], [b - 0.02, 0.7]], [[b - 0.06, 0], [b + 0.06, 0], [b + 0.02, 0.3], [b - 0.02, 0.3]]); P.push([[0, 0], [0.04, 0.1], [0.04, 0.9], [0, 1]], [[1, 0], [0.96, 0.1], [0.96, 0.9], [1, 1]]); }
  if (style === 'pulse') { P.push([[0, 0.8], [0.1, 1], [0.13, 1], [0, 0.74]], [[1, 0.2], [0.9, 0], [0.87, 0], [1, 0.26]]); for (const b of bnd) P.push([[b - 0.008, 0.08], [b + 0.008, 0.08], [b + 0.008, 0.92], [b - 0.008, 0.92]]); }
  return P;
}
function outlineShape(k, kind, L, H) {
  const s = new THREE.Shape(), c = 0.12;
  if (kind === 'chamfer') { s.moveTo(c, 0); s.lineTo(L - c, 0); s.lineTo(L, c); s.lineTo(L, H - c); s.lineTo(L - c, H); s.lineTo(c, H); s.lineTo(0, H - c); s.lineTo(0, c); s.lineTo(c, 0); return s; }
  if (kind === 'angular') { s.moveTo(0.05, 0); s.lineTo(L - 0.25, 0); s.lineTo(L, 0.18); s.lineTo(L, H - 0.18); s.lineTo(L - 0.25, H); s.lineTo(0.05, H); s.lineTo(0, H - 0.05); s.lineTo(0, 0.05); s.lineTo(0.05, 0); return s; }
  if (kind === 'notch') { s.moveTo(0.06, 0); s.lineTo(L * 0.42, 0); s.lineTo(L * 0.45, 0.04); s.lineTo(L * 0.55, 0.04); s.lineTo(L * 0.58, 0); s.lineTo(L - 0.06, 0); s.lineTo(L, 0.08); s.lineTo(L, H - 0.08); s.lineTo(L - 0.06, H); s.lineTo(0.06, H); s.lineTo(0, H - 0.06); s.lineTo(0, 0.06); s.lineTo(0.06, 0); return s; }
  return k.roundRect(L, H, 0.07, L / 2, H / 2);
}
function polyShape(pts, L, H) { const s = new THREE.Shape(); pts.forEach(([u, w], i) => i ? s.lineTo(u * L, w * H) : s.moveTo(u * L, w * H)); return s; }

export function buildGPU(k, item, L0) {
  const L = item.length * MM, H = (item.height || 120) * MM, Th = (item.thick || 50) * MM;
  const lk = Object.assign({ style: 'generic', fans: L > 2.7 ? 3 : 2, backplate: 0x1e2024, text: '', sub: '' }, L0);
  const S = STYLES[lk.style] || STYLES.generic;
  if (PH.photo(item.id, 'front')) return buildGPUPhoto(k, item, lk, S, L, H, Th);
  const g = new THREE.Group();
  const plateXZ = (shape, t, mat, bevel = 0.004) => { const m = k.extrude(shape, t, mat, bevel); m.rotation.x = Math.PI / 2; return m; }; // occupe y ∈ [-t,0]
  // Équerre PCIe (acier nickelé, ports DP/HDMI)
  const brkH = Math.max(2, Math.ceil(item.slots || 2)) * 0.2;
  const brkMat = new THREE.MeshStandardMaterial({ map: T.bracketPorts(), metalness: 0.9, roughness: 0.28 });
  g.add(k.box(0.012, brkH, H + 0.12, brkMat, -0.03, -brkH / 2 + 0.06, H / 2 - 0.02));
  // Backplate métal anodisé + découpe flow-through (cartes 3 ventilateurs)

  const bsh = outlineShape(k, S.outline === 'notch' ? 'round' : S.outline, L - 0.02, H - 0.02);
  if (lk.fans === 3) bsh.holes.push(k.roundRect(L * 0.19, H * 0.66, 0.04, L * 0.83, H * 0.5));
  const bpM = new THREE.MeshPhysicalMaterial({ color: lk.backplate, metalness: 0.85, roughness: 0.42, roughnessMap: T.brushed('#ffffff', [2, 1]), clearcoat: 0.2 });
  const bp = plateXZ(bsh, 0.016, bpM); bp.position.set(0.01, 0.004, 0); g.add(bp);
  const bpl = k.label(lk.text, Math.min(1.1, L * 0.35), 0.18, { fg: '#9aa1a8', font: 'bold 70px Arial, sans-serif', w: 512, h: 84 }); bpl.rotation.x = -Math.PI / 2; bpl.position.set(L * 0.36, 0.022, H * 0.55); g.add(bpl);
  // PCB + contacts PCIe dorés
  g.add(k.box(L * 0.7, 0.016, H - 0.1, k.plastic(0x0c0d0e, 0.6), L * 0.35 + 0.02, -0.03, H / 2 - 0.03));
  g.add(k.box(0.89, 0.014, 0.09, k.metal(0xd8ad4a, 0.22), 0.42 + 0.445, -0.03, -0.04));
  // Radiateur : ailettes aluminium instanciées (attrapent la lumière) + caloducs nickelés
  const finZ0 = 0.06, finZ1 = H - 0.05, nfin = Math.round((L - 0.16) / 0.022);
  const hsH = Th - 0.1 - 0.02;
  const finGeo = new THREE.BoxGeometry(0.005, hsH, finZ1 - finZ0);
  const mats = []; for (let i = 0; i < nfin; i++) mats.push(new THREE.Matrix4().makeTranslation(0.1 + i * 0.022, -0.045 - hsH / 2, (finZ0 + finZ1) / 2));
  g.add(k.instanced(finGeo, k.metal(0xb4bbc2, 0.3), mats));
  g.add(k.box(L - 0.16, 0.02, finZ1 - finZ0, k.metal(0x4a4f55, 0.5), L / 2 + 0.02, -0.05, (finZ0 + finZ1) / 2));
  const hp = k.metal(0xc8ccd0, 0.22); const nh = L > 2.8 ? 5 : 4;
  { // coudes de caloducs visibles sur la tranche : restent au-dessus de la jupe du carénage et rentrent dans les ailettes
    const yLow = Math.max(-hsH * 0.85, -Th + Th * S.skirt + 0.035), yTop = -0.07, zIn = finZ1 - 0.1, zOut = H - 0.035;
    for (let i = 0; i < nh; i++) { const x0 = 0.6 + i * 0.12, ym = (yTop + yLow) / 2;
      g.add(k.tube([[x0, yTop, zIn], [x0, yTop, zOut - 0.02], [x0 + 0.03, yTop + 0.002, zOut], [x0 + 0.1, ym, zOut + 0.004], [x0 + 0.17, yLow - 0.002, zOut], [x0 + 0.2, yLow, zOut - 0.02], [x0 + 0.2, yLow, zIn]], 0.018, hp, 48, 10)); } }
  // Carénage côté ventilateurs : contour propre au modèle, percé pour chaque ventilateur
  const nf = lk.fans, step = (L - 0.06) / nf;
  const D = Math.min(H * 0.9, step * (nf === 3 ? 0.97 : 0.9));
  const ss = outlineShape(k, S.outline, L, H);
  const centers = []; for (let i = 0; i < nf; i++) { const cx = 0.03 + step * (i + 0.5); centers.push(cx); ss.holes.push(k.circlePath(D / 2, cx, H / 2)); }
  const shroudM = S.brushed ? new THREE.MeshPhysicalMaterial({ color: S.shroud, metalness: 0.75, roughness: 0.38, map: T.brushed('#ffffff', [3, 1]), clearcoat: 0.3 })
    : new THREE.MeshPhysicalMaterial({ color: S.shroud, metalness: 0.15, roughness: S.rough, clearcoat: 0.25, clearcoatRoughness: 0.35 });
  const shr = plateXZ(ss, 0.06, shroudM, 0.01); shr.position.y = -Th + 0.07; g.add(shr);
  // Collerettes autour des ventilateurs (octogonales sur la Reaper, A-RGB sur l'AORUS)
  const bezM = S.bezel === 'rgb' ? k.rgbMat(0.3, { baseIntensity: 2.6 }) : new THREE.MeshPhysicalMaterial({ color: S.bezel, metalness: 0.4, roughness: 0.3, clearcoat: 0.6 });
  centers.forEach(cx => {
    let sh;
    if (S.octBezel) { sh = new THREE.Shape(); const R = D / 2 + S.bezelW; for (let i = 0; i <= 8; i++) { const a = Math.PI / 8 + i * Math.PI / 4; const p = [cx + R * Math.cos(a), H / 2 + R * Math.sin(a)]; i ? sh.lineTo(...p) : sh.moveTo(...p); } }
    else { sh = new THREE.Shape(); sh.absarc(cx, H / 2, D / 2 + S.bezelW, 0, Math.PI * 2, false); }
    sh.holes.push(k.circlePath(D / 2 - 0.005, cx, H / 2));
    const b = plateXZ(sh, 0.018, bezM, 0.004); b.position.y = -Th + 0.014; g.add(b);
  });
  // Plaques d'accent en relief
  const plM = new THREE.MeshPhysicalMaterial({ color: S.plate, metalness: S.plateM, roughness: 0.3, clearcoat: 0.4 });
  for (const P of plates(lk.style, nf)) { const m = plateXZ(polyShape(P, L, H), 0.012, plM, 0.003); m.position.y = -Th + 0.012; g.add(m); }
  // Tranche visible (côté vitre) : jupe du carénage, ailettes visibles au-dessus
  const skirtH = Th * S.skirt;
  g.add(k.rbox(L - 0.02, skirtH, 0.05, 0.012, shroudM, L / 2, -Th + skirtH / 2, H - 0.02));
  const faceZ = H + 0.007;
  if (S.rgbStrip) g.add(k.box(L * 0.5, 0.025, 0.01, k.rgbMat(0.4, { baseIntensity: 2.2 }), L * 0.33, -Th + skirtH * 0.82, faceZ));
  if (lk.style === 'pulse') g.add(k.box(L * 0.6, 0.012, 0.01, k.std(0xc0141e, { roughness: 0.4 }), L * 0.45, -Th + skirtH * 0.2, faceZ));
  if (lk.style === 'ventus') g.add(k.box(L * 0.96, 0.02, 0.01, k.painted(0x141517, 0.5), L / 2, -Th + skirtH * 0.15, faceZ));
  // Logo principal sur la tranche (rétro-éclairé A-RGB pour Gigabyte/AORUS)
  const logoTxt = { gaming: 'GIGABYTE', aorus: 'AORUS', reaper: 'REAPER', ventus: 'VENTUS 3X', dual: 'DUAL', pulse: 'PULSE', python: 'GAINWARD' }[lk.style] || lk.text;
  const lw = Math.min(S.rgbLogo ? 0.62 : 0.9, L * (S.rgbLogo ? 0.2 : 0.3)), lh = Math.min(skirtH * 0.42, S.rgbLogo ? 0.11 : 0.16);
  if (PH.photo(item.id, 'edge')) { /* logo déjà sur la photo de tranche */ }
  else if (S.rgbLogo) {
    const tex = T.label(logoTxt, { w: 512, h: 96, fg: '#ffffff', font: 'bold 76px Arial, sans-serif' });
    const m = new THREE.MeshStandardMaterial({ color: 0x111111, map: tex, emissiveMap: tex, emissive: 0xffffff, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
    m.userData.phase = 0.5; m.userData.base = 1.0; k.rgbMats.push(m);
    const p = new THREE.Mesh(new THREE.PlaneGeometry(lw, lh), m); p.position.set(L * 0.72, -Th + skirtH * 0.5, faceZ + 0.002); g.add(p);
  } else {
    const col = { ventus: '#121315', reaper: '#8d9299', pulse: '#e6e6e6', dual: '#c9ced3', python: '#aab1b8' }[lk.style] || '#c9ced4';
    const p = k.label(logoTxt, lw, lh, { fg: col, font: 'bold 76px Arial, sans-serif', w: 512, h: 96 }); p.position.set(L * 0.25, -Th + skirtH * 0.5, faceZ + 0.002); g.add(p);
  }
  const sub = k.label(lk.sub, Math.min(0.85, L * 0.28), 0.07, { fg: lk.style === 'ventus' ? '#2a2c30' : '#7d848c', font: 'bold 52px Arial, sans-serif', w: 640, h: 70 }); sub.position.set(S.rgbLogo ? L * 0.3 : L * 0.62, -Th + skirtH * 0.5, faceZ + 0.002); g.add(sub);
  // Ventilateurs (moyeu au logo de la marque, anneau périphérique ASUS/AORUS)
  centers.forEach((cx, i) => {
    const f = k.fan({ size: D, thick: 0.11, style: 'gpu', blades: S.blades, hub: S.hub, ring: S.ring, bladeColor: 0x141517 });
    f.rotation.x = Math.PI / 2; f.position.set(cx, -Th + 0.09, H / 2); g.add(f);
  });
  // Connecteurs d'alimentation sur la tranche (12V-2x6 ou n × 8 broches)
  const n8 = (item.connector.match(/(\d) X PCI Express 8/) || [])[1];
  const is16 = /16 Broches/.test(item.connector);
  const px = Math.min(L - 0.4, L * 0.62);
  const conn = [];
  if (is16) { g.add(k.box(0.22, 0.08, 0.06, k.plastic(0x111111), px, -0.12, H + 0.01)); conn.push(new THREE.Vector3(px, -0.12, H + 0.04)); }
  else for (let i = 0; i < (+n8 || 1); i++) { const x = px - i * 0.24; g.add(k.box(0.21, 0.09, 0.06, k.plastic(0x111111), x, -0.12, H + 0.01)); conn.push(new THREE.Vector3(x, -0.12, H + 0.04)); }
  g.userData.conn = conn;
  g.userData.size = { L, H, Th };
  return g;
}

// Centres/rayons des ventilateurs sur la photo redressée (cv2.HoughCircles + contrôle visuel) : [u, v, r/hauteur]
const GPU_FANS = {
  PB00677295: [[0.181, 0.463, 0.371], [0.503, 0.468, 0.368], [0.827, 0.46, 0.377]],
  PB00689546: [[0.302, 0.462, 0.421], [0.764, 0.467, 0.414]],
  PB00666540: [[0.17, 0.46, 0.385], [0.502, 0.46, 0.385], [0.823, 0.46, 0.385]],
  PB00660757: [[0.184, 0.48, 0.39], [0.501, 0.485, 0.39], [0.823, 0.48, 0.39]],
  PB00660815: [[0.178, 0.475, 0.372], [0.502, 0.47, 0.372], [0.816, 0.46, 0.372]],
  PB00671029: [[0.194, 0.455, 0.37], [0.507, 0.455, 0.37], [0.83, 0.455, 0.37]],
  PB00686662: [[0.266, 0.442, 0.38], [0.746, 0.448, 0.37]],
  PB00681083: [[0.276, 0.451, 0.412], [0.75, 0.449, 0.415]],
  PB00676833: [[0.275, 0.445, 0.408], [0.748, 0.443, 0.41]],
  PB00686247: [[0.18, 0.464, 0.367], [0.5, 0.466, 0.367], [0.822, 0.464, 0.37]],
  PB00676840: [[0.179, 0.458, 0.344], [0.498, 0.454, 0.365], [0.822, 0.454, 0.367]],
  PB00668553: [[0.187, 0.461, 0.369], [0.502, 0.45, 0.362], [0.817, 0.459, 0.348]],
  PB00677459: [[0.19, 0.468, 0.341], [0.506, 0.462, 0.346], [0.823, 0.458, 0.338]],
  PB00684427: [[0.187, 0.465, 0.347], [0.506, 0.465, 0.355], [0.83, 0.459, 0.345]],
  PB00677310: [[0.276, 0.459, 0.39], [0.74, 0.456, 0.385]],
  PB00686684: [[0.19, 0.466, 0.345], [0.509, 0.466, 0.346], [0.823, 0.46, 0.35]],
  PB00703193: [[0.276, 0.445, 0.365], [0.747, 0.448, 0.37]],
  PB00677312: [[0.19, 0.468, 0.341], [0.506, 0.462, 0.346], [0.823, 0.458, 0.338]],
  PB00676842: [[0.179, 0.431, 0.385], [0.502, 0.431, 0.395], [0.825, 0.431, 0.385]],
  PB00686368: [[0.176, 0.469, 0.375], [0.5, 0.467, 0.375], [0.825, 0.469, 0.385]],
  PB00749585: [[0.271, 0.451, 0.381], [0.749, 0.455, 0.386]],
  PB00677296: [[0.18, 0.445, 0.389], [0.502, 0.456, 0.379], [0.828, 0.45, 0.387]],
  /* PB00686694 (ASRock Challenger) : cercles mal détectés → pas de trous, photo seule */
};
// Tranche côté vitre (photo redressée, haut de l'image = côté backplate) découpée en bandes mesurées sur la photo : [fin PCB/backplate, début carénage] (null = pas de bande radiateur distincte)
const GPU_EDGE_BANDS = {
  PB00689546: [0.15, 0.52], PB00684427: [0.1, 0.5], PB00677310: [0.1, 0.55], PB00686684: [0.1, 0.5], PB00686247: [0.06, null],
};
// ---- Version « photo » : carénage = silhouette extrudée de la photo LDLC (face ventilateurs), backplate = photo de dos ----
function buildGPUPhoto(k, item, lk, S, L, H, Th) {
  const g = new THREE.Group();
  const fr = PH.photo(item.id, 'front'), bk = PH.photo(item.id, 'back');
  // Équerre
  const brkH = Math.max(2, Math.ceil(item.slots || 2)) * 0.2;
  g.add(k.box(0.012, brkH, H + 0.12, new THREE.MeshStandardMaterial({ map: T.bracketPorts(), metalness: 0.9, roughness: 0.28 }), -0.03, -brkH / 2 + 0.06, H / 2 - 0.02));
  // Carénage : silhouette réelle, photo sur la face, tranche couleur du bord
  const EB = PH.photo(item.id, 'edge') && GPU_EDGE_BANDS[item.id];
  const ds = EB && EB[1] ? Math.min(Th * 0.62, Th * (1 - EB[1])) : Math.min(0.24, Th * 0.4); /* épaisseur du carénage = celle mesurée sur la photo de tranche */
  // ventilateurs : trous dans le carénage + disque photo en retrait qui tourne (profondeur réelle, pales animées)
  const fans = (GPU_FANS[item.id] || []).map(([u, v, r], i, a) => { const du = a.length > 1 ? Math.min(...a.slice(1).map((b, j) => b[0] - a[j][0])) : 1; return [u * L, (1 - v) * H, Math.min(r * H, du * L / 2 - 0.012)]; });
  const sshape = PH.outline(fr, L, H); for (const [cx, cy, R] of fans) sshape.holes.push(k.circlePath(R, cx, cy));
  const capM = PH.photoMat(fr, { bump: 0.7, metal: 0.2 });
  const shr = PH.slab(fr, L, H, ds, { shape: sshape, cap: capM, bevel: 0.01, rough: 0.45 }); shr.rotation.x = Math.PI / 2; shr.position.y = -Th + ds; g.add(shr);
  const glowM = PH.glowOverlay(fr); // LED cuites dans la photo (AORUS, Gaming OC) → calque additif piloté par le RGB
  if (glowM) { k.rgbMats.push(glowM); const hid = new THREE.MeshBasicMaterial({ visible: false }); const o = new THREE.Mesh(shr.geometry, [glowM, hid]); o.rotation.copy(shr.rotation); o.position.copy(shr.position); o.userData.keep = true; g.add(o); }
  for (const [cx, cy, R] of fans) {
    // rotor 3D (pales vrillées en relief) ; seul le moyeu reprend la photo (logo de la marque)
    const f = k.fan({ size: (R - 0.006) / 0.47, thick: 0.1, style: 'gpu', blades: lk.blades || ((GPU_FANS[item.id] || []).length === 2 ? 9 : 11), hub: { text: '' }, bladeColor: lk.bladeCol ?? 0x141517 });
    f.rotation.x = Math.PI / 2; f.position.set(cx, -Th + 0.07, cy); g.add(f);
    const rotor = k.spinners[k.spinners.length - 1], hubR = (R - 0.006) / 0.47 * 0.19;
    const geo = new THREE.CircleGeometry(hubR, 40); const uv = geo.attributes.uv, pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) uv.setXY(i, (cx + pos.getX(i)) / L, (cy + pos.getY(i)) / H);
    const d = new THREE.Mesh(geo, capM); d.position.z = 0.1 * 0.3 + 0.003; d.userData.keep = true; rotor.add(d);
    if (glowM) { const o = new THREE.Mesh(geo, glowM); o.position.z = 0.0015; d.add(o); }
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(R, R, ds - 0.03, 48, 1, true), new THREE.MeshStandardMaterial({ color: 0x0b0c0d, roughness: 0.6, side: THREE.BackSide }));
    ring.position.set(cx, -Th + 0.02 + (ds - 0.03) / 2, cy); g.add(ring);
  }
  // Backplate
  const bpT = 0.022;
  if (bk) { const b = PH.slab(bk, L - 0.01, H - 0.01, bpT, { flipU: true, bump: 0.5, metal: 0.45, bevel: 0.005, rough: 0.4, env: 0.8 }); b.rotation.x = Math.PI / 2; b.position.set(0.005, 0.0, 0.005); g.add(b); }
  else { const bpM = new THREE.MeshPhysicalMaterial({ color: lk.backplate, metalness: 0.85, roughness: 0.42, roughnessMap: T.brushed('#ffffff', [2, 1]), clearcoat: 0.2 }); g.add(k.rbox(L - 0.02, bpT, H - 0.02, 0.006, bpM, L / 2, -bpT / 2, H / 2)); }
  // PCB + contacts PCIe
  g.add(k.box(L * 0.7, 0.016, H - 0.1, k.plastic(0x0c0d0e, 0.6), L * 0.35 + 0.02, -0.035, H / 2 - 0.03));
  g.add(k.box(0.89, 0.014, 0.09, k.metal(0xd8ad4a, 0.22), 0.42 + 0.445, -0.035, -0.04));
  // Radiateur visible sur la tranche entre carénage et backplate : ailettes alu + caloducs nickelés (mats, pas chromés)
  const y0 = -0.045, y1 = -Th + ds, hsH = y0 - y1;
  if (hsH > 0.04) {
    const finZ0 = 0.08, finZ1 = H - 0.035, pitch = 0.018, nfin = Math.round((L - 0.18) / pitch);
    const finGeo = new THREE.BoxGeometry(0.004, hsH, finZ1 - finZ0); const mats = [];
    for (let i = 0; i < nfin; i++) mats.push(new THREE.Matrix4().makeTranslation(0.1 + i * pitch, (y0 + y1) / 2, (finZ0 + finZ1) / 2));
    g.add(k.instanced(finGeo, k.metal(0x8e959c, 0.42), mats));
    g.add(k.box(L - 0.16, hsH * 0.9, finZ1 - finZ0 - 0.04, k.plastic(0x0d0e0f, 0.8), L / 2 + 0.02, (y0 + y1) / 2, (finZ0 + finZ1) / 2 - 0.02));
    const hp = k.metal(0x8c857c, 0.42); const nh = 3;
    for (let i = 0; i < nh; i++) { const x0 = 0.75 + i * 0.13; g.add(k.tube([[x0, y0 - 0.01, finZ1 - 0.08], [x0 + 0.02, y0 - 0.015, H - 0.03], [x0 + 0.1, (y0 + y1) / 2, H - 0.02], [x0 + 0.18, y1 + 0.02, H - 0.035], [x0 + 0.2, y1 + 0.015, finZ1 - 0.1]], 0.018, hp, 24, 8)); }
  }
  // Tranche côté vitre = photo 3/4 redressée (ailettes, « GEFORCE RTX », logo) ; LED du logo pilotées par le RGB via le masque
  const ed = PH.photo(item.id, 'edge');
  if (ed && EB) { /* bandes en relief : PCB/backplate légèrement en retrait, radiateur nettement en retrait (le fond vu à travers les ailettes est transparent → ailettes 3D dessous), carénage au nu */
    const em = PH.glowOverlay(ed); if (em) { k.rgbMats.push(em); em.userData.base = 2.2; }
    const mat = PH.photoMat(ed, { bump: 0.7, glow: 0.14, metal: 0.3, env: 0.6, alpha: true });
    const bands = EB[1] ? [[0, EB[0], H - 0.012], [EB[0], EB[1], H - 0.03], [EB[1], 1, H + 0.003]] : [[0, EB[0], H - 0.012], [EB[0], 1, H + 0.003]];
    for (const [v0, v1, z] of bands) {
      const geo = new THREE.PlaneGeometry(L, Th * (v1 - v0)); const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - (v0 + (1 - uv.getY(i)) * (v1 - v0)));
      const m = new THREE.Mesh(geo, mat); m.position.set(L / 2, -Th * (v0 + v1) / 2, z); m.userData.keep = true; m.receiveShadow = true; g.add(m);
      if (em) { const o = new THREE.Mesh(geo, em); o.position.copy(m.position); o.position.z += 0.001; g.add(o); } } }
  else if (ed) { const ep = PH.quad(ed, L, Th, { bump: 0.6, glow: 0.18, metal: 0.3, env: 0.6 }); ep.position.set(L / 2, -Th / 2, H + 0.003); ep.userData.keep = true; g.add(ep);
    const em = PH.glowOverlay(ed); if (em) { k.rgbMats.push(em); em.userData.base = 2.2; const o = new THREE.Mesh(ep.geometry, em); o.position.copy(ep.position); o.position.z += 0.001; g.add(o); } }
  // Logo de tranche (côté vitre) : RGB pour Gigabyte/AORUS, sinon sérigraphie
  const logoTxt = { gaming: 'GIGABYTE', aorus: 'AORUS', reaper: 'REAPER', ventus: 'VENTUS 3X', dual: 'DUAL', pulse: 'PULSE', python: 'GAINWARD' }[lk.style] || lk.text;
  const faceZ = H + 0.004, lw = Math.min(0.7, L * 0.22), lh = Math.min(ds * 0.55, 0.1);
  if (ed) { /* logo déjà sur la photo de tranche */ }
  else if (S.rgbLogo) {
    const tex = T.label(logoTxt, { w: 512, h: 96, fg: '#ffffff', font: 'bold 76px Arial, sans-serif' });
    const m = new THREE.MeshStandardMaterial({ color: 0x111111, map: tex, emissiveMap: tex, emissive: 0xffffff, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
    m.userData.phase = 0.5; m.userData.base = 0.9; k.rgbMats.push(m);
    const p = new THREE.Mesh(new THREE.PlaneGeometry(lw, lh), m); p.position.set(L * 0.7, -Th + ds / 2, faceZ); g.add(p);
  } else {
    const col = { ventus: '#d9dde2', reaper: '#8d9299', pulse: '#e6e6e6', dual: '#c9ced3', python: '#aab1b8' }[lk.style] || '#c9ced4';
    const p = k.label(logoTxt, lw, lh, { fg: col, font: 'bold 76px Arial, sans-serif', w: 512, h: 96 }); p.position.set(L * 0.28, -Th + ds / 2, faceZ); g.add(p);
  }
  // Connecteurs d'alimentation
  const n8 = (item.connector.match(/(\d) X PCI Express 8/) || [])[1];
  const is16 = /16 Broches/.test(item.connector);
  const px = Math.min(L - 0.4, L * 0.62); const conn = [];
  if (is16) { g.add(k.box(0.22, 0.08, 0.06, k.plastic(0x111111), px, -0.12, H + 0.01)); conn.push(new THREE.Vector3(px, -0.12, H + 0.04)); }
  else for (let i = 0; i < (+n8 || 1); i++) { const x = px - i * 0.24; g.add(k.box(0.21, 0.09, 0.06, k.plastic(0x111111), x, -0.12, H + 0.01)); conn.push(new THREE.Vector3(x, -0.12, H + 0.04)); }
  g.userData.conn = conn; g.userData.size = { L, H, Th }; g.userData.photo = true;
  return g;
}
