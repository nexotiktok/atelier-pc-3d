// Micro-surface « réelle » : cartes scannées CC0 (ambientCG) projetées en triplanaire dans le repère de l'objet.
// Indépendant des UV : la peinture poudrée, l'alu brossé et le plastique gardent la même échelle physique sur toutes les pièces.
import * as THREE from 'three';
const base = new URL('../../assets/pbr/', import.meta.url).href;
const ld = new THREE.TextureLoader();
const cache = {};
function tx(name, color = false) {
  if (cache[name]) return cache[name];
  const t = ld.load(base + name + '.webp'); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
  t.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace; return (cache[name] = t);
}
// type → { normal, rough, scale (répétitions par unité scène = 100 mm), strength (relief), rAmt (variation de rugosité) }
const KIND = {
  powder:  { n: 'powder_n', r: 'powder_r', scale: 24, strength: 0.12, rAmt: 0.55 },
  brushed: { n: null,       r: 'brushed_r', scale: 3, strength: 0,    rAmt: 0.9, axis: true },
  plastic: { n: 'powder_n', r: 'plastic_r', scale: 34, strength: 0.05, rAmt: 0.45 },
};
const DUMMY = new THREE.DataTexture(new Uint8Array([128, 128, 255, 255]), 1, 1); DUMMY.needsUpdate = true;
export function addDetail(mat, kind) {
  const K = KIND[kind]; if (!K || mat.userData.detail) return mat;
  mat.userData.detail = kind;
  const nT = K.n ? tx(K.n) : DUMMY, rT = tx(K.r);
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, { dN: { value: nT }, dR: { value: rT }, dScale: { value: K.scale }, dStr: { value: K.strength }, dRA: { value: K.rAmt } });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vOP; varying vec3 vON;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvOP = position; vON = normal;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vOP; varying vec3 vON; uniform sampler2D dN; uniform sampler2D dR; uniform float dScale, dStr, dRA; uniform mat3 normalMatrix;
vec3 dW(){ vec3 a = pow(abs(normalize(vON)), vec3(4.0)); return a / (a.x + a.y + a.z + 1e-5); }
float dRough(){ vec3 w = dW(); vec3 p = vOP * dScale;
  ${K.axis ? 'float r = texture2D(dR, vec2(p.x * 0.15, p.y)).g * w.z + texture2D(dR, vec2(p.x * 0.15, p.z)).g * w.y + texture2D(dR, vec2(p.z * 0.15, p.y)).g * w.x;'
            : 'float r = texture2D(dR, p.zy).g * w.x + texture2D(dR, p.xz).g * w.y + texture2D(dR, p.xy).g * w.z;'}
  return mix(1.0, r * 1.12, dRA); }
vec3 dNrm(){ vec3 w = dW(); vec3 p = vOP * dScale; vec3 s = sign(vON);
  vec2 nx = texture2D(dN, p.zy).xy * 2.0 - 1.0, ny = texture2D(dN, p.xz).xy * 2.0 - 1.0, nz = texture2D(dN, p.xy).xy * 2.0 - 1.0;
  return vec3(0.0, nx.y, nx.x * s.x) * w.x + vec3(ny.x * s.y, 0.0, ny.y) * w.y + vec3(nz.x * s.z, nz.y, 0.0) * w.z; }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor * dRough(), 0.04, 1.0);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif (dStr > 0.0) normal = normalize(normal + normalMatrix * dNrm() * dStr * (gl_FrontFacing ? 1.0 : -1.0));');
  };
  mat.customProgramCacheKey = () => 'detail-' + kind;
  return mat;
}
// choix automatique d'après les paramètres PBR du matériau (appelé par Kit.std)
export function autoDetail(mat) {
  if (mat.transparent || mat.emissiveMap || mat.alphaMap || mat.userData.noDetail) return mat;
  if (mat.metalness >= 0.7) return mat.roughness >= 0.22 ? addDetail(mat, 'brushed') : mat;
  if (mat.metalness >= 0.25) return addDetail(mat, 'powder');
  if (mat.roughness >= 0.35 && !mat.map) return addDetail(mat, 'plastic');
  return mat;
}
