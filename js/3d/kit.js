// Boîte à outils de modélisation procédurale (géométries, matériaux PBR, ventilateurs).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as T from './textures.js';
import * as PH from './photo.js';
import { autoDetail } from './detail.js';
const FAN_PHOTO = { rs120: ['PB00655521', 'fan'], slinf: ['PB00503238', 'fan'], arctic: ['PB00681208', 'fan'], bq: ['PB00672696', 'fan'] };
const PHOTO_ROTOR = {}; // (ancien : disque photo qui tourne — remplacé par des pales 3D en relief)
// UV angulaires (u = angle autour de l'axe z) pour que le dégradé A-RGB fasse le tour de l'anneau / des pales
function angularUV(geo) { const p = geo.attributes.position, uv = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { uv[i * 2] = (Math.atan2(p.getY(i), p.getX(i)) / (Math.PI * 2) + 1) % 1; uv[i * 2 + 1] = 0.5; } geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return geo; }

export const MM = 0.01;
export class Kit {
  constructor(rgbState) { this.rgbMats = []; this.spinners = []; this.rgb = rgbState; this.matCache = new Map(); }
  // ---- matériaux ----
  std(color, o = {}) {
    const key = JSON.stringify([color, Object.entries(o).filter(([k, v]) => typeof v !== 'object')]) + (o.map ? o.map.uuid : '') + (o.alphaMap ? o.alphaMap.uuid : '') + (o.roughnessMap ? o.roughnessMap.uuid : '');
    if (this.matCache.has(key)) return this.matCache.get(key);
    const m = autoDetail(new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0.2, ...o }));
    this.matCache.set(key, m); return m;
  }
  metal(color = 0xaab2bc, rough = 0.32, o = {}) { return this.std(color, { metalness: 0.9, roughness: rough, ...o }); }
  plastic(color = 0x15171b, rough = 0.55, o = {}) { return this.std(color, { metalness: 0.05, roughness: rough, ...o }); }
  painted(color = 0x1b1d22, rough = 0.42, o = {}) { return this.std(color, { metalness: 0.35, roughness: rough, ...o }); }
  tex(map, o = {}) { return new THREE.MeshStandardMaterial({ map, roughness: 0.5, metalness: 0.2, ...o }); }
  rgbMat(phase = 0, o = {}) {
    const m = new THREE.MeshStandardMaterial({ color: 0x222222, emissive: new THREE.Color(this.rgb.color), emissiveIntensity: 2, roughness: 0.35, ...o });
    m.userData.phase = phase; m.userData.base = (o.baseIntensity || 3) * 0.6; this.rgbMats.push(m); return m;
  }
  // A-RGB adressable : dégradé arc-en-ciel réparti sur la pièce en mode arc-en-ciel, couleur unie sinon (voir PCScene.applyRGB)
  argbMat(phase = 0, o = {}) { const m = this.rgbMat(phase, { emissiveMap: PH.whiteTex(), ...o }); m.userData.argb = true; return m; }
  // ---- géométries ----
  box(w, h, d, mat, x = 0, y = 0, z = 0) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); return this.sh(m); }
  rbox(w, h, d, r, mat, x = 0, y = 0, z = 0, seg = 3) { const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4)), mat); m.position.set(x, y, z); return this.sh(m); }
  cyl(r, h, mat, seg = 24, r2 = r) { return this.sh(new THREE.Mesh(new THREE.CylinderGeometry(r2, r, h, seg), mat)); }
  sh(m) { m.castShadow = true; m.receiveShadow = true; return m; }
  roundRect(w, h, r, cx = 0, cy = 0) {
    const s = new THREE.Shape(), x = cx - w / 2, y = cy - h / 2; r = Math.min(r, w / 2, h / 2);
    s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s;
  }
  circlePath(r, cx = 0, cy = 0) { const p = new THREE.Path(); p.absarc(cx, cy, r, 0, Math.PI * 2, true); return p; }
  extrude(shape, depth, mat, bevel = 0.006) {
    const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 28 });
    return this.sh(new THREE.Mesh(g, mat));
  }
  tube(points, r, mat, seg = 48, radial = 10) { return this.sh(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p))), seg, r, radial), mat)); }
  plane(w, h, mat) { return new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); }
  label(text, w, h, opts = {}) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: T.label(text, opts), transparent: true, roughness: 0.5, metalness: 0.1, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })); return m; }
  instanced(geo, mat, matrices) { const im = new THREE.InstancedMesh(geo, mat, matrices.length); matrices.forEach((m, i) => im.setMatrixAt(i, m)); im.castShadow = im.receiveShadow = true; return im; }
  merged(geos, mat) { return this.sh(new THREE.Mesh(mergeGeometries(geos), mat)); }

  // ---- ventilateur réaliste (face soufflante vers +z) ----
  // style: 'rs120' (pales translucides ARGB Corsair), 'slinf' (miroir infini Lian Li), 'arctic' (P12 A-RGB), 'black', 'bq' (be quiet!), 'pa' (Thermalright), 'gpu', 'case' (ventilo fourni non RGB)
  fan(o = {}) { // enveloppe : les LED créées par un ventilateur sont rattachées à la zone RGB « ventilateurs »
    const n0 = this.rgbMats.length, g = this._fan(o);
    for (let i = n0; i < this.rgbMats.length; i++) this.rgbMats[i].userData.fanRgb = true;
    return g;
  }
  _fan({ size = 1.2, thick = 0.25, style = 'black', rgb = false, phase = 0, frameColor, blades, hub = null, ring = false, bladeColor = null } = {}) {
    const g = new THREE.Group(); const s = size, R = s * 0.47;
    const fc = frameColor ?? (style === 'slinf' ? 0x111215 : style === 'pa' || style === 'paargb' ? 0x16181b : style === 'case' ? 0x1a1c20 : 0x121316);
    const frameM = this.plastic(fc, style === 'slinf' ? 0.25 : 0.6, style === 'slinf' ? { metalness: 0.5 } : {});
    if (style !== 'gpu') {
      const sh = this.roundRect(s, s, s * 0.08); sh.holes.push(this.circlePath(R));
      for (const [cx, cy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) sh.holes.push(this.circlePath(s * 0.03, cx * s * 0.42, cy * s * 0.42));
      const fp = FAN_PHOTO[style] && PH.photo(...FAN_PHOTO[style]);
      let fr;
      if (fp) { // cadre = photo produit (coins, amortisseurs, logo), rotor procédural pour garder l'A-RGB pilotable
        fr = this.extrude(sh, thick - 0.012, frameM, 0.006);
        const pos = fr.geometry.attributes.position, uv = new Float32Array(pos.count * 2);
        for (let i = 0; i < pos.count; i++) { uv[i * 2] = pos.getX(i) / s + 0.5; uv[i * 2 + 1] = pos.getY(i) / s + 0.5; }
        fr.geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
        if (!this._fanMats) this._fanMats = {}; const cm = this._fanMats[style] || (this._fanMats[style] = PH.photoMat(fp, { bump: 0.8, glow: 0.08, metal: 0.2 }));
        fr.material = [cm, frameM];
      } else fr = this.extrude(sh, thick - 0.012, frameM, 0.006);
      fr.position.z = -thick / 2 + 0.006; g.add(fr);
      // anneau ARGB
      if (rgb) {
        if (style === 'slinf') { // effet miroir infini : anneaux concentriques dégradés
          for (let i = 0; i < 5; i++) { const t = new THREE.Mesh(new THREE.TorusGeometry(R + 0.01 - i * 0.006, 0.006, 6, 64), this.rgbMat(phase + i * 0.05, { baseIntensity: 3.2 - i * 0.55 })); t.position.z = thick / 2 - 0.01 - i * 0.025; g.add(t); }
          const side = new THREE.Mesh(new THREE.BoxGeometry(s * 0.9, 0.012, thick * 0.5), this.rgbMat(phase + 0.3)); side.position.set(0, s / 2 + 0.003, 0); g.add(side);
        } else if (style !== 'paargb') {
          const ringR = style === 'arctic' ? R * 0.985 : R * 0.99;
          const ring = new THREE.Mesh(new THREE.TorusGeometry(ringR, style === 'rs120' ? 0.02 : style === 'arctic' ? 0.022 : 0.014, 8, 72), style === 'arctic' || style === 'rs120' ? this.argbMat(phase, { baseIntensity: style === 'arctic' ? 3.2 : 3 }) : this.rgbMat(phase)); ring.position.z = thick / 2 - 0.03; g.add(ring);
          if (style === 'rs120') { const ring2 = ring.clone(); ring2.position.z = -thick / 2 + 0.03; g.add(ring2); }
        }
      }
      // croisillons arrière (stator)
      const strutM = this.plastic(fc, 0.6);
      for (let i = 0; i < 4; i++) { const st = this.box(0.03, R, 0.02, strutM, 0, R / 2, 0); const p = new THREE.Group(); p.add(st); p.rotation.z = i * Math.PI / 2 + Math.PI / 4; p.position.z = -thick / 2 + 0.02; g.add(p); }
    }
    // rotor
    const rotor = new THREE.Group();
    const nb = blades ?? (style === 'gpu' ? 11 : style === 'arctic' ? 5 : style === 'paargb' ? 9 : style === 'bq' ? 7 : style === 'slinf' ? 9 : style === 'pa' ? 9 : 9);
    const hubR = s * (style === 'gpu' ? 0.19 : 0.17);
    const bladeGeos = [];
    for (let i = 0; i < nb; i++) {
      const bs = new THREE.Shape(); const r0 = hubR * 0.9, r1 = R * 0.96, sw = (Math.PI * 2 / nb) * (style === 'gpu' ? 1.18 : 0.95), curl = style === 'gpu' ? 0.62 : 0.45;
      const a0 = 0, pts = 10;
      for (let k = 0; k <= pts; k++) { const t = k / pts; const r = r0 + (r1 - r0) * t; const a = a0 + t * curl; bs.lineTo(r * Math.cos(a), r * Math.sin(a)); }
      for (let k = pts; k >= 0; k--) { const t = k / pts; const r = r0 + (r1 - r0) * t; const a = a0 + sw * (0.6 + 0.4 * t) + t * curl; bs.lineTo(r * Math.cos(a), r * Math.sin(a)); }
      // Profil d'aube arrondi : le chanfrein accroche les reflets au lieu d'une simple plaque plate.
      const bg = new THREE.ExtrudeGeometry(bs, {
        depth: 0.014, bevelEnabled: true, bevelThickness: 0.0035,
        bevelSize: 0.004, bevelSegments: 2, curveSegments: 12
      });
      // vrillage : on incline chaque pale
      const twist = new THREE.Matrix4().makeRotationAxis(new THREE.Vector3(Math.cos(sw / 2), Math.sin(sw / 2), 0).normalize(), style === 'gpu' ? -0.3 : -0.38);
      bg.applyMatrix4(twist); bg.rotateZ(i * Math.PI * 2 / nb); bladeGeos.push(bg);
    }
    const bladeCol = bladeColor ?? (style === 'rs120' ? 0xf3f6fa : style === 'arctic' && rgb ? 0xe9eef2 : style === 'slinf' ? 0x1d1f23 : 0x17181b);
    const argbBlades = (style === 'arctic' && rgb) || style === 'paargb'; const paB = style === 'paargb'; // P12 A-RGB : pales translucides éclairées par le moyeu → disque arc-en-ciel (photo LDLC)
    const bladeM = argbBlades ? new THREE.MeshPhysicalMaterial({ color: paB ? 0xcfd4da : 0x3a3d42, transparent: true, opacity: paB ? 0.8 : 0.92, roughness: 0.4, emissive: new THREE.Color(this.rgb.color), emissiveMap: PH.whiteTex(), emissiveIntensity: 1 })
      : style === 'rs120' ? new THREE.MeshPhysicalMaterial({ color: bladeCol, transparent: true, opacity: 0.55, roughness: 0.35, transmission: 0, emissive: new THREE.Color(this.rgb.color), emissiveIntensity: 0.6 })
      : this.std(bladeCol, { metalness: 0.1, roughness: 0.32 });
    if (bladeM.isMeshPhysicalMaterial) { bladeM.userData.phase = phase + 0.2; bladeM.userData.base = argbBlades ? (paB ? 1.6 : 0.75) : 0.35; bladeM.userData.argb = argbBlades; this.rgbMats.push(bladeM); }
    const fpR = PHOTO_ROTOR[style] && FAN_PHOTO[style] && PH.photo(...FAN_PHOTO[style]);
    if (fpR) { // disque photo du rotor réel (pales + moyeu + logo), légèrement en retrait du cadre
      const dg = new THREE.CircleGeometry(R * 0.985, 64); const p = dg.attributes.position, uv = dg.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / s + 0.5, p.getY(i) / s + 0.5);
      const dm = new THREE.Mesh(dg, PH.photoMat(fpR, { bump: 0.7, glow: 0.1, metal: 0.15 })); dm.position.z = thick * 0.18; rotor.add(dm);
      rotor.add(this.merged(bladeGeos, bladeM)); rotor.children[rotor.children.length - 1].scale.setScalar(0.98); rotor.children[rotor.children.length - 1].position.z = -0.03;
      g.add(rotor); this.spinners.push(rotor); return g;
    }
    rotor.add(this.merged(argbBlades ? bladeGeos.map(angularUV) : bladeGeos, bladeM));
    const hubM = this.cyl(hubR, thick * 0.6, this.plastic(0x101113, 0.5), 32); hubM.rotation.x = Math.PI / 2; rotor.add(hubM);
    const cap = new THREE.Mesh(new THREE.CircleGeometry(hubR * 0.98, 32), new THREE.MeshStandardMaterial({ map: hub ? T.fanSticker(hub.text || '', hub.bg || '#15171a', hub.fg || '#d8dde3') : T.fanSticker({ bq: 'be quiet!', pa: 'TR', arctic: 'ARCTIC', rs120: '', slinf: 'LIAN LI', gpu: '' }[style] ?? ''), roughness: 0.3 }));
    cap.position.z = thick * 0.3 + 0.001; rotor.add(cap);
    if (rgb && style === 'rs120') { const hr = new THREE.Mesh(new THREE.TorusGeometry(hubR * 1.02, 0.012, 6, 40), this.rgbMat(phase + 0.5)); hr.position.z = thick * 0.3; rotor.add(hr); }
    if (ring) { const rr = new THREE.Mesh(new THREE.TorusGeometry(R * 0.955, Math.max(0.008, s * 0.012), 6, 64), this.std(bladeCol, { metalness: 0.1, roughness: 0.32 })); rotor.add(rr); }
    g.add(rotor); this.spinners.push(rotor);
    return g;
  }
}
