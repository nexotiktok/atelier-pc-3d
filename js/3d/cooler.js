// Refroidissements : ventirad (tours d'ailettes instanciées + caloducs) et AIO (pompe, tuyaux, radiateur).
import * as THREE from 'three';
import * as T from './textures.js';
import { MM } from './kit.js';
import * as PH from './photo.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { addDetail } from './detail.js';

// Modèles glTF (assets/models/, licences dans le README) : chargés une fois, clonés à chaque reconstruction.
const glbCache = new Map(), glbReady = new Map();
async function parseModelAsset(file) {
  const url = new URL('../../assets/models/' + file, import.meta.url);
  if (!file.endsWith('.gz')) return new GLTFLoader().loadAsync(url.href);
  if (typeof DecompressionStream === 'undefined') throw new Error('Ce navigateur ne prend pas en charge les modèles GLB compressés.');
  const response = await fetch(url.href);
  if (!response.ok) throw new Error('Chargement du modèle impossible : ' + response.status);
  const compressed = await response.arrayBuffer();
  const stream = new Blob([compressed]).stream().pipeThrough(new DecompressionStream('gzip'));
  const buffer = await new Response(stream).arrayBuffer();
  return new Promise((resolve, reject) => new GLTFLoader().parse(buffer, url.href.replace(/[^/]+$/, ''), resolve, reject));
}
export function loadGLB(file) {
  if (!glbCache.has(file)) glbCache.set(file, parseModelAsset(file).then(g => { glbReady.set(file, g); return g; }));
  return glbCache.get(file);
}
// Matériaux du kit par nom de matériau glTF, préfixe de modèle retiré (« t120_alu_fin » -> « alu_fin »)
function glbMats(k, lk) {
  return {
    alu_fin: k.std(lk.fins, { metalness: 0.45, roughness: 0.4 }), // alu brut clair (photo), peu métallique sinon le boîtier sombre le noircit
    alu_base: k.metal(0xc4c9ce, 0.4),
    copper: k.metal(lk.pipeCol ?? 0xd08a60, 0.3),
    frame: k.plastic(lk.frame ?? 0x252628, 0.66, lk.frameEnv != null ? { envMapIntensity: lk.frameEnv } : {}),
    blade: k.plastic(lk.blade ?? 0x131415, 0.55),
    wire: k.metal(0x1b1b1d, 0.45),
    fin_black: k.std(0x18191b, { metalness: 0.25, roughness: 0.6, envMapIntensity: 0.5 }), // alu anodisé noir mat
    pipe_black: k.metal(0x1e1f21, 0.38, { envMapIntensity: 0.6 }),
    cover: k.painted(0x1a1b1d, 0.5, { metalness: 0.3 }),
    perf: k.std(0xffffff, { map: T.microMesh('#1d1e20', '#050506', [6, 3]), metalness: 0.2, roughness: 0.6 }),
    hub_silver: k.std(0x54585d, { metalness: 0.5, roughness: 0.55 }), // alu brossé (gris moyen sur la photo, pas miroir)
    contact: k.metal(0xc98a62, 0.25),
    rib: k.plastic(lk.rib ?? 0x26272a, 0.55),
    duct: k.plastic(0x0a0a0b, 0.95, { envMapIntensity: 0.15 }),
    sticker: k.plastic(0x0b0b0c, 0.35),
    sticker_white: k.std(0xe4e5e6, { metalness: 0, roughness: 0.45 }),
  };
}
// Occlusion ambiante cuite sous Blender/Cycles (tools/blender/bake_ao.py) : <modèle>_ao.webp, lue sur le 2e jeu d'UV
const aoCache = new Map();
function aoTex(file) {
  const stem = file.replace(/\.glb(\.gz)?$/, '');
  if (!aoCache.has(stem)) { const t = new THREE.TextureLoader().load(new URL('../../assets/models/' + stem + '_ao.webp', import.meta.url).href, undefined, undefined, () => {}); t.channel = 1; t.flipY = false; aoCache.set(stem, t); }
  return aoCache.get(stem);
}
function withAO(mat, tex, cache) {
  if (cache.has(mat)) return cache.get(mat);
  const c = mat.clone(); c.aoMap = tex; c.aoMapIntensity = 1;
  if (mat.userData.detail) { delete c.userData.detail; addDetail(c, mat.userData.detail); }
  cache.set(mat, c); return c;
}
function addGLB(k, item, lk, g, gltf, fit = 'height') {
  const m = gltf.scene.clone(true); const mats = glbMats(k, lk);
  const ao = aoTex(lk.glb), aoMats = k._aoMats || (k._aoMats = new Map()); const S = 1000 * MM; // m -> unités scène
  if (fit === 'width') { const rm = []; m.traverse(o => { if (/cable|connector|pwm/i.test(o.name)) rm.push(o); }); rm.forEach(o => o.parent.remove(o)); } // câble PWM : rangé derrière la carte mère dans un vrai montage (sinon il traverse le toit)
  const box = new THREE.Box3().setFromObject(m);
  m.scale.setScalar(fit === 'height' ? S * (item.height / ((box.max.z - box.min.z) * 1000)) : S * ((item.size || 120) / ((box.max.x - box.min.x) * 1000))); // cote de la fiche (hauteur du ventirad / taille du ventilateur)
  m.traverse(o => { if (o.isMesh) { const base = mats[o.material.name.replace(/^[a-z0-9]+_/, '')] || o.material; o.material = o.geometry.attributes.uv1 ? withAO(base, ao, aoMats) : base; k.sh(o); } });
  const rotor = m.getObjectByName('rotor');
  if (rotor) { // pivot : la rotation locale Z du rotor = axe du ventilateur
    const piv = new THREE.Group(); piv.position.copy(rotor.position); piv.quaternion.copy(rotor.quaternion); rotor.parent.add(piv); piv.add(rotor);
    rotor.position.set(0, 0, 0); rotor.quaternion.identity(); k.spinners.push(rotor);
    if (lk.hubText) { let zt = -1; rotor.traverse(o => { if (o.isMesh) { o.geometry.computeBoundingBox(); zt = Math.max(zt, o.geometry.boundingBox.max.z + (o === rotor ? 0 : o.position.z)); } }); /* dessus du moyeu, repère local du rotor */ const hw = lk.hubW ?? 0.026; const lb = k.label(lk.hubText, hw, hw / 4, { fg: lk.hubFg ?? '#66686c', font: lk.hubFont ?? '500 44px Arial' }); lb.position.set(0, lk.hubTextY ?? -0.0075, zt + 0.0002); lb.userData.keep = true; rotor.add(lb); }
  }
  const top = m.getObjectByName('badge'); // plaque du capot : marque en texte
  if (top && lk.topText) { const bb = new THREE.Box3().setFromObject(top); const c = bb.getCenter(new THREE.Vector3()); const lb = k.label(lk.topText, bb.max.y - bb.min.y, (bb.max.y - bb.min.y) / 4, { fg: '#8a8d92', font: '600 52px Arial' });
    lb.position.set(c.x, c.y, bb.max.z + 0.0002); lb.rotation.z = Math.PI / 2; lb.userData.keep = true; top.parent.add(lb); }
  g.add(m); return m;
}
// Ventirad issu d'un glTF (repère du fichier : mètres, Z vers le haut, ventilateur soufflant vers +X, nœud « rotor » = pales, axe local Z).
// Déjà chargé : construit tout de suite. Premier chargement : la version procédurale sert de doublure jusqu'à l'arrivée du fichier.
function buildGLBAir(k, item, lk) {
  const g = new THREE.Group(); g.userData.glb = lk.glb;
  const ready = glbReady.get(lk.glb); if (ready) { addGLB(k, item, lk, g, ready); return g; }
  const ph = buildAir(k, item, { ...lk, glb: null }); ph.traverse(o => { o.userData.keep = true; }); g.add(ph); // hors fusion : retirable
  loadGLB(lk.glb).then(gltf => { g.remove(ph); addGLB(k, item, lk, g, gltf); g.updateMatrixWorld(true); k.refresh?.(); }).catch(e => console.warn('glTF', lk.glb, e));
  return g;
}
// Ventilateur de boîtier issu d'un glTF (repère : axe Z, face avant/aspiration vers +Z, centré ; mêmes conventions que Kit.fan)
export function buildGLBFan(k, item, lk, fallback) {
  const g = new THREE.Group(); g.userData.glb = lk.glb;
  const ready = glbReady.get(lk.glb); if (ready) { addGLB(k, item, lk, g, ready, 'width'); return g; }
  const ph = fallback(); ph.traverse(o => { o.userData.keep = true; }); g.add(ph);
  loadGLB(lk.glb).then(gltf => { g.remove(ph); addGLB(k, item, lk, g, gltf, 'width'); g.updateMatrixWorld(true); k.refresh?.(); }).catch(e => console.warn('glTF', lk.glb, e));
  return g;
}

// Ventirad, repère : base sur le CPU à z=0, hauteur vers +z ; flux d'air selon +x.
export function buildAir(k, item, L0) {
  const lk = Object.assign({ fins: 0xb8c0c8, top: 0x15161a, fan: 'black', rgb: false, towers: 2, pipes: 6 }, L0);
  if (lk.glb) return buildGLBAir(k, item, lk);
  const g = new THREE.Group(); const H = item.height * MM;
  const finM = k.std(lk.fins, { metalness: lk.finMetal ?? 0.65, roughness: lk.finRough ?? 0.55, envMapIntensity: lk.finEnv ?? 1 }) /* ailettes noires anodisées : peu métalliques, sinon le ciel d'environnement les bleuit */, topM = k.painted(lk.top, 0.35, { metalness: 0.6 });
  const pipeM = k.metal(lk.pipeCol ?? 0xb7b2aa, 0.34); // nickelé satiné (pas de chrome miroir)
  // base nickelée
  g.add(k.box(0.42, 0.4, 0.06, k.metal(lk.baseCol ?? 0xcfd5da, 0.2), 0, 0, 0.03));
  g.add(k.box(0.7, 0.48, 0.05, k.metal(lk.baseCol ?? 0xb9c0c7, 0.3), 0, 0, 0.08));
  const twD = lk.towers === 2 ? 0.48 : 0.55, twW = lk.towers === 2 ? 1.32 : 1.24;
  const twX = lk.towers === 2 ? [-0.35, 0.35] : [0.0];
  const z0 = 0.42, z1 = H - 0.04; const n = Math.round((z1 - z0) / 0.022);
  const finGeo = new THREE.BoxGeometry(twD, twW, 0.004);
  for (const x of twX) {
    const mats = []; for (let i = 0; i < n; i++) mats.push(new THREE.Matrix4().makeTranslation(x, 0, z0 + i * (z1 - z0) / (n - 1)));
    g.add(k.instanced(finGeo, finM, mats));
    g.add(k.box(twD - 0.05, twW - 0.05, z1 - z0, k.plastic(0x050506, 0.9), x, 0, (z0 + z1) / 2)); // cœur sombre : entre les ailettes on voit l'empilement, pas le décor à travers
    g.add(k.rbox(twD + 0.02, twW + 0.02, 0.018, 0.006, topM, x, 0, H - 0.01));
    // capuchons de caloducs sur le dessus
    for (let p = 0; p < lk.pipes; p++) { const c = k.cyl(0.032, 0.02, pipeM, 12); c.rotation.x = Math.PI / 2; c.position.set(x + (p % 2 ? 0.08 : -0.08), -0.45 + p * (0.9 / (lk.pipes - 1)), H + 0.01); g.add(c); }
  }
  if (lk.style === 'bq') { const lb = k.label('be quiet!', 0.6, 0.16, { fg: '#cfd3d8', font: 'bold 60px Arial' }); lb.position.set(0, 0, H + 0.008); g.add(lb); }
  if (lk.style === 'pa') { const lb = k.label('THERMALRIGHT', 0.8, 0.12, { fg: '#cfd3d8', font: 'bold 50px Arial' }); lb.position.set(twX[0], 0, H + 0.008); lb.rotation.z = Math.PI / 2; g.add(lb); }
  // caloducs en U
  for (let p = 0; p < lk.pipes; p++) {
    const y = -0.45 + p * (0.9 / (lk.pipes - 1));
    if (lk.towers === 2) g.add(k.tube([[-0.35 + (p % 2 ? 0.08 : -0.08), y, H], [-0.3, y, 0.25], [-0.12, y, 0.07], [0.12, y, 0.07], [0.3, y, 0.25], [0.35 + (p % 2 ? 0.08 : -0.08), y, H]], 0.03, pipeM, 40, 8));
    else g.add(k.tube([[-0.08, y, H], [-0.12, y, 0.3], [-0.05, y, 0.07], [0.05, y, 0.07], [0.12, y, 0.3], [0.08, y, H]], 0.03, pipeM, 40, 8));
  }
  // ventilateur(s) : face soufflante vers +x
  const fz = (z0 + z1) / 2 + 0.02;
  const fans = lk.towers === 2 ? [0, 0.62] : [0.33];
  fans.forEach((fx, i) => { const f = k.fan({ size: 1.2, thick: 0.25, style: lk.fan, rgb: lk.rgb, phase: 0.7 + i * 0.2 }); f.rotation.y = Math.PI / 2; f.position.set(fx, 0, Math.min(fz, H - 0.62)); g.add(f); });
  // face avant = photo produit (ventilateur, tranche des ailettes, caloducs), silhouette réelle
  const ph = PH.photo(item.id, 'front');
  if (ph && !lk.rgb && lk.photoFront) { // désactivé par défaut : la photo plate masquait le vrai ventilateur 3D (effet « image collée ») // (version A-RGB : ventilateurs 3D pilotables plutôt qu'un disque arc-en-ciel figé)
    const fw = H * ph.aspect; const sl = PH.slab(ph, fw, H, 0.03, { sideMat: k.painted(0x141517, 0.6) /* tranche = cadre noir du ventilateur, pas la couleur moyenne (cuivrée) */, bump: 0.8, glow: lk.photoGlow ?? 0.1, metal: lk.photoMetal ?? 0.3, bevel: 0.004, alpha: true }); /* version noire : peu d'émission, sinon la façade paraît grise dans un boîtier clair */
    if (lk.photoTint) sl.material[0].color.setScalar(lk.photoTint); /* photo de studio sur-exposée par l'éclairage du boîtier : ramène le noir mat du produit */
    // dalle dans le plan (y,z) face à +x : X→-y… on oriente la photo pour qu'elle se lise depuis l'avant
    sl.geometry.applyMatrix4(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0)));
    sl.position.set(fans[fans.length - 1] + 0.13, -fw / 2, 0); g.add(sl);
  }
  return g;
}

// Pompe Liquid Freezer III (repère : base sur CPU à z=0)
export function buildPump(k, item, L0) {
  const g = new THREE.Group();
  const body = k.painted(0x18191c, 0.45, { metalness: 0.3 });
  const pp = PH.photo(item.id, 'pump') || (L0 && L0.style === 'lf3' ? PH.photo('PB00681208', 'pump') : null); /* même tête de pompe : LF III Pro A-RGB 240/360 uniquement */
  if (pp) { /* LF III : pompe ronde (photo LDLC n°3, gros plan redressé) — lunette noire en relief, couronne d'ailettes translucides éclairées en retrait, capot central bombé ARCTIC */
    const R = 0.41, rIn = 0.8 * R, rCap = 0.5 * R, zV = 0.36, zB = 0.392, zC = 0.405;
    const planar = geo => { const p = geo.attributes.position, uv = geo.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / (2 * R) + 0.5, p.getY(i) / (2 * R) + 0.5); return geo; };
    const cyl = k.cyl(R, zV - 0.034, body, 64); cyl.rotation.x = Math.PI / 2; cyl.position.z = 0.03 + (zV - 0.034) / 2; g.add(cyl); /* corps fermé sous la couronne en retrait */
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(R, R, zB - zV + 0.004, 64, 1, true), body); rim.rotation.x = Math.PI / 2; rim.position.z = (zB + zV - 0.004) / 2; rim.castShadow = true; g.add(rim);
    const pm = PH.photoMat(pp, { bump: 0.8, glow: 0.04, metal: 0, env: 0.15 }); pm.roughnessMap = null; pm.roughness = 0.6;
    const vm = PH.photoMat(pp, { bump: 0.6, glow: 0.12, metal: 0, env: 0.15 }); vm.roughnessMap = null; vm.roughness = 0.5; /* ailettes translucides éclairées (photo LDLC) */
    const vanes = new THREE.Mesh(new THREE.CircleGeometry(rIn, 72), vm); planar(vanes.geometry); vanes.position.z = zV; g.add(vanes);
    const bez = new THREE.Mesh(planar(new THREE.RingGeometry(rIn, R, 72, 1)), pm); bez.position.z = zB + 0.001; g.add(bez);
    const wallM = k.painted(0x141517, 0.55, { metalness: 0.2 });
    const wall = new THREE.Mesh(new THREE.CylinderGeometry(rIn, rIn, zB - zV, 72, 1, true), new THREE.MeshStandardMaterial({ color: 0x141517, roughness: 0.55, side: THREE.BackSide })); wall.rotation.x = Math.PI / 2; wall.position.z = (zB + zV) / 2; g.add(wall);
    const capS = k.cyl(rCap, zC - zV, wallM, 64); capS.rotation.x = Math.PI / 2; capS.position.z = (zC + zV) / 2; g.add(capS);
    const cap = new THREE.Mesh(planar(new THREE.CircleGeometry(rCap, 64)), pm); cap.position.z = zC + 0.001; g.add(cap);
    /* A-RGB : le masque des ailettes éclairées (photo) donne la forme, la couleur tourne autour de la couronne (u = angle) → une teinte par ailette en arc-en-ciel */
    const gm = PH.glowOverlay(pp, true); if (gm) { k.rgbMats.push(gm); gm.userData.base = 0.28;
      const og = vanes.geometry.clone(); og.setAttribute('uv1', og.attributes.uv.clone()); const au = og.attributes.uv, segs = au.count - 2;
      for (let i = 0; i < au.count; i++) au.setXY(i, i === 0 ? 0 : (i - 1) / segs, i === 0 ? 0 : 1);
      gm.alphaMap.channel = 1; const o = new THREE.Mesh(og, gm); o.position.z = zV + 0.0015; g.add(o); } }
  else {
  g.add(k.rbox(0.78, 0.7, 0.36, 0.08, body, 0, 0, 0.2));
  g.add(k.rbox(0.86, 0.78, 0.06, 0.03, k.metal(0x2a2c30, 0.4), 0, 0, 0.04));
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.025, 10, 64), k.argbMat(0.9, { baseIntensity: 3.5 })); ring.position.z = 0.385; g.add(ring);
  const cap = k.cyl(0.22, 0.02, k.plastic(0x101113, 0.3), 48); cap.rotation.x = Math.PI / 2; cap.position.z = 0.385; g.add(cap);
  const lb = k.label(String(item.brand || '').toUpperCase().slice(0, 12), 0.3, 0.08, { fg: '#cfd3d8', font: 'bold 60px Arial' }); lb.position.z = 0.4; g.add(lb); }
  // petit ventilateur VRM intégré (spécificité LF III)
  const vf = k.fan({ size: 0.4, thick: 0.1, style: 'black' }); vf.rotation.y = 0; vf.position.set(-0.1, -0.46, 0.2); vf.rotation.x = Math.PI / 2; g.add(vf);
  g.userData.tubeOut = [new THREE.Vector3(0.39, 0.12, 0.22), new THREE.Vector3(0.39, -0.12, 0.22)];
  return g;
}
// Radiateur : longueur selon x centrée, ventilateurs côté -y (dessous quand monté en haut), épaisseur 38 mm (LF III)
export function buildRadiator(k, item, L0) {
  const g = new THREE.Group();
  const n = Math.round(item.radiator / 120);
  const coreL = n * 1.2 + 0.06, L = coreL + 0.5, th = 0.38;
  // Faisceau d'ailettes aluminium : vraies plaques 3D empilées, pas une simple texture.
  const finM = new THREE.MeshStandardMaterial({ color: 0x34383d, metalness: 0.72, roughness: 0.48 });
  const finGeo = new THREE.BoxGeometry(coreL - 0.035, 0.006, 1.14);
  const finCount = 44;
  const fins = new THREE.InstancedMesh(finGeo, finM, finCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < finCount; i++) {
    dummy.position.set(0, -th / 2 + 0.012 + i * ((th - 0.024) / (finCount - 1)), 0);
    dummy.updateMatrix();
    fins.setMatrixAt(i, dummy.matrix);
  }
  fins.instanceMatrix.needsUpdate = true;
  fins.castShadow = true; fins.receiveShadow = true; g.add(fins);

  // Micro-lamelles ondulées sur les bords visibles du faisceau.
  const louverM = new THREE.MeshStandardMaterial({ color: 0x555b62, metalness: 0.78, roughness: 0.38 });
  const louverGeo = new THREE.BoxGeometry(coreL - 0.12, 0.004, 0.012);
  const louvers = new THREE.InstancedMesh(louverGeo, louverM, 2 * 18);
  let li = 0;
  for (const z of [-0.565, 0.565]) for (let j = 0; j < 18; j++) {
    dummy.position.set(0, -0.15 + j * 0.017, z);
    dummy.rotation.set(0, 0, (j % 2 ? 1 : -1) * 0.018);
    dummy.updateMatrix(); louvers.setMatrixAt(li++, dummy.matrix);
  }
  louvers.instanceMatrix.needsUpdate = true; g.add(louvers);

  // Canaux internes et collecteurs latéraux.
  const channelM = k.metal(0x25292e, 0.3);
  for (let j = 0; j < 8; j++) {
    const z = -0.48 + j * (0.96 / 7);
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, coreL - 0.08, 16), channelM);
    tube.rotation.z = Math.PI / 2; tube.position.set(0, 0, z); tube.castShadow = true; g.add(tube);
  }
  const tankM = k.painted(0x17191c, 0.38, { metalness: 0.58 });
  for (const side of [-1, 1]) {
    const tank = k.rbox(0.25, th + 0.035, 1.26, 0.035, tankM, side * (coreL / 2 + 0.125), 0, 0);
    tank.castShadow = true; g.add(tank);
    // Soudures et embouts de collecteur.
    for (const z of [-0.43, 0.43]) {
      const port = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.055, 24), k.metal(0x777e85, 0.28));
      port.rotation.z = Math.PI / 2; port.position.set(side * (coreL / 2 + 0.26), 0, z); g.add(port);
      const inner = new THREE.Mesh(new THREE.CylinderGeometry(0.033, 0.033, 0.058, 20), k.metal(0x111315, 0.3));
      inner.rotation.z = Math.PI / 2; inner.position.copy(port.position); inner.position.x += side * 0.002; g.add(inner);
    }
  }

  // Rails périphériques et vis de fixation visibles aux quatre coins.
  const railM = k.painted(0x101215, 0.42, { metalness: 0.42 });
  for (const z of [-0.625, 0.625]) {
    g.add(k.box(coreL + 0.04, th + 0.035, 0.035, railM, 0, 0, z));
    for (const x of [-coreL / 2 + 0.08, coreL / 2 - 0.08]) {
      const screw = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.018, 6), k.metal(0x9299a1, 0.25));
      screw.rotation.x = Math.PI / 2; screw.position.set(x, -th / 2 - 0.014, z); g.add(screw);
      const slot = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.004, 0.006), k.plastic(0x24272b, 0.65));
      slot.position.set(x, -th / 2 - 0.025, z); g.add(slot);
    }
  }

  // Ventilateurs et vis anti-vibration.
  for (let i = 0; i < n; i++) {
    const f = k.fan({ size: 1.2, thick: 0.25, style: (L0 && L0.fan) || 'black', rgb: L0 && L0.fan ? !!L0.rgb : /RGB/i.test(item.name || ''), phase: i * 0.25 });
    f.rotation.x = Math.PI / 2; f.position.set(-coreL / 2 + 0.63 + i * 1.2, -th / 2 - 0.13, 0); g.add(f);
    for (const x of [-0.51, 0.51]) for (const z of [-0.51, 0.51]) {
      const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.035, 16), k.plastic(0x17191c, 0.9));
      pad.rotation.x = Math.PI / 2; pad.position.set(f.position.x + x, f.position.y - 0.145, z); g.add(pad);
    }
  }
  g.userData.ports = [new THREE.Vector3(-coreL / 2 - 0.12, -th / 2, 0.25), new THREE.Vector3(-coreL / 2 - 0.12, -th / 2, -0.05)];
  g.userData.L = L;
  return g;
}
