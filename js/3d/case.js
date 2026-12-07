// Boîtiers : repère centré, x = avant (+) / arrière (-), y = haut, z = côté vitre (+) / plateau carte mère (-).
import * as THREE from 'three';
import * as T from './textures.js';
import { MM } from './kit.js';
import * as PH from './photo.js';
import { profile } from './case-profiles.js';
import { buildFront } from './casefront.js';

// Géométries creuses réutilisables : chaque alvéole est un vrai anneau hexagonal extrudé.
function hexRingGeometry(axis = 'x', radius = 0.035, wall = 0.005, depth = 0.008) {
  const vertices = [];
  const indices = [];
  const loop = (normal, r, i) => {
    const a = i * Math.PI / 3 + Math.PI / 6;
    const u = Math.cos(a) * r, v = Math.sin(a) * r;
    return axis === 'x' ? [normal, u, v] : [u, normal, v];
  };
  for (const normal of [-depth / 2, depth / 2]) {
    for (const r of [radius, radius - wall]) {
      for (let i = 0; i < 6; i++) vertices.push(...loop(normal, r, i));
    }
  }
  const quad = (a, b, d, e) => {
    indices.push(a, b, d, a, d, e);
  };
  for (let i = 0; i < 6; i++) {
    const j = (i + 1) % 6;
    // outer wall, inner wall, front rim, rear rim
    quad(i, j, 6 + j, 6 + i);
    quad(12 + j, 12 + i, 18 + i, 18 + j);
    quad(6 + i, 6 + j, 18 + j, 18 + i);
    quad(j, i, 12 + i, 12 + j);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

function addHexPanel(parent, axis, center, spanA, spanB, pitch, radius, wall, depth, material) {
  const columns = Math.max(1, Math.floor(spanA / pitch));
  const rows = Math.max(1, Math.floor(spanB / (pitch * 0.866)));
  const geo = hexRingGeometry(axis, radius, wall, depth);
  const mesh = new THREE.InstancedMesh(geo, material, columns * rows);
  const dummy = new THREE.Object3D();
  let n = 0;
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < columns; col++) {
      const a = (col - (columns - 1) / 2) * pitch + (row % 2 ? pitch * 0.5 : 0);
      const b = (row - (rows - 1) / 2) * pitch * 0.866;
      if (axis === 'x') dummy.position.set(center[0], center[1] + a, center[2] + b);
      else dummy.position.set(center[0] + a, center[1], center[2] + b);
      dummy.updateMatrix();
      mesh.setMatrixAt(n++, dummy.matrix);
    }
  }
  mesh.instanceMatrix.needsUpdate = true;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  parent.add(mesh);
  return mesh;
}

// Pyramide fermée à quatre pans. Les triangles sont indépendants pour garder des arêtes nettes.
function makeDK351ScaleGeometry() {
  const base = [
    [0, -0.5, -0.5], [0, 0.5, -0.5],
    [0, 0.5, 0.5], [0, -0.5, 0.5]
  ];
  const tip = [1, 0, 0];
  const faces = [
    [base[0], base[1], tip],
    [base[1], base[2], tip],
    [base[2], base[3], tip],
    [base[3], base[0], tip],
    [base[0], base[2], base[1]],
    [base[0], base[3], base[2]]
  ];
  const positions = [], indices = [];
  for (let f = 0; f < faces.length; f++) {
    const start = positions.length / 3;
    for (const p of faces[f]) positions.push(...p);
    indices.push(start, start + 1, start + 2);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  // Chaque côté reçoit un matériau PBR distinct ; les deux triangles arrière restent noirs.
  for (let f = 0; f < 6; f++) geo.addGroup(f * 3, 3, f === 4 || f === 5 ? 4 : f);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

const perfMat = (kind, rx, ry, color, o = {}) => new THREE.MeshStandardMaterial({ color, alphaMap: T.perforation(kind, [rx, ry]), alphaTest: 0.5, side: THREE.DoubleSide, metalness: 0.55, roughness: 0.5, ...o });

export function buildCase(k, item, L0, opts = {}) {
  const lk = Object.assign({ kind: 'generic', body: /blanc|white/i.test(item.color || '') ? 0xd8dbde : 0x151618, glassTint: 0x2a3036, frontFans: 'case', slots: 7 }, L0); /* couleur de coque = « Couleur du boîtier » de la fiche LDLC */
  const P = lk.kind === 'generic' ? profile(item.id) : null; /* relevé de façade (photo LDLC) des boîtiers sans modèle dédié */
  if (P && P.col != null && !(L0 && L0.body)) lk.body = P.col;
  const dims = (P && P.dims) || item.dims;
  const W = dims.w * MM, H = dims.h * MM, D = dims.d * MM;
  let FR = null;
  const white = lk.kind === 'a3';
  const g = new THREE.Group(); const glass = [];
  const body = k.painted(lk.body, white ? 0.55 : 0.5, { metalness: white ? 0.15 : 0.3 });
  const inner = k.painted(white ? 0xd2d5d8 : 0x16171a, 0.82, { metalness: 0.2, roughnessMap: T.brushed('#ffffff', [6, 6]) });
  const t = 0.025;
  const feetH = lk.kind === 'a3' ? 0.13 : 0, bY = -H / 2 + feetH, bH = H - feetH, cY = feetH / 2; // A3 : coque posée sur deux rails
  const phTop = lk.kind === 'dk351' ? null : PH.photo(item.id, 'top'), phRear = lk.kind === 'dk351' ? null : PH.photo(item.id, 'rear'), phTray = lk.kind === 'dk351' ? null : PH.photo(item.id, 'tray');
  // ---- coque ----
  // dessus : mesh perforé fin + cadre
  const topFrame = k.roundRect(D, W, 0.04); topFrame.holes.push(k.roundRect(D - 0.5, W - 0.35, 0.03, -0.05, 0));
  const tf = k.extrude(topFrame, t, body, 0.006); tf.rotation.x = -Math.PI / 2; tf.position.y = H / 2 - t; g.add(tf);
  if (lk.kind === 'dk351') {
    const filterMetal = k.metal(0x343a42, 0.48);
    addHexPanel(g, 'y', [-0.05, H / 2 - 0.012, 0], D - 0.54, W - 0.39, 0.075, 0.034, 0.004, 0.009, filterMetal);
  } else {
    if (lk.kind === 'dk351') {
    addHexPanel(g, 'y', [-0.05, H / 2 - 0.012, 0], D - 0.54, W - 0.39, 0.075, 0.034, 0.004, 0.009, k.metal(0x343a42, 0.48));
  } else {
    const tm = new THREE.Mesh(new THREE.PlaneGeometry(D - 0.5, W - 0.35), white ? new THREE.MeshStandardMaterial({ map: T.microMesh('#e6e8ea', '#8d9196', [(D - 0.5) * 12, (W - 0.35) * 12]), roughness: 0.6, metalness: 0.1 }) : perfMat('fine', (D - 0.5) * 3, (W - 0.35) * 3, 0x0e0f11)); tm.rotation.x = -Math.PI / 2; tm.position.set(-0.05, H / 2 - 0.012, 0); g.add(tm);
  }
  }
  // fond
  g.add(k.box(D, t, W, body, 0, bY + t / 2, 0));
  // arrière : plaque avec découpe E/S, grille ventilateur, caches PCI
  const trayZ = lk.kind === 'o11xl' ? -W / 2 + 0.95 : -W / 2 + 0.02;
  const ox = -D / 2 + 0.05; // bord arrière de la carte mère (repère GPU/carte mère)
  const oy = H / 2 - (lk.kind === 'a3' ? 0.22 : lk.kind === 'o11xl' ? 0.55 : 0.28);
  const rearFanY = oy - 0.7; const rearZ = Math.min(trayZ + 1.22, W / 2 - 0.66); const topZ = Math.min(trayZ + 1.25, W / 2 - 0.66);
  const back = k.roundRect(H, W, 0.02);
  back.holes.push(k.roundRect(0.46, 1.62, 0.01, H / 2 - (H / 2 - oy) - 0.86, trayZ + 0.3));
  if (lk.kind === 'dk351') {
    const fanCut = new THREE.Path(); fanCut.absarc(rearFanY, rearZ, 0.61, 0, Math.PI * 2, true); back.holes.push(fanCut);
    back.holes.push(k.roundRect(0.18, 0.12, 0.008, -H / 2 + 0.11, 0.0));
  }
  const bk = k.extrude(back, t, body, 0.004);
  if (lk.kind === 'dk351') {
    const orient = new THREE.Matrix4().makeBasis(new THREE.Vector3(0,1,0), new THREE.Vector3(0,0,1), new THREE.Vector3(1,0,0));
    bk.geometry.applyMatrix4(orient); bk.position.set(-D / 2 + 0.012, 0, 0); bk.castShadow = true; bk.receiveShadow = true; g.add(bk);
  } else {
    bk.rotation.y = Math.PI / 2; bk.rotation.z = Math.PI / 2; bk.position.x = -D / 2 + t;
    g.add(k.box(t, bH, W, body, -D / 2 + t / 2, cY, 0));
  }
  if (phRear) { const rh = W / phRear.aspect; const rp = PH.quad(phRear, W, rh, { bump: 0.7, glow: white ? 0.05 : 0.1, metal: 0.2, env: 0.5 }); rp.rotation.y = -Math.PI / 2; rp.position.set(-D / 2 - 0.004, H / 2 - rh / 2, 0); rp.userData.keep = true; g.add(rp); }
  if (phTray) { const sp = PH.quad(phTray, D, bH, { bump: 0.15, glow: white ? 0.05 : 1.0, metal: 0.2, env: 0.55 }); sp.rotation.y = Math.PI; sp.position.set(0, cY, -W / 2 - 0.004); sp.userData.keep = true; g.add(sp); } // flanc plein côté plateau (photo 3/4 redressée)
  if (phTop) { const tp = PH.quad(phTop, D, W, { bump: 0.8, glow: white ? 0.05 : 0.1, metal: 0.15, env: 0.5 }); tp.rotation.x = -Math.PI / 2; tp.position.set(0, H / 2 + 0.003, 0); tp.userData.keep = true; g.add(tp); }
  if (lk.kind === 'dk351') {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.59, 0.012, 8, 72), k.metal(0x424a53, 0.42));
    ring.rotation.y = Math.PI / 2; ring.position.set(-D / 2 - 0.014, rearFanY, rearZ); g.add(ring);
    for (let a = 0; a < 8; a++) {
      const angle = a * Math.PI / 4;
      const strut = k.box(0.012, 0.018, 0.59, k.painted(0x252b32, 0.65, { metalness: 0.35 }));
      strut.position.set(-D / 2 - 0.012, rearFanY + Math.sin(angle) * 0.29, rearZ + Math.cos(angle) * 0.29);
      strut.rotation.x = angle; g.add(strut);
    }
  } else {
    const rg = new THREE.Mesh(new THREE.CircleGeometry(0.56, 48), perfMat('hex', 6, 6, 0x0b0c0d));
    rg.rotation.y = -Math.PI / 2; rg.position.set(-D / 2 - 0.002, rearFanY, rearZ); if (!phRear) g.add(rg);
  }
  // caches PCI (grilles ajourées), espacement 20,32 mm
  const slotTop = oy - (lk.kind === 'a3' ? 1.42 : 1.5) + 0.12;
  if (!phRear) for (let i = 0; i < lk.slots; i++) { const sc = k.box(0.012, 0.17, 0.2, k.painted(white ? 0xe9ebee : 0x18191b, 0.5, { metalness: 0.6 }), -D / 2 - 0.008, slotTop - i * 0.2032, trayZ + 0.32); g.add(sc); for (let j = 0; j < 3; j++) g.add(k.box(0.014, 0.03, 0.13, k.plastic(0x050506), -D / 2 - 0.012, slotTop - i * 0.2032 + 0.05 - j * 0.05, trayZ + 0.32)); }
  // plateau carte mère (côté opposé à la vitre) + passe-câbles caoutchouc
  g.add(k.box(D - 0.04, bH - 0.04, t, inner, 0, cY, trayZ - t / 2));
  if (lk.kind !== 'o11xl') g.add(k.box(D, bH, t, body, 0, cY, -W / 2 + t / 2));
  else { g.add(k.box(D, H, t, body, 0, 0, -W / 2 + t / 2)); // O11 : chambre arrière (alim, câbles) derrière un plateau découpé
    const gm = k.plastic(0x060607, 0.85);
    for (let i = 0; i < 5; i++) g.add(k.rbox(0.14, 0.55, 0.03, 0.05, gm, D / 2 - 0.55, H / 2 - 0.7 - i * 0.72, trayZ + 0.012));
    g.add(k.rbox(0.9, 0.12, 0.03, 0.05, gm, -0.2, -H / 2 + 0.55, trayZ + 0.012));
    g.add(k.box(0.3, H - 0.2, 0.05, k.painted(lk.body, 0.5, { metalness: 0.3 }), D / 2 - 0.2, 0, trayZ + 0.02));
    const pc = new THREE.Mesh(new THREE.PlaneGeometry(0.22, H - 0.9), perfMat('round', 0.22 * 14, (H - 0.9) * 14, 0x5a5d63, { side: THREE.FrontSide })); pc.position.set(D / 2 - 0.2, 0.15, trayZ + 0.047); g.add(pc); // colonne perforée verticale (photo)
    const pc2 = new THREE.Mesh(new THREE.PlaneGeometry(0.62, H - 1.3), perfMat('round', 0.62 * 12, (H - 1.3) * 12, 0x44474c, { side: THREE.FrontSide })); pc2.position.set(D / 2 - 0.85, 0.3, trayZ + 0.005); g.add(pc2); // zone ajourée du plateau (passage d'air chambre arrière)
    /* à travers les perforations, la photo montre du clair (chambre arrière éclairée / fond studio) : fond gris clair derrière les grilles */
    const bk = new THREE.MeshStandardMaterial({ color: 0x9a9da2, emissive: 0x55585d, emissiveIntensity: 0.6, roughness: 0.9 });
    const b1 = new THREE.Mesh(new THREE.PlaneGeometry(0.2, H - 0.92), bk); b1.position.set(D / 2 - 0.2, 0.15, trayZ + 0.046); g.add(b1);
    const b2 = new THREE.Mesh(new THREE.PlaneGeometry(0.6, H - 1.32), bk); b2.position.set(D / 2 - 0.85, 0.3, trayZ + 0.003); g.add(b2);
  }
  for (const gy of [0.6, 1.6, 2.4]) if (oy - gy > -H / 2 + 1.1) g.add(k.rbox(0.12, 0.5, 0.03, 0.04, k.plastic(0x0a0a0a, 0.8), ox + 2.62, oy - gy - 0.1, trayZ + 0.01));
  // ---- profondeur intérieure : entretoises, grille du ventilateur arrière et caches PCI vus de l'intérieur, peinture texturée ----
  { const brass = lk.kind === 'o11xl' ? k.metal(0x1a1b1d, 0.45) : k.metal(0xb79a5c, 0.35); /* O11 : entretoises noires (photo) */ const holes = [[0.16, 0.1], [1.4, 0.1], [2.4, 0.1], [0.16, 1.55], [1.4, 1.55], [2.4, 1.55], [0.16, 2.3], [2.4, 2.3], [1.4, 2.95], [0.16, 2.95], [2.4, 2.95]];
    for (const [u, v] of holes) { if (oy - v < -H / 2 + 0.5) continue; const st = k.cyl(0.03, 0.06, brass, 6); st.rotation.x = Math.PI / 2; st.position.set(ox + u, oy - v, trayZ + 0.03); g.add(st); }
    const rgi = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 1.15), perfMat('hex', 7, 7, white ? 0xcfd2d6 : 0x1b1c1f, { side: THREE.FrontSide })); rgi.rotation.y = Math.PI / 2; rgi.position.set(-D / 2 + t + 0.003, rearFanY, rearZ);
    const phIn = lk.kind === 'dk351' ? null : PH.photo(item.id, 'inner');
    if (phIn) { // O11 : paroi arrière vue de l'intérieur (photo LDLC de face à travers la vitre : grilles hex, caches PCI, découpe E/S)
      const z0 = -W / 2 + 0.7, iw = W / 2 - 0.03 - z0, ih = iw / phIn.aspect; const ip = PH.quad(phIn, iw, Math.min(ih, H - 0.2), { bump: 0.5, glow: 0.45, metal: 0.2, env: 0.5 }); ip.rotation.y = Math.PI / 2; ip.position.set(-D / 2 + t + 0.004, 0.05, (z0 + W / 2 - 0.03) / 2); ip.userData.keep = true; g.add(ip);
    } else if (lk.kind === 'dk351') {
      addHexPanel(g, 'x', [-D / 2 + t + 0.012, rearFanY, rearZ], 1.06, 1.06, 0.078, 0.034, 0.0045, 0.008, k.metal(0x303740, 0.46));
    } else g.add(rgi);
    const slotTopI = oy - (lk.kind === 'a3' ? 1.42 : 1.5) + 0.12;
    if (!PH.photo(item.id, 'inner')) for (let i = 0; i < lk.slots; i++) { const y = slotTopI - i * 0.2032; if (y < -H / 2 + 0.2) break; const sc = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.15), perfMat('slot', 1, 3, white ? 0xe3e5e8 : 0x2a2c30, { side: THREE.FrontSide })); sc.rotation.y = Math.PI / 2; sc.position.set(-D / 2 + t + 0.004, y, trayZ + 0.32); g.add(sc); }
  }
  // ---- cache-alimentation ----
  let shroudTop = -H / 2 + 0.03;
  if (lk.kind !== 'a3') {
    const shH = lk.kind === 'o11xl' ? 0.34 : lk.kind === 'dk351' ? 0.92 : 0.98; shroudTop = -H / 2 + shH;
    const shL = lk.kind === 'o11xl' ? D - 0.1 : D - (lk.kind === 'frame4000d' || lk.kind === 'h5flow' ? 0.55 : 0.25);
    const sx = -D / 2 + shL / 2 + 0.02;
    const sm = k.painted(lk.body === 0x1a1b1d ? 0x101113 : lk.body, 0.7, { metalness: 0.2 });
    g.add(k.box(shL, t, W - (trayZ + W / 2) - 0.03, sm, sx, shroudTop - t / 2, (trayZ + W / 2) / 2 - 0.01));
    g.add(k.box(shL, shH - t, t, sm, sx, -H / 2 + shH / 2, W / 2 - 0.05));
    if (lk.kind === 'frame4000d' || lk.kind === 'h5flow' || lk.kind === 'north') { // flanc du cache-alim ajouré (comme sur les photos)
      const pv = new THREE.Mesh(new THREE.PlaneGeometry(shL * 0.55, (shH - t) * 0.62), perfMat(lk.kind === 'frame4000d' ? 'hex' : 'round', shL * 0.55 * 5, (shH - t) * 0.62 * 5, 0x2a2c30, { side: THREE.FrontSide }));
      pv.position.set(sx + shL * 0.18, -H / 2 + shH / 2, W / 2 - 0.05 + t / 2 + 0.002); g.add(pv); }
    // perforations de ventilation sur le dessus du cache (côté avant)
    const sv = new THREE.Mesh(new THREE.PlaneGeometry(0.9, W * 0.5), perfMat('slot', 6, 2, 0x050506, { color: 0x050506 })); sv.rotation.x = -Math.PI / 2; sv.position.set(sx + shL / 2 - 0.6, shroudTop + 0.002, 0); if (lk.kind !== 'o11xl') g.add(sv);
    if (lk.kind === 'o11xl') { // O11 EVO XL : 3 baies 120 mm au plancher (grilles + cadres), cf. photo LDLC 3/4 arrière
      const zc = (trayZ + W / 2) / 2, fs = Math.min(1.2, W / 2 - trayZ - 0.1);
      for (let i = 0; i < 3; i++) { const x = D / 2 - 0.85 - i * 1.32;
        const fr = k.roundRect(fs, fs, 0.05); fr.holes.push(k.roundRect(fs - 0.1, fs - 0.1, 0.04));
        const fm = k.extrude(fr, 0.02, k.painted(0x1c1d20, 0.5, { metalness: 0.4 }), 0.004); fm.rotation.x = -Math.PI / 2; fm.position.set(x, shroudTop + 0.001, zc); g.add(fm);
        const pm = new THREE.Mesh(new THREE.PlaneGeometry(fs - 0.1, fs - 0.1), perfMat('hex', (fs - 0.1) * 9, (fs - 0.1) * 9, 0x2a2c30, { side: THREE.FrontSide })); pm.rotation.x = -Math.PI / 2; pm.position.set(x, shroudTop + 0.004, zc); g.add(pm);
        const pb = new THREE.Mesh(new THREE.PlaneGeometry(fs - 0.1, fs - 0.1), new THREE.MeshStandardMaterial({ color: 0x6a6d72, emissive: 0x2c2e32, roughness: 0.9 })); pb.rotation.x = -Math.PI / 2; pb.position.set(x, shroudTop + 0.0015, zc); g.add(pb); }
    }
    const brand = { dk351: 'darkFlash', h5flow: 'NZXT', frame4000d: 'CORSAIR', o11xl: 'LIAN LI', north: 'Fractal' }[lk.kind] || '';
    const bl = k.label(brand, 1.0, 0.24, { fg: '#8e959d', font: 'bold 70px Arial, sans-serif' }); bl.position.set(sx - shL / 2 + 0.8, -H / 2 + shH / 2, W / 2 - 0.035); g.add(bl);
  }
  // ---- façade ----
  const fx = D / 2;
  const fanStyle = lk.frontFans === 'rs120' ? 'rs120' : lk.frontFans === 'case-argb' ? 'black' : 'case'; /* DK351 : ventilateurs A-RGB génériques (plus la photo d'un autre produit) */
  const frontFanSlots = []; { let y = H / 2 - 0.28 - 0.6; const minY = (lk.kind === 'h5flow' || lk.kind === 'frame4000d' || lk.kind === 'north' || lk.kind === 'dk351') ? -H / 2 + 0.72 : (P && /mesh|glass|pano|grille|fins/.test(P.f)) ? -H / 2 + 0.72 + (P.chin || 0) * MM : shroudTop + 0.6; while (lk.kind !== 'o11xl' && !(P && P.f === 'rack') && y >= minY && frontFanSlots.length < 3) { frontFanSlots.push(y); y -= 1.22; } }
  const phF = lk.kind === 'dk351' ? null : PH.photo(item.id, 'front');
  if (lk.kind === 'dk351') {
    // Support structure and open honeycomb: openings stay visible behind the three ARGB fans.
    const intakeFrame = k.painted(0x101317, 0.72, { metalness: 0.32 });
    g.add(k.box(0.026, H - 0.08, 0.018, intakeFrame, fx - 0.055, 0, -W / 2 + 0.009));
    g.add(k.box(0.026, H - 0.08, 0.018, intakeFrame, fx - 0.055, 0, W / 2 - 0.009));
    g.add(k.box(0.026, 0.018, W - 0.035, intakeFrame, fx - 0.055, H / 2 - 0.04, 0));
    g.add(k.box(0.026, 0.018, W - 0.035, intakeFrame, fx - 0.055, -H / 2 + 0.04, 0));
    const intakeMesh = k.metal(0x252b32, 0.52, { roughness: 0.66 });
    addHexPanel(g, 'x', [fx - 0.06, 0, 0], H - 0.12, W - 0.09, 0.078, 0.034, 0.0045, 0.009, intakeMesh);

    // Darkflash "dragon scale": each diamond is a closed four-sided 3D pyramid, about 7 mm deep.
    const scaleMaterials = [
      new THREE.MeshStandardMaterial({ color: 0x242a31, metalness: 0.42, roughness: 0.48, envMapIntensity: 1.0 }),
      new THREE.MeshStandardMaterial({ color: 0x343b44, metalness: 0.46, roughness: 0.44, envMapIntensity: 1.0 }),
      new THREE.MeshStandardMaterial({ color: 0x171c22, metalness: 0.34, roughness: 0.52, envMapIntensity: 0.9 }),
      new THREE.MeshStandardMaterial({ color: 0x2a3038, metalness: 0.42, roughness: 0.47, envMapIntensity: 1.0 }),
      new THREE.MeshStandardMaterial({ color: 0x0b0e12, metalness: 0.12, roughness: 0.82 })
    ];
    const scaleGeo = makeDK351ScaleGeometry();
    const cols = 7, rows = 18, marginZ = 0.075, marginY = 0.10;
    const pitchZ = (W - marginZ * 2) / cols;
    const pitchY = (H - marginY * 2) / rows;
    const tile = Math.min(pitchZ, pitchY) * 0.70;
    const scaleDepth = 0.075;
    const scales = new THREE.InstancedMesh(scaleGeo, scaleMaterials, cols * rows);
    const dummy = new THREE.Object3D();
    let index = 0;
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const stagger = row % 2 ? pitchZ * 0.5 : 0;
        dummy.position.set(
          fx + 0.006,
          -H / 2 + marginY + (row + 0.5) * pitchY,
          -W / 2 + marginZ + (col + 0.5) * pitchZ + stagger
        );
        // Local Y/Z plane rotated 45° about X: diamond facets like the real DK351 front.
        dummy.rotation.set(Math.PI / 4, 0, 0);
        dummy.scale.set(scaleDepth, tile, tile);
        dummy.updateMatrix();
        scales.setMatrixAt(index, dummy.matrix);
        const shade = 0.94 + ((row * 7 + col * 3) % 5) * 0.018;
        scales.setColorAt(index, new THREE.Color(shade, shade, shade));
        index++;
      }
    }
    scales.instanceMatrix.needsUpdate = true;
    if (scales.instanceColor) scales.instanceColor.needsUpdate = true;
    scales.castShadow = true;
    scales.receiveShadow = true;
    scales.frustumCulled = false;
    g.add(scales);

    // Cadre moulé en relief, avec deux joues latérales plus épaisses que le motif.
    const frontFrame = k.painted(0x15191e, 0.42, { metalness: 0.44 });
    g.add(k.rbox(0.105, H, 0.042, 0.012, frontFrame, fx + 0.012, 0, -W / 2 + 0.018));
    g.add(k.rbox(0.105, H, 0.042, 0.012, frontFrame, fx + 0.012, 0, W / 2 - 0.018));
    g.add(k.rbox(0.10, 0.042, W - 0.04, 0.012, frontFrame, fx + 0.012, H / 2 - 0.018, 0));
    g.add(k.rbox(0.10, 0.042, W - 0.04, 0.012, frontFrame, fx + 0.012, -H / 2 + 0.018, 0));

    // Logo en vrai relief (petite plaque et glyphes en volume, sans texture plate).
    const logoPlate = k.rbox(0.008, 0.10, 0.15, 0.012, k.metal(0x272e36, 0.36), fx + 0.042, H / 2 - 0.24, 0);
    g.add(logoPlate);
    const emblem = k.metal(0x69737e, 0.32);
    for (const side of [-1, 1]) {
      const wing = k.rbox(0.008, 0.012, 0.052, 0.004, emblem, fx + 0.048, H / 2 - 0.24, side * 0.022);
      wing.rotation.y = side * 0.28; g.add(wing);
    }
    g.add(k.rbox(0.01, 0.025, 0.018, 0.004, emblem, fx + 0.049, H / 2 - 0.245, 0));
  } else if (phF) { // Les autres boîtiers conservent leur photo de façade lorsqu'elle existe.
    const fh = W / phF.aspect, fy = H / 2 - fh / 2;
    const fp = PH.quad(phF, W, fh, { alpha: true, bump: 0.8, glow: white ? 0.05 : 0.1, metal: 0.2, env: 0.5 }); fp.rotation.y = Math.PI / 2;
    fp.position.set(fx + 0.032, fy, 0); fp.userData.keep = true; g.add(fp);
    if (phF.ribs) { fp.geometry = ribbed(W, fh, phF.ribs, 0.075); fp.frustumCulled = false; }
    g.add(k.box(0.05, bH - 0.04, W - 0.04, k.painted(new THREE.Color(phF.edge).getHex(), 0.55, { metalness: 0.25 }), fx + 0.005, cY, 0));
  } else if (lk.kind === 'a3') { // façade A3 : nervures verticales arrondies (aluminium laqué blanc) + bandeau E/S en bas
    const rib = k.painted(0xeceef0, 0.38, { metalness: 0.25 }); const n = Math.round((W - 0.1) / 0.115), pitch = (W - 0.1) / n;
    const ribH = H - 0.42; const geo = new THREE.CylinderGeometry(pitch * 0.47, pitch * 0.47, ribH, 16, 1, false, 0, Math.PI);
    const mats = []; for (let i = 0; i < n; i++) mats.push(new THREE.Matrix4().makeTranslation(fx - 0.035, -H / 2 + 0.4 + ribH / 2, -W / 2 + 0.05 + pitch * (i + 0.5)));
    const im = k.instanced(geo, rib, mats); g.add(im);
    g.add(k.box(0.04, ribH, W - 0.06, k.painted(0xc9ccd0, 0.6), fx - 0.06, -H / 2 + 0.4 + ribH / 2, 0));
    g.add(k.rbox(0.07, 0.36, W - 0.02, 0.02, k.painted(0xeceef0, 0.4, { metalness: 0.2 }), fx - 0.035, -H / 2 + 0.2, 0));
    g.add(k.rbox(0.06, 0.04, W, 0.015, k.painted(0xeceef0, 0.4), fx - 0.03, H / 2 - 0.02, 0));
  } else if (lk.kind === 'h5flow' || lk.kind === 'frame4000d' || lk.kind === 'north') {
    const pc = white ? 0xd6d9dc : 0x0e0f11;
    const kind = lk.kind === 'h5flow' ? 'round' : lk.kind === 'frame4000d' ? 'hex' : lk.kind === 'a3' ? 'slot' : 'fine';
    const chin = lk.kind === 'frame4000d' ? 0.38 : 0;
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.06, H - 0.06 - chin), perfMat(kind, (W - 0.06) * (kind === 'slot' ? 2 : 4), (H - chin) * (kind === 'slot' ? 1 : 4), pc)); pane.rotation.y = Math.PI / 2; pane.position.set(fx - 0.01, chin / 2, 0); g.add(pane);
    // cadre
    const fr = k.roundRect(W, H, 0.04); fr.holes.push(k.roundRect(W - 0.08, H - 0.08 - chin, 0.03, 0, chin / 2));
    const fm = k.extrude(fr, 0.04, body, 0.008); fm.rotation.y = Math.PI / 2; fm.position.x = fx - 0.04; g.add(fm);
    if (chin) { g.add(k.box(0.05, chin, W - 0.04, body, fx - 0.01, -H / 2 + chin / 2 + 0.02, 0)); const cl = k.label('CORSAIR', 0.8, 0.16, { fg: '#cfd3d8', font: 'bold 64px Arial' }); cl.rotation.y = Math.PI / 2; cl.position.set(fx + 0.018, -H / 2 + chin / 2 + 0.02, 0); g.add(cl); }
    if (lk.kind === 'north') { // lamelles verticales en noyer
      const wm = new THREE.MeshStandardMaterial({ map: T.wood([1, 1]), roughness: 0.62, metalness: 0 });
      const n = 11, sw = (W - 0.24) / n;
      for (let i = 0; i < n; i++) g.add(k.box(0.06, H - 0.2, sw * 0.62, wm, fx + 0.02, 0.0, -W / 2 + 0.12 + sw * (i + 0.5)));
      g.add(k.box(0.05, 0.06, W - 0.1, k.metal(0xb08d57, 0.35), fx + 0.01, H / 2 - 0.08, 0));
    }
    if (lk.kind === 'h5flow') { const nl = k.label('NZXT', 0.5, 0.12, { fg: '#d0d3d6', font: 'bold 70px Arial' }); nl.rotation.y = Math.PI / 2; nl.position.set(fx + 0.002, -H / 2 + 0.2, 0); g.add(nl); }
  } else if (lk.kind === 'o11xl') { // façade vitrée côté chambre principale + capot brossé de la chambre arrière, bande A-RGB verticale à la jonction (photos LDLC)
    const gm = glassMat(lk.glassTint); const zs = -W / 2 + 0.7, baseH = 0.2;
    const fg = k.box(0.012, H - 0.06 - baseH, W / 2 - 0.02 - zs, gm, fx - 0.006, baseH / 2, (W / 2 - 0.02 + zs) / 2); fg.castShadow = false; fg.userData.glassFront = true; g.add(fg);
    const brushedBlack = new THREE.MeshStandardMaterial({ color: 0x141518, metalness: 0.7, roughness: 0.42, roughnessMap: T.brushed('#ffffff', [1, 8]) });
    g.add(k.box(0.03, H - 0.04 - baseH, zs + W / 2, brushedBlack, fx - 0.015, baseH / 2, (zs - W / 2) / 2));
    g.add(k.box(0.03, 0.035, W, body, fx - 0.015, H / 2 - 0.018, 0));
    { const sh = H - 0.4 - baseH; const sg = new THREE.PlaneGeometry(0.026, sh); const uv = sg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i) * 0.85, 0.5); // bande A-RGB : dégradé arc-en-ciel vertical comme sur la photo
      const st = new THREE.Mesh(sg, k.argbMat(0.2, { baseIntensity: 2.4 })); st.rotation.y = Math.PI / 2; st.position.set(fx + 0.004, baseH / 2, zs); g.add(st);
      g.add(k.box(0.03, sh + 0.04, 0.04, k.plastic(0x050506, 0.4), fx - 0.012, baseH / 2, zs)); }
    g.add(k.box(0.06, baseH, W, k.painted(0x0d0e10, 0.6, { metalness: 0.3 }), fx - 0.03, -H / 2 + baseH / 2, 0)); // socle avant (E/S en bas)
    [[0.19, 0.06], [0.05, 0.08], [-0.08, 0.08], [-0.21, 0.08], [-0.34, 0.08], [-0.43, 0.03]].forEach(([z, w]) => g.add(k.box(0.012, 0.035, w, k.plastic(0x050506, 0.4), fx + 0.002, -H / 2 + 0.09, z)));
  } else if (P && (FR = buildFront(k, g, { P, W, H, D, fx, body: lk.body, white, glassMat, tint: lk.glassTint }))) { /* façade générée d'après le relevé photo */ }
  else g.add(k.box(t, H, W, body, fx - t / 2, 0, 0));
  // ventilateurs d'origine
  const fans = [];
  const nFront = opts.noFrontFans || W < 1.35 ? 0 : Math.max(item.fansFront || 0, (P && P.fans) || 0);
  const sideFans = !!(P && P.fanPos === 'side' && D > 3.9); /* boîtiers panoramiques : admission sur le flanc opposé à la vitre */
  for (let i = 0; i < Math.min(nFront, frontFanSlots.length); i++) { const argb = !!(P && P.argb); const f = k.fan({ size: 1.2, thick: 0.25, style: argb ? 'paargb' : fanStyle, frameColor: argb && lk.body > 0xa00000 ? 0xe4e6e8 : undefined, rgb: argb || fanStyle !== 'case' || lk.frontFans === 'case-argb', phase: i * 0.15 });
    if (sideFans) { f.rotation.y = 0; f.position.set(fx - 0.78, frontFanSlots[i], trayZ + 0.16); } else { f.rotation.y = Math.PI / 2; f.position.set(fx - 0.2, frontFanSlots[i], 0.05); } fans.push(f); g.add(f); }
  const usedFront = sideFans ? 0 : Math.min(nFront, frontFanSlots.length);
  if (item.fansRear) { const f = k.fan({ size: 1.2, thick: 0.25, style: fanStyle === 'rs120' ? 'rs120' : (P && P.argb) ? 'paargb' : fanStyle, frameColor: P && P.argb && lk.body > 0xa00000 ? 0xe4e6e8 : undefined, rgb: !!(P && P.argb) || fanStyle !== 'case', phase: 0.6 }); f.rotation.y = -Math.PI / 2; f.position.set(-D / 2 + 0.17, rearFanY, rearZ); g.add(f); }
  // ---- panneau latéral ----
  const sideGlass = P && P.side ? P.side === 'glass' : item.glass, sideSolid = (P && P.side === 'solid') || lk.solidSide;
  if (sideGlass) {
    const gm = glassMat(lk.glassTint);
    const gl = k.box(D - (lk.kind === 'o11xl' ? 0.02 : 0.06), H - 0.06, 0.04, gm, lk.kind === 'o11xl' ? -0.01 : 0, 0, W / 2 - 0.02); gl.castShadow = false; gl.userData.glass = true; g.add(gl); glass.push(gl);
    // bord sérigraphié noir
    if (lk.kind === 'dk351') {
      const seal = k.painted(0x080a0d, 0.8, { metalness: 0.12 });
      const rails = [
        k.box(D - 0.05, 0.014, 0.006, seal, 0, H / 2 - 0.025, W / 2 + 0.004),
        k.box(D - 0.05, 0.014, 0.006, seal, 0, -H / 2 + 0.025, W / 2 + 0.004),
        k.box(0.014, H - 0.05, 0.006, seal, -D / 2 + 0.025, 0, W / 2 + 0.004),
        k.box(0.014, H - 0.05, 0.006, seal, D / 2 - 0.025, 0, W / 2 + 0.004)
      ];
      for (const rail of rails) { rail.userData.glass = true; g.add(rail); glass.push(rail); }
    } else {
      const fr = k.roundRect(D - 0.06, H - 0.06, 0.03); fr.holes.push(k.roundRect(D - 0.06 - 0.16, H - 0.06 - 0.16, 0.02));
      const frit = new THREE.Mesh(new THREE.ShapeGeometry(fr), k.plastic(0x050506, 0.3)); frit.position.z = W / 2 - 0.045; frit.userData.glass = true; g.add(frit); glass.push(frit);
    }
    // vis à tête moletée / clips
    if (lk.kind === 'north' || lk.kind === 'h5flow') for (const sy of [-1, 1]) { const sc = k.cyl(0.04, 0.03, k.metal(0x2a2b2e, 0.3), 16); sc.rotation.x = Math.PI / 2; sc.position.set(-D / 2 + 0.08, sy * (H / 2 - 0.12), W / 2 + 0.01); sc.userData.glass = true; g.add(sc); glass.push(sc); }
  } else { // A3 : panneau maille blanc perforé
    const phS = PH.photo(item.id, 'side');
    if (phS) { // panneau maille réel (photo LDLC) : quasi opaque de loin, comme sur le produit
      const sm = PH.photoMat(phS, { bump: 0.35, glow: 0.05, metal: 0.1, env: 0.5 }); sm.side = THREE.DoubleSide;
      const sp = new THREE.Mesh(new THREE.PlaneGeometry(D, bH), sm); sp.position.set(0, cY, W / 2 + 0.004); sp.userData.glass = true; sp.userData.opaque = true; sp.userData.keep = true; sp.castShadow = true; g.add(sp); glass.push(sp);
      const sp2 = new THREE.Mesh(new THREE.PlaneGeometry(D, bH), sm); sp2.rotation.y = Math.PI; sp2.scale.x = -1; sp2.position.set(0, cY, -W / 2 - 0.004); sp2.userData.keep = true; g.add(sp2);
    } else if (sideSolid) { // fiche LDLC « Fenêtre : Non » + photo : panneau acier plein
      /* une seule tôle affleurante sur tout le flanc (photo LDLC 0) : acier peint grain fin, gris anthracite mat — pas le noir laqué de la coque */
      const powder = new THREE.MeshStandardMaterial({ color: white ? 0xd9dcdf : 0x323438, roughness: 0.82, metalness: 0.2, envMapIntensity: 0.6 });
      const sp = k.rbox(D - 0.04, bH - 0.02, 0.022, 0.012, powder, 0, cY, W / 2 - 0.006); sp.userData.glass = true; sp.userData.opaque = true; sp.userData.keep = true; g.add(sp); glass.push(sp);
    } else {
    const sm = new THREE.MeshStandardMaterial({ map: (/blanc|white/i.test(item.color || '') || white) ? T.microMesh('#eef0f2', '#7d8186', [(D - 0.3) * 14, (H - 0.3) * 14]) : T.microMesh('#1d1e21', '#0b0c0d', [(D - 0.3) * 14, (H - 0.3) * 14]) /* maille de la couleur du boîtier (fiche LDLC) */, transparent: true, opacity: 0.93, roughness: 0.55, metalness: 0.15, side: THREE.DoubleSide, depthWrite: false });
    const sp = new THREE.Mesh(new THREE.PlaneGeometry(D - 0.3, H - 0.3), sm); sp.position.z = W / 2 - 0.012; sp.userData.glass = true; g.add(sp); glass.push(sp); }
    if (!(sideSolid && !phS)) { const fr = k.roundRect(D, bH, 0.08); fr.holes.push(k.roundRect(D - 0.3, bH - 0.3, 0.03));
    const sf = k.extrude(fr, 0.02, body, 0.008); sf.position.set(0, cY, W / 2 - 0.03); sf.userData.glass = true; sf.userData.opaque = true; g.add(sf); glass.push(sf); }
  }
  // Détails propres au darkFlash DK351 : vis moletées du verre trempé et connectique supérieure.
  if (item.id === 'PB00691107') {
    const topPortX = D / 2 - 0.3;
    const steel = k.metal(0x858b92, 0.28);
    const darkSteel = k.metal(0x25292e, 0.34);
    // Quatre fixations traversantes du panneau en verre 4 mm.
    for (const x of [-D / 2 + 0.11, D / 2 - 0.11]) for (const y of [-H / 2 + 0.13, H / 2 - 0.13]) {
      const washer = new THREE.Mesh(new THREE.CylinderGeometry(0.047, 0.047, 0.012, 32), darkSteel);
      washer.rotation.x = Math.PI / 2; washer.position.set(x, y, W / 2 + 0.026); washer.userData.glass = true; g.add(washer);
      const head = new THREE.Mesh(new THREE.CylinderGeometry(0.031, 0.031, 0.026, 24), steel);
      head.rotation.x = Math.PI / 2; head.position.set(x, y, W / 2 + 0.044); head.userData.glass = true; g.add(head);
      const slot = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.004, 0.004), darkSteel);
      slot.position.set(x, y, W / 2 + 0.059); slot.userData.glass = true; g.add(slot);
      // Reliefs radiaux simulant le moletage de la tête.
      for (let a = 0; a < 12; a++) {
        const angle = a * Math.PI / 6;
        const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.012, 0.008), steel);
        tooth.position.set(x + Math.cos(angle) * 0.032, y + Math.sin(angle) * 0.032, W / 2 + 0.045);
        tooth.rotation.z = angle; tooth.userData.glass = true; g.add(tooth);
      }
    }
    // Bandeau E/S supérieur encastré : deux USB-A, audio, reset et bouton power.
    const ioPlate = k.rbox(0.78, 0.018, 0.22, 0.012, darkSteel, topPortX - 0.12, H / 2 + 0.012, W / 2 - 0.17);
    g.add(ioPlate);
    for (let i = 0; i < 2; i++) {
      const port = k.rbox(0.105, 0.012, 0.064, 0.008, k.plastic(0x050607, 0.75), topPortX - 0.34 + i * 0.14, H / 2 + 0.023, W / 2 - 0.17);
      g.add(port);
      g.add(k.box(0.074, 0.002, 0.004, k.metal(0x343a42, 0.35), topPortX - 0.34 + i * 0.14, H / 2 + 0.03, W / 2 - 0.17));
    }
    for (let i = 0; i < 2; i++) {
      const jack = new THREE.Mesh(new THREE.CylinderGeometry(0.027, 0.027, 0.012, 24), k.metal(0x111315, 0.4));
      jack.position.set(topPortX - 0.02 + i * 0.075, H / 2 + 0.024, W / 2 - 0.17); g.add(jack);
      const hole = new THREE.Mesh(new THREE.CircleGeometry(0.014, 20), k.plastic(0x030405, 0.8));
      hole.position.set(topPortX - 0.02 + i * 0.075, H / 2 + 0.031, W / 2 - 0.17); hole.rotation.x = -Math.PI / 2; g.add(hole);
    }
    const power = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.014, 32), steel);
    power.position.set(topPortX + 0.19, H / 2 + 0.024, W / 2 - 0.17); g.add(power);
    const powerInset = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.004, 32), k.plastic(0x111315, 0.5));
    powerInset.position.set(topPortX + 0.19, H / 2 + 0.034, W / 2 - 0.17); g.add(powerInset);
    const reset = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.012, 20), darkSteel);
    reset.position.set(topPortX + 0.29, H / 2 + 0.023, W / 2 - 0.17); g.add(reset);
  }
  // ---- façade E/S (haut-avant, ou bas-avant pour l'A3) ----
  const ioY = lk.kind === 'a3' ? -H / 2 + 0.02 : H / 2 + 0.001;
  const ioX = D / 2 - 0.3;
  const iom = k.plastic(0x08090a, 0.5);
  if (phTop || lk.ioFront || lk.kind === 'dk351' || (FR && FR.io) || (P && P.f === 'rack')) { /* E/S dédiées au modèle déjà construites en volume */ }
  else if (lk.kind === 'a3' && !phF) { [[-0.5, 0.1], [-0.25, 0.08], [0, 0.08], [0.2, 0.06]].forEach(([dz, w]) => g.add(k.box(0.03, 0.06, w, iom, D / 2 + 0.005, -H / 2 + 0.25, dz))); }
  else {
    const pb = k.cyl(0.06, 0.02, k.metal(0x2a2c30, 0.3), 24); pb.position.set(ioX, ioY + 0.01, W / 2 - 0.35); g.add(pb);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.006, 6, 32), (() => { const m = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 1.2 }); m.userData.glow = true; return m; })()); ring.rotation.x = Math.PI / 2; ring.position.set(ioX, ioY + 0.022, W / 2 - 0.35); g.add(ring);
    [[0.12, 0.05], [0.12, 0.05], [0.09, 0.03], [0.04, 0.04]].forEach(([w, d], i) => g.add(k.box(d, 0.012, w, iom, ioX, ioY + 0.002, W / 2 - 0.6 - i * 0.18)));
  }
  // pieds
  const footM = lk.kind === 'north' ? k.metal(0xb08d57, 0.35) : k.plastic(0x0a0a0b, 0.7);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const f = lk.kind === 'north' ? k.cyl(0.07, 0.12, footM, 20) : lk.kind === 'a3' ? k.rbox(D - 0.24, feetH, 0.42, 0.02, k.painted(0xaeb2b7, 0.45, { metalness: 0.3 })) : k.rbox(0.42, 0.1, 0.22, 0.03, footM); f.position.set(lk.kind === 'a3' ? 0 : sx * (D / 2 - 0.4), lk.kind === 'a3' ? -H / 2 + feetH / 2 : -H / 2 - 0.05, lk.kind === 'a3' ? sz * (W / 2 - 0.32) : sz * (W / 2 - 0.25)); if (lk.kind === 'a3' && sx > 0) continue; /* A3 : deux rails gris clair sur toute la profondeur (photo) */ g.add(f); }
  // ---- emplacements ----
  const topSlots = []; for (let x = -D / 2 + 0.25 + 0.6; x + 0.6 < D / 2 - 0.25; x += 1.22) topSlots.push(x);
  const layout = { W, H, D, trayZ, boardZ: trayZ + 0.07, ox, oy, shroudTop, frontFanSlots, usedFront, topSlots, rearFan: !!item.fansRear, rearFanY, rearZ, topZ, frontX: fx - 0.2, kind: lk.kind };
  // emplacement alimentation
  if (lk.kind === 'o11xl') layout.psu = { x: D / 2 - 0.9, y: -H / 2 + 0.85, z: -W / 2 + 0.5, rot: 'o11' };
  if (lk.kind === 'o11xl') layout.bottomSlots = topSlots.slice();
  else if (lk.kind === 'a3') layout.psu = { x: D / 2 - 0.85, y: -H / 2 + 0.62 + feetH, z: trayZ + 1.1, rot: 'a3' };
  else layout.psu = { x: -D / 2 + 0.06, y: -H / 2 + 0.06, z: (trayZ + W / 2) / 2 - 0.1, rot: 'std' };
  return { group: g, glass, layout };
}
// Plan ondulé : une demi-onde entre deux rainures détectées sur la photo (u normalisés), dans la bande v[0]..v[1] (depuis le haut)
function ribbed(w, h, R, amp) {
  const us = [0, ...R.u, 1], xs = [], seg = 6;
  for (let i = 0; i < us.length - 1; i++) for (let j = 0; j < seg; j++) xs.push([us[i] + (us[i + 1] - us[i]) * j / seg, i > 0 && i < us.length - 2 ? Math.sin(Math.PI * j / seg) : 0]);
  xs.push([1, 0]);
  const vt = R.v[0], vb = R.v[1];
  /* bandeau E/S sous les nervures (A3) : gorge d'ombre puis bandeau en saillie aux bords arrondis, comme sur la photo */
  const ys = [[0, 0, 0], [vt, 0, 0], [vt + 0.006, 1, 0], [vb - 0.006, 1, 0], [vb, 0, -0.25], [vb + 0.008, 0, 0.75], [vb + 0.018, 0, 1], [0.94, 0, 1], [0.952, 0, 0.4], [0.958, 0, -0.35], [1, 0, -0.35]];
  const pos = [], uv = [], idx = [];
  for (const [v, kv, bd] of ys) for (const [u, ku] of xs) { const edgeK = Math.min(1, Math.min(u, 1 - u) / 0.012); pos.push((u - 0.5) * w, (0.5 - v) * h, amp * ku * kv + amp * 1.15 * bd * (bd > 0 ? edgeK : 1)); uv.push(u, 1 - v); }
  const nx = xs.length; for (let r = 0; r < ys.length - 1; r++) for (let c = 0; c < nx - 1; c++) { const a = r * nx + c, b = a + 1, d = a + nx, e = d + 1; idx.push(a, d, b, b, d, e); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
export function glassMat(tint) {
  return new THREE.MeshPhysicalMaterial({ color: tint ?? 0x2a3036, metalness: 0, roughness: 0.04, transparent: true, opacity: 0.16, reflectivity: 0.7, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 2.4, depthWrite: false, side: THREE.DoubleSide, specularIntensity: 1 });
}
