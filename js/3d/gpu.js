// Carte graphique : repère local — x = longueur (0 = équerre), z = hauteur de carte (0 = connecteur PCIe, H = tranche visible côté vitre),
// y = 0 au dos (backplate), ventilateurs vers -y. Carénage propre à chaque modèle (d'après les photos LDLC).
import * as THREE from 'three';
import * as T from './textures.js';
import { MM } from './kit.js';
import * as PH from './photo.js';
import { gpuFamily } from './gpu-families.js';
import { GPU_TRACE } from './gpu-trace.js';
import { gpuFan, STYLE_FAN } from './gpufan.js';

// Styles : couleurs, pales, moyeux, plaques de façade (polygones en coordonnées normalisées u = x/L, w = z/H)
const STYLES = {
  python: { shroud: 0x141517, rough: 0.45, bezel: 0x232528, bezelW: 0.035, plate: 0x4a4f56, plateM: 0.75, blades: 9, hub: { text: 'GAINWARD', bg: '#121314', fg: '#9aa1a8' }, skirt: 0.78, ring: false, outline: 'chamfer' },
  dual:   { shroud: 0x2a2d31, rough: 0.5, bezel: 0x151618, bezelW: 0.03, plate: 0x9aa1a8, plateM: 0.85, blades: 11, hub: { text: 'ASUS', bg: '#141516', fg: '#c9ced3' }, skirt: 0.8, ring: true, outline: 'notch' },
  ventus: { shroud: 0x9ea4ab, rough: 0.35, brushed: true, bezel: 0x141517, bezelW: 0.03, plate: 0x1b1c1f, plateM: 0.4, blades: 9, hub: { text: 'msi', bg: '#111213', fg: '#c9ced3' }, skirt: 0.82, ring: false, outline: 'round' },
  gaming: { shroud: 0x121315, rough: 0.4, bezel: 0x2c2f34, bezelW: 0.03, plate: 0x7b828a, plateM: 0.85, blades: 11, hub: { text: 'GIGABYTE', bg: '#101112', fg: '#aab1b8' }, skirt: 0.86, ring: false, outline: 'angular', rgbLogo: true },
  aorus:  { shroud: 0x0f1012, rough: 0.3, bezel: 'rgb', bezelW: 0.025, plate: 0x26292e, plateM: 0.6, blades: 11, hub: { text: 'AORUS', bg: '#0e0f10', fg: '#c7ccd2' }, skirt: 0.9, ring: true, outline: 'angular', rgbLogo: true, rgbStrip: true },
  reaper: { shroud: 0x101011, rough: 0.55, bezel: 0x1b1b1d, bezelW: 0.045, plate: 0x1f1f21, plateM: 0.3, blades: 9, hub: { text: 'PC', bg: '#b3121f', fg: '#ffffff' }, skirt: 0.8, ring: false, outline: 'chamfer', octBezel: true },
  pulse:  { shroud: 0x141416, rough: 0.5, bezel: 0x1d1d1f, bezelW: 0.035, plate: 0xc0141e, plateM: 0.3, blades: 9, hub: { text: 'SAPPHIRE', bg: '#121213', fg: '#d0d0d0' }, skirt: 0.8, ring: false, outline: 'chamfer' },
  // ---- gammes relevées sur les photos LDLC (gpu-families.js) ----
  prime:  { shroud: 0x161719, rough: 0.5, bezel: 0x0f1011, bezelW: 0.02, plate: 0x3a3d42, plateM: 0.55, blades: 11, hub: { text: 'ASUS', bg: '#111213', fg: '#b9bec4' }, skirt: 0.8, ring: true, outline: 'round', plates: 'bands' },
  tuf:    { shroud: 0x202124, rough: 0.42, metal: 0.55, bezel: 0x2e3034, bezelW: 0.04, plate: 0x484b50, plateM: 0.8, blades: 11, hub: { text: 'TUF', bg: '#151617', fg: '#c9ced3' }, skirt: 0.86, ring: false, outline: 'chamfer', plates: 'tuf', screws: true },
  astral: { shroud: 0x18191c, rough: 0.25, bezel: 0x2b2d31, bezelW: 0.03, plate: 0x5d636b, plateM: 0.85, blades: 11, hub: { text: 'ROG', bg: '#0f1011', fg: '#d8dde3' }, skirt: 0.9, ring: true, outline: 'angular', rgbStrip: true, plates: 'facets', endRing: true },
  proart: { shroud: 0x131313, rough: 0.72, bezel: 0x0c0c0c, bezelW: 0.02, plate: 0x8a7650, plateM: 0.7, blades: 11, hub: { text: 'ASUS', bg: '#0f0f0f', fg: '#a89468' }, skirt: 0.85, ring: false, outline: 'round', plates: 'lines' },
  windforce: { shroud: 0x131416, rough: 0.55, bezel: 0x1b1c1f, bezelW: 0.025, plate: 0x2e3136, plateM: 0.45, blades: 11, hub: { text: 'GIGABYTE', bg: '#101112', fg: '#8d949b' }, skirt: 0.82, ring: false, outline: 'angular', plates: 'wedges' },
  eagle:  { shroud: 0x1d2125, rough: 0.45, bezel: 0x2a3038, bezelW: 0.025, plate: 0x56616e, plateM: 0.7, blades: 11, hub: { text: 'GIGABYTE', bg: '#14171a', fg: '#9fb0c2' }, skirt: 0.82, ring: false, outline: 'angular', plates: 'eagle', whiteShroud: 0xe3e6e9, whitePlate: 0xa9b2bc },
  aero:   { shroud: 0xe8eaec, rough: 0.4, bezel: 0xcfd3d7, bezelW: 0.03, plate: 0xb5bcc3, plateM: 0.85, blades: 11, hub: { text: 'GIGABYTE', bg: '#e2e4e6', fg: '#6c737b' }, skirt: 0.85, ring: false, outline: 'angular', plates: 'wedges', whiteBase: true },
  infinity: { shroud: 0x15161a, rough: 0.35, bezel: 'rgb', bezelW: 0.022, plate: 0x7c838c, plateM: 0.9, blades: 9, hub: { text: 'AORUS', bg: '#0e0f10', fg: '#c7ccd2' }, skirt: 0.88, ring: true, outline: 'round', plates: 'none', rgbLogo: true, rgbStrip: true },
  trio:   { shroud: 0x121315, rough: 0.3, bezel: 0x1d1f22, bezelW: 0.025, plate: 0x2f3237, plateM: 0.7, blades: 7, hub: { text: 'msi', bg: '#101112', fg: '#c9ced3' }, skirt: 0.86, ring: false, outline: 'angular', rgbStrip: true, plates: 'trio' },
  msigaming: { shroud: 0x141517, rough: 0.35, bezel: 0x1f2124, bezelW: 0.025, plate: 0x34373c, plateM: 0.6, blades: 7, hub: { text: 'msi', bg: '#101112', fg: '#c9ced3' }, skirt: 0.84, ring: false, outline: 'angular', plates: 'trio' },
  suprim: { shroud: 0x8c9299, rough: 0.35, brushed: true, bezel: 0x2a2c2f, bezelW: 0.03, plate: 0x18191b, plateM: 0.4, blades: 7, hub: { text: 'msi', bg: '#111213', fg: '#c9ced3' }, skirt: 0.88, ring: false, outline: 'round', rgbStrip: true, plates: 'trio' },
  expert: { shroud: 0xb3a98f, rough: 0.35, brushed: true, bezel: 0x7c7462, bezelW: 0.03, plate: 0x3a3833, plateM: 0.5, blades: 9, hub: { text: 'msi', bg: '#2a2925', fg: '#d8d0b8' }, skirt: 0.88, ring: false, outline: 'round', plates: 'lines' },
  ventusblack: { shroud: 0x1a1b1d, rough: 0.4, bezel: 0x111213, bezelW: 0.03, plate: 0x2b2d30, plateM: 0.5, blades: 9, hub: { text: 'msi', bg: '#111213', fg: '#9aa0a6' }, skirt: 0.82, ring: false, outline: 'round', plates: 'ventus' },
  mech:   { shroud: 0x151618, rough: 0.45, bezel: 0x101112, bezelW: 0.03, plate: 0x6b7178, plateM: 0.75, blades: 9, hub: { text: 'msi', bg: '#111213', fg: '#c9ced3' }, skirt: 0.8, ring: false, outline: 'round', plates: 'ventus' },
  ghost:  { shroud: 0x141517, rough: 0.45, bezel: 0x222427, bezelW: 0.03, plate: 0x2c2e32, plateM: 0.6, blades: 9, hub: { text: 'GAINWARD', bg: '#121314', fg: '#9aa1a8' }, skirt: 0.8, ring: false, outline: 'chamfer', plates: 'python' },
  phoenix:{ shroud: 0x111214, rough: 0.35, bezel: 0x1c1d20, bezelW: 0.03, plate: 0x8a9097, plateM: 0.9, blades: 9, hub: { text: 'GAINWARD', bg: '#101112', fg: '#c9ced3' }, skirt: 0.86, ring: false, outline: 'angular', rgbStrip: true, plates: 'aorus' },
  phantom:{ shroud: 0x18191b, rough: 0.35, bezel: 0x2a2c2f, bezelW: 0.03, plate: 0x9aa0a6, plateM: 0.9, blades: 9, hub: { text: 'GAINWARD', bg: '#121314', fg: '#c9ced3' }, skirt: 0.88, ring: false, outline: 'chamfer', rgbStrip: true, plates: 'gaming' },
  nitro:  { shroud: 0x74777c, rough: 0.38, brushed: true, bezel: 0x4a4c50, bezelW: 0.03, plate: 0x161718, plateM: 0.4, blades: 9, hub: { text: 'SAPPHIRE', bg: '#121213', fg: '#d0d0d0' }, skirt: 0.88, ring: false, outline: 'chamfer', rgbStrip: true, plates: 'nitro' },
  pure:   { shroud: 0xe8eaec, rough: 0.45, bezel: 0xd5d8db, bezelW: 0.03, plate: 0xc3c8cd, plateM: 0.8, blades: 9, hub: { text: 'SAPPHIRE', bg: '#e6e8ea', fg: '#6c737b' }, skirt: 0.8, ring: false, outline: 'chamfer', plates: 'pulse', whiteBase: true },
  steellegend: { shroud: 0xd9dcdf, rough: 0.4, bezel: 0xbfc4c9, bezelW: 0.03, plate: 0x9aa1a8, plateM: 0.85, blades: 9, hub: { text: 'ASRock', bg: '#dfe2e5', fg: '#5f666e' }, skirt: 0.84, ring: true, outline: 'angular', plates: 'bands', whiteBase: true, rgbStrip: true },
  taichi: { shroud: 0x151517, rough: 0.3, bezel: 0x2a2620, bezelW: 0.03, plate: 0xa8884f, plateM: 0.85, blades: 9, hub: { text: 'TAICHI', bg: '#121212', fg: '#c8a868' }, skirt: 0.88, ring: true, outline: 'angular', rgbStrip: true, plates: 'lines' },
  challenger: { shroud: 0x18191b, rough: 0.45, bezel: 0x232528, bezelW: 0.03, plate: 0x3d4046, plateM: 0.6, blades: 9, hub: { text: 'ASRock', bg: '#121314', fg: '#a8aeb5' }, skirt: 0.82, ring: false, outline: 'chamfer', plates: 'challenger' },
  lowfan: { shroud: 0x151618, rough: 0.5, bezel: 0x1d1e21, bezelW: 0.02, plate: 0x2a2c30, plateM: 0.5, blades: 9, hub: null, skirt: 0.75, ring: false, outline: 'round', plates: 'none' },
  water:  { shroud: 0x141518, rough: 0.3, brushed: true, bezel: 0x222326, bezelW: 0.03, plate: 0x5a6068, plateM: 0.9, blades: 9, hub: null, skirt: 0.9, ring: false, outline: 'angular', plates: 'none', rgbLogo: true, rgbStrip: true },
  generic:{ shroud: 0x1a1b1e, rough: 0.5, bezel: 0x222326, bezelW: 0.03, plate: 0x50555c, plateM: 0.6, blades: 9, hub: null, skirt: 0.75, ring: false, outline: 'round' },
};
function plates(style, nf) {
  const P = [], bnd = []; for (let i = 1; i < nf; i++) bnd.push(i / nf);
  if (style === 'python') { for (const b of bnd) { P.push([[b - 0.035, 0], [b + 0.035, 0], [b, 0.42]], [[b - 0.035, 1], [b + 0.035, 1], [b, 0.58]]); } P.push([[0, 0], [0.03, 0], [0.03, 1], [0, 1]], [[0.97, 0], [1, 0], [1, 1], [0.97, 1]]); }
  if (style === 'dual') { P.push([[0.04, 0.88], [0.96, 0.88], [0.99, 0.97], [0.01, 0.97]], [[0.04, 0.12], [0.96, 0.12], [0.99, 0.03], [0.01, 0.03]]); for (const b of bnd) P.push([[b - 0.03, 0.12], [b + 0.03, 0.12], [b + 0.055, 0.5], [b + 0.03, 0.88], [b - 0.03, 0.88], [b - 0.055, 0.5]]); }
  if (style === 'ventus') { for (const b of bnd) P.push([[b - 0.025, 0], [b + 0.045, 0], [b + 0.025, 1], [b - 0.045, 1]]); P.push([[0, 0], [0.025, 0], [0.025, 1], [0, 1]], [[0.975, 0], [1, 0], [1, 1], [0.975, 1]]); }
  if (style === 'gaming') { for (const b of bnd) P.push([[b - 0.09, 1], [b + 0.07, 1], [b + 0.015, 0.62], [b - 0.02, 0.6]], [[b - 0.07, 0], [b + 0.09, 0], [b + 0.02, 0.4], [b - 0.015, 0.38]]); P.push([[0.955, 0.05], [1, 0.02], [1, 0.98], [0.955, 0.95]]); }
  if (style === 'aorus') { for (const b of bnd) P.push([[b - 0.06, 1], [b + 0.06, 1], [b + 0.02, 0.7], [b - 0.02, 0.7]], [[b - 0.06, 0], [b + 0.06, 0], [b + 0.02, 0.3], [b - 0.02, 0.3]]); P.push([[0, 0], [0.04, 0.1], [0.04, 0.9], [0, 1]], [[1, 0], [0.96, 0.1], [0.96, 0.9], [1, 1]]); }
  // motifs des gammes (coordonnées normalisées : u le long de la carte, w sur la hauteur)
  const strip = (u0, u1, w0, w1) => [[u0, w0], [u1, w0], [u1, w1], [u0, w1]];
  if (style === 'bands') { P.push(strip(0.03, 0.97, 0.035, 0.075), strip(0.03, 0.97, 0.925, 0.965)); for (const b of bnd) P.push(strip(b - 0.006, b + 0.006, 0.08, 0.2), strip(b - 0.006, b + 0.006, 0.8, 0.92)); }
  if (style === 'tuf') { P.push([[0, 0.06], [0.045, 0], [0.06, 0], [0.06, 1], [0.045, 1], [0, 0.94]], [[1, 0.06], [0.955, 0], [0.94, 0], [0.94, 1], [0.955, 1], [1, 0.94]]);
    for (const b of bnd) P.push([[b - 0.06, 0], [b + 0.06, 0], [b + 0.025, 0.2], [b - 0.025, 0.2]], [[b - 0.06, 1], [b + 0.06, 1], [b + 0.025, 0.8], [b - 0.025, 0.8]]); P.push(strip(0.06, 0.94, 0, 0.03), strip(0.06, 0.94, 0.97, 1)); }
  if (style === 'facets') { for (const b of bnd) P.push([[b - 0.09, 1], [b + 0.09, 1], [b, 0.56]], [[b - 0.09, 0], [b + 0.09, 0], [b, 0.44]]); P.push([[0, 0], [0.06, 0], [0.02, 0.5], [0.06, 1], [0, 1]], [[1, 0], [0.92, 0], [0.97, 0.5], [0.92, 1], [1, 1]]); }
  if (style === 'lines') { P.push(strip(0.04, 0.96, 0.05, 0.062), strip(0.04, 0.96, 0.938, 0.95)); for (const b of bnd) P.push(strip(b - 0.004, b + 0.004, 0.062, 0.938)); }
  if (style === 'wedges') { for (const b of bnd) P.push([[b - 0.05, 0], [b - 0.005, 0], [b + 0.05, 1], [b + 0.005, 1]]); P.push([[0.955, 0.05], [1, 0.02], [1, 0.98], [0.955, 0.95]]); }
  if (style === 'eagle') { for (const b of bnd) P.push([[b - 0.05, 0], [b - 0.005, 0], [b + 0.05, 1], [b + 0.005, 1]]); P.push([[0, 0.2], [0.035, 0.3], [0.035, 0.7], [0, 0.8]], [[1, 0.1], [0.95, 0.25], [0.95, 0.75], [1, 0.9]]); }
  if (style === 'trio') { for (const b of bnd) P.push([[b - 0.05, 1], [b + 0.05, 1], [b + 0.012, 0.62], [b - 0.012, 0.62]], [[b - 0.035, 0], [b + 0.035, 0], [b, 0.3]]); P.push([[0, 0.15], [0.03, 0.25], [0.03, 0.75], [0, 0.85]], [[1, 0.15], [0.97, 0.25], [0.97, 0.75], [1, 0.85]]); }
  if (style === 'nitro') { P.push(strip(0.02, 0.98, 0.94, 0.985), strip(0.02, 0.98, 0.015, 0.06)); for (const b of bnd) P.push(strip(b - 0.012, b + 0.012, 0.06, 0.94)); }
  if (style === 'challenger') { for (const b of bnd) P.push([[b - 0.065, 0], [b - 0.025, 0], [b + 0.065, 1], [b + 0.025, 1]]); P.push([[0, 0], [0.05, 0], [0, 0.3]], [[1, 1], [0.95, 1], [1, 0.7]]); }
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
  const lk = Object.assign({ style: 'generic', fans: L > 2.7 ? 3 : 2, backplate: 0x1e2024, text: '', sub: '' }, gpuFamily(item), L0);
  let S = STYLES[lk.style] || STYLES.generic;
  if (lk.style === 'passive') return buildPassive(k, item, L, H, Th);
  const light = lk.white || S.whiteBase;
  if (lk.white && !S.whiteBase) S = { ...S, shroud: S.whiteShroud ?? 0xe4e6e8, plate: S.whitePlate ?? 0xc2c7cd, plateM: 0.25, bezel: S.bezel === 'rgb' ? 'rgb' : 0xd3d6da, brushed: false, rough: 0.4, hub: S.hub && { ...S.hub, bg: '#e3e5e7', fg: '#5f666e' } };
  if (light) lk.backplate = L0 && L0.backplate ? lk.backplate : 0xdadde0;
  if (lk.wood) S = { ...S, plate: 0x8a5a32, plateM: 0.1 };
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
  const hsH = Math.max(0.1, Th - 0.21); // les ailettes s'arrêtent derrière les ventilateurs
  const finGeo = new THREE.BoxGeometry(0.005, hsH, finZ1 - finZ0);
  const TR0 = GPU_TRACE[item.id]; const finHull = TR0 && TR0.fans.length && TR0.outline ? traceShape(TR0.outline, L, H).userData.hull : null; // ailettes rognées au contour relevé : rien ne dépasse du carénage
  const mats = []; for (let i = 0; i < nfin; i++) { const x = 0.1 + i * 0.022; let a = finZ0, b = finZ1;
    if (finHull) { const sp = hullSpan(finHull, x); if (!sp) continue; a = Math.max(a, sp[0] + 0.04); b = Math.min(b, sp[1] - 0.04); if (b - a < 0.05) continue; }
    mats.push(new THREE.Matrix4().compose(new THREE.Vector3(x, -0.045 - hsH / 2, (a + b) / 2), new THREE.Quaternion(), new THREE.Vector3(1, 1, (b - a) / (finZ1 - finZ0)))); }
  if (mats.length) g.add(k.instanced(finGeo, k.metal(0x41464c, 0.7), mats)); // ailettes vues à travers les pales : sombres sur les photos
  g.add(k.box(L - 0.16, 0.02, finZ1 - finZ0, k.metal(0x4a4f55, 0.5), L / 2 + 0.02, -0.05, (finZ0 + finZ1) / 2));
  const hp = k.metal(0xc8ccd0, 0.22); const nh = L > 2.8 ? 5 : 4;
  { // coudes de caloducs visibles sur la tranche : restent au-dessus de la jupe du carénage et rentrent dans les ailettes
    const yLow = Math.max(-hsH * 0.85, -Th + Th * S.skirt + 0.035), yTop = -0.07, zIn = finZ1 - 0.1, zOut = H - 0.035;
    for (let i = 0; i < nh; i++) { const x0 = 0.6 + i * 0.12, ym = (yTop + yLow) / 2;
      g.add(k.tube([[x0, yTop, zIn], [x0, yTop, zOut - 0.02], [x0 + 0.03, yTop + 0.002, zOut], [x0 + 0.1, ym, zOut + 0.004], [x0 + 0.17, yLow - 0.002, zOut], [x0 + 0.2, yLow, zOut - 0.02], [x0 + 0.2, yLow, zIn]], 0.018, hp, 48, 10)); } }
  // Carénage côté ventilateurs : contour propre au modèle, percé pour chaque ventilateur
  // Relevé photo (tools/gpu_trace.py) : contour, ventilateurs et zones de couleur mesurés sur la vue de face LDLC
  const TR = GPU_TRACE[item.id] && GPU_TRACE[item.id].fans.length ? GPU_TRACE[item.id] : null;
  let fanP;
  if (TR) { fanP = TR.fans.map(f => ({ x: f.u * L, z: Math.min(Math.max(f.v * H, f.r * H), H - f.r * H * 0.9), d: Math.min(2 * f.r * H, H * 0.97), t: f })); S = { ...S, rough: Math.max(S.rough, 0.45), shroud: photoAlbedo(TR.base, 0.05), brushed: S.brushed && !light }; }
  else { const n0 = lk.fans, st = (L - 0.06) / n0, D0 = Math.min(H * 0.9, st * (n0 === 3 ? 0.97 : 0.9)); fanP = []; for (let i = 0; i < n0; i++) fanP.push({ x: 0.03 + st * (i + 0.5), z: H / 2, d: D0, t: null }); }
  const nf = fanP.length, D = nf ? Math.max(...fanP.map(f => f.d)) : H * 0.8;
  const ss = TR ? traceShape(TR.outline, L, H) : outlineShape(k, S.outline, L, H);
  if (TR) for (const f of fanP) f.d = Math.min(f.d, 2 * (hullDist(ss.userData.hull, f.x, f.z) - 0.03));
  // deux trous qui se chevauchent cassent la triangulation : on réduit les ventilateurs voisins pour laisser une cloison
  for (let i = 1; i < fanP.length; i++) { const a = fanP[i - 1], b = fanP[i], dist = Math.hypot(b.x - a.x, b.z - a.z), need = (a.d + b.d) / 2 + 0.03;
    if (dist < need) { const k2 = (dist - 0.03) / ((a.d + b.d) / 2); a.d *= k2; b.d *= k2; } }
  const centers = fanP.map(f => f.x);
  for (const f of fanP) ss.holes.push(k.circlePath(f.d / 2, f.x, f.z));
  const shroudM = TR ? finishMat(S.shroud, plausibleFinish(TR.fin, lk.style)) : S.brushed ? new THREE.MeshPhysicalMaterial({ color: S.shroud, metalness: 0.45, roughness: 0.42, map: T.brushed('#ffffff', [3, 1]), clearcoat: 0.3 })
    : new THREE.MeshPhysicalMaterial({ color: S.shroud, metalness: S.metal ?? 0.15, roughness: S.rough, clearcoat: 0.25, clearcoatRoughness: 0.35 });
  const shr = plateXZ(ss, 0.06, shroudM, 0.01); shr.position.y = -Th + 0.07; g.add(shr);
  // Collerettes autour des ventilateurs (octogonales sur la Reaper, A-RGB sur l'AORUS)
  const bezM = S.bezel === 'rgb' ? k.rgbMat(0.3, { baseIntensity: 2.6 }) : new THREE.MeshPhysicalMaterial({ color: S.bezel, metalness: 0.4, roughness: 0.3, clearcoat: 0.6 });
  fanP.forEach(({ x: cx, z: cz, d: Df, t }) => {
    let sh;
    if (S.octBezel) { sh = new THREE.Shape(); const R = Df / 2 + S.bezelW; for (let i = 0; i <= 8; i++) { const a = Math.PI / 8 + i * Math.PI / 4; const p = [cx + R * Math.cos(a), cz + R * Math.sin(a)]; i ? sh.lineTo(...p) : sh.moveTo(...p); } }
    else { sh = new THREE.Shape(); sh.absarc(cx, cz, Df / 2 + (t && t.led ? 0.016 : t && t.bw ? Math.min(0.12, Math.max(0.012, t.bw * Df / 2)) : S.bezelW), 0, Math.PI * 2, false); } // largeur de collerette mesurée sur la photo // anneau LED : fin, comme sur les photos
    sh.holes.push(k.circlePath(Df / 2 - 0.005, cx, cz));
    const bm = t && !t.led && t.bw ? finishMat(photoAlbedo(t.bezel), { t: 'smooth', g: 0.6 }) : t && t.led ? k.rgbMat(0.15 + fanP.indexOf(fanP.find(q => q.t === t)) * 0.2, { baseIntensity: 1.5 }) : t ? new THREE.MeshPhysicalMaterial({ color: photoAlbedo(t.bezel), metalness: 0.4, roughness: 0.32, clearcoat: 0.6 }) : bezM;
    const b = plateXZ(sh, 0.018, bm, 0.004); b.position.y = -Th + 0.014; g.add(b);
  });
  // Plaques d'accent en relief
  const plM = new THREE.MeshPhysicalMaterial({ color: S.plate, metalness: S.plateM, roughness: 0.3, clearcoat: 0.4 });
  if (TR) traceRegions(k, g, TR, L, H, Th, plateXZ, fanP, lk.style);
  if (TR && TR.texts && TR.texts.length && lk.text) { // inscription principale du carénage, à l'endroit relevé sur la photo
    const [u0, v0, u1, v1, fg] = TR.texts[0], w = (u1 - u0) * L, h = (v1 - v0) * H;
    if (!fanP.some(f => Math.hypot((u0 + u1) / 2 * L - f.x, (v0 + v1) / 2 * H - f.z) < f.d / 2)) {
      const p = k.label(lk.text, w, h, { fg, font: 'bold italic 76px Arial, sans-serif', w: 512, h: Math.max(48, Math.round(512 * h / w)), fit: true });
      p.rotation.x = Math.PI / 2; p.position.set((u0 + u1) / 2 * L, -Th - 0.004, (v0 + v1) / 2 * H); g.add(p);
    }
  }
  if (TR && TR.lines) { // arêtes relevées sur la photo (joints, chanfreins, bandes) : nervures fines qui accrochent la lumière
    const ridgeM = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(S.shroud).offsetHSL(0, 0, light ? -0.12 : 0.06), metalness: 0.5, roughness: 0.3, clearcoat: 0.5 });
    const geo = new THREE.BoxGeometry(1, 0.008, 0.009), mats = [];
    for (const [u1, v1, u2, v2] of TR.lines) {
      const x1 = u1 * L, z1 = v1 * H, x2 = u2 * L, z2 = v2 * H, len = Math.hypot(x2 - x1, z2 - z1);
      if (len < 0.05 || fanP.some(f => { const t = Math.max(0, Math.min(1, ((f.x - x1) * (x2 - x1) + (f.z - z1) * (z2 - z1)) / (len * len))); return Math.hypot(x1 + t * (x2 - x1) - f.x, z1 + t * (z2 - z1) - f.z) < f.d / 2 + S.bezelW + 0.03; })) continue;
      const m4 = new THREE.Matrix4().compose(new THREE.Vector3((x1 + x2) / 2, -Th - 0.002, (z1 + z2) / 2), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -Math.atan2(z2 - z1, x2 - x1)), new THREE.Vector3(len, 1, 1));
      mats.push(m4);
    }
    if (mats.length) g.add(k.instanced(geo, ridgeM, mats));
  }
  else for (const P of plates(S.plates || lk.style, nf)) { const m = plateXZ(polyShape(P, L, H), 0.012, plM, 0.003); m.position.y = -Th + 0.012; g.add(m); }
  if (S.screws) for (const [u, w] of [[0.03, 0.12], [0.03, 0.88], [0.97, 0.12], [0.97, 0.88]]) { const sc = k.cyl(0.018, 0.012, k.metal(0x8d939a, 0.3), 6); sc.position.set(u * L, -Th - 0.004, w * H); g.add(sc); } // vis apparentes (TUF)
  if (S.endRing && centers.length) { const cx = centers[centers.length - 1]; const ring = new THREE.Mesh(new THREE.TorusGeometry(D / 2 + S.bezelW + 0.02, 0.012, 8, 72, Math.PI * 1.1), k.rgbMat(0.2, { baseIntensity: 2.4 })); ring.rotation.set(Math.PI / 2, 0, -Math.PI * 0.55); ring.position.set(cx, -Th - 0.006, H / 2); g.add(ring); } // anneau lumineux en bout (ROG Astral)
  if (lk.style === 'water') { // waterblock : capot plein, fenêtre A-RGB sur le bloc cuivre
    g.add(k.rbox(L * 0.5, 0.03, H * 0.5, 0.03, k.metal(0xb87333, 0.3), L * 0.42, -Th + 0.01, H / 2)); // plaque froide cuivre vue sous l'acrylique
    g.add(k.rbox(L * 0.58, 0.016, H * 0.58, 0.04, new THREE.MeshPhysicalMaterial({ color: 0xc9d3dc, metalness: 0, roughness: 0.04, transparent: true, opacity: 0.22, clearcoat: 1, depthWrite: false }), L * 0.42, -Th - 0.02, H / 2));
    for (const w of [0.18, 0.82]) g.add(k.box(L * 0.56, 0.01, 0.022, k.rgbMat(w, { baseIntensity: 2.2 }), L * 0.42, -Th - 0.03, H * w));
    for (const dz of [-0.12, 0.12]) { const fit = k.cyl(0.06, 0.08, k.metal(0x2a2c30, 0.3), 24); fit.rotation.z = Math.PI / 2; fit.position.set(L * 0.85, -Th * 0.5, H - 0.02 + dz * 0); fit.rotation.set(Math.PI / 2, 0, 0); fit.position.set(L * 0.85 + dz, -Th * 0.45, H + 0.03); g.add(fit); } }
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
  fanP.forEach(({ x: cx, z: cz, d: Df, t }) => {
    const blade = t ? (new THREE.Color(t.blade).getHSL({}).l > 0.5 ? new THREE.Color(t.blade).multiplyScalar(0.92).getHex() : 0x141517) : light ? 0xe8eaec : 0x141517; // pales sombres : la couleur photo inclut reflets et ailettes vues au travers
    const hub = t && S.hub ? { ...S.hub, bg: t.hub, fg: new THREE.Color(t.hub).getHSL({}).l > 0.55 ? '#1a1b1d' : S.hub.fg } : S.hub; // moyeu clair (argent) : logo sombre, comme sur la photo
    const fi = fanP.findIndex(q => q.x === cx), rev = nf === 3 && fi === 1 && /^(asus|asusAxial|gigabyte|aorus|asrock)$/.test(STYLE_FAN[lk.style] || ''); // ventilateur central à contre-sens
    const f = gpuFan(k, { size: Df, thick: 0.11, kind: STYLE_FAN[lk.style] || 'generic', bladeColor: blade, hub, reverse: rev, white: light });
    f.rotation.x = Math.PI / 2; f.position.set(cx, -Th + 0.09, cz); g.add(f);
    const D = Df, H2 = cz * 2; void H2;
    const duct = new THREE.Mesh(new THREE.CircleGeometry(D / 2, 48), new THREE.MeshStandardMaterial({ color: 0x08090a, roughness: 0.9, transparent: true, opacity: 0.72, depthWrite: false })); duct.rotation.x = Math.PI / 2; duct.position.set(cx, -Th + 0.155, cz); g.add(duct); // ombre du conduit : on devine les ailettes derrière les pales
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

// Gammes à carénage métallique : ailleurs (plastique), des stries relevées viennent souvent des ailettes vues au travers ou du redressement de la photo
const METAL_STYLES = /^(nitro|ventus|suprim|expert|astral|proart|tuf|phoenix|aorus|taichi|water)$/;
function plausibleFinish(f = {}, style) {
  if (f.t === 'brushed' && !METAL_STYLES.test(style) && !(f.c > 0.85 && f.e > 3)) return { ...f, t: 'smooth' };
  return f;
}
// Matière relevée sur la photo (tools/gpu_trace.py, finish) : brossé orienté, mouchetis, lisse mat ou brillant
function finishMat(hex, f = {}, metalHint = false) {
  const col = new THREE.Color(hex), h = {}; col.getHSL(h);
  const gl = f.g ?? 0.3;
  if (f.t === 'brushed') {
    const map = T.brushed('#ffffff', [4, 4]).clone(); map.needsUpdate = true; map.center.set(0.5, 0.5); map.rotation = -THREE.MathUtils.degToRad(f.a || 0);
    return new THREE.MeshPhysicalMaterial({ color: col, map, bumpMap: map, bumpScale: 0.25, metalness: 0.7, roughness: 0.3 + (1 - gl) * 0.15, clearcoat: 0.15 });
  }
  if (f.t === 'speckle') {
    const dot = new THREE.Color().setHSL(h.h, h.s * 0.5, Math.min(0.92, h.l + 0.5));
    return new THREE.MeshPhysicalMaterial({ specularIntensity: 0.4, map: T.speckle('#' + col.getHexString(), '#' + dot.getHexString(), 0.01, [3, 3]), metalness: 0.15, roughness: 0.55, bumpMap: T.grain([6, 6]), bumpScale: 0.4 });
  }
  const metal = metalHint || (h.s < 0.12 && h.l > 0.35 && gl > 0.5);
  return new THREE.MeshPhysicalMaterial({ color: col, metalness: metal ? (h.l > 0.55 ? 0.35 : 0.6) : 0.05, roughness: metal ? 0.36 : 0.68 - gl * 0.18, specularIntensity: metal ? 1 : 0.3 + h.l * 0.7, clearcoat: gl * 0.25 * h.l * 1.5, clearcoatRoughness: 0.45, bumpMap: T.grain([6, 6]), bumpScale: 0.15 }); // plastique satiné : le vernis renvoyait le studio clair et grisait les noirs
}
// Couleur relevée sur photo → couleur de matière : la photo inclut déjà l'éclairage du studio LDLC.
// Gris neutres désaturés (sinon dominante chaude sous notre éclairage), tons moyens assombris ; les blancs restent blancs.
export function photoAlbedo(hex, minL = 0) {
  const c = new THREE.Color(hex), h = {}; c.getHSL(h); h.l = Math.max(h.l, minL);
  if (h.l < 0.12) h.s *= 0.25; // noir : la teinte relevée sur si peu de lumière est du bruit (pas de noir bleuté)
  else if (h.s < 0.2) h.s *= 0.6; // garde la teinte chaude/froide des gris (taupe Sapphire, gris bleuté Eagle)
  if (h.l < 0.8) h.l *= h.l < 0.15 ? 0.8 : 0.9;
  return new THREE.Color().setHSL(h.h, h.s, h.l).getHex();
}
// Contour relevé : polygone normalisé (u, v) → plan de la carte ; on écarte l'équerre et les contacts PCIe
// enveloppe convexe : le contour détouré est dentelé (reflets, ombres) et ferait sauter les trous des ventilateurs à la triangulation
function traceShape(pts, L, H) {
  const P = pts.map(([u, v]) => [Math.min(Math.max(u, 0.012), 1) * L, Math.min(Math.max(v, 0.035), 1) * H]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], up = [];
  for (const p of P) { while (lo.length > 1 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
  for (const p of P.slice().reverse()) { while (up.length > 1 && cr(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); }
  const hull = lo.slice(0, -1).concat(up.slice(0, -1));
  const s = new THREE.Shape(); hull.forEach(([x, z], i) => i ? s.lineTo(x, z) : s.moveTo(x, z)); s.userData = { hull };
  return s;
}
// étendue verticale [zmin, zmax] du polygone convexe à l'abscisse x
function hullSpan(hull, x) {
  const zs = [];
  for (let i = 0; i < hull.length; i++) { const [ax, az] = hull[i], [bx, bz] = hull[(i + 1) % hull.length];
    if ((ax - x) * (bx - x) <= 0 && ax !== bx) zs.push(az + (bz - az) * (x - ax) / (bx - ax)); }
  return zs.length ? [Math.min(...zs), Math.max(...zs)] : null;
}
// distance d'un point au bord du polygone convexe (pour garder chaque trou de ventilateur à l'intérieur du carénage)
function hullDist(hull, x, z) {
  let d = Infinity;
  for (let i = 0; i < hull.length; i++) { const [ax, az] = hull[i], [bx, bz] = hull[(i + 1) % hull.length], ex = bx - ax, ez = bz - az, l = Math.hypot(ex, ez) || 1;
    d = Math.min(d, Math.abs((x - ax) * ez - (z - az) * ex) / l); }
  return d;
}
// Zones de couleur relevées : plaques extrudées en relief, superposées de la plus grande à la plus petite ; zones saturées et claires = LED
function traceRegions(k, g, TR, L, H, Th, plateXZ, fanP = [], style = '') {
  const inside = (pp, x, z) => { let c = false; for (let i = 0, j = pp.length - 1; i < pp.length; j = i++) { const [xi, zi] = [pp[i][0] * L, pp[i][1] * H], [xj, zj] = [pp[j][0] * L, pp[j][1] * H]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c; } return c; };
  // une zone ne doit jamais masquer un ventilateur : les ventilateurs qu'elle entoure deviennent des trous circulaires exacts ;
  // si elle n'en couvre qu'une partie (relevé imparfait sur une vue de biais), elle est écartée
  const rim = f => Array.from({ length: 16 }, (_, i) => [f.x + Math.cos(i * Math.PI / 8) * (f.d / 2 + 0.012), f.z + Math.sin(i * Math.PI / 8) * (f.d / 2 + 0.012)]);
  // pièce qui mord sur un ventilateur sans l'entourer (cadre argent entre deux ventilateurs) : on la rogne au cercle au lieu de l'écarter
  const carve = (pp, f) => { const R = f.d / 2 + 0.014, out = [];
    for (let i = 0; i < pp.length; i++) { const a = pp[i], b = pp[(i + 1) % pp.length], ax = a[0] * L, az = a[1] * H, bx = b[0] * L, bz = b[1] * H, n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 0.01));
      for (let j = 0; j < n; j++) { let x = ax + (bx - ax) * j / n, z = az + (bz - az) * j / n; const dx = x - f.x, dz = z - f.z, dd = Math.hypot(dx, dz);
        if (dd < R) { x = f.x + dx / (dd || 1) * R; z = f.z + dz / (dd || 1) * R; } out.push([x / L, z / H]); } }
    return out; };
  const fanHoles = P => { const out = [];
    for (const f of fanP) { const r = rim(f), n = r.filter(([x, z]) => inside(P.p, x, z)).length, c = inside(P.p, f.x, f.z);
      if (c && n === r.length) out.push(f); else if (c) return null; else if (n || P.p.some(([u, v]) => Math.hypot(u * L - f.x, v * H - f.z) < f.d / 2 + 0.014)) P = { ...P, p: carve(P.p, f) }; }
    return { holes: out, P }; };
  const toShape = pp => { const s = new THREE.Shape(); pp.forEach(([u, v], i) => { const x = u * L, z = v * H; i ? s.lineTo(x, z) : s.moveTo(x, z); }); return s; };
  const area = pp => { let a = 0; for (let i = 0; i < pp.length; i++) { const [x1, y1] = pp[i], [x2, y2] = pp[(i + 1) % pp.length]; a += x1 * y2 - x2 * y1; } return Math.abs(a / 2); };
  const items = [];
  TR.regions.forEach((rg, ri) => rg.polys.forEach(P => items.push({ rg, ri, P, a: area(P.p) })));
  items.sort((a, b) => b.a - a.a);
  const mats = new Map();
  items.forEach((it, n) => {
    const fr = fanHoles(it.P); if (!fr) return; const fh = fr.holes; it.P = fr.P; it.a = area(it.P.p);
    { const c = new THREE.Color(it.rg.c), q = {}; c.getHSL(q); const isLed = (q.s > 0.5 && q.l > 0.45) || (q.s > 0.18 && q.l > 0.68); if (it.a < (isLed ? 0.0008 : 0.0018)) return; } // fragments : taches, pas des pièces
    let m = mats.get(it.ri);
    if (!m) {
      const c = new THREE.Color(it.rg.c), hsl = {}; c.getHSL(hsl);
      const led = ((hsl.s > 0.5 && hsl.l > 0.45) || (hsl.s > 0.18 && hsl.l > 0.68)) && !(hsl.h > 0.07 && hsl.h < 0.17); // LED : saturée, ou claire et teintée (diffusion)
      const metal = hsl.s < 0.15 && hsl.l > 0.18;
      m = led ? k.rgbMat(0.2 + it.ri * 0.15, { baseIntensity: 2.2 }) : finishMat(photoAlbedo(it.rg.c), plausibleFinish(it.rg.f && it.rg.f.t === 'brushed' && !(it.rg.f.c > 0.6 && it.rg.f.e > 2.5) ? { ...it.rg.f, t: 'smooth' } : it.rg.f, style), metal);
      mats.set(it.ri, m);
    }
    const sh = toShape(it.P.p);
    if (fh.length) for (const f of fh) sh.holes.push(k.circlePath(f.d / 2 + 0.012, f.x, f.z));
    else for (const h of it.P.h) sh.holes.push(toShape(h));
    const depth = 0.008 + Math.min(n, 6) * 0.002;
    const mesh = plateXZ(sh, depth, m, 0.002); mesh.position.y = -Th + 0.012; g.add(mesh);
  });
}
// Cartes passives (GT 710 / 730 / 1030) : PCB nu et radiateur à ailettes, sans ventilateur
function buildPassive(k, item, L, H, Th) {
  const g = new THREE.Group(); const asus = /asus/i.test(item.name);
  const brkH = Math.max(1, Math.ceil(item.slots || 1)) * 0.2;
  g.add(k.box(0.012, brkH, H + 0.12, new THREE.MeshStandardMaterial({ map: T.bracketPorts(), metalness: 0.9, roughness: 0.28 }), -0.03, -brkH / 2 + 0.06, H / 2 - 0.02));
  g.add(k.box(L, 0.016, H - 0.04, new THREE.MeshStandardMaterial({ map: T.pcb(asus ? '#123a7a' : '#111418', '#1d2a3a', '#7b8794', 7), roughness: 0.6, metalness: 0.2 }), L / 2, -0.008, H / 2 - 0.02));
  g.add(k.box(Math.min(0.75, L * 0.45), 0.014, 0.09, k.metal(0xd8ad4a, 0.22), 0.25 + Math.min(0.75, L * 0.45) / 2, -0.008, -0.04));
  const hsL = L * 0.55, hsH = Math.min(0.2, Math.max(0.08, Th - 0.06)), finM = asus ? k.metal(0x2d5fb0, 0.35) : k.metal(0x15171a, 0.5);
  g.add(k.box(hsL, 0.03, H * 0.62, finM, L * 0.45, -0.031, H * 0.5));
  const n = Math.round(hsL / 0.035), mats = []; for (let i = 0; i < n; i++) mats.push(new THREE.Matrix4().makeTranslation(L * 0.45 - hsL / 2 + 0.017 + i * 0.035, -0.046 - hsH / 2, H * 0.5));
  g.add(k.instanced(new THREE.BoxGeometry(0.012, hsH, H * 0.62), finM, mats));
  /* composants visibles autour du radiateur : mémoire, condensateurs */
  for (const [u, w] of [[0.82, 0.3], [0.82, 0.7], [0.2, 0.82]]) g.add(k.box(0.12, 0.02, 0.12, k.plastic(0x16171a, 0.6), u * L, -0.026, w * H));
  for (let i = 0; i < 4; i++) { const c = k.cyl(0.022, 0.05, k.metal(0x2a2c30, 0.35), 12); c.position.set(L * 0.9, -0.04, H * (0.15 + i * 0.12)); g.add(c); }
  g.userData.conn = []; g.userData.size = { L, H, Th }; return g;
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
