// Ventilateurs de cartes graphiques, modélisés d'après les photos LDLC de chaque fabricant.
// Pale = surface vrillée et cambrée, avec épaisseur (pas une plaque extrudée), dans le plan XY ; la face visible regarde +z.
import * as THREE from 'three';
import * as T from './textures.js';

// Signature de chaque fabricant : nombre de pales, largeur angulaire, courbure, vrillage, détails (anneau, paires, rainures, jante)
export const FAN_KINDS = {
  asus:      { n: 11, width: 1.05, curl: 0.55, pitch: [0.62, 0.34], ring: 'full', hub: 0.150, hubShape: 'flat', grooves: 0 },
  asusAxial: { n: 13, width: 0.98, curl: 0.5, pitch: [0.6, 0.32], ring: 'full', hub: 0.155, hubShape: 'flat', grooves: 0 },
  gigabyte:  { n: 11, width: 0.86, curl: 0.78, pitch: [0.66, 0.36], ring: null, hub: 0.160, hubShape: 'dome', grooves: 0 },
  aorus:     { n: 11, width: 1.05, curl: 0.72, pitch: [0.64, 0.36], ring: null, hub: 0.150, hubShape: 'flat', grooves: 3, overlap: true },
  msi:       { n: 10, width: 0.9, curl: 0.62, pitch: [0.6, 0.34], ring: 'pairs', hub: 0.160, hubShape: 'flat', grooves: 0, torx: true },
  sapphire:  { n: 9, width: 1.18, curl: 0.7, pitch: [0.64, 0.38], ring: 'rim', hub: 0.150, hubShape: 'dome', grooves: 0 },
  powercolor:{ n: 9, width: 1.15, curl: 0.82, pitch: [0.66, 0.38], ring: null, hub: 0.150, hubShape: 'flat', grooves: 0 },
  gainward:  { n: 9, width: 1.1, curl: 0.75, pitch: [0.62, 0.36], ring: null, hub: 0.160, hubShape: 'flat', grooves: 0, notch: true },
  asrock:    { n: 9, width: 1.08, curl: 0.62, pitch: [0.6, 0.34], ring: 'full', hub: 0.150, hubShape: 'flat', grooves: 4 },
  generic:   { n: 9, width: 1.08, curl: 0.62, pitch: [0.6, 0.35], ring: null, hub: 0.150, hubShape: 'flat', grooves: 0 },
};
export const STYLE_FAN = {
  dual: 'asus', prime: 'asus', proart: 'asus', tuf: 'asusAxial', astral: 'asusAxial',
  windforce: 'gigabyte', eagle: 'gigabyte', aero: 'gigabyte', gaming: 'gigabyte', aorus: 'aorus', infinity: 'aorus', water: 'aorus',
  ventus: 'msi', ventusblack: 'msi', mech: 'msi', trio: 'msi', msigaming: 'msi', suprim: 'msi', expert: 'msi',
  nitro: 'sapphire', pulse: 'sapphire', pure: 'sapphire', reaper: 'powercolor',
  python: 'gainward', ghost: 'gainward', phoenix: 'gainward', phantom: 'gainward',
  challenger: 'asrock', steellegend: 'asrock', taichi: 'asrock',
};

// Une pale : grille (rayon t × corde c) → surfaces haute et basse + chants. a0 = angle du bord d'attaque au pied.
function bladeGeometry({ r0, r1, a0, w, curl, pitch, thick, grooves, notch }) {
  const NR = 16, NC = grooves ? 18 : 8, pos = [], idx = [];
  const P = (t, c, side) => {
    const r = r0 + (r1 - r0) * t, wt = w * (0.62 + 0.38 * Math.sin(Math.min(1, t * 1.25) * Math.PI / 2)); // pale plus large en bout
    let cc = c; if (notch && t > 0.82) cc = c * (1 - (t - 0.82) * 1.6); // bord de fuite échancré en bout (Gainward/Palit)
    const a = a0 + curl * Math.pow(t, 1.35) + cc * wt;
    const chord = r * wt, p = pitch[0] + (pitch[1] - pitch[0]) * t;
    let z = (0.5 - cc) * chord * Math.sin(p) + Math.sin(Math.PI * cc) * chord * 0.05; // incidence + cambrure
    if (grooves) z += Math.sin(cc * Math.PI * grooves * 2) * 0.0035 * Math.min(1, t * 3); // rainures (Gigabyte « 3D stripe », ASRock)
    return [r * Math.cos(a), r * Math.sin(a), z + side * thick / 2 * (0.55 + 0.45 * Math.sin(Math.PI * cc))]; // profil aminci aux bords
  };
  const grid = side => { const b = pos.length / 3; for (let i = 0; i <= NR; i++) for (let j = 0; j <= NC; j++) pos.push(...P(i / NR, j / NC, side)); return b; };
  const top = grid(1), bot = grid(-1), at = (b, i, j) => b + i * (NC + 1) + j;
  for (let i = 0; i < NR; i++) for (let j = 0; j < NC; j++) {
    idx.push(at(top, i, j), at(top, i + 1, j), at(top, i, j + 1), at(top, i + 1, j), at(top, i + 1, j + 1), at(top, i, j + 1));
    idx.push(at(bot, i, j), at(bot, i, j + 1), at(bot, i + 1, j), at(bot, i + 1, j), at(bot, i, j + 1), at(bot, i + 1, j + 1));
  }
  const wall = (pts) => { for (let q = 0; q < pts.length - 1; q++) { const [a, b] = pts[q], [c, d] = pts[q + 1]; idx.push(a, c, b, c, d, b); } };
  wall([...Array(NR + 1).keys()].map(i => [at(top, i, 0), at(bot, i, 0)]));
  wall([...Array(NR + 1).keys()].map(i => [at(bot, i, NC), at(top, i, NC)]));
  wall([...Array(NC + 1).keys()].map(j => [at(top, NR, j), at(bot, NR, j)]));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}

function merge(geos) {
  let n = 0, m = 0; for (const g of geos) { n += g.attributes.position.count; m += g.index.count; }
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), idx = new Uint32Array(m); let o = 0, oi = 0;
  for (const g of geos) { pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); for (let i = 0; i < g.index.count; i++) idx[oi + i] = g.index.array[i] + o; o += g.attributes.position.count; oi += g.index.count; }
  const r = new THREE.BufferGeometry(); r.setAttribute('position', new THREE.BufferAttribute(pos, 3)); r.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); r.setIndex(new THREE.BufferAttribute(idx, 1)); return r;
}

// Moyeu tourné (profil de révolution) : bombé et métallique (Gigabyte, Sapphire) ou plat avec liseré (ASUS, MSI…)
function hubMesh(R, thick, shape, bg, fg, text, metalHub) {
  const g = new THREE.Group();
  const prof = shape === 'dome'
    ? [[0, thick * 0.42], [R * 0.55, thick * 0.4], [R * 0.85, thick * 0.34], [R * 0.97, thick * 0.26], [R, thick * 0.18], [R, -thick * 0.3], [0, -thick * 0.3]]
    : [[0, thick * 0.3], [R * 0.9, thick * 0.3], [R * 0.97, thick * 0.27], [R, thick * 0.22], [R, -thick * 0.3], [0, -thick * 0.3]];
  const lathe = new THREE.LatheGeometry(prof.map(([x, y]) => new THREE.Vector2(x, y)), 48); lathe.rotateX(Math.PI / 2);
  const col = new THREE.Color(bg); const hsl = {}; col.getHSL(hsl);
  const metal = metalHub || (hsl.s < 0.12 && hsl.l > 0.45);
  const paint = metal && hsl.l > 0.6; // moyeu argent clair = plastique peint (mat), pas du métal poli
  if (metal) col.multiplyScalar(paint ? 0.62 : 0.6); // métal : la couleur est la réflectance, la photo est déjà éclairée
  g.add(new THREE.Mesh(lathe, new THREE.MeshPhysicalMaterial({ color: col, metalness: paint ? 0.2 : metal ? 0.5 : 0.05, roughness: paint ? 0.6 : metal ? 0.5 : 0.55, specularIntensity: paint ? 0.4 : metal ? 0.7 : 0.4, clearcoat: metal ? 0.05 : 0.1 })));
  if (text) { // logo du moyeu : décalque sur la face avant
    const cap = new THREE.Mesh(new THREE.CircleGeometry(R * 0.86, 40), new THREE.MeshStandardMaterial({ map: T.hubLogo(text, fg), transparent: true, roughness: 0.35, metalness: 0.3, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
    cap.position.z = (shape === 'dome' ? thick * 0.42 : thick * 0.3) + 0.002; g.add(cap);
  }
  if (shape !== 'dome') { const lip = new THREE.Mesh(new THREE.TorusGeometry(R * 0.985, R * 0.035, 6, 48), new THREE.MeshStandardMaterial({ color: 0x9aa1a8, metalness: 0.9, roughness: 0.25 })); lip.position.z = thick * 0.27; g.add(lip); } // liseré chromé
  return g;
}

// size = diamètre, kind = clé de FAN_KINDS, bladeColor, hub = { text, bg, fg }, reverse = sens de rotation inversé (ventilateur central ASUS/Gigabyte)
export function gpuFan(k, { size = 0.9, thick = 0.11, kind = 'generic', bladeColor = 0x141517, hub = null, reverse = false, white = false } = {}) {
  const K = FAN_KINDS[kind] || FAN_KINDS.generic, R = size * 0.485, hubR = size * K.hub;
  const g = new THREE.Group(), rotor = new THREE.Group();
  const bc = new THREE.Color(bladeColor), light = white || (() => { const h = {}; bc.getHSL(h); return h.l > 0.55; })();
  const bladeM = new THREE.MeshPhysicalMaterial({ color: bc, metalness: 0.02, roughness: light ? 0.4 : 0.36, specularIntensity: light ? 0.8 : 0.65, clearcoat: light ? 0.15 : 0.35, clearcoatRoughness: 0.3, /* reflets satinés : ce sont eux qui dessinent les pales sur les photos */ side: THREE.DoubleSide });
  const geos = [], step = Math.PI * 2 / K.n, w = step * K.width * (K.torx ? 0.85 : 1);
  for (let i = 0; i < K.n; i++) {
    const tw = K.torx && i % 2 ? 1.1 : 1; // Torx : pales alternées (deux profils)
    geos.push(bladeGeometry({ r0: hubR * 0.92, r1: R * (K.ring === 'full' ? 0.965 : 0.985), a0: i * step, w: w * tw, curl: K.curl * (K.torx && i % 2 ? 0.92 : 1), pitch: K.pitch, thick: size * 0.016, grooves: K.grooves, notch: K.notch }));
  }
  const bladeG = new THREE.Group(); rotor.add(bladeG); if (reverse) bladeG.scale.x = -1; // sens inverse : pales en miroir (pas le logo)
  const blades = new THREE.Mesh(merge(geos), bladeM); blades.castShadow = true; bladeG.add(blades);
  if (K.ring === 'full') { // anneau de barrière reliant le bout des pales (ASUS Axial-tech, ASRock Striped Ring)
    const ring = new THREE.Mesh(new THREE.TorusGeometry(R * 0.972, size * 0.011, 8, 96), bladeM); ring.scale.z = 2.2; bladeG.add(ring);
  } else if (K.ring === 'pairs') { // MSI Torx : les bouts de pales sont reliés deux à deux par un arc
    for (let i = 0; i < K.n; i += 2) { const arc = new THREE.Mesh(new THREE.TorusGeometry(R * 0.975, size * 0.009, 6, 24, step * 1.55), bladeM); arc.rotation.z = i * step + K.curl + step * 0.15; arc.scale.z = 2; bladeG.add(arc); }
  } else if (K.ring === 'rim') { // Sapphire : jante partielle sur chaque pale
    for (let i = 0; i < K.n; i++) { const arc = new THREE.Mesh(new THREE.TorusGeometry(R * 0.975, size * 0.008, 6, 16, w * 0.75), bladeM); arc.rotation.z = i * step + K.curl + w * 0.15; arc.scale.z = 2.5; bladeG.add(arc); }
  }
  { const hm = hubMesh(hubR, thick, K.hubShape, hub?.bg || '#141517', hub?.fg || '#c9ced3', hub?.text || '', K.hubShape === 'dome' && !light); hm.position.z = thick * 0.3; rotor.add(hm); } // moyeu un peu en avant : les pieds de pales ne le traversent pas
  // stator : croisillons et moteur visibles entre les pales
  const statM = new THREE.MeshStandardMaterial({ color: 0x0c0d0e, roughness: 0.7 });
  for (let i = 0; i < 4; i++) { const s = new THREE.Mesh(new THREE.BoxGeometry(size * 0.022, R * 0.9, 0.012), statM); s.position.set(0, R * 0.5, -thick * 0.45); const p = new THREE.Group(); p.add(s); p.rotation.z = i * Math.PI / 2 + 0.3; g.add(p); }
  g.add(rotor); k.spinners.push(rotor);
  return g;
}
