// Barrette mémoire : longueur selon y (1,33), hauteur selon +z depuis le slot, épaisseur selon x.
import * as THREE from 'three';
import * as T from './textures.js';
import * as PH from './photo.js';

const BASIS = new THREE.Matrix4().set(0, 0, 1, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1); // (X,Y,Z)->(y=X, z=Y, x=Z)
function profile(k, pts, depth, mat, x0) {
  const s = new THREE.Shape(); pts.forEach(([a, b], i) => i ? s.lineTo(a, b) : s.moveTo(a, b));
  const geo = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 1 });
  geo.applyMatrix4(BASIS); const m = k.sh(new THREE.Mesh(geo, mat)); m.position.x = x0; return m;
}
export function ramHeight(lk, item) { const e = item && PH.photo(item.id, 'side'); if (e) return 1.33 / e.aspect - 0.01; return { trident: 0.42, fury: 0.345, furyrgb: 0.42, flare: 0.33, lpx: 0.34 }[lk.style] || (item.lowProfile ? 0.34 : 0.4); }

export function buildStick(k, item, L0, phase = 0) {
  const lk = Object.assign({ style: item.rgb ? 'trident' : 'flare', color: 0x1b1c1f, color2: 0x8f969e, text: '' }, L0);
  if (PH.photo(item.id, 'side')) return buildStickPhoto(k, item, lk, phase);
  const g = new THREE.Group(); const l = 1.33, hl = l / 2, h = ramHeight(lk, item), t = 0.065;
  // PCB + puces visibles sous le dissipateur
  g.add(k.box(0.012, l, 0.3, k.plastic(0x0d2b1c), 0, 0, 0.12));
  const c1 = k.painted(lk.color, 0.4, { metalness: 0.65 }), c2 = k.painted(lk.color2, 0.3, { metalness: 0.85 });
  const half = (pts, mat) => { g.add(profile(k, pts, t / 2 - 0.004, mat, 0.004)); g.add(profile(k, pts, t / 2 - 0.004, mat, -t / 2)); };
  if (lk.style === 'trident') {
    half([[-hl, 0.03], [hl, 0.03], [hl, h * 0.55], [-hl, h * 0.55]], c1);
    half([[-hl, h * 0.55], [hl, h * 0.55], [hl, h - 0.08], [0.15, h - 0.08], [0.05, h - 0.05], [-hl, h - 0.05]], c2);
    const bar = k.box(t * 0.8, l - 0.04, 0.05, k.rgbMat(phase, { baseIntensity: 3.4 }), 0, 0, h - 0.025); g.add(bar);
    const bar2 = k.box(t * 0.9, 0.5, 0.03, c1, 0, hl - 0.25, h - 0.06); g.add(bar2);
  } else if (lk.style === 'fury' || lk.style === 'furyrgb') {
    const top = lk.style === 'furyrgb' ? h - 0.07 : h;
    const pts = [[-hl, 0.03], [hl, 0.03], [hl, top - 0.05]]; for (let i = 0; i < 5; i++) { const y0 = hl - 0.08 - i * 0.12; pts.push([y0, top], [y0 - 0.06, top - 0.04]); } pts.push([-hl, top - 0.04]);
    half(pts, c1);
    if (lk.style === 'furyrgb') g.add(k.box(t * 0.85, l - 0.03, 0.07, k.rgbMat(phase, { baseIntensity: 3.2, color: 0xf4f4f4 }), 0, 0, h - 0.035));
  } else if (lk.style === 'lpx') {
    const pts = [[-hl, 0.03], [hl, 0.03], [hl, h - 0.06], [hl - 0.12, h - 0.06], [hl - 0.2, h], [hl - 0.3, h - 0.04], [0.1, h - 0.04], [0.0, h - 0.01], [-0.12, h - 0.06], [-hl, h - 0.06]];
    half(pts, c1);
  } else { // flare : plat, chanfreins
    half([[-hl, 0.03], [hl, 0.03], [hl, h - 0.03], [hl - 0.03, h], [-hl + 0.03, h], [-hl, h - 0.03]], c1);
  }
  // une étiquette par face, posée dans la longueur de la barrette (comme sur le produit)
  const lab = { trident: ['TRIDENT Z5', '#d9dde2', 0.62, h * 0.33], fury: ['FURY', '#e6e8ea', 0.42, h * 0.45], furyrgb: ['FURY', '#2a2c30', 0.42, h * 0.38], flare: ['FLARE X5', '#c9ced4', 0.55, h * 0.5], lpx: ['VENGEANCE', '#2a2c30', 0.6, h * 0.45] }[lk.style] || [lk.text, '#ccc', 0.6, h * 0.45];
  for (const sgn of [1, -1]) {
    const lb = k.label(lab[0], lab[2], lab[2] * 0.16, { fg: lab[1], font: 'bold 66px Arial, sans-serif', w: 512, h: 82 });
    lb.matrixAutoUpdate = true; const xa = new THREE.Vector3(0, sgn, 0), ya = new THREE.Vector3(0, 0, 1), za = new THREE.Vector3(sgn, 0, 0);
    lb.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(xa, ya, za));
    lb.position.set(sgn * (t / 2 + 0.006), sgn * 0.12, lab[3]); g.add(lb);
  }
  return g;
}

// ---- Version « photo » : silhouette réelle de la barrette (photo LDLC) extrudée, photo sur les deux faces ----
function buildStickPhoto(k, item, lk, phase) {
  const e = PH.photo(item.id, 'side'); const g = new THREE.Group();
  const l = 1.33, h = l / e.aspect, t = item.lowProfile ? 0.062 : 0.07, z0 = -0.012;
  const mat = PH.photoMat(e, { bump: 0.7, metal: 0.35, glow: 0.14, env: 0.7, rough: 0.4 });
  for (const sgn of [1, -1]) {
    const m = PH.slab(e, l, h, t / 2, { cap: mat, bevel: 0.004, sideMat: k.painted(lk.color, 0.4, { metalness: 0.6 }) });
    m.geometry.applyMatrix4(BASIS); // (X,Y,Z) -> (y, z, x)
    m.position.set(0, -l / 2, z0);
    const w = new THREE.Group(); w.add(m); if (sgn < 0) w.rotation.z = Math.PI; g.add(w);
    // LED de la photo (masque _g) : calque additif piloté par les réglages RGB, sur chaque face
    const gm = item.rgb && PH.glowOverlay(e, true);
    if (gm) { k.rgbMats.push(gm); gm.userData.base = 1.2; const pg = new THREE.PlaneGeometry(l, h); pg.translate(l / 2, h / 2, t / 2 + 0.0015); pg.applyMatrix4(BASIS);
      const o = new THREE.Mesh(pg, gm); o.position.set(0, -l / 2, z0); w.add(o); }
  }
  // barre lumineuse A-RGB pilotable sur le dessus (Trident Z5 RGB / FURY Beast RGB), fine et lumineuse
  // limitée à la zone réellement éclairée sur la photo (glowSpan) ; même dégradé que la face (u le long de la barrette)
  if (item.rgb) { const [u0, u1] = e.glowSpan || [0.05, 0.95]; const pg = new THREE.PlaneGeometry((u1 - u0) * l, t * 0.45); pg.rotateZ(Math.PI / 2);
    const uv = pg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, u0 + uv.getX(i) * (u1 - u0));
    const bar = new THREE.Mesh(pg, k.argbMat(phase, { baseIntensity: 1.3 })); bar.position.set(0, -l / 2 + (u0 + u1) / 2 * l, z0 + h + 0.001); g.add(bar); }
  g.userData.photo = true;
  return g;
}
