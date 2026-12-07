// Carte mère : repère local — origine coin haut-arrière, x vers l'avant (u), y vers le bas négatif (-v), composants vers +z.
// Disposition et habillage propres à chaque référence du catalogue (d'après les photos LDLC / fabricant).
import * as THREE from 'three';
import * as T from './textures.js';
import { MM } from './kit.js';
import * as PH from './photo.js';

export const BOARD = { 'ATX': [244, 305], 'E-ATX': [277, 305], 'mATX': [244, 244], 'Mini-ITX': [170, 170] };
// plaques M.2 : [u, v, largeur, hauteur] (unités 100 mm, repère carte)
const SPEC = {
  PB00659304: { print: 'tuf', ioL: true, plates: [[0.55, 1.22, 1.05, 0.2], [0.25, 1.95, 1.4, 0.75]], chip: [1.62, 2.05, 0.62, 0.62], audio: true },             // TUF GAMING B850-PLUS WIFI
  PB00662186: { print: 'mag', ioL: true, plates: [[0.55, 1.22, 1.1, 0.2], [0.12, 1.78, 2.15, 1.18]], chip: null, audio: true },                                  // MAG X870E TOMAHAWK WIFI
  PB00663113: { print: 'gb', ioL: true, plates: [[0.55, 1.22, 1.05, 0.2]], chip: [1.55, 1.75, 0.6, 0.5], audio: true },                                         // B650M GAMING PLUS WIFI (Gigabyte)
  PB00659302: { print: 'strix', ioL: true, plates: [[0.12, 1.45, 1.0, 0.18]], chip: [1.1, 1.2, 0.45, 0.3], audio: false },                                     // ROG STRIX B850-I
  PB00751789: { print: 'plain', ioL: true, plates: [[0.55, 1.2, 1.05, 0.22], [0.2, 1.92, 1.5, 0.95]], chip: [1.72, 1.92, 0.6, 0.95], audio: true },            // PRO Z890-A WIFI
  PB00660752: { print: 'diag', ioL: true, plates: [[0.55, 1.22, 1.0, 0.2]], chip: [1.6, 1.8, 0.5, 0.45], audio: true },                                         // PRIME B860M-A WIFI
  PB00537254: { print: 'diag', ioL: false, plates: [], chip: [1.65, 1.85, 0.42, 0.42], audio: true },                                                            // PRO B760M-P DDR4
};

export function buildMobo(k, item, L0) {
  const lk = Object.assign({ pcb: '#16181b', hs: 0x3a3d42, hs2: 0x26282c, accent: 0x888888, text: '', textColor: '#ccc', slot: 0x1a1b1e, latch: 0x2a2b2e }, L0);
  const sp = SPEC[item.id] || { print: 'plain', ioL: true, plates: [[0.55, 1.22, 1.0, 0.2]], chip: [1.6, 1.9, 0.5, 0.5], audio: true };
  const form = item.form; const [bw, bh] = (BOARD[form] || BOARD.ATX).map(v => v * MM);
  const itx = form === 'Mini-ITX', matx = form === 'mATX';
  if (PH.photo(item.id, 'board') && MB[item.id]) return buildMoboPhoto(k, item, bw, bh);
  const g = new THREE.Group();
  const at = (m, u, v, z) => { m.position.set(u, -v, z); g.add(m); return m; };
  const hex = c => '#' + c.toString(16).padStart(6, '0');
  const accHex = hex(lk.accent);
  // Matériaux : alu anodisé brossé pour les radiateurs, PCB satiné
  const hsTex = T.brushed('#ffffff', [2, 1]);
  const hsM = new THREE.MeshPhysicalMaterial({ color: lk.hs, metalness: 0.8, roughness: 0.34, map: hsTex, clearcoat: 0.15 });
  const hs2M = new THREE.MeshPhysicalMaterial({ color: lk.hs2, metalness: 0.75, roughness: 0.4, map: hsTex });
  const grooveM = new THREE.MeshStandardMaterial({ map: T.grooves(hex(lk.hs), hex(lk.hs2), 14, false), metalness: 0.78, roughness: 0.36 });
  const pcbMat = new THREE.MeshPhysicalMaterial({ map: T.pcb2(lk.pcb, sp.print, accHex, item.id.length + bh), roughness: 0.48, metalness: 0.1, clearcoat: 0.35, clearcoatRoughness: 0.4 });
  at(k.box(bw, bh, 0.016, pcbMat), bw / 2, bh / 2, -0.008);
  for (const [u, v] of [[0.1, 0.1], [bw - 0.1, 0.1], [0.1, bh - 0.1], [bw - 0.1, bh - 0.1], [bw * 0.55, 0.1]]) { const s = k.cyl(0.035, 0.004, k.metal(0xb9a46a, 0.3), 16); s.rotation.x = Math.PI / 2; at(s, u, v, 0.002); }
  const A = {};
  // ---- Socket ----
  const sU = itx ? 0.82 : 0.95, sV = itx ? 0.62 : 0.78; A.socket = [sU, sV]; A.cpuZ = 0.05;
  const amd = item.socket === 'AM5';
  at(k.box(0.78, 0.78, 0.008, k.plastic(0x1d1e20, 0.5)), sU, sV, 0.004);
  if (amd) { const br = k.metal(0xaeb5bc, 0.28); at(k.box(0.66, 0.07, 0.05, br), sU, sV - 0.34, 0.03); at(k.box(0.66, 0.07, 0.05, br), sU, sV + 0.34, 0.03); at(k.box(0.06, 0.62, 0.035, br), sU - 0.36, sV, 0.025); const lev = k.cyl(0.011, 0.62, k.metal(0xc8cdd2, 0.22), 8); at(lev, sU + 0.4, sV, 0.03); }
  else { const fr = k.roundRect(0.6, 0.72, 0.03); fr.holes.push(k.roundRect(0.44, 0.52, 0.02)); at(k.extrude(fr, 0.025, k.metal(0xb4bbc2, 0.26), 0.004), sU, sV, 0.012); const lev = k.cyl(0.011, 0.68, k.metal(0xc8cdd2, 0.22), 8); at(lev, sU + 0.36, sV, 0.03); }
  // ---- Étages d'alimentation : selfs (chokes) visibles autour des radiateurs ----
  const chokeM = k.metal(0x4c5056, 0.5), capM = k.metal(0x2b2d30, 0.35);
  for (let i = 0; i < (itx ? 5 : 8); i++) at(k.box(0.07, 0.07, 0.05, chokeM), sU - 0.38 + i * 0.1, 0.47, 0.025);
  for (let i = 0; i < (itx ? 4 : 6); i++) at(k.box(0.07, 0.07, 0.05, chokeM), 0.5, sV - 0.25 + i * 0.1, 0.025);
  for (let i = 0; i < 6; i++) { const c = k.cyl(0.025, 0.07, capM, 12); c.rotation.x = Math.PI / 2; at(c, sU + 0.45 + (i % 2) * 0.06, 0.25 + Math.floor(i / 2) * 0.07, 0.035); }
  // ---- Radiateur VRM haut + capot E/S (forme en L sur les modèles haut de gamme) ----
  at(k.rbox(itx ? 0.7 : 1.0, 0.26, 0.3, 0.03, grooveM), sU + (itx ? 0.02 : 0.02), 0.25, 0.15);
  at(k.rbox(itx ? 0.7 : 1.0, 0.02, 0.3, 0.01, hsM), sU + 0.02, 0.12, 0.15);
  // capot E/S : prisme à pans coupés
  const io = new THREE.Shape(); io.moveTo(0, 0); io.lineTo(0.4, 0); io.lineTo(0.42, -0.08); io.lineTo(0.42, -1.0); io.lineTo(0.32, -1.18); io.lineTo(0, -1.18); io.lineTo(0, 0);
  if (sp.ioL) {
    const ioM = k.extrude(io, 0.38, hsM, 0.012); at(ioM, 0.02, 0.06, 0.0);
    at(k.rbox(0.34, 0.92, 0.3, 0.02, grooveM), 0.37 + 0.03, 0.62, 0.15);
    const ioT = k.label(lk.text, 0.95, 0.17, { fg: lk.textColor, font: 'bold 72px Arial, sans-serif', w: 640, h: 110 }); ioT.rotation.z = Math.PI / 2; at(ioT, 0.22, 0.66, 0.395);
    at(k.box(0.012, 0.7, 0.006, k.std(lk.accent, { metalness: 0.4, roughness: 0.35 })), 0.4, 0.55, 0.392);
  } else {
    at(k.rbox(0.3, 0.8, 0.22, 0.02, grooveM), 0.38, 0.62, 0.11); // B760M-P : petit radiateur, pas de capot
  }
  // ---- Connecteurs EPS ----
  for (let i = 0; i < (itx ? 1 : 2); i++) at(k.box(0.21, 0.1, 0.12, k.plastic(0x0e0e0f)), 0.6 + i * 0.25, 0.06, 0.06);
  A.eps = [0.6, 0.06];
  // ---- Emplacements DIMM (loquets) ----
  const nSlots = item.ramSlots; A.dimm = [];
  const dU = itx ? sU + 0.55 : sU + 0.62, vC = itx ? 0.82 : 0.86, len = 1.33;
  for (let i = 0; i < nSlots; i++) {
    const u = dU + i * 0.1; A.dimm.push(u);
    at(k.box(0.06, len + 0.04, 0.07, k.plastic(lk.slot, 0.5)), u, vC, 0.035);
    at(k.box(0.066, 0.07, 0.09, k.plastic(lk.latch, 0.45)), u, vC - len / 2 - 0.035, 0.045);
    at(k.box(0.066, 0.07, 0.09, k.plastic(lk.latch, 0.45)), u, vC + len / 2 + 0.035, 0.045);
  }
  A.dimmV = vC;
  // ---- 24 broches + USB-C façade ----
  const atxV = itx ? 1.0 : 1.05;
  at(k.box(0.1, 0.52, 0.14, k.plastic(0x0d0d0e)), bw - 0.08, atxV, 0.07); A.atx24 = [bw - 0.08, atxV];
  at(k.box(0.08, 0.12, 0.08, k.plastic(0x0d0d0e)), bw - 0.08, atxV + 0.42, 0.04);
  // ---- PCIe : x16 renforcé acier + secondaires ----
  const slotV = itx ? 1.34 : (matx ? 1.42 : 1.5); A.slotV = slotV;
  const armor = k.metal(0xc6ccd2, 0.22);
  at(k.box(0.89, 0.075, 0.11, k.plastic(lk.slot, 0.5)), 0.865, slotV, 0.055);
  at(k.box(0.9, 0.085, 0.018, armor), 0.87, slotV, 0.112);
  at(k.box(0.9, 0.012, 0.1, armor), 0.87, slotV - 0.043, 0.055); at(k.box(0.9, 0.012, 0.1, armor), 0.87, slotV + 0.043, 0.055);
  if (!itx) { const extra = matx ? [slotV + 0.8] : [slotV + 0.6, slotV + 1.2]; for (const v of extra) if (v + 0.1 < bh) at(k.box(v > slotV + 0.7 ? 0.89 : 0.25, 0.065, 0.09, k.plastic(lk.slot, 0.5)), v > slotV + 0.7 ? 0.865 : 0.545, v, 0.045); }
  // ---- M.2 : emplacements + grands dissipateurs selon le modèle ----
  A.m2 = []; A.m2Covered = [];
  const m2Pos = itx ? [[0.6, 1.55]] : [[1.1, slotV - 0.28], [1.1, slotV + 0.38], ...(matx ? [] : [[1.1, slotV + 0.9]])];
  const plateHit = (u, v) => sp.plates.some(([pu, pv, pw, ph]) => u > pu && u < pu + pw && v > pv && v < pv + ph);
  m2Pos.slice(0, item.m2).forEach(([u, v]) => { A.m2.push([u, v]); A.m2Covered.push(plateHit(u, v)); at(k.box(0.06, 0.1, 0.05, k.plastic(0x0e0e0f)), u - 0.42, v, 0.025); });
  sp.plates.forEach(([pu, pv, pw, ph], i) => {
    const m = at(k.rbox(pw, ph, 0.05, 0.012, hsM), pu + pw / 2, pv + ph / 2, 0.06);
    if (pw * ph > 0.4) { for (let j = 0; j < 4; j++) at(k.box(pw * 0.9, 0.008, 0.004, hs2M), pu + pw / 2, pv + 0.12 + j * (ph - 0.24) / 3, 0.087); at(k.box(pw * 0.6, 0.02, 0.004, k.std(lk.accent, { metalness: 0.4, roughness: 0.35 })), pu + pw * 0.55, pv + ph - 0.08, 0.088); }
    if (i === sp.plates.length - 1 && lk.text) { const t = k.label(lk.text, Math.min(0.9, pw * 0.7), 0.13, { fg: lk.textColor, font: 'bold 64px Arial', w: 512, h: 90 }); at(t, pu + pw * 0.45, pv + ph * 0.5, 0.088); }
  });
  // ---- Chipset ----
  if (sp.chip) { const [cu, cv, cw, ch] = sp.chip; at(k.rbox(cw, ch, 0.09, 0.02, hsM), cu + cw / 2, cv + ch / 2, 0.045); at(k.box(cw * 0.8, ch * 0.08, 0.004, k.std(lk.accent, { metalness: 0.4, roughness: 0.35 })), cu + cw / 2, cv + ch * 0.85, 0.092); }
  // ---- SATA, en-têtes du bas, audio, pile ----
  for (let i = 0; i < Math.min(4, item.sata); i++) at(k.box(0.07, 0.09, 0.08, k.plastic(0x0b0b0c)), bw - 0.045, bh - 0.32 - i * 0.1, 0.04);
  for (let i = 0; i < (itx ? 2 : 5); i++) at(k.box(0.12, 0.05, 0.07, k.plastic(0x0b0b0c)), 0.45 + i * 0.32, bh - 0.06, 0.035);
  if (sp.audio && !itx) { for (let i = 0; i < 4; i++) { const c = k.cyl(0.03, 0.06, k.metal(0xb8963c, 0.35), 14); c.rotation.x = Math.PI / 2; at(c, 0.2 + (i % 2) * 0.08, bh - 0.5 - Math.floor(i / 2) * 0.09, 0.03); } at(k.box(0.12, 0.12, 0.02, k.metal(0x8a8f95, 0.35)), 0.25, bh - 0.3, 0.01); }
  const bat = k.cyl(0.1, 0.03, k.metal(0x80868c, 0.35), 24); bat.rotation.x = Math.PI / 2; at(bat, itx ? 1.35 : 1.95, itx ? 1.45 : bh - 0.38, 0.016);
  // ---- Bloc de ports arrière ----
  const ioPanel = new THREE.MeshStandardMaterial({ map: T.ioPorts(), metalness: 0.6, roughness: 0.45 });
  at(k.box(0.02, 1.58, 0.44, ioPanel), -0.02, 0.86, 0.22);
  populate(k, g, bw, bh, item.id);
  A.bw = bw; A.bh = bh;
  g.userData.anchors = A;
  return g;
}

// Peuplement 3D des zones libres du PCB : composants CMS, petits circuits, condensateurs solides, en-têtes à broches.
// Positions pseudo-aléatoires reproductibles (graine = référence), jamais sur un volume déjà posé (radiateurs, slots, connecteurs).
function populate(k, g, bw, bh, seedStr) {
  let seed = 7; for (const ch of seedStr) seed = (seed * 31 + ch.charCodeAt(0)) % 2147483647;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  g.updateMatrixWorld(true);
  const occ = []; const bb = new THREE.Box3();
  g.children.forEach((o, i) => { if (i === 0) return; bb.setFromObject(o); if (bb.max.x - bb.min.x > bw * 0.9) return; occ.push([bb.min.x - 0.03, -bb.max.y - 0.03, bb.max.x + 0.03, -bb.min.y + 0.03]); });
  const free = (u, v, w, h) => u - w > 0.06 && v - h > 0.06 && u + w < bw - 0.06 && v + h < bh - 0.06 && !occ.some(([a, b, c, d]) => u + w > a && u - w < c && v + h > b && v - h < d);
  const place = (n, w, h, tries = 8) => { const out = []; for (let i = 0; i < n; i++) for (let t = 0; t < tries; t++) { const u = 0.06 + rnd() * (bw - 0.12), v = 0.06 + rnd() * (bh - 0.12), rot = rnd() < 0.5; const ww = rot ? h : w, hh = rot ? w : h; if (free(u, v, ww / 2, hh / 2)) { out.push([u, v, rot]); if (w > 0.04) occ.push([u - ww / 2 - 0.015, v - hh / 2 - 0.015, u + ww / 2 + 0.015, v + hh / 2 + 0.015]); break; } } return out; };
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Z = new THREE.Vector3(0, 0, 1), S1 = new THREE.Vector3(1, 1, 1);
  const inst = (geo, mat, pts, z, scaleFn) => { if (!pts.length) return; const ms = pts.map(([u, v, rot]) => { Q.setFromAxisAngle(Z, rot ? Math.PI / 2 : 0); return new THREE.Matrix4().compose(new THREE.Vector3(u, -v, z), Q, scaleFn ? scaleFn() : S1); }); g.add(k.instanced(geo, mat, ms)); };
  // circuits intégrés (boîtiers QFN/SOIC noirs mats) : d'abord les gros pour qu'ils trouvent leur place
  const icM = k.plastic(0x101112, 0.62);
  inst(new THREE.BoxGeometry(0.11, 0.11, 0.014), icM, place(6, 0.11, 0.11), 0.007);
  inst(new THREE.BoxGeometry(0.06, 0.06, 0.012), icM, place(18, 0.06, 0.06), 0.006);
  inst(new THREE.BoxGeometry(0.05, 0.028, 0.012), icM, place(30, 0.05, 0.028), 0.006);
  // en-têtes à broches (base plastique + rangée de broches dorées)
  const hdr = place(7, 0.13, 0.05); inst(new THREE.BoxGeometry(0.13, 0.05, 0.025), k.plastic(0x0a0a0b, 0.55), hdr, 0.0125);
  const pins = []; for (const [u, v, rot] of hdr) for (let i = 0; i < 5; i++) for (const j of [-1, 1]) pins.push(rot ? [u + j * 0.012, v - 0.05 + i * 0.025, false] : [u - 0.05 + i * 0.025, v + j * 0.012, false]);
  inst(new THREE.BoxGeometry(0.0064, 0.0064, 0.06), k.metal(0xd6b25e, 0.25), pins, 0.04);
  // condensateurs solides (aluminium, capot à croix)
  const capPts = place(22, 0.06, 0.06); const capG = new THREE.CylinderGeometry(0.026, 0.026, 0.075, 16); capG.rotateX(Math.PI / 2);
  inst(capG, k.metal(0x9aa1a8, 0.32), capPts, 0.0375);
  const capTop = new THREE.CylinderGeometry(0.02, 0.02, 0.002, 12); capTop.rotateX(Math.PI / 2); inst(capTop, k.plastic(0x2a2c30, 0.5), capPts, 0.076);
  // CMS : résistances / condensateurs céramiques (couleur beige ou noire), très nombreux
  inst(new THREE.BoxGeometry(0.014, 0.007, 0.0045), k.plastic(0x6e624f, 0.55), place(420, 0.014, 0.007, 3), 0.0025);
  inst(new THREE.BoxGeometry(0.014, 0.007, 0.0045), k.plastic(0x1a1a1b, 0.4), place(360, 0.014, 0.007, 3), 0.0025);
}

// ---- Version « photo » : vue de dessus LDLC plaquée sur le PCB ; radiateurs, slots et connecteurs = volumes en relief
// texturés par projection de la même photo (repères lus sur la photo redressée, unités 100 mm depuis le coin haut-arrière).
// raise : [u0, v0, u1, v1, hauteur]
const MB = {
  PB00659304: { socket: [1.291, 0.903], dimm: [1.842, 1.926, 2.021, 2.106], dimmV: 0.842, slotV: 1.841, slotU: [0.424, 1.313], atx24: [2.413, 0.822], eps: [0.551, 0.057],
    m2: [[0.826, 1.607, 1], [1.08, 2.616, 1], [1.238, 2.188, 0]],
    raise: [[0, 0, 0.403, 1.535, 0.38], [0.445, 0.118, 1.672, 0.353, 0.26], [0.159, 1.535, 1.492, 1.678, 0.06], [1.641, 1.912, 2.318, 2.473, 0.08], [0.159, 2.596, 2.297, 2.8, 0.05], [0.424, 2.392, 1.313, 2.473, 0.05]] },
  PB00662186: { socket: [1.302, 0.895], dimm: [1.892, 1.978, 2.07, 2.163], dimmV: 0.888, slotV: 1.819, slotU: [0.424, 1.313], atx24: [2.383, 1.053], eps: [0.562, 0.05], // MAG X870E TOMAHAWK WIFI (photo carte seule, vue de dessus)
    m2: [[1.2, 1.79, 1], [1.2, 2.45, 1], [1.4, 2.98, 1], [1.9, 2.35, 1]],
    raise: [[0, 0, 0.46, 1.56, 0.4], [0.46, 0.15, 0.85, 1.5, 0.3], [0.6, 0, 1.66, 0.37, 0.3], [0.23, 1.59, 1.56, 1.77, 0.07], [0.63, 1.95, 1.6, 2.13, 0.05], [0.49, 2.52, 1.6, 2.7, 0.05], [1.59, 1.77, 2.23, 2.91, 0.08]] },
  PB00663113: { socket: [1.294, 0.816], dimm: [1.831, 1.916, 2.011, 2.084], dimmV: 0.785, slotV: 1.64, slotU: [0.408, 1.304], atx24: [2.359, 0.886], eps: [0.545, 0.062],
    m2: [[1.02, 1.851, 1], [1.462, 2.102, 0]],
    raise: [[0, 0.062, 0.725, 1.549, 0.36], [0.609, 1.74, 1.431, 1.971, 0.05], [1.589, 1.7, 2.253, 2.293, 0.07]] },
  PB00659302: { socket: [0.91, 0.723], dimm: [1.45, 1.542], dimmV: 0.807, slotV: 1.621, slotU: [0.482, 1.328], atx24: [1.644, 0.279], eps: [0.228, 0.047],
    m2: [[0.757, 1.452, 1], [0.584, 1.177, 1]],
    raise: [[0, 0, 0.33, 1.441, 0.38], [0.33, 0.015, 0.554, 1.093, 0.25], [0.533, 0.068, 1.277, 0.247, 0.2], [0.136, 1.346, 1.379, 1.568, 0.1]] },
  PB00751789: { socket: [1.366, 0.845], dimm: [1.888, 1.972, 2.076, 2.16], dimmV: 0.814, slotV: 1.83, slotU: [0.426, 1.345], atx24: [2.389, 0.845], eps: [1.899, 0.055],
    m2: [[0.959, 1.594, 1], [1.168, 2.641, 1], [0.959, 2.2, 0], [1.585, 2.641, 1]],
    raise: [[0, 0, 0.833, 1.564, 0.38], [0.604, 0, 1.638, 0.332, 0.3], [0.343, 1.471, 1.606, 1.728, 0.06], [1.638, 1.738, 2.306, 2.508, 0.07], [0.134, 2.539, 2.306, 2.754, 0.05]] },
  PB00660752: { socket: [1.307, 0.802], dimm: [1.833, 1.926, 2.019, 2.112], dimmV: 0.812, slotV: 1.632, slotU: [0.431, 1.318], atx24: [2.39, 0.761], eps: [0.596, 0.063],
    m2: [[0.75, 1.44, 1], [0.957, 1.996, 0]],
    raise: [[0, 0, 0.771, 1.571, 0.36], [0.688, 0, 1.658, 0.306, 0.28], [0.224, 1.328, 1.287, 1.551, 0.06], [1.771, 1.733, 2.184, 2.098, 0.07]] },
  PB00537254: { socket: [1.29, 0.82], dimm: [1.831, 1.935, 2.018, 2.112], dimmV: 0.8, slotV: 1.612, slotU: [0.427, 1.321], atx24: [2.361, 0.78], eps: [0.5, 0.079],
    m2: [[0.978, 1.411, 1], [1.373, 1.852, 0]],
    raise: [[0, 0.079, 0.177, 1.562, 0.42], [0.531, 1.301, 1.425, 1.531, 0.07], [1.779, 1.702, 2.06, 1.982, 0.06]] },
};
function buildMoboPhoto(k, item, bw, bh) {
  const e = PH.photo(item.id, 'board'), S = MB[item.id];
  const g = new THREE.Group(); const at = (m, u, v, z) => { m.position.set(u, -v, z); g.add(m); return m; };
  const mat = PH.photoMat(e, { bump: 0.9, metal: 0.25, glow: 0.1, env: 0.6 });
  // projection planaire : uv = (u / bw, 1 - v / bh) quel que soit le côté → les flancs reprennent la couleur du bord
  const proj = (geo) => { const p = geo.attributes.position, uv = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { uv[i * 2] = Math.min(0.994, Math.max(0.006, p.getX(i) / bw)); uv[i * 2 + 1] = Math.min(0.994, Math.max(0.006, 1 + p.getY(i) / bh)); } geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return geo; };
  // flancs : on échantillonne l'intérieur du rectangle (évite le blanc du fond photo sur les tranches)
  const boxAt = (u0, v0, u1, v1, z0, z1) => { const geo = new THREE.BoxGeometry(u1 - u0, v1 - v0, z1 - z0).toNonIndexed(); geo.translate((u0 + u1) / 2, -(v0 + v1) / 2, (z0 + z1) / 2); proj(geo);
    const n = geo.attributes.normal, uv = geo.attributes.uv, iu = Math.min(0.08, (u1 - u0) * 0.2), iv = Math.min(0.08, (v1 - v0) * 0.2);
    for (let i = 0; i < n.count; i++) if (n.getZ(i) < 0.5) { uv.setX(i, Math.min((u1 - iu) / bw, Math.max((u0 + iu) / bw, uv.getX(i)))); uv.setY(i, Math.min(1 - (v0 + iv) / bh, Math.max(1 - (v1 - iv) / bh, uv.getY(i)))); }
    return geo; };
  const geos = [boxAt(0, 0, bw, bh, -0.016, 0)];
  // radiateurs / capots : contour réel détouré dans la photo (tools/trace-raise.py), extrudé avec chanfrein ; tranche = couleur échantillonnée
  const uvTop = { generateTopUV(g0, v, a, b, c) { return [a, b, c].map(i => new THREE.Vector2(v[i * 3] / bw, 1 + v[i * 3 + 1] / bh)); }, generateSideWallUV() { return [0, 0, 0, 0].map(() => new THREE.Vector2(0, 0)); } };
  S.raise.forEach(([u0, v0, u1, v1, h], i) => {
    const R = (e.raise || [])[i] || {}; const sh = new THREE.Shape(); const c = Math.min(0.03, (u1 - u0) * 0.15, (v1 - v0) * 0.15);
    const pts = R.poly && R.poly.length > 2 ? R.poly : [[u0 + c, v0], [u1 - c, v0], [u1, v0 + c], [u1, v1 - c], [u1 - c, v1], [u0 + c, v1], [u0, v1 - c], [u0, v0 + c]];
    pts.forEach(([u, v], j) => j ? sh.lineTo(u, -v) : sh.moveTo(u, -v));
    const bev = Math.min(0.012, h * 0.25);
    const geo = new THREE.ExtrudeGeometry(sh, { depth: Math.max(0.005, h - bev), bevelEnabled: true, bevelThickness: bev, bevelSize: bev * 0.8, bevelOffset: -bev * 0.8, bevelSegments: 2, UVGenerator: uvTop });
    const side = new THREE.MeshStandardMaterial({ color: new THREE.Color(R.side || e.edge || '#222'), roughness: 0.45, metalness: 0.55 });
    const m = new THREE.Mesh(geo, [mat, side]); m.castShadow = m.receiveShadow = true; m.userData.keep = true; g.add(m);
  });
  // slots DIMM, PCIe x16 et 24 broches en relief (même photo projetée)
  const dl = 1.4; for (const u of S.dimm) geos.push(boxAt(u - 0.03, S.dimmV - dl / 2, u + 0.03, S.dimmV + dl / 2, 0, 0.07));
  geos.push(boxAt(S.slotU[0], S.slotV - 0.04, S.slotU[1], S.slotV + 0.04, 0, 0.11));
  geos.push(boxAt(S.atx24[0] - 0.05, S.atx24[1] - 0.27, S.atx24[0] + 0.05, S.atx24[1] + 0.27, 0, 0.13));
  const merged = k.merged(geos, mat); merged.userData.keep = true; g.add(merged);
  // contour du PCB (tranche fibre) et entretoises
  for (const [u, v] of [[0.1, 0.1], [bw - 0.1, 0.1], [0.1, bh - 0.1], [bw - 0.1, bh - 0.1]]) { const s = k.cyl(0.035, 0.004, k.metal(0xb9a46a, 0.3), 16); s.rotation.x = Math.PI / 2; at(s, u, v, 0.002); }
  // bloc de ports arrière (face arrière visible dans le boîtier)
  const ioPanel = new THREE.MeshStandardMaterial({ map: T.ioPorts(), metalness: 0.6, roughness: 0.45 });
  at(k.box(0.02, 1.4, 0.42, ioPanel), -0.012, 0.8, 0.21);
  const A = { socket: S.socket, cpuZ: 0.05, eps: S.eps, dimm: S.dimm.slice(0, item.ramSlots), dimmV: S.dimmV, atx24: S.atx24, slotV: S.slotV, bw, bh, m2: [], m2Covered: [] };
  const def = [[1.1, S.slotV + 0.4], [1.1, S.slotV + 0.9], [1.1, S.slotV + 1.2]];
  for (let i = 0; i < item.m2; i++) { const m = S.m2[i] || [...(def[i] || [1.1 + i * 0.1, S.slotV + 0.3 * i]), 0]; A.m2.push([m[0], m[1]]); A.m2Covered.push(!!m[2]); }
  g.userData.anchors = A; g.userData.photo = true;
  return g;
}

export function buildCPU(k, item) {
  const g = new THREE.Group();
  const amd = item.socket === 'AM5' || /AMD/i.test(item.brand || '');
  const w = amd ? 0.40 : 0.375, h = amd ? 0.40 : 0.45;
  const substrate = k.painted(0x20262c, 0.52, { metalness: 0.16 });
  const edge = k.metal(0x777e84, 0.4);
  const ihs = new THREE.MeshPhysicalMaterial({
    color: amd ? 0xc8cdd2 : 0xbfc5ca, metalness: 0.88, roughness: 0.28,
    map: T.brushed('#ffffff', [1, 1]), clearcoat: 0.18, clearcoatRoughness: 0.42
  });
  // Substrate (organic package) with a fine metallic rim.
  g.add(k.rbox(w, h, 0.026, 0.009, substrate, 0, 0, 0.013));
  g.add(k.rbox(w * 0.965, h * 0.965, 0.003, 0.006, edge, 0, 0, 0.027));
  // Heat spreader: nearly square on AM5, rectangular on Intel LGA packages.
  const plateW = amd ? w * 0.88 : w * 0.86;
  const plateH = amd ? h * 0.88 : h * 0.88;
  const plate = k.rbox(plateW, plateH, 0.014, 0.012, ihs, 0, 0, 0.037);
  g.add(plate);
  // Tiny substrate components visible around the heat spreader (capacitors / SMD packages).
  const smd = k.painted(0x101419, 0.34, { metalness: 0.2 });
  const ceramic = k.painted(0x7b838a, 0.38, { metalness: 0.32 });
  for (let i = 0; i < 6; i++) {
    const x = -w * 0.39 + i * (w * 0.156);
    for (const y of [-h * 0.435, h * 0.435]) {
      g.add(k.rbox(0.025, 0.012, 0.008, 0.0025, smd, x, y, 0.03));
      if (i % 2 === 0) g.add(k.box(0.008, 0.008, 0.002, ceramic, x, y, 0.035));
    }
  }
  // Alignment notches and subtle etched product marking.
  const corner = k.painted(0x343b42, 0.5, { metalness: 0.25 });
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
    g.add(k.box(0.018, 0.018, 0.004, corner, sx * (w * 0.47), sy * (h * 0.47), 0.031));
  }
  const maker = amd ? 'AMD RYZEN' : 'INTEL CORE';
  const model = String(item.model || item.name || '').replace(/(AMD|Intel)/ig, '').trim().slice(0, 22);
  const lb = k.label(maker, plateW * 0.72, 0.055, {
    fg: '#59636b', font: 'bold 38px Arial, sans-serif', w: 768, h: 150,
    sub: model || (amd ? 'SOCKET AM5' : 'LGA PROCESSOR'), subFg: '#747e86'
  });
  lb.position.z = 0.045; g.add(lb);
  // Small alignment triangle used to orient the package in the socket.
  const mark = k.box(0.035, 0.006, 0.002, edge, -w * 0.43, -h * 0.43, 0.031);
  mark.rotation.z = -Math.PI / 4; g.add(mark);
  return g;
}
