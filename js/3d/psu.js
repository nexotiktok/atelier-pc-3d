// Alimentation : repère centré ; x = longueur (+x = face modulaire, vers l'avant du boîtier), y = hauteur (ventilateur en -y), z = largeur.
import * as THREE from 'three';
import * as T from './textures.js';
import { MM } from './kit.js';
import * as PH from './photo.js';

export function psuSize(item) { const sfx = item.form === 'SFX'; return { l: (item.length || (sfx ? 100 : 140)) * MM, h: (sfx ? 63.5 : 86) * MM, w: (sfx ? 125 : 150) * MM }; }
export function buildPSU(k, item, L0) {
  const lk = Object.assign({ color: 0x151517, text: '', modular: !!item.modular }, L0);
  const { l, h, w } = psuSize(item); const g = new THREE.Group();
  const body = k.painted(lk.color, 0.55, { metalness: 0.45 });
  g.add(k.rbox(l, h, w, 0.012, body));
  // grille nid d'abeille côté ventilateur
  const gr = new THREE.MeshStandardMaterial({ map: T.honeycomb('#1a1b1e', [8, 8]), metalness: 0.6, roughness: 0.5 });
  const fanD = Math.min(l, w) * 0.86;
  const grill = new THREE.Mesh(new THREE.CircleGeometry(fanD / 2, 48), gr); grill.rotation.x = Math.PI / 2; grill.position.y = -h / 2 - 0.002; g.add(grill);
  const f = k.fan({ size: fanD, thick: 0.08, style: 'black' }); f.rotation.x = Math.PI / 2; f.position.y = -h / 2 + 0.06; g.add(f);
  // étiquette latérale (côté vitre)
  const lb = k.label(lk.text, l * 0.75, h * 0.38, { fg: '#d7dbe0', font: 'bold 72px Arial, sans-serif', w: 512, h: 128, sub: item.watts + ' W · 80 PLUS ' + (item.cert || '').replace(/80 ?PLUS ?/i, ''), subFg: '#9aa1a9' });
  lb.position.set(0, 0, w / 2 + 0.003);
  const ps = PH.photo(item.id, 'side');
  if (ps) { const q = PH.quad(ps, l, h, { bump: 0.6, glow: 0.08, metal: 0.4 }); q.position.set(0, 0, w / 2 + 0.003); g.add(q); } else g.add(lb);
  // face arrière : prise IEC + interrupteur + aérations
  const back = new THREE.MeshStandardMaterial({ map: T.honeycomb('#1a1b1e', [3, 3]), metalness: 0.6, roughness: 0.5 });
  const bk = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.55, h * 0.8), back); bk.rotation.y = -Math.PI / 2; bk.position.set(-l / 2 - 0.002, 0, -w * 0.18); g.add(bk);
  g.add(k.box(0.02, 0.24, 0.3, k.plastic(0x0b0b0c), -l / 2 - 0.005, 0, w * 0.27));
  // face avant : panneau modulaire ou faisceau de câbles fixe
  if (lk.modular) {
    const pm = k.plastic(0x0a0a0b, 0.6);
    g.add(k.box(0.012, h * 0.82, w * 0.9, k.painted(0x0e0e10, 0.5), l / 2 + 0.006, 0, 0));
    const ports = [[0.26, 0.12], [0.18, 0.1], [0.18, 0.1], [0.18, 0.1], [0.14, 0.08], [0.14, 0.08]];
    ports.forEach(([pw, ph], i) => g.add(k.box(0.025, ph, pw, pm, l / 2 + 0.015, h * 0.22 - (i % 2) * 0.28, -w / 2 + 0.25 + Math.floor(i / 2) * 0.45)));
  } else {
    const sl = k.plastic(0x0b0b0c, 0.8);
    for (let i = 0; i < 5; i++) g.add(k.tube([[l / 2 - 0.05, 0.05 - i * 0.04, -0.3 + i * 0.12], [l / 2 + 0.15, 0.05 - i * 0.03, -0.3 + i * 0.12], [l / 2 + 0.3, -0.1, -0.1 + i * 0.07]], 0.035, sl, 16, 6));
  }
  g.userData.size = { l, h, w };
  return g;
}
export function buildSSD25(k, item) { // SSD SATA 2,5" (100 × 69,85 × 7 mm)
  const g = new THREE.Group(); const l = 1.0, w = 0.6985, t = 0.07;
  g.add(k.rbox(l, t, w, 0.01, k.painted(0x1b1c1f, 0.4, { metalness: 0.6 })));
  const lb = new THREE.Mesh(new THREE.PlaneGeometry(l * 0.9, w * 0.8), new THREE.MeshStandardMaterial({ map: T.label('SAMSUNG', { w: 512, h: 360, bg: '#18191b', fg: '#e8e8e8', font: 'bold 62px Arial', sub: 'SSD 870 EVO', subFg: '#9aa0a8' }), roughness: 0.5 }));
  lb.rotation.x = -Math.PI / 2; lb.position.y = t / 2 + 0.002; g.add(lb);
  return g;
}
export function buildM2(k, item, L0) { // SSD M.2 2280 : 80 × 22 mm, + dissipateur optionnel
  const lk = L0 || {}; const g = new THREE.Group();
  g.add(k.box(0.8, 0.22, 0.012, k.plastic(0x0d2b1c), 0, 0, 0.006));
  g.add(k.box(0.12, 0.16, 0.012, k.plastic(0x1b1b1d), -0.25, 0, 0.018)); g.add(k.box(0.12, 0.16, 0.012, k.plastic(0x1b1b1d), 0.05, 0, 0.018));
  const lab = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.2), new THREE.MeshStandardMaterial({ map: T.m2Label(lk.m2), roughness: 0.6 })); lab.position.z = 0.026; g.add(lab);
  if (item.heatsink) { g.add(k.rbox(0.78, 0.23, 0.08, 0.01, k.painted(lk.heatsink || 0x1a1b1d, 0.4, { metalness: 0.7 }), 0, 0, 0.06)); for (let i = 0; i < 8; i++) g.add(k.box(0.7, 0.008, 0.01, k.painted(0x0c0c0d, 0.5), 0, -0.1 + i * 0.028, 0.105)); }
  return g;
}
