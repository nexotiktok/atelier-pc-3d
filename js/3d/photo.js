// Textures « photo » : albédo, normales et rugosité cuits depuis les photos produit LDLC/fabricant (tools/bake.py).
// window.PHOTO_INDEX (js/photo-index.js) donne pour chaque produit/face : fichier, proportion, contour normalisé.
import * as THREE from 'three';

const loader = new THREE.TextureLoader();
const cache = new Map();
let base = '';
export function setPhotoBase(b) { base = b; }
window.__texPending = window.__texPending || 0;
function load(url, srgb) {
  const key = url + (srgb ? '|s' : '');
  if (cache.has(key)) return cache.get(key);
  window.__texPending++;
  const done = () => { window.__texPending--; };
  const t = loader.load(base + url, done, undefined, done);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = 8; t.generateMipmaps = true;
  cache.set(key, t); return t;
}
// A-RGB : dégradé arc-en-ciel le long de u (anneaux, pales, en mode « arc-en-ciel ») ou blanc (couleur unie pilotée par emissive)
let _rb = null, _wh = null;
export function rainbowTex() { if (_rb) return _rb; const c = document.createElement('canvas'); c.width = 256; c.height = 4; const x = c.getContext('2d');
  for (let i = 0; i < 256; i++) { x.fillStyle = `hsl(${i / 256 * 360},100%,55%)`; x.fillRect(i, 0, 1, 4); }
  _rb = new THREE.CanvasTexture(c); _rb.colorSpace = THREE.SRGBColorSpace; _rb.wrapS = THREE.RepeatWrapping; return _rb; }
export function whiteTex() { if (_wh) return _wh; const d = new Uint8Array([255, 255, 255, 255]); _wh = new THREE.DataTexture(d, 1, 1); _wh.needsUpdate = true; return _wh; }
export function glowMask(e) { return e && e.glow ? load(e.tex + '_g.webp', false) : null; }
// Calque additif : émission = masque des LED de la photo × couleur RGB pilotée (le rendu suit les réglages RGB)
// argb = true : LED adressables → le masque sert de forme (alphaMap) et l'émission suit le dégradé arc-en-ciel le long de u (une couleur par LED, pas une seule couleur)
export function glowOverlay(e, argb = false) { const mk = glowMask(e); if (!mk) return null;
  const m = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: new THREE.Color(1, 1, 1), ...(argb ? { alphaMap: mk, emissiveMap: whiteTex() } : { emissiveMap: mk }), emissiveIntensity: 1.5, roughness: 1, metalness: 0, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  m.userData.phase = 0.3; m.userData.base = 1.6; m.userData.argb = argb; return m; }
// Cache borné : ne garder sur le GPU que les textures photo des 2 dernières configurations affichées (évite l'accumulation après de nombreux changements de pièces)
const recent = [];
export function retainOnly(used) {
  recent.push(used); if (recent.length > 2) recent.shift();
  const keep = new Set(); for (const s of recent) for (const t of s) keep.add(t);
  for (const [k, t] of cache) if (!keep.has(t)) { t.dispose(); cache.delete(k); }
}
// Habillage photo désactivé : les pièces sont rendues en vraie géométrie 3D (modèles procéduraux + glTF Blender).
// Les anciennes textures photo restent consultables pour comparaison avec ?photos dans l'URL.
const USE_PHOTOS = typeof location !== 'undefined' && /[?&]photos\b/.test(location.search);
export function photo(id, face) { if (!USE_PHOTOS) return null; const P = window.PHOTO_INDEX || {}; return P[id] && P[id][face] ? P[id][face] : null; }
export function maps(e) { return { map: load(e.tex + '.webp', true), normalMap: load(e.tex + '_n.webp'), roughnessMap: load(e.tex + '_r.webp') }; }

// Les cartes de normales sont déduites de la luminance de la photo (heuristique) : à pleine force elles donnent un relief « papier froissé ».
// Avec l'éclairage HDRI, l'auto-illumination des photos aplatit aussi les volumes : les deux sont atténués.
const BUMP = 0.3, GLOW = 0.45;
// Matériau photo : la photo contient déjà l'éclairage studio → métal faible, émission légère pour rester lisible dans un boîtier sombre
export function photoMat(e, o = {}) {
  const m = maps(e);
  const mat = new THREE.MeshStandardMaterial({ ...m, roughness: 1, metalness: o.metal ?? 0.15, normalScale: new THREE.Vector2(BUMP * (o.bump ?? 0.6), BUMP * (o.bump ?? 0.6)),
    emissiveMap: m.map, emissive: new THREE.Color().setScalar(GLOW * (o.glow ?? 0.12)), transparent: false, alphaTest: o.alpha ? 0.5 : 0, envMapIntensity: o.env ?? 0.55, side: o.side ?? THREE.FrontSide });
  mat.userData.photo = true; return mat;
}
export function edgeMat(e, o = {}) {
  return new THREE.MeshStandardMaterial({ color: new THREE.Color(e.edge || '#222'), roughness: o.rough ?? 0.5, metalness: o.metal ?? 0.35 });
}
// Contour de la photo → THREE.Shape (x ∈ [0,W], y ∈ [0,H], y vers le haut ; flipU = vu de dos)
export function outline(e, W, H, flipU = false) {
  const s = new THREE.Shape(); const pts = e.outline && e.outline.length > 2 ? e.outline : [[0, 0], [1, 0], [1, 1], [0, 1]];
  pts.forEach(([u, v], i) => { const x = (flipU ? 1 - u : u) * W, y = (1 - v) * H; i ? s.lineTo(x, y) : s.moveTo(x, y); });
  return s;
}
// Dalle extrudée avec la photo sur les deux faces (UV = position / taille) et la tranche en couleur moyenne du bord
export function slab(e, W, H, depth, o = {}) {
  const flipU = !!o.flipU;
  const uvGen = {
    generateTopUV(g, v, a, b, c) { return [a, b, c].map(i => new THREE.Vector2(flipU ? 1 - v[i * 3] / W : v[i * 3] / W, v[i * 3 + 1] / H)); },
    generateSideWallUV() { return [0, 0, 0, 0].map(() => new THREE.Vector2(0, 0)); },
  };
  const bev = o.bevel ?? Math.min(0.012, depth * 0.3);
  const geo = new THREE.ExtrudeGeometry(o.shape || outline(e, W, H, flipU), { depth: depth - bev * 2, bevelEnabled: bev > 0, bevelThickness: bev, bevelSize: bev * 0.6, bevelOffset: -bev * 0.6, bevelSegments: 2, UVGenerator: uvGen });
  geo.translate(0, 0, bev);
  const m = new THREE.Mesh(geo, [o.cap || photoMat(e, o), o.sideMat || edgeMat(e, o)]);
  m.castShadow = m.receiveShadow = true; return m;
}
// Plan simple texturé (faces de boîtier, étiquettes) — u le long de w, v le long de h
export function quad(e, w, h, o = {}) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), o.mat || photoMat(e, { alpha: o.alpha, ...o }));
  m.receiveShadow = true; return m;
}
