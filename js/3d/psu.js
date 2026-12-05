// Alimentation et stockage : modèles procéduraux détaillés aux dimensions de la catégorie.
import * as THREE from 'three';
import * as T from './textures.js';
import { MM } from './kit.js';
import * as PH from './photo.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export function psuSize(item) {
  const sfx = item.form === 'SFX';
  return { l: (item.length || (sfx ? 100 : 140)) * MM, h: (sfx ? 63.5 : 86) * MM, w: (sfx ? 125 : 150) * MM };
}

function addScrew(k, group, x, y, z, axis = 'z', radius = 0.018) {
  const dark = k.plastic(0x090b0d, 0.38, { metalness: 0.18 });
  const steel = k.metal(0x737b83, 0.3);
  const head = k.cyl(radius, 0.008, steel, 20);
  if (axis === 'z') head.rotation.x = Math.PI / 2;
  else if (axis === 'x') head.rotation.z = Math.PI / 2;
  head.position.set(x, y, z);
  group.add(head);
  const slot = k.box(radius * 1.1, 0.0028, 0.003, dark);
  if (axis === 'z') {
    slot.rotation.x = Math.PI / 2;
    slot.position.set(x, y, z + (z >= 0 ? 0.0045 : -0.0045));
  } else if (axis === 'x') {
    slot.rotation.z = Math.PI / 2;
    slot.position.set(x + (x >= 0 ? 0.0045 : -0.0045), y, z);
  } else {
    slot.position.set(x, y + (y >= 0 ? 0.0045 : -0.0045), z);
  }
  group.add(slot);
}
function productLabel(item) {
  const brand = String(item.brand || '').trim();
  const model = String(item.model || item.name || '').trim();
  return [brand, model].filter(Boolean).join(' ').replace(/\s+/g, ' ').slice(0, 40);
}

// ---- Alimentation ATX / SFX ----
export function buildPSU(k, item, L0) {
  const lk = Object.assign({ color: 0x151517, text: '', modular: !!item.modular }, L0);
  const { l, h, w } = psuSize(item);
  const g = new THREE.Group();
  const body = k.painted(lk.color, 0.62, { metalness: 0.38, clearcoat: 0.12, clearcoatRoughness: 0.55 });
  const edge = k.painted(0x0d0f12, 0.72, { metalness: 0.22 });
  g.add(k.rbox(l, h, w, 0.018, body));

  // Panneau supérieur, jonction de tôle et vis de châssis.
  const lid = k.box(l - 0.035, 0.006, w - 0.035, k.painted(lk.color, 0.48, { metalness: 0.48 }), 0, h / 2 + 0.002, 0);
  g.add(lid);
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    addScrew(k, g, x * (l / 2 - 0.055), h / 2 + 0.008, z * (w / 2 - 0.055), 'y', 0.014);
    addScrew(k, g, x * (l / 2 - 0.055), -h / 2 - 0.004, z * (w / 2 - 0.055), 'y', 0.014);
  }

  // Ventilateur inférieur 120/135 mm : cadre, moyeu, pales et vraie grille concentrique.
  const fanD = Math.min(l, w) * 0.78;
  const fan = k.fan({ size: fanD, thick: 0.075, style: 'black', blades: 9 });
  fan.rotation.x = Math.PI / 2;
  fan.position.y = -h / 2 + 0.035;
  g.add(fan);
  const guard = k.metal(0x444a50, 0.48);
  for (let r = 0.22; r <= 0.47; r += 0.085) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(fanD * r, 0.0035, 5, 72), guard);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = -h / 2 - 0.006;
    g.add(ring);
  }
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6;
    const r0 = fanD * 0.12, r1 = fanD * 0.49;
    const p0 = new THREE.Vector3(Math.cos(a) * r0, -h / 2 - 0.006, Math.sin(a) * r0);
    const p1 = new THREE.Vector3(Math.cos(a) * r1, -h / 2 - 0.006, Math.sin(a) * r1);
    g.add(k.tube([p0.toArray(), p1.toArray()], 0.0032, guard, 6, 6));
  }
  const fanHub = new THREE.Mesh(new THREE.TorusGeometry(fanD * 0.12, 0.006, 6, 48), k.metal(0x777e84, 0.42));
  fanHub.rotation.x = Math.PI / 2; fanHub.position.y = -h / 2 - 0.007; g.add(fanHub);

  // Étiquette latérale ou vraie photo de la référence quand elle existe.
  const labelText = lk.text || productLabel(item);
  const lb = k.label(labelText || 'POWER SUPPLY', l * 0.72, h * 0.34, {
    fg: '#e1e4e6', font: 'bold 54px Arial, sans-serif', w: 768, h: 180,
    sub: (item.watts || '') + ' W  ·  ' + String(item.cert || '').replace(/80 ?PLUS ?/i, '80 PLUS '),
    subFg: '#aab2b9'
  });
  lb.position.set(0, 0, w / 2 + 0.004);
  const ps = PH.photo(item.id, 'side');
  if (ps) {
    const q = PH.quad(ps, l, h, { bump: 0.65, glow: 0.04, metal: 0.28, env: 0.48 });
    q.position.set(0, 0, w / 2 + 0.004); g.add(q);
  } else {
    g.add(lb);
    // Liseré de joint et panneau de service sur le flanc.
    g.add(k.box(l * 0.82, 0.004, 0.003, k.metal(0x41474e, 0.5), 0, h * 0.34, w / 2 + 0.003));
  }

  // Face arrière : grille d'extraction, prise IEC, interrupteur et repères.
  const rearX = -l / 2 - 0.004;
  const rearPanel = k.box(0.008, h * 0.82, w * 0.92, edge, rearX, 0, 0); g.add(rearPanel);
  const ventW = Math.min(w * 0.44, 0.48), ventH = Math.min(h * 0.48, 0.34);
  const vent = new THREE.Mesh(new THREE.PlaneGeometry(ventW, ventH), new THREE.MeshStandardMaterial({
    map: T.honeycomb('#1a1c1f', [10, 8]), metalness: 0.62, roughness: 0.5, side: THREE.DoubleSide
  }));
  vent.rotation.y = -Math.PI / 2; vent.position.set(rearX - 0.005, h * 0.08, -w * 0.17); g.add(vent);
  // Prise IEC encastrée, trois alvéoles et contour métallique.
  const iecY = -h * 0.17, iecZ = w * 0.23;
  g.add(k.rbox(0.012, 0.28, 0.34, 0.018, k.plastic(0x050607, 0.76), rearX - 0.008, iecY, iecZ));
  for (const [dy, dz] of [[0.055, -0.075], [0.055, 0.075], [-0.06, 0]]) {
    const pin = k.rbox(0.004, 0.035, 0.025, 0.006, k.metal(0x888d91, 0.4), rearX - 0.016, iecY + dy, iecZ + dz);
    g.add(pin);
  }
  // Interrupteur à bascule.
  g.add(k.rbox(0.018, 0.14, 0.1, 0.012, k.plastic(0x050607, 0.45), rearX - 0.015, h * 0.27, iecZ));
  g.add(k.rbox(0.02, 0.08, 0.055, 0.009, k.painted(0x9a252e, 0.45), rearX - 0.028, h * 0.27, iecZ));

  // Face modulaire : ports moulés, détrompeurs et broches. Les non-modulaires ont une sortie de faisceau.
  const frontX = l / 2 + 0.006;
  g.add(k.box(0.012, h * 0.84, w * 0.92, k.painted(0x0c0e11, 0.68, { metalness: 0.25 }), frontX, 0, 0));
  if (lk.modular) {
    const rows = [
      { y: h * 0.24, z: -w * 0.25, n: 2, ww: 0.17, hh: 0.09 },
      { y: h * 0.24, z: w * 0.12, n: 2, ww: 0.13, hh: 0.09 },
      { y: -h * 0.12, z: -w * 0.25, n: 3, ww: 0.13, hh: 0.075 },
      { y: -h * 0.12, z: w * 0.16, n: 2, ww: 0.18, hh: 0.09 }
    ];
    rows.forEach(row => {
      for (let i = 0; i < row.n; i++) {
        const z = row.z + (i - (row.n - 1) / 2) * (row.ww + 0.035);
        g.add(k.rbox(0.016, row.hh, row.ww, 0.012, k.plastic(0x020304, 0.74), frontX + 0.012, row.y, z));
        const count = row.ww > 0.16 ? 8 : 6;
        for (let p = 0; p < count; p++) {
          const pin = k.box(0.003, 0.012, 0.009, k.metal(0x9c9d95, 0.35), frontX + 0.023, row.y - row.hh * 0.2 + (p % 2) * 0.035, z - row.ww * 0.32 + Math.floor(p / 2) * 0.018);
          g.add(pin);
        }
      }
    });
  } else {
    const grommet = k.cyl(0.1, 0.06, k.plastic(0x050607, 0.8), 32);
    grommet.rotation.z = Math.PI / 2; grommet.position.set(frontX + 0.025, 0, 0); g.add(grommet);
    const cableMat = k.plastic(0x111315, 0.82);
    for (let i = 0; i < 7; i++) {
      const z = (i - 3) * 0.045;
      const y = (i % 3 - 1) * 0.035;
      g.add(k.tube([
        [frontX + 0.05, y, z],
        [frontX + 0.18, y + 0.035 * (i % 2 ? 1 : -1), z * 1.1],
        [frontX + 0.34, y + 0.08, z * 1.3],
        [frontX + 0.48, y + 0.1 + (i % 2) * 0.035, z * 1.4]
      ], 0.012, cableMat, 20, 7));
    }
  }

  g.userData.size = { l, h, w };
  return g;
}

// ---- SSD SATA 2,5 pouces (100 × 69,85 × 7 mm) ----
export function buildSSD25(k, item, L0 = {}) {
  if (item.hdd) return buildHDD35(k, item, L0);
  const g = new THREE.Group(), l = 1.0, w = 0.6985, t = 0.07;
  const shell = k.painted(L0.color || 0x25282c, 0.5, { metalness: 0.62, clearcoat: 0.22 });
  const rim = k.metal(0x7d848b, 0.46);
  g.add(k.rbox(l, t, w, 0.012, shell));
  // Capot supérieur en tôle séparé par un joint périphérique.
  g.add(k.rbox(l * 0.986, 0.009, w * 0.986, 0.009, k.painted(L0.cover || 0x30343a, 0.42, { metalness: 0.68 }), 0, t * 0.5 + 0.004, 0));
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    addScrew(k, g, x * 0.455, t / 2 + 0.011, z * 0.305, 'y', 0.013);
  }
  // Étiquette fabricant réaliste avec référence, capacité et interface.
  const title = productLabel(item) || 'SOLID STATE DRIVE';
  const sub = [item.capacity || '', item.ifaceDetail || 'SATA III'].filter(Boolean).join(' · ');
  const lb = k.label(title.slice(0, 34), l * 0.72, w * 0.42, {
    fg: '#e1e4e7', font: 'bold 44px Arial, sans-serif', w: 768, h: 220,
    sub, subFg: '#aeb7bf'
  });
  lb.rotation.x = -Math.PI / 2; lb.position.set(0, t / 2 + 0.010, 0); g.add(lb);
  // Extrémité SATA : boîtier de connectique séparé avec les deux prises en L.
  const cx = l / 2 + 0.003;
  g.add(k.box(0.075, 0.044, 0.66, k.plastic(0x111315, 0.68), cx, -0.005, 0));
  g.add(k.box(0.062, 0.038, 0.28, k.plastic(0x090b0d, 0.72), cx + 0.035, -0.002, -0.18));
  for (let i = 0; i < 15; i++) {
    g.add(k.box(0.003, 0.014, 0.006, rim, cx + 0.038, 0.017, -0.29 + i * 0.02));
  }
  g.userData.size = { l, h: t, w };
  return g;
}

// ---- Disque dur mécanique 3,5 pouces (147 × 101,6 × 26,1 mm) ----
export function buildHDD35(k, item, L0 = {}) {
  const g = new THREE.Group();
  const l = 1.47, w = 1.016, h = 0.261;
  const shell = k.painted(0xaeb4bb, 0.48, { metalness: 0.68, clearcoat: 0.18 });
  const dark = k.plastic(0x101316, 0.58);
  const steel = k.metal(0x7f858c, 0.42);
  // Die-cast aluminium body and stamped cover; this is intentionally a real HDD form, not a 2.5-inch SSD proxy.
  g.add(k.rbox(l, h, w, 0.018, k.painted(0x25292e, 0.58, { metalness: 0.42 })));
  g.add(k.rbox(l * 0.992, h * 0.48, w * 0.992, 0.014, shell, 0, h * 0.28, 0));
  // Embossed lid rib and perimeter joint.
  g.add(k.box(l * 0.92, 0.004, 0.006, steel, 0, h * 0.50, -w * 0.43));
  g.add(k.box(l * 0.92, 0.004, 0.006, steel, 0, h * 0.50, w * 0.43));
  // Six cover screws plus central spindle impression.
  for (const x of [-1, 1]) for (const z of [-1, 1]) addScrew(k, g, x * (l * 0.43), h * 0.53, z * (w * 0.42), 'y', 0.018);
  addScrew(k, g, 0, h * 0.53, 0, 'y', 0.021);
  const hub = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.004, 6, 48), steel);
  hub.rotation.x = Math.PI / 2; hub.position.set(0, h * 0.53, 0.12); g.add(hub);
  // Underside controller PCB, exposed edge connector and mounting points.
  g.add(k.rbox(l * 0.76, 0.009, w * 0.64, 0.006, k.plastic(0x153b2a, 0.62), 0, -h * 0.51, 0));
  for (let i = 0; i < 6; i++) {
    const chip = k.rbox(0.095, 0.012, 0.055, 0.006, dark, -0.32 + i * 0.13, -h * 0.525, -0.18);
    g.add(chip);
  }
  for (const x of [-1, 1]) for (const z of [-1, 1]) addScrew(k, g, x * (l * 0.46), -h * 0.52, z * (w * 0.43), 'y', 0.014);
  // SATA data + power connector block on the rear edge.
  const rear = -l / 2 - 0.018;
  g.add(k.box(0.07, 0.07, 0.34, dark, rear, -0.015, -0.15));
  g.add(k.box(0.07, 0.07, 0.18, dark, rear, -0.015, 0.17));
  for (let i = 0; i < 15; i++) g.add(k.box(0.003, 0.018, 0.006, steel, rear - 0.04, 0.012, -0.28 + i * 0.018));
  const title = productLabel(item) || 'HARD DISK DRIVE';
  const lb = k.label(title.slice(0, 32), l * 0.52, w * 0.29, {
    fg: '#24292e', font: 'bold 40px Arial, sans-serif', w: 768, h: 200,
    sub: [item.capacity || '', item.read || ''].filter(Boolean).join(' · '), subFg: '#59616a',
    bg: '#d8dde1'
  });
  lb.rotation.x = -Math.PI / 2; lb.position.set(0.02, h * 0.53, -0.19); g.add(lb);
  g.userData.size = { l, h, w };
  return g;
}

// ---- SSD M.2 2280 (80 × 22 mm), avec PCB, NAND, contrôleur, contacts et dissipateur optionnel.
const m2GlbCache = new Map(), m2GlbReady = new Map();
async function parseM2Asset(file) {
  const url = new URL('../../assets/models/' + file, import.meta.url);
  if (!file.endsWith('.gz')) return new GLTFLoader().loadAsync(url.href);
  if (typeof DecompressionStream === 'undefined') throw new Error('Ce navigateur ne prend pas en charge les modèles GLB compressés.');
  const response = await fetch(url.href);
  if (!response.ok) throw new Error('Chargement du modèle M.2 impossible : ' + response.status);
  const stream = new Blob([await response.arrayBuffer()]).stream().pipeThrough(new DecompressionStream('gzip'));
  const buffer = await new Response(stream).arrayBuffer();
  return new Promise((resolve, reject) => new GLTFLoader().parse(buffer, url.href.replace(/[^/]+$/, ''), resolve, reject));
}
function loadM2Asset(file) {
  if (!m2GlbCache.has(file)) m2GlbCache.set(file, parseM2Asset(file).then(gltf => { m2GlbReady.set(file, gltf); return gltf; }));
  return m2GlbCache.get(file);
}
function buildM2GLB(k, item, lk) {
  const group = new THREE.Group();
  group.userData.glb = lk.glb;
  const attach = gltf => {
    const model = gltf.scene.clone(true);
    const bounds = new THREE.Box3().setFromObject(model);
    const length = bounds.max.x - bounds.min.x;
    const scale = 0.8 / length; // M.2 2280 : 80 mm dans l'unité scène
    const center = bounds.getCenter(new THREE.Vector3());
    model.scale.setScalar(scale);
    model.position.sub(center.multiplyScalar(scale));
    model.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    group.add(model);
    group.userData.size = { l: 0.8, w: 0.22, h: 0.065 };
  };
  const ready = m2GlbReady.get(lk.glb);
  if (ready) { attach(ready); return group; }
  const fallback = buildM2(k, item, { ...lk, glb: null });
  fallback.traverse(o => { o.userData.keep = true; });
  group.add(fallback);
  loadM2Asset(lk.glb).then(gltf => {
    group.remove(fallback);
    attach(gltf);
    group.updateMatrixWorld(true);
    k.refresh?.();
  }).catch(error => console.warn('GLB M.2', lk.glb, error));
  return group;
}

export function buildM2(k, item, L0) {
  if (L0 && L0.glb) return buildM2GLB(k, item, L0);
  const lk = L0 || {}, g = new THREE.Group();
  const board = k.painted(0x123523, 0.58, { metalness: 0.08 });
  const gold = k.metal(0xc9a45b, 0.28);
  const chip = k.painted(0x090b0e, 0.4, { metalness: 0.22 });
  const silver = k.metal(0x737b82, 0.38);
  // PCB outline and two-layer exposed edge at the M-key connector.
  g.add(k.rbox(0.8, 0.22, 0.012, 0.004, board, 0, 0, 0.006));
  g.add(k.box(0.064, 0.16, 0.004, gold, 0.365, 0, 0.014));
  for (let i = 0; i < 12; i++) {
    const pad = k.box(0.003, 0.012, 0.002, gold, 0.383, -0.074 + i * 0.0135, 0.015);
    g.add(pad);
  }
  // Mounting notch and ring at the far end.
  const screwRing = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.0035, 6, 28), silver);
  screwRing.position.set(-0.365, 0, 0.014); g.add(screwRing);
  const screwHole = k.cyl(0.018, 0.003, darkenMaterial(k, 0x101316), 24);
  screwHole.rotation.x = Math.PI / 2; screwHole.position.set(-0.365, 0, 0.015); g.add(screwHole);
  // Controller and NAND flash packages on the component side.
  const chipPositions = [-0.22, -0.075, 0.07, 0.205];
  chipPositions.forEach((x, i) => {
    g.add(k.rbox(0.105, 0.074, 0.018, 0.004, chip, x, 0, 0.021));
    g.add(k.box(0.082, 0.002, 0.002, silver, x, 0.027, 0.031));
    if (i < 3) g.add(k.box(0.064, 0.002, 0.002, silver, x, -0.027, 0.031));
  });
  g.add(k.rbox(0.064, 0.05, 0.021, 0.004, k.painted(0x15191e, 0.4, { metalness: 0.3 }), 0.02, 0.069, 0.022));
  // Small passive components and copper tracks along both edges.
  for (let i = 0; i < 7; i++) {
    const x = -0.28 + i * 0.075;
    g.add(k.box(0.018, 0.009, 0.003, gold, x, 0.087, 0.015));
    g.add(k.box(0.018, 0.009, 0.003, gold, x, -0.087, 0.015));
  }
  const name = productLabel(item) || 'NVMe SSD';
  if (!item.heatsink) {
    const lb = k.label(name.slice(0, 26), 0.34, 0.086, {
      fg: '#e4e9e9', font: 'bold 33px Arial, sans-serif', w: 768, h: 220,
      sub: [item.capacity || '', item.ifaceDetail || 'PCIe NVMe'].filter(Boolean).join(' · '), subFg: '#a6b0b8'
    });
    lb.position.set(-0.15, 0, 0.035); g.add(lb);
  } else {
    // Separate aluminium heat spreader with milled cooling channels and recessed fasteners.
    const heatColor = lk.heatsink || 0x202428;
    const heat = k.painted(heatColor, 0.34, { metalness: 0.76, clearcoat: 0.2 });
    g.add(k.rbox(0.78, 0.226, 0.065, 0.01, heat, 0, 0, 0.055));
    for (let i = 0; i < 9; i++) {
      g.add(k.box(0.58, 0.006, 0.003, k.metal(0x090c10, 0.58), 0, -0.085 + i * 0.021, 0.089));
    }
    const lb = k.label(name.slice(0, 22), 0.36, 0.08, {
      fg: '#d9e0e5', font: 'bold 32px Arial, sans-serif', w: 768, h: 220,
      sub: item.capacity || '', subFg: '#9ba7b1'
    });
    lb.position.set(0, 0, 0.091); g.add(lb);
    addScrew(k, g, -0.33, 0, 0.092, 'z', 0.012);
    addScrew(k, g, 0.33, 0, 0.092, 'z', 0.012);
  }
  g.userData.size = { l: 0.8, w: 0.22, h: item.heatsink ? 0.12 : 0.04 };
  return g;
}

// Used only for the small M.2 screw; the helper returns a cached-looking material per Kit.
function darkenMaterial(k, c) { return k.plastic(c, 0.38); }
